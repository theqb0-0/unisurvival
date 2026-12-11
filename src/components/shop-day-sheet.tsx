import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { setShopDay, ShopDay, WEEKDAYS } from '../lib/prefs';
import { ThemeColors } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { space, type as t } from '../theme/tokens';
import { Button, Chip, Sheet } from './ui';

const TIMES = [
  { hour: 9, label: 'Morning' },
  { hour: 13, label: 'Lunchtime' },
  { hour: 17, label: 'After class' },
];

export function shopDayLabel(d: NonNullable<ShopDay>) {
  const time = TIMES.find(x => x.hour === d.hour)?.label.toLowerCase() ?? `${d.hour}:00`;
  return `${WEEKDAYS[d.weekday]}, ${time}`;
}

/**
 * "When will you shop this week?" Naming a day and time makes the plan far more likely to happen
 * (implementation intentions). On that day Home shows a shop-day card, and a reminder if reminders are on.
 */
export function ShopDaySheet({
  visible,
  value,
  onClose,
  onSaved,
}: {
  visible: boolean;
  value: ShopDay;
  onClose: () => void;
  onSaved: (d: ShopDay) => void;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [weekday, setWeekday] = useState<number | null>(value?.weekday ?? null);
  const [hour, setHour] = useState(value?.hour ?? 13);

  useEffect(() => {
    if (visible) {
      setWeekday(value?.weekday ?? null);
      setHour(value?.hour ?? 13);
    }
  }, [visible, value]);

  const save = async () => {
    const d = weekday === null ? null : { weekday, hour };
    await setShopDay(d);
    onSaved(d);
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="When will you shop this week?"
      footer={
        <View style={{ gap: space.xs }}>
          <Button label={weekday === null ? 'Pick a day' : `Shop on ${WEEKDAYS[weekday]}`} block disabled={weekday === null} onPress={save} />
          {value ? <Button label="Clear shop day" variant="ghost" block onPress={async () => {
            await setShopDay(null);
            onSaved(null);
          }} /> : null}
        </View>
      }
    >
      <Text style={styles.body}>People who pick a day and time actually go. On that day Outlast puts your list on Home.</Text>
      <Text style={styles.label}>Day</Text>
      <View style={styles.chips} accessibilityRole="radiogroup">
        {[1, 2, 3, 4, 5, 6, 0].map(d => (
          <Chip key={d} label={WEEKDAYS[d].slice(0, 3)} role="radio" selected={weekday === d} onPress={() => setWeekday(d)} accessibilityLabel={WEEKDAYS[d]} />
        ))}
      </View>
      <Text style={styles.label}>Time</Text>
      <View style={styles.chips} accessibilityRole="radiogroup">
        {TIMES.map(x => (
          <Chip key={x.hour} label={x.label} role="radio" selected={hour === x.hour} onPress={() => setHour(x.hour)} />
        ))}
      </View>
    </Sheet>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    body: { ...t.body, color: colors.textMedium },
    label: { ...t.label, color: colors.textDark, marginTop: space.md, marginBottom: space.xs },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  });
}
