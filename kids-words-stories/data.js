/*
 * Words & Stories — data for the four core activities (+ Trace-a-Letter bonus).
 * Written words are secondary support for an early reader; pictures and
 * spoken clues carry the play for a non-reading 5-year-old.
 * No imports, no network — plain global for file://.
 */
(function (global) {
  'use strict';

  /* ---------- 1. Rhyme Time ----------
   * Hand-picked rounds in gentle family order: -at, -og, -un, -ig, -ay …
   * prompt (big picture) -> correct rhyme + two non-rhymes.            */
  var RHYMES = [
    { prompt: 'cat', promptPic: '🐱', answer: 'hat', answerPic: '🎩', wrong: [
      { word: 'dog', pic: '🐶' }, { word: 'sun', pic: '🌞' }] },
    { prompt: 'cat', promptPic: '🐱', answer: 'bat', answerPic: '🦇', wrong: [
      { word: 'pig', pic: '🐷' }, { word: 'egg', pic: '🥚' }] },
    { prompt: 'dog', promptPic: '🐶', answer: 'frog', answerPic: '🐸', wrong: [
      { word: 'cat', pic: '🐱' }, { word: 'bus', pic: '🚌' }] },
    { prompt: 'dog', promptPic: '🐶', answer: 'log', answerPic: '🪵', wrong: [
      { word: 'sun', pic: '🌞' }, { word: 'bee', pic: '🐝' }] },
    { prompt: 'sun', promptPic: '🌞', answer: 'bun', answerPic: '🍞', wrong: [
      { word: 'dog', pic: '🐶' }, { word: 'cat', pic: '🐱' }] },
    { prompt: 'sun', promptPic: '🌞', answer: 'run', answerPic: '🏃', wrong: [
      { word: 'pig', pic: '🐷' }, { word: 'egg', pic: '🥚' }] },
    { prompt: 'pig', promptPic: '🐷', answer: 'dig', answerPic: '⛏️', wrong: [
      { word: 'cat', pic: '🐱' }, { word: 'sun', pic: '🌞' }] },
    { prompt: 'day', promptPic: '🌈', answer: 'hay', answerPic: '🌾', wrong: [
      { word: 'pig', pic: '🐷' }, { word: 'bus', pic: '🚌' }] },
    { prompt: 'day', promptPic: '🌈', answer: 'way', answerPic: '🛣️', wrong: [
      { word: 'dog', pic: '🐶' }, { word: 'egg', pic: '🥚' }] },
    { prompt: 'hat', promptPic: '🎩', answer: 'rat', answerPic: '🐭', wrong: [
      { word: 'frog', pic: '🐸' }, { word: 'sun', pic: '🌞' }] },
    { prompt: 'frog', promptPic: '🐸', answer: 'dog', answerPic: '🐶', wrong: [
      { word: 'bee', pic: '🐝' }, { word: 'hat', pic: '🎩' }] },
    { prompt: 'bee', promptPic: '🐝', answer: 'key', answerPic: '🔑', wrong: [
      { word: 'cat', pic: '🐱' }, { word: 'pig', pic: '🐷' }] }
  ];

  /* ---------- 2. Build-a-Word (CVC) ----------
   * Picture is the clue. ~ the word is spoken, letters tapped in order. */
  var BUILD_WORDS = [
    { word: 'cat', pic: '🐱' },
    { word: 'dog', pic: '🐶' },
    { word: 'pig', pic: '🐷' },
    { word: 'sun', pic: '🌞' },
    { word: 'bee', pic: '🐝' },
    { word: 'bed', pic: '🛏️' },
    { word: 'egg', pic: '🥚' },
    { word: 'bus', pic: '🚌' },
    { word: 'hat', pic: '🎩' },
    { word: 'bat', pic: '🦇' },
    { word: 'cow', pic: '🐮' },
    { word: 'fox', pic: '🦊' },
    { word: 'hen', pic: '🐔' },
    { word: 'van', pic: '🚐' },
    { word: 'bun', pic: '🍞' },
    { word: 'rat', pic: '🐭' },
    { word: 'log', pic: '🪵' },
    { word: 'dig', pic: '⛏️' },
    { word: 'ant', pic: '🐜' },
    { word: 'box', pic: '📦' },
    { word: 'web', pic: '🕸️' },
    { word: 'nut', pic: '🌰' },
    { word: 'top', pic: '🌀' },
    { word: 'zip', pic: '🤐' },
    { word: 'jam', pic: '🍓' },
    { word: 'cup', pic: '☕' },
    { word: 'ear', pic: '👂' },
    { word: 'owl', pic: '🦉' }
  ];

  /* Short, speakable letter sounds for speechSynthesis (not letter names). */
  var LETTER_SOUNDS = {
    a: 'ah', b: 'buh', c: 'kuh', d: 'duh', e: 'eh', f: 'ffff', g: 'guh',
    h: 'huh', i: 'ih', j: 'juh', k: 'kuh', l: 'ull', m: 'mmm', n: 'nnn',
    o: 'oh', p: 'puh', q: 'kwuh', r: 'rrr', s: 'sss', t: 'tuh', u: 'uh',
    v: 'vvv', w: 'wuh', x: 'ks', y: 'yuh', z: 'zzz'
  };
  var LETTER_NAMES = {
    a: 'A', b: 'B', c: 'C', d: 'D', e: 'E', f: 'F', g: 'G', h: 'H', i: 'I',
    j: 'J', k: 'K', l: 'L', m: 'M', n: 'N', o: 'O', p: 'P', q: 'Q', r: 'R',
    s: 'S', t: 'T', u: 'U', v: 'V', w: 'W', x: 'X', y: 'Y', z: 'Z'
  };

  /* ---------- 3. Story Order ----------
   * 3–4 big clear steps. `pic` is a very large emoji, except the cocoon
   * which is a tiny inline SVG (there is no cocoon emoji). `say` is the
   * spoken narration for that step.                                     */
  var COCOON_SVG =
    '<svg viewBox="0 0 100 100" class="story-svg" focusable="false" aria-hidden="true">' +
    '<path d="M6 22 Q50 4 94 22 Q60 34 50 30 Q40 34 6 22 Z" fill="#57a64b"/>' +
    '<line x1="50" y1="28" x2="50" y2="40" stroke="#7a4a21" stroke-width="4" stroke-linecap="round"/>' +
    '<ellipse cx="50" cy="63" rx="21" ry="26" fill="#b07a3f"/>' +
    '<path d="M33 55 Q50 62 67 55 M34 68 Q50 75 66 68 M40 44 Q50 49 60 44" fill="none" stroke="#7a4a21" stroke-width="4" stroke-linecap="round"/>' +
    '</svg>';

  var STORIES = [
    {
      id: 'flower', titlePic: '🌱',
      steps: [
        { pic: '🌰', word: 'seed', say: 'First, a seed.' },
        { pic: '🌱', word: 'sprout', say: 'Next, a sprout grows.' },
        { pic: '🌸', word: 'flower', say: 'Then, a flower opens.' },
        { pic: '🐝', word: 'bee', say: 'A bee visits the flower!' }
      ],
      finishSay: 'Seed, sprout, flower, bee!'
    },
    {
      id: 'morning', titlePic: '🌞',
      steps: [
        { pic: '🥱', word: 'wake up', say: 'First, I wake up.' },
        { pic: '🚿', word: 'wash', say: 'Next, I wash my face.' },
        { pic: '🍳', word: 'breakfast', say: 'Then, breakfast.' },
        { pic: '🎒', word: 'school', say: 'Off to school!' }
      ],
      finishSay: 'Wake up, wash, breakfast, school!'
    },
    {
      id: 'caterpillar', titlePic: '🐛',
      steps: [
        { pic: '🐛', word: 'caterpillar', say: 'First, a caterpillar.' },
        { pic: COCOON_SVG, word: 'cocoon', say: 'Next, it rests in a cocoon.' },
        { pic: '🦋', word: 'butterfly', say: 'Then, a butterfly!' }
      ],
      finishSay: 'Caterpillar, cocoon, butterfly!'
    },
    {
      id: 'bedtime', titlePic: '🛁',
      steps: [
        { pic: '🛁', word: 'bath', say: 'First, bath time.' },
        { pic: '👕', word: 'pyjamas', say: 'Next, pyjamas on.' },
        { pic: '🪥', word: 'teeth', say: 'Then, brush teeth.' },
        { pic: '🛏️', word: 'bed', say: 'Time for bed. Goodnight!' }
      ],
      finishSay: 'Bath, pyjamas, teeth, bed!'
    },
    {
      id: 'bake',
      titlePic: '🧁',
      steps: [
        { pic: '🥣', word: 'mix', say: 'First, mix it up.' },
        { pic: '🔥', word: 'bake', say: 'Next, into the oven to bake.' },
        { pic: '🍞', word: 'bread', say: 'Then, warm fresh bread!' },
        { pic: '😋', word: 'yummy', say: 'Yummy! Time to eat!' }
      ],
      finishSay: 'Mix, bake, bread, yummy!'
    }
  ];

  /* ---------- 4. Feelings & Kindness ----------
   * Beat 1 = how do they feel?  Beat 2 = a kind thing to do.
   * Distractor feelings are chosen to be clearly different (never the
   * sad/worried near-miss pair in the same round).                     */
  var FEELINGS = {
    happy: { word: 'happy', pic: '😊' },
    sad: { word: 'sad', pic: '😢' },
    angry: { word: 'angry', pic: '😠' },
    scared: { word: 'scared', pic: '😨' },
    worried: { word: 'worried', pic: '😟' }
  };

  var ACTIONS = {
    hug: { word: 'hug', pic: '🤗' },
    share: { word: 'share', pic: '🍪' },
    help: { word: 'help', pic: '🤝' },
    umbrella: { word: 'umbrella', pic: '🌂' }
  };

  var FEELING_SCENARIOS = [
    {
      id: 'icecream', scene: '🧒🍦',
      say: 'Oh no! The ice cream fell on the ground. How does your friend feel?',
      feeling: 'sad', distractFeelings: ['happy', 'angry'],
      help: 'help', helpSay: 'Yes! Help pick it up together.',
      distractActions: ['share', 'umbrella']
    },
    {
      id: 'teddy', scene: '👧🧸',
      say: 'The teddy is lost! How does your friend feel?',
      feeling: 'sad', distractFeelings: ['happy', 'scared'],
      help: 'hug', helpSay: 'Yes! Give a big, warm hug.',
      distractActions: ['share', 'umbrella']
    },
    {
      id: 'gift', scene: '👦🎁',
      say: 'A surprise gift! How does your friend feel?',
      feeling: 'happy', distractFeelings: ['sad', 'angry'],
      help: 'hug', helpSay: 'Yes! Give a thank-you hug!',
      distractActions: ['help', 'umbrella']
    },
    {
      id: 'rain', scene: '🧑🌧️',
      say: 'Rain! Big thunder clouds! How does your friend feel?',
      feeling: 'scared', distractFeelings: ['happy', 'angry'],
      help: 'umbrella', helpSay: 'Yes! Fetch an umbrella, quick!',
      distractActions: ['share', 'help']
    },
    {
      id: 'snack', scene: '👦🍽️',
      say: 'Your friend has no snack. How do they feel?',
      feeling: 'worried', distractFeelings: ['happy', 'angry'],
      help: 'share', helpSay: 'Yes! Share your snack with them.',
      distractActions: ['umbrella', 'help']
    },
    {
      id: 'crayons', scene: '👧🖍️',
      say: 'Oh no, all the crayons spilled! How does your friend feel?',
      feeling: 'worried', distractFeelings: ['happy', 'scared'],
      help: 'help', helpSay: 'Yes! Help pick them all up.',
      distractActions: ['hug', 'share']
    },
    {
      id: 'balloon',
      scene: '👧🎈',
      say: 'Oops! The balloon flew away! How does your friend feel?',
      feeling: 'sad', distractFeelings: ['happy', 'angry'],
      help: 'hug', helpSay: 'Yes! A nice big hug will help.',
      distractActions: ['share', 'umbrella']
    },
    {
      id: 'birthday',
      scene: '👦🎂',
      say: 'It is your friend\'s birthday party! How does your friend feel?',
      feeling: 'happy', distractFeelings: ['sad', 'scared'],
      help: 'share', helpSay: 'Yes! Share the cake with everyone!',
      distractActions: ['help', 'umbrella']
    },
    {
      id: 'tower', scene: '🧑🧱',
      say: 'The block tower fell down! How does your friend feel?',
      feeling: 'sad', distractFeelings: ['happy', 'scared'],
      help: 'help', helpSay: 'Yes! Help build it again.',
      distractActions: ['umbrella', 'share']
    }
  ];

  /* ---------- 5. Trace-a-Letter (bonus) ----------
   * Strokes are polylines on a 0–100 grid (y grows downwards), drawn in
   * order. Detection is loose: the finger only needs to come near the
   * next checkpoint dots.                                              */
  function arcPoints(cx, cy, r, startDeg, endDeg, n) {
    var pts = [], i, rad;
    for (i = 0; i <= n; i++) {
      rad = (startDeg + (endDeg - startDeg) * (i / n)) * Math.PI / 180;
      pts.push([Math.round(cx + r * Math.cos(rad)), Math.round(cy + r * Math.sin(rad))]);
    }
    return pts;
  }

  var TRACE_LETTERS = [
    { letter: 'A', pic: '🍎', strokes: [[[18, 84], [50, 16], [82, 84]], [[33, 62], [67, 62]]] },
    { letter: 'B', pic: '🐻', strokes: [[[30, 86], [30, 14]], [[30, 14], [52, 14], [64, 24], [64, 38], [54, 48], [30, 48]], [[30, 48], [58, 50], [70, 60], [70, 74], [58, 86], [30, 86]]] },
    { letter: 'C', pic: '🐱', strokes: [arcPoints(50, 50, 34, -55, 235, 14)] },
    { letter: 'E', pic: '🥚', strokes: [[[72, 14], [28, 14], [28, 86], [72, 86]], [[28, 50], [62, 50]]] },
    { letter: 'F', pic: '🐸', strokes: [[[72, 14], [28, 14], [28, 86]], [[28, 50], [62, 50]]] },
    { letter: 'H', pic: '🎩', strokes: [[[28, 14], [28, 86]], [[72, 14], [72, 86]], [[28, 50], [72, 50]]] },
    { letter: 'L', pic: '🦁', strokes: [[[30, 14], [30, 86], [74, 86]]] },
    { letter: 'M', pic: '🐵', strokes: [[[16, 86], [16, 16], [50, 54], [84, 16], [84, 86]]] },
    { letter: 'N', pic: '🌙', strokes: [[[16, 86], [16, 16], [84, 86], [84, 16]]] },
    { letter: 'O', pic: '🍊', strokes: [arcPoints(50, 50, 36, -90, 270, 16)] },
    { letter: 'S', pic: '🌞', strokes: [[[70, 22], [58, 12], [42, 14], [32, 26], [34, 40], [48, 48], [66, 54], [72, 66], [62, 82], [46, 88], [32, 80]]] },
    { letter: 'T', pic: '🐯', strokes: [[[16, 16], [84, 16]], [[50, 16], [50, 86]]] },
    { letter: 'U', pic: '🌂', strokes: [[[18, 14], [18, 62], [26, 78], [50, 86], [74, 78], [82, 62], [82, 14]]] },
    { letter: 'X', pic: '❌', strokes: [[[22, 14], [78, 86]], [[78, 14], [22, 86]]] },
    { letter: 'Z', pic: '🦓', strokes: [[[16, 16], [84, 16], [16, 86], [84, 86]]] }
  ];

  global.WS_DATA = {
    RHYMES: RHYMES,
    BUILD_WORDS: BUILD_WORDS,
    LETTER_SOUNDS: LETTER_SOUNDS,
    LETTER_NAMES: LETTER_NAMES,
    STORIES: STORIES,
    FEELINGS: FEELINGS,
    ACTIONS: ACTIONS,
    FEELING_SCENARIOS: FEELING_SCENARIOS,
    TRACE_LETTERS: TRACE_LETTERS
  };
})(window);
