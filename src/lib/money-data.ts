import type { CategoryKey } from '../theme/colors';
import { categoryFor } from './categories';
import { Cycle, dayInCycle, flexCycle, isoDate, pace, Pace, payCycle } from './cycle';
import { DebitOrder, isMissingTable, MOCK_DEBIT_ORDERS, nextDueInCycle } from './debit-orders';
import { DEV_MOCK } from './dev';
import { supabase } from './supabase';

/**
 * One loader and one set of sums for Home and Money, so both screens always agree.
 * "Spoken for" = debts you owe + debit orders and planned payments due before payday.
 */

export type Profile = {
  name: string | null;
  allowance: number | null;
  payday: number | null;
  cycle_start?: string | null;
  late_until?: string | null;
  food_budget?: number | null;
  cooks?: boolean | null;
  /** 'payday' (money on a set day each month) or 'flexible' (no payday: irregular or no income right now). */
  income_type?: 'payday' | 'flexible' | null;
  /** Flexible only: the date the money has to last until. Optional. */
  last_until?: string | null;
};

/** Flexible: no payday. Here "allowance" holds the money they had when they last set it (on cycle_start). */
export const isFlexible = (p: Profile | null | undefined) => p?.income_type === 'flexible';

/** Has the person told Outlast about their money yet? A flexible balance of R0 counts: some people have nothing right now. */
export function needsMoneySetup(p: Profile | null | undefined) {
  if (!p || p.allowance === null || p.allowance === undefined) return true;
  return !isFlexible(p) && Number(p.allowance) <= 0;
}

/** The period for a profile: payday to payday (with money arrived / money late), or the flexible period. */
export function cycleFor(p: Profile | null | undefined, now = new Date()): Cycle {
  if (isFlexible(p)) return flexCycle(p?.cycle_start, p?.last_until, now);
  return payCycle(p?.payday, now, { cycleStart: p?.cycle_start, lateUntil: p?.late_until });
}
export type Txn = { id: string; category: string; amount: number; note: string | null; date: string };
export type MoneyTask = { id: string; title: string; amount: number | null; due_date: string; type: string };
export type Debt = {
  id: string;
  name: string;
  amount: number;
  direction: 'i_owe' | 'owed_to_me';
  detail: string | null;
  created_at?: string;
};

export type MoneyData = {
  profile: Profile | null;
  txns: Txn[];
  /** Extra money received since payday (transactions of type income). Adds to the allowance. */
  income: Txn[];
  tasks: MoneyTask[];
  debts: Debt[];
  orders: DebitOrder[];
  /** The debit_orders table does not exist yet. */
  ordersMissing: boolean;
  /** Messages to show the person. Empty when everything loaded. */
  errors: string[];
  /** No session and no dev mock: send to onboarding. */
  signedOut: boolean;
  /** Average rand per GB of data bought in the last 90 days, when bundle sizes were logged. */
  dataPerGb?: number | null;
};

/** Rand per GB across bundles that have a size. Null when there's nothing to average. */
export function perGb(rows: { amount: number; data_mb: number | null }[]): number | null {
  const sized = rows.filter(r => r.data_mb && r.data_mb > 0);
  const mb = sized.reduce((s, r) => s + (r.data_mb ?? 0), 0);
  if (!mb) return null;
  return Math.round((sized.reduce((s, r) => s + Number(r.amount), 0) / mb) * 1024);
}

function mock(): MoneyData {
  const cycle = payCycle(1);
  const pattern: [string, number, string][] = [
    ['Food', 86, 'Checkers'], ['Transport', 18, 'Taxi'], ['Data', 29, '1GB bundle'], ['Food', 42, 'Bread and eggs'],
    ['Social', 60, 'Braai'], ['Transport', 18, 'Taxi'], ['Personal', 45, 'Toiletries'], ['Food', 35, 'Kota'],
  ];
  const txns: Txn[] = [];
  for (let d = 1; d <= cycle.today; d++) {
    if (d % 3 === 0) continue;
    const [category, amount, note] = pattern[d % pattern.length];
    const date = new Date(cycle.start.getFullYear(), cycle.start.getMonth(), cycle.start.getDate() + d - 1, 12);
    txns.push({ id: String(d), category, amount, note, date: date.toISOString() });
  }
  const inDays = (n: number) => isoDate(new Date(Date.now() + n * 86400000));
  return {
    // Dev only: localStorage outlast_mock_flex=1 previews the no-payday version.
    profile:
      typeof localStorage !== 'undefined' && localStorage.getItem('outlast_mock_flex') === '1'
        ? { name: 'Sipho', allowance: 1500, payday: null, income_type: 'flexible', cycle_start: isoDate(cycle.start), last_until: null }
        : { name: 'Sipho', allowance: 1500, payday: 1 },
    txns: txns.reverse(),
    income: [],
    tasks: [
      { id: 't1', title: 'Pay Nandi back', amount: 150, due_date: inDays(3), type: 'pay' },
      { id: 't2', title: "Zintle's birthday", amount: 120, due_date: inDays(6), type: 'save' },
    ],
    debts: [
      { id: 'b1', name: 'Payflex', amount: 200, direction: 'i_owe', detail: 'Woolworths order' },
      { id: 'b2', name: 'Thabo', amount: 80, direction: 'owed_to_me', detail: 'Covered his lunch' },
      { id: 'b3', name: 'Lwazi', amount: 50, direction: 'i_owe', detail: 'Taxi money' },
    ],
    orders: MOCK_DEBIT_ORDERS,
    ordersMissing: false,
    errors: [],
    signedOut: false,
    dataPerGb: 29,
  };
}

/** Profile with the newer columns; falls back to the basics if the month_rescue migration hasn't run yet. */
export async function loadProfile(userId: string): Promise<{ profile: Profile } | { error: string }> {
  const full = await supabase
    .from('profiles')
    .select('name, allowance, payday, cycle_start, late_until, food_budget, cooks, income_type, last_until')
    .eq('id', userId)
    .single();
  if (!full.error) return { profile: full.data as Profile };
  if (!isMissingTable(full.error)) return { error: full.error.message };
  // Before the flexible-income migration.
  const mid = await supabase
    .from('profiles')
    .select('name, allowance, payday, cycle_start, late_until, food_budget, cooks')
    .eq('id', userId)
    .single();
  if (!mid.error) return { profile: mid.data as Profile };
  if (!isMissingTable(mid.error)) return { error: mid.error.message };
  const basic = await supabase.from('profiles').select('name, allowance, payday').eq('id', userId).single();
  if (basic.error) return { error: basic.error.message };
  return { profile: basic.data as Profile };
}

export async function loadMoney(): Promise<MoneyData> {
  const empty: MoneyData = {
    profile: null, txns: [], income: [], tasks: [], debts: [], orders: [], ordersMissing: false, errors: [], signedOut: false,
  };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return DEV_MOCK ? mock() : { ...empty, signedOut: true };

  const p = await loadProfile(user.id);
  if ('error' in p) return { ...empty, errors: [`Couldn't load your profile. ${p.error}`] };

  const cycle = cycleFor(p.profile);
  const since = new Date(Date.now() - 90 * 86400000).toISOString();
  const [tx, inc, tk, db, dO, dm] = await Promise.all([
    supabase
      .from('transactions')
      .select('id, category, amount, note, date')
      .eq('user_id', user.id)
      .eq('type', 'expense')
      .gte('date', cycle.start.toISOString())
      .order('date', { ascending: false }),
    supabase
      .from('transactions')
      .select('id, category, amount, note, date')
      .eq('user_id', user.id)
      .eq('type', 'income')
      .gte('date', cycle.start.toISOString()),
    supabase
      .from('money_tasks')
      .select('id, title, amount, due_date, type')
      .eq('user_id', user.id)
      .eq('status', 'open')
      .gte('due_date', isoDate(new Date()))
      .order('due_date', { ascending: true })
      .limit(20),
    supabase
      .from('debts')
      .select('id, name, amount, direction, detail, created_at')
      .eq('user_id', user.id)
      .eq('settled', false)
      .order('created_at', { ascending: false }),
    supabase
      .from('debit_orders')
      .select('id, name, amount, day_of_month, category, active')
      .eq('user_id', user.id)
      .eq('active', true)
      .order('day_of_month', { ascending: true }),
    // Bundle sizes are optional and live in a newer column; a missing column just means no figure.
    supabase
      .from('transactions')
      .select('amount, data_mb')
      .eq('user_id', user.id)
      .eq('category', 'Data')
      .not('data_mb', 'is', null)
      .gte('date', since),
  ]);

  const errors: string[] = [];
  if (tx.error) errors.push(`Couldn't load your spending. ${tx.error.message}`);
  if (inc.error) errors.push(`Couldn't load money you added. ${inc.error.message}`);
  if (tk.error) errors.push(`Couldn't load your plans. ${tk.error.message}`);
  if (db.error) errors.push(`Couldn't load your debts. ${db.error.message}`);
  const ordersMissing = isMissingTable(dO.error);
  if (dO.error && !ordersMissing) errors.push(`Couldn't load your debit orders. ${dO.error.message}`);

  return {
    profile: p.profile,
    txns: (tx.data as Txn[]) || [],
    income: (inc.data as Txn[]) || [],
    tasks: (tk.data as MoneyTask[]) || [],
    debts: ((db.data as Debt[]) || []).map(d => ({ ...d, amount: Number(d.amount) })),
    orders: ((dO.data as DebitOrder[]) || []).map(o => ({ ...o, amount: Number(o.amount) })),
    ordersMissing,
    errors,
    signedOut: false,
    dataPerGb: dm.error ? null : perGb((dm.data as { amount: number; data_mb: number | null }[]) || []),
  };
}

export type UpcomingItem = {
  id: string;
  kind: 'task' | 'order';
  title: string;
  amount: number;
  date: Date;
  /** pay | save | plan for tasks; the order's category for debit orders. */
  type: string;
};

export type MoneySummary = {
  cycle: Cycle;
  /** Allowance plus extra money received since payday. */
  allowance: number;
  /** Extra money received since payday. */
  extra: number;
  spent: number;
  left: number;
  owe: number;
  owed: number;
  /** owed - owe */
  net: number;
  ordersDue: number;
  tasksDue: number;
  spokenFor: number;
  /** left - spokenFor, never below zero */
  free: number;
  safeToday: number;
  pace: Pace;
  upcoming: UpcomingItem[];
  runway: (CategoryKey | null)[];
  dueDays: number[];
  byCategory: [CategoryKey, number][];
};

export function summarise(
  d: Pick<MoneyData, 'profile' | 'txns' | 'tasks' | 'debts' | 'orders'> & Partial<Pick<MoneyData, 'income'>>,
  now = new Date(),
): MoneySummary {
  const cycle = cycleFor(d.profile, now);
  const extra = (d.income ?? []).reduce((s, x) => s + Number(x.amount), 0);
  const allowance = (Number(d.profile?.allowance) || 0) + extra;
  const spent = d.txns.reduce((s, x) => s + Number(x.amount), 0);
  const left = allowance - spent;
  const owe = d.debts.filter(x => x.direction === 'i_owe').reduce((s, x) => s + x.amount, 0);
  const owed = d.debts.filter(x => x.direction === 'owed_to_me').reduce((s, x) => s + x.amount, 0);

  const upcoming: UpcomingItem[] = [];
  for (const o of d.orders) {
    const due = nextDueInCycle(o, cycle, now);
    if (due) upcoming.push({ id: o.id, kind: 'order', title: o.name, amount: o.amount, date: due, type: o.category });
  }
  for (const t of d.tasks) {
    const day = dayInCycle(cycle, t.due_date);
    if (day === null || day < cycle.today) continue;
    const date = new Date(cycle.start.getFullYear(), cycle.start.getMonth(), cycle.start.getDate() + day - 1);
    upcoming.push({ id: t.id, kind: 'task', title: t.title, amount: Number(t.amount) || 0, date, type: t.type });
  }
  upcoming.sort((a, b) => a.date.getTime() - b.date.getTime());

  const ordersDue = upcoming.filter(u => u.kind === 'order').reduce((s, u) => s + u.amount, 0);
  const tasksDue = upcoming.filter(u => u.kind === 'task' && u.type === 'pay').reduce((s, u) => s + u.amount, 0);
  const spokenFor = owe + ordersDue + tasksDue;
  const free = Math.max(0, left - spokenFor);
  const safeToday = free / cycle.daysToCover;

  const perDay = new Map<number, Map<CategoryKey, number>>();
  const totals = new Map<CategoryKey, number>();
  for (const x of d.txns) {
    const key = categoryFor(x.category).key;
    totals.set(key, (totals.get(key) ?? 0) + Number(x.amount));
    const day = dayInCycle(cycle, x.date);
    if (!day) continue;
    const m = perDay.get(day) ?? new Map<CategoryKey, number>();
    m.set(key, (m.get(key) ?? 0) + Number(x.amount));
    perDay.set(day, m);
  }
  const runway = Array.from({ length: cycle.days }, (_, i) => {
    const m = perDay.get(i + 1);
    return m ? [...m.entries()].sort((a, b) => b[1] - a[1])[0][0] : null;
  });
  const dueDays = upcoming
    .map(u => dayInCycle(cycle, u.date))
    .filter((n): n is number => n !== null);

  return {
    cycle,
    allowance,
    extra,
    spent,
    left,
    owe,
    owed,
    net: owed - owe,
    ordersDue,
    tasksDue,
    spokenFor,
    free,
    safeToday,
    pace: pace(safeToday, allowance, cycle.days),
    upcoming,
    runway,
    dueDays,
    byCategory: [...totals.entries()].sort((a, b) => b[1] - a[1]),
  };
}
