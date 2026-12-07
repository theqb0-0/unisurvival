import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, LogoMark, Pill, Wordmark } from '../../components/ui';
import { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { space, type as t } from '../../theme/tokens';

/** First screen for signed-out people. Charcoal in both modes, like the app icon and splash. */
export default function SplashScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <LogoMark size={88} />
        <Wordmark height={44} tone="onDark" />
        <Pill label="Student edition" tone="lime" />
        <Text style={styles.tagline}>Make it last.</Text>
      </View>

      <View style={styles.bottom}>
        <Button label="Get started" variant="lime" block onPress={() => router.push('/onboarding/problem')} />
        <Button
          label="I already have an account"
          variant="onDark"
          block
          onPress={() => router.push('/onboarding/signin')}
        />
      </View>
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.deep,
      justifyContent: 'space-between',
      paddingHorizontal: space.lg,
      paddingBottom: space.xl,
    },
    content: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md },
    tagline: { ...t.h3, color: colors.heroMuted },
    bottom: { gap: space.xs },
  });
}
