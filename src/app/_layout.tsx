import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { Palette } from '@/constants/dice-theme';
import { setHapticsEnabled } from '@/lib/haptics';
import { loadSettings } from '@/lib/storage';

export default function RootLayout() {
  // La vibración se apaga desde un módulo, no desde cada pantalla: se carga lo guardado al arrancar.
  useEffect(() => {
    loadSettings().then((settings) => setHapticsEnabled(settings.haptics));
  }, []);

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: Palette.bgBottom },
          animation: 'fade',
        }}
      />
    </>
  );
}
