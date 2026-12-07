import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { fonts, HIT, radius } from '../../theme/tokens';

type Props<T extends string> = {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
};

/** Two to four views of the same thing, side by side. */
export function Segmented<T extends string>({ options, value, onChange, accessibilityLabel }: Props<T>) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <View style={styles.track} accessibilityRole="tablist" accessibilityLabel={accessibilityLabel}>
      {options.map(o => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[styles.seg, active && styles.segActive]}
          >
            <Text style={[styles.label, active && styles.labelActive]} numberOfLines={1}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    track: {
      flexDirection: 'row',
      backgroundColor: colors.cardRaised,
      borderRadius: radius.md + 2,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 3,
    },
    seg: { flex: 1, minHeight: HIT - 4, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
    segActive: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
    label: { fontFamily: fonts.medium, fontSize: 14, color: colors.textMedium },
    labelActive: { color: colors.textDark, fontFamily: fonts.bold },
  });
}
