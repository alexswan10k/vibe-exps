# UX Review: Little Explorer (`kids-learning-game`) — for a 4–5 year old on a tablet

Date: 2026-12-14. Branch `alexswan10k/kids-learning-game` @ `a19c1f0` (pre-fix state).
Method: headless Chrome 158 via CDP, served over http, at 375×667, 820×1180,
1180×820, 1024×768 (+ 667×375 short landscape). Every mode played through
wrong-tap and correct paths; silent play simulated (muted + `speechSynthesis`
absent); target sizes, overflow and layout measured programmatically.
Screenshots: `…/T/opencode/kids-ux-before/` (01 home 375, 02 colours shade,
02b sort, 02c mix, 03 sum 375, 04/04b teen-20, 05 letters case, 06 patterns,
07 calendar days-next, 07b/07c tap-months, 08–09 tablet portrait, 10 home
1180×820, 11 calendar months landscape, 12 multiplication landscape,
13 colours landscape, 14 home 1024×768, 15 sum 1024, 16 calendar 1024×768,
17 letters 1024, 18 sum 667×375).

Real user held in mind throughout: age 4–5, tablet (often landscape),
possibly sound off, possibly no/poor TTS voice, no reading. Principles
checked against: no reading required, ≥72px targets, picture/audio cues,
gentle feedback, no timers/fail/score pressure.

**Not tested / headless limits:** no real child, no real tablet touch
(CDP mouse/touch emulation only), no real TTS voice (headless reports 0
voices; `speak()` returns true but nothing is audible to judge), no
VoiceOver/TalkBack pass, no colour-vision-deficiency simulation (shade
findings are from measured hex values), no palm-grip/accidental-touch
observation, celebration/sound fatigue inferred from code paths and
repetition counts rather than listened to over a real 10-minute session.

---

## Critical

### C1. Nothing adapts when a child is stuck — difficulty only ever rises
- **Modes:** all. **Evidence:** `completedByGame` is monotonic; a probe of
  4 wrong taps in Colours showed hint glow at miss 2 and *identical*
  behaviour at misses 3–4, and the next round is the same difficulty
  regardless. A child who cannot do shade rounds or teen sums loops on
  them forever; a child coasting gets no extra stretch either.
- **Fix:** track per-game struggle. A round finished with ≥3 misses flags
  the *next* round in that game to be an easier variant (plain colours
  instead of shades, small tap-count instead of teen sums/multiplication,
  picture-cue letters, ABAB patterns, tap-along calendar). Separately, a
  third miss in a round escalates the hint (see M7/C2 scaffolds) instead
  of repeating miss-2 behaviour.

### C2. Two letter round kinds are unsolvable with speech off/absent
- **Modes:** Letters (letter-only picture rounds from round 3; big→little
  case rounds from round 5). **Evidence:** silent probe — prompt shows
  just "Gg", no picture; case prompt shows "L", choices `b l f a`
  (screenshot 05). With no voice the child must (a) know initial sounds
  with no picture anchor, or (b) know the upper→lowercase convention,
  which is not visual similarity. Rounded-font lowercase `l` is a plain
  bar, compounding it.
- **Fix:** keep the letter's picture in the prompt for "starts with"
  rounds (difficulty stays in the choices); show the `Ll` pair together
  in case rounds so the target glyph is visually anchored. Trade-off
  accepted: the speech-only "letter-only" step is removed because it
  breaks the no-speech principle.

### C3. Teen counting targets are ~32px for the first seconds
- **Mode:** Counting 11–20 on phones. **Evidence:** items pop in at
  140 ms × index scaled from 0.45 — a 20-count needs 2.8 s before the
  last duck is full-size; measured 32×32 mid-stagger vs 72×72 settled
  (steady state at 375×667 verified: all 72px, 5 rows, fits). A toddler
  taps what they see *now*.
- **Fix:** scale stagger by count (≈45 ms/item above 10, so 20 items
  land in <1 s) and pin items with `flex: 0 0 auto` so they can never
  compress.

### C4. Stars mean nothing and nothing persists across reloads
- **Modes:** all (top ribbon + progression). **Evidence:** probe —
  after earning a star, `localStorage` still holds only
  `kids_game_muted`. Stars cycle mod-5 in-session with no total, no
  per-game record, and the whole difficulty ladder (`completedByGame`)
  resets on reload. A returning child starts again at counting 1–5.
- **Fix:** persist total stars + per-game completions in localStorage;
  show a `★ N` badge on each home card; ribbon shows progress toward
  the next five from the persisted total. Parent reset lives in the
  grown-ups corner (M6).

## Major

### M1. Sum/multiplication prompts are tiny and wrap apart on phones
- **Modes:** Counting sums/multiplication at 375px. **Evidence:** prompt
  thumbnails measure 27px (group objects 28px) (screenshot 03); a teen
  sum (up to 19 objects) cannot fit one row at 375px and wraps across
  lines, stranding `+`/`=`/`?`. The mascot (repeat-clue) is hidden in
  these rounds, leaving only a 28px speaker icon.
- **Fix:** larger thumbnails (30px phone / 40px tablet), a dense variant
  when the total exceeds 10, larger group objects, and a pulsing
  "next group" invitation from the first second (M8).

### M2. Calendar mini-strips wrap accidentally in landscape
- **Modes:** Calendar days-next / months-next at 1180×820 and 1024×768.
  **Evidence:** measured rows — days 5+2 at 1024 (prompt column 367px),
  months 7+5 at 1180 (screenshots 11, 16). The "?" no longer sits where
  left-to-right scanning expects; order must be reconstructed from the
  wrap. (Known issue from HANDOVER, re-confirmed still present.)
- **Fix:** days become a single nowrap row (smaller minis in landscape);
  months become a deliberate 6×2 grid (Jan–Jun / Jul–Dec) instead of an
  accidental 7+5.

### M3. Difficulty steps jump, cycle backwards, and regress
- **Modes:** Counting ladder, sums, multiplication. **Evidence:**
  ladder probe — round 3 already offers up to 10, round 4 up to 12
  (from a ≤5 start); sum tier cycles five→ten→teen→*five again*;
  multiplication level 6 can roll 3×2=6 after level 4 rolled 3×4=12.
- **Fix:** gentler ladder ranges (3–8, 6–10, 8–14, 11–17); sum tier
  sticks at teen once reached; top multiplication tier sizes 3–5.

### M4. Colour-mix distractors include the two ingredient colours
- **Mode:** Colours mixing rounds. **Evidence:** probe — prompt
  red+yellow, choices `[yellow, blue, green, orange]`. Silently, the
  child must recall a learned mix fact; tapping an ingredient (the
  natural error) is invited. Speech ("Red and yellow make what
  colour?") carries it, pictures don't.
- **Fix:** exclude both ingredients from the choices. The silent
  strategy "pick the colour that isn't shown" then works, and with
  speech it's still a genuine mix question among three new colours.

### M5. Shade discrimination is colour-alone; same-hue cards share a background
- **Mode:** Colours shade rounds. **Evidence:** probe — `green-base`
  and `green-light` cards both have bg `#DCFCE7`; only the splat fill
  differs (`#22C55E` vs lightened). Screenshot 02 is distinguishable
  for typical vision in good light, but fails colour-vision deficiency
  and glare with no secondary cue.
- **Fix:** variant-aware card backgrounds (light→toward white,
  dark→toward base) plus a dot pattern on light/dark splats (white
  dots on light, dark dots on dark), applied identically in prompt
  and choices so matching still works.

### M6. Parent controls are child-sized, child-reachable, and all-or-nothing
- **Evidence:** Sound is a 72×72 top-right button beside Home — a
  toddler *will* tap it and silently mute mid-game (it's the same
  size/prominence class as Home). Mute kills WebAudio *and* speech
  together: a parent with an annoying/poor TTS voice cannot turn
  talking off while keeping sounds. No progress reset exists.
- **Fix:** keep the quick Sound button for fast muting, but add a
  low-salience "Grown-ups" pill (bottom corner, press-and-hold 900 ms
  to open — a child's tap does nothing) containing separate Sound and
  Talking toggles plus a two-tap progress reset. Panel buttons stay
  ≥72px.

### M7. Wrong-tap feedback repeats identically and can stutter
- **Modes:** all choice games. **Evidence:** code path — every miss
  plays the gentle tone and restarts the full spoken prompt
  (`speechSynthesis.cancel()` + speak); rapid wrong taps produce a
  stuttering loop. Beyond miss 2 (glow) there is no escalation
  (probe: misses 3–4 identical).
- **Fix:** debounce repeated speech for the same card (<900 ms →
  wiggle/sound only); third miss triggers a mode-specific scaffold
  (pulse the next sum group, re-pulse the pattern "?", pulse the
  calendar "?", pulse the colour prompt).

### M8. Sums/multiplication can be "solved" by guessing a numeral
- **Mode:** Counting sums/multiplication. **Evidence:** probe —
  tapping the correct numeral before touching either group completes
  the round (groups still `idle`). By design numerals are never
  gated, but nothing invites counting first until after all groups
  are done. Among 3 choices that's a 33% guess loop.
- **Fix:** without gating: pulse the first uncounted group from round
  start, move the pulse as groups complete, and pulse groups again
  after a wrong numeral.

## Minor

- **m1 Duplicate captions.** Numeral cards show a huge "6" with a tiny
  "6" caption beneath; letter-case cards repeat the glyph small.
  Pure clutter — removed for those card kinds.
- **m2 Celebration repetition.** Only 5 praise phrases (sampled
  13–28% each over 100 draws) and one melody. In 10 minutes a child
  sees 30+ celebrations. Expanded to 12 no-immediate-repeat phrases
  and 3 rotating melodies.
- **m3 Glyph confusability.** Rounded lowercase `l` ≈ bar/`1`, `c`/`u`
  close to uppercase (screenshot 05). Mitigated by the `Ll` exemplar
  (C2); a font change is out of scope (no-dependency rule).
- **m4 Patterns:** the 4th choice is an item never in the sequence,
  which can read as "the different one" (odd-one-out logic) to a
  4-year-old. Kept as a standard distractor; noted.
- **m5 Teen count dots** wrap 10+10 at 375px and eat prompt height.
  Works; only the stagger fix (C3) touches this area.
- **m6 Landscape sum/multiplication** wastes the middle of the play
  column (groups pinned top, numerals bottom, empty middle;
  screenshots 12/15) and group objects are small inside oversized
  boxes. Partly fixed by larger tablet group objects.
- **m7 Odd-one-out (size):** three cards share `data-id="star-big"`;
  harmless (aria labels identical), left as-is.
- **Home screen:** genuinely good at all sizes — mascot + bouncing
  arrow + huge picture cards; first-10-seconds comprehension on home
  needs no speech. Landscape home (1180×820, screenshot 10) is the
  strongest screen in the app. No change beyond star badges (C4).

## What already works (verified, keep)
- All settled-state targets ≥72px at every tested viewport incl.
  667×375 short landscape; zero horizontal overflow; zero console
  errors in the baseline run.
- Animals silent = identical-picture matching; Shapes silent =
  dashed-hole matching; Colours plain/sort silent = colour matching;
  Calendar tap-rounds silent = tap everything. These carry the
  "sound off" case well.
- Rapid-tap lockout (5 taps = 1 star), Home during celebration,
  background-tap safety in counting, reduced-motion handling.
