export const MAX_EXTRACTED_TEXT_CHARS = 120_000;
export const MAX_SNIPPET_CHARS = 580;

export function normalizeWhitespace(raw: string): string {
  return (raw || '')
    .replace(/\u0000/g, '')
    .replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{4,}/g, '\n\n')
    .trim();
}

export function sanitizeExtractedText(
  raw: string | null | undefined,
  maxChars: number = MAX_EXTRACTED_TEXT_CHARS
): string {
  if (!raw || typeof raw !== 'string') return '';
  const cleaned = normalizeWhitespace(raw);
  if (cleaned.length <= maxChars) return cleaned;
  return `${cleaned.slice(0, maxChars)}\n\n[Truncated at ${maxChars} characters]`;
}

export function sanitizeSnippet(
  raw: string | null | undefined,
  maxChars: number = MAX_SNIPPET_CHARS
): string {
  if (!raw || typeof raw !== 'string') return '';
  const singleLine = normalizeWhitespace(raw).replace(/\s+/g, ' ').trim();
  if (singleLine.length <= maxChars) return singleLine;
  return `${singleLine.slice(0, maxChars - 1)}…`;
}

export function normalizeQueryParam(raw: unknown, maxLen = 200): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function normalizeCourseCode(raw: unknown): string {
  return normalizeQueryParam(raw, 40).toUpperCase();
}

export function escapeIlikePattern(raw: string): string {
  return raw.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export function isValidNoteId(id: unknown): id is string {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(id.trim());
}

export function isValidUuid(id: unknown): id is string {
  return (
    typeof id === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      id.trim()
    )
  );
}

/**
 * Strict SSRF guard for server-side file fetches:
 * Only permits HTTPS URLs hosted on the configured Supabase project hostname.
 */
export function isAllowedSupabaseAssetUrl(
  rawUrl: string | null | undefined,
  supabaseUrl: string | null | undefined
): boolean {
  if (!rawUrl || !supabaseUrl) return false;
  try {
    const target = new URL(rawUrl);
    const expected = new URL(supabaseUrl);
    if (target.protocol !== 'https:') return false;
    if (target.hostname.toLowerCase() !== expected.hostname.toLowerCase()) return false;
    const host = target.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host.startsWith('169.254.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}
