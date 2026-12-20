import type { FillStyle, GradientStop, RGBA, ThemeData } from '../types/converter';

export const DEFAULT_THEME_COLORS: Record<string, RGBA> = {
  dk1: { r: 15, g: 23, b: 42, a: 1 },
  lt1: { r: 255, g: 255, b: 255, a: 1 },
  dk2: { r: 30, g: 41, b: 59, a: 1 },
  lt2: { r: 241, g: 245, b: 249, a: 1 },
  accent1: { r: 37, g: 99, b: 235, a: 1 },
  accent2: { r: 14, g: 165, b: 233, a: 1 },
  accent3: { r: 22, g: 163, b: 74, a: 1 },
  accent4: { r: 245, g: 158, b: 11, a: 1 },
  accent5: { r: 99, g: 102, b: 241, a: 1 },
  accent6: { r: 220, g: 38, b: 38, a: 1 },
  hlink: { r: 29, g: 78, b: 216, a: 1 },
  folHlink: { r: 109, g: 40, b: 217, a: 1 },
};

const PRESET_COLORS: Record<string, string> = {
  black: '000000',
  white: 'FFFFFF',
  red: 'FF0000',
  green: '008000',
  blue: '0000FF',
  yellow: 'FFFF00',
  cyan: '00FFFF',
  magenta: 'FF00FF',
  gray: '808080',
  grey: '808080',
  dkGray: 'A9A9A9',
  ltGray: 'D3D3D3',
  silver: 'C0C0C0',
  maroon: '800000',
  olive: '808000',
  lime: '00FF00',
  aqua: '00FFFF',
  teal: '008080',
  navy: '000080',
  fuchsia: 'FF00FF',
  purple: '800080',
  orange: 'FFA500',
  darkBlue: '00008B',
  darkRed: '8B0000',
  darkGreen: '006400',
  darkSlateGray: '2F4F4F',
  slateGray: '708090',
  lightBlue: 'ADD8E6',
  lightGray: 'D3D3D3',
  lightSlateGray: '778899',
  cornflowerBlue: '6495ED',
  steelBlue: '4682B4',
  royalBlue: '4169E1',
  skyBlue: '87CEEB',
  gold: 'FFD700',
  coral: 'FF7F50',
  crimson: 'DC143C',
  indigo: '4B0082',
  ivory: 'FFFFF0',
  khaki: 'F0E68C',
  lavender: 'E6E6FA',
  linen: 'FAF0E6',
  mintCream: 'F5FFFA',
  mistyRose: 'FFE4E1',
  moccasin: 'FFE4B5',
  wheat: 'F5DEB3',
  whiteSmoke: 'F5F5F5',
  brown: 'A52A2A',
  chocolate: 'D2691E',
  salmon: 'FA8072',
  tan: 'D2B48C',
  turquoise: '40E0D0',
  violet: 'EE82EE',
};

const SCHEME_ALIAS: Record<string, string> = {
  tx1: 'dk1',
  tx2: 'dk2',
  bg1: 'lt1',
  bg2: 'lt2',
  phClr: 'accent1',
};

export function hexToRgba(hex: string, alpha = 1): RGBA {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) || 0;
  const g = parseInt(full.slice(2, 4), 16) || 0;
  const b = parseInt(full.slice(4, 6), 16) || 0;
  return { r, g, b, a: clamp(alpha, 0, 1) };
}

export function rgbaToCss(color: RGBA): string {
  const r = Math.round(clamp(color.r, 0, 255));
  const g = Math.round(clamp(color.g, 0, 255));
  const b = Math.round(clamp(color.b, 0, 255));
  const a = clamp(color.a, 0, 1);
  if (a >= 0.999) {
    return `rgb(${r}, ${g}, ${b})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
  const hue = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0,
    g = 0,
    b = 0;
  if (hue < 60) {
    r = c;
    g = x;
  } else if (hue < 120) {
    r = x;
    g = c;
  } else if (hue < 180) {
    g = c;
    b = x;
  } else if (hue < 240) {
    g = x;
    b = c;
  } else if (hue < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }
  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((b + m) * 255),
  };
}

function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (delta !== 0) {
    s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
    switch (max) {
      case rn:
        h = ((gn - bn) / delta + (gn < bn ? 6 : 0)) * 60;
        break;
      case gn:
        h = ((bn - rn) / delta + 2) * 60;
        break;
      case bn:
        h = ((rn - gn) / delta + 4) * 60;
        break;
    }
  }
  return { h, s, l };
}

function applyColorTransforms(base: RGBA, el: Element): RGBA {
  let { r, g, b, a } = base;
  const children = Array.from(el.children);
  for (const ch of children) {
    const valRaw = parseInt(ch.getAttribute('val') || '0', 10);
    const val = isNaN(valRaw) ? 0 : valRaw / 100000;
    switch (ch.localName) {
      case 'alpha':
        a = val;
        break;
      case 'alphaMod':
        a = clamp(a * val, 0, 1);
        break;
      case 'alphaOff':
        a = clamp(a + val, 0, 1);
        break;
      case 'tint':
        r = r + (255 - r) * (1 - val);
        g = g + (255 - g) * (1 - val);
        b = b + (255 - b) * (1 - val);
        break;
      case 'shade':
        r = r * val;
        g = g * val;
        b = b * val;
        break;
      case 'lumMod': {
        const hsl = rgbToHsl(r, g, b);
        const rgb = hslToRgb(hsl.h, hsl.s, clamp(hsl.l * val, 0, 1));
        r = rgb.r;
        g = rgb.g;
        b = rgb.b;
        break;
      }
      case 'lumOff': {
        const hsl = rgbToHsl(r, g, b);
        const rgb = hslToRgb(hsl.h, hsl.s, clamp(hsl.l + val, 0, 1));
        r = rgb.r;
        g = rgb.g;
        b = rgb.b;
        break;
      }
      case 'satMod': {
        const hsl = rgbToHsl(r, g, b);
        const rgb = hslToRgb(hsl.h, clamp(hsl.s * val, 0, 1), hsl.l);
        r = rgb.r;
        g = rgb.g;
        b = rgb.b;
        break;
      }
      case 'satOff': {
        const hsl = rgbToHsl(r, g, b);
        const rgb = hslToRgb(hsl.h, clamp(hsl.s + val, 0, 1), hsl.l);
        r = rgb.r;
        g = rgb.g;
        b = rgb.b;
        break;
      }
    }
  }
  return {
    r: clamp(Math.round(r), 0, 255),
    g: clamp(Math.round(g), 0, 255),
    b: clamp(Math.round(b), 0, 255),
    a: clamp(a, 0, 1),
  };
}

function getDirectChild(parent: Element, localName: string): Element | null {
  for (let i = 0; i < parent.children.length; i++) {
    if (parent.children[i].localName === localName) return parent.children[i];
  }
  return null;
}

export function resolveColorElement(
  parent: Element | null | undefined,
  theme: ThemeData,
  phColor?: RGBA
): RGBA | null {
  if (!parent) return null;

  const srgb = getDirectChild(parent, 'srgbClr');
  if (srgb) {
    const val = srgb.getAttribute('val') || '000000';
    return applyColorTransforms(hexToRgba(val), srgb);
  }

  const scheme = getDirectChild(parent, 'schemeClr');
  if (scheme) {
    const rawKey = scheme.getAttribute('val') || 'dk1';
    if (rawKey === 'phClr' && phColor) {
      return applyColorTransforms({ ...phColor }, scheme);
    }
    const key = SCHEME_ALIAS[rawKey] || rawKey;
    const base = theme.colors[key] || DEFAULT_THEME_COLORS[key] || DEFAULT_THEME_COLORS.dk1;
    return applyColorTransforms({ ...base }, scheme);
  }

  const sys = getDirectChild(parent, 'sysClr');
  if (sys) {
    const lastClr = sys.getAttribute('lastClr') || (sys.getAttribute('val') === 'window' ? 'FFFFFF' : '000000');
    return applyColorTransforms(hexToRgba(lastClr), sys);
  }

  const prst = getDirectChild(parent, 'prstClr');
  if (prst) {
    const val = prst.getAttribute('val') || 'black';
    const hex = PRESET_COLORS[val] || '000000';
    return applyColorTransforms(hexToRgba(hex), prst);
  }

  const hsl = getDirectChild(parent, 'hslClr');
  if (hsl) {
    const h = (parseInt(hsl.getAttribute('hue') || '0', 10) || 0) / 60000;
    const s = (parseInt(hsl.getAttribute('sat') || '0', 10) || 0) / 100000;
    const l = (parseInt(hsl.getAttribute('lum') || '0', 10) || 0) / 100000;
    const rgb = hslToRgb(h, s, l);
    return applyColorTransforms({ ...rgb, a: 1 }, hsl);
  }

  return null;
}

export function resolveFillStyle(
  container: Element | null | undefined,
  theme: ThemeData,
  mediaResolver?: (rId: string) => string | undefined,
  phColor?: RGBA
): FillStyle | null {
  if (!container) return null;

  if (getDirectChild(container, 'noFill')) {
    return { type: 'none' };
  }

  const solid = getDirectChild(container, 'solidFill');
  if (solid) {
    const color = resolveColorElement(solid, theme, phColor);
    if (color) return { type: 'solid', color };
  }

  const grad = getDirectChild(container, 'gradFill');
  if (grad) {
    const gsLst = getDirectChild(grad, 'gsLst');
    const stops: GradientStop[] = [];
    if (gsLst) {
      for (const gs of Array.from(gsLst.children)) {
        if (gs.localName !== 'gs') continue;
        const posRaw = parseInt(gs.getAttribute('pos') || '0', 10);
        const pos = clamp(isNaN(posRaw) ? 0 : posRaw / 100000, 0, 1);
        const color = resolveColorElement(gs, theme, phColor) || { r: 255, g: 255, b: 255, a: 1 };
        stops.push({ pos, color });
      }
    }
    stops.sort((a, b) => a.pos - b.pos);
    if (stops.length === 0) {
      return { type: 'none' };
    }
    const lin = getDirectChild(grad, 'lin');
    const path = getDirectChild(grad, 'path');
    const angleDeg = lin ? (parseInt(lin.getAttribute('ang') || '0', 10) || 0) / 60000 : 90;
    const kind = path && path.getAttribute('path') !== 'rect' ? 'radial' : path ? 'radial' : 'linear';
    return {
      type: 'gradient',
      gradient: { kind, angleDeg, stops },
    };
  }

  const blipFill = getDirectChild(container, 'blipFill');
  if (blipFill && mediaResolver) {
    const blip = getDirectChild(blipFill, 'blip');
    if (blip) {
      const rId =
        blip.getAttribute('r:embed') ||
        blip.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'embed') ||
        '';
      const url = rId ? mediaResolver(rId) : undefined;
      if (url) {
        let imageAlpha = 1;
        const alphaModFix = getDirectChild(blip, 'alphaModFix');
        if (alphaModFix) {
          const amt = parseInt(alphaModFix.getAttribute('amt') || '100000', 10);
          if (!isNaN(amt)) imageAlpha = clamp(amt / 100000, 0, 1);
        }
        const tile = !!getDirectChild(blipFill, 'tile');
        return {
          type: 'image',
          imageUrl: url,
          imageAlpha,
          stretch: !tile,
          tile,
        };
      }
    }
  }

  const pattFill = getDirectChild(container, 'pattFill');
  if (pattFill) {
    const fgClr = getDirectChild(pattFill, 'fgClr');
    const bgClr = getDirectChild(pattFill, 'bgClr');
    const color =
      resolveColorElement(fgClr, theme, phColor) ||
      resolveColorElement(bgClr, theme, phColor) ||
      DEFAULT_THEME_COLORS.lt2;
    return { type: 'solid', color };
  }

  return null;
}

export function getChildByLocalName(parent: Element | null | undefined, name: string): Element | null {
  if (!parent) return null;
  return getDirectChild(parent, name);
}

export function getChildrenByLocalName(parent: Element | null | undefined, name: string): Element[] {
  if (!parent) return [];
  const res: Element[] = [];
  for (let i = 0; i < parent.children.length; i++) {
    if (parent.children[i].localName === name) res.push(parent.children[i]);
  }
  return res;
}

export function findDescendant(parent: Element | null | undefined, name: string): Element | null {
  if (!parent) return null;
  const all = parent.getElementsByTagName('*');
  for (let i = 0; i < all.length; i++) {
    if (all[i].localName === name) return all[i];
  }
  return null;
}

export function findDescendants(parent: Element | null | undefined, name: string): Element[] {
  if (!parent) return [];
  const res: Element[] = [];
  const all = parent.getElementsByTagName('*');
  for (let i = 0; i < all.length; i++) {
    if (all[i].localName === name) res.push(all[i]);
  }
  return res;
}
