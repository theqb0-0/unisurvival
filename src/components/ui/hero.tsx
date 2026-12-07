import { ReactNode, useId, useMemo } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { radius, space } from '../../theme/tokens';

type Props = {
  children: ReactNode;
  /** Turn the lime glow off for quieter heroes (Money, Food). */
  glow?: boolean;
  style?: StyleProp<ViewStyle>;
};

/**
 * The charcoal card that holds the one number that matters on a screen.
 * Charcoal in both modes, with a soft lime glow in the top right. The only place gradients are allowed.
 */
export function Hero({ children, glow = true, style }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const id = useId().replace(/:/g, '');

  return (
    <View style={[styles.hero, style]}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
        <Defs>
          <LinearGradient id={`base${id}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors.heroFrom} />
            <Stop offset="1" stopColor={colors.heroTo} />
          </LinearGradient>
          <RadialGradient id={`glow${id}`} cx="92%" cy="0%" rx="70%" ry="80%" fx="92%" fy="0%">
            <Stop offset="0" stopColor={colors.heroGlow} stopOpacity={0.28} />
            <Stop offset="1" stopColor={colors.heroGlow} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#base${id})`} />
        {glow ? <Rect width="100%" height="100%" fill={`url(#glow${id})`} /> : null}
      </Svg>
      {children}
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    hero: {
      backgroundColor: colors.hero,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.heroBorder,
      padding: space.md + 4,
      overflow: 'hidden',
    },
  });
}
