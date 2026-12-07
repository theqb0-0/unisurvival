import { useEffect, useMemo, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { formatRand } from '../../lib/format';
import { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { type as t } from '../../theme/tokens';

type Props = {
  /** Share of the allowance still left, 0 to 1. */
  moneyLeft: number;
  /** Share of the pay cycle still left, 0 to 1. Where an even pace would put you. */
  monthLeft: number;
  /** Rand ahead (positive) or behind (negative) an even pace. */
  aheadBy: number;
  /** Right-hand caption, e.g. "Payday in 14 days". */
  note?: string;
  onPress?: () => void;
};

/**
 * The runway: one bar for your money, one marker for the month.
 * Fill past the marker means you're ahead of an even pace.
 */
export function PaceBar({ moneyLeft, monthLeft, aheadBy, note, onPress }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const money = Math.max(0, Math.min(1, moneyLeft));
  const month = Math.max(0, Math.min(1, monthLeft));
  const grow = useRef(new Animated.Value(0)).current;
  const ahead = aheadBy >= 0;

  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then(reduce => {
      if (cancelled) return;
      if (reduce) grow.setValue(money);
      else Animated.timing(grow, { toValue: money, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    });
    return () => {
      cancelled = true;
    };
  }, [grow, money]);

  const label = `${ahead ? `${formatRand(aheadBy)} ahead of` : `${formatRand(-aheadBy)} behind`} an even pace`;

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={`${Math.round(money * 100)}% of your money left, ${Math.round(month * 100)}% of the month left. ${label}.`}
      accessibilityHint={onPress ? 'Opens your calendar' : undefined}
    >
      <View style={styles.track}>
        <Animated.View
          style={[
            styles.fill,
            { backgroundColor: ahead ? colors.green : colors.statusTight },
            { width: grow.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) },
          ]}
        />
        <View style={[styles.marker, { left: `${month * 100}%` }]} />
      </View>
      <View style={styles.row}>
        <Text style={[styles.pace, { color: ahead ? colors.greenText : colors.textDark }]}>
          {ahead ? `${formatRand(aheadBy)} ahead of pace` : `${formatRand(-aheadBy)} behind pace`}
        </Text>
        {note ? <Text style={styles.note}>{note}</Text> : null}
      </View>
    </Pressable>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    track: { height: 12, borderRadius: 6, backgroundColor: colors.hairline, marginTop: 14 },
    fill: { height: 12, borderRadius: 6 },
    marker: { position: 'absolute', top: -6, width: 4, height: 24, marginLeft: -2, borderRadius: 2, backgroundColor: colors.textDark },
    row: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, gap: 12 },
    pace: { ...t.caption, fontFamily: t.label.fontFamily },
    note: { ...t.caption, color: colors.textMedium },
  });
}
