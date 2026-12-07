import crypto from 'node:crypto';
import express, { type Request, type Response, type NextFunction } from 'express';
import {
  getConnectorSupabaseClient,
  getConnectorSupabaseUrl,
  hashConnectorApiKey,
  requireConnectorApiKey,
  requireSupabaseSessionUser,
  resolvePublicServerUrl,
  type AuthenticatedConnectorRequest,
  type AuthenticatedUserRequest
} from './connectorAuth.ts';
import {
  executeAcademicNoteRead,
  executeAcademicNoteSearch,
  flattenPagesFallbackText,
  isRowPublic,
  SAFE_NOTE_ID_REGEX
} from './noteRetrieval.ts';
import { buildConnectorOpenApiSpec } from './openapi.ts';
import { createOAuthRouter, createRemoteMcpRouter } from './remoteMcp.ts';
import { sanitizeAcademicText } from './sanitization.ts';
import { extractPlainTextFromBuffer } from './textExtractor.ts';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_KEYS_PER_USER = 25;
const MAX_BACKFILL_BATCH = 20;
const MAX_PDF_DOWNLOAD_BYTES = 15 * 1024 * 1024;

function isAllowedSupabaseFileUrl(rawUrl: string): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    const configuredUrl = getConnectorSupabaseUrl();
    if (configuredUrl) {
      const configuredHost = new URL(configuredUrl).hostname.toLowerCase();
      if (parsed.hostname.toLowerCase() === configuredHost) {
        return true;
      }
    }
    return parsed.hostname.toLowerCase().endsWith('.supabase.co') &&
      parsed.pathname.includes('/storage/v1/object/public/');
  } catch {
    return false;
  }
}

export function createConnectorRouter(): express.Router {
  const router = express.Router();

  router.use(express.json({ limit: '256kb' }));

  // CORS & security headers scoped to connector endpoints
  router.use((req: Request, res: Response, next: NextFunction) => {
    const allowedOrigin = (process.env.CONNECTOR_ALLOWED_ORIGIN || '').trim();
    if (allowedOrigin) {
      res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, HEAD, OPTIONS');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Accept, Content-Type, x-api-key, Authorization, Mcp-Session-Id, Mcp-Protocol-Version'
    );
    res.setHeader('Access-Control-Expose-Headers', 'Mcp-Session-Id, Mcp-Protocol-Version');

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Remote MCP Streamable HTTP & OAuth 2.1 routes for web AI connectors (claude.ai, ChatGPT)
  router.use('/mcp', createRemoteMcpRouter());
  router.use('/oauth', createOAuthRouter());

  // Public OpenAPI 3.1 discovery specification for Custom GPTs / AI agents
  router.get('/openapi.json', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.json(buildConnectorOpenApiSpec({ serverUrl: resolvePublicServerUrl(req) }));
  });

  // Lightweight configuration health check (no sensitive details exposed)
  router.get('/health', (_req: Request, res: Response) => {
    const supabase = getConnectorSupabaseClient();
    res.json({
      status: supabase ? 'ready' : 'unconfigured',
      service: 'xeusar-ai-connector'
    });
  });

  /**
   * GET /api/connector/keys
   * Lists the signed-in user's connector API keys (never returns hashes or raw keys).
   */
  router.get(
    '/keys',
    requireSupabaseSessionUser,
    async (req: AuthenticatedUserRequest, res: Response) => {
      const supabase = getConnectorSupabaseClient();
      const user = req.supabaseUser;
      if (!supabase || !user) {
        res.status(503).json({ error: 'connector_not_configured', message: 'Supabase credentials unavailable.' });
        return;
      }

      try {
        let query = supabase
          .from('connector_api_keys')
          .select(
            'id, name, key_prefix, owner_id, scopes, rate_limit_per_minute, is_active, last_used_at, revoked_at, created_at, updated_at'
          )
          .order('created_at', { ascending: false })
          .limit(100);

        if (!user.isAdmin || req.query.scope !== 'all') {
          query = query.eq('owner_id', user.id);
        }

        const { data, error } = await query;
        if (error) {
          const msg = String(error.message || '');
          const isMissing = msg.toLowerCase().includes('connector_api_keys') || error.code === '42P01' || error.code === 'PGRST205';
          res.status(isMissing ? 503 : 500).json({
            error: isMissing ? 'connector_schema_unavailable' : 'database_query_failed',
            message: isMissing
              ? 'connector_api_keys table is not initialized. Apply migration 20261206000000_ai_connector_retrieval_layer.sql in Supabase SQL Editor.'
              : 'Failed to load connector API keys.'
          });
          return;
        }

        res.json({
          keys: Array.isArray(data) ? data : [],
          connector_base_url: resolvePublicServerUrl(req),
          is_admin: user.isAdmin
        });
      } catch {
        res.status(500).json({ error: 'keys_fetch_failed', message: 'Unable to load connector API keys.' });
      }
    }
  );

  /**
   * POST /api/connector/keys
   * Creates a new connector key, hashes it with CONNECTOR_KEY_PEPPER + SHA-256,
   * stores only key_hash, and returns raw_key exactly once.
   */
  router.post(
    '/keys',
    requireSupabaseSessionUser,
    async (req: AuthenticatedUserRequest, res: Response) => {
      const supabase = getConnectorSupabaseClient();
      const user = req.supabaseUser;
      if (!supabase || !user) {
        res.status(503).json({ error: 'connector_not_configured', message: 'Supabase credentials unavailable.' });
        return;
      }

      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const cleanName = typeof body.name === 'string' ? body.name.replace(/\s+/g, ' ').trim() : '';
      if (cleanName.length < 2 || cleanName.length > 120) {
        res.status(400).json({
          error: 'invalid_parameter',
          message: 'Key label "name" must be between 2 and 120 characters.'
        });
        return;
      }

      let rateLimit = 60;
      if (body.rate_limit_per_minute !== undefined) {
        const parsedRate = Number(body.rate_limit_per_minute);
        if (!Number.isInteger(parsedRate) || parsedRate < 1 || parsedRate > 120) {
          res.status(400).json({
            error: 'invalid_parameter',
            message: 'rate_limit_per_minute must be an integer between 1 and 120.'
          });
          return;
        }
        rateLimit = parsedRate;
      }

      try {
        const { count, error: countErr } = await supabase
          .from('connector_api_keys')
          .select('id', { count: 'exact', head: true })
          .eq('owner_id', user.id);

        if (countErr) {
          const msg = String(countErr.message || '');
          const isMissing = msg.toLowerCase().includes('connector_api_keys') || countErr.code === '42P01' || countErr.code === 'PGRST205';
          res.status(isMissing ? 503 : 500).json({
            error: isMissing ? 'connector_schema_unavailable' : 'database_query_failed',
            message: isMissing
              ? 'connector_api_keys table is not initialized. Apply migration 20261206000000_ai_connector_retrieval_layer.sql in Supabase SQL Editor.'
              : 'Unable to check existing connector keys.'
          });
          return;
        }

        if (typeof count === 'number' && count >= MAX_KEYS_PER_USER) {
          res.status(400).json({
            error: 'key_limit_reached',
            message: `You can store up to ${MAX_KEYS_PER_USER} connector API keys per account. Delete an unused key first.`
          });
          return;
        }

        const rawKey = `xeusar_live_${crypto.randomBytes(24).toString('base64url')}`;
        const keyHash = hashConnectorApiKey(rawKey);
        const keyPrefix = `${rawKey.slice(0, 18)}...`;

        const { data: inserted, error: insertErr } = await supabase
          .from('connector_api_keys')
          .insert({
            name: cleanName,
            key_prefix: keyPrefix,
            key_hash: keyHash,
            owner_id: user.id,
            scopes: ['notes:read'],
            rate_limit_per_minute: rateLimit,
            is_active: true
          })
          .select(
            'id, name, key_prefix, owner_id, scopes, rate_limit_per_minute, is_active, last_used_at, revoked_at, created_at, updated_at'
          )
          .single();

        if (insertErr || !inserted) {
          res.status(500).json({
            error: 'key_creation_failed',
            message: 'Unable to save connector API key to Supabase.'
          });
          return;
        }

        res.status(201).json({
          key: inserted,
          raw_key: rawKey,
          connector_base_url: resolvePublicServerUrl(req),
          warning: 'Copy and store this API key securely now. It cannot be retrieved again.'
        });
      } catch {
        res.status(500).json({ error: 'key_creation_failed', message: 'Unexpected error creating API key.' });
      }
    }
  );

  /**
   * DELETE /api/connector/keys/:id
   * Deletes (or soft-revokes with ?mode=revoke) a connector API key owned by the user (or any key for admins).
   */
  router.delete(
    '/keys/:id',
    requireSupabaseSessionUser,
    async (req: AuthenticatedUserRequest, res: Response) => {
      const supabase = getConnectorSupabaseClient();
      const user = req.supabaseUser;
      if (!supabase || !user) {
        res.status(503).json({ error: 'connector_not_configured', message: 'Supabase credentials unavailable.' });
        return;
      }

      const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const keyId = typeof rawId === 'string' ? rawId.trim() : '';
      if (!UUID_REGEX.test(keyId)) {
        res.status(400).json({ error: 'invalid_parameter', message: 'Invalid API key ID.' });
        return;
      }

      const mode = req.query.mode === 'revoke' ? 'revoke' : 'delete';

      try {
        if (mode === 'revoke') {
          let revokeQuery = supabase
            .from('connector_api_keys')
            .update({ is_active: false, revoked_at: new Date().toISOString() })
            .eq('id', keyId);
          if (!user.isAdmin) {
            revokeQuery = revokeQuery.eq('owner_id', user.id);
          }
          const { data: revokedRows, error: revokeErr } = await revokeQuery.select('id, is_active, revoked_at');
          if (revokeErr) {
            res.status(500).json({ error: 'key_revoke_failed', message: 'Unable to revoke API key.' });
            return;
          }
          if (!Array.isArray(revokedRows) || revokedRows.length === 0) {
            res.status(404).json({ error: 'not_found', message: 'API key not found or access denied.' });
            return;
          }
          res.json({ deleted: false, revoked: true, id: keyId });
          return;
        }

        let deleteQuery = supabase
          .from('connector_api_keys')
          .delete()
          .eq('id', keyId);
        if (!user.isAdmin) {
          deleteQuery = deleteQuery.eq('owner_id', user.id);
        }
        const { data: deletedRows, error: deleteErr } = await deleteQuery.select('id');
        if (deleteErr) {
          res.status(500).json({ error: 'key_delete_failed', message: 'Unable to delete API key.' });
          return;
        }
        if (!Array.isArray(deletedRows) || deletedRows.length === 0) {
          res.status(404).json({ error: 'not_found', message: 'API key not found or access denied.' });
          return;
        }
        res.json({ deleted: true, revoked: true, id: keyId });
      } catch {
        res.status(500).json({ error: 'key_delete_failed', message: 'Unexpected error removing API key.' });
      }
    }
  );

  /**
   * GET /api/connector/extraction-health
   * Inspects study_notes extracted_text + search_vector coverage and connector schema health.
   */
  router.get(
    '/extraction-health',
    requireSupabaseSessionUser,
    async (_req: AuthenticatedUserRequest, res: Response) => {
      const supabase = getConnectorSupabaseClient();
      if (!supabase) {
        res.status(503).json({ error: 'connector_not_configured', message: 'Supabase credentials unavailable.' });
        return;
      }

      try {
        const [{ error: notesViewErr }, { error: keysTableErr }] = await Promise.all([
          supabase.from('notes').select('id').limit(1),
          supabase.from('connector_api_keys').select('id').limit(1)
        ]);

        let studyNotesColumnsReady = true;
        let rows: unknown[] | null = null;

        const { data: fullRows, error: studyErr } = await supabase
          .from('study_notes')
          .select(
            'id, title, subject, course_code, visibility, extracted_text, search_vector, file_url, storage_path, is_public, is_restricted, is_published, moderation_status, created_at'
          )
          .eq('is_public', true)
          .eq('is_restricted', false)
          .order('created_at', { ascending: false })
          .limit(500);

        if (studyErr) {
          const msg = String(studyErr.message || '');
          const missingCol =
            studyErr.code === '42703' ||
            studyErr.code === 'PGRST204' ||
            msg.toLowerCase().includes('extracted_text') ||
            msg.toLowerCase().includes('search_vector') ||
            msg.toLowerCase().includes('visibility');

          if (!missingCol) {
            res.status(500).json({
              error: 'health_check_failed',
              message: 'Failed to inspect study_notes extraction health.'
            });
            return;
          }

          studyNotesColumnsReady = false;
          const { data: baseRows, error: baseErr } = await supabase
            .from('study_notes')
            .select(
              'id, title, subject, course_code, file_url, storage_path, is_public, is_restricted, is_published, moderation_status, created_at'
            )
            .eq('is_public', true)
            .eq('is_restricted', false)
            .order('created_at', { ascending: false })
            .limit(500);

          if (baseErr) {
            res.status(500).json({
              error: 'health_check_failed',
              message: 'Failed to inspect study_notes table.'
            });
            return;
          }
          rows = baseRows;
        } else {
          rows = fullRows;
        }

        const publicRows = (Array.isArray(rows) ? rows : []).filter((r) =>
          isRowPublic(r as Record<string, unknown>)
        );

        let withExtractedText = 0;
        let withSearchVector = 0;
        let fullyIndexed = 0;
        const missingNotes: Array<{
          id: string;
          title: string;
          course_code: string;
          subject: string;
          missing_extracted_text: boolean;
          missing_search_vector: boolean;
        }> = [];

        for (const raw of publicRows) {
          const rec = raw as Record<string, unknown>;
          const hasText =
            studyNotesColumnsReady &&
            typeof rec.extracted_text === 'string' &&
            rec.extracted_text.trim().length > 0;
          const hasVector =
            studyNotesColumnsReady &&
            rec.search_vector !== null &&
            rec.search_vector !== undefined &&
            String(rec.search_vector).trim().length > 0;

          if (hasText) withExtractedText += 1;
          if (hasVector) withSearchVector += 1;
          if (hasText && hasVector) {
            fullyIndexed += 1;
          } else if (missingNotes.length < 15) {
            missingNotes.push({
              id: String(rec.id || ''),
              title: String(rec.title || 'Untitled Note'),
              course_code: String(rec.course_code || ''),
              subject: String(rec.subject || ''),
              missing_extracted_text: !hasText,
              missing_search_vector: !hasVector
            });
          }
        }

        const totalPublic = publicRows.length;
        res.json({
          schema_ready: !notesViewErr && !keysTableErr && studyNotesColumnsReady,
          schema_details: {
            notes_view_ready: !notesViewErr,
            connector_keys_table_ready: !keysTableErr,
            study_notes_columns_ready: studyNotesColumnsReady
          },
          total_public_notes: totalPublic,
          with_extracted_text: withExtractedText,
          with_search_vector: withSearchVector,
          fully_indexed: fullyIndexed,
          missing_extraction_count: Math.max(0, totalPublic - withExtractedText),
          missing_search_vector_count: Math.max(0, totalPublic - withSearchVector),
          missing_notes: missingNotes,
          checked_at: new Date().toISOString()
        });
      } catch {
        res.status(500).json({ error: 'health_check_failed', message: 'Failed to check database extraction health.' });
      }
    }
  );

  /**
   * POST /api/connector/backfill
   * Extracts clean plain text for public study_notes that currently have empty
   * extracted_text or missing search_vector, triggering search_vector generation.
   */
  router.post(
    '/backfill',
    requireSupabaseSessionUser,
    async (req: AuthenticatedUserRequest, res: Response) => {
      const supabase = getConnectorSupabaseClient();
      if (!supabase) {
        res.status(503).json({ error: 'connector_not_configured', message: 'Supabase credentials unavailable.' });
        return;
      }

      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const requestedLimit = Number(body.limit);
      const batchLimit =
        Number.isInteger(requestedLimit) && requestedLimit >= 1
          ? Math.min(MAX_BACKFILL_BATCH, requestedLimit)
          : 10;

      const requestedIds = Array.isArray(body.note_ids)
        ? body.note_ids
            .filter((x): x is string => typeof x === 'string' && SAFE_NOTE_ID_REGEX.test(x.trim()))
            .map((x) => x.trim())
            .slice(0, MAX_BACKFILL_BATCH)
        : [];

      try {
        let query = supabase
          .from('study_notes')
          .select(
            'id, title, subject, course_code, note_type, resource_type, visibility, extracted_text, search_vector, file_url, storage_path, file_name, description, summary, content, pages, is_public, is_restricted, is_published, moderation_status, created_at'
          )
          .eq('is_public', true)
          .eq('is_restricted', false)
          .order('created_at', { ascending: false })
          .limit(300);

        if (requestedIds.length > 0) {
          query = query.in('id', requestedIds);
        }

        const { data: rows, error: fetchErr } = await query;
        if (fetchErr) {
          const msg = String(fetchErr.message || '');
          const missingCol =
            fetchErr.code === '42703' ||
            fetchErr.code === 'PGRST204' ||
            msg.toLowerCase().includes('extracted_text') ||
            msg.toLowerCase().includes('search_vector') ||
            msg.toLowerCase().includes('visibility');
          res.status(missingCol ? 409 : 500).json({
            error: missingCol ? 'connector_schema_unavailable' : 'backfill_query_failed',
            message: missingCol
              ? 'study_notes connector columns (extracted_text / search_vector) do not exist yet. Apply supabase/migrations/20261206000000_ai_connector_retrieval_layer.sql in Supabase SQL Editor first.'
              : 'Unable to query public notes for backfill.'
          });
          return;
        }

        const candidates = (Array.isArray(rows) ? rows : []).filter((r) => {
          const rec = r as Record<string, unknown>;
          if (!isRowPublic(rec)) return false;
          const emptyText =
            typeof rec.extracted_text !== 'string' || rec.extracted_text.trim().length === 0;
          const emptyVector =
            rec.search_vector === null ||
            rec.search_vector === undefined ||
            String(rec.search_vector).trim().length === 0;
          return emptyText || emptyVector;
        });

        const batch = candidates.slice(0, batchLimit);
        let updated = 0;
        let skipped = 0;
        let failed = 0;
        const items: Array<{
          id: string;
          title: string;
          status: 'updated' | 'skipped' | 'failed';
          chars: number;
          source: 'pdf_storage' | 'pdf_url' | 'note_metadata' | 'none';
        }> = [];

        for (const raw of batch) {
          const rec = raw as Record<string, unknown>;
          const noteId = String(rec.id || '');
          const title = String(rec.title || 'Untitled Note');
          const fileName = String(rec.file_name || 'document.pdf');
          const storagePath = typeof rec.storage_path === 'string' ? rec.storage_path.trim() : '';
          const fileUrl = typeof rec.file_url === 'string' ? rec.file_url.trim() : '';

          let nextText = typeof rec.extracted_text === 'string' ? rec.extracted_text.trim() : '';
          let source: 'pdf_storage' | 'pdf_url' | 'note_metadata' | 'none' = 'none';

          try {
            if (!nextText && storagePath) {
              const { data: fileBlob, error: dlErr } = await supabase.storage
                .from('study-materials')
                .download(storagePath);
              if (!dlErr && fileBlob && fileBlob.size <= MAX_PDF_DOWNLOAD_BYTES) {
                const buf = new Uint8Array(await fileBlob.arrayBuffer());
                const extracted = await extractPlainTextFromBuffer(buf, 'application/pdf', fileName);
                if (extracted.trim().length > 0) {
                  nextText = extracted.trim();
                  source = 'pdf_storage';
                }
              }
            }

            if (!nextText && isAllowedSupabaseFileUrl(fileUrl)) {
              const controller = new AbortController();
              const timer = setTimeout(() => controller.abort(), 12000);
              try {
                const resp = await fetch(fileUrl, { signal: controller.signal });
                if (resp.ok) {
                  const contentLength = Number(resp.headers.get('content-length') || 0);
                  if (!contentLength || contentLength <= MAX_PDF_DOWNLOAD_BYTES) {
                    const buf = new Uint8Array(await resp.arrayBuffer());
                    if (buf.byteLength <= MAX_PDF_DOWNLOAD_BYTES) {
                      const mimeType = resp.headers.get('content-type') || 'application/pdf';
                      const extracted = await extractPlainTextFromBuffer(buf, mimeType, fileName);
                      if (extracted.trim().length > 0) {
                        nextText = extracted.trim();
                        source = 'pdf_url';
                      }
                    }
                  }
                }
              } finally {
                clearTimeout(timer);
              }
            }

            if (!nextText) {
              const fallbackBody = flattenPagesFallbackText(rec);
              if (fallbackBody) {
                nextText = sanitizeAcademicText(fallbackBody);
                source = 'note_metadata';
              } else {
                const metaText = [rec.title, rec.subject, rec.course_code]
                  .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
                  .join(' - ');
                if (metaText) {
                  nextText = sanitizeAcademicText(metaText);
                  source = 'note_metadata';
                }
              }
            }

            if (!nextText) {
              skipped += 1;
              items.push({ id: noteId, title, status: 'skipped', chars: 0, source: 'none' });
              continue;
            }

            const { error: updateErr } = await supabase
              .from('study_notes')
              .update({
                extracted_text: nextText,
                updated_at: new Date().toISOString()
              })
              .eq('id', noteId);

            if (updateErr) {
              failed += 1;
              items.push({ id: noteId, title, status: 'failed', chars: 0, source });
            } else {
              updated += 1;
              items.push({ id: noteId, title, status: 'updated', chars: nextText.length, source });
            }
          } catch {
            failed += 1;
            items.push({ id: noteId, title, status: 'failed', chars: 0, source: 'none' });
          }
        }

        res.json({
          processed: batch.length,
          updated,
          skipped,
          failed,
          remaining_missing: Math.max(0, candidates.length - batch.length),
          items
        });
      } catch {
        res.status(500).json({ error: 'backfill_failed', message: 'Unexpected error while backfilling notes.' });
      }
    }
  );

  /**
   * GET /api/connector/notes/search
   * Searches strictly public academic notes with FTS + metadata filters.
   */
  router.get(
    '/notes/search',
    requireConnectorApiKey,
    async (req: AuthenticatedConnectorRequest, res: Response) => {
      const supabase = getConnectorSupabaseClient();
      if (!supabase) {
        res.status(503).json({
          error: 'connector_not_configured',
          message: 'Supabase server credentials are not configured.'
        });
        return;
      }

      const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const rawSubject = typeof req.query.subject === 'string' ? req.query.subject.trim() : '';
      const rawCourseCode =
        typeof req.query.course_code === 'string' ? req.query.course_code.trim() : '';
      const rawDocumentType =
        typeof req.query.document_type === 'string' ? req.query.document_type.trim() : '';
      const rawLimit = req.query.limit;

      if (rawQuery.length > 200) {
        res.status(400).json({
          error: 'invalid_parameter',
          message: 'Query parameter "q" must not exceed 200 characters.'
        });
        return;
      }

      let limit = 5;
      if (rawLimit !== undefined) {
        const parsed = Number(rawLimit);
        if (!Number.isInteger(parsed) || parsed < 1) {
          res.status(400).json({
            error: 'invalid_parameter',
            message: 'Query parameter "limit" must be an integer between 1 and 10.'
          });
          return;
        }
        limit = Math.min(10, parsed);
      }

      const result = await executeAcademicNoteSearch(supabase, {
        q: rawQuery,
        subject: rawSubject,
        course_code: rawCourseCode,
        document_type: rawDocumentType,
        limit
      });
      res.status(result.status).json(result.body);
    }
  );

  /**
   * GET /api/connector/notes/:id
   * Fetches full sanitized extracted_text (chunked at 8,000 chars via ?page=)
   * and metadata for a single public academic note.
   */
  router.get(
    '/notes/:id',
    requireConnectorApiKey,
    async (req: AuthenticatedConnectorRequest, res: Response) => {
      const supabase = getConnectorSupabaseClient();
      if (!supabase) {
        res.status(503).json({
          error: 'connector_not_configured',
          message: 'Supabase server credentials are not configured.'
        });
        return;
      }

      const rawNoteId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const noteId = typeof rawNoteId === 'string' ? rawNoteId.trim() : '';

      let requestedPage = 1;
      if (req.query.page !== undefined) {
        const parsedPage = Number(req.query.page);
        if (!Number.isInteger(parsedPage) || parsedPage < 1) {
          res.status(400).json({
            error: 'invalid_parameter',
            message: 'Query parameter "page" must be a positive integer (>= 1).'
          });
          return;
        }
        requestedPage = parsedPage;
      }

      const result = await executeAcademicNoteRead(supabase, noteId, requestedPage);
      res.status(result.status).json(result.body);
    }
  );

  router.use((_req: Request, res: Response) => {
    res.status(404).json({
      error: 'not_found',
      message: 'Connector API endpoint not found.'
    });
  });

  return router;
}
