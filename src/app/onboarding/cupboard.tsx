import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { OnboardingHeader } from '../../components/onboarding-header';
import { Button, Chip, Segmented } from '../../components/ui';
import { isMissingTable } from '../../lib/debit-orders';
import { suggestPortions } from '../../lib/grocery';
import { setFoodSetup } from '../../lib/month';
import { supabase } from '../../lib/supabase';
import type { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { space, type as t } from '../../theme/tokens';

/** Common student staples, with the usual pack size. One tap adds it to the pantry. */
const STAPLES: { name: string; quantity: number; unit: string }[] = [
  { name: 'Rice', quantity: 2, unit: 'kg' },
  { name: 'Mielie meal', quantity: 2.5, unit: 'kg' },
  { name: 'Pasta', quantity: 500, unit: 'g' },
  { name: 'Bread', quantity: 1, unit: 'loaf' },
  { name: 'Oats', quantity: 1, unit: 'kg' },
  { name: 'Eggs', quantity: 1, unit: 'dozen' },
  { name: 'Baked beans', quantity: 2, unit: 'tins' },
  { name: 'Pilchards', quantity: 1, unit: 'tin' },
  { name: 'Peanut butter', quantity: 1, unit: 'jar' },
  { name: 'Potatoes', quantity: 2, unit: 'kg' },
  { name: 'Cabbage', quantity: 1, unit: 'head' },
  { name: 'Milk', quantity: 1, unit: 'L' },
];

const PERISHABLE = new Set(['Bread', 'Cabbage', 'Milk']);

/**
 * The last start step: a quick win on day one. Tick what's in the cupboard and Food can say
 * how many days it covers straight away. Catered students skip food planning.
 */
export default function CupboardScreen() {
  const router = useRouter();
  // Opened from Food on the first visit, or (older flow) straight after setup.
  const { from } = useLocalSearchParams<{ from?: string }>();
  const fromFood = from === 'food';
  const done = () => (fromFood ? router.back() : router.replace('/(tabs)'));
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [cooks, setCooks] = useState<'cook' | 'res'>('cook');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = (name: string) =>
    setPicked(prev => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });

  const portions = STAPLES.filter(s => picked.has(s.name)).reduce(
    (sum, s) => sum + suggestPortions(s.name, s.quantity, s.unit).portions,
    0,
  );

  const finish = async () => {
    setError(null);
    setSaving(true);
    const setupErr = await setFoodSetup({ cooks: cooks === 'cook' });
    // A missing column only means the database is behind; the cupboard can still be saved.
    if (setupErr && !setupErr.startsWith('Your database needs')) {
      setSaving(false);
      return setError(setupErr);
    }
    if (cooks === 'cook' && picked.size) {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const rows = STAPLES.filter(s => picked.has(s.name)).map(s => {
          const p = suggestPortions(s.name, s.quantity, s.unit);
          return {
            user_id: user.id,
            name: s.name,
            quantity: s.quantity,
            unit: s.unit,
            category: p.category,
            portions_total: p.portions,
            portions_left: p.portions,
            perishable: PERISHABLE.has(s.name),
            best_before: null,
          };
        });
        let { error: err } = await supabase.from('pantry').insert(rows);
        if (err && isMissingTable(err)) {
          ({ error: err } = await supabase
            .from('pantry')
            .insert(rows.map(r => ({ user_id: r.user_id, name: r.name, quantity: r.quantity, unit: r.unit, days_remaining: 7 }))));
        }
        if (err) {
          setSaving(false);
          return setError(`Couldn't save your cupboard. ${err.message}`);
        }
      }
    }
    setSaving(false);
    done();
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <OnboardingHeader title="What's in your cupboard?" sub="Tap what you have. Outlast works out how long it lasts." showBack={fromFood} />

        <View style={styles.body}>
          <Text style={styles.label}>How do you eat?</Text>
          <Segmented
            options={[
              { value: 'cook', label: 'I cook' },
              { value: 'res', label: 'Meals are provided' },
            ]}
            value={cooks}
            onChange={setCooks}
          />

          {cooks === 'cook' ? (
            <>
              <Text style={[styles.label, { marginTop: space.lg }]}>In the cupboard now</Text>
              <View style={styles.chips}>
                {STAPLES.map(s => (
                  <Chip key={s.name} label={s.name} selected={picked.has(s.name)} onPress={() => toggle(s.name)} />
                ))}
              </View>
              <Text style={styles.result}>
                {picked.size
                  ? `That's about ${portions} meals. Fix amounts later in Food.`
                  : 'Nothing yet? Skip it and add food after your next shop.'}
              </Text>
            </>
          ) : (
            <Text style={[styles.result, { marginTop: space.md }]}>
              Got it. Outlast tracks snacks and extras and leaves meal planning out.
            </Text>
          )}

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Button label={fromFood ? 'Count my food' : 'Show me my month'} block loading={saving} onPress={finish} style={{ marginTop: space.xl }} />
          <Button label="Skip for now" variant="ghost" size="sm" onPress={done} style={{ alignSelf: 'center', marginTop: space.xs }} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.canvas },
    content: { paddingBottom: space.xl },
    body: { paddingHorizontal: space.md + 4, paddingTop: space.md },
    label: { ...t.label, color: colors.textDark, marginBottom: space.xs },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
    result: { ...t.body, color: colors.textMedium, marginTop: space.md },
    error: { ...t.caption, color: colors.textDark, marginTop: space.sm },
  });
}
