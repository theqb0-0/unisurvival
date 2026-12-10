import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import { categoryFor } from './categories';
import { DEV_MOCK } from './dev';
import { categoryForStore } from './receipt';

/**
 * Bank alerts: Outlast reads the transaction notifications your bank app (or SMS app) shows,
 * on the phone only. Nothing here leaves the device until the person taps Log.
 */
type Native = {
  isEnabled(): boolean;
  openSettings(): void;
  getPending(): string;
  remove(ids: string[]): void;
  clear(): void;
};

const native = Platform.OS === 'android' ? requireOptionalNativeModule<Native>('BankAlerts') : null;

export type RawAlert = { id: string; app: string; package: string; title: string; text: string; postedAt: number };

export type BankAlert = {
  id: string;
  app: string;
  amount: number;
  direction: 'out' | 'in';
  /** Shop, person or source, if the alert names one. */
  who: string | null;
  /** Category label for spending (matches CATEGORIES labels). */
  category: string;
  date: Date;
  text: string;
};

/** False in Expo Go and on the web: the reader needs the installed app. */
export const bankAlertsAvailable = !!native || DEV_MOCK;

// Sample alerts for the web preview and Expo Go in dev mode. Made-up wording and numbers.
let mock: RawAlert[] = DEV_MOCK
  ? [
      { id: 'm1', app: 'Capitec', package: 'mock', title: 'Purchase', text: 'Purchase of R86.50 at CHECKERS BRAAMFONTEIN. Avail R1 204.32', postedAt: Date.now() - 3 * 3600_000 },
      { id: 'm2', app: 'FNB', package: 'mock', title: 'FNB', text: 'FNB: R45.00 paid from Cheq a/c..0000 @ Uber Eats. Avail R1 159.32', postedAt: Date.now() - 26 * 3600_000 },
      { id: 'm3', app: 'Capitec', package: 'mock', title: 'Money in', text: 'Money in: R300.00 received from MAMA. Ref: food money', postedAt: Date.now() - 30 * 3600_000 },
    ]
  : [];
// Dev only: remember the sample switch across web reloads.
const store = (globalThis as { localStorage?: { getItem(k: string): string | null; setItem(k: string, v: string): void } }).localStorage;
let mockEnabled = DEV_MOCK && store?.getItem('outlast_mock_bank') === '1';

export function isEnabled(): boolean {
  if (native) {
    try {
      return native.isEnabled();
    } catch {
      return false;
    }
  }
  return DEV_MOCK && mockEnabled;
}

export function openSettings() {
  if (native) native.openSettings();
  else if (DEV_MOCK) {
    mockEnabled = true;
    store?.setItem('outlast_mock_bank', '1');
  }
}

function readRaw(): RawAlert[] {
  if (native) {
    try {
      return JSON.parse(native.getPending()) as RawAlert[];
    } catch {
      return [];
    }
  }
  return DEV_MOCK && mockEnabled ? mock : [];
}

export function removeAlerts(ids: string[]) {
  if (native) native.remove(ids);
  else mock = mock.filter(x => !ids.includes(x.id));
}

/** Alerts waiting for a decision, parsed. Ones the reader can't make sense of are left out. */
export function pendingAlerts(): BankAlert[] {
  const out: BankAlert[] = [];
  for (const raw of readRaw()) {
    const parsed = parseAlert(`${raw.title}. ${raw.text}`);
    if (parsed) out.push({ ...parsed, id: raw.id, app: raw.app, date: new Date(raw.postedAt), text: raw.text });
  }
  return out;
}

// ---------- The reader ----------

const RAND = /R\s?((?:\d{1,3}(?:[ , ]\d{3})+|\d+)(?:[.,]\d{2})?)/g;
const BALANCE_BEFORE = /(avail|available|bal|balance)\W{0,3}$/i;
const IN_WORDS = /\b(received|deposit(ed)?|credit(ed)?|money in|inward|salary|paid (in)?to your|payment received|refund(ed)?)\b/i;
const OUT_WORDS = /\b(purchase|paid|payment|pmt|debit(ed)?|withdraw(al|n)?|spent|money out|reserved|debit order)\b/i;
const SKIP_WORDS = /\b(declined|failed|reversed|otp|one-time pin|unsuccessful)\b/i;
const WHO = /(?:\b(?:at|to|from)\s+|@\s*)([A-Za-z0-9][A-Za-z0-9&'.\-\s]{1,40}?)(?=\s+(?:on|ref|reference|for|avail|available|bal|balance|card|from|via|@)\b|\s+@|[.,;:)]|\s*$)/gi;

function toNumber(s: string): number {
  const clean = s.replace(/[\s ]/g, '');
  // "1,204.32" or "1 204,32": the last separator before two digits is the decimal point.
  const m = clean.match(/^(.*?)[.,](\d{2})$/);
  const whole = (m ? m[1] : clean).replace(/[.,]/g, '');
  return Number(whole) + (m ? Number(m[2]) / 100 : 0);
}

/** CHECKERS BRAAMFONTEIN becomes Checkers Braamfontein; short names like KFC, MTN and NSFAS stay as they are. */
function titleCase(s: string) {
  return s
    .trim()
    .split(/\s+/)
    .map(w => (w.length <= 5 && w === w.toUpperCase() ? w : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
    .join(' ');
}

export function parseAlert(text: string): Omit<BankAlert, 'id' | 'app' | 'date' | 'text'> | null {
  if (SKIP_WORDS.test(text)) return null;
  // The transaction amount comes first; skip anything that is a balance.
  let amount: number | null = null;
  for (const m of text.matchAll(RAND)) {
    const before = text.slice(Math.max(0, (m.index ?? 0) - 14), m.index ?? 0);
    if (BALANCE_BEFORE.test(before)) continue;
    amount = toNumber(m[1]);
    break;
  }
  if (!amount || amount <= 0) return null;

  const isIn = IN_WORDS.test(text) && !/\bpurchase\b/i.test(text);
  const isOut = OUT_WORDS.test(text);
  if (!isIn && !isOut) return null;
  const direction: 'in' | 'out' = isIn ? 'in' : 'out';

  // First named shop, person or source that isn't one of your own accounts.
  let who: string | null = null;
  for (const m of text.matchAll(WHO)) {
    const name = m[1].trim();
    if (/^(cheq|cheque|savings|acc|a\/c|account|your)\b/i.test(name)) continue;
    who = titleCase(name);
    break;
  }

  let category = 'Other';
  if (direction === 'out') {
    if (/\b(atm|cash withdrawal|withdraw)/i.test(text)) {
      who = 'Cash withdrawal';
    } else if (/\b(airtime|data|bundle)\b/i.test(text)) {
      category = 'Data';
    } else if (who) {
      category = categoryForStore(who);
    }
  }
  return { amount: Math.round(amount * 100) / 100, direction, who, category: categoryFor(category).label };
}
