import type { LucideIcon } from 'lucide-react-native';
import {
  BookOpen,
  Bus,
  Dumbbell,
  Music,
  Ellipsis,
  Landmark,
  PartyPopper,
  Shirt,
  Siren,
  Utensils,
  Wifi,
} from 'lucide-react-native';
import type { CategoryKey } from '../theme/colors';

export type Category = {
  key: CategoryKey;
  /** What we store in transactions.category. Do not rename without a migration. */
  label: string;
  Icon: LucideIcon;
};

export const CATEGORIES: Category[] = [
  { key: 'food', label: 'Food', Icon: Utensils },
  { key: 'transport', label: 'Transport', Icon: Bus },
  { key: 'data', label: 'Data', Icon: Wifi },
  { key: 'personal', label: 'Personal', Icon: Shirt },
  { key: 'social', label: 'Social', Icon: PartyPopper },
  { key: 'emergency', label: 'Emergency', Icon: Siren },
  { key: 'books', label: 'Education', Icon: BookOpen },
  { key: 'fitness', label: 'Hobbies', Icon: Dumbbell },
  { key: 'music', label: 'Music', Icon: Music },
  { key: 'fees', label: 'Fees', Icon: Landmark },
  { key: 'other', label: 'Other', Icon: Ellipsis },
];

const BY_LABEL = new Map(CATEGORIES.map(c => [c.label.toLowerCase(), c]));
// Older spends were saved as Textbooks; they now show as Education.
BY_LABEL.set('textbooks', CATEGORIES.find(c => c.key === 'books') as Category);

/** Stored label ("Food") to category. Unknown labels fall back to Other. */
export function categoryFor(label: string | null | undefined): Category {
  return BY_LABEL.get((label ?? '').trim().toLowerCase()) ?? CATEGORIES[CATEGORIES.length - 1];
}

const BY_KEY = new Map(CATEGORIES.map(c => [c.key, c]));

/** Category by its colour key. */
export function categoryByKey(key: CategoryKey): Category {
  return BY_KEY.get(key) ?? CATEGORIES[CATEGORIES.length - 1];
}
