import { useFocusEffect, useRouter } from 'expo-router';
import { ChefHat, ListChecks, Package, Plus, ScanLine, ShoppingBasket, TriangleAlert } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLogSheet } from '../../components/log-sheet';
import { Snackbar } from '../../components/snackbar';
import {
  Amount,
  Button,
  Card,
  DealCard,
  Header,
  ListRow,
  QuickAction,
  QuickActionRow,
  SectionHeader,
  Segmented,
  Sheet,
} from '../../components/ui';
import { formatRand } from '../../lib/format';
import { Deal, loadDeals } from '../../lib/deals';
import { addToShopping, FoodData, loadFood } from '../../lib/food-data';
import { Combo, combos, foodRunway, itemDaysLeft, needLabel, slotNow } from '../../lib/grocery';
import { supabase } from '../../lib/supabase';
import type { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { NAV_CLEARANCE, space, type as t } from '../../theme/tokens';

const SLOT_NOW = { breakfast: 'For breakfast', lunch: 'For lunch', dinner: 'For supper', any: 'Right now' } as const;

export default function FoodScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { version, openScan } = useLogSheet();
  const [data, setData] = useState<FoodData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [recipe, setRecipe] = useState<Combo | null>(null);
  const [mealsOpen, setMealsOpen] = useState(false);
  const [deals, setDeals] = useState<Deal[]>([]);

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
  // One list for "what can I eat": ready meals first, then meals one item short.
  const ideas: { combo: Combo; need: string | null }[] = [
    ...view.combos.makeable.slice(0, 3).map(c => ({ combo: c, need: null })),
    ...view.combos.almost.slice(0, 2).map(c => ({ combo: c, need: needLabel(c.missing[0]) })),
  ];
  const onList = (name: string) => data.shopping.some(x => x.name.trim().toLowerCase() === name.trim().toLowerCase());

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

        <View style={styles.actions}>
          <QuickActionRow>
            <QuickAction
              label="Shop"
              Icon={ShoppingBasket}
              tone="lime"
              onPress={() => router.push({ pathname: '/grocery/shopping', params: { mode: 'shop' } })}
              accessibilityHint="Tick items as they go in your trolley and watch the total"
            />
            <QuickAction
              label={data.shopping.length ? `List (${data.shopping.length})` : 'List'}
              Icon={ListChecks}
              onPress={() => router.push('/grocery/shopping')}
            />
            <QuickAction label="Pantry" Icon={Package} onPress={() => router.push('/grocery/pantry')} />
            <QuickAction label="Scan slip" Icon={ScanLine} onPress={openScan} />
          </QuickActionRow>
        </View>

        <SectionHeader title={SLOT_NOW[slot as keyof typeof SLOT_NOW] ?? 'Right now'} />
        {ideas.length === 0 ? (
          <Card>
            <Text style={styles.body}>Add what's in your cupboard and meal ideas show up here.</Text>
            <Button
              label="Add to pantry"
              icon={Plus}
              size="md"
              variant="secondary"
              style={{ marginTop: space.sm }}
              onPress={() => router.push({ pathname: '/grocery/pantry', params: { add: '1' } })}
            />
          </Card>
        ) : (
          <Card padding="none">
            {ideas.map((x, i, arr) =>
              x.need ? (
                <ListRow
                  key={x.combo.idea.id}
                  title={x.combo.idea.name}
                  subtitle={`Needs ${x.need.toLowerCase()}`}
                  Icon={ChefHat}
                  trailing={<Button label="+ List" size="sm" variant="secondary" onPress={() => add([x.need as string])} />}
                  divider={i < arr.length - 1}
                />
              ) : (
                <ListRow
                  key={x.combo.idea.id}
                  title={x.combo.idea.name}
                  subtitle={x.combo.idea.est_cost ? `Ready to make · about ${formatRand(x.combo.idea.est_cost)}` : 'Ready to make'}
                  Icon={ChefHat}
                  chevron
                  onPress={() => setRecipe(x.combo)}
                  divider={i < arr.length - 1}
                />
              ),
            )}
          </Card>
        )}

        {view.low.length > 0 ? (
          <>
            <SectionHeader
              title="Running low"
              action={{ label: 'Add all to list', onPress: () => add(view.low.map(x => x.item.name)) }}
            />
            <Card padding="none">
              {view.low.slice(0, 4).map((x, i, arr) => (
                <ListRow
                  key={x.item.id}
                  title={x.item.name}
                  subtitle={x.days === 0 ? 'Out today' : x.days === 1 ? 'About a day left' : `About ${x.days} days left`}
                  Icon={TriangleAlert}
                  trailing={
                    onList(x.item.name) ? (
                      <Text style={styles.onList}>On list</Text>
                    ) : (
                      <Button label="+ List" size="sm" variant="secondary" onPress={() => add([x.item.name])} />
                    )
                  }
                  divider={i < arr.length - 1}
                />
              ))}
            </Card>
          </>
        ) : null}

        {deals.map(d => (
          <View key={d.id} style={{ marginTop: space.md }}>
            <DealCard deal={d} onError={setToast} />
          </View>
        ))}
      </ScrollView>

      <Sheet
        visible={!!recipe}
        onClose={() => setRecipe(null)}
        title={recipe?.idea.name}
        footer={<Button label="Done" block onPress={() => setRecipe(null)} />}
      >
        {recipe ? (
          <>
            {recipe.idea.est_cost ? (
              <View style={styles.inline}>
                <Text style={styles.body}>About</Text>
                <Amount value={recipe.idea.est_cost} size="md" />
                <Text style={styles.body}>a plate</Text>
              </View>
            ) : null}
            <Text style={[styles.bodyStrong, { marginTop: space.sm }]}>You'll use</Text>
            <Text style={styles.body}>{recipe.idea.needs.map(needLabel).join(', ')}</Text>
            {recipe.idea.steps ? (
              <>
                <Text style={[styles.bodyStrong, { marginTop: space.sm }]}>How</Text>
                <Text style={styles.body}>{recipe.idea.steps}</Text>
              </>
            ) : null}
          </>
        ) : null}
      </Sheet>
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
    link: { fontFamily: t.h3.fontFamily, color: colors.greenText, textDecorationLine: 'underline' },
    actions: { marginTop: space.lg },
    onList: { ...t.caption, color: colors.textMedium },
    body: { ...t.body, color: colors.textMedium },
    bodyStrong: { ...t.bodyStrong, color: colors.textDark },
    inline: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  });
}
