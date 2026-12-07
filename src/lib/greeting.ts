import AsyncStorage from '@react-native-async-storage/async-storage';

/** Greeting language for Home. Stored on the phone only. */
export type GreetingLang = 'en' | 'xh' | 'zu' | 'st' | 'af';

export const GREETING_LANGS: { key: GreetingLang; label: string }[] = [
  { key: 'en', label: 'English' },
  { key: 'xh', label: 'isiXhosa' },
  { key: 'zu', label: 'isiZulu' },
  { key: 'st', label: 'Sesotho' },
  { key: 'af', label: 'Afrikaans' },
];

const WORDS: Record<GreetingLang, [string, string, string]> = {
  en: ['Morning', 'Afternoon', 'Evening'],
  xh: ['Molo', 'Molo', 'Molweni'],
  zu: ['Sawubona', 'Sawubona', 'Sawubona'],
  st: ['Dumela', 'Dumela', 'Dumela'],
  af: ['More', 'Middag', 'Naand'],
};

const KEY = 'outlast_greeting_lang';

export async function getGreetingLang(): Promise<GreetingLang> {
  try {
    const v = await AsyncStorage.getItem(KEY);
    return GREETING_LANGS.some(l => l.key === v) ? (v as GreetingLang) : 'en';
  } catch {
    return 'en';
  }
}

export async function setGreetingLang(lang: GreetingLang): Promise<void> {
  await AsyncStorage.setItem(KEY, lang);
}

export function greet(lang: GreetingLang, now = new Date()): string {
  const h = now.getHours();
  // Morning 5:00 to 11:59, afternoon to 17:59, evening from 18:00 and through the night.
  return WORDS[lang][h >= 5 && h < 12 ? 0 : h >= 12 && h < 18 ? 1 : 2];
}
