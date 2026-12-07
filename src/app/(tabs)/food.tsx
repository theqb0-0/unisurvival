import { useFocusEffect, useRouter } from 'expo-router';
import { ChefHat, Package, Plus, ScanLine, ShoppingBasket, TriangleAlert } from 'lucide-react-native';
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
  IconTile,
  ListRow,
  Pill,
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

const SLOT_LABEL = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', any: 'Any time' } as const;
const SLOT_NOW = { breakfast: 'This morning', lunch: 'For lunch', dinner: 'Tonight' } as const;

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
          <Text style={styles.heroSub}>Your food covers about</Text>
          {runway.days === null ? (
            <>
              <Text style={styles.heroBig}>Stock up</Text>
              <Text style={styles.heroSub}>Add a staple like rice, pap or bread to see how long your food lasts.</Text>
            </>
          ) : (
            <>
              <Text style={styles.heroBig}>
                {runway.days} {runway.days === 1 ? 'day' : 'days'}
              </Text>
              <Text style={styles.heroSub}>
                {runway.limiting === 'staples' ? 'Staples run low first.' : 'Sides run low first: protein, veg and fruit.'}{' '}
                Estimate, still learning how you eat.
              </Text>
            </>
          )}
          <Text style={[styles.heroSub, { marginTop: space.md, marginBottom: 6 }]}>Meals a day</Text>
          <Segmented
            accessibilityLabel="Meals a day"
            value={String(data.mealsPerDay)}
            onChange={v => setMeals(Number(v))}
            options={['2', '3', '4'].map(v => ({ value: v, label: v }))}
          />
        </View>

        {view.low.length > 0 ? (
          <Card style={{ marginTop: space.md }} background={colors.tint}>
            <View style={styles.bannerRow}>
              <IconTile Icon={TriangleAlert} tone="transport" size={36} />
              <View style={{ flex: 1 }}>
                <Text style={styles.bodyStrong}>Running low</Text>
                <Text style={styles.body} numberOfLines={2}>
                  {view.low.map(x => x.item.name).join(', ')}
                </Text>
              </View>
            </View>
            <Button
              label="Add them to my list"
              size="sm"
              variant="secondary"
              style={{ marginTop: space.sm }}
              onPress={() => add(view.low.map(x => x.item.name))}
            />
          </Card>
        ) : null}

        <SectionHeader title={`${SLOT_NOW[slot as keyof typeof SLOT_NOW] ?? 'Now'}, you can make`} />
        {view.combos.makeable.length === 0 ? (
          <Card>
            <Text style={styles.body}>
              Nothing from the meal list fits what's in your pantry yet. Add what you have, or see what's one thing short.
            </Text>
          </Card>
        ) : (
          <Card padding="none">
            {view.combos.makeable.slice(0, 4).map((c, i, arr) => (
              <ListRow
                key={c.idea.id}
                title={c.idea.name}
                subtitle={`${SLOT_LABEL[c.idea.slot]}${c.idea.est_cost ? ` · about ${formatRand(c.idea.est_cost)}` : ''}`}
                Icon={ChefHat}
                tone="food"
                chevron
                onPress={() => setRecipe(c)}
                divider={i < arr.length - 1}
              />
            ))}
          </Card>
        )}

        {view.combos.almost.length > 0 ? (
          <>
            <SectionHeader title="One thing short" />
            <Card padding="none">
              {view.combos.almost.slice(0, 3).map((c, i, arr) => {
                const need = needLabel(c.missing[0]);
                return (
                  <ListRow
                    key={c.idea.id}
                    title={c.idea.name}
                    subtitle={`Needs ${need.toLowerCase()}`}
                    Icon={ChefHat}
                    tone="other"
                    trailing={<Button label="+ List" size="sm" variant="secondary" onPress={() => add([need])} />}
                    divider={i < arr.length - 1}
                  />
                );
              })}
            </Card>
          </>
        ) : null}

        <SectionHeader title="Shopping and pantry" />
        <Card padding="none">
          <ListRow
            title="Shopping list"
            subtitle={
              data.shopping.length === 0
                ? 'Empty'
                : `${data.shopping.length} ${data.shopping.length === 1 ? 'item' : 'items'}${view.listTotal ? `, about ${formatRand(view.listTotal)}` : ''}`
            }
            Icon={ShoppingBasket}
            tone="lime"
            chevron
            onPress={() => router.push('/grocery/shopping')}
          />
          <ListRow
            title="Pantry"
            subtitle={`${view.stocked.length} ${view.stocked.length === 1 ? 'item' : 'items'} in stock`}
            Icon={Package}
            tone="food"
            trailing={view.low.length ? <Pill label={`${view.low.length} low`} tone="tight" /> : undefined}
            chevron
            onPress={() => router.push('/grocery/pantry')}
            divider={false}
          />
        </Card>
        <Button
          label="Go shopping"
          icon={ShoppingBasket}
          block
          style={{ marginTop: space.md }}
          onPress={() => router.push({ pathname: '/grocery/shopping', params: { mode: 'shop' } })}
          accessibilityHint="Opens Shop mode: tick items as they go in your trolley and watch the total"
        />
        <View style={styles.twoButtons}>
          <Button
            label="Add to pantry"
            icon={Plus}
            variant="ghost"
            size="md"
            onPress={() => router.push({ pathname: '/grocery/pantry', params: { add: '1' } })}
          />
          <Button label="Scan a till slip" icon={ScanLine} variant="ghost" size="md" onPress={openScan} />
        </View>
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
    heroBig: { ...t.hero, fontSize: 64, lineHeight: 72, letterSpacing: -2, color: colors.textDark },
    body: { ...t.body, color: colors.textMedium },
    bodyStrong: { ...t.bodyStrong, color: colors.textDark },
    bannerRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
    inline: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
    twoButtons: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', marginTop: space.xs },
  });
}
