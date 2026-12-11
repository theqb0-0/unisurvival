import { categoryFor } from './categories';
import { cycleFor, Profile } from './money-data';
import { isMissingTable } from './debit-orders';
import { DEV_MOCK } from './dev';
import { FoodCategory, MealIdea, MOCK_MEALS, MOCK_PANTRY, PantryItem, suggestPortions } from './grocery';
import { supabase } from './supabase';

export type ShoppingItem = { id: string; name: string; estimated_price: number | null; purchased: boolean };

export type FoodData = {
  /** False for students in a catered residence: the food runway steps back. */
  cooks: boolean;
  /** Money set aside for food this month, if the person chose an amount. */
  foodBudget: number | null;
  pantry: PantryItem[];
  mealsPerDay: number;
  ideas: MealIdea[];
  shopping: ShoppingItem[];
  /** Food spending since payday, from transactions. */
  foodSpent: number;
  /** The grocery v1 migration has not been run. */
  needsMigration: boolean;
  errors: string[];
  signedOut: boolean;
};

const CATS: FoodCategory[] = ['staple', 'protein', 'veg_fruit', 'dairy', 'other'];

/** Rows saved before grocery v1 have no portions: fill them from the suggestion table. */
export function normalisePantry(rows: Record<string, unknown>[]): PantryItem[] {
  return rows.map(r => {
    const name = String(r.name ?? '');
    const quantity = Number(r.quantity) || 1;
    const unit = String(r.unit ?? '');
    const s = suggestPortions(name, quantity, unit);
    const legacy = r.portions_total == null;
    const cat: FoodCategory = legacy || !CATS.includes(r.category as FoodCategory) ? s.category : (r.category as FoodCategory);
    const total = r.portions_total == null ? s.portions : Number(r.portions_total);
    const left = r.portions_left == null ? total : Number(r.portions_left);
    return {
      id: String(r.id),
      name,
      quantity,
      unit,
      category: cat,
      portions_total: total,
      portions_left: left,
      perishable: !!r.perishable,
      best_before: (r.best_before as string) ?? null,
      finished_at: (r.finished_at as string) ?? null,
    };
  });
}

export async function loadFood(): Promise<FoodData> {
  const empty: FoodData = {
    pantry: [], mealsPerDay: 3, cooks: true, foodBudget: null, ideas: [], shopping: [], foodSpent: 0, needsMigration: false, errors: [], signedOut: false,
  };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    if (!DEV_MOCK) return { ...empty, signedOut: true };
    return {
      ...empty,
      pantry: MOCK_PANTRY,
      cooks: true,
      foodBudget: 600,
      ideas: MOCK_MEALS,
      shopping: [
        { id: 's1', name: 'Bread', estimated_price: 20, purchased: false },
        { id: 's2', name: 'Eggs', estimated_price: 35, purchased: false },
        { id: 's3', name: 'Long life milk', estimated_price: 18, purchased: false },
      ],
      foodSpent: 163,
    };
  }

  // Newest columns first (month_rescue), then older fallbacks if a migration hasn't run yet.
  let prof = await supabase
    .from('profiles')
    .select('payday, meals_per_day, cycle_start, late_until, cooks, food_budget, income_type, last_until')
    .eq('id', user.id)
    .single();
  if (isMissingTable(prof.error))
    prof = await supabase.from('profiles').select('payday, meals_per_day, cycle_start, late_until, cooks, food_budget').eq('id', user.id).single();
  if (isMissingTable(prof.error)) prof = await supabase.from('profiles').select('payday, meals_per_day').eq('id', user.id).single();
  let needsMigration = isMissingTable(prof.error);
  let payday: number | null = null;
  let mealsPerDay = 3;
  let profileForCycle: Profile | null = null;
  let cooks = true;
  let foodBudget: number | null = null;
  if (prof.error && !needsMigration) return { ...empty, errors: [`Couldn't load your profile. ${prof.error.message}`] };
  if (prof.error && needsMigration) {
    const p2 = await supabase.from('profiles').select('payday').eq('id', user.id).single();
    payday = (p2.data as { payday: number } | null)?.payday ?? null;
  } else {
    const p = prof.data as Profile & { meals_per_day: number | null };
    payday = p.payday;
    mealsPerDay = p.meals_per_day || 3;
    profileForCycle = p;
    cooks = p.cooks !== false;
    foodBudget = p.food_budget != null ? Number(p.food_budget) : null;
  }
  const cycle = cycleFor(profileForCycle ?? { name: null, allowance: null, payday });

  const [pantry, ideas, shopping, food] = await Promise.all([
    supabase.from('pantry').select('*').eq('user_id', user.id),
    supabase.from('meal_ideas').select('id, name, slot, needs, est_cost, steps'),
    supabase
      .from('shopping_list')
      .select('id, name, estimated_price, purchased')
      .eq('user_id', user.id)
      .eq('purchased', false)
      .order('created_at', { ascending: true }),
    supabase
      .from('transactions')
      .select('amount, category')
      .eq('user_id', user.id)
      .eq('type', 'expense')
      .gte('date', cycle.start.toISOString()),
  ]);

  const errors: string[] = [];
  if (pantry.error) errors.push(`Couldn't load your pantry. ${pantry.error.message}`);
  if (ideas.error) {
    if (isMissingTable(ideas.error)) needsMigration = true;
    else errors.push(`Couldn't load meal ideas. ${ideas.error.message}`);
  }
  if (shopping.error) errors.push(`Couldn't load your shopping list. ${shopping.error.message}`);
  if (food.error) errors.push(`Couldn't load food spending. ${food.error.message}`);

  return {
    pantry: normalisePantry((pantry.data as Record<string, unknown>[]) || []),
    mealsPerDay,
    cooks,
    foodBudget,
    ideas: (ideas.data as MealIdea[]) || [],
    shopping: ((shopping.data as ShoppingItem[]) || []).map(s => ({
      ...s,
      estimated_price: s.estimated_price == null ? null : Number(s.estimated_price),
    })),
    foodSpent: ((food.data as { amount: number; category: string }[]) || [])
      .filter(x => categoryFor(x.category).key === 'food')
      .reduce((s, x) => s + Number(x.amount), 0),
    needsMigration,
    errors,
    signedOut: false,
  };
}

/** Adds names to the shopping list, skipping ones already on it. Returns an error message, or null. */
export async function addToShopping(names: string[], existing: ShoppingItem[]): Promise<string | null> {
  const have = new Set(existing.map(s => s.name.trim().toLowerCase()));
  const fresh = [...new Set(names.map(n => n.trim()).filter(n => n && !have.has(n.toLowerCase())))];
  if (fresh.length === 0) return null;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return DEV_MOCK ? null : 'Sign in to save your list.';
  const { error } = await supabase
    .from('shopping_list')
    .insert(fresh.map(name => ({ user_id: user.id, name, purchased: false })));
  return error ? `Couldn't add to your list. ${error.message}` : null;
}
