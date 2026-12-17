// Node generation-harness for Number Line Hop (run: node invariants.js [path-to-repo-root])
var fs = require("fs"), vm = require("vm"), path = require("path");
var root = process.argv[2] || path.join(__dirname, "..", "..");
var sb = { console: console }; sb.window = sb; vm.createContext(sb);
vm.runInContext(fs.readFileSync(path.join(root, "kids-number-line/procgen.js"), "utf8"), sb);
var G = sb.window.NLGen, fails = [], total = {};
function ok(c, m) { if (!c) fails.push(m); }
function uniq(a) { var s = {}, i; for (i = 0; i < a.length; i++) { if (s[a[i]]) return false; s[a[i]] = 1; } return true; }
function countCorrect(a, v) { var n = 0, i; for (i = 0; i < a.length; i++) if (a[i] === v) n++; return n; }
[0, 1, 2].forEach(function (lv) {
  var prevF = null, prevB = null, prevT = null, prevFu = null, i;
  for (i = 0; i < 200; i++) {
    var f = G.genHopForward(Math.random, lv, prevF);
    ok(f.key !== prevF, "fwd back-to-back identical " + f.key); prevF = f.key; total.forward = (total.forward || 0) + 1;
    ok(f.landing === f.start + f.steps, "fwd landing==start+steps");
    ok(f.landing >= 0 && f.landing <= 20 && f.start >= 0, "fwd bounds");
    ok(f.start >= 2 && f.start <= 12, "fwd start 2..12 lv" + lv + " got " + f.start);
    ok(f.choices.length === 3 && uniq(f.choices), "fwd choices unique");
    ok(countCorrect(f.choices, f.landing) === 1, "fwd exactly one correct");
    ok(f.choices.every(function (x) { return x >= 0 && x <= 20; }), "fwd choices in bounds");

    var b = G.genHopBack(Math.random, lv, prevB);
    ok(b.key !== prevB, "back back-to-back identical " + b.key); prevB = b.key; total.back = (total.back || 0) + 1;
    ok(b.landing === b.start - b.steps, "back landing==start-steps");
    ok(b.landing >= 0 && b.landing <= 20, "back bounds (never below 0)");
    ok(b.start >= 8 && b.start <= 19, "back start 8..19 got " + b.start);
    ok(b.steps >= 1 && b.steps <= 7, "back steps 1..7");
    ok(b.choices.length === 3 && uniq(b.choices) && countCorrect(b.choices, b.landing) === 1, "back choices");
    ok(b.choices.every(function (x) { return x >= 0 && x <= 20; }), "back choices in bounds");

    var t = G.genTensNumber(Math.random, lv, prevT);
    ok(t.number !== prevT, "tens back-to-back identical number " + t.number); prevT = t.number; total.tens = (total.tens || 0) + 1;
    ok(t.number === 10 * t.tens + t.ones && t.ones >= 0 && t.ones <= 9, "tens decomp " + t.number);
    ok(t.choices.length === 3 && uniq(t.choices) && countCorrect(t.choices, t.number) === 1, "tens one correct " + t.number + " vs " + t.choices);
    ok(t.choices.every(function (x) { return x >= 0 && x <= 100; }), "tens choices in bounds " + t.choices);
    ok(t.word === G.numberWord(t.number), "tens word matches");

    var fu = G.genFurther(Math.random, lv, prevFu);
    ok(fu.key !== prevFu, "further back-to-back identical " + fu.key); prevFu = fu.key; total.further = (total.further || 0) + 1;
    ok(fu.further > fu.nearer && fu.further === Math.max(fu.a, fu.b), "further strictly greater");
    ok(fu.further - fu.nearer >= (fu.bound === 100 ? 12 : 3), "further min separation (buttons must not overlap) got " + (fu.further - fu.nearer) + " bound " + fu.bound);
    ok(fu.a !== fu.b, "further unequal positions");
    ok(fu.further >= 0 && fu.further <= fu.bound, "further in bounds");
  }
});
var expect = { 0: "zero", 5: "five", 11: "eleven", 19: "nineteen", 20: "twenty", 23: "twenty three",
  30: "thirty", 40: "forty", 50: "fifty", 60: "sixty", 70: "seventy", 80: "eighty", 90: "ninety",
  99: "ninety nine", 100: "one hundred", 42: "forty two", 77: "seventy seven" };
Object.keys(expect).forEach(function (k) { ok(G.numberWord(+k) === expect[k], "word " + k + " got " + G.numberWord(+k)); });
// decades appear as plain targets sometimes
var saw30 = false, saw40 = false, i2;
for (i2 = 0; i2 < 4000 && !(saw30 && saw40); i2++) {
  var d = G.genTensNumber(Math.random, 2, null);
  if (d.number === 30) saw30 = true;
  if (d.number === 40) saw40 = true;
}
ok(saw30 && saw40, "decades 30 and 40 generated");
ok(G.segmentAccepts(23, 2) === true && G.segmentAccepts(23, 3) === false, "seg 23");
ok(G.segmentAccepts(30, 3) === true && G.segmentAccepts(30, 2) === true, "seg decade 30 both neighbours");
ok(G.segmentAccepts(40, 4) === true && G.segmentAccepts(40, 5) === false, "seg 40");
console.log("counts per mode:", JSON.stringify(total));
console.log("word checks: 18 numbers incl. irregulars thirty/forty/fifty/sixty/seventy/eighty/ninety");
console.log("decades 30+40 seen:", saw30 && saw40);
console.log("FAILURES:", fails.length);
fails.slice(0, 20).forEach(function (f) { console.log("FAIL:", f); });
process.exit(fails.length ? 1 : 0);
