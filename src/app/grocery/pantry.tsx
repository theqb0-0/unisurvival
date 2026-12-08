import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Clock, Package, Plus } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Snackbar } from '../../components/snackbar';
import { Button, Card, Chip, Field, Header, IconButton, IconTile, Pill, SectionHeader, Sheet } from '../../components/ui';
import { isoDate } from '../../lib/cycle';
import { isMissingTable } from '../../lib/debit-orders';
import { DEV_MOCK } from '../../lib/dev';
import { addToShopping, FoodData, loadFood } from '../../lib/food-data';
import { parseRand } from '../../lib/format';
import { FOOD_CATEGORIES, FoodCategory, itemDaysLeft, PantryItem, suggestPortions } from '../../lib/grocery';
import { supabase } from '../../lib/supabase';
import type { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { space, type as t } from '../../theme/tokens';

const TONE: Record<FoodCategory, 'food' | 'transport' | 'social' | 'data' | 'other'> = {
  staple: 'transport',
  protein: 'food',
  veg_fruit: 'social',
  dairy: 'data',
  other: 'other',
};

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

export default function PantryScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ add?: string }>();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [data, setData] = useState<FoodData | null>(null);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(params.add === '1');
  const [managing, setManaging] = useState<PantryItem | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    const d = await loadFood();
    if (d.signedOut) {
      router.replace('/onboarding/splash');
      return;
    }
    if (d.errors.length) setToast(d.errors[0]);
    setData(d);
  }, [router]);

  useFocusEffect(
    useCallback(() => {
      load().finally(() => setLoading(false));
    }, [load]),
  );

  if (loading || !data) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]}>
        <ActivityIndicator color={colors.green} />
      </SafeAreaView>
    );
  }

  const stocked = data.pantry.filter(i => (i.portions_left ?? 0) > 0);
  const withDays = stocked
    .map(i => ({ item: i, days: itemDaysLeft(i, stocked, data.mealsPerDay) }))
    .sort((a, b) => (a.days ?? 999) - (b.days ?? 999));
  const onList = (name: string) => data.shopping.some(x => x.name.trim().toLowerCase() === name.trim().toLowerCase());
  const lowNotListed = withDays.filter(x => x.days !== null && x.days <= 2 && !onList(x.item.name));
  const twoWeeksAgo = Date.now() - 14 * 86400000;
  const finished = data.pantry.filter(
    i => (i.portions_left ?? 0) <= 0 && (!i.finished_at || new Date(i.finished_at).getTime() >= twoWeeksAgo),
  );

  /** Uses portions from an item. Logs a usage row; at zero the item is finished. */
  const use = async (item: PantryItem, portions: number | 'all') => {
    const leftNow = item.portions_left ?? 0;
    const n = portions === 'all' ? leftNow : Math.min(portions, leftNow);
    const next = Math.max(0, leftNow - n);
    const finishedAt = next <= 0 ? new Date().toISOString() : null;
    const apply = () =>
      setData(d => d && { ...d, pantry: d.pantry.map(p => (p.id === item.id ? { ...p, portions_left: next, finished_at: finishedAt } : p)) });
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      if (DEV_MOCK) apply();
      return;
    }
    const { error } = await supabase
      .from('pantry')
      .update({ portions_left: next, finished_at: finishedAt })
      .eq('id', item.id);
    if (error) {
      if (isMissingTable(error)) return setToast('Run the grocery v1 migration to track portions.');
      return setToast(`Couldn't update ${item.name}. ${error.message}`);
    }
    const { error: usageErr } = await supabase
      .from('pantry_usage')
      .insert({ user_id: user.id, pantry_item_id: item.id, portions_used: n || 1 });
    if (usageErr) setToast(`Updated, but usage wasn't recorded. ${usageErr.message}`);
    apply();
    if (next <= 0) setToast(`${item.name} finished. It's in Recently finished if you want to buy more.`);
  };

  const addLow = async () => {
    const names = lowNotListed.map(x => x.item.name);
    const err = await addToShopping(names, data.shopping);
    setToast(err ?? `${names.length === 1 ? names[0] : `${names.length} items`} added to your list.`);
    if (!err) load();
  };

  const addToList = async (item: PantryItem) => {
    const err = await addToShopping([item.name], data.shopping);
    setToast(err ?? `${item.name} added to your list.`);
    if (!err) load();
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header back eyebrow="Food" title="Pantry" right={<IconButton Icon={Plus} label="Add to pantry" onPress={() => setAdding(true)} />} />
      <ScrollView contentContainerStyle={styles.content}>
        {data.needsMigration ? (
          <Card style={{ marginBottom: space.sm }}>
            <Text style={styles.bodyStrong}>Pantry needs one database update</Text>
            <Text style={[styles.body, { marginTop: 4 }]}>
              Run supabase/migrations/20261207_grocery_v1.sql in Supabase. Portions below are estimates until then.
            </Text>
          </Card>
        ) : null}

        <Text style={styles.body}>
          At {data.mealsPerDay} meals a day. Tap Used after you cook with something. Hold an item to use more or mark it finished.
        </Text>

        {lowNotListed.length > 0 ? (
          <Card style={{ marginTop: space.md }}>
            <Text style={styles.bodyStrong}>Running low</Text>
            <Text style={[styles.body, { marginTop: 2 }]} numberOfLines={2}>
              {lowNotListed.map(x => x.item.name).join(', ')}
            </Text>
            <Button
              label={lowNotListed.length === 1 ? 'Add it to my list' : 'Add them to my list'}
              icon={Plus}
              size="sm"
              variant="secondary"
              style={{ marginTop: space.sm }}
              onPress={addLow}
            />
          </Card>
        ) : null}

        <SectionHeader title="Still here" />
        {withDays.length === 0 ? (
          <Card>
            <Text style={styles.body}>Nothing in your pantry yet. Add what's in your cupboard to see how long it lasts.</Text>
            <Button label="Add to pantry" icon={Plus} size="sm" style={{ marginTop: space.sm }} onPress={() => setAdding(true)} />
          </Card>
        ) : (
          <Card padding="none">
            {withDays.map(({ item, days }, i) => (
              <Pressable
                key={item.id}
                onLongPress={() => setManaging(item)}
                accessibilityHint="Hold to use more or mark finished"
                style={({ pressed }) => [styles.row, i < withDays.length - 1 && styles.divider, pressed && { backgroundColor: colors.cardRaised }]}
              >
                <IconTile Icon={Package} tone={TONE[item.category]} size={44} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={styles.titleRow}>
                    <Text style={styles.name} numberOfLines={1}>
                      {item.name}
                    </Text>
                    {days !== null && days <= 2 ? <Pill label="Low" tone="tight" /> : null}
                  </View>
                  <Text style={styles.sub} numberOfLines={1}>
                    {fmt(item.portions_left ?? 0)} {item.portions_left === 1 ? 'portion' : 'portions'} left
                    {days !== null ? `, about ${days} ${days === 1 ? 'day' : 'days'}` : ''}
                  </Text>
                </View>
                <Button label="Used" size="sm" variant="secondary" onPress={() => use(item, 1)} />
              </Pressable>
            ))}
          </Card>
        )}

        {finished.length > 0 ? (
          <>
            <SectionHeader title="Recently finished" />
            <Card padding="none">
              {finished.map((item, i) => (
                <View key={item.id} style={[styles.row, i < finished.length - 1 && styles.divider]}>
                  <IconTile Icon={Clock} tone="other" size={44} />
                  <Text style={[styles.name, { flex: 1 }]} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Button label="+ List" size="sm" variant="secondary" onPress={() => addToList(item)} />
                </View>
              ))}
            </Card>
          </>
        ) : null}
      </ScrollView>

      <AddSheet
        visible={adding}
        onClose={() => setAdding(false)}
        onSaved={(item, mock) => {
          setAdding(false);
          setToast(`${item.name} added.`);
          if (mock) setData(d => d && { ...d, pantry: [...d.pantry, item] });
          else load();
        }}
      />

      <Sheet visible={!!managing} onClose={() => setManaging(null)} title={managing?.name}>
        {managing ? (
          <>
            <Text style={styles.body}>{fmt(managing.portions_left ?? 0)} portions left. How much did you use?</Text>
            <View style={styles.chips}>
              {[1, 2, 3].map(n => (
                <Chip
                  key={n}
                  label={`${n} ${n === 1 ? 'portion' : 'portions'}`}
                  onPress={() => {
                    use(managing, n);
                    setManaging(null);
                  }}
                />
              ))}
            </View>
            <Button
              label="It's finished"
              variant="secondary"
              block
              style={{ marginTop: space.md }}
              onPress={() => {
                use(managing, 'all');
                setManaging(null);
              }}
            />
          </>
        ) : null}
      </Sheet>
      <Snackbar message={toast} onDismiss={() => setToast(null)} />
    </SafeAreaView>
  );
}

function AddSheet({
  visible,
  onClose,
  onSaved,
}: {
  visible: boolean;
  onClose: () => void;
  onSaved: (item: PantryItem, mock: boolean) => void;
}) {
  const { colors } = useTheme();
  const [name, setName] = useState('');
  const [qty, setQty] = useState('1');
  const [unit, setUnit] = useState('');
  const [category, setCategory] = useState<FoodCategory | null>(null);
  const [portions, setPortions] = useState('');
  const [perishable, setPerishable] = useState(false);
  const [goodFor, setGoodFor] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const suggestion = suggestPortions(name, parseRand(qty) || 1, unit);
  const cat = category ?? suggestion.category;
  const portionValue = portions.trim() ? parseRand(portions) : suggestion.portions;

  const reset = () => {
    setName('');
    setQty('1');
    setUnit('');
    setCategory(null);
    setPortions('');
    setPerishable(false);
    setGoodFor('');
    setError(null);
  };

  const save = async () => {
    const q = parseRand(qty);
    if (!name.trim()) return setError('Add a name.');
    if (!Number.isFinite(q) || q <= 0) return setError('Quantity must be more than 0.');
    if (!Number.isFinite(portionValue) || portionValue <= 0) return setError('Portions must be more than 0.');
    const days = parseInt(goodFor, 10);
    const bestBefore = perishable && Number.isInteger(days) && days > 0 ? isoDate(new Date(Date.now() + days * 86400000)) : null;
    setError(null);
    setSaving(true);
    const item = {
      name: name.trim(),
      quantity: q,
      unit: unit.trim() || 'pack',
      category: cat,
      portions_total: portionValue,
      portions_left: portionValue,
      perishable,
      best_before: bestBefore,
    };
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setSaving(false);
      if (!DEV_MOCK) return setError('Sign in to save your pantry.');
      onSaved({ id: `m${Date.now()}`, ...item }, true);
      reset();
      return;
    }
    let { error: err } = await supabase.from('pantry').insert({ ...item, user_id: user.id });
    if (err && isMissingTable(err)) {
      ({ error: err } = await supabase
        .from('pantry')
        .insert({ user_id: user.id, name: item.name, quantity: item.quantity, unit: item.unit, days_remaining: 7 }));
    }
    setSaving(false);
    if (err) return setError(`Couldn't save. ${err.message}`);
    onSaved({ id: 'new', ...item }, false);
    reset();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Add to pantry" footer={<Button label="Save" block loading={saving} onPress={save} />}>
      <Field label="What is it" value={name} onChangeText={setName} placeholder="Like rice or baked beans" maxLength={40} />
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <Field label="How many" value={qty} onChangeText={setQty} keyboardType="decimal-pad" maxLength={6} />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Unit" value={unit} onChangeText={setUnit} placeholder="kg, tins, loaf" maxLength={12} />
        </View>
      </View>
      <Text style={{ ...t.label, color: colors.textDark, marginTop: space.sm, marginBottom: 6 }}>Kind of food</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
        {FOOD_CATEGORIES.map(c => (
          <Chip key={c.key} label={c.label} role="radio" selected={cat === c.key} onPress={() => setCategory(c.key)} />
        ))}
      </View>
      <Field
        label="Meals it covers"
        value={portions}
        onChangeText={setPortions}
        placeholder={String(suggestion.portions)}
        keyboardType="decimal-pad"
        hint={`Our guess: ${suggestion.portions}. Change it if you know better.`}
        maxLength={5}
      />
      <View style={{ flexDirection: 'row', marginTop: space.sm }}>
        <Chip label="Goes off soon" selected={perishable} onPress={() => setPerishable(p => !p)} />
      </View>
      {perishable ? (
        <Field
          label="Good for how many days"
          value={goodFor}
          onChangeText={x => setGoodFor(x.replace(/[^0-9]/g, '').slice(0, 3))}
          keyboardType="number-pad"
          placeholder="Like 5"
        />
      ) : null}
      {error ? <Text style={{ ...t.caption, color: colors.danger, marginTop: space.sm }}>{error}</Text> : null}
    </Sheet>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.canvas },
    center: { alignItems: 'center', justifyContent: 'center' },
    content: { paddingHorizontal: space.md, paddingBottom: space.xxl },
    body: { ...t.body, color: colors.textMedium },
    bodyStrong: { ...t.bodyStrong, color: colors.textDark },
    row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingVertical: space.sm, minHeight: 64 },
    divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.hairline },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
    name: { ...t.bodyStrong, color: colors.textDark, flexShrink: 1 },
    sub: { ...t.caption, color: colors.textMedium, marginTop: 2 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginTop: space.sm },
  });
}
