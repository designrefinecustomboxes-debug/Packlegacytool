import { formatDim } from '../data/catalog';
import type {
  BoxStyleId,
  DielineAnnotation,
  DielineCurve,
  DielineLayout,
  DielineLine,
  DielinePanel,
  Dimensions,
  UnitSystem,
} from '../types/studio';

function rectPath(x: number, y: number, w: number, h: number): string {
  return `M ${x} ${y} L ${x + w} ${y} L ${x + w} ${y + h} L ${x} ${y + h} Z`;
}

function roundedRectPath(x: number, y: number, w: number, h: number, r: number): string {
  const rr = Math.min(r, w / 2, h / 2);
  return `M ${x + rr} ${y} L ${x + w - rr} ${y} Q ${x + w} ${y} ${x + w} ${y + rr} L ${x + w} ${y + h - rr} Q ${x + w} ${y + h} ${x + w - rr} ${y + h} L ${x + rr} ${y + h} Q ${x} ${y + h} ${x} ${y + h - rr} L ${x} ${y + rr} Q ${x} ${y} ${x + rr} ${y} Z`;
}

function roundedTopFlap(x: number, y: number, w: number, h: number, r: number): string {
  const rr = Math.min(r, w * 0.35, h * 0.9);
  return `M ${x} ${y + h} L ${x} ${y + rr} Q ${x} ${y} ${x + rr} ${y} L ${x + w - rr} ${y} Q ${x + w} ${y} ${x + w} ${y + rr} L ${x + w} ${y + h} Z`;
}

function roundedBottomFlap(x: number, y: number, w: number, h: number, r: number): string {
  const rr = Math.min(r, w * 0.35, h * 0.9);
  return `M ${x} ${y} L ${x + w} ${y} L ${x + w} ${y + h - rr} Q ${x + w} ${y + h} ${x + w - rr} ${y + h} L ${x + rr} ${y + h} Q ${x} ${y + h} ${x} ${y + h - rr} Z`;
}

/** Exact Mailer Box Tuck Ear with large curved outer top corner */
function mailerTuckEarLeft(x: number, y: number, w: number, h: number): string {
  const r = Math.min(w * 0.72, h * 0.78);
  return `M ${x + w} ${y} L ${x + r} ${y} Q ${x} ${y} ${x} ${y + r} L ${x} ${y + h - 4} Q ${x} ${y + h} ${x + 5} ${y + h} L ${x + w} ${y + h} Z`;
}
function mailerTuckEarRight(x: number, y: number, w: number, h: number): string {
  const r = Math.min(w * 0.72, h * 0.78);
  return `M ${x} ${y} L ${x + w - r} ${y} Q ${x + w} ${y} ${x + w} ${y + r} L ${x + w} ${y + h - 4} Q ${x + w} ${y + h} ${x + w - 5} ${y + h} L ${x} ${y + h} Z`;
}

/** Exact Mailer Box Lid Side Flap with rounded nose taper */
function mailerLidSideFlapLeft(x: number, y: number, w: number, h: number): string {
  const t = Math.min(h * 0.14, 22);
  const r = Math.min(w * 0.48, 28);
  return `M ${x + w} ${y} L ${x + r} ${y + t} Q ${x} ${y + t + 4} ${x} ${y + t + r} L ${x} ${y + h - t - r} Q ${x} ${y + h - t - 4} ${x + r} ${y + h - t} L ${x + w} ${y + h} Z`;
}
function mailerLidSideFlapRight(x: number, y: number, w: number, h: number): string {
  const t = Math.min(h * 0.14, 22);
  const r = Math.min(w * 0.48, 28);
  return `M ${x} ${y} L ${x + w - r} ${y + t} Q ${x + w} ${y + t + 4} ${x + w} ${y + t + r} L ${x + w} ${y + h - t - r} Q ${x + w} ${y + h - t - 4} ${x + w - r} ${y + h - t} L ${x} ${y + h} Z`;
}

/** Inner wall roll-over flap with dual locking tabs matching Pack Arrow Mailer screenshot */
function mailerInnerWallLeft(x: number, y: number, w: number, h: number): string {
  const tabD = Math.min(8, w * 0.14);
  const y1 = y + h * 0.18;
  const y2 = y + h * 0.34;
  const y3 = y + h * 0.66;
  const y4 = y + h * 0.82;
  return `M ${x + w} ${y} L ${x + tabD} ${y} L ${x + tabD} ${y1} L ${x} ${y1 + 3} L ${x} ${y2 - 3} L ${x + tabD} ${y2} L ${x + tabD} ${y3} L ${x} ${y3 + 3} L ${x} ${y4 - 3} L ${x + tabD} ${y4} L ${x + tabD} ${y + h} L ${x + w} ${y + h} Z`;
}
function mailerInnerWallRight(x: number, y: number, w: number, h: number): string {
  const tabD = Math.min(8, w * 0.14);
  const y1 = y + h * 0.18;
  const y2 = y + h * 0.34;
  const y3 = y + h * 0.66;
  const y4 = y + h * 0.82;
  return `M ${x} ${y} L ${x + w - tabD} ${y} L ${x + w - tabD} ${y1} L ${x + w} ${y1 + 3} L ${x + w} ${y2 - 3} L ${x + w - tabD} ${y2} L ${x + w - tabD} ${y3} L ${x + w} ${y3 + 3} L ${x + w} ${y4 - 3} L ${x + w - tabD} ${y4} L ${x + w - tabD} ${y + h} L ${x} ${y + h} Z`;
}

function taperLeft(x: number, y: number, w: number, h: number, taper = 10): string {
  const t = Math.min(taper, h * 0.25);
  return `M ${x + w} ${y} L ${x} ${y + t} L ${x} ${y + h - t} L ${x + w} ${y + h} Z`;
}
function taperRight(x: number, y: number, w: number, h: number, taper = 10): string {
  const t = Math.min(taper, h * 0.25);
  return `M ${x} ${y} L ${x + w} ${y + t} L ${x + w} ${y + h - t} L ${x} ${y + h} Z`;
}
function dustTop(x: number, y: number, w: number, h: number): string {
  const i = Math.min(12, w * 0.16);
  return `M ${x} ${y + h} L ${x + i * 0.5} ${y} L ${x + w - i} ${y} L ${x + w} ${y + h} Z`;
}
function dustBottom(x: number, y: number, w: number, h: number): string {
  const i = Math.min(12, w * 0.16);
  return `M ${x} ${y} L ${x + w} ${y} L ${x + w - i} ${y + h} L ${x + i * 0.5} ${y + h} Z`;
}
function autoLockFlap(x: number, y: number, w: number, h: number): string {
  const cut = Math.min(h * 0.45, w * 0.35);
  return `M ${x} ${y} L ${x + w} ${y} L ${x + w} ${y + h * 0.6} L ${x + w * 0.52} ${y + h} L ${x + cut * 0.5} ${y + h * 0.72} L ${x} ${y + h * 0.72} Z`;
}

function translatePath(d: string, ox: number, oy: number): string {
  const tokens = d.match(/[MLQCAZmlqcaz]|-?\d*\.?\d+/g);
  if (!tokens) return d;
  let out = '';
  let i = 0;
  while (i < tokens.length) {
    const t = tokens[i];
    if (t === 'M' || t === 'L') {
      out += `${t} ${(parseFloat(tokens[i + 1]) + ox).toFixed(2)} ${(parseFloat(tokens[i + 2]) + oy).toFixed(2)} `;
      i += 3;
    } else if (t === 'Q') {
      out += `Q ${(parseFloat(tokens[i + 1]) + ox).toFixed(2)} ${(parseFloat(tokens[i + 2]) + oy).toFixed(2)} ${(parseFloat(tokens[i + 3]) + ox).toFixed(2)} ${(parseFloat(tokens[i + 4]) + oy).toFixed(2)} `;
      i += 5;
    } else if (t === 'C') {
      out += `C ${(parseFloat(tokens[i + 1]) + ox).toFixed(2)} ${(parseFloat(tokens[i + 2]) + oy).toFixed(2)} ${(parseFloat(tokens[i + 3]) + ox).toFixed(2)} ${(parseFloat(tokens[i + 4]) + oy).toFixed(2)} ${(parseFloat(tokens[i + 5]) + ox).toFixed(2)} ${(parseFloat(tokens[i + 6]) + oy).toFixed(2)} `;
      i += 7;
    } else if (t === 'A') {
      out += `A ${tokens[i + 1]} ${tokens[i + 2]} ${tokens[i + 3]} ${tokens[i + 4]} ${tokens[i + 5]} ${(parseFloat(tokens[i + 6]) + ox).toFixed(2)} ${(parseFloat(tokens[i + 7]) + oy).toFixed(2)} `;
      i += 8;
    } else if (t === 'a') {
      out += `a ${tokens[i + 1]} ${tokens[i + 2]} ${tokens[i + 3]} ${tokens[i + 4]} ${tokens[i + 5]} ${tokens[i + 6]} ${tokens[i + 7]} `;
      i += 8;
    } else if (t === 'Z' || t === 'z') {
      out += 'Z ';
      i += 1;
    } else {
      i += 1;
    }
  }
  return out.trim();
}

export function generateDieline(
  styleId: BoxStyleId,
  dimensions: Dimensions,
  boardThicknessMm: number,
  unit: UnitSystem = 'mm',
  windowEnabled = true
): DielineLayout {
  const L = Math.max(40, dimensions.length);
  const W = Math.max(12, dimensions.width);
  const H = Math.max(30, dimensions.height);
  const T = boardThicknessMm;
  const bleedMm = 3;

  const panels: DielinePanel[] = [];
  const cutPaths: string[] = [];
  const flapCutPaths: string[] = [];
  const creaseLines: DielineLine[] = [];
  const detailPaths: DielineCurve[] = [];
  const windowCutPaths: string[] = [];
  const annotations: DielineAnnotation[] = [];

  if (styleId === 'mailer-retf') {
    // EXACT Pack Arrow Mailer Box Dieline (from Screenshot 2!)
    const frontFlapH = Math.max(48, H * 0.92);
    const earW = Math.max(42, H * 0.88);
    const lidSideW = Math.max(46, H * 0.94);
    const sideW = H;
    const innerW = H * 0.96;

    const yFrontFlap = 0;
    const yLid = frontFlapH;
    const yBack = yLid + W;
    const yBot = yBack + H;
    const yFront = yBot + W;

    // 1. FRONT FLAP + TUCK EARS
    panels.push({ id: 'tuck', name: 'Front Flap', shortLabel: 'FRONT FLAP', x: 0, y: yFrontFlap, w: L, h: frontFlapH, isPrintable: true, role: 'tuck' });
    panels.push({ id: 'ear-l', name: 'Tuck Ear L', shortLabel: 'TUCK EAR', x: -earW, y: yFrontFlap + 3, w: earW, h: frontFlapH - 3, svgPath: mailerTuckEarLeft(-earW, yFrontFlap + 3, earW, frontFlapH - 3), isPrintable: false, role: 'flap' });
    panels.push({ id: 'ear-r', name: 'Tuck Ear R', shortLabel: 'TUCK EAR', x: L, y: yFrontFlap + 3, w: earW, h: frontFlapH - 3, svgPath: mailerTuckEarRight(L, yFrontFlap + 3, earW, frontFlapH - 3), isPrintable: false, role: 'flap' });
    cutPaths.push(`M 0 ${yFrontFlap} L ${L} ${yFrontFlap}`);
    flapCutPaths.push(mailerTuckEarLeft(-earW, yFrontFlap + 3, earW, frontFlapH - 3));
    flapCutPaths.push(mailerTuckEarRight(L, yFrontFlap + 3, earW, frontFlapH - 3));
    creaseLines.push({ x1: 0, y1: yFrontFlap + 3, x2: 0, y2: yLid, kind: 'fold' });
    creaseLines.push({ x1: L, y1: yFrontFlap + 3, x2: L, y2: yLid, kind: 'fold' });
    creaseLines.push({ x1: 0, y1: yLid, x2: L, y2: yLid, kind: 'fold' });

    // 2. LID (TOP) + LID SIDE FLAPS
    panels.push({ id: 'lid', name: 'Lid (Top)', shortLabel: 'LID (TOP)', x: 0, y: yLid, w: L, h: W, isPrintable: true, role: 'lid' });
    panels.push({ id: 'lid-flap-l', name: 'Lid Side Flap L', shortLabel: 'LID SIDE FLAP', x: -lidSideW, y: yLid + 2, w: lidSideW, h: W - 4, svgPath: mailerLidSideFlapLeft(-lidSideW, yLid + 2, lidSideW, W - 4), isPrintable: false, labelVertical: true, role: 'flap' });
    panels.push({ id: 'lid-flap-r', name: 'Lid Side Flap R', shortLabel: 'LID SIDE FLAP', x: L, y: yLid + 2, w: lidSideW, h: W - 4, svgPath: mailerLidSideFlapRight(L, yLid + 2, lidSideW, W - 4), isPrintable: false, labelVertical: true, role: 'flap' });
    flapCutPaths.push(mailerLidSideFlapLeft(-lidSideW, yLid + 2, lidSideW, W - 4));
    flapCutPaths.push(mailerLidSideFlapRight(L, yLid + 2, lidSideW, W - 4));
    creaseLines.push({ x1: 0, y1: yLid, x2: 0, y2: yBack, kind: 'fold' });
    creaseLines.push({ x1: L, y1: yLid, x2: L, y2: yBack, kind: 'fold' });
    creaseLines.push({ x1: 0, y1: yBack, x2: L, y2: yBack, kind: 'fold' });

    // 3. BACK + BACK DUST FLAPS
    panels.push({ id: 'back', name: 'Back Wall', shortLabel: 'BACK', x: 0, y: yBack, w: L, h: H, isPrintable: true, role: 'wall' });
    panels.push({ id: 'back-dust-l', name: 'Back Dust Flap L', shortLabel: 'BACK DUST FLAP', x: -sideW * 0.94, y: yBack + 2, w: sideW * 0.94, h: H - 4, isPrintable: false, role: 'flap' });
    panels.push({ id: 'back-dust-r', name: 'Back Dust Flap R', shortLabel: 'BACK DUST FLAP', x: L, y: yBack + 2, w: sideW * 0.94, h: H - 4, isPrintable: false, role: 'flap' });
    flapCutPaths.push(rectPath(-sideW * 0.94, yBack + 2, sideW * 0.94, H - 4));
    flapCutPaths.push(rectPath(L, yBack + 2, sideW * 0.94, H - 4));
    creaseLines.push({ x1: 0, y1: yBack + 2, x2: 0, y2: yBot - 2, kind: 'fold' });
    creaseLines.push({ x1: L, y1: yBack + 2, x2: L, y2: yBot - 2, kind: 'fold' });
    creaseLines.push({ x1: 0, y1: yBot, x2: L, y2: yBot, kind: 'fold' });

    // 4. BOTTOM + LEFT/RIGHT SIDE + LEFT/RIGHT INNER WALL (dual lock tabs)
    panels.push({ id: 'bottom', name: 'Bottom', shortLabel: 'BOTTOM', x: 0, y: yBot, w: L, h: W, isPrintable: true, role: 'base' });
    panels.push({ id: 'left', name: 'Left Side', shortLabel: 'LEFT SIDE', x: -sideW, y: yBot, w: sideW, h: W, isPrintable: true, labelVertical: true, role: 'wall' });
    panels.push({ id: 'right', name: 'Right Side', shortLabel: 'RIGHT SIDE', x: L, y: yBot, w: sideW, h: W, isPrintable: true, labelVertical: true, role: 'wall' });
    panels.push({ id: 'inner-l', name: 'Left Inner Wall', shortLabel: 'LEFT INNER WALL', x: -sideW - innerW, y: yBot + 2, w: innerW, h: W - 4, svgPath: mailerInnerWallLeft(-sideW - innerW, yBot + 2, innerW, W - 4), isPrintable: false, labelVertical: true, role: 'flap' });
    panels.push({ id: 'inner-r', name: 'Right Inner Wall', shortLabel: 'RIGHT INNER WALL', x: L + sideW, y: yBot + 2, w: innerW, h: W - 4, svgPath: mailerInnerWallRight(L + sideW, yBot + 2, innerW, W - 4), isPrintable: false, labelVertical: true, role: 'flap' });
    flapCutPaths.push(mailerInnerWallLeft(-sideW - innerW, yBot + 2, innerW, W - 4));
    flapCutPaths.push(mailerInnerWallRight(L + sideW, yBot + 2, innerW, W - 4));
    cutPaths.push(`M ${-sideW} ${yBot} L 0 ${yBot}`);
    cutPaths.push(`M ${L} ${yBot} L ${L + sideW} ${yBot}`);
    cutPaths.push(`M ${-sideW} ${yFront} L 0 ${yFront}`);
    cutPaths.push(`M ${L} ${yFront} L ${L + sideW} ${yFront}`);
    creaseLines.push({ x1: -sideW, y1: yBot, x2: -sideW, y2: yFront, kind: 'fold' });
    creaseLines.push({ x1: 0, y1: yBot, x2: 0, y2: yFront, kind: 'fold' });
    creaseLines.push({ x1: L, y1: yBot, x2: L, y2: yFront, kind: 'fold' });
    creaseLines.push({ x1: L + sideW, y1: yBot, x2: L + sideW, y2: yFront, kind: 'fold' });
    creaseLines.push({ x1: 0, y1: yFront, x2: L, y2: yFront, kind: 'fold' });
    // Dual lock slot cut ticks along Left & Right fold of bottom
    const slotLen = W * 0.14;
    cutPaths.push(rectPath(-2, yBot + W * 0.18, 4, slotLen));
    cutPaths.push(rectPath(-2, yBot + W * 0.68, 4, slotLen));
    cutPaths.push(rectPath(L - 2, yBot + W * 0.18, 4, slotLen));
    cutPaths.push(rectPath(L - 2, yBot + W * 0.68, 4, slotLen));

    // 5. FRONT WALL + FRONT DUST FLAPS
    panels.push({ id: 'front', name: 'Front Wall', shortLabel: 'FRONT WALL', x: 0, y: yFront, w: L, h: H, isPrintable: true, role: 'wall' });
    panels.push({ id: 'front-dust-l', name: 'Front Dust Flap L', shortLabel: 'FRONT DUST FLAP', x: -sideW * 0.94, y: yFront + 2, w: sideW * 0.94, h: H - 4, isPrintable: false, role: 'flap' });
    panels.push({ id: 'front-dust-r', name: 'Front Dust Flap R', shortLabel: 'FRONT DUST FLAP', x: L, y: yFront + 2, w: sideW * 0.94, h: H - 4, isPrintable: false, role: 'flap' });
    flapCutPaths.push(rectPath(-sideW * 0.94, yFront + 2, sideW * 0.94, H - 4));
    flapCutPaths.push(rectPath(L, yFront + 2, sideW * 0.94, H - 4));
    cutPaths.push(`M 0 ${yFront + H} L ${L} ${yFront + H}`);
    creaseLines.push({ x1: 0, y1: yFront + 2, x2: 0, y2: yFront + H, kind: 'fold' });
    creaseLines.push({ x1: L, y1: yFront + 2, x2: L, y2: yFront + H, kind: 'fold' });

    annotations.push(
      { x1: 0, y1: yFront + H, x2: L, y2: yFront + H, label: `L ${formatDim(L, unit)}`, axis: 'h', offset: 22 },
      { x1: L + sideW + innerW, y1: yBot, x2: L + sideW + innerW, y2: yFront, label: `W ${formatDim(W, unit)}`, axis: 'v', offset: 22 }
    );
  } else if (styleId === 'rigid-magnetic') {
    // EXACT Pack Arrow Magnetic Closure Box Thumbnail (Inner tray left, wrap cover right!)
    const gap = 28;
    const lipH = Math.max(42, H * 0.72);
    // Inner base tray (centered vertically)
    const trayTop = 0;
    panels.push({ id: 'back', name: 'Tray Back', shortLabel: 'BACK', x: 0, y: trayTop, w: L, h: H, isPrintable: true, role: 'wall' });
    panels.push({ id: 'bottom', name: 'Inner Base', shortLabel: 'BOTTOM', x: 0, y: trayTop + H, w: L, h: W, isPrintable: true, role: 'base' });
    panels.push({ id: 'front', name: 'Tray Front', shortLabel: 'FRONT', x: 0, y: trayTop + H + W, w: L, h: H, isPrintable: true, role: 'wall' });
    panels.push({ id: 'left', name: 'Tray Left', shortLabel: 'LEFT', x: -H, y: trayTop + H, w: H, h: W, isPrintable: true, labelVertical: true, role: 'wall' });
    panels.push({ id: 'right', name: 'Tray Right', shortLabel: 'RIGHT', x: L, y: trayTop + H, w: H, h: W, isPrintable: true, labelVertical: true, role: 'wall' });
    flapCutPaths.push(rectPath(-H, trayTop + H, H, W));
    flapCutPaths.push(rectPath(L, trayTop + H, H, W));
    cutPaths.push(rectPath(0, trayTop, L, H));
    cutPaths.push(rectPath(0, trayTop + H + W, L, H));
    creaseLines.push({ x1: 0, y1: trayTop + H, x2: L, y2: trayTop + H, kind: 'fold' });
    creaseLines.push({ x1: 0, y1: trayTop + H + W, x2: L, y2: trayTop + H + W, kind: 'fold' });
    creaseLines.push({ x1: 0, y1: trayTop + H, x2: 0, y2: trayTop + H + W, kind: 'fold' });
    creaseLines.push({ x1: L, y1: trayTop + H, x2: L, y2: trayTop + H + W, kind: 'fold' });

    // Wrap cover on right side
    const cx = L + H + gap;
    const covW = L * 0.88;
    const baseCovH = W * 0.85;
    panels.push({ id: 'flap', name: 'Magnetic Flap', shortLabel: 'MAG FLAP', x: cx, y: 0, w: covW, h: lipH, isPrintable: true, role: 'flap' });
    panels.push({ id: 'lid', name: 'Top Cover', shortLabel: 'LID', x: cx, y: lipH, w: covW, h: W, isPrintable: true, role: 'lid' });
    panels.push({ id: 'spine', name: 'Back Spine', shortLabel: 'SPINE', x: cx, y: lipH + W, w: covW, h: H, isPrintable: true, role: 'spine' });
    panels.push({ id: 'cover-base', name: 'Outer Base', shortLabel: 'BASE WRAP', x: cx, y: lipH + W + H, w: covW, h: baseCovH, isPrintable: false, role: 'base' });
    cutPaths.push(rectPath(cx, 0, covW, lipH + W + H + baseCovH));
    creaseLines.push({ x1: cx, y1: lipH, x2: cx + covW, y2: lipH, kind: 'fold' });
    creaseLines.push({ x1: cx, y1: lipH + W, x2: cx + covW, y2: lipH + W, kind: 'fold' });
    creaseLines.push({ x1: cx, y1: lipH + W + H, x2: cx + covW, y2: lipH + W + H, kind: 'fold' });
    // Magnet position markers
    detailPaths.push({ d: `M ${cx + covW * 0.25 - 4} ${lipH * 0.5} a 4,4 0 1,0 8,0 a 4,4 0 1,0 -8,0`, kind: 'detail' });
    detailPaths.push({ d: `M ${cx + covW * 0.75 - 4} ${lipH * 0.5} a 4,4 0 1,0 8,0 a 4,4 0 1,0 -8,0`, kind: 'detail' });
  } else if (styleId === 'carton-ste' || styleId === 'carton-rte' || styleId === 'auto-lock') {
    const isAutoLock = styleId === 'auto-lock';
    const glueW = Math.max(15, W * 0.24);
    const tuckH = Math.max(18, W * 0.34);
    const dustH = Math.max(20, W * 0.58);
    const lockH = Math.max(30, W * 0.72);

    const xG = 0;
    const xF = xG + glueW;
    const xR = xF + L;
    const xB = xR + W;
    const xL = xB + L;
    const yBody = tuckH + W;

    panels.push({ id: 'glue', name: 'Glue Tab', shortLabel: 'GLUE', x: xG, y: yBody + 3, w: glueW, h: H - 6, svgPath: taperLeft(xG, yBody + 3, glueW, H - 6, 8), isPrintable: false, labelVertical: true, role: 'tab' });
    flapCutPaths.push(taperLeft(xG, yBody + 3, glueW, H - 6, 8));

    [
      { id: 'front', name: 'Front Panel', label: 'FRONT', x: xF, w: L },
      { id: 'right', name: 'Right Side', label: 'RIGHT', x: xR, w: W },
      { id: 'back', name: 'Back Panel', label: 'BACK', x: xB, w: L },
      { id: 'left', name: 'Left Side', label: 'LEFT', x: xL, w: W },
    ].forEach((bp) => {
      panels.push({ id: bp.id, name: bp.name, shortLabel: bp.label, x: bp.x, y: yBody, w: bp.w, h: H, isPrintable: true, role: 'wall' });
      creaseLines.push({ x1: bp.x, y1: yBody, x2: bp.x, y2: yBody + H, kind: 'fold' });
    });
    cutPaths.push(`M ${xL + W} ${yBody} L ${xL + W} ${yBody + H}`);

    // Top Lid + Tuck
    panels.push({ id: 'lid', name: 'Top Lid', shortLabel: 'TOP', x: xF, y: tuckH, w: L, h: W, isPrintable: true, role: 'lid' });
    panels.push({ id: 'tuck', name: 'Top Tuck', shortLabel: 'TUCK', x: xF + 2, y: 0, w: L - 4, h: tuckH, svgPath: roundedTopFlap(xF + 2, 0, L - 4, tuckH, 9), isPrintable: false, role: 'tuck' });
    flapCutPaths.push(roundedTopFlap(xF + 2, 0, L - 4, tuckH, 9));
    cutPaths.push(`M ${xF} ${tuckH} L ${xF} ${yBody}`);
    cutPaths.push(`M ${xF + L} ${tuckH} L ${xF + L} ${yBody}`);
    creaseLines.push({ x1: xF, y1: tuckH, x2: xF + L, y2: tuckH, kind: 'fold' });
    creaseLines.push({ x1: xF, y1: yBody, x2: xF + L, y2: yBody, kind: 'fold' });
    flapCutPaths.push(dustTop(xR, yBody - dustH, W, dustH));
    flapCutPaths.push(dustTop(xL, yBody - dustH, W, dustH));
    creaseLines.push({ x1: xR, y1: yBody, x2: xR + W, y2: yBody, kind: 'fold' });
    creaseLines.push({ x1: xL, y1: yBody, x2: xL + W, y2: yBody, kind: 'fold' });
    cutPaths.push(`M ${xB} ${yBody} L ${xL} ${yBody}`);

    // Bottom closure
    if (isAutoLock) {
      flapCutPaths.push(autoLockFlap(xF, yBody + H, L, lockH));
      flapCutPaths.push(dustBottom(xR, yBody + H, W, dustH * 1.1));
      flapCutPaths.push(autoLockFlap(xB, yBody + H, L, lockH));
      flapCutPaths.push(dustBottom(xL, yBody + H, W, dustH * 1.1));
      creaseLines.push({ x1: xF, y1: yBody + H, x2: xL + W, y2: yBody + H, kind: 'fold' });
      // Diagonal glue crease hints inside auto-lock flaps
      detailPaths.push({ d: `M ${xF} ${yBody + H} L ${xF + L * 0.55} ${yBody + H + lockH}`, kind: 'fold' });
      detailPaths.push({ d: `M ${xB} ${yBody + H} L ${xB + L * 0.55} ${yBody + H + lockH}`, kind: 'fold' });
    } else {
      const xBot = styleId === 'carton-rte' ? xB : xF;
      panels.push({ id: 'bottom', name: 'Bottom', shortLabel: 'BOTTOM', x: xBot, y: yBody + H, w: L, h: W, isPrintable: true, role: 'base' });
      flapCutPaths.push(roundedBottomFlap(xBot + 2, yBody + H + W, L - 4, tuckH, 9));
      cutPaths.push(`M ${xBot} ${yBody + H} L ${xBot} ${yBody + H + W}`);
      cutPaths.push(`M ${xBot + L} ${yBody + H} L ${xBot + L} ${yBody + H + W}`);
      creaseLines.push({ x1: xBot, y1: yBody + H, x2: xBot + L, y2: yBody + H, kind: 'fold' });
      creaseLines.push({ x1: xBot, y1: yBody + H + W, x2: xBot + L, y2: yBody + H + W, kind: 'fold' });
      flapCutPaths.push(dustBottom(xR, yBody + H, W, dustH));
      flapCutPaths.push(dustBottom(xL, yBody + H, W, dustH));
      creaseLines.push({ x1: xR, y1: yBody + H, x2: xR + W, y2: yBody + H, kind: 'fold' });
      creaseLines.push({ x1: xL, y1: yBody + H, x2: xL + W, y2: yBody + H, kind: 'fold' });
      const otherX = styleId === 'carton-rte' ? xF : xB;
      cutPaths.push(`M ${otherX} ${yBody + H} L ${otherX + L} ${yBody + H}`);
    }
  } else if (styleId === 'gable-box') {
    const glueW = 18;
    const roofH = W * 0.58;
    const handleH = 34;
    const lockH = W * 0.55;
    const xF = glueW;
    const xR = xF + L;
    const xB = xR + W;
    const xL = xB + L;
    const yBody = roofH + handleH;

    flapCutPaths.push(taperLeft(0, yBody + 3, glueW, H - 6, 8));
    [
      { id: 'front', name: 'Front Face', label: 'FRONT', x: xF, w: L },
      { id: 'right', name: 'Right Side', label: 'RIGHT', x: xR, w: W },
      { id: 'back', name: 'Back Face', label: 'BACK', x: xB, w: L },
      { id: 'left', name: 'Left Side', label: 'LEFT', x: xL, w: W },
    ].forEach((bp) => {
      panels.push({ id: bp.id, name: bp.name, shortLabel: bp.label, x: bp.x, y: yBody, w: bp.w, h: H, isPrintable: true, role: 'wall' });
      creaseLines.push({ x1: bp.x, y1: yBody, x2: bp.x, y2: yBody + H, kind: 'fold' });
    });
    // Gable pitched roof + handle slots on Front & Back
    [xF, xB].forEach((px, idx) => {
      panels.push({ id: idx === 0 ? 'lid' : 'roof-back', name: 'Roof Slope', shortLabel: 'ROOF', x: px, y: handleH, w: L, h: roofH, isPrintable: true, role: 'lid' });
      cutPaths.push(`M ${px} ${yBody} L ${px} ${handleH} L ${px + L} ${handleH} L ${px + L} ${yBody}`);
      creaseLines.push({ x1: px, y1: yBody, x2: px + L, y2: yBody, kind: 'fold' });
      creaseLines.push({ x1: px, y1: handleH, x2: px + L, y2: handleH, kind: 'fold' });
      // Arch top handle flap
      cutPaths.push(roundedTopFlap(px + 8, 2, L - 16, handleH - 2, 12));
      // Die-cut grip hole
      windowCutPaths.push(roundedRectPath(px + L * 0.3, 12, L * 0.4, 14, 7));
    });
    // Triangular gable side peaks
    [xR, xL].forEach((px) => {
      cutPaths.push(`M ${px} ${yBody} L ${px + W / 2} ${handleH + 8} L ${px + W} ${yBody}`);
      creaseLines.push({ x1: px, y1: yBody, x2: px + W, y2: yBody, kind: 'fold' });
      detailPaths.push({ d: `M ${px + W / 2} ${handleH + 8} L ${px + W / 2} ${yBody}`, kind: 'fold' });
    });
    // Auto-bottom base flaps
    flapCutPaths.push(rectPath(xF + 2, yBody + H, L - 4, lockH));
    flapCutPaths.push(rectPath(xB + 2, yBody + H, L - 4, lockH));
    flapCutPaths.push(dustBottom(xR, yBody + H, W, lockH * 0.85));
    flapCutPaths.push(dustBottom(xL, yBody + H, W, lockH * 0.85));
    creaseLines.push({ x1: xF, y1: yBody + H, x2: xL + W, y2: yBody + H, kind: 'fold' });
    cutPaths.push(`M ${xL + W} ${yBody} L ${xL + W} ${yBody + H}`);
  } else if (styleId === 'rigid-twopiece') {
    const lidH = Math.max(24, Math.min(H * 0.52, 46));
    const lidL = L + T * 2 + 2;
    const lidW = W + T * 2 + 2;
    const gap = 36;
    const lx = -(lidL - L) / 2;
    panels.push({ id: 'lid', name: 'Lid Top', shortLabel: 'LID TOP', x: lx, y: lidH, w: lidL, h: lidW, isPrintable: true, role: 'lid' });
    panels.push({ id: 'lid-back', name: 'Lid Back', shortLabel: 'L-BACK', x: lx, y: 0, w: lidL, h: lidH, isPrintable: true, role: 'wall' });
    panels.push({ id: 'lid-front', name: 'Lid Front', shortLabel: 'L-FRONT', x: lx, y: lidH + lidW, w: lidL, h: lidH, isPrintable: true, role: 'wall' });
    panels.push({ id: 'lid-left', name: 'Lid Left', shortLabel: 'L-LEFT', x: lx - lidH, y: lidH, w: lidH, h: lidW, isPrintable: true, role: 'wall' });
    panels.push({ id: 'lid-right', name: 'Lid Right', shortLabel: 'L-RIGHT', x: lx + lidL, y: lidH, w: lidH, h: lidW, isPrintable: true, role: 'wall' });
    flapCutPaths.push(rectPath(lx, 0, lidL, lidH), rectPath(lx, lidH + lidW, lidL, lidH), rectPath(lx - lidH, lidH, lidH, lidW), rectPath(lx + lidL, lidH, lidH, lidW));
    creaseLines.push({ x1: lx, y1: lidH, x2: lx + lidL, y2: lidH, kind: 'fold' }, { x1: lx, y1: lidH + lidW, x2: lx + lidL, y2: lidH + lidW, kind: 'fold' }, { x1: lx, y1: lidH, x2: lx, y2: lidH + lidW, kind: 'fold' }, { x1: lx + lidL, y1: lidH, x2: lx + lidL, y2: lidH + lidW, kind: 'fold' });

    const by = lidH * 2 + lidW + gap;
    panels.push({ id: 'bottom', name: 'Base Bottom', shortLabel: 'BASE', x: 0, y: by + H, w: L, h: W, isPrintable: true, role: 'base' });
    panels.push({ id: 'back', name: 'Base Back', shortLabel: 'BACK', x: 0, y: by, w: L, h: H, isPrintable: true, role: 'wall' });
    panels.push({ id: 'front', name: 'Base Front', shortLabel: 'FRONT', x: 0, y: by + H + W, w: L, h: H, isPrintable: true, role: 'wall' });
    panels.push({ id: 'left', name: 'Base Left', shortLabel: 'LEFT', x: -H, y: by + H, w: H, h: W, isPrintable: true, role: 'wall' });
    panels.push({ id: 'right', name: 'Base Right', shortLabel: 'RIGHT', x: L, y: by + H, w: H, h: W, isPrintable: true, role: 'wall' });
    cutPaths.push(rectPath(0, by, L, H), rectPath(0, by + H + W, L, H), rectPath(-H, by + H, H, W), rectPath(L, by + H, H, W));
    creaseLines.push({ x1: 0, y1: by + H, x2: L, y2: by + H, kind: 'fold' }, { x1: 0, y1: by + H + W, x2: L, y2: by + H + W, kind: 'fold' }, { x1: 0, y1: by + H, x2: 0, y2: by + H + W, kind: 'fold' }, { x1: L, y1: by + H, x2: L, y2: by + H + W, kind: 'fold' });
  } else if (styleId === 'sleeve-tray') {
    const gap = 36;
    // Left: Inner Sliding Tray
    panels.push({ id: 'bottom', name: 'Tray Bottom', shortLabel: 'TRAY BASE', x: H, y: H, w: L, h: W, isPrintable: true, role: 'base' });
    panels.push({ id: 'back', name: 'Tray Back', shortLabel: 'BACK', x: H, y: 0, w: L, h: H, isPrintable: true, role: 'wall' });
    panels.push({ id: 'front', name: 'Tray Front', shortLabel: 'FRONT', x: H, y: H + W, w: L, h: H, isPrintable: true, role: 'wall' });
    panels.push({ id: 'left', name: 'Tray Left', shortLabel: 'LEFT', x: 0, y: H, w: H, h: W, isPrintable: true, role: 'wall' });
    panels.push({ id: 'right', name: 'Tray Right', shortLabel: 'RIGHT', x: H + L, y: H, w: H, h: W, isPrintable: true, role: 'wall' });
    cutPaths.push(rectPath(H, 0, L, H), rectPath(H, H + W, L, H), rectPath(0, H, H, W), rectPath(H + L, H, H, W));
    creaseLines.push({ x1: H, y1: H, x2: H + L, y2: H, kind: 'fold' }, { x1: H, y1: H + W, x2: H + L, y2: H + W, kind: 'fold' }, { x1: H, y1: H, x2: H, y2: H + W, kind: 'fold' }, { x1: H + L, y1: H, x2: H + L, y2: H + W, kind: 'fold' });

    // Right: Outer Wrap Sleeve
    const sx = H * 2 + L + gap;
    const slW = L + 2;
    const slH = W + 2;
    panels.push({ id: 'lid', name: 'Sleeve Top', shortLabel: 'SLEEVE TOP', x: sx, y: 0, w: slW, h: slH, isPrintable: true, role: 'lid' });
    panels.push({ id: 'sleeve-side1', name: 'Sleeve Side', shortLabel: 'SIDE', x: sx, y: slH, w: slW, h: H + 2, isPrintable: true, role: 'wall' });
    panels.push({ id: 'sleeve-bot', name: 'Sleeve Base', shortLabel: 'BASE', x: sx, y: slH + H + 2, w: slW, h: slH, isPrintable: false, role: 'base' });
    panels.push({ id: 'sleeve-side2', name: 'Sleeve Side', shortLabel: 'SIDE', x: sx, y: slH * 2 + H + 2, w: slW, h: H + 2, isPrintable: true, role: 'wall' });
    flapCutPaths.push(rectPath(sx, 0, slW, slH * 2 + (H + 2) * 2));
    creaseLines.push({ x1: sx, y1: slH, x2: sx + slW, y2: slH, kind: 'fold' }, { x1: sx, y1: slH + H + 2, x2: sx + slW, y2: slH + H + 2, kind: 'fold' }, { x1: sx, y1: slH * 2 + H + 2, x2: sx + slW, y2: slH * 2 + H + 2, kind: 'fold' });
  } else if (styleId === 'pillow-box') {
    const faceW = Math.max(L, H * 0.92);
    const faceH = Math.max(66, Math.min(L * 0.56, H * 0.62));
    const crescent = Math.min(faceW * 0.16, faceH * 0.34);
    const notchR = Math.max(7, crescent * 0.28);
    const glueH = 14;

    const x0 = crescent;
    const x1 = x0 + faceW;
    const yFront = 0;
    const yMid = faceH;
    const yBackEnd = faceH * 2;
    const yBackMid = yMid + faceH * 0.5;

    panels.push({ id: 'front', name: 'Front Curve', shortLabel: 'FRONT', x: x0, y: yFront, w: faceW, h: faceH, isPrintable: true, role: 'wall' });
    panels.push({ id: 'back', name: 'Back Curve', shortLabel: 'BACK', x: x0, y: yMid, w: faceW, h: faceH, isPrintable: true, role: 'wall' });

    // Vertical hourglass outline with convex outer crescent flaps + thumb-notch cutouts on lower panel
    cutPaths.push(
      `M ${x0} ${yFront} L ${x1} ${yFront}` +
        ` Q ${x1 + crescent * 1.15} ${faceH * 0.5} ${x1} ${yMid}` +
        ` Q ${x1 + crescent * 0.92} ${yMid + faceH * 0.22} ${x1 + crescent * 0.52} ${yBackMid - notchR}` +
        ` A ${notchR} ${notchR} 0 0 0 ${x1 + crescent * 0.52} ${yBackMid + notchR}` +
        ` Q ${x1 + crescent * 0.92} ${yMid + faceH * 0.78} ${x1} ${yBackEnd}` +
        ` L ${x0} ${yBackEnd}` +
        ` Q ${x0 - crescent * 0.92} ${yMid + faceH * 0.78} ${x0 - crescent * 0.52} ${yBackMid + notchR}` +
        ` A ${notchR} ${notchR} 0 0 0 ${x0 - crescent * 0.52} ${yBackMid - notchR}` +
        ` Q ${x0 - crescent * 0.92} ${yMid + faceH * 0.22} ${x0} ${yMid}` +
        ` Q ${x0 - crescent * 1.15} ${faceH * 0.5} ${x0} ${yFront} Z`
    );
    // Glue tab along bottom edge
    flapCutPaths.push(
      `M ${x0 + 6} ${yBackEnd} L ${x1 - 6} ${yBackEnd} L ${x1 - 16} ${yBackEnd + glueH} L ${x0 + 16} ${yBackEnd + glueH} Z`
    );
    // Inner crescent fold crease arcs + center horizontal crease
    detailPaths.push({ d: `M ${x0} ${yFront} Q ${x0 + crescent * 0.85} ${faceH * 0.5} ${x0} ${yMid}`, kind: 'fold' });
    detailPaths.push({ d: `M ${x1} ${yFront} Q ${x1 - crescent * 0.85} ${faceH * 0.5} ${x1} ${yMid}`, kind: 'fold' });
    detailPaths.push({ d: `M ${x0} ${yMid} Q ${x0 + crescent * 0.85} ${yBackMid} ${x0} ${yBackEnd}`, kind: 'fold' });
    detailPaths.push({ d: `M ${x1} ${yMid} Q ${x1 - crescent * 0.85} ${yBackMid} ${x1} ${yBackEnd}`, kind: 'fold' });
    creaseLines.push({ x1: x0, y1: yMid, x2: x1, y2: yMid, kind: 'fold' });
    creaseLines.push({ x1: x0 + 6, y1: yBackEnd, x2: x1 - 6, y2: yBackEnd, kind: 'fold' });
  } else if (styleId === 'cigarette-box') {
    // Two-piece flip-top cigarette pack dieline: main blank (left) + inner thumb-notch collar insert (right)
    const sideW = Math.max(18, W * 0.92);
    const earRise = Math.min(sideW * 0.72, 24);
    const lidFrontH = Math.max(22, H * 0.26);
    const lidTopH = W;
    const frontH = H - lidFrontH;
    const notchDrop = Math.min(sideW * 0.65, H * 0.16);
    const tabH = Math.max(16, W * 0.56);
    const tabInset = Math.min(L * 0.18, 16);

    const x0 = 0;
    const x1 = L;
    const yLidTopEdge = earRise;
    const yLidFold = yLidTopEdge + lidFrontH;
    const yBackTop = yLidFold + lidTopH;
    const yBackBot = yBackTop + H;
    const yFrontTop = yBackBot + W;
    const yFrontBot = yFrontTop + frontH;
    const yTabEnd = yFrontBot + tabH;

    // Main blank panels
    panels.push({ id: 'lid-front', name: 'Lid Front', shortLabel: 'LID FRONT', x: x0, y: yLidTopEdge, w: L, h: lidFrontH, isPrintable: true, role: 'flap' });
    panels.push({ id: 'lid', name: 'Lid Top', shortLabel: 'LID TOP', x: x0, y: yLidFold, w: L, h: lidTopH, isPrintable: true, role: 'lid' });
    panels.push({ id: 'back', name: 'Back Wall', shortLabel: 'BACK', x: x0, y: yBackTop, w: L, h: H, isPrintable: true, role: 'wall' });
    panels.push({ id: 'bottom', name: 'Bottom', shortLabel: 'BOTTOM', x: x0, y: yBackBot, w: L, h: W, isPrintable: true, role: 'base' });
    panels.push({ id: 'front', name: 'Front Wall', shortLabel: 'FRONT', x: x0, y: yFrontTop, w: L, h: frontH, isPrintable: true, role: 'wall' });
    panels.push({ id: 'left', name: 'Left Side', shortLabel: 'LEFT', x: -sideW, y: yBackTop, w: sideW, h: H, isPrintable: true, labelVertical: true, role: 'wall' });
    panels.push({ id: 'right', name: 'Right Side', shortLabel: 'RIGHT', x: x1, y: yBackTop, w: sideW, h: H, isPrintable: true, labelVertical: true, role: 'wall' });

    // Outer cut silhouette with pointed top shoulder ears, beveled side V-notches, tapered front flaps, and bottom tab
    cutPaths.push(
      `M ${-sideW} 0` +
        ` L ${x0} ${yLidTopEdge} L ${x1} ${yLidTopEdge} L ${x1 + sideW} 0` +
        ` L ${x1 + sideW} ${yBackBot - 4}` +
        ` L ${x1 + sideW * 0.2} ${yBackBot + W * 0.55}` +
        ` L ${x1 + sideW} ${yFrontTop + notchDrop}` +
        ` L ${x1 + sideW} ${yFrontBot - 6}` +
        ` L ${x1} ${yFrontBot}` +
        ` L ${x1 - tabInset} ${yFrontBot} L ${x1 - tabInset} ${yTabEnd}` +
        ` L ${x0 + tabInset} ${yTabEnd} L ${x0 + tabInset} ${yFrontBot}` +
        ` L ${x0} ${yFrontBot}` +
        ` L ${-sideW} ${yFrontBot - 6}` +
        ` L ${-sideW} ${yFrontTop + notchDrop}` +
        ` L ${-sideW * 0.2} ${yBackBot + W * 0.55}` +
        ` L ${-sideW} ${yBackBot - 4} Z`
    );

    // Crisp horizontal & vertical fold crease lines
    creaseLines.push(
      { x1: x0, y1: yLidFold, x2: x1, y2: yLidFold, kind: 'fold' },
      { x1: x0, y1: yBackTop, x2: x1, y2: yBackTop, kind: 'fold' },
      { x1: x0, y1: yBackBot, x2: x1, y2: yBackBot, kind: 'fold' },
      { x1: x0, y1: yFrontTop, x2: x1, y2: yFrontTop, kind: 'fold' },
      { x1: x0 + tabInset, y1: yFrontBot, x2: x1 - tabInset, y2: yFrontBot, kind: 'fold' },
      { x1: x0, y1: yLidTopEdge, x2: x0, y2: yFrontBot, kind: 'fold' },
      { x1: x1, y1: yLidTopEdge, x2: x1, y2: yFrontBot, kind: 'fold' }
    );

    // Standalone Inner Collar Insert (positioned to the right of the main blank)
    const gap = Math.max(26, sideW * 0.9);
    const colSide = sideW * 0.68;
    const colW = L + colSide * 2;
    const colH = Math.max(38, H * 0.42);
    const colX = x1 + sideW + gap;
    const colY = yLidTopEdge + 12;
    const notchW = L * 0.42;
    const notchD = colH * 0.44;
    const notchR = Math.min(8, notchW * 0.22, notchD * 0.35);
    const nx0 = colX + colSide + (L - notchW) / 2;
    const nx1 = nx0 + notchW;

    panels.push({ id: 'collar', name: 'Inner Collar', shortLabel: 'COLLAR', x: colX, y: colY, w: colW, h: colH, isPrintable: true, role: 'flap' });
    flapCutPaths.push(
      `M ${colX} ${colY}` +
        ` L ${nx0} ${colY}` +
        ` L ${nx0} ${colY + notchD - notchR}` +
        ` Q ${nx0} ${colY + notchD} ${nx0 + notchR} ${colY + notchD}` +
        ` L ${nx1 - notchR} ${colY + notchD}` +
        ` Q ${nx1} ${colY + notchD} ${nx1} ${colY + notchD - notchR}` +
        ` L ${nx1} ${colY}` +
        ` L ${colX + colW} ${colY}` +
        ` L ${colX + colW} ${colY + colH}` +
        ` L ${colX} ${colY + colH} Z`
    );
    creaseLines.push(
      { x1: colX + colSide, y1: colY, x2: colX + colSide, y2: colY + colH, kind: 'fold' },
      { x1: colX + colSide + L, y1: colY, x2: colX + colSide + L, y2: colY + colH, kind: 'fold' }
    );
  } else if (styleId === 'display-tray') {
    // Kraft Counter Display Tray dieline (Image 2): arched rounded header + tall back + diagonal sloped sides + bottom + front strip w/ side lock tabs
    const headerH = Math.max(46, H * 0.64);
    const frontH = Math.max(28, H * 0.44);
    const sideW = W;
    const earW = Math.min(frontH * 0.85, 36);
    const rHdr = Math.min(L * 0.16, headerH * 0.45);
    const tabW = 14;

    const x0 = 0;
    const x1 = L;
    const yHdr = 0;
    const yBack = headerH;
    const yBot = yBack + H;
    const yFront = yBot + W;
    const yEnd = yFront + frontH;

    panels.push({ id: 'lid', name: 'Arched Header', shortLabel: 'HEADER', x: x0, y: yHdr, w: L, h: headerH, isPrintable: true, role: 'lid' });
    panels.push({ id: 'back', name: 'Back Wall', shortLabel: 'BACK', x: x0, y: yBack, w: L, h: H, isPrintable: true, role: 'wall' });
    panels.push({ id: 'bottom', name: 'Tray Base', shortLabel: 'BASE', x: x0, y: yBot, w: L, h: W, isPrintable: true, role: 'base' });
    panels.push({ id: 'front', name: 'Front Lip', shortLabel: 'FRONT', x: x0, y: yFront, w: L, h: frontH, isPrintable: true, role: 'wall' });
    panels.push({ id: 'left', name: 'Left Side', shortLabel: 'LEFT', x: -sideW, y: yBack, w: sideW, h: H, isPrintable: true, labelVertical: true, role: 'wall' });
    panels.push({ id: 'right', name: 'Right Side', shortLabel: 'RIGHT', x: x1, y: yBack, w: sideW, h: H, isPrintable: true, labelVertical: true, role: 'wall' });

    // Rounded arched header + diagonal sloped side walls + lower tray side wings
    cutPaths.push(
      `M ${x0} ${yBack}` +
        ` L ${x0} ${yHdr + rHdr} Q ${x0} ${yHdr} ${x0 + rHdr} ${yHdr}` +
        ` L ${x1 - rHdr} ${yHdr} Q ${x1} ${yHdr} ${x1} ${yHdr + rHdr}` +
        ` L ${x1} ${yBack}` +
        ` L ${x1 + sideW} ${yBack + H * 0.42}` +
        ` L ${x1 + sideW} ${yBot + earW}` +
        ` L ${x1} ${yBot + earW}` +
        ` L ${x1} ${yFront}` +
        ` L ${x1 + sideW} ${yFront}` +
        ` L ${x1 + sideW} ${yFront + frontH * 0.35}` +
        ` L ${x1 + sideW + tabW} ${yFront + frontH * 0.42}` +
        ` L ${x1 + sideW + tabW} ${yEnd - frontH * 0.28}` +
        ` L ${x1 + sideW} ${yEnd - frontH * 0.2}` +
        ` L ${x1 + sideW} ${yEnd}` +
        ` L ${-sideW} ${yEnd}` +
        ` L ${-sideW} ${yEnd - frontH * 0.2}` +
        ` L ${-sideW - tabW} ${yEnd - frontH * 0.28}` +
        ` L ${-sideW - tabW} ${yFront + frontH * 0.42}` +
        ` L ${-sideW} ${yFront + frontH * 0.35}` +
        ` L ${-sideW} ${yFront}` +
        ` L ${x0} ${yFront}` +
        ` L ${x0} ${yBot + earW}` +
        ` L ${-sideW} ${yBot + earW}` +
        ` L ${-sideW} ${yBack + H * 0.42} Z`
    );

    creaseLines.push(
      { x1: x0, y1: yBack, x2: x1, y2: yBack, kind: 'fold' },
      { x1: x0, y1: yBot, x2: x1, y2: yBot, kind: 'fold' },
      { x1: x0, y1: yFront, x2: x1, y2: yFront, kind: 'fold' },
      { x1: x0, y1: yBack, x2: x0, y2: yBot + earW, kind: 'fold' },
      { x1: x1, y1: yBack, x2: x1, y2: yBot + earW, kind: 'fold' },
      { x1: x0, y1: yFront, x2: x0, y2: yEnd, kind: 'fold' },
      { x1: x1, y1: yFront, x2: x1, y2: yEnd, kind: 'fold' }
    );
  } else if (styleId === 'display-box') {
    // Retail Display Box dieline (Image 4): horizontal tube with tall tapered rear header & deep U-scoop front cutout + bottom flaps
    const glueW = Math.max(15, W * 0.14);
    const headerH = Math.max(66, H * 0.85);
    const lockH = Math.max(36, Math.min(L * 0.56, W * 0.42));
    const shoulder = headerH * 0.45;
    const xG = 0;
    const xB = xG + glueW;
    const xR = xB + L;
    const xF = xR + W;
    const xL = xF + L;
    const yBody = headerH;
    const yBot = yBody + H;
    const uW = L * 0.52;
    const uD = H * 0.48;
    const uR = Math.min(12, uW * 0.25, uD * 0.35);

    flapCutPaths.push(taperLeft(xG, yBody + 4, glueW, H - 8, 8));
    panels.push({ id: 'back', name: 'Back Wall', shortLabel: 'BACK', x: xB, y: yBody, w: L, h: H, isPrintable: true, role: 'wall' });
    panels.push({ id: 'lid', name: 'Header Card', shortLabel: 'HEADER', x: xB, y: 0, w: L, h: headerH, isPrintable: true, role: 'lid' });
    panels.push({ id: 'right', name: 'Right Side', shortLabel: 'RIGHT', x: xR, y: yBody, w: W, h: H, isPrintable: true, role: 'wall' });
    panels.push({ id: 'front', name: 'Front Scoop', shortLabel: 'FRONT', x: xF, y: yBody, w: L, h: H, isPrintable: true, role: 'wall' });
    panels.push({ id: 'left', name: 'Left Side', shortLabel: 'LEFT', x: xL, y: yBody, w: W, h: H, isPrintable: true, role: 'wall' });

    // Tall tapered rear header card silhouette
    cutPaths.push(
      `M ${xB} ${yBody} L ${xB} ${shoulder} L ${xB + L * 0.16} 0 L ${xB + L * 0.84} 0 L ${xB + L} ${shoulder} L ${xB + L} ${yBody}`
    );
    // Right side top + Front U-scoop cutout + Left side top
    const ux0 = xF + (L - uW) / 2;
    const ux1 = ux0 + uW;
    cutPaths.push(
      `M ${xR} ${yBody} L ${xF} ${yBody} L ${ux0} ${yBody}` +
        ` L ${ux0} ${yBody + uD - uR} Q ${ux0} ${yBody + uD} ${ux0 + uR} ${yBody + uD}` +
        ` L ${ux1 - uR} ${yBody + uD} Q ${ux1} ${yBody + uD} ${ux1} ${yBody + uD - uR}` +
        ` L ${ux1} ${yBody} L ${xL} ${yBody} L ${xL + W} ${yBody} L ${xL + W} ${yBot}`
    );
    // Crash-lock bottom flaps
    flapCutPaths.push(autoLockFlap(xB, yBot, L, lockH));
    flapCutPaths.push(dustBottom(xR, yBot, W, lockH * 0.86));
    flapCutPaths.push(autoLockFlap(xF, yBot, L, lockH));
    flapCutPaths.push(dustBottom(xL, yBot, W, lockH * 0.86));

    creaseLines.push(
      { x1: xB, y1: yBody, x2: xL + W, y2: yBody, kind: 'fold' },
      { x1: xB, y1: yBot, x2: xL + W, y2: yBot, kind: 'fold' },
      { x1: xB, y1: yBody, x2: xB, y2: yBot, kind: 'fold' },
      { x1: xR, y1: yBody, x2: xR, y2: yBot, kind: 'fold' },
      { x1: xF, y1: yBody, x2: xF, y2: yBot, kind: 'fold' },
      { x1: xL, y1: yBody, x2: xL, y2: yBot, kind: 'fold' }
    );
  } else if (styleId === 'dispenser-box') {
    // Gravity-feed Dispenser Display Box dieline (Image 6): tube w/ top tuck lid, front arch cutout, & curved bottom scoop tray!
    const tuckH = Math.max(22, W * 0.34);
    const dustH = Math.max(24, W * 0.56);
    const trayOut = Math.max(46, W * 0.68);
    const archH = Math.min(H * 0.36, L * 0.52);

    const xL = 0;
    const xF = W;
    const xR = xF + L;
    const xB = xR + W;
    const yBody = tuckH + W;
    const yBot = yBody + H;

    panels.push({ id: 'left', name: 'Left Side', shortLabel: 'LEFT', x: xL, y: yBody, w: W, h: H, isPrintable: true, labelVertical: true, role: 'wall' });
    panels.push({ id: 'front', name: 'Front Face', shortLabel: 'FRONT', x: xF, y: yBody, w: L, h: H, isPrintable: true, role: 'wall' });
    panels.push({ id: 'right', name: 'Right Side', shortLabel: 'RIGHT', x: xR, y: yBody, w: W, h: H, isPrintable: true, labelVertical: true, role: 'wall' });
    panels.push({ id: 'back', name: 'Back Wall', shortLabel: 'BACK', x: xB, y: yBody, w: L, h: H, isPrintable: true, role: 'wall' });
    panels.push({ id: 'lid', name: 'Top Lid', shortLabel: 'TOP', x: xF, y: tuckH, w: L, h: W, isPrintable: true, role: 'lid' });
    panels.push({ id: 'bottom', name: 'Scoop Tray', shortLabel: 'TRAY', x: xB, y: yBot, w: L, h: W + trayOut, isPrintable: true, role: 'base' });

    // Top tuck lid + dust flaps
    flapCutPaths.push(roundedTopFlap(xF + 2, 0, L - 4, tuckH, 9));
    flapCutPaths.push(dustTop(xL, yBody - dustH, W, dustH));
    flapCutPaths.push(dustTop(xR, yBody - dustH, W, dustH));
    cutPaths.push(`M ${xF} ${tuckH} L ${xF} ${yBody} M ${xR} ${tuckH} L ${xR} ${yBody} M ${xB} ${yBody} L ${xB + L} ${yBody}`);

    // Front wall with wide semicircular arch cutout at bottom + side walls + back wall
    cutPaths.push(
      `M ${xL} ${yBody} L ${xL} ${yBot} L ${xF} ${yBot}` +
        ` A ${L / 2} ${archH} 0 0 1 ${xR} ${yBot}` +
        ` L ${xR + W} ${yBot} L ${xB} ${yBot}`
    );
    // Curved projecting dispenser bottom tray attached to back wall + side quarter-circle retainer fins
    const wingW = Math.min(34, W * 0.42);
    flapCutPaths.push(
      `M ${xB} ${yBot} L ${xB + L} ${yBot}` +
        ` L ${xB + L} ${yBot + W}` +
        ` L ${xB + L + wingW} ${yBot + W}` +
        ` Q ${xB + L + wingW * 0.88} ${yBot + W + trayOut * 0.72} ${xB + L} ${yBot + W + trayOut * 0.72}` +
        ` Q ${xB + L / 2} ${yBot + W + trayOut * 1.18} ${xB} ${yBot + W + trayOut * 0.72}` +
        ` Q ${xB - wingW * 0.88} ${yBot + W + trayOut * 0.72} ${xB - wingW} ${yBot + W}` +
        ` L ${xB} ${yBot + W} Z`
    );
    cutPaths.push(`M ${xB + L} ${yBody} L ${xB + L} ${yBot}`);

    creaseLines.push(
      { x1: xF, y1: tuckH, x2: xR, y2: tuckH, kind: 'fold' },
      { x1: xL, y1: yBody, x2: xB + L, y2: yBody, kind: 'fold' },
      { x1: xB, y1: yBot, x2: xB + L, y2: yBot, kind: 'fold' },
      { x1: xB, y1: yBot + W, x2: xB + L, y2: yBot + W, kind: 'fold' },
      { x1: xF, y1: yBody, x2: xF, y2: yBot, kind: 'fold' },
      { x1: xR, y1: yBody, x2: xR, y2: yBot, kind: 'fold' },
      { x1: xB, y1: yBody, x2: xB, y2: yBot, kind: 'fold' }
    );
  } else if (styleId === 'tear-display') {
    // Perforated Tear-Strip Display Box dieline (Image 4): rounded top lip, angled shoulders, side dust flaps, wide side panels, bottom panel + curved tear perforation
    const lipH = Math.max(24, H * 0.28);
    const neckH = Math.max(22, H * 0.24);
    const lipInset = Math.min(L * 0.12, 16);
    const dustW = Math.min(H * 0.44, 34);
    const sideW = Math.max(46, H * 0.96);

    const x0 = 0;
    const x1 = L;
    const yLip = 0;
    const yNeck = lipH;
    const yTopLid = yNeck + neckH;
    const yBack = yTopLid + W;
    const yBot = yBack + H;
    const yEnd = yBot + W;

    panels.push({ id: 'tuck', name: 'Top Tuck Lip', shortLabel: 'TUCK LIP', x: x0 + lipInset, y: yLip, w: L - lipInset * 2, h: lipH + neckH, isPrintable: true, role: 'tuck' });
    panels.push({ id: 'lid', name: 'Top Cover', shortLabel: 'TOP', x: x0, y: yTopLid, w: L, h: W, isPrintable: true, role: 'lid' });
    panels.push({ id: 'back', name: 'Back Wall', shortLabel: 'BACK', x: x0, y: yBack, w: L, h: H, isPrintable: true, role: 'wall' });
    panels.push({ id: 'bottom', name: 'Base', shortLabel: 'BASE', x: x0, y: yBot, w: L, h: W, isPrintable: true, role: 'base' });
    panels.push({ id: 'left', name: 'Left Side', shortLabel: 'LEFT', x: -sideW, y: yBot, w: sideW, h: W, isPrintable: true, labelVertical: true, role: 'wall' });
    panels.push({ id: 'right', name: 'Right Side', shortLabel: 'RIGHT', x: x1, y: yBot, w: sideW, h: W, isPrintable: true, labelVertical: true, role: 'wall' });

    // Rounded top tuck lip + angled shoulders + side dust ears + wide base side wings
    const rLip = 10;
    cutPaths.push(
      `M ${x0} ${yTopLid}` +
        ` L ${x0 + lipInset} ${yNeck}` +
        ` L ${x0 + lipInset} ${yLip + rLip} Q ${x0 + lipInset} ${yLip} ${x0 + lipInset + rLip} ${yLip}` +
        ` L ${x1 - lipInset - rLip} ${yLip} Q ${x1 - lipInset} ${yLip} ${x1 - lipInset} ${yLip + rLip}` +
        ` L ${x1 - lipInset} ${yNeck}` +
        ` L ${x1} ${yTopLid}` +
        ` L ${x1} ${yBack}` +
        ` L ${x1 + dustW} ${yBack} L ${x1 + dustW} ${yBot - 6} L ${x1} ${yBot}` +
        ` L ${x1 + sideW} ${yBot + 4} L ${x1 + sideW} ${yEnd - 4} L ${x1} ${yEnd}` +
        ` L ${x1} ${yEnd + H * 0.56} L ${x0} ${yEnd + H * 0.56} L ${x0} ${yEnd}` +
        ` L ${-sideW} ${yEnd - 4} L ${-sideW} ${yBot + 4} L ${x0} ${yBot}` +
        ` L ${-dustW} ${yBot - 6} L ${-dustW} ${yBack} L ${x0} ${yBack} Z`
    );

    // Curved tear-strip perforation arc across the front display panel
    detailPaths.push({
      d: `M ${x0 + 10} ${yEnd + H * 0.14} Q ${x0 + L / 2} ${yEnd + H * 0.46} ${x1 - 10} ${yEnd + H * 0.14}`,
      kind: 'detail',
    });

    creaseLines.push(
      { x1: x0, y1: yTopLid, x2: x1, y2: yTopLid, kind: 'fold' },
      { x1: x0, y1: yBack, x2: x1, y2: yBack, kind: 'fold' },
      { x1: x0, y1: yBot, x2: x1, y2: yBot, kind: 'fold' },
      { x1: x0, y1: yEnd, x2: x1, y2: yEnd, kind: 'fold' },
      { x1: x0, y1: yBot, x2: x0, y2: yEnd, kind: 'fold' },
      { x1: x1, y1: yBot, x2: x1, y2: yEnd, kind: 'fold' }
    );
  } else if (styleId === 'shipping-rsc') {
    const glueW = Math.max(22, W * 0.16);
    const flapH = W * 0.5;
    const xF = glueW;
    const xR = xF + L;
    const xB = xR + W;
    const xL = xB + L;
    const yBody = flapH;

    flapCutPaths.push(taperLeft(0, yBody + 4, glueW, H - 8, 10));
    [
      { id: 'front', name: 'Front Panel', label: 'FRONT', x: xF, w: L },
      { id: 'right', name: 'Right Panel', label: 'RIGHT', x: xR, w: W },
      { id: 'back', name: 'Back Panel', label: 'BACK', x: xB, w: L },
      { id: 'left', name: 'Left Panel', label: 'LEFT', x: xL, w: W },
    ].forEach((bd) => {
      panels.push({ id: bd.id, name: bd.name, shortLabel: bd.label, x: bd.x, y: yBody, w: bd.w, h: H, isPrintable: true, role: 'wall' });
      panels.push({ id: `top-${bd.id}`, name: `Top ${bd.label}`, shortLabel: `T-${bd.label}`, x: bd.x + 2, y: 0, w: bd.w - 4, h: flapH, isPrintable: true, role: 'flap' });
      flapCutPaths.push(`M ${bd.x + 2} ${yBody} L ${bd.x + 2} 0 L ${bd.x + bd.w - 2} 0 L ${bd.x + bd.w - 2} ${yBody}`);
      flapCutPaths.push(`M ${bd.x + 2} ${yBody + H} L ${bd.x + 2} ${yBody + H + flapH} L ${bd.x + bd.w - 2} ${yBody + H + flapH} L ${bd.x + bd.w - 2} ${yBody + H}`);
      creaseLines.push({ x1: bd.x, y1: yBody, x2: bd.x, y2: yBody + H, kind: 'fold' });
      creaseLines.push({ x1: bd.x + 2, y1: yBody, x2: bd.x + bd.w - 2, y2: yBody, kind: 'fold' });
      creaseLines.push({ x1: bd.x + 2, y1: yBody + H, x2: bd.x + bd.w - 2, y2: yBody + H, kind: 'fold' });
    });
    cutPaths.push(`M ${xL + W} ${yBody} L ${xL + W} ${yBody + H}`);
  } else if (styleId === 'bakery-window' || styleId === 'pizza-box') {
    const isBakery = styleId === 'bakery-window';
    const tuckH = Math.max(24, Math.min(H * 0.85, 44));
    const yLid = tuckH;
    const yBack = yLid + W;
    const yBot = yBack + H;
    const yFront = yBot + W;
    const winPadX = L * 0.16;
    const winPadY = W * 0.16;
    const winRect = { x: winPadX, y: yLid + winPadY, w: L - winPadX * 2, h: W - winPadY * 2 - 8 };

    panels.push({ id: 'tuck', name: 'Front Tuck Lip', shortLabel: 'TUCK LIP', x: 2, y: 0, w: L - 4, h: tuckH, svgPath: roundedTopFlap(2, 0, L - 4, tuckH, 10), isPrintable: true, role: 'tuck' });
    flapCutPaths.push(roundedTopFlap(2, 0, L - 4, tuckH, 10));
    panels.push({ id: 'lid', name: isBakery ? 'Window Lid' : 'Pizza Lid', shortLabel: 'LID (TOP)', x: 0, y: yLid, w: L, h: W, isPrintable: true, hasWindow: isBakery && windowEnabled, windowRect: isBakery && windowEnabled ? winRect : undefined, role: 'lid' });
    if (isBakery && windowEnabled) {
      windowCutPaths.push(roundedRectPath(winRect.x, winRect.y, winRect.w, winRect.h, 12));
    }
    const earW = Math.min(H * 0.82, 46);
    flapCutPaths.push(taperLeft(-earW, yLid + 2, earW, W - 4, 14));
    flapCutPaths.push(taperRight(L, yLid + 2, earW, W - 4, 14));
    panels.push({ id: 'back', name: 'Back Wall', shortLabel: 'BACK', x: 0, y: yBack, w: L, h: H, isPrintable: true, role: 'wall' });
    panels.push({ id: 'bottom', name: 'Base', shortLabel: 'BOTTOM', x: 0, y: yBot, w: L, h: W, isPrintable: true, role: 'base' });
    panels.push({ id: 'left', name: 'Left Side', shortLabel: 'LEFT', x: -H, y: yBot, w: H, h: W, isPrintable: true, role: 'wall' });
    panels.push({ id: 'right', name: 'Right Side', shortLabel: 'RIGHT', x: L, y: yBot, w: H, h: W, isPrintable: true, role: 'wall' });
    panels.push({ id: 'front', name: 'Front Wall', shortLabel: 'FRONT', x: 0, y: yFront, w: L, h: H, isPrintable: true, role: 'wall' });
    cutPaths.push(`M 0 ${yBack} L 0 ${yBot}`, `M ${L} ${yBack} L ${L} ${yBot}`, rectPath(-H, yBot, H, W), rectPath(L, yBot, H, W), `M 0 ${yFront} L 0 ${yFront + H} L ${L} ${yFront + H} L ${L} ${yFront}`);
    creaseLines.push({ x1: 2, y1: yLid, x2: L - 2, y2: yLid, kind: 'fold' }, { x1: 0, y1: yBack, x2: L, y2: yBack, kind: 'fold' }, { x1: 0, y1: yBot, x2: L, y2: yBot, kind: 'fold' }, { x1: 0, y1: yFront, x2: L, y2: yFront, kind: 'fold' }, { x1: 0, y1: yBot, x2: 0, y2: yFront, kind: 'fold' }, { x1: L, y1: yBot, x2: L, y2: yFront, kind: 'fold' });
  } else if (styleId === 'burger-box') {
    // Tapered one-piece clamshell burger box (matching Image 2 exactly!)
    const hHalf = Math.max(24, H * 0.42);
    const flare = Math.min(20, hHalf * 0.56);
    const sideW = hHalf * 0.96;
    const earW = Math.max(10, hHalf * 0.42);
    const tabH = Math.max(16, hHalf * 0.52);
    const tabW = L * 0.34;

    const yTopFront = 0;
    const yLid = hHalf;
    const yHingeUp = yLid + W;
    const yHingeMid = yHingeUp + hHalf * 0.68;
    const yBot = yHingeMid + hHalf * 0.68;
    const yBotFront = yBot + W;
    const yEnd = yBotFront + hHalf;

    // Top lid front wall (tapered wide trapezoid) + corner lock ears
    flapCutPaths.push(`M ${-flare} ${yTopFront} L ${L + flare} ${yTopFront} L ${L} ${yLid} L 0 ${yLid} Z`);
    flapCutPaths.push(`M ${-flare} ${yTopFront} L ${-flare - earW} ${yTopFront + 6} L ${-earW * 0.6} ${yLid} L 0 ${yLid} Z`);
    flapCutPaths.push(`M ${L + flare} ${yTopFront} L ${L + flare + earW} ${yTopFront + 6} L ${L + earW * 0.6} ${yLid} L ${L} ${yLid} Z`);

    // Top lid panel + wide tapered left/right wings
    panels.push({ id: 'lid', name: 'Top Lid', shortLabel: 'TOP LID', x: 0, y: yLid, w: L, h: W, isPrintable: true, role: 'lid' });
    flapCutPaths.push(`M 0 ${yLid} L ${-sideW} ${yLid - flare * 0.72} L ${-sideW} ${yHingeUp + flare * 0.72} L 0 ${yHingeUp} Z`);
    flapCutPaths.push(`M ${L} ${yLid} L ${L + sideW} ${yLid - flare * 0.72} L ${L + sideW} ${yHingeUp + flare * 0.72} L ${L} ${yHingeUp} Z`);

    // Twin hinge back walls + small side corner ears
    panels.push({ id: 'back', name: 'Rear Hinge', shortLabel: 'HINGE', x: 0, y: yHingeUp, w: L, h: yBot - yHingeUp, isPrintable: true, role: 'wall' });
    flapCutPaths.push(`M 0 ${yHingeUp} L ${-earW * 0.7} ${yHingeUp + 4} L ${-earW * 0.7} ${yHingeMid - 4} L 0 ${yHingeMid} Z`);
    flapCutPaths.push(`M ${L} ${yHingeUp} L ${L + earW * 0.7} ${yHingeUp + 4} L ${L + earW * 0.7} ${yHingeMid - 4} L ${L} ${yHingeMid} Z`);
    flapCutPaths.push(`M 0 ${yHingeMid} L ${-earW * 0.7} ${yHingeMid + 4} L ${-earW * 0.7} ${yBot - 4} L 0 ${yBot} Z`);
    flapCutPaths.push(`M ${L} ${yHingeMid} L ${L + earW * 0.7} ${yHingeMid + 4} L ${L + earW * 0.7} ${yBot - 4} L ${L} ${yBot} Z`);

    // Bottom tray base + wide tapered left/right wings
    panels.push({ id: 'bottom', name: 'Bottom Tray', shortLabel: 'BOTTOM', x: 0, y: yBot, w: L, h: W, isPrintable: true, role: 'base' });
    panels.push({ id: 'left', name: 'Left Side', shortLabel: 'LEFT', x: -sideW, y: yBot, w: sideW, h: W, isPrintable: true, role: 'wall' });
    panels.push({ id: 'right', name: 'Right Side', shortLabel: 'RIGHT', x: L, y: yBot, w: sideW, h: W, isPrintable: true, role: 'wall' });
    flapCutPaths.push(`M 0 ${yBot} L ${-sideW} ${yBot - flare * 0.72} L ${-sideW} ${yBotFront + flare * 0.72} L 0 ${yBotFront} Z`);
    flapCutPaths.push(`M ${L} ${yBot} L ${L + sideW} ${yBot - flare * 0.72} L ${L + sideW} ${yBotFront + flare * 0.72} L ${L} ${yBotFront} Z`);

    // Bottom front wall (tapered wide trapezoid) + corner lock ears + rounded center lock tongue
    panels.push({ id: 'front', name: 'Front Wall', shortLabel: 'FRONT', x: 0, y: yBotFront, w: L, h: hHalf, isPrintable: true, role: 'wall' });
    flapCutPaths.push(`M 0 ${yBotFront} L ${L} ${yBotFront} L ${L + flare} ${yEnd} L ${-flare} ${yEnd} Z`);
    flapCutPaths.push(`M 0 ${yBotFront} L ${-earW * 0.6} ${yBotFront} L ${-flare - earW} ${yEnd - 6} L ${-flare} ${yEnd} Z`);
    flapCutPaths.push(`M ${L} ${yBotFront} L ${L + earW * 0.6} ${yBotFront} L ${L + flare + earW} ${yEnd - 6} L ${L + flare} ${yEnd} Z`);
    flapCutPaths.push(roundedBottomFlap((L - tabW) / 2, yEnd, tabW, tabH, 8));

    // All crisp fold creases
    creaseLines.push(
      { x1: 0, y1: yLid, x2: L, y2: yLid, kind: 'fold' },
      { x1: 0, y1: yHingeUp, x2: L, y2: yHingeUp, kind: 'fold' },
      { x1: 0, y1: yHingeMid, x2: L, y2: yHingeMid, kind: 'fold' },
      { x1: 0, y1: yBot, x2: L, y2: yBot, kind: 'fold' },
      { x1: 0, y1: yBotFront, x2: L, y2: yBotFront, kind: 'fold' },
      { x1: (L - tabW) / 2, y1: yEnd, x2: (L + tabW) / 2, y2: yEnd, kind: 'fold' },
      { x1: 0, y1: yLid, x2: 0, y2: yHingeUp, kind: 'fold' },
      { x1: L, y1: yLid, x2: L, y2: yHingeUp, kind: 'fold' },
      { x1: 0, y1: yBot, x2: 0, y2: yBotFront, kind: 'fold' },
      { x1: L, y1: yBot, x2: L, y2: yBotFront, kind: 'fold' }
    );
  } else if (styleId === 'fry-box') {
    const xL = 0;
    const xF = W;
    const xR = xF + L;
    const xB = xR + W;
    const baseH = W * 0.85;
    panels.push({ id: 'left', name: 'Left Gusset', shortLabel: 'LEFT', x: xL, y: 12, w: W, h: H * 0.82, isPrintable: true, labelVertical: true, role: 'wall' });
    panels.push({ id: 'front', name: 'Front Scoop', shortLabel: 'FRONT', x: xF, y: H * 0.24, w: L, h: H * 0.76, isPrintable: true, role: 'wall' });
    panels.push({ id: 'right', name: 'Right Gusset', shortLabel: 'RIGHT', x: xR, y: 12, w: W, h: H * 0.82, isPrintable: true, labelVertical: true, role: 'wall' });
    panels.push({ id: 'back', name: 'Back Crest', shortLabel: 'BACK', x: xB, y: 0, w: L, h: H, isPrintable: true, role: 'wall' });
    panels.push({ id: 'bottom', name: 'Base', shortLabel: 'BASE', x: xF, y: H, w: L, h: baseH, isPrintable: false, role: 'base' });
    // Iconic curved back crest + scooped front dip
    cutPaths.push(`M ${xL} 12 L ${xF} ${H * 0.24} Q ${xF + L / 2} ${H * 0.42} ${xR} ${H * 0.24} L ${xB} 12 Q ${xB + L / 2} -14 ${xB + L} 12 L ${xB + L} ${H} L ${xF} ${H} L ${xL} ${H * 0.94} Z`);
    flapCutPaths.push(roundedBottomFlap(xF + 2, H, L - 4, baseH, 8));
    creaseLines.push({ x1: xF, y1: H * 0.24, x2: xF, y2: H, kind: 'fold' }, { x1: xR, y1: H * 0.24, x2: xR, y2: H, kind: 'fold' }, { x1: xB, y1: 12, x2: xB, y2: H, kind: 'fold' }, { x1: xF, y1: H, x2: xR, y2: H, kind: 'fold' });
  } else if (styleId === 'bag-carrier' || styleId === 'bag-takeaway') {
    const isCarrier = styleId === 'bag-carrier';
    const turnover = isCarrier ? 30 : 22;
    const glueW = 18;
    const botH = W * 0.62;
    const xF = glueW;
    const xR = xF + L;
    const xB = xR + W;
    const xL = xB + L;
    const yBody = turnover;

    flapCutPaths.push(taperLeft(0, yBody + 2, glueW, H - 4, 8));
    [
      { id: 'front', name: 'Front Face', label: 'FRONT', x: xF, w: L },
      { id: 'right', name: 'Right Gusset', label: 'RIGHT', x: xR, w: W },
      { id: 'back', name: 'Back Face', label: 'BACK', x: xB, w: L },
      { id: 'left', name: 'Left Gusset', label: 'LEFT', x: xL, w: W },
    ].forEach((bp) => {
      panels.push({ id: bp.id, name: bp.name, shortLabel: bp.label, x: bp.x, y: yBody, w: bp.w, h: H, isPrintable: true, role: 'wall' });
      creaseLines.push({ x1: bp.x, y1: 0, x2: bp.x, y2: yBody + H + botH, kind: 'fold' });
    });
    cutPaths.push(`M ${xF} 0 L ${xL + W} 0 L ${xL + W} ${yBody + H + botH} L ${xF} ${yBody + H + botH} Z`);
    creaseLines.push({ x1: xF, y1: yBody, x2: xL + W, y2: yBody, kind: 'fold' }, { x1: xF, y1: yBody + H, x2: xL + W, y2: yBody + H, kind: 'fold' });
    detailPaths.push({ d: `M ${xR + W / 2} 0 L ${xR + W / 2} ${yBody + H + botH}`, kind: 'fold' });
    detailPaths.push({ d: `M ${xL + W / 2} 0 L ${xL + W / 2} ${yBody + H + botH}`, kind: 'fold' });
    if (isCarrier) {
      // Handle eyelet circles on Front & Back top cuff
      [xF, xB].forEach((px) => {
        detailPaths.push({ d: `M ${px + L * 0.28 - 4} ${yBody + 18} a 4,4 0 1,0 8,0 a 4,4 0 1,0 -8,0`, kind: 'cut' });
        detailPaths.push({ d: `M ${px + L * 0.72 - 4} ${yBody + 18} a 4,4 0 1,0 8,0 a 4,4 0 1,0 -8,0`, kind: 'cut' });
      });
    }
    panels.push({ id: 'bottom', name: 'Bottom Gusset', shortLabel: 'BOTTOM', x: xF, y: yBody + H, w: L * 2 + W * 2, h: botH, isPrintable: false, role: 'base' });
  } else if (styleId === 'pouch-flatbottom') {
    // 5-panel Flat Bottom Coffee/Box Pouch
    const sealTop = 26;
    const xF = 0;
    const xR = xF + L;
    const xB = xR + W;
    const xL = xB + L;
    const yBody = sealTop;
    const botH = W * 0.72;

    panels.push({ id: 'front', name: 'Front Face', shortLabel: 'FRONT', x: xF, y: yBody, w: L, h: H, isPrintable: true, role: 'wall' });
    panels.push({ id: 'right', name: 'Right Gusset', shortLabel: 'RIGHT', x: xR, y: yBody, w: W, h: H, isPrintable: true, labelVertical: true, role: 'wall' });
    panels.push({ id: 'back', name: 'Back Face', shortLabel: 'BACK', x: xB, y: yBody, w: L, h: H, isPrintable: true, role: 'wall' });
    panels.push({ id: 'left', name: 'Left Gusset', shortLabel: 'LEFT', x: xL, y: yBody, w: W, h: H, isPrintable: true, labelVertical: true, role: 'wall' });
    panels.push({ id: 'bottom', name: 'Flat Bottom', shortLabel: 'BOTTOM', x: xF, y: yBody + H, w: L, h: botH, isPrintable: true, role: 'base' });

    cutPaths.push(`M 0 0 L ${xL + W} 0 L ${xL + W} ${yBody + H} L ${xF + L} ${yBody + H} L ${xF + L} ${yBody + H + botH} L ${xF} ${yBody + H + botH} Z`);
    creaseLines.push({ x1: xR, y1: 0, x2: xR, y2: yBody + H, kind: 'fold' }, { x1: xB, y1: 0, x2: xB, y2: yBody + H, kind: 'fold' }, { x1: xL, y1: 0, x2: xL, y2: yBody + H, kind: 'fold' });
    creaseLines.push({ x1: 0, y1: yBody, x2: xL + W, y2: yBody, kind: 'fold' }, { x1: 0, y1: yBody + H, x2: xL + W, y2: yBody + H, kind: 'fold' });
    detailPaths.push({ d: `M 0 ${yBody + 14} L ${xL + W} ${yBody + 14}`, kind: 'detail' });
    detailPaths.push({ d: `M ${xR + W / 2} ${yBody} L ${xR + W / 2} ${yBody + H}`, kind: 'fold' });
    detailPaths.push({ d: `M ${xL + W / 2} ${yBody} L ${xL + W / 2} ${yBody + H}`, kind: 'fold' });
  } else {
    // EXACT Pack Arrow Stand-Up Pouch / Three-Side Seal / Spout Pouch (from Screenshot 1!!)
    const isStandup = styleId === 'pouch-standup' || styleId === 'pouch-spout';
    const isSpout = styleId === 'pouch-spout';
    const gap = 10;
    const sealSide = Math.max(8, L * 0.055);
    const sealTop = isSpout ? 18 : 22;
    const zipY1 = sealTop + 14;
    const zipY2 = sealTop + 26;
    const gussetArcY = H - Math.min(W * 0.56, H * 0.24);

    // Front Panel
    panels.push({ id: 'front', name: 'Front Face', shortLabel: 'FRONT', x: 0, y: 0, w: L, h: H, isPrintable: true, labelVertical: true, role: 'wall' });
    // Back Panel (side-by-side just like Screenshot 1!)
    panels.push({ id: 'back', name: 'Back Face', shortLabel: 'BACK', x: L + gap, y: 0, w: L, h: H, isPrintable: true, labelVertical: true, role: 'wall' });

    [0, L + gap].forEach((px) => {
      cutPaths.push(rectPath(px, 0, L, H));
      // Side heat seals
      detailPaths.push({ d: `M ${px + sealSide} 0 L ${px + sealSide} ${H}`, kind: 'detail' });
      detailPaths.push({ d: `M ${px + L - sealSide} 0 L ${px + L - sealSide} ${H}`, kind: 'detail' });
      if (!isSpout) {
        // Zipper press-to-close band lines
        detailPaths.push({ d: `M ${px + sealSide} ${sealTop} L ${px + L - sealSide} ${sealTop}`, kind: 'detail' });
        detailPaths.push({ d: `M ${px + sealSide} ${zipY1} L ${px + L - sealSide} ${zipY1}`, kind: 'detail' });
        detailPaths.push({ d: `M ${px + sealSide} ${zipY2} L ${px + L - sealSide} ${zipY2}`, kind: 'detail' });
      } else {
        // Spout neck cutout hint at top center
        detailPaths.push({ d: `M ${px + L / 2 - 14} 0 L ${px + L / 2 - 14} 16 L ${px + L / 2 + 14} 16 L ${px + L / 2 + 14} 0`, kind: 'cut' });
      }
      if (isStandup) {
        // Iconic curved bottom doypack gusset arc (EXACT match to Screenshot 1!)
        detailPaths.push({
          d: `M ${px + sealSide} ${gussetArcY} Q ${px + L / 2} ${H + Math.min(W * 0.22, 16)} ${px + L - sealSide} ${gussetArcY}`,
          kind: 'detail',
        });
        detailPaths.push({ d: `M ${px} ${H - 18} L ${px + sealSide} ${H - 18}`, kind: 'detail' });
        detailPaths.push({ d: `M ${px + L - sealSide} ${H - 18} L ${px + L} ${H - 18}`, kind: 'detail' });
      } else {
        // 3-side seal bottom crimp line
        detailPaths.push({ d: `M ${px} ${H - 12} L ${px + L} ${H - 12}`, kind: 'detail' });
      }
    });
  }

  // Normalize layout coordinates with generous drafting padding
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of panels) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x + p.w);
    maxY = Math.max(maxY, p.y + p.h);
  }
  const pad = 42;
  const ox = pad - minX;
  const oy = pad - minY;
  const totalWidth = Math.max(80, maxX - minX + pad * 2);
  const totalHeight = Math.max(80, maxY - minY + pad * 2);

  return {
    styleId,
    dimensions: { length: L, width: W, height: H },
    boardThicknessMm: T,
    totalWidth,
    totalHeight,
    bleedMm,
    panels: panels.map((p) => ({
      ...p,
      x: p.x + ox,
      y: p.y + oy,
      windowRect: p.windowRect ? { ...p.windowRect, x: p.windowRect.x + ox, y: p.windowRect.y + oy } : undefined,
    })),
    cutPaths: cutPaths.map((d) => translatePath(d, ox, oy)),
    flapCutPaths: flapCutPaths.map((d) => translatePath(d, ox, oy)),
    windowCutPaths: windowCutPaths.map((d) => translatePath(d, ox, oy)),
    creaseLines: creaseLines.map((l) => ({
      ...l,
      x1: l.x1 + ox,
      y1: l.y1 + oy,
      x2: l.x2 + ox,
      y2: l.y2 + oy,
    })),
    detailPaths: detailPaths.map((c) => ({ ...c, d: translatePath(c.d, ox, oy) })),
    bleedPaths: [roundedRectPath(pad - 8, pad - 8, totalWidth - (pad - 8) * 2, totalHeight - (pad - 8) * 2, 4)],
    annotations: annotations.map((a) => ({
      ...a,
      x1: a.x1 + ox,
      y1: a.y1 + oy,
      x2: a.x2 + ox,
      y2: a.y2 + oy,
    })),
  };
}
