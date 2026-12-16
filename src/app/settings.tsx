import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Palette } from '@/constants/dice-theme';
import { useSettings } from '@/hooks/use-settings';
import { useStrings } from '@/i18n';
import { notify, selection, setHapticsEnabled } from '@/lib/haptics';
import { clearHistory, loadMuted, saveMuted } from '@/lib/storage';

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

export default function SettingsScreen() {
  const t = useStrings();
  const insets = useSafeAreaInsets();
  const { settings, update } = useSettings();
  const [cleared, setCleared] = useState(false);
  // El silencio es el mismo que el botón 🔊 de cada pantalla (`dado:muted`): aquí se ve al revés, como "Sonido".
  const [soundOn, setSoundOn] = useState<boolean | null>(null);

  useEffect(() => {
    loadMuted().then((muted) => setSoundOn(!muted));
  }, []);

  function toggleSound(value: boolean) {
    selection();
    setSoundOn(value);
    saveMuted(!value);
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
    notify('success');
    await clearHistory();
    setCleared(true);
  }

  return (
    <LinearGradient
      colors={[Palette.bgTop, Palette.bgMid, Palette.bgBottom]}
      style={[styles.screen, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }]}>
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
          onPress={clear}
          disabled={cleared}
          accessibilityRole="button"
          style={({ pressed }) => [styles.clearButton, pressed && { opacity: 0.7 }]}>
          <Text style={[styles.clearText, cleared && styles.clearTextDone]}>
            {cleared ? `✓  ${t.settings.historyCleared}` : t.settings.clearHistory}
          </Text>
        </Pressable>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, gap: 22 },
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
  divider: { height: 1, backgroundColor: Palette.cardBorder },
  clearButton: { paddingVertical: 16, alignItems: 'center' },
  clearText: { color: '#ff8f84', fontSize: 16, fontWeight: '700' },
  clearTextDone: { color: Palette.textMuted },
});
