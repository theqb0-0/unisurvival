import { useFocusEffect, useRouter } from 'expo-router';
import { CalendarCheck, ChefHat, Lock, Package, Plus, ScanLine, ShoppingBasket } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLogSheet } from '../../components/log-sheet';
import { Snackbar } from '../../components/snackbar';
import {
  Bar,
  Button,
  Card,
  DealCard,
  Header,
  ListRow,
  Segmented,
  Sheet,
} from '../../components/ui';
import { formatRand } from '../../lib/format';
import { Deal, loadDeals } from '../../lib/deals';
import { addToShopping, FoodData, loadFood } from '../../lib/food-data';
import { combos, foodRunway, itemDaysLeft, slotNow } from '../../lib/grocery';
import { setFoodSetup } from '../../lib/month';
import { getShopDay, ShopDay } from '../../lib/prefs';
import { checkinsBetween } from '../../lib/recap';
import { ShopDaySheet, shopDayLabel } from '../../components/shop-day-sheet';
import { supabase } from '../../lib/supabase';
import type { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { NAV_CLEARANCE, space, type as t } from '../../theme/tokens';

/** Check-ins in the last 30 days that unlock partner deals. */
const UNLOCK_CHECKINS = 5;

const SLOT_SHORT = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Supper', any: 'Now' } as const;

export default function FoodScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { version, openScan } = useLogSheet();
  const [data, setData] = useState<FoodData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [mealsOpen, setMealsOpen] = useState(false);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [checkins, setCheckins] = useState(0);
  const [shopDay, setShopDayState] = useState<ShopDay>(null);
  const [shopOpen, setShopOpen] = useState(false);

  const load = useCallback(async () => {
    const d = await loadFood();
    if (d.signedOut) {
      router.replace('/onboarding/splash');
      return;
    }
    if (d.errors.length) setToast(d.errors[0]);
    setData(d);
    const dl = await loadDeals('food');
    if (dl.error) console.warn('deals', dl.error);
    setDeals(dl.deals);
    setCheckins(await checkinsBetween(new Date(Date.now() - 29 * 86400000), new Date()));
    setShopDayState(await getShopDay());
  }, [router]);

  useFocusEffect(
    useCallback(() => {
      load().finally(() => setLoading(false));
    }, [load]),
  );
  useEffect(() => {
    if (version > 0) load();
  }, [version, load]);

  const slot = slotNow();
  const view = useMemo(() => {
    if (!data) return null;
    const stocked = data.pantry.filter(i => (i.portions_left ?? 0) > 0);
    const low = stocked
      .map(i => ({ item: i, days: itemDaysLeft(i, stocked, data.mealsPerDay) }))
      .filter(x => x.days !== null && x.days <= 2);
    return {
      runway: foodRunway(stocked, data.mealsPerDay),
      low,
      combos: combos(data.ideas, stocked, slot),
      stocked,
      listTotal: data.shopping.reduce((s, x) => s + (x.estimated_price ?? 0), 0),
    };
  }, [data, slot]);

  if (loading || !data || !view) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]}>
        <ActivityIndicator color={colors.green} />
      </SafeAreaView>
    );
  }

  const setMeals = async (n: number) => {
    setData({ ...data, mealsPerDay: n });
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { error } = await supabase.from('profiles').update({ meals_per_day: n }).eq('id', user.id);
    if (error) setToast(`Couldn't save meals a day. ${error.message}`);
  };

  const add = async (names: string[]) => {
    const err = await addToShopping(names, data.shopping);
    if (err) return setToast(err);
    setToast(names.length === 1 ? `${names[0]} added to your list.` : `${names.length} items added to your list.`);
    const { data: { user } } = await supabase.auth.getUser();
    if (user) load();
    else
      setData({
        ...data,
        shopping: [
          ...data.shopping,
          ...names.map((n, i) => ({ id: `new-${Date.now()}-${i}`, name: n, estimated_price: null, purchased: false })),
        ],
      });
  };

  const { runway } = view;
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={colors.green}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
      >
        <View style={styles.headerWrap}>
          <Header eyebrow={`${formatRand(data.foodSpent)} on food since payday`} title="Food" />
        </View>

        {data.needsMigration ? (
          <Card style={{ marginBottom: space.md }}>
            <Text style={styles.bodyStrong}>Food needs one database update</Text>
            <Text style={[styles.body, { marginTop: 4 }]}>
              Run supabase/migrations/20261207_grocery_v1.sql in the Supabase SQL editor, then pull down to refresh. Until then
              the numbers below are estimates.
            </Text>
          </Card>
        ) : null}

        {data.cooks && view.stocked.length === 0 && !data.needsMigration ? (
          <Card style={{ marginBottom: space.md }}>
            <Text style={styles.bodyStrong}>What's in your cupboard?</Text>
            <Text style={[styles.body, { marginTop: 4 }]}>
              Tap the staples you have, like rice, pap or eggs. Outlast counts how many days of food that is, so your money and food plan together.
            </Text>
            <Button
              label="Tap what I have"
              size="sm"
              variant="secondary"
              icon={Package}
              style={{ marginTop: space.sm }}
              onPress={() => router.push({ pathname: '/onboarding/cupboard', params: { from: 'food' } })}
            />
          </Card>
        ) : null}

        {data.cooks ? (
          <View style={styles.numberBlock}>
            <Text style={styles.heroSub}>Your food lasts about</Text>
            <Text style={styles.heroBig}>
              {runway.days === null ? 'Stock up' : `${runway.days} ${runway.days === 1 ? 'day' : 'days'}`}
            </Text>
            <Text style={styles.heroLine}>
              {runway.days === null
                ? 'Add a staple like rice, pap or bread.'
                : runway.limiting === 'staples'
                  ? 'Staples run out first.'
                  : 'Sides run out first.'}{' '}
              <Text style={styles.link} onPress={() => setMealsOpen(true)} accessibilityRole="button">
                {data.mealsPerDay} meals a day
              </Text>
            </Text>
          </View>
        ) : (
          <Card>
            <Text style={styles.bodyStrong}>Meals from your res</Text>
            <Text style={[styles.body, { marginTop: 4 }]}>
              Food planning is off, so Outlast just tracks what you spend on food and snacks. Started cooking?
            </Text>
            <Button
              label="I cook for myself now"
              size="sm"
              variant="secondary"
              style={{ marginTop: space.sm }}
              onPress={async () => {
                const err = await setFoodSetup({ cooks: true });
                setToast(err ?? 'Food planning is on.');
                if (!err) load();
              }}
            />
          </Card>
        )}

        {data.foodBudget ? (
          <View style={styles.budget}>
            <View style={styles.budgetHead}>
              <Text style={styles.bodyStrong}>Food money</Text>
              <Text style={styles.body}>
                {formatRand(Math.max(data.foodBudget - data.foodSpent, 0))} of {formatRand(data.foodBudget)} left
              </Text>
            </View>
            <Bar value={Math.min(data.foodSpent, data.foodBudget)} max={data.foodBudget} color={colors.green} height={8} />
          </View>
        ) : null}

        <Card padding="none" style={{ marginTop: space.lg }}>
          <ListRow
            title="Meal ideas"
            subtitle={
              view.combos.makeable.length
                ? `${SLOT_SHORT[slot as keyof typeof SLOT_SHORT]}: ${view.combos.makeable[0].idea.name}${
                    view.combos.makeable.length > 1 ? `, + ${view.combos.makeable.length - 1} more` : ''
                  }`
                : view.combos.almost.length
                  ? `${view.combos.almost.length} one thing short`
                  : 'Add food to see ideas'
            }
            Icon={ChefHat}
            chevron
            onPress={() => router.push('/grocery/meals')}
          />
          <ListRow
            title="Shopping list"
            subtitle={
              data.shopping.length === 0
                ? 'Empty. Add what you need for the next shop'
                : `${data.shopping.length} ${data.shopping.length === 1 ? 'item' : 'items'}${view.listTotal ? `, about ${formatRand(view.listTotal)}` : ''}`
            }
            Icon={ShoppingBasket}
            chevron
            onPress={() => router.push('/grocery/shopping')}
          />
          <ListRow
            title="Shop day"
            subtitle={shopDay ? shopDayLabel(shopDay) : 'When will you shop this week?'}
            Icon={CalendarCheck}
            chevron
            onPress={() => setShopOpen(true)}
          />
          <ListRow
            title="Pantry"
            subtitle={`${view.stocked.length} ${view.stocked.length === 1 ? 'item' : 'items'}${view.low.length ? `, ${view.low.length} low` : ''}`}
            Icon={Package}
            chevron
            onPress={() => router.push('/grocery/pantry')}
            divider={false}
          />
        </Card>

        <Button
          label="Go shopping"
          icon={ShoppingBasket}
          block
          style={{ marginTop: space.lg }}
          onPress={() => router.push({ pathname: '/grocery/shopping', params: { mode: 'shop' } })}
          accessibilityHint="Opens Shop mode: tick items as they go in your trolley and watch the total"
        />
        <View style={styles.links}>
          <Button
            label="Add to pantry"
            icon={Plus}
            variant="ghost"
            size="md"
            onPress={() => router.push({ pathname: '/grocery/pantry', params: { add: '1' } })}
          />
          <Button label="Scan a till slip" icon={ScanLine} variant="ghost" size="md" onPress={openScan} />
        </View>

        {/* Deals unlock with check-ins, never with spending, and never as a pop-up over the key number. */}
        {deals.length > 0 && checkins < UNLOCK_CHECKINS ? (
          <Card style={{ marginTop: space.md }}>
            <View style={styles.inline}>
              <Lock size={16} color={colors.textMedium} />
              <Text style={styles.bodyStrong}>Partner deals</Text>
            </View>
            <Text style={[styles.body, { marginTop: 4 }]}>
              Check in on {UNLOCK_CHECKINS} days to unlock them. You're on {checkins}. Just opening Outlast counts.
            </Text>
          </Card>
        ) : (
          deals.map(d => (
            <View key={d.id} style={{ marginTop: space.md }}>
              <DealCard deal={d} onError={setToast} />
            </View>
          ))
        )}
      </ScrollView>

      <Sheet
        visible={mealsOpen}
        onClose={() => setMealsOpen(false)}
        title="Meals a day"
        footer={<Button label="Done" block onPress={() => setMealsOpen(false)} />}
      >
        <Text style={[styles.body, { marginBottom: space.sm }]}>How many times you eat on a normal day. Your food days follow this.</Text>
        <Segmented
          accessibilityLabel="Meals a day"
          value={String(data.mealsPerDay)}
          onChange={v => setMeals(Number(v))}
          options={['2', '3', '4'].map(v => ({ value: v, label: v }))}
        />
      </Sheet>
      <ShopDaySheet
        visible={shopOpen}
        value={shopDay}
        onClose={() => setShopOpen(false)}
        onSaved={d => {
          setShopOpen(false);
          setShopDayState(d);
          setToast(d ? `Shop day set: ${shopDayLabel(d)}. Your list shows on Home that day.` : 'Shop day cleared.');
        }}
      />
      <Snackbar message={toast} onDismiss={() => setToast(null)} bottom={110} />
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.canvas },
    center: { alignItems: 'center', justifyContent: 'center' },
    content: { paddingHorizontal: space.md + 4, paddingBottom: NAV_CLEARANCE },
    headerWrap: { marginHorizontal: -space.md },
    numberBlock: { marginTop: space.xs },
    heroSub: { ...t.body, color: colors.textMedium },
    heroBig: { ...t.hero, color: colors.textDark },
    heroLine: { ...t.body, color: colors.textMedium, marginTop: 2 },
    budget: { marginTop: space.md, gap: 8 },
    budgetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
    link: { fontFamily: t.h3.fontFamily, color: colors.greenText, textDecorationLine: 'underline' },
    links: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', marginTop: space.xs },
    body: { ...t.body, color: colors.textMedium },
    bodyStrong: { ...t.bodyStrong, color: colors.textDark },
    inline: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  });
}
