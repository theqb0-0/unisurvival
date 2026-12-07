import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';
import type { CategoryKey } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';

export type TileTone = CategoryKey | 'lime' | 'neutral';

type Props = {
  Icon: LucideIcon;
  /** A category key gives that category's colour. lime is for the main action. */
  tone?: TileTone;
  /** solid: strong colour (quick actions, selected). soft: tinted (list rows). */
  fill?: 'solid' | 'soft';
  size?: number;
  /** Round instead of a rounded square. */
  round?: boolean;
};

/** Coloured square that holds an icon. Decorative, so hidden from screen readers. */
export function IconTile({ Icon, tone = 'neutral', fill = 'soft', size = 44, round }: Props) {
  const { colors, cats } = useTheme();
  let bg: string;
  let ink: string;
  if (tone === 'lime') {
    bg = fill === 'solid' ? colors.lime : colors.softGreen;
    ink = fill === 'solid' ? colors.onLime : colors.greenText;
  } else if (tone === 'neutral') {
    bg = fill === 'solid' ? colors.primary : colors.cardRaised;
    ink = fill === 'solid' ? colors.onPrimary : colors.textDark;
  } else {
    const c = cats[tone];
    bg = fill === 'solid' ? c.solid : c.soft;
    ink = fill === 'solid' ? c.on : c.ink;
  }
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{
        width: size,
        height: size,
        borderRadius: round ? size / 2 : size * 0.34,
        backgroundColor: bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon size={size >= 64 ? 30 : Math.round(size * 0.46)} color={ink} strokeWidth={2.2} />
    </View>
  );
}
