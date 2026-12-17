/* Tap-a-Story procedural story generator (ES5, Safari 10.1-safe, offline).
 *
 * Design: curated banks (data.js) + hand-written sentence templates with
 * slots. Templates hard-code verb forms ("plays", "goes", "eats") and the
 * a/an article agrees with the following word, computed by articleFor().
 * Because every sentence is assembled from a template whose grammar is
 * fixed, output is grammatical by construction.
 *
 * Fill-the-Missing-Word uniqueness: the blank always comes from a named
 * template slot. Distractors are sampled from the SAME category bank with
 * the correct entry excluded (by word AND by picture), so exactly one
 * choice matches the picture clue and no distractor can also be the slot
 * word. Accepted by construction, and re-asserted by the test harness.
 *
 * Optional ?seed=N (read by script.js, never shown to the child) swaps
 * Math.random for a mulberry32 PRNG so generation is reproducible. */
(function (global) {
  'use strict';

  var D = global.TapStoryData || { KIDS: [], CREATURES: [], CHARACTERS: [], FOODS: [], OBJECTS: [], PLACES: [], OBJECT_ADJECTIVES: [], WEATHER_ADJECTIVES: [] };

  var rand = Math.random;
  function setSeed(n) {
    var s = (n >>> 0) || 1;
    rand = function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t = t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pick(arr) { return arr[Math.floor(rand() * arr.length)]; }
  function shuffle(arr) {
    var a = arr.slice(), i, j, t;
    for (i = a.length - 1; i > 0; i--) { j = Math.floor(rand() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function sample(arr, n) { return shuffle(arr).slice(0, n); }
  function pickExcluding(arr, word) {
    var pool = [];
    var i;
    for (i = 0; i < arr.length; i++) if (arr[i].word !== word) pool.push(arr[i]);
    return pick(pool.length ? pool : arr);
  }
  function findByWord(arr, word) {
    var i;
    for (i = 0; i < arr.length; i++) if (arr[i].word === word) return arr[i];
    return null;
  }

  /* -------- token helpers -------- */
  function T(entry) { return { w: entry.word, speak: entry.speak || entry.word, pic: entry.pic || null, cat: entry.cat || null }; }
  function P(word, pic) { return { w: word, speak: word, pic: pic || null, cat: null }; }
  function articleFor(nextWord) {
    /* Letter rule plus the common "yoo/one" sound exceptions, so
       "a unicorn" but "an owl", "an egg", "an umbrella". */
    if (/^(uni|use|one|once|eu)/i.test(nextWord)) return 'a';
    return (/^[aeiou]/i.test(nextWord) ? 'an' : 'a');
  }
  function artTok(nextWord) { return P(articleFor(nextWord)); }
  function foodPhrase(food) {
    if (food.unc) return [P('the'), T(food)];
    return [artTok(food.word), T(food)];
  }
  function friendTokens(friend) {
    if (friend.kind === 'child') return [T(friend)];
    return [P('the'), T(friend)];
  }
  function sentenceText(tokens, punct) {
    var parts = [], i;
    for (i = 0; i < tokens.length; i++) parts.push(tokens[i].speak);
    return parts.join(' ') + (punct || '.');
  }
  function makeSentence(tokens, punct) {
    return { tokens: tokens, text: sentenceText(tokens, punct) };
  }
  function cap(word) { return word ? word.charAt(0).toUpperCase() + word.slice(1) : word; }

  /* -------- shared context -------- */
  function makeCtx() {
    var hero = pick(D.CHARACTERS);
    var friend = pickExcluding(D.CHARACTERS, hero.word);
    var place = pick(D.PLACES);
    var place2 = pickExcluding(D.PLACES, place.word);
    return {
      hero: hero, friend: friend, place: place, place2: place2,
      object: null, food: null, animal: null, branchNoun: null
    };
  }

  /* -------- Read-a-Story templates (verb forms are hard-coded) -------- */
  var INTRO = [
    function (ctx) { return makeSentence([T(ctx.hero), P('goes'), P('to'), P('the'), T(ctx.place)]); },
    function (ctx) {
      var dayTok = { w: 'day,', speak: 'day', pic: null, cat: null };
      return makeSentence([P('One'), P('sunny', '☀️'), dayTok, T(ctx.hero), P('goes'), P('to'), P('the'), T(ctx.place)]);
    },
    function (ctx) { return makeSentence([T(ctx.hero), P('is'), P('at'), P('the'), T(ctx.place)]); },
    function (ctx) {
      var toks = [T(ctx.hero), P('goes'), P('to'), P('the'), T(ctx.place), P('with')];
      return makeSentence(toks.concat(friendTokens(ctx.friend)));
    }
  ];

  var DISCOVERY = [
    function (ctx) {
      var o = pick(D.OBJECTS);
      ctx.object = o;
      var toks = [T(ctx.hero), P('finds')];
      if (rand() < 0.55) {
        var adj = pick(D.OBJECT_ADJECTIVES);
        toks.push(artTok(adj.word)); toks.push(T(adj)); toks.push(T(o));
      } else {
        toks.push(artTok(o.word)); toks.push(T(o));
      }
      return makeSentence(toks);
    },
    function (ctx) {
      var a = pickExcluding(D.CREATURES, ctx.hero.word);
      ctx.animal = a;
      return makeSentence([T(ctx.hero), P('sees'), artTok(a.word), T(a)]);
    },
    function (ctx) {
      var f = pick(D.FOODS);
      ctx.food = f;
      return makeSentence([T(ctx.hero), P('finds')].concat(foodPhrase(f)));
    },
    function (ctx) {
      var toks = [T(ctx.hero), P('meets')];
      return makeSentence(toks.concat(friendTokens(ctx.friend)).concat([P('at'), P('the'), T(ctx.place2)]));
    }
  ];

  var ACTION = [
    function (ctx) {
      var o = ctx.object || pick(D.OBJECTS);
      ctx.object = o;
      return makeSentence([T(ctx.hero), P('plays'), P('with'), P('the'), T(o)]);
    },
    function (ctx) {
      var f = ctx.food || pick(D.FOODS);
      ctx.food = f;
      return makeSentence([T(ctx.hero), P('eats')].concat(foodPhrase(f)).concat([P('for'), P('lunch', '🍽️')]));
    },
    function (ctx) {
      return makeSentence([T(ctx.hero), P('runs', '🏃'), P('and'), P('plays'), P('in'), P('the'), T(ctx.place)]);
    },
    function (ctx) {
      var book = findByWord(D.OBJECTS, 'book');
      if (!ctx.object) ctx.object = book;
      return makeSentence([T(ctx.hero), P('sits'), P('and'), P('reads'), P('a'), T(book)]);
    },
    function (ctx) {
      return makeSentence([T(ctx.hero), P('sings'), P('a'), P('happy', '😊'), P('song', '🎵')]);
    }
  ];

  var MIDDLE = [
    function (ctx) {
      var toks = [T(ctx.hero), P('and')];
      return makeSentence(toks.concat(friendTokens(ctx.friend)).concat([P('go'), P('to'), P('the'), T(ctx.place2)]));
    },
    function (ctx) {
      var noun = ctx.object || ctx.food || findByWord(D.OBJECTS, 'book');
      var toks = [T(ctx.hero), P('shares'), P('the'), T(noun), P('with')];
      return makeSentence(toks.concat(friendTokens(ctx.friend)));
    },
    function (ctx) {
      return makeSentence([T(ctx.hero), P('looks'), P('at'), P('the'), T(ctx.place), P('and'), P('smiles', '😊')]);
    },
    function (ctx) {
      return makeSentence([T(ctx.hero), P('plays'), P('in'), P('the'), T(ctx.place2)]);
    }
  ];

  var ENDING = [
    function (ctx) { return makeSentence([T(ctx.hero), P('goes'), P('home'), P('for'), P('tea', '☕')]); },
    function () { return makeSentence([P('What'), artTok('happy'), P('happy', '😊'), P('day')], '!'); },
    function (ctx) { return makeSentence([T(ctx.hero), P('waves'), P('goodbye', '👋')]); },
    function (ctx) { return makeSentence([T(ctx.hero), P('laughs', '😆'), P('and'), P('claps', '👏')]); },
    function (ctx) {
      var tree = { word: 'tree', pic: '🌳', cat: 'object' };
      return makeSentence([T(ctx.hero), P('sleeps'), P('under'), P('a'), T(tree)]);
    },
    function (ctx) {
      var toks = [T(ctx.hero), P('says'), P('thank', '💛'), P('you'), P('to')];
      return makeSentence(toks.concat(friendTokens(ctx.friend)));
    }
  ];

  var lastStoryKey = null;
  function genStoryOnce() {
    var ctx = makeCtx();
    var sentences = [
      pick(INTRO)(ctx),
      pick(DISCOVERY)(ctx),
      pick(ACTION)(ctx)
    ];
    if (rand() < 0.5) sentences.push(pick(MIDDLE)(ctx));
    sentences.push(pick(ENDING)(ctx));
    var keys = [], i;
    for (i = 0; i < sentences.length; i++) keys.push(sentences[i].text);
    return {
      sentences: sentences,
      hero: ctx.hero,
      heroWord: ctx.hero.word,
      heroPic: ctx.hero.pic,
      key: keys.join(' | ')
    };
  }
  function genStory() {
    var story = genStoryOnce(), guard = 0;
    while (story.key === lastStoryKey && guard < 12) { story = genStoryOnce(); guard++; }
    lastStoryKey = story.key;
    return story;
  }

  /* -------- Fill-the-Missing-Word templates --------
     Each returns {tokens, entry, cat} where entry is the intended slot word.
     The slot token is found by entry word; the generator replaces it with
     a blank marker. Distractors come from the same-category bank only. */
  function idxOfWord(tokens, entry) {
    var i;
    for (i = 0; i < tokens.length; i++) if (tokens[i].w === entry.word) return i;
    return -1;
  }
  var CAT_BANKS = {
    food: function () { return D.FOODS; },
    object: function () { return D.OBJECTS; },
    animal: function () { return D.CREATURES; },
    place: function () { return D.PLACES; },
    objadj: function () { return D.OBJECT_ADJECTIVES; },
    weather: function () { return D.WEATHER_ADJECTIVES; }
  };
  var FILL = [
    function (ctx) {
      var f = pick(D.FOODS);
      var toks = [T(ctx.hero), P('eats')].concat(foodPhrase(f));
      return { tokens: toks, entry: f, cat: 'food' };
    },
    function (ctx) {
      var o = pick(D.OBJECTS);
      return { tokens: [T(ctx.hero), P('plays'), P('with'), artTok(o.word), T(o)], entry: o, cat: 'object' };
    },
    function (ctx) {
      var a = pickExcluding(D.CREATURES, ctx.hero.word);
      return { tokens: [T(ctx.hero), P('sees'), artTok(a.word), T(a)], entry: a, cat: 'animal' };
    },
    function (ctx) {
      var toks = [T(ctx.hero), P('goes'), P('to'), P('the'), T(ctx.place)];
      return { tokens: toks, entry: ctx.place, cat: 'place' };
    },
    function (ctx) {
      var o = pick(D.OBJECTS);
      var adj = pick(D.OBJECT_ADJECTIVES);
      var toks = [T(ctx.hero), P('finds'), artTok(adj.word), T(adj), T(o)];
      return { tokens: toks, entry: o, cat: 'object' };
    },
    function (ctx) {
      var o = pick(D.OBJECTS);
      var adj = pick(D.OBJECT_ADJECTIVES);
      var toks = [T(ctx.hero), P('finds'), artTok(adj.word), T(adj), T(o)];
      return { tokens: toks, entry: adj, cat: 'objadj' };
    },
    function (ctx) {
      var w = pick(D.WEATHER_ADJECTIVES);
      return { tokens: [P('It'), P('is'), artTok(w.word), T(w), P('day')], entry: w, cat: 'weather' };
    },
    function (ctx) {
      var f = pick(D.FOODS);
      var toks = [T(ctx.hero), P('has')].concat(foodPhrase(f)).concat([P('for'), P('lunch')]);
      return { tokens: toks, entry: f, cat: 'food' };
    },
    function (ctx) {
      var a = pickExcluding(D.CREATURES, ctx.hero.word);
      return { tokens: [T(ctx.hero), P('hears'), artTok(a.word), T(a)], entry: a, cat: 'animal' };
    },
    function (ctx) {
      var toks = [T(ctx.hero), P('and')];
      toks = toks.concat(friendTokens(ctx.friend)).concat([P('are'), P('at'), P('the'), T(ctx.place)]);
      return { tokens: toks, entry: ctx.place, cat: 'place' };
    }
  ];

  var lastFillKey = null;
  function genFillOnce() {
    var ctx = makeCtx();
    var ti = Math.floor(rand() * FILL.length);
    var built = FILL[ti](ctx);
    var tokens = built.tokens;
    var entry = built.entry;
    var blankIdx = idxOfWord(tokens, entry);
    if (blankIdx < 0) return null;
    /* The intended word must appear exactly once (the blank slot). */
    var count = 0, i;
    for (i = 0; i < tokens.length; i++) if (tokens[i].w === entry.word) count++;
    if (count !== 1) return null;
    var bank = CAT_BANKS[built.cat]();
    var pool = [];
    for (i = 0; i < bank.length; i++) {
      if (bank[i].word !== entry.word && bank[i].pic !== entry.pic) pool.push(bank[i]);
    }
    if (pool.length < 2) return null;
    var distractors = sample(pool, 2);
    /* Distractors must not duplicate each other's word or picture. */
    if (distractors[0].word === distractors[1].word || distractors[0].pic === distractors[1].pic) return null;
    var choices = [
      { word: entry.word, speak: entry.speak || entry.word, pic: entry.pic, correct: true }
    ];
    for (i = 0; i < distractors.length; i++) {
      choices.push({ word: distractors[i].word, speak: distractors[i].speak || distractors[i].word, pic: distractors[i].pic, correct: false });
    }
    choices = shuffle(choices);
    var displayTokens = tokens.slice();
    displayTokens[blankIdx] = { blank: true, w: '', speak: entry.speak || entry.word, pic: entry.pic, cat: built.cat, entry: entry };
    var before = [], after = [], j;
    for (j = 0; j < blankIdx; j++) before.push(tokens[j].speak);
    for (j = blankIdx + 1; j < tokens.length; j++) after.push(tokens[j].speak);
    var promptSpeak = before.join(' ') + ' ...' + (after.length ? ' ' + after.join(' ') + '.' : '') + ' Which word fits the picture?';
    return {
      tokens: displayTokens,
      solvedTokens: tokens,
      blankIndex: blankIdx,
      correct: { word: entry.word, speak: entry.speak || entry.word, pic: entry.pic },
      choices: choices,
      category: built.cat,
      templateIndex: ti,
      heroPic: ctx.hero.pic,
      heroWord: ctx.hero.word,
      cluePic: entry.pic,
      textSolved: sentenceText(tokens),
      textWithBlank: before.join(' ') + ' ...' + (after.length ? ' ' + after.join(' ') + '.' : ''),
      promptSpeak: promptSpeak,
      key: built.cat + ':' + entry.word + ':' + ti
    };
  }
  function genFill() {
    var out = genFillOnce(), guard = 0;
    while ((!out || out.key === lastFillKey) && guard < 20) { out = genFillOnce(); guard++; }
    if (out) lastFillKey = out.key;
    return out;
  }

  /* -------- Branching: two decision points per story -------- */
  function genBranchContext() { return makeCtx(); }
  function introSentence(ctx) { return pick(INTRO)(ctx); }

  var BRANCH1 = [
    {
      id: 'play',
      make: function (ctx) {
        var pool = [findByWord(D.OBJECTS, 'ball'), findByWord(D.OBJECTS, 'balloon'), findByWord(D.OBJECTS, 'drum')];
        var o = pick(pool);
        ctx.branchNoun = o;
        return {
          pic: o.pic, label: 'Play with ' + articleFor(o.word) + ' ' + o.word, say: 'Play with ' + articleFor(o.word) + ' ' + o.word,
          sentence: makeSentence([T(ctx.hero), P('plays'), P('with'), P('the'), T(o)]), noun: o
        };
      }
    },
    {
      id: 'eat',
      make: function (ctx) {
        var f = pick(D.FOODS);
        ctx.branchNoun = f;
        var labelWord = f.unc ? f.word : articleFor(f.word) + ' ' + f.word;
        return {
          pic: f.pic, label: 'Eat ' + labelWord, say: 'Eat ' + labelWord,
          sentence: makeSentence([T(ctx.hero), P('eats')].concat(foodPhrase(f))), noun: f
        };
      }
    },
    {
      id: 'meet',
      make: function (ctx) {
        var a = pickExcluding(D.CREATURES, ctx.hero.word);
        ctx.branchNoun = a;
        var labelWord = articleFor(a.word) + ' ' + a.word;
        return {
          pic: a.pic, label: 'Meet ' + labelWord, say: 'Meet ' + labelWord,
          sentence: makeSentence([T(ctx.hero), P('meets'), artTok(a.word), T(a)]), noun: a
        };
      }
    },
    {
      id: 'go',
      make: function (ctx) {
        var p = pickExcluding(D.PLACES, ctx.place.word);
        ctx.place2 = p;
        return {
          pic: p.pic, label: 'Go to the ' + p.word, say: 'Go to the ' + p.word,
          sentence: makeSentence([T(ctx.hero), P('goes'), P('to'), P('the'), T(p)]), noun: null
        };
      }
    },
    {
      id: 'read',
      make: function (ctx) {
        var book = findByWord(D.OBJECTS, 'book');
        ctx.branchNoun = book;
        return {
          pic: book.pic, label: 'Read a book', say: 'Read a book',
          sentence: makeSentence([T(ctx.hero), P('sits'), P('and'), P('reads'), P('a'), T(book)]), noun: book
        };
      }
    },
    {
      id: 'sing',
      make: function (ctx) {
        ctx.branchNoun = null;
        return {
          pic: '🎵', label: 'Sing a song', say: 'Sing a song',
          sentence: makeSentence([T(ctx.hero), P('sings'), P('a'), P('happy', '😊'), P('song', '🎵')]), noun: null
        };
      }
    }
  ];

  var ENDCHOICES = [
    {
      id: 'goodbye',
      make: function (ctx) {
        return { pic: '👋', label: 'Wave goodbye', say: 'Wave goodbye', sentence: makeSentence([T(ctx.hero), P('waves'), P('goodbye', '👋')]) };
      }
    },
    {
      id: 'home',
      make: function (ctx) {
        return { pic: '☕', label: 'Go home for tea', say: 'Go home for tea', sentence: makeSentence([T(ctx.hero), P('goes'), P('home'), P('for'), P('tea', '☕')]) };
      }
    },
    {
      id: 'share',
      make: function (ctx, choice) {
        var noun = (choice && choice.noun) || ctx.branchNoun;
        var toks;
        if (noun) {
          toks = [T(ctx.hero), P('shares'), P('the'), T(noun), P('with')];
          toks = toks.concat(friendTokens(ctx.friend));
        } else {
          toks = [T(ctx.hero), P('shares'), P('a'), P('smile', '😊'), P('with')];
          toks = toks.concat(friendTokens(ctx.friend));
        }
        return { pic: '🤝', label: 'Share it', say: 'Share it with a friend', sentence: makeSentence(toks) };
      }
    },
    {
      id: 'laugh',
      make: function (ctx) {
        return { pic: '😆', label: 'Laugh and clap', say: 'Laugh and clap', sentence: makeSentence([T(ctx.hero), P('laughs', '😆'), P('and'), P('claps', '👏')]) };
      }
    },
    {
      id: 'rest',
      make: function (ctx) {
        var tree = { word: 'tree', pic: '🌳', cat: 'object' };
        return { pic: '🌳', label: 'Rest under a tree', say: 'Rest under a tree', sentence: makeSentence([T(ctx.hero), P('rests'), P('under'), P('a'), T(tree)]) };
      }
    },
    {
      id: 'thanks',
      make: function (ctx) {
        var toks = [T(ctx.hero), P('says'), P('thank', '💛'), P('you'), P('to')];
        toks = toks.concat(friendTokens(ctx.friend));
        return { pic: '💛', label: 'Say thank you', say: 'Say thank you', sentence: makeSentence(toks) };
      }
    }
  ];

  function materialize(defs, ctx, choice) {
    var picked = sample(defs, 3);
    var out = [], i;
    for (i = 0; i < picked.length; i++) {
      var m = picked[i].make(ctx, choice);
      m.id = picked[i].id;
      out.push(m);
    }
    return out;
  }
  function makeBranch1Options(ctx) { return materialize(BRANCH1, ctx, null); }
  function makeEndOptions(ctx, choice) { return materialize(ENDCHOICES, ctx, choice || null); }

  /* Full branch exploration for the harness: every first choice x every
     ending choice, each with its materialised sentence. */
  function exploreBranches(ctx) {
    var out = [], i, j;
    for (i = 0; i < BRANCH1.length; i++) {
      var c1 = BRANCH1[i].make(ctx);
      c1.id = BRANCH1[i].id;
      var ends = [];
      for (j = 0; j < ENDCHOICES.length; j++) {
        var e = ENDCHOICES[j].make(ctx, c1);
        e.id = ENDCHOICES[j].id;
        ends.push(e);
      }
      out.push({ choice: c1, ends: ends });
    }
    return out;
  }

  global.TapStoryGen = {
    setSeed: setSeed,
    articleFor: articleFor,
    cap: cap,
    sentenceText: sentenceText,
    genStory: genStory,
    genStoryOnce: genStoryOnce,
    genFill: genFill,
    genFillOnce: genFillOnce,
    makeCtx: makeCtx,
    genBranchContext: genBranchContext,
    introSentence: introSentence,
    makeBranch1Options: makeBranch1Options,
    makeEndOptions: makeEndOptions,
    exploreBranches: exploreBranches,
    BANKS: {
      CHARACTERS: D.CHARACTERS, FOODS: D.FOODS, OBJECTS: D.OBJECTS,
      PLACES: D.PLACES, CREATURES: D.CREATURES,
      CAT_BANKS: CAT_BANKS
    },
    branch1Ids: BRANCH1.map(function (b) { return b.id; }),
    endIds: ENDCHOICES.map(function (e) { return e.id; })
  };
})(window);
