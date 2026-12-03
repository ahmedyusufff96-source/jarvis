# Ascension

A 90-day self-improvement program for adults. It is built around habits instead of looks: it gives you no score, ranks you against nobody, and never analyses your face.

You answer a short assessment. Ascension builds a personal plan from 36 evidence-based modules across seven areas: Starting Point, Mindset, Facial Aesthetics (skin and grooming, never bone structure), Body, Diet, Skin & Hair, and Style. The plan runs in four phases: Foundation, Build, Refine and Peak. Each module tells you why it's there ("because you said…"). Every day you get a short checklist, a streak that forgives a missed day, private progress photos with a before/after slider, check-ins at Day 0/30/60/90, and a record of badges you've earned.

![Onboarding and Today](docs/preview-1.png)
![Plan, compare, check-in, record](docs/preview-2.png)

React Native + Expo SDK 57 · TypeScript · Expo Router · Zustand · Supabase (optional).

---

## Run it

```bash
npm install
npx expo start          # i = iOS simulator, a = Android, w = web
```

With no `.env`, the app runs in **on-device mode**. Everything works and nothing leaves the phone. To add accounts and sync, copy `.env.example` to `.env` and fill in the two Supabase values (see below).

```bash
npm test                # 61 engine tests: rules, schedule, streaks, safety, nutrition, plan spread
npm run typecheck
node scripts/gen-seed.mjs   # regenerate supabase/seed.sql after editing content
```

To try it across days, set `EXPO_PUBLIC_DEMO_TOOLS=1` (always on in dev builds). This adds **You → Developer → Simulate days passing**.

## Supabase (accounts, sync, cloud photos)

1. Create a project and run `supabase/migrations/0001_init.sql`, then `supabase/seed.sql`, in the SQL editor or with `supabase db push`. The migration creates:
   - every table,
   - Row-Level Security on all of them,
   - the private `progress-photos` bucket and its owner-only storage policies,
   - a server-side 18+ check,
   - cascading deletes.
2. Deploy the account-deletion function with `supabase functions deploy delete-account`. It reads `SUPABASE_SERVICE_ROLE_KEY` from Supabase's own environment. **The service key never ships in the app.**
3. Auth → Providers:
   - Enable Email.
   - For Apple, add your Services ID.
   - For Google, add the client IDs, then add `ascension://auth-callback` to the redirect URLs.
   - Turn on TOTP MFA.
4. Put the project URL and the **anon** key in `.env`.

To verify the database security without a Supabase account, run `supabase/tests/run.sh` against any local Postgres. It loads the migration and seed into a scratch database, with small stand-ins for Supabase's `auth` and `storage` schemas, and checks that:
- one user can't read or write another user's rows, photos or storage objects;
- clients can't edit content;
- an under-18 date of birth is rejected;
- a photo can't point outside the user's own folder;
- deleting the auth user deletes everything they own.

## How it's put together

```
src/content/      Editable JSON: modules + tasks, ruleset (questions, rules,
                  exclusions, phases), achievements, support resources, safety lexicon
src/engine/       Pure TypeScript, fully tested: rule evaluator → plan, daily
                  scheduler, forgiving streaks, safety filter, nutrition guardrails
src/store/        Zustand + AsyncStorage. Check-offs are optimistic and work offline
src/lib/          Supabase client, sync outbox (idempotent upserts, retried on
                  foreground), pull-on-new-device, photos, notifications, biometrics,
                  account (auth, MFA, export, delete)
src/app/          Expo Router screens: onboarding, tabs (Today · Plan · Progress ·
                  Record · You), module, check-in, capture, compare, targets, support
supabase/         Migration, generated seed, delete-account edge function, RLS tests
```

**Personalisation is data, not code.** `ruleset.json` holds:
- the 19 questions;
- how each answer feeds the habit dimensions (skin, fitness, grooming, diet, sleep, confidence, style) and their bands, which are low/med/high and only ever shown as plain words;
- ordered module rules with reason templates, e.g. `because you said {answer:skin_concern}`;
- exclusion rules, phases and the daily task cap.

Change the JSON and you change the plan, no release needed for the logic. Version numbers are stamped on every plan.

**Local-first sync.** Every mutation applies locally first. In cloud mode it also adds an idempotent upsert to a persisted outbox. The outbox drains when the app returns to the foreground or comes back online. When you sign in on a device that already has progress, that progress is pushed up. When you sign in on a fresh device, your data is pulled down.

## Safety, enforced in code

| Rule | Where it's enforced |
|---|---|
| No looks score, rating, ranking, leaderboard or face analysis | None exists anywhere. Assessment results are habit dimensions shown as descriptions. The DB table comment says so too |
| Safe nutrition only | `engine/nutrition.ts`:<br>• never below 1,500 kcal/day<br>• deficit capped at 500 kcal/day (≤1 lb/week; gain ≤0.5 lb/week)<br>• protein 1.2–1.6 g/kg<br>• underweight goals blocked, and so is any loss below BMI 19<br>• a weekly energy check-in offers maintenance |
| Banned topics: surgery, bone-smashing, mewing, PEDs/steroids/peptides/hormones, appetite suppressants, starvation, purging, debloating | • Never in content: a test audits every sentence and allows a mention only next to a negation<br>• Searches and free text (assessment note, reflections) are checked by `engine/safety.ts`, which shows a supportive message and Support resources |
| Distress-aware | Answering that appearance worries take up a lot of your day:<br>• removes all weight-change content<br>• turns off weight goals<br>• softens the measurement prompts<br>• surfaces Support |
| Forgiving streaks | • A grace window for yesterday<br>• You start with 1 freeze and earn another every 7 days (max 3)<br>• A miss with no freeze halves the streak instead of zeroing it<br>• "Days shown up" never goes down |
| 18+ | Date-of-birth gate during onboarding, plus a database trigger |
| Disclaimer, Support | Accepted during onboarding. The shield button in every header opens Support |
| Private photos | • Opt-in consent, with on-device as the default<br>• Private bucket under `<user_id>/`, signed URLs that expire after 120 s<br>• EXIF stripped<br>• Optional Face ID lock on Progress, which re-locks when the app goes to the background |
| Export & delete | • Export: one JSON file with photos embedded<br>• Delete: the edge function empties your storage folder, then deletes the auth user, which cascades to every row; the device is then wiped |

## What's real and what isn't yet

- **Verified:**
  - All 61 engine tests pass, and the type check is clean. iOS and Android bundles compile (`expo export`); they have not been run on a device.
  - The web build runs and was driven end to end in a headless browser. That covered onboarding, the plan, ticking tasks, Day 0 and Day 14 check-ins, capturing two photos, dragging the compare slider, badges, targets and Support, with no runtime errors.
  - The migration, seed and RLS tests pass on Postgres 16.
- **Not run here:** a native build on a real iPhone or Android device, and a real Supabase project (with OAuth providers, MFA and the deployed edge function). The code paths are written against the current SDKs, but they haven't been exercised end to end. Treat the first device run as the real test.
- **Your call before shipping:**
  - App Store / Play listings and privacy labels
  - a support email
  - Apple and Google OAuth credentials
  - EAS build profiles
  - a final legal review of the disclaimer and the crisis resources (they're listed by region in `src/content/resources.json`)
