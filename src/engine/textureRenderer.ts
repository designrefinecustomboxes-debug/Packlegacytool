import { getMaterialStock, getPrintFinish, getSurfaceFinish } from '../data/catalog';
import { iconToSvgDataUrl } from '../data/elements';
import type {
  ArtworkElement,
  BarcodeElement,
  BoxDesignState,
  DielinePanel,
  FaceSide,
  ImageElement,
  MaterialStock,
  ShapeElement,
  TextElement,
} from '../types/studio';

const imageCache = new Map<string, HTMLImageElement>();
const patternCache = new Map<string, HTMLCanvasElement>();

function loadCachedImage(src: string, onLoad?: () => void): HTMLImageElement | null {
  const existing = imageCache.get(src);
  if (existing) {
    return existing.complete && existing.naturalWidth > 0 ? existing : null;
  }
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    if (onLoad) onLoad();
  };
  img.src = src;
  imageCache.set(src, img);
  return img.complete && img.naturalWidth > 0 ? img : null;
}

/** Generate seamless tileable paper/kraft/linen/corrugated fiber noise texture */
function getPaperGrainCanvas(kind: MaterialStock['textureKind']): HTMLCanvasElement {
  const key = `grain:${kind}`;
  const cached = patternCache.get(key);
  if (cached) return cached;

  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  if (kind === 'kraft' || kind === 'recycled') {
    const speckleCount = kind === 'kraft' ? 2400 : 1800;
    for (let i = 0; i < speckleCount; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const w = 1 + Math.random() * (kind === 'kraft' ? 2.5 : 1.8);
      const dark = Math.random() > 0.35;
      ctx.fillStyle = dark
        ? `rgba(60, 38, 18, ${0.03 + Math.random() * 0.08})`
        : `rgba(255, 245, 230, ${0.03 + Math.random() * 0.06})`;
      ctx.fillRect(x, y, w, 1);
    }
    // Fine pulp fibers
    for (let i = 0; i < 240; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const len = 4 + Math.random() * 14;
      const ang = Math.random() * Math.PI * 2;
      ctx.strokeStyle = `rgba(75, 48, 24, ${0.04 + Math.random() * 0.06})`;
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctx.stroke();
    }
  } else if (kind === 'linen') {
    ctx.strokeStyle = 'rgba(0,0,0,0.038)';
    ctx.lineWidth = 1;
    for (let i = 0; i < size; i += 4) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.045)';
    for (let i = 2; i < size; i += 4) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
    }
  } else if (kind === 'corrugated') {
    // Subtle vertical flute shadowing lines
    for (let x = 0; x < size; x += 12) {
      const g = ctx.createLinearGradient(x, 0, x + 12, 0);
      g.addColorStop(0, 'rgba(0,0,0,0.045)');
      g.addColorStop(0.5, 'rgba(255,255,255,0.035)');
      g.addColorStop(1, 'rgba(0,0,0,0.045)');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, 12, size);
    }
    for (let i = 0; i < 1800; i++) {
      ctx.fillStyle = `rgba(55, 32, 12, ${0.03 + Math.random() * 0.05})`;
      ctx.fillRect(Math.random() * size, Math.random() * size, 1.5, 1);
    }
  } else if (kind === 'metallic') {
    for (let y = 0; y < size; y += 2) {
      const a = 0.015 + Math.random() * 0.025;
      ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(80,90,105,${a})`;
      ctx.fillRect(0, y, size, 1);
    }
  } else {
    // Very faint paper grain for smooth coated/matte boards
    for (let i = 0; i < 900; i++) {
      const v = Math.random() > 0.5 ? 255 : 0;
      ctx.fillStyle = `rgba(${v},${v},${v},0.016)`;
      ctx.fillRect(Math.random() * size, Math.random() * size, 1.5, 1.5);
    }
  }

  patternCache.set(key, c);
  return c;
}

/** Generate corrugated fluted edge texture for realistic cardboard cut edges */
export function createCorrugatedEdgeCanvas(edgeColor: string, isFluted: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = edgeColor;
  ctx.fillRect(0, 0, c.width, c.height);

  if (isFluted) {
    // Top and bottom liner sheets
    ctx.fillStyle = 'rgba(255, 240, 220, 0.24)';
    ctx.fillRect(0, 0, c.width, 9);
    ctx.fillRect(0, c.height - 9, c.width, 9);
    ctx.fillStyle = 'rgba(30, 16, 4, 0.52)';
    ctx.fillRect(0, 9, c.width, c.height - 18);

    // Wavy sinusoidal fluting medium
    ctx.strokeStyle = 'rgba(220, 180, 130, 0.72)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    const waves = 14;
    for (let x = 0; x <= c.width; x += 2) {
      const t = (x / c.width) * Math.PI * 2 * waves;
      const y = c.height / 2 + Math.sin(t) * (c.height * 0.3);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  } else {
    // Subtle layered solid paperboard edge
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(0, 0, c.width, 10);
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, c.height - 10, c.width, 10);
  }
  return c;
}

export function getEffectivePanelColor(
  state: BoxDesignState,
  panelId: string,
  face: FaceSide
): string {
  const override = state.panelColors[`${face}:${panelId}`];
  if (override) return override;
  if (face === 'outside' && state.outsideBaseColor) return state.outsideBaseColor;
  if (face === 'inside' && state.insideBaseColor) return state.insideBaseColor;
  const stock = getMaterialStock(face === 'outside' ? state.outsideStockId : state.insideStockId);
  return face === 'outside' ? stock.baseColor : stock.insideDefaultColor;
}

function drawBarcodeOnCtx(
  ctx: CanvasRenderingContext2D,
  el: BarcodeElement,
  w: number,
  h: number
) {
  if (el.backgroundColor && el.backgroundColor !== 'transparent') {
    ctx.fillStyle = el.backgroundColor;
    ctx.fillRect(-w / 2, -h / 2, w, h);
  }
  ctx.fillStyle = el.color;
  const seed = el.code || '890123456789';

  if (el.kind === 'qr') {
    const dim = Math.min(w, h) * 0.92;
    const cells = 15;
    const cell = dim / cells;
    const ox = -dim / 2;
    const oy = -dim / 2;

    const drawFinder = (cx: number, cy: number) => {
      ctx.fillRect(ox + cx * cell, oy + cy * cell, 5 * cell, 5 * cell);
      ctx.clearRect(ox + (cx + 1) * cell, oy + (cy + 1) * cell, 3 * cell, 3 * cell);
      if (el.backgroundColor && el.backgroundColor !== 'transparent') {
        ctx.fillStyle = el.backgroundColor;
        ctx.fillRect(ox + (cx + 1) * cell, oy + (cy + 1) * cell, 3 * cell, 3 * cell);
        ctx.fillStyle = el.color;
      }
      ctx.fillRect(ox + (cx + 1.8) * cell, oy + (cy + 1.8) * cell, 1.4 * cell, 1.4 * cell);
    };

    for (let r = 0; r < cells; r++) {
      for (let c = 0; c < cells; c++) {
        const inFinder =
          (r < 6 && c < 6) || (r < 6 && c >= cells - 6) || (r >= cells - 6 && c < 6);
        if (inFinder) continue;
        const hash = ((r * 31 + c * 17 + seed.charCodeAt((r + c) % seed.length) * 13) % 100);
        if (hash < 48) {
          ctx.fillRect(ox + c * cell, oy + r * cell, cell * 0.96, cell * 0.96);
        }
      }
    }
    drawFinder(0, 0);
    drawFinder(cells - 5, 0);
    drawFinder(0, cells - 5);
    return;
  }

  // Linear barcode
  const padX = w * 0.06;
  const usableW = w - padX * 2;
  const textH = el.showText ? Math.max(12, h * 0.24) : 0;
  const barH = h - textH - h * 0.08;
  const barTop = -h / 2 + h * 0.04;
  const bars = 46;
  const step = usableW / bars;

  for (let i = 0; i < bars; i++) {
    const isGuard = i === 0 || i === 2 || i === bars - 1 || i === bars - 3 || i === 22 || i === 24;
    const ch = seed.charCodeAt(i % seed.length);
    const draw = isGuard || ((ch + i * 7) % 3 !== 0);
    if (draw) {
      const bw = step * (isGuard ? 0.65 : ((ch + i) % 2 === 0 ? 0.72 : 0.42));
      const bh = isGuard ? barH + textH * 0.22 : barH;
      ctx.fillRect(-usableW / 2 + i * step, barTop, bw, bh);
    }
  }

  if (el.showText) {
    ctx.font = `500 ${Math.max(10, Math.round(h * 0.2))}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(seed, 0, h / 2 - h * 0.02);
  }
}

function drawShapeOnCtx(
  ctx: CanvasRenderingContext2D,
  el: ShapeElement,
  w: number,
  h: number,
  overrideColor?: string
) {
  const fill = overrideColor || el.fill;
  const stroke = overrideColor || el.stroke;
  const r = Math.min(el.cornerRadius, w / 2, h / 2);

  ctx.beginPath();
  if (el.shapeKind === 'circle') {
    ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
  } else if (el.shapeKind === 'line') {
    ctx.moveTo(-w / 2, 0);
    ctx.lineTo(w / 2, 0);
  } else {
    const rad = el.shapeKind === 'pill' ? Math.min(w, h) / 2 : r;
    ctx.roundRect(-w / 2, -h / 2, w, h, rad);
  }

  if (el.shapeKind !== 'line' && el.shapeKind !== 'border-frame' && fill && fill !== 'transparent') {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke && stroke !== 'transparent' && (el.strokeWidth > 0 || el.shapeKind === 'border-frame' || el.shapeKind === 'line')) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(1, el.strokeWidth || 2);
    ctx.stroke();
  }
}

function drawElementOnCtx(
  ctx: CanvasRenderingContext2D,
  el: ArtworkElement,
  panelW: number,
  panelH: number,
  pxScale: number,
  mode: 'albedo' | 'roughness' | 'metalness' | 'bump',
  onAsyncLoad?: () => void
) {
  const cx = el.nx * panelW;
  const cy = el.ny * panelH;
  const ew = Math.max(4, el.nw * panelW);
  const eh = Math.max(4, el.nh * panelH);
  const finish = getPrintFinish(el.printFinish);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((el.rotation * Math.PI) / 180);
  ctx.globalAlpha = el.opacity;

  // Determine paint color for current PBR channel
  let channelColor: string | undefined;
  if (mode === 'metalness') {
    const m = Math.round(finish.metalness * 255);
    channelColor = `rgb(${m},${m},${m})`;
    if (finish.metalness === 0) {
      ctx.restore();
      return;
    }
  } else if (mode === 'roughness') {
    if (el.printFinish === 'standard') {
      ctx.restore();
      return;
    }
    const r = Math.round(finish.roughness * 255);
    channelColor = `rgb(${r},${r},${r})`;
  } else if (mode === 'bump') {
    if (finish.bumpDelta === 0) {
      ctx.restore();
      return;
    }
    const b = Math.max(0, Math.min(255, Math.round(128 + finish.bumpDelta * 115)));
    channelColor = `rgb(${b},${b},${b})`;
  }

  if (el.type === 'text') {
    const t = el as TextElement;
    const refPx = t.fontSize * (pxScale * 0.95);
    ctx.font = `${t.fontStyle} ${t.fontWeight} ${refPx}px "${t.fontFamily}", sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = t.align;
    const xAnchor = t.align === 'left' ? -ew / 2 : t.align === 'right' ? ew / 2 : 0;

    let fillStyle: string | CanvasGradient = channelColor || t.color;
    if (mode === 'albedo' && finish.previewHex) {
      // Metallic foil shimmering gradient for realism
      const grad = ctx.createLinearGradient(-ew / 2, -eh / 2, ew / 2, eh / 2);
      if (el.printFinish === 'gold-foil') {
        grad.addColorStop(0, '#E8C563');
        grad.addColorStop(0.5, '#C49A30');
        grad.addColorStop(1, '#F7DF8D');
      } else if (el.printFinish === 'silver-foil') {
        grad.addColorStop(0, '#E2E8F0');
        grad.addColorStop(0.5, '#94A3B8');
        grad.addColorStop(1, '#F8FAFC');
      } else if (el.printFinish === 'rose-foil') {
        grad.addColorStop(0, '#F0C7B9');
        grad.addColorStop(0.5, '#BA7660');
        grad.addColorStop(1, '#F7DDD2');
      } else {
        grad.addColorStop(0, '#E5A372');
        grad.addColorStop(0.5, '#9E582A');
        grad.addColorStop(1, '#F0B68A');
      }
      fillStyle = grad;
    }

    const lines = t.text.split('\n');
    const lineH = refPx * t.lineHeight;
    const startY = -((lines.length - 1) * lineH) / 2;
    ctx.fillStyle = fillStyle;
    // Apply letter spacing if supported
    if ('letterSpacing' in ctx) {
      (ctx as unknown as { letterSpacing: string }).letterSpacing = `${t.letterSpacing * pxScale * 0.4}px`;
    }
    lines.forEach((line, idx) => {
      ctx.fillText(line, xAnchor, startY + idx * lineH);
    });
    if ('letterSpacing' in ctx) {
      (ctx as unknown as { letterSpacing: string }).letterSpacing = '0px';
    }
  } else if (el.type === 'image') {
    const imgEl = el as ImageElement;
    const img = loadCachedImage(imgEl.src, onAsyncLoad);
    if (img) {
      if (mode === 'albedo') {
        if (imgEl.fit === 'cover') {
          const ir = img.naturalWidth / img.naturalHeight;
          const er = ew / eh;
          let dw = ew;
          let dh = eh;
          if (ir > er) {
            dw = eh * ir;
          } else {
            dh = ew / ir;
          }
          ctx.beginPath();
          ctx.rect(-ew / 2, -eh / 2, ew, eh);
          ctx.clip();
          ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
        } else {
          const ir = img.naturalWidth / img.naturalHeight;
          const er = ew / eh;
          let dw = ew;
          let dh = eh;
          if (ir > er) {
            dh = ew / ir;
          } else {
            dw = eh * ir;
          }
          ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
        }
      } else if (channelColor) {
        ctx.fillStyle = channelColor;
        ctx.fillRect(-ew / 2, -eh / 2, ew, eh);
      }
    }
  } else if (el.type === 'icon') {
    const iconEl = el as { iconId: string; color: string };
    const colorToUse =
      channelColor ||
      (mode === 'albedo' && finish.previewHex ? finish.previewHex : iconEl.color);
    const dataUrl = iconToSvgDataUrl(iconEl.iconId, colorToUse);
    const img = loadCachedImage(dataUrl, onAsyncLoad);
    if (img) {
      const dim = Math.min(ew, eh);
      ctx.drawImage(img, -dim / 2, -dim / 2, dim, dim);
    }
  } else if (el.type === 'shape') {
    drawShapeOnCtx(ctx, el as ShapeElement, ew, eh, channelColor);
  } else if (el.type === 'barcode') {
    const bc = el as BarcodeElement;
    if (mode === 'albedo') {
      drawBarcodeOnCtx(ctx, bc, ew, eh);
    } else if (channelColor) {
      drawBarcodeOnCtx(
        ctx,
        { ...bc, color: channelColor, backgroundColor: 'transparent' },
        ew,
        eh
      );
    }
  }

  ctx.restore();
}

export interface PanelPbrCanvases {
  albedo: HTMLCanvasElement;
  roughness: HTMLCanvasElement;
  metalness: HTMLCanvasElement;
  bump: HTMLCanvasElement;
}

export function renderPanelTextures(
  state: BoxDesignState,
  panel: DielinePanel,
  face: FaceSide,
  maxRes = 768,
  onAsyncLoad?: () => void
): PanelPbrCanvases {
  const aspect = Math.max(0.25, Math.min(4, panel.w / Math.max(1, panel.h)));
  const cw = aspect >= 1 ? maxRes : Math.max(128, Math.round(maxRes * aspect));
  const ch = aspect >= 1 ? Math.max(128, Math.round(maxRes / aspect)) : maxRes;
  const pxScale = cw / Math.max(1, panel.w);

  const stock = getMaterialStock(face === 'outside' ? state.outsideStockId : state.insideStockId);
  const finish = getSurfaceFinish(state.surfaceFinishId);
  const bgColor = getEffectivePanelColor(state, panel.id, face);

  const mkCanvas = () => {
    const c = document.createElement('canvas');
    c.width = cw;
    c.height = ch;
    return c;
  };

  const albedo = mkCanvas();
  const roughness = mkCanvas();
  const metalness = mkCanvas();
  const bump = mkCanvas();

  const aCtx = albedo.getContext('2d')!;
  const rCtx = roughness.getContext('2d')!;
  const mCtx = metalness.getContext('2d')!;
  const bCtx = bump.getContext('2d')!;

  // Base Albedo fill + paper fiber texture
  aCtx.fillStyle = bgColor;
  aCtx.fillRect(0, 0, cw, ch);

  const grain = getPaperGrainCanvas(stock.textureKind);
  const pattern = aCtx.createPattern(grain, 'repeat');
  if (pattern) {
    aCtx.fillStyle = pattern;
    aCtx.fillRect(0, 0, cw, ch);
  }

  // Subtle crease edge shading for physical tactility
  const edgeGrad = aCtx.createLinearGradient(0, 0, 0, ch);
  edgeGrad.addColorStop(0, 'rgba(0,0,0,0.035)');
  edgeGrad.addColorStop(0.06, 'rgba(0,0,0,0)');
  edgeGrad.addColorStop(0.94, 'rgba(0,0,0,0)');
  edgeGrad.addColorStop(1, 'rgba(0,0,0,0.035)');
  aCtx.fillStyle = edgeGrad;
  aCtx.fillRect(0, 0, cw, ch);

  // Base PBR channels
  const baseRough = Math.round(
    (face === 'outside' ? Math.max(finish.roughness, stock.roughness * 0.45) : Math.max(0.82, stock.roughness)) *
      255
  );
  rCtx.fillStyle = `rgb(${baseRough},${baseRough},${baseRough})`;
  rCtx.fillRect(0, 0, cw, ch);

  mCtx.fillStyle = 'rgb(0,0,0)';
  mCtx.fillRect(0, 0, cw, ch);

  bCtx.fillStyle = 'rgb(128,128,128)';
  bCtx.fillRect(0, 0, cw, ch);
  const grainBump = bCtx.createPattern(grain, 'repeat');
  if (grainBump) {
    bCtx.globalAlpha = stock.textureKind === 'linen' || stock.textureKind === 'corrugated' ? 0.85 : 0.4;
    bCtx.fillStyle = grainBump;
    bCtx.fillRect(0, 0, cw, ch);
    bCtx.globalAlpha = 1;
  }

  // Render artwork elements belonging to this panel & face
  const panelElements = state.elements.filter(
    (e) => e.panelId === panel.id && e.face === face
  );
  for (const el of panelElements) {
    drawElementOnCtx(aCtx, el, cw, ch, pxScale, 'albedo', onAsyncLoad);
    drawElementOnCtx(rCtx, el, cw, ch, pxScale, 'roughness', onAsyncLoad);
    drawElementOnCtx(mCtx, el, cw, ch, pxScale, 'metalness', onAsyncLoad);
    drawElementOnCtx(bCtx, el, cw, ch, pxScale, 'bump', onAsyncLoad);
  }

  return { albedo, roughness, metalness, bump };
}
