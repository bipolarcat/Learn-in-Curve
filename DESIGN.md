# Learn in Curve: Design System (v5, current site)

**Status: source of truth for all UI work. Rebuilt 13 Dec 2026 from the live site
(learnincurve.com) and the code, not from older brand kits.**

Every agent (Claude, Grok Build, Grok Bot, or anyone else) reads this before any UI,
UX or visual work. If the code and this file disagree, the code in
`src/components/ui/semantic.ts`, `tailwind.config.ts` and `src/app/globals.css` wins,
and this file must be updated in the same change.

Older systems are retired and archived in `JUNK/`: the "Ticket Studio / Illustrated
Edition" look, `BRAND_KIT_v1` to `v4`, boarding passes, perforated ticket cards,
rotated stamps, Space Mono, and hard offset "sticker" shadows. **Do not bring any of
them back.**

**Planned change (building now behind `v4_app`):** the signed-in v4 app uses a separate
sage palette and type stack, scoped to `[data-v4]` only. Tokens live in
`src/styles/v4-tokens.css` (light: ground `#FAFAF7`, sage `#E6EFE9`, sage-line `#CFDDD3`,
orange `#D5501F`, action `#A83B14`, peach `#F7A06E`, ink `#1E1713`, green `#2F5D4A`;
fonts: Inter Tight 800, Inter, JetBrains Mono, Fraunces wordmark; motion: press is
instant, release 140ms, panels 240ms, `--v4-ease-out` cubic-bezier 0.22, 1, 0.36, 1,
`--v4-ease-in` cubic-bezier 0.4, 0, 1, 1). Shared tappable class:
`v4Interactive` in `src/lib/v4/ui.ts` (hover, press scale 0.98, gold/orange focus ring).
v4 cards are a hairline sage border with no drop shadow. The desktop sidebar is 260px
of sage, collapsing to a 68px icon rail (button and Cmd/Ctrl+B). The choice is the
`v4_sidebar` cookie, per browser. Course and lesson reading columns cap at 720px.
**Sly chat (`v4_app` / `v4_site`, LIC-276):** Claude-style shell on ground `#FAFAF7`,
no wallpaper or Mac dots. Assistant replies are plain text (no bubble). The learner
message is one soft sage bubble (`#E6EFE9`). Reading column caps at 720px. Slim light
header: Sly, usage meter, close. Thumbs are small line icons. Flag off keeps today's
cream wallpaper panel.
Overlays (course sheet, popover, toasts, command palette) mount in `#v4-portal-root`
inside `[data-v4]`. Menus are `z-[80]` / `z-[81]`, the palette is `z-[90]`, above the
tab bar (`z-50`).
**Mock exam skin (`v4_mock`, off by default):** same PMQ/PFQ mock components, visual only.
Opt-in via `.v4Root` / `data-v4-mock` in `MockExamRunner.module.css` (sage surfaces, Inter
stack, JetBrains Mono timer chip). Timed mock hides rail, tab bar and toasts. Free mock
stays on the cream look. Flag off is pixel-identical to today.
PWA install (LIC-238, `v4_app` only): manifest theme colour forest `#0F3A27`,
splash and offline background off-white `#FAFAF7`. Flag off adds no manifest link,
service worker or prompt.
Until `v4_app` is on
for everyone and this file is rewritten, the live cream site below stays the standard for
the public site and for signed-in users with the flag off.

## v4 motion

Scoped to `[data-v4]` in `src/styles/v4-tokens.css`. Public pages keep section 10
until `v4_site` is on. That redesign has its own motion section below.
Only `transform` and `opacity` animate. No bounce. No interaction longer than 300ms.

| Token | Value | Use |
|---|---|---|
| `--v4-motion-instant` | 0ms | Pressed state, on the same frame |
| `--v4-motion-tap` | 140ms | Press release, toggles (120 to 160) |
| `--v4-motion-panel` | 240ms | Panels, sheets, explanation slide (200 to 260) |
| `--v4-motion-slow` | 280ms | Skeleton pulse, still under 300ms |
| `--v4-ease-out` | cubic-bezier(0.22, 1, 0.36, 1) | Enter |
| `--v4-ease-in` | cubic-bezier(0.4, 0, 1, 1) | Exit |

`--v4-motion-fast` and `--v4-motion` alias the tap and panel tokens.
`--v4-ease` aliases ease-out.

`prefers-reduced-motion`: fade only (opacity). No scale, no slide. The skeleton
pulse stops. Tab content (`.v4-page-in`) is opaque on the first frame so a warm
tab switch is not hidden behind a fade. A cold Practice visit uses
`V4PracticeSkeleton`: title line, intro line, deck card, mocks list. It does
not say Loading.

Answer checks use `V4AnswerFeedback`: the correct or wrong line is immediate, then
the explanation uses `.v4-explain-in`. Same component on quiz, PFQ practice,
Mistakes retries and Pocket practice. Recall sheets use the panel timing, and the
correct or wrong colour on a chip snaps.

## v4 public site

Behind `v4_site`, not `v4_app`. Default off. On for a signed-in user in
`V4_APP_USER_IDS`, for a browser with cookie `v4_site=1`, or when
`V4_SITE_DEFAULT` is `on`. `/preview/v4-site?on=1` or `0` sets that cookie and
refuses anyone not on the allowlist. Flag off: public pages stay the cream
system in the sections below.

Scoped to `[data-v4-site]` in `src/styles/v4-tokens.css`. Colours reuse the v4
set. Forest `#0F3A27` is the footer slab. The pill nav is `#FFFDF8` with a
`#E5DED3` hairline. Type: Inter Tight 800 for display, Inter for body, Fraunces
italic for the one accent phrase. Loaded with `next/font` on the root layout.
Components live in `src/components/v4-site/`. Phone nav is one sticky row,
64px, edge to edge: fox logo, Learn in Curve, one button, and a menu. Desktop
stays one row. Signed in, the one button is Dashboard. Signed out stays Sign in
in the menu and Start free as the button. The session is the one the server
layout already loaded. The footer is full width and compact, with no CTA
headline. It includes every internal link from the current footer, with the
same Library labels: How hard is the APM PMQ?, APM PMQ pass mark, APM PMQ exam
format, and APM PMQ vs PFQ. The fox logo is `/brand/logo/fox-logo-png.png`.

Motion is `transform` and opacity only. Cards, questions and text do not move.
`prefers-reduced-motion` turns every animation off. A drawn stroke stays drawn.

| Token | Value | Use |
|---|---|---|
| `--v4-site-bob-duration` | 5s ease-in-out, loop | Peach circle |
| `--v4-site-jiggle-duration` | 3.2s ease-in-out, loop | Forest square, sage tile |
| `--v4-site-spin-duration` | 14s linear, loop | Ink star |
| `--v4-site-draw-duration` | 1.4s, ease-out, 0.3s delay, once | Squiggle and arrow |
| `--v4-site-tap-duration` | 120ms, scale 0.97 | Start free press |
| `--v4-site-ease` | cubic-bezier(0.22, 1, 0.36, 1) | Draw and press |
| `--v4-site-disabled` | `#B7AEA6` | Free-mock Continue before an answer |
| `--v4-site-card-shadow` | `0 24px 48px` at 14% ink | Free-mock question card |

Keyframes: `v4-site-bob`, `v4-site-jiggle`, `v4-site-spin`, `v4-site-draw`.

Plans, courses, Mock Me and the free mocks (LIC-258) use this frame when
`v4_site` is on. Flag off leaves those pages on the cream system. Prices,
feature lines, buy buttons, quiz scoring and the email gate stay the existing
ones. The free-mock FAQ keeps today's questions and answers, in three cards.
Under 480px the question card hides its ink star so it does not cover the
"Not timed" pill (LIC-273). From 480px up the star hangs off the top-right
corner.

Library index and articles (LIC-259) use this frame when `v4_site` is on.
The index is a search box, category pills and a card grid (peach, forest,
sage tiles). An article is a peach header, a 720px reading column at 18px,
and a sticky free-mock card. On v4 articles the opening summary is labelled TL;DR, exam sections and weak or strong answers sit in tinted blocks, and Read next is a stack of link cards. Blockquotes already in a guide render as the
ink-border tip card. Flag off leaves `/library` on the cream Shelf. Titles,
meta, schema and canonical stay as they are.

Public pages (LIC-267), only when `v4_site` is on: `.site-shell:has([data-v4-site])` drops the cream dot grid and sits on `#FAFAF7`, so the pill nav and the page share one ground. Homepage (LIC-257) answer states add `--v4-site-copy` `#4A3F37`, `--v4-site-wrong` `#B3261E`, `--v4-site-right-wash` `#DDEEE2`, `--v4-site-wrong-wash` `#FBE4DF`. After a check (LIC-277), the correct option uses fill `#CDEBD6`, border `#1F7A46` and a tick. A wrong pick uses fill `#F6D0CB`, border `#B3261E` and a cross. Other options fade. Selected, not checked, uses an ink border, not the correct fill. The topic ribbon slides along its curve and stops under reduced motion. On phones the ribbon is a flat strip so the topic names are not squashed. The question card and the activity text do not move. On phones, the courses and plans peach circle shrinks into the right corner so the headline stays off it.

Sly, About, sign-in, sign-up, Terms, Privacy, Cookies and Contact (LIC-260)
use the same frame when `v4_site` is on. Flag off leaves those pages on the
cream system. Sign-in still uses the email code, the 60-second resend, and
the existing handlers. Legal wording stays the markdown files. The Sly page
shows one real free-mock question under the existing 3-free-questions chat
(`SlyTutorWindow` in `#chat`). Signed out, "Ask 3 questions free" links to
that chat. Signed in (LIC-270), the main button and the chat button both say
"Open Sly" and go to `/dashboard/sly`. The window says "You're signed in."
and "Sly is waiting in your dashboard." The old homepage passes no signed-in
copy, so its window stays as it is.
The pill nav and green footer hide on `/auth` so the split sign-in can fill
the screen.

## 1. The look in one paragraph

Calm, warm, editorial. A cream page with a faint dot grid, dark ink text, Fraunces
serif headlines, Figtree for everything else. Surfaces are paper-coloured cards with a
hairline border and a soft, diffuse shadow. Colour is used sparingly: burnt orange for
the main action, teal for the free-mock action and eyebrows. Big rounded dark bands
(teal-deep or ink) break up long pages. Illustration is muted line art. It should feel
like a well-made study tool for working adults, not a game and not a kids' app.

## 2. Colour tokens

Use the Tailwind token, never a raw hex in components.

| Token (Tailwind) | Value | Use |
|---|---|---|
| `cream` | `#F4E9D6` | Page background (with dot grid) |
| `cream-2` | `#EEDFB8` | Quiet fills, hover on secondary buttons, muted chips |
| `paper` | `#FBF3E1` | Card and panel surfaces, text on dark buttons |
| `sand` | `#E8CE93` | Illustration fills only |
| `ink` | `#241A12` | Text, footer background, hairline borders (at low opacity) |
| `ink-soft` | `#5C4A36` | Secondary text when opacity can't be used |
| `action` | `#A83B14` | **Primary button background** (AA contrast) |
| `action-hover` | `#8F3010` | Primary button hover |
| `orange` | `#D5501F` | Brand accent: highlighted headline word, step numbers, links on cream |
| `orange-on-ink` (CSS var) | `#D85E2F` | Small orange text on ink |
| `teal` | `#1B6560` | Free-mock CTA, eyebrows, tags |
| `teal-deep` | `#123F3C` | Dark feature bands (e.g. Home "The Method"), teal hover |
| `gold` | `#D9A441` | Focus ring, small highlights only |
| `olive` | `#4F8F2E` | Success / correct / complete |
| `rust` | `#D03A1F` | Error / incorrect answer |
| `line` | `#BE9F6C` | Decorative rules |

Text opacity scale on cream or paper: body `ink` (100%), secondary `ink/70` to
`ink/80`, meta `ink/55` to `ink/65`. Never go below `ink/55` for readable text.

Dark mode exists only on signed-in dashboard and lesson pages (`.dark` class).
Public pages stay light. Light and Dark are explicit. Match device follows
`prefers-color-scheme` on those signed-in pages only (LIC-220). Tokens flip
through the CSS variables.

## 3. Typography

Two families only. **No Space Mono, no monospace display text.**

- **Display: Fraunces** (`font-display`). Headlines and card titles. Weight 600 (700 on
  compact titles). Tight tracking: about `-0.03em` on large sizes, `-0.02em` on cards.
- **Body: Figtree** (`font-body`). Everything else.

| Role | Size (desktop) | Weight | Notes |
|---|---|---|---|
| Hero H1 | `clamp(2.05rem, 5.2vw, 3.65rem)` (about 58px) | 600 | `leading-[1.1]`, `tracking-[-0.03em]`, `text-balance` |
| Page H1 | 41 to 44px | 600 | Library, mock, Sly pages |
| Section H2 | 34 to 58px | 600 to 700 | One H2 per section |
| Card title H3 | 18 to 21px | 600 to 700 | Fraunces |
| Body | 17px | 400 | `leading-relaxed` (about 1.625) |
| Small / UI | 13 to 14px | 500 to 600 | Buttons, nav |
| Meta / chip | 11 to 12px | 600 to 700 | Chips, captions |
| Eyebrow | 15 to 19px | 700 | Figtree, `text-teal`, `tracking-[0.1em]` to `[0.12em]`, sentence or title case (not all caps) |

Headline accent: one word may be set in `italic text-orange` (e.g. "You learn it when
you *recall* it"). One accent per headline, never more.

## 4. Layout and spacing

- Page wrapper: `.wrap`, max width `1180px`, horizontal padding 20 to 32px.
- Page background: `.site-shell` (cream + 1.25px dot grid every 20px). Don't paint
  other full-bleed backgrounds on top except the dark bands below.
- **Dark bands:** a section can sit on `teal-deep` or `ink` with large rounded top
  corners `clamp(1.75rem, 4.5vw, 3.25rem)` (see `HomeMethodBand`, `.site-footer`).
  Text on them is `paper` / `cream`.
- Section vertical padding: `clamp(2.25rem, 5vw, 3.5rem)` top,
  `clamp(2.5rem, 6vw, 4.5rem)` bottom.
- Grids: 1 column on mobile, 2 to 3 on `lg`. Gap 20 to 24px.
- Mobile first. Tap targets at least 44px (`min-h-11`).

## 5. Radius

| Use | Radius |
|---|---|
| Buttons, inputs, small cards | `rounded-xl` (12px) |
| Cards, panels, surfaces | `rounded-2xl` (16px) |
| Large feature cards, chat input pill | 26px (`rounded-lg` in this config) |
| Chips / tags | 4px to 8px |
| Pills, avatars | `rounded-full` |

## 6. Elevation (shadows)

**Soft and diffuse only.** The house shadow is:

`shadow-[0_1px_2px_rgb(var(--ink-rgb)_/_0.04),0_6px_20px_rgb(var(--ink-rgb)_/_0.06)]`

- Raised / hover: `0 1px 2px ink/0.04, 0 8px 22px ink/0.07`.
- Modals and chat panel: `0 12px 40px ink/0.28` (`conversationSurface`).
- Buttons: no shadow (flat).
- **Forbidden:** hard offset shadows (`7px 7px 0 ink`, `shadow-sticker*`,
  `shadow-[4px_4px_0_...]`), 2px ink borders, rotated cards. These tokens still exist in
  `tailwind.config.ts` for a few legacy components. Don't use them in new work, and
  remove them when you touch those components.

## 7. Borders

Hairlines only: `border border-black/[0.08]` or `border-ink/10` to `border-ink/20`. On
dark bands: `border-paper/10` to `border-paper/20`. Never 2px ink outlines.

## 8. Components: use the shared classes

All live in `src/components/ui/semantic.ts`. Import them. Don't hand-roll new button or
card styles.

**Buttons** (all flat, `rounded-xl`, `min-h-11`, press `active:scale-[0.98]`, gold
focus ring):

| Class | Look | Use |
|---|---|---|
| `marketingActionTeal` / `stampCtaTealFlat` | Teal fill, paper text | Free-mock CTA ("Try the free PMQ mock") |
| `marketingActionPrimary` / `stampCtaPrimary` | `action` fill, paper text | Main paid / signup CTA on marketing pages |
| `marketingActionSecondary` / `stampCtaSecondary` | Cream fill, `ink/20` border | Secondary CTA ("Explore Courses") |
| `productActionPrimary` | `action` fill, 13px bold | Primary action inside the app |
| `productActionSecondary` | Paper fill, `ink/20` border | Secondary action inside the app |
| `formActionPrimary` / `formActionSecondary` | Same, white-based | Auth and form screens |
| `iconAction` | Transparent, 44px square | Icon buttons |

Hero CTAs use sentence case, 13 to 14px, weight 600 (see `HERO_MOCK_CTA` in
`HomeBrandHero.tsx`). **Rule: maximum two CTAs per section, one primary and one
secondary.** The marketing classes still default to 11px uppercase; new work should
follow the hero (sentence case) until the classes are unified.

**Surfaces:**

| Class | Use |
|---|---|
| `productSurfaceOpaque` | Default card: lesson content, quiz cards, pricing cards |
| `productSurface` / `productSurfaceQuiet` | Floating or glass panels over busy backgrounds |
| `quietFormSurface` | Auth and form cards (white) |
| `conversationSurface` | Sly chat panel |
| `glassPanel`, `glassPanelSm` | Rare, decorative only |
| `marketingStampSurface` | **Legacy. Don't use in new work** (hard shadow) |

**Inputs:** `rounded-xl`, height 44px, 1px hairline border, 14px Figtree, 12px
horizontal padding. On dark bands: `bg-paper/[0.08]`, `border-paper/20`.

**Quiz options:** full-width rounded cards with a hairline border; selected state uses
a 1.5px inset orange ring; correct uses `olive`, incorrect uses `rust`, always paired
with an icon or text so colour is never the only signal.

**Chips / tags:** `bg-ink/[0.06]`, `ink/60` text, 11px weight 650, radius 4px.

## 9. Illustration and mascot

- Characters: muted, editorial line art with flat fills from the palette (the animal
  characters on Home). Use them as supporting art, never as the hero of a product
  screen.
- Sly the fox: follow `SLY_CHARACTER_BIBLE.md`. Sly appears in the tutor and coaching
  surfaces, empty states and small moments, not as decoration everywhere.
- No stock photos of people. No fake avatars or faces presented as real learners.

## 10. Motion

- Framer Motion only. Short, purposeful: 150 to 300ms, `--ease-out-quint`.
- Scroll reveal on section headers and card grids (`ScrollReveal`), small stagger.
- Motion happens to objects, never to layout or text position after load.
- Every animation has a `prefers-reduced-motion` fallback with the final state shown
  immediately.
- No scroll-jacking, no GSAP scrub, no confetti on routine actions.

## 11. Accessibility

- WCAG AA contrast. Use `action` (not `orange`) for white or paper text on orange.
- Visible focus: `ring-2 ring-gold ring-offset-2`.
- 44px minimum tap targets.
- One H1 per page; headings in order.

## 12. Checklist before shipping any UI

1. Only Fraunces and Figtree.
2. Only tokens from section 2.
3. Buttons and surfaces come from `semantic.ts`.
4. No hard offset shadows, 2px ink borders, rotations, tickets or stamps.
5. At most two CTAs per section.
6. Checked at 375px and desktop, light mode (and dark mode on app pages).
7. Reduced motion respected.
