import { ReactNode, useMemo } from 'react';
import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { radius, space } from '../../theme/tokens';

type Props = {
  children: ReactNode;
  /** Makes the whole card a button. */
  onPress?: () => void;
  accessibilityLabel?: string;
  /** Tight removes inner padding, for cards that hold list rows. */
  padding?: 'normal' | 'tight' | 'none';
  /** Optional surface colour, e.g. a category soft colour. */
  background?: string;
  style?: StyleProp<ViewStyle>;
};

/** White card on the canvas, 1px low-opacity border, radius 16, no shadow. */
export function Card({ children, onPress, accessibilityLabel, padding = 'normal', background, style }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const base = [
    styles.card,
    padding === 'normal' && styles.padNormal,
    padding === 'tight' && styles.padTight,
    background ? { backgroundColor: background } : null,
    style,
  ];

  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [base, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    card: {
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
    },
    padNormal: { padding: space.md },
    padTight: { paddingVertical: space.xxs },
    pressed: { opacity: 0.9, transform: [{ scale: 0.995 }] },
  });
}
