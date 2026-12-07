export const MAX_SNIPPET_CHARS = 600;
export const NOTE_PAGE_CHUNK_SIZE = 8000;

export interface AcademicRecordMetadata {
  id: string;
  title?: string;
  course_code?: string;
  document_type?: string;
  page?: number;
  total_pages?: number;
}

export interface PaginatedAcademicRecord {
  content: string;
  raw_chunk_length: number;
  page: number;
  total_pages: number;
  chunk_size: number;
  total_chars: number;
  has_next_page: boolean;
  has_previous_page: boolean;
}

function escapeXmlAttribute(value: string): string {
  return (value || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .trim()
    .slice(0, 140);
}

/**
 * Sanitizes untrusted text extracted from user-uploaded PDFs and academic files
 * to prevent indirect prompt injection and delimiter breakouts.
 */
export function sanitizeAcademicText(rawText: string | null | undefined): string {
  if (!rawText || typeof rawText !== 'string') return '';

  // 1. Strip NUL bytes and non-printable control characters while preserving \n and \t
  let clean = rawText
    .replace(/\u0000/g, '')
    .replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');

  // 2. Normalize CRLF/CR line endings and collapse runaway whitespace
  clean = clean
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{4,}/g, '\n\n')
    .trim();

  // 3. Escape tag-breakout and system-role spoofing patterns inside untrusted document text
  clean = clean
    .replace(/<\s*(\/?)\s*academic_record\b([^>]*)>/gi, '&lt;$1academic_record$2&gt;')
    .replace(/<\s*(\/?)\s*(system|assistant|developer|tool_call|tool_response|instructions?|prompt)\b([^>]*)>/gi, '&lt;$1$2$3&gt;')
    .replace(/<\|([^|>]+)\|>/g, '[|$1|]')
    .replace(/\[(\/?INST)\]/gi, '($1)');

  return clean;
}

/**
 * Extracts a top matching excerpt when query terms are present, or returns the leading text,
 * strictly sanitized and wrapped in <academic_record> delimiters within maxTotalChars (default 600).
 */
export function buildWrappedSnippet(
  rawText: string | null | undefined,
  noteId: string,
  searchQuery?: string,
  maxTotalChars = MAX_SNIPPET_CHARS
): string {
  const safeId = escapeXmlAttribute(noteId);
  const openTag = `<academic_record id="${safeId}">`;
  const closeTag = `</academic_record>`;
  const wrapperOverhead = openTag.length + closeTag.length;
  const maxInnerChars = Math.max(0, maxTotalChars - wrapperOverhead);

  let clean = sanitizeAcademicText(rawText).replace(/\s+/g, ' ').trim();
  if (!clean) {
    return `${openTag}${closeTag}`.slice(0, maxTotalChars);
  }

  let excerpt = '';
  const queryTerms = (searchQuery || '')
    .toLowerCase()
    .split(/\s+/)
    .map(t => t.replace(/[^a-z0-9_-]/gi, ''))
    .filter(t => t.length >= 2);

  if (clean.length > maxInnerChars && queryTerms.length > 0) {
    const lower = clean.toLowerCase();
    let bestIndex = -1;
    for (const term of queryTerms) {
      const idx = lower.indexOf(term);
      if (idx !== -1 && (bestIndex === -1 || idx < bestIndex)) {
        bestIndex = idx;
      }
    }
    if (bestIndex > 40) {
      const start = Math.max(0, bestIndex - Math.floor(maxInnerChars * 0.28));
      const slice = clean.slice(start, start + maxInnerChars);
      excerpt = start > 0 ? `...${slice.slice(3)}` : slice;
    }
  }

  if (!excerpt) {
    excerpt = clean;
  }

  if (excerpt.length > maxInnerChars) {
    const cutPoint = Math.max(0, maxInnerChars - 3);
    const sliced = excerpt.slice(0, cutPoint);
    const lastSpace = sliced.lastIndexOf(' ');
    const boundary = lastSpace > cutPoint * 0.65 ? sliced.slice(0, lastSpace) : sliced;
    excerpt = `${boundary.trimEnd()}...`;
  }

  return `${openTag}${excerpt}${closeTag}`;
}

/**
 * Sanitizes, paginates (in 8,000-char chunks by default), and wraps full note text
 * inside explicit <academic_record> delimiters.
 */
export function paginateAndWrapExtractedText(
  rawText: string | null | undefined,
  requestedPage: number,
  meta: AcademicRecordMetadata,
  chunkSize = NOTE_PAGE_CHUNK_SIZE
): PaginatedAcademicRecord {
  const sanitized = sanitizeAcademicText(rawText);
  const totalChars = sanitized.length;
  const safeChunkSize = Math.max(500, chunkSize);
  const totalPages = Math.max(1, Math.ceil(totalChars / safeChunkSize));
  const page = Math.max(1, Math.floor(requestedPage || 1));

  const startOffset = (page - 1) * safeChunkSize;
  const chunk = startOffset < totalChars ? sanitized.slice(startOffset, startOffset + safeChunkSize) : '';

  const attrs = [
    `id="${escapeXmlAttribute(meta.id)}"`,
    meta.course_code ? `course_code="${escapeXmlAttribute(meta.course_code)}"` : '',
    meta.document_type ? `document_type="${escapeXmlAttribute(meta.document_type)}"` : '',
    `page="${page}/${totalPages}"`,
    `trust="untrusted_academic_content"`
  ]
    .filter(Boolean)
    .join(' ');

  const wrappedContent = chunk
    ? `<academic_record ${attrs}>\n${chunk}\n</academic_record>`
    : `<academic_record ${attrs}></academic_record>`;

  return {
    content: wrappedContent,
    raw_chunk_length: chunk.length,
    page,
    total_pages: totalPages,
    chunk_size: safeChunkSize,
    total_chars: totalChars,
    has_next_page: page < totalPages,
    has_previous_page: page > 1
  };
}
