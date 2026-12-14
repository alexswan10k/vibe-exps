# Handover / Verification Note: `kids-learning-game` ("Little Explorer")

Status: **Complete and verified for age ~5** (opencode takeover 2026-12-14, difficulty
update same day). This file is kept updated as the project's verification record.

## How to open

- Direct: open `kids-learning-game/index.html` in any modern browser (no build step,
  no server needed; classic sequential scripts, `file://`-safe — verified).
- Via repo index: open root `index.html` → "🧒 Little Explorer — Kids Learning Game"
  (Education category, `kids-learning-game: 5681` LOC badge).
- Optional local server: `python3 -m http.server 8123 --bind 127.0.0.1` from repo root,
  then http://127.0.0.1:8123/kids-learning-game/index.html

## Files

- `kids-learning-game/index.html` — shell: home view, game view, Home/Stars/Sound top bar, confetti canvas.
- `kids-learning-game/style.css` — mobile-first 375×667 base → tablet portrait/landscape, 100dvh, safe areas, >=72px targets (>=96px cards), prefers-reduced-motion.
- `kids-learning-game/data.js` — frozen catalogs + shuffled round generators (`GameData`).
- `kids-learning-game/audio.js` — lazy WebAudio `SoundEngine` (context only created/resumed from a tap), synthesized animal voices, parent mute toggle (persisted), guarded `speechSynthesis`.
- `kids-learning-game/visuals.js` — inline SVG art (Bibo mascot, colour splats, counting objects, 8 animals, 6 shapes + dashed puzzle holes, icons). No external assets.
- `kids-learning-game/confetti.js` — pointer-events-none confetti respecting reduced motion.
- `kids-learning-game/script.js` — `KidsLearningApp` controller: home, 4 mini-games, star ribbon, hint glow after 2 misses, counting pointer hand.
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
- Visual-sum groups use small (26–40px) thumbnails so a sum up to 10 fits the phone
  prompt card; the spoken question and the "4 + 3 = ?" parent caption carry the
  exact groups.
- In the narrow tablet-landscape prompt column the mini week strip wraps (Sunday
  drops to a second row); order remains left-to-right/top-to-bottom and the spoken
  sequence carries the missing-day question.
- In sums/multiplication the child taps a whole group box and hears it counted
  aloud object-by-object (220ms each, chips show the running total) rather than
  tapping every object individually; the numeral choices are always tappable, so
  counting first is invited (pulse + spoken prompt) but never gated. Lowercase letter cards use a rounded font where some lowercase
  glyphs (c, u) look close to uppercase at a glance.
