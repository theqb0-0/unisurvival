import { StyleProp, Text, TextStyle } from 'react-native';
import { formatRand } from '../../lib/format';
import { useTheme } from '../../theme/ThemeContext';
import { amountFont, amountSize } from '../../theme/tokens';

type Props = {
  value: number | string | null | undefined;
  size?: keyof typeof amountSize;
  /** default: body text. positive: money coming in. muted: secondary. onHero: cream on the charcoal hero. lime: the hero number. */
  tone?: 'default' | 'positive' | 'muted' | 'onHero' | 'lime';
  /** Show a + in front (money coming in). */
  plus?: boolean;
  cents?: boolean;
  style?: StyleProp<TextStyle>;
};

/** A rand amount in Sora with tabular figures. Never red. */
export function Amount({ value, size = 'md', tone = 'default', plus, cents, style }: Props) {
  const { colors } = useTheme();
  const color = {
    default: colors.textDark,
    positive: colors.greenText,
    muted: colors.textMedium,
    onHero: colors.heroText,
    lime: colors.lime,
  }[tone];
  const text = `${plus ? '+' : ''}${formatRand(value, { cents })}`;
  return (
    <Text
      style={[amountFont, amountSize[size], { color }, style]}
      numberOfLines={1}
      adjustsFontSizeToFit={size === 'hero' || size === 'xl'}
      // Big numbers grow with the phone's font size but shrink to fit instead of clipping.
      maxFontSizeMultiplier={size === 'hero' ? 1.4 : size === 'xl' ? 1.6 : undefined}
      minimumFontScale={0.5}
      accessibilityLabel={`${plus ? 'plus ' : ''}${text.replace('+', '')}`}
    >
      {text}
    </Text>
  );
}
