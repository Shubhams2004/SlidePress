import {
  AlertCircle,
  Archive,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileText,
  Loader2,
  Play,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { ConversionJob } from '../types/converter';

interface QueueListProps {
  jobs: ConversionJob[];
  isProcessing: boolean;
  isZipping: boolean;
  overallProgress: number;
  onToggleSelect: (id: string) => void;
  onToggleSelectAll: () => void;
  onConvertAll: () => void;
  onRetryJob: (id: string) => void;
  onDownloadJob: (job: ConversionJob) => void;
  onBatchDownload: () => void;
  onPreviewJob: (job: ConversionJob) => void;
  onRemoveJob: (id: string) => void;
  onClearCompleted: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDuration(ms?: number): string {
  if (ms === undefined) return '—';
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export function QueueList({
  jobs,
  isProcessing,
  isZipping,
  overallProgress,
  onToggleSelect,
  onToggleSelectAll,
  onConvertAll,
  onRetryJob,
  onDownloadJob,
  onBatchDownload,
  onPreviewJob,
  onRemoveJob,
  onClearCompleted,
}: QueueListProps) {
  if (jobs.length === 0) return null;

  const doneJobs = jobs.filter((j) => j.status === 'done' && j.pdfBlob);
  const selectedDoneJobs = doneJobs.filter((j) => j.selected);
  const queuedCount = jobs.filter((j) => j.status === 'queued').length;
  const allSelected = jobs.length > 0 && jobs.every((j) => j.selected);
  const batchTargetCount = selectedDoneJobs.length > 0 ? selectedDoneJobs.length : doneJobs.length;

  return (
    <section className="rounded-xl bg-white dark:bg-[#131924] border border-slate-200 dark:border-slate-800 overflow-hidden">
      {/* Batch Toolbar + Overall Progress Bar */}
      <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <label className="inline-flex items-center gap-2 cursor-pointer select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={onToggleSelectAll}
              className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 accent-blue-600"
            />
            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Conversion Queue
            </span>
          </label>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums whitespace-nowrap">
            {doneJobs.length}/{jobs.length} complete
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {queuedCount > 0 && (
            <button
              type="button"
              disabled={isProcessing}
              onClick={onConvertAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 text-white transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              Convert {queuedCount} Pending
            </button>
          )}

          <button
            type="button"
            disabled={batchTargetCount === 0 || isZipping}
            onClick={onBatchDownload}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            {isZipping ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Archive className="w-3.5 h-3.5" />
            )}
            {isZipping
              ? 'Packing ZIP...'
              : batchTargetCount > 1
              ? `Download ZIP (${batchTargetCount})`
              : batchTargetCount === 1
              ? 'Download PDF'
              : 'Batch Download'}
          </button>

          {doneJobs.length > 0 && (
            <button
              type="button"
              onClick={onClearCompleted}
              className="px-3 py-1.5 text-xs font-medium rounded-lg text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Clear Done
            </button>
          )}
        </div>
      </div>

      {/* Overall batch progress bar */}
      <div className="px-4 py-2.5 bg-slate-50/70 dark:bg-[#0F141E] border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between text-xs mb-1.5">
          <span className="font-medium text-slate-600 dark:text-slate-300">
            {isProcessing
              ? 'Converting presentations locally...'
              : overallProgress === 100 && jobs.length > 0
              ? 'All queued presentations converted'
              : 'Ready to convert'}
          </span>
          <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-200">
            {Math.round(overallProgress)}%
          </span>
        </div>
        <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className={`h-full rounded-full transition-[width] duration-200 ease-out ${
              overallProgress === 100 && !isProcessing
                ? 'bg-emerald-600 dark:bg-emerald-500'
                : 'bg-blue-600 dark:bg-blue-500'
            }`}
            style={{ width: `${Math.max(0, Math.min(100, overallProgress))}%` }}
          />
        </div>
      </div>

      {/* File Rows */}
      <ul className="divide-y divide-slate-200 dark:divide-slate-800">
        {jobs.map((job) => {
          const isActive = job.status === 'parsing' || job.status === 'rendering' || job.status === 'encoding';
          const fallbackFonts = job.fontsAudit.filter((f) => f.source === 'fallback').length;

          return (
            <li
              key={job.id}
              className="px-4 py-3.5 hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors"
            >
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                  <input
                    type="checkbox"
                    checked={job.selected}
                    onChange={() => onToggleSelect(job.id)}
                    aria-label={`Select ${job.fileName}`}
                    className="mt-1 sm:mt-0 w-4 h-4 rounded border-slate-300 dark:border-slate-600 accent-blue-600 shrink-0"
                  />

                  <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 text-slate-600 dark:text-slate-300">
                    <FileText className="w-4 h-4" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {job.fileName}
                      </p>
                    </div>

                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono tabular-nums">{formatBytes(job.fileSizeBytes)}</span>
                      {job.exportedSlideCount !== undefined && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {job.exportedSlideCount} slide{job.exportedSlideCount === 1 ? '' : 's'}
                          </span>
                        </>
                      )}
                      {job.slideWidthInches !== undefined && job.slideHeightInches !== undefined && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {job.slideWidthInches.toFixed(1)}"×{job.slideHeightInches.toFixed(1)}"
                          </span>
                        </>
                      )}
                      {job.pdfSizeBytes !== undefined && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            PDF {formatBytes(job.pdfSizeBytes)}
                          </span>
                        </>
                      )}
                      {job.durationMs !== undefined && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{formatDuration(job.durationMs)}</span>
                        </>
                      )}
                      {fallbackFonts > 0 && job.status === 'done' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-600 dark:text-amber-400 font-medium">
                            {fallbackFonts} fallback font{fallbackFonts > 1 ? 's' : ''}
                          </span>
                        </>
                      )}
                    </div>

                    {/* Per-file progress bar while active or errored */}
                    {(isActive || job.status === 'queued') && (
                      <div className="mt-2 max-w-md">
                        <div className="flex items-center justify-between text-[11px] mb-1">
                          <span className="text-slate-500 dark:text-slate-400 truncate">
                            {job.stageLabel}
                          </span>
                          <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300 ml-2">
                            {Math.round(job.progress)}%
                          </span>
                        </div>
                        <div className="w-full h-1 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-blue-600 dark:bg-blue-500 transition-[width] duration-150"
                            style={{ width: `${Math.max(0, Math.min(100, job.progress))}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {job.status === 'error' && job.errorMessage && (
                      <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                        {job.errorMessage}
                      </p>
                    )}
                  </div>
                </div>

                {/* Status text + icon & actions */}
                <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 pl-7 sm:pl-0">
                  <div className="flex items-center gap-1.5 text-xs font-medium mr-1 whitespace-nowrap">
                    {job.status === 'done' && (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        <span className="text-emerald-700 dark:text-emerald-400">Ready</span>
                      </>
                    )}
                    {isActive && (
                      <>
                        <Loader2 className="w-4 h-4 text-blue-600 dark:text-blue-400 animate-spin" />
                        <span className="text-blue-700 dark:text-blue-400">Converting</span>
                      </>
                    )}
                    {job.status === 'queued' && (
                      <>
                        <Clock className="w-4 h-4 text-slate-400 dark:text-slate-500" />
                        <span className="text-slate-600 dark:text-slate-400">Queued</span>
                      </>
                    )}
                    {job.status === 'error' && (
                      <>
                        <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400" />
                        <span className="text-red-700 dark:text-red-400">Failed</span>
                      </>
                    )}
                  </div>

                  {job.status === 'done' && job.slides.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onPreviewJob(job)}
                      title="Preview converted slides"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Preview
                    </button>
                  )}

                  {job.status === 'done' && job.pdfBlob && (
                    <button
                      type="button"
                      onClick={() => onDownloadJob(job)}
                      title="Download PDF"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      PDF
                    </button>
                  )}

                  {(job.status === 'error' || job.status === 'done') && (
                    <button
                      type="button"
                      disabled={isProcessing}
                      onClick={() => onRetryJob(job.id)}
                      title="Re-convert with current settings & fonts"
                      className="p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-40 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={isActive}
                    onClick={() => onRemoveJob(job.id)}
                    title="Remove file from queue"
                    className="p-1.5 rounded-md text-slate-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors disabled:opacity-40 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
