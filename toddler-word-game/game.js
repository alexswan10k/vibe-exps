// ES5-compatible (Safari 10.1 floor): var/function only, no classes,
// arrows, template literals or async/await anywhere in this file.
function Game() {
    this.score = 0;
    this.target = null;
    this.options = [];
    this.gameState = 'playing'; // 'playing', 'success', 'storytelling'
    this.isGenerating = false;
    this.timer = null;
    this.geminiApiKey = ""; // Injected by user
    this.onStateChange = null;
    this.recentTargetIds = [];
}

Game.prototype.init = function () {
    this.newRound();
};

Game.prototype.newRound = function () {
    if (this.timer) clearTimeout(this.timer);
    this.gameState = 'playing';

    var target;
    if (window.ProcGen && window.ProcGen.nextTarget) {
        target = window.ProcGen.nextTarget(VOCABULARY, this.recentTargetIds);
    } else {
        target = VOCABULARY[Math.floor(Math.random() * VOCABULARY.length)];
    }
    this.target = target;
    this.recentTargetIds.push(target.id);
    if (this.recentTargetIds.length > 4) this.recentTargetIds.shift();

    var distractors = [];
    var guard = 0;
    while (distractors.length < 2 && guard < 100) {
        guard += 1;
        var option = VOCABULARY[Math.floor(Math.random() * VOCABULARY.length)];
        var seen = false;
        var di;
        for (di = 0; di < distractors.length; di += 1) {
            if (distractors[di].id === option.id) seen = true;
        }
        if (option.id !== this.target.id && !seen) {
            distractors.push(option);
        }
    }

    var all = [this.target].concat(distractors);
    if (window.ProcGen && window.ProcGen.shuffle) {
        this.options = window.ProcGen.shuffle(all);
    } else {
        this.options = all.sort(function () { return Math.random() - 0.5; });
    }

    if (this.onStateChange) this.onStateChange();
};

// Promise chain (not async/await) so this parses on Safari 10 / iOS 10.
Game.prototype.callGemini = function (prompt) {
    var self = this;
    if (!this.geminiApiKey) {
        console.warn("Gemini API Key not set. Hint/Story functionality will be limited.");
        return Promise.resolve(null);
    }
    this.isGenerating = true;
    if (this.onStateChange) this.onStateChange();
    var finish = function () {
        self.isGenerating = false;
        if (self.onStateChange) self.onStateChange();
    };
    return fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=' + this.geminiApiKey,
        {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }]
            })
        }
    ).then(function (response) {
        return response.json();
    }).then(function (data) {
        finish();
        if (data.error) {
            throw new Error(data.error.message);
        }
        return data.candidates[0].content.parts[0].text;
    }).catch(function (error) {
        finish();
        console.error("Gemini API Error:", error);
        return null;
    });
};

Game.prototype.generateClue = function () {
    var self = this;
    if (!this.target || this.gameState !== 'playing' || this.isGenerating) return;
    var ask = Promise.resolve(null);
    if (this.geminiApiKey) {
        var prompt = 'You are a helpful assistant for a 3-year-old child. Write a very simple, fun, 5-8 word hint describing the sound or action of a "' + this.target.word + '". Do not use the word "' + this.target.word + '" in the hint. Keep it playful.';
        ask = this.callGemini(prompt);
    }
    return ask.then(function (clue) {
        if (!clue) {
            clue = self.getStaticContent(STATIC_HINTS, GENERIC_HINT_TEMPLATES);
        }
        if (clue) {
            self.speak(clue);
        } else {
            self.speak("Can you find it?");
        }
    });
};

Game.prototype.generateStory = function () {
    var self = this;
    if (!this.target || this.isGenerating) return;
    if (this.timer) {
        clearTimeout(this.timer);
        this.timer = null;
    }
    this.gameState = 'storytelling';
    if (this.onStateChange) this.onStateChange();
    var ask = Promise.resolve(null);
    if (this.geminiApiKey) {
        var prompt = 'Write a cute, very short (2 sentences max) story for a 3-year-old about a friendly "' + this.target.word + '". Use simple words. Make it happy.';
        ask = this.callGemini(prompt);
    }
    return ask.then(function (story) {
        if (story) {
            self.speak(story);
            return;
        }
        // Simulate a brief delay so it feels like "making magic"
        return new Promise(function (r) { setTimeout(r, 600); }).then(function () {
            var fallback = self.getStaticContent(STATIC_STORIES, GENERIC_STORY_TEMPLATES);
            if (fallback) {
                self.speak(fallback);
            } else {
                self.gameState = 'success';
                if (self.onStateChange) self.onStateChange();
                self.speak("Good job!");
            }
        });
    });
};

Game.prototype.getStaticContent = function (specificMap, genericTemplates) {
    var id = this.target.id;
    var word = this.target.word;
    var color = this.target.color; // Used in some templates

    var options = specificMap[id];
    if (!options || options.length === 0) {
        options = genericTemplates;
    }

    var avoid = null;
    if (window.ProcGen && window.ProcGen.lastTemplateIndex) {
        avoid = window.ProcGen.lastTemplateIndex;
    }
    var idx = Math.floor(Math.random() * options.length);
    if (options.length > 1 && idx === avoid) {
        idx = (idx + 1) % options.length;
    }
    if (window.ProcGen) window.ProcGen.lastTemplateIndex = idx;
    var template = options[idx];
    return template.replace(/{word}/g, word).replace(/{color}/g, this.getColorName(color));
};

Game.prototype.getColorName = function (hex) {
    var map = {
        '#ef4444': 'red', '#3b82f6': 'blue', '#b45309': 'brown', '#fb923c': 'orange',
        '#facc15': 'yellow', '#94a3b8': 'gray', '#eab308': 'gold', '#93c5fd': 'light blue',
        '#06b6d4': 'cyan', '#0ea5e9': 'sky blue', '#059669': 'green', '#818cf8': 'indigo',
        '#f43f5e': 'pink', '#a855f7': 'purple', '#2563eb': 'dark blue', '#14b8a6': 'teal',
        '#6b7280': 'gray', '#ec4899': 'pink', '#16a34a': 'green', '#a5b4fc': 'pale purple',
        '#f59e0b': 'amber', '#10b981': 'emerald', '#ea580c': 'orange', '#f472b6': 'pink',
        '#8b5cf6': 'violet', '#6366f1': 'blue', '#64748b': 'slate', '#475569': 'dark gray',
        '#22c55e': 'green', '#1e40af': 'blue', '#fb7185': 'pink', '#fbbf24': 'yellow'
    };
    return map[hex] || 'pretty';
};

Game.prototype.handleOptionClick = function (option) {
    var self = this;
    if (this.gameState !== 'playing') return;

    if (option.id === this.target.id) {
        this.gameState = 'success';
        this.score += 1;
        this.speak("Yes! It's a " + this.target.word + "!");

        if (this.onStateChange) this.onStateChange();

        this.timer = setTimeout(function () {
            self.newRound();
        }, 4500);
    } else {
        this.speak("Oops, that is a " + option.word + ". Try again!");
    }
};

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

Game.prototype.speak = function (text, rate) {
    if (rate === undefined) rate = 0.9;
    text = cleanSpeechText(text);
    if (!text) return;
    if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();

        var utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = rate;
        utterance.pitch = 1.1;
        utterance.volume = 1;

        var voices = window.speechSynthesis.getVoices() || [];
        var preferredVoice = null;
        var i;
        for (i = 0; i < voices.length && !preferredVoice; i += 1) {
            var v = voices[i];
            if (v.lang && v.lang.indexOf('en') === 0 &&
                (v.name.indexOf('Samantha') >= 0 || v.name.indexOf('Daniel') >= 0 || v.name.indexOf('Flo') >= 0)) {
                preferredVoice = v;
            }
        }
        if (!preferredVoice) {
            for (i = 0; i < voices.length && !preferredVoice; i += 1) {
                var v2 = voices[i];
                if (v2.lang && v2.lang.indexOf('en') === 0 &&
                    v2.name.indexOf('Google') < 0 && v2.name.indexOf('Android') < 0) {
                    preferredVoice = v2;
                }
            }
        }
        if (!preferredVoice) {
            for (i = 0; i < voices.length && !preferredVoice; i += 1) {
                if (voices[i].lang && voices[i].lang.indexOf('en') === 0) {
                    preferredVoice = voices[i];
                }
            }
        }

        if (preferredVoice) utterance.voice = preferredVoice;

        window.speechSynthesis.speak(utterance);
    }
};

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
    var HOLD_SEL = '';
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
