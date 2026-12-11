import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Check, Plus, ShoppingBasket, X } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLogSheet } from '../../components/log-sheet';
import { Snackbar } from '../../components/snackbar';
import { Amount, Button, Card, Chip, DealCard, Field, Header, IconButton, Segmented, Sheet } from '../../components/ui';
import { Deal, loadDeals } from '../../lib/deals';
import { isMissingTable } from '../../lib/debit-orders';
import { DEV_MOCK } from '../../lib/dev';
import { loadFood, ShoppingItem } from '../../lib/food-data';
import { formatRand, parseRand } from '../../lib/format';
import { FOOD_CATEGORIES, FoodCategory, suggestPortions } from '../../lib/grocery';
import { loadMoney, summarise } from '../../lib/money-data';
import { supabase } from '../../lib/supabase';
import type { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { space, type as t } from '../../theme/tokens';

type Mode = 'list' | 'shop';
type ToPantry = { name: string; category: FoodCategory; portions: number; on: boolean };

export default function ShoppingScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: string }>();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { openLog } = useLogSheet();
  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [free, setFree] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<Mode>(params.mode === 'shop' ? 'shop' : 'list');
  const [trolley, setTrolley] = useState<Record<string, number>>({});
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [qty, setQty] = useState('1');
  const [addError, setAddError] = useState<string | null>(null);
  const [pricing, setPricing] = useState<ShoppingItem | null>(null);
  const [priceText, setPriceText] = useState('');
  const [finishing, setFinishing] = useState(false);
  const [pantryOffer, setPantryOffer] = useState<ToPantry[] | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [deals, setDeals] = useState<Deal[]>([]);

  const load = useCallback(async () => {
    const [food, money] = await Promise.all([loadFood(), loadMoney()]);
    if (food.signedOut) {
      router.replace('/onboarding/splash');
      return;
    }
    if (food.errors.length) setToast(food.errors[0]);
    setItems(food.shopping);
    if (money.profile) setFree(summarise(money).free);
    const dl = await loadDeals('shopping');
    if (dl.error) console.warn('deals', dl.error);
    setDeals(dl.deals);
  }, [router]);

  useFocusEffect(
    useCallback(() => {
      load().finally(() => setLoading(false));
    }, [load]),
  );

  const signedIn = async () => (await supabase.auth.getUser()).data.user;

  const addItem = async () => {
    const each = price.trim() ? parseRand(price) : null;
    if (each !== null && (!Number.isFinite(each) || each < 0)) return setAddError('Price must be a number.');
    const q = Math.max(1, Math.min(99, parseInt(qty, 10) || 1));
    // In Shop mode the name is optional: most people just want the price and how many.
    let n = name.trim();
    if (!n && mode === 'shop') {
      if (each === null) return setAddError('Add the price.');
      n = `Item ${items.length + 1}`;
    }
    if (!n) return setAddError('Add an item name.');
    if (q > 1) n = `${q} × ${n}`;
    const p = each !== null ? Math.round(each * q * 100) / 100 : null;
    setAddError(null);
    const user = await signedIn();
    let added: ShoppingItem;
    if (!user) {
      if (!DEV_MOCK) return setAddError('Sign in to save your list.');
      added = { id: `m${Date.now()}`, name: n, estimated_price: p, purchased: false };
    } else {
      const { data, error } = await supabase
        .from('shopping_list')
        .insert({ user_id: user.id, name: n, estimated_price: p, purchased: false })
        .select('id, name, estimated_price, purchased')
        .single();
      if (error) return setAddError(`Couldn't add that. ${error.message}`);
      added = data as ShoppingItem;
    }
    setItems(prev => [...prev, added]);
    setName('');
    setPrice('');
    setQty('1');
    // In Shop mode, something added with a price is already in the trolley.
    if (mode === 'shop' && p !== null) setTrolley(prev => ({ ...prev, [added.id]: p }));
  };

  const remove = async (item: ShoppingItem) => {
    const user = await signedIn();
    if (user) {
      const { error } = await supabase.from('shopping_list').delete().eq('id', item.id);
      if (error) return setToast(`Couldn't remove that. ${error.message}`);
    }
    setItems(prev => prev.filter(i => i.id !== item.id));
    setTrolley(({ [item.id]: _gone, ...rest }) => rest);
  };

  const tap = (item: ShoppingItem) => {
    if (trolley[item.id] !== undefined) {
      setTrolley(({ [item.id]: _gone, ...rest }) => rest);
      return;
    }
    setPricing(item);
    setPriceText(item.estimated_price != null ? String(item.estimated_price) : '');
  };

  const confirmPrice = () => {
    if (!pricing) return;
    const p = priceText.trim() ? parseRand(priceText) : 0;
    if (!Number.isFinite(p) || p < 0) return;
    setTrolley(prev => ({ ...prev, [pricing.id]: p }));
    setPricing(null);
  };

  const inTrolley = items.filter(i => trolley[i.id] !== undefined);
  const total = inTrolley.reduce((s, i) => s + trolley[i.id], 0);
  const listTotal = items.reduce((s, i) => s + (i.estimated_price ?? 0), 0);

  const finish = async () => {
    if (inTrolley.length === 0) return;
    setFinishing(true);
    const user = await signedIn();
    const note = `Groceries, ${inTrolley.length} ${inTrolley.length === 1 ? 'item' : 'items'}`;
    if (user) {
      const { error: txErr } = await supabase.from('transactions').insert({
        user_id: user.id,
        amount: total,
        category: 'Food',
        note,
        type: 'expense',
        date: new Date().toISOString(),
      });
      if (txErr) {
        setFinishing(false);
        return setToast(`Couldn't save your spend. ${txErr.message}`);
      }
      const { error: upErr } = await supabase
        .from('shopping_list')
        .update({ purchased: true })
        .in('id', inTrolley.map(i => i.id));
      if (upErr) setToast(`Spend saved, but the list didn't update. ${upErr.message}`);
    } else if (!DEV_MOCK) {
      setFinishing(false);
      return setToast('Sign in to save your shopping.');
    }
    setFinishing(false);
    setItems(prev => prev.filter(i => trolley[i.id] === undefined));
    setTrolley({});
    setToast(`Logged ${formatRand(total, { cents: !Number.isInteger(total) })} to Food.`);
    setPantryOffer(
      inTrolley.map(i => {
        const s = suggestPortions(i.name, 1, '');
        return { name: i.name, category: s.category, portions: s.portions, on: s.category !== 'other' };
      }),
    );
  };

  const addToPantry = async () => {
    if (!pantryOffer) return;
    const chosen = pantryOffer.filter(p => p.on);
    const user = await signedIn();
    if (user && chosen.length) {
      const rows = chosen.map(p => ({
        user_id: user.id,
        name: p.name,
        quantity: 1,
        unit: 'pack',
        category: p.category,
        portions_total: p.portions,
        portions_left: p.portions,
      }));
      let { error } = await supabase.from('pantry').insert(rows);
      if (error && isMissingTable(error)) {
        ({ error } = await supabase
          .from('pantry')
          .insert(rows.map(({ user_id, name: n, quantity, unit }) => ({ user_id, name: n, quantity, unit, days_remaining: 7 }))));
      }
      if (error) return setToast(`Couldn't add to your pantry. ${error.message}`);
    }
    setPantryOffer(null);
    setToast(chosen.length ? `${chosen.length} added to your pantry.` : 'Done.');
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]}>
        <ActivityIndicator color={colors.green} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <Header back title={mode === 'shop' ? 'Shop mode' : 'Shopping list'} eyebrow="Food" />
      <View style={styles.px}>
        <Segmented
          accessibilityLabel="List or shop mode"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'list', label: 'My list' },
            { value: 'shop', label: 'Shop mode' },
          ]}
        />
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {mode === 'shop' ? (
          <Text style={styles.body}>Tap an item as it goes in your trolley. Check the price on the shelf, then tap Done at the till.</Text>
        ) : null}

        <Card padding="none" style={{ marginTop: space.sm }}>
          {items.length === 0 ? (
            <Text style={[styles.body, { padding: space.md }]}>Your list is empty. Add what you need below.</Text>
          ) : (
            items.map((item, i) => {
              const got = trolley[item.id] !== undefined;
              return (
                <View key={item.id} style={[styles.row, i < items.length - 1 && styles.divider]}>
                  {mode === 'shop' ? (
                    <Pressable
                      onPress={() => tap(item)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: got }}
                      accessibilityLabel={`${item.name}${got ? `, in trolley at ${formatRand(trolley[item.id])}` : ''}`}
                      style={styles.rowMain}
                    >
                      <View style={[styles.box, got && styles.boxOn]}>
                        {got ? <Check size={18} color={colors.onLime} strokeWidth={3} /> : null}
                      </View>
                      <Text style={[styles.name, got && styles.nameDone]} numberOfLines={1}>
                        {item.name}
                      </Text>
                      {got ? (
                        <Amount value={trolley[item.id]} size="md" cents={!Number.isInteger(trolley[item.id])} />
                      ) : item.estimated_price != null ? (
                        <Text style={styles.est}>about {formatRand(item.estimated_price)}</Text>
                      ) : null}
                    </Pressable>
                  ) : (
                    <View style={styles.rowMain}>
                      <ShoppingBasket size={20} color={colors.textMedium} />
                      <Text style={styles.name} numberOfLines={1}>
                        {item.name}
                      </Text>
                      {item.estimated_price != null ? <Amount value={item.estimated_price} size="md" /> : null}
                      <IconButton Icon={X} label={`Remove ${item.name}`} variant="plain" onPress={() => remove(item)} />
                    </View>
                  )}
                </View>
              );
            })
          )}
        </Card>

        {mode === 'shop' ? (
          <>
            <Text style={styles.addTitle}>Not on the list?</Text>
            <View style={styles.addRow}>
              <View style={{ flex: 2 }}>
                <Field label="Price each" money value={price} onChangeText={setPrice} placeholder="0" maxLength={8} />
              </View>
              <View style={{ flex: 1 }}>
                <Field label="How many" value={qty} onChangeText={x => setQty(x.replace(/[^0-9]/g, ''))} keyboardType="number-pad" maxLength={2} />
              </View>
            </View>
            <Field label="Name (optional)" value={name} onChangeText={setName} placeholder="Like bread" maxLength={40} />
          </>
        ) : (
          <View style={styles.addRow}>
            <View style={{ flex: 2 }}>
              <Field label="Add an item" value={name} onChangeText={setName} placeholder="Like bread" maxLength={40} returnKeyType="next" />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Price" money value={price} onChangeText={setPrice} placeholder="0" maxLength={8} />
            </View>
          </View>
        )}
        {addError ? <Text style={styles.error}>{addError}</Text> : null}
        <Button label="Add" icon={Plus} variant="secondary" size="md" style={{ marginTop: space.sm }} onPress={addItem} />
        {mode === 'list' && listTotal > 0 ? (
          <Text style={[styles.body, { marginTop: space.md }]}>
            Your list comes to about {formatRand(listTotal)}
            {free !== null ? `. You have ${formatRand(free)} available until payday.` : '.'}
          </Text>
        ) : null}
        {mode === 'list' ? (
          <Button
            label="Spent on food without a list? Log it"
            variant="ghost"
            size="md"
            style={{ marginTop: space.sm }}
            onPress={() => openLog({ category: 'Food' })}
          />
        ) : null}
        {deals.map(d => (
          <View key={d.id} style={{ marginTop: space.md }}>
            <DealCard deal={d} onError={setToast} />
          </View>
        ))}
      </ScrollView>

      {mode === 'shop' ? (
        <View style={styles.footer}>
          <View style={styles.footerRow}>
            <View>
              <Text style={styles.footLabel}>In trolley</Text>
              <Amount value={total} size="lg" cents={!Number.isInteger(total)} />
            </View>
            {free !== null ? (
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.footLabel}>Left after this shop</Text>
                <Amount value={Math.max(0, free - total)} size="lg" tone={free - total >= 0 ? 'positive' : 'muted'} />
              </View>
            ) : null}
          </View>
          <Button
            label={inTrolley.length ? `Done shopping, log ${formatRand(total, { cents: !Number.isInteger(total) })}` : 'Tick items as you shop'}
            block
            disabled={!inTrolley.length}
            loading={finishing}
            onPress={finish}
          />
        </View>
      ) : null}

      <Sheet
        visible={!!pricing}
        onClose={() => setPricing(null)}
        title={pricing ? `${pricing.name} in the trolley` : ''}
        footer={<Button label="In the trolley" icon={Check} block onPress={confirmPrice} />}
      >
        <Field label="Shelf price" money value={priceText} onChangeText={setPriceText} placeholder="0" autoFocus maxLength={8} />
      </Sheet>

      <Sheet
        visible={!!pantryOffer}
        onClose={() => setPantryOffer(null)}
        title="Add to your pantry?"
        footer={<Button label="Add to pantry" block onPress={addToPantry} />}
      >
        <Text style={styles.body}>So Food can tell you how long it lasts. Portions are a guess, change them in Pantry.</Text>
        <View style={styles.offerWrap}>
          {(pantryOffer ?? []).map((p, i) => (
            <Chip
              key={p.name}
              label={`${p.name}, ${p.portions} ${FOOD_CATEGORIES.find(c => c.key === p.category)?.label.toLowerCase()} portions`}
              selected={p.on}
              Icon={p.on ? Check : undefined}
              onPress={() => setPantryOffer(prev => prev && prev.map((x, j) => (j === i ? { ...x, on: !x.on } : x)))}
            />
          ))}
        </View>
      </Sheet>
      <Snackbar message={toast} onDismiss={() => setToast(null)} bottom={mode === 'shop' ? 170 : 24} />
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.canvas },
    center: { alignItems: 'center', justifyContent: 'center' },
    px: { paddingHorizontal: space.md },
    content: { padding: space.md, paddingBottom: space.xxl },
    body: { ...t.body, color: colors.textMedium },
    row: { paddingHorizontal: space.md },
    divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.hairline },
    rowMain: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 56 },
    box: {
      width: 28,
      height: 28,
      borderRadius: 8,
      borderWidth: 2,
      borderColor: colors.inputLine,
      alignItems: 'center',
      justifyContent: 'center',
    },
    boxOn: { backgroundColor: colors.lime, borderColor: colors.lime },
    name: { ...t.bodyStrong, color: colors.textDark, flex: 1 },
    addTitle: { ...t.h3, color: colors.textDark, marginTop: space.lg },
    nameDone: { color: colors.textMedium },
    est: { ...t.caption, color: colors.textMedium },
    addRow: { flexDirection: 'row', gap: space.sm, marginTop: space.sm },
    error: { ...t.caption, color: colors.danger, marginTop: 4 },
    footer: {
      backgroundColor: colors.card,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingHorizontal: space.md,
      paddingTop: space.sm,
      paddingBottom: space.sm,
      gap: space.sm,
    },
    footerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
    footLabel: { ...t.caption, color: colors.textMedium },
    offerWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginTop: space.sm },
  });
}
