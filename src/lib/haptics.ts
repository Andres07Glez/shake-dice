import * as Haptics from 'expo-haptics';

/**
 * Todas las vibraciones de la app pasan por aquí para que el ajuste "Vibración" las apague de una vez.
 * El valor vive en memoria: lo fija `_layout.tsx` al arrancar (con lo guardado) y la pantalla de ajustes
 * al cambiarlo.
 */
let enabled = true;

export function setHapticsEnabled(on: boolean) {
  enabled = on;
}

/** Golpe de vibración al rebotar el dado (se llama desde el hilo de JS). */
export function thump(kind: 'heavy' | 'medium' | 'light') {
  if (!enabled) return;
  const style =
    kind === 'heavy'
      ? Haptics.ImpactFeedbackStyle.Heavy
      : kind === 'medium'
        ? Haptics.ImpactFeedbackStyle.Medium
        : Haptics.ImpactFeedbackStyle.Light;
  Haptics.impactAsync(style).catch(() => {});
}

/** Toque suave al elegir una opción o pulsar un interruptor. */
export function selection() {
  if (!enabled) return;
  Haptics.selectionAsync().catch(() => {});
}

/** Aviso de resultado: bien, atención o error. */
export function notify(kind: 'success' | 'warning' | 'error') {
  if (!enabled) return;
  const type =
    kind === 'success'
      ? Haptics.NotificationFeedbackType.Success
      : kind === 'warning'
        ? Haptics.NotificationFeedbackType.Warning
        : Haptics.NotificationFeedbackType.Error;
  Haptics.notificationAsync(type).catch(() => {});
}
