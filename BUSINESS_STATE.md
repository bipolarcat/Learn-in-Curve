# Business State: Learn in Curve

**Reset 13 Dec 2026.** The old 150 KB decision log (July to 13 Dec 2026) is archived at
`JUNK/archive-2026-12-13/BUSINESS_STATE_full_log_to_2026-12-13.md`. Read it only if Sim
asks for history. This page is the current picture. Keep it short: update the sections
below rather than appending a long log.

## What LIC is

Learn in Curve (learnincurve.com) is exam revision for the APM PMQ and PFQ
qualifications. One-off purchases, no subscriptions. Built in Next.js on Railway with
Supabase and Stripe. Sim is the founder.

## Products live now

- **PMQ in 5 Days:** free Starter plus paid tiers. Lessons for all 24 LOs, practice
  questions, recall activities (Pair Up, Line Up, Group Up), mock exams with AI-marked
  written answers.
- **PFQ in 2 Days:** free plus paid tiers.
- **Free mock exams** (PMQ, PFQ, PMP readiness), **The Library / Shelf** (public LO
  articles for SEO), **Sly** (AI tutor, guest version with a few free questions).

## Pricing

**Flexible and under review (Sim, 13 Dec 2026).** The live pricing pages are the only
source of truth. Every price in archived docs, old tickets or code comments is stale.
Pricing may change again when Sly becomes a coaching layer.

## Current priorities (Dec 2026)

1. **Activation sprint** (from the Sooks analytics handoff, 12 Dec): mostly shipped by
   Grok Build on 12 Dec (post-confirm to Lesson 1, mobile hero mock CTA, library CTAs and
   related topics, Sly starter prompts, mock score before email gate, OG fixes,
   `course_completed` de-dupe). Still open: dead-click pass with PostHog replays.
2. **LIC-206:** stop Pro users being offered a second Pro checkout. Hardening shipped
   12 Dec; verify on live.
3. **Sly redesign as a PMQ exam coach** (decided 12 to 13 Dec): Sly stays inside the
   courses, not a standalone general PM product. It becomes a coaching layer tied to the
   learner's quiz, recall and mock data, reusing existing questions. Spec in progress
   with Claude; Grok Build builds it after Sim approves. Note: a "Sly Solo" product and a
   standalone `/sly` page were built in early Dec under the older plan. Revisit them
   against the new direction before launch.
4. **Trust on the home page:** real testimonials (not stock avatars), FAQ. Founder
   strip temporarily hidden (LIC-235) until it is ready. Keep the V1 plus V2 signup
   records that back the "200+ learners" claim.
5. **v4 app (LIC-215):** Phases 0 to 3 behind per-user flag `v4_app` (Sim only first).
   Phase 0 is live. Phase 1 shipped **v3.22** to **v3.25**. Phase 2 (Course,
   Practice/Mistakes, mock results, dashboard perf, theme `system` CHECK) is
   this release.

## How work gets done

- **Linear (team LIC) is the only task list.** Open tickets = current work.
- **Claude:** plans, specs, research, grooms Linear, verifies shipped work, legal flags.
- **Grok Build** (formerly Cursor): writes and ships code.
- **Grok Bot:** always-on ops and monitoring.
- **Sooks:** analytics and growth reports.
- Design rules: `DESIGN.md`. Product context: `PRODUCT.md`. Voice: `VOICE_GUIDE.md`.
  Live-data runbook: `OPERATIONS.md`. Mascot: `SLY_CHARACTER_BIBLE.md`.

## Standing rules

- No em or en dashes anywhere.
- Exclude Sim's own and test accounts from any user or sales figure.
- Local dev points at the production database. No seeding or destructive writes.
- Any number claimed on the site must be provable (keep the evidence).
- Study reminder mail stays off until Claude sets two Railway variables on the web service after merge: `STUDY_REMINDERS_SEND=test` and `STUDY_REMINDERS_CRON_SECRET` (a random value, never committed). The same secret goes on a separate cron service (start `node scripts/cron-study-reminders.mjs`, schedule `0 * * * *`, restart Never, build `node -e "process.exit(0)"`, config file `railway.cron.json`). Do not put that schedule on the web service. `STUDY_REMINDERS_DRY_RUN=1` previews and sends nothing. Real learner sends stay off until Sim says so.

## Recent changes (last 30 days, newest first)

- **2026-12-18** - LIC-277: v4 final fixes on `v4/final-fixes`. Sly explains when asked and quizzes only on request, practice has no timer or plan screen, checked answers are green or red, phone nav and footer are compact, homepage underline and ribbon fixes, mock list shows real status, library TL;DR and answer blocks. Files include `coach-prompt.ts`, `WeakestSession.tsx`, `v4/ui.ts`, `V4SiteNav.tsx`, `V4HomePage.tsx`, `MockExamRunner.tsx`, `V4LibraryArticle.tsx`.
- **2026-12-18** - LIC-276: one Claude-style Sly chat on v4 (no wallpaper), live
  homepage guest chat, full `/dashboard/sly` tab, no phone floating fox, general
  chat not pinned to LO 1, options one per line. Claude's fixes on the same branch:
  the Sly tab keeps the coach and picks the LO from the question
  (`src/lib/sly/route-lo.ts`), the message box stays on screen, Escape no longer
  empties the desktop page, only a PMQ lesson sets the lesson context, and a
  question already in the chat is not offered again. The coach now reads
  `content/v2` (`src/lib/sly/load-lic-lo.ts`): its old folder is gitignored, so it
  had no lesson content on live. No migration.
- **2026-12-18** - LIC-271: "Why was I wrong?" waits until chat history for that open has finished or failed, and a late history load keeps pending and streaming messages. `src/lib/sly/tutor-history.ts`, `src/components/pmq/AiTutorPanel.tsx`, `tests/sly-tutor-history.test.mjs`. No migration.
- **2026-12-18** - LIC-250 round 4: rebased onto master so a why-wrong reply is filtered before the off-scope mark, a quote or page ask names the LO and gives no definition, a bank hint rules out one wrong choice without stating the answer, and legal, financial or career advice declines in one sentence with no card. `src/app/api/tutor/chat/route.ts`, `src/lib/sly/coach-prompt.ts`, `src/lib/sly/out-of-scope.ts`, `src/lib/sly/accuracy-checks.ts`, tests. No migration.
- **2026-12-18** - LIC-273: the free-mock ink star hides under 480px so it does not cover "Not timed". From 480px up it still hangs off the card. `src/components/v4-site/V4FreeMockQuestion.tsx`, `tests/v4-site-polish.test.mjs`, `DESIGN.md`. No migration.
- **2026-12-18** - LIC-270: signed-in v4 `/sly` says Open Sly and links to `/dashboard/sly`. The window says the learner is signed in and Sly is waiting in the dashboard. Signed out keeps the 3-free-questions chat. `src/components/v4-site/V4Sly.tsx`, `src/components/SlyTutorWindow.tsx`, `src/lib/v4/sly-page-cta.ts`, `DESIGN.md`. No migration.
- **2026-12-18** - LIC-267: v4 public pages share the #FAFAF7 ground behind the pill nav. Free-mock star stays on screen at 375px. Courses and plans headlines sit off the peach circle on phones. Footer gains the current footer's internal links, including the two Library guides. `src/styles/v4-tokens.css`, `src/components/v4-site/`, `DESIGN.md`. No migration.
- **2026-12-18** - LIC-266: the v4 shell prefetches the tab you just left, so a hard-loaded tab is warm when you come back. `src/components/v4/AppShell.tsx`, `src/lib/v4/tab-prefetch.ts`, `tests/v4-shell.test.mjs`. No migration.
- **2026-12-18** - LIC-264 fix: why-wrong PMQ follow-ups load by LO (so the 1,000 row cap cannot drop the topic) and only multiple choice. `src/lib/sly/coach-turn.ts`, `src/lib/pmq/lo-number.ts`, `src/lib/sly/page-help.ts`. No migration.
- **2026-12-18** - LIC-250 round 3: a wrong idea starts with why it is tempting, a bank hint names one wrong letter instead of describing the right option, and the APM independence sentence is only for an endorsement question. `src/lib/sly/coach-prompt.ts`, `src/lib/sly/accuracy-checks.ts`, tests. No migration.
- **2026-12-18** - LIC-269: each Mistakes deck card remounts on its own question, so Next starts unanswered and focus moves with it. An empty queue no longer says cards are due. `src/components/v4/practice/V4PracticeView.tsx`, `src/components/v4/practice/DeckRetryCard.tsx`, `src/lib/v4/deck-session.ts`, `tests/v4-practice.test.mjs`. No migration.
- **2026-12-18** - LIC-260: rebased onto master. `/sly` holds the real 3-free-questions chat in `#chat`, and the first sign-in code box focuses. Auth handlers unchanged. `src/components/v4-site/V4Sly.tsx`, `src/app/(site)/sly/page.tsx`, `src/components/AuthEmailMethods.tsx`, `DESIGN.md`. No migration.
- **2026-12-18** - LIC-250 round 2: an off-syllabus reply declines in one sentence that names the LO and its title, the coach does not say pack or its own instructions, a refused bank answer includes a hint that does not give the option, and a wrong idea is corrected in the next sentence. `src/lib/sly/coach-prompt.ts`, `src/lib/sly/out-of-scope.ts`, `src/lib/sly/accuracy-checks.ts`, tests. No migration.
- **2026-12-18** - LIC-257: rebased onto master. `DESIGN.md` keeps the library note and the homepage note. `v4-tokens.css` keeps the library card styles and the homepage ground. `src/styles/v4-tokens.css`, `DESIGN.md`. No migration.
- **2026-12-18** - LIC-250 round 1: the Sly test runner resolves extensionless imports, the off-syllabus mark is [[OFF]], question cards survive emphasis stripping, the coach answers first and writes the LO as LO and the number with no letter after it, and the 50p check pages past 1000 cost rows. `tests/alias-loader.mjs`, `src/lib/tutor/callTutorModel.ts`, `src/lib/sly/`, `src/app/api/tutor/chat/route.ts`. No new migration.
- **2026-12-18** - LIC-250: Sly events (consent only), call-cost table, 50p daily alert route, token and rate guards, and npm run test:sly. `src/lib/sly/`, `src/app/api/cron/sly-spend/route.ts`, `supabase/migrations/20261218120000_sly_call_costs.sql`. Migration not applied.
- **2026-12-18** - LIC-263: signed-in v4 public nav and footer show Dashboard and Continue learning, from the server session. `src/lib/v4/site-account.ts`, `src/components/v4-site/V4SiteNav.tsx`, `src/components/v4-site/V4SiteFooter.tsx`, site and courses layouts, `DESIGN.md`. No migration.
- **2026-12-17** - LIC-259: v4 Library index and articles behind `v4_site`. Flag off stays the cream Shelf. `src/components/v4-site/V4Library.tsx`, `V4LibraryArticle.tsx`, `src/lib/v4/library-site.ts`, `DESIGN.md`. No migration.
- **2026-12-18** - LIC-265: rebased onto master. An empty Mistakes deck still backfills once, and a normal Practice visit does not sync. The due count is the visible cards. Retries still revalidate Practice. Marking stays by letter, with a dropdown per gap. No migration.
- **2026-12-17** - LIC-257: rebased onto master. Homepage shapes keep `cn()` plus the radius, fill and still-star props from the plans pages. `DESIGN.md` keeps both the homepage note and the plans note. `src/components/v4-site/shapes.tsx`, `DESIGN.md`.
- **2026-12-18** - LIC-260: v4 Sly, About, sign-in and legal/contact pages behind `v4_site`. Auth handlers, legal wording and the 3-free-question chat stay as they are. `src/components/v4-site/`, `src/lib/v4/legal-doc.ts`, `src/lib/v4/sly-demo-card.ts`, `DESIGN.md`. No migration.
- **2026-12-18** - LIC-264: "Why was I wrong?" asks a different question from the same LO (same sub-outcome when tagged), never the miss or another question already answered in that set. If none is left, Sly asks a short check in words. `src/lib/sly/page-help.ts`, `src/lib/sly/coach-turn.ts`, `src/lib/sly/question-card.ts`. No migration.
- **2026-12-17** - LIC-262: hourly study reminder cron. `scripts/cron-study-reminders.mjs` POSTs to `/api/cron/study-reminders`. `railway.cron.json` is a separate service (`0 * * * *`), not the web app. Dry run via `STUDY_REMINDERS_DRY_RUN=1` or `?dry=1`. After merge Claude sets `STUDY_REMINDERS_SEND=test` and `STUDY_REMINDERS_CRON_SECRET` on Railway. No migration.
- **2026-12-17** - LIC-258: v4 public plans, courses, Mock Me and free mocks behind `v4_site`. Prices, buy buttons, scoring and email capture stay as they are. `src/components/v4-site/`, `src/lib/v4/site-copy.ts`, `DESIGN.md`. No migration.
- **2026-12-17** - LIC-246: rebased onto master. The dashboard composer keeps the due-miss offer and the Start with Sly session button. `src/components/v4/dashboard/SlyComposer.tsx`.
- **2026-12-17** - LIC-246: rebased onto master. The Sly header keeps the page-context chip and the Start with Sly link. `src/components/pmq/AiTutorPanel.tsx`.
- **2026-12-17** - LIC-265: PMQ Mistakes deck marks multiple choice by letter, shows a dropdown per gap, and leaves written questions out of the retry card, due count and Sly offer. Existing deck rows are not edited. `src/lib/v4/deck-retry.ts`, `src/components/v4/practice/DeckRetryCard.tsx`, `src/lib/v4/mistakes-deck-actions.ts`, `src/lib/v4/mistakes-deck-sync.ts`, `src/lib/v4/load-practice.ts`. No migration.
- **2026-12-17** - LIC-257: v4 homepage (Wispr-inspired) behind `v4_site`. Flag off leaves `/` as it is. `src/components/v4-site/home/`, `src/components/home/CurrentHomePage.tsx`, `src/lib/v4-site/home-copy.ts`, `src/lib/trial-questions.ts`, `src/app/(site)/page.tsx`, `src/styles/v4-tokens.css`, `DESIGN.md`. No migration.
- **2026-12-17** - LIC-247: page-aware Sly (Ask Sly, Why was I wrong?, Test the traps) opens the docked coach for AI Pro and existing Sly buyers when `v4_sly` is on. Starter, Pro, and a timed mock see no buttons. `src/lib/sly/page-help.ts`, `src/components/sly/SlyPageHelp.tsx`, `src/components/pmq/AiTutorPanel.tsx`. No migration.
- **2026-12-17** - LIC-248: Sly offers a due Mistakes deck or recall miss first, and paces by exam date (not started then weak, weak and shaky, or exam week). `src/lib/sly/retry-pacing.ts`, `src/lib/sly/retry-loop.ts`, `src/lib/v4/sly-plan.ts`, dashboard plan and composer. No migration.
- **2026-12-17** - LIC-246: Fix my weakest LO session behind `v4_sly` (plan, warm-up, retry, fresh check, summary). `src/lib/sly/weakest-session.ts`, `src/components/v4/sly/`, `supabase/migrations/20261217210000_sly_session_answers.sql`.
- **2026-12-17** - LIC-256: v4 public site foundation behind `v4_site` (allowlist, preview cookie, or `V4_SITE_DEFAULT`). Pill nav and green slab footer on public pages when the flag is on. `src/lib/v4/flags.ts`, `src/components/v4-site/`, `src/styles/v4-tokens.css`, `DESIGN.md`. No migration.
- **2026-12-17** - LIC-261: a Mistakes deck sync after a saved answer cannot fail that answer, and a course with no deck rows backfills old misses once (no cache bust). `src/lib/v4/practice-deck-guard.ts`, `src/lib/v4/load-practice.ts`, `src/lib/v4/refresh-practice-deck.ts`, `src/lib/v4/mistakes-deck-sync.ts`. No migration.
- **2026-12-17** - LIC-261: Practice tab reads the Mistakes deck instead of syncing attempts on every visit. Quiz, mock and deck retries refresh it and revalidate the route. Cold load uses the practice skeleton. `src/lib/v4/load-practice.ts`, `src/lib/v4/refresh-practice-deck.ts`, `src/components/v4/V4Skeleton.tsx`. No migration.
- **2026-12-17** - LIC-254: v4 motion tokens (instant press, 140ms release, 240ms panels), shared answer feedback, skeletons aligned to the tab layouts. `src/styles/v4-tokens.css`, `src/components/v4/`, `DESIGN.md`. No migration.
- **2026-12-17** - LIC-253: Practice tab shows only the Mistakes deck and mocks. Per-LO quiz and recall stay inside each LO. `src/components/v4/practice/V4PracticeView.tsx`, `src/lib/v4/load-practice.ts`, `tests/v4-practice.test.mjs`. No migration.
- **2026-12-17** - LIC-255: Sly cuts a question card out of a reply wherever it sits, including a json fence, and a fresh learner's context pack starts at LO 1. `src/lib/sly/question-card.ts`, `src/lib/sly/context-pack.ts`, `src/lib/sly/coach-turn.ts`, `src/app/api/tutor/chat/route.ts`. No migration.
- **2026-12-17** - LIC-239: rebased daily goal and study days onto the v4 sidebar, Sly composer, pocket practice and exam week. Migration file unchanged (already applied).
- **2026-12-17** - LIC-252: migration guard rejects a second alter-table action, and allows revoke or drop policy only on tables created in the same file. `scripts/migration-guard.mjs`, `tests/migration-guard.test.mjs`. No migration.
- **2026-12-17** - LIC-252: runner applies additive migrations after a guard, rebases before merge, and fast-forwards the main checkout. `scripts/agent-runner.mjs`, `scripts/migration-guard.mjs`, `.gitattributes`. No migration.
- **2026-12-17** - LIC-236: a lapsed PMQ mock break starts Part 2 from `break_ends_at` instead of expiring the paper. The 180-minute budget, or a Part 2 deadline that has already run out, still ends the sitting. Ships for every learner. `src/lib/pmq/mock-terminate.ts`, `src/lib/pmq/mock-actions.ts`. No migration.
- **2026-12-17** - LIC-240: v4 study reminder and exam countdown emails. You toggle, and the email off link confirms with a button so opening it does not turn them off. Daily mail uses `learner_study_settings.study_day_mask` (no row or a missing table means every day); countdown still sends on rest days. Sends only when `STUDY_REMINDERS_SEND=test`, and only to `V4_APP_USER_IDS`. Cron secret is `STUDY_REMINDERS_CRON_SECRET`. Migration adds `study_reminder_prefs` and `study_reminder_sends`. Already applied in production; the runner skips it.
- **2026-12-17** - LIC-251: Tailwind now scans `src/lib`, so v4 primary buttons get their `--v4-action` fill. `tailwind.config.ts`. No migration.
- **2026-12-17** - LIC-241: v4 Pocket practice, a 2-minute set of 5 from the Dashboard. Misses first, then weak LOs. Behind `v4_app`. No migration.
- **2026-12-16** - LIC-242: v4 exam week mode (last 7 days). Plan switches to mocks, retries and command words, with dashboard copy. No new LO suggestions. Behind `v4_app`. No migration.
- **2026-12-16** - LIC-245: coach chat renders a bank question instead of card JSON, and skips the mastery job when the profile is under 15 minutes old. `src/app/api/tutor/chat/route.ts`, `src/lib/sly/`.
- **2026-12-16** - LIC-245: v4 Sly foundation behind `v4_sly` (learner profile, mastery job, context pack, coach prompt, question cards). Migration file only. `src/lib/sly/`, `supabase/migrations/20261216221000_sly_foundation.sql`.
- **2026-12-16** - LIC-238: v4 Add to Home Screen behind `v4_app` (manifest, offline shell, Dashboard prompt after the second study day, You tab steps). No migration.
- **2026-12-16** - LIC-244: v4 shell sidebar (260px, collapses, remembered per browser), AI Pro dashboard composer, command palette. Behind `v4_app`. `src/components/v4/`, `src/lib/v4/`.
- **2026-12-16** - LIC-237 audit fixes: build prompt bans DB writes; build
  worktrees get NEXT_PUBLIC_* only; deploys use `~/.lic-runner/deploy` with
  hard-reset rollback. Branch only; not installed or deployed.
- **2026-12-16** - LIC-237: unattended Mac runner (`scripts/agent-runner.mjs`,
  launchd plist, OPERATIONS install). Branch only; not installed or deployed.
- **2026-12-16** - LIC-239: v4 You daily goal (10, 20 or 40 minutes) and study days. Dashboard plan and week strip read them. New table `learner_study_settings`.
- **2026-12-13** - **v3.32** deployed (LIC-212): exam-date calendar on classic
  dashboard course cards portals above sibling cards.
- **2026-12-13** - **v3.31** deployed (LIC-235): home founder strip hidden; refund
  FAQ removed; FAQ full wrap width; hero trust row 4 avatars.

- **2026-12-13** - Phase 3 batch (LIC-224, LIC-234): v4_mock mock exam skin
  (visual only, off by default); auth email templates mirrored in repo;
  60s OTP resend countdown. Flag-only for mock. One release.
- **2026-12-13** - LIC-232: middleware auth header skips a second getUser;
  site layout runs user+flags in parallel; dashboard layout no longer
  re-resolves flags. Flag-only.
- **2026-12-13** - LIC-232: Dashboard streams header + exam from cheap data;
  deck sync off Dashboard (Practice still syncs); `[v4-timing]` logs. Flag-only.
- **2026-12-13** - Phase 2 fix batch (LIC-221, LIC-222): Course stage flags
  (not count), `?stage=practice` opens Drill, deck `first_missed_at` on
  insert only. Flag-only. One release.
- **2026-12-13** - Phase 2 v4 (LIC-221/222/223/232/220): Practice + Mistakes
  deck, mock results by LO, Course tab, dashboard streaming, theme `system`
  CHECK file. Flag-only. One release.
- **2026-12-13** - **v3.25** deployed: LIC-227 course switcher label follows
  the lesson path on first paint; LIC-220 Match device on You (cookie
  `system`; `profiles.theme_preference` CHECK is still light|dark). Flag-only.
- **2026-12-13** - v4 review fixes (not yet the next Railway bump): course sheet
  portals inside `[data-v4]` above the tab bar; tab active state via `useLinkStatus`
  / `useOptimistic`; course switcher follows the URL path; stray marketing line
  removed from You. LIC-230, LIC-227, LIC-220.
- **2026-12-13** - **v3.23** deployed: LIC-231 React `cache()` so `getUser`, profile,
  flags and v4 shell data run once per request.
- **2026-12-13** - **v3.22** deployed: v4 Phase 1 Dashboard/You (LIC-219, LIC-220,
  LIC-227) plus LIC-230 persistent shell, lucide icons, skeletons, course sheet.
  Flag-only (`v4_app`). Flag-off `/courses` unchanged.
- **2026-12-13** - **v3.21** deployed: LIC-229 Sly Solo retired (AI Pro only, webhook rejects
  `sly_solo`); LIC-228 v4 phone Sly tab + launcher clearance + viewport-fit.
- **2026-12-13** - LIC-228 (Phase 1): v4 phone Sly fix - tab bar clearance, viewport-fit,
  Sly tab auto-opens tutor on mobile, launcher above tab bar on lessons. Not deployed yet.
- **2026-12-13** - LIC-226: archived unapplied `pmq_pro_price_2000` and `sly_solo`
  entitlement migrations to `JUNK/`; documented `npm run supabase:prod-baseline`
  (needs `SUPABASE_DB_PASSWORD` for read-only fetch). Sly Solo checkout still in app;
  prod DB constraint unchanged.
- **2026-12-13** - v4 Phase 0 deployed to production **v3.20** (LIC-216 to 218, 214,
  213): flags, sage tokens, app shell behind `v4_app` (Sim allowlisted only), doodle
  avatars sitewide, `loNumberFromLabel`, `mistakes_deck` on prod as `20261213171713`.
  Phase 0 tickets In Review; stop until Sim approves Phase 1.
- **2026-12-13** - Repo clean-up: stale specs, plans, prompts, brand kits and the old
  decision log moved to `JUNK/archive-2026-12-13/`. `DESIGN.md` rebuilt from the live
  site; `PRODUCT.md`, this file, `CLAUDE.md` and `.cursor/rules` rewritten.
- **2026-12-12** - Activation sprint items 2 to 8 shipped (see priority 1). LIC-206
  checkout hardening shipped. Email OTP sign-in, home founder strip and FAQ added.
- **2026-12-04** - Sly Solo entitlement and standalone `/sly` page built (older plan;
  under review, see priority 3).
