import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { ConversionJob } from '../types/converter';

interface SlidePreviewModalProps {
  job: ConversionJob | null;
  onClose: () => void;
  onDownload: (job: ConversionJob) => void;
}

export function SlidePreviewModal({ job, onClose, onDownload }: SlidePreviewModalProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    setActiveIndex(0);
    setZoom(1);
  }, [job?.id]);

  useEffect(() => {
    if (!job) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        setActiveIndex((prev) => Math.min(job.slides.length - 1, prev + 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        setActiveIndex((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [job, onClose]);

  if (!job || job.slides.length === 0) return null;

  const slide = job.slides[activeIndex] || job.slides[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${job.fileName}`}
      className="fixed inset-0 z-50 flex flex-col bg-slate-950/70 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex flex-col w-full h-full max-w-[1440px] mx-auto my-0 sm:my-4 sm:h-[calc(100%-2rem)] sm:rounded-xl overflow-hidden bg-white dark:bg-[#0F141E] border border-slate-200 dark:border-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              {job.fileName}
            </h2>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              <span>
                Slide {activeIndex + 1} of {job.slides.length}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {slide.widthPx}×{slide.heightPx}px
              </span>
              <span aria-hidden="true">·</span>
              <span>{slide.renderTimeMs} ms</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:flex items-center gap-1 mr-2">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                aria-label="Zoom out"
                className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="w-12 text-center text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2, Number((z + 0.25).toFixed(2))))}
                aria-label="Zoom in"
                className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>

            {job.pdfBlob && (
              <button
                type="button"
                onClick={() => onDownload(job)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download PDF
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex flex-1 min-h-0 overflow-hidden">
          {/* Thumbnail rail */}
          <aside className="hidden md:flex flex-col w-56 border-r border-slate-200 dark:border-slate-800 overflow-y-auto custom-scrollbar p-3 gap-2.5 shrink-0 bg-slate-50 dark:bg-[#0B0F17]">
            {job.slides.map((s, idx) => (
              <button
                key={s.index}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`group text-left rounded-lg overflow-hidden border transition-all cursor-pointer ${
                  idx === activeIndex
                    ? 'border-blue-600 ring-2 ring-blue-500/25'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
                }`}
              >
                <div className="aspect-[16/9] bg-white overflow-hidden">
                  <img
                    src={s.thumbnailDataUrl}
                    alt={`Slide ${s.slideNumber}: ${s.title}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="px-2 py-1.5 bg-white dark:bg-[#131924] flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="text-[11px] text-slate-700 dark:text-slate-300 truncate flex-1">
                    {s.title}
                  </span>
                </div>
              </button>
            ))}
          </aside>

          {/* Main preview canvas */}
          <div className="flex-1 flex flex-col min-w-0">
            <div className="flex-1 overflow-auto custom-scrollbar p-6 flex items-center justify-center bg-slate-100/80 dark:bg-[#090D14] preview-checker">
              <div
                style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
                className="transition-transform duration-150 max-w-4xl w-full shadow-xl rounded-md overflow-hidden border border-slate-300/70 dark:border-slate-700 bg-white"
              >
                <img
                  src={slide.thumbnailDataUrl}
                  alt={`Slide ${slide.slideNumber}: ${slide.title}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-auto block"
                />
              </div>
            </div>

            {/* Bottom slide footer: nav + fonts + notes */}
            <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F141E] flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={activeIndex === 0}
                  onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={activeIndex >= job.slides.length - 1}
                  onClick={() => setActiveIndex((i) => Math.min(job.slides.length - 1, i + 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 min-w-0">
                <span className="font-medium text-slate-700 dark:text-slate-300">Fonts:</span>
                <span className="truncate max-w-md font-mono">
                  {slide.fontsUsed.length > 0 ? slide.fontsUsed.join(', ') : 'None detected'}
                </span>
              </div>
            </div>

            {slide.notesText && (
              <div className="px-5 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131924] text-xs text-slate-600 dark:text-slate-300 max-h-24 overflow-y-auto custom-scrollbar">
                <span className="font-semibold text-slate-800 dark:text-slate-200 mr-2">Speaker notes:</span>
                {slide.notesText}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
