import crypto from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { NextFunction, Request, Response } from 'express';
import {
  hashConnectorApiKey,
  unsealConnectorToken,
  type SealedOAuthAccessPayload
} from './connectorTokens.ts';

export { hashConnectorApiKey };

const DEFAULT_RATE_LIMIT_PER_MINUTE = 60;
const RATE_WINDOW_MS = 60_000;

export interface ConnectorAuthContext {
  keyId: string;
  keyName: string;
  scopes: string[];
  rateLimit: number;
  remaining: number;
  resetEpoch: number;
}

export interface AuthenticatedConnectorRequest extends Request {
  connectorAuth?: ConnectorAuthContext;
}

export interface AuthenticatedUserContext {
  id: string;
  email: string;
  isAdmin: boolean;
}

export interface AuthenticatedUserRequest extends Request {
  supabaseUser?: AuthenticatedUserContext;
}

interface LocalRateBucket {
  windowStartMs: number;
  count: number;
}

const localRateBuckets = new Map<string, LocalRateBucket>();
let cachedAdminClient: SupabaseClient | null = null;
let cachedAdminSignature = '';

function isValidHttpUrl(urlValue: string | undefined): boolean {
  if (!urlValue) return false;
  try {
    const parsed = new URL(urlValue.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function resolvePublicServerUrl(req: Request): string {
  const forwardedProto = req.header('x-forwarded-proto');
  const proto = forwardedProto ? forwardedProto.split(',')[0].trim() : req.protocol || 'http';
  const rawHost = (req.header('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();

  const configuredConnectorUrl = (process.env.XEUSAR_CONNECTOR_BASE_URL || '').trim();
  if (
    configuredConnectorUrl &&
    (configuredConnectorUrl.startsWith('http://') || configuredConnectorUrl.startsWith('https://'))
  ) {
    const isLocalOverride =
      configuredConnectorUrl.includes('127.0.0.1') || configuredConnectorUrl.includes('localhost');
    const isIncomingLocal =
      !rawHost || rawHost.startsWith('127.0.0.1') || rawHost.startsWith('localhost');
    if (!isLocalOverride || isIncomingLocal) {
      return configuredConnectorUrl.replace(/\/+$/, '');
    }
  }

  if (rawHost) {
    return `${proto}://${rawHost}`.replace(/\/+$/, '');
  }

  const configured = (process.env.APP_URL || '').trim();
  if (
    configured &&
    configured !== 'MY_APP_URL' &&
    (configured.startsWith('http://') || configured.startsWith('https://'))
  ) {
    return configured.replace(/\/+$/, '');
  }

  return 'http://localhost:3000';
}

export function getConnectorSupabaseUrl(): string {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  return isValidHttpUrl(url) ? url.replace(/\/+$/, '') : '';
}

/**
 * Returns a server-only Supabase admin client using SUPABASE_SERVICE_ROLE_KEY.
 * Returns null if required server credentials are not configured (fails closed).
 */
export function getConnectorSupabaseClient(): SupabaseClient | null {
  const url = getConnectorSupabaseUrl();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  if (
    !url ||
    !serviceRoleKey ||
    serviceRoleKey === 'your-service-role-key'
  ) {
    return null;
  }

  const sig = `${url}::${crypto.createHash('sha256').update(serviceRoleKey).digest('hex')}`;
  if (cachedAdminClient && cachedAdminSignature === sig) {
    return cachedAdminClient;
  }

  cachedAdminClient = createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false
    }
  });
  cachedAdminSignature = sig;
  return cachedAdminClient;
}

function checkLocalRateLimit(
  bucketKey: string,
  limitPerMinute: number
): { allowed: boolean; count: number; remaining: number; resetEpoch: number } {
  const nowMs = Date.now();
  const currentWindowStart = Math.floor(nowMs / RATE_WINDOW_MS) * RATE_WINDOW_MS;

  // Opportunistic cleanup of stale buckets
  if (localRateBuckets.size > 1000) {
    for (const [k, entry] of localRateBuckets.entries()) {
      if (entry.windowStartMs < currentWindowStart - RATE_WINDOW_MS) {
        localRateBuckets.delete(k);
      }
    }
  }

  const existing = localRateBuckets.get(bucketKey);
  let count = 1;
  if (existing && existing.windowStartMs === currentWindowStart) {
    count = existing.count + 1;
  }
  localRateBuckets.set(bucketKey, { windowStartMs: currentWindowStart, count });

  const remaining = Math.max(0, limitPerMinute - count);
  const resetEpoch = Math.floor((currentWindowStart + RATE_WINDOW_MS) / 1000);

  return {
    allowed: count <= limitPerMinute,
    count,
    remaining,
    resetEpoch
  };
}

function setRateLimitHeaders(
  res: Response,
  limit: number,
  remaining: number,
  resetEpoch: number
): void {
  res.setHeader('X-RateLimit-Limit', String(limit));
  res.setHeader('X-RateLimit-Remaining', String(remaining));
  res.setHeader('X-RateLimit-Reset', String(resetEpoch));
}

function sendConnectorUnauthorized(
  req: Request,
  res: Response,
  message: string,
  oauthError?: 'invalid_token' | 'insufficient_scope'
): void {
  const baseUrl = resolvePublicServerUrl(req);
  const resourceMetadataUrl = `${baseUrl}/.well-known/oauth-protected-resource`;
  const parts = [`Bearer resource_metadata="${resourceMetadataUrl}"`, 'scope="notes:read"'];
  if (oauthError) {
    parts.push(`error="${oauthError}"`);
  }
  res.setHeader('WWW-Authenticate', parts.join(', '));
  res.status(401).json({
    error: 'unauthorized',
    message
  });
}

/**
 * Express middleware validating either `x-api-key` or `Authorization: Bearer <token>`
 * (supporting both raw `xeusar_live_...` keys and sealed OAuth `xeusar_oauth_...` tokens)
 * against Supabase `connector_api_keys` with per-key rate limiting.
 */
export async function requireConnectorApiKey(
  req: AuthenticatedConnectorRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const rawKeyHeader = req.header('x-api-key');
  const rawAuthHeader = req.header('authorization') || '';
  const bearerMatch = rawAuthHeader.match(/^Bearer\s+(.+)$/i);
  const bearerToken = bearerMatch ? bearerMatch[1].trim() : '';
  const apiKey = typeof rawKeyHeader === 'string' && rawKeyHeader.trim() ? rawKeyHeader.trim() : bearerToken;

  if (!apiKey) {
    sendConnectorUnauthorized(
      req,
      res,
      'A valid x-api-key header or Bearer OAuth token is required to access academic retrieval endpoints.'
    );
    return;
  }

  let keyHash = '';
  const isOAuthBearer = apiKey.startsWith('xeusar_oauth_');

  if (isOAuthBearer) {
    if (apiKey.length > 2048) {
      sendConnectorUnauthorized(req, res, 'Malformed OAuth bearer token.', 'invalid_token');
      return;
    }
    const sealed = unsealConnectorToken<SealedOAuthAccessPayload>(apiKey, 'xeusar_oauth_');
    if (
      !sealed ||
      sealed.typ !== 'access' ||
      typeof sealed.exp !== 'number' ||
      sealed.exp <= Date.now() ||
      typeof sealed.keyHash !== 'string' ||
      !/^[a-f0-9]{64}$/i.test(sealed.keyHash)
    ) {
      sendConnectorUnauthorized(req, res, 'Invalid or expired OAuth access token.', 'invalid_token');
      return;
    }
    keyHash = sealed.keyHash;
  } else {
    if (apiKey.length < 16 || apiKey.length > 256) {
      sendConnectorUnauthorized(
        req,
        res,
        'A valid x-api-key header or Bearer token is required to access academic retrieval endpoints.',
        bearerToken ? 'invalid_token' : undefined
      );
      return;
    }
    keyHash = hashConnectorApiKey(apiKey);
  }

  const supabase = getConnectorSupabaseClient();
  if (!supabase) {
    res.status(503).json({
      error: 'connector_not_configured',
      message:
        'Retrieval API server credentials (SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY) are not configured.'
    });
    return;
  }

  try {
    // Primary path: atomic DB verification + fixed-window counter RPC
    const { data: rpcResult, error: rpcError } = await supabase.rpc(
      'verify_connector_api_key_and_rate_limit',
      {
        p_key_hash: keyHash,
        p_default_limit: DEFAULT_RATE_LIMIT_PER_MINUTE
      }
    );

    if (!rpcError && rpcResult && typeof rpcResult === 'object') {
      const result = rpcResult as Record<string, unknown>;
      if (!result.valid) {
        sendConnectorUnauthorized(
          req,
          res,
          'Invalid, inactive, or revoked connector credential.',
          bearerToken ? 'invalid_token' : undefined
        );
        return;
      }

      const limit = Number(result.limit) || DEFAULT_RATE_LIMIT_PER_MINUTE;
      const remaining = Math.max(0, Number(result.remaining) || 0);
      const resetEpoch =
        Number(result.reset_epoch) || Math.floor((Date.now() + RATE_WINDOW_MS) / 1000);

      setRateLimitHeaders(res, limit, remaining, resetEpoch);

      if (!result.allowed) {
        const retryAfterSeconds = Math.max(1, resetEpoch - Math.floor(Date.now() / 1000));
        res.setHeader('Retry-After', String(retryAfterSeconds));
        res.status(429).json({
          error: 'rate_limit_exceeded',
          message: `Rate limit of ${limit} requests per minute exceeded for this API key.`,
          retry_after_seconds: retryAfterSeconds
        });
        return;
      }

      req.connectorAuth = {
        keyId: String(result.key_id || ''),
        keyName: String(result.key_name || 'Connector Key'),
        scopes: Array.isArray(result.scopes) ? result.scopes.map(String) : ['notes:read'],
        rateLimit: limit,
        remaining,
        resetEpoch
      };
      next();
      return;
    }

    // Fallback path when SQL migration RPC is not yet installed, still verifying against connector_api_keys table
    const { data: keyRow, error: tableError } = await supabase
      .from('connector_api_keys')
      .select('id, name, scopes, rate_limit_per_minute, is_active, revoked_at')
      .eq('key_hash', keyHash)
      .eq('is_active', true)
      .is('revoked_at', null)
      .maybeSingle();

    if (tableError) {
      res.status(503).json({
        error: 'connector_schema_unavailable',
        message:
          'connector_api_keys table is not initialized in Supabase. Apply the connector SQL migration first.'
      });
      return;
    }

    if (!keyRow) {
      sendConnectorUnauthorized(
        req,
        res,
        'Invalid, inactive, or revoked connector credential.',
        bearerToken ? 'invalid_token' : undefined
      );
      return;
    }

    const keyLimit = Math.max(
      1,
      Number(keyRow.rate_limit_per_minute) || DEFAULT_RATE_LIMIT_PER_MINUTE
    );
    const localCheck = checkLocalRateLimit(String(keyRow.id), keyLimit);
    setRateLimitHeaders(res, keyLimit, localCheck.remaining, localCheck.resetEpoch);

    if (!localCheck.allowed) {
      const retryAfterSeconds = Math.max(
        1,
        localCheck.resetEpoch - Math.floor(Date.now() / 1000)
      );
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(429).json({
        error: 'rate_limit_exceeded',
        message: `Rate limit of ${keyLimit} requests per minute exceeded for this API key.`,
        retry_after_seconds: retryAfterSeconds
      });
      return;
    }

    // Best-effort last_used_at audit update (non-blocking)
    void supabase
      .from('connector_api_keys')
      .update({ last_used_at: new Date().toISOString() })
      .eq('id', keyRow.id)
      .then(
        () => undefined,
        () => undefined
      );

    req.connectorAuth = {
      keyId: String(keyRow.id),
      keyName: String(keyRow.name || 'Connector Key'),
      scopes: Array.isArray(keyRow.scopes) ? keyRow.scopes.map(String) : ['notes:read'],
      rateLimit: keyLimit,
      remaining: localCheck.remaining,
      resetEpoch: localCheck.resetEpoch
    };
    next();
  } catch {
    res.status(500).json({
      error: 'auth_verification_error',
      message: 'Failed to verify connector API key.'
    });
  }
}

/**
 * Express middleware authenticating a signed-in user's Supabase session JWT
 * via `Authorization: Bearer <access_token>` for Connector API key & backfill management.
 */
export async function requireSupabaseSessionUser(
  req: AuthenticatedUserRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const authHeader = req.header('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const accessToken = match ? match[1].trim() : '';

  if (!accessToken || accessToken.length < 20 || accessToken.length > 8192) {
    res.status(401).json({
      error: 'unauthorized',
      message: 'A valid Supabase Bearer access token is required.'
    });
    return;
  }

  const supabase = getConnectorSupabaseClient();
  if (!supabase) {
    res.status(503).json({
      error: 'connector_not_configured',
      message:
        'Retrieval API server credentials (SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY) are not configured.'
    });
    return;
  }

  try {
    const { data, error } = await supabase.auth.getUser(accessToken);
    if (error || !data?.user?.id) {
      res.status(401).json({
        error: 'unauthorized',
        message: 'Invalid or expired Supabase session. Please sign in again.'
      });
      return;
    }

    const user = data.user;
    const isConfirmed = Boolean(user.email_confirmed_at || user.confirmed_at);
    if (!isConfirmed) {
      res.status(403).json({
        error: 'email_not_confirmed',
        message: 'Please verify your email address before managing AI Connector keys.'
      });
      return;
    }

    let isAdmin = false;
    try {
      const { data: modRow } = await supabase
        .from('moderator_roles')
        .select('role')
        .eq('user_id', user.id)
        .maybeSingle();
      const role = String(modRow?.role || '').toLowerCase();
      if (role === 'admin' || role === 'owner' || role === 'super_admin' || role === 'moderator') {
        isAdmin = true;
      }
    } catch {
      // Ignore optional moderator_roles lookup failure
    }

    req.supabaseUser = {
      id: user.id,
      email: user.email || '',
      isAdmin
    };
    next();
  } catch {
    res.status(500).json({
      error: 'session_verification_error',
      message: 'Failed to verify Supabase user session.'
    });
  }
}
