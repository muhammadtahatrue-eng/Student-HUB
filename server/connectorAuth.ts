import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { verifyOAuthAccessToken } from './connectorTokens.ts';

let cachedAdminClient: SupabaseClient | null = null;
let cachedSignature = '';

export function getSupabaseEnv(): { url: string; serviceRoleKey: string } {
  const url = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  return { url, serviceRoleKey };
}

export function getSupabaseAdmin(): SupabaseClient | null {
  const { url, serviceRoleKey } = getSupabaseEnv();
  if (!url || !serviceRoleKey) return null;
  const sig = `${url}|${serviceRoleKey.slice(0, 12)}`;
  if (cachedAdminClient && cachedSignature === sig) {
    return cachedAdminClient;
  }
  cachedAdminClient = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  cachedSignature = sig;
  return cachedAdminClient;
}

function isLocalHostname(host: string): boolean {
  const clean = host.split(':')[0].toLowerCase();
  return clean === 'localhost' || clean === '127.0.0.1' || clean === '0.0.0.0';
}

function isValidHostHeader(host: string): boolean {
  return /^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(host.trim());
}

/**
 * Resolves the canonical public base URL for OAuth metadata, OpenAPI server URLs,
 * and Remote MCP instructions. Always prefers the incoming public request Host
 * so Render, Cloud Run, Fly.io, and custom domains advertise their own live origin.
 */
export function resolvePublicServerUrl(req?: Request): string {
  if (req) {
    const forwardedHost = String(req.headers['x-forwarded-host'] || '')
      .split(',')[0]
      .trim();
    const rawHost = forwardedHost || String(req.get('host') || '').trim();
    const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
      .split(',')[0]
      .trim()
      .toLowerCase();

    if (rawHost && isValidHostHeader(rawHost)) {
      const proto =
        forwardedProto === 'https' || forwardedProto === 'http'
          ? forwardedProto
          : isLocalHostname(rawHost)
          ? 'http'
          : 'https';

      if (!isLocalHostname(rawHost)) {
        return `${proto}://${rawHost}`;
      }
      // If local host, allow explicit non-localhost XEUSAR_CONNECTOR_BASE_URL override if present
      const configuredBase = (process.env.XEUSAR_CONNECTOR_BASE_URL || '').trim().replace(/\/+$/, '');
      if (configuredBase && /^https?:\/\//i.test(configuredBase)) {
        try {
          const parsed = new URL(configuredBase);
          if (!isLocalHostname(parsed.hostname)) {
            return configuredBase;
          }
        } catch {
          // Ignore malformed env
        }
      }
      return `${proto}://${rawHost}`;
    }
  }

  const configuredBase = (process.env.XEUSAR_CONNECTOR_BASE_URL || '').trim().replace(/\/+$/, '');
  if (configuredBase && /^https?:\/\//i.test(configuredBase)) {
    return configuredBase;
  }
  const appUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (appUrl && /^https?:\/\//i.test(appUrl)) {
    return appUrl;
  }
  return 'http://127.0.0.1:3000';
}

export function hashConnectorApiKey(rawKey: string): string {
  const clean = (rawKey || '').trim();
  const pepper = (process.env.CONNECTOR_KEY_PEPPER || '').trim();
  const material = pepper ? `${pepper}:${clean}` : clean;
  return crypto.createHash('sha256').update(material, 'utf8').digest('hex');
}

export function generateRawConnectorApiKey(): { rawKey: string; prefix: string; keyHash: string } {
  const randomHex = crypto.randomBytes(24).toString('hex');
  const rawKey = `xeusar_live_${randomHex}`;
  const prefix = `${rawKey.slice(0, 18)}...`;
  const keyHash = hashConnectorApiKey(rawKey);
  return { rawKey, prefix, keyHash };
}

export interface ConnectorAuthContext {
  keyId: string;
  keyName: string;
  keyHash: string;
  scopes: string[];
  limit: number;
  remaining: number;
  resetEpoch: number;
  authMode: 'api_key' | 'oauth';
}

export interface AuthenticatedRequest extends Request {
  authUser?: User;
  connectorAuth?: ConnectorAuthContext;
}

export async function requireSupabaseUser(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const adminClient = getSupabaseAdmin();
  if (!adminClient) {
    res.status(503).json({
      error: 'supabase_admin_unconfigured',
      message: 'Server requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.'
    });
    return;
  }

  const authHeader = String(req.headers.authorization || '').trim();
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'unauthorized',
      message: 'Sign in with your Xeusar account to manage connector keys.'
    });
    return;
  }

  const jwt = authHeader.slice('Bearer '.length).trim();
  const { data, error } = await adminClient.auth.getUser(jwt);
  if (error || !data?.user?.id) {
    res.status(401).json({
      error: 'unauthorized',
      message: 'Session expired or invalid. Please sign in again.'
    });
    return;
  }

  req.authUser = data.user;
  next();
}

export async function verifyRawConnectorKeyAndRateLimit(
  rawKey: string
): Promise<
  | { ok: true; context: ConnectorAuthContext }
  | { ok: false; status: number; error: string; message: string; context?: ConnectorAuthContext }
> {
  const adminClient = getSupabaseAdmin();
  if (!adminClient) {
    return {
      ok: false,
      status: 503,
      error: 'supabase_admin_unconfigured',
      message: 'SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing on the server.'
    };
  }

  const keyHash = hashConnectorApiKey(rawKey);
  const { data, error } = await adminClient.rpc('verify_connector_api_key_and_rate_limit', {
    p_key_hash: keyHash,
    p_default_limit: 60
  });

  if (error) {
    return {
      ok: false,
      status: 500,
      error: 'connector_auth_rpc_failed',
      message: error.message || 'Failed to verify connector API key.'
    };
  }

  const payload = (data || {}) as {
    valid?: boolean;
    allowed?: boolean;
    reason?: string;
    key_id?: string;
    key_name?: string;
    scopes?: string[];
    limit?: number;
    remaining?: number;
    reset_epoch?: number;
  };

  if (!payload.valid) {
    return {
      ok: false,
      status: 401,
      error: 'invalid_api_key',
      message: 'Invalid or revoked Xeusar Connector API key.'
    };
  }

  const context: ConnectorAuthContext = {
    keyId: String(payload.key_id || ''),
    keyName: String(payload.key_name || 'Connector Key'),
    keyHash,
    scopes: Array.isArray(payload.scopes) ? payload.scopes : ['notes:read'],
    limit: Number(payload.limit || 60),
    remaining: Number(payload.remaining ?? 0),
    resetEpoch: Number(payload.reset_epoch || Math.floor(Date.now() / 1000) + 60),
    authMode: 'api_key'
  };

  if (!payload.allowed) {
    return {
      ok: false,
      status: 429,
      error: 'rate_limit_exceeded',
      message: `Rate limit exceeded (${context.limit} requests/minute).`,
      context
    };
  }

  return { ok: true, context };
}

export async function requireConnectorApiKey(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const baseUrl = resolvePublicServerUrl(req);
  const wwwAuthHeader = `Bearer resource_metadata="${baseUrl}/.well-known/oauth-protected-resource", scope="notes:read"`;

  const headerKey = String(req.headers['x-api-key'] || '').trim();
  const authHeader = String(req.headers.authorization || '').trim();
  const bearerToken = authHeader.startsWith('Bearer ')
    ? authHeader.slice('Bearer '.length).trim()
    : '';

  // Case 1: Explicit x-api-key or Bearer xeusar_live_... API key
  const rawApiKey = headerKey || (bearerToken.startsWith('xeusar_live_') ? bearerToken : '');
  if (rawApiKey) {
    const check = await verifyRawConnectorKeyAndRateLimit(rawApiKey);
    if (check.context) {
      res.setHeader('X-RateLimit-Limit', String(check.context.limit));
      res.setHeader('X-RateLimit-Remaining', String(check.context.remaining));
      res.setHeader('X-RateLimit-Reset', String(check.context.resetEpoch));
    }
    if (!check.ok) {
      if (check.status === 401) {
        res.setHeader('WWW-Authenticate', wwwAuthHeader);
      }
      res.status(check.status).json({ error: check.error, message: check.message });
      return;
    }
    req.connectorAuth = check.context;
    next();
    return;
  }

  // Case 2: OAuth 2.1 Bearer access token from claude.ai / ChatGPT Remote MCP
  if (bearerToken.startsWith('xeusar_oauth_at_')) {
    const oauthPayload = verifyOAuthAccessToken(bearerToken);
    if (!oauthPayload) {
      res.setHeader('WWW-Authenticate', wwwAuthHeader);
      res.status(401).json({
        error: 'invalid_token',
        message: 'OAuth access token is invalid or expired.'
      });
      return;
    }

    const adminClient = getSupabaseAdmin();
    if (!adminClient) {
      res.status(503).json({
        error: 'supabase_admin_unconfigured',
        message: 'Server Supabase configuration missing.'
      });
      return;
    }

    const { data, error } = await adminClient.rpc('verify_connector_api_key_and_rate_limit', {
      p_key_hash: oauthPayload.keyHash,
      p_default_limit: oauthPayload.rateLimit || 60
    });

    const rpcRes = (data || {}) as {
      valid?: boolean;
      allowed?: boolean;
      limit?: number;
      remaining?: number;
      reset_epoch?: number;
    };

    if (error || !rpcRes.valid) {
      res.setHeader('WWW-Authenticate', wwwAuthHeader);
      res.status(401).json({
        error: 'revoked_token',
        message: 'The underlying connector key for this OAuth token was revoked.'
      });
      return;
    }

    const limit = Number(rpcRes.limit || oauthPayload.rateLimit || 60);
    const remaining = Number(rpcRes.remaining ?? 0);
    const resetEpoch = Number(rpcRes.reset_epoch || Math.floor(Date.now() / 1000) + 60);

    res.setHeader('X-RateLimit-Limit', String(limit));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    res.setHeader('X-RateLimit-Reset', String(resetEpoch));

    if (!rpcRes.allowed) {
      res.status(429).json({
        error: 'rate_limit_exceeded',
        message: `Rate limit exceeded (${limit} requests/minute).`
      });
      return;
    }

    req.connectorAuth = {
      keyId: oauthPayload.keyId,
      keyName: oauthPayload.keyName,
      keyHash: oauthPayload.keyHash,
      scopes: oauthPayload.scopes,
      limit,
      remaining,
      resetEpoch,
      authMode: 'oauth'
    };
    next();
    return;
  }

  // Case 3: No credentials supplied -> 401 with MCP RFC 9728 OAuth challenge
  res.setHeader('WWW-Authenticate', wwwAuthHeader);
  res.status(401).json({
    error: 'unauthorized',
    message:
      'Authentication required. Provide an x-api-key header or authenticate via OAuth 2.1.'
  });
}
