import { ArrowLeft } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { router } from 'expo-router';
import { ReactNode, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { fonts, HIT, space, type as t } from '../../theme/tokens';

type HeaderProps = {
  title: string;
  /** Small line above the title, e.g. the month. */
  eyebrow?: string;
  /** Shows a back arrow. Pass true to go back, or a function. */
  back?: boolean | (() => void);
  /** Icon buttons or a link on the right. */
  right?: ReactNode;
};

/** Screen header: big Sora title on the left, actions on the right. No coloured bar. */
export function Header({ title, eyebrow, back, right }: HeaderProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const onBack = typeof back === 'function' ? back : () => router.back();

  return (
    <View style={styles.wrap}>
      {back ? (
        <IconButton Icon={ArrowLeft} label="Go back" onPress={onBack} style={styles.back} />
      ) : null}
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
          <Text style={styles.title} accessibilityRole="header" numberOfLines={2}>
            {title}
          </Text>
        </View>
        {right ? <View style={styles.right}>{right}</View> : null}
      </View>
    </View>
  );
}

type IconButtonProps = {
  Icon: LucideIcon;
  label: string;
  onPress: () => void;
  /** filled: soft round background. plain: icon only. */
  variant?: 'filled' | 'plain';
  /** Small dot, e.g. unread. */
  badge?: boolean;
  style?: object;
};

/** 44pt round icon button with a screen reader label. */
export function IconButton({ Icon, label, onPress, variant = 'filled', badge, style }: IconButtonProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.iconBtn,
        variant === 'filled' && styles.iconBtnFilled,
        pressed && { opacity: 0.7 },
        style,
      ]}
    >
      <Icon size={22} color={colors.textDark} strokeWidth={2} />
      {badge ? <View style={styles.badge} /> : null}
    </Pressable>
  );
}

type SectionProps = {
  title: string;
  /** Link on the right, e.g. "See all". */
  action?: { label: string; onPress: () => void };
};

/** Heading for a block inside a screen, with an optional link. */
export function SectionHeader({ title, action }: SectionProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {title}
      </Text>
      {action ? (
        <Pressable onPress={action.onPress} accessibilityRole="link" hitSlop={10} style={styles.sectionAction}>
          <Text style={styles.sectionActionText}>{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrap: { paddingHorizontal: space.md, paddingTop: space.xs, paddingBottom: space.sm },
    back: { marginLeft: -space.xs, marginBottom: space.xxs },
    row: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
    eyebrow: { ...t.label, color: colors.textMedium, marginBottom: 2 },
    title: { ...t.title, color: colors.textDark },
    right: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
    iconBtn: {
      width: HIT,
      height: HIT,
      borderRadius: HIT / 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconBtnFilled: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
    badge: {
      position: 'absolute',
      top: 10,
      right: 11,
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.green,
      borderWidth: 1.5,
      borderColor: colors.card,
    },
    section: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: space.lg,
      marginBottom: space.xs,
    },
    sectionTitle: { ...t.h3, color: colors.textDark },
    sectionAction: { minHeight: HIT, justifyContent: 'center' },
    sectionActionText: { fontFamily: fonts.medium, fontSize: 14, color: colors.greenText },
  });
}
