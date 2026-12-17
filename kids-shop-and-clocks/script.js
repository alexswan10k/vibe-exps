/* Shop & Clocks — plain JS, no build step, no dependencies. File:// safe. */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  /* Safari <=10: SVG elements may lack Element.closest; walk parents instead. */
  function closestUp(el, sel) {
    /* Safari 10: SVG elements may lack matches()/webkitMatchesSelector or
       throw when called. Never throw: fall back to tag/#id/.class/[attr]. */
    while (el && el.nodeType === 1) {
      var hit = false;
      try {
        var matches = el.matches || el.webkitMatchesSelector;
        if (matches) hit = !!matches.call(el, sel);
      } catch (e) { hit = false; }
      if (!hit) {
        try {
          var c = sel.charAt(0);
          if (c === '#') hit = el.id === sel.slice(1);
          else if (c === '.') {
            if (el.classList && el.classList.contains) hit = el.classList.contains(sel.slice(1));
            else {
              var cls = (el.className && el.className.baseVal !== undefined) ? el.className.baseVal : (el.className || '');
              hit = (' ' + String(cls) + ' ').indexOf(' ' + sel.slice(1) + ' ') >= 0;
            }
          } else if (c === '[') {
            var body = sel.slice(1, sel.length - 1).split('=');
            if (el.hasAttribute && el.hasAttribute(body[0])) {
              hit = body.length < 2 ? true : el.getAttribute(body[0]) === body[1].replace(/^["']|["']$/g, '');
            }
          } else {
            hit = ((el.tagName || el.localName || '') + '').toLowerCase() === String(sel).toLowerCase();
          }
        } catch (e2) { hit = false; }
      }
      if (hit) return el;
      el = el.parentNode;
    }
    return null;
  }
  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- storage (guarded) ---------------- */
  var STORE_KEY = 'kidsShopClocks.v1';
  function loadStore() {
    try {
      var raw = window.localStorage.getItem(STORE_KEY);
      if (raw) return JSON.parse(raw) || {};
    } catch (e) { /* private mode / file quirks */ }
    return {};
  }
  function saveStore() {
    try {
      window.localStorage.setItem(STORE_KEY, JSON.stringify({
        sound: S.sound, speech: S.speech, stars: S.stars,
        shopRound: S.shop.round, clockFlow: S.clock.flow
      }));
    } catch (e) { /* guarded */ }
  }
  var stored = loadStore();

  /* ---------------- state ---------------- */
  var S = {
    screen: 'home',
    sound: stored.sound !== false,
    speech: stored.speech !== false,
    unlocked: false,
    stars: typeof stored.stars === 'number' ? stored.stars : 0,
    lastSpeech: '',
    timers: [],
    shop: {
      round: typeof stored.shopRound === 'number' ? stored.shopRound : 0,
      stage: 'list', level: 0, keeper: null, shelf: [], listIds: [],
      basket: [], budget: null, paid: [], changeMode: false,
      changeNeeded: 0, changePaid: [], attempts: 0, hintCoin: null,
      usedChange: false, done: false
    },
    clock: {
      flow: typeof stored.clockFlow === 'number' ? stored.clockFlow : 0,
      mode: 'recognise', targetHour: 3, targetMinute: 0,
      choices: [], setHour: 12, setMinute: 0, attempts: 0, hint: false, done: false
    }
  };

  function shopLevel(round) { return round <= 1 ? 0 : (round <= 3 ? 1 : 2); }
  function later(ms, fn) { var id = window.setTimeout(fn, ms); S.timers.push(id); return id; }
  function clearTimers() { S.timers.forEach(function (id) { window.clearTimeout(id); }); S.timers = []; }

  /* ---------------- audio (only after first tap) ---------------- */
  var actx = null;
  function ensureAudio() {
    if (!S.sound) return null;
    try {
      if (!actx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        actx = new AC();
      }
      if (actx.state === 'suspended') actx.resume();
      return actx;
    } catch (e) { return null; }
  }
  function tone(freq, dur, type, delay, vol) {
    if (!S.unlocked || !S.sound) return;
    var ctx = ensureAudio(); if (!ctx) return;
    try {
      var t = ctx.currentTime + (delay || 0);
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(vol || 0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(ctx.destination);
      o.start(t); o.stop(t + dur + 0.02);
    } catch (e) { /* ignore */ }
  }
  function popSound() { tone(560, 0.12, 'triangle', 0, 0.14); }
  function clinkSound() { tone(2093, 0.09, 'triangle', 0, 0.12); tone(2637, 0.14, 'triangle', 0.05, 0.10); }
  function beepSound() { tone(880, 0.12, 'square', 0, 0.08); }
  function gentleSound() { tone(392, 0.16, 'sine', 0, 0.08); tone(440, 0.16, 'sine', 0.1, 0.06); }
  function successSound() { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.22, 'triangle', i * 0.11, 0.14); }); }

  function unlockOnGesture() {
    if (!S.unlocked) { S.unlocked = true; ensureAudio(); }
  }
  document.addEventListener('pointerdown', unlockOnGesture);
  document.addEventListener('touchstart', unlockOnGesture);

  /* ---------------- speech (guarded, only after first tap) ---------------- */

  /* Strip emoji/symbols from anything before it reaches speechSynthesis:
     display glyphs (Aa pairs, pictures, bullets) must never be scraped
     into an utterance. Digits and plain prose pass through unchanged. */
  function cleanSpeechText(t) {
    if (!t) return '';
    var s = String(t).replace(/[\u2018\u2019]/g, "'");
    s = s.replace(/[\uD800-\uDFFF]/g, ' ');
    s = s.replace(/[\u2600-\u27BF\uFE00-\uFE0F\u200D\u00B7\u2022\u2190-\u21FF\u2300-\u23FF\u2B00-\u2BFF]/g, ' ');
    s = s.replace(/&(?=\s|$)/g, ' and ');
    s = s.replace(/[\/+<>=\\|_~`^*#]/g, ' ');
    s = s.replace(/\s+/g, ' ').replace(/\s+([,.!?])/g, '$1').trim();
    return /[A-Za-z0-9]/.test(s) ? s : '';
  }
  function speak(text) {
    var clean = cleanSpeechText(text);
    S.lastSpeech = clean || text;
    var hint = $('#prompt-parent-hint');
    if (hint) hint.textContent = text;
    if (!S.unlocked || !S.speech || !clean) return;
    if (!('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(clean);
      u.rate = 0.95; u.pitch = 1.08; u.lang = 'en-GB';
      window.speechSynthesis.speak(u);
    } catch (e) { /* silent play still works */ }
  }

  /* ---------------- narratable text (tap to hear) ---------------- */
  function cleanText(t) { return (t || '').replace(/\s+/g, ' ').trim(); }
  function speakableText(el) {
    var d = el.getAttribute('data-speak-text');
    if (d) return d;
    var t = cleanText(el.textContent);
    var a = el.getAttribute('aria-label');
    if (a && !/[A-Za-z0-9]/.test(t)) return a; /* emoji-only display, e.g. list chips */
    return t || a || '';
  }
  function speakElement(el) { var t = speakableText(el); if (t) speak(t); }

  /* ---------------- prompt ---------------- */
  function setPrompt(opts) {
    $('#prompt-visual').innerHTML = opts.visual || '';
    $('#game-mascot-art').textContent = opts.mascot || '🧸';
    speak(opts.speakText || '');
    if (opts.parentText) $('#prompt-parent-hint').textContent = opts.parentText;
  }

  /* ---------------- stars & confetti ---------------- */
  function renderStars() {
    var ribbon = $('#star-ribbon');
    var n = Math.min(S.stars, 12);
    var html = '';
    for (var i = 0; i < n; i++) html += '<span aria-hidden="true">⭐</span>';
    ribbon.innerHTML = html;
    ribbon.setAttribute('aria-label', S.stars + ' stars');
  }
  function addStar() { S.stars++; saveStore(); renderStars(); }
  function confettiBurst() {
    if (reducedMotion) return;
    var canvas = $('#confetti-canvas'); if (!canvas || !canvas.getContext) return;
    var ctx2 = canvas.getContext('2d');
    canvas.width = window.innerWidth; canvas.height = window.innerHeight;
    var colors = ['#f59e0b', '#22c55e', '#38bdf8', '#f472b6', '#8b5cf6', '#eab308'];
    var parts = [];
    for (var i = 0; i < 90; i++) {
      parts.push({
        x: window.innerWidth / 2 + (Math.random() - 0.5) * window.innerWidth * 0.5,
        y: window.innerHeight * 0.35,
        vx: (Math.random() - 0.5) * 9, vy: -(Math.random() * 9 + 4),
        s: 6 + Math.random() * 7, c: colors[i % colors.length], r: Math.random() * Math.PI
      });
    }
    var start = Date.now();
    function frame() {
      var elapsed = Date.now() - start;
      ctx2.clearRect(0, 0, canvas.width, canvas.height);
      parts.forEach(function (p) {
        p.x += p.vx; p.y += p.vy; p.vy += 0.22; p.r += 0.08;
        ctx2.save(); ctx2.translate(p.x, p.y); ctx2.rotate(p.r);
        ctx2.fillStyle = p.c; ctx2.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.6);
        ctx2.restore();
      });
      if (elapsed < 1300) window.requestAnimationFrame(frame);
      else ctx2.clearRect(0, 0, canvas.width, canvas.height);
    }
    window.requestAnimationFrame(frame);
  }

  /* ---------------- helpers ---------------- */
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function randInt(min, max) { return min + Math.floor(Math.random() * (max - min + 1)); }
  function pickN(arr, n) { return shuffle(arr).slice(0, n); }
  function dotsHTML(n) {
    if (!n) return '<span class="dots" aria-hidden="true"></span>';
    var s = '<span class="dots" aria-hidden="true">';
    for (var i = 0; i < n; i++) s += '<i></i>';
    return s + '</span>';
  }
  function showDotScaffold(price) {
    var lv = S.shop.level;
    if (lv === 0) return price;
    if (lv === 1 && price <= 4) return price;
    return 0;
  }
  function wiggleEl(elm) {
    if (!elm) return;
    elm.classList.remove('wiggle');
    void elm.offsetWidth;
    elm.classList.add('wiggle');
  }
  function basketTotal() {
    return S.shop.basket.reduce(function (sum, idx) { return sum + S.shop.shelf[idx].price; }, 0);
  }
  function paidTotalOf(coins) { return coins.reduce(function (a, b) { return a + b; }, 0); }

  /* ================= TOY SHOP ================= */
  var TOYS = [
    { id: 'teddy', emoji: '🧸', name: 'teddy' },
    { id: 'ball', emoji: '⚽', name: 'ball' },
    { id: 'car', emoji: '🚗', name: 'car' },
    { id: 'drum', emoji: '🥁', name: 'drum' },
    { id: 'kite', emoji: '🪁', name: 'kite' },
    { id: 'robot', emoji: '🤖', name: 'robot' },
    { id: 'rocket', emoji: '🚀', name: 'rocket' },
    { id: 'train', emoji: '🚂', name: 'train' },
    { id: 'guitar', emoji: '🎸', name: 'guitar' },
    { id: 'blocks', emoji: '🧱', name: 'blocks' },
    { id: 'balloon', emoji: '🎈', name: 'balloon' },
    { id: 'duck', emoji: '🦆', name: 'duck' },
    { id: 'umbrella', emoji: '☂️', name: 'umbrella' },
    { id: 'violin', emoji: '🎻', name: 'violin' }
  ];
  var KEEPERS = [
    { emoji: '👩🏾', name: 'Amara' },
    { emoji: '🧑🏻', name: 'Leo' },
    { emoji: '👨🏿', name: 'Sam' },
    { emoji: '👵🏽', name: 'Rosa' },
    { emoji: '🧑🏾', name: 'Kai' },
    { emoji: '👩🏻', name: 'Mia' }
  ];
  var COINS = [1, 2, 5, 10, 20];
  var COIN_CLASS = { 1: 'coin-1', 2: 'coin-2', 5: 'coin-5', 10: 'coin-10', 20: 'coin-20' };
  /* Real UK coins: 1p/2p copper, 5p/10p/20p silver; 20p is seven-sided.
     Diameters (mm): 1p 20.3, 2p 25.9, 5p 18.5, 10p 24.5, 20p 21.4 — scaled x2.9 for children. */
  var COIN_META = {
    1: { mm: 20.3, fill: '#c47a4a', edge: '#9a5527', ink: '#4a2410' },
    2: { mm: 25.9, fill: '#d8935c', edge: '#a35f2c', ink: '#4a2410' },
    5: { mm: 18.5, fill: '#c7cfd6', edge: '#8a97a3', ink: '#334155' },
    10: { mm: 24.5, fill: '#d3dae0', edge: '#93a3b0', ink: '#334155' },
    20: { mm: 21.4, fill: '#e2e8ee', edge: '#9fb0bd', ink: '#334155' }
  };
  function heptagonPoints(r) {
    var pts = [];
    for (var i = 0; i < 7; i++) {
      var a = (Math.PI * 2 * i / 7) - Math.PI / 2;
      pts.push((50 + r * Math.cos(a)).toFixed(1) + ',' + (50 + r * Math.sin(a)).toFixed(1));
    }
    return pts.join(' ');
  }
  function coinSVG(v) {
    var m = COIN_META[v];
    if (!m) return '';
    var px = Math.round(m.mm * 2.9);
    var shape, beaded;
    if (v === 20) {
      shape = '<polygon points="' + heptagonPoints(47) + '" fill="' + m.fill + '" stroke="' + m.edge + '" stroke-width="4" stroke-linejoin="round"/>';
      beaded = '<polygon points="' + heptagonPoints(38) + '" fill="none" stroke="' + m.ink + '" stroke-width="3" stroke-dasharray="0.1 5" stroke-linecap="round" opacity="0.55"/>';
    } else {
      shape = '<circle cx="50" cy="50" r="47" fill="' + m.fill + '" stroke="' + m.edge + '" stroke-width="4"/>';
      beaded = '<circle cx="50" cy="50" r="38" fill="none" stroke="' + m.ink + '" stroke-width="3" stroke-dasharray="0.1 5" stroke-linecap="round" opacity="0.55"/>';
    }
    var fs = String(v).length > 1 ? 27 : 32;
    return '<svg class="coin-svg coin-svg-' + v + '" viewBox="0 0 100 100" width="' + px + '" height="' + px + '" aria-hidden="true" focusable="false">' +
      shape + beaded +
      '<circle cx="50" cy="50" r="31" fill="none" stroke="' + m.edge + '" stroke-width="2" opacity="0.7"/>' +
      '<text x="50" y="56" text-anchor="middle" font-size="' + fs + '" font-weight="900" fill="' + m.ink + '" font-family="inherit">' + v + '</text>' +
      '<text x="50" y="74" text-anchor="middle" font-size="17" font-weight="900" fill="' + m.ink + '" font-family="inherit">p</text></svg>';
  }

  function makeDeck(items) {
    var deck = shuffle(items.slice());
    var last = null;
    return {
      next: function () {
        if (!deck.length) {
          deck = shuffle(items.slice());
          if (deck.length > 1 && last !== null && deck[0] === last) {
            var tmp = deck[0]; deck[0] = deck[1]; deck[1] = tmp;
          }
        }
        last = deck.shift();
        return last;
      }
    };
  }
  var clockFlowDeck = null;
  function nextClockFlow() {
    if (!clockFlowDeck) clockFlowDeck = makeDeck([0, 1, 2, 3, 4, 5]);
    return clockFlowDeck.next();
  }

  /* By-construction feasible round data: prices are assigned first, then
     the list (and budget on level 2) is derived from combos that provably
     fit, so every generated round is solvable. Exact payment is always
     feasible with UK coins (1p exists) to 20p and beyond. */
  function genPricesFeasible(level) {
    var lo = level === 0 ? 2 : (level === 1 ? 3 : 2);
    var hi = level === 0 ? 5 : (level === 1 ? 7 : 9);
    var prices = [];
    var want = level === 0 ? 2 : (level === 2 ? 2 : (Math.random() < 0.5 ? 2 : 3));
    var listIds = null;
    var budget = null;
    var tries, i, idxs, sum;
    for (tries = 0; tries < 60 && !listIds; tries++) {
      prices = [];
      for (i = 0; i < 6; i++) prices.push(randInt(lo, hi));
      idxs = shuffle([0, 1, 2, 3, 4, 5]).slice(0, want);
      sum = 0;
      for (i = 0; i < idxs.length; i++) sum += prices[idxs[i]];
      if (level === 0 && sum >= 4 && sum <= 10) listIds = idxs;
      else if (level === 1 && sum >= 8 && sum <= 16) listIds = idxs;
      else if (level === 2) listIds = idxs;
    }
    if (!listIds) {
      prices = [2, 3, 4, 5, 6, 7];
      listIds = [0, 1];
      sum = 5;
    }
    if (level === 2) {
      // Cap the list pair so a budget from [10,12,15] can always cover it
      // while a non-list temptation pair can still exceed that budget.
      var capGuard = 0;
      var capSum = 0;
      for (var ci = 0; ci < listIds.length; ci++) capSum += prices[listIds[ci]];
      while (capSum > 14 && capGuard++ < 40) {
        for (var cj = 0; cj < listIds.length; cj++) {
          if (prices[listIds[cj]] > 2) prices[listIds[cj]] -= 1;
        }
        capSum = 0;
        for (var ck2 = 0; ck2 < listIds.length; ck2++) capSum += prices[listIds[ck2]];
      }
      var listSum = 0;
      for (i = 0; i < listIds.length; i++) listSum += prices[listIds[i]];
      var options = [10, 12, 15].filter(function (b) { return b >= listSum; });
      budget = options.length ? options[randInt(0, options.length - 1)] : Math.max(10, listSum);
      // Temptation: ensure the two priciest shelf toys together exceed the
      // budget while the list pair still fits (adjust non-list prices only).
      var byDesc = [0, 1, 2, 3, 4, 5].sort(function (a, b) { return prices[b] - prices[a]; });
      var nonList = byDesc.filter(function (ix) { return listIds.indexOf(ix) < 0; });
      var guard = 0;
      while (nonList.length >= 2 && prices[nonList[0]] + prices[nonList[1]] <= budget && guard < 20) {
        if (prices[nonList[0]] < 9) prices[nonList[0]] += 1;
        else if (prices[nonList[1]] < 9) prices[nonList[1]] += 1;
        else break;
        guard += 1;
      }
    }
    return { prices: prices, listIds: listIds, budget: budget };
  }

  function genShopRound(levelOverride) {
    var sh = S.shop;
    sh.level = (typeof levelOverride === 'number') ? levelOverride : shopLevel(sh.round);
    sh.keeper = KEEPERS[randInt(0, KEEPERS.length - 1)];
    var chosen = pickN(TOYS, 6);
    var gen = genPricesFeasible(sh.level);
    sh.shelf = chosen.map(function (toy, ix) { return { toy: toy, price: gen.prices[ix] }; });
    sh.basket = []; sh.paid = []; sh.changeMode = false; sh.changeNeeded = 0;
    sh.changePaid = []; sh.attempts = 0; sh.hintCoin = null; sh.usedChange = false; sh.done = false;
    sh.stage = 'list';
    if (sh.level === 2) {
      sh.budget = gen.budget;
      sh.listIds = gen.listIds;
    } else {
      sh.budget = null;
      sh.listIds = gen.listIds;
    }
    return sh;
  }

  function listSpeechText() {
    var sh = S.shop;
    if (sh.level === 2) return 'You have ' + sh.budget + 'p. Buy 2 toys for your basket.';
    var names = sh.listIds.map(function (i) { return sh.shelf[i].toy.name; });
    if (names.length === 2) return 'Buy the ' + names[0] + ' and the ' + names[1] + '.';
    return 'Buy the ' + names[0] + ', the ' + names[1] + ' and the ' + names[2] + '.';
  }

  function firstMissingListIdx() {
    var sh = S.shop;
    for (var k = 0; k < sh.listIds.length; k++) {
      if (sh.basket.indexOf(sh.listIds[k]) === -1) return sh.listIds[k];
    }
    return -1;
  }
  function listComplete() {
    var sh = S.shop;
    if (sh.level === 2) return sh.basket.length >= 2;
    return firstMissingListIdx() === -1;
  }

  function renderShopList(speakOverride) {
    var sh = S.shop;
    var total = basketTotal();
    var missing = firstMissingListIdx();
    var headHTML;
    if (sh.level === 2) {
      headHTML = '<div class="purse-card"><span class="list-lab speakable" tabindex="0" role="button" aria-label="Hear: your purse" data-speak-key="1">💰 Your purse</span> <span class="purse-amount speakable" tabindex="0" role="button" aria-label="Hear: you have ' + sh.budget + 'p" data-speak-key="1" data-speak-text="You have ' + sh.budget + 'p">' + sh.budget + 'p</span> ' +
        '<span style="font-size:34px" aria-hidden="true">🪙</span>' +
        '<span class="parent-caption speakable" style="display:block">Buy any 2 toys. Basket must not cost more than ' + sh.budget + 'p.</span></div>';
    } else {
      var chips = sh.listIds.map(function (i) {
        var done = sh.basket.indexOf(i) !== -1;
        return '<span class="list-chip speakable' + (done ? ' done' : '') + '" aria-label="' + sh.shelf[i].toy.name + (done ? ' in basket' : '') + '" data-speak-text="' + sh.shelf[i].toy.name + (done ? ' in basket' : ' on your list') + '">' +
          sh.shelf[i].toy.emoji + (done ? '<span class="tick">✓</span>' : '') + '</span>';
      }).join('');
      headHTML = '<div class="list-card"><div class="list-row"><span class="list-lab speakable" tabindex="0" role="button" aria-label="Hear: shopping list" data-speak-key="1">🛒 Shopping list</span>' + chips + '</div></div>';
    }

    var toyHTML = sh.shelf.map(function (item, idx) {
      var inBasket = sh.basket.indexOf(idx) !== -1;
      var hint = (sh.hintWish === idx);
      return '<button type="button" class="toy-card' + (inBasket ? ' in-basket' : '') + (hint ? ' hint-pulse' : '') +
        '" data-action="toy" data-idx="' + idx + '" data-testid="toy-card" aria-label="' + item.toy.name + ', ' + item.price + 'p">' +
        '<span class="toy-emoji" aria-hidden="true">' + item.toy.emoji + '</span>' +
        '<span class="price-tag">' + item.price + 'p</span>' +
        dotsHTML(showDotScaffold(item.price)) +
        (inBasket ? '<span class="in-badge">in basket ✓</span>' : '') +
        '</button>';
    }).join('');

    var slots = [];
    var slotCount = sh.level === 2 ? 2 : sh.listIds.length;
    for (var s = 0; s < slotCount; s++) {
      if (s < sh.basket.length) {
        var it = sh.shelf[sh.basket[s]];
        slots.push('<button type="button" class="basket-slot" data-action="remove-toy" data-idx="' + sh.basket[s] +
          '" data-testid="basket-slot" aria-label="' + it.toy.name + ' in basket. Tap to take it out.">' +
          it.toy.emoji + '<span class="slot-price">' + it.price + 'p</span><span style="font-size:18px" aria-hidden="true">🗑️</span></button>');
      } else {
        slots.push('<span class="basket-slot empty" aria-hidden="true">🧺</span>');
      }
    }
    var eqHTML;
    if (!sh.basket.length) {
      eqHTML = '<span class="eq-total">0p</span>';
    } else {
      var parts = sh.basket.map(function (idx) { return '<span class="eq-chip">' + sh.shelf[idx].price + 'p</span>'; }).join('<span aria-hidden="true">+</span>');
      eqHTML = parts + '<span aria-hidden="true">=</span><span class="eq-total">' + total + 'p</span>';
    }
    var budgetHTML = '';
    if (sh.level === 2) {
      var pct = Math.min(100, Math.round(total / sh.budget * 100));
      budgetHTML = '<span class="parent-caption speakable">' + total + 'p of ' + sh.budget + 'p' + (total > sh.budget ? ' — more than your purse!' : '') + '</span>' +
        '<span class="budget-bar" aria-hidden="true"><span class="budget-fill' + (total > sh.budget ? ' over' : '') + '" style="display:block;width:' + pct + '%"></span></span>';
    }
    var ready = listComplete();
    var nextHTML = '<button type="button" class="big-action-btn go' + (ready ? ' hint-pulse' : ' locked') +
      '" data-action="goto-till" data-testid="goto-till" aria-label="Go to the till">🧾 Go to the till</button>';

    $('#play-stage').innerHTML =
      '<div class="shop-layout">' + headHTML +
      '<div class="shelf" role="group" aria-label="Toy shelf">' + toyHTML + '</div>' +
      '<div class="basket-panel"><div class="basket-row"><div class="basket-slots" aria-label="Basket">' + slots.join('') + '</div>' +
      '<div class="basket-total" data-testid="basket-total">' + budgetHTML + '<div class="eq-row speakable">' + eqHTML + '</div>' +
      '<span class="parent-caption speakable">Basket total</span></div></div></div>' +
      '<div class="shop-next-row">' + nextHTML + '</div></div>';

    var visual;
    if (sh.level === 2) {
      visual = '<span style="font-size:44px" aria-hidden="true">💰</span><span class="pnum">' + sh.budget + 'p</span><span style="font-size:44px" aria-hidden="true">🧸</span>';
    } else {
      visual = sh.listIds.map(function (i) { return '<span style="font-size:44px" aria-hidden="true">' + sh.shelf[i].toy.emoji + '</span>'; }).join('');
    }
    setPrompt({
      visual: visual, mascot: sh.keeper.emoji,
      speakText: speakOverride || listSpeechText(),
      parentText: (speakOverride || listSpeechText()) + ' Tap picture again to repeat · ' + sh.keeper.name + ' is the shopkeeper.'
    });
  }

  function renderShopTill(speakOverride) {
    var sh = S.shop;
    var total = basketTotal();
    var paid = paidTotalOf(sh.paid);
    var pct = total ? Math.min(100, Math.round(paid / total * 100)) : 0;
    var exact = paid === total;

    var scanHTML = '<span class="keeper-face" aria-hidden="true">' + sh.keeper.emoji + '</span>' +
      sh.basket.map(function (idx, k) {
        var it = sh.shelf[idx];
        return '<span class="scan-item speakable" data-scan="' + k + '" data-speak-text="' + it.toy.name + ', ' + it.price + 'p"><span aria-hidden="true">' + it.toy.emoji +
          '</span><span class="scan-price">' + it.price + 'p</span></span>';
      }).join('');

    var stackHTML;
    if (sh.paid.length) {
      stackHTML = sh.paid.map(function (v) {
        return '<span class="stack-coin speakable' + (v >= 5 ? ' stack-silver' : '') + (v === 20 ? ' stack-20' : '') + '" style="background:' + coinColor(v) + '">' + v + 'p</span>';
      }).join('');
    } else {
      stackHTML = '<span class="stack-empty" aria-hidden="true">🪙</span><span class="parent-caption speakable">Tap coins to pay</span>';
    }

    var changeHTML = '';
    if (sh.changeMode) {
      var cPaid = paidTotalOf(sh.changePaid);
      var cStack = sh.changePaid.length
        ? sh.changePaid.map(function (v) { return '<span class="stack-coin speakable' + (v >= 5 ? ' stack-silver' : '') + (v === 20 ? ' stack-20' : '') + '" style="background:' + coinColor(v) + '">' + v + 'p</span>'; }).join('')
        : '<span class="stack-empty" aria-hidden="true">🪙</span>';
      changeHTML = '<div class="change-card" data-testid="change-card"><span style="font-size:36px" aria-hidden="true">💸</span>' +
        '<span class="speakable">Your change:</span><span class="change-num speakable">' + sh.changeNeeded + 'p</span><span class="coin-stack">' + cStack + '</span>' +
        '<span class="parent-caption speakable">You paid ' + cPaid + 'p of ' + sh.changeNeeded + 'p change</span></div>';
    }

    var coinsHTML = COINS.map(function (v) {
      return '<button type="button" class="coin-btn ' + COIN_CLASS[v] + (sh.hintCoin === v ? ' hint-pulse' : '') +
        '" data-action="coin" data-coin="' + v + '" data-testid="coin-' + v + '" aria-label="' + v + 'p coin">' +
        coinSVG(v) + '</button>';
    }).join('');

    /* totals/progress/change/coin-area wrapped in .till-left so short
       landscape (vp-short) can put that column beside the coin column
       (pass 2: flat flex rows cannot span, the coin row fell below). */
    $('#play-stage').innerHTML =
      '<div class="till-layout">' +
      '<div class="scan-row" aria-label="Items at the till">' + scanHTML + '</div>' +
      '<div class="till-main"><div class="till-left">' +
      '<div class="totals-row">' +
        '<div class="num-card cost-card" data-testid="cost-card"><span class="num-lab speakable">🧾 BASKET COSTS</span><span class="num-big speakable">' + total + 'p</span></div>' +
        '<div class="num-card paid-card' + (exact ? ' exact' : '') + '" data-testid="paid-card"><span class="num-lab speakable">🪙 YOU PAY</span><span class="num-big speakable">' + paid + 'p</span></div>' +
      '</div>' +
      '<div class="progress-wrap"><div class="progress-bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + total + '" aria-valuenow="' + Math.min(paid, total) + '" aria-label="Paid so far"><div class="progress-fill" style="width:' + pct + '%"></div></div></div>' +
      changeHTML +
      '<div class="coin-area"><div class="coin-stack" data-testid="coin-stack">' + stackHTML + '</div>' +
        '<button type="button" class="takeback-btn" data-action="takeback-coin" data-testid="takeback-coin" aria-label="Take back the last coin">↩️ Take back a coin</button></div>' +
      '</div>' +
      '<div class="coin-row" role="group" aria-label="Purse coins">' + coinsHTML + '</div>' +
      '</div></div>';

    var visual = '<span style="font-size:40px" aria-hidden="true">🧾</span><span class="pnum">' + total + 'p</span><span style="font-size:40px" aria-hidden="true">🪙</span>';
    var remain = total - paid;
    var speakText;
    if (sh.changeMode) {
      speakText = 'Here is your change. Tap coins to make ' + sh.changeNeeded + 'p.';
    } else if (paid === 0) {
      speakText = 'At the till. The basket costs ' + total + 'p. Tap coins to pay ' + total + 'p.';
    } else {
      speakText = 'You have paid ' + paid + 'p. You need ' + remain + 'p more.';
    }
    if (speakOverride) speakText = speakOverride;
    setPrompt({
      visual: visual, mascot: sh.keeper.emoji, speakText: speakText,
      parentText: speakText + ' Paid total must equal basket total.'
    });

    // scanner beeps, one per item
    sh.basket.forEach(function (_, k) {
      later(300 + k * (reducedMotion ? 60 : 340), function () {
        var el = document.querySelector('[data-scan="' + k + '"]');
        if (el) el.classList.add('scanned');
        beepSound();
      });
    });
    scheduleTillHint();
  }

  function coinColor(v) { return { 1: '#b46a3c', 2: '#d8935c', 5: '#aeb9c2', 10: '#c3ccd4', 20: '#9fb0bd' }[v] || '#94a3b8'; }
  function suggestCoin(amount) {
    var desc = [20, 10, 5, 2, 1];
    for (var i = 0; i < desc.length; i++) if (desc[i] <= amount) return desc[i];
    return 1;
  }
  var tillHintTimer = null;
  function scheduleTillHint() {
    if (tillHintTimer) window.clearTimeout(tillHintTimer);
    tillHintTimer = later(9000, function () {
      var sh = S.shop;
      if (S.screen !== 'game' || sh.stage !== 'till' || sh.done) return;
      if (sh.changeMode) {
        var rem = sh.changeNeeded - paidTotalOf(sh.changePaid);
        if (rem > 0) { sh.hintCoin = suggestCoin(rem); renderShopTill(); }
      } else {
        var rem2 = basketTotal() - paidTotalOf(sh.paid);
        if (rem2 > 0) { sh.hintCoin = suggestCoin(rem2); renderShopTill(); }
      }
    });
  }

  function renderShopDone() {
    var sh = S.shop;
    var total = basketTotal();
    var toys = sh.basket.map(function (idx) { return '<span class="bag-toy" aria-hidden="true">' + sh.shelf[idx].toy.emoji + '</span>'; }).join('');
    var lines = sh.basket.map(function (idx) {
      var it = sh.shelf[idx];
      return '<div class="receipt-line speakable" data-speak-text="' + it.toy.name + ', ' + it.price + 'p"><span aria-hidden="true">' + it.toy.emoji + ' ' + it.toy.name + '</span><span class="r-price">' + it.price + 'p</span></div>';
    }).join('');
    var changeLine = sh.usedChange
      ? '<div class="receipt-line"><span aria-hidden="true">💸 change</span><span class="r-price">-' + sh.changeNeeded + 'p</span></div>' : '';
    $('#play-stage').innerHTML =
      '<div class="done-layout">' +
      '<div class="bag-stage" aria-hidden="true">' + toys + '<span class="bag-emoji">🛍️</span></div>' +
      '<div class="receipt" data-testid="receipt"><div class="receipt-title speakable">🧾 THANK YOU!</div>' + lines + changeLine +
        '<div class="receipt-total speakable"><span>Total paid</span><span>' + total + 'p</span></div>' +
        '<div class="receipt-stars" aria-hidden="true">⭐⭐⭐</div></div>' +
      '<button type="button" class="big-action-btn again" data-action="shop-again" data-testid="shop-again" aria-label="Play shop again">🔁 Again!</button>' +
      '</div>';
    setPrompt({
      visual: '<span style="font-size:44px" aria-hidden="true">🛍️</span><span class="pnum">' + total + 'p</span><span style="font-size:40px" aria-hidden="true">⭐</span>',
      mascot: sh.keeper.emoji,
      speakText: 'Thank you! You paid ' + total + 'p. Your toys are bagged. Great counting!',
      parentText: 'Paid exact ' + total + 'p with coins ' + sh.paid.join('+') + (sh.usedChange ? ' · change ' + sh.changeNeeded + 'p counted' : '') + '.'
    });
  }

  function renderShop() {
    var sh = S.shop;
    if (sh.stage === 'till') renderShopTill();
    else if (sh.stage === 'done') renderShopDone();
    else renderShopList();
  }

  function shopAddToy(idx, cardEl) {
    var sh = S.shop;
    var item = sh.shelf[idx];
    if (sh.basket.indexOf(idx) !== -1) {
      wiggleEl(cardEl); gentleSound();
      speak('The ' + item.toy.name + ' is already in your basket.');
      return;
    }
    if (sh.level === 2) {
      if (sh.basket.length >= 2) {
        wiggleEl(cardEl); gentleSound();
        speak('Your basket has 2 toys. Go to the till, or take one out to choose a different toy.');
        return;
      }
      var wouldBe = basketTotal() + item.price;
      if (wouldBe > sh.budget) {
        wiggleEl(cardEl); gentleSound();
        var totalEl = document.querySelector('[data-testid="basket-total"]');
        wiggleEl(totalEl);
        speak(wouldBe + 'p is more than ' + sh.budget + 'p. That is too much for your purse. Try a cheaper toy.');
        return;
      }
      var before2 = basketTotal();
      sh.basket.push(idx);
      popSound();
      var addMsg2 = before2 === 0
        ? 'The ' + item.toy.name + ' costs ' + item.price + 'p. Basket is ' + basketTotal() + 'p.'
        : before2 + ' and ' + item.price + ' more makes ' + basketTotal() + 'p.';
      if (listComplete()) addMsg2 = 'Basket is full! ' + basketTotal() + 'p. Go to the till to pay.';
      sh.hintWish = -1;
      renderShopList(addMsg2);
      return;
    }
    // list mode
    if (sh.listIds.indexOf(idx) === -1) {
      wiggleEl(cardEl); gentleSound();
      sh.attempts++;
      if (sh.attempts >= 1) {
        sh.hintWish = firstMissingListIdx();
        var needName = sh.shelf[sh.hintWish].toy.name;
        renderShopList('We need the ' + needName + '. Look for that picture.');
        return;
      }
      speak('We need the toys on your list.');
      return;
    }
    var before = basketTotal();
    sh.basket.push(idx);
    popSound();
    sh.hintWish = -1;
    var addMsg = before === 0
      ? 'The ' + item.toy.name + ' costs ' + item.price + 'p. Now the basket is ' + item.price + 'p.'
      : before + ' and ' + item.price + ' more makes ' + basketTotal() + 'p.';
    if (listComplete()) addMsg = 'All toys found! Basket is ' + basketTotal() + 'p. Go to the till.';
    renderShopList(addMsg);
  }

  function shopRemoveToy(basketPosByIdx) {
    var sh = S.shop;
    var pos = sh.basket.indexOf(basketPosByIdx);
    if (pos === -1) return;
    var item = sh.shelf[basketPosByIdx];
    sh.basket.splice(pos, 1);
    popSound();
    renderShopList(sh.basket.length
      ? 'Took the ' + item.toy.name + ' out. Basket is now ' + basketTotal() + 'p.'
      : 'Took the ' + item.toy.name + ' out. Basket is empty.');
  }

  function shopCoinTap(v, btnEl) {
    var sh = S.shop;
    if (sh.done || sh.stage !== 'till') return;
    if (sh.hintCoin) sh.hintCoin = null;
    var total = basketTotal();

    if (sh.changeMode) {
      var cPaid = paidTotalOf(sh.changePaid);
      if (cPaid + v > sh.changeNeeded) {
        wiggleEl(btnEl); gentleSound(); sh.attempts++;
        var tooMsg = 'That is too much change. You need ' + (sh.changeNeeded - cPaid) + 'p more change.';
        if (sh.attempts >= 1) { sh.hintCoin = suggestCoin(sh.changeNeeded - cPaid); renderShopTill(tooMsg); } else speak(tooMsg);
        return;
      }
      sh.changePaid.push(v); clinkSound(); sh.attempts = 0;
      var nc = paidTotalOf(sh.changePaid);
      if (nc === sh.changeNeeded) { finishShop(); return; }
      renderShopTill(v + 'p coin. Change so far ' + nc + 'p. You need ' + (sh.changeNeeded - nc) + 'p more.');
      return;
    }

    var paid = paidTotalOf(sh.paid);
    if (paid + v > total) {
      // simple change moment: one bigger coin (10p or 20p) for a cheaper basket, change <= 9p
      var changeDue = v - total;
      if (paid === 0 && v > total && changeDue >= 1 && changeDue <= 9) {
        sh.paid = [v]; sh.changeMode = true; sh.usedChange = true;
        sh.changeNeeded = changeDue; sh.changePaid = [];
        clinkSound();
        renderShopTill(v + 'p coin! The basket is ' + total + 'p, so your change is ' + changeDue + 'p. Tap coins to count your change.');
        return;
      }
      wiggleEl(btnEl); gentleSound(); sh.attempts++;
      var need = total - paid;
      var tooBigMsg = 'Too much. You need ' + need + 'p more. A ' + v + 'p coin is too big.';
      if (sh.attempts >= 1) { sh.hintCoin = suggestCoin(need); renderShopTill(tooBigMsg); } else speak(tooBigMsg);
      return;
    }
    sh.paid.push(v); clinkSound(); sh.attempts = 0;
    var nowPaid = paidTotalOf(sh.paid);
    if (nowPaid === total) { beepSound(); later(220, finishShop); return; }
    renderShopTill(v + 'p coin. You have paid ' + nowPaid + 'p. You need ' + (total - nowPaid) + 'p more.');
  }

  function finishShop() {
    var sh = S.shop;
    sh.done = true; sh.stage = 'done';
    beepSound(); successSound(); addStar(); confettiBurst();
    sh.round++; saveStore();
    renderShopDone();
  }

  function startShop(levelOverride) {
    clearTimers();
    if (tillHintTimer) { window.clearTimeout(tillHintTimer); tillHintTimer = null; }
    if (typeof levelOverride === 'number') {
      S.shop.round = levelOverride === 0 ? 0 : (levelOverride === 1 ? 2 : 4);
    }
    genShopRound(levelOverride);
    S.shop.hintWish = -1;
    showScreen('game');
    renderShopList();
  }

  /* ================= CLOCK ================= */
  var FLOW = ['oclock-rec', 'oclock-set', 'half-rec', 'half-set', 'quarter-rec', 'quarter-set'];
  var ROUTINES = [
    { hour: 7, emoji: '🌅', label: 'Wake up', sky: '☀️', hourWord: '7' },
    { hour: 8, emoji: '🍳', label: 'Breakfast', sky: '☀️', hourWord: '8' },
    { hour: 9, emoji: '🎒', label: 'School', sky: '☀️', hourWord: '9' },
    { hour: 10, emoji: '⚽', label: 'Play', sky: '☀️', hourWord: '10' },
    { hour: 12, emoji: '🍞', label: 'Lunch', sky: '☀️', hourWord: '12' },
    { hour: 3, emoji: '🍎', label: 'Snack', sky: '☀️', hourWord: '3' },
    { hour: 4, emoji: '🌳', label: 'Park', sky: '☀️', hourWord: '4' },
    { hour: 6, emoji: '🍽️', label: 'Tea time', sky: '🌙', hourWord: '6' },
    { hour: 7, emoji: '🛏️', label: 'Bedtime', sky: '🌙', hourWord: '7' }
  ];
  function routineFor(hour, minute) {
    for (var i = 0; i < ROUTINES.length; i++) if (ROUTINES[i].hour === hour) return ROUTINES[i];
    return { hour: hour, emoji: '🕐', label: '', sky: hour >= 6 && hour <= 12 ? '☀️' : '🌙' };
  }
  function skyFor(hour) { return (hour >= 6 && hour <= 12) ? '☀️' : '🌙'; }
  function nextHour(h) { return h === 12 ? 1 : h + 1; }
  function timePhrase(hour, minute) {
    if (minute === 0) return hour + " o'clock";
    if (minute === 30) return 'half past ' + hour;
    if (minute === 15) return 'quarter past ' + hour;
    if (minute === 45) return 'quarter to ' + nextHour(hour);
    return hour + ':' + minute;
  }
  function minuteWords(minute) {
    return { 0: 'on the 12', 15: 'on the 3', 30: 'on the 6', 45: 'on the 9' }[minute] || '';
  }

  function clockSVG(hour, minute, opts) {
    opts = opts || {};
    var hourAngle = ((hour % 12) + minute / 60) * 30;
    var minAngle = minute * 6;
    function pt(angleDeg, r) {
      var rad = angleDeg * Math.PI / 180;
      return (100 + r * Math.sin(rad)).toFixed(1) + ' ' + (100 - r * Math.cos(rad)).toFixed(1);
    }
    function hand(angleDeg, len, width, color) {
      var end = pt(angleDeg, len).split(' ');
      var tail = pt(angleDeg + 180, 14).split(' ');
      return '<line x1="' + tail[0] + '" y1="' + tail[1] + '" x2="' + end[0] + '" y2="' + end[1] +
        '" stroke="' + color + '" stroke-width="' + width + '" stroke-linecap="round"/>';
    }
    var s = '<svg viewBox="0 0 200 200" width="200" height="200" role="img" aria-label="Clock showing ' + timePhrase(hour, minute) + '" xmlns="http://www.w3.org/2000/svg">';
    s += '<circle cx="100" cy="100" r="96" fill="#ffffff" stroke="#334155" stroke-width="5"/>';
    s += '<circle cx="100" cy="100" r="88" fill="none" stroke="#e2e8f0" stroke-width="2"/>';
    for (var n = 1; n <= 12; n++) {
      var a = n * 30;
      var p = pt(a, 74).split(' ');
      var isCardinal = (n === 12 || n === 3 || n === 6 || n === 9);
      var highlighted = opts.highlightHour === n;
      if (highlighted) {
        s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="21" fill="#fef3c7" stroke="#f59e0b" stroke-width="3"/>';
      }
      s += '<text x="' + p[0] + '" y="' + (parseFloat(p[1]) + 9) + '" text-anchor="middle" font-size="' +
        (isCardinal ? '27' : '24') + '" font-weight="800" fill="' + (isCardinal ? '#0f172a' : '#334155') +
        '" font-family="inherit">' + n + '</text>';
      if (opts.interactive) {
        s += '<circle class="clock-num-hit" data-hour-hit="' + n + '" cx="' + p[0] + '" cy="' + p[1] +
          '" r="17" fill="rgba(0,0,0,0)" style="cursor:pointer" pointer-events="all"/>';
      }
    }
    // minute position dots (12 / 3 / 6 / 9) emphasised
    [0, 90, 180, 270].forEach(function (a) {
      var p2 = pt(a, 88).split(' ');
      s += '<circle cx="' + p2[0] + '" cy="' + p2[1] + '" r="4" fill="#ea580c"/>';
    });
    s += hand(hourAngle, 50, 12, '#2563eb');   // short thick blue hour hand
    s += hand(minAngle, 80, 6, '#ea580c');    // long thin orange minute hand
    s += '<circle cx="100" cy="100" r="10" fill="#1e293b"/><circle cx="100" cy="100" r="4.5" fill="#ffffff"/>';
    s += '</svg>';
    return s;
  }

  function genClock(flowOverride) {
    var ck = S.clock;
    if (typeof flowOverride === 'number') ck.flow = ((flowOverride % 6) + 6) % 6;
    var flow = FLOW[ck.flow];
    ck.mode = flow.indexOf('-set') !== -1 ? 'set' : 'recognise';
    ck.attempts = 0; ck.hint = false; ck.done = false;
    ck.choices = [];
    if (ck.mode === 'recognise') {
      var target;
      if (flow === 'oclock-rec') {
        target = { hour: randInt(1, 12), minute: 0 };
      } else if (flow === 'half-rec') {
        target = { hour: randInt(1, 12), minute: 30 };
      } else {
        var baseH = randInt(1, 12);
        target = Math.random() < 0.5 ? { hour: baseH, minute: 15 } : { hour: baseH === 1 ? 12 : baseH - 1, minute: 45 };
        if (target.minute === 45) target.hour = (baseH + 11) % 12 || 12;
      }
      ck.targetHour = target.hour; ck.targetMinute = target.minute;
      var pool = [];
      var guard = 0;
      while (pool.length < 2 && guard++ < 200) {
        var m = target.minute;
        var h = randInt(1, 12);
        var cand = { hour: h, minute: m };
        if (h === target.hour && m === target.minute) continue;
        var dup = pool.some(function (c) { return c.hour === h && c.minute === m; });
        if (!dup) pool.push(cand);
      }
      ck.choices = shuffle([target].concat(pool));
    } else {
      var routine = ROUTINES[randInt(0, ROUTINES.length - 1)];
      ck.targetHour = routine.hour;
      ck.routine = routine;
      if (flow === 'oclock-set') ck.targetMinute = 0;
      else if (flow === 'half-set') ck.targetMinute = 30;
      else ck.targetMinute = Math.random() < 0.5 ? 15 : 45;
      var startH = ck.targetHour;
      var g2 = 0;
      while (startH === ck.targetHour && g2++ < 50) startH = randInt(1, 12);
      ck.setHour = startH; ck.setMinute = 0;
    }
    return ck;
  }

  function digitalText(hour, minute) {
    var dispHour = minute === 45 ? nextHour(hour) : hour;
    var mm = minute === 0 ? '00' : String(minute);
    return dispHour + ':' + mm;
  }

  function renderClockRecognise(speakOverride) {
    var ck = S.clock;
    var phrase = timePhrase(ck.targetHour, ck.targetMinute);
    var sky = skyFor(ck.targetHour);
    var cards = ck.choices.map(function (c, i) {
      var isTarget = c.hour === ck.targetHour && c.minute === ck.targetMinute;
      return '<button type="button" class="clock-choice' + (ck.hint && isTarget ? ' hint-pulse' : '') +
        '" data-action="clock-choice" data-idx="' + i + '" data-testid="clock-choice" aria-label="Clock showing ' + timePhrase(c.hour, c.minute) + '">' +
        '<span class="choice-sky" aria-hidden="true">' + skyFor(c.hour) + '</span>' +
        clockSVG(c.hour, c.minute, {}).replace('<svg ', '<svg class="clock-choice-face" ') +
        '<span class="parent-caption">' + timePhrase(c.hour, c.minute) + '</span></button>';
    }).join('');
    $('#play-stage').innerHTML = '<div class="clock-choices" role="group" aria-label="Choose the clock">' + cards + '</div>';
    var first = FLOW[ck.flow];
    var speakText;
    if (first === 'quarter-rec') {
      speakText = 'Find ' + phrase + '. ' + (ck.targetMinute === 45
        ? 'Quarter to ' + nextHour(ck.targetHour) + ' means nearly ' + nextHour(ck.targetHour) + '. The minute hand is on the 9.'
        : 'The minute hand is on the 3.');
    } else if (first === 'half-rec') {
      speakText = 'Find half past ' + ck.targetHour + '. The minute hand is on the 6.';
    } else {
      speakText = 'Find ' + ck.targetHour + " o'clock. The minute hand is on the 12.";
    }
    var visual = '<span class="pnum">' + (ck.targetMinute === 45 ? nextHour(ck.targetHour) : ck.targetHour) + '</span>' +
      '<span class="pword">' + (ck.targetMinute === 0 ? "o'clock" : (ck.targetMinute === 30 ? 'half past' : (ck.targetMinute === 15 ? 'quarter past' : 'quarter to'))) + '</span>' +
      '<span style="font-size:40px" aria-hidden="true">' + sky + '</span>';
    if (speakOverride) speakText = speakOverride;
    setPrompt({
      visual: visual, mascot: '🦉', speakText: speakText,
      parentText: speakText + ' Blue short hand = hour · orange long hand = minutes.'
    });
  }

  function renderClockSet(speakOverride) {
    var ck = S.clock;
    var hasMinutes = ck.targetMinute !== 0 || ck.flow >= 3;
    var hlHour = ck.hint ? ck.targetHour : null;
    var clockHTML = '<div class="clock-main">' + clockSVG(ck.setHour, ck.setMinute, {
      interactive: true, highlightHour: hlHour
    }).replace('<svg ', '<svg class="big-clock' + (hasMinutes ? ' has-minutes' : '') + '" data-testid="big-clock" ') + '</div>';

    var zonesHTML = '';
    if (hasMinutes) {
      var opts = ck.flow >= 4 ? [0, 15, 30, 45] : [0, 30];
      var arrows = { 0: '⬆️', 15: '➡️', 30: '⬇️', 45: '⬅️' };
      zonesHTML = '<div class="minute-zones' + (opts.length === 4 ? ' four' : '') + '" role="group" aria-label="Minute hand position">' +
        opts.map(function (m) {
          return '<button type="button" class="minute-zone-btn' + (ck.setMinute === m ? ' selected' : '') +
            (ck.hint && m === ck.targetMinute ? ' hint-pulse' : '') +
            '" data-action="minute-zone" data-minute="' + m + '" data-testid="minute-zone-' + m + '" aria-label="Minute hand ' + minuteWords(m) + '">' +
            '<span class="mz-arrow" aria-hidden="true">' + arrows[m] + '</span><span class="mz-lab">' + minuteWords(m) + '</span></button>';
        }).join('') + '</div>';
    }

    var numsHTML = '<div class="number-pad" role="group" aria-label="Hour numbers">' +
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(function (n) {
        return '<button type="button" class="num-btn' + (ck.setHour === n ? ' selected' : '') +
          (ck.hint && n === ck.targetHour ? ' hint-pulse' : '') +
          '" data-action="hour-num" data-hour="' + n + '" data-testid="hour-num-' + n + '" aria-label="Hour ' + n + '">' + n + '</button>';
      }).join('') + '</div>';

    $('#play-stage').innerHTML =
      '<div class="clock-set-layout">' + clockHTML +
      '<div class="clock-controls">' + zonesHTML + numsHTML +
      '<div class="check-row"><button type="button" class="check-btn" data-action="clock-check" data-testid="clock-check" aria-label="Check the clock">✔️ Check</button></div>' +
      '</div></div>';

    var phrase = timePhrase(ck.targetHour, ck.targetMinute);
    var routine = ck.routine || routineFor(ck.targetHour, ck.targetMinute);
    var speakText;
    if (ck.targetMinute === 0) {
      speakText = 'Set the clock to ' + ck.targetHour + " o'clock. " + routine.label + ' time. The minute hand stays on the 12.';
    } else if (ck.targetMinute === 30) {
      speakText = 'Set the clock to half past ' + ck.targetHour + '. The minute hand goes on the 6.';
    } else if (ck.targetMinute === 15) {
      speakText = 'Set the clock to quarter past ' + ck.targetHour + '. The minute hand goes on the 3.';
    } else {
      speakText = 'Set the clock to quarter to ' + nextHour(ck.targetHour) + '. Nearly ' + nextHour(ck.targetHour) + '! The minute hand goes on the 9.';
    }
    var visual = '<span class="picon" style="font-size:40px" aria-hidden="true">' + routine.sky + routine.emoji + '</span>' +
      '<span class="pnum">' + digitalText(ck.targetHour, ck.targetMinute) + '</span>' +
      '<span class="pword">' + phrase + '</span>';
    if (speakOverride) speakText = speakOverride;
    setPrompt({
      visual: visual, mascot: '🦉', speakText: speakText,
      parentText: speakText + ' Tap a number (or tap the clock) for the short blue hand.'
    });
  }

  function renderClockSuccess() {
    var ck = S.clock;
    var phrase = timePhrase(ck.targetHour, ck.targetMinute);
    $('#play-stage').innerHTML =
      '<div class="clock-success">' +
      clockSVG(ck.targetHour, ck.targetMinute, {}).replace('<svg ', '<svg class="big-clock" data-testid="big-clock" ') +
      '<div class="success-stars" aria-hidden="true">⭐⭐⭐</div>' +
      '<button type="button" class="big-action-btn again" data-action="clock-again" data-testid="clock-again" aria-label="Play clocks again">🔁 Again!</button>' +
      '</div>';
    setPrompt({
      visual: '<span class="pnum">' + digitalText(ck.targetHour, ck.targetMinute) + '</span><span class="pword">' + phrase + '</span><span style="font-size:40px" aria-hidden="true">⭐</span>',
      mascot: '🦉',
      speakText: 'Yes! That is ' + phrase + '. Well done!',
      parentText: 'Correct: ' + phrase + ' (minute hand ' + minuteWords(ck.targetMinute) + ').'
    });
  }

  function renderClock() {
    if (S.clock.done) renderClockSuccess();
    else if (S.clock.mode === 'set') renderClockSet();
    else renderClockRecognise();
  }

  function clockSuccess() {
    var ck = S.clock;
    ck.done = true;
    successSound(); addStar(); confettiBurst();
    renderClockSuccess();
  }

  function startClock(flowOverride) {
    clearTimers();
    genClock(flowOverride);
    saveStore();
    showScreen('game');
    renderClock();
  }

  /* ---------------- screens ---------------- */
  function showScreen(name) {
    S.screen = name;
    $('#app').setAttribute('data-screen', name);
    $('#home-view').classList.toggle('hidden', name !== 'home');
    $('#game-view').classList.toggle('hidden', name !== 'game');
    $('#home-btn').classList.toggle('hidden', name !== 'game');
    $('#home-title-pill').classList.toggle('hidden', name === 'game');
    if (name === 'home') {
      clearTimers();
      if ('speechSynthesis' in window) { try { window.speechSynthesis.cancel(); } catch (e) {} }
    }
  }

  /* ---------------- events ---------------- */
  $('#home-btn').addEventListener('click', function () { popSound(); showScreen('home'); });
  $('#home-shop-btn').addEventListener('click', function () { popSound(); startShop(); });
  /* Entry is ALWAYS choose-1-of-3 recognition (flow 0), pass-2 owner
     retest: persisted flow used to drop returning children straight
     into set-the-clock. Set-the-clock stays as the progression after
     recognition success (clock-again advances one tier at a time). */
  $('#home-clock-btn').addEventListener('click', function () { popSound(); startClock(0); });
  $('#prompt-card').addEventListener('click', repeatClue);
  $('#game-mascot-btn').addEventListener('click', repeatClue);
  function repeatClue(ev) {
    popSound();
    var hintEl = (ev && ev.target) ? closestUp(ev.target, '#prompt-parent-hint') : null;
    if (hintEl && cleanText(hintEl.textContent)) {
      speak(cleanText(hintEl.textContent));
    } else if (S.lastSpeech) {
      speak(S.lastSpeech);
    }
    var card = $('#prompt-card');
    wiggleEl(card);
  }

  /* Tap any narratable display text to hear its current text. Interactive
     controls ([data-action]) keep their primary action and speak via it. */
  document.addEventListener('click', function (ev) {
    var t = ev.target;
    if (closestUp(t, '[data-action]')) return;
    if (closestUp(t, '#prompt-card') || closestUp(t, '#game-mascot-btn')) return;
    var el = closestUp(t, '.speakable');
    if (el) speakElement(el);
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    var el = (ev.target) ? closestUp(ev.target, '[data-speak-key]') : null;
    if (!el) return;
    ev.preventDefault();
    if (!S.unlocked) { S.unlocked = true; ensureAudio(); }
    speakElement(el);
  });

  document.addEventListener('click', function (ev) {
    var t = ev.target;
    var hit = closestUp(t, '[data-hour-hit]');
    if (hit && S.screen === 'game' && S.clock.mode === 'set' && !S.clock.done) {
      var hh = parseInt(hit.getAttribute('data-hour-hit'), 10);
      S.clock.setHour = hh; popSound();
      renderClockSet('Hour ' + hh + '. The short blue hand points at ' + hh + '.');
      return;
    }
    var btn = closestUp(t, '[data-action]');
    if (!btn) return;
    var action = btn.getAttribute('data-action');
    if (action === 'toy') {
      shopAddToy(parseInt(btn.getAttribute('data-idx'), 10), btn);
    } else if (action === 'remove-toy') {
      shopRemoveToy(parseInt(btn.getAttribute('data-idx'), 10));
    } else if (action === 'goto-till') {
      var sh = S.shop;
      if (!listComplete()) {
        wiggleEl(btn); gentleSound();
        if (sh.level === 2) speak('Buy 2 toys first. Your basket costs ' + basketTotal() + 'p of ' + sh.budget + 'p.');
        else speak('First find all the toys on your list.');
        return;
      }
      sh.stage = 'till'; sh.paid = []; sh.changeMode = false; sh.changePaid = [];
      sh.attempts = 0; sh.hintCoin = null;
      beepSound();
      renderShopTill();
    } else if (action === 'coin') {
      shopCoinTap(parseInt(btn.getAttribute('data-coin'), 10), btn);
    } else if (action === 'takeback-coin') {
      var sh2 = S.shop;
      if (sh2.changeMode && sh2.changePaid.length) {
        sh2.changePaid.pop(); popSound();
        renderShopTill('Coin taken back. Change is ' + paidTotalOf(sh2.changePaid) + 'p.');
      } else if (sh2.paid.length && !sh2.changeMode) {
        sh2.paid.pop(); popSound();
        renderShopTill('Coin taken back. You have paid ' + paidTotalOf(sh2.paid) + 'p.');
      } else {
        wiggleEl(btn); gentleSound(); speak('No coins to take back yet.');
        return;
      }
    } else if (action === 'shop-again') {
      popSound(); startShop();
    } else if (action === 'clock-choice') {
      var ck = S.clock;
      var choice = ck.choices[parseInt(btn.getAttribute('data-idx'), 10)];
      if (choice.hour === ck.targetHour && choice.minute === ck.targetMinute) {
        clockSuccess();
      } else {
        wiggleEl(btn); gentleSound(); ck.attempts++;
        if (ck.attempts >= 1) ck.hint = true;
        renderClockRecognise('Try again. Find ' + timePhrase(ck.targetHour, ck.targetMinute) + '. Look for the minute hand ' + minuteWords(ck.targetMinute) + '.');
      }
    } else if (action === 'hour-num') {
      var ck2 = S.clock;
      ck2.setHour = parseInt(btn.getAttribute('data-hour'), 10);
      popSound();
      renderClockSet('Hour ' + ck2.setHour + '. The short blue hand points at ' + ck2.setHour + '.');
    } else if (action === 'minute-zone') {
      var ck3 = S.clock;
      ck3.setMinute = parseInt(btn.getAttribute('data-minute'), 10);
      popSound();
      renderClockSet('Minute hand ' + minuteWords(ck3.setMinute) + '.');
    } else if (action === 'clock-check') {
      var ck4 = S.clock;
      if (ck4.setHour === ck4.targetHour && ck4.setMinute === ck4.targetMinute) {
        clockSuccess();
      } else {
        gentleSound();
        var clockEl = document.querySelector('[data-testid="big-clock"]');
        wiggleEl(clockEl);
        ck4.attempts++; ck4.hint = true;
        var hourWrong = ck4.setHour !== ck4.targetHour;
        var minWrong = ck4.setMinute !== ck4.targetMinute;
        var msg;
        if (hourWrong && minWrong) msg = 'Not yet. The short blue hand needs to point at ' + ck4.targetHour + ', and the minute hand needs to go ' + minuteWords(ck4.targetMinute) + '.';
        else if (hourWrong) msg = 'Nearly! The short blue hand needs to point at ' + ck4.targetHour + '. Tap the number ' + ck4.targetHour + '.';
        else msg = 'Nearly! Move the minute hand ' + minuteWords(ck4.targetMinute) + '.';
        renderClockSet(msg);
      }
    } else if (action === 'clock-again') {
      popSound();
      /* Sequential tiers: recognise -> set for o'clock, half past, then
         quarters (FLOW order). The old random deck could jump a child
         from recognition straight into set-the-clock. */
      S.clock.flow = (S.clock.flow + 1) % FLOW.length;
      startClock();
    }
  });

  /* ---------------- parents panel (press-and-hold) ---------------- */
  var parentsBtn = $('#parents-btn');
  var parentsPanel = $('#parents-panel');
  var holdTimer = null;
  function refreshParentsLabels() {
    $('#parents-sound').textContent = '🔔 Sound: ' + (S.sound ? 'on' : 'off');
    $('#parents-speech').textContent = '🗣️ Talking: ' + (S.speech ? 'on' : 'off');
  }
  function startParentsHold() {
    if (holdTimer) { window.clearTimeout(holdTimer); holdTimer = null; }
    holdTimer = window.setTimeout(function () {
      refreshParentsLabels();
      parentsPanel.classList.remove('hidden');
    }, 1000);
  }
  parentsBtn.addEventListener('pointerdown', startParentsHold);
  parentsBtn.addEventListener('touchstart', startParentsHold);
  ['pointerup', 'pointerleave', 'pointercancel', 'touchend', 'touchcancel'].forEach(function (evt) {
    parentsBtn.addEventListener(evt, function () {
      if (holdTimer) { window.clearTimeout(holdTimer); holdTimer = null; }
    });
  });
  parentsBtn.addEventListener('click', function () {
    // a short tap does nothing for children; long-press opens the panel
  });
  $('#parents-sound').addEventListener('click', function () {
    S.sound = !S.sound; saveStore(); refreshParentsLabels();
    if (S.sound) { S.unlocked = true; ensureAudio(); popSound(); }
  });
  $('#parents-speech').addEventListener('click', function () {
    S.speech = !S.speech; saveStore(); refreshParentsLabels();
    if (!S.speech && 'speechSynthesis' in window) { try { window.speechSynthesis.cancel(); } catch (e) {} }
    if (S.speech && S.lastSpeech) speak(S.lastSpeech);
  });
  $('#parents-reset').addEventListener('click', function () {
    S.stars = 0; S.shop.round = 0; S.clock.flow = 0;
    saveStore(); renderStars();
    parentsPanel.classList.add('hidden');
    showScreen('home');
  });
  $('#parents-close').addEventListener('click', function () { parentsPanel.classList.add('hidden'); });
  parentsPanel.addEventListener('click', function (ev) {
    if (ev.target === parentsPanel) parentsPanel.classList.add('hidden');
  });

  window.ProcGen = { makeDeck: makeDeck, genPricesFeasible: genPricesFeasible, nextClockFlow: nextClockFlow };

  window.addEventListener('resize', function () {
    var c = $('#confetti-canvas');
    if (c) { c.width = window.innerWidth; c.height = window.innerHeight; }
  });

  renderStars();
  showScreen('home');

  /* Test/automation hooks (harmless in normal play) */
  window.KidsShopClocks = {
    state: S,
    startShop: startShop,
    startClock: startClock,
    shopLevel: shopLevel,
    basketTotal: basketTotal,
    paidTotalOf: paidTotalOf,
    coinSVG: coinSVG,
    COINS: COINS
  };
})();

/* iOS 10 / Safari 10.1 touch + visible-height rules (ES5).
   Real-hardware failures this fixes (see HANDOVER notes in git history):
   1) Tap bridge: old Safari may not synthesise a click for a tap that
      lands on an inline-SVG child of a button, on a div-based
      narratable, or after any touchmove. A genuine tap sequence
      (touchstart -> touchend, little movement, same target) therefore
      fires the control's click directly; preventDefault on touchend
      stops the native synthetic click, and a capture-phase guard
      swallows any late native click so handlers run exactly once.
      Press-and-hold "Grown-ups" buttons are excluded (their native
      click carries the hold/keyboard semantics).
   2) Targeted touchmove prevention: play-surface drags must not scroll
      or bounce the kiosk page, but taps starting on buttons, canvases
      (tracing) and inside grown-ups panels / internal scrollers are
      left alone so taps are never suppressed.
   3) Visible-height sizing: 100vh is taller than the visible area when
      iPad Safari's toolbars overlay the bottom of the screen, which
      pushed bottom-row controls under the toolbar. The app shell is
      sized from window.innerHeight via --app-height (and a direct
      style), minus the 96px iPad-Safari bar zone on classic iPad
      Safari, refreshed on resize/orientationchange. */
(function () {
    function manualMatch(el, sel) {
        /* Fallback for Safari 10 SVG elements whose matches() is missing
           or throws: tag / #id / .class / [attr] checks by hand. */
        try {
            if (!sel) return false;
            var c = sel.charAt(0);
            if (c === "#") return el.id === sel.slice(1);
            if (c === ".") {
                if (el.classList && el.classList.contains) return el.classList.contains(sel.slice(1));
                var cls = (el.className && el.className.baseVal !== undefined) ? el.className.baseVal : (el.className || "");
                return (" " + String(cls) + " ").indexOf(" " + sel.slice(1) + " ") >= 0;
            }
            if (c === "[") {
                var attr = sel.slice(1, sel.length - 1).split("=")[0];
                return !!(el.hasAttribute && el.hasAttribute(attr));
            }
            return ((el.tagName || el.localName || "") + "").toLowerCase() === sel.toLowerCase();
        } catch (err) { return false; }
    }
    function elMatches(el, sel) {
        if (!el || el.nodeType !== 1) return false;
        var m = null;
        try { m = el.matches || el.webkitMatchesSelector; } catch (err) { m = null; }
        if (m) {
            try { return !!m.call(el, sel); } catch (err) { return manualMatch(el, sel); }
        }
        return manualMatch(el, sel);
    }
    function touchClosest(el, sel) {
        while (el && el.nodeType === 1) {
            if (elMatches(el, sel)) return el;
            el = el.parentNode;
        }
        return null;
    }
    function nearestInteractive(el) {
        var narratable = null;
        while (el && el.nodeType === 1) {
            if (elMatches(el, '[data-hour-hit]')) return el;
            if (elMatches(el, 'button')) return el;
            if (!narratable && (elMatches(el, '[data-narrate]') || elMatches(el, '.narratable-text') || elMatches(el, '.speakable'))) narratable = el;
            el = el.parentNode;
        }
        return narratable;
    }
    var HOLD_SEL = '#parents-btn';
    var supEl = null, supUntil = 0, supManualDone = false;
    document.addEventListener('click', function (e) {
        if (!supEl) return;
        if (Date.now() > supUntil) { supEl = null; return; }
        if (nearestInteractive(e.target) === supEl) {
            if (!supManualDone) { supManualDone = true; return; }
            supEl = null;
            if (e.stopPropagation) e.stopPropagation();
            if (e.preventDefault) e.preventDefault();
        }
    }, true);
    function dispatchClick(el) {
        if (el.click) { el.click(); return; }
        try {
            var ev = document.createEvent('MouseEvents');
            ev.initMouseEvent('click', true, true, window, 0, 0, 0, 0, 0, false, false, false, false, 0, null);
            el.dispatchEvent(ev);
        } catch (err) { /* tap already handled as best effort */ }
    }
    function fireTap(el) {
        supEl = el; supUntil = Date.now() + 1000; supManualDone = false;
        try { dispatchClick(el); } catch (err) {}
        supManualDone = true;
        window.setTimeout(function () { if (Date.now() > supUntil) supEl = null; }, 1100);
    }
    var touchStart = null;
    document.addEventListener('touchstart', function (e) {
        try {
            var t = e.touches && e.touches[0];
            touchStart = t ? { x: t.clientX, y: t.clientY, time: Date.now(), el: nearestInteractive(e.target) } : null;
        } catch (err) { touchStart = null; }
    }, false);
    document.addEventListener('touchcancel', function () { touchStart = null; }, false);
    document.addEventListener('touchend', function (e) {
        if (!touchStart) return;
        var t = e.changedTouches && e.changedTouches[0];
        var start = touchStart;
        touchStart = null;
        if (!start.el || start.el.disabled) return;
        if (HOLD_SEL && elMatches(start.el, HOLD_SEL)) return;
        /* Sloppy-tap pass (real iPad retest): NO distance/time budget.
           A 5-year-old's press wanders 30-80px within the button and
           lasts well over 800ms, and iOS 10 cancels its own click
           synthesis for such taps -- the old 28px/800ms bridge budget
           cancelled them too, so trained-on-centre harnesses passed
           while real kid taps activated nothing. Activate iff the
           touch ENDS on the same interactive element it started on,
           resolved through SVG/text children at both ends (the end
           point is re-hit-tested, so sliding off onto another control
           does not fire this one). */
        var endEl = null, probed = false;
        if (t) {
            try {
                var ptEl = document.elementFromPoint(t.clientX, t.clientY);
                if (ptEl) { probed = true; endEl = nearestInteractive(ptEl); }
            } catch (err) { endEl = null; }
        }
        if (!probed) {
            try { endEl = nearestInteractive((t && t.target) || e.target); } catch (err) { endEl = null; }
        }
        if (endEl !== start.el) return;
        if (e.preventDefault) e.preventDefault();
        fireTap(start.el);
    }, false);
    function blockPlayTouchMove(e) {
        var t = e.target;
        if (t && (touchClosest(t, 'canvas') || touchClosest(t, '.zoo-grid') || touchClosest(t, '.parents-panel') || touchClosest(t, '.parent-panel') || touchClosest(t, '#parentsPanel') || touchClosest(t, '#parentPanel') || touchClosest(t, '#parents-panel'))) return;
        if (e.preventDefault) e.preventDefault();
    }
    document.addEventListener('touchmove', blockPlayTouchMove, false);
    document.addEventListener('gesturestart', function (e) { if (e.preventDefault) e.preventDefault(); });
    function visibleHeight() {
        var h = window.innerHeight || (document.documentElement && document.documentElement.clientHeight) || 0;
        if (!h) return 0;
        var ua = navigator.userAgent || '';
        var isIPadSafari = /iPad/.test(ua) && /Safari\//.test(ua) && !/CriOS|FxiOS/.test(ua) && !navigator.standalone;
        /* 144px, not 96px: landscape iPad Safari bars (top+bottom)
           plus rotation settle leave the bottom rows under the toolbar
           at 96px on the real iPad 4 -- owner retest, pass 2. Standalone
           / WebView (Shield kiosk) excluded above, so no reserve there. */
        if (isIPadSafari) h -= 144;
        return h > 200 ? h : window.innerHeight || h;
    }
    function setAppHeight() {
        var h = visibleHeight();
        if (!h) return;
        try { document.documentElement.style.setProperty('--app-height', h + 'px'); } catch (err) {}
        var app = document.getElementById('app') || document.querySelector('.app-shell') || document.getElementById('game-container');
        if (app) app.style.height = h + 'px';
        var cls = document.documentElement.classList;
        if (cls) {
            if (h <= 700) cls.add('vp-short'); else cls.remove('vp-short');
            if (h <= 560) cls.add('vp-veryshort'); else cls.remove('vp-veryshort');
        }
    }
    setAppHeight();
    window.addEventListener('resize', setAppHeight, false);
    window.addEventListener('orientationchange', function () {
        window.setTimeout(setAppHeight, 60);
        window.setTimeout(setAppHeight, 350);
        window.setTimeout(setAppHeight, 900);
    }, false);
    window.addEventListener('load', setAppHeight, false);
    document.addEventListener('DOMContentLoaded', setAppHeight, false);
    window.setTimeout(setAppHeight, 400);
    window.setTimeout(setAppHeight, 1000);
})();
