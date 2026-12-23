export interface VectorIconDef {
  id: string;
  name: string;
  category: 'eco' | 'shipping' | 'brand';
  viewBox: string;
  /** Inner SVG markup using currentColor */
  body: string;
}

export const PACKAGING_ICONS: VectorIconDef[] = [
  {
    id: 'recycle',
    name: 'Recyclable',
    category: 'eco',
    viewBox: '0 0 64 64',
    body: `<g fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M24 14l8-10 8 10"/>
      <path d="M32 6l12 20"/>
      <path d="M46 38l8 12-14 2"/>
      <path d="M52 50H24"/>
      <path d="M16 46L8 34l10-10"/>
      <path d="M10 34l10-16"/>
    </g>`,
  },
  {
    id: 'fsc-tree',
    name: 'FSC Forest',
    category: 'eco',
    viewBox: '0 0 64 64',
    body: `<g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
      <path d="M32 8L18 28h8l-8 14h28l-8-14h8L32 8z"/>
      <line x1="32" y1="42" x2="32" y2="54"/>
      <line x1="22" y1="54" x2="42" y2="54"/>
    </g>`,
  },
  {
    id: 'leaf-eco',
    name: 'Botanical Leaf',
    category: 'eco',
    viewBox: '0 0 64 64',
    body: `<g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
      <path d="M14 50C14 26 28 12 52 12c0 24-14 38-38 38z"/>
      <path d="M14 50c12-12 22-22 32-30"/>
      <path d="M28 36c6 0 11-2 15-6"/>
    </g>`,
  },
  {
    id: 'fragile',
    name: 'Fragile Glass',
    category: 'shipping',
    viewBox: '0 0 64 64',
    body: `<g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
      <path d="M18 10h28v14c0 10-6 16-14 16s-14-6-14-16V10z"/>
      <path d="M32 10l-4 9 6 4-3 7"/>
      <line x1="32" y1="40" x2="32" y2="54"/>
      <line x1="20" y1="54" x2="44" y2="54"/>
    </g>`,
  },
  {
    id: 'this-side-up',
    name: 'This Side Up',
    category: 'shipping',
    viewBox: '0 0 64 64',
    body: `<g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
      <path d="M22 44V14"/>
      <path d="M14 22l8-10 8 10"/>
      <path d="M42 44V14"/>
      <path d="M34 22l8-10 8 10"/>
      <line x1="12" y1="52" x2="52" y2="52" stroke-width="3.5"/>
    </g>`,
  },
  {
    id: 'keep-dry',
    name: 'Keep Dry',
    category: 'shipping',
    viewBox: '0 0 64 64',
    body: `<g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
      <path d="M12 34c0-11 9-20 20-20s20 9 20 20H12z"/>
      <path d="M32 14v-4"/>
      <path d="M32 34v14c0 4-3 6-6 6s-6-2-6-5"/>
      <circle cx="22" cy="12" r="1.5" fill="currentColor"/>
      <circle cx="44" cy="10" r="1.5" fill="currentColor"/>
      <circle cx="52" cy="18" r="1.5" fill="currentColor"/>
    </g>`,
  },
  {
    id: 'brand-crest',
    name: 'Emblem Crest',
    category: 'brand',
    viewBox: '0 0 64 64',
    body: `<g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="32" cy="32" r="24"/>
      <circle cx="32" cy="32" r="18" stroke-dasharray="3 3"/>
      <path d="M32 16l4.2 10.2L47 27l-8.2 7.2L41.4 45 32 39.2 22.6 45l2.6-10.8L17 27l10.8-.8L32 16z"/>
    </g>`,
  },
  {
    id: 'diamond-mark',
    name: 'Atelier Diamond',
    category: 'brand',
    viewBox: '0 0 64 64',
    body: `<g fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">
      <polygon points="32,8 56,32 32,56 8,32"/>
      <polygon points="32,18 46,32 32,46 18,32"/>
      <circle cx="32" cy="32" r="4" fill="currentColor"/>
    </g>`,
  },
  {
    id: 'sunburst',
    name: 'Radiant Star',
    category: 'brand',
    viewBox: '0 0 64 64',
    body: `<g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round">
      <circle cx="32" cy="32" r="7" fill="currentColor"/>
      <line x1="32" y1="6" x2="32" y2="18"/>
      <line x1="32" y1="46" x2="32" y2="58"/>
      <line x1="6" y1="32" x2="18" y2="32"/>
      <line x1="46" y1="32" x2="58" y2="32"/>
      <line x1="13" y1="13" x2="22" y2="22"/>
      <line x1="42" y1="42" x2="51" y2="51"/>
      <line x1="51" y1="13" x2="42" y2="22"/>
      <line x1="22" y1="42" x2="13" y2="51"/>
    </g>`,
  },
  {
    id: 'arch-minimal',
    name: 'Minimal Arch',
    category: 'brand',
    viewBox: '0 0 64 64',
    body: `<g fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M16 52V28a16 16 0 0132 0v24"/>
      <path d="M24 52V30a8 8 0 0116 0v22"/>
      <line x1="10" y1="52" x2="54" y2="52"/>
    </g>`,
  },
  {
    id: 'crown-lux',
    name: 'Crown Mark',
    category: 'brand',
    viewBox: '0 0 64 64',
    body: `<g fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M10 46L14 20l12 12 6-16 6 16 12-12 4 26H10z"/>
      <line x1="10" y1="52" x2="54" y2="52"/>
    </g>`,
  },
  {
    id: 'heart-care',
    name: 'Crafted with Care',
    category: 'eco',
    viewBox: '0 0 64 64',
    body: `<g fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M32 52S12 39 12 24a11 11 0 0120-6 11 11 0 0120 6c0 15-20 28-20 28z"/>
    </g>`,
  },
];

export function getPackagingIcon(id: string): VectorIconDef {
  return PACKAGING_ICONS.find((i) => i.id === id) || PACKAGING_ICONS[0];
}

export function iconToSvgDataUrl(iconId: string, color: string): string {
  const icon = getPackagingIcon(iconId);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${icon.viewBox}" width="256" height="256" style="color:${color}">${icon.body}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
