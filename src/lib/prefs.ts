import AsyncStorage from '@react-native-async-storage/async-storage';
import { isoDate } from './cycle';

/**
 * Small settings and memories kept on the phone. None of it is sensitive and none of it needs the database.
 */

const KEYS = {
  dataSaver: 'outlast_data_saver',
  celebrate: 'outlast_celebrate',
  shopDay: 'outlast_shop_day',
  freshStart: 'outlast_fresh_start',
  timings: 'outlast_log_timings',
  whatsNew: 'outlast_whats_new_seen',
  paydaysMade: 'outlast_paydays_made',
  appLock: 'outlast_app_lock',
  remind: 'outlast_reminders',
  hadSession: 'outlast_had_session',
  pendingSetup: 'outlast_pending_setup',
  foodVisited: 'outlast_food_visited',
} as const;

async function get<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

async function set(key: string, value: unknown) {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Settings on the phone are best effort.
  }
}

/** Data saver: ask before uploading photos (receipt scan). */
export const getDataSaver = () => get<boolean>(KEYS.dataSaver, false);
export const setDataSaver = (on: boolean) => set(KEYS.dataSaver, on);

/** Celebrate my wins: a warmer, hype voice when things go well. On unless turned off. */
export const getCelebrate = () => get<boolean>(KEYS.celebrate, true);
export const setCelebrate = (on: boolean) => set(KEYS.celebrate, on);

/** App lock with fingerprint, face or phone PIN. */
export const getAppLock = () => get<boolean>(KEYS.appLock, false);
export const setAppLock = (on: boolean) => set(KEYS.appLock, on);

/** Reminders (payday, shop day, debit order tomorrow). */
export const getReminders = () => get<boolean>(KEYS.remind, false);
export const setReminders = (on: boolean) => set(KEYS.remind, on);

/**
 * Shop day: the answer to "When will you shop this week?" (implementation intention).
 * weekday 0 = Sunday. Null when not set.
 */
export type ShopDay = { weekday: number; hour: number } | null;
export const getShopDay = () => get<ShopDay>(KEYS.shopDay, null);
export const setShopDay = (day: ShopDay) => set(KEYS.shopDay, day);
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/**
 * Fresh start: after a rough stretch, the pace bar measures from today instead of payday.
 * Nothing logged is deleted. Cleared when a new pay cycle starts.
 */
export type FreshStart = { date: string; left: number; cycleStart: string } | null;
export const getFreshStart = () => get<FreshStart>(KEYS.freshStart, null);
export const setFreshStart = (f: FreshStart) => set(KEYS.freshStart, f);

/** Time from opening the Log sheet to saving, in ms. Kept for the last 30 logs, on this phone only. */
export async function recordLogTime(ms: number) {
  const list = await get<number[]>(KEYS.timings, []);
  await set(KEYS.timings, [...list, Math.round(ms)].slice(-30));
}
export const getLogTimes = () => get<number[]>(KEYS.timings, []);

/** What's new: a one-time card after an update that moves things. */
export const WHATS_NEW_VERSION = '2026-12-11b';
export async function whatsNewPending() {
  return (await get<string | null>(KEYS.whatsNew, null)) !== WHATS_NEW_VERSION;
}
export const markWhatsNewSeen = () => set(KEYS.whatsNew, WHATS_NEW_VERSION);

/** Paydays made: pay cycles that ended with money to spare. Stored as cycle start dates. */
export async function recordPaydayMade(cycleStart: Date) {
  const list = await get<string[]>(KEYS.paydaysMade, []);
  const key = isoDate(cycleStart);
  if (!list.includes(key)) await set(KEYS.paydaysMade, [...list, key].slice(-36));
}
export async function paydaysMade(): Promise<number> {
  return (await get<string[]>(KEYS.paydaysMade, [])).length;
}

/** Was someone signed in on this phone before? Lets us explain a session ending instead of a silent bounce. */
export const getHadSession = () => get<boolean>(KEYS.hadSession, false);
export const setHadSession = (v: boolean) => set(KEYS.hadSession, v);

/** Value-first onboarding: allowance and payday picked before sign-up, saved after. */
export type PendingSetup = (import('./money-setup').MoneySetup & { name: string }) | null;
export const getPendingSetup = () => get<PendingSetup>(KEYS.pendingSetup, null);
export const setPendingSetup = (p: PendingSetup) => set(KEYS.pendingSetup, p);

/** First visit to Food shows the cupboard step there. */
export const getFoodVisited = () => get<boolean>(KEYS.foodVisited, false);
export const setFoodVisited = () => set(KEYS.foodVisited, true);

/** One-off cards (new semester, new week, what's new) remember being dismissed by key. */
export async function isDismissed(key: string) {
  return (await get<string[]>('outlast_dismissed', [])).includes(key);
}
export async function dismiss(key: string) {
  const list = await get<string[]>('outlast_dismissed', []);
  if (!list.includes(key)) await set('outlast_dismissed', [...list, key].slice(-60));
}
