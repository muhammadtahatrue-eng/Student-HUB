import crypto from 'node:crypto';

const CODE_PREFIX = 'xeusar_code_';
const ACCESS_TOKEN_PREFIX = 'xeusar_oauth_at_';
const REFRESH_TOKEN_PREFIX = 'xeusar_oauth_rt_';

const AUTH_CODE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const ACCESS_TOKEN_TTL_SECONDS = 12 * 60 * 60; // 12 hours
const REFRESH_TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days

// In-memory CSPRNG fallback for local dev when no dedicated secret env var is supplied
const EPHEMERAL_RUNTIME_SECRET = crypto.randomBytes(32);

function getTokenEncryptionKey(): Buffer {
  const configured =
    process.env.CONNECTOR_OAUTH_SECRET?.trim() ||
    process.env.CONNECTOR_KEY_PEPPER?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    '';

  if (!configured) {
    return EPHEMERAL_RUNTIME_SECRET;
  }

  return crypto
    .createHash('sha256')
    .update(`xeusar-mcp-oauth-v1:${configured}`)
    .digest();
}

function sealPayload<T extends object>(prefix: string, payload: T): string {
  const key = getTokenEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  const packed = Buffer.concat([iv, tag, encrypted]).toString('base64url');
  return `${prefix}${packed}`;
}

function openPayload<T>(prefix: string, token: string): T | null {
  if (!token || typeof token !== 'string' || !token.startsWith(prefix)) {
    return null;
  }
  try {
    const raw = Buffer.from(token.slice(prefix.length), 'base64url');
    if (raw.length < 12 + 16 + 2) return null;
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const ciphertext = raw.subarray(28);
    const key = getTokenEncryptionKey();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return JSON.parse(decrypted.toString('utf8')) as T;
  } catch {
    return null;
  }
}

export interface OAuthAuthorizationCodePayload {
  v: 1;
  typ: 'code';
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  codeChallengeMethod: 'S256';
  scope: string;
  resource?: string;
  keyId: string;
  keyName: string;
  keyHash: string;
  scopes: string[];
  rateLimit: number;
  exp: number;
}

export interface OAuthAccessTokenPayload {
  v: 1;
  typ: 'access';
  clientId: string;
  scope: string;
  keyId: string;
  keyName: string;
  keyHash: string;
  scopes: string[];
  rateLimit: number;
  iat: number;
  exp: number;
}

export interface OAuthRefreshTokenPayload {
  v: 1;
  typ: 'refresh';
  clientId: string;
  scope: string;
  keyId: string;
  keyName: string;
  keyHash: string;
  scopes: string[];
  rateLimit: number;
  iat: number;
  exp: number;
}

export function issueAuthorizationCode(
  input: Omit<OAuthAuthorizationCodePayload, 'v' | 'typ' | 'exp'>
): string {
  const payload: OAuthAuthorizationCodePayload = {
    v: 1,
    typ: 'code',
    ...input,
    exp: Date.now() + AUTH_CODE_TTL_MS
  };
  return sealPayload(CODE_PREFIX, payload);
}

export function verifyAuthorizationCode(code: string): OAuthAuthorizationCodePayload | null {
  const parsed = openPayload<OAuthAuthorizationCodePayload>(CODE_PREFIX, code);
  if (!parsed || parsed.v !== 1 || parsed.typ !== 'code') return null;
  if (typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return null;
  return parsed;
}

export function verifyPkceS256(codeVerifier: string, expectedChallenge: string): boolean {
  if (!codeVerifier || !expectedChallenge) return false;
  if (codeVerifier.length < 43 || codeVerifier.length > 128) return false;
  const computed = crypto
    .createHash('sha256')
    .update(codeVerifier, 'ascii')
    .digest('base64url');
  const a = Buffer.from(computed, 'utf8');
  const b = Buffer.from(expectedChallenge, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function issueOAuthTokenPair(input: {
  clientId: string;
  scope: string;
  keyId: string;
  keyName: string;
  keyHash: string;
  scopes: string[];
  rateLimit: number;
}) {
  const nowSec = Math.floor(Date.now() / 1000);
  const accessToken = sealPayload<OAuthAccessTokenPayload>(ACCESS_TOKEN_PREFIX, {
    v: 1,
    typ: 'access',
    ...input,
    iat: nowSec,
    exp: nowSec + ACCESS_TOKEN_TTL_SECONDS
  });
  const refreshToken = sealPayload<OAuthRefreshTokenPayload>(REFRESH_TOKEN_PREFIX, {
    v: 1,
    typ: 'refresh',
    ...input,
    iat: nowSec,
    exp: nowSec + REFRESH_TOKEN_TTL_SECONDS
  });
  return {
    access_token: accessToken,
    token_type: 'Bearer',
    expires_in: ACCESS_TOKEN_TTL_SECONDS,
    refresh_token: refreshToken,
    scope: input.scope
  };
}

export function verifyOAuthAccessToken(token: string): OAuthAccessTokenPayload | null {
  const parsed = openPayload<OAuthAccessTokenPayload>(ACCESS_TOKEN_PREFIX, token);
  if (!parsed || parsed.v !== 1 || parsed.typ !== 'access') return null;
  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof parsed.exp !== 'number' || nowSec > parsed.exp) return null;
  return parsed;
}

export function verifyOAuthRefreshToken(token: string): OAuthRefreshTokenPayload | null {
  const parsed = openPayload<OAuthRefreshTokenPayload>(REFRESH_TOKEN_PREFIX, token);
  if (!parsed || parsed.v !== 1 || parsed.typ !== 'refresh') return null;
  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof parsed.exp !== 'number' || nowSec > parsed.exp) return null;
  return parsed;
}
