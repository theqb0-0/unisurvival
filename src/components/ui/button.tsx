import { ArrowRight } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useMemo } from 'react';
import { ActivityIndicator, Pressable, StyleProp, StyleSheet, Text, ViewStyle } from 'react-native';
import { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { fonts, radius } from '../../theme/tokens';

type Variant = 'primary' | 'secondary' | 'ghost' | 'lime' | 'onDark' | 'ink' | 'inkOutline';
type Size = 'lg' | 'md' | 'sm';

type Props = {
  label: string;
  onPress: () => void;
  /**
   * primary: the one main action per screen. Charcoal pill in light, lime pill in dark.
   * secondary: outline pill, usually with an icon. Sits beside the main button.
   * ghost: text only. lime: on charcoal surfaces. onDark: text only, on charcoal.
   * ink / inkOutline: charcoal pill and charcoal outline pill, for the lime brand surface (splash).
   */
  variant?: Variant;
  size?: Size;
  /** Icon before the label. */
  icon?: LucideIcon;
  /** Arrow after the label: use for buttons that go to another screen. */
  link?: boolean;
  /** The main button of a screen or sheet: centred, at least 240 wide, not edge to edge (MTN style). */
  block?: boolean;
  disabled?: boolean;
  loading?: boolean;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
};

const HEIGHT: Record<Size, number> = { lg: 50, md: 44, sm: 38 };
const TEXT: Record<Size, number> = { lg: 15, md: 14, sm: 14 };

/** Pill buttons. Pressing sinks the button a touch. */
export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'lg',
  icon: Icon,
  link,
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
    ink: colors.heroText,
    inkOutline: colors.deep,
  }[variant];
  const iconSize = TEXT[size] + 3;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      hitSlop={size === 'sm' ? 4 : 0}
      accessibilityRole={link ? 'link' : 'button'}
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      style={({ pressed }) => [
        styles.base,
        { minHeight: HEIGHT[size], paddingHorizontal: size === 'sm' ? 16 : 22 },
        styles[variant],
        link && styles.link,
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
          {Icon ? <Icon size={iconSize} color={ink} strokeWidth={2.2} /> : null}
          <Text style={[styles.label, { fontSize: TEXT[size], color: ink }]} numberOfLines={1}>
            {label}
          </Text>
          {link ? <ArrowRight size={iconSize} color={ink} strokeWidth={2.2} /> : null}
        </>
      )}
    </Pressable>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    base: {
      borderRadius: radius.pill,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      alignSelf: 'flex-start',
    },
    block: { alignSelf: 'center', minWidth: 220, paddingHorizontal: 36 },
    link: { justifyContent: 'space-between' },
    primary: { backgroundColor: colors.primary },
    secondary: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: colors.textDark },
    ghost: { backgroundColor: 'transparent' },
    lime: { backgroundColor: colors.lime },
    onDark: { backgroundColor: 'transparent' },
    ink: { backgroundColor: colors.deep },
    inkOutline: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: colors.deep },
    disabled: { opacity: 0.4 },
    pressed: { opacity: 0.9, transform: [{ translateY: 2 }] },
    label: { fontFamily: fonts.heading },
  });
}
