import JSZip from 'jszip';
import type {
  ChartElement,
  ChartSeries,
  CustomPath,
  FillStyle,
  GroupElement,
  ImageElement,
  Paragraph,
  ParsedPresentation,
  ParsedSlide,
  PathCommand,
  RGBA,
  ShadowStyle,
  ShapeElement,
  SlideElement,
  StrokeStyle,
  TableCell,
  TableElement,
  TextBody,
  TextRun,
  ThemeData,
  Transform,
} from '../types/converter';
import {
  DEFAULT_THEME_COLORS,
  findDescendant,
  findDescendants,
  getChildByLocalName,
  getChildrenByLocalName,
  hexToRgba,
  resolveColorElement,
  resolveFillStyle,
} from './colorResolver';
import { buildFontAudit, cleanFontFamily, registerEmbeddedFont } from './fontManager';

const EMU_PER_INCH = 914400;
const PX_PER_INCH = 96;
const EMU_PER_PX = EMU_PER_INCH / PX_PER_INCH; // 9525
const PT_PER_EMU = 72 / EMU_PER_INCH;

export type ParseLogFn = (level: 'info' | 'success' | 'warn' | 'error', stage: string, message: string, detail?: string) => void;

function emuToPx(val: string | number | null | undefined, fallback = 0): number {
  if (val === null || val === undefined || val === '') return fallback;
  const n = typeof val === 'number' ? val : parseFloat(val);
  if (isNaN(n)) return fallback;
  return n / EMU_PER_PX;
}

function emuToPt(val: string | number | null | undefined, fallback = 0): number {
  if (val === null || val === undefined || val === '') return fallback;
  const n = typeof val === 'number' ? val : parseFloat(val);
  if (isNaN(n)) return fallback;
  return n * PT_PER_EMU;
}

function parseXml(xmlText: string): Document {
  const parser = new DOMParser();
  return parser.parseFromString(xmlText, 'application/xml');
}

function resolveZipPath(basePath: string, target: string): string {
  if (target.startsWith('/')) return target.slice(1);
  const parts = basePath.split('/').slice(0, -1);
  const targetParts = target.split('/');
  for (const seg of targetParts) {
    if (seg === '.' || seg === '') continue;
    if (seg === '..') parts.pop();
    else parts.push(seg);
  }
  return parts.join('/');
}

function relsPathFor(partPath: string): string {
  const idx = partPath.lastIndexOf('/');
  if (idx === -1) return `_rels/${partPath}.rels`;
  const dir = partPath.slice(0, idx);
  const file = partPath.slice(idx + 1);
  return `${dir}/_rels/${file}.rels`;
}

async function readRels(zip: JSZip, partPath: string): Promise<Map<string, { target: string; type: string }>> {
  const map = new Map<string, { target: string; type: string }>();
  const rPath = relsPathFor(partPath);
  const file = zip.file(rPath);
  if (!file) return map;
  const xml = await file.async('text');
  const doc = parseXml(xml);
  const rels = doc.getElementsByTagName('Relationship');
  for (let i = 0; i < rels.length; i++) {
    const el = rels[i];
    const id = el.getAttribute('Id') || '';
    const target = el.getAttribute('Target') || '';
    const type = el.getAttribute('Type') || '';
    if (id && target) {
      map.set(id, {
        target: target.startsWith('http') ? target : resolveZipPath(partPath, target),
        type,
      });
    }
  }
  return map;
}

async function readXmlPart(zip: JSZip, path: string): Promise<Document | null> {
  const file = zip.file(path);
  if (!file) return null;
  const text = await file.async('text');
  return parseXml(text);
}

function parseTheme(doc: Document | null): ThemeData {
  const colors: Record<string, RGBA> = { ...DEFAULT_THEME_COLORS };
  let majorFont = 'Plus Jakarta Sans';
  let minorFont = 'DM Sans';
  let name = 'Default Office Theme';

  if (!doc) {
    return { name, colors, majorFont, minorFont };
  }

  const themeEl = findDescendant(doc.documentElement, 'theme') || doc.documentElement;
  name = themeEl.getAttribute('name') || name;

  const clrScheme = findDescendant(doc.documentElement, 'clrScheme');
  if (clrScheme) {
    for (const ch of Array.from(clrScheme.children)) {
      const key = ch.localName;
      const tmpTheme: ThemeData = { name, colors, majorFont, minorFont };
      const c = resolveColorElement(ch, tmpTheme);
      if (c) colors[key] = c;
    }
  }

  const fontScheme = findDescendant(doc.documentElement, 'fontScheme');
  if (fontScheme) {
    const major = getChildByLocalName(fontScheme, 'majorFont');
    const minor = getChildByLocalName(fontScheme, 'minorFont');
    const majorLatin = getChildByLocalName(major, 'latin');
    const minorLatin = getChildByLocalName(minor, 'latin');
    if (majorLatin?.getAttribute('typeface')) {
      majorFont = cleanFontFamily(majorLatin.getAttribute('typeface'));
    }
    if (minorLatin?.getAttribute('typeface')) {
      minorFont = cleanFontFamily(minorLatin.getAttribute('typeface'));
    }
  }

  return { name, colors, majorFont, minorFont };
}

function resolveFontName(raw: string | null | undefined, theme: ThemeData, fallback?: string): string {
  if (!raw) return fallback || theme.minorFont;
  if (raw === '+mj-lt' || raw === '+mj-ea' || raw === '+mj-cs') return theme.majorFont;
  if (raw === '+mn-lt' || raw === '+mn-ea' || raw === '+mn-cs') return theme.minorFont;
  return cleanFontFamily(raw);
}

function parseTransform(xfrm: Element | null | undefined): Transform | null {
  if (!xfrm) return null;
  const off = getChildByLocalName(xfrm, 'off');
  const ext = getChildByLocalName(xfrm, 'ext');
  if (!off || !ext) return null;

  const x = emuToPx(off.getAttribute('x'));
  const y = emuToPx(off.getAttribute('y'));
  const w = Math.max(0, emuToPx(ext.getAttribute('cx')));
  const h = Math.max(0, emuToPx(ext.getAttribute('cy')));
  const rotRaw = parseInt(xfrm.getAttribute('rot') || '0', 10);
  const rotDeg = isNaN(rotRaw) ? 0 : rotRaw / 60000;
  const flipH = xfrm.getAttribute('flipH') === '1' || xfrm.getAttribute('flipH') === 'true';
  const flipV = xfrm.getAttribute('flipV') === '1' || xfrm.getAttribute('flipV') === 'true';

  return { x, y, w, h, rotDeg, flipH, flipV };
}

function parseStroke(ln: Element | null | undefined, theme: ThemeData, phColor?: RGBA): StrokeStyle | undefined {
  if (!ln) return undefined;
  if (getChildByLocalName(ln, 'noFill')) return undefined;

  const fill = resolveFillStyle(ln, theme, undefined, phColor);
  if (!fill || fill.type === 'none') return undefined;

  const wAttr = ln.getAttribute('w');
  const widthPt = wAttr ? Math.max(0.25, emuToPt(wAttr, 0.75)) : 0.75;

  let dash: StrokeStyle['dash'] = 'solid';
  const prstDash = getChildByLocalName(ln, 'prstDash');
  if (prstDash) {
    const val = prstDash.getAttribute('val') || 'solid';
    if (val === 'dash' || val === 'lgDash') dash = 'dash';
    else if (val === 'dot') dash = 'dot';
    else if (val === 'dashDot' || val === 'lgDashDot' || val === 'lgDashDotDot') dash = 'dashDot';
    else if (val === 'sysDash') dash = 'sysDash';
    else if (val === 'sysDot') dash = 'sysDot';
  }

  const headEnd = getChildByLocalName(ln, 'headEnd');
  const tailEnd = getChildByLocalName(ln, 'tailEnd');
  const headArrow = !!headEnd && headEnd.getAttribute('type') !== 'none' && !!headEnd.getAttribute('type');
  const tailArrow = !!tailEnd && tailEnd.getAttribute('type') !== 'none' && !!tailEnd.getAttribute('type');

  const capAttr = ln.getAttribute('cap');
  const cap: StrokeStyle['cap'] = capAttr === 'rnd' ? 'round' : capAttr === 'sq' ? 'square' : 'butt';

  return {
    widthPt,
    fill,
    dash,
    headArrow,
    tailArrow,
    cap,
    join: getChildByLocalName(ln, 'bevel') ? 'bevel' : getChildByLocalName(ln, 'miter') ? 'miter' : 'round',
  };
}

function parseShadow(effectLst: Element | null | undefined, theme: ThemeData): ShadowStyle | undefined {
  if (!effectLst) return undefined;
  const outerShdw = getChildByLocalName(effectLst, 'outerShdw');
  if (!outerShdw) return undefined;
  const color = resolveColorElement(outerShdw, theme) || { r: 15, g: 23, b: 42, a: 0.25 };
  const blurPt = emuToPt(outerShdw.getAttribute('blurRad'), 4);
  const distPt = emuToPt(outerShdw.getAttribute('dist'), 3);
  const dirDeg = (parseInt(outerShdw.getAttribute('dir') || '0', 10) || 0) / 60000;
  const rad = (dirDeg * Math.PI) / 180;
  return {
    color,
    blurPt,
    offsetXPt: Math.cos(rad) * distPt,
    offsetYPt: Math.sin(rad) * distPt,
  };
}

function parseStyleRefFill(styleEl: Element | null | undefined, theme: ThemeData): { fill?: FillStyle; stroke?: StrokeStyle; fontColor?: RGBA; phColor?: RGBA } {
  if (!styleEl) return {};
  const result: { fill?: FillStyle; stroke?: StrokeStyle; fontColor?: RGBA; phColor?: RGBA } = {};

  const fillRef = getChildByLocalName(styleEl, 'fillRef');
  if (fillRef) {
    const idx = parseInt(fillRef.getAttribute('idx') || '0', 10);
    const col = resolveColorElement(fillRef, theme);
    if (col) result.phColor = col;
    if (idx > 0 && col) {
      result.fill = { type: 'solid', color: col };
    }
  }

  const lnRef = getChildByLocalName(styleEl, 'lnRef');
  if (lnRef) {
    const idx = parseInt(lnRef.getAttribute('idx') || '0', 10);
    const col = resolveColorElement(lnRef, theme);
    if (idx > 0 && col) {
      result.stroke = {
        widthPt: idx >= 2 ? 1.5 : 0.75,
        fill: { type: 'solid', color: col },
        dash: 'solid',
      };
    }
  }

  const fontRef = getChildByLocalName(styleEl, 'fontRef');
  if (fontRef) {
    const col = resolveColorElement(fontRef, theme);
    if (col) result.fontColor = col;
  }

  return result;
}

interface TextDefaults {
  fontFamily: string;
  fontSizePt: number;
  color: RGBA;
  bold?: boolean;
  align?: Paragraph['align'];
  bulletChar?: string;
}

function extractLevelDefaults(lstStyle: Element | null | undefined, level: number, theme: ThemeData): Partial<TextDefaults> {
  if (!lstStyle) return {};
  const lvlName = `lvl${level + 1}pPr`;
  const lvl = getChildByLocalName(lstStyle, lvlName) || getChildByLocalName(lstStyle, 'defPPr');
  if (!lvl) return {};
  const out: Partial<TextDefaults> = {};

  const algn = lvl.getAttribute('algn');
  if (algn === 'ctr') out.align = 'center';
  else if (algn === 'r') out.align = 'right';
  else if (algn === 'just') out.align = 'justify';
  else if (algn === 'l') out.align = 'left';

  const buChar = getChildByLocalName(lvl, 'buChar');
  if (buChar?.getAttribute('char')) out.bulletChar = buChar.getAttribute('char') || undefined;
  if (getChildByLocalName(lvl, 'buNone')) out.bulletChar = undefined;

  const defRPr = getChildByLocalName(lvl, 'defRPr');
  if (defRPr) {
    const sz = parseInt(defRPr.getAttribute('sz') || '0', 10);
    if (sz > 0) out.fontSizePt = sz / 100;
    if (defRPr.getAttribute('b') === '1' || defRPr.getAttribute('b') === 'true') out.bold = true;
    const fill = resolveFillStyle(defRPr, theme);
    if (fill?.type === 'solid' && fill.color) out.color = fill.color;
    const latin = getChildByLocalName(defRPr, 'latin');
    if (latin?.getAttribute('typeface')) {
      out.fontFamily = resolveFontName(latin.getAttribute('typeface'), theme);
    }
  }
  return out;
}

function parseTextBody(
  txBody: Element | null | undefined,
  theme: ThemeData,
  fallbackDefaults: TextDefaults,
  fontUsage: Map<string, { count: number; variants: Set<string> }>,
  inheritedLstStyle?: Element | null
): TextBody | undefined {
  if (!txBody) return undefined;

  const bodyPr = getChildByLocalName(txBody, 'bodyPr');
  const anchorRaw = bodyPr?.getAttribute('anchor') || 't';
  const anchor: TextBody['anchor'] = anchorRaw === 'ctr' ? 'middle' : anchorRaw === 'b' ? 'bottom' : 'top';
  const marginLeftPx = emuToPx(bodyPr?.getAttribute('lIns'), 9.6);
  const marginRightPx = emuToPx(bodyPr?.getAttribute('rIns'), 9.6);
  const marginTopPx = emuToPx(bodyPr?.getAttribute('tIns'), 4.8);
  const marginBottomPx = emuToPx(bodyPr?.getAttribute('bIns'), 4.8);
  const wrap = bodyPr?.getAttribute('wrap') !== 'none';

  let autoFit: TextBody['autoFit'] = 'none';
  let fontScale = 1;
  let lnSpcReduction = 0;
  const normAuto = getChildByLocalName(bodyPr, 'normAutofit');
  if (normAuto) {
    autoFit = 'normal';
    const fsAttr = parseInt(normAuto.getAttribute('fontScale') || '100000', 10);
    if (!isNaN(fsAttr) && fsAttr > 0) fontScale = fsAttr / 100000;
    const lrAttr = parseInt(normAuto.getAttribute('lnSpcReduction') || '0', 10);
    if (!isNaN(lrAttr) && lrAttr > 0) lnSpcReduction = lrAttr / 100000;
  } else if (getChildByLocalName(bodyPr, 'spAutoFit')) {
    autoFit = 'shape';
  }

  const localLstStyle = getChildByLocalName(txBody, 'lstStyle');
  const paragraphs: Paragraph[] = [];
  const pNodes = getChildrenByLocalName(txBody, 'p');

  for (const pEl of pNodes) {
    const pPr = getChildByLocalName(pEl, 'pPr');
    const level = Math.max(0, Math.min(8, parseInt(pPr?.getAttribute('lvl') || '0', 10) || 0));

    const inhDef = extractLevelDefaults(inheritedLstStyle, level, theme);
    const locDef = extractLevelDefaults(localLstStyle, level, theme);
    const mergedDef: TextDefaults = {
      fontFamily: locDef.fontFamily || inhDef.fontFamily || fallbackDefaults.fontFamily,
      fontSizePt: locDef.fontSizePt || inhDef.fontSizePt || fallbackDefaults.fontSizePt,
      color: locDef.color || inhDef.color || fallbackDefaults.color,
      bold: locDef.bold ?? inhDef.bold ?? fallbackDefaults.bold,
      align: locDef.align || inhDef.align || fallbackDefaults.align || 'left',
      bulletChar: locDef.bulletChar ?? inhDef.bulletChar,
    };

    let align: Paragraph['align'] = mergedDef.align || 'left';
    const algn = pPr?.getAttribute('algn');
    if (algn === 'ctr') align = 'center';
    else if (algn === 'r') align = 'right';
    else if (algn === 'just' || algn === 'justLow') align = 'justify';
    else if (algn === 'l') align = 'left';

    const marginLeftPxP = pPr?.getAttribute('marL') ? emuToPx(pPr.getAttribute('marL')) : level * 22;
    const indentPx = pPr?.getAttribute('indent') ? emuToPx(pPr.getAttribute('indent')) : 0;

    let lineSpacingMult = 1.18;
    let lineSpacingPt: number | undefined;
    const lnSpc = getChildByLocalName(pPr, 'lnSpc');
    if (lnSpc) {
      const spcPct = getChildByLocalName(lnSpc, 'spcPct');
      const spcPts = getChildByLocalName(lnSpc, 'spcPts');
      if (spcPct) {
        const val = parseInt(spcPct.getAttribute('val') || '115000', 10);
        if (!isNaN(val) && val > 0) lineSpacingMult = val / 100000;
      } else if (spcPts) {
        const val = parseInt(spcPts.getAttribute('val') || '0', 10);
        if (!isNaN(val) && val > 0) lineSpacingPt = val / 100;
      }
    }

    let spaceBeforePt = 0;
    const spcBef = getChildByLocalName(pPr, 'spcBef');
    if (spcBef) {
      const pts = getChildByLocalName(spcBef, 'spcPts');
      const pct = getChildByLocalName(spcBef, 'spcPct');
      if (pts) spaceBeforePt = (parseInt(pts.getAttribute('val') || '0', 10) || 0) / 100;
      else if (pct) spaceBeforePt = ((parseInt(pct.getAttribute('val') || '0', 10) || 0) / 100000) * mergedDef.fontSizePt;
    }

    let spaceAfterPt = 0;
    const spcAft = getChildByLocalName(pPr, 'spcAft');
    if (spcAft) {
      const pts = getChildByLocalName(spcAft, 'spcPts');
      const pct = getChildByLocalName(spcAft, 'spcPct');
      if (pts) spaceAfterPt = (parseInt(pts.getAttribute('val') || '0', 10) || 0) / 100;
      else if (pct) spaceAfterPt = ((parseInt(pct.getAttribute('val') || '0', 10) || 0) / 100000) * mergedDef.fontSizePt;
    }

    // Bullet parsing
    let bulletChar: string | undefined;
    let bulletAutoNum = false;
    let bulletAutoNumStart = 1;
    let bulletColor: RGBA | undefined;
    let bulletSizePct = 100;
    let bulletFont: string | undefined;

    if (pPr) {
      if (getChildByLocalName(pPr, 'buNone')) {
        bulletChar = undefined;
      } else {
        const buChar = getChildByLocalName(pPr, 'buChar');
        const buAuto = getChildByLocalName(pPr, 'buAutoNum');
        if (buChar?.getAttribute('char')) {
          bulletChar = buChar.getAttribute('char') || '•';
        } else if (buAuto) {
          bulletAutoNum = true;
          bulletAutoNumStart = parseInt(buAuto.getAttribute('startAt') || '1', 10) || 1;
        } else if (mergedDef.bulletChar) {
          bulletChar = mergedDef.bulletChar;
        }
        const buClr = getChildByLocalName(pPr, 'buClr');
        if (buClr) bulletColor = resolveColorElement(buClr, theme) || undefined;
        const buSzPct = getChildByLocalName(pPr, 'buSzPct');
        if (buSzPct) {
          const val = parseInt(buSzPct.getAttribute('val') || '100000', 10);
          if (!isNaN(val)) bulletSizePct = val / 1000;
        }
        const buFont = getChildByLocalName(pPr, 'buFont');
        if (buFont?.getAttribute('typeface')) {
          bulletFont = cleanFontFamily(buFont.getAttribute('typeface'));
        }
      }
    }

    const pDefRPr = getChildByLocalName(pPr, 'defRPr');
    const runs: TextRun[] = [];

    for (const ch of Array.from(pEl.children)) {
      if (ch.localName === 'r' || ch.localName === 'fld') {
        const rPr = getChildByLocalName(ch, 'rPr') || pDefRPr;
        const tEl = getChildByLocalName(ch, 't');
        const text = tEl?.textContent || '';
        if (!text) continue;

        const szRaw = rPr?.getAttribute('sz') || pDefRPr?.getAttribute('sz');
        const fontSizePt = szRaw ? Math.max(4, parseInt(szRaw, 10) / 100) : mergedDef.fontSizePt;

        const latin = getChildByLocalName(rPr, 'latin') || getChildByLocalName(pDefRPr, 'latin');
        const cs = getChildByLocalName(rPr, 'cs');
        const ea = getChildByLocalName(rPr, 'ea');
        const fontTypeface = latin?.getAttribute('typeface') || ea?.getAttribute('typeface') || cs?.getAttribute('typeface');
        const fontFamily = resolveFontName(fontTypeface, theme, mergedDef.fontFamily);

        const boldAttr = rPr?.getAttribute('b') ?? pDefRPr?.getAttribute('b');
        const bold = boldAttr !== undefined && boldAttr !== null ? boldAttr === '1' || boldAttr === 'true' : !!mergedDef.bold;
        const italicAttr = rPr?.getAttribute('i') ?? pDefRPr?.getAttribute('i');
        const italic = italicAttr === '1' || italicAttr === 'true';
        const uAttr = rPr?.getAttribute('u');
        const underline = !!uAttr && uAttr !== 'none';
        const strikeAttr = rPr?.getAttribute('strike');
        const strikethrough = !!strikeAttr && strikeAttr !== 'noStrike';
        const baselineRaw = parseInt(rPr?.getAttribute('baseline') || '0', 10);
        const baseline = isNaN(baselineRaw) ? 0 : baselineRaw;
        const spcRaw = parseInt(rPr?.getAttribute('spc') || '0', 10);
        const letterSpacingPt = isNaN(spcRaw) ? 0 : spcRaw / 100;

        let color: RGBA = mergedDef.color;
        const rFill = resolveFillStyle(rPr, theme);
        if (rFill?.type === 'solid' && rFill.color) {
          color = rFill.color;
        } else if (rFill?.type === 'gradient' && rFill.gradient?.stops.length) {
          color = rFill.gradient.stops[0].color;
        } else {
          const pFill = resolveFillStyle(pDefRPr, theme);
          if (pFill?.type === 'solid' && pFill.color) color = pFill.color;
        }

        let highlight: RGBA | undefined;
        const hlEl = getChildByLocalName(rPr, 'highlight');
        if (hlEl) highlight = resolveColorElement(hlEl, theme) || undefined;

        // Track font usage for audit
        if (!fontUsage.has(fontFamily)) {
          fontUsage.set(fontFamily, { count: 0, variants: new Set() });
        }
        const entry = fontUsage.get(fontFamily)!;
        entry.count += 1;
        entry.variants.add(bold && italic ? 'Bold Italic' : bold ? 'Bold' : italic ? 'Italic' : 'Regular');

        runs.push({
          text,
          fontFamily,
          fontSizePt,
          bold,
          italic,
          underline,
          strikethrough,
          baseline,
          color,
          highlight,
          letterSpacingPt,
        });
      } else if (ch.localName === 'br') {
        runs.push({
          text: '\n',
          fontFamily: mergedDef.fontFamily,
          fontSizePt: mergedDef.fontSizePt,
          bold: false,
          italic: false,
          underline: false,
          strikethrough: false,
          baseline: 0,
          color: mergedDef.color,
          letterSpacingPt: 0,
          isLineBreak: true,
        });
      }
    }

    paragraphs.push({
      runs,
      align,
      level,
      marginLeftPx: marginLeftPxP,
      indentPx,
      lineSpacingMult,
      lineSpacingPt,
      spaceBeforePt,
      spaceAfterPt,
      bulletChar,
      bulletAutoNum,
      bulletAutoNumStart,
      bulletColor,
      bulletSizePct,
      bulletFont,
      defaultRunStyle: {
        fontFamily: mergedDef.fontFamily,
        fontSizePt: mergedDef.fontSizePt,
        color: mergedDef.color,
      },
    });
  }

  return {
    paragraphs,
    anchor,
    marginLeftPx,
    marginRightPx,
    marginTopPx,
    marginBottomPx,
    wrap,
    autoFit,
    fontScale,
    lnSpcReduction,
    vert: bodyPr?.getAttribute('vert') === 'vert' ? 'vert' : bodyPr?.getAttribute('vert') === 'vert270' ? 'vert270' : 'horz',
  };
}

function parseCustomGeom(custGeom: Element | null | undefined): CustomPath[] | undefined {
  if (!custGeom) return undefined;
  const pathLst = getChildByLocalName(custGeom, 'pathLst');
  if (!pathLst) return undefined;
  const paths: CustomPath[] = [];

  for (const pathEl of getChildrenByLocalName(pathLst, 'path')) {
    const w = parseFloat(pathEl.getAttribute('w') || '100000') || 100000;
    const h = parseFloat(pathEl.getAttribute('h') || '100000') || 100000;
    const fillAttr = pathEl.getAttribute('fill');
    const strokeAttr = pathEl.getAttribute('stroke');
    const commands: PathCommand[] = [];

    for (const cmd of Array.from(pathEl.children)) {
      if (cmd.localName === 'moveTo') {
        const pt = getChildByLocalName(cmd, 'pt');
        if (pt) commands.push({ type: 'M', x: parseFloat(pt.getAttribute('x') || '0'), y: parseFloat(pt.getAttribute('y') || '0') });
      } else if (cmd.localName === 'lnTo') {
        const pt = getChildByLocalName(cmd, 'pt');
        if (pt) commands.push({ type: 'L', x: parseFloat(pt.getAttribute('x') || '0'), y: parseFloat(pt.getAttribute('y') || '0') });
      } else if (cmd.localName === 'cubicBezTo') {
        const pts = getChildrenByLocalName(cmd, 'pt');
        if (pts.length >= 3) {
          commands.push({
            type: 'C',
            x1: parseFloat(pts[0].getAttribute('x') || '0'),
            y1: parseFloat(pts[0].getAttribute('y') || '0'),
            x2: parseFloat(pts[1].getAttribute('x') || '0'),
            y2: parseFloat(pts[1].getAttribute('y') || '0'),
            x: parseFloat(pts[2].getAttribute('x') || '0'),
            y: parseFloat(pts[2].getAttribute('y') || '0'),
          });
        }
      } else if (cmd.localName === 'quadBezTo') {
        const pts = getChildrenByLocalName(cmd, 'pt');
        if (pts.length >= 2) {
          commands.push({
            type: 'Q',
            x1: parseFloat(pts[0].getAttribute('x') || '0'),
            y1: parseFloat(pts[0].getAttribute('y') || '0'),
            x: parseFloat(pts[1].getAttribute('x') || '0'),
            y: parseFloat(pts[1].getAttribute('y') || '0'),
          });
        }
      } else if (cmd.localName === 'close') {
        commands.push({ type: 'Z' });
      }
    }
    if (commands.length) {
      paths.push({
        w,
        h,
        commands,
        fill: fillAttr !== 'none',
        stroke: strokeAttr !== '0' && strokeAttr !== 'false',
      });
    }
  }
  return paths.length ? paths : undefined;
}

interface PlaceholderInfo {
  transform?: Transform;
  lstStyle?: Element | null;
}

function collectPlaceholders(spTree: Element | null | undefined): Map<string, PlaceholderInfo> {
  const map = new Map<string, PlaceholderInfo>();
  if (!spTree) return map;
  for (const sp of getChildrenByLocalName(spTree, 'sp')) {
    const nvSpPr = getChildByLocalName(sp, 'nvSpPr');
    const nvPr = getChildByLocalName(nvSpPr, 'nvPr');
    const ph = getChildByLocalName(nvPr, 'ph');
    if (!ph) continue;
    const type = ph.getAttribute('type') || 'body';
    const idx = ph.getAttribute('idx') || '';
    const spPr = getChildByLocalName(sp, 'spPr');
    const xfrm = getChildByLocalName(spPr, 'xfrm');
    const txBody = getChildByLocalName(sp, 'txBody');
    const info: PlaceholderInfo = {
      transform: parseTransform(xfrm) || undefined,
      lstStyle: getChildByLocalName(txBody, 'lstStyle'),
    };
    map.set(`${type}:${idx}`, info);
    if (!map.has(type)) map.set(type, info);
  }
  return map;
}

function resolveBackground(
  doc: Document | null,
  theme: ThemeData,
  mediaResolver: (rId: string) => string | undefined
): FillStyle | null {
  if (!doc) return null;
  const cSld = findDescendant(doc.documentElement, 'cSld');
  const bg = getChildByLocalName(cSld, 'bg');
  if (!bg) return null;

  const bgPr = getChildByLocalName(bg, 'bgPr');
  if (bgPr) {
    return resolveFillStyle(bgPr, theme, mediaResolver);
  }

  const bgRef = getChildByLocalName(bg, 'bgRef');
  if (bgRef) {
    const color = resolveColorElement(bgRef, theme);
    if (color) return { type: 'solid', color };
  }
  return null;
}

async function parseChartXml(
  zip: JSZip,
  chartPath: string,
  transform: Transform,
  id: string,
  theme: ThemeData,
  fontUsage: Map<string, { count: number; variants: Set<string> }>
): Promise<ChartElement | null> {
  const doc = await readXmlPart(zip, chartPath);
  if (!doc) return null;

  const chartSpace = doc.documentElement;
  const plotArea = findDescendant(chartSpace, 'plotArea');
  if (!plotArea) return null;

  let chartType: ChartElement['chartType'] = 'column';
  let typeNode: Element | null = null;

  const barChart = findDescendant(plotArea, 'barChart');
  const lineChart = findDescendant(plotArea, 'lineChart');
  const pieChart = findDescendant(plotArea, 'pieChart');
  const doughnutChart = findDescendant(plotArea, 'doughnutChart');
  const areaChart = findDescendant(plotArea, 'areaChart');

  if (barChart) {
    typeNode = barChart;
    const barDir = getChildByLocalName(barChart, 'barDir');
    chartType = barDir?.getAttribute('val') === 'bar' ? 'bar' : 'column';
  } else if (lineChart) {
    typeNode = lineChart;
    chartType = 'line';
  } else if (pieChart) {
    typeNode = pieChart;
    chartType = 'pie';
  } else if (doughnutChart) {
    typeNode = doughnutChart;
    chartType = 'doughnut';
  } else if (areaChart) {
    typeNode = areaChart;
    chartType = 'area';
  }

  if (!typeNode) return null;

  const titleNode = getChildByLocalName(findDescendant(chartSpace, 'chart'), 'title');
  const titleText = titleNode
    ? findDescendants(titleNode, 't')
        .map((t) => t.textContent || '')
        .join('')
        .trim()
    : undefined;

  const paletteKeys = ['accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6'];
  const seriesNodes = getChildrenByLocalName(typeNode, 'ser');
  const categories: string[] = [];
  const series: ChartSeries[] = [];

  for (let i = 0; i < seriesNodes.length; i++) {
    const ser = seriesNodes[i];
    const tx = getChildByLocalName(ser, 'tx');
    const name =
      findDescendant(tx, 'v')?.textContent?.trim() ||
      findDescendant(tx, 't')?.textContent?.trim() ||
      `Series ${i + 1}`;

    if (categories.length === 0) {
      const cat = getChildByLocalName(ser, 'cat');
      const pts = findDescendants(cat, 'pt');
      pts.sort((a, b) => parseInt(a.getAttribute('idx') || '0', 10) - parseInt(b.getAttribute('idx') || '0', 10));
      for (const pt of pts) {
        categories.push(getChildByLocalName(pt, 'v')?.textContent || '');
      }
    }

    const valNode = getChildByLocalName(ser, 'val');
    const valPts = findDescendants(valNode, 'pt');
    valPts.sort((a, b) => parseInt(a.getAttribute('idx') || '0', 10) - parseInt(b.getAttribute('idx') || '0', 10));
    const values = valPts.map((pt) => parseFloat(getChildByLocalName(pt, 'v')?.textContent || '0') || 0);

    const spPr = getChildByLocalName(ser, 'spPr');
    const serFill = resolveFillStyle(spPr, theme);
    const defaultCol = theme.colors[paletteKeys[i % paletteKeys.length]] || DEFAULT_THEME_COLORS.accent1;
    const color = serFill?.type === 'solid' && serFill.color ? serFill.color : defaultCol;

    series.push({ name, values, color });
  }

  const maxLen = Math.max(categories.length, ...series.map((s) => s.values.length), 0);
  while (categories.length < maxLen) {
    categories.push(`${categories.length + 1}`);
  }

  const legend = findDescendant(chartSpace, 'legend');
  const showLegend = !!legend;
  const legendPosAttr = getChildByLocalName(legend, 'legendPos')?.getAttribute('val');
  const legendPos: ChartElement['legendPos'] =
    legendPosAttr === 't' || legendPosAttr === 'l' || legendPosAttr === 'r' ? legendPosAttr : 'b';

  const dLbls = getChildByLocalName(typeNode, 'dLbls');
  const showDataLabels =
    getChildByLocalName(dLbls, 'showVal')?.getAttribute('val') === '1' ||
    getChildByLocalName(dLbls, 'showPercent')?.getAttribute('val') === '1';

  const spPr = getChildByLocalName(chartSpace, 'spPr');
  const fill = resolveFillStyle(spPr, theme) || { type: 'none' };
  const stroke = parseStroke(getChildByLocalName(spPr, 'ln'), theme);
  const fontFamily = theme.minorFont;

  if (!fontUsage.has(fontFamily)) {
    fontUsage.set(fontFamily, { count: 0, variants: new Set(['Regular']) });
  }
  fontUsage.get(fontFamily)!.count += 1;

  return {
    kind: 'chart',
    id,
    transform,
    chartType,
    title: titleText,
    categories,
    series,
    showLegend,
    showDataLabels,
    legendPos,
    fill,
    stroke,
    textColor: theme.colors.dk1 || hexToRgba('0F172A'),
    gridColor: { r: 148, g: 163, b: 184, a: 0.35 },
    fontFamily,
  };
}

export async function parsePptxFile(
  file: File,
  onProgress: (pct: number, stage: string) => void,
  log: ParseLogFn
): Promise<ParsedPresentation> {
  const objectUrls: string[] = [];
  const fontUsage = new Map<string, { count: number; variants: Set<string> }>();
  const embeddedFontNames: string[] = [];
  let mediaCount = 0;

  onProgress(4, 'Opening archive');
  log('info', 'ARCHIVE', `Opening ${file.name}`, `${(file.size / 1024).toFixed(1)} KB`);

  const arrayBuffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(arrayBuffer);

  // Verify basic PPTX structure
  const presDoc = await readXmlPart(zip, 'ppt/presentation.xml');
  if (!presDoc) {
    throw new Error('Invalid PowerPoint file: missing ppt/presentation.xml');
  }

  // Document metadata
  let title = file.name.replace(/\.pptx$/i, '');
  let author = '';
  const coreDoc = await readXmlPart(zip, 'docProps/core.xml');
  if (coreDoc) {
    const t = findDescendant(coreDoc.documentElement, 'title')?.textContent?.trim();
    const c = findDescendant(coreDoc.documentElement, 'creator')?.textContent?.trim();
    if (t) title = t;
    if (c) author = c;
  }

  // Slide size
  const sldSz = findDescendant(presDoc.documentElement, 'sldSz');
  const cx = parseInt(sldSz?.getAttribute('cx') || '12192000', 10) || 12192000; // default 16:9 (13.333in)
  const cy = parseInt(sldSz?.getAttribute('cy') || '6858000', 10) || 6858000; // 7.5in
  const widthInches = cx / EMU_PER_INCH;
  const heightInches = cy / EMU_PER_INCH;
  const widthPx = widthInches * PX_PER_INCH;
  const heightPx = heightInches * PX_PER_INCH;

  log(
    'info',
    'METADATA',
    `Slide dimensions ${widthInches.toFixed(2)}" × ${heightInches.toFixed(2)}"`,
    `${Math.round(widthPx)} × ${Math.round(heightPx)} px base canvas${author ? ` · Author: ${author}` : ''}`
  );

  // Read presentation rels
  const presRels = await readRels(zip, 'ppt/presentation.xml');

  // Parse theme
  let themePath = 'ppt/theme/theme1.xml';
  for (const [, rel] of presRels) {
    if (rel.type.includes('/theme')) {
      themePath = rel.target;
      break;
    }
  }
  const themeDoc = await readXmlPart(zip, themePath);
  const theme = parseTheme(themeDoc);
  log('info', 'THEME', `Loaded theme "${theme.name}"`, `Major font: ${theme.majorFont} · Minor font: ${theme.minorFont}`);

  // Extract & register embedded fonts (ODTTF / TTF / OTF / WOFF)
  onProgress(12, 'Extracting embedded fonts');
  const embeddedFontLst = findDescendant(presDoc.documentElement, 'embeddedFontLst');
  if (embeddedFontLst) {
    const embeddedEntries = getChildrenByLocalName(embeddedFontLst, 'embeddedFont');
    for (const entry of embeddedEntries) {
      const fontEl = getChildByLocalName(entry, 'font');
      const typeface = cleanFontFamily(fontEl?.getAttribute('typeface'));
      const variants: Array<{ tag: string; weight: string; style: string }> = [
        { tag: 'regular', weight: '400', style: 'normal' },
        { tag: 'bold', weight: '700', style: 'normal' },
        { tag: 'italic', weight: '400', style: 'italic' },
        { tag: 'boldItalic', weight: '700', style: 'italic' },
      ];
      for (const v of variants) {
        const refEl = getChildByLocalName(entry, v.tag);
        if (!refEl) continue;
        const rId =
          refEl.getAttribute('r:id') ||
          refEl.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') ||
          '';
        const rel = presRels.get(rId);
        if (!rel) continue;
        const fontFile = zip.file(rel.target);
        if (!fontFile) continue;
        const buf = await fontFile.async('arraybuffer');
        const ok = await registerEmbeddedFont(typeface, buf, {
          weight: v.weight,
          style: v.style,
          guidHint: rel.target,
        });
        if (ok) {
          if (!embeddedFontNames.includes(typeface)) embeddedFontNames.push(typeface);
          log('success', 'FONT', `Loaded embedded font "${typeface}" (${v.tag})`, rel.target);
        } else {
          log('warn', 'FONT', `Could not decode embedded font "${typeface}" (${v.tag})`, rel.target);
        }
      }
    }
  }

  // Also check any plain font files in ppt/fonts/
  for (const path of Object.keys(zip.files)) {
    if (/^ppt\/fonts\/.+\.(ttf|otf|woff2?)$/i.test(path)) {
      const fName = path.split('/').pop() || '';
      const baseName = fName.replace(/\.(ttf|otf|woff2?)$/i, '').replace(/[-_].*$/, '');
      if (baseName && !embeddedFontNames.includes(baseName)) {
        const buf = await zip.file(path)!.async('arraybuffer');
        const ok = await registerEmbeddedFont(baseName, buf, { guidHint: fName });
        if (ok) {
          embeddedFontNames.push(baseName);
          log('success', 'FONT', `Loaded bundled font "${baseName}"`, path);
        }
      }
    }
  }

  // Helper to resolve & cache media URLs
  const mediaUrlCache = new Map<string, string>();
  const getMediaUrl = async (partPath: string): Promise<string | undefined> => {
    if (mediaUrlCache.has(partPath)) return mediaUrlCache.get(partPath);
    const f = zip.file(partPath);
    if (!f) return undefined;
    const ext = partPath.split('.').pop()?.toLowerCase() || '';
    const mimeMap: Record<string, string> = {
      png: 'image/png',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      gif: 'image/gif',
      webp: 'image/webp',
      svg: 'image/svg+xml',
      bmp: 'image/bmp',
    };
    if (!mimeMap[ext]) return undefined;
    const blobData = await f.async('uint8array');
    const copy = new Uint8Array(blobData.byteLength);
    copy.set(blobData);
    const blob = new Blob([copy], { type: mimeMap[ext] });
    const url = URL.createObjectURL(blob);
    mediaUrlCache.set(partPath, url);
    objectUrls.push(url);
    mediaCount += 1;
    return url;
  };

  // Recursive element parser
  const parseSpTreeElements = async (
    spTree: Element | null | undefined,
    partPath: string,
    rels: Map<string, { target: string; type: string }>,
    partMediaMap: Map<string, string>,
    placeholders: Map<string, PlaceholderInfo>,
    isBackgroundLayer: boolean
  ): Promise<SlideElement[]> => {
    if (!spTree) return [];
    const elements: SlideElement[] = [];

    for (const ch of Array.from(spTree.children)) {
      const local = ch.localName;

      if (local === 'sp' || local === 'cxnSp') {
        const nvPr =
          local === 'sp'
            ? getChildByLocalName(getChildByLocalName(ch, 'nvSpPr'), 'nvPr')
            : getChildByLocalName(getChildByLocalName(ch, 'nvCxnSpPr'), 'nvPr');
        const cNvPr =
          local === 'sp'
            ? getChildByLocalName(getChildByLocalName(ch, 'nvSpPr'), 'cNvPr')
            : getChildByLocalName(getChildByLocalName(ch, 'nvCxnSpPr'), 'cNvPr');
        const ph = getChildByLocalName(nvPr, 'ph');
        const phType = ph?.getAttribute('type') || undefined;
        const phIdx = ph?.getAttribute('idx') || '';

        // Skip layout/master placeholder boxes when rendering background layers
        if (isBackgroundLayer && ph) continue;

        const spPr = getChildByLocalName(ch, 'spPr');
        let transform = parseTransform(getChildByLocalName(spPr, 'xfrm'));
        const phInfo = ph ? placeholders.get(`${phType || 'body'}:${phIdx}`) || placeholders.get(phType || 'body') : undefined;
        if (!transform && phInfo?.transform) {
          transform = { ...phInfo.transform };
        }
        if (!transform || (transform.w === 0 && transform.h === 0 && local !== 'cxnSp')) continue;

        const styleEl = getChildByLocalName(ch, 'style');
        const styleRef = parseStyleRefFill(styleEl, theme);

        const mediaResolver = (rId: string) => partMediaMap.get(rId);
        let fill: FillStyle = resolveFillStyle(spPr, theme, mediaResolver, styleRef.phColor) ||
          styleRef.fill || { type: 'none' };

        if (local === 'cxnSp') {
          fill = { type: 'none' };
        }

        const ln = getChildByLocalName(spPr, 'ln');
        const explicitNoLine = ln && !!getChildByLocalName(ln, 'noFill');
        const stroke = explicitNoLine
          ? undefined
          : parseStroke(ln, theme, styleRef.phColor) || styleRef.stroke;

        const shadow = parseShadow(getChildByLocalName(spPr, 'effectLst'), theme);

        const prstGeomEl = getChildByLocalName(spPr, 'prstGeom');
        const custGeomEl = getChildByLocalName(spPr, 'custGeom');
        const presetGeom = prstGeomEl?.getAttribute('prst') || (local === 'cxnSp' ? 'line' : 'rect');
        const adjustValues: Record<string, number> = {};
        const avLst = getChildByLocalName(prstGeomEl, 'avLst');
        if (avLst) {
          for (const gd of getChildrenByLocalName(avLst, 'gd')) {
            const name = gd.getAttribute('name') || '';
            const fmla = gd.getAttribute('fmla') || '';
            const m = fmla.match(/val\s+(-?\d+)/);
            if (name && m) adjustValues[name] = parseInt(m[1], 10);
          }
        }
        const customPaths = parseCustomGeom(custGeomEl);

        // Determine smart text defaults based on placeholder role & fill brightness
        const isTitle = phType === 'title' || phType === 'ctrTitle';
        let defaultTextColor: RGBA = styleRef.fontColor || theme.colors.dk1 || hexToRgba('0F172A');
        if (!styleRef.fontColor && fill.type === 'solid' && fill.color) {
          const lum = (0.299 * fill.color.r + 0.587 * fill.color.g + 0.114 * fill.color.b) / 255;
          if (lum < 0.45 && fill.color.a > 0.5) {
            defaultTextColor = { r: 255, g: 255, b: 255, a: 1 };
          }
        }

        const txBody = getChildByLocalName(ch, 'txBody');
        const parsedTx = parseTextBody(
          txBody,
          theme,
          {
            fontFamily: isTitle ? theme.majorFont : theme.minorFont,
            fontSizePt: isTitle ? 32 : phType === 'subTitle' ? 20 : 16,
            color: defaultTextColor,
            bold: isTitle,
            align: phType === 'ctrTitle' ? 'center' : 'left',
          },
          fontUsage,
          phInfo?.lstStyle
        );

        const el: ShapeElement = {
          kind: local === 'cxnSp' ? 'connector' : 'shape',
          id: cNvPr?.getAttribute('id') || `sp-${elements.length}`,
          transform,
          presetGeom,
          adjustValues,
          customPaths,
          fill,
          stroke,
          shadow,
          textBody: parsedTx,
          placeholderType: phType,
        };
        elements.push(el);
      } else if (local === 'pic') {
        const cNvPr = getChildByLocalName(getChildByLocalName(ch, 'nvPicPr'), 'cNvPr');
        const spPr = getChildByLocalName(ch, 'spPr');
        const transform = parseTransform(getChildByLocalName(spPr, 'xfrm'));
        if (!transform || (transform.w === 0 && transform.h === 0)) continue;

        const blipFill = getChildByLocalName(ch, 'blipFill');
        const blip = getChildByLocalName(blipFill, 'blip');
        const rId =
          blip?.getAttribute('r:embed') ||
          blip?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'embed') ||
          '';
        const imageUrl = rId ? partMediaMap.get(rId) : undefined;
        if (!imageUrl) continue;

        let alpha = 1;
        const alphaModFix = getChildByLocalName(blip, 'alphaModFix');
        if (alphaModFix) {
          const amt = parseInt(alphaModFix.getAttribute('amt') || '100000', 10);
          if (!isNaN(amt)) alpha = Math.max(0, Math.min(1, amt / 100000));
        }

        const srcRect = getChildByLocalName(blipFill, 'srcRect');
        const crop = srcRect
          ? {
              l: (parseInt(srcRect.getAttribute('l') || '0', 10) || 0) / 100000,
              t: (parseInt(srcRect.getAttribute('t') || '0', 10) || 0) / 100000,
              r: (parseInt(srcRect.getAttribute('r') || '0', 10) || 0) / 100000,
              b: (parseInt(srcRect.getAttribute('b') || '0', 10) || 0) / 100000,
            }
          : undefined;

        const prstGeom = getChildByLocalName(spPr, 'prstGeom')?.getAttribute('prst') || 'rect';
        const stroke = parseStroke(getChildByLocalName(spPr, 'ln'), theme);
        const shadow = parseShadow(getChildByLocalName(spPr, 'effectLst'), theme);

        const imgEl: ImageElement = {
          kind: 'image',
          id: cNvPr?.getAttribute('id') || `pic-${elements.length}`,
          transform,
          imageUrl,
          alpha,
          crop,
          presetGeom: prstGeom,
          stroke,
          shadow,
        };
        elements.push(imgEl);
      } else if (local === 'grpSp') {
        const cNvPr = getChildByLocalName(getChildByLocalName(ch, 'nvGrpSpPr'), 'cNvPr');
        const grpSpPr = getChildByLocalName(ch, 'grpSpPr');
        const xfrm = getChildByLocalName(grpSpPr, 'xfrm');
        const transform = parseTransform(xfrm);
        if (!transform) continue;
        const chOff = getChildByLocalName(xfrm, 'chOff');
        const chExt = getChildByLocalName(xfrm, 'chExt');
        const chOffX = emuToPx(chOff?.getAttribute('x'), transform.x);
        const chOffY = emuToPx(chOff?.getAttribute('y'), transform.y);
        const chExtW = emuToPx(chExt?.getAttribute('cx'), transform.w) || transform.w;
        const chExtH = emuToPx(chExt?.getAttribute('cy'), transform.h) || transform.h;

        const children = await parseSpTreeElements(ch, partPath, rels, partMediaMap, placeholders, isBackgroundLayer);
        const grpEl: GroupElement = {
          kind: 'group',
          id: cNvPr?.getAttribute('id') || `grp-${elements.length}`,
          transform,
          chOffX,
          chOffY,
          chExtW,
          chExtH,
          children,
        };
        elements.push(grpEl);
      } else if (local === 'graphicFrame') {
        const cNvPr = getChildByLocalName(getChildByLocalName(ch, 'nvGraphicFramePr'), 'cNvPr');
        const transform = parseTransform(getChildByLocalName(ch, 'xfrm'));
        if (!transform) continue;

        const tbl = findDescendant(ch, 'tbl');
        if (tbl) {
          const tblGrid = getChildByLocalName(tbl, 'tblGrid');
          const colWidths = getChildrenByLocalName(tblGrid, 'gridCol').map((gc) => emuToPx(gc.getAttribute('w'), 80));
          const trNodes = getChildrenByLocalName(tbl, 'tr');
          const rowHeights: number[] = [];
          const rows: TableCell[][] = [];

          for (let r = 0; r < trNodes.length; r++) {
            const tr = trNodes[r];
            rowHeights.push(emuToPx(tr.getAttribute('h'), 32));
            const cells: TableCell[] = [];
            for (const tc of getChildrenByLocalName(tr, 'tc')) {
              const tcPr = getChildByLocalName(tc, 'tcPr');
              const gridSpan = parseInt(tc.getAttribute('gridSpan') || '1', 10) || 1;
              const rowSpan = parseInt(tc.getAttribute('rowSpan') || '1', 10) || 1;
              const hMerge = tc.getAttribute('hMerge') === '1' || tc.getAttribute('hMerge') === 'true';
              const vMerge = tc.getAttribute('vMerge') === '1' || tc.getAttribute('vMerge') === 'true';

              const fill = resolveFillStyle(tcPr, theme) || {
                type: 'solid',
                color:
                  r === 0
                    ? theme.colors.accent1
                    : r % 2 === 1
                    ? { r: 248, g: 250, b: 252, a: 1 }
                    : { r: 255, g: 255, b: 255, a: 1 },
              };
              const isDarkHeader =
                fill.type === 'solid' &&
                fill.color &&
                (0.299 * fill.color.r + 0.587 * fill.color.g + 0.114 * fill.color.b) / 255 < 0.5;

              const cellTx = parseTextBody(
                getChildByLocalName(tc, 'txBody'),
                theme,
                {
                  fontFamily: theme.minorFont,
                  fontSizePt: 11,
                  color: isDarkHeader ? { r: 255, g: 255, b: 255, a: 1 } : theme.colors.dk1,
                  bold: r === 0,
                  align: 'left',
                },
                fontUsage
              );

              const anchorAttr = tcPr?.getAttribute('anchor') || 'ctr';
              cells.push({
                textBody: cellTx,
                fill,
                borderTop: parseStroke(getChildByLocalName(tcPr, 'lnT'), theme),
                borderRight: parseStroke(getChildByLocalName(tcPr, 'lnR'), theme),
                borderBottom: parseStroke(getChildByLocalName(tcPr, 'lnB'), theme),
                borderLeft: parseStroke(getChildByLocalName(tcPr, 'lnL'), theme),
                gridSpan,
                rowSpan,
                hMerge,
                vMerge,
                marginLeftPx: emuToPx(tcPr?.getAttribute('marL'), 8),
                marginRightPx: emuToPx(tcPr?.getAttribute('marR'), 8),
                marginTopPx: emuToPx(tcPr?.getAttribute('marT'), 5),
                marginBottomPx: emuToPx(tcPr?.getAttribute('marB'), 5),
                anchor: anchorAttr === 't' ? 'top' : anchorAttr === 'b' ? 'bottom' : 'middle',
              });
            }
            rows.push(cells);
          }

          const tblEl: TableElement = {
            kind: 'table',
            id: cNvPr?.getAttribute('id') || `tbl-${elements.length}`,
            transform,
            colWidths,
            rowHeights,
            rows,
          };
          elements.push(tblEl);
          continue;
        }

        const chartRef = findDescendant(ch, 'chart');
        if (chartRef) {
          const rId =
            chartRef.getAttribute('r:id') ||
            chartRef.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') ||
            '';
          const rel = rels.get(rId);
          if (rel) {
            const chartEl = await parseChartXml(
              zip,
              rel.target,
              transform,
              cNvPr?.getAttribute('id') || `chart-${elements.length}`,
              theme,
              fontUsage
            );
            if (chartEl) {
              elements.push(chartEl);
              log('info', 'CHART', `Parsed ${chartEl.chartType} chart with ${chartEl.series.length} series`, rel.target);
            }
          }
        }
      }
    }

    return elements;
  };

  // Preload media map helper per XML part
  const buildMediaMap = async (rels: Map<string, { target: string; type: string }>): Promise<Map<string, string>> => {
    const map = new Map<string, string>();
    for (const [rId, rel] of rels) {
      if (rel.type.includes('/image')) {
        const url = await getMediaUrl(rel.target);
        if (url) map.set(rId, url);
      }
    }
    return map;
  };

  // Resolve ordered slide list
  const sldIdLst = findDescendant(presDoc.documentElement, 'sldIdLst');
  const slidePaths: string[] = [];
  if (sldIdLst) {
    for (const sldId of getChildrenByLocalName(sldIdLst, 'sldId')) {
      const rId =
        sldId.getAttribute('r:id') ||
        sldId.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') ||
        '';
      const rel = presRels.get(rId);
      if (rel) slidePaths.push(rel.target);
    }
  }
  if (slidePaths.length === 0) {
    // Fallback: scan ppt/slides/slide*.xml numerically
    const found = Object.keys(zip.files)
      .filter((p) => /^ppt\/slides\/slide\d+\.xml$/i.test(p))
      .sort((a, b) => {
        const na = parseInt(a.match(/\d+/)?.[0] || '0', 10);
        const nb = parseInt(b.match(/\d+/)?.[0] || '0', 10);
        return na - nb;
      });
    slidePaths.push(...found);
  }

  log('info', 'SLIDES', `Discovered ${slidePaths.length} slide${slidePaths.length === 1 ? '' : 's'} in presentation`);

  const slides: ParsedSlide[] = [];

  for (let i = 0; i < slidePaths.length; i++) {
    const sPath = slidePaths[i];
    const pct = 18 + Math.round(((i + 1) / Math.max(1, slidePaths.length)) * 28);
    onProgress(pct, `Parsing slide ${i + 1} of ${slidePaths.length}`);

    const slideDoc = await readXmlPart(zip, sPath);
    if (!slideDoc) continue;

    const hidden = slideDoc.documentElement.getAttribute('show') === '0' || slideDoc.documentElement.getAttribute('show') === 'false';
    const slideRels = await readRels(zip, sPath);
    const slideMediaMap = await buildMediaMap(slideRels);

    // Find linked slideLayout & slideMaster
    let layoutPath: string | undefined;
    let notesPath: string | undefined;
    for (const [, rel] of slideRels) {
      if (rel.type.includes('/slideLayout')) layoutPath = rel.target;
      else if (rel.type.includes('/notesSlide')) notesPath = rel.target;
    }

    let layoutDoc: Document | null = null;
    let layoutRels = new Map<string, { target: string; type: string }>();
    let layoutMediaMap = new Map<string, string>();
    let masterDoc: Document | null = null;
    let masterRels = new Map<string, { target: string; type: string }>();
    let masterMediaMap = new Map<string, string>();

    if (layoutPath) {
      layoutDoc = await readXmlPart(zip, layoutPath);
      layoutRels = await readRels(zip, layoutPath);
      layoutMediaMap = await buildMediaMap(layoutRels);
      for (const [, rel] of layoutRels) {
        if (rel.type.includes('/slideMaster')) {
          masterDoc = await readXmlPart(zip, rel.target);
          masterRels = await readRels(zip, rel.target);
          masterMediaMap = await buildMediaMap(masterRels);
          break;
        }
      }
    }

    // Inherited background: slide -> layout -> master -> white
    const slideBg = resolveBackground(slideDoc, theme, (id) => slideMediaMap.get(id));
    const layoutBg = resolveBackground(layoutDoc, theme, (id) => layoutMediaMap.get(id));
    const masterBg = resolveBackground(masterDoc, theme, (id) => masterMediaMap.get(id));
    const background: FillStyle = slideBg || layoutBg || masterBg || { type: 'solid', color: { r: 255, g: 255, b: 255, a: 1 } };

    // Collect placeholders from master then layout
    const placeholders = new Map<string, PlaceholderInfo>();
    if (masterDoc) {
      const mTree = findDescendant(masterDoc.documentElement, 'spTree');
      for (const [k, v] of collectPlaceholders(mTree)) placeholders.set(k, v);
    }
    if (layoutDoc) {
      const lTree = findDescendant(layoutDoc.documentElement, 'spTree');
      for (const [k, v] of collectPlaceholders(lTree)) placeholders.set(k, v);
    }

    // Layer elements: master non-ph -> layout non-ph -> slide elements
    const elements: SlideElement[] = [];
    const showMasterSp = slideDoc.documentElement.getAttribute('showMasterSp') !== '0';
    const layoutShowMaster = layoutDoc?.documentElement.getAttribute('showMasterSp') !== '0';

    if (masterDoc && showMasterSp && layoutShowMaster) {
      const mTree = findDescendant(masterDoc.documentElement, 'spTree');
      const mEls = await parseSpTreeElements(mTree, '', masterRels, masterMediaMap, placeholders, true);
      elements.push(...mEls);
    }

    if (layoutDoc && showMasterSp) {
      const lTree = findDescendant(layoutDoc.documentElement, 'spTree');
      const lEls = await parseSpTreeElements(lTree, layoutPath || '', layoutRels, layoutMediaMap, placeholders, true);
      elements.push(...lEls);
    }

    const slideFontSnapshot = new Map<string, { count: number; variants: Set<string> }>();
    const sTree = findDescendant(slideDoc.documentElement, 'spTree');
    const sEls = await parseSpTreeElements(sTree, sPath, slideRels, slideMediaMap, placeholders, false);
    elements.push(...sEls);

    // Derive slide title & fonts used specifically on this slide
    let slideTitle = '';
    const fontsUsedSet = new Set<string>();
    const collectFonts = (els: SlideElement[]) => {
      for (const el of els) {
        if (el.kind === 'shape') {
          if (el.textBody) {
            const plain = el.textBody.paragraphs
              .map((p) => p.runs.map((r) => r.text).join(''))
              .join(' ')
              .trim();
            if (!slideTitle && plain && (el.placeholderType === 'title' || el.placeholderType === 'ctrTitle' || plain.length < 80)) {
              slideTitle = plain;
            }
            for (const p of el.textBody.paragraphs) {
              for (const r of p.runs) {
                if (!r.isLineBreak && r.text.trim()) fontsUsedSet.add(r.fontFamily);
              }
            }
          }
        } else if (el.kind === 'table') {
          for (const row of el.rows) {
            for (const cell of row) {
              if (cell.textBody) {
                for (const p of cell.textBody.paragraphs) {
                  for (const r of p.runs) {
                    if (!r.isLineBreak && r.text.trim()) fontsUsedSet.add(r.fontFamily);
                  }
                }
              }
            }
          }
        } else if (el.kind === 'chart') {
          fontsUsedSet.add(el.fontFamily);
        } else if (el.kind === 'group') {
          collectFonts(el.children);
        }
      }
    };
    collectFonts(elements);
    void slideFontSnapshot;

    // Speaker notes
    let notesText: string | undefined;
    if (notesPath) {
      const notesDoc = await readXmlPart(zip, notesPath);
      if (notesDoc) {
        const spNodes = findDescendants(notesDoc.documentElement, 'sp');
        const noteChunks: string[] = [];
        for (const sp of spNodes) {
          const ph = findDescendant(sp, 'ph');
          if (ph?.getAttribute('type') === 'body') {
            const txt = findDescendants(sp, 't')
              .map((t) => t.textContent || '')
              .join(' ')
              .trim();
            if (txt) noteChunks.push(txt);
          }
        }
        if (noteChunks.length) notesText = noteChunks.join('\n');
      }
    }

    slides.push({
      index: i,
      slideNumber: i + 1,
      title: slideTitle || `Slide ${i + 1}`,
      hidden,
      background,
      elements,
      notesText,
      fontsUsed: Array.from(fontsUsedSet),
    });
  }

  const fontAudit = buildFontAudit(fontUsage);
  const fallbackCount = fontAudit.filter((f) => f.source === 'fallback').length;
  log(
    fallbackCount > 0 ? 'warn' : 'success',
    'FONTS',
    `Audited ${fontAudit.length} font families (${fontAudit.length - fallbackCount} resolved locally/embedded, ${fallbackCount} fallback)`,
    fontAudit.map((f) => `${f.family} → ${f.resolvedFamily} [${f.source}]`).join('; ')
  );

  if (mediaCount > 0) {
    log('info', 'MEDIA', `Decoded ${mediaCount} embedded image asset${mediaCount === 1 ? '' : 's'} into local memory`);
  }

  return {
    title,
    author,
    widthInches,
    heightInches,
    widthPx,
    heightPx,
    theme,
    slides,
    embeddedFontNames,
    fontAudit,
    mediaCount,
    objectUrls,
  };
}
