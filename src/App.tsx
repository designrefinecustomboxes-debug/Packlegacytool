import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  Download,
  FileCode2,
  FileText,
  Image as ImageIcon,
  Move,
  MoveHorizontal,
  Pause,
  Play,
  RotateCcw,
  Ruler,
} from 'lucide-react';
import { DielineEditor2D } from './components/DielineEditor2D';
import { QuoteModal } from './components/QuoteModal';
import { StudioIconRail, StudioSidebar } from './components/StudioSidebar';
import { Viewport3D, type Viewport3DHandle } from './components/Viewport3D';
import { getBoardThickness, getBoxStyle } from './data/catalog';
import { generateDieline } from './engine/dielineEngine';
import {
  exportArtworkPng,
  exportDataUrlPng,
  exportDielinePdf,
  exportDielineSvg,
} from './engine/exportEngine';
import type {
  ArtworkElement,
  BackdropTheme,
  BoxDesignState,
  BoxStyleId,
  CameraPreset,
  DielineLayerVisibility,
  FaceSide,
  ShapeElement,
  SidebarTab,
  TemplatePreset,
  ViewMode,
} from './types/studio';

const SAVED_STORAGE_KEY = 'packstudio_saved_designs_v1';

const BACKDROP_SWATCHES: { id: BackdropTheme; hex: string; label: string }[] = [
  { id: 'studio', hex: '#D8DADA', label: 'Studio Gray' },
  { id: 'warm', hex: '#EAE0D2', label: 'Warm Sand' },
  { id: 'paper', hex: '#F7F7F7', label: 'Pure White' },
  { id: 'slate', hex: '#1E293B', label: 'Slate Dark' },
];

function createInitialDesign(): BoxDesignState {
  const spec = getBoxStyle('mailer-retf');
  return {
    id: `design-${Date.now()}`,
    name: 'Mailer Box',
    styleId: 'mailer-retf',
    dimensions: { ...spec.defaultDimensions },
    unit: 'mm',
    boardThicknessId: spec.defaultBoard,
    outsideStockId: 'white-matte',
    insideStockId: 'white-matte',
    surfaceFinishId: 'matte',
    panelColors: {},
    outsideBaseColor: null,
    insideBaseColor: null,
    elements: [],
    windowEnabled: false,
    handleColor: '#1E2228',
    updatedAt: Date.now(),
  };
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export default function App() {
  const viewportRef = useRef<Viewport3DHandle>(null);

  const [design, setDesign] = useState<BoxDesignState>(createInitialDesign);
  const [history, setHistory] = useState<{ past: BoxDesignState[]; future: BoxDesignState[] }>({
    past: [],
    future: [],
  });

  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [activeTab, setActiveTab] = useState<SidebarTab>('style');
  const [activeFace, setActiveFace] = useState<FaceSide>('outside');
  const [selectedPanelId, setSelectedPanelId] = useState<string>('lid');
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);

  // 3D Controls (Default 0.68 shows exact open unboxing angle matching Pack Arrow screenshot)
  const [foldProgress, setFoldProgress] = useState(0.68);
  const [isAnimatingFold, setIsAnimatingFold] = useState(false);
  const foldAnimDirRef = useRef<-1 | 1>(-1);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('hero');
  const [cameraTrigger, setCameraTrigger] = useState(0);
  const [autoRotate, setAutoRotate] = useState(false);
  const [backdrop, setBackdrop] = useState<BackdropTheme>('studio');
  const [showDimensions3D, setShowDimensions3D] = useState(false);

  // 2D Dieline Layers (Pack Arrow exact toggles)
  const [layers, setLayers] = useState<DielineLayerVisibility>({
    cut: true,
    fold: true,
    bleed: true,
    safe: true,
    labels: true,
    artwork: true,
    dimensions: true,
  });

  // UI Popovers & Modals
  const [arrangeOpen, setArrangeOpen] = useState(false);
  const [bgOpen, setBgOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Saved designs in localStorage
  const [savedDesigns, setSavedDesigns] = useState<BoxDesignState[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2400);
  }, []);

  // Recompute structural dieline layout parametrically
  const layout = useMemo(() => {
    const board = getBoardThickness(design.boardThicknessId);
    return generateDieline(
      design.styleId,
      design.dimensions,
      board.thicknessMm,
      design.unit,
      design.windowEnabled
    );
  }, [design.styleId, design.dimensions, design.boardThicknessId, design.unit, design.windowEnabled]);

  // Keep selectedPanelId valid when switching box styles
  useEffect(() => {
    const exists = layout.panels.some((p) => p.id === selectedPanelId && p.isPrintable);
    if (!exists) {
      const fallback =
        layout.panels.find((p) => (p.id === 'lid' || p.id === 'front') && p.isPrintable) ||
        layout.panels.find((p) => p.isPrintable) ||
        layout.panels[0];
      if (fallback) setSelectedPanelId(fallback.id);
    }
  }, [layout.panels, selectedPanelId]);

  // Smooth fold animation loop (Play/Pause)
  useEffect(() => {
    if (!isAnimatingFold) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setFoldProgress((prev) => {
        let next = prev + foldAnimDirRef.current * dt * 0.48;
        if (next <= 0) {
          next = 0;
          foldAnimDirRef.current = 1;
        } else if (next >= 1) {
          next = 1;
          foldAnimDirRef.current = -1;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isAnimatingFold]);

  // Centralized design updater with undo/redo history
  const updateDesign = useCallback(
    (updater: (prev: BoxDesignState) => BoxDesignState, commit = true) => {
      setDesign((prev) => {
        const next = { ...updater(prev), updatedAt: Date.now() };
        if (commit && next !== prev) {
          setHistory((h) => ({
            past: [...h.past.slice(-24), prev],
            future: [],
          }));
        }
        return next;
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setHistory((h) => {
      if (h.past.length === 0) return h;
      const previous = h.past[h.past.length - 1];
      setDesign(previous);
      return {
        past: h.past.slice(0, -1),
        future: [design, ...h.future.slice(0, 24)],
      };
    });
  }, [design]);

  const handleRedo = useCallback(() => {
    setHistory((h) => {
      if (h.future.length === 0) return h;
      const next = h.future[0];
      setDesign(next);
      return {
        past: [...h.past, design],
        future: h.future.slice(1),
      };
    });
  }, [design]);

  // Switch style while migrating artwork to matching panels on the new dieline
  const handleChangeStyle = useCallback(
    (styleId: BoxStyleId) => {
      const spec = getBoxStyle(styleId);
      const nextBoard = getBoardThickness(spec.defaultBoard);
      const nextLayout = generateDieline(
        styleId,
        spec.defaultDimensions,
        nextBoard.thicknessMm,
        design.unit,
        Boolean(spec.hasWindow)
      );
      const validIds = new Set(
        nextLayout.panels.filter((p) => p.isPrintable).map((p) => p.id)
      );
      const fallbackPanel = validIds.has('front')
        ? 'front'
        : validIds.has('lid')
        ? 'lid'
        : nextLayout.panels.find((p) => p.isPrintable)?.id || 'front';

      updateDesign((prev) => ({
        ...prev,
        name: prev.name === getBoxStyle(prev.styleId).name ? spec.name : prev.name,
        styleId,
        dimensions: { ...spec.defaultDimensions },
        boardThicknessId: spec.defaultBoard,
        outsideStockId: spec.defaultStock,
        insideStockId: spec.defaultStock,
        outsideBaseColor: null,
        insideBaseColor: null,
        windowEnabled: Boolean(spec.hasWindow),
        elements: prev.elements.map((el) =>
          validIds.has(el.panelId) ? el : { ...el, panelId: fallbackPanel }
        ),
      }));

      setIsAnimatingFold(false);
      // Show Mailer, Burger Clamshell, Tuck End Cartons, Auto-Lock & Gable Box in open showcase poses
      const defaultFold =
        styleId === 'mailer-retf' ||
        styleId === 'burger-box' ||
        styleId === 'carton-rte' ||
        styleId === 'carton-ste' ||
        styleId === 'auto-lock' ||
        styleId === 'cigarette-box'
          ? 0.68
          : styleId === 'gable-box'
          ? 0.72
          : 1;
      setFoldProgress(defaultFold);
      setCameraPreset('hero');
      setCameraTrigger((t) => t + 1);
    },
    [design.unit, updateDesign]
  );

  const handleUpdateElement = useCallback(
    (elementId: string, patch: Partial<ArtworkElement>, commit = true) => {
      updateDesign(
        (prev) => ({
          ...prev,
          elements: prev.elements.map((el) =>
            el.id === elementId ? ({ ...el, ...patch } as ArtworkElement) : el
          ),
        }),
        commit
      );
    },
    [updateDesign]
  );

  const handleAddText = useCallback(() => {
    const id = uid('txt');
    const isDark = (() => {
      const bg = design.outsideBaseColor || '#FFFFFF';
      const r = parseInt(bg.slice(1, 3), 16) || 255;
      const g = parseInt(bg.slice(3, 5), 16) || 255;
      const b = parseInt(bg.slice(5, 7), 16) || 255;
      return activeFace === 'outside' && r * 0.299 + g * 0.587 + b * 0.114 < 130;
    })();
    const newEl: ArtworkElement = {
      id,
      type: 'text',
      panelId: selectedPanelId,
      face: activeFace,
      nx: 0.5,
      ny: 0.5,
      nw: 0.65,
      nh: 0.18,
      rotation: 0,
      opacity: 1,
      printFinish: 'standard',
      text: 'YOUR BRAND',
      fontFamily: 'Outfit',
      fontSize: 28,
      fontWeight: 700,
      fontStyle: 'normal',
      color: isDark ? '#FFFFFF' : '#0F172A',
      align: 'center',
      letterSpacing: 3,
      lineHeight: 1.15,
      label: 'YOUR BRAND',
    };
    updateDesign((prev) => ({ ...prev, elements: [...prev.elements, newEl] }));
    setSelectedElementId(id);
    setActiveTab('text');
    setDrawerOpen(true);
  }, [activeFace, design.outsideBaseColor, selectedPanelId, updateDesign]);

  const placeImageFile = useCallback(
    (file: File, panelId: string, nx = 0.5, ny = 0.5) => {
      const reader = new FileReader();
      reader.onload = () => {
        const src = String(reader.result);
        const img = new Image();
        img.onload = () => {
          const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
          const panel = layout.panels.find((p) => p.id === panelId);
          const pAspect = panel ? panel.w / Math.max(1, panel.h) : 1;
          let nw = 0.42;
          let nh = (nw * pAspect) / aspect;
          if (nh > 0.6) {
            nh = 0.6;
            nw = (nh * aspect) / pAspect;
          }
          const id = uid('img');
          const newEl: ArtworkElement = {
            id,
            type: 'image',
            panelId,
            face: activeFace,
            nx,
            ny,
            nw: Math.max(0.12, Math.min(0.88, nw)),
            nh: Math.max(0.12, Math.min(0.88, nh)),
            rotation: 0,
            opacity: 1,
            printFinish: 'standard',
            src,
            naturalWidth: img.naturalWidth,
            naturalHeight: img.naturalHeight,
            fit: 'contain',
            label: (file.name || 'Pasted image').slice(0, 18),
          };
          updateDesign((prev) => ({ ...prev, elements: [...prev.elements, newEl] }));
          setSelectedPanelId(panelId);
          setSelectedElementId(id);
          setActiveTab('upload');
          setDrawerOpen(true);
          showToast('Artwork placed on panel');
        };
        img.src = src;
      };
      reader.readAsDataURL(file);
    },
    [activeFace, layout.panels, showToast, updateDesign]
  );

  // Global Ctrl+V / Cmd+V image paste handler
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            placeImageFile(file, selectedPanelId);
            return;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [placeImageFile, selectedPanelId]);

  const handleAddIcon = useCallback(
    (iconId: string) => {
      const id = uid('ico');
      const newEl: ArtworkElement = {
        id,
        type: 'icon',
        panelId: selectedPanelId,
        face: activeFace,
        nx: 0.5,
        ny: 0.5,
        nw: 0.22,
        nh: 0.26,
        rotation: 0,
        opacity: 1,
        printFinish: 'standard',
        iconId,
        color: '#0F172A',
        label: iconId,
      };
      updateDesign((prev) => ({ ...prev, elements: [...prev.elements, newEl] }));
      setSelectedElementId(id);
      setActiveTab('shapes');
      setDrawerOpen(true);
    },
    [activeFace, selectedPanelId, updateDesign]
  );

  const handleAddShape = useCallback(
    (shapeKind: ShapeElement['shapeKind']) => {
      const id = uid('shp');
      const newEl: ArtworkElement = {
        id,
        type: 'shape',
        panelId: selectedPanelId,
        face: activeFace,
        nx: 0.5,
        ny: 0.5,
        nw: shapeKind === 'border-frame' ? 0.86 : shapeKind === 'line' ? 0.6 : 0.35,
        nh: shapeKind === 'border-frame' ? 0.82 : shapeKind === 'line' ? 0.04 : 0.28,
        rotation: 0,
        opacity: 1,
        printFinish: shapeKind === 'border-frame' ? 'gold-foil' : 'standard',
        shapeKind,
        fill: shapeKind === 'border-frame' || shapeKind === 'line' ? 'transparent' : '#1F7D44',
        stroke: shapeKind === 'border-frame' ? '#D4AF37' : '#1F7D44',
        strokeWidth: 2,
        cornerRadius: shapeKind === 'rect' ? 6 : 0,
        label: shapeKind,
      };
      updateDesign((prev) => ({ ...prev, elements: [...prev.elements, newEl] }));
      setSelectedElementId(id);
      setActiveTab('shapes');
      setDrawerOpen(true);
    },
    [activeFace, selectedPanelId, updateDesign]
  );

  const handleAddBarcode = useCallback(
    (kind: 'barcode' | 'qr') => {
      const id = uid(kind);
      const newEl: ArtworkElement = {
        id,
        type: 'barcode',
        panelId: selectedPanelId,
        face: activeFace,
        nx: 0.5,
        ny: 0.5,
        nw: kind === 'qr' ? 0.22 : 0.34,
        nh: kind === 'qr' ? 0.28 : 0.22,
        rotation: 0,
        opacity: 1,
        printFinish: 'standard',
        code: kind === 'qr' ? 'https://packstudio.co' : '890421009912',
        color: '#0F172A',
        backgroundColor: '#FFFFFF',
        showText: kind === 'barcode',
        kind,
        label: kind === 'qr' ? 'QR Code' : 'Barcode',
      };
      updateDesign((prev) => ({ ...prev, elements: [...prev.elements, newEl] }));
      setSelectedElementId(id);
      setActiveTab('qr');
      setDrawerOpen(true);
    },
    [activeFace, selectedPanelId, updateDesign]
  );

  const handleDuplicateElement = useCallback(
    (id: string) => {
      const el = design.elements.find((e) => e.id === id);
      if (!el) return;
      const newId = uid(el.type.slice(0, 3));
      const copy: ArtworkElement = {
        ...el,
        id: newId,
        nx: Math.min(0.92, el.nx + 0.05),
        ny: Math.min(0.92, el.ny + 0.05),
      };
      updateDesign((prev) => ({ ...prev, elements: [...prev.elements, copy] }));
      setSelectedElementId(newId);
    },
    [design.elements, updateDesign]
  );

  const handleDeleteElement = useCallback(
    (id: string) => {
      updateDesign((prev) => ({
        ...prev,
        elements: prev.elements.filter((e) => e.id !== id),
      }));
      if (selectedElementId === id) setSelectedElementId(null);
    },
    [selectedElementId, updateDesign]
  );

  const handleReorderElement = useCallback(
    (id: string, dir: 'up' | 'down') => {
      updateDesign((prev) => {
        const idx = prev.elements.findIndex((e) => e.id === id);
        if (idx < 0) return prev;
        const target = dir === 'up' ? idx + 1 : idx - 1;
        if (target < 0 || target >= prev.elements.length) return prev;
        const arr = [...prev.elements];
        [arr[idx], arr[target]] = [arr[target], arr[idx]];
        return { ...prev, elements: arr };
      });
    },
    [updateDesign]
  );

  const handleLoadTemplate = useCallback(
    (preset: TemplatePreset) => {
      const loaded: BoxDesignState = {
        ...preset.state,
        id: uid('tpl'),
        updatedAt: Date.now(),
      };
      updateDesign(() => loaded);
      setSelectedElementId(null);
      setFoldProgress(preset.state.styleId === 'mailer-retf' ? 0.68 : 1);
      setCameraPreset('hero');
      setCameraTrigger((t) => t + 1);
      showToast(`Loaded "${preset.name}"`);
    },
    [showToast, updateDesign]
  );

  const handleSaveCurrentDesign = useCallback(() => {
    const snap: BoxDesignState = { ...design, id: uid('save'), updatedAt: Date.now() };
    const next = [snap, ...savedDesigns].slice(0, 12);
    setSavedDesigns(next);
    try {
      localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage quota guard
    }
    showToast('Design saved locally');
  }, [design, savedDesigns, showToast]);

  const handleDeleteSavedDesign = useCallback(
    (id: string) => {
      const next = savedDesigns.filter((d) => d.id !== id);
      setSavedDesigns(next);
      try {
        localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
    },
    [savedDesigns]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedElementId) {
        e.preventDefault();
        handleDeleteElement(selectedElementId);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleDeleteElement, handleRedo, handleUndo, selectedElementId]);

  const handleSelectRailTab = (tab: SidebarTab) => {
    if (drawerOpen && activeTab === tab) {
      setDrawerOpen(false);
    } else {
      setActiveTab(tab);
      setDrawerOpen(true);
    }
  };

  const triggerCamera = (preset: CameraPreset) => {
    setCameraPreset(preset);
    setCameraTrigger((t) => t + 1);
  };

  const handleSnapshot3D = () => {
    const url = viewportRef.current?.captureSnapshot();
    if (url) {
      exportDataUrlPng(url, `${design.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-3d.png`);
      showToast('3D snapshot exported');
    } else {
      showToast('Switch to 3D or Split view to capture snapshot');
    }
    setExportOpen(false);
  };

  const currentBgSwatch = BACKDROP_SWATCHES.find((b) => b.id === backdrop)?.hex || '#D8DADA';

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#F4F5F5] text-slate-900">
      {/* Slim Top Studio Bar with Pack Legacy Brand Accent */}
      <div className="h-[2.5px] shrink-0 bg-gradient-to-r from-[#63B246] via-[#1F7D44] to-[#E85A4F]" />
      <header className="z-30 flex h-12 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4">
        <div className="flex min-w-0 items-center gap-3">
          <img
            src="/assets/aistudio/image_6b148410.png"
            alt="Pack Legacy — A Legacy in Packaging"
            className="h-8 w-auto shrink-0 object-contain"
          />
          <span className="hidden h-5 w-px bg-slate-200 sm:block" />
          <input
            type="text"
            value={design.name}
            onChange={(e) => updateDesign((prev) => ({ ...prev, name: e.target.value }), false)}
            aria-label="Design Name"
            className="hidden h-8 w-44 truncate rounded-md border border-transparent bg-transparent px-2 text-xs leading-normal font-medium text-slate-700 outline-none hover:border-slate-200 focus:border-[#1F7D44] focus:bg-white sm:block md:w-56"
          />
        </div>

        <div className="flex shrink-0 items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5">
          {(
            [
              ['2d', '2D'],
              ['split', 'Split'],
              ['3d', '3D'],
            ] as [ViewMode, string][]
          ).map(([mode, label]) => (
            <button
              type="button"
              key={mode}
              onClick={() => setViewMode(mode)}
              className={`cursor-pointer rounded-md px-3 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                viewMode === mode
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <div className="relative">
            <button
              type="button"
              onClick={() => setExportOpen((v) => !v)}
              className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 whitespace-nowrap transition-colors hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export
              <ChevronDown className="h-3 w-3 opacity-60" />
            </button>
            {exportOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setExportOpen(false)} />
                <div className="absolute right-0 z-50 mt-1.5 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
                  <button
                    type="button"
                    onClick={() => {
                      exportDielineSvg(design, layout, activeFace);
                      setExportOpen(false);
                      showToast('SVG dieline downloaded');
                    }}
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-100"
                  >
                    <FileCode2 className="h-4 w-4 text-[#1F7D44]" />
                    <div>
                      <div className="font-medium">Print Dieline (SVG)</div>
                      <div className="text-[10px] text-slate-400">Vector cut, fold & art</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      exportDielinePdf(design, layout, activeFace);
                      setExportOpen(false);
                      showToast('PDF dieline downloaded');
                    }}
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-100"
                  >
                    <FileText className="h-4 w-4 text-[#E85A4F]" />
                    <div>
                      <div className="font-medium">Production Sheet (PDF)</div>
                      <div className="text-[10px] text-slate-400">A3 scaled spec & legend</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void exportArtworkPng(design, layout, activeFace);
                      setExportOpen(false);
                      showToast('Flat artwork PNG exported');
                    }}
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-100"
                  >
                    <ImageIcon className="h-4 w-4 text-sky-600" />
                    <div>
                      <div className="font-medium">Flat Artwork Sheet (PNG)</div>
                      <div className="text-[10px] text-slate-400">High-res 2400px proof</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={handleSnapshot3D}
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-100"
                  >
                    <Camera className="h-4 w-4 text-slate-700" />
                    <div>
                      <div className="font-medium">3D Render Snapshot (PNG)</div>
                      <div className="text-[10px] text-slate-400">Current camera angle</div>
                    </div>
                  </button>
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setQuoteOpen(true)}
            className="cursor-pointer rounded-lg bg-[#1F7D44] px-3.5 py-1 text-[11px] font-semibold text-white whitespace-nowrap shadow-xs transition-colors hover:bg-[#176134]"
          >
            Get Quote
          </button>
        </div>
      </header>

      {/* Exact Pack Arrow 3-Pane Workspace: [2D Dieline] | [3D Preview + Floating Rail] | [White Style Drawer] */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <main className="relative flex min-w-0 flex-1 overflow-hidden">
          {/* LEFT PANE: 2D Dieline */}
          {(viewMode === '2d' || viewMode === 'split') && (
            <section
              className={`relative min-w-0 overflow-hidden bg-[#F4F5F5] ${
                viewMode === 'split' ? 'flex-[1.12]' : 'flex-1'
              }`}
            >
              <DielineEditor2D
                design={design}
                layout={layout}
                activeFace={activeFace}
                onChangeFace={setActiveFace}
                selectedPanelId={selectedPanelId}
                onSelectPanel={setSelectedPanelId}
                selectedElementId={selectedElementId}
                onSelectElement={(id) => {
                  setSelectedElementId(id);
                  if (id) {
                    const found = design.elements.find((e) => e.id === id);
                    if (found?.type === 'text') setActiveTab('text');
                    else if (found?.type === 'image') setActiveTab('upload');
                    else if (found?.type === 'barcode') setActiveTab('qr');
                    else if (found) setActiveTab('shapes');
                    setDrawerOpen(true);
                  }
                }}
                onUpdateElement={handleUpdateElement}
                onDropImageOnPanel={placeImageFile}
                layers={layers}
                onToggleLayer={(key) =>
                  setLayers((prev) => ({ ...prev, [key]: !prev[key] }))
                }
                onExportSvg={() => {
                  exportDielineSvg(design, layout, activeFace);
                  showToast('SVG dieline downloaded');
                }}
                onExportPdf={() => {
                  exportDielinePdf(design, layout, activeFace);
                  showToast('PDF dieline downloaded');
                }}
                onUndo={handleUndo}
                onRedo={handleRedo}
                canUndo={history.past.length > 0}
                canRedo={history.future.length > 0}
              />

              {/* Subtle rounded vertical handle separating 2D and 3D (matches Pack Arrow screenshot) */}
              {viewMode === 'split' && (
                <div className="pointer-events-none absolute top-1/2 right-0 z-20 h-14 w-1.5 -translate-y-1/2 rounded-l-full bg-white shadow-sm" />
              )}
            </section>
          )}

          {/* CENTER PANE: 3D Preview + Floating Vertical Icon Rail */}
          {(viewMode === '3d' || viewMode === 'split') && (
            <section className="relative min-w-0 flex-1 overflow-hidden border-l border-slate-200/70 bg-[#D8DADA]">
              <Viewport3D
                ref={viewportRef}
                design={design}
                layout={layout}
                foldProgress={foldProgress}
                cameraPreset={cameraPreset}
                cameraTrigger={cameraTrigger}
                autoRotate={autoRotate}
                backdrop={backdrop}
                showDimensions={showDimensions3D}
                selectedPanelId={selectedPanelId}
                onSelectPanel={(panelId, face) => {
                  setSelectedPanelId(panelId);
                  if (face) setActiveFace(face);
                  setActiveTab('colour');
                  setDrawerOpen(true);
                }}
              />

              {/* Top-Left Hint Pill */}
              <div
                className={`pointer-events-none absolute left-3 z-20 flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-medium text-slate-600 shadow-[0_2px_10px_rgba(15,23,42,0.08)] ${
                  showDimensions3D ? 'top-12' : 'top-3'
                }`}
              >
                <MoveHorizontal className="h-3 w-3 text-slate-400" />
                Drag to rotate · scroll to zoom
              </div>

              {/* Top-Right Arrange & Background Pills */}
              <div className="pointer-events-auto absolute top-3 right-3 z-30 flex items-center gap-1.5 rounded-full border border-slate-200 bg-white p-1 shadow-[0_2px_10px_rgba(15,23,42,0.08)]">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setArrangeOpen((v) => !v);
                      setBgOpen(false);
                    }}
                    className={`flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      arrangeOpen
                        ? 'bg-[#EBF5EE] text-[#1F7D44]'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Move className="h-3 w-3" />
                    Arrange
                  </button>
                  {arrangeOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => setArrangeOpen(false)}
                      />
                      <div className="absolute right-0 z-50 mt-2 w-48 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
                        <button
                          type="button"
                          onClick={() => {
                            setShowDimensions3D((v) => !v);
                            setArrangeOpen(false);
                          }}
                          className="flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-xs text-slate-700 hover:bg-slate-100"
                        >
                          <span className="flex items-center gap-2">
                            <Ruler className="h-3.5 w-3.5 text-slate-500" />
                            Dimensions
                          </span>
                          <span className="text-[10px] font-semibold text-[#1F7D44]">
                            {showDimensions3D ? 'On' : 'Off'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAutoRotate((v) => !v);
                            setArrangeOpen(false);
                          }}
                          className="flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-xs text-slate-700 hover:bg-slate-100"
                        >
                          <span>Auto-orbit</span>
                          <span className="text-[10px] font-semibold text-[#1F7D44]">
                            {autoRotate ? 'On' : 'Off'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            viewportRef.current?.resetCamera();
                            setArrangeOpen(false);
                          }}
                          className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-slate-700 hover:bg-slate-100"
                        >
                          <RotateCcw className="h-3.5 w-3.5 text-slate-500" />
                          Reset view
                        </button>
                      </div>
                    </>
                  )}
                </div>

                <span className="h-4 w-px bg-slate-200" />

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setBgOpen((v) => !v);
                      setArrangeOpen(false);
                    }}
                    className={`flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      bgOpen ? 'bg-[#EBF5EE] text-[#1F7D44]' : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span
                      className="h-3 w-3 rounded border border-slate-300"
                      style={{ backgroundColor: currentBgSwatch }}
                    />
                    Background
                  </button>
                  {bgOpen && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setBgOpen(false)} />
                      <div className="absolute right-0 z-50 mt-2 w-44 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
                        <div className="mb-1.5 px-1 text-[10px] font-semibold text-slate-500">
                          Stage backdrop
                        </div>
                        <div className="space-y-1">
                          {BACKDROP_SWATCHES.map((sw) => (
                            <button
                              type="button"
                              key={sw.id}
                              onClick={() => {
                                setBackdrop(sw.id);
                                setBgOpen(false);
                              }}
                              className={`flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs ${
                                backdrop === sw.id
                                  ? 'bg-[#EBF5EE] font-semibold text-[#1F7D44]'
                                  : 'text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              <span
                                className="h-4 w-4 rounded border border-black/15"
                                style={{ backgroundColor: sw.hex }}
                              />
                              <span>{sw.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Floating Rounded White Vertical Icon Rail on Right Edge of 3D Pane (Exact Pack Arrow layout) */}
              <div className="pointer-events-none absolute top-1/2 right-3 z-20 -translate-y-1/2">
                <StudioIconRail
                  activeTab={activeTab}
                  drawerOpen={drawerOpen}
                  onSelectTab={handleSelectRailTab}
                />
              </div>

              {/* Bottom-Center TWO Stacked White Pills: Camera Presets + Closed/Flat Fold Slider */}
              <div className="pointer-events-auto absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-2">
                {/* Pill 1: Camera Presets */}
                <div className="flex items-center gap-0.5 rounded-xl border border-slate-200/90 bg-white px-2 py-1 shadow-[0_4px_18px_rgba(15,23,42,0.08)]">
                  {(
                    [
                      ['front', 'Front'],
                      ['back', 'Back'],
                      ['left', 'Left'],
                      ['right', 'Right'],
                      ['top', 'Top'],
                      ['bottom', 'Bottom'],
                      ['hero', '3/4'],
                    ] as [CameraPreset, string][]
                  ).map(([preset, label]) => (
                    <button
                      type="button"
                      key={preset}
                      onClick={() => triggerCamera(preset)}
                      className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                        cameraPreset === preset
                          ? 'bg-[#EBF5EE] text-[#1F7D44]'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Pill 2: Closed [===●===] Flat */}
                <div className="flex items-center gap-3 rounded-xl border border-slate-200/90 bg-white px-3.5 py-1.5 shadow-[0_4px_18px_rgba(15,23,42,0.08)]">
                  <button
                    type="button"
                    onClick={() => setIsAnimatingFold((v) => !v)}
                    className="flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#1F7D44]"
                    title={isAnimatingFold ? 'Pause fold animation' : 'Animate fold/unfold'}
                  >
                    {isAnimatingFold ? (
                      <Pause className="h-3 w-3" />
                    ) : (
                      <Play className="h-3 w-3 translate-x-[0.5px]" />
                    )}
                  </button>
                  <span className="text-[11px] font-semibold text-slate-800 whitespace-nowrap">
                    Closed
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={1 - foldProgress}
                    onChange={(e) => {
                      setIsAnimatingFold(false);
                      setFoldProgress(1 - Number(e.target.value));
                    }}
                    aria-label="Fold box from closed to flat"
                    className="studio-slider w-40 sm:w-48"
                  />
                  <span className="text-[11px] font-semibold text-slate-800 whitespace-nowrap">
                    Flat
                  </span>
                </div>
              </div>
            </section>
          )}
        </main>

        {/* RIGHT PANE: White Inspector Drawer (Style / Size / Upload / Text / Shapes / QR / Colour / Finish / Quote) */}
        {drawerOpen && (
          <StudioSidebar
            activeTab={activeTab}
            design={design}
            layout={layout}
            activeFace={activeFace}
            onChangeFace={setActiveFace}
            selectedPanelId={selectedPanelId}
            onSelectPanel={setSelectedPanelId}
            selectedElementId={selectedElementId}
            onSelectElement={setSelectedElementId}
            onUpdateDesign={updateDesign}
            onChangeStyle={handleChangeStyle}
            onUpdateElement={handleUpdateElement}
            onAddText={handleAddText}
            onUploadImage={(file) => placeImageFile(file, selectedPanelId)}
            onAddIcon={handleAddIcon}
            onAddShape={handleAddShape}
            onAddBarcode={handleAddBarcode}
            onDuplicateElement={handleDuplicateElement}
            onDeleteElement={handleDeleteElement}
            onReorderElement={handleReorderElement}
            onLoadTemplate={handleLoadTemplate}
            savedDesigns={savedDesigns}
            onSaveCurrentDesign={handleSaveCurrentDesign}
            onLoadSavedDesign={(d) => {
              updateDesign(() => ({ ...d }));
              showToast(`Loaded "${d.name}"`);
            }}
            onDeleteSavedDesign={handleDeleteSavedDesign}
            onOpenQuoteModal={() => setQuoteOpen(true)}
          />
        )}
      </div>

      {/* Quote Modal */}
      {quoteOpen && <QuoteModal design={design} onClose={() => setQuoteOpen(false)} />}

      {/* Subtle Toast Notification */}
      {toast && (
        <div className="pointer-events-none fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
