import { useRouter } from 'expo-router';
import { CalendarDays, Shuffle } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { OnboardingHeader } from '../../components/onboarding-header';
import { Button, Chip, Field, IconTile } from '../../components/ui';
import { formatShortDate, ordinal } from '../../lib/format';
import { MoneySetup, saveMoneySetup, untilOptions } from '../../lib/money-setup';
import { setPendingSetup } from '../../lib/prefs';
import { markCheckin } from '../../lib/recap';
import { supabase } from '../../lib/supabase';
import { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { space, type as t } from '../../theme/tokens';

const PAYDAY_PRESETS = [1, 15, 25];

/**
 * Step 1: how your money works. Two kinds, no jargon:
 * money on a set day each month, or money that varies (or none coming in right now).
 * Before sign-up the answers stay on the phone; after sign-in they save straight to the profile.
 */
export default function SetupScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [kind, setKind] = useState<MoneySetup['incomeType'] | null>(null);
  const [amount, setAmount] = useState('');
  const [payday, setPayday] = useState('');
  const [until, setUntil] = useState<string>('none');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const options = useMemo(() => untilOptions(), []);

  const save = async () => {
    setError(null);
    if (!kind) return setError('Pick the one that fits you best.');
    const a = parseFloat(amount.replace(/\s/g, '').replace(',', '.'));
    if (kind === 'payday') {
      if (!(a > 0)) return setError('How much comes in each time?');
      const d = parseInt(payday, 10);
      if (!(d >= 1 && d <= 31)) return setError('Which day of the month does it arrive? A number from 1 to 31.');
    } else if (!(a >= 0) || amount.trim() === '') {
      return setError('How much do you have right now? R0 is fine.');
    }
    const setup: MoneySetup = {
      incomeType: kind,
      amount: a,
      payday: kind === 'payday' ? parseInt(payday, 10) : null,
      lastUntil: kind === 'flexible' ? options.find(o => o.key === until)?.date ?? null : null,
    };

    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    // Value first: before sign-up, keep the answers on the phone and show what they mean.
    if (!user) {
      await setPendingSetup({ ...setup, name: '' });
      // Your first check-in counts from today (honest endowed progress).
      await markCheckin();
      setLoading(false);
      router.push('/onboarding/reveal');
      return;
    }
    const err = await saveMoneySetup(user.id, setup, { restart: true });
    setLoading(false);
    if (err) return setError(err);
    router.replace('/(tabs)');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <OnboardingHeader title="How does your money work?" sub="20 seconds, no sign-up yet. You can change this any time." step={{ current: 1, total: 4 }} />

          <View style={styles.body}>
            {[
              {
                key: 'payday' as const,
                Icon: CalendarDays,
                title: 'Money comes in on a set day',
                body: 'A salary, allowance, bursary or grant, once a month.',
              },
              {
                key: 'flexible' as const,
                Icon: Shuffle,
                title: 'It varies, or nothing right now',
                body: 'Side jobs, freelancing, holidays, or living off what you have.',
              },
            ].map(o => {
              const on = kind === o.key;
              return (
                <Pressable
                  key={o.key}
                  onPress={() => {
                    setKind(o.key);
                    setError(null);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  style={[styles.option, on && styles.optionOn]}
                >
                  <IconTile Icon={o.Icon} tone="lime" fill={on ? 'solid' : 'soft'} size={40} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.optionTitle}>{o.title}</Text>
                    <Text style={styles.optionBody}>{o.body}</Text>
                  </View>
                </Pressable>
              );
            })}

            {kind === 'payday' ? (
              <View style={styles.fields}>
                <Field label="How much comes in?" money value={amount} onChangeText={setAmount} placeholder="0" maxLength={9} hint="What lands each payday, after deductions." />
                <Text style={styles.label}>Which day of the month?</Text>
                <View style={styles.chips}>
                  {PAYDAY_PRESETS.map(d => (
                    <Chip key={d} label={ordinal(d)} role="radio" selected={payday === String(d)} onPress={() => setPayday(String(d))} />
                  ))}
                </View>
                <Field label="Or type the day" value={payday} onChangeText={x => setPayday(x.replace(/[^0-9]/g, '').slice(0, 2))} keyboardType="number-pad" placeholder="1 to 31" maxLength={2} />
              </View>
            ) : kind === 'flexible' ? (
              <View style={styles.fields}>
                <Field label="How much do you have right now?" money value={amount} onChangeText={setAmount} placeholder="0" maxLength={9} hint="Add up what's in your accounts and wallet. R0 is fine." />
                <Text style={styles.label}>Make it last until (optional)</Text>
                <View style={styles.chips}>
                  {options.map(o => (
                    <Chip
                      key={o.key}
                      label={o.date && o.key === 'month' ? `${o.label} (${formatShortDate(o.date)})` : o.label}
                      role="radio"
                      selected={until === o.key}
                      onPress={() => setUntil(o.key)}
                    />
                  ))}
                </View>
                <Text style={styles.hint}>When money comes in, tap Money in and it adds on top.</Text>
              </View>
            ) : null}

            {error ? (
              <Text style={styles.error} accessibilityRole="alert">
                {error}
              </Text>
            ) : null}
            <Button label="Show me my money" block loading={loading} onPress={save} style={{ marginTop: space.lg }} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.canvas },
    content: { paddingBottom: space.xl },
    body: { paddingHorizontal: space.md + 4, paddingTop: space.md, gap: space.sm },
    option: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.sm,
      padding: space.md,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    optionOn: { borderColor: colors.textDark, borderWidth: 1.5 },
    optionTitle: { ...t.h3, color: colors.textDark },
    optionBody: { ...t.body, color: colors.textMedium, marginTop: 2 },
    fields: { marginTop: space.sm, gap: space.xs },
    label: { ...t.label, color: colors.textDark, marginTop: space.xs },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
    hint: { ...t.caption, color: colors.textMedium, marginTop: space.xs },
    error: { ...t.label, color: colors.danger, marginTop: space.sm },
  });
}
