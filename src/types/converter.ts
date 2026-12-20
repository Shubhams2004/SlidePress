export type JobStatus = 'queued' | 'parsing' | 'rendering' | 'encoding' | 'done' | 'error';

export type LogLevel = 'info' | 'success' | 'warn' | 'error';

export interface ConversionLogEntry {
  id: string;
  timestamp: string;
  jobId?: string;
  fileName?: string;
  level: LogLevel;
  stage: string;
  message: string;
  detail?: string;
  durationMs?: number;
}

export type FontSourceType = 'embedded' | 'uploaded' | 'local' | 'fallback';

export interface FontAuditEntry {
  family: string;
  resolvedFamily: string;
  source: FontSourceType;
  usageCount: number;
  variants: string[];
  fileName?: string;
}

export interface UploadedFontRecord {
  id: string;
  family: string;
  fileName: string;
  weight: string;
  style: string;
  sizeBytes: number;
  loadedAt: string;
}

export type QualityPreset = 'standard' | 'high' | 'print';
export type ImageFormat = 'jpeg' | 'png';

export interface ConversionOptions {
  quality: QualityPreset;
  imageFormat: ImageFormat;
  searchableText: boolean;
  includeHiddenSlides: boolean;
  includeNotes: boolean;
  autoConvert: boolean;
  fitPageMode: 'slide' | 'a4-landscape' | 'letter-landscape';
}

export interface SlidePreviewItem {
  index: number;
  slideNumber: number;
  title: string;
  thumbnailDataUrl: string;
  widthPx: number;
  heightPx: number;
  fontsUsed: string[];
  notesText?: string;
  hidden: boolean;
  renderTimeMs: number;
}

export interface ConversionJob {
  id: string;
  file: File;
  fileName: string;
  fileSizeBytes: number;
  status: JobStatus;
  stageLabel: string;
  progress: number; // 0..100
  selected: boolean;
  slideCount?: number;
  exportedSlideCount?: number;
  slideWidthInches?: number;
  slideHeightInches?: number;
  fontsAudit: FontAuditEntry[];
  slides: SlidePreviewItem[];
  pdfBlob?: Blob;
  pdfSizeBytes?: number;
  errorMessage?: string;
  startedAt?: number;
  completedAt?: number;
  durationMs?: number;
  author?: string;
  deckTitle?: string;
  mediaCount?: number;
}

/* ============================================================
   Parsed OpenXML Presentation Model (in-memory intermediate)
   ============================================================ */

export interface RGBA {
  r: number;
  g: number;
  b: number;
  a: number; // 0..1
}

export interface GradientStop {
  pos: number; // 0..1
  color: RGBA;
}

export interface FillStyle {
  type: 'none' | 'solid' | 'gradient' | 'image';
  color?: RGBA;
  gradient?: {
    kind: 'linear' | 'radial';
    angleDeg: number; // OOXML linear angle in degrees
    stops: GradientStop[];
  };
  imageUrl?: string;
  imageAlpha?: number;
  stretch?: boolean;
  tile?: boolean;
}

export interface StrokeStyle {
  widthPt: number;
  fill: FillStyle;
  dash: 'solid' | 'dash' | 'dot' | 'dashDot' | 'sysDash' | 'sysDot';
  headArrow?: boolean;
  tailArrow?: boolean;
  cap?: 'butt' | 'round' | 'square';
  join?: 'round' | 'bevel' | 'miter';
}

export interface ShadowStyle {
  color: RGBA;
  blurPt: number;
  offsetXPt: number;
  offsetYPt: number;
}

export interface Transform {
  x: number; // px at base 96dpi (1 inch = 96px)
  y: number;
  w: number;
  h: number;
  rotDeg: number;
  flipH: boolean;
  flipV: boolean;
}

export interface TextRun {
  text: string;
  fontFamily: string;
  fontSizePt: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strikethrough: boolean;
  baseline: number; // 0 normal, >0 super, <0 sub
  color: RGBA;
  highlight?: RGBA;
  letterSpacingPt: number;
  isLineBreak?: boolean;
}

export interface Paragraph {
  runs: TextRun[];
  align: 'left' | 'center' | 'right' | 'justify';
  level: number;
  marginLeftPx: number;
  indentPx: number;
  lineSpacingMult: number; // e.g., 1.15
  lineSpacingPt?: number; // exact pt override if specified
  spaceBeforePt: number;
  spaceAfterPt: number;
  bulletChar?: string;
  bulletAutoNum?: boolean;
  bulletAutoNumStart?: number;
  bulletColor?: RGBA;
  bulletSizePct?: number;
  bulletFont?: string;
  defaultRunStyle?: Partial<TextRun>;
}

export interface TextBody {
  paragraphs: Paragraph[];
  anchor: 'top' | 'middle' | 'bottom';
  marginLeftPx: number;
  marginRightPx: number;
  marginTopPx: number;
  marginBottomPx: number;
  wrap: boolean;
  autoFit: 'none' | 'normal' | 'shape';
  fontScale: number; // normAutofit fontScale (default 1)
  lnSpcReduction: number; // default 0
  vert?: 'horz' | 'vert' | 'vert270';
}

export type PathCommand =
  | { type: 'M'; x: number; y: number }
  | { type: 'L'; x: number; y: number }
  | { type: 'C'; x1: number; y1: number; x2: number; y2: number; x: number; y: number }
  | { type: 'Q'; x1: number; y1: number; x: number; y: number }
  | { type: 'Z' };

export interface CustomPath {
  w: number;
  h: number;
  commands: PathCommand[];
  fill: boolean;
  stroke: boolean;
}

export interface ShapeElement {
  kind: 'shape' | 'connector';
  id: string;
  transform: Transform;
  presetGeom: string;
  adjustValues: Record<string, number>;
  customPaths?: CustomPath[];
  fill: FillStyle;
  stroke?: StrokeStyle;
  shadow?: ShadowStyle;
  textBody?: TextBody;
  placeholderType?: string;
}

export interface ImageElement {
  kind: 'image';
  id: string;
  transform: Transform;
  imageUrl: string;
  alpha: number;
  crop?: { l: number; t: number; r: number; b: number }; // 0..1 fractions
  presetGeom?: string;
  stroke?: StrokeStyle;
  shadow?: ShadowStyle;
}

export interface TableCell {
  textBody?: TextBody;
  fill: FillStyle;
  borderTop?: StrokeStyle;
  borderRight?: StrokeStyle;
  borderBottom?: StrokeStyle;
  borderLeft?: StrokeStyle;
  gridSpan: number;
  rowSpan: number;
  hMerge: boolean;
  vMerge: boolean;
  marginLeftPx: number;
  marginRightPx: number;
  marginTopPx: number;
  marginBottomPx: number;
  anchor: 'top' | 'middle' | 'bottom';
}

export interface TableElement {
  kind: 'table';
  id: string;
  transform: Transform;
  colWidths: number[]; // px
  rowHeights: number[]; // px
  rows: TableCell[][];
}

export interface ChartSeries {
  name: string;
  values: number[];
  color: RGBA;
}

export interface ChartElement {
  kind: 'chart';
  id: string;
  transform: Transform;
  chartType: 'bar' | 'column' | 'line' | 'pie' | 'doughnut' | 'area';
  title?: string;
  categories: string[];
  series: ChartSeries[];
  showLegend: boolean;
  showDataLabels: boolean;
  legendPos: 't' | 'b' | 'l' | 'r';
  fill: FillStyle;
  stroke?: StrokeStyle;
  textColor: RGBA;
  gridColor: RGBA;
  fontFamily: string;
}

export interface GroupElement {
  kind: 'group';
  id: string;
  transform: Transform;
  chOffX: number;
  chOffY: number;
  chExtW: number;
  chExtH: number;
  children: SlideElement[];
}

export type SlideElement =
  | ShapeElement
  | ImageElement
  | TableElement
  | ChartElement
  | GroupElement;

export interface ParsedSlide {
  index: number;
  slideNumber: number;
  title: string;
  hidden: boolean;
  background: FillStyle;
  elements: SlideElement[];
  notesText?: string;
  fontsUsed: string[];
}

export interface ThemeData {
  name: string;
  colors: Record<string, RGBA>;
  majorFont: string;
  minorFont: string;
}

export interface ParsedPresentation {
  title: string;
  author: string;
  widthInches: number;
  heightInches: number;
  widthPx: number; // at 96 dpi
  heightPx: number;
  theme: ThemeData;
  slides: ParsedSlide[];
  embeddedFontNames: string[];
  fontAudit: FontAuditEntry[];
  mediaCount: number;
  objectUrls: string[];
}

export interface SearchableTextBox {
  text: string;
  xPt: number;
  yPt: number;
  fontSizePt: number;
  widthPt: number;
}
