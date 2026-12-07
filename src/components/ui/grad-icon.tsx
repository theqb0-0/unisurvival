import type { LucideIcon } from 'lucide-react-native';
import { useId } from 'react';
import { Defs, LinearGradient, Stop } from 'react-native-svg';
import { useTheme } from '../../theme/ThemeContext';

type Props = { Icon: LucideIcon; size?: number; strokeWidth?: number };

/**
 * Lucide icon with a gradient stroke (lime to teal), the MTN and Instagram trick.
 * One gradient everywhere, so a screen of icons reads as one colour, with no tile behind it.
 */
export function GradIcon({ Icon, size = 28, strokeWidth = 1.9 }: Props) {
  const { colors } = useTheme();
  const id = `g${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <Icon size={size} strokeWidth={strokeWidth} color={`url(#${id})`}>
      <Defs>
        <LinearGradient id={id} gradientUnits="userSpaceOnUse" x1="2" y1="2" x2="22" y2="22">
          <Stop offset="0" stopColor={colors.iconFrom} />
          <Stop offset="1" stopColor={colors.iconTo} />
        </LinearGradient>
      </Defs>
    </Icon>
  );
}
