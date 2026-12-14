# Handover / Verification Note: `kids-learning-game` ("Little Explorer")

Status: **Complete and verified for age ~5** (opencode takeover 2026-12-14, difficulty
update same day, critical UX review + polish round same day — see `UX-REVIEW.md`).
This file is kept updated as the project's verification record.

## How to open

- Direct: open `kids-learning-game/index.html` in any modern browser (no build step,
  no server needed; classic sequential scripts, `file://`-safe — verified).
- Via repo index: open root `index.html` → "🧒 Little Explorer — Kids Learning Game"
  (Education category, `kids-learning-game: 6280` LOC badge).
- Optional local server: `python3 -m http.server 8123 --bind 127.0.0.1` from repo root,
  then http://127.0.0.1:8123/kids-learning-game/index.html

## Files

- `kids-learning-game/index.html` — shell: home view, game view, Home/Stars/Sound top bar, confetti canvas.
- `kids-learning-game/style.css` — mobile-first 375×667 base → tablet portrait/landscape, 100dvh, safe areas, >=72px targets (>=96px cards), prefers-reduced-motion.
- `kids-learning-game/data.js` — frozen catalogs + shuffled round generators (`GameData`).
- `kids-learning-game/audio.js` — lazy WebAudio `SoundEngine` (context only created/resumed from a tap), synthesized animal voices, parent mute toggle (persisted), guarded `speechSynthesis`.
- `kids-learning-game/visuals.js` — inline SVG art (Bibo mascot, colour splats, counting objects, 8 animals, 6 shapes + dashed puzzle holes, icons). No external assets.
- `kids-learning-game/confetti.js` — pointer-events-none confetti respecting reduced motion.
- `kids-learning-game/script.js` — `KidsLearningApp` controller: home, 8 mini-games with adaptive easing, persisted stars/progress, star ribbon, hint glow after 2 misses (+ mode scaffolds at 3), counting pointer hand, grown-ups corner.
- Root `index.html` / `README.md` — demo registered (card + `projectComplexities` entry; README project list).

## How a non-reading child knows what to do (age ~5, gentle progression)

Progression is driven by completed rounds per game (stars keep flowing; difficulty
rises underneath, never as a gate or punishment).

- **Home:** Bibo chick mascot + bouncing down-arrow over 7 huge picture cards
  (colours blobs, apples 1-2-3, dog+frog, shapes, "Aa", pattern row, odd-one-out).
  Tap any picture.
- **Colours:** prompt shows the target splat (speech: "Tap the red one!"). After the
  first round the colour word also appears under the splat (early-reader support,
  never the only cue). After two rounds, shade rounds ask for an exact light/dark/base
  shade among near shades (e.g. dark blue vs blue), spoken as "Tap the dark blue one!".
  From round five, colour play cycles through shade rounds, **colour sorting** (tap
  the object that goes in the matching colour bucket: "Put the orange one in the
  bucket!") and **colour mixing** (red + blue splats with "= ?": "Red and blue make
  what colour?"). Wrong taps wiggle; after 2 misses the match glows gold.
- **Counting 1–20:** rounds climb a ladder by completions: 1–5, bridge to 10, 6–12,
  11–15, 13–20, then tap-to-count anything in 11–20 (pointer hand, ascending tones
  that keep rising past 5, dots wrap). From round seven, rounds cycle three ways:
  **visual sums** (within 5 → within 10 → teen answers 11–19; the prompt shows the
  two groups with "+ = ?", and in the play stage each group is a tappable box —
  tapping a group counts its objects aloud one by one with a running-total chip,
  counting on across groups, then the child taps the numeral total), tap-count
  teens, and **multiplication as equal groups** ("2 groups of 3. Count them all." —
  2 plates of 2–5 growing to 3 groups and up to 5 groups of 5, each plate tappable
  to count aloud, then tap the numeral total). Numeral matching beyond 10 is
  integral to sums/multiplication choices.
- **Animals / Shapes:** unchanged from the 4-year-old scaffold (sound clues, friend
  badges, fly-the-shape-into-the-hole).
- **Letters (new):** big letter + its picture ("G is for grapes") → tap the matching
  picture card. Later rounds drop the picture cue (letter only, spoken clue), and
  from round five alternate with big-to-little matching (prompt "C" → tap "c").
- **Patterns (new):** prompt row shows colours/shapes repeating (ABAB → AAB → ABC
  as rounds complete) ending in a dashed "?" box; speech reads the sequence.
  Tap the card that comes next.
- **Odd One Out (new):** prompt shows three alike + "?"; tap the different card.
  Categories rotate: colours, shapes, animals, and big-vs-little size.
- **Calendar (new):** week order is Monday→Sunday everywhere. First round is a big
  tappable week strip (picture + MON..SUN + full name per cell): tap each day to hear
  its name spoken, watch its order badge and the prompt dots fill (x/7). Then rounds
  cycle: what-comes-next day (mini week strip with one dashed "?" day, spoken sequence),
  tap-all-12-months strip (seasonal picture per month: snowman, blossom, sun, waves,
  leaf, acorn...; spoken name + month counter to 12), which-month-is-missing (mini year
  strip with a gap, spoken names with a "hmm" pause), today/yesterday/tomorrow using
  the real `Date` (← yesterday, ★-highlighted today, → tomorrow "?"; spoken "Today is
  Monday! Tap tomorrow!"), and seasons grouping ("Tap a winter month!" with a big
  seasonal picture, tap the in-season month card). Day/month cells are 84×96px on
  phones and 104×116px on tablets; choice cards are three huge picture+abbreviation
  cards. Speech carries the names; pictures/positions carry the order.
- Everywhere: tap the prompt card / mascot to repeat the clue; big Home button returns
  home; Sound button (parent control) mutes/unmutes all audio+speech. No timers,
  scores, buzzers, or fail states anywhere. Memory pairs were not added (noted as
  optional in the brief; the four prioritised modes were).

## Verification (headless Chrome 158 via CDP, Node script, served over http + file://)

Screenshots: `/private/var/folders/_f/4p1d8qvn4ll210p10ftlgnhw0000gn/T/opencode/kids-screens/`
(01 mobile home, 02 colours, 03 colours-after-2-wrong/hint-glow, 04 counting, 05 counting-5,
06 counting done, 07 animals, 08 shapes, 09–11 tablet portrait 820×1180, 12–14 tablet
landscape 1180×820, 15–16 mobile landscape 667×375 bonus, 17 reduced-motion shapes).

Viewports tested: 375×667, 820×1180, 1180×820, plus bonus 667×375.

Results (final run):
- Load: app boots on home, 4 cards, `scrollWidth == innerWidth` at every viewport (no h-scroll).
- Touch targets: home sound button 72×72 (mobile) / 82×82 (tablet), home cards
  170×227 (mobile) → 376×453 (tablet portrait); choice cards 201×127 even in short
  mobile landscape; counting items 98×98 (mobile) / 152×152 (tablet). All >= 72px.
- Audio: `AudioContext` is null before first tap; after first trusted tap it is
  `running`. Zero console errors / uncaught exceptions in the final run. (3 Chrome
  autoplay *warnings* remain, all triggered by synthetic programmatic `.click()` calls
  in the test harness on fresh loads — the real tap path is a user gesture.)
- Playthroughs completed: colours (wrong×2 → hint glow on target, correct, and
  5 rapid correct taps awarded exactly 1 star/one advance), counting (background tap +
  already-counted tap safe; counted 1→5 with lockout and advance), animals (wrong tap
  plays that animal's sound and re-clues; correct reveals friend badge + advances),
  shapes (wrong safe; correct shows flying shape, hole fills, advances). Home button
  returned home from every game mid-round and during the celebration transition.
- Sound toggle: mutes (aria-pressed, label, localStorage), unmutes and re-speaks prompt.
- Speech: `speechSynthesis.speak()` returns true with no error when available;
  with `speechSynthesis` removed it returns false, throws nothing, and rounds still start.
- Reduced motion: emulation confirmed animations collapse to ~0ms, confetti is static,
  and the shapes round completes instantly without the flying clone.
- `file://` load: app boots, home cards render (verified separately from http).

## Fixes made during takeover verification

1. **Mobile counting-5 prompt overflow (real bug):** at 375px the 5-dot strip + big
   number beside the mascot overflowed and was clipped (meadow measured 376px wide).
   Shrunk base dots (27px, tighter gap, smaller big-number), restored larger sizes at
   >=720px, and added `minmax(0,1fr)`/`min-width:0` guards on the game grid/prompt/play
   stage. Re-measured: meadow 351px, all 5 items uniform 98×98 inside the viewport.
2. **Favicon 404 console error:** added an inline SVG emoji favicon to `index.html`.
   Final run: zero network/console errors.
3. **AudioContext auto-create outside a gesture:** `_ensureReady()` no longer creates a
   context on its own — scheduled sounds before the first tap are silently skipped;
   resume attempts are deduped via a pending-promise guard. Autoplay warnings dropped
   from 22 to 3 (synthetic-click harness only).
4. **Short-landscape targets < 72px:** top bar, Home/Sound buttons, and mascot raised
   from 58–64px to a 72px minimum in the max-height:500px landscape media query.
5. Registered the demo in root `index.html` (card + complexity 3298) and `README.md`.

## Age-5 verification (second CDP run, same harness)

Screenshots: `/private/var/folders/_f/4p1d8qvn4ll210p10ftlgnhw0000gn/T/opencode/kids-screens2/`
(01 mobile home 7 cards, 02 colours shade+word, 03 counting-10, 04 visual sum,
05 letters picture cue, 06 letters big→little, 07 patterns, 08 odd-one-out size,
09 tablet portrait home, 10 tablet portrait letters, 11 tablet landscape home,
12 landscape patterns, 13 landscape counting-10, 14 landscape sum,
15 mobile landscape home).

- Home at all sizes: 7 cards, last card spans the spare slot; min target 72px
  (mobile) / 82px (tablet); no horizontal overflow anywhere.
- Counting progression chain verified end-to-end in one session: 1–5 → 6–10 →
  forced 10 completed (dots wrap, items uniform) → next round automatically a
  visual sum (a+b=total checked, 3 numeral choices, wrong tap safe, correct
  advances back to tap-count).
- Letters: picture-cue round, letter-only round, and big→little case round each
  played wrong+correct. Patterns: ABAB and ABC rounds played. Odd-one-out: all
  four categories seen (colours/shapes/animals/size), wrong+correct played.
  Colours shade round: exact-shade target chosen among same-hue other shade +
  other colours in the same shade; word prompt shown.
- Home button returned home from every new game; original four games re-played
  as regression (colours, animals, shapes, counting) with no errors.
- Fixes from this round's screenshots: sums get the full prompt width on phones
  (mascot steps aside; prompt card still repeats the clue), sum/pattern thumbnail
  SVGs are now specificity-proof against the tablet-landscape 132px prompt rule
  (ducks previously spilled outside the card at 1180×820), last home card spans
  the empty grid slot, Letters home art simplified to "A b c".
- Final run: zero console errors, zero exceptions, zero log errors. `file://`
  load verified again (7 cards).

## Owner round 3 verification (counting to 20, group maths, landscape must-check)

Screenshots: `/private/var/folders/_f/4p1d8qvn4ll210p10ftlgnhw0000gn/T/opencode/kids-screens3/`
(01 mobile teen counting 19, 02 sum within-5 groups, 03 teen sum, 04 mult 2 groups,
05 mult 4 groups, 06 colour sort, 07 colour mix, 08 tablet portrait counting-20,
09 tablet portrait mult, 10–18 tablet landscape 1180×820 harder modes,
19–23 tablet landscape 1024×768 counting-20/sum/mult/sort/mix).

- Landscape must-checks at **1180×820 and 1024×768**: every harder mode screenshot
  inspected; zero horizontal overflow (`scrollWidth == innerWidth`), no clipped
  prompt/choice/group/meadow elements (rects all inside the viewport), and minimum
  touch target 82px (tablet) / 72px (mobile) at both sizes, including short landscape.
- Counting ladder played end-to-end: teen tap-count (19) completed on mobile phone,
  progression then auto-advanced into a within-5 sum; 20-count verified on tablet
  portrait + both landscapes. Teen sums (11–19) and multiplication (equal groups
  verified programmatically, up to 5 groups) played with the tappable group-count
  flow: each group counts aloud with running-total chips (e.g. 3→6→9→12→15),
  numeral row pulses when all groups are counted, wrong numeral tap is gentle,
  correct numeral advances and grows the multiplication level.
- Colours: sort round (bucket + matching-colour object among distractors) and mix
  round (red+blue→purple etc.) played; shade rounds still verified.
- Bug found & fixed this round: at 375px, teen meadows wrapped 3-per-row (72px items
  + 12px gaps exceeded meadow content width) and the last row overflowed the
  viewport. Teen meadows now use 74px/72px items with 7px gaps and tighter padding
  (4-per-row, all rows inside the viewport at 375×667, re-verified with zero clipped
  elements). Pop tones now keep rising past 5 (semitone per count) for teen counting.
- Final run across mobile + tablet portrait + both landscapes: zero console errors,
  zero exceptions, zero log errors. `file://` load verified (7 home cards).

## Calendar round verification

Screenshots: `/private/var/folders/_f/4p1d8qvn4ll210p10ftlgnhw0000gn/T/opencode/kids-screens4/`
(01 mobile home 8 cards, 02 tap-days mid-round, 03 days-next, 04 tap-months mid-round,
05 months-next, 06 today/tomorrow, 07 seasons, 08 tablet portrait months,
09 tablet portrait days-next, 10–14 tablet landscape 1180×820 calendar modes,
15–18 tablet landscape 1024×768 calendar modes).

- All six calendar round kinds played through on mobile: tap-days (re-tap guard
  verified — re-tapping a tapped day nudges, never double-counts), days-next,
  tap-months (12/12, counter fills), months-next (missing month), today→tomorrow
  (asserted against the real `Date`: prompt target was the actual next weekday),
  seasons (target month's season matched the prompt season). Wrong taps gentle,
  correct answers advance the calendar cycle; colours regression and Home return pass.
- Viewports 375×667 / 820×1180 / 1180×820 / 1024×768: zero horizontal overflow,
  zero clipped prompt/cell/choice elements, minimum touch target 72px (phone) /
  82px (tablet) in every mode including short landscape. Home is now 8 cards
  (2×4 portrait, 4×2 landscape) with no card shrinking below target size.
- Bugs found & fixed from screenshots: calendar choice rows initially squeezed/
  overlapped (flex-basis from the sum numeral row) — now explicit width/height;
  landscape prompt mini-strips initially rendered at 132px (landscape prompt rule)
  — thumbnails are now specificity-proof (`.prompt-visual .week-mini svg` etc.).
- Final run: zero console errors/exceptions/log errors; `file://` load verified (8 cards).

## UX review round (2026-12-14, critical review + polish)

Full ranked review: `UX-REVIEW.md` (workspace root). Before screenshots:
`…/T/opencode/kids-ux-before/`; after: `…/T/opencode/kids-ux-after/`
(01 home badges, 03 shade dots, 04 letters `Dd`, 05 teen-20 settled,
06 teen sum, 07 grown-ups panel, 09/10 calendar landscape, 11 days 1024,
12 sum 1024, 13 sum 667×375). Implemented (top of the ranked list):

- **Adaptive easing (C1):** a round finished with ≥3 misses (choice
  games) or ≥4 counting mistaps flags the next round in that game to an
  easier variant once (plain colours, tap-count 1–5, picture-cue
  letters, ABAB patterns, tap-days calendar). A third miss escalates
  the hint per mode (pulse next sum group / pattern "?" / calendar "?"
  / prompt picture). Repeated same-card misses within 900 ms no longer
  restart the spoken clue (wiggle only).
- **Silent-mode letter prompts (C2):** "starts with" rounds now always
  show the letter's picture in the prompt; big→little case rounds show
  the `Ll` pair together. The speech-only letter-only step was removed
  deliberately (it broke sound-off play).
- **Teen counting targets (C3):** pop-in stagger scales with count
  (120 ms ≤10, 30 ms >10 — all 20 items visible by ~650 ms, verified
  72px at 1200 ms); count items are `flex: 0 0 auto`.
- **Persistent progress (C4):** `kids_game_progress_v1` stores total
  stars, per-game stars and per-game completions (difficulty ladder
  survives reloads); home cards show a `★ N` badge; the ribbon counts
  toward the next five from the persisted total.
- **Sum legibility (M1/M8):** prompt thumbnails 30px (dense 20px when
  the total exceeds 10; teen prompts wrap group-coherently), group
  objects 32px phone / 42px tablet, first uncounted group pulses from
  round start and after a wrong numeral (numerals never gated).
  Duplicate numeral captions removed.
- **Calendar landscape (M2):** days are a single nowrap row in the
  landscape prompt column; months are a deliberate 6×2 grid
  (Jan–Jun / Jul–Dec) at 1180×820, 1024×768 and short landscape.
- **Gentler progression (M3):** counting ladder 3–8 / 6–10 / 8–14 /
  11–17; sum tier sticks at teen; top multiplication tier sizes 3–5.
- **Colour mix (M4):** ingredient colours excluded from choices
  (silent elimination works). **Shades (M5):** variant-aware card
  backgrounds + dot patterns on light/dark splats (prompt and choices
  identical).
- **Grown-ups corner (M6):** translucent press-and-hold (900 ms)
  "Grown-ups" pill (72px, bottom-right) opens a panel with separate
  Sound and Talking toggles (`kids_game_speech` persisted; talking off
  keeps sounds) and a two-tap progress reset. A child's tap on the
  pill does nothing (verified programmatically).
- **Celebration variety (m2):** 12 praise phrases with no immediate
  repeat; 3 rotating celebration melodies.

Verification (final run, same CDP harness): viewports 375×667,
820×1180, 1180×820, 1024×768, 667×375 — zero console errors,
exceptions or log errors; minimum visible target 72px in every mode
checked (incl. parents pill/panel); no horizontal overflow; changed
modes played wrong+correct (shade dots/bg, mix exclusions sampled
over all 3 mixes, letters picture/Ll/caption, teen stagger timing,
dense teen sum + group pulse, calendar row counts 1 / 2, adaptive
ease colours+counting, persistence across reload, parents tap-vs-hold,
speech toggle, reset, mute + speech-absent playthrough, reduced-motion
static rings, `file://` load with 8 cards + parents button).

Deferred deliberately: new modes (out of scope); colour-mix animation
(the ingredient-exclusion fix captures the silent-play value cheaply);
pattern novel-item distractor retained (standard); font change for
glyph confusability (no-dependency rule; mitigated by the `Ll`
exemplar); per-child levelling beyond the struggle flag.

Remaining limitations new this round: the Grown-ups pill sits over the
bottom-right corner of the lowest play card on phones — translucent
and compact (78×72), play art unaffected, but a corner numeral glyph
can be partly covered (taps still land; a parent can still use it);
teen-sum prompts wrap group-coherently onto two lines at 375px
(dense 20px thumbs); all previous headless-only limits still apply
(no real child/tablet/TTS voice).

## Old Safari / iPad compatibility audit (2026-12-14)

Owner report: renders poorly in an old Safari iPad browser. Audit of every CSS/JS
feature actually used in `kids-learning-game/*` (thresholds from caniuse/MDN/WebKit
blog unless marked estimate). Answer: expected on old WebKit, and mostly solvable
without rearchitecting — except flex-`gap` fidelity below iOS 14.5 (see below).

Minimum realistic versions:

- **As designed: iOS Safari 14.5+** (flex `gap` + `inset`); fully, including
  dynamic viewport units and `:focus-visible`: **15.4+**.
- Playable but cramped: iOS 12–14.4 (grid `gap` works from Safari 12, flex `gap`
  silently ignored → items touch; borders/padding keep cards distinct and tappable).
- Playable, edge-clipped: iOS 10.3–11.x (CSS Grid exists from iOS 10.3 but buggy;
  `gap` shorthand in grid missing until 12 → grid cards touch).
- Not supported: iOS ≤9 (no CSS Grid; `class`/`let`/`const` only partial in
  Safari 9 — a transpiled ES5 rewrite would be needed, deliberately not done).

Culprits found and classified:

- (a) Parse-fatal: the only 3 arrow functions in the codebase (`script.js`,
  shapes fly-drop + animals miss timer) — Safari <10 rejects them and kills
  `script.js` outright. **Fixed** (converted to `function` + `self`); no other
  post-ES6 syntax exists (no `?.`, `??`, logical assignment, `.at()`,
  `replaceAll`, spread, template literals, `async`, class fields — all zero).
  Remaining floor is ES6 classes/`let`/`const` (Safari 9 partial / 10 reliable).
- (b) Layout: `gap` on flex containers (52 `gap` declarations total, ~42 flex)
  needs iOS 14.5; `inset: 0` (2 sites) needs 14.5; `max()`/`env()` safe-area
  padding (12 sites) needs ~11.1/11.2 (iOS 11.0–11.1 was `constant()`-only).
  **Fixed cheaply:** plain `padding`/`right`/`bottom`/`width` fallback lines
  before each `max()`/`env()`/`min()` declaration, and `top/right/bottom/left: 0`
  before each `inset: 0` (same pattern as the pre-existing `100vh`→`100dvh`).
  **Flex-gap deliberately not margin-hacked:** ~42 flex sites, many wrapped
  rows where margins break wrapping/centering (e.g. teen counting at 375px),
  and old Safari cannot be feature-detected with `@supports` for flex-gap
  (WebKit blog, Safari 14.1 release). Perfect fidelity <14.5 needs a JS-detect
  + margin tier for non-wrapping containers — possible later, not a rewrite,
  but not clean enough to bolt on blind. Simulated gap-loss screenshots show
  touching-but-playable, no collapse/overflow.
- (b/c) `100vh` (pre-15.4): fallback line already existed; bottom slice can
  sit under the iOS toolbar until it hides (no safe CSS-only fix; JS viewport
  sizing would be a bigger change).
- (c) Degraded: `:focus-visible` (15.4+, cosmetic only, touch game);
  Pointer Events hold for the Grown-ups pill (13+) — **fixed** with
  `touchstart`/`touchend` fallback; `overscroll-behavior` (~16, estimate),
  `touch-action` partial in old Safari (estimate ~13); iOS font inflation —
  `-webkit-text-size-adjust: 100%` **added** (iPad historically defaulted to
  none, so cheap insurance rather than a proven iPad culprit today).
- (d) Fine already: all 9 `localStorage` accesses are try/catch-guarded
  (verified by simulating a throwing `localStorage` getter — init, mute/speech
  prefs and progress load/save all survive); `webkitAudioContext` fallback,
  gesture-only unlock and guarded `resume()` were already in `audio.js`;
  `speechSynthesis` is fully guarded (empty voice list falls back to the
  default voice; known iOS cancel-then-speak drops remain possible on-device
  but untestable here); `Element.closest` (iOS 9+), `.remove()` (7+),
  `Array.find` (8+, est.), custom properties (10+ full), `Object.freeze`;
  game art is inline SVG — no emoji/ZWJ dependence (only the 🐥 favicon and
  ★/⚙ text glyphs; the 🧒 in the root index card needs iOS 11.1+, listing only).
  No `:has()`, container queries, `backdrop-filter`, `sticky`, scroll-snap,
  CSS `clamp()`, `aspect-ratio` property, or logical properties are used.

Fixes made (39 insertions / 13 deletions, `style.css` +19, `script.js` net +7):
fallbacks above, arrows→functions, touch hold fallback. Modern rendering
unchanged (fallback lines are overridden where the modern feature works).

Verification: headless Chrome 158.0.8127.109 (CDP harness in
`T/opencode/kids-safari-test/`, shots-before/ + shots-after/): zero console errors,
exceptions or log errors; all 8 modes played (incl. shapes fly-drop and
animals wrong-tap paths covering the converted arrows); parents pill short-tap
inert, pointer-hold and synthetic touch-hold both open (touch failed before
the fix); viewports 375×667 / 820×1180 / 1180×820 / 1024×768 — min target 72px,
no overflow/clipping; `file://` load OK. **Engines NOT tested:** no old Safari
exists on this Mac (macOS Safari is 26.5.2, a modern engine and not evidence
about an old iPad); a Playwright WebKit 18.2 download (modern WebKit, not old
Safari) was attempted in temp only. Flex-gap-loss screenshots are a labelled
simulation (gap zeroed on flex containers in Chrome), not a real old engine:
`T/opencode/kids-safari-test/shots-after/04-sim-noflexgap-home-375x667.png`
(plus counting/colours sim shots 05–06 there, and the pre-fix set in
`shots-before/`).

Sibling note (read-only spot-check, `kids-physics-logic`): same flex-gap issue,
plus worse on old Safari — `100dvh` with *no* `vh` fallback, `aspect-ratio`
(15+), CSS `clamp()` ×26, `async`/`await` (parse floor ~iOS 11), pointerdown-only
audio unlock (silent on touch <13), and heavy newer emoji (e.g. 🪨 needs
iOS 14.2+) that will tofu on old fonts. It has no `localStorage` (one less
risk) and does have the `webkitAudioContext` fallback.

## Known limitations

- No real-device (tablet/phone) test — verification is headless Chrome/CDP emulation only.
- `speechSynthesis` voices are device/OS-dependent; in headless Chrome the voice list
  starts empty and populates asynchronously — speech is a progressive enhancement and
  the game is fully playable silently (pictures + WebAudio sounds carry every clue).
- Some animal "friend" badges reuse a generic star SVG (pond/clover/lily/cloud/mud);
  dog→bone, cat→yarn, lion→crown are bespoke.
- In very short landscape the prompt mascot/pulse can momentarily overlap the prompt
  card's top edge by a few px (animation only; nothing is covered or untappable).
- Synthesis animal voices are playful oscillator approximations, not recordings.
- Visual-sum prompt thumbnails are 30px (20px dense variant for totals over 10)
  so groups fit the phone prompt card; a teen sum prompt may wrap
  group-coherently onto two lines at 375px. The tappable play-stage groups
  (32px objects) carry the counting.
- fixed in the UX-review round: the landscape calendar mini week strip no
  longer wraps accidentally — days are one nowrap row and months a 6×2 grid
  (see the UX review section above).
- In sums/multiplication the child taps a whole group box and hears it counted
  aloud object-by-object (220ms each, chips show the running total) rather than
  tapping every object individually; the numeral choices are always tappable, so
  counting first is invited (pulse + spoken prompt) but never gated. Lowercase letter cards use a rounded font where some lowercase
  glyphs (c, u, l) look close to uppercase at a glance; case-round prompts
  show the `Ll` pair together to anchor the match. The translucent
  Grown-ups pill overlays the bottom-right corner of the lowest play card
  on phones (play art unaffected).
