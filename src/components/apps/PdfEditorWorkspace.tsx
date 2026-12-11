import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowDown,
  ArrowUp,
  Bold,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Copy,
  Download,
  Eraser,
  FilePlus2,
  FileText,
  FolderPlus,
  Highlighter,
  ImagePlus,
  Italic,
  Layers,
  Maximize2,
  Minus,
  MousePointer2,
  PenLine,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  ShieldCheck,
  Signature,
  SlidersHorizontal,
  Square,
  Trash2,
  Type,
  Undo2,
  Upload,
  X,
  ZoomIn,
  ZoomOut
} from 'lucide-react';
import { SupabaseClient } from '@supabase/supabase-js';
import { StudentUser, StudyNote } from '../../types/index.ts';
import { pdfjsLib, resolveViewablePdfForNote } from '../../lib/pdfViewerService.ts';
import { useScreenLayout } from '../../lib/useScreenLayout.ts';
import {
  EditorFontFamily,
  PdfEditorPage,
  PdfEditorTool,
  PdfExtractedTextSpan,
  PdfImageAnnotation,
  PdfOverlayAnnotation,
  PdfPathAnnotation,
  PdfShapeAnnotation,
  PdfSourceDocument,
  PdfTextAnnotation,
  SavedSignatureItem,
  TemporaryStorageRef,
  buildEditedPdfBytes,
  cleanupTemporaryStorageAfterInstall,
  createBlankPdfBytes,
  parsePdfSourceForEditor,
  renderSourcePageToCanvas,
  sampleBackgroundHexAtSpan
} from '../../lib/pdfEditorEngine.ts';
import { SignatureModal } from './SignatureModal.tsx';

interface PdfEditorWorkspaceProps {
  onBackToApps?: () => void;
  user: StudentUser | null;
  supabaseClient?: SupabaseClient | null;
  libraryNotes?: StudyNote[];
  onTriggerToast?: (msg: string) => void;
  initialTempRef?: TemporaryStorageRef | null;
}

const COLOR_SWATCHES = ['#111827', '#00f0ff', '#2563eb', '#dc2626', '#16a34a', '#d97706', '#ffffff'];
const HIGHLIGHT_SWATCHES = ['#fde047', '#67e8f9', '#f472b6', '#86efac'];

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function rotateNormBoxCw(nx: number, ny: number, nw: number, nh: number) {
  return {
    nx: Math.max(0, Math.min(1, 1 - ny - nh)),
    ny: Math.max(0, Math.min(1, nx)),
    nw: nh,
    nh: nw
  };
}

interface ThumbnailProps {
  page: PdfEditorPage;
  pdfJsDoc: any | null;
  isActive: boolean;
  pageIndex: number;
  onSelect: () => void;
}

const PageThumbnail: React.FC<ThumbnailProps> = ({
  page,
  pdfJsDoc,
  isActive,
  pageIndex,
  onSelect
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (!page.sourceId || !pdfJsDoc) {
      const w = 108;
      const h = Math.round((page.heightPt / Math.max(1, page.widthPt)) * w);
      canvas.width = w;
      canvas.height = h;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#e5e7eb';
        ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
      }
      return;
    }

    const scale = 108 / Math.max(1, page.widthPt);
    renderSourcePageToCanvas(pdfJsDoc, page.sourcePageIndex, canvas, scale, page.userRotation).catch(
      () => {
        if (cancelled) return;
      }
    );

    return () => {
      cancelled = true;
    };
  }, [page.id, page.sourceId, page.sourcePageIndex, page.userRotation, page.widthPt, page.heightPt, pdfJsDoc]);

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full p-2 rounded-xl border text-left transition-all cursor-pointer group ${
        isActive
          ? 'bg-[#00f0ff]/12 border-[#00f0ff] shadow-[0_0_16px_rgba(0,240,255,0.16)]'
          : 'bg-white/[0.02] border-white/10 hover:border-white/25 hover:bg-white/[0.04]'
      }`}
    >
      <div className="bg-white rounded-md overflow-hidden mx-auto w-fit shadow-sm">
        <canvas ref={canvasRef} className="block max-w-full" />
      </div>
      <div className="flex items-center justify-between mt-1.5 px-0.5 text-[11px] font-jetbrains">
        <span className={isActive ? 'text-[#00f0ff] font-bold' : 'text-white/65'}>
          Page {pageIndex + 1}
        </span>
        {(page.annotations.length > 0 || page.textSpans.some(s => s.isEdited || s.isDeleted)) && (
          <span className="text-[10px] text-emerald-400">Edited</span>
        )}
      </div>
    </button>
  );
};

export const PdfEditorWorkspace: React.FC<PdfEditorWorkspaceProps> = ({
  onBackToApps,
  user,
  supabaseClient,
  libraryNotes = [],
  onTriggerToast,
  initialTempRef = null
}) => {
  const screenLayout = useScreenLayout();
  const isCompactLayout = !screenLayout.isDesktop;

  const [pages, setPages] = useState<PdfEditorPage[]>([]);
  const [activePageIndex, setActivePageIndex] = useState<number>(0);
  const [docTitle, setDocTitle] = useState<string>('untitled-document.pdf');
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [lastCleanupNote, setLastCleanupNote] = useState<string | null>(null);

  const [activeTool, setActiveTool] = useState<PdfEditorTool>('edit-text');
  const [zoom, setZoom] = useState<number>(1.0);
  const [activeColor, setActiveColor] = useState<string>('#111827');
  const [highlightColor, setHighlightColor] = useState<string>('#fde047');
  const [strokeWidth, setStrokeWidth] = useState<number>(2.5);
  const [whiteoutFill, setWhiteoutFill] = useState<'#ffffff' | '#000000'>('#ffffff');
  const [defaultFontFamily, setDefaultFontFamily] = useState<EditorFontFamily>('helvetica');
  const [defaultFontSize, setDefaultFontSize] = useState<number>(13);

  const [selectedSpanId, setSelectedSpanId] = useState<string | null>(null);
  const [selectedAnnId, setSelectedAnnId] = useState<string | null>(null);
  const [savedSignatures, setSavedSignatures] = useState<SavedSignatureItem[]>([]);
  const [isSignatureModalOpen, setIsSignatureModalOpen] = useState<boolean>(false);
  const [showLibraryPicker, setShowLibraryPicker] = useState<boolean>(false);
  const [libraryFilter, setLibraryFilter] = useState<string>('');

  // Adaptive compact drawers (for mobile phones & tablets < 1024px)
  const [showMobilePagesSheet, setShowMobilePagesSheet] = useState<boolean>(false);
  const [showMobileInspectorSheet, setShowMobileInspectorSheet] = useState<boolean>(false);

  // Undo / Redo stacks
  const [historyStack, setHistoryStack] = useState<PdfEditorPage[][]>([]);
  const [historyCursor, setHistoryCursor] = useState<number>(-1);

  // Refs for PDF binary sources & PDF.js document proxies
  const sourcesRef = useRef<Map<string, PdfSourceDocument>>(new Map());
  const pdfJsDocsRef = useRef<Map<string, any>>(new Map());
  const [docRenderVersion, setDocRenderVersion] = useState<number>(0);
  const tempStorageRef = useRef<TemporaryStorageRef | null>(initialTempRef);

  const viewportSectionRef = useRef<HTMLElement | null>(null);
  const pageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayLayerRef = useRef<HTMLDivElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const mergeInputRef = useRef<HTMLInputElement | null>(null);
  const pendingAutoFitRef = useRef<boolean>(false);

  // Live drawing / dragging state
  const [draftPath, setDraftPath] = useState<PdfPathAnnotation | null>(null);
  const [draftShape, setDraftShape] = useState<PdfShapeAnnotation | null>(null);
  const dragStateRef = useRef<{
    type: 'move-ann' | 'resize-ann' | 'draw-path' | 'draw-shape';
    annId?: string;
    startNx: number;
    startNy: number;
    origNx: number;
    origNy: number;
    origNw: number;
    origNh: number;
  } | null>(null);

  const activePage = pages[activePageIndex] || null;

  const computeFitZoomForPage = useCallback(
    (pageWidthPt: number) => {
      const containerW = viewportSectionRef.current?.clientWidth || screenLayout.width;
      const horizontalChrome = isCompactLayout ? 24 : 56;
      const usableW = Math.max(240, containerW - horizontalChrome);
      const raw = usableW / Math.max(100, pageWidthPt);
      const maxAuto = isCompactLayout ? 1.15 : 1.25;
      return Math.max(0.38, Math.min(maxAuto, Number(raw.toFixed(2))));
    },
    [screenLayout.width, isCompactLayout]
  );

  const handleFitToWidth = useCallback(() => {
    if (!activePage) return;
    setZoom(computeFitZoomForPage(activePage.widthPt));
  }, [activePage, computeFitZoomForPage]);

  // Auto-fit when opening a PDF or switching mobile orientation
  useEffect(() => {
    if (!activePage || !pendingAutoFitRef.current) return;
    pendingAutoFitRef.current = false;
    const raf = window.requestAnimationFrame(() => {
      setZoom(computeFitZoomForPage(activePage.widthPt));
    });
    return () => window.cancelAnimationFrame(raf);
  }, [activePage, computeFitZoomForPage]);

  useEffect(() => {
    if (!activePage || !isCompactLayout) return;
    setZoom(computeFitZoomForPage(activePage.widthPt));
  }, [screenLayout.orientation, isCompactLayout]);

  const commitPages = useCallback(
    (updater: PdfEditorPage[] | ((prev: PdfEditorPage[]) => PdfEditorPage[]), recordHistory = true) => {
      setPages(prev => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        if (recordHistory) {
          setHistoryStack(stack => {
            const sliced = stack.slice(0, historyCursor + 1);
            const appended = [...sliced, next].slice(-35);
            setHistoryCursor(appended.length - 1);
            return appended;
          });
        }
        return next;
      });
    },
    [historyCursor]
  );

  const handleUndo = useCallback(() => {
    if (historyCursor <= 0) return;
    const targetIdx = historyCursor - 1;
    const snap = historyStack[targetIdx];
    if (!snap) return;
    setHistoryCursor(targetIdx);
    setPages(snap);
    setActivePageIndex(prev => Math.min(prev, Math.max(0, snap.length - 1)));
    setSelectedAnnId(null);
    setSelectedSpanId(null);
  }, [historyCursor, historyStack]);

  const handleRedo = useCallback(() => {
    if (historyCursor >= historyStack.length - 1) return;
    const targetIdx = historyCursor + 1;
    const snap = historyStack[targetIdx];
    if (!snap) return;
    setHistoryCursor(targetIdx);
    setPages(snap);
    setActivePageIndex(prev => Math.min(prev, Math.max(0, snap.length - 1)));
    setSelectedAnnId(null);
    setSelectedSpanId(null);
  }, [historyCursor, historyStack]);

  // Clean up all PDF.js proxies on unmount
  useEffect(() => {
    return () => {
      for (const doc of pdfJsDocsRef.current.values()) {
        if (doc && typeof doc.destroy === 'function') {
          doc.destroy().catch(() => {});
        }
      }
      pdfJsDocsRef.current.clear();
      sourcesRef.current.clear();
    };
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    if (pages.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (isEditingInput) return;
        e.preventDefault();
        handleUndo();
      } else if (
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'z')
      ) {
        if (isEditingInput) return;
        e.preventDefault();
        handleRedo();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && !isEditingInput && selectedAnnId) {
        e.preventDefault();
        commitPages(prev =>
          prev.map((pg, idx) =>
            idx === activePageIndex
              ? { ...pg, annotations: pg.annotations.filter(a => a.id !== selectedAnnId) }
              : pg
          )
        );
        setSelectedAnnId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pages.length, activePageIndex, selectedAnnId, handleUndo, handleRedo, commitPages]);

  const registerSourceDoc = async (source: PdfSourceDocument) => {
    sourcesRef.current.set(source.id, source);
    const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(source.bytes) });
    const pdfDoc = await loadingTask.promise;
    pdfJsDocsRef.current.set(source.id, pdfDoc);
    setDocRenderVersion(v => v + 1);
  };

  const resetCurrentDocument = async () => {
    for (const doc of pdfJsDocsRef.current.values()) {
      if (doc && typeof doc.destroy === 'function') {
        await doc.destroy().catch(() => {});
      }
    }
    pdfJsDocsRef.current.clear();
    sourcesRef.current.clear();
    setPages([]);
    setHistoryStack([]);
    setHistoryCursor(-1);
    setActivePageIndex(0);
    setSelectedAnnId(null);
    setSelectedSpanId(null);
    setShowMobilePagesSheet(false);
    setShowMobileInspectorSheet(false);
    setLastCleanupNote(null);
  };

  const openPdfBytesInEditor = async (
    bytes: ArrayBuffer | Uint8Array,
    fileName: string,
    tempRef?: TemporaryStorageRef | null
  ) => {
    setIsBusy(true);
    setLastCleanupNote(null);
    try {
      await resetCurrentDocument();
      const { source, pages: parsedPages } = await parsePdfSourceForEditor(bytes, fileName);
      await registerSourceDoc(source);
      const baseName = fileName.replace(/\.pdf$/i, '') || 'document';
      setDocTitle(`${baseName}-edited.pdf`);
      tempStorageRef.current = tempRef || null;
      pendingAutoFitRef.current = true;
      setPages(parsedPages);
      setHistoryStack([parsedPages]);
      setHistoryCursor(0);
      setActivePageIndex(0);
      setActiveTool('edit-text');
    } catch (err: any) {
      onTriggerToast?.(err?.message || 'Could not parse PDF file. Ensure it is a valid, unencrypted PDF.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleOpenLocalFile = async (file: File) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      onTriggerToast?.('Please select a valid .pdf document.');
      return;
    }
    const buffer = await file.arrayBuffer();
    await openPdfBytesInEditor(buffer, file.name, null);
  };

  const handleCreateBlankPdf = async () => {
    setIsBusy(true);
    try {
      const bytes = await createBlankPdfBytes();
      await openPdfBytesInEditor(bytes, 'new-document.pdf', null);
      setActiveTool('add-text');
    } finally {
      setIsBusy(false);
    }
  };

  const handleOpenLibraryNote = async (note: StudyNote) => {
    setIsBusy(true);
    setShowLibraryPicker(false);
    try {
      const resolved = await resolveViewablePdfForNote(note);
      const buffer = await resolved.blob.arrayBuffer();
      await openPdfBytesInEditor(buffer, note.fileName || `${note.title}.pdf`, {
        objectUrls: [resolved.blobUrl],
        idbKeys: [note.id, note.contentHash, note.storagePath, note.fileUrl].filter(Boolean) as string[]
      });
    } catch (err: any) {
      onTriggerToast?.(err?.message || 'Unable to load this PDF into the editor.');
      setIsBusy(false);
    }
  };

  const handleMergePdfFile = async (file: File) => {
    if (!file) return;
    setIsBusy(true);
    try {
      const buffer = await file.arrayBuffer();
      const { source, pages: importedPages } = await parsePdfSourceForEditor(buffer, file.name);
      await registerSourceDoc(source);
      const insertAt = Math.min(pages.length, activePageIndex + 1);
      commitPages(prev => {
        const next = [...prev];
        next.splice(insertAt, 0, ...importedPages);
        return next;
      });
      setActivePageIndex(insertAt);
      onTriggerToast?.(`Inserted ${importedPages.length} page${importedPages.length === 1 ? '' : 's'} from "${file.name}".`);
    } catch {
      onTriggerToast?.('Failed to merge PDF file. Verify it is a valid PDF document.');
    } finally {
      setIsBusy(false);
    }
  };

  // Render active page canvas via PDF.js
  useEffect(() => {
    const canvas = pageCanvasRef.current;
    if (!canvas || !activePage) return;

    if (!activePage.sourceId) {
      const w = Math.floor(activePage.widthPt * zoom);
      const h = Math.floor(activePage.heightPt * zoom);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, w * dpr);
      canvas.height = Math.max(1, h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
      }
      return;
    }

    const pdfDoc = pdfJsDocsRef.current.get(activePage.sourceId);
    if (!pdfDoc) return;

    renderSourcePageToCanvas(
      pdfDoc,
      activePage.sourcePageIndex,
      canvas,
      zoom,
      activePage.userRotation
    ).catch(() => {});
  }, [
    activePage?.id,
    activePage?.sourceId,
    activePage?.sourcePageIndex,
    activePage?.userRotation,
    activePage?.widthPt,
    activePage?.heightPt,
    zoom,
    docRenderVersion
  ]);

  // Page management operations
  const handleAddBlankPage = () => {
    if (!activePage) return;
    const newBlank: PdfEditorPage = {
      id: uid('blank'),
      sourceId: null,
      sourcePageIndex: 0,
      widthPt: activePage.widthPt || 595.28,
      heightPt: activePage.heightPt || 841.89,
      baseRotation: 0,
      userRotation: 0,
      textSpans: [],
      annotations: []
    };
    const insertIdx = activePageIndex + 1;
    commitPages(prev => {
      const next = [...prev];
      next.splice(insertIdx, 0, newBlank);
      return next;
    });
    setActivePageIndex(insertIdx);
    setSelectedAnnId(null);
    setSelectedSpanId(null);
  };

  const handleDuplicatePage = (index: number) => {
    const srcPage = pages[index];
    if (!srcPage) return;
    const copy: PdfEditorPage = {
      ...srcPage,
      id: uid('pg'),
      textSpans: srcPage.textSpans.map(s => ({ ...s, id: uid('span') })),
      annotations: srcPage.annotations.map(a => ({ ...a, id: uid('ann') }))
    };
    commitPages(prev => {
      const next = [...prev];
      next.splice(index + 1, 0, copy);
      return next;
    });
    setActivePageIndex(index + 1);
  };

  const handleDeletePage = (index: number) => {
    if (pages.length <= 1) {
      onTriggerToast?.('A PDF must contain at least 1 page.');
      return;
    }
    commitPages(prev => prev.filter((_, idx) => idx !== index));
    setActivePageIndex(prev => Math.max(0, Math.min(prev, pages.length - 2)));
    setSelectedAnnId(null);
    setSelectedSpanId(null);
  };

  const handleMovePage = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= pages.length) return;
    commitPages(prev => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
    setActivePageIndex(target);
  };

  const handleRotatePageCw = (index: number) => {
    commitPages(prev =>
      prev.map((pg, idx) => {
        if (idx !== index) return pg;
        const nextUserRot = (pg.userRotation + 90) % 360;
        const rotatedSpans = pg.textSpans.map(s => {
          const r = rotateNormBoxCw(s.nx, s.ny, s.nw, s.nh);
          return {
            ...s,
            nx: r.nx,
            ny: r.ny,
            nw: r.nw,
            nh: r.nh,
            baselineNy: r.ny + r.nh * 0.78
          };
        });
        const rotatedAnns: PdfOverlayAnnotation[] = pg.annotations.map(ann => {
          if (ann.kind === 'pen' || ann.kind === 'highlighter') {
            return {
              ...ann,
              points: ann.points.map(p => ({ nx: 1 - p.ny, ny: p.nx }))
            };
          }
          const boxAnn = ann as Exclude<PdfOverlayAnnotation, PdfPathAnnotation>;
          if (boxAnn.kind === 'line') {
            const p1 = { nx: 1 - boxAnn.ny, ny: boxAnn.nx };
            const p2x = 1 - (boxAnn.y2 ?? boxAnn.ny + boxAnn.nh);
            const p2y = boxAnn.x2 ?? boxAnn.nx + boxAnn.nw;
            return {
              ...boxAnn,
              nx: p1.nx,
              ny: p1.ny,
              x2: p2x,
              y2: p2y
            };
          }
          const r = rotateNormBoxCw(boxAnn.nx, boxAnn.ny, boxAnn.nw, boxAnn.nh);
          return { ...boxAnn, nx: r.nx, ny: r.ny, nw: r.nw, nh: r.nh };
        });
        return {
          ...pg,
          widthPt: pg.heightPt,
          heightPt: pg.widthPt,
          userRotation: nextUserRot,
          textSpans: rotatedSpans,
          annotations: rotatedAnns
        };
      })
    );
  };

  const updateSpan = (spanId: string, patch: Partial<PdfExtractedTextSpan>) => {
    commitPages(prev =>
      prev.map((pg, idx) => {
        if (idx !== activePageIndex) return pg;
        return {
          ...pg,
          textSpans: pg.textSpans.map(s => {
            if (s.id !== spanId) return s;
            const bgColor =
              s.bgColor === '#ffffff' && pageCanvasRef.current
                ? sampleBackgroundHexAtSpan(pageCanvasRef.current, s)
                : s.bgColor;
            return {
              ...s,
              bgColor,
              ...patch,
              isEdited: patch.isDeleted !== undefined ? s.isEdited : true
            };
          })
        };
      })
    );
  };

  const resetSpanToOriginal = (spanId: string) => {
    commitPages(prev =>
      prev.map((pg, idx) => {
        if (idx !== activePageIndex) return pg;
        return {
          ...pg,
          textSpans: pg.textSpans.map(s =>
            s.id === spanId
              ? { ...s, text: s.originalText, isEdited: false, isDeleted: false }
              : s
          )
        };
      })
    );
  };

  const updateAnnotation = (annId: string, patch: Record<string, any>, pushHistory = true) => {
    commitPages(
      prev =>
        prev.map((pg, idx) =>
          idx === activePageIndex
            ? {
                ...pg,
                annotations: pg.annotations.map(a =>
                  a.id === annId ? ({ ...a, ...patch } as PdfOverlayAnnotation) : a
                )
              }
            : pg
        ),
      pushHistory
    );
  };

  const duplicateSelectedAnnotation = () => {
    if (!activePage || !selectedAnnId) return;
    const orig = activePage.annotations.find(a => a.id === selectedAnnId);
    if (!orig || orig.kind === 'pen' || orig.kind === 'highlighter') return;
    const boxOrig = orig as Exclude<PdfOverlayAnnotation, PdfPathAnnotation>;
    const clone: Exclude<PdfOverlayAnnotation, PdfPathAnnotation> = {
      ...boxOrig,
      id: uid('copy'),
      nx: Math.min(0.85, boxOrig.nx + 0.03),
      ny: Math.min(0.9, boxOrig.ny + 0.03)
    };
    commitPages(prev =>
      prev.map((pg, idx) =>
        idx === activePageIndex ? { ...pg, annotations: [...pg.annotations, clone] } : pg
      )
    );
    setSelectedAnnId(clone.id);
  };

  const deleteSelectedAnnotation = () => {
    if (!selectedAnnId) return;
    commitPages(prev =>
      prev.map((pg, idx) =>
        idx === activePageIndex
          ? { ...pg, annotations: pg.annotations.filter(a => a.id !== selectedAnnId) }
          : pg
      )
    );
    setSelectedAnnId(null);
    setShowMobileInspectorSheet(false);
  };

  const getNormalizedPointer = (e: React.PointerEvent<HTMLElement>) => {
    const layer = overlayLayerRef.current;
    if (!layer) return { nx: 0, ny: 0 };
    const rect = layer.getBoundingClientRect();
    return {
      nx: Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width))),
      ny: Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)))
    };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePage) return;
    if (e.target !== overlayLayerRef.current && (e.target as HTMLElement).dataset.canvasBg !== 'true') {
      return;
    }

    const { nx, ny } = getNormalizedPointer(e);

    if (activeTool === 'select' || activeTool === 'edit-text') {
      setSelectedAnnId(null);
      setSelectedSpanId(null);
      return;
    }

    if (activeTool === 'add-text') {
      const newText: PdfTextAnnotation = {
        id: uid('txt'),
        kind: 'text',
        nx: Math.min(0.68, nx),
        ny: Math.min(0.9, ny),
        nw: 0.34,
        nh: 0.07,
        text: 'Type text here',
        fontSizePt: defaultFontSize,
        fontFamily: defaultFontFamily,
        color: activeColor === '#ffffff' ? '#111827' : activeColor,
        bold: false,
        italic: false,
        backgroundColor: 'transparent'
      };
      commitPages(prev =>
        prev.map((pg, idx) =>
          idx === activePageIndex ? { ...pg, annotations: [...pg.annotations, newText] } : pg
        )
      );
      setSelectedAnnId(newText.id);
      setSelectedSpanId(null);
      setActiveTool('select');
      if (isCompactLayout) {
        setShowMobileInspectorSheet(true);
      }
      return;
    }

    if (activeTool === 'signature') {
      if (savedSignatures.length > 0) {
        const sig = savedSignatures[0];
        placeSignatureAnnotation(sig, Math.max(0.05, nx - 0.14), Math.max(0.05, ny - 0.04));
      } else {
        setIsSignatureModalOpen(true);
      }
      return;
    }

    if (activeTool === 'image') {
      imageInputRef.current?.click();
      return;
    }

    if (activeTool === 'pen' || activeTool === 'highlighter') {
      e.currentTarget.setPointerCapture(e.pointerId);
      const pathAnn: PdfPathAnnotation = {
        id: uid(activeTool),
        kind: activeTool,
        points: [{ nx, ny }],
        color: activeTool === 'highlighter' ? highlightColor : activeColor,
        strokeWidthPt: activeTool === 'highlighter' ? 14 : strokeWidth,
        opacity: activeTool === 'highlighter' ? 0.38 : 1
      };
      setDraftPath(pathAnn);
      dragStateRef.current = {
        type: 'draw-path',
        startNx: nx,
        startNy: ny,
        origNx: nx,
        origNy: ny,
        origNw: 0,
        origNh: 0
      };
      return;
    }

    if (
      activeTool === 'whiteout' ||
      activeTool === 'rect' ||
      activeTool === 'circle' ||
      activeTool === 'line'
    ) {
      e.currentTarget.setPointerCapture(e.pointerId);
      const shape: PdfShapeAnnotation = {
        id: uid(activeTool),
        kind: activeTool,
        nx,
        ny,
        nw: 0.01,
        nh: 0.01,
        x2: nx,
        y2: ny,
        strokeColor: activeTool === 'whiteout' ? whiteoutFill : activeColor,
        fillColor: activeTool === 'whiteout' ? whiteoutFill : undefined,
        strokeWidthPt: strokeWidth,
        opacity: 1
      };
      setDraftShape(shape);
      dragStateRef.current = {
        type: 'draw-shape',
        startNx: nx,
        startNy: ny,
        origNx: nx,
        origNy: ny,
        origNw: 0,
        origNh: 0
      };
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || !activePage) return;
    const { nx, ny } = getNormalizedPointer(e);

    if (drag.type === 'draw-path' && draftPath) {
      setDraftPath(prev => (prev ? { ...prev, points: [...prev.points, { nx, ny }] } : null));
      return;
    }

    if (drag.type === 'draw-shape' && draftShape) {
      if (draftShape.kind === 'line') {
        setDraftShape(prev => (prev ? { ...prev, x2: nx, y2: ny } : null));
      } else {
        const minX = Math.min(drag.startNx, nx);
        const minY = Math.min(drag.startNy, ny);
        const w = Math.max(0.015, Math.abs(nx - drag.startNx));
        const h = Math.max(0.015, Math.abs(ny - drag.startNy));
        setDraftShape(prev => (prev ? { ...prev, nx: minX, ny: minY, nw: w, nh: h } : null));
      }
      return;
    }

    if (drag.type === 'move-ann' && drag.annId) {
      const dx = nx - drag.startNx;
      const dy = ny - drag.startNy;
      const newNx = Math.max(0, Math.min(1 - drag.origNw, drag.origNx + dx));
      const newNy = Math.max(0, Math.min(1 - drag.origNh, drag.origNy + dy));
      setPages(prev =>
        prev.map((pg, idx) =>
          idx === activePageIndex
            ? {
                ...pg,
                annotations: pg.annotations.map(a =>
                  a.id === drag.annId ? ({ ...a, nx: newNx, ny: newNy } as PdfOverlayAnnotation) : a
                )
              }
            : pg
        )
      );
    }

    if (drag.type === 'resize-ann' && drag.annId) {
      const dx = nx - drag.startNx;
      const dy = ny - drag.startNy;
      const newNw = Math.max(0.05, Math.min(1 - drag.origNx, drag.origNw + dx));
      const newNh = Math.max(0.03, Math.min(1 - drag.origNy, drag.origNh + dy));
      setPages(prev =>
        prev.map((pg, idx) =>
          idx === activePageIndex
            ? {
                ...pg,
                annotations: pg.annotations.map(a =>
                  a.id === drag.annId ? ({ ...a, nw: newNw, nh: newNh } as PdfOverlayAnnotation) : a
                )
              }
            : pg
        )
      );
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag) return;
    dragStateRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}

    if (drag.type === 'draw-path' && draftPath) {
      if (draftPath.points.length >= 2) {
        commitPages(prev =>
          prev.map((pg, idx) =>
            idx === activePageIndex ? { ...pg, annotations: [...pg.annotations, draftPath] } : pg
          )
        );
      }
      setDraftPath(null);
      return;
    }

    if (drag.type === 'draw-shape' && draftShape) {
      const hasArea =
        draftShape.kind === 'line'
          ? Math.hypot((draftShape.x2 || 0) - draftShape.nx, (draftShape.y2 || 0) - draftShape.ny) > 0.012
          : draftShape.nw > 0.015 && draftShape.nh > 0.012;
      if (hasArea) {
        commitPages(prev =>
          prev.map((pg, idx) =>
            idx === activePageIndex ? { ...pg, annotations: [...pg.annotations, draftShape] } : pg
          )
        );
        setSelectedAnnId(draftShape.id);
      }
      setDraftShape(null);
      return;
    }

    if (drag.type === 'move-ann' || drag.type === 'resize-ann') {
      commitPages(prev => prev, true);
    }
  };

  const placeSignatureAnnotation = (sig: SavedSignatureItem, nx = 0.34, ny = 0.72) => {
    if (!activePage) return;
    const nw = isCompactLayout ? 0.32 : 0.24;
    const pageAspect = activePage.widthPt / Math.max(1, activePage.heightPt);
    const nh = Math.max(0.045, Math.min(0.25, (nw * pageAspect) / Math.max(0.4, sig.aspectRatio)));
    const ann: PdfImageAnnotation = {
      id: uid('sig'),
      kind: 'signature',
      nx: Math.min(1 - nw, Math.max(0, nx)),
      ny: Math.min(1 - nh, Math.max(0, ny)),
      nw,
      nh,
      dataUrl: sig.dataUrl,
      opacity: 1,
      label: sig.label
    };
    commitPages(prev =>
      prev.map((pg, idx) =>
        idx === activePageIndex ? { ...pg, annotations: [...pg.annotations, ann] } : pg
      )
    );
    setSelectedAnnId(ann.id);
    setSelectedSpanId(null);
    setActiveTool('select');
  };

  const handleConfirmNewSignature = (sigData: Omit<SavedSignatureItem, 'id'>) => {
    const saved: SavedSignatureItem = { ...sigData, id: uid('savedsig') };
    setSavedSignatures(prev => [saved, ...prev]);
    setIsSignatureModalOpen(false);
    placeSignatureAnnotation(saved);
  };

  const handleInsertImageFile = (file: File) => {
    if (!file || !activePage) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const img = new Image();
      img.onload = () => {
        const aspect = img.width / Math.max(1, img.height);
        const pageAspect = activePage.widthPt / Math.max(1, activePage.heightPt);
        const nw = 0.3;
        const nh = Math.max(0.05, Math.min(0.45, (nw * pageAspect) / Math.max(0.3, aspect)));
        const ann: PdfImageAnnotation = {
          id: uid('img'),
          kind: 'image',
          nx: 0.32,
          ny: 0.32,
          nw,
          nh,
          dataUrl,
          opacity: 1,
          label: file.name
        };
        commitPages(prev =>
          prev.map((pg, idx) =>
            idx === activePageIndex ? { ...pg, annotations: [...pg.annotations, ann] } : pg
          )
        );
        setSelectedAnnId(ann.id);
        setSelectedSpanId(null);
        setActiveTool('select');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  // Download/Install edited PDF AND remove temporary file from website storage/database
  const handleDownloadAndInstallPdf = async () => {
    if (pages.length === 0 || isExporting) return;
    setIsExporting(true);
    try {
      const pdfBytes = await buildEditedPdfBytes(sourcesRef.current, pages);
      const safeName = (docTitle.trim() || 'edited-document.pdf').replace(/\.pdf$/i, '') + '.pdf';
      const arrayBuf = pdfBytes.buffer.slice(
        pdfBytes.byteOffset,
        pdfBytes.byteOffset + pdfBytes.byteLength
      ) as ArrayBuffer;
      const outBlob = new Blob([arrayBuf], { type: 'application/pdf' });
      const blobUrl = URL.createObjectURL(outBlob);

      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = safeName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setTimeout(() => {
        try {
          URL.revokeObjectURL(blobUrl);
        } catch {}
      }, 2000);

      await cleanupTemporaryStorageAfterInstall(tempStorageRef.current, supabaseClient, user);
      tempStorageRef.current = null;

      const notice = `Installed "${safeName}" directly to your device. Temporary storage cleared (0 KB retained on server).`;
      setLastCleanupNote(notice);
      onTriggerToast?.(notice);
    } catch (err: any) {
      onTriggerToast?.(err?.message || 'Failed to build edited PDF.');
    } finally {
      setIsExporting(false);
    }
  };

  const selectedSpan = useMemo(
    () => activePage?.textSpans.find(s => s.id === selectedSpanId) || null,
    [activePage, selectedSpanId]
  );

  const selectedAnnotation = useMemo(
    () => activePage?.annotations.find(a => a.id === selectedAnnId) || null,
    [activePage, selectedAnnId]
  );

  const filteredLibraryNotes = useMemo(() => {
    const q = libraryFilter.trim().toLowerCase();
    const list = libraryNotes.filter(n => !n.isRestricted);
    if (!q) return list.slice(0, 12);
    return list
      .filter(
        n =>
          n.title.toLowerCase().includes(q) ||
          n.subject.toLowerCase().includes(q) ||
          (n.courseCode || '').toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [libraryNotes, libraryFilter]);

  const displayedWidthPx = activePage ? Math.floor(activePage.widthPt * zoom) : 600;
  const displayedHeightPx = activePage ? Math.floor(activePage.heightPt * zoom) : 840;

  const isDrawingToolActive =
    activeTool === 'pen' ||
    activeTool === 'highlighter' ||
    activeTool === 'whiteout' ||
    activeTool === 'rect' ||
    activeTool === 'circle' ||
    activeTool === 'line';

  // Reusable Inspector Content (shared across Desktop Sidebar & Mobile Slide-Up Bottom Sheet)
  const renderInspectorBody = () => (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-xs font-bold text-white uppercase tracking-wider font-jetbrains">
            Inspector
          </h3>
          <p className="text-[11px] text-white/55 mt-0.5">
            {selectedSpan
              ? 'Editing existing PDF text block'
              : selectedAnnotation
              ? `Editing ${selectedAnnotation.kind} element`
              : 'Tap any PDF text line or overlay item to edit'}
          </p>
        </div>
        {isCompactLayout && (
          <button
            type="button"
            onClick={() => setShowMobileInspectorSheet(false)}
            className="min-h-[36px] px-3 rounded-lg bg-[#00f0ff] text-black text-xs font-bold cursor-pointer"
          >
            Done
          </button>
        )}
      </div>

      {selectedSpan && (
        <div className="space-y-3 pt-2 border-t border-white/10">
          <div>
            <label className="block text-[11px] font-jetbrains text-white/60 mb-1">
              PDF Text Content
            </label>
            <textarea
              rows={3}
              value={selectedSpan.text}
              onChange={e => updateSpan(selectedSpan.id, { text: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/15 text-sm sm:text-xs text-white focus:outline-none focus:border-[#00f0ff]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-jetbrains text-white/60 mb-1">Font</label>
              <select
                value={selectedSpan.fontFamily}
                onChange={e =>
                  updateSpan(selectedSpan.id, {
                    fontFamily: e.target.value as EditorFontFamily
                  })
                }
                className="w-full min-h-[42px] sm:min-h-0 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/15 text-xs text-white"
              >
                <option value="helvetica">Helvetica</option>
                <option value="times">Times Roman</option>
                <option value="courier">Courier</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-jetbrains text-white/60 mb-1">Size (pt)</label>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    updateSpan(selectedSpan.id, {
                      fontSizePt: Math.max(6, Math.round(selectedSpan.fontSizePt - 1))
                    })
                  }
                  className="min-w-[38px] min-h-[42px] sm:min-w-[28px] sm:min-h-[30px] rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 flex items-center justify-center text-white cursor-pointer"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="flex-1 text-center text-xs font-jetbrains tabular-nums text-white">
                  {Math.round(selectedSpan.fontSizePt)}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    updateSpan(selectedSpan.id, {
                      fontSizePt: Math.min(72, Math.round(selectedSpan.fontSizePt + 1))
                    })
                  }
                  className="min-w-[38px] min-h-[42px] sm:min-w-[28px] sm:min-h-[30px] rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 flex items-center justify-center text-white cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => updateSpan(selectedSpan.id, { bold: !selectedSpan.bold })}
                className={`min-w-[44px] min-h-[44px] sm:w-8 sm:h-8 sm:min-w-0 sm:min-h-0 rounded-lg border flex items-center justify-center cursor-pointer ${
                  selectedSpan.bold
                    ? 'bg-[#00f0ff] text-black border-[#00f0ff]'
                    : 'bg-white/5 text-white/70 border-white/10'
                }`}
              >
                <Bold className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => updateSpan(selectedSpan.id, { italic: !selectedSpan.italic })}
                className={`min-w-[44px] min-h-[44px] sm:w-8 sm:h-8 sm:min-w-0 sm:min-h-0 rounded-lg border flex items-center justify-center cursor-pointer ${
                  selectedSpan.italic
                    ? 'bg-[#00f0ff] text-black border-[#00f0ff]'
                    : 'bg-white/5 text-white/70 border-white/10'
                }`}
              >
                <Italic className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              </button>
            </div>
            <input
              type="color"
              value={selectedSpan.color}
              onChange={e => updateSpan(selectedSpan.id, { color: e.target.value })}
              title="Text ink color"
              className="w-10 h-10 sm:w-8 sm:h-8 rounded cursor-pointer bg-transparent border-0"
            />
          </div>

          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => resetSpanToOriginal(selectedSpan.id)}
              className="flex-1 min-h-[42px] sm:min-h-0 flex items-center justify-center gap-1 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white/75 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Revert
            </button>
            <button
              type="button"
              onClick={() =>
                updateSpan(selectedSpan.id, { isDeleted: !selectedSpan.isDeleted })
              }
              className={`flex-1 min-h-[42px] sm:min-h-0 flex items-center justify-center gap-1 py-2 rounded-xl border text-xs cursor-pointer ${
                selectedSpan.isDeleted
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                  : 'bg-rose-500/12 border-rose-500/25 text-rose-300 hover:bg-rose-500/20'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              {selectedSpan.isDeleted ? 'Restore' : 'Erase Text'}
            </button>
          </div>
        </div>
      )}

      {selectedAnnotation && (
        <div className="space-y-3 pt-2 border-t border-white/10">
          {selectedAnnotation.kind === 'text' && (
            <>
              <div>
                <label className="block text-[11px] font-jetbrains text-white/60 mb-1">
                  Text Content
                </label>
                <textarea
                  rows={3}
                  value={selectedAnnotation.text}
                  onChange={e =>
                    updateAnnotation(selectedAnnotation.id, { text: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/15 text-sm sm:text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-jetbrains text-white/60 mb-1">Font</label>
                  <select
                    value={selectedAnnotation.fontFamily}
                    onChange={e =>
                      updateAnnotation(selectedAnnotation.id, {
                        fontFamily: e.target.value as EditorFontFamily
                      })
                    }
                    className="w-full min-h-[42px] sm:min-h-0 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/15 text-xs text-white"
                  >
                    <option value="helvetica">Helvetica</option>
                    <option value="times">Times Roman</option>
                    <option value="courier">Courier</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-jetbrains text-white/60 mb-1">Size</label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        updateAnnotation(selectedAnnotation.id, {
                          fontSizePt: Math.max(7, selectedAnnotation.fontSizePt - 1)
                        })
                      }
                      className="min-w-[38px] min-h-[42px] sm:min-w-[28px] sm:min-h-[30px] rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 flex items-center justify-center text-white cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="flex-1 text-center text-xs font-jetbrains tabular-nums text-white">
                      {Math.round(selectedAnnotation.fontSizePt)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateAnnotation(selectedAnnotation.id, {
                          fontSizePt: Math.min(72, selectedAnnotation.fontSizePt + 1)
                        })
                      }
                      className="min-w-[38px] min-h-[42px] sm:min-w-[28px] sm:min-h-[30px] rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 flex items-center justify-center text-white cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      updateAnnotation(selectedAnnotation.id, {
                        bold: !selectedAnnotation.bold
                      })
                    }
                    className={`min-w-[44px] min-h-[44px] sm:w-8 sm:h-8 sm:min-w-0 sm:min-h-0 rounded-lg border flex items-center justify-center cursor-pointer ${
                      selectedAnnotation.bold
                        ? 'bg-[#00f0ff] text-black border-[#00f0ff]'
                        : 'bg-white/5 text-white/70 border-white/10'
                    }`}
                  >
                    <Bold className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateAnnotation(selectedAnnotation.id, {
                        italic: !selectedAnnotation.italic
                      })
                    }
                    className={`min-w-[44px] min-h-[44px] sm:w-8 sm:h-8 sm:min-w-0 sm:min-h-0 rounded-lg border flex items-center justify-center cursor-pointer ${
                      selectedAnnotation.italic
                        ? 'bg-[#00f0ff] text-black border-[#00f0ff]'
                        : 'bg-white/5 text-white/70 border-white/10'
                    }`}
                  >
                    <Italic className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  </button>
                </div>
                <input
                  type="color"
                  value={selectedAnnotation.color}
                  onChange={e =>
                    updateAnnotation(selectedAnnotation.id, { color: e.target.value })
                  }
                  className="w-10 h-10 sm:w-8 sm:h-8 rounded cursor-pointer bg-transparent border-0"
                />
              </div>
            </>
          )}

          {(selectedAnnotation.kind === 'signature' || selectedAnnotation.kind === 'image') && (
            <div>
              <label className="flex items-center justify-between text-[11px] font-jetbrains text-white/60 mb-1">
                <span>Opacity</span>
                <span className="tabular-nums">{Math.round(selectedAnnotation.opacity * 100)}%</span>
              </label>
              <input
                type="range"
                min={0.2}
                max={1}
                step={0.05}
                value={selectedAnnotation.opacity}
                onChange={e =>
                  updateAnnotation(selectedAnnotation.id, {
                    opacity: Number(e.target.value)
                  })
                }
                className="w-full h-8 accent-[#00f0ff]"
              />
            </div>
          )}

          <div className="flex items-center gap-2">
            {selectedAnnotation.kind !== 'pen' && selectedAnnotation.kind !== 'highlighter' && (
              <button
                type="button"
                onClick={duplicateSelectedAnnotation}
                className="flex-1 min-h-[42px] sm:min-h-0 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-white/6 hover:bg-white/12 border border-white/12 text-xs font-semibold text-white cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                Duplicate
              </button>
            )}
            <button
              type="button"
              onClick={deleteSelectedAnnotation}
              className="flex-1 min-h-[42px] sm:min-h-0 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-rose-500/12 hover:bg-rose-500/20 border border-rose-500/25 text-xs font-semibold text-rose-300 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
          </div>
        </div>
      )}

      {!selectedSpan && !selectedAnnotation && (
        <div className="space-y-3 pt-2 border-t border-white/10 text-xs text-white/60">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-jetbrains text-white/55 mb-1">
                New Text Font
              </label>
              <select
                value={defaultFontFamily}
                onChange={e => setDefaultFontFamily(e.target.value as EditorFontFamily)}
                className="w-full min-h-[42px] sm:min-h-0 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/15 text-xs text-white"
              >
                <option value="helvetica">Helvetica</option>
                <option value="times">Times Roman</option>
                <option value="courier">Courier</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-jetbrains text-white/55 mb-1">
                New Text Size
              </label>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setDefaultFontSize(s => Math.max(8, s - 1))}
                  className="min-w-[36px] min-h-[42px] sm:min-w-[28px] sm:min-h-[30px] rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 flex items-center justify-center text-white cursor-pointer"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="flex-1 text-center text-xs font-jetbrains tabular-nums text-white">
                  {defaultFontSize}
                </span>
                <button
                  type="button"
                  onClick={() => setDefaultFontSize(s => Math.min(48, s + 1))}
                  className="min-w-[36px] min-h-[42px] sm:min-w-[28px] sm:min-h-[30px] rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 flex items-center justify-center text-white cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>

          {activePage && activePage.annotations.length > 0 && (
            <div className="pt-2 border-t border-white/10">
              <div className="text-[11px] font-jetbrains text-white/55 mb-1.5">
                Page Annotations ({activePage.annotations.length})
              </div>
              <div className="space-y-1 max-h-36 overflow-y-auto">
                {activePage.annotations.map(ann => (
                  <div
                    key={ann.id}
                    className="flex items-center justify-between px-2.5 py-2 sm:py-1 rounded-lg bg-white/[0.03] border border-white/8 text-xs sm:text-[11px]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAnnId(ann.id);
                        setSelectedSpanId(null);
                      }}
                      className="truncate text-left text-white/80 hover:text-[#00f0ff] cursor-pointer flex-1"
                    >
                      {ann.kind === 'text'
                        ? ann.text
                        : ann.kind === 'signature'
                        ? `Signature: ${ann.label || 'Ink'}`
                        : ann.kind}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        commitPages(prev =>
                          prev.map((pg, idx) =>
                            idx === activePageIndex
                              ? {
                                  ...pg,
                                  annotations: pg.annotations.filter(a => a.id !== ann.id)
                                }
                              : pg
                          )
                        );
                      }}
                      className="text-rose-400/70 hover:text-rose-300 ml-2 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="p-3 rounded-xl bg-white/[0.03] border border-white/8 text-[11px] leading-relaxed text-white/55">
            Runs locally with zero AI limits. Installing your edited PDF removes temporary website
            storage automatically.
          </div>
        </div>
      )}
    </div>
  );

  // Empty Start Screen
  if (pages.length === 0) {
    return (
      <div className="max-w-4xl mx-auto font-outfit px-1 sm:px-0">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-3">
            {onBackToApps && (
              <button
                type="button"
                onClick={onBackToApps}
                className="min-h-[44px] sm:min-h-[34px] flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium text-white/75 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                Apps
              </button>
            )}
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                PDF Editor
              </h1>
              <p className="text-xs text-white/55">
                Built-in browser PDF studio · Zero AI limits · Automatic storage cleanup
              </p>
            </div>
          </div>
        </div>

        <div
          onDragOver={e => e.preventDefault()}
          onDrop={e => {
            e.preventDefault();
            const file = e.dataTransfer.files?.[0];
            if (file) handleOpenLocalFile(file);
          }}
          className="rounded-2xl border border-dashed border-white/20 bg-[#0b0e14]/90 p-5 sm:p-10 text-center shadow-2xl"
        >
          <div className="w-14 h-14 rounded-2xl bg-[#00f0ff]/12 border border-[#00f0ff]/30 flex items-center justify-center mx-auto mb-4 text-[#00f0ff]">
            <FileText className="w-7 h-7" />
          </div>
          <h2 className="text-base sm:text-lg font-bold text-white mb-2">
            Open or Create a PDF to Edit
          </h2>
          <p className="text-xs text-white/60 max-w-lg mx-auto mb-6 leading-relaxed">
            Edit text directly inside existing PDFs, add or delete pages, rotate sheets, insert
            signatures, highlight notes, or redact text. Everything runs on your device with no
            server storage left behind.
          </p>

          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-center gap-2.5 sm:gap-3">
            <label className="min-h-[46px] sm:min-h-[40px] flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#00f0ff] text-black text-xs font-bold hover:bg-[#00f0ff]/90 transition-colors cursor-pointer whitespace-nowrap">
              <Upload className="w-4 h-4" />
              {isBusy ? 'Opening PDF...' : 'Upload PDF from Device'}
              <input
                type="file"
                accept="application/pdf,.pdf"
                disabled={isBusy}
                onChange={e => {
                  const file = e.target.files?.[0];
                  if (file) handleOpenLocalFile(file);
                  e.target.value = '';
                }}
                className="sr-only"
              />
            </label>

            <button
              type="button"
              disabled={isBusy}
              onClick={handleCreateBlankPdf}
              className="min-h-[46px] sm:min-h-[40px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/8 hover:bg-white/14 border border-white/15 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <FilePlus2 className="w-4 h-4 text-[#00f0ff]" />
              Create Blank PDF
            </button>

            {libraryNotes.length > 0 && (
              <button
                type="button"
                onClick={() => setShowLibraryPicker(prev => !prev)}
                className="min-h-[46px] sm:min-h-[40px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-white/80 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4" />
                Open from Library
              </button>
            )}
          </div>

          <div className="mt-6 pt-5 border-t border-white/10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[11px] text-white/50">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              Zero database footprint after install
            </span>
            <span>Edit Text · Signatures · Add/Delete Pages · Touch Friendly</span>
          </div>
        </div>

        {showLibraryPicker && libraryNotes.length > 0 && (
          <div className="mt-4 rounded-2xl border border-white/12 bg-[#0b0e14]/95 p-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider font-jetbrains">
                Select Public Library PDF to Edit Locally
              </h3>
              <input
                type="text"
                value={libraryFilter}
                onChange={e => setLibraryFilter(e.target.value)}
                placeholder="Filter by title or subject..."
                className="w-full sm:w-56 px-3 py-2 sm:py-1.5 rounded-xl bg-white/5 border border-white/12 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#00f0ff]"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto">
              {filteredLibraryNotes.map(note => (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => handleOpenLibraryNote(note)}
                  className="min-h-[56px] p-3 rounded-xl border border-white/10 bg-white/[0.02] hover:bg-white/[0.06] hover:border-[#00f0ff]/40 text-left transition-all cursor-pointer"
                >
                  <div className="text-xs font-semibold text-white truncate">{note.title}</div>
                  <div className="text-[11px] text-white/50 truncate mt-0.5 font-jetbrains">
                    {note.subject} · {note.pageCount} pages
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Active Interactive PDF Editor Studio
  return (
    <div className="flex flex-col gap-2.5 sm:gap-3 font-outfit">
      {/* Hidden File Inputs */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={e => {
          const f = e.target.files?.[0];
          if (f) handleInsertImageFile(f);
          e.target.value = '';
        }}
        className="sr-only"
      />
      <input
        ref={mergeInputRef}
        type="file"
        accept="application/pdf,.pdf"
        onChange={e => {
          const f = e.target.files?.[0];
          if (f) handleMergePdfFile(f);
          e.target.value = '';
        }}
        className="sr-only"
      />

      {/* Adaptive Top Studio Header Bar */}
      <div className="rounded-2xl bg-[#0b0e14]/95 border border-white/12 shadow-xl p-2.5 sm:px-3.5 sm:py-2.5 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        {/* Primary Row: Back + Filename + Undo/Redo + Primary Install CTA */}
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
            {onBackToApps && (
              <button
                type="button"
                onClick={onBackToApps}
                title="Back to Apps"
                className="min-w-[40px] min-h-[40px] lg:w-8 lg:h-8 lg:min-w-0 lg:min-h-0 rounded-xl flex items-center justify-center text-white/70 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-colors cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <input
              type="text"
              value={docTitle}
              onChange={e => setDocTitle(e.target.value)}
              aria-label="Output PDF file name"
              className="min-w-0 flex-1 lg:w-52 lg:flex-none min-h-[40px] lg:min-h-0 px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs font-medium text-white focus:outline-none focus:border-[#00f0ff] truncate"
            />
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleUndo}
                disabled={historyCursor <= 0}
                title="Undo (Ctrl+Z)"
                className="min-w-[40px] min-h-[40px] lg:w-8 lg:h-8 lg:min-w-0 lg:min-h-0 rounded-xl flex items-center justify-center text-white/75 hover:text-white bg-white/5 hover:bg-white/10 disabled:opacity-30 transition-colors cursor-pointer"
              >
                <Undo2 className="w-4 h-4 lg:w-3.5 lg:h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={historyCursor >= historyStack.length - 1}
                title="Redo (Ctrl+Y)"
                className="min-w-[40px] min-h-[40px] lg:w-8 lg:h-8 lg:min-w-0 lg:min-h-0 rounded-xl flex items-center justify-center text-white/75 hover:text-white bg-white/5 hover:bg-white/10 disabled:opacity-30 transition-colors cursor-pointer"
              >
                <Redo2 className="w-4 h-4 lg:w-3.5 lg:h-3.5" />
              </button>
            </div>
          </div>

          {/* Mobile Install Button inside primary row for instant thumb access */}
          <button
            type="button"
            disabled={isExporting}
            onClick={handleDownloadAndInstallPdf}
            className="lg:hidden min-h-[40px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#00f0ff] text-black text-xs font-bold hover:bg-[#00f0ff]/90 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isExporting ? 'Saving' : 'Install'}</span>
          </button>
        </div>

        {/* Secondary Row (on Mobile: Scrollable Zoom, Pages Drawer, Insert, Close) / Right Side on Desktop */}
        <div className="flex items-center justify-between lg:justify-end gap-2 overflow-x-auto no-scrollbar">
          <div className="flex items-center bg-white/5 border border-white/10 rounded-xl p-0.5 text-xs font-jetbrains shrink-0">
            <button
              type="button"
              onClick={() => setZoom(z => Math.max(0.38, Number((z - 0.12).toFixed(2))))}
              aria-label="Zoom out"
              className="w-8 h-8 lg:w-7 lg:h-7 rounded-lg flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleFitToWidth}
              title="Fit page width"
              className="px-2 h-8 lg:h-7 rounded-lg text-[11px] tabular-nums text-white/85 hover:text-[#00f0ff] hover:bg-white/8 cursor-pointer flex items-center gap-1"
            >
              <span>{Math.round(zoom * 100)}%</span>
              <Maximize2 className="w-2.5 h-2.5 opacity-60" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(z => Math.min(2.2, Number((z + 0.12).toFixed(2))))}
              aria-label="Zoom in"
              className="w-8 h-8 lg:w-7 lg:h-7 rounded-lg flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isCompactLayout && (
              <button
                type="button"
                onClick={() => setShowMobileInspectorSheet(true)}
                className={`min-h-[36px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  selectedSpan || selectedAnnotation
                    ? 'bg-[#00f0ff]/15 border-[#00f0ff]/50 text-[#00f0ff]'
                    : 'bg-white/5 border-white/10 text-white/80 hover:text-white'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Style</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => mergeInputRef.current?.click()}
              className="min-h-[36px] lg:min-h-0 flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-white/80 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <FolderPlus className="w-3.5 h-3.5 text-[#00f0ff]" />
              <span>Insert PDF</span>
            </button>

            <button
              type="button"
              onClick={() => resetCurrentDocument()}
              className="min-h-[36px] lg:min-h-0 px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-white/70 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              Close
            </button>

            <button
              type="button"
              disabled={isExporting}
              onClick={handleDownloadAndInstallPdf}
              className="hidden lg:flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#00f0ff] text-black text-xs font-bold hover:bg-[#00f0ff]/90 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shadow-[0_0_16px_rgba(0,240,255,0.28)]"
            >
              <Download className="w-3.5 h-3.5" />
              {isExporting ? 'Building PDF...' : 'Install Edited PDF'}
            </button>
          </div>
        </div>
      </div>

      {lastCleanupNote && (
        <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{lastCleanupNote}</span>
          </span>
          <button
            type="button"
            onClick={() => setLastCleanupNote(null)}
            className="text-white/60 hover:text-white text-[11px] shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Horizontal Swipeable Tool Ribbon (Single-row on phones, wrapped cleanly on desktop) */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 px-2.5 sm:px-3 py-2 rounded-2xl bg-[#0b0e14]/90 border border-white/10">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar lg:flex-wrap pb-0.5 lg:pb-0">
          {(
            [
              { id: 'select', label: 'Select', icon: MousePointer2 },
              { id: 'edit-text', label: 'Edit Text', icon: Type },
              { id: 'add-text', label: 'Add Text', icon: Plus },
              { id: 'signature', label: 'Sign', icon: Signature },
              { id: 'pen', label: 'Pen', icon: PenLine },
              { id: 'highlighter', label: 'Highlight', icon: Highlighter },
              { id: 'whiteout', label: 'Whiteout', icon: Eraser },
              { id: 'rect', label: 'Rect', icon: Square },
              { id: 'circle', label: 'Circle', icon: Circle },
              { id: 'line', label: 'Line', icon: Minus },
              { id: 'image', label: 'Image', icon: ImagePlus }
            ] as { id: PdfEditorTool; label: string; icon: React.FC<{ className?: string }> }[]
          ).map(tool => {
            const Icon = tool.icon;
            const isActive = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => {
                  if (tool.id === 'signature') {
                    setIsSignatureModalOpen(true);
                    return;
                  }
                  if (tool.id === 'image') {
                    imageInputRef.current?.click();
                    return;
                  }
                  setActiveTool(tool.id);
                }}
                className={`min-h-[42px] lg:min-h-[32px] flex items-center gap-1.5 px-3 lg:px-2.5 py-1.5 rounded-xl lg:rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-[#00f0ff] text-black font-bold'
                    : 'text-white/75 bg-white/[0.03] lg:bg-transparent hover:text-white hover:bg-white/8'
                }`}
              >
                <Icon className="w-4 h-4 lg:w-3.5 lg:h-3.5" />
                <span>{tool.label}</span>
              </button>
            );
          })}
        </div>

        {/* Quick Color & Stroke Bar */}
        <div className="flex items-center justify-between lg:justify-end gap-2.5 overflow-x-auto no-scrollbar pt-1 lg:pt-0 border-t border-white/8 lg:border-t-0">
          {savedSignatures.length > 0 && (
            <button
              type="button"
              onClick={() => placeSignatureAnnotation(savedSignatures[0])}
              className="min-h-[36px] lg:min-h-0 px-2.5 py-1 rounded-lg bg-white/8 hover:bg-white/15 border border-white/12 text-[11px] text-[#00f0ff] font-medium cursor-pointer whitespace-nowrap shrink-0"
            >
              Stamp Signature
            </button>
          )}

          {activeTool === 'highlighter' ? (
            <div className="flex items-center gap-2 shrink-0">
              {HIGHLIGHT_SWATCHES.map(hex => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setHighlightColor(hex)}
                  className={`w-6 h-6 lg:w-5 lg:h-5 rounded-full border-2 cursor-pointer ${
                    highlightColor === hex ? 'border-white scale-110' : 'border-white/20'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          ) : activeTool === 'whiteout' ? (
            <div className="flex items-center gap-1 bg-white/5 rounded-lg p-0.5 border border-white/10 shrink-0">
              <button
                type="button"
                onClick={() => setWhiteoutFill('#ffffff')}
                className={`px-2.5 py-1 rounded text-[11px] cursor-pointer ${
                  whiteoutFill === '#ffffff' ? 'bg-white text-black font-bold' : 'text-white/65'
                }`}
              >
                Whiteout
              </button>
              <button
                type="button"
                onClick={() => setWhiteoutFill('#000000')}
                className={`px-2.5 py-1 rounded text-[11px] cursor-pointer ${
                  whiteoutFill === '#000000'
                    ? 'bg-zinc-900 text-white font-bold border border-white/30'
                    : 'text-white/65'
                }`}
              >
                Redact Black
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 shrink-0">
              {COLOR_SWATCHES.map(hex => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setActiveColor(hex)}
                  className={`w-6 h-6 lg:w-5 lg:h-5 rounded-full border-2 cursor-pointer ${
                    activeColor === hex ? 'border-[#00f0ff] scale-110' : 'border-white/25'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          )}

          {(activeTool === 'pen' ||
            activeTool === 'rect' ||
            activeTool === 'circle' ||
            activeTool === 'line') && (
            <label className="flex items-center gap-1.5 text-[11px] font-jetbrains text-white/60 shrink-0">
              Size
              <input
                type="range"
                min={1}
                max={8}
                step={0.5}
                value={strokeWidth}
                onChange={e => setStrokeWidth(Number(e.target.value))}
                className="w-16 accent-[#00f0ff]"
              />
            </label>
          )}
        </div>
      </div>

      {/* Compact Mobile/Tablet Inline Page Navigation & Quick Element Bar */}
      {isCompactLayout && activePage && (
        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#0b0e14]/90 border border-white/10">
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={activePageIndex <= 0}
              onClick={() => {
                setActivePageIndex(i => Math.max(0, i - 1));
                setSelectedAnnId(null);
                setSelectedSpanId(null);
              }}
              aria-label="Previous page"
              className="min-w-[36px] min-h-[36px] rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-white/80 disabled:opacity-30 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowMobilePagesSheet(true)}
              className="min-h-[36px] px-2.5 rounded-lg bg-white/5 border border-white/10 flex items-center gap-1.5 text-xs font-jetbrains tabular-nums text-white cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-[#00f0ff]" />
              <span>
                {activePageIndex + 1} / {pages.length}
              </span>
            </button>
            <button
              type="button"
              disabled={activePageIndex >= pages.length - 1}
              onClick={() => {
                setActivePageIndex(i => Math.min(pages.length - 1, i + 1));
                setSelectedAnnId(null);
                setSelectedSpanId(null);
              }}
              aria-label="Next page"
              className="min-w-[36px] min-h-[36px] rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-white/80 disabled:opacity-30 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {selectedAnnId ? (
              <>
                <button
                  type="button"
                  onClick={() => setShowMobileInspectorSheet(true)}
                  className="min-h-[36px] px-2.5 rounded-lg bg-[#00f0ff]/15 border border-[#00f0ff]/40 text-[#00f0ff] text-xs font-semibold cursor-pointer"
                >
                  Edit Item
                </button>
                <button
                  type="button"
                  onClick={deleteSelectedAnnotation}
                  aria-label="Delete selected item"
                  className="min-w-[36px] min-h-[36px] rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleRotatePageCw(activePageIndex)}
                  title="Rotate current page 90°"
                  className="min-w-[36px] min-h-[36px] rounded-lg bg-white/5 border border-white/10 text-white/80 flex items-center justify-center cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleAddBlankPage}
                  className="min-h-[36px] px-2.5 rounded-lg bg-[#00f0ff]/12 border border-[#00f0ff]/35 text-[#00f0ff] text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Blank Page
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Main Studio Area (3-Pane on Desktop, Maximized Single Canvas on Mobile/Tablet) */}
      <div className="grid grid-cols-1 lg:grid-cols-[180px_1fr_270px] gap-3 items-start">
        {/* Desktop Left Page Organizer Sidebar */}
        {!isCompactLayout && (
          <aside className="rounded-2xl bg-[#0b0e14]/90 border border-white/10 p-2.5 flex flex-col gap-2.5 max-h-[74vh]">
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-jetbrains uppercase tracking-wider text-white/55">
                Pages ({pages.length})
              </span>
              <button
                type="button"
                onClick={handleAddBlankPage}
                title="Add blank page after current"
                className="flex items-center gap-1 px-2 py-1 rounded-md bg-[#00f0ff]/12 hover:bg-[#00f0ff]/22 text-[#00f0ff] text-[11px] font-semibold cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                Page
              </button>
            </div>

            {activePage && (
              <div className="grid grid-cols-5 gap-1 p-1 rounded-lg bg-white/[0.03] border border-white/10">
                <button
                  type="button"
                  title="Rotate 90° CW"
                  onClick={() => handleRotatePageCw(activePageIndex)}
                  className="h-7 rounded flex items-center justify-center text-white/70 hover:text-[#00f0ff] hover:bg-white/10 cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Duplicate current page"
                  onClick={() => handleDuplicatePage(activePageIndex)}
                  className="h-7 rounded flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Move page up"
                  disabled={activePageIndex <= 0}
                  onClick={() => handleMovePage(activePageIndex, -1)}
                  className="h-7 rounded flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 disabled:opacity-25 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Move page down"
                  disabled={activePageIndex >= pages.length - 1}
                  onClick={() => handleMovePage(activePageIndex, 1)}
                  className="h-7 rounded flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 disabled:opacity-25 cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Delete current page"
                  disabled={pages.length <= 1}
                  onClick={() => handleDeletePage(activePageIndex)}
                  className="h-7 rounded flex items-center justify-center text-rose-400/80 hover:text-rose-300 hover:bg-rose-500/15 disabled:opacity-25 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="flex flex-col gap-2 overflow-y-auto pr-0.5">
              {pages.map((pg, idx) => (
                <PageThumbnail
                  key={pg.id}
                  page={pg}
                  pdfJsDoc={pg.sourceId ? pdfJsDocsRef.current.get(pg.sourceId) || null : null}
                  isActive={idx === activePageIndex}
                  pageIndex={idx}
                  onSelect={() => {
                    setActivePageIndex(idx);
                    setSelectedAnnId(null);
                    setSelectedSpanId(null);
                  }}
                />
              ))}
            </div>
          </aside>
        )}

        {/* Center Interactive Page Viewport */}
        <section
          ref={viewportSectionRef}
          className="rounded-2xl bg-[#07090e] border border-white/10 p-2.5 sm:p-5 overflow-auto min-h-[55dvh] lg:min-h-[60vh] lg:max-h-[74vh] flex justify-center items-start"
        >
          {activePage && (
            <div
              className="relative shadow-[0_20px_60px_rgba(0,0,0,0.85)] bg-white select-none shrink-0"
              style={{
                width: `${displayedWidthPx}px`,
                height: `${displayedHeightPx}px`
              }}
            >
              <canvas
                ref={pageCanvasRef}
                data-canvas-bg="true"
                className="block w-full h-full pointer-events-none"
              />

              {/* SVG Vector Layer */}
              <svg
                viewBox={`0 0 ${displayedWidthPx} ${displayedHeightPx}`}
                className="absolute inset-0 w-full h-full pointer-events-none"
              >
                {activePage.annotations.map(ann => {
                  if (ann.kind === 'pen' || ann.kind === 'highlighter') {
                    const pts = ann.points
                      .map(p => `${p.nx * displayedWidthPx},${p.ny * displayedHeightPx}`)
                      .join(' ');
                    return (
                      <polyline
                        key={ann.id}
                        points={pts}
                        fill="none"
                        stroke={ann.color}
                        strokeWidth={ann.strokeWidthPt * zoom}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeOpacity={ann.opacity}
                      />
                    );
                  }
                  if (ann.kind === 'line') {
                    return (
                      <line
                        key={ann.id}
                        x1={ann.nx * displayedWidthPx}
                        y1={ann.ny * displayedHeightPx}
                        x2={(ann.x2 ?? ann.nx + ann.nw) * displayedWidthPx}
                        y2={(ann.y2 ?? ann.ny + ann.nh) * displayedHeightPx}
                        stroke={ann.strokeColor}
                        strokeWidth={ann.strokeWidthPt * zoom}
                        strokeLinecap="round"
                        strokeOpacity={ann.opacity}
                      />
                    );
                  }
                  if (ann.kind === 'circle') {
                    return (
                      <ellipse
                        key={ann.id}
                        cx={(ann.nx + ann.nw / 2) * displayedWidthPx}
                        cy={(ann.ny + ann.nh / 2) * displayedHeightPx}
                        rx={(ann.nw * displayedWidthPx) / 2}
                        ry={(ann.nh * displayedHeightPx) / 2}
                        stroke={ann.strokeColor}
                        strokeWidth={ann.strokeWidthPt * zoom}
                        fill={ann.fillColor || 'none'}
                        fillOpacity={ann.opacity}
                        strokeOpacity={ann.opacity}
                      />
                    );
                  }
                  if (ann.kind === 'rect' || ann.kind === 'whiteout') {
                    return (
                      <rect
                        key={ann.id}
                        x={ann.nx * displayedWidthPx}
                        y={ann.ny * displayedHeightPx}
                        width={ann.nw * displayedWidthPx}
                        height={ann.nh * displayedHeightPx}
                        stroke={ann.kind === 'whiteout' ? 'none' : ann.strokeColor}
                        strokeWidth={ann.kind === 'whiteout' ? 0 : ann.strokeWidthPt * zoom}
                        fill={ann.fillColor || 'none'}
                        fillOpacity={ann.opacity}
                        strokeOpacity={ann.opacity}
                      />
                    );
                  }
                  return null;
                })}

                {draftPath && (
                  <polyline
                    points={draftPath.points
                      .map(p => `${p.nx * displayedWidthPx},${p.ny * displayedHeightPx}`)
                      .join(' ')}
                    fill="none"
                    stroke={draftPath.color}
                    strokeWidth={draftPath.strokeWidthPt * zoom}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeOpacity={draftPath.opacity}
                  />
                )}

                {draftShape && draftShape.kind === 'line' && (
                  <line
                    x1={draftShape.nx * displayedWidthPx}
                    y1={draftShape.ny * displayedHeightPx}
                    x2={(draftShape.x2 ?? draftShape.nx) * displayedWidthPx}
                    y2={(draftShape.y2 ?? draftShape.ny) * displayedHeightPx}
                    stroke={draftShape.strokeColor}
                    strokeWidth={draftShape.strokeWidthPt * zoom}
                    strokeLinecap="round"
                  />
                )}

                {draftShape && draftShape.kind === 'circle' && (
                  <ellipse
                    cx={(draftShape.nx + draftShape.nw / 2) * displayedWidthPx}
                    cy={(draftShape.ny + draftShape.nh / 2) * displayedHeightPx}
                    rx={(draftShape.nw * displayedWidthPx) / 2}
                    ry={(draftShape.nh * displayedHeightPx) / 2}
                    stroke={draftShape.strokeColor}
                    strokeWidth={draftShape.strokeWidthPt * zoom}
                    fill="none"
                  />
                )}

                {draftShape && (draftShape.kind === 'rect' || draftShape.kind === 'whiteout') && (
                  <rect
                    x={draftShape.nx * displayedWidthPx}
                    y={draftShape.ny * displayedHeightPx}
                    width={draftShape.nw * displayedWidthPx}
                    height={draftShape.nh * displayedHeightPx}
                    stroke={draftShape.kind === 'whiteout' ? '#00f0ff' : draftShape.strokeColor}
                    strokeWidth={1.5}
                    fill={draftShape.fillColor || 'none'}
                  />
                )}
              </svg>

              {/* Interactive Overlay Layer (touch-none only while actively drawing shapes/pen) */}
              <div
                ref={overlayLayerRef}
                data-canvas-bg="true"
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerCancel={handleCanvasPointerUp}
                className={`absolute inset-0 ${
                  isDrawingToolActive
                    ? 'cursor-crosshair touch-none'
                    : activeTool === 'add-text'
                    ? 'cursor-text touch-auto'
                    : 'cursor-default touch-auto'
                }`}
              >
                {/* Extracted PDF Text Spans */}
                {activePage.textSpans.map(span => {
                  const isSelected = selectedSpanId === span.id;
                  const showOutline = activeTool === 'edit-text' || isSelected;
                  const isModified = span.isEdited || span.isDeleted;
                  if (!showOutline && !isModified) return null;

                  return (
                    <div
                      key={span.id}
                      onPointerDown={e => {
                        if (activeTool !== 'edit-text' && activeTool !== 'select') return;
                        e.stopPropagation();
                        setSelectedSpanId(span.id);
                        setSelectedAnnId(null);
                        if (isCompactLayout) {
                          setShowMobileInspectorSheet(true);
                        }
                      }}
                      title={activeTool === 'edit-text' ? 'Tap to edit this PDF text' : undefined}
                      className={`absolute transition-colors ${
                        activeTool === 'edit-text' ? 'cursor-text hover:ring-1 hover:ring-[#00f0ff]' : ''
                      } ${isSelected ? 'ring-2 ring-[#00f0ff] z-20' : 'z-10'}`}
                      style={{
                        left: `${span.nx * 100}%`,
                        top: `${span.ny * 100}%`,
                        minWidth: `${span.nw * 100}%`,
                        height: `${Math.max(span.nh * 100, 1.5)}%`,
                        backgroundColor: isModified ? span.bgColor || '#ffffff' : 'rgba(0, 240, 255, 0.06)',
                        border:
                          isSelected || activeTool === 'edit-text'
                            ? '1px dashed rgba(0, 180, 220, 0.55)'
                            : 'none'
                      }}
                    >
                      {isModified && !span.isDeleted && (
                        <div
                          className="leading-none whitespace-pre"
                          style={{
                            fontSize: `${span.fontSizePt * zoom}px`,
                            color: span.color,
                            fontWeight: span.bold ? 700 : 400,
                            fontStyle: span.italic ? 'italic' : 'normal',
                            fontFamily:
                              span.fontFamily === 'times'
                                ? 'Georgia, serif'
                                : span.fontFamily === 'courier'
                                ? '"JetBrains Mono", monospace'
                                : 'Helvetica, Arial, sans-serif',
                            paddingTop: '1px'
                          }}
                        >
                          {span.text}
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Interactive User Overlay Annotations */}
                {activePage.annotations.map(ann => {
                  if (ann.kind === 'pen' || ann.kind === 'highlighter') return null;

                  if (ann.kind === 'line') {
                    const minX = Math.min(ann.nx, ann.x2 ?? ann.nx);
                    const minY = Math.min(ann.ny, ann.y2 ?? ann.ny);
                    const w = Math.max(0.035, Math.abs((ann.x2 ?? ann.nx) - ann.nx));
                    const h = Math.max(0.035, Math.abs((ann.y2 ?? ann.ny) - ann.ny));
                    return (
                      <div
                        key={ann.id}
                        onPointerDown={e => {
                          e.stopPropagation();
                          setSelectedAnnId(ann.id);
                          setSelectedSpanId(null);
                        }}
                        className={`absolute cursor-pointer ${
                          selectedAnnId === ann.id ? 'ring-2 ring-[#00f0ff]' : ''
                        }`}
                        style={{
                          left: `${minX * 100}%`,
                          top: `${minY * 100}%`,
                          width: `${w * 100}%`,
                          height: `${h * 100}%`
                        }}
                      />
                    );
                  }

                  const boxAnn = ann as Exclude<PdfOverlayAnnotation, PdfPathAnnotation>;
                  const isSelected = selectedAnnId === boxAnn.id;
                  return (
                    <div
                      key={boxAnn.id}
                      onPointerDown={e => {
                        e.stopPropagation();
                        setSelectedAnnId(boxAnn.id);
                        setSelectedSpanId(null);
                        const { nx, ny } = getNormalizedPointer(e);
                        dragStateRef.current = {
                          type: 'move-ann',
                          annId: boxAnn.id,
                          startNx: nx,
                          startNy: ny,
                          origNx: boxAnn.nx,
                          origNy: boxAnn.ny,
                          origNw: boxAnn.nw,
                          origNh: boxAnn.nh
                        };
                        overlayLayerRef.current?.setPointerCapture(e.pointerId);
                      }}
                      className={`absolute cursor-move touch-none ${
                        isSelected ? 'ring-2 ring-[#00f0ff] z-30' : 'hover:ring-1 hover:ring-[#00f0ff]/60 z-20'
                      }`}
                      style={{
                        left: `${boxAnn.nx * 100}%`,
                        top: `${boxAnn.ny * 100}%`,
                        width: `${boxAnn.nw * 100}%`,
                        height: `${boxAnn.nh * 100}%`
                      }}
                    >
                      {boxAnn.kind === 'text' && (
                        <div
                          className="w-full h-full overflow-hidden break-words px-0.5 leading-snug"
                          style={{
                            fontSize: `${boxAnn.fontSizePt * zoom}px`,
                            color: boxAnn.color,
                            fontWeight: boxAnn.bold ? 700 : 400,
                            fontStyle: boxAnn.italic ? 'italic' : 'normal',
                            backgroundColor:
                              boxAnn.backgroundColor && boxAnn.backgroundColor !== 'transparent'
                                ? boxAnn.backgroundColor
                                : 'transparent',
                            fontFamily:
                              boxAnn.fontFamily === 'times'
                                ? 'Georgia, serif'
                                : boxAnn.fontFamily === 'courier'
                                ? '"JetBrains Mono", monospace'
                                : 'Helvetica, Arial, sans-serif'
                          }}
                        >
                          {boxAnn.text}
                        </div>
                      )}

                      {(boxAnn.kind === 'signature' || boxAnn.kind === 'image') && (
                        <img
                          src={boxAnn.dataUrl}
                          alt={boxAnn.label || 'Overlay'}
                          draggable={false}
                          className="w-full h-full object-contain pointer-events-none"
                          style={{ opacity: boxAnn.opacity }}
                        />
                      )}

                      {isSelected && (
                        <div
                          onPointerDown={e => {
                            e.stopPropagation();
                            const { nx, ny } = getNormalizedPointer(e);
                            dragStateRef.current = {
                              type: 'resize-ann',
                              annId: boxAnn.id,
                              startNx: nx,
                              startNy: ny,
                              origNx: boxAnn.nx,
                              origNy: boxAnn.ny,
                              origNw: boxAnn.nw,
                              origNh: boxAnn.nh
                            };
                            overlayLayerRef.current?.setPointerCapture(e.pointerId);
                          }}
                          title="Drag to resize"
                          className="absolute -bottom-3 -right-3 sm:-bottom-1.5 sm:-right-1.5 w-7 h-7 sm:w-4 sm:h-4 rounded-full sm:rounded-sm bg-[#00f0ff] border-2 border-black cursor-nwse-resize touch-none shadow-md"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Desktop Right Contextual Properties Inspector */}
        {!isCompactLayout && (
          <aside className="rounded-2xl bg-[#0b0e14]/90 border border-white/10 p-4">
            {renderInspectorBody()}
          </aside>
        )}
      </div>

      {/* Mobile / Tablet Slide-Up Bottom Sheet: Pages Organizer */}
      {isCompactLayout && showMobilePagesSheet && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Organize PDF Pages"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm"
          onClick={() => setShowMobilePagesSheet(false)}
        >
          <div
            className="bg-[#0b0e14] border-t border-white/15 rounded-t-3xl w-full max-w-2xl max-h-[82dvh] flex flex-col p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-3 shrink-0" />

            <div className="flex items-center justify-between gap-2 mb-3 shrink-0">
              <div>
                <h3 className="text-sm font-bold text-white">Organize Pages ({pages.length})</h3>
                <p className="text-[11px] text-white/55">
                  Tap any page to jump · Active: Page {activePageIndex + 1}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMobilePagesSheet(false)}
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-white/70 hover:text-white bg-white/5 border border-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activePage && (
              <div className="grid grid-cols-5 gap-1.5 mb-3 shrink-0">
                <button
                  type="button"
                  onClick={handleAddBlankPage}
                  className="min-h-[44px] rounded-xl bg-[#00f0ff]/12 border border-[#00f0ff]/35 text-[#00f0ff] flex flex-col items-center justify-center text-[10px] font-semibold cursor-pointer"
                >
                  <Plus className="w-4 h-4 mb-0.5" />
                  Add
                </button>
                <button
                  type="button"
                  onClick={() => handleRotatePageCw(activePageIndex)}
                  className="min-h-[44px] rounded-xl bg-white/5 border border-white/10 text-white/80 flex flex-col items-center justify-center text-[10px] cursor-pointer"
                >
                  <RotateCw className="w-4 h-4 mb-0.5" />
                  Rotate
                </button>
                <button
                  type="button"
                  onClick={() => handleDuplicatePage(activePageIndex)}
                  className="min-h-[44px] rounded-xl bg-white/5 border border-white/10 text-white/80 flex flex-col items-center justify-center text-[10px] cursor-pointer"
                >
                  <Copy className="w-4 h-4 mb-0.5" />
                  Copy
                </button>
                <button
                  type="button"
                  disabled={activePageIndex <= 0}
                  onClick={() => handleMovePage(activePageIndex, -1)}
                  className="min-h-[44px] rounded-xl bg-white/5 border border-white/10 text-white/80 disabled:opacity-30 flex flex-col items-center justify-center text-[10px] cursor-pointer"
                >
                  <ArrowUp className="w-4 h-4 mb-0.5" />
                  Earlier
                </button>
                <button
                  type="button"
                  disabled={pages.length <= 1}
                  onClick={() => handleDeletePage(activePageIndex)}
                  className="min-h-[44px] rounded-xl bg-rose-500/12 border border-rose-500/25 text-rose-300 disabled:opacity-30 flex flex-col items-center justify-center text-[10px] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4 mb-0.5" />
                  Delete
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 overflow-y-auto pr-0.5">
              {pages.map((pg, idx) => (
                <PageThumbnail
                  key={pg.id}
                  page={pg}
                  pdfJsDoc={pg.sourceId ? pdfJsDocsRef.current.get(pg.sourceId) || null : null}
                  isActive={idx === activePageIndex}
                  pageIndex={idx}
                  onSelect={() => {
                    setActivePageIndex(idx);
                    setSelectedAnnId(null);
                    setSelectedSpanId(null);
                    setShowMobilePagesSheet(false);
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Mobile / Tablet Slide-Up Bottom Sheet: Contextual Inspector */}
      {isCompactLayout && showMobileInspectorSheet && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit Properties"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm"
          onClick={() => setShowMobileInspectorSheet(false)}
        >
          <div
            className="bg-[#0b0e14] border-t border-white/15 rounded-t-3xl w-full max-w-xl max-h-[78dvh] overflow-y-auto p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-3" />
            {renderInspectorBody()}
          </div>
        </div>
      )}

      <SignatureModal
        isOpen={isSignatureModalOpen}
        onClose={() => setIsSignatureModalOpen(false)}
        onConfirmSignature={handleConfirmNewSignature}
      />
    </div>
  );
};
