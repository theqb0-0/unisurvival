# Outlast agent rules

Outlast (formerly UniSurvival): money and food app for South Africa. Works with a payday or without one (flexible income). Students are one audience, never the only one: no student-only wording in the app. Expo SDK 58, React Native, TypeScript, Expo Router, Supabase. Android first. Read docs/ARCHITECTURE.md for how things fit together.

## Code rules
- Screens: `const { colors } = useTheme(); const styles = useMemo(() => createStyles(colors), [colors]);`. Never hardcode hex in screens. Add new tokens to src/theme/colors.ts for both light and dark.
- Never import from `@react-navigation/*`. Use `expo-router` and `react-native`.
- Always handle the Supabase `{ error }` and show it to the user. No silent failures.
- Mock data (Sipho) shows only when EXPO_PUBLIC_DEV_MOCK=1. Without it, signed-out users go to splash. Never set that variable in EAS.
- Money values are rand. Show as `R` plus a whole number unless cents matter.
- No API keys in app code. AI calls go through Supabase Edge Functions. Never put a service_role key in the app.
- Never commit `.env`.

## Design rules
- Default theme is LIGHT. Dark mode (charcoal) is toggled in Me. Colors live only in src/theme/colors.ts, so never copy hex values into docs or screens.
- Build new screens from `src/components/ui` and `src/theme/tokens.ts`. Category colours come from `useTheme().cats`.
- Sizing: balanced, not oversized. Body 15, labels 14, captions 13, hero number 56, list rows about 64pt with 40px icons, buttons 50/44/38 tall, touch targets 44 or more.
- The key number sits on the page, not in a card (Home, Money, Food). On Home it is "Available until payday" (money left minus upcoming payments), or "Available until <date>" / "Available now" without a payday (`cycle.mode`), with one tappable line that opens the How this works sheet. No rand-per-day amounts; speak in rand available and days. Pace is one lime bar with a dark lime edge: the marker is today, the fill is what's spent (`PaceBar`). Keep status lines to a few words ("R141 ahead").
- Home is seven blocks: greeting, hero, pace bar, one smart card (picked by priority, never stacked), the money and food runway pair, Your month so far, Recent (3). Category bars and goals live on Money. Don't add blocks to Home; add a card type to the priority list instead.
- One formula for the key number everywhere (Home, Money, Shop mode). Bad news is a calm heads-up: `colors.warn` icon or dot plus plain words and one action. Never red, never a tinted card.
- Cards: 1px low-opacity border, no shadows, radius 20 or 24. 8-pt spacing grid, 20pt side margins.
- Buttons are pills. One charcoal main button per screen (lime in dark mode), centred and not edge to edge (`block` gives at least 240 wide). Second actions: outline pill with an icon beside it, `IconAction` circles for a few tools, outline pill with `link` arrow to go to another screen.
- Contrast: lime is a fill, never text on light (use `greenText`). Status dots and icons need 3:1, text 4.5:1. Check new colours before adding them.
- Colour, the MTN lesson: lime is the one loud colour. Icons have no tile or circle behind them and share one lime-to-teal gradient stroke (`GradIcon`, via `IconTile`), so a screen of icons reads as one colour; only the main action or a selected choice sits in a filled lime tile. Category colours stay for data only (bars, legends). Status is a word with a small dot (`Pill`), never a tinted capsule. No tinted card backgrounds.
- Logging: amount first, then tapping a category saves (3 taps). Regulars log in one tap. Every log and delete gets a 5-second Undo, and the toast says what's left. Offline logs queue on the phone (`lib/offline.ts`). Extra actions (Scan, Money in, Pay back, Plan) live in the Log sheet.
- Navigation: the fade tab bar (no bar, no pill) with the raised lime + in the middle. Kuhle chose it over a visible labelled bar. Tab screens add `NAV_CLEARANCE` bottom padding.
- Earth palette: each category owns one colour (food clay, transport ochre, data teal-blue, personal rose, social green, books copper, emergency blue, hobbies periwinkle, music orchid). Charcoal on every solid. Lime is the brand: `colors.green` on light, `colors.lime` on charcoal. Never red for debts or spending.
- The notch (long t bar) appears only in the logo and wordmark. Gradients only on the lime splash, inside the Hero component and the nav fade.
- Fonts: Sora 600/700/800 for numbers, headings and button labels, Roboto 300/400/500/700 for everything else.
- Icons: Lucide in new code.
- No em dashes in app copy. Voice is aspirational and direct, not remedial. Optional hype for wins goes through `cheer()` (Celebrate my wins). No shame, no streaks, no confirm-shaming, no fake urgency.
- Business never leaks into budgeting: partner deals only on Food, unlocked by check-ins, never as pop-ups. The key number and logging are never paywalled.

## Working rules
- One feature per task. Touch only the files named.
- After editing, run `npx tsc --noEmit` and report the errors. Do not run `expo start`.
- Ask before adding a new dependency.
- Do not redo things already marked done in docs/ARCHITECTURE.md.
- When a task is finished, update the Done and Open lists in docs/ARCHITECTURE.md (and the folder map or tables if they changed). Keep each change to one line.
