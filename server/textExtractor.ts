import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { sanitizeAcademicText } from './sanitization.ts';

const MAX_EXTRACTED_CHARS = 350_000;
const MAX_PDF_PAGES = 120;

export async function extractPlainTextFromBuffer(
  buffer: Uint8Array | ArrayBuffer,
  mimeType = 'application/pdf',
  fileName = ''
): Promise<string> {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  if (bytes.byteLength === 0) return '';

  const lowerMime = mimeType.toLowerCase();
  const lowerName = fileName.toLowerCase();

  if (
    lowerMime.startsWith('text/') ||
    lowerMime === 'application/json' ||
    /\.(txt|md|markdown|csv|tex|rst)$/i.test(lowerName)
  ) {
    const decoded = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    return sanitizeAcademicText(decoded).slice(0, MAX_EXTRACTED_CHARS);
  }

  if (lowerMime === 'application/pdf' || lowerName.endsWith('.pdf')) {
    let pdfDoc: { numPages: number; getPage: (n: number) => Promise<any>; destroy?: () => Promise<void> } | null = null;
    try {
      const loadingTask = pdfjsLib.getDocument({
        data: bytes,
        useSystemFonts: true
      });
      pdfDoc = await loadingTask.promise;
      if (!pdfDoc) return '';

      const pageLimit = Math.min(pdfDoc.numPages, MAX_PDF_PAGES);
      const segments: string[] = [];
      let totalChars = 0;

      for (let i = 1; i <= pageLimit; i++) {
        if (totalChars >= MAX_EXTRACTED_CHARS) break;
        const page = await pdfDoc.getPage(i);
        const content = await page.getTextContent();
        const pageStrings = (content.items || [])
          .map((item: { str?: unknown }) => (typeof item?.str === 'string' ? item.str : ''))
          .filter(Boolean);
        const joined = pageStrings.join(' ').replace(/\s+/g, ' ').trim();
        if (joined) {
          const formatted = `[Page ${i}]\n${joined}`;
          segments.push(formatted);
          totalChars += formatted.length;
        }
        if (typeof page.cleanup === 'function') {
          page.cleanup();
        }
      }

      return sanitizeAcademicText(segments.join('\n\n')).slice(0, MAX_EXTRACTED_CHARS);
    } finally {
      if (pdfDoc && typeof pdfDoc.destroy === 'function') {
        try {
          await pdfDoc.destroy();
        } catch {
          // Ignore PDF teardown errors
        }
      }
    }
  }

  return '';
}
