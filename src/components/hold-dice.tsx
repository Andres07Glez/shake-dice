import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { layoutFor } from '@/components/dice-layout';
import { DIE_2D_BOX } from '@/components/die-2d';
import { Die } from '@/components/die';
import { useStrings } from '@/i18n';
import { FLAT_FROM_COUNT } from '@/lib/dice3d';
import { KINDS } from '@/lib/dice-kinds';
import { usePalette } from '@/hooks/use-theme';

type Props = {
  values: number[];
  rollKeys: number[];
  /** Dados retenidos en esta tirada: se pueden soltar. */
  held: boolean[];
  /** Dados fijados de tiradas anteriores (Farkle): ya no se pueden tocar. */
  locked: boolean[];
  shaking: boolean;
  /** Si se puede tocar un dado para retenerlo. */
  interactive: boolean;
  /** Color de los dados retenidos. */
  accent: string;
  onToggle: (index: number) => void;
  onLanded: () => void;
};

/**
 * Los dados de un juego sobre la mesa. Cada dado tiene su propio `rollKey`, así que al relanzar solo
 * se mueven los que no están retenidos. Tocar un dado lo retiene (anillo de color y etiqueta).
 */
export function HoldDice({ values, rollKeys, held, locked, shaking, interactive, accent, onToggle, onLanded }: Props) {
  const palette = usePalette();
  const t = useStrings();
  const { width } = useWindowDimensions();
  const count = values.length;
  const { dieSize, perRow, slot, overlap } = layoutFor(count, width);
  const flat = count >= FLAT_FROM_COUNT;
  const boxW = dieSize * (flat ? DIE_2D_BOX.w : 1.5);
  const boxH = dieSize * (flat ? DIE_2D_BOX.h : 1.5);
  // El anillo rodea al dado (que mide `dieSize` y está centrado en su caja) con un poco de aire.
  const ringX = Math.max(0, (boxW - dieSize) / 2 - dieSize * 0.09);
  const ringY = Math.max(0, (boxH - dieSize) / 2 - dieSize * 0.09);

  return (
    <View style={[styles.row, { width: perRow * dieSize * slot + 2 }]}>
      {values.map((v, i) => {
        const fixed = locked[i];
        const on = held[i] || fixed;
        const tappable = interactive && !fixed;
        return (
          <Pressable
            key={i}
            onPress={() => onToggle(i)}
            disabled={!tappable}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on, disabled: !tappable }}
            accessibilityLabel={t.dieState.die(v, fixed ? 'locked' : held[i] ? 'held' : 'free')}
            style={{
              marginHorizontal: flat ? 0 : -dieSize * ((1.5 - slot) / 2),
              marginTop: i >= perRow ? -dieSize * overlap : 0,
            }}>
            {on && (
              <Animated.View
                entering={FadeIn.duration(140)}
                exiting={FadeOut.duration(120)}
                pointerEvents="none"
                style={[
                  styles.ring,
                  {
                    left: ringX,
                    right: ringX,
                    top: ringY,
                    bottom: ringY,
                    borderRadius: dieSize * 0.26,
                    borderColor: accent,
                    backgroundColor: fixed ? 'rgba(255,255,255,0.05)' : `${accent}26`,
                    opacity: fixed ? 0.55 : 1,
                    borderStyle: fixed ? 'dashed' : 'solid',
                  },
                ]}
              />
            )}
            <Die
              kind={KINDS.d6}
              flat={flat}
              size={dieSize}
              value={v}
              rollKey={rollKeys[i]}
              shaking={shaking && !on}
              delay={i * 130}
              onLanded={onLanded}
            />
            {on && (
              <View
                pointerEvents="none"
                style={[styles.tag, { bottom: Math.max(0, ringY - 2), backgroundColor: fixed ? palette.cardBorder : accent }]}>
                <Text style={[styles.tagText, fixed && { color: palette.text }]} allowFontScaling={false}>
                  {fixed ? t.dieState.locked : t.dieState.held}
                </Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', borderWidth: 2 },
  tag: {
    position: 'absolute',
    alignSelf: 'center',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  tagText: { color: '#1c1400', fontSize: 9, fontWeight: '800', letterSpacing: 1 },
});
