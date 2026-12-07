/**
 * Grocery v1 maths (docs: GROCERY-SPEC.md). Pure functions, no Supabase, no UI.
 * Every food item carries portions: how many meals it can cover. Meals per day burns portions.
 */

export type FoodCategory = 'staple' | 'protein' | 'veg_fruit' | 'dairy' | 'other';

export const FOOD_CATEGORIES: { key: FoodCategory; label: string }[] = [
  { key: 'staple', label: 'Staple' },
  { key: 'protein', label: 'Protein' },
  { key: 'veg_fruit', label: 'Veg and fruit' },
  { key: 'dairy', label: 'Dairy' },
  { key: 'other', label: 'Other' },
];

export type PantryItem = {
  id: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  category: FoodCategory;
  portions_total: number | null;
  portions_left: number | null;
  perishable: boolean;
  best_before: string | null;
  finished_at?: string | null;
};

export type MealNeed = { category?: FoodCategory; item?: string; portions: number };
export type MealIdea = {
  id: string;
  name: string;
  slot: 'breakfast' | 'lunch' | 'dinner' | 'any';
  needs: MealNeed[];
  est_cost: number | null;
  steps: string | null;
};

/** Portions one meal uses, by category. Other (spices, oil) does not count toward the runway. */
export const PER_MEAL: Record<FoodCategory, number> = {
  staple: 1,
  protein: 0.5,
  veg_fruit: 0.5,
  dairy: 0.25,
  other: 0,
};

export function dailyBurn(category: FoodCategory, mealsPerDay: number): number {
  return Math.max(0, mealsPerDay) * PER_MEAL[category];
}

function left(i: PantryItem): number {
  return Math.max(0, Number(i.portions_left) || 0);
}

export function available(items: PantryItem[], category: FoodCategory): number {
  return items.filter(i => i.category === category).reduce((s, i) => s + left(i), 0);
}

function daysUntil(date: string, now: Date): number {
  const [y, m, d] = date.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

/**
 * Days one item lasts. Its share of the category's daily burn, capped by best-before for perishables.
 * Approximation: the burn is split evenly across items in the category. Null when it does not burn (other).
 */
export function itemDaysLeft(item: PantryItem, items: PantryItem[], mealsPerDay: number, now = new Date()): number | null {
  const sameCat = items.filter(i => i.category === item.category && left(i) > 0).length || 1;
  const burn = dailyBurn(item.category, mealsPerDay) / sameCat;
  let days: number | null = burn > 0 ? left(item) / burn : null;
  if (item.perishable && item.best_before) {
    const bb = Math.max(0, daysUntil(item.best_before, now));
    days = days === null ? bb : Math.min(days, bb);
  }
  return days === null ? null : Math.floor(days);
}

export type FoodRunway = {
  /** Whole days of full meals (a staple plus a side). Null when there is no staple at all. */
  days: number | null;
  limiting: 'staples' | 'sides' | null;
};

/** The headline: how many days the food covers at this many meals a day. */
export function foodRunway(items: PantryItem[], mealsPerDay: number): FoodRunway {
  const m = Math.max(1, mealsPerDay);
  const staples = available(items, 'staple');
  if (staples <= 0) return { days: null, limiting: 'staples' };
  const sides = available(items, 'protein') + available(items, 'veg_fruit');
  const stapleDays = staples / m;
  const sideDays = sides / m;
  return {
    days: Math.floor(Math.min(stapleDays, sideDays)),
    limiting: stapleDays <= sideDays ? 'staples' : 'sides',
  };
}

const norm = (s: string) => s.trim().toLowerCase();

function meets(need: MealNeed, items: PantryItem[]): boolean {
  if (need.item) {
    const n = norm(need.item);
    return items.some(i => left(i) >= need.portions && (norm(i.name).includes(n) || n.includes(norm(i.name))));
  }
  if (need.category) return items.some(i => i.category === need.category && left(i) >= need.portions);
  return true;
}

export type Combo = { idea: MealIdea; missing: MealNeed[] };

/** Makeable meals first (nothing missing), then the ones missing exactly one thing. */
export function combos(ideas: MealIdea[], items: PantryItem[], slot?: MealIdea['slot']): { makeable: Combo[]; almost: Combo[] } {
  const pool = slot && slot !== 'any' ? ideas.filter(i => i.slot === slot || i.slot === 'any') : ideas;
  const scored = pool.map(idea => ({ idea, missing: idea.needs.filter(n => !meets(n, items)) }));
  return {
    makeable: scored.filter(c => c.missing.length === 0),
    almost: scored.filter(c => c.missing.length === 1),
  };
}

export function needLabel(need: MealNeed): string {
  if (need.item) return need.item.charAt(0).toUpperCase() + need.item.slice(1);
  return FOOD_CATEGORIES.find(c => c.key === need.category)?.label ?? 'Something';
}

/** Breakfast 5:00 to 10:30, lunch to 15:00, dinner to 21:00, then anything quick through the night. */
export function slotNow(now = new Date()): MealIdea['slot'] {
  const h = now.getHours() + now.getMinutes() / 60;
  if (h < 5 || h >= 21) return 'any';
  return h < 10.5 ? 'breakfast' : h < 15 ? 'lunch' : 'dinner';
}

/** Suggested portions for a new item. One tap to accept; the person can edit. */
export function suggestPortions(name: string, quantity: number, unit: string): { category: FoodCategory; portions: number } {
  const n = norm(name);
  const u = norm(unit);
  const q = quantity > 0 ? quantity : 1;
  const kg = u === 'kg' ? q : u === 'g' ? q / 1000 : null;
  const rule = (words: string[]) => words.some(w => n.includes(w));
  if (rule(['rice', 'pap', 'mielie', 'maize', 'pasta', 'samp', 'flour', 'oats', 'mabele', 'noodle']))
    return { category: 'staple', portions: Math.round((kg ?? q) * 6) };
  if (rule(['bread', 'loaf'])) return { category: 'staple', portions: q * 8 };
  if (rule(['egg'])) return { category: 'protein', portions: u.includes('doz') ? q * 6 : Math.round(q / 2) || 1 };
  if (rule(['bean', 'pilchard', 'tuna', 'lentil', 'chakalaka'])) return { category: 'protein', portions: q * 2 };
  if (rule(['mince', 'chicken', 'beef', 'wors', 'liver'])) return { category: 'protein', portions: Math.round((kg ?? q) * 5) };
  if (rule(['peanut'])) return { category: 'protein', portions: q * 10 };
  if (rule(['milk'])) return { category: 'dairy', portions: Math.round((u === 'ml' ? q / 1000 : q) * 8) };
  if (rule(['cheese', 'yoghurt', 'amasi', 'maas'])) return { category: 'dairy', portions: q * 6 };
  if (rule(['cabbage', 'spinach', 'potato', 'onion', 'tomato', 'carrot', 'banana', 'apple', 'veg', 'fruit']))
    return { category: 'veg_fruit', portions: q * 5 };
  return { category: 'other', portions: q };
}

/** Sipho's pantry and a few meals, for EXPO_PUBLIC_DEV_MOCK=1 only. */
export const MOCK_PANTRY: PantryItem[] = [
  { id: 'p1', name: 'Rice', quantity: 2, unit: 'kg', category: 'staple', portions_total: 12, portions_left: 9, perishable: false, best_before: null },
  { id: 'p2', name: 'Mielie meal', quantity: 1, unit: 'kg', category: 'staple', portions_total: 6, portions_left: 4, perishable: false, best_before: null },
  { id: 'p3', name: 'Baked beans', quantity: 3, unit: 'tins', category: 'protein', portions_total: 6, portions_left: 5, perishable: false, best_before: null },
  { id: 'p4', name: 'Eggs', quantity: 1, unit: 'dozen', category: 'protein', portions_total: 6, portions_left: 2, perishable: false, best_before: null },
  { id: 'p5', name: 'Cabbage', quantity: 1, unit: 'head', category: 'veg_fruit', portions_total: 5, portions_left: 4, perishable: true, best_before: null },
  { id: 'p6', name: 'Milk', quantity: 1, unit: 'L', category: 'dairy', portions_total: 8, portions_left: 3, perishable: true, best_before: null },
  { id: 'p7', name: 'Cooking oil', quantity: 1, unit: 'bottle', category: 'other', portions_total: 1, portions_left: 1, perishable: false, best_before: null },
];

export const MOCK_MEALS: MealIdea[] = [
  { id: 'm1', name: 'Soft porridge', slot: 'breakfast', needs: [{ category: 'staple', portions: 1 }, { category: 'dairy', portions: 0.5 }], est_cost: 6, steps: 'Mielie meal in boiling water, stir 10 min, add milk and sugar.' },
  { id: 'm2', name: 'Eggs on toast', slot: 'breakfast', needs: [{ item: 'bread', portions: 1 }, { item: 'eggs', portions: 1 }], est_cost: 10, steps: 'Fry or scramble two eggs, serve on toast.' },
  { id: 'm3', name: 'Pap and beans', slot: 'dinner', needs: [{ category: 'staple', portions: 1 }, { item: 'beans', portions: 1 }], est_cost: 12, steps: 'Stiff pap, heat baked beans with onion and curry powder.' },
  { id: 'm4', name: 'Rice and eggs', slot: 'dinner', needs: [{ item: 'rice', portions: 1 }, { item: 'eggs', portions: 1 }], est_cost: 12, steps: 'Boil rice, fry eggs with onion and tomato, mix through.' },
  { id: 'm5', name: 'Mince and rice', slot: 'dinner', needs: [{ item: 'rice', portions: 1 }, { item: 'mince', portions: 1 }], est_cost: 25, steps: 'Brown mince with onion and tomato, serve on rice.' },
  { id: 'm6', name: 'Cabbage and potato', slot: 'dinner', needs: [{ item: 'cabbage', portions: 1 }, { item: 'potato', portions: 1 }], est_cost: 12, steps: 'Fry onion, add potato and cabbage, steam 15 min.' },
  { id: 'm7', name: 'Two-minute noodles and egg', slot: 'lunch', needs: [{ item: 'noodles', portions: 1 }, { item: 'eggs', portions: 0.5 }], est_cost: 9, steps: 'Cook noodles, crack an egg in for the last minute.' },
  { id: 'm8', name: 'Beans on toast', slot: 'lunch', needs: [{ item: 'bread', portions: 1 }, { item: 'beans', portions: 1 }], est_cost: 10, steps: 'Heat beans, pile onto toast.' },
];
