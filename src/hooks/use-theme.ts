import { DEFAULT_THEME, Palette, Theme, THEME_IDS, ThemeId, THEMES } from '@/constants/themes';
import { useSettings } from '@/hooks/use-settings';

/**
 * Tema elegido en los ajustes. Sale del mismo almacén que `useSettings` (no de un contexto de React), así
 * que también sirve dentro de un `Canvas` de Skia.
 */
export function useTheme(): Theme {
  const { settings } = useSettings();
  return THEMES[settings?.theme ?? DEFAULT_THEME];
}

export function usePalette(): Palette {
  return useTheme().palette;
}

/**
 * Estilos que dependen del tema: se crean una vez por tema al cargar el módulo y el hook devuelve los del
 * tema actual. `const useStyles = themed((palette) => StyleSheet.create({...}))`.
 */
export function themed<T>(create: (palette: Palette) => T) {
  const byTheme = Object.fromEntries(THEME_IDS.map((id) => [id, create(THEMES[id].palette)])) as Record<ThemeId, T>;
  return function useThemedStyles(): T {
    return byTheme[useTheme().id];
  };
}
