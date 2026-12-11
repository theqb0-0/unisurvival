import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Button, LogoMark, Wordmark } from '../../components/ui';
import { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { fonts, space } from '../../theme/tokens';

/**
 * First screen for signed-out people. The lime brand surface (the MTN lesson: one colour, owned fully),
 * a big line, then a strong button paired with a quiet one.
 */
export default function SplashScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.fill}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
        <Defs>
          <LinearGradient id="brand" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.brandFrom} />
            <Stop offset="1" stopColor={colors.brandTo} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#brand)" />
      </Svg>
      <SafeAreaView style={styles.container}>
        <View style={styles.content}>
          <LogoMark size={72} color={colors.deep} />
          <Wordmark height={40} tone="onLime" />
          <Text style={styles.tagline} accessibilityRole="header">
            {'Make the\nmonth last.'}
          </Text>
          <Text style={styles.sub}>See how many days your money and food last, even when your allowance is late.</Text>
          <Text style={styles.edition}>Student edition</Text>
        </View>

        <View style={styles.bottom}>
          <Button label="Get started" variant="ink" block onPress={() => router.push('/onboarding/setup')} />
          <Button label="I already have an account" variant="inkOutline" block onPress={() => router.push('/onboarding/signin')} />
        </View>
      </SafeAreaView>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    fill: { flex: 1, backgroundColor: colors.brandTo },
    container: { flex: 1, justifyContent: 'space-between', paddingHorizontal: space.lg, paddingBottom: space.xl },
    content: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md },
    tagline: {
      fontFamily: 'Sora_800ExtraBold',
      fontSize: 44,
      lineHeight: 48,
      letterSpacing: -1.5,
      color: colors.deep,
      textAlign: 'center',
      marginTop: space.lg,
    },
    sub: { fontFamily: fonts.body, fontSize: 16, lineHeight: 22, color: colors.deep, textAlign: 'center', maxWidth: 280, marginTop: 4 },
    edition: { fontFamily: fonts.medium, fontSize: 15, color: colors.deep, opacity: 0.7 },
    bottom: { gap: space.sm },
  });
}
