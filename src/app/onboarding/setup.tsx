import { useRouter } from 'expo-router';
import { ComponentRef, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { OnboardingHeader } from '../../components/onboarding-header';
import { PrimaryButton } from '../../components/primary-button';
import { ordinal } from '../../lib/format';
import { supabase } from '../../lib/supabase';
import { markCheckin } from '../../lib/recap';
import { setPendingSetup } from '../../lib/prefs';

const PAYDAY_PRESETS = [1, 7, 15, 25];
import { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { mapAuthError } from '../../lib/auth-helpers';

export default function SetupScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const allowanceRef = useRef<ComponentRef<typeof TextInput>>(null);
  const paydayRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [allowance, setAllowance] = useState('');
  const [payday, setPayday] = useState('');
  const [allowanceFocused, setAllowanceFocused] = useState(false);
  const [paydayFocused, setPaydayFocused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);

  const handleSetup = async () => {
    setInlineError(null);

    if (!allowance.trim()) {
      setInlineError('How much do you receive each month?');
      return;
    }
    if (!payday.trim()) {
      setInlineError('Which day of the month does it arrive?');
      return;
    }

    const allowanceNum = parseFloat(allowance);
    const paydayNum = parseInt(payday, 10);
    if (Number.isNaN(allowanceNum) || allowanceNum <= 0) {
      setInlineError('Enter a valid allowance amount.');
      return;
    }
    if (Number.isNaN(paydayNum) || paydayNum < 1 || paydayNum > 31) {
      setInlineError('Payday needs to be a day between 1 and 31.');
      return;
    }

    setLoading(true);

    const { data: { user } } = await supabase.auth.getUser();

    // Value first: before sign-up, keep the answers on the phone and show what they mean.
    if (!user) {
      await setPendingSetup({ name: '', allowance: allowanceNum, payday: paydayNum });
      // Your first check-in counts from today (honest endowed progress).
      await markCheckin();
      setLoading(false);
      router.push('/onboarding/reveal');
      return;
    }

    const { error } = await supabase
      .from('profiles')
      .update({
        allowance: allowanceNum,
        payday: paydayNum,
      })
      .eq('id', user.id);

    if (error) {
      setLoading(false);
      setInlineError(mapAuthError(error.message));
      return;
    }

    const now = new Date();
    const { error: budgetError } = await supabase
      .from('budgets')
      .insert({
        user_id: user.id,
        month: now.getMonth() + 1,
        year: now.getFullYear(),
        allowance: allowanceNum,
        spent: 0,
      });

    setLoading(false);

    if (budgetError) {
      setInlineError(mapAuthError(budgetError.message));
      return;
    }

    // The cupboard step now waits for the first visit to Food.
    router.replace('/(tabs)');
  };

  return (
    <SafeAreaView style={styles.container}>
      <OnboardingHeader
        title="Let's see your month."
        sub="Two things, 20 seconds. No sign-up yet."
        step={{ current: 1, total: 4 }}
      />

      <View style={styles.body}>
        <Text style={styles.label}>Monthly allowance</Text>
        <Pressable
          onPress={() => allowanceRef.current?.focus()}
          style={[styles.inputRow, allowanceFocused && styles.inputRowFocused]}
        >
          <Text style={styles.prefix}>R</Text>
          <TextInput
            ref={allowanceRef}
            style={[styles.input, { flex: 1 }]}
            placeholder="1500"
            placeholderTextColor={colors.muted}
            keyboardType="decimal-pad"
            value={allowance}
            onChangeText={setAllowance}
            onFocus={() => setAllowanceFocused(true)}
            onBlur={() => setAllowanceFocused(false)}
          />
        </Pressable>

        <Text style={styles.label}>Money arrives on the</Text>
        <View style={styles.presetRow}>
          {PAYDAY_PRESETS.map(d => {
            const on = payday === String(d);
            return (
              <Pressable
                key={d}
                onPress={() => setPayday(String(d))}
                style={[styles.preset, on && styles.presetOn]}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`The ${ordinal(d)}`}
              >
                <Text style={[styles.presetText, on && styles.presetTextOn]}>{ordinal(d)}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={styles.orDay}>Or type the day</Text>
        <Pressable
          onPress={() => paydayRef.current?.focus()}
          style={[styles.inputRow, paydayFocused && styles.inputRowFocused]}
        >
          <TextInput
            ref={paydayRef}
            style={styles.input}
            placeholder="1"
            placeholderTextColor={colors.muted}
            keyboardType="number-pad"
            maxLength={2}
            value={payday}
            onChangeText={setPayday}
            onFocus={() => setPaydayFocused(true)}
            onBlur={() => setPaydayFocused(false)}
          />
          <Text style={styles.suffix}>of each month</Text>
        </Pressable>

        {inlineError ? (
          <Text style={styles.inlineError}>{inlineError}</Text>
        ) : null}

        <Text style={styles.hint}>
          You can change these any time in Me.
        </Text>

        <PrimaryButton
          label="Show me my month"
          onPress={handleSetup}
          loading={loading}
          style={{ marginTop: 28 }}
        />
      </View>
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.canvas },
    greenHeader: {
      backgroundColor: colors.green,
      paddingHorizontal: 24,
      paddingTop: 20,
      paddingBottom: 32,
      gap: 6,
    },
    step: {
      fontSize: 12, fontFamily: 'Roboto_400Regular',
      color: colors.onAccentMuted,
      letterSpacing: 0.8, textTransform: 'uppercase',
    },
    title: {
      fontSize: 24, fontFamily: 'Roboto_700Bold',
      color: colors.onAccent, letterSpacing: -0.3,
    },
    sub: {
      fontSize: 13, fontFamily: 'Roboto_400Regular',
      color: colors.onAccentMuted,
    },
    body: { flex: 1, paddingHorizontal: 20, paddingTop: 8 },
    label: {
      fontSize: 15, fontFamily: 'Roboto_500Medium',
      color: colors.textDark, marginBottom: 8, marginTop: 20,
    },
    presetRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
    preset: {
      flex: 1, minHeight: 52, borderRadius: 999, alignItems: 'center', justifyContent: 'center',
      borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card,
    },
    presetOn: { backgroundColor: colors.textDark, borderColor: colors.textDark },
    presetText: { fontSize: 16, fontFamily: 'Roboto_500Medium', color: colors.textDark },
    presetTextOn: { color: colors.canvas },
    orDay: { fontSize: 15, fontFamily: 'Roboto_400Regular', color: colors.muted, marginTop: 12 },
    inputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      minHeight: 52,
      paddingHorizontal: 18,
      borderRadius: 16,
      borderWidth: 1.5,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    inputRowFocused: {
      borderColor: colors.textDark,
    },
    prefix: {
      fontSize: 20, fontFamily: 'Sora_700Bold', color: colors.textDark,
    },
    suffix: {
      fontSize: 16, fontFamily: 'Roboto_400Regular', color: colors.grey,
    },
    input: {
      flex: 1,
      minWidth: 0,
      fontSize: 17,
      fontFamily: 'Roboto_400Regular',
      color: colors.textDark,
      padding: 0,
    },
    inlineError: {
      marginTop: 12,
      fontSize: 15,
      fontFamily: 'Roboto_400Regular',
      color: colors.grey,
      lineHeight: 18,
    },
    hint: {
      fontSize: 15, fontFamily: 'Roboto_400Regular',
      color: colors.muted, marginTop: 12,
    },
    ctaBtn: {
      backgroundColor: colors.deep, borderRadius: 14,
      paddingVertical: 16, alignItems: 'center', marginTop: 36,
    },
    ctaBtnText: {
      fontSize: 15, fontFamily: 'Roboto_700Bold', color: colors.onDeep,
    },
  });
}