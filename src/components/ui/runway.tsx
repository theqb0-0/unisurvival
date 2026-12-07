import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import type { CategoryKey, ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';

type Props = {
  /** Days in this pay cycle, payday to payday. */
  days: number;
  /** Today's position in the cycle, 1 = the day after payday. */
  today: number;
  /** For each past day, the category you spent most on (null = nothing spent). Index 0 is day 1. */
  spent?: (CategoryKey | null | undefined)[];
  /** Days ahead with something due (debit order, debt, plan). Shown as a dot above the bar. */
  due?: number[];
  /** Tap a day. Gets the 1-based day in the cycle. */
  onPressDay?: (day: number) => void;
  /** onHero: on the charcoal hero. onCard: on a white or charcoal card. */
  surface?: 'onHero' | 'onCard';
  height?: number;
};

/**
 * The runway: your month as the days your money has to cover.
 * Past days take the colour of what you spent on (lime if you spent nothing).
 * Today is ringed. Days ahead are empty track.
 */
export function Runway({ days, today, spent = [], due = [], onPressDay, surface = 'onHero', height = 28 }: Props) {
  const { colors, cats } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const grow = useRef(new Animated.Value(0)).current;
  const [width, setWidth] = useState(0);
  const total = Math.max(1, Math.round(days));
  const now = Math.min(Math.max(1, Math.round(today)), total);
  const dueSet = useMemo(() => new Set(due), [due]);

  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then(reduce => {
      if (cancelled) return;
      if (reduce) grow.setValue(1);
      else
        Animated.timing(grow, {
          toValue: 1,
          duration: 700,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start();
    });
    return () => {
      cancelled = true;
    };
  }, [grow]);

  const track = surface === 'onHero' ? colors.heroTrack : colors.hairline;
  const ring = surface === 'onHero' ? colors.heroText : colors.textDark;
  const left = total - now;

  const handlePress = (x: number) => {
    if (!onPressDay || width <= 0) return;
    const day = Math.min(total, Math.max(1, Math.floor((x / width) * total) + 1));
    onPressDay(day);
  };

  const bars = Array.from({ length: total }, (_, i) => {
    const day = i + 1;
    const key = spent[i];
    let bg = track;
    if (day < now) bg = key ? cats[key].solid : colors.lime;
    if (day === now) bg = key ? cats[key].solid : ring;
    const start = (i / total) * 0.6;
    const scaleY = grow.interpolate({
      inputRange: [start, Math.min(1, start + 0.4)],
      outputRange: [0.15, 1],
      extrapolate: 'clamp',
    });
    const opacity = grow.interpolate({ inputRange: [start, Math.min(1, start + 0.2)], outputRange: [0, 1], extrapolate: 'clamp' });
    return (
      <View key={day} style={styles.slot}>
        <View style={[styles.dot, dueSet.has(day) && day >= now && { backgroundColor: colors.statusTight }]} />
        <Animated.View
          style={[
            styles.bar,
            { height, backgroundColor: bg, opacity, transform: [{ scaleY }] },
            day === now && [styles.today, { borderColor: surface === 'onHero' ? colors.lime : colors.green }],
          ]}
        />
      </View>
    );
  });

  return (
    <Pressable
      disabled={!onPressDay}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      onPress={e => handlePress(e.nativeEvent.locationX)}
      accessibilityRole={onPressDay ? 'button' : 'image'}
      accessibilityLabel={`Runway: day ${now} of ${total}. ${left} ${left === 1 ? 'day' : 'days'} to cover.`}
      accessibilityHint={onPressDay ? 'Opens that day in the calendar' : undefined}
      style={styles.row}
    >
      {bars}
    </Pressable>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, paddingVertical: 4 },
    slot: { flex: 1, alignItems: 'stretch', gap: 3 },
    dot: { alignSelf: 'center', width: 4, height: 4, borderRadius: 2, backgroundColor: 'transparent' },
    bar: { borderRadius: 4, transformOrigin: 'bottom' },
    today: { borderWidth: 2 },
  });
}
