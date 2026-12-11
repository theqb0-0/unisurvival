import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';

/**
 * Offline-first logging. A spend that can't reach the server is kept on the phone and sent later,
 * so logging never fails because data ran out. Home also keeps the last numbers it loaded,
 * so the key number shows even with no signal.
 */

const PENDING_KEY = 'outlast_pending_txns';
const CACHE_KEY = 'outlast_home_cache';

export type PendingTxn = {
  /** Local id, "pending-<time>". */
  localId: string;
  row: Record<string, unknown>;
};

/** True when an error looks like no signal rather than a real problem with the data. */
export function isNetworkError(err: { message?: string } | null | undefined): boolean {
  const m = (err?.message ?? '').toLowerCase();
  return (
    m.includes('network request failed') ||
    m.includes('failed to fetch') ||
    m.includes('network error') ||
    m.includes('timed out') ||
    m.includes('timeout') ||
    m.includes('internet')
  );
}

export async function pendingTxns(): Promise<PendingTxn[]> {
  try {
    const raw = await AsyncStorage.getItem(PENDING_KEY);
    return raw ? (JSON.parse(raw) as PendingTxn[]) : [];
  } catch {
    return [];
  }
}

async function savePending(list: PendingTxn[]) {
  await AsyncStorage.setItem(PENDING_KEY, JSON.stringify(list));
}

/** Keep a spend on the phone until it can be sent. Returns its local id. */
export async function queueTxn(row: Record<string, unknown>): Promise<string> {
  const localId = `pending-${Date.now()}`;
  const list = await pendingTxns();
  await savePending([...list, { localId, row }]);
  return localId;
}

export async function dropPending(localId: string) {
  const list = await pendingTxns();
  await savePending(list.filter(p => p.localId !== localId));
}

/**
 * Send whatever is waiting. Stops at the first network error (still offline) and keeps the rest.
 * Returns how many were sent and any real (non-network) error so it can be shown.
 */
export async function flushPending(): Promise<{ sent: number; error: string | null }> {
  const list = await pendingTxns();
  if (!list.length) return { sent: 0, error: null };
  let sent = 0;
  const left: PendingTxn[] = [];
  let error: string | null = null;
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    const { error: err } = await supabase.from('transactions').insert(p.row);
    if (!err) {
      sent += 1;
      continue;
    }
    if (isNetworkError(err)) {
      left.push(...list.slice(i));
      break;
    }
    // A real error: keep it so nothing is lost, and say so.
    error = `A spend saved on your phone couldn't sync. ${err.message}`;
    left.push(p);
  }
  await savePending(left);
  return { sent, error };
}

/** Remember the last numbers Home showed, with the time. */
export async function cacheHome(data: unknown) {
  try {
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify({ at: new Date().toISOString(), data }));
  } catch {
    // The cache is a convenience; losing it is fine.
  }
}

export async function cachedHome<T>(): Promise<{ at: Date; data: T } | null> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at: string; data: T };
    return { at: new Date(parsed.at), data: parsed.data };
  } catch {
    return null;
  }
}
