import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';

type Segment = { value: number; color: string };

type Props = {
  /** One value (0 to max) or several coloured segments that add up. */
  value?: number;
  segments?: Segment[];
  max: number;
  /** Fill colour when using value. Defaults to lime. */
  color?: string;
  height?: number;
  onHero?: boolean;
  accessibilityLabel?: string;
};

/** Progress or share bar. Use segments for "spoken for" splits. */
export function Bar({ value = 0, segments, max, color, height = 8, onHero, accessibilityLabel }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const parts = segments ?? [{ value, color: color ?? colors.green }];
  const safeMax = max > 0 ? max : 1;

  return (
    <View
      accessible={!!accessibilityLabel}
      accessibilityLabel={accessibilityLabel}
      style={[styles.track, { height, borderRadius: height / 2 }, onHero && { backgroundColor: colors.heroTrack }]}
    >
      {parts.map((p, i) => (
        <View
          key={i}
          style={{
            width: `${Math.max(0, Math.min(100, (p.value / safeMax) * 100))}%`,
            backgroundColor: p.color,
          }}
        />
      ))}
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    track: { flexDirection: 'row', overflow: 'hidden', backgroundColor: colors.hairline },
  });
}
