/**
 * Temas de la app. Cada uno define los colores de la interfaz, el aspecto de los dados de 6 caras, el
 * acabado del resto (dados de rol, moneda, sí/no y ruleta) y el fondo. El color de cada dado de rol, del
 * sí/no, de cada sector y de cada juego se conserva en todos los temas: es lo que los distingue.
 */

export type ThemeId = 'felt' | 'glass';
export const THEME_IDS: readonly ThemeId[] = ['felt', 'glass'];
export const DEFAULT_THEME: ThemeId = 'felt';

type Pair = [string, string];
type Triple = [string, string, string];

export type Palette = {
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  text: string;
  textMuted: string;
  /** Títulos pequeños, bordes de lo elegido y puntos de progreso. */
  accent: string;
  accentDark: string;
  /** Texto sobre un relleno de `accent`. */
  onAccent: string;
  /** Fondo de una tarjeta o casilla elegida. */
  accentSoft: string;
  card: string;
  cardBorder: string;
  /** Fondo de hojas y diálogos (opaco). */
  sheet: string;
  /** Botón principal: degradado, texto y filo; y cómo se ve rodando o desactivado. */
  cta: Pair;
  ctaText: string;
  ctaBorder: string;
  ctaBorderWidth: number;
  ctaBusy: Pair;
  ctaOff: Pair;
};

/** Aspecto del dado de 6 caras (cubo 3D y ficha plana). */
export type DieSkin = {
  /** Degradado de la cara, de la esquina iluminada a la opuesta. */
  face: Pair;
  /** Cara interior que tapa los huecos de las esquinas redondeadas (cubo 3D). */
  core: string;
  /** Color con el que se oscurecen las caras en sombra. */
  shade: string;
  /** Filo claro hacia dentro y contorno exterior. */
  rim: string;
  outline: string;
  /** Puntos: brillo, color y borde. `pipOne` es el del 1. */
  pip: Triple;
  pipOne: Triple;
  /** Cerco oscuro bajo cada punto, para que resalte sobre una cara brillante. */
  pipHalo: string | null;
  /** Luz y sombra sobre la ficha plana, de arriba abajo. */
  sheen: Triple;
  /** Franja de reflejo que cruza la cara. */
  gloss: string | null;
  /** Luz que deja el dado en la mesa. */
  glow: string | null;
  /** Opacidad del reflejo del dado en la mesa (0 = sin reflejo). */
  reflection: number;
};

export type Theme = {
  id: ThemeId;
  /** Marcado para una futura compra "Pro"; hoy todos están desbloqueados. */
  pro: boolean;
  palette: Palette;
  die: DieSkin;
  /** Acabado del resto (dados de rol, moneda, sí/no y ruleta): `glass` los vuelve de vidrio teñido. */
  finish: 'solid' | 'glass';
  /** Colores de la moneda, caras y canto (`null` = la dorada). */
  coin: { face: Pair; rim: Pair } | null;
  background: {
    /** Degradado vertical. */
    colors: readonly [string, string, ...string[]];
    /**
     * Una posición por color. Es obligatorio: en Android, `expo-linear-gradient` ignora que se quiten,
     * así que al cambiar de tema se quedaban las del anterior y el fondo no cambiaba.
     */
    locations: readonly [number, number, ...number[]];
    /** Foco y franjas de luz, como en una mesa de vidrio. */
    reflections: boolean;
  };
};

const felt: Theme = {
  id: 'felt',
  pro: false,
  palette: {
    bgTop: '#0c2a22',
    bgMid: '#0f3b2f',
    bgBottom: '#06170f',
    text: '#f6f1e3',
    textMuted: 'rgba(246, 241, 227, 0.62)',
    accent: '#f2c14e',
    accentDark: '#b8861b',
    onAccent: '#2b1d00',
    accentSoft: 'rgba(242, 193, 78, 0.10)',
    card: 'rgba(255, 255, 255, 0.07)',
    cardBorder: 'rgba(255, 255, 255, 0.14)',
    sheet: '#0d2f25',
    cta: ['#f2c14e', '#b8861b'],
    ctaText: '#2b1d00',
    ctaBorder: 'transparent',
    ctaBorderWidth: 0,
    ctaBusy: ['#6b6240', '#524a2f'],
    ctaOff: ['#4b5a55', '#3a4642'],
  },
  die: {
    face: ['#fffdf6', '#e8dfc9'],
    core: '#cfc2a2',
    shade: '#2a1c05',
    rim: 'rgba(255, 255, 255, 0.55)',
    outline: 'rgba(90, 70, 30, 0.4)',
    pip: ['#55555f', '#17171b', '#000000'],
    pipOne: ['#e8574c', '#c4271f', '#6e0f0a'],
    pipHalo: null,
    sheen: ['rgba(255,255,255,0.35)', 'rgba(255,255,255,0)', 'rgba(42,28,5,0.22)'],
    gloss: null,
    glow: null,
    reflection: 0,
  },
  finish: 'solid',
  coin: null,
  background: { colors: ['#0c2a22', '#0f3b2f', '#06170f'], locations: [0, 0.5, 1], reflections: false },
};

/** Cristal oscuro: mesa de vidrio y dados de vidrio azul, opacos (no se dibujan las caras de atrás). */
const glass: Theme = {
  id: 'glass',
  pro: true,
  palette: {
    bgTop: '#050b12',
    bgMid: '#14354c',
    bgBottom: '#07111b',
    text: '#eef7ff',
    textMuted: 'rgba(222, 240, 252, 0.64)',
    accent: '#8fd3ff',
    accentDark: '#2f7fb0',
    onAccent: '#04202f',
    accentSoft: 'rgba(143, 211, 255, 0.12)',
    card: 'rgba(180, 224, 255, 0.08)',
    cardBorder: 'rgba(200, 235, 255, 0.22)',
    sheet: '#0d2233',
    cta: ['rgba(190, 230, 255, 0.30)', 'rgba(110, 180, 230, 0.12)'],
    ctaText: '#f4fbff',
    ctaBorder: 'rgba(215, 242, 255, 0.60)',
    ctaBorderWidth: 1,
    ctaBusy: ['rgba(190, 230, 255, 0.12)', 'rgba(110, 180, 230, 0.05)'],
    ctaOff: ['rgba(160, 190, 210, 0.14)', 'rgba(110, 140, 160, 0.08)'],
  },
  die: {
    face: ['#4f9cc6', '#0f2d4a'],
    core: '#17415f',
    shade: '#020b16',
    rim: 'rgba(225, 246, 255, 0.85)',
    outline: 'rgba(140, 210, 255, 0.6)',
    pip: ['#ffffff', '#eaf8ff', '#a9d2ee'],
    pipOne: ['#ffffff', '#eaf8ff', '#a9d2ee'],
    pipHalo: 'rgba(0, 18, 40, 0.45)',
    sheen: ['rgba(255,255,255,0.30)', 'rgba(255,255,255,0)', 'rgba(0,10,25,0.40)'],
    gloss: 'rgba(255, 255, 255, 0.16)',
    glow: 'rgba(110, 215, 255, 0.60)',
    reflection: 0.3,
  },
  finish: 'glass',
  coin: { face: ['#4f9cc6', '#0f2d4a'], rim: ['#a8dcf5', '#2f7fb0'] },
  background: {
    colors: ['#050b12', '#0f2436', '#14354c', '#07111b'],
    locations: [0, 0.4, 0.72, 1],
    reflections: true,
  },
};

export const THEMES: Record<ThemeId, Theme> = { felt, glass };

/** La ficha numerada de Colonos es una pieza de marfil en cualquier tema. */
export const TOKEN = { light: '#fffdf6', dark: '#e8dfc9', ink: '#17171b', hot: '#c4271f' } as const;
