# Outlast (formerly UniSurvival) architecture

Last updated 7 Dec 2026. Update this file when something here stops being true.

## What the app is
Outlast, student edition first. South African money and life app for anyone living payday to payday. App ID `africa.outlast.app`. Tagline: "Make it last." Built solo by Kuhle Njongo. Android first (Play Store), iOS deferred to v1.5.

## Stack
- Expo SDK 58, React Native, TypeScript, Expo Router (file-based routing)
- Supabase: Postgres with row-level security, email OTP auth (6-digit code, custom SMTP via Resend)
- Roboto (300, 400, 500, 700) for reading, Sora (600, 700, 800) for numbers and headings
- Icons: Lucide (`lucide-react-native` + `react-native-svg`) in new code; Ionicons in older screens until they are rebuilt
- Photos: `expo-image-picker` for receipt scan (camera or gallery)
- No payments yet (PayFast planned). Receipt parse AI via Edge Function `parse-receipt` (Gemini); more AI planned

## Folder map
```
src/
  app/
    _layout.tsx            Root layout: fonts, ThemeProvider, stack routes for tabs + tasks + calendar + grocery
    index.tsx              Session gate: session -> /(tabs); ended session -> signin with a message; else /onboarding/splash
    dev/kit.tsx            Design kit preview (dev builds or DEV_MOCK only)
    tasks/index.tsx        Plans (money_tasks): coming up / done, add with date chips, tick, hold to delete
    calendar/index.tsx     Month view: spending colour per day, due dots, day detail; ?day=YYYY-MM-DD from the runway
    grocery/
      shopping.tsx         My list + Shop mode (trolley total, free after this, Done logs one Food expense, offers pantry)
      pantry.tsx           Portions left, days left, Running low (add to list), Used / finished, recently finished, add
      meals.tsx            Meal ideas: ready to make now (recipe sheet), one thing short (+ List)
    (tabs)/
      _layout.tsx          Fade tab bar: Home, Money, raised lime + (opens Log sheet), Food, Me
      index.tsx            Home: available until payday (+ How this works), pace bar + countdown, one smart card, money/food runway pair, your month so far, recent 3
      log.tsx              Not a screen: deep links to /log open the Log sheet over Home
      money.tsx            Money: upcoming payments hero, this month by category, saving goal, money in history, Upcoming / Debts / Debit orders
      food.tsx             Food: food runway, meals a day, running low, makeable and one-short meals, shopping and pantry
      me.tsx               Me: profile, your month (+ start fresh), your wins, settings (celebrate, reminders, shop day, data saver, app lock), help, Learn
    onboarding/
      splash.tsx -> setup.tsx (payday or no payday, pre sign-up) -> reveal.tsx -> signup.tsx -> verify.tsx (saves the month); signin.tsx; cupboard.tsx (from Food); problem.tsx unused
  components/
    ui/                    Design kit: Hero, Runway, Amount, Card, ListRow, Chip, Pill, QuickAction, Sheet, Button, Header, IconTile, Bar, Logo
    primary-button.tsx  onboarding-header.tsx  Older shared pieces still used by onboarding
    otp-input.tsx          OTP: hidden TextInput + 6 boxes
    snackbar.tsx           Micro-toast; optional bottom offset to clear the tab bar
    receipt-scan-sheet.tsx Scan a receipt: pick photo, Gemini reads it via parse-receipt, check and save one expense
    month-sheets.tsx       PaydaySheet (money landed or late, late plan, NSFAS help) and MatchBalanceSheet (match the bank balance)
    app-lock.tsx           AppLockGate: fingerprint, face or phone PIN on open and after a minute away
    shop-day-sheet.tsx     When will you shop this week? (day and time)
    log-sheet.tsx          LogSheetProvider + useLogSheet(): openLog({ category? }) and openScan() from anywhere, version bumps after each save
  lib/
    supabase.ts            Supabase client (AsyncStorage session persistence)
    auth-helpers.ts        Email validation, auth error mapping, profileNeedsSetup
    dev.ts                 DEV_MOCK flag (EXPO_PUBLIC_DEV_MOCK)
    money-tasks.ts         Types, mocks, formatDueLabel
    format.ts              formatRand, formatShortDate, ordinal
    money-data.ts          loadMoney() + summarise(): one source for Home and Money (spoken for, safe today, runway, upcoming)
    debit-orders.ts        DebitOrder type, next due date, isMissingTable() for unrun migrations
    grocery.ts             Grocery v1 maths: portions, food runway, item days left, meal combos, suggested portions
    food-data.ts           loadFood(), addToShopping()
    recap.ts               Payday recap (last cycle), check-in days (counted, never a streak), first-run welcome flags
    money-setup.ts         MoneySetup (payday or flexible), saveMoneySetup, untilOptions
    start-over.ts          Start over: clear logged data and money details, keep the account
    offline.ts             Offline queue for logs, Home cache, isNetworkError
    prefs.ts               Phone settings: data saver, celebrate, shop day, fresh start, log timings, what's new, wins, pending setup
    reminders.ts           Local reminders (expo-notifications): payday, payment tomorrow, shop day
    voice.ts               cheer(): optional hype voice for wins
    month.ts               moneyArrived, allowanceLate, clearLate, setFoodSetup, matchBalance, NSFAS_HELP
    cycle.ts               payCycle (payday, with money landed / money late) and flexCycle (no payday: target date or open); Cycle.mode
    greeting.ts            Greeting language (en, xh, zu, st, af), stored on the phone
    learn.ts               Learn library guides (education only, no product advice)
    receipt.ts             pickReceipt (camera or gallery), readReceipt (parse-receipt), categoryForStore
    deals.ts               loadDeals(placement): partner deals, empty and silent when none
    links.ts               Public URLs (privacy policy, account deletion page, support email); empty until live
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
  20261207_debit_orders.sql debit_orders table + RLS (apply; Money shows a notice until then)
  20261207_grocery_v1.sql pantry portions columns, pantry_usage, profiles.meals_per_day, meal_ideas + 20 seeded meals (apply)
  20261207_deals.sql     deals table, read-only to signed-in users, rows added in the dashboard (apply)
supabase/functions/
  parse-receipt/index.ts JWT, cap 15/day, Gemini reads a photo ({ image, mimeType }) or OCR text ({ text }) into JSON (deploy separately)
  delete-account/index.ts Deletes the caller's rows in every table, then their login (deploy separately)
docs/
  auth-resume.md           OTP test checklist when connectivity allows
  EAS-PLAY-CHECKLIST.md  Play Console, EAS (eas.json is in the repo) and closed-test steps
  PRIVACY-POLICY.md      POPIA privacy policy draft (fill the bracketed items, then publish)
  PLAY-DATA-SAFETY.md    Answers for the Play data safety and data deletion forms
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
- debit_orders: id, user_id, name, amount, day_of_month, category, active, created_at
- pantry (grocery v1 adds): category, portions_total, portions_left, perishable, best_before, finished_at
- pantry_usage: id, user_id, pantry_item_id, portions_used, created_at
- meal_ideas: id, name, slot, needs jsonb, est_cost, steps (read-only to signed-in users)
- profiles (adds): meals_per_day; cycle_start, late_until, food_budget, cooks (20261210_month_rescue)
- transactions (adds): data_mb (bundle size, for rand per GB)
- deals: id, partner, title, body, placement (food | shopping | money | data), url, starts_at, ends_at, active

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

- Money, Food (grocery v1 + Shop mode), Me, payday recap, first-run welcome, greeting language, Learn library, Outlast splash (branch `feature/nav-home`)

- Plans and calendar rebuilt (calendar is the runway's day view), Partner deal slots, eas.json, in-app account deletion + delete-account function, privacy policy and data safety drafts

- Receipt scan live behind the Log sheet and Food (photo to Gemini through parse-receipt); problem screen rebuilt without the unsourced stat

- Signature style: Earth palette, bigger type, pill buttons, `PaceBar`, `IconAction`, 76px quick actions, fade tab bar with raised lime +, numbers on the page (Home, Money, Food), onboarding forms restyled
- MTN lesson: neutral tiles with coloured icons, status as text, lime splash; Home smaller with a labelled pace line; Hobbies and Music categories; sheets stay above the keyboard; Shop mode adds by price and quantity, name optional
- Gradient icons with no tiles, centred main buttons, Money in (extra money adds to the allowance until payday), food runway on Home
- Home shows the balance (left this month) with the daily amount under it; pace bar marks today and fills with what's spent; tap a recent spend to fix or delete it
- Food is a summary: the days, then rows for Meal ideas (new grocery/meals page), Shopping list and Pantry (Running low lives there), then Go shopping
- Sizes scaled down about 12% after the phone test (type, buttons, rows, tiles, tab bar)
- Plain wording: "Money left until payday", "Available after upcoming payments", "Upcoming"; the pace bar says how much a day gets you to payday
- Month rescue: money landed or late (cycle restarts or stretches, late plan, NSFAS help), match your bank, rest-of-month and this-week cards, check-in count in the recap
- Food money and catered students (Me, Home, Food), cupboard step after setup, data bundle sizes with rand per GB
- Flexible income: works without a payday (what you have now, optional last-until date, money in adds on); generic wording, no student-only copy; Textbooks shown as Education; Start over in Me; planned amounts on the calendar; fade tab bar restored
- UX report pass (docs/UX-PLAN.md): Home rebuilt around one number and one smart card, visible labelled tab bar, contrast fixes, 3-tap logging with Undo and offline queue, value-first onboarding, fresh start, wins, shop day, reminders, app lock, help, Fees category

## Open
- **Supabase:** run `20261211_flexible_income.sql` (income_type, last_until, optional allowance and payday)
- **Auth email:** set up custom SMTP in Supabase (Brevo for now); the built-in sender only emails the project's team, so other sign-ups fail
- **Supabase:** run `20261210_month_rescue.sql` (payday, late, food money, catered, data size); the app says so if it is missing
- **Rebuild:** expo-notifications and expo-local-authentication were added; needs a new EAS build
- **Support email:** add to `src/lib/links.ts` when Kuhle creates it (WhatsApp is set)
- **Google sign-in:** needs a Google Cloud OAuth client and the Supabase Google provider
- **Supabase:** run `20261207_debit_orders.sql`, `20261207_grocery_v1.sql` and `20261207_deals.sql`; deploy `delete-account`
- **Links:** publish the privacy policy and fill `src/lib/links.ts` (privacy URL, deletion page, support email)
- **Style sweep:** Plans, calendar, Shop mode and pantry use the kit but were not resized for the new scale; check them on a phone
- **Food phase 2:** swap modelled burn for measured rate once pantry_usage has 4+ days
- **Log sheet on Android:** check the keyboard does not cover the Log button inside the sheet
- **Auth:** OTP email end-to-end verification on device (see `docs/auth-resume.md`; UX ready, confirm on device)
- **Supabase:** Apply `money_tasks`, `shopping_pantry_rls`, and `20261120_ai_usage` migrations on the live project if not already run; deploy `parse-receipt` and set `GEMINI_API_KEY` secret
- **Receipt scan:** deploy the updated `parse-receipt`, set `GEMINI_API_KEY` on a paid tier (inputs not used for training), test with a real Checkers or Shoprite slip and a masked card line
- **setup.tsx:** budget duplicate insert on returning setup not yet upserted
- **Onboarding errors:** setup and verify still show some errors inline only; check them when onboarding is restyled
- **iOS icon:** `assets/expo.icon` is still the Expo template (iOS deferred)

## Planned features (in order)
Built since this list was first written: grocery calculator (Shop mode), debit orders, pantry usage logging, receipt scan with Gemini.

**Before the closed test**
1. Notifications: payday, debit order or plan due tomorrow, food running low (expo-notifications, local first)
2. Crash and error reporting (Sentry or similar) so tester crashes reach us
3. Sign-up end to end on a real phone; fix the duplicate budget insert in setup
4. Play listing: screenshots, short and long description, feature graphic, content rating

**Money (first revenue)**
5. Free and Pro tiers with payments (PayFast or Paystack); Pro holds AI insights, card linking and exports
6. Card and bank linking: first read bank SMS or notifications on Android (no partner needed), later open banking (Stitch)
7. Airtime, data and electricity in the app through a reseller (Flash or Kazang); the Data tile becomes Buy data
8. AI spending insights (code computes numbers, model writes copy), Pro only
9. Partner deals with real merchants (slots already built), plus sponsor slots for brands that want students

**Ecosystem and later**
10. Share pilot in one res (plan written), then group buying for res
11. Food phase 2: measured rate of use, most and least used items
12. Offline and low-data logging
13. iOS (v1.5)

(Money Tasks and Money Calendar are **shipped** in v1 UI; iterate on UX and calendar interactions rather than greenfield build.)

## Rules for AI features
- Keys only in Supabase Edge Function secrets
- Receipt scans always through a review screen
- Send text, not images, where possible; strip card digits
- Swappable provider behind one function