import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';
import type { CategoryKey } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';

export type TileTone = CategoryKey | 'lime' | 'neutral';

type Props = {
  Icon: LucideIcon;
  /** A category key gives that category's colour. lime is for the main action. */
  tone?: TileTone;
  /**
   * solid: filled with the colour (the one loud action, a selected tile).
   * soft: neutral tile, colour only in the icon (list rows).
   * outline: card-coloured tile with a hairline border, colour only in the icon (quick actions).
   */
  fill?: 'solid' | 'soft' | 'outline';
  size?: number;
  /** Round instead of a rounded square. */
  round?: boolean;
};

/** Coloured square that holds an icon. Decorative, so hidden from screen readers. */
export function IconTile({ Icon, tone = 'neutral', fill = 'soft', size = 44, round }: Props) {
  const { colors, cats } = useTheme();
  // MTN lesson: tiles stay neutral and the colour lives in the icon. Only solid tiles fill with colour.
  const neutralBg = fill === 'outline' ? colors.card : colors.cardRaised;
  let bg: string;
  let ink: string;
  if (tone === 'lime') {
    bg = fill === 'solid' ? colors.lime : neutralBg;
    ink = fill === 'solid' ? colors.onLime : colors.greenText;
  } else if (tone === 'neutral') {
    bg = fill === 'solid' ? colors.primary : neutralBg;
    ink = fill === 'solid' ? colors.onPrimary : colors.textDark;
  } else {
    const c = cats[tone];
    bg = fill === 'solid' ? c.solid : neutralBg;
    ink = fill === 'solid' ? c.on : c.icon;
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
        borderWidth: fill === 'outline' ? 1 : 0,
        borderColor: colors.border,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon size={size >= 64 ? 28 : Math.round(size * 0.46)} color={ink} strokeWidth={2} />
    </View>
  );
}
