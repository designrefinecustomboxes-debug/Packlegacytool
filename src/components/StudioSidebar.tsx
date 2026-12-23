import { useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bookmark,
  Box,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Copy,
  ImagePlus,
  Lock,
  Palette,
  QrCode,
  Ruler,
  Search,
  Shapes,
  Sparkles,
  Trash2,
  Type,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import {
  BOARD_THICKNESS_PRESETS,
  BOX_CATEGORIES,
  BOX_STYLES,
  CURATED_COLOR_SWATCHES,
  FONT_OPTIONS,
  MATERIAL_STOCKS,
  PRINT_FINISH_OPTIONS,
  SIZE_PRESETS,
  SURFACE_FINISHES,
  estimateUnitPrice,
  getBoardThickness,
  getBoxStyle,
  getMaterialStock,
  getSurfaceFinish,
  mmToUnit,
  unitToMm,
} from '../data/catalog';
import { PACKAGING_ICONS, iconToSvgDataUrl } from '../data/elements';
import { TEMPLATE_PRESETS } from '../data/templates';
import { formatElementDefaultLabel } from '../engine/exportEngine';
import { getEffectivePanelColor } from '../engine/textureRenderer';
import { DielineThumb } from './DielineThumb';
import type {
  ArtworkElement,
  BarcodeElement,
  BoardThicknessId,
  BoxCategory,
  BoxDesignState,
  BoxStyleId,
  DielineLayout,
  ElementPrintFinish,
  FaceSide,
  ImageElement,
  MaterialStockId,
  ShapeElement,
  SidebarTab,
  TemplatePreset,
  TextElement,
  UnitSystem,
} from '../types/studio';

const BOARD_OPTIONS: {
  id: string;
  label: string;
  boardThicknessId: BoardThicknessId;
  stockId: MaterialStockId;
}[] = [
  { id: 'white-sbs', label: 'White SBS paperboard', boardThicknessId: 'card-350', stockId: 'white-matte' },
  { id: 'kraft-paperboard', label: 'Kraft paperboard', boardThicknessId: 'card-350', stockId: 'kraft' },
  { id: 'eflute-white', label: 'E-Flute corrugated — white', boardThicknessId: 'flute-e', stockId: 'white-matte' },
  { id: 'eflute-kraft', label: 'E-Flute corrugated — kraft', boardThicknessId: 'flute-e', stockId: 'corrugated-kraft' },
  { id: 'rigid-greyboard', label: 'Rigid greyboard — wrapped', boardThicknessId: 'rigid-2mm', stockId: 'greyboard' },
  { id: 'black-card', label: 'Black card', boardThicknessId: 'card-350', stockId: 'black-matte' },
];

export const RAIL_TABS: {
  id: SidebarTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'style', label: 'Style', icon: Box },
  { id: 'size', label: 'Size', icon: Ruler },
  { id: 'upload', label: 'Upload', icon: ImagePlus },
  { id: 'text', label: 'Text', icon: Type },
  { id: 'shapes', label: 'Shapes', icon: Shapes },
  { id: 'qr', label: 'QR', icon: QrCode },
  { id: 'colour', label: 'Colour', icon: Palette },
  { id: 'finish', label: 'Finish', icon: Sparkles },
  { id: 'quote', label: 'Quote', icon: ClipboardList },
];

interface StudioIconRailProps {
  activeTab: SidebarTab;
  drawerOpen: boolean;
  onSelectTab: (tab: SidebarTab) => void;
}

/** Floating rounded vertical icon rail positioned along the right edge of the 3D stage (Pack Arrow layout) */
export function StudioIconRail({ activeTab, drawerOpen, onSelectTab }: StudioIconRailProps) {
  return (
    <nav
      aria-label="Studio tools"
      className="pointer-events-auto flex w-[60px] flex-col items-center gap-0.5 rounded-2xl border border-slate-200/90 bg-white px-1.5 py-2 shadow-[0_8px_28px_rgba(15,23,42,0.10)]"
    >
      {RAIL_TABS.map((t) => {
        const Icon = t.icon;
        const active = drawerOpen && activeTab === t.id;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onSelectTab(t.id)}
            className={`flex w-full cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[10px] font-medium transition-colors ${
              active
                ? 'bg-[#EBF5EE] text-[#1F7D44] font-semibold'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Icon className="h-[18px] w-[18px]" />
            <span className="leading-tight whitespace-nowrap">{t.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

interface StudioSidebarProps {
  activeTab: SidebarTab;
  design: BoxDesignState;
  layout: DielineLayout;
  activeFace: FaceSide;
  onChangeFace: (face: FaceSide) => void;
  selectedPanelId: string;
  onSelectPanel: (panelId: string) => void;
  selectedElementId: string | null;
  onSelectElement: (id: string | null) => void;
  onUpdateDesign: (updater: (prev: BoxDesignState) => BoxDesignState, commit?: boolean) => void;
  onChangeStyle: (styleId: BoxStyleId) => void;
  onUpdateElement: (id: string, patch: Partial<ArtworkElement>, commit?: boolean) => void;
  onAddText: () => void;
  onUploadImage: (file: File) => void;
  onAddIcon: (iconId: string) => void;
  onAddShape: (kind: ShapeElement['shapeKind']) => void;
  onAddBarcode: (kind: 'barcode' | 'qr') => void;
  onDuplicateElement: (id: string) => void;
  onDeleteElement: (id: string) => void;
  onReorderElement: (id: string, dir: 'up' | 'down') => void;
  onLoadTemplate: (preset: TemplatePreset) => void;
  savedDesigns: BoxDesignState[];
  onSaveCurrentDesign: () => void;
  onLoadSavedDesign: (d: BoxDesignState) => void;
  onDeleteSavedDesign: (id: string) => void;
  onOpenQuoteModal: () => void;
}

const STYLE_GROUPS: { category: Exclude<BoxCategory, 'all'>; heading: string }[] = [
  { category: 'boxes', heading: 'Boxes' },
  { category: 'food', heading: 'Food packaging' },
  { category: 'bags', heading: 'Bags' },
  { category: 'pouches', heading: 'Pouches' },
];

export function StudioSidebar(props: StudioSidebarProps) {
  const {
    activeTab,
    design,
    layout,
    activeFace,
    onChangeFace,
    selectedPanelId,
    onSelectPanel,
    selectedElementId,
    onSelectElement,
    onUpdateDesign,
    onChangeStyle,
    onUpdateElement,
    onAddText,
    onUploadImage,
    onAddIcon,
    onAddShape,
    onAddBarcode,
    onDuplicateElement,
    onDeleteElement,
    onReorderElement,
    onLoadTemplate,
    savedDesigns,
    onSaveCurrentDesign,
    onLoadSavedDesign,
    onDeleteSavedDesign,
    onOpenQuoteModal,
  } = props;

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [catFilter, setCatFilter] = useState<BoxCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showTemplates, setShowTemplates] = useState(false);

  const styleSpec = getBoxStyle(design.styleId);
  const printablePanels = layout.panels.filter((p) => p.isPrintable);
  const activePanel = printablePanels.find((p) => p.id === selectedPanelId) || printablePanels[0];
  const selectedEl = design.elements.find((e) => e.id === selectedElementId) || null;
  const imageElements = design.elements.filter((e) => e.type === 'image') as ImageElement[];
  const textElements = design.elements.filter((e) => e.type === 'text') as TextElement[];
  const barcodeElements = design.elements.filter((e) => e.type === 'barcode') as BarcodeElement[];
  const panelElements = activePanel
    ? design.elements.filter((e) => e.panelId === activePanel.id && e.face === activeFace)
    : [];

  const handleDimChange = (axis: 'length' | 'width' | 'height', valueInUnit: number) => {
    if (Number.isNaN(valueInUnit)) return;
    const rawMm = unitToMm(valueInUnit, design.unit);
    const min = styleSpec.minDimensions[axis];
    const max = styleSpec.maxDimensions[axis];
    const clamped = Math.max(min, Math.min(max, Math.round(rawMm)));
    onUpdateDesign((prev) => ({
      ...prev,
      dimensions: { ...prev.dimensions, [axis]: clamped },
    }));
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onUploadImage(file);
    e.target.value = '';
  };

  const renderElementToolbar = (el: ArtworkElement) => (
    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
      <span className="truncate text-xs font-semibold text-slate-900">
        {formatElementDefaultLabel(el)}
      </span>
      <div className="flex items-center gap-0.5">
        <button
          type="button"
          onClick={() => onReorderElement(el.id, 'up')}
          className="cursor-pointer rounded p-1 text-slate-500 hover:bg-slate-100"
          title="Bring Forward"
        >
          <ArrowUp className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onReorderElement(el.id, 'down')}
          className="cursor-pointer rounded p-1 text-slate-500 hover:bg-slate-100"
          title="Send Backward"
        >
          <ArrowDown className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onDuplicateElement(el.id)}
          className="cursor-pointer rounded p-1 text-slate-500 hover:bg-slate-100"
          title="Duplicate"
        >
          <Copy className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onUpdateElement(el.id, { locked: !el.locked })}
          className="cursor-pointer rounded p-1 text-slate-500 hover:bg-slate-100"
          title={el.locked ? 'Unlock' : 'Lock'}
        >
          {el.locked ? (
            <Lock className="h-3.5 w-3.5 text-amber-600" />
          ) : (
            <Unlock className="h-3.5 w-3.5" />
          )}
        </button>
        <button
          type="button"
          onClick={() => onDeleteElement(el.id)}
          className="cursor-pointer rounded p-1 text-red-500 hover:bg-red-50"
          title="Delete"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );

  const renderPanelChips = () => (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold text-slate-700">Target panel</span>
        <div className="flex rounded-md border border-slate-200 bg-slate-50 p-0.5">
          <button
            type="button"
            onClick={() => onChangeFace('outside')}
            className={`cursor-pointer rounded px-2 py-0.5 text-[10px] font-semibold ${
              activeFace === 'outside' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
            }`}
          >
            Out
          </button>
          <button
            type="button"
            onClick={() => onChangeFace('inside')}
            className={`cursor-pointer rounded px-2 py-0.5 text-[10px] font-semibold ${
              activeFace === 'inside' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
            }`}
          >
            In
          </button>
        </div>
      </div>
      <div className="flex flex-wrap gap-1">
        {printablePanels.map((p) => {
          const active = activePanel?.id === p.id;
          const count = design.elements.filter(
            (e) => e.panelId === p.id && e.face === activeFace
          ).length;
          return (
            <button
              type="button"
              key={p.id}
              onClick={() => {
                onSelectPanel(p.id);
                onSelectElement(null);
              }}
              className={`cursor-pointer rounded-md border px-2 py-1 text-[10px] font-medium transition-colors ${
                active
                  ? 'border-[#1F7D44] bg-[#EBF5EE] text-[#1F7D44]'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {p.shortLabel}
              {count > 0 && <span className="ml-1 font-mono opacity-65">{count}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );

  const visibleGroups =
    catFilter === 'all'
      ? STYLE_GROUPS
      : STYLE_GROUPS.filter((g) => g.category === catFilter);

  const hasFoil = design.elements.some((e) =>
    ['gold-foil', 'silver-foil', 'rose-foil', 'copper-foil', 'spot-uv'].includes(e.printFinish)
  );
  const stock = getMaterialStock(design.outsideStockId);
  const board = getBoardThickness(design.boardThicknessId);
  const finish = getSurfaceFinish(design.surfaceFinishId);
  const sampleUnitPrice = estimateUnitPrice(
    design.styleId,
    design.dimensions,
    design.outsideStockId,
    design.surfaceFinishId,
    500,
    hasFoil,
    Boolean(styleSpec.hasWindow && design.windowEnabled)
  );

  const selectedBoardOption =
    BOARD_OPTIONS.find(
      (opt) => opt.boardThicknessId === design.boardThicknessId && opt.stockId === design.outsideStockId
    ) ||
    BOARD_OPTIONS.find((opt) => opt.stockId === design.outsideStockId) ||
    (design.boardThicknessId === 'flute-e' ? BOARD_OPTIONS[2] : BOARD_OPTIONS[0]);

  const handleSelectBoardOption = (optionId: string) => {
    const opt = BOARD_OPTIONS.find((o) => o.id === optionId);
    if (!opt) return;
    onUpdateDesign((prev) => ({
      ...prev,
      boardThicknessId: opt.boardThicknessId,
      outsideStockId: opt.stockId,
      insideStockId: opt.stockId,
      outsideBaseColor: null,
      insideBaseColor: null,
      panelColors: {},
    }));
  };

  const renderBoardDropdown = () => (
    <div className="space-y-1.5">
      <label className="block text-xs font-bold text-slate-900">Board</label>
      <div className="relative">
        <select
          value={selectedBoardOption.id}
          onChange={(e) => handleSelectBoardOption(e.target.value)}
          aria-label="Board material"
          className="w-full cursor-pointer appearance-none rounded-lg border border-slate-300 bg-white py-2 pr-8 pl-3 text-xs font-medium text-slate-900 outline-none transition-colors hover:border-slate-400 focus:border-[#1F7D44] focus:ring-2 focus:ring-[#EBF5EE]"
        >
          {BOARD_OPTIONS.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
      </div>
    </div>
  );

  return (
    <aside className="flex h-full w-[308px] shrink-0 flex-col border-l border-slate-200 bg-white">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/svg+xml,image/webp"
        className="hidden"
        onChange={handleFilePick}
      />

      <div className="studio-scroll flex-1 overflow-y-auto px-4 py-4">
        {/* 1. STYLE TAB (Exact Pack Arrow Layout) */}
        {activeTab === 'style' && (
          <div className="space-y-3.5">
            <div>
              <h2 className="text-[15px] font-bold tracking-tight text-slate-900">Style</h2>
              <p className="mt-0.5 text-xs text-slate-500">{styleSpec.name}</p>
              <p className="mt-2.5 text-[11.5px] leading-relaxed text-slate-500">
                Each style has its own dieline. Artwork moves to the matching panel when you switch.
              </p>
            </div>

            {renderBoardDropdown()}

            {/* Product Search Bar */}
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search boxes, bags, pouches..."
                aria-label="Search packaging styles"
                className="w-full rounded-lg border border-slate-200 bg-slate-50/70 py-1.5 pr-7 pl-8 text-xs text-slate-900 placeholder-slate-400 outline-none transition-colors focus:border-[#1F7D44] focus:bg-white focus:ring-2 focus:ring-[#EBF5EE]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            {/* Category Filter Pills */}
            <div className="flex flex-wrap gap-1.5">
              {BOX_CATEGORIES.map((c) => {
                const active = catFilter === c.id;
                return (
                  <button
                    type="button"
                    key={c.id}
                    onClick={() => setCatFilter(c.id)}
                    className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                      active
                        ? 'border-[#1F7D44] bg-[#EBF5EE] text-[#1F7D44] font-semibold'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>

            {/* Grouped 2-Column Live Dieline Thumbnail Grid */}
            <div className="space-y-4 pt-1">
              {(() => {
                const q = searchQuery.trim().toLowerCase();
                const matchStyle = (s: (typeof BOX_STYLES)[number]) =>
                  !q ||
                  s.name.toLowerCase().includes(q) ||
                  s.shortName.toLowerCase().includes(q) ||
                  s.description.toLowerCase().includes(q) ||
                  s.category.toLowerCase().includes(q);
                const groupsToRender = q ? STYLE_GROUPS : visibleGroups;
                const totalMatches = groupsToRender.reduce(
                  (acc, grp) =>
                    acc + BOX_STYLES.filter((s) => s.category === grp.category && matchStyle(s)).length,
                  0
                );
                if (totalMatches === 0) {
                  return (
                    <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-6 text-center">
                      <p className="text-xs font-medium text-slate-700">No matching styles found</p>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setCatFilter('all');
                        }}
                        className="mt-2 cursor-pointer text-[11px] font-semibold text-[#1F7D44] hover:underline"
                      >
                        Clear search
                      </button>
                    </div>
                  );
                }
                return groupsToRender.map((grp) => {
                  const items = BOX_STYLES.filter((s) => s.category === grp.category && matchStyle(s));
                  if (items.length === 0) return null;
                  return (
                    <div key={grp.category} className="space-y-2">
                      <h3 className="text-xs font-bold text-slate-900">{grp.heading}</h3>
                      <div className="grid grid-cols-2 gap-2.5">
                        {items.map((s) => {
                          const active = design.styleId === s.id;
                          return (
                            <button
                              type="button"
                              key={s.id}
                              onClick={() => onChangeStyle(s.id)}
                              className="group flex cursor-pointer flex-col text-left"
                            >
                              <div
                                className={`relative flex aspect-[1.06/1] w-full items-center justify-center rounded-xl border p-2.5 transition-all ${
                                  active
                                    ? 'border-[#1F7D44] bg-[#F2F8F3] ring-1 ring-[#1F7D44]/25'
                                    : 'border-transparent bg-[#F1F2F4] hover:border-slate-300 hover:bg-[#EAECEF]'
                                }`}
                              >
                                {active && (
                                  <span className="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#1F7D44] text-white shadow-sm">
                                    <Check className="h-3 w-3 stroke-[3]" />
                                  </span>
                                )}
                                <DielineThumb styleId={s.id} />
                              </div>
                              <span
                                className={`mt-1.5 text-[11px] leading-tight font-semibold ${
                                  active ? 'text-[#1F7D44]' : 'text-slate-900 group-hover:text-[#1F7D44]'
                                }`}
                              >
                                {s.name}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                });
              })()}
            </div>

            {/* Collapsible Templates & Saved Designs */}
            <div className="border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setShowTemplates((v) => !v)}
                className="flex w-full cursor-pointer items-center justify-between py-1 text-xs font-semibold text-slate-700 hover:text-slate-900"
              >
                <span>Templates & Saved ({savedDesigns.length})</span>
                {showTemplates ? (
                  <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                )}
              </button>
              {showTemplates && (
                <div className="mt-2 space-y-2.5">
                  <div className="grid grid-cols-1 gap-1.5">
                    {TEMPLATE_PRESETS.map((preset) => (
                      <button
                        type="button"
                        key={preset.id}
                        onClick={() => onLoadTemplate(preset)}
                        className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 px-2.5 py-2 text-left transition-colors hover:border-[#1F7D44] hover:bg-[#F2F8F3]"
                      >
                        <span
                          className="h-7 w-7 shrink-0 rounded-md border border-black/10"
                          style={{ backgroundColor: preset.previewBg }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[11px] font-semibold text-slate-900">
                            {preset.name}
                          </div>
                          <div className="truncate text-[10px] text-slate-500">
                            {preset.subtitle}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                  <div className="space-y-1.5 border-t border-slate-100 pt-2">
                    <button
                      type="button"
                      onClick={onSaveCurrentDesign}
                      className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <Bookmark className="h-3 w-3" />
                      Save current design
                    </button>
                    {savedDesigns.map((sd) => (
                      <div
                        key={sd.id}
                        className="flex items-center justify-between rounded-lg border border-slate-200 px-2.5 py-1.5"
                      >
                        <button
                          type="button"
                          onClick={() => onLoadSavedDesign(sd)}
                          className="min-w-0 flex-1 cursor-pointer text-left"
                        >
                          <div className="truncate text-[11px] font-medium text-slate-800">
                            {sd.name}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSavedDesign(sd.id)}
                          className="cursor-pointer rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-500"
                          title="Delete saved design"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 2. SIZE TAB */}
        {activeTab === 'size' && (
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-bold tracking-tight text-slate-900">Size</h2>
                <p className="mt-0.5 text-xs text-slate-500">{styleSpec.name} dimensions</p>
              </div>
              <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                {(['mm', 'cm', 'in'] as UnitSystem[]).map((u) => (
                  <button
                    type="button"
                    key={u}
                    onClick={() => onUpdateDesign((prev) => ({ ...prev, unit: u }))}
                    className={`cursor-pointer rounded-md px-2 py-0.5 font-mono text-[11px] font-medium ${
                      design.unit === u ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3.5">
              {(
                [
                  ['length', styleSpec.isPouch ? 'Width (W)' : 'Length (L)'],
                  ['width', styleSpec.isPouch ? 'Bottom Gusset (G)' : 'Width / Depth (W)'],
                  ['height', 'Height (H)'],
                ] as ['length' | 'width' | 'height', string][]
              ).map(([axis, label]) => {
                const mm = design.dimensions[axis];
                const minMm = styleSpec.minDimensions[axis];
                const maxMm = styleSpec.maxDimensions[axis];
                return (
                  <div key={axis} className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium text-slate-700">{label}</label>
                      <div className="flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 focus-within:border-[#1F7D44]">
                        <input
                          type="number"
                          step={design.unit === 'in' ? 0.1 : design.unit === 'cm' ? 0.5 : 5}
                          value={mmToUnit(mm, design.unit)}
                          onChange={(e) => handleDimChange(axis, parseFloat(e.target.value))}
                          className="w-14 bg-transparent text-right font-mono text-xs font-semibold text-slate-900 outline-none tabular-nums"
                        />
                        <span className="font-mono text-[10px] text-slate-400">{design.unit}</span>
                      </div>
                    </div>
                    <input
                      type="range"
                      min={minMm}
                      max={maxMm}
                      step={5}
                      value={mm}
                      onChange={(e) =>
                        onUpdateDesign(
                          (prev) => ({
                            ...prev,
                            dimensions: { ...prev.dimensions, [axis]: Number(e.target.value) },
                          }),
                          false
                        )
                      }
                      onMouseUp={() => onUpdateDesign((prev) => prev, true)}
                      className="studio-slider w-full"
                    />
                  </div>
                );
              })}
            </div>

            {(SIZE_PRESETS[styleSpec.category] || []).length > 0 && (
              <div>
                <div className="mb-2 text-xs font-semibold text-slate-800">Quick presets</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {SIZE_PRESETS[styleSpec.category].map((preset) => (
                    <button
                      type="button"
                      key={preset.label}
                      onClick={() =>
                        onUpdateDesign((prev) => ({
                          ...prev,
                          dimensions: {
                            length: preset.length,
                            width: preset.width,
                            height: preset.height,
                          },
                        }))
                      }
                      className="cursor-pointer rounded-lg border border-slate-200 px-2.5 py-2 text-left transition-colors hover:border-[#1F7D44] hover:bg-[#F2F8F3]"
                    >
                      <div className="text-[11px] font-medium text-slate-800">{preset.label}</div>
                      <div className="font-mono text-[10px] text-slate-500 tabular-nums">
                        {mmToUnit(preset.length, design.unit)}×{mmToUnit(preset.width, design.unit)}×
                        {mmToUnit(preset.height, design.unit)} {design.unit}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-3 border-t border-slate-100 pt-4">
              {renderBoardDropdown()}
              <div>
                <div className="mb-2 text-xs font-semibold text-slate-800">
                  Board / Film thickness
                </div>
              <div className="space-y-1.5">
                {BOARD_THICKNESS_PRESETS.map((b) => {
                  const active = design.boardThicknessId === b.id;
                  return (
                    <button
                      type="button"
                      key={b.id}
                      onClick={() => onUpdateDesign((prev) => ({ ...prev, boardThicknessId: b.id }))}
                      className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-2.5 py-2 text-left transition-colors ${
                        active
                          ? 'border-[#1F7D44] bg-[#EBF5EE]/60'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <div className="text-xs font-medium text-slate-900">{b.name}</div>
                        <div className="truncate text-[10px] text-slate-500">{b.description}</div>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] font-semibold text-slate-700 tabular-nums">
                        {b.shortLabel}
                      </span>
                    </button>
                  );
                })}
                </div>
              </div>
            </div>

            {styleSpec.hasWindow && (
              <div className="border-t border-slate-100 pt-4">
                <label className="flex cursor-pointer items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold text-slate-800">Clear display window</div>
                    <div className="text-[11px] text-slate-500">Die-cut lid with glossy PET film</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={design.windowEnabled}
                    onChange={(e) =>
                      onUpdateDesign((prev) => ({ ...prev, windowEnabled: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#1F7D44]"
                  />
                </label>
              </div>
            )}

            {styleSpec.hasHandles && (
              <div className="border-t border-slate-100 pt-4">
                <div className="mb-2 text-xs font-semibold text-slate-800">Handle cord colour</div>
                <div className="flex flex-wrap gap-1.5">
                  {['#1E2228', '#FFFFFF', '#CBD5E1', '#C49A6C', '#9E7346', '#1F7D44', '#B85D43', '#D4AF37'].map(
                    (c) => (
                      <button
                        type="button"
                        key={c}
                        onClick={() => onUpdateDesign((prev) => ({ ...prev, handleColor: c }))}
                        className={`h-6 w-6 cursor-pointer rounded-full border transition-transform hover:scale-110 ${
                          design.handleColor === c
                            ? 'ring-2 ring-[#1F7D44] ring-offset-1'
                            : 'border-slate-300'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    )
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 3. UPLOAD TAB */}
        {activeTab === 'upload' && (
          <div className="space-y-4">
            <div>
              <h2 className="text-[15px] font-bold tracking-tight text-slate-900">Upload</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Drop files on the dieline, paste with Ctrl+V, or upload below.
              </p>
            </div>

            {renderPanelChips()}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-4 py-7 text-center transition-colors hover:border-[#1F7D44] hover:bg-[#EBF5EE]/40"
            >
              <Upload className="h-5 w-5 text-[#1F7D44]" />
              <div>
                <div className="text-xs font-semibold text-slate-900">Choose logo or artwork</div>
                <div className="mt-0.5 text-[10px] text-slate-500">PNG, JPG, SVG, or WebP</div>
              </div>
            </button>

            {selectedEl && selectedEl.type === 'image' && (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/50 p-3">
                {renderElementToolbar(selectedEl)}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-600">Opacity</span>
                    <span className="font-mono text-slate-800">
                      {Math.round(selectedEl.opacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={selectedEl.opacity}
                    onChange={(e) =>
                      onUpdateElement(selectedEl.id, { opacity: Number(e.target.value) }, false)
                    }
                    className="studio-slider w-full"
                  />
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['contain', 'cover'] as const).map((fit) => (
                    <button
                      type="button"
                      key={fit}
                      onClick={() =>
                        onUpdateElement(selectedEl.id, { fit } as Partial<ImageElement>)
                      }
                      className={`cursor-pointer rounded-md border py-1 text-[11px] font-medium capitalize ${
                        (selectedEl as ImageElement).fit === fit
                          ? 'border-[#1F7D44] bg-[#EBF5EE] text-[#1F7D44]'
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      {fit}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1.5 border-t border-slate-100 pt-3">
              <div className="text-[11px] font-semibold text-slate-700">
                Uploaded artwork ({imageElements.length})
              </div>
              {imageElements.length === 0 ? (
                <p className="text-[11px] text-slate-400">No images uploaded yet.</p>
              ) : (
                imageElements.map((im) => (
                  <button
                    type="button"
                    key={im.id}
                    onClick={() => {
                      onSelectPanel(im.panelId);
                      onChangeFace(im.face);
                      onSelectElement(im.id);
                    }}
                    className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg border px-2 py-1.5 text-left ${
                      selectedElementId === im.id
                        ? 'border-[#1F7D44] bg-[#EBF5EE]/50'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <img
                      src={im.src}
                      alt={im.label || 'Artwork'}
                      className="h-8 w-8 rounded border border-slate-200 bg-white object-contain"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[11px] font-medium text-slate-800">
                        {formatElementDefaultLabel(im)}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {im.panelId.toUpperCase()} · {im.face}
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        )}

        {/* 4. TEXT TAB */}
        {activeTab === 'text' && (
          <div className="space-y-4">
            <div>
              <h2 className="text-[15px] font-bold tracking-tight text-slate-900">Text</h2>
              <p className="mt-0.5 text-xs text-slate-500">Add headlines, ingredients, or taglines.</p>
            </div>

            {renderPanelChips()}

            <button
              type="button"
              onClick={onAddText}
              className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#1F7D44] px-3 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#176134]"
            >
              <Type className="h-3.5 w-3.5" />
              Add text to {activePanel?.shortLabel || 'panel'}
            </button>

            {selectedEl && selectedEl.type === 'text' && (() => {
              const t = selectedEl as TextElement;
              return (
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/50 p-3">
                  {renderElementToolbar(t)}
                  <input
                    type="text"
                    value={t.text}
                    onChange={(e) => onUpdateElement(t.id, { text: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 outline-none focus:border-[#1F7D44]"
                  />
                  <select
                    value={t.fontFamily}
                    onChange={(e) => onUpdateElement(t.id, { fontFamily: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-[#1F7D44]"
                  >
                    {FONT_OPTIONS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="mb-1 block text-[10px] text-slate-500">
                        Size ({t.fontSize}pt)
                      </label>
                      <input
                        type="range"
                        min={6}
                        max={64}
                        value={t.fontSize}
                        onChange={(e) =>
                          onUpdateElement(t.id, { fontSize: Number(e.target.value) }, false)
                        }
                        className="studio-slider w-full"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[10px] text-slate-500">
                        Tracking ({t.letterSpacing})
                      </label>
                      <input
                        type="range"
                        min={-2}
                        max={14}
                        step={0.5}
                        value={t.letterSpacing}
                        onChange={(e) =>
                          onUpdateElement(t.id, { letterSpacing: Number(e.target.value) }, false)
                        }
                        className="studio-slider w-full"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex rounded-md border border-slate-200 bg-white p-0.5">
                      {(
                        [
                          ['left', AlignLeft],
                          ['center', AlignCenter],
                          ['right', AlignRight],
                        ] as ['left' | 'center' | 'right', React.ComponentType<{ className?: string }>][]
                      ).map(([al, Icon]) => (
                        <button
                          type="button"
                          key={al}
                          onClick={() => onUpdateElement(t.id, { align: al })}
                          className={`cursor-pointer rounded p-1 ${
                            t.align === al ? 'bg-[#1F7D44] text-white' : 'text-slate-500'
                          }`}
                        >
                          <Icon className="h-3 w-3" />
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateElement(t.id, { fontWeight: t.fontWeight >= 600 ? 400 : 700 })
                      }
                      className={`cursor-pointer rounded-md border px-2 py-1 text-[11px] font-bold ${
                        t.fontWeight >= 600
                          ? 'border-[#1F7D44] bg-[#1F7D44] text-white'
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      B
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateElement(t.id, {
                          fontStyle: t.fontStyle === 'italic' ? 'normal' : 'italic',
                        })
                      }
                      className={`cursor-pointer rounded-md border px-2 py-1 text-[11px] italic ${
                        t.fontStyle === 'italic'
                          ? 'border-[#1F7D44] bg-[#1F7D44] text-white'
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      I
                    </button>
                    <input
                      type="color"
                      value={t.color}
                      onChange={(e) => onUpdateElement(t.id, { color: e.target.value })}
                      className="h-6 w-7 cursor-pointer rounded border border-slate-200"
                      title="Text colour"
                    />
                  </div>
                </div>
              );
            })()}

            {textElements.length > 0 && (
              <div className="space-y-1.5 border-t border-slate-100 pt-3">
                <div className="text-[11px] font-semibold text-slate-700">Text layers</div>
                {textElements.map((t) => (
                  <button
                    type="button"
                    key={t.id}
                    onClick={() => {
                      onSelectPanel(t.panelId);
                      onChangeFace(t.face);
                      onSelectElement(t.id);
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-2.5 py-1.5 text-left ${
                      selectedElementId === t.id
                        ? 'border-[#1F7D44] bg-[#EBF5EE]/50'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span className="truncate text-[11px] font-medium text-slate-800">{t.text}</span>
                    <span className="ml-2 shrink-0 text-[10px] text-slate-400">
                      {t.panelId.toUpperCase()}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 5. SHAPES TAB */}
        {activeTab === 'shapes' && (
          <div className="space-y-4">
            <div>
              <h2 className="text-[15px] font-bold tracking-tight text-slate-900">Shapes</h2>
              <p className="mt-0.5 text-xs text-slate-500">Add graphic frames and packaging marks.</p>
            </div>

            {renderPanelChips()}

            <div>
              <div className="mb-2 text-xs font-semibold text-slate-800">Geometric shapes</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['rect', 'Card'],
                    ['circle', 'Circle'],
                    ['pill', 'Pill'],
                    ['border-frame', 'Frame'],
                    ['line', 'Rule'],
                  ] as [ShapeElement['shapeKind'], string][]
                ).map(([kind, label]) => (
                  <button
                    type="button"
                    key={kind}
                    onClick={() => onAddShape(kind)}
                    className="cursor-pointer rounded-lg border border-slate-200 bg-white py-2.5 text-[11px] font-medium text-slate-700 transition-colors hover:border-[#1F7D44] hover:bg-[#EBF5EE]/50"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {selectedEl && (selectedEl.type === 'shape' || selectedEl.type === 'icon') && (
              <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/50 p-3">
                {renderElementToolbar(selectedEl)}
                {selectedEl.type === 'icon' ? (
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-slate-600">Symbol colour</span>
                    <input
                      type="color"
                      value={(selectedEl as { color: string }).color}
                      onChange={(e) =>
                        onUpdateElement(selectedEl.id, { color: e.target.value } as Partial<ArtworkElement>)
                      }
                      className="h-6 w-8 cursor-pointer rounded border border-slate-200"
                    />
                  </div>
                ) : (
                  (() => {
                    const sh = selectedEl as ShapeElement;
                    return (
                      <div className="flex items-center justify-between gap-2">
                        {sh.shapeKind !== 'line' && sh.shapeKind !== 'border-frame' && (
                          <label className="flex items-center gap-1.5 text-[11px] text-slate-600">
                            Fill
                            <input
                              type="color"
                              value={sh.fill === 'transparent' ? '#000000' : sh.fill}
                              onChange={(e) =>
                                onUpdateElement(sh.id, { fill: e.target.value } as Partial<ShapeElement>)
                              }
                              className="h-5 w-7 cursor-pointer rounded border border-slate-200"
                            />
                          </label>
                        )}
                        <label className="flex items-center gap-1.5 text-[11px] text-slate-600">
                          Stroke
                          <input
                            type="color"
                            value={sh.stroke === 'transparent' ? '#000000' : sh.stroke}
                            onChange={(e) =>
                              onUpdateElement(sh.id, { stroke: e.target.value } as Partial<ShapeElement>)
                            }
                            className="h-5 w-7 cursor-pointer rounded border border-slate-200"
                          />
                        </label>
                      </div>
                    );
                  })()
                )}
              </div>
            )}

            <div className="border-t border-slate-100 pt-3">
              <div className="mb-2 text-xs font-semibold text-slate-800">Packaging marks</div>
              <div className="grid grid-cols-3 gap-1.5">
                {PACKAGING_ICONS.map((icon) => (
                  <button
                    type="button"
                    key={icon.id}
                    onClick={() => onAddIcon(icon.id)}
                    className="flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border border-slate-200 bg-white p-2.5 transition-colors hover:border-[#1F7D44] hover:bg-[#EBF5EE]/50"
                  >
                    <img
                      src={iconToSvgDataUrl(icon.id, '#334155')}
                      alt={icon.name}
                      className="h-5 w-5 object-contain"
                    />
                    <span className="truncate text-[9.5px] font-medium text-slate-600">
                      {icon.name}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 6. QR & BARCODE TAB */}
        {activeTab === 'qr' && (
          <div className="space-y-4">
            <div>
              <h2 className="text-[15px] font-bold tracking-tight text-slate-900">QR & Barcode</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Add scannable QR codes or retail UPC barcodes.
              </p>
            </div>

            {renderPanelChips()}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onAddBarcode('qr')}
                className="flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-4 text-xs font-semibold text-slate-800 hover:border-[#1F7D44] hover:bg-[#EBF5EE]/50"
              >
                <QrCode className="h-5 w-5 text-[#1F7D44]" />
                Add QR Code
              </button>
              <button
                type="button"
                onClick={() => onAddBarcode('barcode')}
                className="flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-4 text-xs font-semibold text-slate-800 hover:border-[#1F7D44] hover:bg-[#EBF5EE]/50"
              >
                <div className="flex h-5 items-end gap-[2px]">
                  <span className="h-5 w-[2px] bg-[#1F7D44]" />
                  <span className="h-4 w-[1px] bg-[#1F7D44]" />
                  <span className="h-5 w-[3px] bg-[#1F7D44]" />
                  <span className="h-4 w-[1px] bg-[#1F7D44]" />
                  <span className="h-5 w-[2px] bg-[#1F7D44]" />
                </div>
                Add Barcode
              </button>
            </div>

            {selectedEl && selectedEl.type === 'barcode' && (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/50 p-3">
                {renderElementToolbar(selectedEl)}
                <div>
                  <label className="mb-1 block text-[10px] font-medium text-slate-500">
                    {(selectedEl as BarcodeElement).kind === 'qr' ? 'URL / Payload' : 'Digits / SKU'}
                  </label>
                  <input
                    type="text"
                    value={(selectedEl as BarcodeElement).code}
                    onChange={(e) =>
                      onUpdateElement(selectedEl.id, { code: e.target.value } as Partial<BarcodeElement>)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-[#1F7D44]"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-slate-600">Ink colour</span>
                  <input
                    type="color"
                    value={(selectedEl as BarcodeElement).color}
                    onChange={(e) =>
                      onUpdateElement(selectedEl.id, { color: e.target.value } as Partial<BarcodeElement>)
                    }
                    className="h-6 w-8 cursor-pointer rounded border border-slate-200"
                  />
                </div>
              </div>
            )}

            {barcodeElements.length > 0 && (
              <div className="space-y-1.5 border-t border-slate-100 pt-3">
                <div className="text-[11px] font-semibold text-slate-700">Codes on package</div>
                {barcodeElements.map((bc) => (
                  <button
                    type="button"
                    key={bc.id}
                    onClick={() => {
                      onSelectPanel(bc.panelId);
                      onChangeFace(bc.face);
                      onSelectElement(bc.id);
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-2.5 py-1.5 text-left ${
                      selectedElementId === bc.id
                        ? 'border-[#1F7D44] bg-[#EBF5EE]/50'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span className="truncate font-mono text-[11px] text-slate-800">{bc.code}</span>
                    <span className="ml-2 shrink-0 text-[10px] text-slate-400">{bc.kind.toUpperCase()}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 7. COLOUR & STOCK TAB */}
        {activeTab === 'colour' && (
          <div className="space-y-5">
            <div>
              <h2 className="text-[15px] font-bold tracking-tight text-slate-900">Colour</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Choose paper stock, foil film, or custom panel ink.
              </p>
            </div>

            {renderPanelChips()}

            {/* Active Panel Fill */}
            {activePanel && (
              <div className="border-t border-slate-100 pt-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800">
                    {activePanel.shortLabel} fill
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const col = getEffectivePanelColor(design, activePanel.id, activeFace);
                      onUpdateDesign((prev) =>
                        activeFace === 'outside'
                          ? { ...prev, outsideBaseColor: col, panelColors: {} }
                          : { ...prev, insideBaseColor: col }
                      );
                    }}
                    className="cursor-pointer text-[11px] font-medium text-[#1F7D44] hover:underline"
                  >
                    Apply to all
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {CURATED_COLOR_SWATCHES.map((hex) => (
                    <button
                      type="button"
                      key={hex}
                      onClick={() =>
                        onUpdateDesign((prev) => ({
                          ...prev,
                          panelColors: {
                            ...prev.panelColors,
                            [`${activeFace}:${activePanel.id}`]: hex,
                          },
                        }))
                      }
                      className="h-6 w-6 cursor-pointer rounded-md border border-black/15 transition-transform hover:scale-110"
                      style={{ backgroundColor: hex }}
                      title={hex}
                    />
                  ))}
                  <label className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-slate-300 text-[11px] font-bold text-slate-500">
                    +
                    <input
                      type="color"
                      className="sr-only"
                      value={getEffectivePanelColor(design, activePanel.id, activeFace)}
                      onChange={(e) => {
                        const hex = e.target.value;
                        onUpdateDesign((prev) => ({
                          ...prev,
                          panelColors: {
                            ...prev.panelColors,
                            [`${activeFace}:${activePanel.id}`]: hex,
                          },
                        }));
                      }}
                    />
                  </label>
                </div>
              </div>
            )}

            {/* Board Preset Dropdown */}
            <div className="border-t border-slate-100 pt-4">
              {renderBoardDropdown()}
            </div>

            {/* Base Material Stock Swatches */}
            <div className="border-t border-slate-100 pt-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">
                  {activeFace === 'outside' ? 'Outside' : 'Inside'} material stock
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateDesign((prev) =>
                      activeFace === 'outside'
                        ? { ...prev, outsideBaseColor: null, panelColors: {} }
                        : { ...prev, insideBaseColor: null }
                    )
                  }
                  className="cursor-pointer text-[10px] font-medium text-[#1F7D44] hover:underline"
                >
                  Reset inks
                </button>
              </div>
              <div className="space-y-1.5">
                {MATERIAL_STOCKS.map((m) => {
                  const currentStockId =
                    activeFace === 'outside' ? design.outsideStockId : design.insideStockId;
                  const active = currentStockId === m.id;
                  return (
                    <button
                      type="button"
                      key={m.id}
                      onClick={() =>
                        onUpdateDesign((prev) =>
                          activeFace === 'outside'
                            ? { ...prev, outsideStockId: m.id, outsideBaseColor: null }
                            : { ...prev, insideStockId: m.id, insideBaseColor: null }
                        )
                      }
                      className={`flex w-full cursor-pointer items-center gap-3 rounded-lg border px-2.5 py-2 text-left transition-colors ${
                        active
                          ? 'border-[#1F7D44] bg-[#EBF5EE]/50'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <span
                        className="h-7 w-7 shrink-0 rounded-md border border-black/15 shadow-inner"
                        style={{ backgroundColor: m.baseColor }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-slate-900">{m.name}</div>
                        <div className="truncate text-[10px] text-slate-500">{m.description}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* 8. FINISH TAB */}
        {activeTab === 'finish' && (
          <div className="space-y-5">
            <div>
              <h2 className="text-[15px] font-bold tracking-tight text-slate-900">Finish</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Coatings, metallic foil stamping, and spot UV.
              </p>
            </div>

            <div>
              <div className="mb-2 text-xs font-semibold text-slate-800">Surface lamination</div>
              <div className="grid grid-cols-2 gap-1.5">
                {SURFACE_FINISHES.map((f) => {
                  const active = design.surfaceFinishId === f.id;
                  return (
                    <button
                      type="button"
                      key={f.id}
                      onClick={() =>
                        onUpdateDesign((prev) => ({ ...prev, surfaceFinishId: f.id }))
                      }
                      className={`cursor-pointer rounded-lg border px-2.5 py-2 text-left transition-colors ${
                        active
                          ? 'border-[#1F7D44] bg-[#EBF5EE]/60'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-900">
                        {f.name.split(' ')[0]}
                      </div>
                      <div className="mt-0.5 text-[10px] text-slate-500">{f.description}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <div className="mb-2 text-xs font-semibold text-slate-800">
                Artwork print finish (live 3D)
              </div>
              {selectedEl ? (
                <div className="space-y-2.5">
                  <div className="text-[11px] text-slate-500">
                    Applying to{' '}
                    <span className="font-semibold text-slate-800">
                      {formatElementDefaultLabel(selectedEl)}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {PRINT_FINISH_OPTIONS.map((pf) => {
                      const active = selectedEl.printFinish === pf.id;
                      return (
                        <button
                          type="button"
                          key={pf.id}
                          onClick={() =>
                            onUpdateElement(selectedEl.id, {
                              printFinish: pf.id as ElementPrintFinish,
                            })
                          }
                          className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-[11px] font-medium transition-colors ${
                            active
                              ? 'border-[#1F7D44] bg-[#EBF5EE]/60 text-[#1F7D44]'
                              : 'border-slate-200 text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          <span
                            className="h-3 w-3 shrink-0 rounded-full border border-black/15"
                            style={{ backgroundColor: pf.swatch }}
                          />
                          <span className="truncate">{pf.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-500">
                  Select a logo, text, or shape on the dieline to apply gold foil, spot UV, or
                  embossing.
                </div>
              )}
            </div>

            {panelElements.length > 0 && (
              <div className="border-t border-slate-100 pt-3">
                <div className="mb-1.5 text-[11px] font-semibold text-slate-700">
                  Layers on {activePanel?.shortLabel}
                </div>
                <div className="space-y-1">
                  {panelElements.map((el) => (
                    <button
                      type="button"
                      key={el.id}
                      onClick={() => onSelectElement(el.id)}
                      className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-[11px] ${
                        selectedElementId === el.id
                          ? 'border-[#1F7D44] bg-[#EBF5EE]/50 text-[#1F7D44]'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="truncate">{formatElementDefaultLabel(el)}</span>
                      <span className="ml-2 shrink-0 text-[10px] text-slate-400">
                        {el.printFinish === 'standard' ? 'Ink' : el.printFinish.replace('-', ' ')}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 9. QUOTE TAB */}
        {activeTab === 'quote' && (
          <div className="space-y-4">
            <div>
              <h2 className="text-[15px] font-bold tracking-tight text-slate-900">Quote</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Live estimate based on your current dieline & stock.
              </p>
            </div>

            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Style</span>
                <span className="font-semibold text-slate-900">{styleSpec.shortName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Size</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {mmToUnit(design.dimensions.length, design.unit)}×
                  {mmToUnit(design.dimensions.width, design.unit)}×
                  {mmToUnit(design.dimensions.height, design.unit)} {design.unit}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Material</span>
                <span className="font-medium text-slate-900">{stock.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Thickness</span>
                <span className="font-medium text-slate-900">{board.shortLabel}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Finish</span>
                <span className="font-medium text-slate-900">
                  {finish.name.split(' ')[0]}
                  {hasFoil ? ' + Foil' : ''}
                </span>
              </div>
              <div className="flex items-baseline justify-between border-t border-slate-200 pt-2.5">
                <span className="text-slate-600">Est. at 500 units</span>
                <span className="font-mono text-base font-bold text-[#1F7D44] tabular-nums">
                  ${sampleUnitPrice.toFixed(2)}/ea
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenQuoteModal}
              className="w-full cursor-pointer rounded-xl bg-[#1F7D44] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#176134]"
            >
              Open full quote request
            </button>

            <p className="text-[11px] leading-relaxed text-slate-400">
              Minimum order quantity for {styleSpec.name} starts at {styleSpec.moq} units. Final
              production dieline supplied after structural review.
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}
