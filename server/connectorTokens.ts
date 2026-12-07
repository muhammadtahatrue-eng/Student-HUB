import crypto from 'node:crypto';

export interface SealedOAuthCodePayload {
  typ: 'auth_code';
  jti: string;
  keyHash: string;
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  scope: string;
  exp: number;
}

export interface SealedOAuthAccessPayload {
  typ: 'access' | 'refresh';
  jti: string;
  keyHash: string;
  clientId: string;
  scope: string;
  exp: number;
}

export type SealedOAuthPayload = SealedOAuthCodePayload | SealedOAuthAccessPayload;

/**
 * Hashes an incoming raw API key (`xeusar_live_...`) using SHA-256 + optional server pepper.
 */
export function hashConnectorApiKey(rawKey: string): string {
  const pepper = process.env.CONNECTOR_KEY_PEPPER || '';
  return crypto
    .createHash('sha256')
    .update(`${pepper}${rawKey}`)
    .digest('hex');
}

function getOAuthAesKey(): Buffer | null {
  const secretMaterial = (
    process.env.CONNECTOR_OAUTH_SECRET ||
    process.env.CONNECTOR_KEY_PEPPER ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ''
  ).trim();

  if (!secretMaterial || secretMaterial === 'your-service-role-key') {
    return null;
  }

  return crypto
    .createHmac('sha256', secretMaterial)
    .update('xeusar-mcp-oauth-aes-key-v1')
    .digest();
}

export function sealConnectorToken(prefix: string, payload: object): string | null {
  const aesKey = getOAuthAesKey();
  if (!aesKey) return null;

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', aesKey, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();

  return `${prefix}${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

export function unsealConnectorToken<T extends object>(
  token: string,
  expectedPrefix: string
): T | null {
  if (!token || !token.startsWith(expectedPrefix)) return null;
  const aesKey = getOAuthAesKey();
  if (!aesKey) return null;

  const rest = token.slice(expectedPrefix.length);
  const parts = rest.split('.');
  if (parts.length !== 3) return null;

  try {
    const iv = Buffer.from(parts[0], 'base64url');
    const tag = Buffer.from(parts[1], 'base64url');
    const ciphertext = Buffer.from(parts[2], 'base64url');
    if (iv.length !== 12 || tag.length !== 16 || ciphertext.length === 0) return null;

    const decipher = crypto.createDecipheriv('aes-256-gcm', aesKey, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    const parsed = JSON.parse(decrypted.toString('utf8'));
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed as T;
  } catch {
    return null;
  }
}

export function signHmacState(data: string): string | null {
  const aesKey = getOAuthAesKey();
  if (!aesKey) return null;
  return crypto.createHmac('sha256', aesKey).update(data).digest('base64url');
}

export function verifyPkceS256(codeVerifier: string, codeChallenge: string): boolean {
  if (!codeVerifier || !codeChallenge) return false;
  if (codeVerifier.length < 43 || codeVerifier.length > 128) return false;
  const computed = crypto.createHash('sha256').update(codeVerifier, 'ascii').digest('base64url');
  const a = Buffer.from(computed);
  const b = Buffer.from(codeChallenge);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
