import { Cycle } from './cycle';

export type DebitOrder = {
  id: string;
  name: string;
  amount: number;
  day_of_month: number;
  category: string;
  active: boolean;
};

/** Sipho's debit orders, for EXPO_PUBLIC_DEV_MOCK=1 only. */
export const MOCK_DEBIT_ORDERS: DebitOrder[] = [
  { id: 'd1', name: 'Vodacom contract', amount: 99, day_of_month: 15, category: 'Data', active: true },
  { id: 'd2', name: 'Spotify Student', amount: 39, day_of_month: 20, category: 'Social', active: true },
];

/** A table or column a migration adds does not exist yet (the migration has not been run). */
export function isMissingTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    ['42P01', 'PGRST205', '42703', 'PGRST204'].includes(error.code ?? '') ||
    /could not find the (table|.*column)|does not exist/i.test(error.message ?? '')
  );
}

/** The next date this order leaves, if that is today or later and before the next payday. */
export function nextDueInCycle(order: DebitOrder, cycle: Cycle, now: Date = new Date()): Date | null {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (let m = 0; m < 2; m++) {
    const y = today.getFullYear();
    const mo = today.getMonth() + m;
    const last = new Date(y, mo + 1, 0).getDate();
    const d = new Date(y, mo, Math.min(order.day_of_month, last));
    if (d >= today && d < cycle.end) return d;
  }
  return null;
}
