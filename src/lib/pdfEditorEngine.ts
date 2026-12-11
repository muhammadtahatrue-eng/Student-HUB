import { PDFDocument, StandardFonts, rgb, degrees, PDFFont } from 'pdf-lib';
import { SupabaseClient } from '@supabase/supabase-js';
import { pdfjsLib, deleteLocalPdfBlobKeys } from './pdfViewerService.ts';
import { StudentUser } from '../types/index.ts';

export type PdfEditorTool =
  | 'select'
  | 'edit-text'
  | 'add-text'
  | 'signature'
  | 'pen'
  | 'highlighter'
  | 'whiteout'
  | 'rect'
  | 'circle'
  | 'line'
  | 'image';

export type EditorFontFamily = 'helvetica' | 'times' | 'courier';

export interface PdfExtractedTextSpan {
  id: string;
  originalText: string;
  text: string;
  /** Normalized top-left coordinates [0..1] on the upright base viewport */
  nx: number;
  ny: number;
  nw: number;
  nh: number;
  /** Baseline Y in normalized coordinates [0..1] */
  baselineNy: number;
  fontSizePt: number;
  fontFamily: EditorFontFamily;
  color: string;
  bold: boolean;
  italic: boolean;
  bgColor: string;
  isEdited: boolean;
  isDeleted: boolean;
}

export interface PdfTextAnnotation {
  id: string;
  kind: 'text';
  nx: number;
  ny: number;
  nw: number;
  nh: number;
  text: string;
  fontSizePt: number;
  fontFamily: EditorFontFamily;
  color: string;
  bold: boolean;
  italic: boolean;
  backgroundColor?: string;
}

export interface PdfImageAnnotation {
  id: string;
  kind: 'signature' | 'image';
  nx: number;
  ny: number;
  nw: number;
  nh: number;
  dataUrl: string;
  opacity: number;
  label?: string;
}

export interface PdfPathAnnotation {
  id: string;
  kind: 'pen' | 'highlighter';
  points: { nx: number; ny: number }[];
  color: string;
  strokeWidthPt: number;
  opacity: number;
}

export interface PdfShapeAnnotation {
  id: string;
  kind: 'whiteout' | 'rect' | 'circle' | 'line';
  nx: number;
  ny: number;
  nw: number;
  nh: number;
  x2?: number;
  y2?: number;
  strokeColor: string;
  fillColor?: string;
  strokeWidthPt: number;
  opacity: number;
}

export type PdfOverlayAnnotation =
  | PdfTextAnnotation
  | PdfImageAnnotation
  | PdfPathAnnotation
  | PdfShapeAnnotation;

export interface PdfEditorPage {
  id: string;
  /** Null if this is a blank inserted page */
  sourceId: string | null;
  sourcePageIndex: number;
  /** Viewport width in PDF points at base rotation */
  widthPt: number;
  /** Viewport height in PDF points at base rotation */
  heightPt: number;
  /** Original PDF rotation angle (0, 90, 180, 270) */
  baseRotation: number;
  /** User-applied rotation delta in degrees (0, 90, 180, 270) */
  userRotation: number;
  textSpans: PdfExtractedTextSpan[];
  annotations: PdfOverlayAnnotation[];
}

export interface PdfSourceDocument {
  id: string;
  fileName: string;
  bytes: Uint8Array;
}

export interface TemporaryStorageRef {
  noteId?: string;
  storagePath?: string;
  storageBucket?: string;
  contentHash?: string;
  idbKeys?: string[];
  objectUrls?: string[];
}

export interface SavedSignatureItem {
  id: string;
  label: string;
  dataUrl: string;
  aspectRatio: number;
}

function makeUid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function sanitizeForWinAnsi(input: string): string {
  return (input || '')
    .replace(/\u2014|\u2013/g, '-')
    .replace(/\u2018|\u2019/g, "'")
    .replace(/\u201c|\u201d/g, '"')
    .replace(/\u2022|\u00b7/g, '*')
    .replace(/\u2192/g, '->')
    .replace(/\u2190/g, '<-')
    .replace(/\u2026/g, '...')
    .replace(/[^\x0A\x0D\x20-\x7E\xA0-\xFF]/g, ' ');
}

function parseHexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = (hex || '#000000').replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) / 255;
    const g = parseInt(clean[1] + clean[1], 16) / 255;
    const b = parseInt(clean[2] + clean[2], 16) / 255;
    return { r: isNaN(r) ? 0 : r, g: isNaN(g) ? 0 : g, b: isNaN(b) ? 0 : b };
  }
  if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    return { r: isNaN(r) ? 0 : r, g: isNaN(g) ? 0 : g, b: isNaN(b) ? 0 : b };
  }
  return { r: 0, g: 0, b: 0 };
}

function detectFontFamily(rawFontName?: string): {
  fontFamily: EditorFontFamily;
  bold: boolean;
  italic: boolean;
} {
  const lower = (rawFontName || '').toLowerCase();
  const bold = lower.includes('bold') || lower.includes('black') || lower.includes('heavy') || lower.includes('medi');
  const italic = lower.includes('italic') || lower.includes('oblique') || lower.includes('slant');
  if (lower.includes('courier') || lower.includes('mono') || lower.includes('consol')) {
    return { fontFamily: 'courier', bold, italic };
  }
  if (lower.includes('times') || lower.includes('serif') || lower.includes('garamond') || lower.includes('georgia')) {
    return { fontFamily: 'times', bold, italic };
  }
  return { fontFamily: 'helvetica', bold, italic };
}

/**
 * Generates a fresh single-page blank A4 PDF document (in-memory, zero storage used).
 */
export async function createBlankPdfBytes(
  widthPt = 595.28,
  heightPt = 841.89
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.addPage([widthPt, heightPt]);
  return await doc.save();
}

/**
 * Parses PDF bytes using pdfjs-dist and extracts page dimensions, rotations,
 * and clickable grouped editable text spans. Runs 100% locally in the browser.
 */
export async function parsePdfSourceForEditor(
  rawBytes: ArrayBuffer | Uint8Array,
  fileName: string
): Promise<{
  source: PdfSourceDocument;
  pages: PdfEditorPage[];
}> {
  const bytesCopy = rawBytes instanceof Uint8Array
    ? new Uint8Array(rawBytes)
    : new Uint8Array(rawBytes.slice(0));

  const sourceId = makeUid('src');
  const source: PdfSourceDocument = {
    id: sourceId,
    fileName: fileName || 'document.pdf',
    bytes: bytesCopy
  };

  // Pass a separate copy to PDF.js because PDF.js may transfer/detach buffers
  const workerBytes = new Uint8Array(bytesCopy);
  const loadingTask = pdfjsLib.getDocument({ data: workerBytes });
  const pdfDoc = await loadingTask.promise;

  const pages: PdfEditorPage[] = [];

  try {
    for (let pageIdx = 0; pageIdx < pdfDoc.numPages; pageIdx++) {
      const pdfPage = await pdfDoc.getPage(pageIdx + 1);
      const baseRotation = ((pdfPage.rotate || 0) % 360 + 360) % 360;
      const viewport = pdfPage.getViewport({ scale: 1 });
      const widthPt = Math.max(100, viewport.width);
      const heightPt = Math.max(100, viewport.height);

      const textContent = await pdfPage.getTextContent();
      const styles = (textContent as any).styles || {};

      interface RawItem {
        str: string;
        x: number;
        yTop: number;
        baselineY: number;
        w: number;
        h: number;
        fontSize: number;
        fontFamily: EditorFontFamily;
        bold: boolean;
        italic: boolean;
      }

      const rawItems: RawItem[] = [];
      for (const item of textContent.items as any[]) {
        if (!item || typeof item.str !== 'string') continue;
        const text = item.str;
        if (!text.trim()) continue;

        const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
        const fontHeight = Math.max(
          6,
          Math.hypot(tx[2], tx[3]) || Math.hypot(tx[0], tx[1]) || (item.height || 11)
        );
        const px = tx[4];
        const baselineY = tx[5];
        const yTop = baselineY - fontHeight * 0.85;
        const itemWidth = Math.max(4, (item.width || text.length * fontHeight * 0.5));
        const styleInfo = styles[item.fontName] || {};
        const fontMeta = detectFontFamily(`${item.fontName || ''} ${styleInfo.fontFamily || ''}`);

        rawItems.push({
          str: text,
          x: px,
          yTop,
          baselineY,
          w: itemWidth,
          h: fontHeight * 1.18,
          fontSize: Math.round(fontHeight * 10) / 10,
          ...fontMeta
        });
      }

      // Group adjacent text runs on the same baseline into clean editable line spans
      rawItems.sort((a, b) => {
        if (Math.abs(a.baselineY - b.baselineY) > 3.5) return a.baselineY - b.baselineY;
        return a.x - b.x;
      });

      const merged: RawItem[] = [];
      for (const item of rawItems) {
        const prev = merged[merged.length - 1];
        if (
          prev &&
          Math.abs(prev.baselineY - item.baselineY) <= Math.max(3, prev.fontSize * 0.35) &&
          Math.abs(prev.fontSize - item.fontSize) <= Math.max(2, prev.fontSize * 0.25) &&
          item.x - (prev.x + prev.w) <= Math.max(12, prev.fontSize * 1.1) &&
          item.x >= prev.x - 4
        ) {
          const gap = item.x - (prev.x + prev.w);
          const needsSpace = gap > prev.fontSize * 0.16 && !prev.str.endsWith(' ') && !item.str.startsWith(' ');
          prev.str = `${prev.str}${needsSpace ? ' ' : ''}${item.str}`;
          const rightEdge = Math.max(prev.x + prev.w, item.x + item.w);
          prev.w = rightEdge - prev.x;
          prev.h = Math.max(prev.h, item.h);
        } else {
          merged.push({ ...item });
        }
      }

      const textSpans: PdfExtractedTextSpan[] = merged.map(m => ({
        id: makeUid('span'),
        originalText: m.str,
        text: m.str,
        nx: Math.max(0, Math.min(0.98, m.x / widthPt)),
        ny: Math.max(0, Math.min(0.98, m.yTop / heightPt)),
        nw: Math.max(0.02, Math.min(1, m.w / widthPt)),
        nh: Math.max(0.015, Math.min(0.25, m.h / heightPt)),
        baselineNy: Math.max(0.01, Math.min(0.99, m.baselineY / heightPt)),
        fontSizePt: Math.max(7, Math.min(72, m.fontSize)),
        fontFamily: m.fontFamily,
        color: '#111827',
        bold: m.bold,
        italic: m.italic,
        bgColor: '#ffffff',
        isEdited: false,
        isDeleted: false
      }));

      pages.push({
        id: makeUid('pg'),
        sourceId,
        sourcePageIndex: pageIdx,
        widthPt,
        heightPt,
        baseRotation,
        userRotation: 0,
        textSpans,
        annotations: []
      });
    }
  } finally {
    if (typeof (pdfDoc as any).destroy === 'function') {
      await (pdfDoc as any).destroy().catch(() => {});
    }
  }

  return { source, pages };
}

/**
 * Renders a PDF source page to an offscreen HTMLCanvasElement using pdfjs-dist.
 */
export async function renderSourcePageToCanvas(
  pdfJsDoc: any,
  sourcePageIndex: number,
  targetCanvas: HTMLCanvasElement,
  scale: number,
  extraRotation = 0
): Promise<{ width: number; height: number }> {
  const page = await pdfJsDoc.getPage(sourcePageIndex + 1);
  const totalRotation = (((page.rotate || 0) + extraRotation) % 360 + 360) % 360;
  const viewport = page.getViewport({ scale, rotation: totalRotation });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  targetCanvas.width = Math.max(1, Math.floor(viewport.width * dpr));
  targetCanvas.height = Math.max(1, Math.floor(viewport.height * dpr));
  targetCanvas.style.width = `${Math.floor(viewport.width)}px`;
  targetCanvas.style.height = `${Math.floor(viewport.height)}px`;

  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return { width: viewport.width, height: viewport.height };
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, viewport.width, viewport.height);
  await page.render({ canvasContext: ctx, viewport }).promise;
  return { width: viewport.width, height: viewport.height };
}

/**
 * Samples the clean paper/background color just outside a text span from a rendered canvas
 * so cover patches over edited PDF text match non-white backgrounds smoothly.
 */
export function sampleBackgroundHexAtSpan(
  canvas: HTMLCanvasElement | null,
  span: PdfExtractedTextSpan
): string {
  if (!canvas || canvas.width < 4 || canvas.height < 4) return '#ffffff';
  const ctx = canvas.getContext('2d');
  if (!ctx) return '#ffffff';
  try {
    const px = Math.max(1, Math.min(canvas.width - 2, Math.round(span.nx * canvas.width) - 2));
    const py = Math.max(1, Math.min(canvas.height - 2, Math.round(span.ny * canvas.height) - 2));
    const data = ctx.getImageData(px, py, 1, 1).data;
    const toHex = (n: number) => n.toString(16).padStart(2, '0');
    return `#${toHex(data[0])}${toHex(data[1])}${toHex(data[2])}`;
  } catch {
    return '#ffffff';
  }
}

async function resolveStandardFont(
  pdfDoc: PDFDocument,
  cache: Map<string, PDFFont>,
  family: EditorFontFamily,
  bold: boolean,
  italic: boolean
): Promise<PDFFont> {
  const key = `${family}-${bold ? 'b' : 'n'}-${italic ? 'i' : 'n'}`;
  const existing = cache.get(key);
  if (existing) return existing;

  let fontEnum = StandardFonts.Helvetica;
  if (family === 'helvetica') {
    if (bold && italic) fontEnum = StandardFonts.HelveticaBoldOblique;
    else if (bold) fontEnum = StandardFonts.HelveticaBold;
    else if (italic) fontEnum = StandardFonts.HelveticaOblique;
    else fontEnum = StandardFonts.Helvetica;
  } else if (family === 'times') {
    if (bold && italic) fontEnum = StandardFonts.TimesRomanBoldItalic;
    else if (bold) fontEnum = StandardFonts.TimesRomanBold;
    else if (italic) fontEnum = StandardFonts.TimesRomanItalic;
    else fontEnum = StandardFonts.TimesRoman;
  } else if (family === 'courier') {
    if (bold && italic) fontEnum = StandardFonts.CourierBoldOblique;
    else if (bold) fontEnum = StandardFonts.CourierBold;
    else if (italic) fontEnum = StandardFonts.CourierOblique;
    else fontEnum = StandardFonts.Courier;
  }

  const font = await pdfDoc.embedFont(fontEnum);
  cache.set(key, font);
  return font;
}

/**
 * Converts a visual point (top-left origin on upright `visW x visH`) into raw unrotated
 * MediaBox PDF-lib coordinates (bottom-left origin) when an original PDF page had non-zero baseRotation.
 */
function visualRectToRawPdfBox(
  vx: number,
  vyTop: number,
  vw: number,
  vh: number,
  rawW: number,
  rawH: number,
  baseRot: number
): { rx: number; ry: number; rw: number; rh: number; textRotDeg: number } {
  const norm = ((baseRot % 360) + 360) % 360;
  if (norm === 90) {
    return {
      rx: vyTop,
      ry: vx,
      rw: vh,
      rh: vw,
      textRotDeg: 90
    };
  }
  if (norm === 180) {
    return {
      rx: rawW - vx - vw,
      ry: vyTop,
      rw: vw,
      rh: vh,
      textRotDeg: 180
    };
  }
  if (norm === 270) {
    return {
      rx: rawW - vyTop - vh,
      ry: rawH - vx - vw,
      rw: vh,
      rh: vw,
      textRotDeg: 270
    };
  }
  return {
    rx: vx,
    ry: rawH - vyTop - vh,
    rw: vw,
    rh: vh,
    textRotDeg: 0
  };
}

function visualPointToRawPdfPoint(
  vx: number,
  vyTop: number,
  rawW: number,
  rawH: number,
  baseRot: number
): { rx: number; ry: number } {
  const norm = ((baseRot % 360) + 360) % 360;
  if (norm === 90) return { rx: vyTop, ry: vx };
  if (norm === 180) return { rx: rawW - vx, ry: vyTop };
  if (norm === 270) return { rx: rawW - vyTop, ry: rawH - vx };
  return { rx: vx, ry: rawH - vyTop };
}

function wrapLinesToWidth(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const paragraphs = (text || '').split(/\r?\n/);
  const out: string[] = [];
  const safeMax = Math.max(24, maxWidth);

  for (const para of paragraphs) {
    const clean = sanitizeForWinAnsi(para);
    if (!clean) {
      out.push('');
      continue;
    }
    const words = clean.split(' ');
    let line = '';
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) <= safeMax) {
        line = candidate;
      } else {
        if (line) out.push(line);
        line = word;
      }
    }
    if (line) out.push(line);
  }
  return out;
}

/**
 * Compiles all page reordering, insertions, deletions, rotations, text edits,
 * signatures, drawings, shapes, redactions, and images into valid PDF bytes via pdf-lib.
 */
export async function buildEditedPdfBytes(
  sources: Map<string, PdfSourceDocument>,
  pages: PdfEditorPage[]
): Promise<Uint8Array> {
  const outDoc = await PDFDocument.create();
  const loadedSourceDocs = new Map<string, PDFDocument>();
  const fontCache = new Map<string, PDFFont>();
  const embeddedImages = new Map<string, any>();

  for (const [id, src] of sources.entries()) {
    const loaded = await PDFDocument.load(src.bytes, { ignoreEncryption: true });
    loadedSourceDocs.set(id, loaded);
  }

  for (const pageModel of pages) {
    let pdfPage;
    if (pageModel.sourceId && loadedSourceDocs.has(pageModel.sourceId)) {
      const srcDoc = loadedSourceDocs.get(pageModel.sourceId)!;
      const [copied] = await outDoc.copyPages(srcDoc, [pageModel.sourcePageIndex]);
      pdfPage = outDoc.addPage(copied);
    } else {
      pdfPage = outDoc.addPage([pageModel.widthPt, pageModel.heightPt]);
      // White sheet fill
      pdfPage.drawRectangle({
        x: 0,
        y: 0,
        width: pageModel.widthPt,
        height: pageModel.heightPt,
        color: rgb(1, 1, 1)
      });
    }

    const rawSize = pdfPage.getSize();
    const rawW = rawSize.width;
    const rawH = rawSize.height;
    const baseRot = pageModel.sourceId ? (pageModel.baseRotation || 0) : 0;
    const totalRot = pageModel.sourceId
      ? (((baseRot + (pageModel.userRotation || 0)) % 360) + 360) % 360
      : 0;
    const visW = pageModel.widthPt;
    const visH = pageModel.heightPt;

    // 1. Apply edited or deleted PDF text spans (cover old text + draw replacement)
    for (const span of pageModel.textSpans) {
      if (!span.isEdited && !span.isDeleted) continue;

      const vx = span.nx * visW;
      const vyTop = span.ny * visH;
      const vw = Math.max(8, span.nw * visW);
      const vh = Math.max(8, span.nh * visH);

      // Slightly expand cover patch so serif descenders/ascenders are completely masked
      const padX = 2;
      const padY = 2;
      const box = visualRectToRawPdfBox(
        Math.max(0, vx - padX),
        Math.max(0, vyTop - padY),
        vw + padX * 2,
        vh + padY * 2,
        rawW,
        rawH,
        totalRot
      );
      const bg = parseHexToRgb(span.bgColor || '#ffffff');
      pdfPage.drawRectangle({
        x: box.rx,
        y: box.ry,
        width: box.rw,
        height: box.rh,
        color: rgb(bg.r, bg.g, bg.b)
      });

      if (!span.isDeleted && span.text.trim()) {
        const font = await resolveStandardFont(
          outDoc,
          fontCache,
          span.fontFamily,
          span.bold,
          span.italic
        );
        const tc = parseHexToRgb(span.color || '#111827');
        const baselineYVis = span.baselineNy * visH;
        const pt = visualPointToRawPdfPoint(vx, baselineYVis, rawW, rawH, totalRot);
        pdfPage.drawText(sanitizeForWinAnsi(span.text), {
          x: pt.rx,
          y: pt.ry,
          size: span.fontSizePt,
          font,
          color: rgb(tc.r, tc.g, tc.b),
          rotate: degrees(totalRot)
        });
      }
    }

    // 2. Apply user overlay annotations
    for (const ann of pageModel.annotations) {
      if (ann.kind === 'whiteout' || ann.kind === 'rect') {
        const vx = ann.nx * visW;
        const vyTop = ann.ny * visH;
        const vw = Math.max(4, ann.nw * visW);
        const vh = Math.max(4, ann.nh * visH);
        const box = visualRectToRawPdfBox(vx, vyTop, vw, vh, rawW, rawH, totalRot);

        const fillHex = ann.kind === 'whiteout' ? (ann.fillColor || '#ffffff') : ann.fillColor;
        const strokeHex = ann.kind === 'whiteout' ? undefined : ann.strokeColor;
        const fillRgb = fillHex ? parseHexToRgb(fillHex) : undefined;
        const strokeRgb = strokeHex ? parseHexToRgb(strokeHex) : undefined;

        pdfPage.drawRectangle({
          x: box.rx,
          y: box.ry,
          width: box.rw,
          height: box.rh,
          color: fillRgb ? rgb(fillRgb.r, fillRgb.g, fillRgb.b) : undefined,
          borderColor: strokeRgb ? rgb(strokeRgb.r, strokeRgb.g, strokeRgb.b) : undefined,
          borderWidth: ann.kind === 'whiteout' ? 0 : ann.strokeWidthPt,
          opacity: ann.opacity,
          borderOpacity: ann.opacity
        });
      } else if (ann.kind === 'circle') {
        const cxVis = (ann.nx + ann.nw / 2) * visW;
        const cyVis = (ann.ny + ann.nh / 2) * visH;
        const xScale = Math.max(3, (ann.nw * visW) / 2);
        const yScale = Math.max(3, (ann.nh * visH) / 2);
        const center = visualPointToRawPdfPoint(cxVis, cyVis, rawW, rawH, totalRot);
        const strokeRgb = parseHexToRgb(ann.strokeColor || '#00f0ff');
        const fillRgb = ann.fillColor ? parseHexToRgb(ann.fillColor) : undefined;
        const swapAxes = totalRot === 90 || totalRot === 270;

        pdfPage.drawEllipse({
          x: center.rx,
          y: center.ry,
          xScale: swapAxes ? yScale : xScale,
          yScale: swapAxes ? xScale : yScale,
          borderColor: rgb(strokeRgb.r, strokeRgb.g, strokeRgb.b),
          borderWidth: ann.strokeWidthPt,
          color: fillRgb ? rgb(fillRgb.r, fillRgb.g, fillRgb.b) : undefined,
          opacity: ann.opacity,
          borderOpacity: ann.opacity
        });
      } else if (ann.kind === 'line') {
        const p1 = visualPointToRawPdfPoint(ann.nx * visW, ann.ny * visH, rawW, rawH, totalRot);
        const p2 = visualPointToRawPdfPoint(
          (ann.x2 ?? ann.nx + ann.nw) * visW,
          (ann.y2 ?? ann.ny + ann.nh) * visH,
          rawW,
          rawH,
          totalRot
        );
        const strokeRgb = parseHexToRgb(ann.strokeColor || '#111827');
        pdfPage.drawLine({
          start: { x: p1.rx, y: p1.ry },
          end: { x: p2.rx, y: p2.ry },
          thickness: ann.strokeWidthPt,
          color: rgb(strokeRgb.r, strokeRgb.g, strokeRgb.b),
          opacity: ann.opacity
        });
      } else if (ann.kind === 'pen' || ann.kind === 'highlighter') {
        if (ann.points.length < 2) continue;
        const strokeRgb = parseHexToRgb(ann.color || '#111827');
        for (let i = 1; i < ann.points.length; i++) {
          const prevPt = visualPointToRawPdfPoint(
            ann.points[i - 1].nx * visW,
            ann.points[i - 1].ny * visH,
            rawW,
            rawH,
            totalRot
          );
          const curPt = visualPointToRawPdfPoint(
            ann.points[i].nx * visW,
            ann.points[i].ny * visH,
            rawW,
            rawH,
            totalRot
          );
          pdfPage.drawLine({
            start: { x: prevPt.rx, y: prevPt.ry },
            end: { x: curPt.rx, y: curPt.ry },
            thickness: ann.strokeWidthPt,
            color: rgb(strokeRgb.r, strokeRgb.g, strokeRgb.b),
            opacity: ann.opacity
          });
        }
      } else if (ann.kind === 'text') {
        const vx = ann.nx * visW;
        const vyTop = ann.ny * visH;
        const vw = Math.max(40, ann.nw * visW);
        const vh = Math.max(16, ann.nh * visH);

        if (ann.backgroundColor && ann.backgroundColor !== 'transparent') {
          const bgRgb = parseHexToRgb(ann.backgroundColor);
          const box = visualRectToRawPdfBox(vx, vyTop, vw, vh, rawW, rawH, totalRot);
          pdfPage.drawRectangle({
            x: box.rx,
            y: box.ry,
            width: box.rw,
            height: box.rh,
            color: rgb(bgRgb.r, bgRgb.g, bgRgb.b)
          });
        }

        const font = await resolveStandardFont(
          outDoc,
          fontCache,
          ann.fontFamily,
          ann.bold,
          ann.italic
        );
        const tc = parseHexToRgb(ann.color || '#111827');
        const lines = wrapLinesToWidth(ann.text, font, ann.fontSizePt, vw - 4);
        const lineHeight = ann.fontSizePt * 1.25;

        lines.forEach((line, idx) => {
          const lineBaselineVis = vyTop + ann.fontSizePt * 0.92 + idx * lineHeight;
          const pt = visualPointToRawPdfPoint(vx + 2, lineBaselineVis, rawW, rawH, totalRot);
          pdfPage.drawText(line, {
            x: pt.rx,
            y: pt.ry,
            size: ann.fontSizePt,
            font,
            color: rgb(tc.r, tc.g, tc.b),
            rotate: degrees(totalRot)
          });
        });
      } else if (ann.kind === 'signature' || ann.kind === 'image') {
        if (!ann.dataUrl) continue;
        let embedded = embeddedImages.get(ann.dataUrl);
        if (!embedded) {
          const isJpg = /^data:image\/jpe?g/i.test(ann.dataUrl);
          const resp = await fetch(ann.dataUrl);
          const imgBytes = await resp.arrayBuffer();
          embedded = isJpg
            ? await outDoc.embedJpg(imgBytes)
            : await outDoc.embedPng(imgBytes);
          embeddedImages.set(ann.dataUrl, embedded);
        }
        const vx = ann.nx * visW;
        const vyTop = ann.ny * visH;
        const vw = Math.max(12, ann.nw * visW);
        const vh = Math.max(12, ann.nh * visH);
        const anchor = visualPointToRawPdfPoint(vx, vyTop + vh, rawW, rawH, totalRot);

        pdfPage.drawImage(embedded, {
          x: anchor.rx,
          y: anchor.ry,
          width: vw,
          height: vh,
          opacity: ann.opacity,
          rotate: degrees(totalRot)
        });
      }
    }

    // 3. Apply effective rotation to page dictionary
    if (totalRot !== baseRot) {
      pdfPage.setRotation(degrees(totalRot));
    }
  }

  return await outDoc.save();
}

/**
 * Purges any temporary PDF workspace entries from Supabase (`study_notes` + storage bucket),
 * browser IndexedDB (`xeusar_pdf_storage_v1`), and memory object URLs immediately after
 * the user downloads/installs their edited PDF so zero server storage remains occupied.
 */
export async function cleanupTemporaryStorageAfterInstall(
  tempRef: TemporaryStorageRef | null | undefined,
  supabaseClient?: SupabaseClient | null,
  currentUser?: StudentUser | null
): Promise<{
  removedDbRecord: boolean;
  removedStorageFile: boolean;
  clearedLocalKeys: number;
}> {
  let removedDbRecord = false;
  let removedStorageFile = false;
  let clearedLocalKeys = 0;

  if (!tempRef) {
    return { removedDbRecord, removedStorageFile, clearedLocalKeys };
  }

  // 1. Revoke any lingering Blob Object URLs
  if (Array.isArray(tempRef.objectUrls)) {
    for (const url of tempRef.objectUrls) {
      if (url && url.startsWith('blob:')) {
        try {
          URL.revokeObjectURL(url);
        } catch {}
      }
    }
  }

  // 2. Clear local IndexedDB & memory blob cache entries
  const localKeys = Array.from(
    new Set(
      [
        ...(tempRef.idbKeys || []),
        tempRef.noteId,
        tempRef.storagePath,
        tempRef.contentHash
      ].filter((k): k is string => Boolean(k && k.trim()))
    )
  );
  if (localKeys.length > 0) {
    await deleteLocalPdfBlobKeys(localKeys);
    clearedLocalKeys = localKeys.length;
  }

  // 3. Remove any temporary database row or temporary storage object from Supabase
  if (supabaseClient && tempRef.noteId) {
    try {
      const { error } = await supabaseClient
        .from('study_notes')
        .delete()
        .eq('id', tempRef.noteId);
      if (!error) removedDbRecord = true;
    } catch {}
  }

  if (supabaseClient && tempRef.storagePath && (currentUser || removedDbRecord || tempRef.noteId)) {
    const bucket = tempRef.storageBucket || 'study-materials';
    try {
      const { error } = await supabaseClient.storage
        .from(bucket)
        .remove([tempRef.storagePath]);
      if (!error) removedStorageFile = true;
    } catch {}
  }

  if (supabaseClient && tempRef.contentHash && tempRef.noteId) {
    try {
      await supabaseClient
        .from('stored_files')
        .delete()
        .eq('file_sha256', tempRef.contentHash);
    } catch {}
  }

  return { removedDbRecord, removedStorageFile, clearedLocalKeys };
}
