import type { ConversionOptions, ImageFormat, QualityPreset } from '../types/converter';

interface SettingsBarProps {
  options: ConversionOptions;
  onChange: (next: ConversionOptions) => void;
  disabled?: boolean;
}

export function SettingsBar({ options, onChange, disabled }: SettingsBarProps) {
  const update = <K extends keyof ConversionOptions>(key: K, value: ConversionOptions[K]) => {
    onChange({ ...options, [key]: value });
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 py-3.5 px-4 rounded-xl bg-white dark:bg-[#131924] border border-slate-200 dark:border-slate-800">
      <div className="flex flex-wrap items-center gap-5">
        <label className="flex items-center gap-2.5 text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
          <span>Resolution</span>
          <select
            disabled={disabled}
            value={options.quality}
            onChange={(e) => update('quality', e.target.value as QualityPreset)}
            className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          >
            <option value="standard">Standard (144 DPI)</option>
            <option value="high">High (216 DPI)</option>
            <option value="print">Print (288 DPI)</option>
          </select>
        </label>

        <label className="flex items-center gap-2.5 text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
          <span>Page size</span>
          <select
            disabled={disabled}
            value={options.fitPageMode}
            onChange={(e) => update('fitPageMode', e.target.value as ConversionOptions['fitPageMode'])}
            className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          >
            <option value="slide">Match slide size</option>
            <option value="a4-landscape">A4 Landscape</option>
            <option value="letter-landscape">US Letter Landscape</option>
          </select>
        </label>

        <label className="flex items-center gap-2.5 text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
          <span>Encoding</span>
          <select
            disabled={disabled}
            value={options.imageFormat}
            onChange={(e) => update('imageFormat', e.target.value as ImageFormat)}
            className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          >
            <option value="jpeg">JPEG (Compact)</option>
            <option value="png">PNG (Lossless)</option>
          </select>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700 dark:text-slate-300">
        <label className="inline-flex items-center gap-2 cursor-pointer whitespace-nowrap select-none">
          <input
            type="checkbox"
            checked={options.searchableText}
            onChange={(e) => update('searchableText', e.target.checked)}
            className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-600 accent-blue-600"
          />
          <span>Searchable text layer</span>
        </label>

        <label className="inline-flex items-center gap-2 cursor-pointer whitespace-nowrap select-none">
          <input
            type="checkbox"
            checked={options.includeNotes}
            onChange={(e) => update('includeNotes', e.target.checked)}
            className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-600 accent-blue-600"
          />
          <span>Speaker notes</span>
        </label>

        <label className="inline-flex items-center gap-2 cursor-pointer whitespace-nowrap select-none">
          <input
            type="checkbox"
            checked={options.includeHiddenSlides}
            onChange={(e) => update('includeHiddenSlides', e.target.checked)}
            className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-600 accent-blue-600"
          />
          <span>Hidden slides</span>
        </label>

        <label className="inline-flex items-center gap-2 cursor-pointer whitespace-nowrap select-none">
          <input
            type="checkbox"
            checked={options.autoConvert}
            onChange={(e) => update('autoConvert', e.target.checked)}
            className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-600 accent-blue-600"
          />
          <span>Auto-convert</span>
        </label>
      </div>
    </div>
  );
}
