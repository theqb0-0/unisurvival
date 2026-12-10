import type { LucideIcon } from 'lucide-react-native';
import { ReactNode, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { fonts, type as t } from '../../theme/tokens';
import { IconTile, TileTone } from './icon-tile';

type Props = {
  label: string;
  Icon: LucideIcon;
  tone?: TileTone;
  onPress: () => void;
  accessibilityHint?: string;
};

/** Tile with a label under it. Four in a row on Home. Only the lime one is filled; the rest carry colour in the icon. */
export function QuickAction({ label, Icon, tone = 'neutral', onPress, accessibilityHint }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      style={({ pressed }) => [styles.wrap, pressed && styles.pressed]}
    >
      <IconTile Icon={Icon} tone={tone} fill={tone === 'lime' ? 'solid' : 'outline'} size={54} />
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Lays quick actions out in equal columns. */
export function QuickActionRow({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>{children}</View>;
}

/**
 * Icon-led button: an outlined circle with the label under it.
 * Use where a screen offers a few tools at once (Edit, Share, Month).
 */
export function IconAction({ label, Icon, onPress }: { label: string; Icon: LucideIcon; onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.wrap, pressed && styles.pressed]}
    >
      <View style={styles.circle}>
        <Icon size={24} color={colors.textDark} strokeWidth={2} />
      </View>
      <Text style={styles.small} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrap: { flex: 1, alignItems: 'center', gap: 8, paddingVertical: 2 },
    pressed: { opacity: 0.9, transform: [{ translateY: 2 }] },
    label: { ...t.label, color: colors.textDark },
    small: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, color: colors.textDark },
    circle: {
      width: 50,
      height: 50,
      borderRadius: 25,
      borderWidth: 1.5,
      borderColor: colors.border,
      backgroundColor: colors.card,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
}
