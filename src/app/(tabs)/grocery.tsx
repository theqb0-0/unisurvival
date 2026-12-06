import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Snackbar } from '../../components/snackbar';
import { DEV_MOCK } from '../../lib/dev';
import { formatRand } from '../../lib/format';

/** Receipt scan stays hidden until the app flow is built (backend exists). */
const SHOW_RECEIPT_SCAN = false;
import { supabase } from '../../lib/supabase';
import { ThemeColors } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';

const mockMeals = [
  { id: '1', slot: 'Breakfast', meal_name: 'Oats with banana' },
  { id: '2', slot: 'Lunch', meal_name: 'Peanut butter sandwich' },
  { id: '3', slot: 'Dinner', meal_name: 'Rice and canned beans' },
];

const mockShopping = [
  { id: '1', name: 'Eggs', estimated_price: 35, purchased: false },
  { id: '2', name: 'Bread', estimated_price: 20, purchased: false },
  { id: '3', name: 'Long life milk', estimated_price: 18, purchased: false },
];

const mockPantry = [
  { id: '1', name: 'Oats', days_remaining: 3 },
  { id: '2', name: 'Cooking oil', days_remaining: 5 },
];

export default function GroceryScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [meals, setMeals] = useState<any[]>([]);
  const [shopping, setShopping] = useState<any[]>([]);
  const [pantryAlerts, setPantryAlerts] = useState<any[]>([]);
  const [foodBudget, setFoodBudget] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);

    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      if (!DEV_MOCK) {
        setLoading(false);
        router.replace('/onboarding/splash');
        return;
      }
      setMeals(mockMeals);
      setShopping(mockShopping);
      setPantryAlerts(mockPantry);
      setFoodBudget({ budget: 500, spent: 220 });
      setLoading(false);
      return;
    }

    const today = new Date().toISOString().split('T')[0];
    const now = new Date();

    const [mealsRes, shoppingRes, pantryRes, budgetRes] = await Promise.all([
      supabase
        .from('meal_plans')
        .select('*')
        .eq('user_id', user.id)
        .eq('date', today)
        .order('slot'),
      supabase
        .from('shopping_list')
        .select('*')
        .eq('user_id', user.id)
        .eq('purchased', false)
        .order('created_at', { ascending: false }),
      supabase
        .from('pantry')
        .select('*')
        .eq('user_id', user.id)
        .lte('days_remaining', 5)
        .order('days_remaining'),
      supabase
        .from('food_budget')
        .select('*')
        .eq('user_id', user.id)
        .eq('month', now.getMonth() + 1)
        .eq('year', now.getFullYear())
        .single(),
    ]);

    const budgetMissing = budgetRes.error?.code === 'PGRST116';
    if (mealsRes.error || shoppingRes.error || pantryRes.error || (budgetRes.error && !budgetMissing)) {
      setToast("Some grocery details didn't load. Check your connection.");
    }
    setMeals(mealsRes.data || []);
    setShopping(shoppingRes.data || []);
    setPantryAlerts(pantryRes.data || []);
    setFoodBudget(budgetRes.data);
    setLoading(false);
  };

  useFocusEffect(useCallback(() => { loadData(); }, []));

  const handleMarkPurchased = async (item: any) => {
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      setShopping(prev => prev.filter(s => s.id !== item.id));
      return;
    }

    const { error } = await supabase
      .from('shopping_list')
      .update({ purchased: true })
      .eq('id', item.id);

    if (error) {
      setToast(`Couldn't tick that off. ${error.message}`);
      return;
    }
    setToast(`${item.name} bought.`);
    loadData();
  };

  const budgetLeft = foodBudget
    ? foodBudget.budget - foodBudget.spent
    : 0;

  const shoppingTotal = shopping.reduce(
    (sum, s) => sum + (s.estimated_price || 0), 0
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator style={{ flex: 1 }} color={colors.green} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle} accessibilityRole="header">Grocery</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>

        <View style={styles.budgetArea}>
          <Text style={styles.budgetAmount}>
            {formatRand(budgetLeft)}
          </Text>
          <Text style={styles.budgetSub}>
            food budget left this month
          </Text>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>Today's meals</Text>
          </View>

          <View style={styles.listCard}>
          {meals.length === 0 ? (
            <Text style={styles.emptyText}>
              No meals planned for today yet.
            </Text>
          ) : (
            meals.map((meal, i) => (
              <View
                key={meal.id}
                style={[
                  styles.mealRow,
                  i === meals.length - 1 && { borderBottomWidth: 0 },
                ]}
              >
                <Text style={styles.mealSlot}>{meal.slot}</Text>
                <Text style={styles.mealName}>{meal.meal_name}</Text>
              </View>
            ))
          )}
          </View>
        </View>

        <View style={styles.cardsRow}>
          <TouchableOpacity
            style={styles.accessCard}
            activeOpacity={0.8}
            onPress={() => router.push('/grocery/shopping')}
            accessibilityRole="button"
          >
            <Ionicons name="list-outline" size={24} color={colors.green} />
            <Text style={styles.accessCardTitle}>Shopping list</Text>
            <Text style={styles.accessCardSub}>
              {shopping.length} {shopping.length === 1 ? 'item' : 'items'} · about {formatRand(shoppingTotal)}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.accessCard}
            activeOpacity={0.8}
            onPress={() => router.push('/grocery/pantry')}
            accessibilityRole="button"
          >
            <Ionicons name="cube-outline" size={24} color={colors.green} />
            <Text style={styles.accessCardTitle}>Pantry</Text>
            <Text style={styles.accessCardSub}>
              {pantryAlerts.length > 0
                ? `${pantryAlerts.length} running low`
                : 'All stocked up'
              }
            </Text>
          </TouchableOpacity>
        </View>

        {shopping.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { marginBottom: 16 }]}>Next shop</Text>
            <View style={styles.listCard}>
            {shopping.slice(0, 3).map((item, i) => (
              <View
                key={item.id}
                style={[
                  styles.shopRow,
                  i === Math.min(shopping.length, 3) - 1 && { borderBottomWidth: 0 },
                ]}
              >
                <TouchableOpacity
                  onPress={() => handleMarkPurchased(item)}
                  hitSlop={10}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: false }}
                  accessibilityLabel={`Mark ${item.name} as bought`}
                >
                  <Ionicons
                    name="ellipse-outline"
                    size={24}
                    color={colors.green}
                  />
                </TouchableOpacity>
                <Text style={styles.shopName}>{item.name}</Text>
                <Text style={styles.shopPrice}>
                  {item.estimated_price ? `about ${formatRand(item.estimated_price)}` : ''}
                </Text>
              </View>
            ))}
            </View>
          </View>
        )}

        {SHOW_RECEIPT_SCAN && (
        <TouchableOpacity
          style={styles.scanCard}
          onPress={() => setToast('Receipt scan is parked until camera OCR is ready.')}
        >
          <Ionicons name="camera-outline" size={24} color={colors.onDeep} />
          <View style={styles.scanText}>
            <Text style={styles.scanTitle}>Scan a receipt</Text>
            <Text style={styles.scanSub}>
              Coming later. Updates pantry and budget when live.
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={colors.onDeep} />
        </TouchableOpacity>
        )}
        <View style={{ height: 32 }} />

      </ScrollView>
      <Snackbar message={toast} onDismiss={() => setToast(null)} />
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.canvas },
    header: {
      flexDirection: 'row', justifyContent: 'space-between',
      alignItems: 'center', paddingHorizontal: 16,
      paddingTop: 16, paddingBottom: 8,
    },
    headerTitle: {
      fontSize: 22, fontFamily: 'Roboto_700Bold', color: colors.textDark,
    },
    budgetArea: {
      paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8,
    },
    budgetAmount: {
      fontSize: 44, fontFamily: 'Roboto_700Bold',
      color: colors.textDark, letterSpacing: -1,
    },
    budgetSub: {
      fontSize: 13, fontFamily: 'Roboto_400Regular',
      color: colors.grey, marginTop: 4,
    },
    section: { paddingHorizontal: 16, marginTop: 32 },
    sectionRow: {
      flexDirection: 'row', justifyContent: 'space-between',
      alignItems: 'center', marginBottom: 16,
    },
    sectionTitle: {
      fontSize: 15, fontFamily: 'Roboto_700Bold', color: colors.textDark,
    },
    listCard: {
      backgroundColor: colors.card, borderRadius: 16, paddingHorizontal: 16,
      borderWidth: 1, borderColor: colors.border,
    },
    mealRow: {
      flexDirection: 'row', alignItems: 'center', gap: 12,
      paddingVertical: 16, borderBottomWidth: 1,
      borderBottomColor: colors.hairline,
    },
    mealSlot: {
      width: 72, fontSize: 13, fontFamily: 'Roboto_400Regular',
      color: colors.grey,
    },
    mealName: {
      flex: 1, fontSize: 14, fontFamily: 'Roboto_500Medium', color: colors.textDark,
    },
    cardsRow: {
      flexDirection: 'row',
      alignItems: 'stretch',
      gap: 16,
      paddingHorizontal: 16,
      marginTop: 32,
    },
    accessCard: {
      flex: 1,
      minWidth: 0,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      paddingVertical: 16,
      paddingHorizontal: 12,
      gap: 8,
      alignItems: 'center',
      justifyContent: 'center',
    },
    accessCardTitle: {
      fontSize: 14,
      fontFamily: 'Roboto_700Bold',
      color: colors.textDark,
      textAlign: 'center',
    },
    accessCardSub: {
      fontSize: 12,
      fontFamily: 'Roboto_400Regular',
      color: colors.grey,
      textAlign: 'center',
      lineHeight: 16,
    },
    shopRow: {
      flexDirection: 'row', alignItems: 'center', gap: 12,
      paddingVertical: 16, borderBottomWidth: 1,
      borderBottomColor: colors.hairline,
    },
    shopName: {
      flex: 1, fontSize: 14, fontFamily: 'Roboto_500Medium', color: colors.textDark,
    },
    shopPrice: {
      fontSize: 13, fontFamily: 'Roboto_400Regular', color: colors.grey,
    },
    scanCard: {
      flexDirection: 'row', alignItems: 'center', gap: 12,
      backgroundColor: colors.deep, borderRadius: 16, padding: 16,
      marginHorizontal: 16, marginTop: 24, marginBottom: 32,
      borderWidth: 1, borderColor: colors.border,
    },
    scanText: { flex: 1 },
    scanTitle: {
      fontSize: 13, fontFamily: 'Roboto_700Bold', color: colors.onDeep,
    },
    scanSub: {
      fontSize: 12, fontFamily: 'Roboto_400Regular',
      color: colors.onDeepMuted, marginTop: 4,
    },
    emptyText: {
      fontSize: 14, fontFamily: 'Roboto_400Regular',
      color: colors.muted, paddingVertical: 20, lineHeight: 20, textAlign: 'center',
    },
  });
}
