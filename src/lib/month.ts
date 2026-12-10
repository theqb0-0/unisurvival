import { isoDate } from './cycle';
import { DEV_MOCK } from './dev';
import { isMissingTable } from './debit-orders';
import { supabase } from './supabase';

/**
 * Real-life payday: money lands early, late, or twice. These change the month the app plans for.
 * Each returns an error message, or null when it worked.
 */
async function updateProfile(fields: Record<string, unknown>): Promise<string | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return DEV_MOCK ? null : 'Sign in to change this.';
  const { error } = await supabase.from('profiles').update(fields).eq('id', user.id);
  if (!error) return null;
  if (isMissingTable(error)) return 'Your database needs the latest update. Run the new SQL in Supabase, then try again.';
  return error.message;
}

/** "My money arrived": the month starts today, and any late flag is cleared. */
export function moneyArrived(on: Date = new Date()) {
  return updateProfile({ cycle_start: isoDate(on), late_until: null });
}

/** "My allowance is late": plan until this date instead of payday. */
export function allowanceLate(until: Date) {
  return updateProfile({ late_until: isoDate(until) });
}

/** Back to the normal payday. */
export function clearLate() {
  return updateProfile({ late_until: null });
}

export function setFoodSetup(fields: { cooks?: boolean; food_budget?: number | null }) {
  return updateProfile(fields);
}

/**
 * "Match my balance": books the gap between Outlast and the bank as one untracked entry,
 * so a missed day of logging never makes the numbers useless.
 */
export async function matchBalance(outlastLeft: number, bankBalance: number): Promise<{ error: string | null; diff: number }> {
  const diff = Math.round((outlastLeft - bankBalance) * 100) / 100;
  if (Math.abs(diff) < 1) return { error: null, diff: 0 };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: DEV_MOCK ? null : 'Sign in to save this.', diff };
  const { error } = await supabase.from('transactions').insert({
    user_id: user.id,
    amount: Math.abs(diff),
    category: diff > 0 ? 'Other' : 'Income',
    note: diff > 0 ? 'Untracked spending' : 'Untracked money in',
    type: diff > 0 ? 'expense' : 'income',
    date: new Date().toISOString(),
  });
  return { error: error ? `Couldn't save that. ${error.message}` : null, diff };
}

/** Official NSFAS channels (checked December 2026). */
export const NSFAS_HELP = {
  phone: '08000 67327',
  email: 'collections@nsfas.org.za',
  portal: 'https://my.nsfas.org.za',
};
