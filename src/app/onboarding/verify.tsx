import { OtpInput } from '../../components/otp-input';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { OnboardingHeader } from '../../components/onboarding-header';
import { PrimaryButton } from '../../components/primary-button';
import { supabase } from '../../lib/supabase';
import { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { mapAuthError, profileNeedsSetup } from '../../lib/auth-helpers';
import { getPendingSetup, setHadSession, setPendingSetup } from '../../lib/prefs';

export default function VerifyScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { email, name, flow } = useLocalSearchParams<{
    email: string;
    name?: string;
    flow?: string;
  }>();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [timer, setTimer] = useState(60);
  const [canResend, setCanResend] = useState(false);
  const isSignup = flow === 'signup' || Boolean(name);

  useEffect(() => {
    if (timer <= 0) {
      setCanResend(true);
      return;
    }
    const interval = setInterval(() => {
      setTimer(prev => prev - 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [timer]);

  const handleVerify = useCallback(async (token: string) => {
    if (token.length < 6) {
      setInlineError('Enter the full 6-digit code.');
      return;
    }

    setLoading(true);
    setInlineError(null);

    const { data, error } = await supabase.auth.verifyOtp({
      email: email as string,
      token,
      type: 'email',
    });

    if (error) {
      setLoading(false);
      setInlineError('That code did not match. Try again.');
      return;
    }

    if (!data.user) {
      setLoading(false);
      setInlineError("Couldn't finish signing in. Ask for a new code and try again.");
      return;
    }

    const { data: existing } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .maybeSingle();

    if (!existing && isSignup && name?.trim()) {
      const { error: insertError } = await supabase.from('profiles').insert({
        id: data.user.id,
        name: String(name).trim(),
        phone: '',
        allowance: 0,
        payday: 1,
      });
      if (insertError && !insertError.message.includes('duplicate')) {
        setLoading(false);
        setInlineError(mapAuthError(insertError.message));
        return;
      }
    }

    // Value-first onboarding: the allowance and payday picked before sign-up are saved now.
    const pending = await getPendingSetup();
    // Never overwrite a returning person's month with answers typed before they signed in.
    if (pending && (isSignup || profileNeedsSetup(existing))) {
      const { error: setupError } = await supabase
        .from('profiles')
        .update({ allowance: pending.allowance, payday: pending.payday })
        .eq('id', data.user.id);
      if (setupError) {
        setLoading(false);
        setInlineError(`Signed in, but your month didn't save. ${setupError.message}`);
        return;
      }
      const now = new Date();
      const { error: budgetError } = await supabase
        .from('budgets')
        .insert({ user_id: data.user.id, month: now.getMonth() + 1, year: now.getFullYear(), allowance: pending.allowance, spent: 0 });
      // The budgets row is a legacy extra; a duplicate or missing table shouldn't block sign-in.
      if (budgetError && !budgetError.message.toLowerCase().includes('duplicate') && !budgetError.message.toLowerCase().includes('does not exist')) {
        setLoading(false);
        setInlineError(`Signed in, but your month didn't save. ${budgetError.message}`);
        return;
      }
      await setPendingSetup(null);
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .maybeSingle();

    setLoading(false);
    await setHadSession(true);

    if (profileError) {
      setInlineError(mapAuthError(profileError.message));
      return;
    }

    router.replace(profileNeedsSetup(profile) ? '/onboarding/setup' : '/(tabs)');
  }, [email, isSignup, name, router]);

  return (
    <SafeAreaView style={styles.container}>
      <OnboardingHeader
        title="Enter your code."
        step={isSignup ? { current: 4, total: 4 } : undefined}
      />

      <View style={styles.body}>
        <Text style={styles.sub}>
          {email ? <>We sent a 6-digit code to <Text style={styles.email}>{email}</Text>.{' '}</> : 'Check your inbox for a 6-digit code. '}
          <Text style={styles.edit} onPress={() => router.back()} accessibilityRole="link">Change email</Text>
        </Text>

        <OtpInput
          value={code}
          onChange={(v) => {
            setCode(v);
            setInlineError(null);
          }}
          onComplete={handleVerify}
          disabled={loading}
        />

        {inlineError ? (
          <Text style={styles.inlineError}>{inlineError}</Text>
        ) : null}

        <TouchableOpacity
          style={styles.resendBtn}
          disabled={!canResend}
          accessibilityRole="button"
          accessibilityState={{ disabled: !canResend }}
          onPress={async () => {
            if (!canResend) return;
            setInlineError(null);
            const { error: resendError } = await supabase.auth.signInWithOtp({
              email: email as string,
              options: { shouldCreateUser: isSignup },
            });
            if (resendError) {
              setInlineError(mapAuthError(resendError.message));
              return;
            }
            setTimer(60);
            setCanResend(false);
            setCode('');
          }}
        >
          <Text style={styles.resend}>
            {canResend
              ? <Text style={styles.resendLink}>Resend code</Text>
              : `Resend code in ${timer}s`}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.bottom}>
        <PrimaryButton
          label="Verify"
          onPress={() => handleVerify(code)}
          loading={loading}
          disabled={code.length < 6}
        />
      </View>
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.canvas },
    back: { paddingTop: 16, paddingBottom: 8 },
    backText: {
      fontSize: 14, fontFamily: 'Roboto_400Regular', color: colors.grey,
    },
    body: { flex: 1, paddingTop: 0, paddingHorizontal: 20 },
    email: { fontFamily: 'Roboto_500Medium', color: colors.textDark },
    resendBtn: { minHeight: 48, justifyContent: 'center', marginTop: 16 },
    title: {
      fontSize: 28, fontFamily: 'Roboto_700Bold',
      color: colors.textDark, letterSpacing: -0.5, marginBottom: 8,
    },
    sub: {
      fontSize: 16, fontFamily: 'Roboto_400Regular',
      color: colors.textMedium, marginBottom: 28, lineHeight: 24,
    },
    edit: { color: colors.greenText, fontFamily: 'Roboto_500Medium' },
    inlineError: {
      marginTop: 16,
      fontSize: 15,
      fontFamily: 'Roboto_400Regular',
      color: colors.grey,
      textAlign: 'center',
      lineHeight: 18,
    },
    resend: {
      fontSize: 15, fontFamily: 'Roboto_400Regular',
      color: colors.textMedium, textAlign: 'center',
    },
    resendLink: { color: colors.greenText, fontFamily: 'Roboto_500Medium' },
    bottom: { paddingBottom: 24, paddingHorizontal: 20 },
    ctaBtn: {
      backgroundColor: colors.deep, borderRadius: 14,
      paddingVertical: 16, alignItems: 'center',
    },
    ctaBtnText: {
      fontSize: 15, fontFamily: 'Roboto_700Bold', color: colors.onDeep,
    },
  });
}