# Number Line Hop

A number-line / early-arithmetic / base-10 game for a 5-year-old who cannot
read yet. Tablet-first, designed for an old iPad 4 (Safari 10.1) in landscape
and small old Android tablets in landscape. Static HTML/CSS/JS only — open
`index.html` directly from `file://`, no server, no network, no build step.

## How to play

Tap any point on the big number line to hear that number ("seven") with the
number popping big. Every prompt is a button: tap the prompt bubble (or the
speaker in the top bar) to hear it again. If speech is unavailable the game
is still fully playable by picture and position.

- **Hop Forward** (0–20): the hopper starts somewhere, hops forward a few
  times (big HOP button, or tap each next point). Then "Where did she land?"
  — pick one of three huge number cards. Correct answers are celebrated with
  "6 and 3 more is 9"; wrong picks just wiggle and re-ask, forever.
- **Hop Back** (0–20): the same, hopping backwards toward zero.
- **Tens and Ones** (0–100): ten-rods are bars of 10 linked squares, tens
  landmarks are little houses at 0, 10, 20 … 100. *Build it:* tap TEN and
  ONE to make the spoken number, then tap where it lives on the line.
  *Read it:* the rods and ones are shown — tap the matching number card.
  Spoken words are built from their parts (twenty-three, thirty, forty…).
- **Which is Further?**: two friends stand on the line. Tap the one that is
  further along — she's told "12 is further than 9".

The hopper varies by round (frog, bunny, rocket, birdie — inline SVG art).
Rounds get gently wider as the session goes on. The grown-ups panel (top-right
👪 button) toggles talking and sounds separately.

## Device notes

Strict ES5 JavaScript, no Pointer Events reliance, no external assets.
A shared tap bridge fires on touch-end if the finger ends on the same
control it started on — 40px wander and long holds still count (this is
the fix for the classic iPad failure where such taps activated nothing).
App height reserves ~144px for iPad Safari toolbars (excluded in
standalone mode) and compacts at short heights. Audio starts only after
the first tap; reduced-motion is honoured.
