import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Moon, ShieldCheck, Sun } from 'lucide-react';
import type {
  ConversionJob,
  ConversionLogEntry,
  ConversionOptions,
  LogLevel,
  UploadedFontRecord,
} from './types/converter';
import { parsePptxFile } from './engine/pptxParser';
import {
  createBatchZip,
  exportPresentationToPdf,
  pdfFileNameFor,
  triggerDownloadBlob,
} from './engine/pdfExporter';
import { registerUploadedFontFile } from './engine/fontManager';
import { generateSamplePptxFile } from './engine/sampleDeck';
import { DropZone } from './components/DropZone';
import { SettingsBar } from './components/SettingsBar';
import { QueueList } from './components/QueueList';
import { SlidePreviewModal } from './components/SlidePreviewModal';
import { FontLibraryPanel } from './components/FontLibraryPanel';
import { ConversionLogsPanel } from './components/ConversionLogsPanel';

type ActiveTab = 'converter' | 'fonts' | 'logs';

function nowTimestamp(): string {
  const d = new Date();
  return d.toTimeString().slice(0, 8) + '.' + String(d.getMilliseconds()).padStart(3, '0');
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

const DEFAULT_OPTIONS: ConversionOptions = {
  quality: 'high',
  imageFormat: 'jpeg',
  searchableText: true,
  includeHiddenSlides: false,
  includeNotes: false,
  autoConvert: true,
  fitPageMode: 'slide',
};

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof document !== 'undefined') {
      return document.documentElement.classList.contains('dark');
    }
    return false;
  });
  const [activeTab, setActiveTab] = useState<ActiveTab>('converter');
  const [options, setOptions] = useState<ConversionOptions>(DEFAULT_OPTIONS);
  const [jobs, setJobs] = useState<ConversionJob[]>([]);
  const [logs, setLogs] = useState<ConversionLogEntry[]>([]);
  const [uploadedFonts, setUploadedFonts] = useState<UploadedFontRecord[]>([]);
  const [previewJobId, setPreviewJobId] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [isGeneratingSample, setIsGeneratingSample] = useState(false);

  const headerFileInputRef = useRef<HTMLInputElement>(null);
  const objectUrlsRef = useRef<Map<string, string[]>>(new Map());
  const processingRef = useRef(false);
  const jobsRef = useRef<ConversionJob[]>([]);
  const optionsRef = useRef<ConversionOptions>(DEFAULT_OPTIONS);

  jobsRef.current = jobs;
  optionsRef.current = options;

  // Sync dark mode class & localStorage
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('slidepress-theme', darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage quota issues
    }
  }, [darkMode]);

  // Clean up all Object URLs on unmount
  useEffect(() => {
    const urlsMap = objectUrlsRef.current;
    return () => {
      for (const urls of urlsMap.values()) {
        urls.forEach((u) => URL.revokeObjectURL(u));
      }
      urlsMap.clear();
    };
  }, []);

  const appendLog = useCallback(
    (
      level: LogLevel,
      stage: string,
      message: string,
      opts?: { jobId?: string; fileName?: string; detail?: string; durationMs?: number }
    ) => {
      const entry: ConversionLogEntry = {
        id: makeId('log'),
        timestamp: nowTimestamp(),
        level,
        stage,
        message,
        jobId: opts?.jobId,
        fileName: opts?.fileName,
        detail: opts?.detail,
        durationMs: opts?.durationMs,
      };
      setLogs((prev) => [entry, ...prev].slice(0, 1000));
    },
    []
  );

  const updateJob = useCallback((id: string, patch: Partial<ConversionJob>) => {
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, ...patch } : j)));
  }, []);

  const revokeJobUrls = useCallback((jobId: string) => {
    const urls = objectUrlsRef.current.get(jobId);
    if (urls) {
      urls.forEach((u) => URL.revokeObjectURL(u));
      objectUrlsRef.current.delete(jobId);
    }
  }, []);

  const runJobConversion = useCallback(
    async (job: ConversionJob) => {
      const startedAt = performance.now();
      revokeJobUrls(job.id);
      updateJob(job.id, {
        status: 'parsing',
        progress: 2,
        stageLabel: 'Reading archive...',
        errorMessage: undefined,
        startedAt: Date.now(),
        completedAt: undefined,
        durationMs: undefined,
      });

      const jobLog = (
        level: LogLevel,
        stage: string,
        message: string,
        detail?: string,
        durationMs?: number
      ) => appendLog(level, stage, message, { jobId: job.id, fileName: job.fileName, detail, durationMs });

      try {
        const parsed = await parsePptxFile(
          job.file,
          (pct, stage) => updateJob(job.id, { status: 'parsing', progress: pct, stageLabel: stage }),
          jobLog
        );

        objectUrlsRef.current.set(job.id, parsed.objectUrls);

        updateJob(job.id, {
          slideCount: parsed.slides.length,
          slideWidthInches: parsed.widthInches,
          slideHeightInches: parsed.heightInches,
          fontsAudit: parsed.fontAudit,
          deckTitle: parsed.title,
          author: parsed.author,
          mediaCount: parsed.mediaCount,
          status: 'rendering',
          progress: 46,
          stageLabel: 'Preparing canvas renderer...',
        });

        const { pdfBlob, slides, exportedCount } = await exportPresentationToPdf(
          parsed,
          optionsRef.current,
          (pct, stage) =>
            updateJob(job.id, {
              status: pct >= 90 ? 'encoding' : 'rendering',
              progress: pct,
              stageLabel: stage,
            }),
          jobLog
        );

        const durationMs = Math.round(performance.now() - startedAt);
        updateJob(job.id, {
          status: 'done',
          progress: 100,
          stageLabel: 'Complete',
          slides,
          exportedSlideCount: exportedCount,
          pdfBlob,
          pdfSizeBytes: pdfBlob.size,
          completedAt: Date.now(),
          durationMs,
        });

        jobLog(
          'success',
          'EXPORT',
          `Converted to PDF (${(pdfBlob.size / 1024).toFixed(1)} KB, ${exportedCount} page${exportedCount === 1 ? '' : 's'})`,
          `Quality: ${optionsRef.current.quality} · Encoding: ${optionsRef.current.imageFormat.toUpperCase()} · Searchable text: ${
            optionsRef.current.searchableText ? 'on' : 'off'
          }`,
          durationMs
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unexpected conversion failure.';
        const durationMs = Math.round(performance.now() - startedAt);
        updateJob(job.id, {
          status: 'error',
          progress: 0,
          stageLabel: 'Failed',
          errorMessage: message,
          durationMs,
        });
        jobLog('error', 'FAILED', message, err instanceof Error ? err.stack?.split('\n')[1]?.trim() : undefined, durationMs);
      }
    },
    [appendLog, revokeJobUrls, updateJob]
  );

  const processQueue = useCallback(async () => {
    if (processingRef.current) return;
    processingRef.current = true;
    setIsProcessing(true);

    try {
      while (true) {
        const nextJob = jobsRef.current.find((j) => j.status === 'queued');
        if (!nextJob) break;
        await runJobConversion(nextJob);
      }
    } finally {
      processingRef.current = false;
      setIsProcessing(false);
    }
  }, [runJobConversion]);

  const handleFilesAdded = useCallback(
    (files: File[]) => {
      const newJobs: ConversionJob[] = files.map((file) => ({
        id: makeId('job'),
        file,
        fileName: file.name,
        fileSizeBytes: file.size,
        status: 'queued',
        stageLabel: 'Waiting in queue',
        progress: 0,
        selected: true,
        fontsAudit: [],
        slides: [],
      }));

      setJobs((prev) => [...prev, ...newJobs]);
      appendLog(
        'info',
        'QUEUE',
        `Added ${newJobs.length} presentation${newJobs.length === 1 ? '' : 's'} to queue`,
        { detail: newJobs.map((j) => j.fileName).join(', ') }
      );
      setActiveTab('converter');

      if (optionsRef.current.autoConvert) {
        setTimeout(() => {
          void processQueue();
        }, 20);
      }
    },
    [appendLog, processQueue]
  );

  const handleGenerateSample = useCallback(async () => {
    setIsGeneratingSample(true);
    try {
      const file = await generateSamplePptxFile();
      appendLog('info', 'SAMPLE', `Generated valid OpenXML sample deck (${(file.size / 1024).toFixed(1)} KB)`, { detail: file.name });
      handleFilesAdded([file]);
    } catch (err) {
      appendLog('error', 'SAMPLE', err instanceof Error ? err.message : 'Failed to build sample deck');
    } finally {
      setIsGeneratingSample(false);
    }
  }, [appendLog, handleFilesAdded]);

  const handleUploadFonts = useCallback(
    async (files: File[]) => {
      for (const f of files) {
        try {
          const rec = await registerUploadedFontFile(f);
          setUploadedFonts((prev) => [rec, ...prev.filter((x) => x.family.toLowerCase() !== rec.family.toLowerCase())]);
          appendLog(
            'success',
            'FONT',
            `Registered local font "${rec.family}" (weight ${rec.weight}, ${rec.style})`,
            { detail: rec.fileName }
          );
        } catch (err) {
          appendLog('error', 'FONT', `Could not load font file ${f.name}`, {
            detail: err instanceof Error ? err.message : undefined,
          });
        }
      }
    },
    [appendLog]
  );

  const handleRetryJob = useCallback(
    (id: string) => {
      updateJob(id, { status: 'queued', progress: 0, stageLabel: 'Queued for re-conversion', errorMessage: undefined });
      setTimeout(() => {
        void processQueue();
      }, 20);
    },
    [processQueue, updateJob]
  );

  const handleReconvertAll = useCallback(() => {
    setJobs((prev) =>
      prev.map((j) =>
        j.status === 'done' || j.status === 'error'
          ? { ...j, status: 'queued', progress: 0, stageLabel: 'Queued for re-render', errorMessage: undefined }
          : j
      )
    );
    appendLog('info', 'QUEUE', 'Re-queued all presentations with current settings and local fonts');
    setActiveTab('converter');
    setTimeout(() => {
      void processQueue();
    }, 20);
  }, [appendLog, processQueue]);

  const handleDownloadJob = useCallback(
    (job: ConversionJob) => {
      if (!job.pdfBlob) return;
      const outName = pdfFileNameFor(job.fileName);
      triggerDownloadBlob(job.pdfBlob, outName);
      appendLog('info', 'DOWNLOAD', `Downloaded ${outName}`, {
        jobId: job.id,
        fileName: job.fileName,
        detail: `${(job.pdfBlob.size / 1024).toFixed(1)} KB`,
      });
    },
    [appendLog]
  );

  const handleBatchDownload = useCallback(async () => {
    const doneJobs = jobs.filter((j) => j.status === 'done' && j.pdfBlob);
    const selectedDone = doneJobs.filter((j) => j.selected);
    const targets = selectedDone.length > 0 ? selectedDone : doneJobs;

    if (targets.length === 0) return;
    if (targets.length === 1) {
      handleDownloadJob(targets[0]);
      return;
    }

    setIsZipping(true);
    try {
      const start = performance.now();
      const zipBlob = await createBatchZip(targets);
      const stamp = new Date().toISOString().slice(0, 10);
      const zipName = `slidepress-pdfs-${stamp}.zip`;
      triggerDownloadBlob(zipBlob, zipName);
      appendLog(
        'success',
        'BATCH',
        `Packaged ${targets.length} PDFs into ${zipName} (${(zipBlob.size / 1024).toFixed(1)} KB)`,
        {
          detail: targets.map((t) => pdfFileNameFor(t.fileName)).join(', '),
          durationMs: Math.round(performance.now() - start),
        }
      );
    } catch (err) {
      appendLog('error', 'BATCH', err instanceof Error ? err.message : 'Failed to build batch ZIP archive');
    } finally {
      setIsZipping(false);
    }
  }, [appendLog, handleDownloadJob, jobs]);

  const handleRemoveJob = useCallback(
    (id: string) => {
      revokeJobUrls(id);
      setJobs((prev) => prev.filter((j) => j.id !== id));
      if (previewJobId === id) setPreviewJobId(null);
    },
    [previewJobId, revokeJobUrls]
  );

  const handleClearCompleted = useCallback(() => {
    setJobs((prev) => {
      prev.filter((j) => j.status === 'done').forEach((j) => revokeJobUrls(j.id));
      return prev.filter((j) => j.status !== 'done');
    });
  }, [revokeJobUrls]);

  const handleToggleSelect = useCallback((id: string) => {
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, selected: !j.selected } : j)));
  }, []);

  const handleToggleSelectAll = useCallback(() => {
    setJobs((prev) => {
      const allSel = prev.every((j) => j.selected);
      return prev.map((j) => ({ ...j, selected: !allSel }));
    });
  }, []);

  // Global drag-and-drop safety so dropping outside DropZone still adds .pptx files cleanly
  useEffect(() => {
    const onWindowDragOver = (e: DragEvent) => e.preventDefault();
    const onWindowDrop = (e: DragEvent) => {
      e.preventDefault();
      const files = Array.from(e.dataTransfer?.files || []).filter((f) => /\.pptx$/i.test(f.name));
      if (files.length > 0 && !(e.target as HTMLElement)?.closest('[role="button"]')) {
        handleFilesAdded(files);
      }
    };
    window.addEventListener('dragover', onWindowDragOver);
    window.addEventListener('drop', onWindowDrop);
    return () => {
      window.removeEventListener('dragover', onWindowDragOver);
      window.removeEventListener('drop', onWindowDrop);
    };
  }, [handleFilesAdded]);

  const overallProgress = useMemo(() => {
    if (jobs.length === 0) return 0;
    const total = jobs.reduce((sum, j) => sum + (j.status === 'done' ? 100 : j.progress), 0);
    return total / jobs.length;
  }, [jobs]);

  const previewJob = useMemo(() => jobs.find((j) => j.id === previewJobId) || null, [jobs, previewJobId]);
  const fallbackFontCount = useMemo(() => {
    const set = new Set<string>();
    jobs.forEach((j) => j.fontsAudit.forEach((f) => f.source === 'fallback' && set.add(f.family.toLowerCase())));
    return set.size;
  }, [jobs]);
  const errorLogCount = useMemo(() => logs.filter((l) => l.level === 'error').length, [logs]);
  const recentLogs = useMemo(() => logs.slice(0, 4), [logs]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] dark:bg-[#0B0F17] text-[#0F172A] dark:text-[#F1F5F9] transition-colors duration-150">
      {/* Hidden input for header Add Files button */}
      <input
        ref={headerFileInputRef}
        type="file"
        accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            handleFilesAdded(Array.from(e.target.files));
            e.target.value = '';
          }
        }}
      />

      {/* Top Bar Contract: 3 zones — Wordmark | 3 single-line nav links | 1 primary action */}
      <header className="sticky top-0 z-30 border-b border-slate-200/90 dark:border-slate-800/90 bg-white/95 dark:bg-[#0E131D]/95 backdrop-blur-xs">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-6 h-15 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('converter')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            SlidePress
          </button>

          <nav aria-label="Primary" className="flex items-center gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => setActiveTab('converter')}
              className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                activeTab === 'converter'
                  ? 'border-blue-600 dark:border-blue-400 text-slate-900 dark:text-white'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Converter
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('fonts')}
              className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                activeTab === 'fonts'
                  ? 'border-blue-600 dark:border-blue-400 text-slate-900 dark:text-white'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Fonts{fallbackFontCount > 0 ? ` (${fallbackFontCount})` : ''}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('logs')}
              className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                activeTab === 'logs'
                  ? 'border-blue-600 dark:border-blue-400 text-slate-900 dark:text-white'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Logs{logs.length > 0 ? ` (${logs.length})` : ''}
            </button>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => headerFileInputRef.current?.click()}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-blue-500 dark:hover:bg-blue-600 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Add Files
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-[1200px] mx-auto px-5 sm:px-6 py-8 sm:py-10">
        {/* Workspace Intro Row + Dark Mode Toggle */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
              PowerPoint to PDF, converted locally
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
              Preserves embedded fonts, slide layouts, tables, shapes, and charts directly in your browser. Zero uploads required.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setDarkMode((d) => !d)}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            className="self-start sm:self-auto inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131924] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {darkMode ? (
              <>
                <Sun className="w-4 h-4 text-amber-400" />
                Light Mode
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 text-slate-600" />
                Dark Mode
              </>
            )}
          </button>
        </div>

        {activeTab === 'converter' && (
          <div className="space-y-5">
            <SettingsBar options={options} onChange={setOptions} disabled={isProcessing} />

            <DropZone
              onFilesSelected={handleFilesAdded}
              onGenerateSample={handleGenerateSample}
              isGeneratingSample={isGeneratingSample}
              compact={jobs.length > 0}
            />

            <QueueList
              jobs={jobs}
              isProcessing={isProcessing}
              isZipping={isZipping}
              overallProgress={overallProgress}
              onToggleSelect={handleToggleSelect}
              onToggleSelectAll={handleToggleSelectAll}
              onConvertAll={processQueue}
              onRetryJob={handleRetryJob}
              onDownloadJob={handleDownloadJob}
              onBatchDownload={handleBatchDownload}
              onPreviewJob={(job) => setPreviewJobId(job.id)}
              onRemoveJob={handleRemoveJob}
              onClearCompleted={handleClearCompleted}
            />

            {/* Compact Recent Logs Strip */}
            {recentLogs.length > 0 && (
              <section className="rounded-xl bg-white dark:bg-[#131924] border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      Recent Conversion Activity
                    </span>
                    {errorLogCount > 0 && (
                      <>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                        <span className="font-medium text-red-600 dark:text-red-400">
                          {errorLogCount} error{errorLogCount > 1 ? 's' : ''}
                        </span>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('logs')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Open full logs
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800/70 font-mono text-xs bg-slate-50/40 dark:bg-[#0D121B]">
                  {recentLogs.map((l) => (
                    <div key={l.id} className="px-4 py-2 flex items-baseline gap-3 truncate">
                      <span className="text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                        {l.timestamp}
                      </span>
                      <span
                        className={`font-semibold shrink-0 w-10 ${
                          l.level === 'success'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : l.level === 'warn'
                            ? 'text-amber-700 dark:text-amber-400'
                            : l.level === 'error'
                            ? 'text-red-700 dark:text-red-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {l.level.toUpperCase()}
                      </span>
                      <span className="text-slate-700 dark:text-slate-300 truncate">
                        {l.message}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Quiet 3-column capability summary when queue is empty */}
            {jobs.length === 0 && (
              <section className="pt-4 grid grid-cols-1 md:grid-cols-3 gap-6 border-t border-slate-200 dark:border-slate-800">
                <div>
                  <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Local Font Fidelity
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    Reads embedded OpenXML font streams (including obfuscated ODTTF files), matches installed system fonts, and lets you upload custom .ttf/.otf/.woff2 files locally.
                  </p>
                </div>
                <div>
                  <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Layouts, Tables & Charts
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    Inherits master and layout backgrounds, draws preset and custom shapes, gradients, shadows, cropped images, merged tables, and vector charts directly to PDF.
                  </p>
                </div>
                <div>
                  <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Batch Export & Diagnostics
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    Convert multiple decks back-to-back with real-time progress bars, preview every rendered slide, download a single ZIP archive, and export detailed conversion logs.
                  </p>
                </div>
              </section>
            )}
          </div>
        )}

        {activeTab === 'fonts' && (
          <FontLibraryPanel
            jobs={jobs}
            uploadedFonts={uploadedFonts}
            onUploadFonts={handleUploadFonts}
            onReconvertAll={handleReconvertAll}
            isProcessing={isProcessing}
          />
        )}

        {activeTab === 'logs' && (
          <ConversionLogsPanel
            logs={logs}
            jobs={jobs}
            onClearLogs={() => setLogs([])}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 py-5 px-5 sm:px-6">
        <div className="max-w-[1200px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <div className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>100% browser-local processing. Your presentations never leave your device.</span>
          </div>
          <span>SlidePress · PPTX to PDF</span>
        </div>
      </footer>

      <SlidePreviewModal
        job={previewJob}
        onClose={() => setPreviewJobId(null)}
        onDownload={handleDownloadJob}
      />
    </div>
  );
}
