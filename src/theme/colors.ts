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
  brandFrom: '#A6E22E',
  brandTo: '#76B900',
  iconFrom: '#5E9E00',
  iconTo: '#0085A0',
  textDark: '#141516',
  textMedium: '#5C605A',
  navActive: '#121214',
  navInactive: '#5C605A',
  navPill: '#E7F5CC',
  muted: '#6E726B',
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
  statusTight: '#9A6B1F',
  statusTightSoft: 'rgba(199, 148, 60, 0.20)',
  statusSlow: '#B85C3F',
  statusSlowSoft: 'rgba(222, 131, 102, 0.22)',
  switchTrackOn: '#76B900',
  switchTrackOff: '#D5D8D0',
  switchThumb: '#FFFFFF',
  /** Calm heads-up: money will run short. A dot or icon beside plain words, never a fill. Not red. */
  warn: '#A65F00',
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
  brandFrom: '#A6E22E',
  brandTo: '#76B900',
  iconFrom: '#A6E22E',
  iconTo: '#18B1CD',
  textDark: '#F2F3EF',
  textMedium: '#A3A6A0',
  navActive: '#F2F3EF',
  navInactive: '#8A8D87',
  navPill: '#323F1C',
  muted: '#8A8D87',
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
  statusTight: '#C7943C',
  statusTightSoft: 'rgba(199, 148, 60, 0.20)',
  statusSlow: '#DE8366',
  statusSlowSoft: 'rgba(222, 131, 102, 0.22)',
  switchTrackOn: '#8FD400',
  switchTrackOff: '#3A3A42',
  switchThumb: '#F2F3EF',
  warn: '#E0A642',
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
 * ink: text on soft. on: icon on solid. icon: the category's icon on a neutral tile (MTN lesson: colour lives in the icon).
 */
export type CategoryKey =
  | 'food'
  | 'transport'
  | 'data'
  | 'personal'
  | 'social'
  | 'books'
  | 'emergency'
  | 'fitness'
  | 'music'
  | 'fees'
  | 'other';

export type CategoryColor = { solid: string; soft: string; ink: string; on: string; icon: string };
export type CategoryColors = Record<CategoryKey, CategoryColor>;

/** Earth palette (chosen 7 Dec 2026): even brightness and strength, so the set reads as one family. Lime stays the brand colour. */
export const lightCategories: CategoryColors = {
  food: { solid: '#DE8366', soft: '#F8E6E0', ink: '#6D2B16', on: '#121214', icon: '#AF583D' },
  transport: { solid: '#C7943C', soft: '#F4EAD8', ink: '#5F3900', on: '#121214', icon: '#9B6A00' },
  data: { solid: '#18B1CD', soft: '#D1EFF5', ink: '#004E63', on: '#121214', icon: '#0085A0' },
  personal: { solid: '#DE7D8D', soft: '#F8E5E8', ink: '#6D2736', on: '#121214', icon: '#AF5364' },
  social: { solid: '#46B68C', soft: '#DAF0E8', ink: '#005235', on: '#121214', icon: '#008A63' },
  books: { solid: '#D58B4B', soft: '#F7E8DB', ink: '#673200', on: '#121214', icon: '#A7611A' },
  emergency: { solid: '#61A3E6', soft: '#DFEDFA', ink: '#0A4475', on: '#121214', icon: '#3678B8' },
  fitness: { solid: '#819AE9', soft: '#E3EBFF', ink: '#323F6D', on: '#121214', icon: '#596FBB' },
  music: { solid: '#BD86CF', soft: '#F4E5F9', ink: '#54345E', on: '#121214', icon: '#915CA2' },
  fees: { solid: '#8496A6', soft: '#E4EAEF', ink: '#2F3E4B', on: '#121214', icon: '#5C6F80' },
  other: { solid: '#A79B9E', soft: '#EDEBEC', ink: '#4A3F42', on: '#121214', icon: '#7C7174' },
};

export const darkCategories: CategoryColors = {
  food: { solid: '#DE8366', soft: '#483431', ink: '#E8A894', on: '#121214', icon: '#DE8366' },
  transport: { solid: '#C7943C', soft: '#433828', ink: '#D8B476', on: '#121214', icon: '#C7943C' },
  data: { solid: '#18B1CD', soft: '#1D3E48', ink: '#5DC8DC', on: '#121214', icon: '#18B1CD' },
  personal: { solid: '#DE7D8D', soft: '#48333A', ink: '#E8A4AF', on: '#121214', icon: '#DE7D8D' },
  social: { solid: '#46B68C', soft: '#273F39', ink: '#7ECCAE', on: '#121214', icon: '#46B68C' },
  books: { solid: '#D58B4B', soft: '#46362B', ink: '#E2AE81', on: '#121214', icon: '#D58B4B' },
  emergency: { solid: '#61A3E6', soft: '#2D3B4D', ink: '#90BFEE', on: '#121214', icon: '#61A3E6' },
  fitness: { solid: '#819AE9', soft: '#2B3248', ink: '#A7BBF9', on: '#121214', icon: '#819AE9' },
  music: { solid: '#BD86CF', soft: '#3B2C40', ink: '#D6ACE4', on: '#121214', icon: '#BD86CF' },
  fees: { solid: '#8496A6', soft: '#2E353C', ink: '#AAB9C6', on: '#121214', icon: '#8496A6' },
  other: { solid: '#A79B9E', soft: '#3C3A3D', ink: '#C1B9BB', on: '#121214', icon: '#A79B9E' },
};
