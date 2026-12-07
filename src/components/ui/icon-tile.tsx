import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';
import type { CategoryKey } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { GradIcon } from './grad-icon';

export type TileTone = CategoryKey | 'lime' | 'neutral';

type Props = {
  Icon: LucideIcon;
  /** Only matters for solid tiles: lime for the main action, neutral for charcoal, a category for its colour. */
  tone?: TileTone;
  /**
   * solid: a filled tile (the one loud action, a selected choice).
   * soft / outline: no tile at all, just the icon in the shared gradient.
   */
  fill?: 'solid' | 'soft' | 'outline';
  /** The space the icon takes. */
  size?: number;
  /** Round instead of a rounded square (solid only). */
  round?: boolean;
};

/** An icon in its slot. Decorative, so hidden from screen readers. */
export function IconTile({ Icon, tone = 'neutral', fill = 'soft', size = 44, round }: Props) {
  const { colors, cats } = useTheme();
  const box = { width: size, height: size, alignItems: 'center' as const, justifyContent: 'center' as const };

  if (fill !== 'solid') {
    return (
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={box}>
        <GradIcon Icon={Icon} size={Math.round(size * (size >= 56 ? 0.58 : 0.62))} />
      </View>
    );
  }

  let bg: string;
  let ink: string;
  if (tone === 'lime') {
    bg = colors.lime;
    ink = colors.onLime;
  } else if (tone === 'neutral') {
    bg = colors.primary;
    ink = colors.onPrimary;
  } else {
    bg = cats[tone].solid;
    ink = cats[tone].on;
  }
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[box, { borderRadius: round ? size / 2 : size * 0.34, backgroundColor: bg }]}
    >
      <Icon size={size >= 64 ? 28 : Math.round(size * 0.46)} color={ink} strokeWidth={2.2} />
    </View>
  );
}
