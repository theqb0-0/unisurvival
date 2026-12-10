import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CategoryKey } from '../theme/colors';
import { categoryFor } from './categories';
import { Cycle, dayInCycle, isoDate, payCycle } from './cycle';
import { DEV_MOCK } from './dev';
import { supabase } from './supabase';

/** What happened last pay cycle. Shown on Home in the first days after payday. */
export type Recap = {
  from: Date;
  to: Date;
  allowance: number;
  spent: number;
  /** allowance - spent (can be negative) */
  kept: number;
  noSpendDays: number;
  days: number;
  top: [CategoryKey, number][];
  /** Days the app was opened last cycle. Counted, never a streak to lose. */
  checkins: number;
};

/** Show the recap for this many days after payday. */
export const RECAP_DAYS = 3;

const seenKey = (cycle: Cycle) => `outlast_recap_seen_${isoDate(cycle.start)}`;
const INTRO_KEY = 'outlast_intro_seen';
const CHECKIN_KEY = 'outlast_checkins';

/** Remembers that the app was opened today (on this phone only). Keeps about two months. */
export async function markCheckin(now = new Date()) {
  try {
    const raw = await AsyncStorage.getItem(CHECKIN_KEY);
    const days: string[] = raw ? JSON.parse(raw) : [];
    const today = isoDate(now);
    if (days.includes(today)) return;
    await AsyncStorage.setItem(CHECKIN_KEY, JSON.stringify([...days, today].slice(-70)));
  } catch {
    // Not worth bothering anyone over.
  }
}

/** How many days between from and to (inclusive) the app was opened. */
export async function checkinsBetween(from: Date, to: Date): Promise<number> {
  try {
    const raw = await AsyncStorage.getItem(CHECKIN_KEY);
    const days: string[] = raw ? JSON.parse(raw) : [];
    const a = isoDate(from);
    const b = isoDate(to);
    return days.filter(d => d >= a && d <= b).length;
  } catch {
    return 0;
  }
}

export async function shouldShowRecap(cycle: Cycle): Promise<boolean> {
  if (DEV_MOCK && !(await supabase.auth.getUser()).data.user) return true;
  if (cycle.today > RECAP_DAYS) return false;
  try {
    return (await AsyncStorage.getItem(seenKey(cycle))) !== '1';
  } catch {
    return false;
  }
}

export async function markRecapSeen(cycle: Cycle) {
  await AsyncStorage.setItem(seenKey(cycle), '1');
}

export async function shouldShowIntro(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(INTRO_KEY)) !== '1';
  } catch {
    return false;
  }
}

export async function markIntroSeen() {
  await AsyncStorage.setItem(INTRO_KEY, '1');
}

/** Loads last cycle's spending. Returns an error message instead of throwing. */
export async function loadRecap(payday: number | null, allowance: number): Promise<{ recap: Recap | null; error: string | null }> {
  const current = payCycle(payday);
  const prev = payCycle(payday, new Date(current.start.getTime() - 86400000));
  const { data: { user } } = await supabase.auth.getUser();

  let rows: { amount: number; category: string; date: string }[] = [];
  if (!user) {
    if (!DEV_MOCK) return { recap: null, error: null };
    const mk = (d: number, category: string, amount: number) => ({
      category,
      amount,
      date: new Date(prev.start.getFullYear(), prev.start.getMonth(), prev.start.getDate() + d, 12).toISOString(),
    });
    rows = [mk(0, 'Food', 320), mk(2, 'Transport', 180), mk(5, 'Data', 99), mk(9, 'Food', 210), mk(12, 'Social', 140), mk(18, 'Personal', 85), mk(22, 'Food', 160), mk(25, 'Transport', 90)];
  } else {
    const { data, error } = await supabase
      .from('transactions')
      .select('amount, category, date')
      .eq('user_id', user.id)
      .eq('type', 'expense')
      .gte('date', prev.start.toISOString())
      .lt('date', current.start.toISOString());
    if (error) return { recap: null, error: `Couldn't load last month. ${error.message}` };
    rows = (data as typeof rows) || [];
  }
  if (rows.length === 0) return { recap: null, error: null };

  const spent = rows.reduce((s, r) => s + Number(r.amount), 0);
  const spendDays = new Set(rows.map(r => dayInCycle(prev, r.date)).filter(Boolean));
  const totals = new Map<CategoryKey, number>();
  for (const r of rows) {
    const k = categoryFor(r.category).key;
    totals.set(k, (totals.get(k) ?? 0) + Number(r.amount));
  }
  const to = new Date(current.start.getTime() - 86400000);
  const checkins = DEV_MOCK && !user ? 22 : await checkinsBetween(prev.start, to);
  return {
    recap: {
      checkins,
      from: prev.start,
      to,
      allowance,
      spent,
      kept: allowance - spent,
      noSpendDays: prev.days - spendDays.size,
      days: prev.days,
      top: [...totals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3),
    },
    error: null,
  };
}
