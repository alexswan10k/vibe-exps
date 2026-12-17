"use strict";
/* Number Line Hop — procedural round generation (ES5, no dependencies).
   Pure generation functions: same rng + different prevKey handling makes
   back-to-back identical prompts impossible. Exposed as window.NLGen for
   the in-page verification harness (300+ rounds per mode). */
(function (global) {
  var ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven",
    "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen",
    "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
  var TENSW = ["", "", "twenty", "thirty", "forty", "fifty", "sixty",
    "seventy", "eighty", "ninety"];

  function numberWord(n) {
    if (n === 100) return "one hundred";
    if (n < 20) return ONES[n];
    var t = Math.floor(n / 10), r = n % 10;
    if (r === 0) return TENSW[t];
    return TENSW[t] + " " + ONES[r];
  }
  function tensPart(n) { return Math.floor(n / 10); }
  function onesPart(n) { return n % 10; }

  function randInt(rng, lo, hi) {
    return lo + Math.floor(rng() * (hi - lo + 1));
  }
  function shuffle(rng, arr) {
    var a = arr.slice(), i, j, tmp;
    for (i = a.length - 1; i > 0; i--) {
      j = Math.floor(rng() * (i + 1));
      tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  /* Landing choices: correct, plus two distinct wrong values at +-1/+-2,
     always inside [lo,hi], never equal to the correct answer. */
  function landingChoices(rng, correct, lo, hi) {
    var offs = [-2, -1, 1, 2], cands = [], i, v;
    for (i = 0; i < offs.length; i++) {
      v = correct + offs[i];
      if (v >= lo && v <= hi && v !== correct) cands.push(v);
    }
    var picked = shuffle(rng, cands).slice(0, 2);
    return shuffle(rng, [correct, picked[0], picked[1]]);
  }

  /* Tens choices: stays plausible — same tens with wrong ones, or wrong
     tens with the same ones. Exactly one correct by construction. */
  function tensChoices(rng, number) {
    var t = tensPart(number), o = onesPart(number), i, v;
    var sameTens = [];
    for (i = 0; i <= 9; i++) {
      v = t * 10 + i;
      if (i !== o && v <= 100) sameTens.push(v);
    }
    var wrongTens = [];
    if ((t + 1) * 10 + o <= 100) wrongTens.push((t + 1) * 10 + o);
    if (t - 1 >= 0) wrongTens.push((t - 1) * 10 + o);
    var a = sameTens[randInt(rng, 0, sameTens.length - 1)];
    var b = wrongTens[randInt(rng, 0, wrongTens.length - 1)];
    if (b === a) b = wrongTens[(wrongTens.indexOf(b) + 1) % wrongTens.length];
    return shuffle(rng, [number, a, b]);
  }

  function pickDifferent(rng, make, keyOf, prevKey) {
    var r = make(), tries = 0;
    while (prevKey && keyOf(r) === prevKey && tries < 30) {
      r = make(); tries++;
    }
    return r;
  }

  /* Hop forward: start 2..12, steps keep the landing inside 0..20. */
  function genHopForward(rng, level, prevKey) {
    var r = pickDifferent(rng, function () {
      var start, steps;
      if (level <= 0) { start = randInt(rng, 2, 6); steps = randInt(rng, 1, 3); }
      else if (level === 1) { start = randInt(rng, 2, 9); steps = randInt(rng, 1, 4); }
      else { start = randInt(rng, 2, 12); steps = randInt(rng, 2, 5); }
      if (start + steps > 20) steps = 20 - start;
      if (steps < 1) steps = 1;
      return { dir: 1, start: start, steps: steps, landing: start + steps };
    }, function (x) { return "f:" + x.start + ":" + x.steps; }, prevKey);
    r.key = "f:" + r.start + ":" + r.steps;
    r.choices = landingChoices(rng, r.landing, 0, 20);
    return r;
  }

  /* Hop back: start 8..19, steps 1..7, never below zero. */
  function genHopBack(rng, level, prevKey) {
    var r = pickDifferent(rng, function () {
      var start, steps;
      if (level <= 0) { start = randInt(rng, 8, 12); steps = randInt(rng, 1, 3); }
      else if (level === 1) { start = randInt(rng, 8, 15); steps = randInt(rng, 2, 5); }
      else { start = randInt(rng, 8, 19); steps = randInt(rng, 1, 7); }
      if (steps > start) steps = start;
      return { dir: -1, start: start, steps: steps, landing: start - steps };
    }, function (x) { return "b:" + x.start + ":" + x.steps; }, prevKey);
    r.key = "b:" + r.start + ":" + r.steps;
    r.choices = landingChoices(rng, r.landing, 0, 20);
    return r;
  }

  /* Tens and ones target. Includes plain decades (exactly 30, 40, ...)
     so bundles map straight onto the landmark flags. */
  function genTensNumber(rng, level, prevNumber) {
    var decades = [10, 20, 30, 40, 50, 60, 70, 80, 90];
    var out = pickDifferent(rng, function () {
      var n;
      if (rng() < 0.22) {
        n = decades[randInt(rng, 0, decades.length - 1)];
      } else if (level <= 0) {
        n = randInt(rng, 11, 29);
      } else if (level === 1) {
        n = randInt(rng, 21, 59);
      } else {
        n = randInt(rng, 11, 98);
      }
      return { number: n };
    }, function (x) { return String(x.number); },
    (prevNumber === null || prevNumber === undefined) ? null : String(prevNumber));
    out.tens = tensPart(out.number);
    out.ones = onesPart(out.number);
    out.word = numberWord(out.number);
    out.choices = tensChoices(rng, out.number);
    return out;
  }

  /* Which is further? Two different positions, always. */
  function genFurther(rng, level, prevKey) {
    var r = pickDifferent(rng, function () {
      var bound, a, b, tries = 0;
      /* Minimum separation keeps the two ~88px character buttons from
         overlapping (a tap on the lower friend must not land on the upper). */
      var minGap;
      if (level >= 2) {
        bound = 100; minGap = 12;
        a = randInt(rng, 4, 96); b = randInt(rng, 4, 96);
        while (Math.abs(a - b) < minGap && tries < 40) { b = randInt(rng, 4, 96); tries++; }
      } else if (level === 1) {
        bound = 20; minGap = 3;
        a = randInt(rng, 1, 19); b = randInt(rng, 1, 19);
        while (Math.abs(a - b) < minGap && tries < 40) { b = randInt(rng, 1, 19); tries++; }
      } else {
        bound = 20; minGap = 3;
        a = randInt(rng, 1, 12); b = randInt(rng, 1, 12);
        while (Math.abs(a - b) < minGap && tries < 40) { b = randInt(rng, 1, 12); tries++; }
      }
      if (Math.abs(a - b) < minGap) {
        b = (a + minGap <= bound) ? a + minGap : a - minGap;
        if (b < 0) b = a + minGap;
      }
      return { bound: bound, a: a, b: b, further: Math.max(a, b), nearer: Math.min(a, b) };
    }, function (x) {
      return x.bound + ":" + Math.min(x.a, x.b) + ":" + Math.max(x.a, x.b);
    }, prevKey);
    r.key = r.bound + ":" + Math.min(r.a, r.b) + ":" + Math.max(r.a, r.b);
    return r;
  }

  /* Correct segment on the 0..100 line for the BUILD place-it step.
     A decade sits on a landmark, so either neighbouring segment counts. */
  function segmentFor(number) {
    return tensPart(number);
  }
  function segmentAccepts(number, seg) {
    var t = tensPart(number);
    if (seg === t) return true;
    if (onesPart(number) === 0 && t > 0 && seg === t - 1) return true;
    return false;
  }

  global.NLGen = {
    numberWord: numberWord,
    ONES: ONES,
    TENSW: TENSW,
    randInt: randInt,
    shuffle: shuffle,
    landingChoices: landingChoices,
    tensChoices: tensChoices,
    genHopForward: genHopForward,
    genHopBack: genHopBack,
    genTensNumber: genTensNumber,
    genFurther: genFurther,
    segmentFor: segmentFor,
    segmentAccepts: segmentAccepts
  };
})(window);
