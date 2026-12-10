import { useRouter } from 'expo-router';
import { Bus, Utensils, Wifi } from 'lucide-react-native';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, IconTile } from '../../components/ui';
import { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { space, type as t } from '../../theme/tokens';

/** Second onboarding screen. Names the problem without a statistic, then hands off to sign-up. */
export default function ProblemScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.progress}>
        <View style={[styles.dot, styles.dotActive]} />
        <View style={styles.dot} />
      </View>

      <View style={styles.content}>
        <Text style={styles.head} accessibilityRole="header">
          The month is longer than the money.
        </Text>
        <View style={styles.steps}>
          <View style={styles.step}>
            <IconTile Icon={Utensils} tone="food" fill="solid" size={44} />
            <Text style={styles.stepText}>Food goes first.</Text>
          </View>
          <View style={styles.step}>
            <IconTile Icon={Bus} tone="transport" fill="solid" size={44} />
            <Text style={styles.stepText}>Then transport.</Text>
          </View>
          <View style={styles.step}>
            <IconTile Icon={Wifi} tone="data" fill="solid" size={44} />
            <Text style={styles.stepText}>Then data.</Text>
          </View>
        </View>
        <Text style={styles.body}>
          Then you borrow from someone who can't afford it either. Outlast shows what you can spend each day and how long your
          food lasts. Allowance late? It re-plans with you.
        </Text>
      </View>

      <Button label="I'm in. Let's make it last." variant="lime" block onPress={() => router.push('/onboarding/signup')} />
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.deep,
      paddingHorizontal: space.lg,
      paddingBottom: space.xl,
      paddingTop: space.md,
    },
    progress: { flexDirection: 'row', gap: 6, marginBottom: space.xxl },
    dot: { flex: 1, height: 3, backgroundColor: colors.onDeepIdle, borderRadius: 2 },
    dotActive: { backgroundColor: colors.lime },
    content: { flex: 1, justifyContent: 'center', gap: space.lg },
    head: { ...t.title, fontSize: 30, lineHeight: 36, color: colors.heroText },
    steps: { gap: space.sm },
    step: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
    stepText: { ...t.h3, color: colors.heroText },
    body: { ...t.body, color: colors.heroMuted },
  });
}
