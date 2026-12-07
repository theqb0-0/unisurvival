# Outlast (formerly UniSurvival) architecture

Last updated 7 Dec 2026. Update this file when something here stops being true.

## What the app is
Outlast, student edition first. South African money and life app for anyone living payday to payday. App ID `africa.outlast.app`. Tagline: "Make it last." Built solo by Kuhle Njongo. Android first (Play Store), iOS deferred to v1.5.

## Stack
- Expo SDK 58, React Native, TypeScript, Expo Router (file-based routing)
- Supabase: Postgres with row-level security, email OTP auth (6-digit code, custom SMTP via Resend)
- Roboto (300, 400, 500, 700) for reading, Sora (600, 700, 800) for numbers and headings
- Icons: Lucide (`lucide-react-native` + `react-native-svg`) in new code; Ionicons in older screens until they are rebuilt
- No payments yet (PayFast planned). Receipt parse AI via Edge Function `parse-receipt` (Gemini); more AI planned

## Folder map
```
src/
  app/
    _layout.tsx            Root layout: fonts, ThemeProvider, stack routes for tabs + tasks + calendar + grocery
    index.tsx              Session gate: session -> /(tabs), else /onboarding/splash
    dev/kit.tsx            Design kit preview (dev builds or DEV_MOCK only)
    tasks/index.tsx        Money tasks: list, add, tick done (open / done)
    calendar/index.tsx     Money calendar: month grid fed by money_tasks
    grocery/
      shopping.tsx         Full shopping list from shopping_list
      pantry.tsx           Full pantry from pantry
    (tabs)/
      _layout.tsx          Tab bar: Home, Money, centre + (opens Log sheet), Food, Me; Lucide icons
      index.tsx            Home: hero (safe to spend today, pace pill, runway), quick actions, coming up, since payday, recent
      log.tsx              Not a screen: deep links to /log open the Log sheet over Home
      money.tsx            Money (for now the old Debts screen: I owe / owed to me, add and settle)
      food.tsx             Food (for now the old Grocery screen)
      me.tsx               Me (for now the old Profile screen)
    onboarding/
      splash.tsx  problem.tsx  signup.tsx  signin.tsx  verify.tsx  setup.tsx
  components/
    ui/                    Design kit: Hero, Runway, Amount, Card, ListRow, Chip, Pill, QuickAction, Sheet, Button, Header, IconTile, Bar, Logo
    primary-button.tsx  screen-header.tsx  onboarding-header.tsx  Older shared pieces; replace with ui/ as screens are rebuilt
    otp-input.tsx          OTP: hidden TextInput + 6 boxes
    snackbar.tsx           Micro-toast; optional bottom offset to clear the tab bar
    log-sheet.tsx          LogSheetProvider + useLogSheet(): openLog({ category? }) from anywhere, version bumps after each save
  lib/
    supabase.ts            Supabase client (AsyncStorage session persistence)
    auth-helpers.ts        Email validation, auth error mapping, profileNeedsSetup
    dev.ts                 DEV_MOCK flag (EXPO_PUBLIC_DEV_MOCK)
    money-tasks.ts         Types, mocks, formatDueLabel
    format.ts              formatRand, formatShortDate, ordinal
    cycle.ts               Pay cycle maths: payCycle(payday), dayInCycle, pace (On track / Tight week / Go slow)
    categories.ts          Category list (stored label, key, Lucide icon), categoryFor()
  theme/
    colors.ts              lightColors + charcoal darkColors, category colours (light + dark)
    tokens.ts              fonts, type scale, amount sizes, spacing, radius, HIT
    ThemeContext.tsx       ThemeProvider, useTheme() -> { mode, colors, cats, toggleTheme }
    useTheme.ts            Re-export
supabase/migrations/
  20261110_money_tasks.sql money_tasks table + RLS (apply in Supabase if missing)
  20261119_shopping_pantry_rls.sql shopping_list + pantry RLS policies (apply if missing)
  20261120_ai_usage.sql ai_usage daily cap table + read-only RLS (apply if missing)
supabase/functions/
  parse-receipt/index.ts JWT, scrub, cap 15/day, Gemini JSON parse (deploy separately)
docs/
  auth-resume.md           OTP test checklist when connectivity allows
  EAS-PLAY-CHECKLIST.md
```

## Theme pattern
Screens use `const { colors, cats } = useTheme()` and `useMemo(() => createStyles(colors), [colors])`. Hex values live only in `src/theme/colors.ts`. **Default mode is light.** Dark mode is **charcoal** (`#121214` canvas), toggled in Profile and persisted. (Obsidian dark was tried and rolled back.)

## Database (Supabase, RLS on every table)
- profiles: id (= auth user id), name, phone, allowance, payday, created_at
- transactions: id, user_id, amount, category, note, type, date, created_at
- debts: id, user_id, name, amount, direction (i_owe | owed_to_me), detail, settled, created_at
- budgets: id, user_id, month, year, allowance, spent, created_at
- money_tasks: id, user_id, title, amount, due_date, type (pay | save | plan), status (open | done), note, timestamps
- pantry: id, user_id, name, quantity, unit, days_remaining, created_at
- meal_plans: id, user_id, date, slot, meal_name, ingredients, created_at
- shopping_list: id, user_id, name, estimated_price, purchased, created_at
- food_budget: id, user_id, month, year, budget, spent, created_at
- ai_usage: user_id, day, count (PK user_id + day; users read own rows; Edge Function writes via service role)

Extend `pantry` rather than creating a second pantry table.

## Auth flow
New: Splash -> Problem -> Signup (name + email, OTP) -> Verify -> Setup only if allowance/payday unset -> tabs. Returning: Splash "I already have an account" -> **signin** (email, `shouldCreateUser: false`) -> Verify -> tabs if profile complete else Setup. Verify creates a profile row only on first signup (name param), never overwrites. OTP UI: `src/components/otp-input.tsx` (single hidden input + 6 boxes, auto-submit at 6 digits).

## Dev mode
- **Production path:** no session -> redirect to onboarding (no mock data).
- **UI dev path:** set `EXPO_PUBLIC_DEV_MOCK=1` to use Sipho-style mocks on tabs, tasks, grocery, etc. See `src/lib/dev.ts` and `docs/auth-resume.md`.

## Environment
- Supabase URL and anon key in `.env` (gitignored). See `src/lib/supabase.ts` for variable names.
- EAS builds need the same variables in EAS environment settings.

## Done
- Five tab screens + full onboarding flow
- Supabase wiring for profiles, transactions, debts, budgets; Home, Log, Debts, Grocery, Profile use real data when signed in
- Light default + charcoal dark toggle; tab bar outline/filled icons, green active state, canvas-matched bar
- Home: deep daily-budget card, bordered txn cards, money tasks preview, link to calendar
- Money tasks screen (`/tasks`): create, list open/done, toggle status
- Money calendar (`/calendar`): month view over same `money_tasks` rows
- Grocery Shopping List and Pantry screens: add, bought/strike, delete; pantry Used/delete; food budget on shopping
- Profile: Budget and Preferences in `sectionCard`; settings gear removed; edit allowance/payday modal
- Debts UI without red (`colors.danger` removed from debts tab)
- Setup: budgets insert errors surfaced; Problem CTA aspirational copy
- Session gate + optional `DEV_MOCK` instead of always-on mock data
- Snackbar component on several screens (partial adoption)
- Dedicated sign-in screen (`/onboarding/signin`), OTP UX rebuilt, verify routes by profile setup state
- Expo starter template UI removed (`app-tabs`, `themed-*`, `animated-icon`, `constants/theme`, old `hooks/use-theme`); `npx tsc --noEmit` clean
- SQL migration file for `money_tasks` in repo
- `docs/auth-resume.md` for resuming OTP tests
- `ai_usage` migration + `parse-receipt` Edge Function (backend only; see `docs/RECEIPT-SCAN-SPEC.md`)

- Design pass (Dec 2026, branch `design/system-pass`): Obsidian dark palette, one `PrimaryButton`, shared `OnboardingHeader` and `ScreenHeader`, `formatRand`/`formatShortDate` in `src/lib/format.ts`, blue removed, Log screen rebuilt (category first, phone keyboard, quick amounts, regulars), unfinished features hidden (receipt scan, Google sign-in, Notifications/Categories rows), 12pt minimum text, 44pt targets

- Outlast brand: icon set, adaptive and themed icons, splash, wordmark in `assets/brand`; app name Outlast, package `africa.outlast.app`
- Design kit (Dec 2026, branch `design/kit`): charcoal dark, category colours, Sora, Lucide, 14 components in `src/components/ui`, preview at `/dev/kit`

- New navigation and Log sheet (branch `feature/nav-home`): + opens one Log sheet app-wide; Home rebuilt on the kit with the runway and safe to spend today over the pay cycle

## Open
- **Problem screen:** fill `STAT_SOURCE` with where the 59% figure comes from
- **Brand text:** in-app copy still says UniSurvival (onboarding splash, Home title, Profile Pro card); change as each screen is rebuilt
- **Rebuild order:** Money (coming up, debts with net position, debit orders, month view), Food, Me, first-run guidance
- **Log sheet on Android:** check the keyboard does not cover the Log button inside the sheet
- **Runway tap:** opens the month calendar for now; a day view comes with Money
- **Auth:** OTP email end-to-end verification on device (see `docs/auth-resume.md`; UX ready, confirm on device)
- **Supabase:** Apply `money_tasks`, `shopping_pantry_rls`, and `20261120_ai_usage` migrations on the live project if not already run; deploy `parse-receipt` and set `GEMINI_API_KEY` secret
- **Dead ends / stubs:** Receipt scan (toast only), Notifications and Categories rows labeled "Soon" (no push system yet)
- **setup.tsx:** signed-out path redirects to signin; budget duplicate insert on returning setup not yet upserted
- **Snackbar:** Replace remaining `Alert.alert` usage app-wide (setup, verify, debts modals, etc.)
- **iOS icon:** `assets/expo.icon` is still the Expo template (iOS deferred)

## Planned features (in order)
1. Grocery shopping calculator: running total per item, balance left after each add, saves one Food expense on done
2. Commitments (subscriptions and debit orders) on Debts tab, subtracted from Home "safe to spend" before payday. Not included in debts net total.
3. Pantry usage history / most-used analytics (Used already decrements quantity on Pantry screen)
4. Receipt scan v1: on-device OCR, local parser, review screen (Edge Function `parse-receipt` shipped; app flow not yet)
5. AI spending insights (code computes numbers, model writes copy), Pro only
6. PayFast and Free/Pro tiers

(Money Tasks and Money Calendar are **shipped** in v1 UI; iterate on UX and calendar interactions rather than greenfield build.)

## Rules for AI features
- Keys only in Supabase Edge Function secrets
- Receipt scans always through a review screen
- Send text, not images, where possible; strip card digits
- Swappable provider behind one function