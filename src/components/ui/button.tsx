import type { LucideIcon } from 'lucide-react-native';
import { useMemo } from 'react';
import { ActivityIndicator, Pressable, StyleProp, StyleSheet, Text, ViewStyle } from 'react-native';
import { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { fonts, radius } from '../../theme/tokens';

type Variant = 'primary' | 'secondary' | 'ghost' | 'lime' | 'onDark';
type Size = 'lg' | 'md' | 'sm';

type Props = {
  label: string;
  onPress: () => void;
  /**
   * primary: the one main action (charcoal in light, lime in dark).
   * secondary: outlined. ghost: text only. lime: on the charcoal hero or splash. onDark: text only, on charcoal.
   */
  variant?: Variant;
  size?: Size;
  icon?: LucideIcon;
  /** Stretch to the container width. */
  block?: boolean;
  disabled?: boolean;
  loading?: boolean;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
};

const HEIGHT: Record<Size, number> = { lg: 52, md: 44, sm: 36 };
const TEXT: Record<Size, number> = { lg: 16, md: 15, sm: 14 };

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'lg',
  icon: Icon,
  block,
  disabled,
  loading,
  accessibilityHint,
  style,
}: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const inactive = disabled || loading;
  const ink = {
    primary: colors.onPrimary,
    secondary: colors.textDark,
    ghost: colors.textDark,
    lime: colors.onLime,
    onDark: colors.heroText,
  }[variant];

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      hitSlop={size === 'sm' ? 4 : 0}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      style={({ pressed }) => [
        styles.base,
        { minHeight: HEIGHT[size], paddingHorizontal: size === 'sm' ? 14 : 20 },
        styles[variant],
        block && styles.block,
        inactive && styles.disabled,
        pressed && !inactive && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={ink} />
      ) : (
        <>
          {Icon ? <Icon size={TEXT[size] + 4} color={ink} strokeWidth={2.2} /> : null}
          <Text style={[styles.label, { fontSize: TEXT[size], color: ink }]} numberOfLines={1}>
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    base: {
      borderRadius: radius.md + 2,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      alignSelf: 'flex-start',
    },
    block: { alignSelf: 'stretch' },
    primary: { backgroundColor: colors.primary },
    secondary: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.border },
    ghost: { backgroundColor: 'transparent' },
    lime: { backgroundColor: colors.lime },
    onDark: { backgroundColor: 'transparent' },
    disabled: { opacity: 0.4 },
    pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
    label: { fontFamily: fonts.medium },
  });
}
