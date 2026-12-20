import { useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, RefreshCw, Type, Upload } from 'lucide-react';
import type { ConversionJob, FontAuditEntry, UploadedFontRecord } from '../types/converter';

interface FontLibraryPanelProps {
  jobs: ConversionJob[];
  uploadedFonts: UploadedFontRecord[];
  onUploadFonts: (files: File[]) => void;
  onReconvertAll: () => void;
  isProcessing: boolean;
}

export function FontLibraryPanel({
  jobs,
  uploadedFonts,
  onUploadFonts,
  onReconvertAll,
  isProcessing,
}: FontLibraryPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  // Aggregate unique fonts across all parsed jobs
  const aggregated = new Map<string, FontAuditEntry & { decks: Set<string> }>();
  for (const job of jobs) {
    for (const f of job.fontsAudit) {
      const key = f.family.toLowerCase();
      if (!aggregated.has(key)) {
        aggregated.set(key, {
          ...f,
          variants: [...f.variants],
          decks: new Set([job.fileName]),
        });
      } else {
        const cur = aggregated.get(key)!;
        cur.usageCount += f.usageCount;
        cur.decks.add(job.fileName);
        f.variants.forEach((v) => {
          if (!cur.variants.includes(v)) cur.variants.push(v);
        });
      }
    }
  }

  const fontList = Array.from(aggregated.values()).sort((a, b) => {
    if (a.source === 'fallback' && b.source !== 'fallback') return -1;
    if (b.source === 'fallback' && a.source !== 'fallback') return 1;
    return b.usageCount - a.usageCount;
  });

  const fallbackCount = fontList.filter((f) => f.source === 'fallback').length;

  const handleFiles = (files: FileList | File[]) => {
    const valid = Array.from(files).filter((f) => /\.(ttf|otf|woff2?)$/i.test(f.name));
    if (valid.length > 0) onUploadFonts(valid);
  };

  return (
    <div className="space-y-6">
      {/* Header + Local Font Upload Dropzone */}
      <section className="rounded-xl bg-white dark:bg-[#131924] border border-slate-200 dark:border-slate-800 p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Local Font Preservation
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Embedded fonts inside PowerPoint files are extracted automatically. Add local font files below to match corporate or custom typefaces offline.
            </p>
          </div>
          {jobs.some((j) => j.status === 'done') && (
            <button
              type="button"
              disabled={isProcessing}
              onClick={onReconvertAll}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isProcessing ? 'animate-spin' : ''}`} />
              Re-render All PDFs
            </button>
          )}
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (e.dataTransfer.files?.length) handleFiles(e.dataTransfer.files);
          }}
          className={`flex flex-col sm:flex-row items-center justify-between gap-4 px-5 py-4 rounded-lg border border-dashed transition-colors cursor-pointer ${
            dragging
              ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-500/10'
              : 'border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-[#0F141E] hover:border-blue-500/60'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            multiple
            accept=".ttf,.otf,.woff,.woff2"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) {
                handleFiles(e.target.files);
                e.target.value = '';
              }
            }}
          />
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0">
              <Upload className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Load local font files into this browser session
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Accepts .ttf, .otf, .woff, and .woff2 · Never uploaded anywhere
              </p>
            </div>
          </div>
          <span className="px-3 py-1.5 text-xs font-medium rounded-md bg-blue-600 text-white whitespace-nowrap shrink-0">
            Browse Fonts
          </span>
        </div>

        {uploadedFonts.length > 0 && (
          <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
              Loaded custom font files ({uploadedFonts.length})
            </p>
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {uploadedFonts.map((uf) => (
                <div key={uf.id} className="py-2 flex items-center justify-between gap-4 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Type className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                    <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
                      {uf.family}
                    </span>
                    <span className="text-slate-400 font-mono truncate">{uf.fileName}</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 font-mono tabular-nums whitespace-nowrap shrink-0">
                    <span>w{uf.weight}</span>
                    <span aria-hidden="true">·</span>
                    <span>{uf.style}</span>
                    <span aria-hidden="true">·</span>
                    <span>{(uf.sizeBytes / 1024).toFixed(0)} KB</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Audited Font Table */}
      <section className="rounded-xl bg-white dark:bg-[#131924] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Deck Font Audit
          </h3>
          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {fontList.length} families
            {fallbackCount > 0 && (
              <>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span className="text-amber-600 dark:text-amber-400 font-medium">
                  {fallbackCount} using fallback
                </span>
              </>
            )}
          </div>
        </div>

        {fontList.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <Type className="w-6 h-6 text-slate-400 mx-auto mb-2.5" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No presentation fonts audited yet
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Add a .pptx file in the Converter tab to inspect embedded, local, and fallback font mappings.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0F141E] text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-5 font-medium">Requested Font</th>
                  <th className="py-2.5 px-4 font-medium">Resolved To</th>
                  <th className="py-2.5 px-4 font-medium">Source</th>
                  <th className="py-2.5 px-4 font-medium">Variants</th>
                  <th className="py-2.5 px-5 font-medium text-right">Runs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {fontList.map((f) => (
                  <tr key={f.family} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-5 font-medium text-slate-900 dark:text-slate-100">
                      {f.family}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">
                      {f.resolvedFamily}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {f.source === 'fallback' ? (
                        <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400 font-medium">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Metric Fallback
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {f.source === 'embedded'
                            ? 'Embedded in PPTX'
                            : f.source === 'uploaded'
                            ? 'Custom Upload'
                            : 'Local System'}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-500 dark:text-slate-400">
                      {f.variants.join(', ')}
                    </td>
                    <td className="py-3 px-5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {f.usageCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
