import crypto from 'node:crypto';
import express, { type Request, type Response, type NextFunction } from 'express';
import {
  getConnectorSupabaseClient,
  requireConnectorApiKey,
  resolvePublicServerUrl,
  type AuthenticatedConnectorRequest
} from './connectorAuth.ts';
import {
  hashConnectorApiKey,
  sealConnectorToken,
  signHmacState,
  unsealConnectorToken,
  verifyPkceS256,
  type SealedOAuthAccessPayload,
  type SealedOAuthCodePayload
} from './connectorTokens.ts';
import {
  executeAcademicNoteRead,
  executeAcademicNoteSearch,
  GROUNDING_NOTICE
} from './noteRetrieval.ts';

const AUTH_CODE_TTL_MS = 5 * 60 * 1000;
const CONSENT_CHALLENGE_TTL_MS = 10 * 60 * 1000;
const ACCESS_TOKEN_TTL_SECONDS = 24 * 60 * 60;
const REFRESH_TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60;
const MAX_USED_CODE_ENTRIES = 5000;

const SUPPORTED_MCP_VERSIONS = new Set(['2025-03-26', '2024-11-05']);

const ALLOWED_OAUTH_REDIRECT_HOSTS = [
  'claude.ai',
  'claude.com',
  'chatgpt.com',
  'chat.openai.com',
  'platform.openai.com',
  'gemini.google.com',
  'aistudio.google.com',
  'cursor.sh',
  'cursor.com',
  'vscode.dev',
  'insiders.vscode.dev'
];

interface SealedClientPayload {
  typ: 'dcr_client';
  client_name: string;
  redirect_uris: string[];
  iat: number;
}

const usedAuthCodes = new Map<string, number>();

function markAuthCodeUsed(jti: string, expMs: number): void {
  const now = Date.now();
  if (usedAuthCodes.size >= MAX_USED_CODE_ENTRIES) {
    for (const [key, exp] of usedAuthCodes.entries()) {
      if (exp <= now || usedAuthCodes.size >= MAX_USED_CODE_ENTRIES) {
        usedAuthCodes.delete(key);
        if (usedAuthCodes.size < MAX_USED_CODE_ENTRIES - 500) break;
      }
    }
  }
  usedAuthCodes.set(jti, expMs);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getExtraAllowedRedirectHosts(req: Request): string[] {
  const hosts: string[] = [];
  try {
    const baseHost = new URL(resolvePublicServerUrl(req)).hostname.toLowerCase();
    if (baseHost) hosts.push(baseHost);
  } catch {
    // Ignore malformed base URL
  }
  const extraRaw = (process.env.CONNECTOR_OAUTH_ALLOWED_REDIRECT_HOSTS || '').trim();
  if (extraRaw) {
    for (const item of extraRaw.split(',')) {
      const cleaned = item.trim().toLowerCase();
      if (cleaned) hosts.push(cleaned);
    }
  }
  return hosts;
}

export function isAllowedOAuthRedirectUri(rawUri: string, req: Request): boolean {
  if (!rawUri || typeof rawUri !== 'string' || rawUri.length > 1024) return false;
  let parsed: URL;
  try {
    parsed = new URL(rawUri.trim());
  } catch {
    return false;
  }

  if (parsed.username || parsed.password) return false;
  const host = parsed.hostname.toLowerCase();

  if (parsed.protocol === 'http:') {
    return host === 'localhost' || host === '127.0.0.1';
  }

  if (parsed.protocol !== 'https:') {
    return false;
  }

  const allAllowed = [...ALLOWED_OAUTH_REDIRECT_HOSTS, ...getExtraAllowedRedirectHosts(req)];
  return allAllowed.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
}

function buildChallengeSignaturePayload(params: {
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  state: string;
  scope: string;
  challengeExp: string;
}): string {
  return [
    params.clientId,
    params.redirectUri,
    params.codeChallenge,
    params.state,
    params.scope,
    params.challengeExp
  ].join('\n');
}

function timingSafeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function renderConsentHtml(params: {
  clientName: string;
  clientId: string;
  redirectUri: string;
  redirectHost: string;
  codeChallenge: string;
  state: string;
  scope: string;
  challengeExp: string;
  challengeSig: string;
  errorMessage?: string;
}): string {
  const errorBlock = params.errorMessage
    ? `<div class="error" role="alert">${escapeHtml(params.errorMessage)}</div>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Authorize Xeusar Academic Connector</title>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #06080d;
      color: #f3f5f8;
    }
    .card {
      width: 100%;
      max-width: 440px;
      background: #0c1018;
      border: 1px solid rgba(255,255,255,0.12);
      border-radius: 16px;
      padding: 24px;
      box-shadow: 0 24px 60px rgba(0,0,0,0.65);
    }
    .badge {
      display: inline-block;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #22d3ee;
      margin-bottom: 10px;
    }
    h1 {
      margin: 0 0 8px;
      font-size: 19px;
      line-height: 1.3;
    }
    p {
      margin: 0 0 16px;
      font-size: 13px;
      line-height: 1.5;
      color: rgba(255,255,255,0.68);
    }
    .meta {
      background: rgba(255,255,255,0.03);
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 10px;
      padding: 12px;
      margin-bottom: 18px;
      font-size: 12px;
      line-height: 1.6;
    }
    .meta strong { color: #ffffff; }
    .meta code {
      color: #67e8f9;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11px;
    }
    label {
      display: block;
      font-size: 12px;
      font-weight: 600;
      margin-bottom: 6px;
      color: rgba(255,255,255,0.86);
    }
    input[type="password"] {
      width: 100%;
      min-height: 44px;
      padding: 10px 12px;
      border-radius: 10px;
      border: 1px solid rgba(255,255,255,0.16);
      background: #05070b;
      color: #ffffff;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 13px;
      margin-bottom: 14px;
    }
    input[type="password"]:focus {
      outline: none;
      border-color: #22d3ee;
    }
    .error {
      background: rgba(244, 63, 94, 0.14);
      border: 1px solid rgba(244, 63, 94, 0.35);
      color: #fecdd3;
      border-radius: 10px;
      padding: 10px 12px;
      font-size: 12px;
      margin-bottom: 14px;
    }
    button {
      width: 100%;
      min-height: 44px;
      border: 0;
      border-radius: 10px;
      background: #22d3ee;
      color: #04070a;
      font-weight: 700;
      font-size: 13px;
      cursor: pointer;
    }
    button:hover { background: #67e8f9; }
    .footnote {
      margin-top: 14px;
      margin-bottom: 0;
      font-size: 11px;
      color: rgba(255,255,255,0.48);
    }
  </style>
</head>
<body>
  <main class="card">
    <div class="badge">Xeusar MCP OAuth 2.1</div>
    <h1>Connect ${escapeHtml(params.clientName)}</h1>
    <p>Grant read-only access to search and read public academic study notes from your Xeusar connector.</p>
    <div class="meta">
      <div><strong>Redirect Target:</strong> <code>${escapeHtml(params.redirectHost)}</code></div>
      <div><strong>Requested Scope:</strong> <code>${escapeHtml(params.scope)}</code></div>
      <div><strong>Access Level:</strong> Public notes only (read-only)</div>
    </div>
    ${errorBlock}
    <form method="POST" action="/api/connector/oauth/authorize">
      <input type="hidden" name="client_id" value="${escapeHtml(params.clientId)}" />
      <input type="hidden" name="redirect_uri" value="${escapeHtml(params.redirectUri)}" />
      <input type="hidden" name="code_challenge" value="${escapeHtml(params.codeChallenge)}" />
      <input type="hidden" name="code_challenge_method" value="S256" />
      <input type="hidden" name="state" value="${escapeHtml(params.state)}" />
      <input type="hidden" name="scope" value="${escapeHtml(params.scope)}" />
      <input type="hidden" name="challenge_exp" value="${escapeHtml(params.challengeExp)}" />
      <input type="hidden" name="challenge_sig" value="${escapeHtml(params.challengeSig)}" />
      <label for="api_key">Paste your Xeusar Connector API Key</label>
      <input
        id="api_key"
        name="api_key"
        type="password"
        required
        autocomplete="off"
        placeholder="xeusar_live_..."
      />
      <button type="submit">Authorize Read-Only Connector</button>
    </form>
    <p class="footnote">
      Generate a Connector API Key inside Xeusar &rarr; AI Connector &amp; API. Revoking the key immediately revokes this OAuth connection.
    </p>
  </main>
</body>
</html>`;
}

function setConsentSecurityHeaders(res: Response): void {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'self' https: http://localhost:* http://127.0.0.1:*; base-uri 'none'; frame-ancestors 'none'"
  );
}

const MCP_TOOLS_LIST = [
  {
    name: 'search_academic_notes',
    title: 'Search Academic Notes',
    description:
      'Search verified public academic study notes, past papers, lab manuals, and summaries in Xeusar / StudyVault. Always call this first before read_academic_note to locate relevant public document IDs and matching snippets wrapped in <academic_record> delimiters.',
    inputSchema: {
      type: 'object',
      properties: {
        q: {
          type: 'string',
          description: 'Full-text search keywords or phrase (e.g., "discrete structures", "binary search trees").',
          maxLength: 200
        },
        subject: {
          type: 'string',
          description: 'Optional subject or discipline filter (e.g., "Computer Science", "Mathematics").',
          maxLength: 100
        },
        course_code: {
          type: 'string',
          description: 'Optional course code filter (e.g., "CS-201", "MATH-101").',
          maxLength: 40
        },
        document_type: {
          type: 'string',
          enum: ['Lecture Notes', 'Past Paper', 'Lab Manual', 'Summary', 'Cheat Sheet'],
          description: 'Optional academic material category filter.'
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 10,
          default: 5,
          description: 'Maximum results to return (default 5, max 10).'
        }
      },
      additionalProperties: false
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false
    }
  },
  {
    name: 'read_academic_note',
    title: 'Read Academic Note',
    description:
      'Read the full extracted plain text and academic metadata for a public note ID returned by search_academic_notes. Text over 8,000 characters is paginated via the page parameter; inspect pagination.total_pages and request subsequent pages when needed.',
    inputSchema: {
      type: 'object',
      properties: {
        id: {
          type: 'string',
          description: 'Unique public note identifier returned by search_academic_notes.',
          minLength: 1,
          maxLength: 128
        },
        page: {
          type: 'integer',
          minimum: 1,
          default: 1,
          description: '1-based page chunk index (8,000 chars per page).'
        }
      },
      required: ['id'],
      additionalProperties: false
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false
    }
  }
];

interface JsonRpcRequestPayload {
  jsonrpc?: unknown;
  id?: unknown;
  method?: unknown;
  params?: unknown;
}

async function handleSingleMcpMessage(
  msg: JsonRpcRequestPayload,
  res: Response
): Promise<{ isNotification: boolean; response?: Record<string, unknown> }> {
  const id = msg?.id;
  const hasId = id !== undefined && id !== null;
  const method = typeof msg?.method === 'string' ? msg.method : '';

  if (msg?.jsonrpc !== '2.0' || !method) {
    return {
      isNotification: false,
      response: {
        jsonrpc: '2.0',
        id: hasId ? id : null,
        error: { code: -32600, message: 'Invalid JSON-RPC 2.0 request.' }
      }
    };
  }

  // Notifications carry no id (or start with notifications/)
  if (!hasId || method.startsWith('notifications/')) {
    return { isNotification: true };
  }

  const params = msg.params && typeof msg.params === 'object' ? (msg.params as Record<string, unknown>) : {};

  switch (method) {
    case 'initialize': {
      const requestedVersion =
        typeof params.protocolVersion === 'string' ? params.protocolVersion.trim() : '';
      const protocolVersion = SUPPORTED_MCP_VERSIONS.has(requestedVersion)
        ? requestedVersion
        : '2025-03-26';

      res.setHeader('Mcp-Session-Id', crypto.randomUUID());
      res.setHeader('Mcp-Protocol-Version', protocolVersion);

      return {
        isNotification: false,
        response: {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion,
            capabilities: {
              tools: {
                listChanged: false
              }
            },
            serverInfo: {
              name: 'xeusar-academic-notes-mcp',
              version: '1.0.0'
            },
            instructions: GROUNDING_NOTICE
          }
        }
      };
    }

    case 'ping': {
      return {
        isNotification: false,
        response: {
          jsonrpc: '2.0',
          id,
          result: {}
        }
      };
    }

    case 'tools/list': {
      return {
        isNotification: false,
        response: {
          jsonrpc: '2.0',
          id,
          result: {
            tools: MCP_TOOLS_LIST
          }
        }
      };
    }

    case 'tools/call': {
      const toolName = typeof params.name === 'string' ? params.name.trim() : '';
      const args =
        params.arguments && typeof params.arguments === 'object'
          ? (params.arguments as Record<string, unknown>)
          : {};

      const supabase = getConnectorSupabaseClient();
      if (!supabase) {
        return {
          isNotification: false,
          response: {
            jsonrpc: '2.0',
            id,
            result: {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify(
                    {
                      error: 'connector_not_configured',
                      message: 'Supabase server credentials are not configured.'
                    },
                    null,
                    2
                  )
                }
              ],
              isError: true
            }
          }
        };
      }

      if (toolName === 'search_academic_notes') {
        const q = typeof args.q === 'string' ? args.q.slice(0, 200) : '';
        const subject = typeof args.subject === 'string' ? args.subject.slice(0, 100) : '';
        const courseCode = typeof args.course_code === 'string' ? args.course_code.slice(0, 40) : '';
        const docType = typeof args.document_type === 'string' ? args.document_type.slice(0, 40) : '';
        const rawLimit = Number(args.limit);
        const limit = Number.isInteger(rawLimit) && rawLimit >= 1 ? Math.min(10, rawLimit) : 5;

        const result = await executeAcademicNoteSearch(supabase, {
          q,
          subject,
          course_code: courseCode,
          document_type: docType,
          limit
        });

        return {
          isNotification: false,
          response: {
            jsonrpc: '2.0',
            id,
            result: {
              content: [{ type: 'text', text: JSON.stringify(result.body, null, 2) }],
              isError: !result.ok
            }
          }
        };
      }

      if (toolName === 'read_academic_note') {
        const noteId = typeof args.id === 'string' ? args.id.trim() : '';
        const rawPage = args.page === undefined ? 1 : Number(args.page);
        if (!Number.isInteger(rawPage) || rawPage < 1) {
          return {
            isNotification: false,
            response: {
              jsonrpc: '2.0',
              id,
              result: {
                content: [
                  {
                    type: 'text',
                    text: JSON.stringify(
                      {
                        error: 'invalid_parameter',
                        message: 'Argument "page" must be a positive integer (>= 1).'
                      },
                      null,
                      2
                    )
                  }
                ],
                isError: true
              }
            }
          };
        }

        const result = await executeAcademicNoteRead(supabase, noteId, rawPage);
        return {
          isNotification: false,
          response: {
            jsonrpc: '2.0',
            id,
            result: {
              content: [{ type: 'text', text: JSON.stringify(result.body, null, 2) }],
              isError: !result.ok
            }
          }
        };
      }

      return {
        isNotification: false,
        response: {
          jsonrpc: '2.0',
          id,
          error: {
            code: -32602,
            message: `Unknown tool: ${toolName || '(empty)'}`
          }
        }
      };
    }

    default: {
      return {
        isNotification: false,
        response: {
          jsonrpc: '2.0',
          id,
          error: {
            code: -32601,
            message: `Method not found: ${method}`
          }
        }
      };
    }
  }
}

/**
 * Remote MCP Streamable HTTP endpoint mounted at /api/connector/mcp.
 * Supports claude.ai Custom Connectors, ChatGPT MCP Connectors, and remote MCP clients.
 */
export function createRemoteMcpRouter(): express.Router {
  const router = express.Router();

  router.post(
    '/',
    requireConnectorApiKey,
    async (req: AuthenticatedConnectorRequest, res: Response) => {
      const protocolHeader = req.header('mcp-protocol-version');
      if (protocolHeader && SUPPORTED_MCP_VERSIONS.has(protocolHeader.trim())) {
        res.setHeader('Mcp-Protocol-Version', protocolHeader.trim());
      }

      const body = req.body;
      if (!body || typeof body !== 'object') {
        res.status(400).json({
          jsonrpc: '2.0',
          id: null,
          error: { code: -32700, message: 'Invalid JSON-RPC payload.' }
        });
        return;
      }

      try {
        if (Array.isArray(body)) {
          if (body.length === 0 || body.length > 25) {
            res.status(400).json({
              jsonrpc: '2.0',
              id: null,
              error: { code: -32600, message: 'Batch request must contain 1 to 25 messages.' }
            });
            return;
          }

          const replies: Record<string, unknown>[] = [];
          for (const item of body) {
            const outcome = await handleSingleMcpMessage(
              item && typeof item === 'object' ? (item as JsonRpcRequestPayload) : {},
              res
            );
            if (!outcome.isNotification && outcome.response) {
              replies.push(outcome.response);
            }
          }

          if (replies.length === 0) {
            res.status(202).end();
            return;
          }
          res.status(200).json(replies);
          return;
        }

        const outcome = await handleSingleMcpMessage(body as JsonRpcRequestPayload, res);
        if (outcome.isNotification || !outcome.response) {
          res.status(202).end();
          return;
        }
        res.status(200).json(outcome.response);
      } catch {
        res.status(500).json({
          jsonrpc: '2.0',
          id: null,
          error: { code: -32603, message: 'Internal MCP server error.' }
        });
      }
    }
  );

  router.get('/', requireConnectorApiKey, (_req: AuthenticatedConnectorRequest, res: Response) => {
    res.setHeader('Allow', 'POST, DELETE, OPTIONS');
    res.status(405).json({
      error: 'method_not_allowed',
      message: 'This remote MCP server uses Streamable HTTP over POST.'
    });
  });

  router.delete('/', (_req: Request, res: Response) => {
    res.status(204).end();
  });

  return router;
}

/**
 * OAuth 2.1 + PKCE S256 + RFC 7591 Dynamic Client Registration router
 * mounted at /api/connector/oauth.
 */
export function createOAuthRouter(): express.Router {
  const router = express.Router();
  router.use(express.urlencoded({ extended: false }));

  // RFC 7591 Dynamic Client Registration
  router.post('/register', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const rawRedirectUris = Array.isArray(body.redirect_uris) ? body.redirect_uris : [];

    if (rawRedirectUris.length === 0 || rawRedirectUris.length > 10) {
      res.status(400).json({
        error: 'invalid_client_metadata',
        error_description: 'redirect_uris must be a non-empty array of up to 10 allowed redirect URLs.'
      });
      return;
    }

    const validatedRedirects: string[] = [];
    for (const candidate of rawRedirectUris) {
      if (typeof candidate !== 'string' || !isAllowedOAuthRedirectUri(candidate, req)) {
        res.status(400).json({
          error: 'invalid_redirect_uri',
          error_description: 'One or more redirect_uris are not on the allowed AI connector redirect list.'
        });
        return;
      }
      validatedRedirects.push(candidate.trim());
    }

    const rawClientName =
      typeof body.client_name === 'string' && body.client_name.trim()
        ? body.client_name.replace(/\s+/g, ' ').trim().slice(0, 120)
        : 'Remote AI Connector';

    const issuedAt = Math.floor(Date.now() / 1000);
    const sealedClientId = sealConnectorToken('xeusar_client_', {
      typ: 'dcr_client',
      client_name: rawClientName,
      redirect_uris: validatedRedirects,
      iat: issuedAt
    } satisfies SealedClientPayload);

    if (!sealedClientId) {
      res.status(503).json({
        error: 'server_error',
        error_description: 'OAuth signing credentials are not configured on the server.'
      });
      return;
    }

    res.status(201).json({
      client_id: sealedClientId,
      client_id_issued_at: issuedAt,
      client_name: rawClientName,
      redirect_uris: validatedRedirects,
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
      scope: 'notes:read'
    });
  });

  // OAuth 2.1 Authorization Endpoint (Consent Screen)
  router.get('/authorize', (req: Request, res: Response) => {
    setConsentSecurityHeaders(res);

    const responseType = typeof req.query.response_type === 'string' ? req.query.response_type.trim() : '';
    const clientId = typeof req.query.client_id === 'string' ? req.query.client_id.trim() : '';
    const redirectUri = typeof req.query.redirect_uri === 'string' ? req.query.redirect_uri.trim() : '';
    const codeChallenge = typeof req.query.code_challenge === 'string' ? req.query.code_challenge.trim() : '';
    const codeChallengeMethod =
      typeof req.query.code_challenge_method === 'string'
        ? req.query.code_challenge_method.trim()
        : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const scope =
      typeof req.query.scope === 'string' && req.query.scope.trim()
        ? req.query.scope.trim().slice(0, 120)
        : 'notes:read';

    if (responseType !== 'code') {
      res.status(400).json({ error: 'unsupported_response_type', error_description: 'response_type must be code.' });
      return;
    }

    if (!isAllowedOAuthRedirectUri(redirectUri, req)) {
      res.status(400).json({
        error: 'invalid_redirect_uri',
        error_description: 'redirect_uri is missing or not allowed.'
      });
      return;
    }

    let clientName = 'AI Assistant';
    if (clientId.startsWith('xeusar_client_')) {
      const sealedClient = unsealConnectorToken<SealedClientPayload>(clientId, 'xeusar_client_');
      if (
        !sealedClient ||
        sealedClient.typ !== 'dcr_client' ||
        !Array.isArray(sealedClient.redirect_uris) ||
        !sealedClient.redirect_uris.includes(redirectUri)
      ) {
        res.status(400).json({
          error: 'invalid_client',
          error_description: 'client_id is invalid or redirect_uri does not match registered URIs.'
        });
        return;
      }
      clientName = sealedClient.client_name || clientName;
    }

    if (codeChallengeMethod !== 'S256' || !/^[A-Za-z0-9_-]{43,128}$/.test(codeChallenge)) {
      res.status(400).json({
        error: 'invalid_request',
        error_description: 'PKCE code_challenge with code_challenge_method=S256 is required.'
      });
      return;
    }

    const challengeExp = String(Date.now() + CONSENT_CHALLENGE_TTL_MS);
    const challengeSig = signHmacState(
      buildChallengeSignaturePayload({
        clientId,
        redirectUri,
        codeChallenge,
        state,
        scope,
        challengeExp
      })
    );

    if (!challengeSig) {
      res.status(503).json({
        error: 'server_error',
        error_description: 'OAuth signing key is not configured on the server.'
      });
      return;
    }

    const redirectHost = new URL(redirectUri).host;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.status(200).send(
      renderConsentHtml({
        clientName,
        clientId,
        redirectUri,
        redirectHost,
        codeChallenge,
        state,
        scope,
        challengeExp,
        challengeSig
      })
    );
  });

  // OAuth 2.1 Consent Form Submission
  router.post('/authorize', async (req: Request, res: Response) => {
    setConsentSecurityHeaders(res);

    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const clientId = typeof body.client_id === 'string' ? body.client_id.trim() : '';
    const redirectUri = typeof body.redirect_uri === 'string' ? body.redirect_uri.trim() : '';
    const codeChallenge = typeof body.code_challenge === 'string' ? body.code_challenge.trim() : '';
    const codeChallengeMethod =
      typeof body.code_challenge_method === 'string' ? body.code_challenge_method.trim() : '';
    const state = typeof body.state === 'string' ? body.state : '';
    const scope = typeof body.scope === 'string' && body.scope.trim() ? body.scope.trim() : 'notes:read';
    const challengeExp = typeof body.challenge_exp === 'string' ? body.challenge_exp.trim() : '';
    const challengeSig = typeof body.challenge_sig === 'string' ? body.challenge_sig.trim() : '';
    const rawApiKey = typeof body.api_key === 'string' ? body.api_key.trim() : '';

    if (
      !isAllowedOAuthRedirectUri(redirectUri, req) ||
      codeChallengeMethod !== 'S256' ||
      !/^[A-Za-z0-9_-]{43,128}$/.test(codeChallenge)
    ) {
      res.status(400).json({ error: 'invalid_request', error_description: 'Invalid authorization payload.' });
      return;
    }

    const expectedSig = signHmacState(
      buildChallengeSignaturePayload({
        clientId,
        redirectUri,
        codeChallenge,
        state,
        scope,
        challengeExp
      })
    );
    const expMs = Number(challengeExp);
    if (
      !expectedSig ||
      !challengeSig ||
      !timingSafeEqualString(expectedSig, challengeSig) ||
      !Number.isFinite(expMs) ||
      expMs <= Date.now()
    ) {
      res.status(400).json({
        error: 'invalid_request',
        error_description: 'Authorization session expired or tampered. Start the connection flow again from your AI client.'
      });
      return;
    }

    let clientName = 'AI Assistant';
    if (clientId.startsWith('xeusar_client_')) {
      const sealedClient = unsealConnectorToken<SealedClientPayload>(clientId, 'xeusar_client_');
      if (
        !sealedClient ||
        sealedClient.typ !== 'dcr_client' ||
        !sealedClient.redirect_uris.includes(redirectUri)
      ) {
        res.status(400).json({ error: 'invalid_client', error_description: 'Invalid client_id or redirect_uri.' });
        return;
      }
      clientName = sealedClient.client_name || clientName;
    }

    const redirectHost = new URL(redirectUri).host;
    const renderFormError = (statusCode: number, message: string) => {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.status(statusCode).send(
        renderConsentHtml({
          clientName,
          clientId,
          redirectUri,
          redirectHost,
          codeChallenge,
          state,
          scope,
          challengeExp,
          challengeSig,
          errorMessage: message
        })
      );
    };

    if (!rawApiKey || rawApiKey.length < 16 || rawApiKey.length > 256) {
      renderFormError(400, 'Please paste a valid Xeusar Connector API key (xeusar_live_...).');
      return;
    }

    const supabase = getConnectorSupabaseClient();
    if (!supabase) {
      renderFormError(503, 'Supabase server credentials are not configured on the backend.');
      return;
    }

    const keyHash = hashConnectorApiKey(rawApiKey);
    try {
      const { data: keyRow, error: keyErr } = await supabase
        .from('connector_api_keys')
        .select('id, is_active, revoked_at')
        .eq('key_hash', keyHash)
        .eq('is_active', true)
        .is('revoked_at', null)
        .maybeSingle();

      if (keyErr) {
        renderFormError(500, 'Unable to verify API key against Supabase right now.');
        return;
      }
      if (!keyRow) {
        renderFormError(401, 'Invalid, inactive, or revoked Connector API key.');
        return;
      }

      const authCodePayload: SealedOAuthCodePayload = {
        typ: 'auth_code',
        jti: crypto.randomUUID(),
        keyHash,
        clientId,
        redirectUri,
        codeChallenge,
        scope,
        exp: Date.now() + AUTH_CODE_TTL_MS
      };

      const code = sealConnectorToken('xeusar_code_', authCodePayload);
      if (!code) {
        renderFormError(503, 'OAuth signing credentials are unavailable.');
        return;
      }

      const redirectTarget = new URL(redirectUri);
      redirectTarget.searchParams.set('code', code);
      if (state) {
        redirectTarget.searchParams.set('state', state);
      }

      res.redirect(302, redirectTarget.toString());
    } catch {
      renderFormError(500, 'Unexpected error verifying API key.');
    }
  });

  // OAuth 2.1 Token Endpoint
  router.post('/token', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Pragma', 'no-cache');

    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const grantType = typeof body.grant_type === 'string' ? body.grant_type.trim() : '';

    const supabase = getConnectorSupabaseClient();
    if (!supabase) {
      res.status(503).json({
        error: 'server_error',
        error_description: 'Supabase credentials are not configured on the server.'
      });
      return;
    }

    if (grantType === 'authorization_code') {
      const code = typeof body.code === 'string' ? body.code.trim() : '';
      const codeVerifier = typeof body.code_verifier === 'string' ? body.code_verifier.trim() : '';
      const redirectUri = typeof body.redirect_uri === 'string' ? body.redirect_uri.trim() : '';

      const payload = unsealConnectorToken<SealedOAuthCodePayload>(code, 'xeusar_code_');
      if (
        !payload ||
        payload.typ !== 'auth_code' ||
        typeof payload.exp !== 'number' ||
        payload.exp <= Date.now()
      ) {
        res.status(400).json({ error: 'invalid_grant', error_description: 'Authorization code is invalid or expired.' });
        return;
      }

      if (usedAuthCodes.has(payload.jti)) {
        res.status(400).json({ error: 'invalid_grant', error_description: 'Authorization code has already been used.' });
        return;
      }

      if (redirectUri && payload.redirectUri !== redirectUri) {
        res.status(400).json({ error: 'invalid_grant', error_description: 'redirect_uri mismatch.' });
        return;
      }

      if (!verifyPkceS256(codeVerifier, payload.codeChallenge)) {
        res.status(400).json({ error: 'invalid_grant', error_description: 'PKCE code_verifier check failed.' });
        return;
      }

      const { data: keyRow, error: keyErr } = await supabase
        .from('connector_api_keys')
        .select('id')
        .eq('key_hash', payload.keyHash)
        .eq('is_active', true)
        .is('revoked_at', null)
        .maybeSingle();

      if (keyErr || !keyRow) {
        res.status(400).json({ error: 'invalid_grant', error_description: 'Underlying connector API key is inactive or revoked.' });
        return;
      }

      markAuthCodeUsed(payload.jti, payload.exp);

      const nowMs = Date.now();
      const accessToken = sealConnectorToken('xeusar_oauth_', {
        typ: 'access',
        jti: crypto.randomUUID(),
        keyHash: payload.keyHash,
        clientId: payload.clientId,
        scope: payload.scope || 'notes:read',
        exp: nowMs + ACCESS_TOKEN_TTL_SECONDS * 1000
      } satisfies SealedOAuthAccessPayload);

      const refreshToken = sealConnectorToken('xeusar_refresh_', {
        typ: 'refresh',
        jti: crypto.randomUUID(),
        keyHash: payload.keyHash,
        clientId: payload.clientId,
        scope: payload.scope || 'notes:read',
        exp: nowMs + REFRESH_TOKEN_TTL_SECONDS * 1000
      } satisfies SealedOAuthAccessPayload);

      if (!accessToken || !refreshToken) {
        res.status(503).json({ error: 'server_error', error_description: 'Unable to mint OAuth tokens.' });
        return;
      }

      res.status(200).json({
        access_token: accessToken,
        token_type: 'Bearer',
        expires_in: ACCESS_TOKEN_TTL_SECONDS,
        refresh_token: refreshToken,
        scope: payload.scope || 'notes:read'
      });
      return;
    }

    if (grantType === 'refresh_token') {
      const incomingRefresh = typeof body.refresh_token === 'string' ? body.refresh_token.trim() : '';
      const payload = unsealConnectorToken<SealedOAuthAccessPayload>(incomingRefresh, 'xeusar_refresh_');

      if (
        !payload ||
        payload.typ !== 'refresh' ||
        typeof payload.exp !== 'number' ||
        payload.exp <= Date.now()
      ) {
        res.status(400).json({ error: 'invalid_grant', error_description: 'Refresh token is invalid or expired.' });
        return;
      }

      const { data: keyRow, error: keyErr } = await supabase
        .from('connector_api_keys')
        .select('id')
        .eq('key_hash', payload.keyHash)
        .eq('is_active', true)
        .is('revoked_at', null)
        .maybeSingle();

      if (keyErr || !keyRow) {
        res.status(400).json({ error: 'invalid_grant', error_description: 'Underlying connector API key is inactive or revoked.' });
        return;
      }

      const nowMs = Date.now();
      const accessToken = sealConnectorToken('xeusar_oauth_', {
        typ: 'access',
        jti: crypto.randomUUID(),
        keyHash: payload.keyHash,
        clientId: payload.clientId,
        scope: payload.scope || 'notes:read',
        exp: nowMs + ACCESS_TOKEN_TTL_SECONDS * 1000
      } satisfies SealedOAuthAccessPayload);

      const refreshToken = sealConnectorToken('xeusar_refresh_', {
        typ: 'refresh',
        jti: crypto.randomUUID(),
        keyHash: payload.keyHash,
        clientId: payload.clientId,
        scope: payload.scope || 'notes:read',
        exp: nowMs + REFRESH_TOKEN_TTL_SECONDS * 1000
      } satisfies SealedOAuthAccessPayload);

      if (!accessToken || !refreshToken) {
        res.status(503).json({ error: 'server_error', error_description: 'Unable to rotate OAuth tokens.' });
        return;
      }

      res.status(200).json({
        access_token: accessToken,
        token_type: 'Bearer',
        expires_in: ACCESS_TOKEN_TTL_SECONDS,
        refresh_token: refreshToken,
        scope: payload.scope || 'notes:read'
      });
      return;
    }

    res.status(400).json({
      error: 'unsupported_grant_type',
      error_description: 'Only authorization_code and refresh_token grants are supported.'
    });
  });

  return router;
}

/**
 * RFC 9728 Protected Resource Metadata + RFC 8414 OAuth Authorization Server Metadata
 * mounted at /.well-known on server.ts and vite.config.ts.
 */
export function createWellKnownOAuthRouter(): express.Router {
  const router = express.Router();

  router.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Mcp-Protocol-Version');
    res.setHeader('Cache-Control', 'public, max-age=300');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  const handleProtectedResource = (req: Request, res: Response) => {
    const baseUrl = resolvePublicServerUrl(req);
    res.json({
      resource: `${baseUrl}/api/connector/mcp`,
      authorization_servers: [baseUrl],
      scopes_supported: ['notes:read'],
      bearer_methods_supported: ['header'],
      resource_name: 'Xeusar Academic Notes MCP',
      resource_documentation: `${baseUrl}/api/connector/openapi.json`
    });
  };

  router.get('/oauth-protected-resource', handleProtectedResource);
  router.get('/oauth-protected-resource/*', handleProtectedResource);

  const handleAuthorizationServer = (req: Request, res: Response) => {
    const baseUrl = resolvePublicServerUrl(req);
    res.json({
      issuer: baseUrl,
      authorization_endpoint: `${baseUrl}/api/connector/oauth/authorize`,
      token_endpoint: `${baseUrl}/api/connector/oauth/token`,
      registration_endpoint: `${baseUrl}/api/connector/oauth/register`,
      scopes_supported: ['notes:read'],
      response_types_supported: ['code'],
      response_modes_supported: ['query'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none', 'client_secret_post'],
      service_documentation: `${baseUrl}/api/connector/openapi.json`
    });
  };

  router.get('/oauth-authorization-server', handleAuthorizationServer);
  router.get('/oauth-authorization-server/*', handleAuthorizationServer);
  router.get('/openid-configuration', handleAuthorizationServer);
  router.get('/openid-configuration/*', handleAuthorizationServer);

  return router;
}
