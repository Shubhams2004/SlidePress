import type {
  ChartElement,
  CustomPath,
  FillStyle,
  ImageElement,
  Paragraph,
  ParsedSlide,
  SearchableTextBox,
  ShadowStyle,
  ShapeElement,
  SlideElement,
  StrokeStyle,
  TableElement,
  TextBody,
  TextRun,
} from '../types/converter';
import { rgbaToCss } from './colorResolver';
import { resolveCanvasFontStack } from './fontManager';

const PT_TO_PX = 96 / 72; // 1.3333 px per pt at base 96dpi
const PX_TO_PT = 72 / 96;

export interface RenderSlideResult {
  canvas: HTMLCanvasElement;
  textBoxes: SearchableTextBox[];
  renderTimeMs: number;
}

const imageCache = new Map<string, HTMLImageElement>();

function loadImage(url: string): Promise<HTMLImageElement | null> {
  if (imageCache.has(url)) {
    const cached = imageCache.get(url)!;
    if (cached.complete && cached.naturalWidth > 0) return Promise.resolve(cached);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imageCache.set(url, img);
      resolve(img);
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function createGradient(
  ctx: CanvasRenderingContext2D,
  fill: FillStyle,
  x: number,
  y: number,
  w: number,
  h: number
): CanvasGradient | string {
  if (fill.type === 'solid' && fill.color) {
    return rgbaToCss(fill.color);
  }
  if (fill.type === 'gradient' && fill.gradient && fill.gradient.stops.length > 0) {
    if (fill.gradient.kind === 'radial') {
      const cx = x + w / 2;
      const cy = y + h / 2;
      const r = Math.max(w, h) * 0.65;
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      for (const s of fill.gradient.stops) {
        grad.addColorStop(s.pos, rgbaToCss(s.color));
      }
      return grad;
    }
    const rad = (fill.gradient.angleDeg * Math.PI) / 180;
    const dx = Math.cos(rad);
    const dy = Math.sin(rad);
    const cx = x + w / 2;
    const cy = y + h / 2;
    const halfLen = (Math.abs(w * dx) + Math.abs(h * dy)) / 2;
    const grad = ctx.createLinearGradient(
      cx - dx * halfLen,
      cy - dy * halfLen,
      cx + dx * halfLen,
      cy + dy * halfLen
    );
    for (const s of fill.gradient.stops) {
      grad.addColorStop(s.pos, rgbaToCss(s.color));
    }
    return grad;
  }
  return 'transparent';
}

function traceCustomPaths(ctx: CanvasRenderingContext2D, paths: CustomPath[], x: number, y: number, w: number, h: number): void {
  ctx.beginPath();
  for (const p of paths) {
    const sx = w / (p.w || 1);
    const sy = h / (p.h || 1);
    for (const cmd of p.commands) {
      if (cmd.type === 'M') ctx.moveTo(x + cmd.x * sx, y + cmd.y * sy);
      else if (cmd.type === 'L') ctx.lineTo(x + cmd.x * sx, y + cmd.y * sy);
      else if (cmd.type === 'C')
        ctx.bezierCurveTo(
          x + cmd.x1 * sx,
          y + cmd.y1 * sy,
          x + cmd.x2 * sx,
          y + cmd.y2 * sy,
          x + cmd.x * sx,
          y + cmd.y * sy
        );
      else if (cmd.type === 'Q')
        ctx.quadraticCurveTo(x + cmd.x1 * sx, y + cmd.y1 * sy, x + cmd.x * sx, y + cmd.y * sy);
      else if (cmd.type === 'Z') ctx.closePath();
    }
  }
}

function tracePresetGeometry(
  ctx: CanvasRenderingContext2D,
  preset: string,
  x: number,
  y: number,
  w: number,
  h: number,
  adj: Record<string, number> = {}
): void {
  ctx.beginPath();
  const cx = x + w / 2;
  const cy = y + h / 2;

  switch (preset) {
    case 'roundRect': {
      const val = adj.adj ?? 16667;
      const r = Math.min(w, h) * Math.min(0.5, Math.max(0, val / 100000));
      ctx.roundRect(x, y, w, h, r);
      break;
    }
    case 'ellipse':
      ctx.ellipse(cx, cy, w / 2, h / 2, 0, 0, Math.PI * 2);
      break;
    case 'triangle':
      ctx.moveTo(cx, y);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      break;
    case 'rtTriangle':
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      break;
    case 'diamond':
      ctx.moveTo(cx, y);
      ctx.lineTo(x + w, cy);
      ctx.lineTo(cx, y + h);
      ctx.lineTo(x, cy);
      ctx.closePath();
      break;
    case 'parallelogram': {
      const skew = w * Math.min(0.4, (adj.adj ?? 25000) / 100000);
      ctx.moveTo(x + skew, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w - skew, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      break;
    }
    case 'trapezoid': {
      const inset = w * Math.min(0.4, (adj.adj ?? 20000) / 100000);
      ctx.moveTo(x + inset, y);
      ctx.lineTo(x + w - inset, y);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      break;
    }
    case 'pentagon':
    case 'hexagon':
    case 'heptagon':
    case 'octagon': {
      const sides = preset === 'pentagon' ? 5 : preset === 'hexagon' ? 6 : preset === 'heptagon' ? 7 : 8;
      for (let i = 0; i < sides; i++) {
        const ang = (Math.PI * 2 * i) / sides - Math.PI / 2;
        const px = cx + Math.cos(ang) * (w / 2);
        const py = cy + Math.sin(ang) * (h / 2);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      break;
    }
    case 'rightArrow': {
      const headW = Math.min(w * 0.5, h * 0.65);
      const bodyH = h * 0.5;
      const top = cy - bodyH / 2;
      const bot = cy + bodyH / 2;
      ctx.moveTo(x, top);
      ctx.lineTo(x + w - headW, top);
      ctx.lineTo(x + w - headW, y);
      ctx.lineTo(x + w, cy);
      ctx.lineTo(x + w - headW, y + h);
      ctx.lineTo(x + w - headW, bot);
      ctx.lineTo(x, bot);
      ctx.closePath();
      break;
    }
    case 'leftArrow': {
      const headW = Math.min(w * 0.5, h * 0.65);
      const bodyH = h * 0.5;
      const top = cy - bodyH / 2;
      const bot = cy + bodyH / 2;
      ctx.moveTo(x + w, top);
      ctx.lineTo(x + headW, top);
      ctx.lineTo(x + headW, y);
      ctx.lineTo(x, cy);
      ctx.lineTo(x + headW, y + h);
      ctx.lineTo(x + headW, bot);
      ctx.lineTo(x + w, bot);
      ctx.closePath();
      break;
    }
    case 'upArrow': {
      const headH = Math.min(h * 0.5, w * 0.65);
      const bodyW = w * 0.5;
      ctx.moveTo(cx, y);
      ctx.lineTo(x + w, y + headH);
      ctx.lineTo(cx + bodyW / 2, y + headH);
      ctx.lineTo(cx + bodyW / 2, y + h);
      ctx.lineTo(cx - bodyW / 2, y + h);
      ctx.lineTo(cx - bodyW / 2, y + headH);
      ctx.lineTo(x, y + headH);
      ctx.closePath();
      break;
    }
    case 'downArrow': {
      const headH = Math.min(h * 0.5, w * 0.65);
      const bodyW = w * 0.5;
      ctx.moveTo(cx - bodyW / 2, y);
      ctx.lineTo(cx + bodyW / 2, y);
      ctx.lineTo(cx + bodyW / 2, y + h - headH);
      ctx.lineTo(x + w, y + h - headH);
      ctx.lineTo(cx, y + h);
      ctx.lineTo(x, y + h - headH);
      ctx.lineTo(cx - bodyW / 2, y + h - headH);
      ctx.closePath();
      break;
    }
    case 'chevron': {
      const depth = Math.min(w * 0.35, h * 0.5);
      ctx.moveTo(x, y);
      ctx.lineTo(x + w - depth, y);
      ctx.lineTo(x + w, cy);
      ctx.lineTo(x + w - depth, y + h);
      ctx.lineTo(x, y + h);
      ctx.lineTo(x + depth, cy);
      ctx.closePath();
      break;
    }
    case 'homePlate': {
      const depth = Math.min(w * 0.35, h * 0.5);
      ctx.moveTo(x, y);
      ctx.lineTo(x + w - depth, y);
      ctx.lineTo(x + w, cy);
      ctx.lineTo(x + w - depth, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      break;
    }
    case 'star4':
    case 'star5':
    case 'star6':
    case 'star8': {
      const pts = preset === 'star4' ? 4 : preset === 'star5' ? 5 : preset === 'star6' ? 6 : 8;
      const inner = 0.42;
      for (let i = 0; i < pts * 2; i++) {
        const ang = (Math.PI * i) / pts - Math.PI / 2;
        const rMod = i % 2 === 0 ? 1 : inner;
        const px = cx + Math.cos(ang) * (w / 2) * rMod;
        const py = cy + Math.sin(ang) * (h / 2) * rMod;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      break;
    }
    case 'plus': {
      const t = Math.min(w, h) * 0.3;
      ctx.moveTo(cx - t / 2, y);
      ctx.lineTo(cx + t / 2, y);
      ctx.lineTo(cx + t / 2, cy - t / 2);
      ctx.lineTo(x + w, cy - t / 2);
      ctx.lineTo(x + w, cy + t / 2);
      ctx.lineTo(cx + t / 2, cy + t / 2);
      ctx.lineTo(cx + t / 2, y + h);
      ctx.lineTo(cx - t / 2, y + h);
      ctx.lineTo(cx - t / 2, cy + t / 2);
      ctx.lineTo(x, cy + t / 2);
      ctx.lineTo(x, cy - t / 2);
      ctx.lineTo(cx - t / 2, cy - t / 2);
      ctx.closePath();
      break;
    }
    case 'line':
    case 'straightConnector1':
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y + h);
      break;
    case 'bentConnector2':
    case 'bentConnector3':
      ctx.moveTo(x, y);
      ctx.lineTo(cx, y);
      ctx.lineTo(cx, y + h);
      ctx.lineTo(x + w, y + h);
      break;
    case 'curvedConnector3':
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(cx, y, cx, y + h, x + w, y + h);
      break;
    case 'wedgeRoundRectCallout':
    case 'wedgeRectCallout': {
      const bodyH = h * 0.78;
      const r = preset === 'wedgeRoundRectCallout' ? Math.min(w, bodyH) * 0.14 : 0;
      ctx.roundRect(x, y, w, bodyH, r);
      ctx.moveTo(x + w * 0.28, y + bodyH);
      ctx.lineTo(x + w * 0.2, y + h);
      ctx.lineTo(x + w * 0.44, y + bodyH);
      break;
    }
    case 'rect':
    default:
      ctx.rect(x, y, w, h);
      break;
  }
}

function applyStrokeStyle(ctx: CanvasRenderingContext2D, stroke: StrokeStyle, x: number, y: number, w: number, h: number): void {
  const widthPx = stroke.widthPt * PT_TO_PX;
  ctx.lineWidth = widthPx;
  ctx.lineCap = stroke.cap || 'butt';
  ctx.lineJoin = stroke.join || 'round';
  ctx.strokeStyle = createGradient(ctx, stroke.fill, x, y, w, h);
  if (stroke.dash === 'dash' || stroke.dash === 'sysDash') ctx.setLineDash([widthPx * 4, widthPx * 2.5]);
  else if (stroke.dash === 'dot' || stroke.dash === 'sysDot') ctx.setLineDash([widthPx, widthPx * 2]);
  else if (stroke.dash === 'dashDot') ctx.setLineDash([widthPx * 4, widthPx * 2, widthPx, widthPx * 2]);
  else ctx.setLineDash([]);
}

function drawArrowHead(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, stroke: StrokeStyle): void {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const size = Math.max(7, stroke.widthPt * PT_TO_PX * 3.8);
  ctx.save();
  ctx.beginPath();
  ctx.setLineDash([]);
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - size * Math.cos(angle - Math.PI / 6.5), y2 - size * Math.sin(angle - Math.PI / 6.5));
  ctx.lineTo(x2 - size * Math.cos(angle + Math.PI / 6.5), y2 - size * Math.sin(angle + Math.PI / 6.5));
  ctx.closePath();
  ctx.fillStyle = createGradient(ctx, stroke.fill, x2 - size, y2 - size, size * 2, size * 2);
  ctx.fill();
  ctx.restore();
}

function applyShadow(ctx: CanvasRenderingContext2D, shadow?: ShadowStyle): void {
  if (!shadow) return;
  ctx.shadowColor = rgbaToCss(shadow.color);
  ctx.shadowBlur = shadow.blurPt * PT_TO_PX;
  ctx.shadowOffsetX = shadow.offsetXPt * PT_TO_PX;
  ctx.shadowOffsetY = shadow.offsetYPt * PT_TO_PX;
}

function resetShadow(ctx: CanvasRenderingContext2D): void {
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
}

function buildFontString(run: TextRun, fontScale: number): string {
  const { cssStack } = resolveCanvasFontStack(run.fontFamily);
  const style = run.italic ? 'italic' : 'normal';
  const weight = run.bold ? '700' : '400';
  const basePx = run.fontSizePt * PT_TO_PX * fontScale;
  const sizePx = run.baseline !== 0 ? basePx * 0.68 : basePx;
  return `${style} ${weight} ${sizePx.toFixed(2)}px ${cssStack}`;
}

interface PositionedToken {
  text: string;
  run: TextRun;
  width: number;
  isSpace: boolean;
  isBreak?: boolean;
}

interface WrappedLine {
  tokens: PositionedToken[];
  width: number;
  maxFontPx: number;
  lineHeightPx: number;
}

function wrapParagraph(
  ctx: CanvasRenderingContext2D,
  para: Paragraph,
  availWidth: number,
  fontScale: number,
  lnSpcReduction: number,
  wrap: boolean
): WrappedLine[] {
  const tokens: PositionedToken[] = [];

  for (const run of para.runs) {
    if (run.isLineBreak) {
      tokens.push({ text: '', run, width: 0, isSpace: false, isBreak: true });
      continue;
    }
    ctx.font = buildFontString(run, fontScale);
    const parts = run.text.split(/(\s+)/);
    for (const part of parts) {
      if (!part) continue;
      if (part === '\n') {
        tokens.push({ text: '', run, width: 0, isSpace: false, isBreak: true });
        continue;
      }
      const isSpace = /^\s+$/.test(part);
      let width = ctx.measureText(part).width;
      if (run.letterSpacingPt !== 0 && !isSpace) {
        width += run.letterSpacingPt * PT_TO_PX * fontScale * Math.max(0, part.length - 1);
      }
      tokens.push({ text: part, run, width, isSpace });
    }
  }

  const lines: WrappedLine[] = [];
  let curTokens: PositionedToken[] = [];
  let curWidth = 0;

  const finalizeLine = () => {
    while (curTokens.length > 0 && curTokens[curTokens.length - 1].isSpace) {
      curWidth -= curTokens.pop()!.width;
    }
    const defFontPt = para.defaultRunStyle?.fontSizePt || 14;
    const maxFontPx =
      curTokens.length > 0
        ? Math.max(...curTokens.map((t) => t.run.fontSizePt * PT_TO_PX * fontScale))
        : defFontPt * PT_TO_PX * fontScale;
    const mult = Math.max(0.95, para.lineSpacingMult * (1 - lnSpcReduction));
    const lineHeightPx = para.lineSpacingPt ? para.lineSpacingPt * PT_TO_PX : maxFontPx * mult;
    lines.push({ tokens: curTokens, width: curWidth, maxFontPx, lineHeightPx });
    curTokens = [];
    curWidth = 0;
  };

  for (const tok of tokens) {
    if (tok.isBreak) {
      finalizeLine();
      continue;
    }
    if (wrap && curTokens.length > 0 && !tok.isSpace && curWidth + tok.width > availWidth + 0.5) {
      finalizeLine();
    }
    if (curTokens.length === 0 && tok.isSpace) continue;

    // Hard break very long single word if wider than container
    if (wrap && curTokens.length === 0 && tok.width > availWidth && tok.text.length > 3 && availWidth > 20) {
      ctx.font = buildFontString(tok.run, fontScale);
      let chunk = '';
      let chunkW = 0;
      for (const ch of tok.text) {
        const cw = ctx.measureText(ch).width;
        if (chunk && chunkW + cw > availWidth) {
          curTokens.push({ text: chunk, run: tok.run, width: chunkW, isSpace: false });
          curWidth = chunkW;
          finalizeLine();
          chunk = ch;
          chunkW = cw;
        } else {
          chunk += ch;
          chunkW += cw;
        }
      }
      if (chunk) {
        curTokens.push({ text: chunk, run: tok.run, width: chunkW, isSpace: false });
        curWidth = chunkW;
      }
    } else {
      curTokens.push(tok);
      curWidth += tok.width;
    }
  }

  if (curTokens.length > 0 || lines.length === 0) {
    finalizeLine();
  }

  return lines;
}

function drawTextBody(
  ctx: CanvasRenderingContext2D,
  txBody: TextBody,
  x: number,
  y: number,
  w: number,
  h: number,
  textBoxes: SearchableTextBox[],
  matrixTransform?: (px: number, py: number) => { x: number; y: number }
): void {
  const innerX = x + txBody.marginLeftPx;
  const innerY = y + txBody.marginTopPx;
  const innerW = Math.max(8, w - txBody.marginLeftPx - txBody.marginRightPx);
  const innerH = Math.max(8, h - txBody.marginTopPx - txBody.marginBottomPx);

  const fontScale = txBody.fontScale || 1;
  const lnSpcReduction = txBody.lnSpcReduction || 0;

  // Measure all wrapped paragraphs first for accurate vertical anchoring
  const paraLayouts: Array<{
    para: Paragraph;
    lines: WrappedLine[];
    marginL: number;
    spaceBef: number;
    spaceAft: number;
    autoNum?: number;
  }> = [];

  let autoCounter = 1;
  let totalHeight = 0;

  for (const para of txBody.paragraphs) {
    const hasBullet = !!para.bulletChar || !!para.bulletAutoNum;
    const baseMargin = Math.max(0, para.marginLeftPx);
    const bulletReserve = hasBullet && para.indentPx < 0 ? 0 : hasBullet ? 18 : 0;
    const marginL = baseMargin + bulletReserve;
    const availW = Math.max(12, innerW - marginL);
    const lines = wrapParagraph(ctx, para, availW, fontScale, lnSpcReduction, txBody.wrap);
    const spaceBef = para.spaceBeforePt * PT_TO_PX;
    const spaceAft = para.spaceAfterPt * PT_TO_PX;

    let autoNum: number | undefined;
    if (para.bulletAutoNum) {
      if (para.bulletAutoNumStart && autoCounter === 1) autoCounter = para.bulletAutoNumStart;
      autoNum = autoCounter++;
    } else {
      autoCounter = 1;
    }

    totalHeight += spaceBef + lines.reduce((sum, l) => sum + l.lineHeightPx, 0) + spaceAft;
    paraLayouts.push({ para, lines, marginL, spaceBef, spaceAft, autoNum });
  }

  let curY = innerY;
  if (txBody.anchor === 'middle') {
    curY = innerY + Math.max(0, (innerH - totalHeight) / 2);
  } else if (txBody.anchor === 'bottom') {
    curY = innerY + Math.max(0, innerH - totalHeight);
  }

  ctx.save();
  ctx.textBaseline = 'alphabetic';

  for (const layout of paraLayouts) {
    const { para, lines, marginL, spaceBef, spaceAft, autoNum } = layout;
    curY += spaceBef;
    const availW = Math.max(12, innerW - marginL);

    for (let li = 0; li < lines.length; li++) {
      const line = lines[li];
      const baselineY = curY + line.maxFontPx * 0.84;

      let startX = innerX + marginL;
      if (li === 0 && para.indentPx > 0) startX += para.indentPx;
      if (para.align === 'center') startX = innerX + marginL + (availW - line.width) / 2;
      else if (para.align === 'right') startX = innerX + marginL + (availW - line.width);

      // Draw bullet / numbering on first line of paragraph
      if (li === 0 && (para.bulletChar || autoNum !== undefined)) {
        const bText = autoNum !== undefined ? `${autoNum}.` : para.bulletChar || '•';
        const firstRun = para.runs[0];
        const bFontSize = (firstRun?.fontSizePt || para.defaultRunStyle?.fontSizePt || 14) * PT_TO_PX * fontScale * ((para.bulletSizePct || 100) / 100);
        const bColor = para.bulletColor || firstRun?.color || para.defaultRunStyle?.color || { r: 15, g: 23, b: 42, a: 1 };
        const bFamily = para.bulletFont || firstRun?.fontFamily || para.defaultRunStyle?.fontFamily || 'DM Sans';
        const { cssStack } = resolveCanvasFontStack(bFamily);
        ctx.font = `600 ${bFontSize.toFixed(1)}px ${cssStack}`;
        ctx.fillStyle = rgbaToCss(bColor);
        const offset = Math.min(-12, para.indentPx < 0 ? para.indentPx : -16);
        ctx.fillText(bText, Math.max(innerX, startX + offset), baselineY);
      }

      // Draw text runs
      let drawX = startX;
      const linePlain = line.tokens.map((t) => t.text).join('').trim();

      for (const tok of line.tokens) {
        const r = tok.run;
        ctx.font = buildFontString(r, fontScale);
        const sizePx = r.fontSizePt * PT_TO_PX * fontScale;
        const yOff = r.baseline > 0 ? -sizePx * 0.34 : r.baseline < 0 ? sizePx * 0.2 : 0;

        if (r.highlight) {
          ctx.fillStyle = rgbaToCss(r.highlight);
          ctx.fillRect(drawX, baselineY - sizePx * 0.85, tok.width, sizePx * 1.15);
        }

        ctx.fillStyle = rgbaToCss(r.color);
        if (r.letterSpacingPt !== 0 && !tok.isSpace) {
          let lx = drawX;
          for (const ch of tok.text) {
            ctx.fillText(ch, lx, baselineY + yOff);
            lx += ctx.measureText(ch).width + r.letterSpacingPt * PT_TO_PX * fontScale;
          }
        } else {
          ctx.fillText(tok.text, drawX, baselineY + yOff);
        }

        if (r.underline && !tok.isSpace) {
          ctx.save();
          ctx.strokeStyle = rgbaToCss(r.color);
          ctx.lineWidth = Math.max(0.8, sizePx * 0.065);
          ctx.beginPath();
          ctx.moveTo(drawX, baselineY + yOff + sizePx * 0.14);
          ctx.lineTo(drawX + tok.width, baselineY + yOff + sizePx * 0.14);
          ctx.stroke();
          ctx.restore();
        }

        if (r.strikethrough && !tok.isSpace) {
          ctx.save();
          ctx.strokeStyle = rgbaToCss(r.color);
          ctx.lineWidth = Math.max(0.8, sizePx * 0.065);
          ctx.beginPath();
          ctx.moveTo(drawX, baselineY + yOff - sizePx * 0.28);
          ctx.lineTo(drawX + tok.width, baselineY + yOff - sizePx * 0.28);
          ctx.stroke();
          ctx.restore();
        }

        drawX += tok.width;
      }

      // Collect searchable text metadata for PDF invisible text layer
      if (linePlain) {
        const pt = matrixTransform ? matrixTransform(startX, baselineY) : { x: startX, y: baselineY };
        textBoxes.push({
          text: linePlain,
          xPt: pt.x * PX_TO_PT,
          yPt: pt.y * PX_TO_PT,
          fontSizePt: Math.max(4, line.maxFontPx * PX_TO_PT),
          widthPt: line.width * PX_TO_PT,
        });
      }

      curY += line.lineHeightPx;
    }

    curY += spaceAft;
  }

  ctx.restore();
}

async function drawFill(
  ctx: CanvasRenderingContext2D,
  fill: FillStyle,
  x: number,
  y: number,
  w: number,
  h: number
): Promise<void> {
  if (fill.type === 'none') return;
  if (fill.type === 'image' && fill.imageUrl) {
    const img = await loadImage(fill.imageUrl);
    if (img) {
      ctx.save();
      ctx.globalAlpha = fill.imageAlpha ?? 1;
      // Cover fit to preserve aspect ratio cleanly
      const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
      const boxRatio = w / Math.max(1, h);
      let dw = w;
      let dh = h;
      let dx = x;
      let dy = y;
      if (imgRatio > boxRatio) {
        dw = h * imgRatio;
        dx = x - (dw - w) / 2;
      } else {
        dh = w / imgRatio;
        dy = y - (dh - h) / 2;
      }
      ctx.drawImage(img, dx, dy, dw, dh);
      ctx.restore();
    }
    return;
  }
  ctx.fillStyle = createGradient(ctx, fill, x, y, w, h);
  ctx.fill();
}

async function drawShape(
  ctx: CanvasRenderingContext2D,
  el: ShapeElement,
  textBoxes: SearchableTextBox[]
): Promise<void> {
  const { x, y, w, h, rotDeg, flipH, flipV } = el.transform;
  ctx.save();

  const cx = x + w / 2;
  const cy = y + h / 2;
  if (rotDeg || flipH || flipV) {
    ctx.translate(cx, cy);
    if (rotDeg) ctx.rotate((rotDeg * Math.PI) / 180);
    if (flipH || flipV) ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
    ctx.translate(-cx, -cy);
  }

  const isConnector =
    el.kind === 'connector' ||
    el.presetGeom === 'line' ||
    el.presetGeom.includes('Connector');

  if (el.customPaths && el.customPaths.length > 0) {
    traceCustomPaths(ctx, el.customPaths, x, y, w, h);
  } else {
    tracePresetGeometry(ctx, el.presetGeom, x, y, w, h, el.adjustValues);
  }

  if (!isConnector && el.fill.type !== 'none') {
    ctx.save();
    applyShadow(ctx, el.shadow);
    if (el.fill.type === 'image') {
      ctx.clip();
      await drawFill(ctx, el.fill, x, y, w, h);
    } else {
      ctx.fillStyle = createGradient(ctx, el.fill, x, y, w, h);
      ctx.fill();
    }
    resetShadow(ctx);
    ctx.restore();
  }

  if (el.stroke) {
    ctx.save();
    if (el.customPaths && el.customPaths.length > 0) {
      traceCustomPaths(ctx, el.customPaths, x, y, w, h);
    } else {
      tracePresetGeometry(ctx, el.presetGeom, x, y, w, h, el.adjustValues);
    }
    applyStrokeStyle(ctx, el.stroke, x, y, w, h);
    ctx.stroke();

    if (isConnector) {
      if (el.stroke.tailArrow) drawArrowHead(ctx, x, y, x + w, y + h, el.stroke);
      if (el.stroke.headArrow) drawArrowHead(ctx, x + w, y + h, x, y, el.stroke);
    }
    ctx.restore();
  }

  if (el.textBody && !isConnector) {
    const m = ctx.getTransform();
    void m;
    drawTextBody(ctx, el.textBody, x, y, w, h, textBoxes);
  }

  ctx.restore();
}

async function drawImage(ctx: CanvasRenderingContext2D, el: ImageElement): Promise<void> {
  const img = await loadImage(el.imageUrl);
  if (!img) return;
  const { x, y, w, h, rotDeg, flipH, flipV } = el.transform;

  ctx.save();
  const cx = x + w / 2;
  const cy = y + h / 2;
  if (rotDeg || flipH || flipV) {
    ctx.translate(cx, cy);
    if (rotDeg) ctx.rotate((rotDeg * Math.PI) / 180);
    if (flipH || flipV) ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
    ctx.translate(-cx, -cy);
  }

  ctx.globalAlpha = el.alpha;
  applyShadow(ctx, el.shadow);

  if (el.presetGeom && el.presetGeom !== 'rect') {
    tracePresetGeometry(ctx, el.presetGeom, x, y, w, h);
    ctx.clip();
  }

  const nw = img.naturalWidth;
  const nh = img.naturalHeight;
  const l = (el.crop?.l || 0) * nw;
  const t = (el.crop?.t || 0) * nh;
  const sw = Math.max(1, nw - l - (el.crop?.r || 0) * nw);
  const sh = Math.max(1, nh - t - (el.crop?.b || 0) * nh);

  ctx.drawImage(img, l, t, sw, sh, x, y, w, h);
  resetShadow(ctx);

  if (el.stroke) {
    tracePresetGeometry(ctx, el.presetGeom || 'rect', x, y, w, h);
    applyStrokeStyle(ctx, el.stroke, x, y, w, h);
    ctx.stroke();
  }

  ctx.restore();
}

async function drawTable(
  ctx: CanvasRenderingContext2D,
  el: TableElement,
  textBoxes: SearchableTextBox[]
): Promise<void> {
  const { x, y, w, h } = el.transform;
  const sumW = el.colWidths.reduce((a, b) => a + b, 0) || w || 1;
  const sumH = el.rowHeights.reduce((a, b) => a + b, 0) || h || 1;
  const scaleX = w > 0 ? w / sumW : 1;
  const scaleY = h > 0 ? h / sumH : 1;

  const colW = el.colWidths.map((cw) => cw * scaleX);
  const rowH = el.rowHeights.map((rh) => rh * scaleY);

  ctx.save();
  let curY = y;
  for (let r = 0; r < el.rows.length; r++) {
    let curX = x;
    const row = el.rows[r];
    for (let c = 0; c < row.length; c++) {
      const cell = row[c];
      const cw = colW[c] ?? 60;
      const rh = rowH[r] ?? 28;

      if (cell.hMerge || cell.vMerge) {
        curX += cw;
        continue;
      }

      let spanW = 0;
      for (let cs = 0; cs < cell.gridSpan && c + cs < colW.length; cs++) {
        spanW += colW[c + cs];
      }
      let spanH = 0;
      for (let rs = 0; rs < cell.rowSpan && r + rs < rowH.length; rs++) {
        spanH += rowH[r + rs];
      }

      // Cell fill
      if (cell.fill.type !== 'none') {
        ctx.beginPath();
        ctx.rect(curX, curY, spanW, spanH);
        ctx.fillStyle = createGradient(ctx, cell.fill, curX, curY, spanW, spanH);
        ctx.fill();
      }

      // Default subtle hairline borders if cell doesn't define explicit ones
      const defaultBorder: StrokeStyle = {
        widthPt: 0.6,
        fill: { type: 'solid', color: { r: 203, g: 213, b: 225, a: 0.7 } },
        dash: 'solid',
      };

      const drawEdge = (x1: number, y1: number, x2: number, y2: number, s?: StrokeStyle) => {
        const st = s || defaultBorder;
        ctx.save();
        ctx.beginPath();
        applyStrokeStyle(ctx, st, x1, y1, Math.max(1, Math.abs(x2 - x1)), Math.max(1, Math.abs(y2 - y1)));
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();
      };

      drawEdge(curX, curY, curX + spanW, curY, cell.borderTop);
      drawEdge(curX + spanW, curY, curX + spanW, curY + spanH, cell.borderRight);
      drawEdge(curX, curY + spanH, curX + spanW, curY + spanH, cell.borderBottom);
      drawEdge(curX, curY, curX, curY + spanH, cell.borderLeft);

      if (cell.textBody) {
        drawTextBody(
          ctx,
          {
            ...cell.textBody,
            anchor: cell.anchor,
            marginLeftPx: cell.marginLeftPx,
            marginRightPx: cell.marginRightPx,
            marginTopPx: cell.marginTopPx,
            marginBottomPx: cell.marginBottomPx,
          },
          curX,
          curY,
          spanW,
          spanH,
          textBoxes
        );
      }

      curX += cw;
    }
    curY += rowH[r] ?? 28;
  }
  ctx.restore();
}

function drawChart(
  ctx: CanvasRenderingContext2D,
  el: ChartElement,
  textBoxes: SearchableTextBox[]
): void {
  const { x, y, w, h } = el.transform;
  const { cssStack } = resolveCanvasFontStack(el.fontFamily);
  ctx.save();

  // Chart card background & optional stroke
  if (el.fill.type !== 'none') {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fillStyle = createGradient(ctx, el.fill, x, y, w, h);
    ctx.fill();
  }
  if (el.stroke) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    applyStrokeStyle(ctx, el.stroke, x, y, w, h);
    ctx.stroke();
  }

  let topPad = 18;
  if (el.title) {
    ctx.font = `600 15px ${cssStack}`;
    ctx.fillStyle = rgbaToCss(el.textColor);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(el.title, x + w / 2, y + 12);
    textBoxes.push({ text: el.title, xPt: (x + 16) * PX_TO_PT, yPt: (y + 24) * PX_TO_PT, fontSizePt: 11.5, widthPt: (w - 32) * PX_TO_PT });
    topPad = 42;
  }

  const bottomPad = el.showLegend && el.legendPos === 'b' ? 54 : 32;
  const leftPad = el.chartType === 'bar' ? 84 : 48;
  const rightPad = 24;

  const plotX = x + leftPad;
  const plotY = y + topPad;
  const plotW = Math.max(40, w - leftPad - rightPad);
  const plotH = Math.max(40, h - topPad - bottomPad);

  const allVals = el.series.flatMap((s) => s.values);
  const maxVal = Math.max(1, ...allVals) * 1.15;

  if (el.chartType === 'pie' || el.chartType === 'doughnut') {
    const ser = el.series[0];
    if (ser) {
      const total = ser.values.reduce((a, b) => a + Math.max(0, b), 0) || 1;
      const cx = x + w / 2;
      const cy = plotY + plotH / 2;
      const r = Math.min(plotW, plotH) * 0.44;
      const palette = [
        { r: 37, g: 99, b: 235, a: 1 },
        { r: 14, g: 165, b: 233, a: 1 },
        { r: 22, g: 163, b: 74, a: 1 },
        { r: 245, g: 158, b: 11, a: 1 },
        { r: 99, g: 102, b: 241, a: 1 },
        { r: 220, g: 38, b: 38, a: 1 },
      ];
      let angle = -Math.PI / 2;
      ser.values.forEach((v, idx) => {
        const slice = (Math.max(0, v) / total) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, r, angle, angle + slice);
        ctx.closePath();
        ctx.fillStyle = rgbaToCss(palette[idx % palette.length]);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
        angle += slice;
      });
      if (el.chartType === 'doughnut') {
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.56, 0, Math.PI * 2);
        ctx.fillStyle = el.fill.type === 'solid' && el.fill.color ? rgbaToCss(el.fill.color) : '#ffffff';
        ctx.fill();
      }
    }
  } else {
    // Grid lines
    const ticks = 4;
    ctx.font = `400 11px ${cssStack}`;
    for (let i = 0; i <= ticks; i++) {
      const frac = i / ticks;
      const gy = plotY + plotH - frac * plotH;
      ctx.strokeStyle = rgbaToCss(el.gridColor);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(plotX, gy);
      ctx.lineTo(plotX + plotW, gy);
      ctx.stroke();

      if (el.chartType !== 'bar') {
        ctx.fillStyle = rgbaToCss({ ...el.textColor, a: 0.72 });
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        const valLabel = Math.round(maxVal * frac).toLocaleString();
        ctx.fillText(valLabel, plotX - 8, gy);
      }
    }

    const catCount = Math.max(1, el.categories.length);
    const serCount = Math.max(1, el.series.length);

    if (el.chartType === 'column') {
      const groupW = plotW / catCount;
      const barW = Math.min(36, (groupW * 0.68) / serCount);
      for (let c = 0; c < catCount; c++) {
        const gStart = plotX + c * groupW + (groupW - barW * serCount) / 2;
        for (let s = 0; s < serCount; s++) {
          const val = Math.max(0, el.series[s].values[c] ?? 0);
          const bh = (val / maxVal) * plotH;
          const bx = gStart + s * barW + 1;
          const by = plotY + plotH - bh;
          ctx.beginPath();
          ctx.roundRect(bx, by, Math.max(3, barW - 2), bh, [3, 3, 0, 0]);
          ctx.fillStyle = rgbaToCss(el.series[s].color);
          ctx.fill();
          if (el.showDataLabels) {
            ctx.fillStyle = rgbaToCss(el.textColor);
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            ctx.font = `500 10px ${cssStack}`;
            ctx.fillText(val.toLocaleString(), bx + barW / 2 - 1, by - 3);
          }
        }
        ctx.fillStyle = rgbaToCss({ ...el.textColor, a: 0.85 });
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.font = `400 11px ${cssStack}`;
        ctx.fillText(el.categories[c], plotX + c * groupW + groupW / 2, plotY + plotH + 8);
      }
    } else if (el.chartType === 'bar') {
      const groupH = plotH / catCount;
      const barH = Math.min(26, (groupH * 0.68) / serCount);
      for (let c = 0; c < catCount; c++) {
        const gStart = plotY + c * groupH + (groupH - barH * serCount) / 2;
        for (let s = 0; s < serCount; s++) {
          const val = Math.max(0, el.series[s].values[c] ?? 0);
          const bw = (val / maxVal) * plotW;
          ctx.beginPath();
          ctx.roundRect(plotX, gStart + s * barH + 1, bw, Math.max(3, barH - 2), [0, 3, 3, 0]);
          ctx.fillStyle = rgbaToCss(el.series[s].color);
          ctx.fill();
        }
        ctx.fillStyle = rgbaToCss({ ...el.textColor, a: 0.85 });
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.font = `400 11px ${cssStack}`;
        ctx.fillText(el.categories[c], plotX - 8, plotY + c * groupH + groupH / 2);
      }
    } else {
      // line or area chart
      for (let s = 0; s < serCount; s++) {
        const ser = el.series[s];
        const pts = el.categories.map((_, c) => {
          const val = Math.max(0, ser.values[c] ?? 0);
          const px = catCount === 1 ? plotX + plotW / 2 : plotX + (c / (catCount - 1)) * plotW;
          const py = plotY + plotH - (val / maxVal) * plotH;
          return { x: px, y: py };
        });

        if (el.chartType === 'area' && pts.length > 0) {
          ctx.beginPath();
          ctx.moveTo(pts[0].x, plotY + plotH);
          pts.forEach((p) => ctx.lineTo(p.x, p.y));
          ctx.lineTo(pts[pts.length - 1].x, plotY + plotH);
          ctx.closePath();
          ctx.fillStyle = rgbaToCss({ ...ser.color, a: 0.18 });
          ctx.fill();
        }

        ctx.beginPath();
        pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.strokeStyle = rgbaToCss(ser.color);
        ctx.lineWidth = 2.5;
        ctx.stroke();

        pts.forEach((p) => {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          ctx.strokeStyle = rgbaToCss(ser.color);
          ctx.lineWidth = 2;
          ctx.stroke();
        });
      }

      ctx.fillStyle = rgbaToCss({ ...el.textColor, a: 0.85 });
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.font = `400 11px ${cssStack}`;
      el.categories.forEach((cat, c) => {
        const px = catCount === 1 ? plotX + plotW / 2 : plotX + (c / (catCount - 1)) * plotW;
        ctx.fillText(cat, px, plotY + plotH + 8);
      });
    }
  }

  // Legend
  if (el.showLegend && el.series.length > 0) {
    ctx.font = `500 11px ${cssStack}`;
    const itemWidths = el.series.map((s) => ctx.measureText(s.name).width + 24);
    const totalW = itemWidths.reduce((a, b) => a + b, 0) + (el.series.length - 1) * 14;
    let lx = x + (w - totalW) / 2;
    const ly = y + h - 20;
    for (let i = 0; i < el.series.length; i++) {
      ctx.fillStyle = rgbaToCss(el.series[i].color);
      ctx.fillRect(lx, ly + 1, 10, 10);
      ctx.fillStyle = rgbaToCss({ ...el.textColor, a: 0.85 });
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(el.series[i].name, lx + 15, ly);
      lx += itemWidths[i] + 14;
    }
  }

  ctx.restore();
}

async function drawElement(
  ctx: CanvasRenderingContext2D,
  el: SlideElement,
  textBoxes: SearchableTextBox[]
): Promise<void> {
  if (el.kind === 'shape' || el.kind === 'connector') {
    await drawShape(ctx, el, textBoxes);
  } else if (el.kind === 'image') {
    await drawImage(ctx, el);
  } else if (el.kind === 'table') {
    await drawTable(ctx, el, textBoxes);
  } else if (el.kind === 'chart') {
    drawChart(ctx, el, textBoxes);
  } else if (el.kind === 'group') {
    ctx.save();
    const { x, y, w, h, rotDeg, flipH, flipV } = el.transform;
    const cx = x + w / 2;
    const cy = y + h / 2;
    if (rotDeg || flipH || flipV) {
      ctx.translate(cx, cy);
      if (rotDeg) ctx.rotate((rotDeg * Math.PI) / 180);
      if (flipH || flipV) ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
      ctx.translate(-cx, -cy);
    }
    const sx = w / (el.chExtW || 1);
    const sy = h / (el.chExtH || 1);
    ctx.translate(x, y);
    ctx.scale(sx, sy);
    ctx.translate(-el.chOffX, -el.chOffY);
    for (const child of el.children) {
      await drawElement(ctx, child, textBoxes);
    }
    ctx.restore();
  }
}

export async function renderSlideToCanvas(
  slide: ParsedSlide,
  widthPx: number,
  heightPx: number,
  scale: number
): Promise<RenderSlideResult> {
  const start = performance.now();
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(widthPx * scale));
  canvas.height = Math.max(1, Math.round(heightPx * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.scale(scale, scale);

  // Fill white fallback base before slide background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, widthPx, heightPx);

  if (slide.background.type !== 'none') {
    ctx.beginPath();
    ctx.rect(0, 0, widthPx, heightPx);
    await drawFill(ctx, slide.background, 0, 0, widthPx, heightPx);
  }

  const textBoxes: SearchableTextBox[] = [];
  for (const el of slide.elements) {
    await drawElement(ctx, el, textBoxes);
  }

  return {
    canvas,
    textBoxes,
    renderTimeMs: Math.round(performance.now() - start),
  };
}
