import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { Palette } from '@/constants/dice-theme';
import { useDiceSound } from '@/hooks/use-dice-sound';
import { useSettings } from '@/hooks/use-settings';
import { useStrings } from '@/i18n';
import { notify, selection, setHapticsEnabled } from '@/lib/haptics';
import { clearHistory, Volume, VOLUMES } from '@/lib/storage';

/** Fila con un título, una ayuda y un interruptor. `value` es `null` mientras se lee el ajuste. */
function SwitchRow({
  title,
  help,
  value,
  onChange,
}: {
  title: string;
  help: string;
  value: boolean | null;
  onChange: (value: boolean) => void;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowHelp}>{help}</Text>
      </View>
      <Switch
        value={value ?? true}
        disabled={value === null}
        onValueChange={onChange}
        accessibilityLabel={title}
        trackColor={{ false: 'rgba(255, 255, 255, 0.18)', true: Palette.goldDark }}
        thumbColor={value === false ? '#d9d4c4' : Palette.gold}
      />
    </View>
  );
}

/** Fila con un título y un selector de tres niveles. `dim` la apaga visualmente (p. ej. con el sonido silenciado). */
function VolumeRow({
  title,
  labels,
  value,
  dim,
  onChange,
}: {
  title: string;
  labels: Record<Volume, string>;
  value: Volume | null;
  dim: boolean;
  onChange: (value: Volume) => void;
}) {
  return (
    <View style={[styles.volumeRow, dim && { opacity: 0.45 }]}>
      <Text style={styles.rowTitle}>{title}</Text>
      <View style={styles.segments} accessibilityRole="radiogroup">
        {VOLUMES.map((level) => {
          const on = value === level;
          return (
            <Pressable
              key={level}
              onPress={() => onChange(level)}
              disabled={value === null}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${title}: ${labels[level]}`}
              style={[styles.segment, on && styles.segmentOn]}>
              <Text style={[styles.segmentText, on && styles.segmentTextOn]}>{labels[level]}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function SettingsScreen() {
  const t = useStrings();
  const insets = useSafeAreaInsets();
  const { settings, update } = useSettings();
  const [cleared, setCleared] = useState(false);
  const [confirming, setConfirming] = useState(false);
  // El silencio es el mismo que el botón 🔊 de cada pantalla (`dado:muted`): aquí se ve al revés, como "Sonido".
  const { play, muted, ready, toggleMuted } = useDiceSound();
  const soundOn = ready ? !muted : null;

  function toggleSound() {
    selection();
    toggleMuted();
  }

  function chooseVolume(volume: Volume) {
    selection();
    update({ volume });
    // El reproductor toma el volumen nuevo al repintar: se deja un instante antes de dejar oírlo.
    setTimeout(play, 150);
  }

  function toggleHaptics(value: boolean) {
    // Se activa antes de dar el toque: al encenderla se nota, y al apagarla ya no vibra.
    setHapticsEnabled(value);
    update({ haptics: value });
    selection();
  }

  function toggleKeepAwake(value: boolean) {
    selection();
    update({ keepAwake: value });
  }

  function toggleHistory(value: boolean) {
    selection();
    update({ showHistory: value });
  }

  async function clear() {
    setConfirming(false);
    notify('success');
    await clearHistory();
    setCleared(true);
  }

  return (
    <LinearGradient colors={[Palette.bgTop, Palette.bgMid, Palette.bgBottom]} style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={[styles.screen, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={t.settings.backLabel}
          style={styles.backButton}>
          <Text style={styles.backText}>{t.settings.back}</Text>
        </Pressable>

        <View style={styles.header}>
          <Text style={styles.kicker}>{t.settings.kicker}</Text>
          <Text style={styles.title}>{t.settings.title}</Text>
        </View>

        <View style={styles.card}>
          <SwitchRow
            title={t.settings.soundTitle}
            help={t.settings.soundHelp}
            value={soundOn}
            onChange={toggleSound}
          />

          <VolumeRow
            title={t.settings.volumeTitle}
            labels={t.settings.volumeLevels}
            value={settings ? settings.volume : null}
            dim={muted}
            onChange={chooseVolume}
          />

          <View style={styles.divider} />

          <SwitchRow
            title={t.settings.hapticsTitle}
            help={t.settings.hapticsHelp}
            value={settings ? settings.haptics : null}
            onChange={toggleHaptics}
          />

          <View style={styles.divider} />

          <SwitchRow
            title={t.settings.keepAwakeTitle}
            help={t.settings.keepAwakeHelp}
            value={settings ? settings.keepAwake : null}
            onChange={toggleKeepAwake}
          />

          <View style={styles.divider} />

          <SwitchRow
            title={t.settings.historyTitle}
            help={t.settings.historyHelp}
            value={settings ? settings.showHistory : null}
            onChange={toggleHistory}
          />

          <View style={styles.divider} />

          <Pressable
            onPress={() => setConfirming(true)}
            disabled={cleared}
            accessibilityRole="button"
            style={({ pressed }) => [styles.clearButton, pressed && { opacity: 0.7 }]}>
            <Text style={[styles.clearText, cleared && styles.clearTextDone]}>
              {cleared ? `✓  ${t.settings.historyCleared}` : t.settings.clearHistory}
            </Text>
          </Pressable>
        </View>
      </ScrollView>

      <ConfirmDialog
        visible={confirming}
        icon="🗑️"
        title={t.settings.clearTitle}
        body={t.settings.clearBody}
        cancelLabel={t.settings.cancel}
        confirmLabel={t.settings.clearConfirm}
        onCancel={() => setConfirming(false)}
        onConfirm={clear}
      />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  screen: { flexGrow: 1, paddingHorizontal: 20, gap: 22 },
  backButton: { paddingVertical: 8, alignSelf: 'flex-start' },
  backText: { color: Palette.text, fontSize: 16, fontWeight: '600' },
  header: { gap: 8 },
  kicker: { color: Palette.gold, fontSize: 12, fontWeight: '700', letterSpacing: 3 },
  title: { color: Palette.text, fontSize: 34, fontWeight: '800', lineHeight: 40 },
  card: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 22,
    backgroundColor: Palette.card,
    borderWidth: 1.5,
    borderColor: Palette.cardBorder,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
  rowText: { flex: 1, gap: 4 },
  rowTitle: { color: Palette.text, fontSize: 18, fontWeight: '800' },
  rowHelp: { color: Palette.textMuted, fontSize: 13, lineHeight: 18 },
  volumeRow: { gap: 10, paddingBottom: 14 },
  segments: { flexDirection: 'row', gap: 8 },
  segment: {
    flex: 1,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: Palette.cardBorder,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  segmentOn: { borderColor: Palette.gold, backgroundColor: Palette.gold },
  segmentText: { color: Palette.text, fontSize: 14, fontWeight: '800' },
  segmentTextOn: { color: '#2b1d00' },
  divider: { height: 1, backgroundColor: Palette.cardBorder },
  clearButton: { paddingVertical: 16, alignItems: 'center' },
  clearText: { color: '#ff8f84', fontSize: 16, fontWeight: '700' },
  clearTextDone: { color: Palette.textMuted },
});
