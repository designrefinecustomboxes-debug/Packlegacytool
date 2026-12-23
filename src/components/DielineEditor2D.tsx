import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Eye,
  Hand,
  Maximize2,
  MousePointer2,
  Redo2,
  RotateCw,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { getPrintFinish } from '../data/catalog';
import { iconToSvgDataUrl } from '../data/elements';
import { getEffectivePanelColor } from '../engine/textureRenderer';
import type {
  ArtworkElement,
  BarcodeElement,
  BoxDesignState,
  DielineLayout,
  DielineLayerVisibility,
  DielinePanel,
  FaceSide,
  ImageElement,
  ShapeElement,
  TextElement,
} from '../types/studio';

interface DielineEditor2DProps {
  design: BoxDesignState;
  layout: DielineLayout;
  activeFace: FaceSide;
  onChangeFace: (face: FaceSide) => void;
  selectedPanelId: string | null;
  onSelectPanel: (panelId: string) => void;
  selectedElementId: string | null;
  onSelectElement: (elementId: string | null) => void;
  onUpdateElement: (elementId: string, patch: Partial<ArtworkElement>, commitHistory?: boolean) => void;
  onDropImageOnPanel: (file: File, panelId: string, nx: number, ny: number) => void;
  layers: DielineLayerVisibility;
  onToggleLayer: (key: keyof DielineLayerVisibility) => void;
  onExportSvg: () => void;
  onExportPdf: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

type DragState =
  | {
      kind: 'move';
      elementId: string;
      panel: DielinePanel;
      startClientX: number;
      startClientY: number;
      origNx: number;
      origNy: number;
    }
  | {
      kind: 'resize';
      elementId: string;
      panel: DielinePanel;
      corner: 'nw' | 'ne' | 'sw' | 'se';
      startClientX: number;
      startClientY: number;
      origNw: number;
      origNh: number;
      origNx: number;
      origNy: number;
    }
  | {
      kind: 'rotate';
      elementId: string;
      cxScreen: number;
      cyScreen: number;
      startAngle: number;
      origRotation: number;
    }
  | {
      kind: 'pan';
      startClientX: number;
      startClientY: number;
      origPanX: number;
      origPanY: number;
    };

function BarcodeSvgPreview({ el, w, h }: { el: BarcodeElement; w: number; h: number }) {
  const seed = el.code || '890123456789';
  if (el.kind === 'qr') {
    const dim = Math.min(w, h) * 0.92;
    const cells = 11;
    const cell = dim / cells;
    const rects: React.ReactElement[] = [];
    for (let r = 0; r < cells; r++) {
      for (let c = 0; c < cells; c++) {
        const isCorner =
          (r < 3 && c < 3) || (r < 3 && c >= cells - 3) || (r >= cells - 3 && c < 3);
        const hash = (r * 31 + c * 17 + seed.charCodeAt((r + c) % seed.length) * 13) % 100;
        if (isCorner || hash < 48) {
          rects.push(
            <rect
              key={`${r}-${c}`}
              x={-dim / 2 + c * cell}
              y={-dim / 2 + r * cell}
              width={cell * 0.95}
              height={cell * 0.95}
              fill={el.color}
            />
          );
        }
      }
    }
    return (
      <g>
        {el.backgroundColor !== 'transparent' && (
          <rect x={-w / 2} y={-h / 2} width={w} height={h} fill={el.backgroundColor} />
        )}
        {rects}
      </g>
    );
  }
  const bars = 36;
  const padX = w * 0.06;
  const usableW = w - padX * 2;
  const step = usableW / bars;
  const barH = el.showText ? h * 0.72 : h * 0.9;
  return (
    <g>
      {el.backgroundColor !== 'transparent' && (
        <rect x={-w / 2} y={-h / 2} width={w} height={h} fill={el.backgroundColor} />
      )}
      {Array.from({ length: bars }).map((_, i) => {
        const ch = seed.charCodeAt(i % seed.length);
        const guard = i === 0 || i === 2 || i === bars - 1 || i === bars - 3;
        if (!guard && (ch + i * 7) % 3 === 0) return null;
        return (
          <rect
            key={i}
            x={-usableW / 2 + i * step}
            y={-h / 2 + h * 0.04}
            width={step * (guard ? 0.68 : 0.56)}
            height={barH}
            fill={el.color}
          />
        );
      })}
      {el.showText && (
        <text
          x={0}
          y={h / 2 - h * 0.04}
          fill={el.color}
          fontSize={Math.max(3, h * 0.19)}
          fontFamily="JetBrains Mono, monospace"
          textAnchor="middle"
        >
          {seed}
        </text>
      )}
    </g>
  );
}

export function DielineEditor2D({
  design,
  layout,
  activeFace,
  onChangeFace,
  selectedPanelId,
  onSelectPanel,
  selectedElementId,
  onSelectElement,
  onUpdateElement,
  onDropImageOnPanel,
  layers,
  onToggleLayer,
  onExportSvg,
  onExportPdf,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
}: DielineEditor2DProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [tool, setTool] = useState<'select' | 'pan'>('select');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [rot90, setRot90] = useState(0);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [snapGuide, setSnapGuide] = useState<{ panelId: string; x?: boolean; y?: boolean } | null>(null);
  const [dropHoverPanelId, setDropHoverPanelId] = useState<string | null>(null);

  const getSvgScale = useCallback(() => {
    const svg = svgRef.current;
    if (!svg) return 1;
    const rect = svg.getBoundingClientRect();
    return layout.totalWidth / Math.max(1, rect.width);
  }, [layout.totalWidth]);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    setZoom((z) => Math.max(0.45, Math.min(4, Number((z * factor).toFixed(2)))));
  };

  useEffect(() => {
    if (!drag) return;
    const onMove = (e: PointerEvent) => {
      const unitPerPx = getSvgScale();
      if (drag.kind === 'pan') {
        setPan({
          x: drag.origPanX + (e.clientX - drag.startClientX),
          y: drag.origPanY + (e.clientY - drag.startClientY),
        });
        return;
      }
      if (drag.kind === 'move') {
        const dxMm = (e.clientX - drag.startClientX) * unitPerPx;
        const dyMm = (e.clientY - drag.startClientY) * unitPerPx;
        let nx = drag.origNx + dxMm / drag.panel.w;
        let ny = drag.origNy + dyMm / drag.panel.h;
        let snapX = false;
        let snapY = false;
        if (Math.abs(nx - 0.5) < 0.025) {
          nx = 0.5;
          snapX = true;
        }
        if (Math.abs(ny - 0.5) < 0.025) {
          ny = 0.5;
          snapY = true;
        }
        nx = Math.max(-0.1, Math.min(1.1, nx));
        ny = Math.max(-0.1, Math.min(1.1, ny));
        setSnapGuide(snapX || snapY ? { panelId: drag.panel.id, x: snapX, y: snapY } : null);
        onUpdateElement(drag.elementId, { nx, ny }, false);
        return;
      }
      if (drag.kind === 'resize') {
        const dxMm = (e.clientX - drag.startClientX) * unitPerPx;
        const dyMm = (e.clientY - drag.startClientY) * unitPerPx;
        const sx = drag.corner === 'ne' || drag.corner === 'se' ? 1 : -1;
        const sy = drag.corner === 'sw' || drag.corner === 'se' ? 1 : -1;
        const nw = Math.max(0.06, Math.min(1.4, drag.origNw + (dxMm * sx * 2) / drag.panel.w));
        const nh = Math.max(0.05, Math.min(1.4, drag.origNh + (dyMm * sy * 2) / drag.panel.h));
        onUpdateElement(drag.elementId, { nw, nh }, false);
        return;
      }
      if (drag.kind === 'rotate') {
        const curAngle = Math.atan2(e.clientY - drag.cyScreen, e.clientX - drag.cxScreen);
        let deg = drag.origRotation + ((curAngle - drag.startAngle) * 180) / Math.PI;
        const snapDeg = Math.round(deg / 45) * 45;
        if (Math.abs(deg - snapDeg) < 4) deg = snapDeg;
        onUpdateElement(drag.elementId, { rotation: Math.round(deg) }, false);
      }
    };
    const onUp = () => {
      if (drag.kind !== 'pan') onUpdateElement(drag.elementId, {}, true);
      setDrag(null);
      setSnapGuide(null);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [drag, getSvgScale, onUpdateElement]);

  const activeElementsByPanel = useMemo(() => {
    const map = new Map<string, ArtworkElement[]>();
    for (const el of design.elements) {
      if (el.face !== activeFace) continue;
      const list = map.get(el.panelId) || [];
      list.push(el);
      map.set(el.panelId, list);
    }
    return map;
  }, [design.elements, activeFace]);

  const handleDropOnPanel = (e: React.DragEvent, panel: DielinePanel) => {
    e.preventDefault();
    e.stopPropagation();
    setDropHoverPanelId(null);
    const file = e.dataTransfer.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const svg = svgRef.current;
    if (!svg) return;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const loc = pt.matrixTransform(ctm.inverse());
    const nx = Math.max(0.1, Math.min(0.9, (loc.x - panel.x) / panel.w));
    const ny = Math.max(0.1, Math.min(0.9, (loc.y - panel.y) / panel.h));
    onDropImageOnPanel(file, panel.id, nx, ny);
  };

  const handleSize = Math.max(3.5, layout.totalWidth * 0.0085);

  const chipStyle = (active: boolean, activeDot: string) =>
    `flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
      active
        ? 'border-slate-300 bg-white text-slate-900 shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
        : 'border-slate-200 bg-slate-100/70 text-slate-400 hover:text-slate-600'
    }` + (activeDot ? '' : '');

  return (
    <div
      onWheel={handleWheel}
      onPointerDown={(e) => {
        if (tool === 'pan' || e.button === 1 || e.shiftKey) {
          setDrag({
            kind: 'pan',
            startClientX: e.clientX,
            startClientY: e.clientY,
            origPanX: pan.x,
            origPanY: pan.y,
          });
        } else if (e.target === e.currentTarget || (e.target as Element).getAttribute('data-bg') === 'true') {
          onSelectElement(null);
        }
      }}
      className={`relative flex h-full w-full items-center justify-center overflow-hidden bg-[#F4F5F5] select-none ${
        tool === 'pan' ? 'cursor-grab active:cursor-grabbing' : ''
      }`}
    >
      {/* Top Bar Inside 2D Canvas: Layer Chips Left + SVG/PDF Right */}
      <div className="pointer-events-auto absolute top-3 right-3 left-3 z-20 flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <button onClick={() => onToggleLayer('cut')} className={chipStyle(layers.cut, 'cut')}>
              <span className="inline-block h-[2px] w-2.5 bg-[#1F7D44]" />
              Cut
            </button>
            <button onClick={() => onToggleLayer('fold')} className={chipStyle(layers.fold, 'fold')}>
              <span className="inline-block h-0 w-2.5 border-t-2 border-dotted border-[#5A7572]" />
              Fold
            </button>
            <button onClick={() => onToggleLayer('bleed')} className={chipStyle(layers.bleed, 'bleed')}>
              <span className="inline-block h-[2px] w-2.5 bg-[#CBD5E1]" />
              Bleed
            </button>
            <button onClick={() => onToggleLayer('safe')} className={chipStyle(layers.safe, 'safe')}>
              <span className="inline-block h-[2px] w-2.5 bg-[#60A5FA]" />
              Safe
            </button>
            <button onClick={() => onToggleLayer('labels')} className={chipStyle(layers.labels, 'labels')}>
              <span className="inline-block h-[2px] w-2.5 bg-[#94A3B8]" />
              Labels
            </button>
            <div className="ml-0.5 flex shrink-0 rounded-full border border-slate-200 bg-white p-0.5">
              <button
                onClick={() => onChangeFace('outside')}
                className={`cursor-pointer rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors ${
                  activeFace === 'outside' ? 'bg-[#1F7D44] text-white' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Out
              </button>
              <button
                onClick={() => onChangeFace('inside')}
                className={`cursor-pointer rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors ${
                  activeFace === 'inside' ? 'bg-[#1F7D44] text-white' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                In
              </button>
            </div>
          </div>
          <div className="rounded-full border border-slate-200/80 bg-white/95 px-2.5 py-1 text-[10px] font-medium text-slate-500 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            Paste (Ctrl+V) or drop artwork anywhere on the box
          </div>
        </div>

        {/* SVG & PDF Direct Export Pills */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            onClick={onExportSvg}
            className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 whitespace-nowrap shadow-sm transition-colors hover:bg-slate-50"
          >
            <Download className="h-3 w-3" />
            SVG
          </button>
          <button
            onClick={onExportPdf}
            className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 whitespace-nowrap shadow-sm transition-colors hover:bg-slate-50"
          >
            <Download className="h-3 w-3" />
            PDF
          </button>
        </div>
      </div>

      {/* Main Scalable SVG Dieline */}
      <div
        className="flex h-full w-full items-center justify-center px-6 pt-24 pb-24"
        data-bg="true"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom}) rotate(${rot90}deg)`,
          transformOrigin: 'center center',
        }}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${layout.totalWidth} ${layout.totalHeight}`}
          className="max-h-full max-w-full overflow-visible"
          data-bg="true"
        >
          <defs>
            {layout.panels.map((p) => (
              <clipPath id={`clip-${p.id}`} key={p.id}>
                {p.svgPath ? <path d={p.svgPath} /> : <rect x={p.x} y={p.y} width={p.w} height={p.h} />}
              </clipPath>
            ))}
          </defs>

          {/* Bleed Line */}
          {layers.bleed &&
            layout.bleedPaths.map((d, i) => (
              <path
                key={`bleed-${i}`}
                d={d}
                fill="none"
                stroke="#CBD5E1"
                strokeWidth={Math.max(0.7, layout.totalWidth * 0.0014)}
              />
            ))}

          {/* Panels */}
          {layout.panels.map((p) => {
            const isSelected = selectedPanelId === p.id;
            const customFill = getEffectivePanelColor(design, p.id, activeFace);
            const isDrop = dropHoverPanelId === p.id;
            const panelEls = activeElementsByPanel.get(p.id) || [];
            const isWhite = customFill.toLowerCase() === '#f5f5f3' || customFill.toLowerCase() === '#ffffff' || customFill.toLowerCase() === '#ecece8';

            return (
              <g
                key={p.id}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPanel(p.id);
                  if (e.target === e.currentTarget) onSelectElement(null);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setDropHoverPanelId(p.id);
                }}
                onDragLeave={() => setDropHoverPanelId(null)}
                onDrop={(e) => handleDropOnPanel(e, p)}
                className="cursor-pointer"
              >
                {p.svgPath ? (
                  <path
                    d={p.svgPath}
                    fill={p.isPrintable ? (isWhite ? '#FFFFFF' : customFill) : '#FFFFFF'}
                  />
                ) : (
                  <rect
                    x={p.x}
                    y={p.y}
                    width={p.w}
                    height={p.h}
                    fill={p.isPrintable ? (isWhite ? '#FFFFFF' : customFill) : '#FFFFFF'}
                  />
                )}

                {/* Die-cut window indicator */}
                {p.hasWindow && p.windowRect && (
                  <rect
                    x={p.windowRect.x}
                    y={p.windowRect.y}
                    width={p.windowRect.w}
                    height={p.windowRect.h}
                    rx={12}
                    fill="#E0F2FE"
                    fillOpacity={0.5}
                    stroke="#38BDF8"
                    strokeWidth={1.1}
                    strokeDasharray="4 3"
                  />
                )}

                {/* Light blue dashed Safe Zone inset inside every printable panel (exact Pack Arrow look!) */}
                {layers.safe && p.w > 18 && p.h > 18 && (
                  <rect
                    x={p.x + 4}
                    y={p.y + 4}
                    width={Math.max(4, p.w - 8)}
                    height={Math.max(4, p.h - 8)}
                    fill="none"
                    stroke="#7DD3FC"
                    strokeWidth={Math.max(0.65, layout.totalWidth * 0.0014)}
                    strokeDasharray="3 2.5"
                    opacity={isSelected ? 0.95 : 0.72}
                    pointerEvents="none"
                  />
                )}

                {/* Artwork Elements */}
                {layers.artwork && (
                  <g clipPath={`url(#clip-${p.id})`}>
                    {panelEls.map((el) => {
                      const cx = p.x + el.nx * p.w;
                      const cy = p.y + el.ny * p.h;
                      const ew = Math.max(4, el.nw * p.w);
                      const eh = Math.max(4, el.nh * p.h);
                      const finish = getPrintFinish(el.printFinish);
                      return (
                        <g
                          key={el.id}
                          transform={`translate(${cx}, ${cy}) rotate(${el.rotation})`}
                          opacity={el.opacity}
                          onPointerDown={(e) => {
                            if (el.locked || tool === 'pan') return;
                            e.stopPropagation();
                            onSelectPanel(p.id);
                            onSelectElement(el.id);
                            setDrag({
                              kind: 'move',
                              elementId: el.id,
                              panel: p,
                              startClientX: e.clientX,
                              startClientY: e.clientY,
                              origNx: el.nx,
                              origNy: el.ny,
                            });
                          }}
                          className={el.locked ? 'cursor-not-allowed' : 'cursor-move'}
                        >
                          {el.type === 'text' && (
                            <text
                              x={
                                (el as TextElement).align === 'left'
                                  ? -ew / 2
                                  : (el as TextElement).align === 'right'
                                  ? ew / 2
                                  : 0
                              }
                              y={0}
                              textAnchor={
                                (el as TextElement).align === 'left'
                                  ? 'start'
                                  : (el as TextElement).align === 'right'
                                  ? 'end'
                                  : 'middle'
                              }
                              dominantBaseline="middle"
                              fontFamily={`${(el as TextElement).fontFamily}, sans-serif`}
                              fontSize={(el as TextElement).fontSize * (p.w / 110)}
                              fontWeight={(el as TextElement).fontWeight}
                              fontStyle={(el as TextElement).fontStyle}
                              fill={finish.previewHex || (el as TextElement).color}
                              letterSpacing={(el as TextElement).letterSpacing * 0.4}
                            >
                              {(el as TextElement).text}
                            </text>
                          )}
                          {el.type === 'image' && (
                            <image
                              href={(el as ImageElement).src}
                              x={-ew / 2}
                              y={-eh / 2}
                              width={ew}
                              height={eh}
                              preserveAspectRatio={
                                (el as ImageElement).fit === 'cover' ? 'xMidYMid slice' : 'xMidYMid meet'
                              }
                            />
                          )}
                          {el.type === 'icon' && (
                            <image
                              href={iconToSvgDataUrl(
                                (el as { iconId: string; color: string }).iconId,
                                finish.previewHex || (el as { color: string }).color
                              )}
                              x={-Math.min(ew, eh) / 2}
                              y={-Math.min(ew, eh) / 2}
                              width={Math.min(ew, eh)}
                              height={Math.min(ew, eh)}
                            />
                          )}
                          {el.type === 'shape' && (() => {
                            const s = el as ShapeElement;
                            if (s.shapeKind === 'circle') {
                              return (
                                <ellipse
                                  cx={0}
                                  cy={0}
                                  rx={ew / 2}
                                  ry={eh / 2}
                                  fill={s.fill === 'transparent' ? 'none' : s.fill}
                                  stroke={s.stroke === 'transparent' ? 'none' : s.stroke}
                                  strokeWidth={Math.max(0.6, s.strokeWidth * 0.35)}
                                />
                              );
                            }
                            if (s.shapeKind === 'line') {
                              return (
                                <line
                                  x1={-ew / 2}
                                  y1={0}
                                  x2={ew / 2}
                                  y2={0}
                                  stroke={s.stroke}
                                  strokeWidth={Math.max(1, s.strokeWidth * 0.45)}
                                />
                              );
                            }
                            return (
                              <rect
                                x={-ew / 2}
                                y={-eh / 2}
                                width={ew}
                                height={eh}
                                rx={s.shapeKind === 'pill' ? Math.min(ew, eh) / 2 : s.cornerRadius}
                                fill={s.shapeKind === 'border-frame' || s.fill === 'transparent' ? 'none' : s.fill}
                                stroke={s.stroke === 'transparent' ? 'none' : s.stroke}
                                strokeWidth={Math.max(0.6, s.strokeWidth * 0.35)}
                              />
                            );
                          })()}
                          {el.type === 'barcode' && (
                            <BarcodeSvgPreview el={el as BarcodeElement} w={ew} h={eh} />
                          )}
                        </g>
                      );
                    })}
                  </g>
                )}

                {/* Snap Guides */}
                {snapGuide && snapGuide.panelId === p.id && (
                  <>
                    {snapGuide.x && (
                      <line x1={p.x + p.w / 2} y1={p.y} x2={p.x + p.w / 2} y2={p.y + p.h} stroke="#0F766E" strokeWidth={0.9} strokeDasharray="3 2" />
                    )}
                    {snapGuide.y && (
                      <line x1={p.x} y1={p.y + p.h / 2} x2={p.x + p.w} y2={p.y + p.h / 2} stroke="#0F766E" strokeWidth={0.9} strokeDasharray="3 2" />
                    )}
                  </>
                )}

                {/* Panel Highlight on drop or active */}
                {(isDrop || (isSelected && p.isPrintable)) && (
                  <rect
                    x={p.x}
                    y={p.y}
                    width={p.w}
                    height={p.h}
                    fill={isDrop ? '#0F766E' : 'none'}
                    fillOpacity={isDrop ? 0.12 : 0}
                    stroke="#0F766E"
                    strokeWidth={isDrop ? 2 : 0.9}
                    opacity={isDrop ? 1 : 0.45}
                    pointerEvents="none"
                  />
                )}

                {/* Centered Panel Labels (vertical on tall panels like Pouch / Side Flaps!) */}
                {layers.labels && p.w > 18 && p.h > 14 && (
                  <text
                    x={p.x + p.w / 2}
                    y={p.y + p.h / 2}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    transform={
                      p.labelVertical ? `rotate(-90, ${p.x + p.w / 2}, ${p.y + p.h / 2})` : undefined
                    }
                    fontSize={Math.max(4.8, Math.min(9.5, Math.min(p.w, p.h) * (p.labelVertical ? 0.12 : 0.13)))}
                    fontFamily="Plus Jakarta Sans, sans-serif"
                    fontWeight={600}
                    letterSpacing="0.06em"
                    fill="#94A3B8"
                    pointerEvents="none"
                  >
                    {p.shortLabel}
                  </text>
                )}
              </g>
            );
          })}

          {/* Fold / Crease Lines */}
          {layers.fold &&
            layout.creaseLines.map((l, idx) => (
              <line
                key={`crease-${idx}`}
                x1={l.x1}
                y1={l.y1}
                x2={l.x2}
                y2={l.y2}
                stroke="#64748B"
                strokeWidth={Math.max(0.7, layout.totalWidth * 0.0014)}
                strokeDasharray="3.5 2.5"
                pointerEvents="none"
              />
            ))}

          {/* Detail Lines (zipper, curved gusset arc, auto-lock creases) */}
          {layers.fold &&
            layout.detailPaths.map((c, idx) => (
              <path
                key={`det-${idx}`}
                d={c.d}
                fill="none"
                stroke={c.kind === 'cut' ? '#1F7D44' : '#94A3B8'}
                strokeWidth={Math.max(0.65, layout.totalWidth * 0.0013)}
                strokeDasharray={c.kind === 'cut' ? undefined : '4 3'}
                pointerEvents="none"
              />
            ))}

          {/* Cut Lines (Secondary Flap Cuts + Main Structural Cuts) */}
          {layers.cut &&
            layout.flapCutPaths.map((d, idx) => (
              <path
                key={`fcut-${idx}`}
                d={d}
                fill="none"
                stroke="#64748B"
                strokeWidth={Math.max(0.75, layout.totalWidth * 0.0016)}
                pointerEvents="none"
              />
            ))}
          {layers.cut &&
            [...layout.cutPaths, ...layout.windowCutPaths].map((d, idx) => (
              <path
                key={`cut-${idx}`}
                d={d}
                fill="none"
                stroke="#1F7D44"
                strokeWidth={Math.max(0.95, layout.totalWidth * 0.0019)}
                pointerEvents="none"
              />
            ))}

          {/* Selected Element Transform Handles */}
          {selectedElementId && (() => {
            const el = design.elements.find((e) => e.id === selectedElementId && e.face === activeFace);
            if (!el) return null;
            const panel = layout.panels.find((p) => p.id === el.panelId);
            if (!panel) return null;
            const cx = panel.x + el.nx * panel.w;
            const cy = panel.y + el.ny * panel.h;
            const ew = Math.max(8, el.nw * panel.w);
            const eh = Math.max(8, el.nh * panel.h);
            const corners: { id: 'nw' | 'ne' | 'sw' | 'se'; x: number; y: number; cur: string }[] = [
              { id: 'nw', x: -ew / 2, y: -eh / 2, cur: 'nwse-resize' },
              { id: 'ne', x: ew / 2, y: -eh / 2, cur: 'nesw-resize' },
              { id: 'sw', x: -ew / 2, y: eh / 2, cur: 'nesw-resize' },
              { id: 'se', x: ew / 2, y: eh / 2, cur: 'nwse-resize' },
            ];
            return (
              <g transform={`translate(${cx}, ${cy}) rotate(${el.rotation})`}>
                <rect x={-ew / 2} y={-eh / 2} width={ew} height={eh} fill="none" stroke="#0F766E" strokeWidth={1.3} strokeDasharray="3 2" pointerEvents="none" />
                <line x1={0} y1={-eh / 2} x2={0} y2={-eh / 2 - handleSize * 2.6} stroke="#0F766E" strokeWidth={1} />
                <circle
                  cx={0}
                  cy={-eh / 2 - handleSize * 2.6}
                  r={handleSize * 0.8}
                  fill="#FFFFFF"
                  stroke="#0F766E"
                  strokeWidth={1.4}
                  className="cursor-grab"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const svg = svgRef.current;
                    if (!svg) return;
                    const pt = svg.createSVGPoint();
                    pt.x = cx;
                    pt.y = cy;
                    const ctm = svg.getScreenCTM();
                    if (!ctm) return;
                    const sc = pt.matrixTransform(ctm);
                    setDrag({
                      kind: 'rotate',
                      elementId: el.id,
                      cxScreen: sc.x,
                      cyScreen: sc.y,
                      startAngle: Math.atan2(e.clientY - sc.y, e.clientX - sc.x),
                      origRotation: el.rotation,
                    });
                  }}
                />
                {corners.map((c) => (
                  <rect
                    key={c.id}
                    x={c.x - handleSize * 0.65}
                    y={c.y - handleSize * 0.65}
                    width={handleSize * 1.3}
                    height={handleSize * 1.3}
                    rx={1.2}
                    fill="#FFFFFF"
                    stroke="#0F766E"
                    strokeWidth={1.3}
                    style={{ cursor: c.cur }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setDrag({
                        kind: 'resize',
                        elementId: el.id,
                        panel,
                        corner: c.id,
                        startClientX: e.clientX,
                        startClientY: e.clientY,
                        origNw: el.nw,
                        origNh: el.nh,
                        origNx: el.nx,
                        origNy: el.ny,
                      });
                    }}
                  />
                ))}
              </g>
            );
          })()}
        </svg>
      </div>

      {/* Exact Pack Arrow Production Footnote */}
      <div className="pointer-events-none absolute right-4 bottom-[58px] left-4 truncate text-[9px] font-semibold tracking-wider text-slate-400">
        ARTWORK GUIDE · FINAL PRODUCTION DIELINE SUPPLIED AFTER STRUCTURAL REVIEW
      </div>

      {/* Exact Pack Arrow Bottom Floating Toolbar Pill */}
      <div className="pointer-events-auto absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-xl border border-slate-200 bg-white px-2 py-1.5 shadow-sm">
        <button
          onClick={() => setTool('select')}
          className={`cursor-pointer rounded-lg p-1.5 transition-colors ${
            tool === 'select' ? 'bg-[#EBF5EE] text-[#1F7D44]' : 'text-slate-500 hover:bg-slate-100'
          }`}
          title="Select tool"
        >
          <MousePointer2 className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={() => setTool('pan')}
          className={`cursor-pointer rounded-lg p-1.5 transition-colors ${
            tool === 'pan' ? 'bg-[#EBF5EE] text-[#1F7D44]' : 'text-slate-500 hover:bg-slate-100'
          }`}
          title="Pan tool"
        >
          <Hand className="h-3.5 w-3.5" />
        </button>
        <div className="mx-1 h-4 w-px bg-slate-200" />
        <button
          onClick={onUndo}
          disabled={!canUndo}
          className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30"
          title="Undo"
        >
          <Undo2 className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={onRedo}
          disabled={!canRedo}
          className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30"
          title="Redo"
        >
          <Redo2 className="h-3.5 w-3.5" />
        </button>
        <div className="mx-1 h-4 w-px bg-slate-200" />
        <button
          onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.15).toFixed(2))))}
          className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          title="Zoom out"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </button>
        <span className="w-10 text-center font-mono text-[11px] font-medium text-slate-700 tabular-nums">
          {Math.round(zoom * 100)}%
        </span>
        <button
          onClick={() => setZoom((z) => Math.min(4, Number((z + 0.15).toFixed(2))))}
          className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          title="Zoom in"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={() => {
            setZoom(1);
            setPan({ x: 0, y: 0 });
            setRot90(0);
          }}
          className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          title="Fit view"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
        <div className="mx-1 h-4 w-px bg-slate-200" />
        <button
          onClick={() => setRot90((r) => (r + 90) % 360)}
          className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          title="Rotate 90°"
        >
          <RotateCw className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={() => onToggleLayer('artwork')}
          className={`cursor-pointer rounded-lg p-1.5 transition-colors ${
            layers.artwork ? 'text-slate-600 hover:bg-slate-100' : 'text-slate-300'
          }`}
          title="Toggle artwork visibility"
        >
          <Eye className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
