import { jsPDF } from 'jspdf';
import { formatDim, getBoardThickness, getBoxStyle, getMaterialStock, getSurfaceFinish } from '../data/catalog';
import { iconToSvgDataUrl } from '../data/elements';
import { getEffectivePanelColor } from './textureRenderer';
import type {
  ArtworkElement,
  BarcodeElement,
  BoxDesignState,
  DielineLayout,
  FaceSide,
  ImageElement,
  ShapeElement,
  TextElement,
} from '../types/studio';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeSlug(name: string): string {
  return (name || 'packstudio-box')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function buildDielineSvgString(
  state: BoxDesignState,
  layout: DielineLayout,
  face: FaceSide = 'outside',
  includeArtwork = true
): string {
  const w = layout.totalWidth;
  const h = layout.totalHeight;
  const style = getBoxStyle(state.styleId);
  const stock = getMaterialStock(face === 'outside' ? state.outsideStockId : state.insideStockId);
  const board = getBoardThickness(state.boardThicknessId);

  const panelFills: string[] = [];
  const artworkSvg: string[] = [];

  for (const p of layout.panels) {
    if (!p.isPrintable) continue;
    const fill = getEffectivePanelColor(state, p.id, face);
    if (p.svgPath) {
      panelFills.push(`<path d="${p.svgPath}" fill="${fill}" opacity="0.96"/>`);
    } else {
      panelFills.push(`<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" fill="${fill}" opacity="0.96"/>`);
    }
    if (includeArtwork) {
      const els = state.elements.filter((e) => e.panelId === p.id && e.face === face);
      for (const el of els) {
        const cx = p.x + el.nx * p.w;
        const cy = p.y + el.ny * p.h;
        const ew = el.nw * p.w;
        const eh = el.nh * p.h;
        const transform = `translate(${cx.toFixed(2)}, ${cy.toFixed(2)}) rotate(${el.rotation})`;
        if (el.type === 'text') {
          const t = el as TextElement;
          const anchor = t.align === 'left' ? 'start' : t.align === 'right' ? 'end' : 'middle';
          const fs = Math.max(4, t.fontSize * (p.w / 110));
          const xOff = t.align === 'left' ? -ew / 2 : t.align === 'right' ? ew / 2 : 0;
          artworkSvg.push(
            `<g transform="${transform}" opacity="${t.opacity}">
              <text x="${xOff.toFixed(2)}" y="0" font-family="${escapeXml(t.fontFamily)}, sans-serif" font-size="${fs.toFixed(2)}" font-weight="${t.fontWeight}" font-style="${t.fontStyle}" fill="${t.color}" text-anchor="${anchor}" dominant-baseline="middle" letter-spacing="${(t.letterSpacing * 0.4).toFixed(2)}">${escapeXml(t.text)}</text>
            </g>`
          );
        } else if (el.type === 'image') {
          const im = el as ImageElement;
          artworkSvg.push(
            `<g transform="${transform}" opacity="${im.opacity}">
              <image href="${escapeXml(im.src)}" x="${(-ew / 2).toFixed(2)}" y="${(-eh / 2).toFixed(2)}" width="${ew.toFixed(2)}" height="${eh.toFixed(2)}" preserveAspectRatio="${im.fit === 'cover' ? 'xMidYMid slice' : 'xMidYMid meet'}"/>
            </g>`
          );
        } else if (el.type === 'icon') {
          const ic = el as { iconId: string; color: string; opacity: number };
          const d = Math.min(ew, eh);
          const url = iconToSvgDataUrl(ic.iconId, ic.color);
          artworkSvg.push(
            `<g transform="${transform}" opacity="${ic.opacity}">
              <image href="${url}" x="${(-d / 2).toFixed(2)}" y="${(-d / 2).toFixed(2)}" width="${d.toFixed(2)}" height="${d.toFixed(2)}"/>
            </g>`
          );
        } else if (el.type === 'shape') {
          const sh = el as ShapeElement;
          const fillVal = sh.shapeKind === 'border-frame' || sh.shapeKind === 'line' ? 'none' : sh.fill;
          if (sh.shapeKind === 'circle') {
            artworkSvg.push(
              `<g transform="${transform}" opacity="${sh.opacity}"><ellipse cx="0" cy="0" rx="${(ew / 2).toFixed(2)}" ry="${(eh / 2).toFixed(2)}" fill="${fillVal}" stroke="${sh.stroke}" stroke-width="${Math.max(0.4, sh.strokeWidth * 0.3)}"/></g>`
            );
          } else if (sh.shapeKind === 'line') {
            artworkSvg.push(
              `<g transform="${transform}" opacity="${sh.opacity}"><line x1="${(-ew / 2).toFixed(2)}" y1="0" x2="${(ew / 2).toFixed(2)}" y2="0" stroke="${sh.stroke}" stroke-width="${Math.max(0.5, sh.strokeWidth * 0.3)}"/></g>`
            );
          } else {
            artworkSvg.push(
              `<g transform="${transform}" opacity="${sh.opacity}"><rect x="${(-ew / 2).toFixed(2)}" y="${(-eh / 2).toFixed(2)}" width="${ew.toFixed(2)}" height="${eh.toFixed(2)}" rx="${sh.cornerRadius}" fill="${fillVal}" stroke="${sh.stroke}" stroke-width="${Math.max(0.4, sh.strokeWidth * 0.3)}"/></g>`
            );
          }
        } else if (el.type === 'barcode') {
          const bc = el as BarcodeElement;
          artworkSvg.push(
            `<g transform="${transform}" opacity="${bc.opacity}">
              <rect x="${(-ew / 2).toFixed(2)}" y="${(-eh / 2).toFixed(2)}" width="${ew.toFixed(2)}" height="${eh.toFixed(2)}" fill="${bc.backgroundColor === 'transparent' ? 'none' : bc.backgroundColor}" stroke="${bc.color}" stroke-width="0.4" stroke-dasharray="1.5 1"/>
              <text x="0" y="0" font-family="monospace" font-size="${Math.max(4, eh * 0.28).toFixed(2)}" fill="${bc.color}" text-anchor="middle" dominant-baseline="middle">${escapeXml(bc.code)}</text>
            </g>`
          );
        }
      }
    }
  }

  const labelEls = layout.panels
    .filter((p) => p.w > 22 && p.h > 14)
    .map(
      (p) =>
        `<text x="${(p.x + p.w / 2).toFixed(2)}" y="${(p.y + 8).toFixed(2)}" font-family="sans-serif" font-size="6.5" fill="#475569" text-anchor="middle" opacity="0.6">${escapeXml(p.shortLabel)}</text>`
    )
    .join('\n    ');

  const bleedEls = layout.bleedPaths
    .map((d) => `<path d="${d}" fill="none" stroke="#0284C7" stroke-width="0.6" stroke-dasharray="3 2"/>`)
    .join('\n    ');

  const flapCutEls = layout.flapCutPaths
    .map((d) => `<path d="${d}" fill="none" stroke="#C8824D" stroke-width="0.8"/>`)
    .join('\n    ');

  const detailEls = layout.detailPaths
    .map(
      (c) =>
        `<path d="${c.d}" fill="none" stroke="${c.kind === 'cut' ? '#1B5E59' : '#64748B'}" stroke-width="0.65"${c.kind === 'cut' ? '' : ' stroke-dasharray="3 2"'}/>`
    )
    .join('\n    ');

  const cutEls = [...layout.cutPaths, ...layout.windowCutPaths]
    .map((d) => `<path d="${d}" fill="none" stroke="#1B5E59" stroke-width="0.95"/>`)
    .join('\n    ');

  const creaseEls = layout.creaseLines
    .map(
      (l) =>
        `<line x1="${l.x1.toFixed(2)}" y1="${l.y1.toFixed(2)}" x2="${l.x2.toFixed(2)}" y2="${l.y2.toFixed(2)}" stroke="#64748B" stroke-width="0.7" stroke-dasharray="3 2"/>`
    )
    .join('\n    ');

  const footerY = h + 28;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h + 44}" width="${w}mm" height="${h + 44}mm">
  <title>${escapeXml(state.name)} — Print Dieline (${face})</title>
  <desc>Generated by PackStudio · ${escapeXml(style.name)} · ${formatDim(state.dimensions.length, state.unit)} x ${formatDim(state.dimensions.width, state.unit)} x ${formatDim(state.dimensions.height, state.unit)} · ${escapeXml(stock.name)} · ${escapeXml(board.name)}</desc>
  <g id="panel-backgrounds">
    ${panelFills.join('\n    ')}
  </g>
  <g id="artwork">
    ${artworkSvg.join('\n    ')}
  </g>
  <g id="bleed-line">
    ${bleedEls}
  </g>
  <g id="crease-lines">
    ${creaseEls}
  </g>
  <g id="detail-lines">
    ${detailEls}
  </g>
  <g id="flap-cut-lines">
    ${flapCutEls}
  </g>
  <g id="cut-lines">
    ${cutEls}
  </g>
  <g id="panel-labels">
    ${labelEls}
  </g>
  <g id="title-block" font-family="sans-serif" font-size="8" fill="#0F172A">
    <text x="16" y="${footerY}" font-weight="700">${escapeXml(state.name)} — ${escapeXml(style.name)} (${face.toUpperCase()})</text>
    <text x="16" y="${footerY + 11}" font-size="6.5" fill="#475569">Dimensions: ${formatDim(state.dimensions.length, state.unit)} × ${formatDim(state.dimensions.width, state.unit)} × ${formatDim(state.dimensions.height, state.unit)} · Board: ${escapeXml(board.name)} · Stock: ${escapeXml(stock.name)} · Teal = Cut · Copper = Flap Cut · Dashed = Fold · Blue = Bleed (${layout.bleedMm}mm)</text>
  </g>
</svg>`;
}

export function exportDielineSvg(state: BoxDesignState, layout: DielineLayout, face: FaceSide) {
  const svg = buildDielineSvgString(state, layout, face, true);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  downloadBlob(blob, `${safeSlug(state.name)}-${face}-dieline.svg`);
}

export function exportDielinePdf(state: BoxDesignState, layout: DielineLayout, face: FaceSide) {
  const isLandscape = layout.totalWidth >= layout.totalHeight;
  const pdf = new jsPDF({
    orientation: isLandscape ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a3',
  });

  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 16;
  const headerH = 22;
  const footerH = 18;
  const availW = pageW - margin * 2;
  const availH = pageH - margin * 2 - headerH - footerH;
  const scale = Math.min(availW / layout.totalWidth, availH / layout.totalHeight);
  const offsetX = margin + (availW - layout.totalWidth * scale) / 2;
  const offsetY = margin + headerH + (availH - layout.totalHeight * scale) / 2;

  const style = getBoxStyle(state.styleId);
  const stock = getMaterialStock(face === 'outside' ? state.outsideStockId : state.insideStockId);
  const finish = getSurfaceFinish(state.surfaceFinishId);
  const board = getBoardThickness(state.boardThicknessId);

  // Header
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(14);
  pdf.setTextColor(15, 23, 42);
  pdf.text(state.name, margin, margin + 6);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.setTextColor(71, 85, 105);
  pdf.text(
    `${style.name}  |  ${face.toUpperCase()} VIEW  |  ${formatDim(state.dimensions.length, state.unit)} × ${formatDim(state.dimensions.width, state.unit)} × ${formatDim(state.dimensions.height, state.unit)}  |  Scale ${(scale * 100).toFixed(0)}%`,
    margin,
    margin + 12.5
  );

  // Draw panel fills
  for (const p of layout.panels) {
    if (!p.isPrintable) continue;
    const hex = getEffectivePanelColor(state, p.id, face);
    const r = parseInt(hex.slice(1, 3), 16) || 235;
    const g = parseInt(hex.slice(3, 5), 16) || 235;
    const b = parseInt(hex.slice(5, 7), 16) || 235;
    pdf.setFillColor(r, g, b);
    pdf.rect(offsetX + p.x * scale, offsetY + p.y * scale, p.w * scale, p.h * scale, 'F');
    if (p.w * scale > 18 && p.h * scale > 10) {
      pdf.setFontSize(7);
      pdf.setTextColor(100, 116, 139);
      pdf.text(p.shortLabel, offsetX + (p.x + p.w / 2) * scale, offsetY + (p.y + p.h / 2) * scale, {
        align: 'center',
      });
    }
  }

  // Draw Bleed Line (Cyan dashed)
  pdf.setDrawColor(2, 132, 199);
  pdf.setLineWidth(0.25);
  pdf.setLineDashPattern([2, 1.5], 0);
  pdf.rect(
    offsetX + 46 * scale,
    offsetY + 46 * scale,
    (layout.totalWidth - 92) * scale,
    (layout.totalHeight - 92) * scale
  );

  // Draw Crease Lines (Emerald dashed)
  pdf.setDrawColor(5, 150, 105);
  pdf.setLineWidth(0.32);
  pdf.setLineDashPattern([2.5, 1.8], 0);
  for (const l of layout.creaseLines) {
    pdf.line(
      offsetX + l.x1 * scale,
      offsetY + l.y1 * scale,
      offsetX + l.x2 * scale,
      offsetY + l.y2 * scale
    );
  }

  // Path helper for SVG path strings (supports M, L, H, V, Q, C, A, Z)
  const strokePath = (d: string) => {
    const tokens = d.match(/[MLHVQCAZ]|-?\d*\.?\d+(?:e[-+]?\d+)?/gi);
    if (!tokens) return;
    let i = 0;
    let cx = 0;
    let cy = 0;
    let sx = 0;
    let sy = 0;
    while (i < tokens.length) {
      const t = tokens[i];
      if (t === 'M') {
        cx = offsetX + parseFloat(tokens[i + 1]) * scale;
        cy = offsetY + parseFloat(tokens[i + 2]) * scale;
        sx = cx;
        sy = cy;
        i += 3;
      } else if (t === 'L') {
        const nx = offsetX + parseFloat(tokens[i + 1]) * scale;
        const ny = offsetY + parseFloat(tokens[i + 2]) * scale;
        pdf.line(cx, cy, nx, ny);
        cx = nx;
        cy = ny;
        i += 3;
      } else if (t === 'H') {
        const nx = offsetX + parseFloat(tokens[i + 1]) * scale;
        pdf.line(cx, cy, nx, cy);
        cx = nx;
        i += 2;
      } else if (t === 'V') {
        const ny = offsetY + parseFloat(tokens[i + 1]) * scale;
        pdf.line(cx, cy, cx, ny);
        cy = ny;
        i += 2;
      } else if (t === 'Q') {
        const cpx = offsetX + parseFloat(tokens[i + 1]) * scale;
        const cpy = offsetY + parseFloat(tokens[i + 2]) * scale;
        const nx = offsetX + parseFloat(tokens[i + 3]) * scale;
        const ny = offsetY + parseFloat(tokens[i + 4]) * scale;
        const steps = 8;
        let px = cx;
        let py = cy;
        for (let s = 1; s <= steps; s++) {
          const u = s / steps;
          const mu = 1 - u;
          const bx = mu * mu * cx + 2 * mu * u * cpx + u * u * nx;
          const by = mu * mu * cy + 2 * mu * u * cpy + u * u * ny;
          pdf.line(px, py, bx, by);
          px = bx;
          py = by;
        }
        cx = nx;
        cy = ny;
        i += 5;
      } else if (t === 'C') {
        const x1 = offsetX + parseFloat(tokens[i + 1]) * scale;
        const y1 = offsetY + parseFloat(tokens[i + 2]) * scale;
        const x2 = offsetX + parseFloat(tokens[i + 3]) * scale;
        const y2 = offsetY + parseFloat(tokens[i + 4]) * scale;
        const nx = offsetX + parseFloat(tokens[i + 5]) * scale;
        const ny = offsetY + parseFloat(tokens[i + 6]) * scale;
        const steps = 10;
        let px = cx;
        let py = cy;
        for (let s = 1; s <= steps; s++) {
          const u = s / steps;
          const mu = 1 - u;
          const bx = mu * mu * mu * cx + 3 * mu * mu * u * x1 + 3 * mu * u * u * x2 + u * u * u * nx;
          const by = mu * mu * mu * cy + 3 * mu * mu * u * y1 + 3 * mu * u * u * y2 + u * u * u * ny;
          pdf.line(px, py, bx, by);
          px = bx;
          py = by;
        }
        cx = nx;
        cy = ny;
        i += 7;
      } else if (t === 'A') {
        const nx = offsetX + parseFloat(tokens[i + 6]) * scale;
        const ny = offsetY + parseFloat(tokens[i + 7]) * scale;
        pdf.line(cx, cy, nx, ny);
        cx = nx;
        cy = ny;
        i += 8;
      } else if (t === 'Z' || t === 'z') {
        pdf.line(cx, cy, sx, sy);
        cx = sx;
        cy = sy;
        i += 1;
      } else {
        i += 1;
      }
    }
  };

  // Draw Detail Lines (Zipper, gusset arc, magnet discs)
  for (const c of layout.detailPaths) {
    if (c.kind === 'cut') {
      pdf.setDrawColor(27, 94, 89);
      pdf.setLineWidth(0.32);
      pdf.setLineDashPattern([], 0);
    } else {
      pdf.setDrawColor(100, 116, 139);
      pdf.setLineWidth(0.24);
      pdf.setLineDashPattern([2, 1.5], 0);
    }
    strokePath(c.d);
  }

  // Draw Secondary Flap Cut Lines (Terracotta)
  pdf.setDrawColor(200, 130, 77);
  pdf.setLineWidth(0.38);
  pdf.setLineDashPattern([], 0);
  for (const p of layout.flapCutPaths) strokePath(p);

  // Draw Primary Cut Lines (Deep Teal)
  pdf.setDrawColor(27, 94, 89);
  pdf.setLineWidth(0.45);
  pdf.setLineDashPattern([], 0);
  for (const p of layout.cutPaths) strokePath(p);
  for (const p of layout.windowCutPaths) strokePath(p);

  // Footer Legend
  const fy = pageH - margin - 6;
  pdf.setDrawColor(226, 232, 240);
  pdf.setLineWidth(0.25);
  pdf.line(margin, fy - 7, pageW - margin, fy - 7);

  pdf.setFontSize(8);
  pdf.setTextColor(51, 65, 85);
  pdf.text(`Stock: ${stock.name}   ·   Board: ${board.name}   ·   Finish: ${finish.name}`, margin, fy);
  pdf.setTextColor(27, 94, 89);
  pdf.text('— Cut Line', pageW - margin - 92, fy);
  pdf.setTextColor(200, 130, 77);
  pdf.text('— Flap Cut', pageW - margin - 68, fy);
  pdf.setTextColor(100, 116, 139);
  pdf.text('- - Fold', pageW - margin - 45, fy);
  pdf.setTextColor(2, 132, 199);
  pdf.text('- - Bleed (3mm)', pageW - margin - 24, fy);

  pdf.save(`${safeSlug(state.name)}-${face}-dieline.pdf`);
}

export async function exportArtworkPng(
  state: BoxDesignState,
  layout: DielineLayout,
  face: FaceSide
): Promise<void> {
  const svgStr = buildDielineSvgString(state, layout, face, true);
  const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    const maxW = 2400;
    const ratio = img.width / Math.max(1, img.height);
    const cw = maxW;
    const ch = Math.round(maxW / ratio);
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, cw, ch);
    ctx.drawImage(img, 0, 0, cw, ch);
    const pngBlob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'));
    if (pngBlob) downloadBlob(pngBlob, `${safeSlug(state.name)}-${face}-sheet.png`);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function exportDataUrlPng(dataUrl: string, filename: string) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function formatElementDefaultLabel(el: ArtworkElement): string {
  if (el.label) return el.label;
  if (el.type === 'text') return (el as TextElement).text.slice(0, 18) || 'Text';
  if (el.type === 'image') return 'Uploaded Image';
  if (el.type === 'icon') return 'Symbol';
  if (el.type === 'barcode') return (el as BarcodeElement).kind === 'qr' ? 'QR Code' : 'Barcode';
  return 'Shape';
}
