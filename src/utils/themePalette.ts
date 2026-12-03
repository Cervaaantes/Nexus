import type { StylePreset, ThemeMode } from '../types/pos';

export interface StyleOptionMeta {
  id: Exclude<StylePreset, 'custom'>;
  name: string;
  desc: string;
  swatch: string;
  secondarySwatch: string;
}

export const STYLE_OPTIONS: StyleOptionMeta[] = [
  {
    id: 'nexus',
    name: 'Nexus Índigo',
    desc: 'Clásico eléctrico y cian',
    swatch: '#6366f1',
    secondarySwatch: '#22d3ee',
  },
  {
    id: 'zafiro',
    name: 'Zafiro Real',
    desc: 'Azul ejecutivo de alta precisión',
    swatch: '#2563eb',
    secondarySwatch: '#38bdf8',
  },
  {
    id: 'esmeralda',
    name: 'Esmeralda Pro',
    desc: 'Fresco y limpio de alto contraste',
    swatch: '#10b981',
    secondarySwatch: '#14b8a6',
  },
  {
    id: 'turquesa',
    name: 'Turquesa Bar',
    desc: 'Aqua moderno de barra',
    swatch: '#06b6d4',
    secondarySwatch: '#2dd4bf',
  },
  {
    id: 'ambar',
    name: 'Ámbar Lounge',
    desc: 'Dorado cálido nocturno',
    swatch: '#f59e0b',
    secondarySwatch: '#fb923c',
  },
  {
    id: 'rubi',
    name: 'Rubí Carmesí',
    desc: 'Elegante acento carmesí',
    swatch: '#f43f5e',
    secondarySwatch: '#f472b6',
  },
  {
    id: 'amatista',
    name: 'Amatista Luxe',
    desc: 'Violeta profundo sofisticado',
    swatch: '#8b5cf6',
    secondarySwatch: '#e879f9',
  },
  {
    id: 'vice6',
    name: 'Vice VI Lila',
    desc: 'Lila atardecer, rosa neón y cielo',
    swatch: '#a855f7',
    secondarySwatch: '#f472b6',
  },
  {
    id: 'ferxxo',
    name: 'Ferxxo Neon',
    desc: 'Verde ácido eléctrico y obsidiana',
    swatch: '#22c55e',
    secondarySwatch: '#a3e635',
  },
  {
    id: 'grafito',
    name: 'Ónix Ejecutivo',
    desc: 'Monocromático minimalista',
    swatch: '#1e293b',
    secondarySwatch: '#94a3b8',
  },
];

export const VALID_STYLE_PRESETS: ReadonlySet<StylePreset> = new Set<StylePreset>([
  'nexus',
  'ferxxo',
  'vice6',
  'esmeralda',
  'ambar',
  'rubi',
  'zafiro',
  'amatista',
  'turquesa',
  'grafito',
  'custom',
]);

export interface LogoPalette {
  c1: string;
  c2: string;
  c3: string;
  c4: string;
  accent: string;
}

const PRESET_LOGO_PALETTES: Record<
  Exclude<StylePreset, 'custom'>,
  { dark: LogoPalette; light: LogoPalette }
> = {
  nexus: {
    dark: { c1: '#818cf8', c2: '#22d3ee', c3: '#34d399', c4: '#f472b6', accent: '#fbbf24' },
    light: { c1: '#4338ca', c2: '#0e7490', c3: '#047857', c4: '#be123c', accent: '#b45309' },
  },
  zafiro: {
    dark: { c1: '#60a5fa', c2: '#38bdf8', c3: '#818cf8', c4: '#22d3ee', accent: '#93c5fd' },
    light: { c1: '#1d4ed8', c2: '#0369a1', c3: '#4338ca', c4: '#0e7490', accent: '#2563eb' },
  },
  esmeralda: {
    dark: { c1: '#34d399', c2: '#2dd4bf', c3: '#6ee7b7', c4: '#10b981', accent: '#a7f3d0' },
    light: { c1: '#047857', c2: '#0f766e', c3: '#059669', c4: '#15803d', accent: '#065f46' },
  },
  turquesa: {
    dark: { c1: '#22d3ee', c2: '#2dd4bf', c3: '#38bdf8', c4: '#67e8f9', accent: '#5eead4' },
    light: { c1: '#0e7490', c2: '#0f766e', c3: '#0369a1', c4: '#0891b2', accent: '#155e75' },
  },
  ambar: {
    dark: { c1: '#fbbf24', c2: '#f59e0b', c3: '#fb923c', c4: '#fde68a', accent: '#fcd34d' },
    light: { c1: '#b45309', c2: '#d97706', c3: '#9a3412', c4: '#92400e', accent: '#78350f' },
  },
  rubi: {
    dark: { c1: '#fb7185', c2: '#f43f5e', c3: '#f472b6', c4: '#fda4af', accent: '#fb7185' },
    light: { c1: '#be123c', c2: '#e11d48', c3: '#9f1239', c4: '#db2777', accent: '#881337' },
  },
  amatista: {
    dark: { c1: '#a78bfa', c2: '#c084fc', c3: '#e879f9', c4: '#ddd6fe', accent: '#c4b5fd' },
    light: { c1: '#6d28d9', c2: '#7e22ce', c3: '#a21caf', c4: '#4f46e5', accent: '#5b21b6' },
  },
  vice6: {
    dark: { c1: '#c084fc', c2: '#f472b6', c3: '#38bdf8', c4: '#f0abfc', accent: '#fda4af' },
    light: { c1: '#7e22ce', c2: '#db2777', c3: '#0284c7', c4: '#a21caf', accent: '#be185d' },
  },
  ferxxo: {
    dark: { c1: '#4ade80', c2: '#a3e635', c3: '#22c55e', c4: '#bbf7d0', accent: '#bef264' },
    light: { c1: '#15803d', c2: '#65a30d', c3: '#16a34a', c4: '#166534', accent: '#4d7c0f' },
  },
  grafito: {
    dark: { c1: '#f1f5f9', c2: '#94a3b8', c3: '#cbd5e1', c4: '#e2e8f0', accent: '#ffffff' },
    light: { c1: '#0f172a', c2: '#334155', c3: '#1e293b', c4: '#475569', accent: '#020617' },
  },
};

function normalizeHex(hex: string): string {
  const clean = hex.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(clean)) return clean.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(clean)) {
    const [, r, g, b] = clean;
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return '#2563eb';
}

function hexToRgb(hex: string): [number, number, number] {
  const n = normalizeHex(hex).slice(1);
  return [
    parseInt(n.slice(0, 2), 16),
    parseInt(n.slice(2, 4), 16),
    parseInt(n.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)].map((c) => c.toString(16).padStart(2, '0')).join('')
  );
}

function mixRgb(
  base: [number, number, number],
  target: [number, number, number],
  ratio: number
): string {
  return rgbToHex(
    base[0] + (target[0] - base[0]) * ratio,
    base[1] + (target[1] - base[1]) * ratio,
    base[2] + (target[2] - base[2]) * ratio
  );
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }
  return [h * 360, s * 100, l * 100];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hn = (((h % 360) + 360) % 360) / 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;
  if (sn === 0) {
    const v = ln * 255;
    return [v, v, v];
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;
  return [
    hue2rgb(p, q, hn + 1 / 3) * 255,
    hue2rgb(p, q, hn) * 255,
    hue2rgb(p, q, hn - 1 / 3) * 255,
  ];
}

function shiftColorHex(hex: string, hueDelta: number, lightnessOverride?: number): string {
  const [r, g, b] = hexToRgb(hex);
  const [h, s, l] = rgbToHsl(r, g, b);
  const [nr, ng, nb] = hslToRgb(h + hueDelta, Math.min(92, Math.max(s, 35)), lightnessOverride ?? l);
  return rgbToHex(nr, ng, nb);
}

export function getLogoPalette(
  preset: StylePreset,
  themeMode: ThemeMode,
  customHex = '#2563eb'
): LogoPalette {
  if (preset !== 'custom') {
    return PRESET_LOGO_PALETTES[preset][themeMode];
  }
  const safeHex = normalizeHex(customHex);
  const rgb = hexToRgb(safeHex);
  const [, , lum] = rgbToHsl(...rgb);
  if (themeMode === 'dark') {
    const lifted = lum < 52 ? mixRgb(rgb, [255, 255, 255], 0.34) : safeHex;
    return {
      c1: lifted,
      c2: shiftColorHex(lifted, 28, 66),
      c3: shiftColorHex(lifted, -26, 68),
      c4: mixRgb(hexToRgb(lifted), [255, 255, 255], 0.25),
      accent: shiftColorHex(lifted, 44, 72),
    };
  }
  const deepened = lum > 44 ? mixRgb(rgb, [10, 15, 28], 0.32) : safeHex;
  return {
    c1: deepened,
    c2: shiftColorHex(deepened, 26, 34),
    c3: shiftColorHex(deepened, -24, 36),
    c4: mixRgb(hexToRgb(deepened), [10, 15, 28], 0.16),
    accent: shiftColorHex(deepened, 42, 32),
  };
}

export const CUSTOM_VAR_KEYS = [
  '--color-indigo-200',
  '--color-indigo-300',
  '--color-indigo-400',
  '--color-indigo-500',
  '--color-indigo-600',
  '--color-indigo-950',
  '--shell-glow-a',
  '--shell-glow-b',
  '--halo-a',
  '--halo-b',
  '--halo-c',
  '--accent-ring',
  '--custom-btn-bg',
  '--custom-btn-hover',
  '--custom-btn-shadow',
] as const;

export function buildCustomThemeVars(
  customHex: string,
  themeMode: ThemeMode
): Record<(typeof CUSTOM_VAR_KEYS)[number], string> {
  const safeHex = normalizeHex(customHex);
  const rgb = hexToRgb(safeHex);
  const [, , lum] = rgbToHsl(...rgb);
  const darkInk: [number, number, number] = [8, 12, 24];
  const white: [number, number, number] = [255, 255, 255];

  // Ensure solid button (-600) has strong contrast for white text
  const btnTop = lum > 58 ? mixRgb(rgb, darkInk, 0.22) : safeHex;
  const btnBottom = mixRgb(hexToRgb(btnTop), darkInk, 0.24);
  const btnHoverTop = mixRgb(hexToRgb(btnTop), white, 0.16);
  const [br, bg, bb] = hexToRgb(btnTop);

  const compA = shiftColorHex(safeHex, 28, themeMode === 'dark' ? 64 : 40);
  const compB = shiftColorHex(safeHex, -26, themeMode === 'dark' ? 66 : 42);
  const [ar, ag, ab] = hexToRgb(compA);
  const [cr, cg, cb] = hexToRgb(compB);

  if (themeMode === 'dark') {
    const c300 = mixRgb(rgb, white, 0.44);
    const c400 = mixRgb(rgb, white, 0.26);
    const c500 = lum < 45 ? mixRgb(rgb, white, 0.16) : safeHex;
    const c950 = mixRgb(rgb, [4, 7, 16], 0.84);
    return {
      '--color-indigo-200': mixRgb(rgb, white, 0.62),
      '--color-indigo-300': c300,
      '--color-indigo-400': c400,
      '--color-indigo-500': c500,
      '--color-indigo-600': btnTop,
      '--color-indigo-950': c950,
      '--shell-glow-a': `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.14)`,
      '--shell-glow-b': `rgba(${ar}, ${ag}, ${ab}, 0.08)`,
      '--halo-a': `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.78)`,
      '--halo-b': `rgba(${ar}, ${ag}, ${ab}, 0.68)`,
      '--halo-c': `rgba(${cr}, ${cg}, ${cb}, 0.74)`,
      '--accent-ring': `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.68)`,
      '--custom-btn-bg': `linear-gradient(180deg, ${btnTop} 0%, ${btnBottom} 100%)`,
      '--custom-btn-hover': `linear-gradient(180deg, ${btnHoverTop} 0%, ${btnTop} 100%)`,
      '--custom-btn-shadow': `inset 0 1px 0 rgba(255, 255, 255, 0.22), 0 8px 20px -6px rgba(${br}, ${bg}, ${bb}, 0.48)`,
    };
  }

  // Light Mode ("Platino & Porcelana")
  const c200 = mixRgb(rgb, darkInk, 0.56);
  const c300 = mixRgb(rgb, darkInk, 0.42);
  const c400 = mixRgb(rgb, darkInk, 0.28);
  const c500 = lum > 62 ? mixRgb(rgb, darkInk, 0.15) : safeHex;
  const c950 = mixRgb(rgb, white, 0.91);
  return {
    '--color-indigo-200': c200,
    '--color-indigo-300': c300,
    '--color-indigo-400': c400,
    '--color-indigo-500': c500,
    '--color-indigo-600': btnTop,
    '--color-indigo-950': c950,
    '--shell-glow-a': `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.05)`,
    '--shell-glow-b': `rgba(${ar}, ${ag}, ${ab}, 0.035)`,
    '--halo-a': `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.48)`,
    '--halo-b': `rgba(${ar}, ${ag}, ${ab}, 0.4)`,
    '--halo-c': `rgba(${cr}, ${cg}, ${cb}, 0.44)`,
    '--accent-ring': `rgba(${br}, ${bg}, ${bb}, 0.55)`,
    '--custom-btn-bg': `linear-gradient(180deg, ${btnTop} 0%, ${btnBottom} 100%)`,
    '--custom-btn-hover': `linear-gradient(180deg, ${btnHoverTop} 0%, ${btnTop} 100%)`,
    '--custom-btn-shadow': `inset 0 1px 0 rgba(255, 255, 255, 0.28), 0 6px 16px -6px rgba(${br}, ${bg}, ${bb}, 0.36)`,
  };
}
