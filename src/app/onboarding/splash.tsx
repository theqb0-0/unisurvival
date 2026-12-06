import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';

export default function SplashScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <SafeAreaView style={styles.container}>

      <View style={styles.content}>
        <View style={styles.mark}>
          <Text style={styles.markText}>U</Text>
        </View>
        <Text style={styles.appName}>UniSurvival</Text>
        <Text style={styles.tagline}>Make it last.</Text>
      </View>

      <View style={styles.bottom}>
        <TouchableOpacity
          style={styles.ctaBtn}
          onPress={() => router.push('/onboarding/problem')}
          accessibilityRole="button"
        >
          <Text style={styles.ctaBtnText}>Get started</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.secondaryBtn}
          onPress={() => router.push('/onboarding/signin')}
          accessibilityRole="button"
        >
          <Text style={styles.secondaryBtnText}>I already have an account</Text>
        </TouchableOpacity>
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
      paddingHorizontal: 24,
      paddingBottom: 40,
    },
    content: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
    },
    mark: {
      width: 56,
      height: 56,
      backgroundColor: colors.green,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 8,
    },
    markText: {
      fontSize: 28,
      fontFamily: 'Roboto_700Bold',
      color: colors.deep,
    },
    appName: {
      fontSize: 32,
      fontFamily: 'Roboto_700Bold',
      color: colors.onDeepTitle,
      letterSpacing: -0.5,
    },
    tagline: {
      fontSize: 14,
      fontFamily: 'Roboto_300Light',
      color: colors.onDeep,
      letterSpacing: 0.5,
    },
    bottom: {
      gap: 12,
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
    secondaryBtn: {
      minHeight: 48,
      justifyContent: 'center',
      alignItems: 'center',
    },
    secondaryBtnText: {
      fontSize: 15,
      fontFamily: 'Roboto_500Medium',
      color: colors.onDeep,
    },
  });
}
