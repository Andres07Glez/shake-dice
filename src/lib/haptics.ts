import * as Haptics from 'expo-haptics';

/** Golpe de vibración al rebotar el dado (se llama desde el hilo de JS). */
export function thump(kind: 'heavy' | 'medium' | 'light') {
  const style =
    kind === 'heavy'
      ? Haptics.ImpactFeedbackStyle.Heavy
      : kind === 'medium'
        ? Haptics.ImpactFeedbackStyle.Medium
        : Haptics.ImpactFeedbackStyle.Light;
  Haptics.impactAsync(style).catch(() => {});
}
