/*
 * Tap-a-Story - tap words to hear them, fill the missing word, choose
 * what happens next. Plain script, file:// safe, no dependencies.
 *
 * Design contract (same family as Words & Stories / Little Explorer):
 *  - sound/speech only after a real tap gesture (synchronous speak())
 *  - one speak() choke point; word taps speak curated data, never
 *    scraped textContent containing emoji/glyphs
 *  - no timers-as-pressure, scores, buzzers or fail states; a wrong
 *    choice wiggles gently and the picture clue pulses
 *  - press-and-hold "Grown-ups" corner owns sound / talking controls
 *  - speech-absent and muted modes stay fully playable by pictures
 * Optional ?seed=N makes generation reproducible (harness only).
 */
(function () {
  'use strict';

  var Gen = window.TapStoryGen || null;
  var seedMatch = /[?&]seed=(\d+)/.exec(window.location.search || '');
  if (Gen && seedMatch && Gen.setSeed) {
    try { Gen.setSeed(parseInt(seedMatch[1], 10)); } catch (e) { /* plain random */ }
  }

  function $(id) { return document.getElementById(id); }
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
  function cap(word) { return word ? word.charAt(0).toUpperCase() + word.slice(1) : word; }

  /* ================= audio: WebAudio synth + guarded speech ================= */
  var audioCtx = null;
  var interacted = false;
  var muted = storeGet('kidsTapStory_muted') === '1';
  var speechOn = storeGet('kidsTapStory_speech') !== '0';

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
     display glyphs must never be scraped into an utterance. */
  function cleanSpeechText(t) {
    if (!t) return '';
    var s = String(t).replace(/[\u2018\u2019\u201C\u201D]/g, "'");
    s = s.replace(/[\uD800-\uDFFF]/g, ' ');
    s = s.replace(/[\u2600-\u27BF\uFE00-\uFE0F\u200D\u00B7\u2022\u2190-\u21FF\u2300-\u23FF\u2B00-\u2BFF]/g, ' ');
    s = s.replace(/&/g, ' and ');
    s = s.replace(/[\/+<>=\\|_~`^*#]/g, ' ');
    s = s.replace(/\s+/g, ' ').replace(/\s+([,.!?])/g, '$1').trim();
    return /[A-Za-z0-9]/.test(s) ? s : '';
  }
  function speak(text, rate) {
    text = cleanSpeechText(text);
    if (!speechOn || !interacted || !text) return;
    var synth = window.speechSynthesis;
    if (!synth || typeof synth.speak !== 'function' || typeof window.SpeechSynthesisUtterance !== 'function') return;
    try {
      synth.cancel();
      var u = new window.SpeechSynthesisUtterance(text);
      u.rate = rate || 0.95; u.pitch = 1.08; u.volume = 1; u.lang = 'en-US';
      synth.speak(u);
    } catch (e) { /* silent fallback: pictures still teach */ }
  }
  function stopSpeaking() {
    var synth = window.speechSynthesis;
    if (synth && typeof synth.cancel === 'function') { try { synth.cancel(); } catch (e) {} }
  }
  function speakTextOf(node) {
    return node ? cleanSpeechText(node.textContent || '') : '';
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
    function draw() {
      confettiCtx.clearRect(0, 0, W, H);
      var j;
      for (j = 0; j < parts.length; j++) {
        var q = parts[j];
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
      var j2;
      for (j2 = 0; j2 < parts.length; j2++) { parts[j2].y = Math.random() * H * 0.7; parts[j2].x = Math.random() * W; }
      draw();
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
      draw();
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
  function clearHint(row) {
    if (!row) return;
    var btns = row.querySelectorAll('.hint-pulse'), i;
    for (i = 0; i < btns.length; i++) btns[i].classList.remove('hint-pulse');
  }
  var PRAISE = ['Great story!', 'Well done!', 'You did it!', 'Super reading!'];
  var praiseIdx = Math.floor(Math.random() * PRAISE.length);
  function nextPraise() {
    praiseIdx = (praiseIdx + 1) % PRAISE.length;
    return PRAISE[praiseIdx];
  }

  /* ================= word highlighting (karaoke) ================= */
  var hlToken = 0;
  function stopHighlight() {
    hlToken++;
    var btns = document.querySelectorAll('.word-btn.hl'), i;
    for (i = 0; i < btns.length; i++) btns[i].classList.remove('hl');
  }
  function startHighlight(container, sentence) {
    hlToken++;
    var tok = hlToken;
    var btns = container.querySelectorAll('.word-btn');
    var i;
    for (i = 0; i < btns.length; i++) btns[i].classList.remove('hl');
    var delay = 70;
    for (i = 0; i < sentence.tokens.length; i++) {
      (function (idx, d) {
        window.setTimeout(function () {
          if (tok !== hlToken) return;
          var j;
          for (j = 0; j < btns.length; j++) btns[j].classList.remove('hl');
          if (btns[idx]) btns[idx].classList.add('hl');
        }, d);
      })(i, delay);
      delay += 190 + (sentence.tokens[i].speak || '').length * 55;
    }
  }
  function announceSentence(container, sentence) {
    speak(sentence.text);
    startHighlight(container, sentence);
  }

  /* ================= Word Explorer pop ================= */
  var popToken = null;
  function showWordPop(token) {
    popToken = token;
    $('wordPopPic').textContent = token.pic || '';
    $('wordPopWord').textContent = cap(token.speak || token.w || '');
    var wp = $('wordPop');
    wp.classList.remove('hidden');
    pop($('wordPopSay'));
  }
  function hideWordPop() {
    var wp = $('wordPop');
    if (wp) wp.classList.add('hidden');
    popToken = null;
  }
  $('wordPopSay').addEventListener('click', function () {
    ensureAudio();
    if (popToken) speak(popToken.speak, 0.72);
    playTick();
  });
  $('wordPopClose').addEventListener('click', function () {
    ensureAudio();
    hideWordPop();
    playTick();
  });

  /* ================= sentence rendering ================= */
  function onWordTap(btn, token) {
    ensureAudio();
    stopHighlight();
    pop(btn);
    playPop(0);
    if (token.pic) {
      showWordPop(token);
      speak(token.speak, 0.78);
    } else {
      speak(token.speak);
    }
  }
  function renderSentence(container, sentence) {
    container.innerHTML = '';
    var punct = sentence.text ? sentence.text.charAt(sentence.text.length - 1) : '.';
    var i;
    for (i = 0; i < sentence.tokens.length; i++) {
      (function (idx) {
        var token = sentence.tokens[idx];
        if (token.blank) {
          var b = el('button', 'blank-slot');
          b.type = 'button';
          b.setAttribute('aria-label', 'Missing word picture clue');
          b.dataset.blank = '1';
          b.appendChild(el('span', 'blank-pic', token.pic || '?'));
          b.appendChild(el('span', 'blank-q', '?'));
          b.addEventListener('click', function () {
            ensureAudio();
            stopHighlight();
            pop(b);
            showWordPop(token);
            speak(token.speak, 0.78);
          });
          container.appendChild(b);
          return;
        }
        var btn = el('button', 'word-btn' + (token.pic ? ' is-content' : ''));
        btn.type = 'button';
        var disp = idx === 0 ? cap(token.w) : token.w;
        if (idx === sentence.tokens.length - 1 && (punct === '.' || punct === '!' || punct === '?')) disp += punct;
        btn.setAttribute('aria-label', token.speak);
        btn.dataset.word = token.w;
        btn.dataset.speak = token.speak;
        if (token.pic) btn.appendChild(el('span', 'word-pic', token.pic));
        btn.appendChild(el('span', 'word-text', disp));
        btn.addEventListener('click', function () { onWordTap(btn, token); });
        container.appendChild(btn);
      })(i);
    }
  }
  function renderDots(container, total, current) {
    container.innerHTML = '';
    var i;
    for (i = 0; i < total; i++) {
      container.appendChild(el('span', 'progress-dot' + (i <= current ? ' on' : '')));
    }
  }

  /* ================= navigation ================= */
  var TITLES = {
    home: { icon: '📖', text: 'Tap-a-Story' },
    read: { icon: '📖', text: 'Read a Story' },
    fill: { icon: '🧩', text: 'Missing Word' },
    branch: { icon: '🔀', text: 'What Happens Next' }
  };
  var currentScreen = 'home';

  function currentSayText() {
    if (currentScreen === 'home') return speakTextOf($('bubbleText'));
    if (currentScreen === 'read') return readStory ? readStory.sentences[readIdx].text : '';
    if (currentScreen === 'fill') {
      if (!fillData) return 'Which word fits the picture?';
      return fillSolved ? fillData.textSolved : fillData.promptSpeak;
    }
    if (currentScreen === 'branch') {
      if (brStage === 'decide1' || brStage === 'decide2') return brPromptTextStr;
      return brCurrent ? brCurrent.text : '';
    }
    return '';
  }

  function showScreen(name) {
    currentScreen = name;
    var ids = ['home', 'read', 'fill', 'branch'];
    var i;
    for (i = 0; i < ids.length; i++) {
      var s = $('screen-' + ids[i]);
      if (s) s.classList.toggle('active', ids[i] === name);
    }
    var t = TITLES[name] || TITLES.home;
    var iconEl = $('stationTitleIcon'), textEl = $('stationTitleText');
    if (iconEl) iconEl.textContent = t.icon;
    if (textEl) textEl.textContent = t.text;
    stopHighlight();
    hideWordPop();
  }
  function goHome() {
    ensureAudio();
    stopSpeaking();
    showScreen('home');
    playPop(0);
  }

  var gotoBtns = document.querySelectorAll('[data-goto]');
  var gi;
  for (gi = 0; gi < gotoBtns.length; gi++) {
    (function (btn) {
      btn.addEventListener('click', function () {
        ensureAudio();
        var dest = btn.getAttribute('data-goto');
        showScreen(dest);
        if (dest === 'read') startRead();
        else if (dest === 'fill') startFill();
        else if (dest === 'branch') startBranch();
        playPop(0);
      });
    })(gotoBtns[gi]);
  }
  $('homeBtn').addEventListener('click', goHome);
  $('speakBtn').addEventListener('click', function () {
    ensureAudio();
    speak(currentSayText());
  });
  $('homeBubble').addEventListener('click', function () {
    ensureAudio();
    playPop(0);
    speak(speakTextOf($('bubbleText')));
  });
  makeNarratable($('stationTitle'), function () { return speakTextOf($('stationTitleText')); }, 'Hear the title');

  /* ============================================================
     1. READ-A-STORY
     ============================================================ */
  var readStory = null, readIdx = 0;
  function renderRead(announce) {
    if (!readStory) return;
    hideWordPop();
    var sentence = readStory.sentences[readIdx];
    renderSentence($('readSentence'), sentence);
    renderDots($('readDots'), readStory.sentences.length, readIdx);
    if (announce) announceSentence($('readSentence'), sentence);
  }
  function startRead() {
    if (!Gen) return;
    readStory = Gen.genStory();
    readIdx = 0;
    $('readSidePic').textContent = readStory.heroPic;
    $('readBottomBar').classList.remove('hidden');
    $('readFinish').classList.add('hidden');
    renderRead(true);
  }
  function finishRead() {
    stopHighlight();
    hideWordPop();
    $('readBottomBar').classList.add('hidden');
    $('readFinish').classList.remove('hidden');
    playSuccess();
    celebrate();
    speak('The end! ' + nextPraise());
    pop($('readNew'));
  }
  $('readSpeaker').addEventListener('click', function () {
    ensureAudio();
    if (readStory) announceSentence($('readSentence'), readStory.sentences[readIdx]);
  });
  $('readNext').addEventListener('click', function () {
    ensureAudio();
    if (!readStory) return;
    if (readIdx < readStory.sentences.length - 1) {
      readIdx++;
      renderRead(true);
      playPop(readIdx);
    } else {
      finishRead();
    }
  });
  $('readNew').addEventListener('click', function () { ensureAudio(); startRead(); });
  $('readHome').addEventListener('click', goHome);

  /* ============================================================
     2. FILL THE MISSING WORD
     ============================================================ */
  var fillData = null, fillSolved = false, fillWrongs = 0;
  function renderFillSentence() {
    if (!fillData) return;
    hideWordPop();
    if (fillSolved) {
      renderSentence($('fillSentence'), { tokens: fillData.solvedTokens, text: fillData.textSolved });
    } else {
      renderSentence($('fillSentence'), { tokens: fillData.tokens, text: fillData.textWithBlank });
    }
  }
  function renderFillChoices() {
    var row = $('fillChoices');
    row.innerHTML = '';
    var i;
    for (i = 0; i < fillData.choices.length; i++) {
      (function (choice) {
        var b = el('button', 'choice-btn');
        b.type = 'button';
        b.setAttribute('aria-label', choice.word);
        b.dataset.correct = choice.correct ? '1' : '0';
        b.dataset.word = choice.word;
        b.appendChild(el('span', 'choice-pic', choice.pic));
        b.appendChild(el('span', 'choice-word', choice.word));
        b.addEventListener('click', function () { onFillPick(b, choice); });
        row.appendChild(b);
      })(fillData.choices[i]);
    }
  }
  function startFill() {
    if (!Gen) return;
    fillData = Gen.genFill();
    var guard = 0;
    while (!fillData && guard < 10) { fillData = Gen.genFill(); guard++; }
    if (!fillData) return;
    fillSolved = false;
    fillWrongs = 0;
    $('fillNext').classList.remove('ready');
    $('fillHeroPic').textContent = fillData.heroPic;
    $('fillPromptText').textContent = 'Which word fits the picture?';
    $('fillPrompt').setAttribute('aria-label', 'Hear the question: ' + fillData.promptSpeak);
    renderFillSentence();
    renderFillChoices();
    speak(fillData.promptSpeak);
  }
  function onFillPick(btn, choice) {
    ensureAudio();
    if (!fillData || fillSolved) return;
    if (choice.correct) {
      fillSolved = true;
      clearHint($('fillChoices'));
      btn.classList.add('is-correct');
      btn.appendChild(el('span', 'choice-star', '⭐'));
      pop(btn);
      playSuccess();
      celebrate();
      renderFillSentence();
      announceSentence($('fillSentence'), { tokens: fillData.solvedTokens, text: fillData.textSolved });
      $('fillNext').classList.add('ready');
    } else {
      fillWrongs++;
      wiggle(btn);
      playSoftWrong();
      speak(fillData.promptSpeak);
      var clue = $('fillSentence').querySelector('.blank-slot');
      if (clue) clue.classList.add('hint-pulse');
      if (fillWrongs >= 2) {
        var correctBtn = $('fillChoices').querySelector('[data-correct="1"]');
        if (correctBtn) correctBtn.classList.add('hint-pulse');
      }
    }
  }
  $('fillPrompt').addEventListener('click', function () {
    ensureAudio();
    if (fillData) speak(fillSolved ? fillData.textSolved : fillData.promptSpeak);
  });
  $('fillNext').addEventListener('click', function () {
    ensureAudio();
    startFill();
  });

  /* ============================================================
     3. CHOOSE WHAT HAPPENS NEXT (2 decision points)
     ============================================================ */
  var brCtx = null, brStage = 'intro', brCurrent = null, brChosen1 = null;
  var brPromptTextStr = '', brDotsIdx = 0;
  function showBranchSentence(sentence, announce) {
    $('branchDecideWrap').classList.add('hidden');
    $('branchSentenceWrap').classList.remove('hidden');
    $('branchFinish').classList.add('hidden');
    $('branchBottomBar').classList.remove('hidden');
    brCurrent = sentence;
    hideWordPop();
    renderSentence($('branchSentence'), sentence);
    renderDots($('branchDots'), 3, brDotsIdx);
    if (announce) announceSentence($('branchSentence'), sentence);
  }
  function startBranch() {
    if (!Gen) return;
    brCtx = Gen.genBranchContext();
    brChosen1 = null;
    brDotsIdx = 0;
    brStage = 'intro';
    $('branchSidePic').textContent = brCtx.hero.pic;
    $('branchPromptPic').textContent = brCtx.hero.pic;
    showBranchSentence(Gen.introSentence(brCtx), true);
  }
  function showDecide(level) {
    brStage = level === 1 ? 'decide1' : 'decide2';
    stopHighlight();
    hideWordPop();
    $('branchSentenceWrap').classList.add('hidden');
    $('branchDecideWrap').classList.remove('hidden');
    brPromptTextStr = level === 1
      ? ('What does ' + cap(brCtx.hero.word) + ' do next?')
      : 'What happens at the end?';
    $('branchPromptText').textContent = brPromptTextStr;
    $('branchPrompt').setAttribute('aria-label', 'Hear the question: ' + brPromptTextStr);
    var options = level === 1 ? Gen.makeBranch1Options(brCtx) : Gen.makeEndOptions(brCtx, brChosen1);
    var row = $('branchChoices');
    row.innerHTML = '';
    var i;
    for (i = 0; i < options.length; i++) {
      (function (opt) {
        var b = el('button', 'choice-btn');
        b.type = 'button';
        b.setAttribute('aria-label', opt.say);
        b.dataset.branchId = opt.id;
        b.dataset.level = String(level);
        b.appendChild(el('span', 'choice-pic', opt.pic));
        b.appendChild(el('span', 'choice-word', opt.label));
        b.addEventListener('click', function () { onBranchPick(b, opt, level); });
        row.appendChild(b);
      })(options[i]);
    }
    speak(brPromptTextStr);
  }
  function onBranchPick(btn, opt, level) {
    ensureAudio();
    pop(btn);
    playPop(level);
    if (level === 1) {
      brChosen1 = opt;
      brStage = 'acted';
      brDotsIdx = 1;
    } else {
      brStage = 'end';
      brDotsIdx = 2;
    }
    showBranchSentence(opt.sentence, true);
  }
  function finishBranch() {
    brStage = 'done';
    stopHighlight();
    hideWordPop();
    $('branchBottomBar').classList.add('hidden');
    $('branchFinish').classList.remove('hidden');
    playSuccess();
    celebrate();
    speak('The end! ' + nextPraise());
    pop($('branchNew'));
  }
  $('branchSpeaker').addEventListener('click', function () {
    ensureAudio();
    if (brCurrent) announceSentence($('branchSentence'), brCurrent);
  });
  $('branchNext').addEventListener('click', function () {
    ensureAudio();
    if (!brCtx) return;
    if (brStage === 'intro') showDecide(1);
    else if (brStage === 'acted') showDecide(2);
    else if (brStage === 'end') finishBranch();
  });
  $('branchPrompt').addEventListener('click', function () {
    ensureAudio();
    speak(brPromptTextStr);
  });
  $('branchNew').addEventListener('click', function () { ensureAudio(); startBranch(); });
  $('branchHome').addEventListener('click', goHome);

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
      if (event.detail === 0) openParents();
      if (!holdOpened) event.preventDefault();
    });
  }
  $('parentsClose').addEventListener('click', function () { closeParents(); });
  $('parentsSound').addEventListener('click', function () {
    ensureAudio();
    muted = !muted;
    storeSet('kidsTapStory_muted', muted ? '1' : '0');
    updateParentLabels();
    if (!muted) { ensureAudio(); playPop(0); }
  });
  $('parentsSpeech').addEventListener('click', function () {
    ensureAudio();
    speechOn = !speechOn;
    storeSet('kidsTapStory_speech', speechOn ? '1' : '0');
    updateParentLabels();
    if (!speechOn) stopSpeaking();
    else speak('Talking on!');
  });
  parentsPanel.addEventListener('click', function (event) {
    if (event.target === parentsPanel) closeParents();
  });
  var parentsTip = document.querySelector('.parents-panel-tip');
  makeNarratable(parentsTip, function () { return speakTextOf(parentsTip); }, 'Hear this tip');

  /* ================= init ================= */
  updateParentLabels();
  sizeConfetti();
  showScreen('home');

  /* Small harness/test handle (no child-facing surface). */
  window.__TAPSTORY__ = {
    version: 1,
    gen: Gen,
    screen: function () { return currentScreen; },
    readState: function () {
      return {
        idx: readIdx,
        total: readStory ? readStory.sentences.length : 0,
        key: readStory ? readStory.key : ''
      };
    },
    fillState: function () {
      return {
        solved: fillSolved,
        correct: fillData ? fillData.correct.word : '',
        category: fillData ? fillData.category : '',
        choices: fillData ? fillData.choices.map(function (c) { return c.word; }) : []
      };
    },
    branchState: function () {
      return {
        stage: brStage,
        hero: brCtx ? brCtx.hero.word : '',
        chosen1: brChosen1 ? brChosen1.id : '',
        currentText: brCurrent ? brCurrent.text : ''
      };
    }
  };
})();

/* iOS 10 / Safari 10.1 touch + visible-height rules (ES5), proven in the
   sibling kids demos. A genuine tap sequence (touchstart -> touchend,
   little movement, same target) fires the control's click directly;
   preventDefault on touchend stops the native synthetic click, and a
   capture-phase guard swallows any late native click so handlers run
   exactly once. Press-and-hold "Grown-ups" is excluded (its native
   click carries hold/keyboard semantics). Ancestor walks are guarded
   so SVG/text nodes never throw. */
(function () {
  function manualMatch(el, sel) {
    try {
      if (!sel) return false;
      var c = sel.charAt(0);
      if (c === '#') return el.id === sel.slice(1);
      if (c === '.') {
        if (el.classList && el.classList.contains) return el.classList.contains(sel.slice(1));
        var cls = (el.className && el.className.baseVal !== undefined) ? el.className.baseVal : (el.className || '');
        return (' ' + String(cls) + ' ').indexOf(' ' + sel.slice(1) + ' ') >= 0;
      }
      if (c === '[') {
        var attr = sel.slice(1, sel.length - 1).split('=')[0];
        return !!(el.hasAttribute && el.hasAttribute(attr));
      }
      return ((el.tagName || el.localName || '') + '').toLowerCase() === sel.toLowerCase();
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
    if (!t || !start.el || start.el.disabled) return;
    var dx = t.clientX - start.x, dy = t.clientY - start.y;
    if (dx * dx + dy * dy > 784 || Date.now() - start.time > 800) return;
    if (nearestInteractive(e.target) !== start.el) return;
    if (HOLD_SEL && elMatches(start.el, HOLD_SEL)) return;
    if (e.preventDefault) e.preventDefault();
    fireTap(start.el);
  }, false);
  function blockPlayTouchMove(e) {
    var t = e.target;
    if (t && (touchClosest(t, 'button') || touchClosest(t, 'canvas') || touchClosest(t, '.parents-panel') || touchClosest(t, '#parentsPanel'))) return;
    if (e.preventDefault) e.preventDefault();
  }
  document.addEventListener('touchmove', blockPlayTouchMove, { passive: false });
  document.addEventListener('gesturestart', function (e) { if (e.preventDefault) e.preventDefault(); });
  function visibleHeight() {
    var h = window.innerHeight || (document.documentElement && document.documentElement.clientHeight) || 0;
    if (!h) return 0;
    var ua = navigator.userAgent || '';
    var isIPadSafari = /iPad/.test(ua) && /Safari\//.test(ua) && !/CriOS|FxiOS/.test(ua) && !navigator.standalone;
    if (isIPadSafari) h -= 96;
    return h > 200 ? h : window.innerHeight || h;
  }
  function setAppHeight() {
    var h = visibleHeight();
    if (!h) return;
    try { document.documentElement.style.setProperty('--app-height', h + 'px'); } catch (err) {}
    var app = document.getElementById('app');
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
  }, false);
  window.addEventListener('load', setAppHeight, false);
})();
