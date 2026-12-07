import crypto from 'node:crypto';
import express, { type Request, type Response } from 'express';
import {
  type AuthenticatedRequest,
  generateRawConnectorApiKey,
  getSupabaseAdmin,
  requireConnectorApiKey,
  requireSupabaseUser,
  resolvePublicServerUrl,
  verifyRawConnectorKeyAndRateLimit
} from './connectorAuth.ts';
import {
  issueAuthorizationCode,
  issueOAuthTokenPair,
  verifyAuthorizationCode,
  verifyOAuthRefreshToken,
  verifyPkceS256
} from './connectorTokens.ts';
import {
  backfillMissingNoteTexts,
  getExtractionHealthReport,
  getPublicAcademicNoteById,
  searchPublicAcademicNotes
} from './noteRetrieval.ts';
import { buildConnectorOpenApiSpec } from './openapi.ts';
import { handleRemoteMcpGet, handleRemoteMcpPost } from './remoteMcp.ts';
import { isValidNoteId, isValidUuid } from './sanitization.ts';

const DEFAULT_ALLOWED_OAUTH_HOSTS = new Set<string>([
  'claude.ai',
  'www.claude.ai',
  'console.anthropic.com',
  'chatgpt.com',
  'chat.openai.com',
  'platform.openai.com',
  'gemini.google.com',
  'aistudio.google.com',
  'localhost',
  '127.0.0.1'
]);

function getAllowedRedirectHosts(req: Request): Set<string> {
  const allowed = new Set<string>(DEFAULT_ALLOWED_OAUTH_HOSTS);
  try {
    const selfUrl = new URL(resolvePublicServerUrl(req));
    allowed.add(selfUrl.hostname.toLowerCase());
  } catch {
    // Ignore URL parse error
  }
  const extraRaw = process.env.CONNECTOR_OAUTH_ALLOWED_REDIRECT_HOSTS || '';
  for (const part of extraRaw.split(',')) {
    const clean = part.trim().toLowerCase();
    if (clean) allowed.add(clean);
  }
  return allowed;
}

function isAllowedOAuthRedirectUri(rawUri: string, req: Request): boolean {
  if (!rawUri || typeof rawUri !== 'string') return false;
  try {
    const parsed = new URL(rawUri.trim());
    const host = parsed.hostname.toLowerCase();
    const isLocal = host === 'localhost' || host === '127.0.0.1';
    if (!isLocal && parsed.protocol !== 'https:') {
      return false;
    }
    if (isLocal && parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    const allowedHosts = getAllowedRedirectHosts(req);
    if (allowedHosts.has(host)) return true;
    // Also permit subdomains of claude.ai, openai.com, chatgpt.com, anthropic.com
    return (
      host.endsWith('.claude.ai') ||
      host.endsWith('.anthropic.com') ||
      host.endsWith('.chatgpt.com') ||
      host.endsWith('.openai.com')
    );
  } catch {
    return false;
  }
}

function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderOAuthAuthorizePage(params: {
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
  codeChallengeMethod: string;
  scope: string;
  resource: string;
  errorMessage?: string;
}): string {
  const errorBanner = params.errorMessage
    ? `<div style="padding:12px 14px;border-radius:12px;background:rgba(244,63,94,0.14);border:1px solid rgba(244,63,94,0.4);color:#fecdd3;font-size:13px;margin-bottom:16px;">${escapeHtml(
        params.errorMessage
      )}</div>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Authorize Xeusar AI Connector</title>
  <style>
    body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; background: #030305; color: #f8fafc; font-family: system-ui, -apple-system, sans-serif; padding: 20px; }
    .card { width: 100%; max-width: 440px; background: rgba(12, 16, 23, 0.92); border: 1px solid rgba(0, 240, 255, 0.28); border-radius: 22px; padding: 28px; box-shadow: 0 24px 60px rgba(0,0,0,0.85), 0 0 36px rgba(0,240,255,0.08); }
    .badge { display: inline-block; padding: 4px 12px; border-radius: 999px; background: rgba(0,240,255,0.12); border: 1px solid rgba(0,240,255,0.35); color: #00f0ff; font-size: 11px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; margin-bottom: 14px; }
    h1 { margin: 0 0 8px; font-size: 22px; font-weight: 800; }
    p { margin: 0 0 18px; font-size: 13px; color: #94a3b8; line-height: 1.55; }
    label { display: block; font-size: 12px; font-weight: 600; color: #cbd5e1; margin-bottom: 6px; }
    input[type="password"] { width: 100%; box-sizing: border-box; padding: 12px 14px; border-radius: 12px; background: #05070b; border: 1px solid rgba(255,255,255,0.16); color: #00f0ff; font-family: monospace; font-size: 13px; margin-bottom: 16px; }
    input[type="password"]:focus { outline: none; border-color: #00f0ff; }
    button { width: 100%; padding: 12px 16px; border: 0; border-radius: 999px; background: #00f0ff; color: #030305; font-size: 14px; font-weight: 800; cursor: pointer; box-shadow: 0 0 24px rgba(0,240,255,0.35); }
    button:hover { background: #67e8f9; }
    .meta { margin-top: 16px; padding-top: 14px; border-top: 1px solid rgba(255,255,255,0.08); font-size: 11px; color: #64748b; word-break: break-all; }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">Xeusar MCP OAuth 2.1</div>
    <h1>Connect AI Assistant</h1>
    <p>Enter an active read-only Xeusar Connector API Key (<code>xeusar_live_...</code>) from your <strong>AI Connector &amp; API</strong> panel to grant read-only access to public study notes.</p>
    ${errorBanner}
    <form method="POST" action="/api/connector/oauth/authorize">
      <input type="hidden" name="client_id" value="${escapeHtml(params.clientId)}" />
      <input type="hidden" name="redirect_uri" value="${escapeHtml(params.redirectUri)}" />
      <input type="hidden" name="state" value="${escapeHtml(params.state)}" />
      <input type="hidden" name="code_challenge" value="${escapeHtml(params.codeChallenge)}" />
      <input type="hidden" name="code_challenge_method" value="${escapeHtml(params.codeChallengeMethod)}" />
      <input type="hidden" name="scope" value="${escapeHtml(params.scope)}" />
      <input type="hidden" name="resource" value="${escapeHtml(params.resource)}" />
      <label for="api_key">Connector API Key</label>
      <input id="api_key" name="api_key" type="password" required placeholder="xeusar_live_..." autocomplete="off" />
      <button type="submit">Authorize Read-Only Access</button>
    </form>
    <div class="meta">
      Client: ${escapeHtml(params.clientId)}<br />
      Scope: ${escapeHtml(params.scope || 'notes:read')}
    </div>
  </div>
</body>
</html>`;
}

export function buildWellKnownRouter() {
  const router = express.Router();

  const handleProtectedResourceMetadata = (req: Request, res: Response) => {
    const baseUrl = resolvePublicServerUrl(req);
    res.status(200).json({
      resource: `${baseUrl}/api/connector/mcp`,
      authorization_servers: [baseUrl],
      scopes_supported: ['notes:read'],
      bearer_methods_supported: ['header'],
      resource_name: 'Xeusar Academic Study Archive MCP',
      resource_documentation: `${baseUrl}/api/connector/openapi.json`
    });
  };

  const handleAuthServerMetadata = (req: Request, res: Response) => {
    const baseUrl = resolvePublicServerUrl(req);
    res.status(200).json({
      issuer: baseUrl,
      authorization_endpoint: `${baseUrl}/api/connector/oauth/authorize`,
      token_endpoint: `${baseUrl}/api/connector/oauth/token`,
      registration_endpoint: `${baseUrl}/api/connector/oauth/register`,
      scopes_supported: ['notes:read'],
      response_types_supported: ['code'],
      response_modes_supported: ['query'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      token_endpoint_auth_methods_supported: ['none', 'client_secret_post'],
      code_challenge_methods_supported: ['S256'],
      service_documentation: `${baseUrl}/api/connector/openapi.json`
    });
  };

  router.get('/oauth-protected-resource', handleProtectedResourceMetadata);
  router.get('/oauth-protected-resource/api/connector/mcp', handleProtectedResourceMetadata);
  router.get('/oauth-authorization-server', handleAuthServerMetadata);
  router.get('/oauth-authorization-server/api/connector/mcp', handleAuthServerMetadata);
  router.get('/openid-configuration', handleAuthServerMetadata);

  return router;
}

export function buildConnectorRouter() {
  const router = express.Router();

  // ---------------------------------------------------------------------------
  // 1. PUBLIC HEALTH & OPENAPI SPEC
  // ---------------------------------------------------------------------------
  router.get('/health', (req: Request, res: Response) => {
    res.status(200).json({
      status: 'ok',
      service: 'xeusar-connector',
      base_url: resolvePublicServerUrl(req),
      timestamp: new Date().toISOString()
    });
  });

  router.get('/openapi.json', (req: Request, res: Response) => {
    const baseUrl = resolvePublicServerUrl(req);
    res.status(200).json(buildConnectorOpenApiSpec(baseUrl));
  });

  // ---------------------------------------------------------------------------
  // 2. REMOTE MCP (STREAMABLE HTTP + OAUTH 2.1 / API KEY GUARDED)
  // ---------------------------------------------------------------------------
  router.post('/mcp', requireConnectorApiKey, handleRemoteMcpPost);
  router.get('/mcp', requireConnectorApiKey, handleRemoteMcpGet);
  router.delete('/mcp', requireConnectorApiKey, (_req: Request, res: Response) => {
    res.status(200).json({ closed: true });
  });

  // ---------------------------------------------------------------------------
  // 3. OAUTH 2.1 + PKCE + DYNAMIC CLIENT REGISTRATION (FOR CLAUDE.AI / CHATGPT)
  // ---------------------------------------------------------------------------
  router.post('/oauth/register', (req: Request, res: Response) => {
    const body = (req.body || {}) as {
      client_name?: string;
      redirect_uris?: unknown;
      grant_types?: unknown;
      response_types?: unknown;
      scope?: string;
    };

    const rawRedirects = Array.isArray(body.redirect_uris) ? body.redirect_uris : [];
    const validRedirects = rawRedirects.filter(
      (u): u is string => typeof u === 'string' && isAllowedOAuthRedirectUri(u, req)
    );

    if (validRedirects.length === 0) {
      res.status(400).json({
        error: 'invalid_redirect_uri',
        error_description:
          'At least one HTTPS redirect_uri from an authorized AI connector domain is required.'
      });
      return;
    }

    const clientId = `xeusar_client_${crypto.randomBytes(12).toString('hex')}`;
    const clientName =
      typeof body.client_name === 'string' && body.client_name.trim()
        ? body.client_name.trim().slice(0, 120)
        : 'AI Assistant Connector';

    res.status(201).json({
      client_id: clientId,
      client_name: clientName,
      client_id_issued_at: Math.floor(Date.now() / 1000),
      redirect_uris: validRedirects,
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
      scope: typeof body.scope === 'string' && body.scope.trim() ? body.scope.trim() : 'notes:read'
    });
  });

  router.get('/oauth/authorize', (req: Request, res: Response) => {
    const clientId = String(req.query.client_id || '').trim();
    const redirectUri = String(req.query.redirect_uri || '').trim();
    const state = String(req.query.state || '').trim();
    const codeChallenge = String(req.query.code_challenge || '').trim();
    const codeChallengeMethod = String(req.query.code_challenge_method || 'S256').trim();
    const scope = String(req.query.scope || 'notes:read').trim();
    const resource = String(req.query.resource || '').trim();

    if (!clientId || !redirectUri || !isAllowedOAuthRedirectUri(redirectUri, req)) {
      res.status(400).send('Invalid or disallowed OAuth client_id / redirect_uri.');
      return;
    }

    if (!codeChallenge || codeChallengeMethod !== 'S256') {
      res.status(400).send('OAuth PKCE with code_challenge_method=S256 is required.');
      return;
    }

    res.status(200).type('html').send(
      renderOAuthAuthorizePage({
        clientId,
        redirectUri,
        state,
        codeChallenge,
        codeChallengeMethod,
        scope,
        resource
      })
    );
  });

  router.post(
    '/oauth/authorize',
    express.urlencoded({ extended: false }),
    async (req: Request, res: Response) => {
      const body = (req.body || {}) as Record<string, string>;
      const clientId = String(body.client_id || '').trim();
      const redirectUri = String(body.redirect_uri || '').trim();
      const state = String(body.state || '').trim();
      const codeChallenge = String(body.code_challenge || '').trim();
      const codeChallengeMethod = String(body.code_challenge_method || 'S256').trim();
      const scope = String(body.scope || 'notes:read').trim();
      const resource = String(body.resource || '').trim();
      const rawApiKey = String(body.api_key || '').trim();

      if (!clientId || !redirectUri || !isAllowedOAuthRedirectUri(redirectUri, req)) {
        res.status(400).send('Invalid or disallowed OAuth redirect_uri.');
        return;
      }

      if (!codeChallenge || codeChallengeMethod !== 'S256') {
        res.status(400).send('PKCE code_challenge_method=S256 is required.');
        return;
      }

      const check = await verifyRawConnectorKeyAndRateLimit(rawApiKey);
      if (!check.ok) {
        res.status(401).type('html').send(
          renderOAuthAuthorizePage({
            clientId,
            redirectUri,
            state,
            codeChallenge,
            codeChallengeMethod,
            scope,
            resource,
            errorMessage: check.message || 'Invalid or revoked API key.'
          })
        );
        return;
      }

      const authCode = issueAuthorizationCode({
        clientId,
        redirectUri,
        codeChallenge,
        codeChallengeMethod: 'S256',
        scope,
        resource: resource || undefined,
        keyId: check.context.keyId,
        keyName: check.context.keyName,
        keyHash: check.context.keyHash,
        scopes: check.context.scopes,
        rateLimit: check.context.limit
      });

      const target = new URL(redirectUri);
      target.searchParams.set('code', authCode);
      if (state) target.searchParams.set('state', state);
      res.redirect(302, target.toString());
    }
  );

  router.post(
    '/oauth/token',
    express.urlencoded({ extended: false }),
    async (req: Request, res: Response) => {
      const body = (req.body || {}) as Record<string, string>;
      const grantType = String(body.grant_type || '').trim();

      if (grantType === 'authorization_code') {
        const code = String(body.code || '').trim();
        const redirectUri = String(body.redirect_uri || '').trim();
        const codeVerifier = String(body.code_verifier || '').trim();
        const clientId = String(body.client_id || '').trim();

        const payload = verifyAuthorizationCode(code);
        if (!payload) {
          res.status(400).json({
            error: 'invalid_grant',
            error_description: 'Authorization code is invalid or expired.'
          });
          return;
        }

        if (clientId && clientId !== payload.clientId) {
          res.status(400).json({
            error: 'invalid_grant',
            error_description: 'client_id mismatch.'
          });
          return;
        }

        if (redirectUri && redirectUri !== payload.redirectUri) {
          res.status(400).json({
            error: 'invalid_grant',
            error_description: 'redirect_uri mismatch.'
          });
          return;
        }

        if (!verifyPkceS256(codeVerifier, payload.codeChallenge)) {
          res.status(400).json({
            error: 'invalid_grant',
            error_description: 'PKCE code_verifier verification failed.'
          });
          return;
        }

        const tokenPair = issueOAuthTokenPair({
          clientId: payload.clientId,
          scope: payload.scope || 'notes:read',
          keyId: payload.keyId,
          keyName: payload.keyName,
          keyHash: payload.keyHash,
          scopes: payload.scopes,
          rateLimit: payload.rateLimit
        });

        res.status(200).json(tokenPair);
        return;
      }

      if (grantType === 'refresh_token') {
        const refreshToken = String(body.refresh_token || '').trim();
        const payload = verifyOAuthRefreshToken(refreshToken);
        if (!payload) {
          res.status(400).json({
            error: 'invalid_grant',
            error_description: 'Refresh token is invalid or expired.'
          });
          return;
        }

        // Verify the underlying key is still active
        const adminClient = getSupabaseAdmin();
        if (adminClient) {
          const { data: keyRow } = await adminClient
            .from('connector_api_keys')
            .select('id, is_active, revoked_at')
            .eq('id', payload.keyId)
            .maybeSingle();
          if (!keyRow || !keyRow.is_active || keyRow.revoked_at) {
            res.status(400).json({
              error: 'invalid_grant',
              error_description: 'Associated connector API key has been revoked.'
            });
            return;
          }
        }

        const tokenPair = issueOAuthTokenPair({
          clientId: payload.clientId,
          scope: payload.scope || 'notes:read',
          keyId: payload.keyId,
          keyName: payload.keyName,
          keyHash: payload.keyHash,
          scopes: payload.scopes,
          rateLimit: payload.rateLimit
        });
        res.status(200).json(tokenPair);
        return;
      }

      res.status(400).json({
        error: 'unsupported_grant_type',
        error_description: 'Only authorization_code and refresh_token grants are supported.'
      });
    }
  );

  // ---------------------------------------------------------------------------
  // 4. API KEY & EXTRACTION MANAGEMENT (USER SUPABASE JWT AUTHENTICATED)
  // ---------------------------------------------------------------------------
  router.get('/keys', requireSupabaseUser, async (req: AuthenticatedRequest, res: Response) => {
    const adminClient = getSupabaseAdmin();
    const user = req.authUser;
    if (!adminClient || !user) {
      res.status(503).json({ error: 'service_unavailable', message: 'Supabase admin unavailable.' });
      return;
    }

    const { data, error } = await adminClient
      .from('connector_api_keys')
      .select(
        'id, name, key_prefix, owner_id, scopes, rate_limit_per_minute, is_active, last_used_at, revoked_at, created_at, updated_at'
      )
      .eq('owner_id', user.id)
      .order('created_at', { ascending: false })
      .limit(25);

    if (error) {
      res.status(500).json({
        error: 'keys_fetch_failed',
        message: error.message || 'Failed to load connector API keys.'
      });
      return;
    }

    res.status(200).json({
      keys: data || [],
      connector_base_url: resolvePublicServerUrl(req)
    });
  });

  router.post('/keys', requireSupabaseUser, async (req: AuthenticatedRequest, res: Response) => {
    const adminClient = getSupabaseAdmin();
    const user = req.authUser;
    if (!adminClient || !user) {
      res.status(503).json({ error: 'service_unavailable', message: 'Supabase admin unavailable.' });
      return;
    }

    const body = (req.body || {}) as { name?: unknown; rate_limit_per_minute?: unknown };
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (name.length < 2 || name.length > 120) {
      res.status(400).json({
        error: 'invalid_key_name',
        message: 'Key label must be between 2 and 120 characters.'
      });
      return;
    }

    const rateLimit = Math.min(1000, Math.max(1, Number(body.rate_limit_per_minute) || 60));

    const { count, error: countErr } = await adminClient
      .from('connector_api_keys')
      .select('id', { count: 'exact', head: true })
      .eq('owner_id', user.id);

    if (!countErr && typeof count === 'number' && count >= 25) {
      res.status(400).json({
        error: 'key_limit_reached',
        message: 'Maximum of 25 connector API keys per account reached.'
      });
      return;
    }

    const { rawKey, prefix, keyHash } = generateRawConnectorApiKey();

    const { data: inserted, error: insertErr } = await adminClient
      .from('connector_api_keys')
      .insert({
        name,
        key_prefix: prefix,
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
        error: 'key_create_failed',
        message: insertErr?.message || 'Failed to create connector API key.'
      });
      return;
    }

    res.status(201).json({
      key: inserted,
      raw_key: rawKey,
      connector_base_url: resolvePublicServerUrl(req)
    });
  });

  router.delete(
    '/keys/:id',
    requireSupabaseUser,
    async (req: AuthenticatedRequest, res: Response) => {
      const adminClient = getSupabaseAdmin();
      const user = req.authUser;
      const keyId = String(req.params.id || '').trim();

      if (!adminClient || !user) {
        res.status(503).json({ error: 'service_unavailable', message: 'Supabase admin unavailable.' });
        return;
      }

      if (!isValidUuid(keyId)) {
        res.status(400).json({ error: 'invalid_key_id', message: 'Invalid connector key ID.' });
        return;
      }

      const mode = String(req.query.mode || 'delete').toLowerCase();

      if (mode === 'revoke') {
        const { data, error } = await adminClient
          .from('connector_api_keys')
          .update({
            is_active: false,
            revoked_at: new Date().toISOString()
          })
          .eq('id', keyId)
          .eq('owner_id', user.id)
          .select('id')
          .maybeSingle();

        if (error) {
          res.status(500).json({ error: 'key_revoke_failed', message: error.message });
          return;
        }
        if (!data) {
          res.status(404).json({ error: 'not_found', message: 'Connector key not found.' });
          return;
        }
        res.status(200).json({ revoked: true, id: keyId });
        return;
      }

      const { data, error } = await adminClient
        .from('connector_api_keys')
        .delete()
        .eq('id', keyId)
        .eq('owner_id', user.id)
        .select('id')
        .maybeSingle();

      if (error) {
        res.status(500).json({ error: 'key_delete_failed', message: error.message });
        return;
      }
      if (!data) {
        res.status(404).json({ error: 'not_found', message: 'Connector key not found.' });
        return;
      }
      res.status(200).json({ deleted: true, id: keyId });
    }
  );

  router.get(
    '/extraction-health',
    requireSupabaseUser,
    async (_req: AuthenticatedRequest, res: Response) => {
      try {
        const health = await getExtractionHealthReport();
        res.status(200).json(health);
      } catch (err: any) {
        res.status(500).json({
          error: 'extraction_health_failed',
          message: err?.message || 'Failed to compute extraction health.'
        });
      }
    }
  );

  router.post(
    '/backfill',
    requireSupabaseUser,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const limit = Number((req.body as any)?.limit || 20);
        const summary = await backfillMissingNoteTexts(limit);
        res.status(200).json(summary);
      } catch (err: any) {
        res.status(500).json({
          error: 'backfill_failed',
          message: err?.message || 'Failed to run text backfill.'
        });
      }
    }
  );

  // ---------------------------------------------------------------------------
  // 5. READ-ONLY PUBLIC STUDY NOTE RETRIEVAL ENDPOINTS (API KEY / OAUTH)
  // ---------------------------------------------------------------------------
  router.get(
    '/notes/search',
    requireConnectorApiKey,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const result = await searchPublicAcademicNotes({
          query: typeof req.query.q === 'string' ? req.query.q : '',
          subject: typeof req.query.subject === 'string' ? req.query.subject : undefined,
          courseCode:
            typeof req.query.course_code === 'string' ? req.query.course_code : undefined,
          documentType:
            typeof req.query.document_type === 'string' ? req.query.document_type : undefined,
          limit: typeof req.query.limit === 'string' ? Number(req.query.limit) : 5
        });
        res.status(200).json(result);
      } catch (err: any) {
        res.status(500).json({
          error: 'search_failed',
          message: err?.message || 'Failed to search public academic notes.'
        });
      }
    }
  );

  router.get(
    '/notes/:id',
    requireConnectorApiKey,
    async (req: AuthenticatedRequest, res: Response) => {
      const noteId = String(req.params.id || '').trim();
      if (!isValidNoteId(noteId)) {
        res.status(400).json({
          error: 'invalid_note_id',
          message: 'Note ID contains invalid characters.'
        });
        return;
      }

      try {
        const note = await getPublicAcademicNoteById(noteId);
        if (!note) {
          res.status(404).json({
            error: 'note_not_found',
            message: `Public note '${noteId}' was not found.`
          });
          return;
        }
        res.status(200).json({ note });
      } catch (err: any) {
        res.status(500).json({
          error: 'note_fetch_failed',
          message: err?.message || 'Failed to retrieve academic note.'
        });
      }
    }
  );

  return router;
}

export const createConnectorRouter = buildConnectorRouter;

