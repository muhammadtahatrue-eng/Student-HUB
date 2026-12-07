import * as pdfjsLib from 'pdfjs-dist';
// @ts-ignore - Vite ?url worker resolution for browser PDF.js extraction
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

if (typeof window !== 'undefined' && pdfWorkerUrl) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
}

const MAX_EXTRACTED_CHARS = 350_000;
const MAX_PDF_PAGES_TO_EXTRACT = 120;

export function normalizeExtractedPlainText(rawText: string): string {
  return (rawText || '')
    .replace(/\u0000/g, '')
    .replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{4,}/g, '\n\n')
    .trim()
    .slice(0, MAX_EXTRACTED_CHARS);
}

/**
 * Extracts clean plain text from an uploaded academic file (PDF, TXT, MD, CSV, JSON)
 * directly in the browser on upload so `extracted_text` and full-text search indexes
 * are populated immediately.
 */
export async function extractCleanTextFromBlob(
  blob: Blob,
  fileName?: string
): Promise<string> {
  if (!blob || blob.size === 0) return '';

  const lowerName = (fileName || '').toLowerCase();
  const mimeType = (blob.type || '').toLowerCase();

  // Plain text formats
  if (
    mimeType.startsWith('text/') ||
    mimeType === 'application/json' ||
    /\.(txt|md|markdown|csv|tex|rst)$/i.test(lowerName)
  ) {
    try {
      const text = await blob.text();
      return normalizeExtractedPlainText(text);
    } catch {
      return '';
    }
  }

  // PDF format via PDF.js text layer extraction
  if (mimeType === 'application/pdf' || lowerName.endsWith('.pdf')) {
    let pdfDoc: pdfjsLib.PDFDocumentProxy | null = null;
    try {
      const buffer = await blob.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({
        data: new Uint8Array(buffer),
        useSystemFonts: true
      });
      pdfDoc = await loadingTask.promise;

      const pagesToRead = Math.min(pdfDoc.numPages, MAX_PDF_PAGES_TO_EXTRACT);
      const pageChunks: string[] = [];
      let accumulatedChars = 0;

      for (let pageNum = 1; pageNum <= pagesToRead; pageNum++) {
        if (accumulatedChars >= MAX_EXTRACTED_CHARS) break;
        const page = await pdfDoc.getPage(pageNum);
        const textContent = await page.getTextContent();
        const tokens = textContent.items
          .map(item => ('str' in item && typeof item.str === 'string' ? item.str : ''))
          .filter(Boolean);

        const joined = tokens.join(' ').replace(/\s+/g, ' ').trim();
        if (joined) {
          const section = `[Page ${pageNum}]\n${joined}`;
          pageChunks.push(section);
          accumulatedChars += section.length;
        }
        if (typeof page.cleanup === 'function') {
          page.cleanup();
        }
      }

      return normalizeExtractedPlainText(pageChunks.join('\n\n'));
    } catch {
      return '';
    } finally {
      const disposable = pdfDoc as unknown as { destroy?: () => Promise<void> } | null;
      if (disposable && typeof disposable.destroy === 'function') {
        try {
          await disposable.destroy();
        } catch {
          // Ignore PDF cleanup failure
        }
      }
    }
  }

  return '';
}
