# Shop & Clocks — Toy Shop & Clock Time

A practical-life playground for a 5-year-old (tablet-first, mobile-first).
Plain static HTML/CSS/JS — no build step, no dependencies, no external
assets. Works from `file://` and over HTTP.

Open `index.html` (or serve the repo root and visit
`kids-shop-and-clocks/index.html`).

## Toy Shop (addition is genuinely required)

1. **Buy and add** — a picture shopping list asks for 2–3 toys. Each tap
   adds the toy's price (in pence, with dot scaffold that fades as levels
   rise) to a big running total: *"4 and 3 more makes 7."* Totals start
   within 10 and grow into the teens.
2. **Pay exact** — at the till the basket is scanned (beep per item), then
   the child pays with big recognisable UK coins: copper 1p and (larger)
   2p, silver 5p (smallest), 10p and seven-sided 20p, drawn as inline SVG
   at real relative sizes with beaded rims. Paid total must equal the
   basket total — any valid combination works (7 = 5+2 = 2+2+2+1). Two big
   numeral cards and a filling progress bar compare cost vs paid; a too-big
   coin gently bounces back, a stuck child gets a pulsing hint coin. Exact
   payment bags the toys and prints a picture receipt. Overpaying with a
   single 10p or 20p coin for a cheaper basket becomes a simple
   change-counting moment.
3. **Budget missions** — *"You have 10p. Buy 2 toys."* Choosing over budget
   wiggles gently and shows `12p > 10p`; then pay exact as above. Basket
   items can be taken out before paying.

## Clocks (analogue-first)

Very large friendly SVG clocks: short thick **blue** hour hand, long thin
**orange** minute hand, big 1–12 numerals.

- **O'clock** — recognition ("Find 3 o'clock", minute hand on the 12), then
  set-the-clock (digital numeral card + routine picture; tap big 1–12
  buttons or tap the numerals on the clock face; huge Check button).
- **Half past** — minute hand on the 6, same recognition-then-set flow with
  two huge minute-position zones.
- **Quarter past / quarter to** — minute hand on the 3 / on the 9
  ("quarter to 4 means nearly 4"), same flow.

## Shared rules

No reading required (spoken prompts via `speechSynthesis` when available,
fully playable silently), tapping the prompt picture, the prompt question
text, or any other child-facing display text (shopping-list and purse
labels, basket/till/readout totals, change caption, receipt lines, home
guidance) reads that text aloud through the same `speak()` path, so the
Talking toggle and speech-absent fallback apply everywhere; interactive
controls keep their game action. The prompt bar carries a speaker-icon
affordance and is a real focusable button (Enter/Space repeats). Pulsing hints,
targets ≥ 72px, one clear task at a time, no timers/fail states/score
pressure, big home button everywhere, sound only after the first tap,
press-and-hold **Grown-ups** corner for sound/talking controls,
`prefers-reduced-motion` honoured, guarded `localStorage`, `vh` before
`dvh`, works in portrait and landscape with no horizontal overflow.
Very short landscape screens (≤520px tall, e.g. 667×375 phones) switch the
prompt bar to a left rail beside the play area so shop, till and clock
screens still fit the viewport with every target ≥72px. The games also
target iPad 4 / Safari 10.1: every modern CSS value (clamp/min/max/env,
inset, dvh) is preceded by a plain fallback declaration, and a
`legacy-gap` class (added when flexbox gap is unsupported) swaps grids
for wrapping flex and gaps for sibling margins, so the layout stacks
cleanly on old WebKit at 1024×768 landscape. Shop rounds and clock
rounds are procedurally generated (shelf toys and prices, shopping
lists and budgets are built feasible-by-construction with real UK
coins to 20p; clock targets are randomised within each flow and the
flow order itself is a shuffled deck), so no two visits play the
same sequence.

Registered in the root `index.html` project navigator and root `README.md`.
