# EAS build and Google Play closed test checklist

Goal: a build on your phone, then a production build in the Play closed test, so the 14-day clock starts.

## A. Play Console (start first, verification can take days)
- [ ] Create a Google Play developer account (one-time registration fee) and finish identity verification
- [ ] Create the app: name Outlast, default language English (South Africa), free, app (not game). Package: `africa.outlast.app`
- [ ] Note: a new personal account needs a closed test with at least 12 testers opted in for 14 continuous days before applying for production

## B. Things Play needs before you can roll out
- [ ] Privacy policy at a public URL: draft is in docs/PRIVACY-POLICY.md; publish it (for example GitHub Pages or a shared page) and paste the URL in Play and in `src/lib/links.ts`
- [ ] Data safety form: answers are in docs/PLAY-DATA-SAFETY.md
- [ ] Content rating questionnaire
- [ ] Target audience (do not target children)
- [ ] Store listing: short description, full description, 512x512 icon, 1024x500 feature graphic, at least 2 phone screenshots

## C. EAS setup (PowerShell, project root)
`eas.json` is already in the repo: `preview` builds an APK to install directly, `production` builds an AAB with the version code counted on EAS (it goes up by itself every production build).
1. `npm install -g eas-cli`
2. `eas login`
3. `eas init` (links the project to your Expo account and adds the project ID to app.json; commit that change)
4. Add the Supabase variables to EAS for both the `preview` and `production` environments (names must match src/lib/supabase.ts; `eas env:create --help` shows the flags). `.env` is not uploaded. Never add EXPO_PUBLIC_DEV_MOCK.
5. Run the three Supabase migrations from 7 Dec if you have not: debit_orders, grocery_v1, deals
6. `eas build -p android --profile preview` then install the APK on your phone
7. Test: sign up, log from the +, Home updates, Money (add and settle a debt, add a debit order), Food (Shop mode, pantry Used), Me (edit month, dark mode, greeting), sign out
8. Fix what breaks, then `eas build -p android --profile production`

## D. Upload and start the clock
- [ ] The first upload must be done by hand: download the AAB from EAS and upload it in Play Console under Testing, Closed testing. Later builds can go with `eas submit -p android --profile production` (needs a Google service account key; it uploads a draft to the closed track)
- [ ] Add testers by email list (their Gmail addresses) or a Google Group, and share the opt-in link
- [ ] Confirm at least 12 testers have opted in. Aim for about 20 for a buffer
- [ ] Do not pause the closed track while the 14 days run. New builds mid-test are fine.

## E. During the 14 days
- [ ] Ship updates through the same closed track
- [ ] Ask testers to open the app on several days and log real expenses
- [ ] On day 14, apply for production access in Play Console

## Gotchas
- Expo Go does not show your icon or splash. They appear only in a real build.
- EAS cannot read `.env`. A build without Supabase variables installs and then has no backend.
- Keep the same Google account for Play Console and your tester list owner.
