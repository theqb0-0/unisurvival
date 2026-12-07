/**
 * Outlast colour tokens. The only place hex values live.
 * Brand: charcoal #121214, lime #8FD400 (on dark) / #76B900 (on light), cream #F2F3EF.
 * Light is the default. Charcoal dark is toggled in Profile.
 */
export const lightColors = {
  canvas: '#F2F3EF',
  card: '#FFFFFF',
  /** A card that sits on another card, or a pressed row. */
  cardRaised: '#F7F8F4',
  tint: '#F3F9E6',
  softGreen: '#E7F5CC',
  green: '#76B900',
  /** Lime text on light surfaces. Darker than `green` so small text passes contrast. */
  greenText: '#4E7A00',
  /** Brand lime. Use on charcoal surfaces (hero, splash) in both modes. */
  lime: '#8FD400',
  onLime: '#121214',
  grey: '#6B6F68',
  deep: '#121214',
  textDark: '#141516',
  textMedium: '#5C605A',
  navActive: '#121214',
  navInactive: '#7A7E77',
  navPill: '#E7F5CC',
  muted: '#8A8E87',
  hairline: '#E7E8E3',
  border: 'rgba(18, 18, 20, 0.08)',
  input: '#F5F6F2',
  inputLine: '#B9BDB3',
  skeleton: '#E9EAE5',
  /** Primary action button: charcoal in light mode */
  primary: '#121214',
  onPrimary: '#FFFFFF',
  /** Hero card: always charcoal with a lime glow, in both modes */
  hero: '#121214',
  heroFrom: '#121214',
  heroTo: '#1E2512',
  heroGlow: '#8FD400',
  heroBorder: 'rgba(18, 18, 20, 0)',
  heroText: '#F2F3EF',
  heroMuted: 'rgba(242, 243, 239, 0.62)',
  heroTrack: 'rgba(242, 243, 239, 0.12)',
  /** Status pills on the hero: on track, tight week, go slow. Never red. */
  statusGood: '#8FD400',
  statusGoodSoft: 'rgba(143, 212, 0, 0.18)',
  statusTight: '#FFC21A',
  statusTightSoft: 'rgba(255, 194, 26, 0.20)',
  statusSlow: '#FF9B70',
  statusSlowSoft: 'rgba(255, 122, 69, 0.22)',
  switchTrackOn: '#76B900',
  switchTrackOff: '#D5D8D0',
  switchThumb: '#FFFFFF',
  /** Form and network errors only. Never for debts or spending. */
  danger: '#C2410C',
  overlay: 'rgba(18, 18, 20, 0.45)',
  onAccent: '#121214',
  onAccentMuted: 'rgba(18, 18, 20, 0.65)',
  onDeep: '#F2F3EF',
  onDeepMuted: 'rgba(242, 243, 239, 0.6)',
  onDeepTitle: '#FFFFFF',
  onDeepIdle: 'rgba(255, 255, 255, 0.12)',
} as const;

export type ThemeColors = { [K in keyof typeof lightColors]: string };

/** Charcoal dark (optional toggle from Profile) */
export const darkColors: ThemeColors = {
  canvas: '#121214',
  card: '#1E1E22',
  cardRaised: '#26262B',
  tint: '#2C341E',
  softGreen: '#323F1C',
  green: '#8FD400',
  greenText: '#A6E22E',
  lime: '#8FD400',
  onLime: '#121214',
  grey: '#A3A6A0',
  deep: '#121214',
  textDark: '#F2F3EF',
  textMedium: '#A3A6A0',
  navActive: '#A6E22E',
  navInactive: '#8A8D87',
  navPill: '#323F1C',
  muted: '#7C7F7A',
  hairline: '#2A2A30',
  border: 'rgba(242, 243, 239, 0.08)',
  input: '#1A1A1E',
  inputLine: '#3A3A42',
  skeleton: '#26262B',
  primary: '#8FD400',
  onPrimary: '#121214',
  hero: '#1E1E22',
  heroFrom: '#1E1E22',
  heroTo: '#29301F',
  heroGlow: '#8FD400',
  heroBorder: 'rgba(143, 212, 0, 0.22)',
  heroText: '#F2F3EF',
  heroMuted: 'rgba(242, 243, 239, 0.62)',
  heroTrack: 'rgba(242, 243, 239, 0.12)',
  statusGood: '#8FD400',
  statusGoodSoft: 'rgba(143, 212, 0, 0.18)',
  statusTight: '#FFC21A',
  statusTightSoft: 'rgba(255, 194, 26, 0.20)',
  statusSlow: '#FF9B70',
  statusSlowSoft: 'rgba(255, 122, 69, 0.22)',
  switchTrackOn: '#8FD400',
  switchTrackOff: '#3A3A42',
  switchThumb: '#F2F3EF',
  danger: '#FB923C',
  overlay: 'rgba(0, 0, 0, 0.6)',
  onAccent: '#121214',
  onAccentMuted: 'rgba(18, 18, 20, 0.65)',
  onDeep: '#F2F3EF',
  onDeepMuted: 'rgba(242, 243, 239, 0.6)',
  onDeepTitle: '#FFFFFF',
  onDeepIdle: 'rgba(255, 255, 255, 0.12)',
};

/**
 * Every spending category owns a colour.
 * solid: runway blocks, bars, filled icon tiles. soft: tile and chip backgrounds.
 * ink: icon and text on soft. on: icon on solid.
 */
export type CategoryKey =
  | 'food'
  | 'transport'
  | 'data'
  | 'personal'
  | 'social'
  | 'books'
  | 'emergency'
  | 'other';

export type CategoryColor = { solid: string; soft: string; ink: string; on: string };
export type CategoryColors = Record<CategoryKey, CategoryColor>;

export const lightCategories: CategoryColors = {
  food: { solid: '#FF7A45', soft: '#FFE9E0', ink: '#8A2E07', on: '#FFFFFF' },
  transport: { solid: '#FFC21A', soft: '#FFF4CC', ink: '#6B4A00', on: '#3D2B00' },
  data: { solid: '#7B61FF', soft: '#EEE9FF', ink: '#3F2AB8', on: '#FFFFFF' },
  personal: { solid: '#FF5C8A', soft: '#FFE4EC', ink: '#9C1C45', on: '#FFFFFF' },
  social: { solid: '#21C7B5', soft: '#DDF7F3', ink: '#0B6B61', on: '#063B35' },
  books: { solid: '#B07A2C', soft: '#F6EBDA', ink: '#6B4612', on: '#FFFFFF' },
  emergency: { solid: '#8A94A6', soft: '#ECEFF3', ink: '#3E4757', on: '#FFFFFF' },
  other: { solid: '#9AA39C', soft: '#EEF1EE', ink: '#3F4A42', on: '#FFFFFF' },
};

export const darkCategories: CategoryColors = {
  food: { solid: '#FF7A45', soft: '#4B3029', ink: '#FFA986', on: '#FFFFFF' },
  transport: { solid: '#FFC21A', soft: '#4B3F20', ink: '#FFD76A', on: '#3D2B00' },
  data: { solid: '#7B61FF', soft: '#312B4E', ink: '#A998FF', on: '#FFFFFF' },
  personal: { solid: '#FF5C8A', soft: '#4B2A37', ink: '#FF95B3', on: '#FFFFFF' },
  social: { solid: '#21C7B5', soft: '#1F403F', ink: '#6FDBCF', on: '#063B35' },
  books: { solid: '#B07A2C', soft: '#3B3024', ink: '#CCA976', on: '#FFFFFF' },
  emergency: { solid: '#8A94A6', soft: '#34363C', ink: '#B3B9C5', on: '#FFFFFF' },
  other: { solid: '#9AA39C', soft: '#37393A', ink: '#BDC3BF', on: '#FFFFFF' },
};
