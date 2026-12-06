import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ThemeColors } from '../../theme/colors';

/** Where the 59% figure comes from, shown under the stat. Fill this in before launch. */
const STAT_SOURCE = '';
import { useTheme } from '../../theme/ThemeContext';

export default function ProblemScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <SafeAreaView style={styles.container}>

      <View style={styles.progress}>
        <View style={[styles.progressDot, styles.progressDotActive]} />
        <View style={styles.progressDot} />
      </View>

      <View style={styles.content}>
        <Text style={styles.stat}>59%</Text>
        <Text style={styles.statHead}>
          of students run out before month end.
        </Text>
        {STAT_SOURCE ? <Text style={styles.source}>{STAT_SOURCE}</Text> : null}
        <Text style={styles.body}>
          Food goes first. Then transport. Then data. Then you borrow from
          someone who can't afford it either.{'\n\n'}
          UniSurvival was built so you're not that student this month.
        </Text>
      </View>

      <TouchableOpacity
        style={styles.ctaBtn}
        onPress={() => router.push('/onboarding/signup')}
        accessibilityRole="button"
      >
        <Text style={styles.ctaBtnText}>I'm in. Let's make it last.</Text>
      </TouchableOpacity>

    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.deep,
      paddingHorizontal: 24,
      paddingBottom: 40,
      paddingTop: 20,
    },
    progress: {
      flexDirection: 'row',
      gap: 6,
      marginBottom: 48,
    },
    progressDot: {
      flex: 1,
      height: 3,
      backgroundColor: colors.onDeepIdle,
      borderRadius: 2,
    },
    progressDotActive: {
      backgroundColor: colors.green,
    },
    content: {
      flex: 1,
      justifyContent: 'center',
      gap: 16,
    },
    stat: {
      fontSize: 72,
      fontFamily: 'Roboto_700Bold',
      color: colors.green,
      letterSpacing: -3,
      lineHeight: 76,
    },
    statHead: {
      fontSize: 20,
      fontFamily: 'Roboto_700Bold',
      color: colors.onDeepTitle,
      lineHeight: 28,
    },
    source: {
      fontSize: 12,
      fontFamily: 'Roboto_400Regular',
      color: colors.onDeepMuted,
    },
    body: {
      fontSize: 15,
      fontFamily: 'Roboto_400Regular',
      color: colors.onDeepMuted,
      lineHeight: 22,
      marginTop: 8,
    },
    ctaBtn: {
      backgroundColor: colors.green,
      borderRadius: 14,
      minHeight: 52,
      justifyContent: 'center',
      alignItems: 'center',
    },
    ctaBtnText: {
      fontSize: 16,
      fontFamily: 'Roboto_500Medium',
      color: colors.deep,
    },
  });
}
