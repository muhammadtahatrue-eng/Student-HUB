import type { SupabaseClient } from '@supabase/supabase-js';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { isAllowedSupabaseAssetUrl, normalizeWhitespace } from './sanitization.ts';

const MAX_EXTRACTED_CHARS = 350_000;
const MAX_PDF_PAGES = 120;

export async function extractPdfTextFromBuffer(bytes: Uint8Array): Promise<string> {
  if (!bytes || bytes.byteLength === 0) return '';

  const loadingTask = pdfjsLib.getDocument({
    data: bytes,
    useSystemFonts: true,
    verbosity: 0
  });
  const pdfDoc = await loadingTask.promise;

  try {
    const pagesToRead = Math.min(pdfDoc.numPages, MAX_PDF_PAGES);
    const sections: string[] = [];
    let totalChars = 0;

    for (let p = 1; p <= pagesToRead; p++) {
      if (totalChars >= MAX_EXTRACTED_CHARS) break;
      const page = await pdfDoc.getPage(p);
      const textContent = await page.getTextContent();
      const words = (textContent.items || [])
        .map((item) => ('str' in item && typeof item.str === 'string' ? item.str : ''))
        .filter(Boolean);
      const joined = words.join(' ').replace(/\s+/g, ' ').trim();
      if (joined) {
        const chunk = `[Page ${p}]\n${joined}`;
        sections.push(chunk);
        totalChars += chunk.length;
      }
      if (typeof page.cleanup === 'function') {
        page.cleanup();
      }
    }

    return normalizeWhitespace(sections.join('\n\n')).slice(0, MAX_EXTRACTED_CHARS);
  } finally {
    const disposable = pdfDoc as unknown as { destroy?: () => Promise<void> } | null;
    if (disposable && typeof disposable.destroy === 'function') {
      await disposable.destroy();
    }
  }
}

export interface ExtractableNoteRow {
  id: string;
  title?: string | null;
  description?: string | null;
  summary?: string | null;
  content?: string | null;
  pages?: unknown;
  storage_bucket?: string | null;
  storage_path?: string | null;
  file_url?: string | null;
  mime_type?: string | null;
  file_name?: string | null;
}

export function extractFallbackMetadataText(row: ExtractableNoteRow): string {
  const chunks: string[] = [];
  if (typeof row.summary === 'string' && row.summary.trim()) {
    chunks.push(row.summary.trim());
  }
  if (typeof row.description === 'string' && row.description.trim()) {
    chunks.push(row.description.trim());
  }
  if (typeof row.content === 'string' && row.content.trim()) {
    chunks.push(row.content.trim());
  }
  if (Array.isArray(row.pages)) {
    for (const page of row.pages) {
      if (!page || typeof page !== 'object') continue;
      const rec = page as Record<string, unknown>;
      const pageParts: string[] = [];
      if (typeof rec.sectionTitle === 'string' && rec.sectionTitle.trim()) {
        pageParts.push(rec.sectionTitle.trim());
      }
      if (typeof rec.content === 'string' && rec.content.trim()) {
        pageParts.push(rec.content.trim());
      }
      if (Array.isArray(rec.keyFormulasOrPoints)) {
        const pts = rec.keyFormulasOrPoints
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          .join(', ');
        if (pts) pageParts.push(pts);
      }
      if (pageParts.length > 0) {
        chunks.push(pageParts.join('\n'));
      }
    }
  }

  return normalizeWhitespace(chunks.join('\n\n')).slice(0, MAX_EXTRACTED_CHARS);
}

export async function extractNoteTextFromStorage(
  adminClient: SupabaseClient,
  supabaseUrl: string,
  row: ExtractableNoteRow
): Promise<{ text: string; source: 'storage_pdf' | 'storage_text' | 'remote_url' | 'metadata_fallback' | 'none' }> {
  const bucket = (row.storage_bucket || 'study-materials').trim();
  const storagePath = (row.storage_path || '').trim();
  const mimeType = String(row.mime_type || 'application/pdf').toLowerCase();
  const fileName = String(row.file_name || '').toLowerCase();

  let bytes: Uint8Array | null = null;
  let fetchedFromUrl = false;

  if (storagePath) {
    const { data, error } = await adminClient.storage.from(bucket).download(storagePath);
    if (!error && data) {
      bytes = new Uint8Array(await data.arrayBuffer());
    }
  }

  if ((!bytes || bytes.byteLength === 0) && row.file_url && isAllowedSupabaseAssetUrl(row.file_url, supabaseUrl)) {
    try {
      const resp = await fetch(row.file_url);
      if (resp.ok) {
        bytes = new Uint8Array(await resp.arrayBuffer());
        fetchedFromUrl = true;
      }
    } catch {
      // Ignore transient download error and fall back
    }
  }

  if (bytes && bytes.byteLength > 0) {
    if (
      mimeType.startsWith('text/') ||
      mimeType === 'application/json' ||
      /\.(txt|md|markdown|csv|tex|rst)$/i.test(fileName)
    ) {
      const text = normalizeWhitespace(new TextDecoder('utf-8').decode(bytes)).slice(0, MAX_EXTRACTED_CHARS);
      if (text) {
        return { text, source: fetchedFromUrl ? 'remote_url' : 'storage_text' };
      }
    } else if (mimeType === 'application/pdf' || fileName.endsWith('.pdf') || !fileName) {
      try {
        const pdfText = await extractPdfTextFromBuffer(bytes);
        if (pdfText) {
          return { text: pdfText, source: fetchedFromUrl ? 'remote_url' : 'storage_pdf' };
        }
      } catch {
        // Fall through to metadata fallback
      }
    }
  }

  const fallback = extractFallbackMetadataText(row);
  if (fallback) {
    return { text: fallback, source: 'metadata_fallback' };
  }

  return { text: '', source: 'none' };
}
