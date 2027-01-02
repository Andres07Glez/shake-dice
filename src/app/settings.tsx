import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { THEME_IDS, ThemeId, THEMES } from '@/constants/themes';
import { useDiceSound } from '@/hooks/use-dice-sound';
import { useSettings } from '@/hooks/use-settings';
import { useStrings } from '@/i18n';
import { notify, selection, setHapticsEnabled } from '@/lib/haptics';
import { clearHistory, Volume, VOLUMES } from '@/lib/storage';
import { ScreenBackground } from '@/components/screen-background';
import { themed, usePalette } from '@/hooks/use-theme';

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
  const palette = usePalette();
  const styles = useStyles();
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
        trackColor={{ false: 'rgba(255, 255, 255, 0.18)', true: palette.accentDark }}
        thumbColor={value === false ? '#d9d4c4' : palette.accent}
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
  const styles = useStyles();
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

/** Elegir tema: cada opción enseña su fondo, un dado y su color de acento. */
function ThemeRow({
  title,
  names,
  value,
  onChange,
}: {
  title: string;
  names: Record<ThemeId, string>;
  value: ThemeId | null;
  onChange: (value: ThemeId) => void;
}) {
  const styles = useStyles();
  return (
    <View style={styles.volumeRow}>
      <Text style={styles.rowTitle}>{title}</Text>
      <View style={styles.themes} accessibilityRole="radiogroup">
        {THEME_IDS.map((id) => {
          const on = value === id;
          const { background, die, palette } = THEMES[id];
          return (
            <Pressable
              key={id}
              onPress={() => onChange(id)}
              disabled={value === null}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${title}: ${names[id]}`}
              style={[styles.themeOption, on && styles.themeOptionOn]}>
              <LinearGradient colors={background.colors} locations={background.locations} style={styles.themeSwatch}>
                <LinearGradient
                  colors={die.face}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[styles.themeDie, { borderColor: die.rim }]}>
                  {[0, 1, 2].map((i) => (
                    <View key={i} style={[styles.themePip, { backgroundColor: die.pip[1], left: 5 + i * 8, top: 5 + i * 8 }]} />
                  ))}
                </LinearGradient>
                <View style={[styles.themeAccent, { backgroundColor: palette.accent }]} />
              </LinearGradient>
              <Text style={[styles.themeName, on && styles.themeNameOn]}>{names[id]}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function SettingsScreen() {
  const styles = useStyles();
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

  function chooseTheme(theme: ThemeId) {
    selection();
    update({ theme });
  }

  async function clear() {
    setConfirming(false);
    notify('success');
    await clearHistory();
    setCleared(true);
  }

  return (
    <ScreenBackground style={{ flex: 1 }}>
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
          <ThemeRow
            title={t.settings.themeTitle}
            names={t.settings.themes}
            value={settings ? settings.theme : null}
            onChange={chooseTheme}
          />

          <View style={styles.divider} />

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
    </ScreenBackground>
  );
}

const useStyles = themed((palette) => StyleSheet.create({
  screen: { flexGrow: 1, paddingHorizontal: 20, gap: 22 },
  backButton: { paddingVertical: 8, alignSelf: 'flex-start' },
  backText: { color: palette.text, fontSize: 16, fontWeight: '600' },
  header: { gap: 8 },
  kicker: { color: palette.accent, fontSize: 12, fontWeight: '700', letterSpacing: 3 },
  title: { color: palette.text, fontSize: 34, fontWeight: '800', lineHeight: 40 },
  card: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 22,
    backgroundColor: palette.card,
    borderWidth: 1.5,
    borderColor: palette.cardBorder,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
  rowText: { flex: 1, gap: 4 },
  rowTitle: { color: palette.text, fontSize: 18, fontWeight: '800' },
  rowHelp: { color: palette.textMuted, fontSize: 13, lineHeight: 18 },
  volumeRow: { gap: 10, paddingBottom: 14 },
  segments: { flexDirection: 'row', gap: 8 },
  segment: {
    flex: 1,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: palette.cardBorder,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  segmentOn: { borderColor: palette.accent, backgroundColor: palette.accent },
  segmentText: { color: palette.text, fontSize: 14, fontWeight: '800' },
  segmentTextOn: { color: palette.onAccent },
  themes: { flexDirection: 'row', gap: 10 },
  themeOption: {
    flex: 1,
    gap: 6,
    padding: 6,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: palette.cardBorder,
    alignItems: 'center',
  },
  themeOptionOn: { borderColor: palette.accent, backgroundColor: palette.accentSoft },
  themeSwatch: { alignSelf: 'stretch', height: 72, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 8 },
  themeDie: { width: 31, height: 31, borderRadius: 7, borderWidth: 1, overflow: 'hidden' },
  themePip: { position: 'absolute', width: 5, height: 5, borderRadius: 3 },
  themeAccent: { width: 34, height: 5, borderRadius: 3 },
  themeName: { color: palette.textMuted, fontSize: 14, fontWeight: '800' },
  themeNameOn: { color: palette.text },
  divider: { height: 1, backgroundColor: palette.cardBorder },
  clearButton: { paddingVertical: 16, alignItems: 'center' },
  clearText: { color: '#ff8f84', fontSize: 16, fontWeight: '700' },
  clearTextDone: { color: palette.textMuted },
}));
