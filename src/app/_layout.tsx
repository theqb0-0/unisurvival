import {
  Roboto_300Light,
  Roboto_400Regular,
  Roboto_500Medium,
  Roboto_700Bold,
  useFonts,
} from '@expo-google-fonts/roboto';
import { Sora_600SemiBold, Sora_700Bold, Sora_800ExtraBold } from '@expo-google-fonts/sora';
import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { AppLockGate } from '../components/app-lock';
import { LogSheetProvider } from '../components/log-sheet';
import { ThemeProvider } from '../theme/ThemeContext';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Roboto_300Light,
    Roboto_400Regular,
    Roboto_500Medium,
    Roboto_700Bold,
    Sora_600SemiBold,
    Sora_700Bold,
    Sora_800ExtraBold,
    ...Ionicons.font,
  });

  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    <ThemeProvider>
      <AppLockGate>
      <LogSheetProvider>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="tasks" />
          <Stack.Screen name="calendar" />
          <Stack.Screen name="grocery/shopping" />
          <Stack.Screen name="grocery/pantry" />
          <Stack.Screen name="onboarding/splash" />
          <Stack.Screen name="onboarding/problem" />
          <Stack.Screen name="onboarding/signup" />
          <Stack.Screen name="onboarding/verify" />
          <Stack.Screen name="onboarding/setup" />
          <Stack.Screen name="onboarding/cupboard" />
          <Stack.Screen name="onboarding/reveal" />
          <Stack.Screen name="dev/kit" />
        </Stack>
      </LogSheetProvider>
      </AppLockGate>
    </ThemeProvider>
  );
}