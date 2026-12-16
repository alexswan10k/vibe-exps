# Tap-a-Story — Tap Words, Hear Stories

A short-story reading game for a 5-year-old who cannot read yet. Plain
static HTML/CSS/JS: no build step, no dependencies, no external assets,
no network or AI service calls — it works offline from `file://`,
including on an old iPad (iOS 10.3 / Safari 10.1 class hardware).

## The three activities (home screen = 3 huge picture cards)

1. **Read a Story** — a procedurally generated 4–5 sentence story, one
   sentence at a time. Every word is a real `<button>` (≥60px tall) with
   a picture for content words. Tapping a word speaks just that word and
   pops its picture big (Word Explorer); the big speaker reads the whole
   sentence with word-by-word highlighting; the 🥥 next button advances.
   Finishing celebrates and offers a fresh story.
2. **Missing Word** — a generated sentence with one content word hidden
   behind a dashed picture-clue slot, plus three huge choice cards
   (picture + word). Exactly one fits: the correct answer is the
   template's slot word, and the two distractors are same-category
   entries filtered to exclude that word and picture. A wrong tap
   wiggles gently, rereads the sentence, and pulses the clue picture.
3. **What Happens Next** — a branching story: an intro sentence, then
   "What does \<hero\> do next?" with 3 pictured choices; the chosen
   action becomes the next sentence, then a second choice
   ("What happens at the end?") leads to a one-line ending that reuses
   the first choice's noun where it makes sense (e.g. sharing it).

Every prompt and sentence is tap-to-narrate. There are no timers,
scores, buzzers or fail states. Sound and Talking can be turned off
from the press-and-hold **Grown-ups** corner; with talking off (or no
speech synthesis at all) the game remains fully playable by pictures.

## How the offline "storyteller" works

- `data.js` — curated banks: kids' names, creatures (cat … unicorn),
  foods, objects, places, and picturable adjectives. Each entry has a
  display word, an optional curated `speak` text, and a picture emoji
  chosen from the classic set so it renders on very old iPads.
- `procgen.js` — hand-written sentence templates with slots. Verb forms
  are hard-coded in the templates ("plays", "goes", "eats"), and the
  a/an article agrees with the following word (including "a unicorn"
  vs "an owl"), so generated sentences are grammatical by construction.
  Stories, missing-word rounds and both branch levels draw from the
  same banks; consecutive duplicates are rejected.
- `script.js` — UI, the single sanitising `speak()` choke point (word
  taps speak curated data, never scraped emoji text), karaoke
  highlighting, and the proven sibling-demo iOS 10 rules: ES5 touchend
  tap bridge with guarded ancestor walks, `pointer-events:none` on
  button descendants, visible-height app sizing, legacy-gap fallbacks,
  and `touch-action: manipulation`.

Adding `?seed=123` to the URL makes generation reproducible (used by
the test harness; never shown to the child).

## Files

- `index.html` — screens and controls
- `style.css` — sizes/layout (plain px fallbacks before `clamp()`)
- `data.js`, `procgen.js`, `script.js` — banks, generator, UI (all ES5)
- `evidence/` — headless-Chrome screenshots per activity/viewport
