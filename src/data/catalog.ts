import type {
  BoardThicknessPreset,
  BoxCategory,
  BoxStyleSpec,
  ElementPrintFinish,
  MaterialStock,
  SurfaceFinish,
  UnitSystem,
} from '../types/studio';

export const BOX_CATEGORIES: { id: BoxCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'boxes', label: 'Boxes' },
  { id: 'food', label: 'Food packaging' },
  { id: 'bags', label: 'Bags' },
  { id: 'pouches', label: 'Pouches' },
];

export const BOX_STYLES: BoxStyleSpec[] = [
  // ---- BOXES (10) ----
  {
    id: 'mailer-retf',
    name: 'Mailer Box',
    shortName: 'Mailer Box',
    category: 'boxes',
    description: 'Self-locking e-commerce mailer with double side walls, dust flaps, tuck ears, and printable inside lid.',
    defaultDimensions: { length: 240, width: 170, height: 75 },
    minDimensions: { length: 100, width: 80, height: 35 },
    maxDimensions: { length: 500, width: 400, height: 220 },
    defaultBoard: 'flute-e',
    defaultStock: 'white-matte',
    basePriceUsd: 1.85,
    moq: 100,
  },
  {
    id: 'rigid-magnetic',
    name: 'Magnetic Closure Box',
    shortName: 'Magnetic Box',
    category: 'boxes',
    description: 'Luxury hinged rigid box with wrap-around cover flap and concealed magnetic snap closure.',
    defaultDimensions: { length: 220, width: 165, height: 80 },
    minDimensions: { length: 100, width: 80, height: 40 },
    maxDimensions: { length: 420, width: 320, height: 180 },
    defaultBoard: 'rigid-2mm',
    defaultStock: 'white-matte',
    basePriceUsd: 5.4,
    moq: 50,
  },
  {
    id: 'carton-rte',
    name: 'Reverse Tuck End Box',
    shortName: 'Reverse Tuck',
    category: 'boxes',
    description: 'Retail folding carton with alternating top and bottom tuck flaps for optimal sheet efficiency.',
    defaultDimensions: { length: 95, width: 65, height: 155 },
    minDimensions: { length: 40, width: 30, height: 60 },
    maxDimensions: { length: 280, width: 200, height: 400 },
    defaultBoard: 'card-350',
    defaultStock: 'white-matte',
    basePriceUsd: 0.64,
    moq: 250,
  },
  {
    id: 'carton-ste',
    name: 'Straight Tuck End Box',
    shortName: 'Straight Tuck',
    category: 'boxes',
    description: 'Display folding carton with both tuck flaps hinged from the rear panel for clean front edges.',
    defaultDimensions: { length: 105, width: 65, height: 165 },
    minDimensions: { length: 45, width: 30, height: 60 },
    maxDimensions: { length: 300, width: 220, height: 420 },
    defaultBoard: 'card-350',
    defaultStock: 'white-matte',
    basePriceUsd: 0.72,
    moq: 250,
  },
  {
    id: 'auto-lock',
    name: 'Auto Lock Bottom Box',
    shortName: 'Auto Lock',
    category: 'boxes',
    description: 'Crash-lock bottom carton engineered to hold heavier bottles, jars, and retail goods securely.',
    defaultDimensions: { length: 110, width: 80, height: 165 },
    minDimensions: { length: 50, width: 40, height: 70 },
    maxDimensions: { length: 300, width: 220, height: 400 },
    defaultBoard: 'card-350',
    defaultStock: 'white-matte',
    basePriceUsd: 0.88,
    moq: 250,
  },
  {
    id: 'gable-box',
    name: 'Gable Box',
    shortName: 'Gable Box',
    category: 'boxes',
    description: 'Portable retail & gift box featuring an integrated pitched roof and die-cut carrying handle.',
    defaultDimensions: { length: 170, width: 110, height: 130 },
    minDimensions: { length: 90, width: 60, height: 70 },
    maxDimensions: { length: 320, width: 220, height: 260 },
    defaultBoard: 'card-350',
    defaultStock: 'white-matte',
    basePriceUsd: 1.15,
    moq: 100,
    hasHandles: true,
  },
  {
    id: 'rigid-twopiece',
    name: 'Two-Piece Rigid Box',
    shortName: 'Lid & Base',
    category: 'boxes',
    description: 'Classic telescopic setup box with a fitted top lid lifting smoothly off the rigid base tray.',
    defaultDimensions: { length: 200, width: 150, height: 75 },
    minDimensions: { length: 90, width: 70, height: 35 },
    maxDimensions: { length: 400, width: 320, height: 200 },
    defaultBoard: 'rigid-2mm',
    defaultStock: 'white-matte',
    basePriceUsd: 4.85,
    moq: 50,
  },
  {
    id: 'sleeve-tray',
    name: 'Sleeve & Tray Box',
    shortName: 'Sleeve Box',
    category: 'boxes',
    description: 'Matchbox-style outer wrap sleeve paired with a smooth sliding inner drawer tray.',
    defaultDimensions: { length: 180, width: 120, height: 55 },
    minDimensions: { length: 80, width: 60, height: 25 },
    maxDimensions: { length: 380, width: 280, height: 150 },
    defaultBoard: 'card-350',
    defaultStock: 'white-matte',
    basePriceUsd: 1.95,
    moq: 100,
  },
  {
    id: 'pillow-box',
    name: 'Pillow Box',
    shortName: 'Pillow Box',
    category: 'boxes',
    description: 'Curved cushion carton with interlocking crescent side flaps for jewelry, apparel & gifts.',
    defaultDimensions: { length: 150, width: 45, height: 100 },
    minDimensions: { length: 80, width: 25, height: 55 },
    maxDimensions: { length: 320, width: 95, height: 220 },
    defaultBoard: 'card-350',
    defaultStock: 'white-matte',
    basePriceUsd: 0.78,
    moq: 250,
  },
  {
    id: 'shipping-rsc',
    name: 'Shipping Box (RSC)',
    shortName: 'Shipping RSC',
    category: 'boxes',
    description: 'Regular slotted corrugated container engineered for fulfillment, transit, and stacking.',
    defaultDimensions: { length: 280, width: 200, height: 165 },
    minDimensions: { length: 140, width: 100, height: 80 },
    maxDimensions: { length: 700, width: 550, height: 550 },
    defaultBoard: 'flute-b',
    defaultStock: 'white-matte',
    basePriceUsd: 1.55,
    moq: 100,
  },
  {
    id: 'cigarette-box',
    name: 'Cigarette Box',
    shortName: 'Cigarette Box',
    category: 'boxes',
    description: 'Hinged flip-top pack with beveled side cut and inner thumb-notch collar insert.',
    defaultDimensions: { length: 82, width: 34, height: 126 },
    minDimensions: { length: 45, width: 18, height: 70 },
    maxDimensions: { length: 140, width: 65, height: 220 },
    defaultBoard: 'card-350',
    defaultStock: 'white-matte',
    basePriceUsd: 0.62,
    moq: 500,
  },
  {
    id: 'display-tray',
    name: 'Counter Display Tray',
    shortName: 'Display Tray',
    category: 'boxes',
    description: 'Kraft counter display tray with sloped side walls and rounded arched header card.',
    defaultDimensions: { length: 240, width: 115, height: 130 },
    minDimensions: { length: 120, width: 65, height: 70 },
    maxDimensions: { length: 420, width: 240, height: 260 },
    defaultBoard: 'flute-e',
    defaultStock: 'white-matte',
    basePriceUsd: 1.45,
    moq: 100,
  },
  {
    id: 'display-box',
    name: 'Retail Display Box',
    shortName: 'Display Box',
    category: 'boxes',
    description: 'Deep shelf display box with tall tapered header card and front U-scoop cutout.',
    defaultDimensions: { length: 110, width: 185, height: 115 },
    minDimensions: { length: 70, width: 100, height: 65 },
    maxDimensions: { length: 280, width: 320, height: 240 },
    defaultBoard: 'card-350',
    defaultStock: 'white-matte',
    basePriceUsd: 1.18,
    moq: 150,
  },
  {
    id: 'dispenser-box',
    name: 'Dispenser Display Box',
    shortName: 'Dispenser Box',
    category: 'boxes',
    description: 'Gravity-feed dispenser carton with arched front opening and curved bottom scoop tray.',
    defaultDimensions: { length: 150, width: 105, height: 225 },
    minDimensions: { length: 90, width: 60, height: 130 },
    maxDimensions: { length: 300, width: 220, height: 380 },
    defaultBoard: 'card-350',
    defaultStock: 'white-matte',
    basePriceUsd: 1.38,
    moq: 150,
  },
  {
    id: 'tear-display',
    name: 'Tear-Strip Display Box',
    shortName: 'Tear-Strip Box',
    category: 'boxes',
    description: 'Closed white tuck carton with curved perforated tear-away front display strip.',
    defaultDimensions: { length: 210, width: 135, height: 105 },
    minDimensions: { length: 110, width: 70, height: 55 },
    maxDimensions: { length: 380, width: 260, height: 220 },
    defaultBoard: 'card-350',
    defaultStock: 'white-matte',
    basePriceUsd: 1.15,
    moq: 150,
  },

  // ---- FOOD PACKAGING (4) ----
  {
    id: 'bakery-window',
    name: 'Cake / Bakery Window Box',
    shortName: 'Cake Window',
    category: 'food',
    description: 'Food-safe pastry & cake box featuring a hinged front-tuck lid and clear PET showcase window.',
    defaultDimensions: { length: 220, width: 220, height: 95 },
    minDimensions: { length: 120, width: 120, height: 55 },
    maxDimensions: { length: 420, width: 420, height: 200 },
    defaultBoard: 'card-350',
    defaultStock: 'white-matte',
    basePriceUsd: 1.25,
    moq: 100,
    hasWindow: true,
  },
  {
    id: 'pizza-box',
    name: 'Pizza Box',
    shortName: 'Pizza Box',
    category: 'food',
    description: 'Shallow E-flute clamshell pizza box with lock-in side ears and front tuck closure.',
    defaultDimensions: { length: 300, width: 300, height: 48 },
    minDimensions: { length: 180, width: 180, height: 32 },
    maxDimensions: { length: 500, width: 500, height: 75 },
    defaultBoard: 'flute-e',
    defaultStock: 'white-matte',
    basePriceUsd: 1.35,
    moq: 100,
  },
  {
    id: 'burger-box',
    name: 'Burger Clamshell Box',
    shortName: 'Burger Box',
    category: 'food',
    description: 'Tapered food-grade clamshell container with hinged lid and front tab lock for hot takeaway.',
    defaultDimensions: { length: 130, width: 130, height: 80 },
    minDimensions: { length: 90, width: 90, height: 55 },
    maxDimensions: { length: 240, width: 220, height: 130 },
    defaultBoard: 'card-350',
    defaultStock: 'white-matte',
    basePriceUsd: 0.48,
    moq: 250,
  },
  {
    id: 'fry-box',
    name: 'French Fry Box',
    shortName: 'Fry Box',
    category: 'food',
    description: 'Flared scoop carton with curved front edge and raised rounded back crest for quick service.',
    defaultDimensions: { length: 95, width: 52, height: 125 },
    minDimensions: { length: 65, width: 35, height: 85 },
    maxDimensions: { length: 150, width: 80, height: 190 },
    defaultBoard: 'card-350',
    defaultStock: 'white-matte',
    basePriceUsd: 0.34,
    moq: 500,
  },

  // ---- BAGS (2) ----
  {
    id: 'bag-carrier',
    name: 'Paper Carrier Bag',
    shortName: 'Carrier Bag',
    category: 'bags',
    description: 'Boutique retail bag with side gussets, reinforced turnover cuff, and twisted cord handles.',
    defaultDimensions: { length: 220, width: 100, height: 270 },
    minDimensions: { length: 120, width: 65, height: 150 },
    maxDimensions: { length: 450, width: 200, height: 480 },
    defaultBoard: 'card-350',
    defaultStock: 'white-matte',
    basePriceUsd: 1.4,
    moq: 100,
    hasHandles: true,
  },
  {
    id: 'bag-takeaway',
    name: 'Kraft Takeaway Bag',
    shortName: 'Takeaway Bag',
    category: 'bags',
    description: 'Flat-bottom SOS takeaway bag with side gussets and folded cuff for cafés & restaurants.',
    defaultDimensions: { length: 210, width: 130, height: 260 },
    minDimensions: { length: 120, width: 70, height: 160 },
    maxDimensions: { length: 400, width: 220, height: 420 },
    defaultBoard: 'card-350',
    defaultStock: 'white-matte',
    basePriceUsd: 0.62,
    moq: 250,
  },

  // ---- POUCHES (4) ----
  {
    id: 'pouch-standup',
    name: 'Stand-Up Pouch',
    shortName: 'Stand-Up Pouch',
    category: 'pouches',
    description: 'Resealable doypack stand-up pouch with curved bottom gusset, tear notches, and zipper seal.',
    defaultDimensions: { length: 150, width: 85, height: 230 },
    minDimensions: { length: 85, width: 45, height: 120 },
    maxDimensions: { length: 280, width: 140, height: 380 },
    defaultBoard: 'film-120',
    defaultStock: 'white-matte',
    basePriceUsd: 0.56,
    moq: 500,
    isPouch: true,
  },
  {
    id: 'pouch-flatbottom',
    name: 'Flat Bottom Pouch',
    shortName: 'Flat Bottom',
    category: 'pouches',
    description: '5-panel box pouch with flat stable base and side gussets for coffee, snacks & supplements.',
    defaultDimensions: { length: 130, width: 80, height: 235 },
    minDimensions: { length: 80, width: 50, height: 140 },
    maxDimensions: { length: 240, width: 140, height: 360 },
    defaultBoard: 'film-120',
    defaultStock: 'white-matte',
    basePriceUsd: 0.84,
    moq: 500,
    isPouch: true,
  },
  {
    id: 'pouch-threesideseal',
    name: 'Three-Side Seal Pouch',
    shortName: '3-Side Seal',
    category: 'pouches',
    description: 'Lay-flat barrier sachet / mylar pouch sealed on three edges with clean tear notches.',
    defaultDimensions: { length: 130, width: 18, height: 190 },
    minDimensions: { length: 60, width: 8, height: 80 },
    maxDimensions: { length: 280, width: 40, height: 360 },
    defaultBoard: 'film-120',
    defaultStock: 'white-matte',
    basePriceUsd: 0.36,
    moq: 500,
    isPouch: true,
  },
  {
    id: 'pouch-spout',
    name: 'Spout Pouch',
    shortName: 'Spout Pouch',
    category: 'pouches',
    description: 'Stand-up liquid barrier pouch fitted with a top center threaded pouring spout and screw cap.',
    defaultDimensions: { length: 140, width: 78, height: 225 },
    minDimensions: { length: 85, width: 45, height: 130 },
    maxDimensions: { length: 260, width: 130, height: 340 },
    defaultBoard: 'film-120',
    defaultStock: 'white-matte',
    basePriceUsd: 0.79,
    moq: 500,
    isPouch: true,
  },
];

export const MATERIAL_STOCKS: MaterialStock[] = [
  {
    id: 'white-matte',
    name: 'White Matte',
    description: 'Crisp bright white stock',
    baseColor: '#F5F5F3',
    insideDefaultColor: '#ECECE8',
    edgeColor: '#DADAD3',
    roughness: 0.74,
    textureKind: 'smooth',
    priceMultiplier: 1.04,
    recommendedFor: ['boxes', 'food', 'bags', 'pouches'],
  },
  {
    id: 'kraft',
    name: 'Natural Kraft',
    description: 'Unbleached organic fibers',
    baseColor: '#C49A6C',
    insideDefaultColor: '#BA8F60',
    edgeColor: '#9E7346',
    roughness: 0.9,
    textureKind: 'kraft',
    priceMultiplier: 1.0,
    recommendedFor: ['boxes', 'food', 'bags', 'pouches'],
  },
  {
    id: 'white-gloss',
    name: 'Gloss White',
    description: 'Smooth coated art stock',
    baseColor: '#FFFFFF',
    insideDefaultColor: '#F1F2EE',
    edgeColor: '#E2E4DE',
    roughness: 0.28,
    textureKind: 'smooth',
    priceMultiplier: 1.12,
    recommendedFor: ['boxes', 'food', 'pouches'],
  },
  {
    id: 'black-matte',
    name: 'Obsidian Black',
    description: 'Deep dyed luxury black',
    baseColor: '#1E2228',
    insideDefaultColor: '#252930',
    edgeColor: '#16191E',
    roughness: 0.8,
    textureKind: 'smooth',
    priceMultiplier: 1.2,
    recommendedFor: ['boxes', 'bags', 'pouches'],
  },
  {
    id: 'cream-linen',
    name: 'Ivory Linen',
    description: 'Tactile woven cotton finish',
    baseColor: '#EFE9DD',
    insideDefaultColor: '#E6DFD1',
    edgeColor: '#D4CCB9',
    roughness: 0.86,
    textureKind: 'linen',
    priceMultiplier: 1.18,
    recommendedFor: ['boxes', 'bags'],
  },
  {
    id: 'sage-board',
    name: 'Botanical Sage',
    description: 'Muted eucalyptus dyed board',
    baseColor: '#7A8E7B',
    insideDefaultColor: '#E8ECE6',
    edgeColor: '#637564',
    roughness: 0.84,
    textureKind: 'linen',
    priceMultiplier: 1.16,
    recommendedFor: ['boxes', 'pouches'],
  },
  {
    id: 'navy-board',
    name: 'Midnight Navy',
    description: 'Tailored deep indigo stock',
    baseColor: '#1E2C42',
    insideDefaultColor: '#E8ECF2',
    edgeColor: '#162133',
    roughness: 0.82,
    textureKind: 'smooth',
    priceMultiplier: 1.18,
    recommendedFor: ['boxes', 'bags', 'pouches'],
  },
  {
    id: 'corrugated-kraft',
    name: 'Corrugated Kraft',
    description: 'Heavy ribbed linerboard',
    baseColor: '#B88D5E',
    insideDefaultColor: '#AD8254',
    edgeColor: '#8B6238',
    roughness: 0.94,
    textureKind: 'corrugated',
    priceMultiplier: 0.96,
    recommendedFor: ['boxes', 'food'],
  },
  {
    id: 'mylar-silver',
    name: 'Metallic Foil (Mylar)',
    description: 'Brushed barrier foil film',
    baseColor: '#CFD5DC',
    insideDefaultColor: '#BCC4CE',
    edgeColor: '#9AA4B0',
    roughness: 0.24,
    metalness: 0.82,
    textureKind: 'metallic',
    priceMultiplier: 1.24,
    recommendedFor: ['pouches'],
  },
  {
    id: 'mylar-matte',
    name: 'Soft Matte Film',
    description: 'Barrier pouch laminate',
    baseColor: '#E7E7E4',
    insideDefaultColor: '#DCDCD8',
    edgeColor: '#C4C4BE',
    roughness: 0.62,
    textureKind: 'smooth',
    priceMultiplier: 1.14,
    recommendedFor: ['pouches'],
  },
  {
    id: 'greyboard',
    name: 'Recycled Grey',
    description: '100% post-consumer board',
    baseColor: '#9EA2A5',
    insideDefaultColor: '#929699',
    edgeColor: '#7B7F82',
    roughness: 0.92,
    textureKind: 'recycled',
    priceMultiplier: 1.04,
    recommendedFor: ['boxes'],
  },
];

export const BOARD_THICKNESS_PRESETS: BoardThicknessPreset[] = [
  {
    id: 'film-120',
    name: 'Barrier Film (120 µm)',
    shortLabel: '0.12mm',
    thicknessMm: 0.3,
    description: 'Multi-layer flexible laminate for pouches & sachets',
    isFluted: false,
  },
  {
    id: 'card-350',
    name: 'Folding Carton (350 gsm)',
    shortLabel: '0.5mm',
    thicknessMm: 0.6,
    description: 'Sleek solid board for cartons, food, bags & pillows',
    isFluted: false,
  },
  {
    id: 'flute-f',
    name: 'F-Flute Micro',
    shortLabel: '0.8mm',
    thicknessMm: 0.9,
    description: 'Ultra-thin corrugated for compact luxury mailers',
    isFluted: true,
  },
  {
    id: 'flute-e',
    name: 'E-Flute Corrugated',
    shortLabel: '1.6mm',
    thicknessMm: 1.8,
    description: 'Standard mailer & pizza strength with crisp print',
    isFluted: true,
  },
  {
    id: 'flute-b',
    name: 'B-Flute Corrugated',
    shortLabel: '3.0mm',
    thicknessMm: 3.0,
    description: 'Crush-resistant wall for shipping cartons',
    isFluted: true,
  },
  {
    id: 'flute-c',
    name: 'C-Flute Heavy Duty',
    shortLabel: '4.0mm',
    thicknessMm: 4.0,
    description: 'Maximum cushioning for heavy parcels',
    isFluted: true,
  },
  {
    id: 'rigid-2mm',
    name: 'Rigid Greyboard Core',
    shortLabel: '2.2mm',
    thicknessMm: 2.4,
    description: 'Non-folding wrapped core for luxury gift boxes',
    isFluted: false,
  },
];

export const SURFACE_FINISHES: SurfaceFinish[] = [
  {
    id: 'matte',
    name: 'Matte Lamination',
    description: 'Smooth low-glare finish',
    roughness: 0.72,
    clearcoat: 0.04,
    clearcoatRoughness: 0.7,
    pricePerUnitDelta: 0.0,
  },
  {
    id: 'soft-touch',
    name: 'Soft-Touch Velvet',
    description: 'Ultra-matte suede feel',
    roughness: 0.92,
    clearcoat: 0.0,
    clearcoatRoughness: 0.95,
    pricePerUnitDelta: 0.24,
  },
  {
    id: 'gloss',
    name: 'Gloss Lamination',
    description: 'High-shine retail sheen',
    roughness: 0.2,
    clearcoat: 0.82,
    clearcoatRoughness: 0.12,
    pricePerUnitDelta: 0.08,
  },
  {
    id: 'uncoated',
    name: 'Uncoated Natural',
    description: 'Raw tactile paper',
    roughness: 0.94,
    clearcoat: 0.0,
    clearcoatRoughness: 1.0,
    pricePerUnitDelta: -0.04,
  },
];

export const PRINT_FINISH_OPTIONS: {
  id: ElementPrintFinish;
  name: string;
  swatch: string;
  metalness: number;
  roughness: number;
  bumpDelta: number;
  previewHex?: string;
}[] = [
  { id: 'standard', name: 'Standard Ink', swatch: '#334155', metalness: 0.0, roughness: 0.65, bumpDelta: 0 },
  {
    id: 'gold-foil',
    name: 'Gold Foil',
    swatch: 'linear-gradient(135deg, #F6DC8D 0%, #C59B38 50%, #F0D278 100%)',
    metalness: 0.96,
    roughness: 0.16,
    bumpDelta: 0.18,
    previewHex: '#D4AF37',
  },
  {
    id: 'silver-foil',
    name: 'Silver Foil',
    swatch: 'linear-gradient(135deg, #F1F5F9 0%, #94A3B8 50%, #E2E8F0 100%)',
    metalness: 0.97,
    roughness: 0.14,
    bumpDelta: 0.18,
    previewHex: '#CBD5E1',
  },
  {
    id: 'rose-foil',
    name: 'Rose Gold Foil',
    swatch: 'linear-gradient(135deg, #F6D5C9 0%, #C8846D 50%, #ECC0AF 100%)',
    metalness: 0.95,
    roughness: 0.18,
    bumpDelta: 0.18,
    previewHex: '#D49A89',
  },
  {
    id: 'copper-foil',
    name: 'Copper Foil',
    swatch: 'linear-gradient(135deg, #F0B68A 0%, #9C5A2C 50%, #DF9B68 100%)',
    metalness: 0.95,
    roughness: 0.2,
    bumpDelta: 0.18,
    previewHex: '#B87333',
  },
  {
    id: 'spot-uv',
    name: 'Spot UV Gloss',
    swatch: 'linear-gradient(135deg, #E2E8F0 0%, #475569 50%, #94A3B8 100%)',
    metalness: 0.08,
    roughness: 0.05,
    bumpDelta: 0.28,
  },
  { id: 'emboss', name: 'Raised Emboss', swatch: '#CBD5E1', metalness: 0.0, roughness: 0.72, bumpDelta: 0.85 },
  { id: 'deboss', name: 'Debossed Press', swatch: '#64748B', metalness: 0.0, roughness: 0.82, bumpDelta: -0.85 },
];

export const CURATED_COLOR_SWATCHES = [
  '#FFFFFF',
  '#F5F0E6',
  '#E8DFD1',
  '#C49A6C',
  '#9E7346',
  '#D6DCE0',
  '#7A8E7B',
  '#2F4838',
  '#1F3A52',
  '#1E2228',
  '#0F172A',
  '#B85D43',
  '#D4A373',
  '#C97C7C',
  '#6B5B95',
  '#0D9488',
];

export const FONT_OPTIONS = [
  { id: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans' },
  { id: 'Outfit', label: 'Outfit' },
  { id: 'DM Sans', label: 'DM Sans' },
  { id: 'Playfair Display', label: 'Playfair Display' },
  { id: 'Cormorant Garamond', label: 'Cormorant Garamond' },
  { id: 'JetBrains Mono', label: 'JetBrains Mono' },
];

export const SIZE_PRESETS: Record<string, { label: string; length: number; width: number; height: number }[]> = {
  boxes: [
    { label: 'Compact Mailer', length: 180, width: 130, height: 60 },
    { label: 'Standard Mailer', length: 240, width: 170, height: 75 },
    { label: 'Retail Carton', length: 110, width: 70, height: 170 },
    { label: 'Apparel Box', length: 320, width: 240, height: 75 },
  ],
  food: [
    { label: 'Single Burger', length: 130, width: 130, height: 80 },
    { label: '8" Cake Box', length: 220, width: 220, height: 95 },
    { label: '12" Pizza Box', length: 305, width: 305, height: 48 },
    { label: 'Large Fry Scoop', length: 100, width: 55, height: 135 },
  ],
  bags: [
    { label: 'Mini Boutique', length: 160, width: 85, height: 200 },
    { label: 'Standard Retail', length: 220, width: 100, height: 270 },
    { label: 'Takeaway SOS', length: 210, width: 130, height: 260 },
  ],
  pouches: [
    { label: '100g Sample', length: 110, width: 65, height: 170 },
    { label: '250g Standard', length: 150, width: 85, height: 230 },
    { label: '500g Family', length: 180, width: 100, height: 275 },
    { label: '1kg Bulk', length: 220, width: 115, height: 320 },
  ],
};

export function getBoxStyle(id: string): BoxStyleSpec {
  return BOX_STYLES.find((s) => s.id === id) || BOX_STYLES[0];
}

export function getMaterialStock(id: string): MaterialStock {
  return MATERIAL_STOCKS.find((m) => m.id === id) || MATERIAL_STOCKS[0];
}

export function getBoardThickness(id: string): BoardThicknessPreset {
  return BOARD_THICKNESS_PRESETS.find((b) => b.id === id) || BOARD_THICKNESS_PRESETS[3];
}

export function getSurfaceFinish(id: string): SurfaceFinish {
  return SURFACE_FINISHES.find((f) => f.id === id) || SURFACE_FINISHES[0];
}

export function getPrintFinish(id: ElementPrintFinish) {
  return PRINT_FINISH_OPTIONS.find((p) => p.id === id) || PRINT_FINISH_OPTIONS[0];
}

export function mmToUnit(mm: number, unit: UnitSystem): number {
  if (unit === 'cm') return Number((mm / 10).toFixed(1));
  if (unit === 'in') return Number((mm / 25.4).toFixed(2));
  return Math.round(mm);
}

export function unitToMm(val: number, unit: UnitSystem): number {
  if (unit === 'cm') return val * 10;
  if (unit === 'in') return val * 25.4;
  return val;
}

export function formatDim(mm: number, unit: UnitSystem): string {
  if (unit === 'cm') return `${(mm / 10).toFixed(1)} cm`;
  if (unit === 'in') return `${(mm / 25.4).toFixed(2)} in`;
  return `${Math.round(mm)} mm`;
}

export function estimateUnitPrice(
  styleId: string,
  dims: { length: number; width: number; height: number },
  stockId: string,
  finishId: string,
  qty: number,
  hasFoil: boolean,
  hasWindow: boolean
): number {
  const style = getBoxStyle(styleId);
  const stock = getMaterialStock(stockId);
  const finish = getSurfaceFinish(finishId);
  const surfaceAreaSqm =
    (2 * (dims.length * dims.width + dims.length * dims.height + dims.width * dims.height)) /
    1_000_000;
  const defaultArea =
    (2 *
      (style.defaultDimensions.length * style.defaultDimensions.width +
        style.defaultDimensions.length * style.defaultDimensions.height +
        style.defaultDimensions.width * style.defaultDimensions.height)) /
    1_000_000;
  const sizeFactor = Math.max(0.65, Math.min(2.6, Math.pow(surfaceAreaSqm / defaultArea, 0.72)));

  let qtyDiscount = 1.0;
  if (qty >= 10000) qtyDiscount = 0.42;
  else if (qty >= 5000) qtyDiscount = 0.49;
  else if (qty >= 2500) qtyDiscount = 0.56;
  else if (qty >= 1000) qtyDiscount = 0.65;
  else if (qty >= 500) qtyDiscount = 0.76;
  else if (qty >= 250) qtyDiscount = 0.87;
  else if (qty >= 100) qtyDiscount = 1.0;
  else qtyDiscount = 1.28;

  const foilAdd = hasFoil ? 0.24 : 0;
  const windowAdd = hasWindow ? 0.14 : 0;
  const raw =
    (style.basePriceUsd * sizeFactor * stock.priceMultiplier + finish.pricePerUnitDelta + foilAdd + windowAdd) *
    qtyDiscount;
  return Math.max(0.28, Number(raw.toFixed(2)));
}
