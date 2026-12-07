import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../../theme/ThemeContext';
import { MARK_RING, WORDMARK_BAR, WORDMARK_LETTERS, WORDMARK_VIEWBOX } from './logo-paths';

type Tone = 'auto' | 'onDark' | 'onLight' | 'onLime';

/** The notched O. Lime ring by default. */
export function LogoMark({ size = 40, color }: { size?: number; color?: string }) {
  const { colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel="Outlast">
      <Path d={MARK_RING} stroke={color ?? colors.lime} strokeWidth={15} fill="none" />
    </Svg>
  );
}

/**
 * The long-t wordmark. Height sets the size; width follows the 4188:800 ratio.
 * tone: 'onDark' for charcoal or hero surfaces, 'onLight' for cream or white, 'onLime' for the lime brand surface, 'auto' follows the theme.
 */
export function Wordmark({ height = 28, tone = 'auto' }: { height?: number; tone?: Tone }) {
  const { colors, mode } = useTheme();
  const dark = tone === 'onDark' || (tone === 'auto' && mode === 'dark');
  const letters = dark ? colors.heroText : colors.deep;
  const bar = tone === 'onLime' ? colors.deep : dark ? colors.lime : colors.green;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Outlast">
      <Svg height={height} width={(height * 4188) / 800} viewBox={WORDMARK_VIEWBOX}>
        <Path d={WORDMARK_LETTERS} fill={letters} />
        <Path d={WORDMARK_BAR} fill={bar} />
      </Svg>
    </View>
  );
}
