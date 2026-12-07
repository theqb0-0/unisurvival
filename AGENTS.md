# Outlast agent rules

Outlast (formerly UniSurvival): money and life app for South Africa, student edition first. Expo SDK 58, React Native, TypeScript, Expo Router, Supabase. Android first. Read docs/ARCHITECTURE.md for how things fit together.

## Code rules
- Screens: `const { colors } = useTheme(); const styles = useMemo(() => createStyles(colors), [colors]);`. Never hardcode hex in screens. Add new tokens to src/theme/colors.ts for both light and dark.
- Never import from `@react-navigation/*`. Use `expo-router` and `react-native`.
- Always handle the Supabase `{ error }` and show it to the user. No silent failures.
- Mock data (Sipho) shows only when EXPO_PUBLIC_DEV_MOCK=1. Without it, signed-out users go to splash. Never set that variable in EAS.
- Money values are rand. Show as `R` plus a whole number unless cents matter.
- No API keys in app code. AI calls go through Supabase Edge Functions. Never put a service_role key in the app.
- Never commit `.env`.

## Design rules
- Default theme is LIGHT. Dark mode is toggled in Profile. Colors live only in src/theme/colors.ts, so never copy hex values into docs or screens.
- Build new screens from `src/components/ui` and `src/theme/tokens.ts`. Category colours come from `useTheme().cats`.
- Cards use a 1px low-opacity border, no shadows. Radius 12 or 16 (hero 24). 8-pt spacing grid.
- Lime: `colors.green` on light surfaces, `colors.lime` on charcoal. Lime may fill the main button in dark mode, quick actions and the hero number. Never use red for debts or spending.
- Each category owns one colour (food orange, transport amber, data violet, personal pink, social teal).
- Gradients only inside the Hero component.
- Fonts: Sora 600/700/800 for numbers and headings, Roboto 300/400/500/700 for everything else.
- Icons: Lucide in new code.
- No em dashes in app copy. Voice is aspirational and direct, not remedial.
- Match the button and card style of the existing screens.

## Working rules
- One feature per task. Touch only the files named.
- After editing, run `npx tsc --noEmit` and report the errors. Do not run `expo start`.
- Ask before adding a new dependency.
- Do not redo things already marked done in docs/ARCHITECTURE.md.
- When a task is finished, update the Done and Open lists in docs/ARCHITECTURE.md (and the folder map or tables if they changed). Keep each change to one line.
