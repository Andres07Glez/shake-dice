import { useEffect, useRef, useState } from 'react';
import { Keyboard, LayoutChangeEvent, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Cuánto tapa el teclado del borde inferior de la pantalla, para dejarlo como relleno de abajo y que el
 * contenido (un `ScrollView`) acabe justo encima del teclado. Es la misma cuenta que usa `/decide` y que se
 * ajustó en un teléfono real; ver `ROADMAP.md` ("Teclado de la ruleta"):
 *
 * - En Android a borde de pantalla, `useSafeAreaInsets().bottom` ya incluye el teclado (su altura más la barra de
 *   navegación): se usa tal cual; si aún no lo incluye, se suma la barra.
 * - En iOS el teclado ya cuenta su zona segura.
 * - Si la ventana se encoge sola al salir el teclado, se resta lo que ya se encogió.
 *
 * Uso: envolver el contenido en un `View` con `paddingBottom: padding` y `onLayout={onRootLayout}`.
 */
export function useKeyboardInset() {
  const insets = useSafeAreaInsets();
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [heights, setHeights] = useState({ base: 0, now: 0 });
  const open = useRef(false);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => {
      open.current = true;
      setKeyboardHeight(e.endCoordinates.height);
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      open.current = false;
      setKeyboardHeight(0);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const overlap =
    keyboardHeight === 0
      ? 0
      : Platform.OS !== 'android'
        ? keyboardHeight
        : insets.bottom >= keyboardHeight
          ? insets.bottom
          : keyboardHeight + insets.bottom;

  // Con el teclado cerrado se anota la altura completa; abierto, solo la actual.
  const onRootLayout = (e: LayoutChangeEvent) => {
    const height = e.nativeEvent.layout.height;
    setHeights((prev) => ({ base: open.current ? prev.base : height, now: height }));
  };

  return {
    /** Relleno inferior que deja el contenido sobre el teclado. */
    padding: Math.max(0, overlap - Math.max(0, heights.base - heights.now)),
    visible: keyboardHeight > 0,
    /** Para el `View` raíz. */
    onRootLayout,
    /** ¿Está abierto el teclado? (se lee desde manejadores, no al pintar) */
    open,
  };
}
