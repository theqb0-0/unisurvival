import type { LucideIcon } from 'lucide-react-native';
import { ReactNode, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { type as t } from '../../theme/tokens';
import { IconTile, TileTone } from './icon-tile';

type Props = {
  label: string;
  Icon: LucideIcon;
  tone?: TileTone;
  onPress: () => void;
  accessibilityHint?: string;
};

/** Big coloured tile with a label under it. Use in a row of four on Home. */
export function QuickAction({ label, Icon, tone = 'lime', onPress, accessibilityHint }: Props) {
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
      <IconTile Icon={Icon} tone={tone} fill="solid" size={52} />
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

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrap: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: 4 },
    pressed: { opacity: 0.8, transform: [{ scale: 0.96 }] },
    label: { ...t.label, color: colors.textDark },
  });
}
