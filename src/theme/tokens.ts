import { TextStyle } from 'react-native';

/**
 * Type, spacing and radius tokens. Colours live in colors.ts.
 * Sora carries numbers and headings (the brand voice). Roboto carries everything you read.
 */
export const fonts = {
  display: 'Sora_700Bold',
  displayHeavy: 'Sora_800ExtraBold',
  heading: 'Sora_600SemiBold',
  light: 'Roboto_300Light',
  body: 'Roboto_400Regular',
  medium: 'Roboto_500Medium',
  bold: 'Roboto_700Bold',
} as const;

const tabular: TextStyle['fontVariant'] = ['tabular-nums'];

/** Text styles without colour. Add the colour in the screen's createStyles. */
export const type = {
  /** The one big number on a screen: safe to spend today */
  hero: { fontFamily: fonts.display, fontSize: 56, lineHeight: 62, letterSpacing: -2, fontVariant: tabular },
  /** Screen titles */
  title: { fontFamily: fonts.display, fontSize: 26, lineHeight: 32, letterSpacing: -0.5 },
  /** Greeting and big section openers */
  h1: { fontFamily: fonts.display, fontSize: 21, lineHeight: 27, letterSpacing: -0.3 },
  /** Card and sheet titles, section headers */
  h2: { fontFamily: fonts.display, fontSize: 18, lineHeight: 24, letterSpacing: -0.2 },
  h3: { fontFamily: fonts.heading, fontSize: 16, lineHeight: 22, letterSpacing: -0.1 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 19 },
  caption: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  overline: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16, letterSpacing: 0.6, textTransform: 'uppercase' },
} satisfies Record<string, TextStyle>;

/** Amount sizes, all Sora with tabular figures so numbers don't jump. */
export const amountSize = {
  hero: { fontSize: 56, lineHeight: 62, letterSpacing: -2 },
  xl: { fontSize: 36, lineHeight: 42, letterSpacing: -1 },
  lg: { fontSize: 24, lineHeight: 30, letterSpacing: -0.5 },
  md: { fontSize: 16, lineHeight: 22, letterSpacing: -0.1 },
  sm: { fontSize: 15, lineHeight: 20, letterSpacing: 0 },
} as const;

export const amountFont: TextStyle = { fontFamily: fonts.display, fontVariant: tabular };

/** 8-pt grid, with 4 for tight spots. */
export const space = { xxs: 4, xs: 8, sm: 12, md: 16, lg: 24, xl: 32, xxl: 48 } as const;

export const radius = { sm: 10, md: 14, lg: 20, xl: 24, pill: 999 } as const;

/** Smallest tap target, in points. */
export const HIT = 48;

/** Space the fade navigation covers at the bottom of every tab screen. */
export const NAV_CLEARANCE = 116;
