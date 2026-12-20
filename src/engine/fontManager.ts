import type { FontAuditEntry, FontSourceType, UploadedFontRecord } from '../types/converter';

// Metric-compatible fallback stacks ensuring layout stability when a font isn't embedded or installed locally
const METRIC_FALLBACK_MAP: Record<string, string> = {
  calibri: '"Calibri", "Carlito", "DM Sans", "Segoe UI", Arial, sans-serif',
  'calibri light': '"Calibri Light", "Carlito", "DM Sans", Arial, sans-serif',
  cambria: '"Cambria", "Caladea", Georgia, "Times New Roman", serif',
  arial: 'Arial, "Liberation Sans", Helvetica, sans-serif',
  'arial narrow': '"Arial Narrow", "Liberation Sans Narrow", Arial, sans-serif',
  helvetica: 'Helvetica, Arial, "Liberation Sans", sans-serif',
  'helvetica neue': '"Helvetica Neue", Helvetica, Arial, sans-serif',
  'times new roman': '"Times New Roman", "Liberation Serif", Times, serif',
  georgia: 'Georgia, "Liberation Serif", serif',
  verdana: 'Verdana, "DejaVu Sans", Geneva, sans-serif',
  tahoma: 'Tahoma, "DejaVu Sans", Geneva, sans-serif',
  'trebuchet ms': '"Trebuchet MS", "Liberation Sans", sans-serif',
  'segoe ui': '"Segoe UI", "Plus Jakarta Sans", "DM Sans", Arial, sans-serif',
  'segoe ui semibold': '"Segoe UI Semibold", "Segoe UI", "Plus Jakarta Sans", Arial, sans-serif',
  'segoe ui light': '"Segoe UI Light", "Segoe UI", "DM Sans", Arial, sans-serif',
  aptos: '"Aptos", "DM Sans", "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif',
  'aptos display': '"Aptos Display", "Plus Jakarta Sans", "DM Sans", Arial, sans-serif',
  consolas: 'Consolas, "JetBrains Mono", "Courier New", monospace',
  'courier new': '"Courier New", "Liberation Mono", "JetBrains Mono", monospace',
  impact: 'Impact, "Arial Black", sans-serif',
  'arial black': '"Arial Black", Gadget, sans-serif',
  garamond: 'Garamond, "EB Garamond", Georgia, serif',
  palatino: '"Palatino Linotype", Palatino, Georgia, serif',
  'palatino linotype': '"Palatino Linotype", Palatino, Georgia, serif',
  'century gothic': '"Century Gothic", "Plus Jakarta Sans", Futura, sans-serif',
  futura: 'Futura, "Century Gothic", "Plus Jakarta Sans", sans-serif',
  'dm sans': '"DM Sans", Arial, sans-serif',
  'plus jakarta sans': '"Plus Jakarta Sans", "DM Sans", Arial, sans-serif',
  'jetbrains mono': '"JetBrains Mono", Consolas, monospace',
  'open sans': '"Open Sans", "DM Sans", Arial, sans-serif',
  lato: 'Lato, "DM Sans", Arial, sans-serif',
  montserrat: 'Montserrat, "Plus Jakarta Sans", Arial, sans-serif',
  roboto: 'Roboto, "DM Sans", Arial, sans-serif',
  inter: '"DM Sans", Arial, sans-serif',
};

const embeddedFonts = new Set<string>(); // lowercased family names
const uploadedFonts = new Map<string, UploadedFontRecord>(); // key = lowercased family
const probeCache = new Map<string, boolean>();

let probeCtx: CanvasRenderingContext2D | null = null;

function getProbeCtx(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!probeCtx) {
    const c = document.createElement('canvas');
    c.width = 400;
    c.height = 60;
    probeCtx = c.getContext('2d');
  }
  return probeCtx;
}

export function cleanFontFamily(raw: string | undefined | null): string {
  if (!raw) return 'Calibri';
  return raw.replace(/['"]/g, '').trim() || 'Calibri';
}

/**
 * Checks whether a font family is genuinely available in the local browser environment
 * by comparing glyph advance widths against baseline monospace / sans-serif / serif fallbacks.
 */
export function isLocalFontAvailable(family: string): boolean {
  const clean = cleanFontFamily(family);
  const key = clean.toLowerCase();
  if (embeddedFonts.has(key) || uploadedFonts.has(key)) return true;
  if (probeCache.has(key)) return probeCache.get(key)!;

  // Check if explicitly loaded in document.fonts
  if (typeof document !== 'undefined' && document.fonts) {
    for (const face of document.fonts) {
      if (face.status === 'loaded' && cleanFontFamily(face.family).toLowerCase() === key) {
        probeCache.set(key, true);
        return true;
      }
    }
  }

  const ctx = getProbeCtx();
  if (!ctx) return false;

  const sample = 'mmmmmmmmmmlli10OQMW#@';
  const baselines = ['monospace', 'sans-serif', 'serif'];
  const baseWidths = baselines.map((b) => {
    ctx.font = `48px ${b}`;
    return ctx.measureText(sample).width;
  });

  let available = false;
  for (let i = 0; i < baselines.length; i++) {
    ctx.font = `48px "${clean}", ${baselines[i]}`;
    const w = ctx.measureText(sample).width;
    if (Math.abs(w - baseWidths[i]) > 0.5) {
      available = true;
      break;
    }
  }

  probeCache.set(key, available);
  return available;
}

export function getFontSource(family: string): FontSourceType {
  const key = cleanFontFamily(family).toLowerCase();
  if (embeddedFonts.has(key)) return 'embedded';
  if (uploadedFonts.has(key)) return 'uploaded';
  if (isLocalFontAvailable(family)) return 'local';
  return 'fallback';
}

export function resolveCanvasFontStack(family: string): { cssStack: string; primaryLabel: string; source: FontSourceType } {
  const clean = cleanFontFamily(family);
  const key = clean.toLowerCase();
  const source = getFontSource(clean);

  if (source === 'embedded' || source === 'uploaded' || source === 'local') {
    const extraFallback = METRIC_FALLBACK_MAP[key] || 'Arial, sans-serif';
    return {
      cssStack: `"${clean}", ${extraFallback}`,
      primaryLabel: clean,
      source,
    };
  }

  const fallback = METRIC_FALLBACK_MAP[key];
  if (fallback) {
    const firstFallback = fallback.split(',')[0].replace(/['"]/g, '').trim();
    return {
      cssStack: fallback,
      primaryLabel: firstFallback,
      source: 'fallback',
    };
  }

  return {
    cssStack: `"${clean}", "DM Sans", Arial, sans-serif`,
    primaryLabel: 'DM Sans',
    source: 'fallback',
  };
}

/**
 * De-obfuscates PowerPoint ODTTF / EOT XOR-obfuscated embedded font data.
 * Standard OOXML obfuscation XORs the first 32 bytes using the reversed 16-byte GUID key.
 */
export function deobfuscateOdttf(buffer: ArrayBuffer, guidHint?: string): ArrayBuffer {
  const bytes = new Uint8Array(buffer.slice(0));
  if (bytes.length < 32) return buffer;

  // Check if already plain TTF / OTF / WOFF / WOFF2 magic bytes
  const isTtf = bytes[0] === 0x00 && bytes[1] === 0x01 && bytes[2] === 0x00 && bytes[3] === 0x00;
  const isOtf = bytes[0] === 0x4f && bytes[1] === 0x54 && bytes[2] === 0x54 && bytes[3] === 0x4f;
  const isWoff = bytes[0] === 0x77 && bytes[1] === 0x4f && bytes[2] === 0x46 && bytes[3] === 0x46;
  const isWoff2 = bytes[0] === 0x77 && bytes[1] === 0x4f && bytes[2] === 0x46 && bytes[3] === 0x32;
  if (isTtf || isOtf || isWoff || isWoff2) {
    return buffer;
  }

  if (!guidHint) return buffer;
  const match = guidHint.match(/([0-9a-fA-F]{8})-([0-9a-fA-F]{4})-([0-9a-fA-F]{4})-([0-9a-fA-F]{4})-([0-9a-fA-F]{12})/);
  if (!match) return buffer;

  const hexStr = match[1] + match[2] + match[3] + match[4] + match[5];
  const keyBytes: number[] = [];
  for (let i = 0; i < 32; i += 2) {
    keyBytes.push(parseInt(hexStr.slice(i, i + 2), 16));
  }
  // OOXML reverses the 16-byte key order
  keyBytes.reverse();

  for (let i = 0; i < 32; i++) {
    bytes[i] = bytes[i] ^ keyBytes[i % 16];
  }

  return bytes.buffer;
}

/**
 * Registers an embedded font extracted from a PPTX zip archive directly in the browser.
 */
export async function registerEmbeddedFont(
  family: string,
  buffer: ArrayBuffer,
  options: { weight?: string; style?: string; guidHint?: string } = {}
): Promise<boolean> {
  if (typeof FontFace === 'undefined' || typeof document === 'undefined') return false;
  const clean = cleanFontFamily(family);
  try {
    const data = deobfuscateOdttf(buffer, options.guidHint);
    const face = new FontFace(clean, data, {
      weight: options.weight || '400',
      style: options.style || 'normal',
    });
    const loaded = await face.load();
    document.fonts.add(loaded);
    embeddedFonts.add(clean.toLowerCase());
    probeCache.set(clean.toLowerCase(), true);
    return true;
  } catch {
    return false;
  }
}

/**
 * Registers a user-supplied local font file (.ttf, .otf, .woff, .woff2) for rendering.
 */
export async function registerUploadedFontFile(file: File): Promise<UploadedFontRecord> {
  const rawName = file.name.replace(/\.(ttf|otf|woff2?|fntdata)$/i, '');
  let weight = '400';
  let style = 'normal';

  const lower = rawName.toLowerCase();
  if (lower.includes('bolditalic') || (lower.includes('bold') && lower.includes('italic'))) {
    weight = '700';
    style = 'italic';
  } else if (lower.includes('semibold') || lower.includes('demibold')) {
    weight = '600';
  } else if (lower.includes('bold')) {
    weight = '700';
  } else if (lower.includes('light')) {
    weight = '300';
  } else if (lower.includes('medium')) {
    weight = '500';
  } else if (lower.includes('italic') || lower.includes('oblique')) {
    style = 'italic';
  }

  const family = rawName
    .replace(/[-_](regular|bolditalic|bold|italic|semibold|demibold|medium|light|thin|black|oblique|normal)+$/i, '')
    .replace(/[-_]+/g, ' ')
    .trim() || rawName;

  const buffer = await file.arrayBuffer();
  const face = new FontFace(family, buffer, { weight, style });
  const loaded = await face.load();
  document.fonts.add(loaded);

  const key = family.toLowerCase();
  probeCache.set(key, true);

  const record: UploadedFontRecord = {
    id: `${key}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    family,
    fileName: file.name,
    weight,
    style,
    sizeBytes: file.size,
    loadedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
  };
  uploadedFonts.set(key, record);
  return record;
}

export function buildFontAudit(usageCounts: Map<string, { count: number; variants: Set<string> }>): FontAuditEntry[] {
  const entries: FontAuditEntry[] = [];
  for (const [family, info] of usageCounts.entries()) {
    const resolved = resolveCanvasFontStack(family);
    const uploaded = uploadedFonts.get(family.toLowerCase());
    entries.push({
      family,
      resolvedFamily: resolved.primaryLabel,
      source: resolved.source,
      usageCount: info.count,
      variants: Array.from(info.variants).sort(),
      fileName: uploaded?.fileName,
    });
  }
  return entries.sort((a, b) => b.usageCount - a.usageCount);
}

export function clearProbeCache(): void {
  probeCache.clear();
}
