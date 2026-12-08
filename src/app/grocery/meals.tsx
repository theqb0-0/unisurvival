import { useFocusEffect, useRouter } from 'expo-router';
import { ChefHat, Plus } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Snackbar } from '../../components/snackbar';
import { Amount, Button, Card, Header, ListRow, SectionHeader, Sheet } from '../../components/ui';
import { formatRand } from '../../lib/format';
import { addToShopping, FoodData, loadFood } from '../../lib/food-data';
import { Combo, combos, needLabel, slotNow } from '../../lib/grocery';
import { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { space, type as t } from '../../theme/tokens';

export const SLOT_NOW = { breakfast: 'For breakfast', lunch: 'For lunch', dinner: 'For supper', any: 'Right now' } as const;

/** Meal ideas from what's in the pantry: ready to make, then one item short. */
export default function MealsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [data, setData] = useState<FoodData | null>(null);
  const [loading, setLoading] = useState(true);
  const [recipe, setRecipe] = useState<Combo | null>(null);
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

  const slot = slotNow();
  const stocked = data.pantry.filter(i => (i.portions_left ?? 0) > 0);
  const { makeable, almost } = combos(data.ideas, stocked, slot);
  const onList = (name: string) => data.shopping.some(x => x.name.trim().toLowerCase() === name.trim().toLowerCase());

  const add = async (name: string) => {
    const err = await addToShopping([name], data.shopping);
    setToast(err ?? `${name} added to your list.`);
    if (!err) load();
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header back eyebrow="Food" title="Meal ideas" />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.body}>Cheap meals from what's in your pantry. Tap one for how to make it.</Text>

        <SectionHeader title={SLOT_NOW[slot]} />
        {makeable.length === 0 ? (
          <Card>
            <Text style={styles.body}>Nothing ready from your pantry yet. Add what's in your cupboard, or grab one thing below.</Text>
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
            {makeable.map((c, i, arr) => (
              <ListRow
                key={c.idea.id}
                title={c.idea.name}
                subtitle={c.idea.est_cost ? `About ${formatRand(c.idea.est_cost)} a plate` : 'Ready to make'}
                Icon={ChefHat}
                chevron
                onPress={() => setRecipe(c)}
                divider={i < arr.length - 1}
              />
            ))}
          </Card>
        )}

        {almost.length > 0 ? (
          <>
            <SectionHeader title="One thing short" />
            <Card padding="none">
              {almost.map((c, i, arr) => {
                const need = needLabel(c.missing[0]);
                return (
                  <ListRow
                    key={c.idea.id}
                    title={c.idea.name}
                    subtitle={`Needs ${need.toLowerCase()}`}
                    Icon={ChefHat}
                    trailing={
                      onList(need) ? (
                        <Text style={styles.onList}>On list</Text>
                      ) : (
                        <Button label="+ List" size="sm" variant="secondary" onPress={() => add(need)} />
                      )
                    }
                    divider={i < arr.length - 1}
                  />
                );
              })}
            </Card>
          </>
        ) : null}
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
      <Snackbar message={toast} onDismiss={() => setToast(null)} />
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.canvas },
    center: { alignItems: 'center', justifyContent: 'center' },
    content: { paddingHorizontal: space.md + 4, paddingBottom: space.xxl },
    body: { ...t.body, color: colors.textMedium },
    bodyStrong: { ...t.bodyStrong, color: colors.textDark },
    inline: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
    onList: { ...t.caption, color: colors.textMedium },
  });
}
