import { useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ThemeColors } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { fonts, HIT, type as t } from '../theme/tokens';

type Props = {
  title: string;
  sub?: string;
  /** e.g. { current: 1, total: 3 } shows a three-segment progress bar */
  step?: { current: number; total: number };
  showBack?: boolean;
  onBack?: () => void;
};

/** One header for every onboarding form screen: back, progress, title, subtitle. */
export function OnboardingHeader({ title, sub, step, showBack = true, onBack }: Props) {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.wrap}>
      <View style={styles.topRow}>
        {showBack ? (
          <Pressable
            onPress={onBack ?? (() => router.back())}
            hitSlop={8}
            style={styles.back}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <ChevronLeft size={26} color={colors.textDark} strokeWidth={2.2} />
          </Pressable>
        ) : (
          <View style={styles.spacer} />
        )}
        {step && (
          <View
            style={styles.steps}
            accessibilityLabel={`Step ${step.current} of ${step.total}`}
            accessible
          >
            {Array.from({ length: step.total }).map((_, i) => (
              <View key={i} style={[styles.seg, i < step.current && styles.segOn]} />
            ))}
          </View>
        )}
        <View style={styles.spacer} />
      </View>
      <Text style={styles.title} accessibilityRole="header">{title}</Text>
      {sub ? <Text style={styles.sub}>{sub}</Text> : null}
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrap: { paddingHorizontal: 20, paddingTop: 8 },
    topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28 },
    back: {
      width: HIT,
      height: HIT,
      borderRadius: HIT / 2,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
      alignItems: 'center',
      justifyContent: 'center',
    },
    spacer: { width: HIT, height: HIT },
    steps: { flexDirection: 'row', gap: 6, flex: 1, maxWidth: 168, marginHorizontal: 16 },
    seg: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.hairline },
    segOn: { backgroundColor: colors.green },
    title: { ...t.title, fontFamily: fonts.heading, color: colors.textDark, marginBottom: 8 },
    sub: { ...t.body, color: colors.textMedium, marginBottom: 8 },
  });
}
