import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { usePalette } from '@/hooks/use-theme';
import { useSettings } from '@/hooks/use-settings';
import { setHapticsEnabled } from '@/lib/haptics';

// La pantalla de arranque se queda hasta leer los ajustes: así la app abre ya con el tema elegido.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { settings } = useSettings();
  const palette = usePalette();
  const ready = settings !== null;
  const haptics = settings?.haptics;

  // La vibración se apaga desde un módulo, no desde cada pantalla: se carga lo guardado al arrancar.
  useEffect(() => {
    if (haptics !== undefined) setHapticsEnabled(haptics);
  }, [haptics]);

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  if (!ready) return null;

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: palette.bgBottom },
          animation: 'fade',
        }}
      />
    </>
  );
}
