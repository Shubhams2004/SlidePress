import { useMemo, useState } from 'react';
import { Check, Copy, Download, Search, Terminal, Trash2 } from 'lucide-react';
import type { ConversionJob, ConversionLogEntry, LogLevel } from '../types/converter';
import { triggerDownloadBlob } from '../engine/pdfExporter';

interface ConversionLogsPanelProps {
  logs: ConversionLogEntry[];
  jobs: ConversionJob[];
  onClearLogs: () => void;
}

const LEVEL_STYLES: Record<LogLevel, string> = {
  info: 'text-slate-600 dark:text-slate-400',
  success: 'text-emerald-700 dark:text-emerald-400',
  warn: 'text-amber-700 dark:text-amber-400',
  error: 'text-red-700 dark:text-red-400',
};

const LEVEL_LABELS: Record<LogLevel, string> = {
  info: 'INFO',
  success: 'DONE',
  warn: 'WARN',
  error: 'ERR ',
};

export function ConversionLogsPanel({ logs, jobs, onClearLogs }: ConversionLogsPanelProps) {
  const [levelFilter, setLevelFilter] = useState<'all' | LogLevel>('all');
  const [jobFilter, setJobFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((entry) => {
      if (levelFilter !== 'all' && entry.level !== levelFilter) return false;
      if (jobFilter !== 'all' && entry.jobId !== jobFilter) return false;
      if (q) {
        const hay = `${entry.stage} ${entry.message} ${entry.detail || ''} ${entry.fileName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, levelFilter, jobFilter, query]);

  const counts = useMemo(() => {
    const c = { all: logs.length, info: 0, success: 0, warn: 0, error: 0 };
    for (const l of logs) c[l.level] += 1;
    return c;
  }, [logs]);

  const formatPlainText = () =>
    filtered
      .map(
        (l) =>
          `[${l.timestamp}] [${LEVEL_LABELS[l.level].trim()}] [${l.stage}]${l.fileName ? ` (${l.fileName})` : ''} ${l.message}${
            l.detail ? ` — ${l.detail}` : ''
          }${l.durationMs !== undefined ? ` (${l.durationMs}ms)` : ''}`
      )
      .join('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatPlainText());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API fallback ignored silently
    }
  };

  const handleExportTxt = () => {
    const blob = new Blob([formatPlainText()], { type: 'text/plain;charset=utf-8' });
    triggerDownloadBlob(blob, `slidepress-logs-${new Date().toISOString().slice(0, 10)}.txt`);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(filtered, null, 2)], { type: 'application/json' });
    triggerDownloadBlob(blob, `slidepress-logs-${new Date().toISOString().slice(0, 10)}.json`);
  };

  const tabs: Array<{ id: 'all' | LogLevel; label: string }> = [
    { id: 'all', label: `All (${counts.all})` },
    { id: 'info', label: `Info (${counts.info})` },
    { id: 'success', label: `Success (${counts.success})` },
    { id: 'warn', label: `Warnings (${counts.warn})` },
    { id: 'error', label: `Errors (${counts.error})` },
  ];

  return (
    <section className="rounded-xl bg-white dark:bg-[#131924] border border-slate-200 dark:border-slate-800 overflow-hidden">
      {/* Header Controls */}
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Conversion Logs
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Detailed OpenXML parsing, font resolution, canvas rendering, and PDF encoding events.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>

          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={handleExportTxt}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export .TXT
          </button>

          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            .JSON
          </button>

          <button
            type="button"
            disabled={logs.length === 0}
            onClick={onClearLogs}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md text-slate-600 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="px-5 py-3 bg-slate-50/70 dark:bg-[#0F141E] border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 overflow-x-auto">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setLevelFilter(tab.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 font-mono tabular-nums cursor-pointer ${
                levelFilter === tab.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {jobs.length > 0 && (
            <select
              value={jobFilter}
              onChange={(e) => setJobFilter(e.target.value)}
              aria-label="Filter logs by file"
              className="px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 max-w-[220px] truncate"
            >
              <option value="all">All files</option>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.fileName}
                </option>
              ))}
            </select>
          )}

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search logs..."
              className="pl-8 pr-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 w-48 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>
        </div>
      </div>

      {/* Log Stream */}
      <div className="max-h-[540px] overflow-y-auto custom-scrollbar font-mono text-xs divide-y divide-slate-100 dark:divide-slate-800/70 bg-white dark:bg-[#0D121B]">
        {filtered.length === 0 ? (
          <div className="py-16 px-6 text-center font-sans">
            <Terminal className="w-6 h-6 text-slate-400 mx-auto mb-2.5" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              {logs.length === 0 ? 'No conversion logs recorded yet' : 'No logs match your current filters'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {logs.length === 0
                ? 'Drop a .pptx file or try the sample deck to inspect real-time parsing and rendering events.'
                : 'Try switching the log level tab or clearing the search query.'}
            </p>
          </div>
        ) : (
          filtered.map((entry) => (
            <div
              key={entry.id}
              className="px-5 py-2.5 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
            >
              <div className="flex flex-col sm:flex-row sm:items-baseline gap-x-3 gap-y-0.5">
                <div className="flex items-baseline gap-2.5 shrink-0 tabular-nums">
                  <span className="text-slate-400 dark:text-slate-500">{entry.timestamp}</span>
                  <span className={`font-semibold w-10 ${LEVEL_STYLES[entry.level]}`}>
                    {LEVEL_LABELS[entry.level]}
                  </span>
                  <span className="text-blue-700 dark:text-blue-400 font-medium w-18 truncate">
                    {entry.stage}
                  </span>
                </div>

                <div className="min-w-0 flex-1 text-slate-800 dark:text-slate-200 break-words">
                  <span>{entry.message}</span>
                  {entry.fileName && (
                    <span className="ml-2 text-slate-400 dark:text-slate-500">
                      ({entry.fileName})
                    </span>
                  )}
                  {entry.durationMs !== undefined && (
                    <span className="ml-2 text-slate-400 dark:text-slate-500 tabular-nums">
                      {entry.durationMs}ms
                    </span>
                  )}
                  {entry.detail && (
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 break-all">
                      {entry.detail}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
