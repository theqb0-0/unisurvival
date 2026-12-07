import type { LucideIcon } from 'lucide-react-native';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { CategoryKey, ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { fonts, HIT, radius } from '../../theme/tokens';

type ChipProps = {
  label: string;
  onPress: () => void;
  selected?: boolean;
  Icon?: LucideIcon;
  /** When set, the selected chip takes this category's colour. */
  category?: CategoryKey;
  /** radio: one of a set (categories). toggle: on or off on its own (filters). */
  role?: 'radio' | 'toggle';
  accessibilityLabel?: string;
};

/** Pill you can tap: filters, quick amounts, regulars, categories in a row. 44pt tap target. */
export function Chip({ label, onPress, selected, Icon, category, role = 'toggle', accessibilityLabel }: ChipProps) {
  const { colors, cats } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const c = category ? cats[category] : null;
  const bg = selected ? (c ? c.soft : colors.primary) : colors.card;
  const ink = selected ? (c ? c.ink : colors.onPrimary) : colors.textDark;
  const border = selected ? (c ? c.solid : colors.primary) : colors.border;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={role === 'radio' ? 'radio' : 'button'}
      accessibilityState={role === 'radio' ? { checked: !!selected } : { selected: !!selected }}
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [styles.hit, pressed && styles.pressed]}
    >
      <View style={[styles.chip, { backgroundColor: bg, borderColor: border }]}>
        {Icon ? <Icon size={16} color={c && !selected ? c.solid : ink} strokeWidth={2.2} /> : null}
        <Text style={[styles.label, { color: ink }]} numberOfLines={1}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

type PillProps = {
  label: string;
  /** good: on track. tight: watch it. slow: go slow. lime: ready or done. neutral: info. */
  tone?: 'good' | 'tight' | 'slow' | 'lime' | 'neutral';
  /** Pills on the charcoal hero use the hero palette. */
  onHero?: boolean;
};

/** Small status label. Not tappable. */
export function Pill({ label, tone = 'neutral', onHero }: PillProps) {
  const { colors } = useTheme();
  const map = {
    good: [colors.statusGoodSoft, onHero ? colors.statusGood : colors.greenText],
    tight: [colors.statusTightSoft, onHero ? colors.statusTight : colors.textDark],
    slow: [colors.statusSlowSoft, onHero ? colors.statusSlow : colors.textDark],
    lime: [colors.lime, colors.onLime],
    neutral: [onHero ? colors.heroTrack : colors.cardRaised, onHero ? colors.heroText : colors.textMedium],
  } as const;
  const [bg, ink] = map[tone];
  return (
    <View style={{ backgroundColor: bg, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 }}>
      <Text style={{ fontFamily: fonts.medium, fontSize: 12, lineHeight: 16, color: ink }}>{label}</Text>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    hit: { minHeight: HIT, justifyContent: 'center' },
    pressed: { opacity: 0.8 },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      minHeight: 36,
      paddingHorizontal: 14,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.border,
    },
    label: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 18 },
  });
}
