# Google Play data safety answers (draft, 7 Dec 2026)

Answers for Play Console, App content, Data safety. Based on what the app does today, receipt scan included.

## Data collection and security
- Does your app collect or share any of the required user data types? **Yes**
- Is all of the user data collected by your app encrypted in transit? **Yes**
- Do you provide a way for users to request that their data is deleted? **Yes**: in the app (Me, Delete my account) and by email (see the privacy policy). Add the web link in `src/lib/links.ts` and in the Data deletion questions.

## Data types

| Play category | Data type | Collected | Shared | Optional? | Why |
|---|---|---|---|---|---|
| Personal info | Name | Yes | No | Required | Account management, app functionality |
| Personal info | Email address | Yes | No | Required | Account management (sign-in codes) |
| Financial info | Purchase history | Yes | No | Optional (user logs it) | App functionality (spending, runway) |
| Financial info | Other financial info | Yes | No | Optional | App functionality (allowance, payday, debts, debit orders) |
| App activity | Other user-generated content | Yes | No | Optional | App functionality (notes, plans, pantry, shopping list) |
| Photos and videos | Photos | Yes (processed, not stored) | No | Optional | App functionality: receipt scan. Sent to Google Gemini as Outlast's service provider; not kept |

Not collected: location, phone number, contacts, videos, audio, files, calendar, health, messages, web browsing, device IDs, crash logs, diagnostics.

"Shared" means sent to a third party for their own use. Supabase, Resend and Expo are service providers working for Outlast, so under Play's definition this is not sharing.

## Processing
- Is data processed ephemerally? **No** for most data (stored so the app works across days and phones). **Yes** for receipt photos.
- Can users choose whether data is collected? Name and email are required to have an account. Everything else is entered by the user.

## Data deletion questions
- Account deletion: **in-app** (Me, Delete my account) and **web link**: [the URL where the privacy policy's "Deleting your account" section lives].
- What is deleted: the account and all associated data (profiles, transactions, debts, budgets, money tasks, debit orders, pantry, pantry usage, meal plans, shopping list, food budget, AI usage counts).
- Data kept after deletion: none, apart from provider backups that roll off on their schedule.

## Also in App content
- Target audience: **18 and over**. Not designed for children.
- Ads: **No ads** (partner deals are first-party content labelled Partner, not an ad SDK).
- Financial features declaration: the app does not offer loans, banking, payments or investments. It is a personal budgeting tool.
- Government apps: No. News: No. Health: No.
