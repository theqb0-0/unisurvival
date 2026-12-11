# UX plan: acting on the UI/UX research report (11 Dec 2026)

Every point in `Outlast_UXResearch_v1.0` is listed here with what we do about it. Kuhle's calls:
- After trying it on his phone, Kuhle preferred the original fade tab bar, so it is back (11 Dec). Labels stay off; the raised lime + stays.
- Lime stays the brand colour. Fix contrast where lime carries text or meaning, and keep it everywhere else.
- Rand per day is dropped from Home. The app speaks in **rand available** and **days** (days to payday, days the money and food last).
- Translations (point 17 and the multilingual note) are left out for now.
- Everything is done now, not split into before and after launch.

Status key: **Do** = built in this pass. **Partly** = built as far as code allows, with the missing piece named. **Can't in code** = needs an account, a partner or a decision outside the app.

## The Home screen, rebuilt (not thinner, calmer)

Home keeps its energy, but each block does one job and nothing repeats Money.

1. Greeting and status word (kept).
2. **Hero:** "Available until payday" = money left minus upcoming payments. One number. Under it, a tappable line: "R1 200 left, R513 set aside for upcoming payments" that opens a *How this works* sheet (the formula, plus Match your bank). When nothing is set aside, the hero is simply money left.
3. **Pace bar** with one status line ("R141 ahead of plan" or "Spend a little less this week"), and a **payday countdown** beside it.
4. **One smart card**, picked by priority: allowance late, payday check, a calm heads-up when money will run short, payday recap, a fresh start after a rough week, new semester, food running low, a payment due tomorrow, shop day, the plan for the last stretch, what's new. Only one shows at a time.
5. **Runway pair:** two side-by-side tiles. Money: "Lasts about 18 days at your pace" against days to payday. Food: "Covers 9 days". Below them, the gap as one insight ("Food runs out 13 days before payday. Plan a shop?").
6. **Your month so far:** three small stats that move every day (days checked in, no-spend days, paydays made). Progress, never a streak.
7. **Recent:** the last 3 spends, tap to fix, "See all" to Money.

Moved off Home: category bars and the saving goal go to Money, the full Upcoming list stays on Money, and the quick actions (Pay back, Save, Data) move into the Log sheet.

## Key findings

| # | Point | Action | Status |
|---|---|---|---|
| K1 | One number, one definition, the same everywhere, with a way to correct it | One shared formula for Home, Money and Shop mode. *How this works* sheet on Home and Money. Match your bank stays in that sheet and under the hero | Do |
| K2 | Calm, data-first, daily pace line as the core screen | Pace bar sits right under the hero, with countdown; Home cut to 7 focused blocks | Do |
| K3 | No learning curve; works on day one | Value-first onboarding, self-explaining screens, defaults filled in, intro rewritten without jargon | Do |
| K4 | Manual-first only works if logging is very fast | 3-tap logging: amount, then tap a category to save. One-tap regulars. Undo | Do |
| K5 | Reliability; never block the user from their number; zero data | Last numbers cached on the phone and shown offline with "Last updated"; data saver switch; zero-rating needs a network partner | Partly (zero-rating: can't in code) |
| K6 | Fresh start, endowed progress, avoid the ostrich effect | See the behavioural section | Do |
| K7 | Entry-level Android, expensive data | Offline queue for logs, cheaper tab bar (no SVG fade), no new heavy animation, compressed receipt photos | Do |

## 1. Lessons from the leaders

| Lesson | Action | Status |
|---|---|---|
| Copilot: a calm daily-pace view is the gold standard | Pace bar is the second block on Home, bigger track, countdown beside it | Do |
| Monzo: define the number once; handle early and late pay; no red | One formula; "Money arrived" already handles early pay, late mode handles late pay; no red anywhere | Do (early/late already built) |
| YNAB: teach by doing, no method to learn | Each screen explains itself in one line; How this works sheet; no setup homework | Do |
| Cleo: tone is a feature; hype, never shame | Optional "Celebrate my wins" voice (on by default, switch in Me); no roasting | Do |
| Capitec: reliability; never block the number; zero data | Offline cache and queue; data saver | Partly |
| Discovery: progress rings and status work in SA | "Your month so far" strip and "Your wins" in Me (paydays made, check-ins, no-spend days) | Do |
| GoTyme: show the remaining balance after every spend; don't remove familiar paths | Toast after logging: "Logged R50 to Food. R637 left until payday." Quick actions moved into the + sheet, not removed; a one-time What's new card explains moves | Do |
| FNB: density is the weakness; one job done fast | Home focused; one smart card at a time | Do |
| Vault22: never let the business model leak into budgeting | Deals live only on Food and never as pop-ups; rule added to AGENTS.md | Do |
| Founder's references: primary action one tap away; the screen says what to do next | Visible Log button; every card has one clear action | Do |

## 2. Information architecture

| Point | Action | Status |
|---|---|---|
| 4 destinations plus centre + | Kept | Do |
| Fade tab bar hurts discoverability | Visible bar: solid background, hairline top edge, labels always on, a soft lime pill behind the active icon | Do |
| Label the centre button "Log" | "Log" under the + | Do |
| Home overloaded | Rebuilt as above | Do |
| Money duplicates Home | Category bars and saving goal move to Money; Home keeps only Recent (3) | Do |
| Food needs a bridge; days as the shared unit | Runway pair on Home; Money and Food both say "days" | Do |
| Me: late allowance, reminders, data saver | Money early or late (built), Data saver, Celebrate my wins, Shop day, Help | Do (push reminders need a package, see below) |
| Food money is one category inside Money; Shop mode uses the same number as Home | Food money line on Money; Shop mode's "left after this shop" uses Available until payday | Do |

## 3. Gaps and wedge

| Point | Action | Status |
|---|---|---|
| Late or irregular income | Built (late mode, money arrived); now also on the splash and in onboarding copy | Do |
| Small amounts: per-day framing | Kuhle prefers days and rand available over rand per day | Replaced by days |
| No bank linking | Manual-first, Match your bank as a guided two-step | Do |
| Prepaid data | Offline-first logging, rand per GB (built), data saver | Do; zero-rating can't in code |
| Food insecurity | Food runway on Home, cupboard on first Food visit | Do |
| Shame and anxiety | No red, no streaks, calm heads-up state | Do |
| The wedge sentence | Used in splash and Play listing copy | Do |

### Devil's advocate

| Challenge | Action | Status |
|---|---|---|
| "No red" could hide danger | Calm heads-up state: amber dot and icon, plain words, one action. New `warn` tokens (light and dark) | Do |
| Manual logging is the biggest churn risk | 3-tap logging, one-tap regulars, offline queue, Match your bank, app stays useful when days are skipped (projection uses averages) | Do |
| Food might dilute the brand | Food framed as "making your money last" in copy | Do |
| Lime may fail accessibility | Lime kept as fills and the brand; no lime text on light; darker status dots; pace bar gets a dark edge on the fill; tab labels darker | Do |
| Fade bar costs usability | Visible labelled bar | Do |
| Three numbers is two too many | One hero, the rest in a tappable line | Do |
| Receipt scan uses data | Photos compressed harder; data saver asks before uploading | Do |
| Don't hard-code NSFAS | "Allowance" everywhere; NSFAS only in the late-allowance help | Do (checked) |

## 4. Complaint mining

| Theme | Action | Status |
|---|---|---|
| Sync and accuracy failures | Manual-first; bank alerts (separate branch) are drafts you confirm; duplicate warning when logging the same spend twice in 10 minutes | Do |
| Key number inconsistent | One formula, How this works sheet with the sum spelled out | Do |
| Steep learning curve | No method; one-line explanations; rewritten intro | Do |
| Outages and lockouts | Offline cache; a clear message if a session ends ("Sign in again to see your numbers"), never a silent bounce | Do. App lock (PIN/fingerprint) needs a package |
| Redesigns that remove features | Nothing removed: quick actions live in the + sheet; one-time What's new card | Do |
| Pop-ups and upselling | No pop-ups over the key number; deals only on Food | Do |
| Price | Free core; key number and logging never paywalled (rule in AGENTS.md) | Do |
| Slow support | Help sheet in Me: email and WhatsApp with a published reply time | Partly: needs Kuhle's support email and WhatsApp number |
| Fees and missing allowance money | New "Fees" category; "Money in" history on Money so students can show what arrived | Do |
| Judgemental tone | Copy audit; celebrate staying on pace | Do |

## 5. Behavioural design (all of it)

| Technique | Action | Status |
|---|---|---|
| Fresh-start effect | Payday recap (built); "Start fresh" after a rough week resets the pace from today without deleting history; new-semester card (Feb and Jul); new-week card on Mondays | Do |
| Ostrich effect | Home leads with what you still have; heads-up is calm and has one action; app safe to open | Do |
| Endowed progress | Onboarding shows honest progress ("Step 2 of 4, your allowance is in"); your first check-in counts from setup | Do |
| Goal gradient | Payday countdown beside the pace bar; countdown dots in the last 7 days | Do |
| Status and rewards | Your wins in Me; deals unlock with check-ins, never with spending | Do |
| Loss aversion framing | Plan copy says "Keep R140 for next week", never fear | Do |
| Defaults | Common debit order suggestions (phone, data, Spotify, gym, funeral cover); staples in the cupboard; payday asked, not guessed | Do |
| Friction for bad choices only | Logging has none; deleting a spend or changing payday asks once and can be undone; deleting the account stays one step | Do |
| Social proof | Needs real residence data. Faking numbers would break trust, so this waits for the res pilot | Can't in code yet |
| Tone and personality | Celebrate my wins switch | Do |
| Implementation intentions | "When will you shop this week?" on Food; on that day Home shows a shop-day card | Do (a push at that time needs a package) |
| Avoid list | No streak punishment, no red, no confirm-shaming, no fake scarcity, no variable rewards | Do (audited) |

## 6. Ease of use

| Point | Action | Status |
|---|---|---|
| Visibility of status | "Last updated" and offline line on Home | Do |
| Real-world words | Allowance, res, data | Do |
| Undo | 5-second Undo after logging and after deleting | Do |
| Consistency | One source per figure | Do |
| Recognition over recall | Labels always on | Do |
| Error prevention | Amount pad blocks impossible amounts; duplicate warning | Do |
| Minimalist Home | Rebuilt | Do |
| Recover from errors | Match your bank as a guided two-step | Do |
| Touch targets | Small links padded to 44pt; tab buttons full height | Do |
| Contrast | Audit script; darker dots and tab labels; dark edge on pace fill | Do |
| Font scaling | Big numbers shrink to fit instead of clipping; capped multiplier on the hero | Do |
| Colour alone | Every status has a word | Do |
| Screen readers | Hero reads as one sentence; icon buttons labelled | Do |
| Multilingual | Left out on Kuhle's call | Skipped |
| Low-end phones and data | Offline queue and cache, data saver, lighter tab bar | Do. Real-phone testing is Kuhle's (test plan in docs/TEST-PLAN.md) |
| Rand formatting | One format everywhere: R1 650 (space separator), checked | Do |
| Logging in 3 taps under 5 seconds | Amount first, tap category to save; regulars save in one tap; time-to-log measured on the phone (dev screen) | Do |
| Value-first onboarding | Splash, then allowance and payday, then "your money lasts until..." reveal, then save with email. Cupboard moves to the first Food visit | Do. Google sign-in needs a Google Cloud setup |
| Empty and error states | Rewritten with a next step | Do |

## 7. Market comparison

Covered by the actions above. Accessibility moves from "behind" to audited; Home clarity and onboarding are fixed.

## 8. The 18-item plan

1 hero number: Do. 2 tab bar and Log label: Do. 3 lime contrast: Do. 4 undo: Do. 5 remaining after a spend: Do. 6 empty and error states: Do. 7 value-first onboarding: Do. 8 Home in focused blocks: Do. 9 3-tap logging and offline queue: Do. 10 font scaling, TalkBack, low-end testing: code Do, phone testing Kuhle. 11 calm warning state: Do. 12 late allowance in marketing and onboarding: Do. 13 bank notifications as drafts with Play disclosure: on feature/bank-alerts, merge after the phone test. 14 fresh-start moments: Do. 15 deals unlocked by check-ins: Do. 16 res social proof: waits for real data. 17 translations: skipped. 18 zero-rated data: partner outreach, not code.

## Caveats acted on

- Measure time-to-log with 5 to 10 students: timings recorded on the phone, shown in the dev screen; test script in docs/TEST-PLAN.md.
- Confirm NSFAS amounts before showing them: the app shows no NSFAS amounts.
- Moderated test with 5 students on entry-level phones: docs/TEST-PLAN.md.

## Packages that need Kuhle's OK

- `expo-notifications`: real push reminders (shop day, payday, debit order tomorrow).
- `expo-local-authentication`: app lock with PIN or fingerprint.
- `@react-native-community/netinfo`: knowing when you're on mobile data, so data saver can switch itself on.
