import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ThemeColors } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';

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
            <Ionicons name="chevron-back" size={22} color={colors.textDark} />
          </Pressable>
        ) : (
          <View style={styles.back} />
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
        <View style={styles.back} />
      </View>
      <Text style={styles.title} accessibilityRole="header">{title}</Text>
      {sub ? <Text style={styles.sub}>{sub}</Text> : null}
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrap: { paddingHorizontal: 24, paddingTop: 8 },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 24,
    },
    back: {
      width: 44,
      height: 44,
      marginLeft: -10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    steps: { flexDirection: 'row', gap: 6, flex: 1, maxWidth: 160 },
    seg: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.hairline },
    segOn: { backgroundColor: colors.green },
    title: {
      fontSize: 30,
      fontFamily: 'Roboto_700Bold',
      color: colors.textDark,
      letterSpacing: -0.5,
      marginBottom: 8,
    },
    sub: {
      fontSize: 15,
      fontFamily: 'Roboto_400Regular',
      color: colors.textMedium,
      lineHeight: 22,
      marginBottom: 8,
    },
  });
}
