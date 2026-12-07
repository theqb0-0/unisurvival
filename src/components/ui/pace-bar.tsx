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

  const moneyPct = Math.round(money * 100);
  const monthPct = Math.round(month * 100);

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={`${moneyPct}% of your money left, ${monthPct}% of the month left. ${label}.`}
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
      <View style={styles.legend}>
        <View style={styles.key}>
          <View style={[styles.swatch, { backgroundColor: ahead ? colors.green : colors.statusTight }]} />
          <Text style={styles.keyText}>Money left {moneyPct}%</Text>
        </View>
        <View style={styles.key}>
          <View style={styles.tick} />
          <Text style={styles.keyText}>Month left {monthPct}%</Text>
        </View>
      </View>
      <Text style={[styles.pace, { color: ahead ? colors.greenText : colors.textDark }]}>
        {ahead
          ? `Your money is outlasting the month by ${formatRand(aheadBy)}.`
          : `Spend ${formatRand(-aheadBy)} less before payday to catch up.`}
      </Text>
      {note ? <Text style={[styles.keyText, { marginTop: 2 }]}>{note}</Text> : null}
    </Pressable>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    track: { height: 12, borderRadius: 6, backgroundColor: colors.hairline, marginTop: 14 },
    fill: { height: 12, borderRadius: 6 },
    marker: { position: 'absolute', top: -6, width: 4, height: 24, marginLeft: -2, borderRadius: 2, backgroundColor: colors.textDark },
    legend: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 12 },
    key: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    swatch: { width: 14, height: 8, borderRadius: 4 },
    tick: { width: 3, height: 14, borderRadius: 2, backgroundColor: colors.textDark },
    keyText: { ...t.caption, color: colors.textMedium },
    pace: { ...t.label, marginTop: 8 },
  });
}
