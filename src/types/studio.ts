export type BoxCategory =
  | 'all'
  | 'boxes'
  | 'food'
  | 'bags'
  | 'pouches';

export type BoxStyleId =
  // Boxes (10)
  | 'mailer-retf'
  | 'rigid-magnetic'
  | 'carton-rte'
  | 'carton-ste'
  | 'auto-lock'
  | 'gable-box'
  | 'rigid-twopiece'
  | 'sleeve-tray'
  | 'pillow-box'
  | 'shipping-rsc'
  | 'cigarette-box'
  | 'display-tray'
  | 'display-box'
  | 'dispenser-box'
  | 'tear-display'
  // Food packaging (4)
  | 'bakery-window'
  | 'pizza-box'
  | 'burger-box'
  | 'fry-box'
  // Bags (2)
  | 'bag-carrier'
  | 'bag-takeaway'
  // Pouches (4)
  | 'pouch-standup'
  | 'pouch-flatbottom'
  | 'pouch-threesideseal'
  | 'pouch-spout';

export type UnitSystem = 'mm' | 'cm' | 'in';

export type MaterialStockId =
  | 'white-matte'
  | 'kraft'
  | 'white-gloss'
  | 'black-matte'
  | 'cream-linen'
  | 'sage-board'
  | 'navy-board'
  | 'greyboard'
  | 'corrugated-kraft'
  | 'mylar-silver'
  | 'mylar-matte';

export type SurfaceFinishId = 'matte' | 'soft-touch' | 'gloss' | 'uncoated';

export type BoardThicknessId =
  | 'film-120'
  | 'card-350'
  | 'flute-f'
  | 'flute-e'
  | 'flute-b'
  | 'flute-c'
  | 'rigid-2mm';

export type ElementPrintFinish =
  | 'standard'
  | 'gold-foil'
  | 'silver-foil'
  | 'rose-foil'
  | 'copper-foil'
  | 'spot-uv'
  | 'emboss'
  | 'deboss';

export type FaceSide = 'outside' | 'inside';

export type ViewMode = 'split' | '2d' | '3d';

export type SidebarTab =
  | 'style'
  | 'size'
  | 'upload'
  | 'text'
  | 'shapes'
  | 'qr'
  | 'colour'
  | 'finish'
  | 'quote';

export type CameraPreset =
  | 'front'
  | 'back'
  | 'left'
  | 'right'
  | 'top'
  | 'bottom'
  | 'hero';

export type BackdropTheme = 'studio' | 'warm' | 'paper' | 'slate';

export interface Dimensions {
  length: number;
  width: number;
  height: number;
}

export interface MaterialStock {
  id: MaterialStockId;
  name: string;
  description: string;
  baseColor: string;
  insideDefaultColor: string;
  edgeColor: string;
  roughness: number;
  metalness?: number;
  textureKind: 'kraft' | 'smooth' | 'linen' | 'recycled' | 'corrugated' | 'metallic';
  priceMultiplier: number;
  recommendedFor: BoxCategory[];
}

export interface BoardThicknessPreset {
  id: BoardThicknessId;
  name: string;
  shortLabel: string;
  thicknessMm: number;
  description: string;
  isFluted: boolean;
}

export interface SurfaceFinish {
  id: SurfaceFinishId;
  name: string;
  description: string;
  roughness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  pricePerUnitDelta: number;
}

export interface BoxStyleSpec {
  id: BoxStyleId;
  name: string;
  shortName: string;
  category: BoxCategory;
  description: string;
  defaultDimensions: Dimensions;
  minDimensions: Dimensions;
  maxDimensions: Dimensions;
  defaultBoard: BoardThicknessId;
  defaultStock: MaterialStockId;
  basePriceUsd: number;
  moq: number;
  hasWindow?: boolean;
  hasHandles?: boolean;
  isPouch?: boolean;
}

export interface PanelRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DielinePanel {
  id: string;
  name: string;
  shortLabel: string;
  x: number;
  y: number;
  w: number;
  h: number;
  svgPath?: string;
  isPrintable: boolean;
  hasWindow?: boolean;
  windowRect?: PanelRect;
  /** Rotate label vertically inside narrow tall panels (like Stand-Up Pouch FRONT / BACK) */
  labelVertical?: boolean;
  role: 'base' | 'wall' | 'lid' | 'flap' | 'tuck' | 'tab' | 'spine' | 'handle';
}

export interface DielineLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** 'fold' draws warm terracotta/teal dashed, 'detail' draws subtle dashed (zipper, gusset arc) */
  kind?: 'fold' | 'detail';
}

export interface DielineCurve {
  d: string;
  kind: 'fold' | 'detail' | 'cut';
}

export interface DielineAnnotation {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  label: string;
  axis: 'h' | 'v';
  offset: number;
}

export interface DielineLayout {
  styleId: BoxStyleId;
  dimensions: Dimensions;
  boardThicknessMm: number;
  totalWidth: number;
  totalHeight: number;
  bleedMm: number;
  panels: DielinePanel[];
  cutPaths: string[];
  /** Main structural fold paths (teal/terracotta) for authentic Pack Arrow thumbs */
  flapCutPaths: string[];
  creaseLines: DielineLine[];
  detailPaths: DielineCurve[];
  bleedPaths: string[];
  annotations: DielineAnnotation[];
  windowCutPaths: string[];
}

export type ArtworkElementType = 'text' | 'image' | 'icon' | 'shape' | 'barcode';

export interface BaseArtworkElement {
  id: string;
  type: ArtworkElementType;
  panelId: string;
  face: FaceSide;
  nx: number;
  ny: number;
  nw: number;
  nh: number;
  rotation: number;
  opacity: number;
  printFinish: ElementPrintFinish;
  locked?: boolean;
  label?: string;
}

export interface TextElement extends BaseArtworkElement {
  type: 'text';
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: 400 | 500 | 600 | 700;
  fontStyle: 'normal' | 'italic';
  color: string;
  align: 'left' | 'center' | 'right';
  letterSpacing: number;
  lineHeight: number;
}

export interface ImageElement extends BaseArtworkElement {
  type: 'image';
  src: string;
  naturalWidth: number;
  naturalHeight: number;
  fit: 'contain' | 'cover';
}

export interface IconElement extends BaseArtworkElement {
  type: 'icon';
  iconId: string;
  color: string;
}

export interface ShapeElement extends BaseArtworkElement {
  type: 'shape';
  shapeKind: 'rect' | 'circle' | 'pill' | 'line' | 'border-frame';
  fill: string;
  stroke: string;
  strokeWidth: number;
  cornerRadius: number;
}

export interface BarcodeElement extends BaseArtworkElement {
  type: 'barcode';
  code: string;
  color: string;
  backgroundColor: string;
  showText: boolean;
  kind: 'barcode' | 'qr';
}

export type ArtworkElement =
  | TextElement
  | ImageElement
  | IconElement
  | ShapeElement
  | BarcodeElement;

export interface BoxDesignState {
  id: string;
  name: string;
  styleId: BoxStyleId;
  dimensions: Dimensions;
  unit: UnitSystem;
  boardThicknessId: BoardThicknessId;
  outsideStockId: MaterialStockId;
  insideStockId: MaterialStockId;
  surfaceFinishId: SurfaceFinishId;
  panelColors: Record<string, string>;
  outsideBaseColor: string | null;
  insideBaseColor: string | null;
  elements: ArtworkElement[];
  windowEnabled: boolean;
  handleColor: string;
  updatedAt: number;
}

export interface TemplatePreset {
  id: string;
  name: string;
  subtitle: string;
  category: BoxCategory;
  accentHex: string;
  previewBg: string;
  state: Omit<BoxDesignState, 'id' | 'updatedAt'>;
}

export interface DielineLayerVisibility {
  cut: boolean;
  fold: boolean;
  bleed: boolean;
  safe: boolean;
  labels: boolean;
  artwork: boolean;
  dimensions: boolean;
}
