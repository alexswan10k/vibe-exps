# Words & Stories — handover

A words, stories and feelings playground for a 5-year-old who cannot read yet,
in the same family as Little Explorer (`kids-learning-game/`) and Pip's Play
Park (`kids-physics-logic/`). Plain static HTML/CSS/JS, no build step, no
dependencies, no external assets. Open `index.html` from `file://`.

## Files

- `index.html` — home (4 huge picture cards + Trace-a-Letter strip) and the
  five activity screens; big Home + "hear it again" in the top bar.
- `style.css` — all layout; every play target ≥72px, portrait/landscape,
  safe-area aware, `100vh` before `100dvh`, `-webkit-text-size-adjust`,
  `prefers-reduced-motion` calm mode.
- `data.js` — rhyme rounds, CVC words, story sets, feeling scenarios,
  trace-letter stroke polylines.
- `script.js` — WebAudio synth (created only after the first tap), guarded
  `speechSynthesis` (silent fallback), press-and-hold Grown-ups panel
  (sound / talking toggles persisted via guarded `localStorage`), confetti.

## How a non-reader knows what to do

Every prompt picture **and its question words** are tappable to hear the
clue again: the tap reads the prompt element's *current* `textContent`
through the guarded `speak()` helper (so the Talking toggle, cancel-on-new-
speech and the silent speech-absent fallback all apply), and the 🗣️ top
button (now an inline-SVG speaker, like every prompt card's 🔊 badge — no
emoji affordance that could tofu) does the same. Prompt cards are real
buttons with `tabIndex=0`, `role="button"` and a dynamic
`aria-label="Hear the question: …"`, so Enter/Space narrates too. The
visible prompt text now carries the full spoken clue: Story Order's prompt
includes the current narration line and updates as steps are placed, the
Feelings prompt shows the whole scenario sentence, and Trace reads
"Trace the letter X! Follow the dots!". Also tap-to-hear (keyboard too):
the home "Tap a picture to play!" bubble, the top-bar activity title,
Build-a-Word slots (filled slot = its letter sound, empty slot = the
question), Story Order slots (placed slot = its narration line, empty
slot = what comes next) and the Grown-ups panel tip (speaks its own text,
no badge). Pictures carry the task; written words are small secondary
labels for an early reader.

Deliberately *not* separately narratable (tapping them still speaks, via
their primary action — no second conflicting narration is layered on):
choice/tile/story-card buttons (their word labels ride inside the button;
a correct tap speaks the word, sound or narration, a wrong tap speaks the
hint/clue), home cards (navigate, then the destination clue is spoken;
the arrived activity's title is then tappable in the top bar), the ➡️
Next buttons (icon-only; the new clue is spoken on arrival), the feelings
beat dots and hint-picture rows (decorative, `aria-hidden`), the trace
canvas (tapping starts tracing; the instruction is tappable above it),
and the Grown-ups pill (press-and-hold control — a child's quick tap
deliberately does nothing).

1. **Rhyme Time** — big prompt picture (🐱) + spoken "Which one rhymes with
   cat?"; tap the rhyming picture (🎩). Mistaps wiggle, repeat the clue and
   pulse the answer. Families run -at, -og, -un, -ig, -ay, then cycle.
2. **Build-a-Word** — big picture (🐝) is spoken ("Build the word bee!");
   tap shuffled letter tiles into the slots. First rounds pre-place the
   first letter and pulse the next tile; scaffolding fades after a few
   words. Each correct tap speaks the letter *sound*; finishing speaks the
   whole word.
3. **Story Order** — shuffled picture cards under ? ⭐ slots; tap in story
   order (seed→sprout→flower→bee, wake→wash→breakfast→school,
   caterpillar→cocoon→butterfly, bath→pyjamas→teeth→bed). Each placement
   speaks its narration line; the correct next card pulses after a mistap
   (and on the very first story).
4. **Feelings & Kindness** — two beats: picture situation (dropped ice
   cream 🧒🍦) → tap the feeling face; then tap the kind action
   (🤗 hug, 🍪 share, 🤝 help, 🌂 umbrella). Sad/worried never appear as
   near-miss distractors in the same round. Wrong taps only re-hint.
5. **Trace-a-Letter (bonus)** — follow the dotted 🚩 next-dot with a finger;
   detection is loose proximity to the next checkpoints. Letters:
   A B C E F H L M N O S T U X Z, each with a picture clue.

No timers, scores, buzzers or fail states anywhere. Sound starts only after
the first tap; the Grown-ups pill (bottom corner) needs a ~0.9s press-and-hold
so a child's tap does nothing.

## Verified (headless Chrome, `file://`)

- Zero console/page errors; rhyme/build/story/feelings/trace tapped through
  including wrong taps, rapid taps and home-return from every activity.
- No `AudioContext` and no speech before the first tap (spies on both);
  clue/answer/word speech asserted after taps.
- Press-and-hold panel opens; quick tap does not; sound & speech toggles flip.
- Silent playthrough with `speechSynthesis` removed; reduced-motion context
  (animations off, still completable).
- Viewports 375×667, 820×1180, 1180×820, 1024×768 and 812×375: no horizontal
  overflow/clipping, all play targets ≥72px (except the intentional small
  Grown-ups pill), landscape-tablet screenshot per activity.
- Tap-to-hear harness (headless Chrome over `file://`, fake
  `speechSynthesis` recording every utterance): 175/175 assertions —
  every prompt's picture, question text and speaker badge tapped in every
  mode speaking the element's current text (including a mutated-question
  tap and the dynamic Story/Feelings question changes), Enter/Space on
  prompt/title/bubble, home bubble/title/slot taps, correct+wrong paths
  in all five modes, Talking-Off silence then Talking-On recovery,
  speech-absent completion, reduced-motion completion, and per-viewport
  (375×667, 820×1180, 1180×820, 1024×768) layout metrics plus a screenshot
  of home and of each activity's prompt area.

## Known limits

- Emoji rendering varies by platform (very large emoji are the artwork);
  the story cocoon and trace letter are inline SVG/canvas for consistency.
- Letter *sounds* through TTS are approximations ("buh", "kuh") — they make
  sense with a grown-up nearby; the tile never blocks progress.
- Trace detection is deliberately loose (near the next dots), so very loose
  scribbles along the letter may also complete it — by design for age 5.
