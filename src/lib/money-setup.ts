import { isoDate } from './cycle';
import { isMissingTable } from './debit-orders';
import { supabase } from './supabase';

/**
 * How someone's money works. Outlast fits either:
 * - payday: money arrives on a set day each month (salary, allowance, bursary, grant), or
 * - flexible: no payday. Income varies, or there is none right now. They say what they have,
 *   and optionally a date it has to last until.
 */
export type MoneySetup = {
  incomeType: 'payday' | 'flexible';
  /** Payday: the amount that arrives each payday. Flexible: what they have right now. */
  amount: number;
  payday: number | null;
  /** Flexible only, optional: YYYY-MM-DD. */
  lastUntil: string | null;
};

/** "Make it last until" choices for flexible money. Null means no end date. */
export function untilOptions(now = new Date()) {
  const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const plus = (days: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  return [
    { key: 'none', label: 'No end date', date: null as string | null },
    { key: 'month', label: 'End of this month', date: isoDate(endOfMonth.getTime() - now.getTime() < 5 * 86400000 ? new Date(now.getFullYear(), now.getMonth() + 2, 0) : endOfMonth) },
    { key: '2w', label: 'In 2 weeks', date: isoDate(plus(14)) },
    { key: '1m', label: 'In a month', date: isoDate(plus(30)) },
    { key: '3m', label: 'In 3 months', date: isoDate(plus(91)) },
  ];
}

/**
 * Save it to the profile. For flexible money (or when asked) the period restarts today, because the amount
 * is "what I have now". Returns an error message to show, or null.
 */
export async function saveMoneySetup(userId: string, s: MoneySetup, opts: { restart?: boolean } = {}): Promise<string | null> {
  const restart = opts.restart ?? s.incomeType === 'flexible';
  const row: Record<string, unknown> = {
    allowance: s.amount,
    payday: s.incomeType === 'payday' ? s.payday : null,
    income_type: s.incomeType,
    last_until: s.incomeType === 'flexible' ? s.lastUntil : null,
    late_until: null,
  };
  if (restart) row.cycle_start = isoDate(new Date());
  const { error } = await supabase.from('profiles').update(row).eq('id', userId);
  if (!error) return null;
  if (!isMissingTable(error)) return `Couldn't save your money details. ${error.message}`;
  // The database hasn't had the flexible-income update yet.
  if (s.incomeType === 'flexible') {
    return 'Your database needs the latest update before Outlast can work without a payday. Run the new SQL in Supabase, then try again.';
  }
  const { error: e2 } = await supabase.from('profiles').update({ allowance: s.amount, payday: s.payday }).eq('id', userId);
  return e2 ? `Couldn't save your money details. ${e2.message}` : null;
}
