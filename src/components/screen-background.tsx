import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Image, type StyleProp, StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

const GLOW = require('@/assets/images/glow.png');

/** Franjas de reflejo: distancia al centro, ancho (ambos para 240 dp de pantalla) y opacidad. */
const BANDS: [offset: number, width: number, alpha: number][] = [
  [-150, 34, 0.07],
  [-96, 8, 0.055],
  [40, 60, 0.045],
  [128, 5, 0.065],
];

/** Fondo de las pantallas según el tema. Es fijo: no se vuelve a dibujar al tirar los dados. */
export function ScreenBackground({ style, children }: { style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const { background } = useTheme();
  return (
    <LinearGradient colors={background.colors} locations={background.locations} style={style}>
      {background.reflections && <GlassReflections />}
      {children}
    </LinearGradient>
  );
}

/** Reflejos de una mesa de vidrio: un foco suave y unas franjas inclinadas. */
function GlassReflections() {
  const { width, height } = useWindowDimensions();
  const scale = width / 240;
  // Un cuadrado que, girado, sigue cubriendo toda la pantalla.
  const side = Math.ceil(Math.hypot(width, height));
  const spot = width * 1.7;
  return (
    <View style={styles.layer} pointerEvents="none">
      <Image
        source={GLOW}
        style={{
          position: 'absolute',
          left: width * 0.55 - spot / 2,
          top: height * 0.47 - spot / 2,
          width: spot,
          height: spot,
          tintColor: '#6ebeeb',
          opacity: 0.3,
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: (width - side) / 2,
          top: (height - side) / 2,
          width: side,
          height: side,
          transform: [{ rotate: '-31deg' }],
        }}>
        {BANDS.map(([offset, bandWidth, alpha]) => (
          <LinearGradient
            key={offset}
            colors={['rgba(255,255,255,0)', `rgba(255,255,255,${alpha})`, 'rgba(255,255,255,0)']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: side / 2 + offset * scale,
              width: bandWidth * scale,
            }}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
});
