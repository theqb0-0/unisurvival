/**
 * Pay cycle maths: payday to payday. Everything here works in local dates.
 * The runway, "safe to spend today" and "payday in N days" all come from this file.
 */

const DAY = 24 * 60 * 60 * 1000;

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Payday in a given month, clamped to the month's length (payday 31 in February -> the 28th or 29th). */
function paydayIn(year: number, month: number, payday: number): Date {
  const last = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(Math.max(1, payday), last));
}

function daysBetween(a: Date, b: Date): number {
  return Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / DAY);
}

export type Cycle = {
  /** The most recent payday, today included. */
  start: Date;
  /** The next payday. */
  end: Date;
  /** Days from payday to payday. */
  days: number;
  /** Today's position, 1 on payday itself. */
  today: number;
  /** Days until the next payday. */
  daysToPayday: number;
  /** Days the money still has to cover, today included. */
  daysToCover: number;
};

export type CycleOverrides = {
  /** The day the money actually landed ("My money arrived"). Starts the month from that day. */
  cycleStart?: string | null;
  /** A late allowance now expected on this day ("My allowance is late"). The money must last until then. */
  lateUntil?: string | null;
};

export function payCycle(payday: number | null | undefined, now: Date = new Date(), o: CycleOverrides = {}): Cycle {
  const p = Number.isFinite(Number(payday)) && Number(payday) >= 1 ? Math.min(31, Math.round(Number(payday))) : 1;
  const today = startOfDay(now);
  let start = paydayIn(today.getFullYear(), today.getMonth(), p);
  if (start > today) start = paydayIn(today.getFullYear(), today.getMonth() - 1, p);
  let end = paydayIn(start.getFullYear(), start.getMonth() + 1, p);

  // The money landed on a different day than payday: the month starts when it landed.
  const landed = o.cycleStart ? parseLocal(o.cycleStart) : null;
  if (landed && landed <= today && daysBetween(landed, today) < 45) {
    start = startOfDay(landed);
    end = paydayIn(start.getFullYear(), start.getMonth() + 1, p);
    // Money that lands just before payday covers the payday after next.
    if (daysBetween(start, end) < 14) end = paydayIn(start.getFullYear(), start.getMonth() + 2, p);
    while (end <= today) end = paydayIn(end.getFullYear(), end.getMonth() + 1, p);
  }
  // The next allowance is late: stretch this month until it's expected.
  const late = o.lateUntil ? parseLocal(o.lateUntil) : null;
  if (late && late > today) end = startOfDay(late);

  const days = daysBetween(start, end);
  const position = daysBetween(start, today) + 1;
  const daysToPayday = daysBetween(today, end);
  return { start, end, days, today: position, daysToPayday, daysToCover: Math.max(1, daysToPayday) };
}

/** Position of a date in the cycle (1-based), or null if it falls outside. */
export function dayInCycle(cycle: Cycle, date: string | Date): number | null {
  const d = typeof date === 'string' ? parseLocal(date) : date;
  if (!d) return null;
  const n = daysBetween(cycle.start, d) + 1;
  return n >= 1 && n <= cycle.days ? n : null;
}

/** Date-only strings ("2026-12-04") are local dates; full timestamps are parsed as given. */
export function parseLocal(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "2026-12-04" for a local date, for Supabase date filters. */
export function isoDate(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export type Pace = 'good' | 'tight' | 'slow';

/**
 * How today's safe-to-spend compares with an even split of the whole allowance.
 * good: at least 90% of an even day. tight: at least half. slow: less than that.
 */
export function pace(safeToday: number, allowance: number, cycleDays: number): Pace {
  if (allowance <= 0 || cycleDays <= 0) return 'good';
  const even = allowance / cycleDays;
  if (safeToday >= even * 0.9) return 'good';
  if (safeToday >= even * 0.5) return 'tight';
  return 'slow';
}

export const PACE_LABEL: Record<Pace, string> = {
  good: 'On track',
  tight: 'Slow down a little',
  slow: 'Stick to the plan',
};
