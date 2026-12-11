import { useEffect, useMemo, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { formatRand } from '../../lib/format';
import { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { type as t } from '../../theme/tokens';

type Props = {
  /** Share of the month's money already spent, 0 to 1. */
  spent: number;
  /** How far into the pay month today is, 0 to 1. */
  elapsed: number;
  /** "Day 8 of 31". */
  dayLabel: string;
  /** Rand ahead (positive) or behind (negative) an even pace. */
  aheadBy: number;
  /** When behind: what gets them to payday, e.g. "R25 a day gets you to payday". Never a verdict. */
  plan?: string;
  /** Right-hand caption, e.g. "Payday in 14 days". */
  note?: string;
  onPress?: () => void;
};

/**
 * The month at a glance. The marker is today, the fill is what you've spent.
 * Fill short of the marker: your money is outlasting the month.
 */
export function PaceBar({ spent, elapsed, dayLabel, aheadBy, plan, note, onPress }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const used = Math.max(0, Math.min(1, spent));
  const day = Math.max(0, Math.min(1, elapsed));
  const grow = useRef(new Animated.Value(0)).current;
  const ahead = aheadBy >= 0;

  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then(reduce => {
      if (cancelled) return;
      if (reduce) grow.setValue(used);
      else Animated.timing(grow, { toValue: used, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    });
    return () => {
      cancelled = true;
    };
  }, [grow, used]);

  const status = ahead ? `${formatRand(aheadBy)} ahead of plan` : (plan ?? 'Stick to the plan');

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={`${Math.round(used * 100)}% of your money spent, ${dayLabel}. ${status}.`}
      accessibilityHint={onPress ? 'Opens your calendar' : undefined}
    >
      <View style={styles.row}>
        <Text style={[styles.status, { color: ahead ? colors.greenText : colors.textDark }]}>{status}</Text>
        {note ? <Text style={styles.caption}>{note}</Text> : null}
      </View>
      <View style={styles.track}>
        <Animated.View style={[styles.fill, { width: grow.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
        <View style={[styles.marker, { left: `${day * 100}%` }]} />
      </View>
      <View style={styles.row}>
        <View style={styles.key}>
          <View style={styles.swatch} />
          <Text style={styles.caption}>Spent {Math.round(used * 100)}%</Text>
        </View>
        <View style={styles.key}>
          <View style={styles.tick} />
          <Text style={styles.caption}>{dayLabel}</Text>
        </View>
      </View>
    </Pressable>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
    status: { ...t.label, fontFamily: t.h3.fontFamily },
    track: { height: 12, borderRadius: 6, backgroundColor: colors.hairline, marginTop: 14, marginBottom: 12 },
    // Lime stays the fill; a darker lime edge keeps it visible against the track (WCAG 1.4.11).
    fill: { height: 12, borderRadius: 6, backgroundColor: colors.green, borderWidth: 1.5, borderColor: colors.greenText },
    marker: { position: 'absolute', top: -5, width: 3, height: 22, marginLeft: -2, borderRadius: 2, backgroundColor: colors.textDark },
    key: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    swatch: { width: 14, height: 8, borderRadius: 4, backgroundColor: colors.green, borderWidth: 1, borderColor: colors.greenText },
    tick: { width: 3, height: 14, borderRadius: 2, backgroundColor: colors.textDark },
    caption: { ...t.caption, color: colors.textMedium },
  });
}
