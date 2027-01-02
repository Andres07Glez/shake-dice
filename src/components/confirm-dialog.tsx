import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { themed } from '@/hooks/use-theme';


type Props = {
  visible: boolean;
  icon: string;
  title: string;
  body: string;
  cancelLabel: string;
  confirmLabel: string;
  onCancel: () => void;
  /** El diálogo no se cierra solo: quien lo usa lo oculta aquí. */
  onConfirm: () => void;
};

/**
 * Confirmación con el estilo de la app para acciones que no se pueden deshacer (en lugar de `Alert`, que usa
 * el aspecto del sistema y en la web no hace nada). Tocar fuera o el botón atrás de Android cancela.
 */
export function ConfirmDialog({ visible, icon, title, body, cancelLabel, confirmLabel, onCancel, onConfirm }: Props) {
  const styles = useStyles();
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} accessibilityLabel={cancelLabel} />
        <Animated.View entering={ZoomIn.duration(180)} style={styles.card} accessibilityViewIsModal>
          <View style={styles.iconRing}>
            <Text style={styles.icon}>{icon}</Text>
          </View>
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          <Text style={styles.body}>{body}</Text>
          <View style={styles.buttons}>
            <Pressable
              onPress={onCancel}
              accessibilityRole="button"
              style={({ pressed }) => [styles.button, styles.cancel, pressed && styles.pressed]}>
              <Text style={styles.cancelText}>{cancelLabel}</Text>
            </Pressable>
            <Pressable
              onPress={onConfirm}
              accessibilityRole="button"
              style={({ pressed }) => [styles.button, styles.confirm, pressed && styles.pressed]}>
              <Text style={styles.confirmText}>{confirmLabel}</Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const useStyles = themed((palette) => StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, backgroundColor: 'rgba(0, 0, 0, 0.65)' },
  card: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    gap: 12,
    padding: 22,
    borderRadius: 28,
    backgroundColor: palette.sheet,
    borderWidth: 1.5,
    borderColor: palette.cardBorder,
  },
  iconRing: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 143, 132, 0.6)',
    backgroundColor: 'rgba(255, 143, 132, 0.14)',
  },
  icon: { fontSize: 28 },
  title: { color: palette.text, fontSize: 22, fontWeight: '800', textAlign: 'center' },
  body: { color: palette.textMuted, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  buttons: { flexDirection: 'row', gap: 12, marginTop: 8, alignSelf: 'stretch' },
  button: { flex: 1, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] },
  cancel: { borderWidth: 1.5, borderColor: palette.cardBorder, backgroundColor: palette.card },
  cancelText: { color: palette.text, fontSize: 16, fontWeight: '800' },
  confirm: { backgroundColor: '#c4473c' },
  confirmText: { color: '#fff6f4', fontSize: 16, fontWeight: '800' },
}));
