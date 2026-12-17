/*
 * Words & Stories — rhymes, build-a-word, story order, feelings & kindness
 * (+ trace-a-letter bonus). Plain script, file:// safe, no dependencies.
 *
 * Design contract (same family as Little Explorer / Pip's Play Park):
 *  - sound only after the first tap (AudioContext created in a gesture)
 *  - speechSynthesis guarded everywhere; silent play still works visually
 *  - no timers, scores, buzzers or fail states — mistakes just wiggle softly
 *  - press-and-hold "Grown-ups" corner owns the sound / talking controls
 */
(function () {
  'use strict';

  var D = window.WS_DATA || { RHYMES: [], BUILD_WORDS: [], STORIES: [], FEELING_SCENARIOS: [], TRACE_LETTERS: [], FEELINGS: {}, ACTIONS: {}, LETTER_SOUNDS: {}, LETTER_NAMES: {} };

  function $(id) { return document.getElementById(id); }
  function makeBag(items) {
    if (window.ProcGen && window.ProcGen.makeDeck) return window.ProcGen.makeDeck(items);
    var deck = shuffle(items.slice());
    return { next: function () { if (!deck.length) deck = shuffle(items.slice()); return deck.shift(); } };
  }
  var DECKS = {};
  function deckFor(key, items) {
    if (!DECKS[key]) DECKS[key] = makeBag(items.map(function (v, i) { return i; }));
    return DECKS[key];
  }

  function shuffle(arr) {
    var a = arr.slice(), i, j, t;
    for (i = a.length - 1; i > 0; i--) {
      j = Math.floor(Math.random() * (i + 1));
      t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function storeGet(key) {
    try { return window.localStorage ? window.localStorage.getItem(key) : null; } catch (e) { return null; }
  }
  function storeSet(key, val) {
    try { if (window.localStorage) window.localStorage.setItem(key, val); } catch (e) { /* private mode: stay silent */ }
  }
  function reducedMotion() {
    try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
    catch (e) { return false; }
  }

  /* ================= audio: WebAudio synth + guarded speech ================= */
  var audioCtx = null;
  var interacted = false;
  var muted = storeGet('kidsWords_muted') === '1';
  var speechOn = storeGet('kidsWords_speech') !== '0';

  function ensureAudio() {
    interacted = true;
    if (muted) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended' && audioCtx.resume) audioCtx.resume();
    } catch (e) { audioCtx = null; }
  }
  function tone(freq, delay, dur, type, vol) {
    if (muted || !audioCtx) return;
    try {
      var t0 = audioCtx.currentTime + (delay || 0);
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(vol || 0.16, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(t0); osc.stop(t0 + dur + 0.05);
    } catch (e) { /* never break play for sound */ }
  }
  function playPop(step) {
    tone(520 + (step || 0) * 140, 0, 0.16, 'sine', 0.18);
    tone(780 + (step || 0) * 140, 0.05, 0.14, 'triangle', 0.1);
  }
  function playTick() { tone(880, 0, 0.08, 'triangle', 0.07); }
  function playSoftWrong() {
    /* a gentle two-note "hmm", never a buzzer */
    tone(330, 0, 0.18, 'sine', 0.12);
    tone(262, 0.14, 0.22, 'sine', 0.1);
  }
  function playSuccess() {
    tone(523, 0, 0.2, 'triangle', 0.18);
    tone(659, 0.1, 0.2, 'triangle', 0.18);
    tone(784, 0.2, 0.24, 'triangle', 0.18);
    tone(1047, 0.32, 0.34, 'sine', 0.16);
  }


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
    text = cleanSpeechText(text);
    if (!speechOn || !interacted || !text) return;
    var synth = window.speechSynthesis;
    if (!synth || typeof synth.speak !== 'function' || typeof window.SpeechSynthesisUtterance !== 'function') return;
    try {
      synth.cancel();
      var u = new window.SpeechSynthesisUtterance(text);
      u.rate = 0.95; u.pitch = 1.08; u.volume = 1; u.lang = 'en-US';
      synth.speak(u);
    } catch (e) { /* silent fallback: pictures still teach */ }
  }
  function stopSpeaking() {
    var synth = window.speechSynthesis;
    if (synth && typeof synth.cancel === 'function') { try { synth.cancel(); } catch (e) {} }
  }
  /* Tap-to-hear: read an element's CURRENT text at click time (so a new
     round narrates its own question) and speak it through speak(), which
     respects the Talking toggle and the speech-absent fallback. */
  function speakTextOf(node) {
    return node ? cleanSpeechText(node.textContent || '') : '';
  }
  function setPromptAria(btn, textNode) {
    if (btn && textNode) btn.setAttribute('aria-label', 'Hear the question: ' + speakTextOf(textNode));
  }
  function makeNarratable(node, getText, label) {
    if (!node || node.dataset.narratableBound) return;
    node.dataset.narratableBound = '1';
    node.classList.add('narratable-text');
    if (!node.hasAttribute('tabindex')) node.setAttribute('tabindex', '0');
    if (!node.hasAttribute('role')) node.setAttribute('role', 'button');
    if (label && !node.getAttribute('aria-label')) node.setAttribute('aria-label', label);
    function narrate() {
      ensureAudio();
      var t = (typeof getText === 'function') ? getText() : getText;
      speak(t ? ('' + t).replace(/\s+/g, ' ').trim() : '');
    }
    node.addEventListener('click', narrate);
    node.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'Spacebar') {
        ev.preventDefault();
        narrate();
      }
    });
  }

  /* first tap anywhere unlocks audio + speech (autoplay rules) */
  function onFirstGesture() { ensureAudio(); }
  document.addEventListener('pointerdown', onFirstGesture, true);
  document.addEventListener('touchstart', onFirstGesture, true);
  document.addEventListener('keydown', onFirstGesture, true);

  /* ================= confetti stars ================= */
  var confettiCanvas = $('confettiCanvas');
  var confettiCtx = confettiCanvas ? confettiCanvas.getContext('2d') : null;
  var confettiRAF = null;
  function sizeConfetti() {
    if (!confettiCanvas) return;
    confettiCanvas.width = window.innerWidth || 800;
    confettiCanvas.height = window.innerHeight || 600;
  }
  function celebrate() {
    if (!confettiCtx || !confettiCanvas) return;
    sizeConfetti();
    var W = confettiCanvas.width, H = confettiCanvas.height;
    var colors = ['#ef476f', '#ffd166', '#06d6a0', '#4cc9f0', '#118ab2', '#f78c6b'];
    var parts = [], i;
    for (i = 0; i < 90; i++) {
      parts.push({
        x: Math.random() * W, y: -20 - Math.random() * H * 0.35,
        vx: (Math.random() - 0.5) * 2.2, vy: 2.4 + Math.random() * 3.2,
        s: 8 + Math.random() * 12, rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.22,
        c: colors[Math.floor(Math.random() * colors.length)],
        star: Math.random() < 0.3
      });
    }
    function draw(p, t) {
      confettiCtx.clearRect(0, 0, W, H);
      var j;
      for (j = 0; j < p.length; j++) {
        var q = p[j];
        confettiCtx.save();
        confettiCtx.translate(q.x, q.y); confettiCtx.rotate(q.rot);
        if (q.star) {
          confettiCtx.font = (q.s * 2) + 'px sans-serif';
          confettiCtx.fillText('⭐', -q.s, q.s * 0.7);
        } else {
          confettiCtx.fillStyle = q.c;
          confettiCtx.fillRect(-q.s / 2, -q.s / 4, q.s, q.s * 0.6);
        }
        confettiCtx.restore();
      }
    }
    if (reducedMotion()) {
      /* calm static stars, no falling animation */
      var j2;
      for (j2 = 0; j2 < parts.length; j2++) { parts[j2].y = Math.random() * H * 0.7; parts[j2].x = Math.random() * W; }
      draw(parts, 0);
      window.setTimeout(function () { if (confettiCtx) confettiCtx.clearRect(0, 0, W, H); }, 1100);
      return;
    }
    if (confettiRAF) window.cancelAnimationFrame(confettiRAF);
    var start = Date.now();
    function frame() {
      var j;
      for (j = 0; j < parts.length; j++) {
        var q = parts[j];
        q.x += q.vx; q.y += q.vy; q.rot += q.vr;
      }
      draw(parts, 0);
      if (Date.now() - start < 1500) {
        confettiRAF = window.requestAnimationFrame(frame);
      } else {
        confettiRAF = null;
        if (confettiCtx) confettiCtx.clearRect(0, 0, W, H);
      }
    }
    confettiRAF = window.requestAnimationFrame(frame);
  }

  /* ================= tiny DOM helpers ================= */
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }
  function clearHint(row) {
    if (!row) return;
    var btns = row.querySelectorAll('.hint-pulse');
    var i;
    for (i = 0; i < btns.length; i++) btns[i].classList.remove('hint-pulse');
  }
  function hint(btn) { if (btn) btn.classList.add('hint-pulse'); }
  function wiggle(node) {
    if (!node || reducedMotion()) return;
    node.classList.remove('wiggle');
    void node.offsetWidth;
    node.classList.add('wiggle');
    window.setTimeout(function () { node.classList.remove('wiggle'); }, 850);
  }
  function pop(node) {
    if (!node || reducedMotion()) return;
    node.classList.remove('pop-in');
    void node.offsetWidth;
    node.classList.add('pop-in');
    window.setTimeout(function () { node.classList.remove('pop-in'); }, 400);
  }
  function showNext(btn) { if (btn) btn.classList.add('ready'); }
  function hideNext(btn) { if (btn) btn.classList.remove('ready'); }

  /* ================= navigation ================= */
  var TITLES = {
    home: { icon: '🦉', text: 'Words & Stories', say: 'Tap a picture to play!' },
    rhyme: { icon: '🎵', text: 'Rhyme Time', say: '' },
    build: { icon: '🔤', text: 'Build-a-Word', say: '' },
    story: { icon: '📖', text: 'Story Order', say: '' },
    feelings: { icon: '💛', text: 'Feelings', say: '' },
    trace: { icon: '✏️', text: 'Trace a Letter', say: '' }
  };
  var currentScreen = 'home';
  var currentSay = null; /* fn() speaks the current clue again */

  function stopTraceLoop() {
    if (traceRAF) { window.cancelAnimationFrame(traceRAF); traceRAF = null; }
  }
  function invalidateFeelings() { feelToken++; }

  function showScreen(name) {
    currentScreen = name;
    var ids = ['home', 'rhyme', 'build', 'story', 'feelings', 'trace'];
    var i;
    for (i = 0; i < ids.length; i++) {
      var s = $('screen-' + ids[i]);
      if (s) s.classList.toggle('active', ids[i] === name);
    }
    var t = TITLES[name] || TITLES.home;
    var iconEl = $('stationTitleIcon'), textEl = $('stationTitleText');
    if (iconEl) iconEl.textContent = t.icon;
    if (textEl) textEl.textContent = t.text;
    if (name !== 'trace') stopTraceLoop();
    if (name !== 'feelings') invalidateFeelings();
    currentSay = null;
    if (name === 'home') {
      currentSay = function () { speak(speakTextOf($('bubbleText'))); };
    }
  }

  var gotoBtns = document.querySelectorAll('[data-goto]');
  var gi;
  for (gi = 0; gi < gotoBtns.length; gi++) {
    (function (btn) {
      btn.addEventListener('click', function () {
        ensureAudio();
        var dest = btn.getAttribute('data-goto');
        showScreen(dest);
        if (dest === 'rhyme') startRhyme();
        else if (dest === 'build') startBuild();
        else if (dest === 'story') startStory();
        else if (dest === 'feelings') startFeelings();
        else if (dest === 'trace') startTrace();
        playPop(0);
      });
    })(gotoBtns[gi]);
  }
  $('homeBtn').addEventListener('click', function () {
    ensureAudio();
    stopSpeaking();
    showScreen('home');
    playPop(0);
  });
  $('speakBtn').addEventListener('click', function () {
    ensureAudio();
    if (currentSay) currentSay();
    else speak(TITLES[currentScreen] ? TITLES[currentScreen].say : '');
  });
  /* headings / guidance display text: tap (or Enter/Space) hears the words */
  makeNarratable($('stationTitle'), function () { return speakTextOf($('stationTitleText')); }, 'Hear the title');
  makeNarratable(document.querySelector('.bubble'), function () { return speakTextOf($('bubbleText')); }, 'Hear the instruction');

  /* ============================================================
     1. RHYME TIME
     ============================================================ */
  var rhymeIdx = 0, rhymeRound = null, rhymeDone = false;
  function rhymeClueText() {
    return rhymeRound ? ('Which one rhymes with ' + rhymeRound.prompt + '?') : 'Which one rhymes?';
  }
  function startRhyme() {
    if (!D.RHYMES.length) return;
    rhymeRound = (window.ProcGen && window.ProcGen.genRhyme)
      ? window.ProcGen.genRhyme()
      : D.RHYMES[rhymeIdx % D.RHYMES.length];
    rhymeDone = false;
    hideNext($('rhymeNext'));
    $('rhymePromptPic').textContent = rhymeRound.promptPic;
    $('rhymePromptText').textContent = rhymeClueText();
    setPromptAria($('rhymePrompt'), $('rhymePromptText'));
    var choices = [{ word: rhymeRound.answer, pic: rhymeRound.answerPic, correct: true }]
      .concat(rhymeRound.wrong.map(function (w) { return { word: w.word, pic: w.pic, correct: false }; }));
    choices = shuffle(choices);
    var row = $('rhymeChoices');
    row.innerHTML = '';
    choices.forEach(function (c) {
      var b = el('button', 'choice-btn');
      b.type = 'button';
      b.setAttribute('aria-label', c.word + (c.correct ? ' (rhymes)' : ''));
      b.dataset.correct = c.correct ? '1' : '0';
      b.appendChild(el('span', 'choice-pic', c.pic));
      b.appendChild(el('span', 'choice-word', c.word));
      b.addEventListener('click', function () { onRhymePick(b, c); });
      row.appendChild(b);
    });
    currentSay = function () { speak(speakTextOf($('rhymePromptText'))); };
    speak(rhymeClueText());
  }
  function onRhymePick(btn, choice) {
    ensureAudio();
    if (rhymeDone) return;
    if (choice.correct) {
      rhymeDone = true;
      clearHint($('rhymeChoices'));
      btn.classList.add('is-correct');
      var star = el('span', 'choice-star', '⭐');
      btn.appendChild(star);
      pop(btn);
      playSuccess();
      celebrate();
      speak(choice.word + '! ' + choice.word + ' rhymes with ' + rhymeRound.prompt + '!');
      showNext($('rhymeNext'));
    } else {
      wiggle(btn);
      playSoftWrong();
      speak(rhymeClueText());
      var correctBtn = $('rhymeChoices').querySelector('[data-correct="1"]');
      hint(correctBtn);
    }
  }
  $('rhymePrompt').addEventListener('click', function () { ensureAudio(); speak(speakTextOf($('rhymePromptText'))); });
  $('rhymeNext').addEventListener('click', function () {
    ensureAudio();
    rhymeIdx++;
    startRhyme();
  });

  /* ============================================================
     2. BUILD-A-WORD
     ============================================================ */
  var buildIdx = 0, buildCompleted = 0;
  var buildState = null; /* {wordObj, letters[], tiles[], progress, done, scaffold} */
  function buildScaffold() {
    if (buildCompleted < 2) return 0;      /* first letter already there + next pulses */
    if (buildCompleted < 5) return 1;      /* first letter pulses */
    return 2;                              /* no scaffold until a mistap */
  }
  function startBuild() {
    if (!D.BUILD_WORDS.length) return;
    var wordObj = D.BUILD_WORDS[deckFor('build', D.BUILD_WORDS).next()];
    var scaffold = buildScaffold();
    var tiles = shuffle(wordObj.word.split('')).map(function (ch) { return { letter: ch, used: false }; });
    buildState = {
      wordObj: wordObj, word: wordObj.word, tiles: tiles,
      progress: 0, done: false, scaffold: scaffold
    };
    if (scaffold === 0 && wordObj.word.length > 0) {
      /* fully scaffolded: place the first letter for the child */
      var first = tiles.find(function (t) { return !t.used && t.letter === wordObj.word[0]; });
      if (first) first.used = true;
      buildState.progress = 1;
    }
    hideNext($('buildNext'));
    $('buildPic').textContent = wordObj.pic;
    $('buildPromptText').textContent = 'Can you build the word ' + wordObj.word + '?';
    setPromptAria($('buildPrompt'), $('buildPromptText'));
    renderBuildSlots();
    var row = $('buildTiles');
    row.innerHTML = '';
    tiles.forEach(function (tile, i) {
      var b = el('button', 'choice-btn tile-btn tile-' + (i % 4) + (tile.used ? ' tile-used' : ''));
      b.type = 'button';
      b.setAttribute('aria-label', 'Letter ' + tile.letter);
      b.appendChild(el('span', 'tile-letter', tile.letter));
      b.addEventListener('click', function () { onBuildTile(tile, b); });
      tile.el = b;
      row.appendChild(b);
    });
    applyBuildHint(false);
    currentSay = function () { speak(speakTextOf($('buildPromptText'))); };
    speak('Can you build the word ' + buildState.word + '? Tap the letters.');
  }
  function renderBuildSlots() {
    if (!buildState) return;
    var row = $('buildSlots');
    row.innerHTML = '';
    var w = buildState.word;
    for (var i = 0; i < w.length; i++) {
      var slot = el('div', 'slot' + (i === buildState.progress && !buildState.done ? ' slot-next' : '') + (i < buildState.progress ? ' slot-done' : ''));
      if (i < buildState.progress) {
        slot.appendChild(el('span', 'slot-letter', w[i]));
      } else {
        slot.appendChild(el('span', 'slot-empty', '•'));
      }
      /* filled slot hears its letter sound; an empty slot hears the question */
      makeNarratable(slot, (function (idx) {
        return function () {
          if (!buildState) return '';
          if (idx < buildState.progress) return D.LETTER_SOUNDS[buildState.word[idx]] || buildState.word[idx];
          return speakTextOf($('buildPromptText'));
        };
      })(i), i < buildState.progress ? ('Hear letter ' + w[i]) : 'Hear the question');
      row.appendChild(slot);
    }
  }
  function neededTile() {
    if (!buildState) return null;
    var need = buildState.word[buildState.progress];
    for (var i = 0; i < buildState.tiles.length; i++) {
      if (!buildState.tiles[i].used && buildState.tiles[i].letter === need) return buildState.tiles[i];
    }
    return null;
  }
  function applyBuildHint(force) {
    clearHint($('buildTiles'));
    if (!buildState || buildState.done) return;
    if (buildState.scaffold === 0 || buildState.scaffold === 1 || force) {
      var t = neededTile();
      if (t && t.el) hint(t.el);
    }
  }
  function onBuildTile(tile, btn) {
    ensureAudio();
    if (!buildState || buildState.done || tile.used) return;
    var need = buildState.word[buildState.progress];
    if (tile.letter === need) {
      tile.used = true;
      btn.classList.add('tile-used');
      clearHint($('buildTiles'));
      buildState.progress++;
      renderBuildSlots();
      pop(btn);
      playPop(buildState.progress - 1);
      if (buildState.progress >= buildState.word.length) {
        buildState.done = true;
        buildCompleted++;
        playSuccess();
        celebrate();
        speak(buildState.word + '! ' + buildState.word + '!');
        pop($('buildPic'));
        showNext($('buildNext'));
      } else {
        var sound = D.LETTER_SOUNDS[tile.letter] || tile.letter;
        speak(sound);
        applyBuildHint(false);
      }
    } else {
      wiggle(btn);
      playSoftWrong();
      var s2 = D.LETTER_SOUNDS[need] || need;
      speak('Hmm. Try this sound: ' + s2);
      applyBuildHint(true);
    }
  }
  $('buildPrompt').addEventListener('click', function () {
    ensureAudio();
    speak(speakTextOf($('buildPromptText')));
  });
  $('buildNext').addEventListener('click', function () {
    ensureAudio();
    buildIdx++;
    startBuild();
  });

  /* ============================================================
     3. STORY ORDER
     ============================================================ */
  var storyIdx = 0, storyRoundCount = 0;
  var storyState = null; /* {story, placed, mistakes, done, order[]} */
  function isSvgPic(pic) { return typeof pic === 'string' && pic.indexOf('<svg') === 0; }
  function picSpan(cls, pic) {
    var s = el('span', cls);
    if (isSvgPic(pic)) s.innerHTML = pic;
    else s.textContent = pic;
    return s;
  }
  function startStory() {
    if (!D.STORIES.length) return;
    var story = D.STORIES[deckFor('story', D.STORIES).next()];
    storyState = { story: story, placed: 0, mistakes: 0, done: false };
    hideNext($('storyNext'));
    var promptPic = $('storyPromptPic');
    promptPic.innerHTML = '';
    promptPic.appendChild(picSpan(isSvgPic(story.titlePic) ? '' : '', story.titlePic));
    promptPic.firstChild.className = 'story-prompt-pic-inner';
    $('storyPromptText').textContent = 'Put the story in order! ' + storySay();
    setPromptAria($('storyPrompt'), $('storyPromptText'));
    renderStorySlots();
    var order = shuffle(story.steps.map(function (step, i) { return { step: step, stepIndex: i }; }));
    storyState.order = order;
    var row = $('storyCards');
    row.innerHTML = '';
    order.forEach(function (item) {
      var b = el('button', 'choice-btn');
      b.type = 'button';
      b.setAttribute('aria-label', item.step.word);
      b.dataset.step = String(item.stepIndex);
      b.appendChild(picSpan('choice-pic', item.step.pic));
      b.appendChild(el('span', 'choice-word', item.step.word));
      b.addEventListener('click', function () { onStoryPick(b, item); });
      item.el = b;
      row.appendChild(b);
    });
    applyStoryHint();
    currentSay = function () { speak(speakTextOf($('storyPromptText'))); };
    speak('Put the story in order! ' + storySay());
  }
  function storySay() {
    if (!storyState) return 'Put the story in order!';
    if (storyState.placed >= storyState.story.steps.length) return storyState.story.finishSay;
    return storyState.story.steps[storyState.placed].say;
  }
  function renderStorySlots() {
    if (!storyState) return;
    var row = $('storySlots');
    row.innerHTML = '';
    var steps = storyState.story.steps;
    for (var i = 0; i < steps.length; i++) {
      var slot = el('div', 'slot' + (i === storyState.placed && !storyState.done ? ' slot-next' : '') + (i < storyState.placed ? ' slot-done' : ''));
      if (i < storyState.placed) {
        slot.appendChild(picSpan('slot-story-pic', steps[i].pic));
        slot.appendChild(el('span', 'slot-star', '⭐'));
      } else {
        slot.appendChild(el('span', 'slot-empty', '?'));
      }
      /* placed slot re-hears its narration line; an empty slot hears what's next */
      makeNarratable(slot, (function (idx) {
        return function () {
          if (!storyState) return '';
          return idx < storyState.placed ? storyState.story.steps[idx].say : storySay();
        };
      })(i), i < storyState.placed ? 'Hear this story part' : 'Hear the question');
      row.appendChild(slot);
    }
  }
  function storyHintNeeded() {
    return storyState && (storyState.mistakes > 0 || storyRoundCount === 0);
  }
  function applyStoryHint() {
    clearHint($('storyCards'));
    if (!storyState || storyState.done || !storyHintNeeded()) return;
    var btn = $('storyCards').querySelector('[data-step="' + storyState.placed + '"]');
    hint(btn);
  }
  function onStoryPick(btn, item) {
    ensureAudio();
    if (!storyState || storyState.done) return;
    if (item.stepIndex === storyState.placed) {
      storyState.placed++;
      btn.classList.add('is-placed');
      btn.disabled = true;
      renderStorySlots();
      pop(btn);
      playPop(storyState.placed - 1);
      if (storyState.placed >= storyState.story.steps.length) {
        storyState.done = true;
        storyRoundCount++;
        clearHint($('storyCards'));
        playSuccess();
        celebrate();
        speak(item.step.say + ' ' + storyState.story.finishSay);
        $('storyPromptText').textContent = 'Put the story in order! ' + storyState.story.finishSay;
        setPromptAria($('storyPrompt'), $('storyPromptText'));
        showNext($('storyNext'));
      } else {
        speak(item.step.say);
        $('storyPromptText').textContent = 'Put the story in order! ' + storySay();
        setPromptAria($('storyPrompt'), $('storyPromptText'));
        applyStoryHint();
      }
    } else {
      storyState.mistakes++;
      wiggle(btn);
      playSoftWrong();
      speak('Hmm! What comes ' + (storyState.placed === 0 ? 'first' : 'next') + '?');
      applyStoryHint();
    }
  }
  $('storyPrompt').addEventListener('click', function () { ensureAudio(); speak(speakTextOf($('storyPromptText'))); });
  $('storyNext').addEventListener('click', function () {
    ensureAudio();
    storyIdx++;
    startStory();
  });

  /* ============================================================
     4. FEELINGS & KINDNESS (two beats)
     ============================================================ */
  var feelIdx = 0, feelToken = 0;
  var feelState = null; /* {scenario, beat, done} */
  function startFeelings() {
    if (!D.FEELING_SCENARIOS.length) return;
    feelToken++;
    var scenario = D.FEELING_SCENARIOS[deckFor('feelings', D.FEELING_SCENARIOS).next()];
    feelState = { scenario: scenario, beat: 1, done: false };
    hideNext($('feelNext'));
    $('feelScene').textContent = scenario.scene;
    /* visible question carries the whole spoken scenario, so tapping
       the picture or the words re-hears the full clue */
    $('feelPromptText').textContent = scenario.say;
    setPromptAria($('feelPrompt'), $('feelPromptText'));
    $('feelHintPics').textContent = '😊 😢 😨';
    updateFeelBeats();
    renderFeelChoices();
    currentSay = function () { speak(speakTextOf($('feelPromptText'))); };
    speak(scenario.say);
  }
  function currentFeelSay() {
    return speakTextOf($('feelPromptText'));
  }
  function updateFeelBeats() {
    if (!feelState) return;
    $('feelBeat1').classList.toggle('on', feelState.beat >= 1);
    $('feelBeat2').classList.toggle('on', feelState.beat >= 2);
  }
  function renderFeelChoices() {
    if (!feelState) return;
    var sc = feelState.scenario;
    var row = $('feelChoices');
    row.innerHTML = '';
    var items;
    if (feelState.beat === 1) {
      var keys = shuffle([sc.feeling].concat(sc.distractFeelings));
      items = keys.map(function (k) { return { key: k, pic: D.FEELINGS[k].pic, word: D.FEELINGS[k].word, correctKey: sc.feeling }; });
    } else {
      var akeys = shuffle([sc.help].concat(sc.distractActions));
      items = akeys.map(function (k) { return { key: k, pic: D.ACTIONS[k].pic, word: D.ACTIONS[k].word, correctKey: sc.help }; });
    }
    items.forEach(function (it) {
      var b = el('button', 'choice-btn');
      b.type = 'button';
      b.setAttribute('aria-label', it.word);
      b.dataset.correct = (it.key === it.correctKey) ? '1' : '0';
      b.appendChild(el('span', 'choice-pic', it.pic));
      b.appendChild(el('span', 'choice-word', it.word));
      b.addEventListener('click', function () { onFeelPick(b, it); });
      row.appendChild(b);
    });
  }
  function onFeelPick(btn, item) {
    ensureAudio();
    if (!feelState || feelState.done) return;
    var sc = feelState.scenario;
    if (item.key !== item.correctKey) {
      wiggle(btn);
      playSoftWrong();
      if (feelState.beat === 1) speak('Look at the picture. How do they feel?');
      else speak('How can we help? Look at the picture!');
      var correctBtn = $('feelChoices').querySelector('[data-correct="1"]');
      hint(correctBtn);
      return;
    }
    clearHint($('feelChoices'));
    btn.classList.add('is-correct');
    btn.appendChild(el('span', 'choice-star', '⭐'));
    pop(btn);
    if (feelState.beat === 1) {
      playPop(1);
      speak(D.FEELINGS[item.key].word + '! They feel ' + D.FEELINGS[item.key].word + '.');
      feelState.beat = 2;
      updateFeelBeats();
      $('feelPromptText').textContent = 'What can we do to help?';
      setPromptAria($('feelPrompt'), $('feelPromptText'));
      $('feelHintPics').textContent = Object.keys(D.ACTIONS).map(function (k) { return D.ACTIONS[k].pic; }).join(' ');
      var token = feelToken;
      window.setTimeout(function () {
        if (token !== feelToken || !feelState || currentScreen !== 'feelings') return;
        renderFeelChoices();
        speak('What can we do to help?');
      }, reducedMotion() ? 250 : 850);
    } else {
      feelState.done = true;
      playSuccess();
      celebrate();
      speak(sc.helpSay);
      showNext($('feelNext'));
    }
  }
  $('feelPrompt').addEventListener('click', function () { ensureAudio(); speak(speakTextOf($('feelPromptText'))); });
  $('feelNext').addEventListener('click', function () {
    ensureAudio();
    feelIdx++;
    startFeelings();
  });

  /* ============================================================
     5. TRACE-A-LETTER (bonus)
     ============================================================ */
  var traceIdx = 0;
  var traceState = null; /* {obj, points[], next, done, trail[], tracing} */
  var traceRAF = null;
  var traceCanvas = $('traceCanvas');
  var traceWrap = $('traceWrap');
  var traceCtx = traceCanvas ? traceCanvas.getContext('2d') : null;

  function flattenTrace(obj) {
    var pts = [];
    obj.strokes.forEach(function (stroke, si) {
      for (var s = 0; s < stroke.length - 1; s++) {
        var a = stroke[s], b = stroke[s + 1];
        var dx = b[0] - a[0], dy = b[1] - a[1];
        var dist = Math.sqrt(dx * dx + dy * dy) || 1;
        var steps = Math.max(1, Math.round(dist / 7));
        for (var i = 0; i < steps; i++) {
          pts.push({
            x: a[0] + dx * (i / steps), y: a[1] + dy * (i / steps),
            brk: (i === 0 && (si >= 0))
          });
        }
      }
      var last = stroke[stroke.length - 1];
      if (last) pts.push({ x: last[0], y: last[1], brk: false });
    });
    return pts;
  }
  function traceGeom() {
    var w = traceWrap ? traceWrap.clientWidth : 300;
    var h = traceWrap ? traceWrap.clientHeight : 300;
    var box = Math.min(w, h) * 0.84;
    return {
      w: w, h: h, box: box,
      ox: (w - box) / 2, oy: (h - box) / 2
    };
  }
  function traceXY(g, p) {
    return [g.ox + (p.x / 100) * g.box, g.oy + (p.y / 100) * g.box];
  }
  function drawTrace() {
    if (!traceCtx || !traceCanvas || !traceState) return;
    var g = traceGeom();
    if (g.w === 0 || g.h === 0) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var pw = Math.round(g.w * dpr), ph = Math.round(g.h * dpr);
    if (traceCanvas.width !== pw || traceCanvas.height !== ph) {
      traceCanvas.width = pw; traceCanvas.height = ph;
    }
    var ctx = traceCtx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, g.w, g.h);
    var pts = traceState.points;
    var i, xy;
    /* faint thick guide strokes */
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(34,48,74,0.12)';
    ctx.lineWidth = Math.max(12, g.box * 0.11);
    ctx.beginPath();
    var penDown = false;
    for (i = 0; i < pts.length; i++) {
      xy = traceXY(g, pts[i]);
      if (pts[i].brk || !penDown) { ctx.moveTo(xy[0], xy[1]); penDown = true; }
      else ctx.lineTo(xy[0], xy[1]);
    }
    ctx.stroke();
    /* traced portion in green */
    if (traceState.next > 1) {
      ctx.strokeStyle = 'rgba(6,214,160,0.75)';
      ctx.lineWidth = Math.max(12, g.box * 0.11);
      ctx.beginPath();
      penDown = false;
      for (i = 0; i < traceState.next && i < pts.length; i++) {
        xy = traceXY(g, pts[i]);
        if (pts[i].brk || !penDown) { ctx.moveTo(xy[0], xy[1]); penDown = true; }
        else ctx.lineTo(xy[0], xy[1]);
      }
      ctx.stroke();
    }
    /* finger trail */
    if (traceState.trail.length > 1) {
      ctx.strokeStyle = 'rgba(17,138,178,0.85)';
      ctx.lineWidth = Math.max(8, g.box * 0.06);
      ctx.beginPath();
      ctx.moveTo(traceState.trail[0][0], traceState.trail[0][1]);
      for (i = 1; i < traceState.trail.length; i++) ctx.lineTo(traceState.trail[i][0], traceState.trail[i][1]);
      ctx.stroke();
    }
    /* checkpoint dots (loose: come near, no exact-line pressure) */
    var nowPulse = reducedMotion() ? 0 : (Date.now() % 1000) / 1000;
    for (i = 0; i < pts.length; i++) {
      xy = traceXY(g, pts[i]);
      if (i < traceState.next) {
        ctx.fillStyle = '#06d6a0';
        ctx.beginPath(); ctx.arc(xy[0], xy[1], Math.max(7, g.box * 0.032), 0, Math.PI * 2); ctx.fill();
      } else if (i === traceState.next && !traceState.done) {
        var rr = Math.max(11, g.box * 0.05) * (reducedMotion() ? 1 : (1 + 0.3 * Math.sin(nowPulse * Math.PI * 2)));
        ctx.fillStyle = '#ffb703';
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(xy[0], xy[1], rr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.font = Math.max(18, g.box * 0.07) + 'px sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('👉', xy[0], xy[1] - rr - 14);
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = 'rgba(67,97,238,0.55)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(xy[0], xy[1], Math.max(6, g.box * 0.026), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }
    /* start is marked by the pulsing orange dot + pointing hand above */
  }
  function traceLoop() {
    drawTrace();
    if (traceState && !traceState.done && !reducedMotion() && currentScreen === 'trace') {
      traceRAF = window.requestAnimationFrame(traceLoop);
    } else {
      traceRAF = null;
      drawTrace();
    }
  }
  function startTrace() {
    if (!D.TRACE_LETTERS.length) return;
    var obj = D.TRACE_LETTERS[deckFor('trace', D.TRACE_LETTERS).next()];
    traceState = {
      obj: obj, points: flattenTrace(obj), next: 0,
      done: false, tracing: false, trail: []
    };
    hideNext($('traceNext'));
    $('tracePic').textContent = obj.pic;
    $('tracePromptText').textContent = 'Trace the letter ' + obj.letter + '! Follow the dots!';
    setPromptAria($('tracePrompt'), $('tracePromptText'));
    currentSay = function () { speak(speakTextOf($('tracePromptText'))); };
    stopTraceLoop();
    window.requestAnimationFrame(function () {
      if (currentScreen !== 'trace') return;
      drawTrace();
      if (!reducedMotion()) traceRAF = window.requestAnimationFrame(traceLoop);
    });
    speak(speakTextOf($('tracePromptText')));
  }
  function traceProcess(clientX, clientY) {
    if (!traceState || traceState.done || !traceCanvas) return;
    var rect = traceCanvas.getBoundingClientRect();
    if (!rect.width) return;
    var x = clientX - rect.left, y = clientY - rect.top;
    traceState.trail.push([x, y]);
    if (traceState.trail.length > 260) traceState.trail.shift();
    var g = traceGeom();
    var thresh = Math.max(36, g.box * 0.1);
    var pts = traceState.points;
    var advanced = false;
    var look = Math.min(pts.length, traceState.next + 4);
    for (var i = traceState.next; i < look; i++) {
      var xy = traceXY(g, pts[i]);
      var dx = xy[0] - x, dy = xy[1] - y;
      if (Math.sqrt(dx * dx + dy * dy) <= thresh) {
        traceState.next = i + 1;
        advanced = true;
      }
    }
    if (advanced) playTick();
    if (traceState.next >= pts.length && !traceState.done) {
      traceState.done = true;
      stopTraceLoop();
      playSuccess();
      celebrate();
      speak(traceState.obj.letter + '! Great tracing!');
      showNext($('traceNext'));
      drawTrace();
    } else if (advanced) {
      drawTrace();
    }
  }
  function tracePos(e) {
    if (e.touches && e.touches[0]) return [e.touches[0].clientX, e.touches[0].clientY];
    return [e.clientX, e.clientY];
  }
  if (traceCanvas) {
    traceCanvas.addEventListener('pointerdown', function (e) {
      ensureAudio();
      if (!traceState || traceState.done) return;
      traceState.tracing = true;
      traceState.trail = [];
      try { if (traceCanvas.setPointerCapture && e.pointerId !== undefined) traceCanvas.setPointerCapture(e.pointerId); } catch (err) {}
      var p = tracePos(e); traceProcess(p[0], p[1]);
    });
    traceCanvas.addEventListener('pointermove', function (e) {
      if (!traceState || !traceState.tracing || traceState.done) return;
      var p = tracePos(e); traceProcess(p[0], p[1]);
    });
    function traceEnd() { if (traceState) traceState.tracing = false; }
    traceCanvas.addEventListener('pointerup', traceEnd);
    traceCanvas.addEventListener('pointercancel', traceEnd);
    traceCanvas.addEventListener('touchstart', function (e) {
      ensureAudio();
      if (!traceState || traceState.done) return;
      traceState.tracing = true;
      var p = tracePos(e); traceProcess(p[0], p[1]);
    }, { passive: true });
    traceCanvas.addEventListener('touchmove', function (e) {
      if (!traceState || !traceState.tracing || traceState.done) return;
      var p = tracePos(e); traceProcess(p[0], p[1]);
      if (e.preventDefault) e.preventDefault();
    }, { passive: false });
    traceCanvas.addEventListener('touchend', traceEnd);
  }
  $('tracePrompt').addEventListener('click', function () {
    ensureAudio();
    speak(speakTextOf($('tracePromptText')));
  });
  $('traceNext').addEventListener('click', function () {
    ensureAudio();
    traceIdx++;
    startTrace();
  });
  window.addEventListener('resize', function () {
    sizeConfetti();
    if (currentScreen === 'trace') drawTrace();
  });

  /* ================= grown-ups corner (press-and-hold) ================= */
  var parentsBtn = $('parentsBtn');
  var parentsPanel = $('parentsPanel');
  var parentsSound = $('parentsSound');
  var parentsSpeech = $('parentsSpeech');
  function updateParentLabels() {
    if (parentsSound) {
      parentsSound.textContent = muted ? 'Sound: Off' : 'Sound: On';
      parentsSound.setAttribute('aria-pressed', muted ? 'true' : 'false');
    }
    if (parentsSpeech) {
      parentsSpeech.textContent = speechOn ? 'Talking: On' : 'Talking: Off';
      parentsSpeech.setAttribute('aria-pressed', speechOn ? 'true' : 'false');
    }
  }
  function openParents() { if (parentsPanel) parentsPanel.classList.remove('hidden'); }
  function closeParents() { if (parentsPanel) parentsPanel.classList.add('hidden'); }
  if (parentsBtn && parentsPanel) {
    var holdTimer = null, holdOpened = false;
    function startHold() {
      if (holdTimer) window.clearTimeout(holdTimer);
      holdOpened = false;
      holdTimer = window.setTimeout(function () { holdOpened = true; openParents(); }, 900);
    }
    function clearHold() {
      if (holdTimer) { window.clearTimeout(holdTimer); holdTimer = null; }
    }
    parentsBtn.addEventListener('pointerdown', startHold);
    parentsBtn.addEventListener('touchstart', startHold);
    parentsBtn.addEventListener('pointerup', clearHold);
    parentsBtn.addEventListener('pointercancel', clearHold);
    parentsBtn.addEventListener('pointerleave', clearHold);
    parentsBtn.addEventListener('touchend', clearHold);
    parentsBtn.addEventListener('touchcancel', clearHold);
    parentsBtn.addEventListener('click', function (event) {
      /* a child's quick tap (detail >= 1, no hold) does nothing;
         keyboard activation (detail 0) opens for accessibility */
      if (event.detail === 0) openParents();
      if (!holdOpened) event.preventDefault();
    });
  }
  $('parentsClose').addEventListener('click', function () { closeParents(); });
  $('parentsSound').addEventListener('click', function () {
    ensureAudio();
    muted = !muted;
    storeSet('kidsWords_muted', muted ? '1' : '0');
    updateParentLabels();
    if (!muted) { ensureAudio(); playPop(0); }
  });
  $('parentsSpeech').addEventListener('click', function () {
    ensureAudio();
    speechOn = !speechOn;
    storeSet('kidsWords_speech', speechOn ? '1' : '0');
    updateParentLabels();
    if (!speechOn) stopSpeaking();
    else speak('Talking on!');
  });
  parentsPanel.addEventListener('click', function (event) {
    if (event.target === parentsPanel) closeParents();
  });
  /* grown-ups-only text: tapping it simply speaks its own words */
  var parentsTip = document.querySelector('.parents-panel-tip');
  makeNarratable(parentsTip, function () { return speakTextOf(parentsTip); }, 'Hear this tip');

  /* ================= init ================= */
  updateParentLabels();
  sizeConfetti();
  showScreen('home');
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
    var HOLD_SEL = '#parentsBtn';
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
