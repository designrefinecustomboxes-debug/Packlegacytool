import { useMemo } from 'react';
import { getBoxStyle } from '../data/catalog';
import { generateDieline } from '../engine/dielineEngine';
import type { BoxStyleId } from '../types/studio';

interface DielineThumbProps {
  styleId: BoxStyleId;
}

/** Authentic mini 2D dieline SVG thumbnail using Pack Arrow teal + terracotta stroke styling */
export function DielineThumb({ styleId }: DielineThumbProps) {
  const layout = useMemo(() => {
    const spec = getBoxStyle(styleId);
    return generateDieline(styleId, spec.defaultDimensions, 1.5, 'mm', Boolean(spec.hasWindow));
  }, [styleId]);

  const swMain = Math.max(2.2, Math.max(layout.totalWidth, layout.totalHeight) * 0.011);
  const swFold = swMain * 0.8;

  return (
    <svg
      viewBox={`0 0 ${layout.totalWidth} ${layout.totalHeight}`}
      className="h-full w-full"
      aria-hidden="true"
    >
      {/* Subtle panel fills */}
      {layout.panels.map((p) =>
        p.svgPath ? (
          <path key={p.id} d={p.svgPath} fill="#FFFFFF" />
        ) : (
          <rect key={p.id} x={p.x} y={p.y} width={p.w} height={p.h} fill="#FFFFFF" />
        )
      )}

      {/* Crease / fold lines */}
      {layout.creaseLines.map((l, i) => (
        <line
          key={`f-${i}`}
          x1={l.x1}
          y1={l.y1}
          x2={l.x2}
          y2={l.y2}
          stroke="#1F7D44"
          strokeWidth={swFold}
          strokeDasharray={`${swFold * 2.2} ${swFold * 1.6}`}
          opacity={0.75}
        />
      ))}

      {/* Detail lines (gusset arc, zipper, magnet discs) */}
      {layout.detailPaths.map((c, i) => (
        <path
          key={`d-${i}`}
          d={c.d}
          fill="none"
          stroke={c.kind === 'cut' ? '#1F7D44' : '#6F9E80'}
          strokeWidth={swFold * 0.8}
          strokeDasharray={c.kind === 'cut' ? undefined : `${swFold * 2} ${swFold * 1.5}`}
        />
      ))}

      {/* Secondary flap / ear cuts in warm terracotta (exact Pack Arrow signature!) */}
      {layout.flapCutPaths.map((d, i) => (
        <path
          key={`fc-${i}`}
          d={d}
          fill="none"
          stroke="#E06B5E"
          strokeWidth={swMain}
          strokeLinejoin="round"
        />
      ))}

      {/* Primary body cut lines in deep teal */}
      {[...layout.cutPaths, ...layout.windowCutPaths].map((d, i) => (
        <path
          key={`c-${i}`}
          d={d}
          fill="none"
          stroke="#1F7D44"
          strokeWidth={swMain}
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}
