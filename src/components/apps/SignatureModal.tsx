import React, { useEffect, useRef, useState } from 'react';
import { PenTool, Type, Upload, Eraser, Check, X } from 'lucide-react';
import { SavedSignatureItem } from '../../lib/pdfEditorEngine.ts';

interface SignatureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmSignature: (signature: Omit<SavedSignatureItem, 'id'>) => void;
}

type SignatureMode = 'draw' | 'type' | 'upload';

const INK_COLORS = [
  { label: 'Obsidian Ink', value: '#111827' },
  { label: 'Royal Blue', value: '#1d4ed8' },
  { label: 'Deep Teal', value: '#0f766e' },
  { label: 'Crimson', value: '#b91c1c' }
];

const TYPE_STYLES = [
  {
    id: 'cursive',
    label: 'Signature Script',
    fontCss: 'italic 54px "Brush Script MT", "Segoe Script", "Apple Chancery", Georgia, cursive'
  },
  {
    id: 'editorial',
    label: 'Editorial Serif',
    fontCss: 'italic 44px Georgia, "Times New Roman", serif'
  },
  {
    id: 'formal',
    label: 'Formal Block',
    fontCss: '600 38px "Outfit", system-ui, sans-serif'
  }
];

function trimCanvasToPngDataUrl(canvas: HTMLCanvasElement): {
  dataUrl: string;
  aspectRatio: number;
} | null {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const { width, height } = canvas;
  const imgData = ctx.getImageData(0, 0, width, height);
  const pixels = imgData.data;

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const alpha = pixels[(y * width + x) * 4 + 3];
      if (alpha > 8) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return null;

  const pad = 12;
  const cropX = Math.max(0, minX - pad);
  const cropY = Math.max(0, minY - pad);
  const cropW = Math.min(width - cropX, maxX - minX + 1 + pad * 2);
  const cropH = Math.min(height - cropY, maxY - minY + 1 + pad * 2);

  const trimmed = document.createElement('canvas');
  trimmed.width = cropW;
  trimmed.height = cropH;
  const tCtx = trimmed.getContext('2d');
  if (!tCtx) return null;
  tCtx.drawImage(canvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);

  return {
    dataUrl: trimmed.toDataURL('image/png'),
    aspectRatio: cropW / Math.max(1, cropH)
  };
}

export const SignatureModal: React.FC<SignatureModalProps> = ({
  isOpen,
  onClose,
  onConfirmSignature
}) => {
  const [mode, setMode] = useState<SignatureMode>('draw');
  const [inkColor, setInkColor] = useState<string>('#111827');
  const [strokeWidth, setStrokeWidth] = useState<number>(3);
  const [hasStroke, setHasStroke] = useState<boolean>(false);

  const [typedText, setTypedText] = useState<string>('');
  const [typedStyleId, setTypedStyleId] = useState<string>('cursive');

  const [uploadedDataUrl, setUploadedDataUrl] = useState<string | null>(null);
  const [uploadedAspect, setUploadedAspect] = useState<number>(2.5);
  const [uploadedName, setUploadedName] = useState<string>('Uploaded Signature');

  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef<boolean>(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setHasStroke(false);
    const canvas = drawCanvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = drawCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pos = getPointerPos(e);
    isDrawingRef.current = true;
    lastPointRef.current = pos;

    const ctx = drawCanvasRef.current?.getContext('2d');
    if (ctx) {
      ctx.fillStyle = inkColor;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, strokeWidth * 0.7, 0, Math.PI * 2);
      ctx.fill();
      setHasStroke(true);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !lastPointRef.current) return;
    const canvas = drawCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;

    const pos = getPointerPos(e);
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = strokeWidth * 1.45;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();

    lastPointRef.current = pos;
    setHasStroke(true);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    isDrawingRef.current = false;
    lastPointRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
  };

  const handleClearDraw = () => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    setHasStroke(false);
  };

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const img = new Image();
      img.onload = () => {
        setUploadedDataUrl(dataUrl);
        setUploadedAspect(img.width / Math.max(1, img.height));
        setUploadedName(file.name.replace(/\.[^.]+$/, '') || 'Signature');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleConfirm = () => {
    if (mode === 'draw') {
      const canvas = drawCanvasRef.current;
      if (!canvas) return;
      const trimmed = trimCanvasToPngDataUrl(canvas);
      if (!trimmed) return;
      onConfirmSignature({
        label: 'Drawn Signature',
        dataUrl: trimmed.dataUrl,
        aspectRatio: trimmed.aspectRatio
      });
      return;
    }

    if (mode === 'type') {
      const clean = typedText.trim();
      if (!clean) return;
      const styleObj = TYPE_STYLES.find(s => s.id === typedStyleId) || TYPE_STYLES[0];
      const offscreen = document.createElement('canvas');
      offscreen.width = 960;
      offscreen.height = 240;
      const ctx = offscreen.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, offscreen.width, offscreen.height);
      ctx.font = styleObj.fontCss;
      ctx.fillStyle = inkColor;
      ctx.textBaseline = 'middle';
      ctx.fillText(clean, 36, 120);
      const trimmed = trimCanvasToPngDataUrl(offscreen);
      if (!trimmed) return;
      onConfirmSignature({
        label: clean,
        dataUrl: trimmed.dataUrl,
        aspectRatio: trimmed.aspectRatio
      });
      return;
    }

    if (mode === 'upload' && uploadedDataUrl) {
      onConfirmSignature({
        label: uploadedName,
        dataUrl: uploadedDataUrl,
        aspectRatio: uploadedAspect
      });
    }
  };

  const canConfirm =
    (mode === 'draw' && hasStroke) ||
    (mode === 'type' && typedText.trim().length > 0) ||
    (mode === 'upload' && Boolean(uploadedDataUrl));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Create Signature"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-md font-outfit"
    >
      <div className="bg-[#0b0e14] border border-white/15 rounded-t-3xl sm:rounded-2xl w-full max-w-xl max-h-[92dvh] overflow-y-auto p-4 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl text-white">
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mb-3" />
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-white">Add Signature</h3>
            <p className="text-xs text-white/55">
              Draw, type, or upload a signature image to stamp onto your PDF.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close signature dialog"
            className="min-w-[44px] min-h-[44px] sm:w-8 sm:h-8 sm:min-w-0 sm:min-h-0 rounded-xl flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-white/5 border border-white/10 rounded-xl mb-4">
          <button
            type="button"
            onClick={() => setMode('draw')}
            className={`min-h-[44px] sm:min-h-[36px] flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              mode === 'draw' ? 'bg-[#00f0ff] text-black' : 'text-white/70 hover:text-white'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            Draw
          </button>
          <button
            type="button"
            onClick={() => setMode('type')}
            className={`min-h-[44px] sm:min-h-[36px] flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              mode === 'type' ? 'bg-[#00f0ff] text-black' : 'text-white/70 hover:text-white'
            }`}
          >
            <Type className="w-3.5 h-3.5" />
            Type
          </button>
          <button
            type="button"
            onClick={() => setMode('upload')}
            className={`min-h-[44px] sm:min-h-[36px] flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              mode === 'upload' ? 'bg-[#00f0ff] text-black' : 'text-white/70 hover:text-white'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            Upload
          </button>
        </div>

        {/* Ink & Stroke Bar (Draw + Type) */}
        {mode !== 'upload' && (
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3 px-1">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-jetbrains text-white/55">Ink</span>
              {INK_COLORS.map(c => (
                <button
                  key={c.value}
                  type="button"
                  title={c.label}
                  onClick={() => setInkColor(c.value)}
                  className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer ${
                    inkColor === c.value ? 'border-[#00f0ff] scale-110' : 'border-white/25'
                  }`}
                  style={{ backgroundColor: c.value }}
                />
              ))}
            </div>

            {mode === 'draw' && (
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 text-[11px] font-jetbrains text-white/60">
                  Thickness
                  <input
                    type="range"
                    min={1.5}
                    max={6}
                    step={0.5}
                    value={strokeWidth}
                    onChange={e => setStrokeWidth(Number(e.target.value))}
                    className="w-20 accent-[#00f0ff]"
                  />
                </label>
                <button
                  type="button"
                  onClick={handleClearDraw}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs text-white/70 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-colors cursor-pointer"
                >
                  <Eraser className="w-3.5 h-3.5" />
                  Clear
                </button>
              </div>
            )}
          </div>
        )}

        {/* Draw Canvas */}
        {mode === 'draw' && (
          <div className="rounded-xl border border-white/15 bg-white overflow-hidden relative">
            <canvas
              ref={drawCanvasRef}
              width={840}
              height={280}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="w-full h-44 sm:h-52 touch-none cursor-crosshair block"
            />
            {!hasStroke && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <span className="text-xs font-medium text-neutral-400">
                  Draw your signature here
                </span>
              </div>
            )}
            <div className="pointer-events-none absolute inset-x-8 bottom-8 border-b border-dashed border-neutral-300" />
          </div>
        )}

        {/* Type Signature */}
        {mode === 'type' && (
          <div className="space-y-3">
            <input
              type="text"
              value={typedText}
              onChange={e => setTypedText(e.target.value)}
              placeholder="Type your full name or initials..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#00f0ff]"
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {TYPE_STYLES.map(styleObj => (
                <button
                  key={styleObj.id}
                  type="button"
                  onClick={() => setTypedStyleId(styleObj.id)}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer bg-white ${
                    typedStyleId === styleObj.id
                      ? 'border-[#00f0ff] ring-2 ring-[#00f0ff]/40'
                      : 'border-white/15 opacity-90 hover:opacity-100'
                  }`}
                >
                  <div className="text-[10px] font-jetbrains uppercase text-neutral-500 mb-1">
                    {styleObj.label}
                  </div>
                  <div
                    className="truncate py-1"
                    style={{
                      color: inkColor,
                      fontFamily:
                        styleObj.id === 'cursive'
                          ? '"Brush Script MT", "Segoe Script", Georgia, cursive'
                          : styleObj.id === 'editorial'
                          ? 'Georgia, "Times New Roman", serif'
                          : '"Outfit", sans-serif',
                      fontStyle: styleObj.id === 'formal' ? 'normal' : 'italic',
                      fontWeight: styleObj.id === 'formal' ? 600 : 400,
                      fontSize: '20px'
                    }}
                  >
                    {typedText.trim() || 'Alex Rivera'}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Upload Signature */}
        {mode === 'upload' && (
          <div className="space-y-3">
            <label className="flex flex-col items-center justify-center h-44 rounded-xl border border-dashed border-white/20 bg-white/[0.03] hover:bg-white/[0.06] transition-colors cursor-pointer px-4 text-center">
              {uploadedDataUrl ? (
                <div className="bg-white rounded-lg p-3 max-h-32 flex items-center justify-center">
                  <img
                    src={uploadedDataUrl}
                    alt="Signature preview"
                    className="max-h-24 w-auto object-contain"
                  />
                </div>
              ) : (
                <>
                  <Upload className="w-6 h-6 text-[#00f0ff] mb-2" />
                  <span className="text-xs font-semibold text-white">
                    Choose a PNG or JPG signature image
                  </span>
                  <span className="text-[11px] text-white/50 mt-1">
                    Processed locally in your browser — never stored on our servers.
                  </span>
                </>
              )}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleUploadFile}
                className="sr-only"
              />
            </label>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 mt-5 pt-4 border-t border-white/10">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] sm:min-h-0 px-4 py-2.5 sm:py-2 rounded-xl text-xs font-semibold text-white/70 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canConfirm}
            onClick={handleConfirm}
            className="min-h-[44px] sm:min-h-0 flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 rounded-xl text-xs font-bold bg-[#00f0ff] text-black hover:bg-[#00f0ff]/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
          >
            <Check className="w-3.5 h-3.5" />
            Place Signature on PDF
          </button>
        </div>
      </div>
    </div>
  );
};
