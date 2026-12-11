import * as ImagePicker from 'expo-image-picker';
import { DEV_MOCK } from './dev';
import { supabase } from './supabase';

export type ReceiptItem = { name: string; qty?: number; price?: number };
export type ParsedReceipt = {
  store: string;
  date: string;
  total: number;
  items: ReceiptItem[];
  needsReview?: boolean;
};

const STORE_CATEGORY: [string[], string][] = [
  [['checkers', 'shoprite', 'pick n pay', 'pnp', 'woolworths', 'spar', 'boxer', 'usave', 'food lover', 'makro', 'kfc', 'mcdonald', 'nando', 'steers', 'chicken licken', 'debonairs', 'roman', 'wimpy'], 'Food'],
  [['engen', 'shell', 'bp', 'sasol', 'caltex', 'total', 'astron', 'uber', 'bolt', 'gautrain', 'putco', 'metrorail', 'rea vaya', 'myciti'], 'Transport'],
  [['vodacom', 'mtn', 'cell c', 'telkom', 'rain'], 'Data'],
  [['clicks', 'dis-chem', 'dischem', 'mr price', 'pep', 'ackermans', 'jet', 'edgars', 'h&m', 'cotton on'], 'Personal'],
  [['cna', 'van schaik', 'exclusive books', 'takealot'], 'Textbooks'],
];

/** Category guess from the store name. Code, not AI. The person can always change it. */
export function categoryForStore(store: string): string {
  const s = store.toLowerCase();
  for (const [words, cat] of STORE_CATEGORY) if (words.some(w => s.includes(w))) return cat;
  return 'Other';
}

export type PickResult = { ok: true; base64: string; mimeType: string } | { ok: false; message: string | null };

/** Opens the camera or gallery and returns one photo as base64. message null means the person cancelled. */
export async function pickReceipt(source: 'camera' | 'gallery'): Promise<PickResult> {
  try {
    const perm =
      source === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      return {
        ok: false,
        message: source === 'camera' ? 'Allow camera access in your phone settings to scan.' : 'Allow photo access in your phone settings to pick a slip.',
      };
    }
    // Compressed hard: a slip only needs to be readable, and photos cost data.
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.3, base64: true, exif: false };
    const res = source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (res.canceled || !res.assets?.[0]) return { ok: false, message: null };
    const a = res.assets[0];
    if (!a.base64) return { ok: false, message: "Couldn't read that photo. Try another one." };
    const mimeType = a.mimeType && ['image/jpeg', 'image/png', 'image/webp'].includes(a.mimeType) ? a.mimeType : 'image/jpeg';
    return { ok: true, base64: a.base64, mimeType };
  } catch {
    return { ok: false, message: "Couldn't open the camera or gallery." };
  }
}

/** Sends the photo to the parse-receipt Edge Function. Returns a friendly message on failure. */
export async function readReceipt(base64: string, mimeType: string): Promise<{ receipt: ParsedReceipt | null; error: string | null }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    if (!DEV_MOCK) return { receipt: null, error: 'Sign in to scan receipts.' };
    await new Promise(r => setTimeout(r, 900));
    return {
      receipt: {
        store: 'Checkers Braamfontein',
        date: new Date().toISOString().slice(0, 10),
        total: 186.47,
        items: [
          { name: 'Tastic rice 2kg', qty: 1, price: 54.99 },
          { name: 'Eggs 18', qty: 1, price: 62.99 },
          { name: 'Albany bread', qty: 1, price: 19.99 },
          { name: 'Baked beans 410g', qty: 2, price: 24.25 },
        ],
      },
      error: null,
    };
  }
  const { data, error } = await supabase.functions.invoke('parse-receipt', { body: { image: base64, mimeType } });
  if (error) {
    let message = "Couldn't read that slip. Try better light, or enter it by hand.";
    try {
      const body = await (error as { context?: Response }).context?.json();
      if (body?.message) message = body.message;
    } catch {
      // keep the default message
    }
    return { receipt: null, error: message };
  }
  const r = data as ParsedReceipt | null;
  if (!r || typeof r.total !== 'number') return { receipt: null, error: "Couldn't read that slip. Try again or enter it by hand." };
  return { receipt: { ...r, items: r.items ?? [] }, error: null };
}
