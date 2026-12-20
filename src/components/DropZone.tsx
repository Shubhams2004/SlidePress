import { useRef, useState } from 'react';
import { FileUp, FolderPlus, Layers } from 'lucide-react';

interface DropZoneProps {
  onFilesSelected: (files: File[]) => void;
  onGenerateSample: () => void;
  isGeneratingSample: boolean;
  compact?: boolean;
}

export function DropZone({
  onFilesSelected,
  onGenerateSample,
  isGeneratingSample,
  compact = false,
}: DropZoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [rejectedMsg, setRejectedMsg] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = (fileList: FileList | File[]) => {
    const arr = Array.from(fileList);
    const valid: File[] = [];
    const rejected: string[] = [];

    for (const f of arr) {
      if (/\.(pptx)$/i.test(f.name) || f.type === 'application/vnd.openxmlformats-officedocument.presentationml.presentation') {
        valid.push(f);
      } else {
        rejected.push(f.name);
      }
    }

    if (rejected.length > 0) {
      setRejectedMsg(
        `Skipped ${rejected.length} unsupported file${rejected.length > 1 ? 's' : ''}: only .pptx OpenXML presentations are supported.`
      );
      setTimeout(() => setRejectedMsg(null), 5000);
    } else {
      setRejectedMsg(null);
    }

    if (valid.length > 0) {
      onFilesSelected(valid);
    }
  };

  return (
    <div className="w-full">
      <div
        role="button"
        tabIndex={0}
        aria-label="Drop PowerPoint files here or click to browse"
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragEnter={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragging(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (e.currentTarget === e.target) setIsDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragging(false);
          if (e.dataTransfer.files?.length) {
            handleFiles(e.dataTransfer.files);
          }
        }}
        className={`relative flex flex-col items-center justify-center rounded-xl border border-dashed transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
          compact ? 'px-6 py-7' : 'px-8 py-14 sm:py-16'
        } ${
          isDragging
            ? 'border-blue-600 bg-blue-50/70 dark:border-blue-400 dark:bg-blue-500/10 scale-[1.005]'
            : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131924] hover:border-blue-500/70 dark:hover:border-blue-400/60 hover:bg-slate-50/70 dark:hover:bg-[#161E2B]'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) {
              handleFiles(e.target.files);
              e.target.value = '';
            }
          }}
        />

        <div
          className={`flex items-center justify-center rounded-lg mb-4 transition-colors ${
            compact ? 'w-10 h-10' : 'w-12 h-12'
          } ${
            isDragging
              ? 'bg-blue-600 text-white'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
          }`}
        >
          {isDragging ? <FolderPlus className="w-5 h-5" /> : <FileUp className="w-5 h-5" />}
        </div>

        <p
          className={`font-display font-semibold text-slate-900 dark:text-slate-100 text-center ${
            compact ? 'text-sm' : 'text-lg'
          }`}
        >
          {isDragging ? 'Release to add presentations to queue' : 'Drop .pptx files here, or click to browse'}
        </p>

        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 text-center max-w-md">
          Batch-select multiple PowerPoint decks. Everything parses, renders, and exports locally inside your browser.
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              inputRef.current?.click();
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Select PPTX Files
          </button>

          <button
            type="button"
            disabled={isGeneratingSample}
            onClick={(e) => {
              e.stopPropagation();
              onGenerateSample();
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
          >
            <Layers className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            {isGeneratingSample ? 'Building Sample...' : 'Try Sample Deck'}
          </button>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-400 dark:text-slate-500">
          <span>PowerPoint OpenXML (.pptx)</span>
          <span aria-hidden="true">·</span>
          <span>Multiple files supported</span>
          <span aria-hidden="true">·</span>
          <span>No server uploads</span>
        </div>
      </div>

      {rejectedMsg && (
        <p role="alert" className="mt-2.5 text-xs font-medium text-amber-700 dark:text-amber-400">
          {rejectedMsg}
        </p>
      )}
    </div>
  );
}
