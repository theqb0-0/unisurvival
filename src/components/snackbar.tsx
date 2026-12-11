import { useEffect, useMemo, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text } from 'react-native';
import { ThemeColors } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { fonts } from '../theme/tokens';

type Props = {
  message: string | null;
  onDismiss: () => void;
  durationMs?: number;
  /** Distance from the bottom edge. Raise it above a tab bar. */
  bottom?: number;
  /** Optional action, like Undo. The snackbar stays up 5 seconds when there is one. */
  action?: { label: string; onPress: () => void } | null;
};

export function Snackbar({ message, onDismiss, durationMs, bottom, action }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const opacity = useRef(new Animated.Value(0)).current;
  const hold = durationMs ?? (action ? 5000 : 2400);

  useEffect(() => {
    if (!message) return;

    opacity.setValue(0);
    const anim = Animated.sequence([
      Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }),
      Animated.delay(hold),
      Animated.timing(opacity, { toValue: 0, duration: 220, useNativeDriver: true }),
    ]);
    anim.start(({ finished }) => {
      if (finished) onDismiss();
    });
    return () => anim.stop();
  }, [message, hold, onDismiss, opacity]);

  if (!message) return null;

  return (
    <Animated.View
      style={[styles.wrap, { opacity }, bottom !== undefined && { bottom }]}
      pointerEvents={action ? 'box-none' : 'none'}
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
    >
      <Text style={[styles.text, action && styles.textLeft]}>{message}</Text>
      {action ? (
        <Pressable
          onPress={() => {
            action.onPress();
            onDismiss();
          }}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={action.label}
          style={styles.action}
        >
          <Text style={styles.actionText}>{action.label}</Text>
        </Pressable>
      ) : null}
    </Animated.View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrap: {
      position: 'absolute',
      left: 16,
      right: 16,
      bottom: 24,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingVertical: 14,
      paddingHorizontal: 16,
      zIndex: 100,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    text: {
      flex: 1,
      fontSize: 13,
      fontFamily: fonts.medium,
      color: colors.textDark,
      textAlign: 'center',
    },
    textLeft: { textAlign: 'left' },
    action: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 },
    actionText: { fontSize: 14, fontFamily: fonts.bold, color: colors.textDark, textDecorationLine: 'underline' },
  });
}
