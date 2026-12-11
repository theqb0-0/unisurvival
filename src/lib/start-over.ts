import AsyncStorage from '@react-native-async-storage/async-storage';
import { isMissingTable } from './debit-orders';
import { supabase } from './supabase';

/** Tables holding someone's own rows (same list the delete-account function clears). */
const USER_TABLES = [
  'pantry_usage',
  'pantry',
  'transactions',
  'debts',
  'budgets',
  'money_tasks',
  'meal_plans',
  'shopping_list',
  'food_budget',
  'debit_orders',
];

/** Phone-only memories to forget too. Theme, greeting language and the welcome flag stay. */
const LOCAL_KEYS = [
  'outlast_pending_txns',
  'outlast_home_cache',
  'outlast_checkins',
  'outlast_fresh_start',
  'outlast_shop_day',
  'outlast_paydays_made',
  'outlast_log_timings',
  'outlast_dismissed',
  'outlast_pending_setup',
  'outlast_food_visited',
];

/**
 * Start over: clear everything they logged and their money details, but keep the account.
 * Returns an error to show, or null when done.
 */
export async function startOver(): Promise<string | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return 'Sign in first.';
  const failed: string[] = [];
  for (const table of USER_TABLES) {
    const { error } = await supabase.from(table).delete().eq('user_id', user.id);
    // A table that doesn't exist yet holds no data.
    if (error && !isMissingTable(error) && !error.message.toLowerCase().includes('does not exist')) failed.push(table);
  }
  const reset: Record<string, unknown> = {
    allowance: null,
    payday: null,
    cycle_start: null,
    late_until: null,
    food_budget: null,
    income_type: 'payday',
    last_until: null,
  };
  let { error: pErr } = await supabase.from('profiles').update(reset).eq('id', user.id);
  if (pErr && isMissingTable(pErr)) ({ error: pErr } = await supabase.from('profiles').update({ allowance: null, payday: null }).eq('id', user.id));
  if (pErr) failed.push(`profile (${pErr.message})`);
  await AsyncStorage.multiRemove(LOCAL_KEYS).catch(() => undefined);
  return failed.length ? `Some things couldn't be cleared: ${failed.join(', ')}. Try again, or message us.` : null;
}
