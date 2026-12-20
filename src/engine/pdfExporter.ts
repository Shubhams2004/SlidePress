import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import type { ConversionJob, ConversionOptions, ParsedPresentation, SlidePreviewItem } from '../types/converter';
import { renderSlideToCanvas } from './slideRenderer';

export type ExportLogFn = (level: 'info' | 'success' | 'warn' | 'error', stage: string, message: string, detail?: string, durationMs?: number) => void;

const QUALITY_SCALE: Record<ConversionOptions['quality'], number> = {
  standard: 1.5, // ~144 DPI
  high: 2.25,    // ~216 DPI
  print: 3.0,    // ~288 DPI
};

const JPEG_QUALITY: Record<ConversionOptions['quality'], number> = {
  standard: 0.84,
  high: 0.92,
  print: 0.97,
};

function sanitizePdfText(input: string): string {
  // jsPDF standard Helvetica handles WinAnsi/Latin-1 cleanly; normalize smart punctuation
  return input
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
}

export async function exportPresentationToPdf(
  pres: ParsedPresentation,
  options: ConversionOptions,
  onProgress: (pct: number, stage: string) => void,
  log: ExportLogFn
): Promise<{ pdfBlob: Blob; slides: SlidePreviewItem[]; exportedCount: number }> {
  const slidesToExport = options.includeHiddenSlides
    ? pres.slides
    : pres.slides.filter((s) => !s.hidden);

  if (slidesToExport.length === 0) {
    throw new Error('No visible slides to export. Enable "Include hidden slides" to convert hidden decks.');
  }

  const scale = QUALITY_SCALE[options.quality];
  const slideWidthPt = pres.widthInches * 72;
  const slideHeightPt = pres.heightInches * 72;

  let pageW = slideWidthPt;
  let pageH = slideHeightPt;
  if (options.fitPageMode === 'a4-landscape') {
    pageW = 841.89;
    pageH = 595.28;
  } else if (options.fitPageMode === 'letter-landscape') {
    pageW = 792;
    pageH = 612;
  }

  const pdf = new jsPDF({
    orientation: pageW >= pageH ? 'landscape' : 'portrait',
    unit: 'pt',
    format: [pageW, pageH],
    compress: true,
    putOnlyUsedFonts: true,
  });

  pdf.setProperties({
    title: pres.title,
    author: pres.author || 'SlidePress',
    subject: 'Converted locally from PowerPoint (.pptx)',
    creator: 'SlidePress Browser Converter',
  });

  const previews: SlidePreviewItem[] = [];
  const fitScale = Math.min(pageW / slideWidthPt, pageH / slideHeightPt);
  const drawW = slideWidthPt * fitScale;
  const drawH = slideHeightPt * fitScale;
  const offsetX = (pageW - drawW) / 2;
  const offsetY = (pageH - drawH) / 2;

  // Ensure document fonts have settled before rendering
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  for (let i = 0; i < slidesToExport.length; i++) {
    const slide = slidesToExport[i];
    const renderPct = 48 + Math.round(((i + 0.5) / slidesToExport.length) * 40);
    onProgress(renderPct, `Rendering slide ${i + 1} of ${slidesToExport.length}`);

    const result = await renderSlideToCanvas(slide, pres.widthPx, pres.heightPx, scale);

    // Yield to browser paint loop between slides so progress bar animates smoothly
    await new Promise((r) => setTimeout(r, 0));

    if (i > 0) {
      pdf.addPage([pageW, pageH], pageW >= pageH ? 'landscape' : 'portrait');
    }

    const mime = options.imageFormat === 'png' ? 'image/png' : 'image/jpeg';
    const formatArg = options.imageFormat === 'png' ? 'PNG' : 'JPEG';
    const qualityArg = options.imageFormat === 'jpeg' ? JPEG_QUALITY[options.quality] : undefined;
    const dataUrl = result.canvas.toDataURL(mime, qualityArg);

    pdf.addImage(dataUrl, formatArg, offsetX, offsetY, drawW, drawH, undefined, options.quality === 'print' ? 'SLOW' : 'MEDIUM');

    // Invisible searchable text overlay for copy/paste & Ctrl+F in PDF viewers
    if (options.searchableText && result.textBoxes.length > 0) {
      pdf.setFont('helvetica', 'normal');
      for (const box of result.textBoxes) {
        const clean = sanitizePdfText(box.text);
        if (!clean) continue;
        pdf.setFontSize(Math.max(4, box.fontSizePt * fitScale));
        try {
          pdf.text(clean, offsetX + box.xPt * fitScale, offsetY + box.yPt * fitScale, {
            renderingMode: 'invisible',
            baseline: 'alphabetic',
          });
        } catch {
          // Skip unencodable runs silently without breaking visual PDF
        }
      }
    }

    // Optional slide speaker notes page
    if (options.includeNotes && slide.notesText) {
      pdf.addPage([pageW, pageH], pageW >= pageH ? 'landscape' : 'portrait');
      pdf.setFillColor(248, 250, 252);
      pdf.rect(0, 0, pageW, pageH, 'F');
      pdf.setTextColor(15, 23, 42);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(14);
      pdf.text(sanitizePdfText(`Slide ${slide.slideNumber} — Speaker Notes: ${slide.title}`), 48, 56);
      pdf.setDrawColor(203, 213, 225);
      pdf.line(48, 68, pageW - 48, 68);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(11);
      const wrapped = pdf.splitTextToSize(sanitizePdfText(slide.notesText), pageW - 96);
      pdf.text(wrapped, 48, 96);
    }

    // Build crisp lightweight thumbnail preview
    const thumbCanvas = document.createElement('canvas');
    const thumbW = 640;
    const thumbH = Math.round((pres.heightPx / pres.widthPx) * thumbW);
    thumbCanvas.width = thumbW;
    thumbCanvas.height = thumbH;
    const tCtx = thumbCanvas.getContext('2d');
    if (tCtx) {
      tCtx.drawImage(result.canvas, 0, 0, thumbW, thumbH);
    }

    previews.push({
      index: i,
      slideNumber: slide.slideNumber,
      title: slide.title,
      thumbnailDataUrl: thumbCanvas.toDataURL('image/jpeg', 0.85),
      widthPx: result.canvas.width,
      heightPx: result.canvas.height,
      fontsUsed: slide.fontsUsed,
      notesText: slide.notesText,
      hidden: slide.hidden,
      renderTimeMs: result.renderTimeMs,
    });

    log(
      'info',
      'RENDER',
      `Rendered slide ${slide.slideNumber}/${slidesToExport.length} (${result.canvas.width}×${result.canvas.height}px)`,
      `${result.textBoxes.length} text lines · Fonts: ${slide.fontsUsed.join(', ') || 'none'}${slide.notesText ? ' · Notes included' : ''}`,
      result.renderTimeMs
    );
  }

  onProgress(92, 'Encoding PDF binary');
  await new Promise((r) => setTimeout(r, 0));

  const pdfBlob = pdf.output('blob');
  return {
    pdfBlob,
    slides: previews,
    exportedCount: slidesToExport.length,
  };
}

export function triggerDownloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function pdfFileNameFor(pptxName: string): string {
  return pptxName.replace(/\.pptx?$/i, '') + '.pdf';
}

export async function createBatchZip(jobs: ConversionJob[]): Promise<Blob> {
  const zip = new JSZip();
  const usedNames = new Set<string>();

  for (const job of jobs) {
    if (!job.pdfBlob) continue;
    let outName = pdfFileNameFor(job.fileName);
    let counter = 1;
    while (usedNames.has(outName.toLowerCase())) {
      const base = outName.replace(/\.pdf$/i, '');
      outName = `${base} (${counter++}).pdf`;
    }
    usedNames.add(outName.toLowerCase());
    zip.file(outName, job.pdfBlob);
  }

  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
}
