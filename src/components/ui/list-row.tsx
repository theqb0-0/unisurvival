import { ChevronRight } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { ReactNode, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { space, type as t } from '../../theme/tokens';
import { Amount } from './amount';
import { IconTile, TileTone } from './icon-tile';

type Props = {
  title: string;
  subtitle?: string;
  Icon?: LucideIcon;
  tone?: TileTone;
  /** Shows a rand amount on the right. */
  amount?: number;
  /** Money coming in: green with a plus. */
  incoming?: boolean;
  /** Anything else on the right (a Pill, a Switch). Replaces amount. */
  trailing?: ReactNode;
  onPress?: () => void;
  /** Shows a chevron when the row opens another screen. */
  chevron?: boolean;
  /** Hairline under the row. Turn off on the last row of a card. */
  divider?: boolean;
  accessibilityHint?: string;
};

/** One line in a list: icon tile, title and subtitle, amount or control on the right. */
export function ListRow({
  title,
  subtitle,
  Icon,
  tone = 'neutral',
  amount,
  incoming,
  trailing,
  onPress,
  chevron,
  divider = true,
  accessibilityHint,
}: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const body = (
    <View style={[styles.row, divider && styles.divider]}>
      {Icon ? <IconTile Icon={Icon} tone={tone} size={44} /> : null}
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing ??
        (amount !== undefined ? (
          <Amount value={amount} size="md" tone={incoming ? 'positive' : 'default'} plus={incoming} />
        ) : null)}
      {chevron ? <ChevronRight size={20} color={colors.muted} /> : null}
    </View>
  );

  if (!onPress) return body;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityHint={accessibilityHint}
      style={({ pressed }) => pressed && { backgroundColor: colors.cardRaised }}
    >
      {body}
    </Pressable>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.sm,
      paddingHorizontal: space.md,
      paddingVertical: space.sm,
      minHeight: 64,
    },
    divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.hairline },
    text: { flex: 1, minWidth: 0 },
    title: { ...t.bodyStrong, color: colors.textDark },
    subtitle: { ...t.caption, color: colors.textMedium, marginTop: 2 },
  });
}
