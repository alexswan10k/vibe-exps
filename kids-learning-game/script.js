/**
 * Main controller for Little Explorer (4-year-old learning mini-games).
 * Coordinates Home, Colours, Counting 1-5, Animals & Sounds, and Shapes.
 */
(function (global) {
    'use strict';

    // Safari <=10: SVG elements may lack Element.closest, and tapping an
    // inline-SVG icon inside a button must still find the button.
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
    if (typeof Element !== 'undefined' && Element.prototype && !Element.prototype.remove) {
        Element.prototype.remove = function () { if (this.parentNode) this.parentNode.removeChild(this); };
    }

    const STAR_CAP = 5;
    const PROGRESS_KEY = 'kids_game_progress_v1';
    const GAME_IDS = ['colours', 'counting', 'animals', 'shapes', 'letters', 'patterns', 'oddone', 'calendar'];

    class KidsLearningApp {
        constructor() {
            this.sound = new global.SoundEngine();
            this.confetti = new global.ConfettiOverlay(document.getElementById('confetti-canvas'));

            this.els = {
                app: document.getElementById('app'),
                homeBtn: document.getElementById('home-btn'),
                homeBtnIcon: document.getElementById('home-btn-icon'),
                homeTitlePill: document.getElementById('home-title-pill'),
                soundBtn: document.getElementById('sound-btn'),
                soundBtnIcon: document.getElementById('sound-btn-icon'),
                soundBtnTag: document.getElementById('sound-btn-tag'),
                starRibbon: document.getElementById('star-ribbon'),
                homeView: document.getElementById('home-view'),
                homeGrid: document.getElementById('home-grid'),
                homeMascotBtn: document.getElementById('home-mascot-btn'),
                homeMascotArt: document.getElementById('home-mascot-art'),
                homeGuideArrow: document.getElementById('home-guide-arrow'),
                gameView: document.getElementById('game-view'),
                gameMascotBtn: document.getElementById('game-mascot-btn'),
                gameMascotArt: document.getElementById('game-mascot-art'),
                promptCard: document.getElementById('prompt-card'),
                promptVisual: document.getElementById('prompt-visual'),
                promptSpeaker: document.getElementById('prompt-speaker'),
                promptParentHint: document.getElementById('prompt-parent-hint'),
                promptArrow: document.getElementById('prompt-arrow'),
                playStage: document.getElementById('play-stage'),
                parentsBtn: document.getElementById('parents-btn'),
                parentsPanel: document.getElementById('parents-panel'),
                parentsClose: document.getElementById('parents-close'),
                parentsSound: document.getElementById('parents-sound'),
                parentsSpeech: document.getElementById('parents-speech'),
                parentsReset: document.getElementById('parents-reset')
            };

            const savedProgress = this._loadProgress();
            this.state = {
                screen: 'home',
                stars: savedProgress.stars,
                starsByGame: savedProgress.starsByGame,
                easeNext: {},
                lastMissId: null,
                lastMissAt: 0,
                locked: false,
                wrongCount: 0,
                lastTargets: {
                    colours: null,
                    coloursBase: null,
                    shadeVariant: null,
                    countingCount: null,
                    countingTheme: null,
                    sum: null,
                    animals: null,
                    shapes: null,
                    letters: null,
                    patterns: null,
                    oddone: null,
                    colourSort: null,
                    colourMix: null,
                    multTotal: null,
                    calendarDay: null,
                    calendarMonth: null,
                    calendarSeason: null
                },
                completedByGame: savedProgress.completedByGame,
                round: null
            };

            this.pendingTimers = [];
            this.reducedMotionQuery = global.matchMedia
                ? global.matchMedia('(prefers-reduced-motion: reduce)')
                : null;

            this._initStaticUi();
            this._bindEvents();
            this._renderStarRibbon(false);
            this._syncSoundButton();
        }

        _defaultProgress() {
            const starsByGame = {};
            const completedByGame = { multiplication: 0 };
            for (let i = 0; i < GAME_IDS.length; i += 1) {
                starsByGame[GAME_IDS[i]] = 0;
                completedByGame[GAME_IDS[i]] = 0;
            }
            return { stars: 0, starsByGame: starsByGame, completedByGame: completedByGame };
        }

        _loadProgress() {
            const fallback = this._defaultProgress();
            try {
                const raw = global.localStorage && global.localStorage.getItem(PROGRESS_KEY);
                if (!raw) return fallback;
                const parsed = JSON.parse(raw);
                if (!parsed || typeof parsed !== 'object') return fallback;
                const starsByGame = Object.assign({}, fallback.starsByGame, parsed.starsByGame || {});
                const completedByGame = Object.assign({}, fallback.completedByGame, parsed.completedByGame || {});
                const stars = typeof parsed.stars === 'number' && parsed.stars >= 0 ? parsed.stars : 0;
                return { stars: stars, starsByGame: starsByGame, completedByGame: completedByGame };
            } catch (err) {
                return fallback;
            }
        }

        _saveProgress() {
            try {
                if (!global.localStorage) return;
                global.localStorage.setItem(PROGRESS_KEY, JSON.stringify({
                    stars: this.state.stars,
                    starsByGame: this.state.starsByGame,
                    completedByGame: this.state.completedByGame
                }));
            } catch (err) {
                // Ignore storage failures in restricted file:// contexts.
            }
        }

        resetProgress() {
            const fresh = this._defaultProgress();
            this.state.stars = fresh.stars;
            this.state.starsByGame = fresh.starsByGame;
            this.state.completedByGame = fresh.completedByGame;
            this.state.easeNext = {};
            this._saveProgress();
            this._renderStarRibbon(false);
            this._refreshHomeBadges();
        }

        _refreshHomeBadges() {
            if (!this.els.homeGrid) return;
            const badges = this.els.homeGrid.querySelectorAll('.home-card-stars');
            for (let i = 0; i < badges.length; i += 1) {
                const gameId = badges[i].dataset.starsFor;
                const count = (this.state.starsByGame && this.state.starsByGame[gameId]) || 0;
                badges[i].textContent = '★ ' + count;
                badges[i].classList.toggle('hidden', count === 0);
            }
        }

        _initStaticUi() {
            const VF = global.VisualFactory;
            this.els.homeBtnIcon.innerHTML = VF.createIconSvg('home');
            this.els.homeMascotArt.innerHTML = VF.createMascotSvg('idle');
            this.els.homeMascotBtn.classList.add('is-bouncing');
            this.els.homeGuideArrow.innerHTML = VF.createIconSvg('arrow-down');
            this.els.gameMascotArt.innerHTML = VF.createMascotSvg('idle');
            this.els.promptSpeaker.innerHTML = VF.createIconSvg('speaker');
            this.els.promptArrow.innerHTML = VF.createIconSvg('arrow-down');
            this._buildHomeCards();
        }

        _buildHomeCards() {
            const VF = global.VisualFactory;
            const frag = document.createDocumentFragment();
            const games = global.GameData.MINI_GAMES;

            for (let i = 0; i < games.length; i += 1) {
                const game = games[i];
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'home-card';
                btn.dataset.game = game.id;
                btn.setAttribute('aria-label', 'Play ' + game.label);
                btn.style.setProperty('--card-bg', game.bg);
                btn.style.setProperty('--card-border', game.border);
                btn.style.setProperty('--card-shadow', game.shadow);

                const art = document.createElement('span');
                art.className = 'home-card-art';
                art.innerHTML = VF.createHomeCardArt(game.id);

                const caption = document.createElement('span');
                caption.className = 'parent-caption';
                caption.textContent = game.label;

                const starsBadge = document.createElement('span');
                starsBadge.className = 'home-card-stars hidden';
                starsBadge.dataset.starsFor = game.id;
                starsBadge.setAttribute('aria-hidden', 'true');
                starsBadge.textContent = '★ 0';

                btn.appendChild(art);
                btn.appendChild(caption);
                btn.appendChild(starsBadge);
                frag.appendChild(btn);
            }

            this.els.homeGrid.innerHTML = '';
            this.els.homeGrid.appendChild(frag);
            this._refreshHomeBadges();
        }

        _bindEvents() {
            const self = this;

            this.els.soundBtn.addEventListener('click', function () {
                self.sound.unlock();
                const muted = self.sound.toggleMuted();
                self._syncSoundButton();
                if (!muted) {
                    self.sound.playTap();
                    if (self.state.screen !== 'home') {
                        self._speakCurrentPrompt();
                    }
                }
            });

            this.els.homeBtn.addEventListener('click', function () {
                self.sound.unlock();
                self.sound.playTap();
                self.goHome();
            });

            this.els.homeMascotBtn.addEventListener('click', function () {
                self.sound.unlock();
                self.sound.playCelebration();
                self._cheerMascot(self.els.homeMascotBtn, self.els.homeMascotArt);
                self.sound.speak('Hi friend! Pick a picture to play!');
            });

            this.els.homeGrid.addEventListener('click', function (event) {
                const card = closestUp(event.target, '.home-card');
                if (!card) return;
                self.sound.unlock();
                self.sound.playTap();
                self.startMiniGame(card.dataset.game);
            });

            this.els.gameMascotBtn.addEventListener('click', function () {
                self.sound.unlock();
                self._repeatClue();
            });

            this.els.promptCard.addEventListener('click', function () {
                self.sound.unlock();
                self._repeatClue();
            });

            this.els.playStage.addEventListener('click', function (event) {
                if (self.state.screen === 'home' || self.state.locked) {
                    return;
                }
                self.sound.unlock();

                if (self.state.screen === 'calendar') {
                    const calCell = closestUp(event.target, '.calendar-cell');
                    if (calCell) {
                        self._handleCalendarTap(calCell);
                        return;
                    }
                    const calCard = closestUp(event.target, '.choice-card');
                    if (calCard) {
                        self._handleChoiceTap(calCard);
                    }
                    return;
                }

                if (self.state.screen === 'counting') {
                    if (self.state.round &&
                        (self.state.round.kind === 'sum' || self.state.round.kind === 'multiply')) {
                        const groupBox = closestUp(event.target, '.group-box');
                        if (groupBox) {
                            self._handleGroupBoxTap(groupBox);
                            return;
                        }
                        const sumCard = closestUp(event.target, '.choice-card');
                        if (sumCard) {
                            self._handleChoiceTap(sumCard);
                        }
                        return;
                    }
                    const countBtn = closestUp(event.target, '.count-item-btn');
                    if (countBtn) {
                        self._handleCountingTap(countBtn);
                    } else {
                        self._nudgeUncountedItem();
                    }
                    return;
                }

                const choiceCard = closestUp(event.target, '.choice-card');
                if (choiceCard) {
                    self._handleChoiceTap(choiceCard);
                }
            });

            // Grown-ups corner: press-and-hold (~900ms) opens the panel,
            // so a child's ordinary tap on the pill does nothing.
            if (this.els.parentsBtn && this.els.parentsPanel) {
                let holdTimer = null;
                let holdOpened = false;
                const clearHold = function () {
                    if (holdTimer) {
                        global.clearTimeout(holdTimer);
                        holdTimer = null;
                    }
                };
                const startHold = function () {
                    holdOpened = false;
                    clearHold();
                    holdTimer = global.setTimeout(function () {
                        holdOpened = true;
                        self._openParentsPanel();
                    }, 900);
                };
                // Safari <13 has no Pointer Events: touchstart/touchend drive the same hold (clear+restart if both fire).
                this.els.parentsBtn.addEventListener('pointerdown', startHold);
                this.els.parentsBtn.addEventListener('touchstart', startHold);
                this.els.parentsBtn.addEventListener('pointerup', clearHold);
                this.els.parentsBtn.addEventListener('pointercancel', clearHold);
                this.els.parentsBtn.addEventListener('pointerleave', clearHold);
                this.els.parentsBtn.addEventListener('touchend', clearHold);
                this.els.parentsBtn.addEventListener('touchcancel', clearHold);
                this.els.parentsBtn.addEventListener('click', function (event) {
                    // Keyboard activation (detail === 0) opens directly;
                    // a child's tap (detail >= 1, no hold) is ignored.
                    if (event.detail === 0) {
                        self._openParentsPanel();
                    }
                    void holdOpened;
                });

                this.els.parentsClose.addEventListener('click', function () {
                    self._closeParentsPanel();
                });
                this.els.parentsSound.addEventListener('click', function () {
                    self.sound.unlock();
                    const muted = self.sound.toggleMuted();
                    self._syncSoundButton();
                    if (!muted) {
                        self.sound.playTap();
                    }
                });
                this.els.parentsSpeech.addEventListener('click', function () {
                    self.sound.unlock();
                    const on = self.sound.setSpeechEnabled(!self.sound.isSpeechEnabled());
                    self._syncParentPanel();
                    if (on) {
                        self.sound.playTap();
                        self.sound.speak('Talking on!');
                    }
                });
                this.els.parentsReset.addEventListener('click', function () {
                    const btn = self.els.parentsReset;
                    if (btn.dataset.armed === '1') {
                        btn.dataset.armed = '0';
                        btn.textContent = 'Reset stars & progress';
                        self.resetProgress();
                        self._closeParentsPanel();
                        self.goHome();
                    } else {
                        btn.dataset.armed = '1';
                        btn.textContent = 'Tap again to really reset';
                        self._schedule(function () {
                            btn.dataset.armed = '0';
                            btn.textContent = 'Reset stars & progress';
                        }, 3000);
                    }
                });
                this.els.parentsPanel.addEventListener('click', function (event) {
                    if (event.target === self.els.parentsPanel) {
                        self._closeParentsPanel();
                    }
                });
            }
        }

        _openParentsPanel() {
            if (!this.els.parentsPanel) return;
            this.sound.unlock();
            this.els.parentsPanel.classList.remove('hidden');
            this._syncParentPanel();
        }

        _closeParentsPanel() {
            if (!this.els.parentsPanel) return;
            this.els.parentsPanel.classList.add('hidden');
            if (this.els.parentsReset) {
                this.els.parentsReset.dataset.armed = '0';
                this.els.parentsReset.textContent = 'Reset stars & progress';
            }
        }

        _syncParentPanel() {
            if (!this.els.parentsSound || !this.els.parentsSpeech) return;
            this.els.parentsSound.textContent = this.sound.isMuted() ? 'Sound: Off' : 'Sound: On';
            this.els.parentsSound.setAttribute('aria-pressed', this.sound.isMuted() ? 'true' : 'false');
            this.els.parentsSpeech.textContent = this.sound.isSpeechEnabled() ? 'Talking: On' : 'Talking: Off';
            this.els.parentsSpeech.setAttribute('aria-pressed', this.sound.isSpeechEnabled() ? 'true' : 'false');
        }

        _schedule(fn, ms) {
            const id = global.setTimeout(fn, ms);
            this.pendingTimers.push(id);
            return id;
        }

        _clearTimers() {
            for (let i = 0; i < this.pendingTimers.length; i += 1) {
                global.clearTimeout(this.pendingTimers[i]);
            }
            this.pendingTimers = [];
            this._removeFlyingShapes();
        }

        _removeFlyingShapes() {
            const clones = document.querySelectorAll('.flying-shape');
            for (let i = 0; i < clones.length; i += 1) {
                clones[i].remove();
            }
        }

        _syncSoundButton() {
            const muted = this.sound.isMuted();
            this.els.soundBtnIcon.innerHTML = global.VisualFactory.createIconSvg(
                muted ? 'sound-off' : 'sound-on'
            );
            this.els.soundBtnTag.textContent = muted ? 'Muted' : 'Sound';
            this.els.soundBtn.setAttribute('aria-pressed', muted ? 'true' : 'false');
            this.els.soundBtn.setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off');
            this._syncParentPanel();
        }

        _renderStarRibbon(popIndex) {
            const VF = global.VisualFactory;
            const filledCount = this.state.stars % STAR_CAP === 0 && this.state.stars > 0 && popIndex === STAR_CAP - 1
                ? STAR_CAP
                : this.state.stars % STAR_CAP;
            const frag = document.createDocumentFragment();

            for (let i = 0; i < STAR_CAP; i += 1) {
                const slot = document.createElement('span');
                const isFilled = i < filledCount;
                slot.className = 'star-slot' + (isFilled ? ' filled' : '') + (i === popIndex ? ' pop' : '');
                slot.innerHTML = VF.createIconSvg('star');
                frag.appendChild(slot);
            }

            this.els.starRibbon.innerHTML = '';
            this.els.starRibbon.appendChild(frag);
        }

        _awardStar() {
            const prevMod = this.state.stars % STAR_CAP;
            this.state.stars += 1;
            const gameId = this.state.screen;
            if (GAME_IDS.indexOf(gameId) !== -1) {
                this.state.starsByGame[gameId] = (this.state.starsByGame[gameId] || 0) + 1;
            }
            this._saveProgress();
            this._refreshHomeBadges();
            const completedRibbon = this.state.stars % STAR_CAP === 0;
            this._renderStarRibbon(prevMod);
            if (completedRibbon) {
                this.sound.playGrandStarBonus();
                const rect = this.els.starRibbon.getBoundingClientRect();
                this.confetti.burst(rect.left + rect.width / 2, rect.bottom + 12, 48);
            }
        }

        // Adaptive easing: a round finished after 3+ misses flags the
        // next round in that game to be an easier variant (once).
        _noteRoundStruggle() {
            const gameId = this.state.screen;
            if (GAME_IDS.indexOf(gameId) === -1) return;
            const mistaps = this.state.round && typeof this.state.round.mistaps === 'number'
                ? this.state.round.mistaps : 0;
            if (this.state.wrongCount >= 3 || mistaps >= 4) {
                this.state.easeNext[gameId] = true;
            }
        }

        _consumeEase(gameId) {
            if (this.state.easeNext[gameId]) {
                this.state.easeNext[gameId] = false;
                return true;
            }
            return false;
        }

        _cheerMascot(btn, artEl) {
            const VF = global.VisualFactory;
            artEl.innerHTML = VF.createMascotSvg('cheer');
            btn.classList.remove('is-bouncing', 'is-cheering');
            void btn.offsetWidth;
            btn.classList.add('is-cheering');
            const self = this;
            this._schedule(function () {
                artEl.innerHTML = VF.createMascotSvg('idle');
                btn.classList.remove('is-cheering');
                btn.classList.add('is-bouncing');
            }, 700);
        }

        _pulsePrompt() {
            this.els.promptCard.classList.remove('is-pulsing');
            void this.els.promptCard.offsetWidth;
            this.els.promptCard.classList.add('is-pulsing');
        }

        goHome() {
            this._clearTimers();
            this.sound.stopSpeech();
            this.state.screen = 'home';
            this.state.locked = false;
            this.state.round = null;

            this.els.app.dataset.screen = 'home';
            this.els.homeBtn.classList.add('hidden');
            this.els.homeTitlePill.classList.remove('hidden');
            this.els.gameView.classList.add('hidden');
            this.els.homeView.classList.remove('hidden');
            this._refreshHomeBadges();
        }

        startMiniGame(gameId) {
            if (!gameId) return;
            this._clearTimers();
            this.state.screen = gameId;
            this.state.locked = false;
            this.els.app.dataset.screen = gameId;

            this.els.homeView.classList.add('hidden');
            this.els.gameView.classList.remove('hidden');
            this.els.homeBtn.classList.remove('hidden');
            this.els.homeTitlePill.classList.add('hidden');
            this.els.gameMascotBtn.classList.remove('hidden');
            this.els.gameMascotBtn.classList.add('is-bouncing');

            this._startNextRound();
        }

        _startNextRound() {
            this._clearTimers();
            this.state.locked = false;
            this.state.wrongCount = 0;

            switch (this.state.screen) {
                case 'colours':
                    this._setupColoursRound();
                    break;
                case 'counting':
                    this._setupCountingRound();
                    break;
                case 'animals':
                    this._setupAnimalsRound();
                    break;
                case 'shapes':
                    this._setupShapesRound();
                    break;
                case 'letters':
                    this._setupLettersRound();
                    break;
                case 'patterns':
                    this._setupPatternsRound();
                    break;
                case 'oddone':
                    this._setupOddOneRound();
                    break;
                case 'calendar':
                    this._setupCalendarRound();
                    break;
                default:
                    this.goHome();
            }

            // Recent-rounds memory (ES5): never deal the identical round
            // (same prompt + same choice set) back-to-back within 3 rounds
            // of the same mode. Re-rolls at most twice, then accepts.
            if (!this._rerolling && this.state.screen !== 'home') {
                var sig = this._roundSignature();
                if (sig) {
                    if (!this.state.recentSigs) this.state.recentSigs = {};
                    var hist = this.state.recentSigs[this.state.screen] || [];
                    if (hist.indexOf(sig) >= 0) {
                        this._rerolling = true;
                        this._startNextRound();
                        this._rerolling = false;
                        return;
                    }
                    hist.push(sig);
                    while (hist.length > 3) hist.shift();
                    this.state.recentSigs[this.state.screen] = hist;
                }
            }
        }

        _roundSignature() {
            var round = this.state.round;
            if (!round) return null;
            var parts = [this.state.screen, round.kind || ''];
            if (round.target && round.target.id) parts.push('t:' + round.target.id);
            if (round.targetCount) parts.push('n:' + round.targetCount);
            if (round.theme && round.theme.id) parts.push('th:' + round.theme.id);
            if (round.sum) parts.push('s:' + round.sum);
            if (round.total) parts.push('m:' + round.total);
            if (round.choices && round.choices.length) {
                var ids = round.choices.map(function (c) { return c.id; }).slice().sort();
                parts.push('c:' + ids.join(','));
            }
            return parts.join('|');
        }

        _setupColourSortRound() {
            const GD = global.GameData;
            const VF = global.VisualFactory;
            const bucket = GD.pickRandomAvoiding(GD.COLOURS, this.state.lastTargets.colourSort);
            this.state.lastTargets.colourSort = bucket.id;
            const correct = GD.SORT_OBJECTS.filter(function (o) { return o.colourId === bucket.id; })[0];
            const others = GD.shuffleList(
                GD.SORT_OBJECTS.filter(function (o) { return o.colourId !== bucket.id; })
            ).slice(0, 3);
            const choices = GD.shuffleList([correct].concat(others));

            this.state.round = {
                kind: 'colour-sort',
                bucket: bucket,
                target: { id: correct.id, label: correct.label },
                choices: choices
            };

            this.els.promptVisual.innerHTML = VF.createBucketSvg(bucket);
            this.els.promptParentHint.textContent = 'Put the ' + bucket.label.toLowerCase() + ' one in the bucket';
            this.els.promptCard.setAttribute('aria-label', 'Tap the ' + correct.label + ' to put in the bucket.');
            this.els.promptArrow.classList.remove('hidden');

            function colourOf(colourId) {
                return GD.COLOURS.filter(function (c) { return c.id === colourId; })[0];
            }
            this._buildChoiceGrid(choices.map(function (entry) {
                const col = colourOf(entry.colourId);
                return {
                    id: entry.id,
                    label: entry.label,
                    artHtml: VF.createSortObjectSvg(entry.picture),
                    bg: col.lightHex,
                    border: col.hex,
                    shadow: col.darkHex
                };
            }));

            this._pulsePrompt();
            this._speakCurrentPrompt();
        }

        _setupColourMixRound() {
            const GD = global.GameData;
            const VF = global.VisualFactory;
            function colourOf(colourId) {
                return GD.COLOURS.filter(function (c) { return c.id === colourId; })[0];
            }
            const mix = GD.pickRandomAvoiding(GD.COLOUR_MIXES, this.state.lastTargets.colourMix,
                function (m) { return m.id; });
            this.state.lastTargets.colourMix = mix.id;
            const colourA = colourOf(mix.aId);
            const colourB = colourOf(mix.bId);
            const result = colourOf(mix.resultId);
            // Exclude both ingredient colours from the choices so the
            // round is solvable silently by elimination ("the colour
            // that isn't shown"), not only from remembered mix facts.
            const others = GD.shuffleList(
                GD.COLOURS.filter(function (c) {
                    return c.id !== result.id && c.id !== colourA.id && c.id !== colourB.id;
                })
            ).slice(0, 3);
            const choices = GD.shuffleList([result].concat(others));

            this.state.round = {
                kind: 'colour-mix',
                mixLabels: [colourA.label, colourB.label],
                target: result,
                choices: choices
            };

            this.els.promptVisual.innerHTML =
                '<div class="pattern-row">' +
                '<span class="pattern-mini">' + VF.createColourSplatSvg(colourA, false) + '</span>' +
                '<span class="sum-sign">+</span>' +
                '<span class="pattern-mini">' + VF.createColourSplatSvg(colourB, false) + '</span>' +
                '<span class="sum-sign">=</span>' +
                '<span class="pattern-next">?</span></div>';
            this.els.promptParentHint.textContent = colourA.label + ' + ' + colourB.label + ' = ?';
            this.els.promptCard.setAttribute('aria-label', colourA.label + ' and ' + colourB.label + ' make what colour?');
            this.els.promptArrow.classList.remove('hidden');

            this._buildChoiceGrid(choices.map(function (item) {
                return {
                    id: item.id,
                    label: item.label,
                    artHtml: VF.createColourSplatSvg(item, true),
                    bg: item.lightHex,
                    border: item.hex,
                    shadow: item.darkHex
                };
            }));

            this._pulsePrompt();
            this._speakCurrentPrompt();
        }

        _setupColoursRound() {
            const GD = global.GameData;
            const VF = global.VisualFactory;
            const completed = this.state.completedByGame.colours || 0;
            const eased = this._consumeEase('colours');

            // Age-5 colour play beyond naming: sorting into a colour bucket
            // and simple colour mixing (red + yellow -> orange).
            if (!eased && completed >= 4) {
                var subPool = ['sort', 'mix', 'name'];
                if (completed % 2 === 0) subPool.push('shade');
                var sub = GD.pickRandomAvoiding(subPool, this.state.lastTargets.colourSub, function (v) { return v; });
                this.state.lastTargets.colourSub = sub;
                if (sub === 'sort') {
                    this._setupColourSortRound();
                    return;
                }
                if (sub === 'mix') {
                    this._setupColourMixRound();
                    return;
                }
                if (sub === 'shade') {
                    this._setupColoursRoundShadeOnly = true;
                }
            }

            let round;

            // Age-5 step-up: after two rounds, every other round asks for an
            // exact shade (light/dark/base) among near-shade choices.
            var forceShade = this._setupColoursRoundShadeOnly === true;
            this._setupColoursRoundShadeOnly = false;
            if (!eased && completed >= 2 && (completed % 2 === 0 || forceShade)) {
                const base = GD.pickRandomAvoiding(GD.COLOURS, this.state.lastTargets.coloursBase);
                this.state.lastTargets.coloursBase = base.id;
                const variant = GD.pickRandomAvoiding(GD.SHADE_VARIANTS, this.state.lastTargets.shadeVariant);
                this.state.lastTargets.shadeVariant = variant;
                const target = GD.createShadeVariant(base, variant);
                const otherVariant = GD.pickRandomAvoiding(
                    GD.SHADE_VARIANTS.filter(function (v) { return v !== variant; }), null
                );
                const sameBaseOther = GD.createShadeVariant(base, otherVariant);
                const others = GD.shuffleList(
                    GD.COLOURS.filter(function (c) { return c.id !== base.id; })
                ).slice(0, 2).map(function (c) {
                    return GD.createShadeVariant(c, variant);
                });
                round = {
                    target: target,
                    choices: GD.shuffleList([target, sameBaseOther].concat(others))
                };
            } else {
                round = GD.createChoiceRound(GD.COLOURS, this.state.lastTargets.colours, 4);
            }
            this.state.lastTargets.colours = round.target.id;
            this.state.round = round;

            const displayName = round.target.shadeName || round.target.label;
            const splat = VF.createColourSplatSvg(round.target, true);
            // Early-reader support: show the colour word under the splat cue
            // once the first round is done (word is never the only cue).
            this.els.promptVisual.innerHTML = completed >= 1
                ? '<span class="prompt-col">' + splat +
                    '<span class="prompt-word" style="color:' + round.target.darkHex + '">' +
                    displayName.toUpperCase() + '</span></span>'
                : splat;
            this.els.promptParentHint.textContent = 'Tap ' + displayName.toLowerCase();
            this.els.promptCard.setAttribute('aria-label', round.target.speech + ' Tap to hear again.');
            this.els.promptArrow.classList.remove('hidden');

            const grid = document.createElement('div');
            grid.className = 'choice-grid';

            for (let i = 0; i < round.choices.length; i += 1) {
                const item = round.choices[i];
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'choice-card';
                btn.dataset.id = item.id;
                btn.setAttribute('aria-label', item.label);
                btn.style.setProperty('--choice-bg', item.lightHex);
                btn.style.setProperty('--choice-border', item.hex);
                btn.style.setProperty('--choice-shadow', item.darkHex);

                const art = document.createElement('span');
                art.className = 'choice-art';
                art.innerHTML = VF.createColourSplatSvg(item, true);

                const cap = document.createElement('span');
                cap.className = 'parent-caption';
                cap.textContent = item.shadeName || item.label;

                btn.appendChild(art);
                btn.appendChild(cap);
                grid.appendChild(btn);
            }

            this.els.playStage.innerHTML = '';
            this.els.playStage.appendChild(grid);

            this._pulsePrompt();
            this._speakCurrentPrompt();
        }

        _setupSumRound() {
            const GD = global.GameData;
            const VF = global.VisualFactory;
            const completed = this.state.completedByGame.counting || 0;
            // Sum tiers grow with rounds: within 5, then within 10, then
            // teens — and stay at teens (never cycle back to within-5).
            const tierIdx = Math.max(0, Math.floor(((completed >= 6 ? completed : 6) - 6) / 3));
            const tier = tierIdx === 0 ? 'five' : (tierIdx === 1 ? 'ten' : 'teen');
            const sumRound = GD.createSumRound(this.state.lastTargets.sum, tier);
            this.state.lastTargets.sum = sumRound.sum;
            this.state.round = {
                kind: 'sum',
                a: sumRound.a,
                b: sumRound.b,
                sum: sumRound.sum,
                groups: sumRound.groups,
                groupTotal: 0,
                theme: sumRound.theme,
                target: { id: String(sumRound.sum), label: String(sumRound.sum) },
                choices: sumRound.choices
            };

            const objSvg = VF.createCountingObjectSvg(sumRound.theme.id);
            function groupHtml(n) {
                let h = '';
                for (let i = 0; i < n; i += 1) {
                    var jt2 = (global.ProcGen && global.ProcGen.jitterTransform) ? global.ProcGen.jitterTransform() : '';
                    h += '<span class="sum-object" style="display:inline-block;transform:' + jt2 + '">' + objSvg + '</span>';
                }
                return '<span class="sum-group">' + h + '</span>';
            }
            this.els.promptVisual.innerHTML =
                '<div class="sum-row' + (sumRound.sum > 10 ? ' sum-row--dense' : '') + '">' + groupHtml(sumRound.a) +
                '<span class="sum-sign">+</span>' + groupHtml(sumRound.b) +
                '<span class="sum-sign">=</span><span class="sum-question">?</span></div>';
            this.els.promptParentHint.textContent = sumRound.a + ' + ' + sumRound.b + ' = ?';
            this.els.promptCard.setAttribute('aria-label', 'How many altogether? Tap to hear again.');
            this.els.promptArrow.classList.remove('hidden');
            // Sums need the full prompt width on phones; the prompt card
            // itself repeats the clue, so the mascot button steps aside.
            this.els.gameMascotBtn.classList.add('hidden');

            this._buildCountPlayStage(this.state.round);
            this._pulsePrompt();
            this._speakCurrentPrompt();
        }

        _setupMultiplicationRound() {
            const GD = global.GameData;
            const VF = global.VisualFactory;
            const multLevel = this.state.completedByGame.multiplication || 0;
            const multRound = GD.createMultiplicationRound(this.state.lastTargets.multTotal, multLevel);
            this.state.lastTargets.multTotal = multRound.total;
            this.state.round = {
                kind: 'multiply',
                groups: multRound.groups,
                groupCount: multRound.groupCount,
                groupSize: multRound.groupSize,
                total: multRound.total,
                groupTotal: 0,
                theme: multRound.theme,
                target: { id: String(multRound.total), label: String(multRound.total) },
                choices: multRound.choices
            };

            const objSvg = VF.createCountingObjectSvg(multRound.theme.id);
            function groupHtml(n) {
                let h = '';
                for (let i = 0; i < n; i += 1) {
                    var jt2 = (global.ProcGen && global.ProcGen.jitterTransform) ? global.ProcGen.jitterTransform() : '';
                    h += '<span class="sum-object" style="display:inline-block;transform:' + jt2 + '">' + objSvg + '</span>';
                }
                return '<span class="sum-group">' + h + '</span>';
            }
            const groupParts = multRound.groups.map(groupHtml);
            const totalObjects = multRound.groups.reduce(function (s, n) { return s + n; }, 0);
            this.els.promptVisual.innerHTML =
                '<div class="sum-row' + (totalObjects > 10 ? ' sum-row--dense' : '') + '">' + groupParts.join('<span class="sum-sign">×</span>') +
                '<span class="sum-sign">=</span><span class="sum-question">?</span></div>';
            this.els.promptParentHint.textContent =
                multRound.groupCount + ' groups of ' + multRound.groupSize + ' = ?';
            this.els.promptCard.setAttribute('aria-label', 'Count them all. How many altogether?');
            this.els.promptArrow.classList.remove('hidden');
            this.els.gameMascotBtn.classList.add('hidden');

            this._buildCountPlayStage(this.state.round);
            this._pulsePrompt();
            this._speakCurrentPrompt();
        }

        /**
         * Shared play stage for sums and multiplication-as-groups: tappable
         * group boxes (tap a group to count it aloud, counting on across
         * groups) over a row of big numeral choice cards.
         */
        _buildCountPlayStage(round) {
            const VF = global.VisualFactory;
            const isMult = round.kind === 'multiply';
            const objSvg = VF.createCountingObjectSvg(round.theme.id);

            const wrap = document.createElement('div');
            wrap.className = 'sum-play';

            const groupsEl = document.createElement('div');
            groupsEl.className = 'count-groups';

            for (let g = 0; g < round.groups.length; g += 1) {
                const size = round.groups[g];
                const box = document.createElement('button');
                box.type = 'button';
                box.className = 'group-box';
                box.dataset.state = 'idle';
                box.dataset.group = String(g);
                box.style.setProperty('--item-bg', round.theme.bgHex);
                box.style.setProperty('--item-border', round.theme.borderHex);
                box.style.setProperty('--choice-shadow', round.theme.borderHex);
                const groupName = isMult ? 'Plate ' : 'Group ';
                box.setAttribute('aria-label', groupName + (g + 1) + '. Tap to count.');

                let objs = '';
                for (let i = 0; i < size; i += 1) {
                    var jt = (global.ProcGen && global.ProcGen.jitterTransform) ? global.ProcGen.jitterTransform() : '';
                    objs += '<span class="group-object" style="display:inline-block;transform:' + jt + '">' + objSvg + '</span>';
                }
                box.innerHTML =
                    '<span class="group-label">' + groupName + (g + 1) + '</span>' +
                    '<span class="group-objects">' + objs + '</span>' +
                    '<span class="group-total-chip" aria-hidden="true"></span>';
                groupsEl.appendChild(box);
            }

            const row = document.createElement('div');
            row.className = 'numeral-row';
            row.id = 'numeral-row';
            for (let i = 0; i < round.choices.length; i += 1) {
                const choice = round.choices[i];
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'choice-card';
                btn.dataset.id = choice.id;
                btn.setAttribute('aria-label', choice.label);
                btn.style.setProperty('--choice-bg', '#FFFBEB');
                btn.style.setProperty('--choice-border', '#FBBF24');
                btn.style.setProperty('--choice-shadow', '#D97706');

                const art = document.createElement('span');
                art.className = 'choice-art numeral-art';
                art.textContent = choice.label;

                btn.appendChild(art);
                row.appendChild(btn);
            }

            wrap.appendChild(groupsEl);
            wrap.appendChild(row);
            this.els.playStage.innerHTML = '';
            this.els.playStage.appendChild(wrap);
            // Invite counting from the first second (numerals stay
            // tappable at all times; this is an invitation, not a gate).
            this._pulseNextGroup();
        }

        _handleGroupBoxTap(box) {
            const round = this.state.round;
            if (!round || box.dataset.state !== 'idle') return;
            box.dataset.state = 'counting';
            this.sound.playTap();

            const objs = box.querySelectorAll('.group-object');
            const chip = box.querySelector('.group-total-chip');
            const self = this;

            objs.forEach(function (obj, i) {
                self._schedule(function () {
                    if (self.state.screen !== 'counting') return;
                    obj.classList.add('is-counted');
                    round.groupTotal = (round.groupTotal || 0) + 1;
                    if (chip) {
                        chip.textContent = String(round.groupTotal);
                        chip.classList.add('show');
                    }
                    self.sound.playPop(round.groupTotal);
                }, i * 220 + 80);
            });

            this._schedule(function () {
                if (self.state.screen !== 'counting') return;
                box.dataset.state = 'done';
                box.classList.add('is-done');
                const boxes = self.els.playStage.querySelectorAll('.group-box');
                let allDone = boxes.length > 0;
                boxes.forEach(function (b) {
                    if (b.dataset.state !== 'done') allDone = false;
                });
                if (allDone) {
                    const row = self.els.playStage.querySelector('.numeral-row');
                    if (row) row.classList.add('is-ready');
                    const boxes2 = self.els.playStage.querySelectorAll('.group-box');
                    boxes2.forEach(function (b) { b.classList.remove('is-next-hint'); });
                    self.sound.playSlotSnap();
                    self.sound.speak('How many altogether? Tap the number!');
                } else {
                    self._pulseNextGroup();
                }
            }, objs.length * 220 + 120);
        }

        _setupCountingRound() {
            const GD = global.GameData;
            const VF = global.VisualFactory;
            this.els.gameMascotBtn.classList.remove('hidden');
            const completed = this.state.completedByGame.counting || 0;
            const eased = this._consumeEase('counting');

            // Age-5 progression ladder: 1-5, bridge to 10, teens, up to 20;
            // from round 7 the top level cycles sum / tap-count / multiply.
            // After a struggled round, the next round is a small
            // confidence-building tap-count instead.
            if (!eased && completed >= 6) {
                const phase = completed % 3;
                if (phase === 0) {
                    this._setupSumRound();
                    return;
                }
                if (phase === 2) {
                    this._setupMultiplicationRound();
                    return;
                }
            }
            let minCount;
            let maxCount;
            if (eased) {
                minCount = 1; maxCount = 5;
            } else if (completed < 2) {
                minCount = 1; maxCount = 5;
            } else if (completed === 2) {
                minCount = 3; maxCount = 8;
            } else if (completed === 3) {
                minCount = 6; maxCount = 10;
            } else if (completed === 4) {
                minCount = 8; maxCount = 14;
            } else if (completed === 5) {
                minCount = 11; maxCount = 17;
            } else {
                minCount = 11; maxCount = 20;
            }
            const round = GD.createCountingRound(
                this.state.lastTargets.countingCount,
                this.state.lastTargets.countingTheme,
                minCount,
                maxCount
            );
            this.state.lastTargets.countingCount = round.targetCount;
            this.state.lastTargets.countingTheme = round.theme.id;
            this.state.round = {
                targetCount: round.targetCount,
                theme: round.theme,
                counted: 0,
                mistaps: 0
            };

            // Teen counts (11-20) need the full prompt width for the dots
            // strip and the meadow height for up to 5 rows on phones.
            if (round.targetCount > 10) {
                this.els.gameMascotBtn.classList.add('hidden');
            }
            this._renderCountingPrompt();
            this.els.promptArrow.classList.add('hidden');

            const meadow = document.createElement('div');
            meadow.className = 'counting-meadow';
            meadow.dataset.count = String(round.targetCount);

            const self = this;
            // Large counts land quickly: at a fixed 140ms/item a teen
            // round takes ~3s to appear and early items are only
            // ~45% scale (a ~32px target). Keep the whole meadow
            // present within about a second.
            const staggerMs = round.targetCount > 10 ? 30 : 120;
            for (let i = 0; i < round.targetCount; i += 1) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'count-item-btn is-pop-in';
                btn.style.animationDelay = (i * staggerMs / 1000) + 's';
                btn.style.setProperty('--item-bg', round.theme.bgHex);
                btn.style.setProperty('--item-border', round.theme.borderHex);
                btn.dataset.index = String(i);
                btn.dataset.counted = 'false';
                if (global.ProcGen && global.ProcGen.jitterTransform) {
                    btn.style.transform = global.ProcGen.jitterTransform();
                }
                btn.setAttribute(
                    'aria-label',
                    'Count ' + round.theme.singular + ' ' + (i + 1) + ' of ' + round.targetCount
                );
                btn.innerHTML = VF.createCountingObjectSvg(round.theme.id);
                meadow.appendChild(btn);

                this._schedule(function () {
                    if (self.state.screen === 'counting') {
                        self.sound.playAppearPop(i);
                    }
                }, i * staggerMs + 40);
            }

            this.els.playStage.innerHTML = '';
            this.els.playStage.appendChild(meadow);
            this._placeCountingPointer();
            this._speakCurrentPrompt();
        }

        _renderCountingPrompt() {
            const round = this.state.round;
            if (!round) return;

            // On narrow phones, teen rounds use smaller dots so the strip
            // stays compact beside the big counted number.
            const smallDots = round.targetCount > 10 && global.innerWidth < 720;
            const dotStyle = smallDots ? ' style="width:22px;height:22px;font-size:0.7rem"' : '';
            let dotsHtml = '<div class="count-dots-strip">';
            for (let i = 0; i < round.targetCount; i += 1) {
                const isLit = i < round.counted;
                dotsHtml += '<span class="count-dot' + (isLit ? ' lit' : '') + '"' + dotStyle + '>' + (isLit ? (i + 1) : '') + '</span>';
            }
            dotsHtml += '<span class="count-big-number">' + round.counted + '</span></div>';

            this.els.promptVisual.innerHTML = dotsHtml;
            const noun = round.targetCount === 1 ? round.theme.singular : round.theme.plural;
            this.els.promptParentHint.textContent = 'Tap each ' + round.theme.singular + ' (' + round.counted + '/' + round.targetCount + ')';
            this.els.promptCard.setAttribute('aria-label', 'Count ' + round.targetCount + ' ' + noun);
        }

        _placeCountingPointer() {
            const existing = this.els.playStage.querySelector('.guide-pointer');
            if (existing) {
                existing.remove();
            }
            const nextBtn = this.els.playStage.querySelector('.count-item-btn[data-counted="false"]');
            if (!nextBtn) return;

            const ptr = document.createElement('span');
            ptr.className = 'guide-pointer';
            ptr.setAttribute('aria-hidden', 'true');
            ptr.innerHTML = global.VisualFactory.createIconSvg('pointer');
            nextBtn.appendChild(ptr);
        }

        _setupAnimalsRound() {
            const GD = global.GameData;
            const VF = global.VisualFactory;
            const round = GD.createChoiceRound(GD.ANIMALS, this.state.lastTargets.animals, 4);
            this.state.lastTargets.animals = round.target.id;
            this.state.round = round;

            this.els.promptVisual.innerHTML = VF.createAnimalSvg(round.target.id);
            this.els.promptParentHint.textContent = 'Find the ' + round.target.label.toLowerCase();
            this.els.promptCard.setAttribute('aria-label', 'Find the ' + round.target.label + '. Tap to hear again.');
            this.els.promptArrow.classList.remove('hidden');

            const grid = document.createElement('div');
            grid.className = 'choice-grid';

            for (let i = 0; i < round.choices.length; i += 1) {
                const animal = round.choices[i];
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'choice-card';
                btn.dataset.id = animal.id;
                btn.setAttribute('aria-label', animal.label);
                btn.style.setProperty('--choice-bg', animal.cardBg);
                btn.style.setProperty('--choice-border', animal.cardBorder);
                btn.style.setProperty('--choice-shadow', animal.accent);

                const art = document.createElement('span');
                art.className = 'choice-art';
                art.innerHTML = VF.createAnimalSvg(animal.id);

                const cap = document.createElement('span');
                cap.className = 'parent-caption';
                cap.textContent = animal.label;

                btn.appendChild(art);
                btn.appendChild(cap);
                grid.appendChild(btn);
            }

            this.els.playStage.innerHTML = '';
            this.els.playStage.appendChild(grid);

            this._pulsePrompt();
            this.sound.playAnimalSound(round.target.id);
            const self = this;
            this._schedule(function () {
                if (self.state.screen === 'animals') {
                    self._speakCurrentPrompt();
                }
            }, 340);
        }

        _setupShapesRound() {
            const GD = global.GameData;
            const VF = global.VisualFactory;
            const round = GD.createChoiceRound(GD.SHAPES, this.state.lastTargets.shapes, 4);
            this.state.lastTargets.shapes = round.target.id;
            this.state.round = round;

            this.els.promptVisual.innerHTML =
                '<div id="puzzle-hole" class="puzzle-hole-wrap">' +
                VF.createShapeHoleSvg(round.target, false) +
                '</div>';
            this.els.promptParentHint.textContent = 'Match the ' + round.target.label.toLowerCase();
            this.els.promptCard.setAttribute('aria-label', 'Find the ' + round.target.label + ' shape. Tap to hear again.');
            this.els.promptArrow.classList.remove('hidden');

            const grid = document.createElement('div');
            grid.className = 'choice-grid';

            for (let i = 0; i < round.choices.length; i += 1) {
                const shape = round.choices[i];
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'choice-card';
                btn.dataset.id = shape.id;
                btn.setAttribute('aria-label', shape.label);
                btn.style.setProperty('--choice-bg', shape.cardBg);
                btn.style.setProperty('--choice-border', shape.hex);
                btn.style.setProperty('--choice-shadow', shape.darkHex);

                const art = document.createElement('span');
                art.className = 'choice-art';
                art.innerHTML = VF.createShapeSvg(shape, { withFace: true });

                const cap = document.createElement('span');
                cap.className = 'parent-caption';
                cap.textContent = shape.label;

                btn.appendChild(art);
                btn.appendChild(cap);
                grid.appendChild(btn);
            }

            this.els.playStage.innerHTML = '';
            this.els.playStage.appendChild(grid);

            this._pulsePrompt();
            this._speakCurrentPrompt();
        }

        _buildChoiceGrid(cards) {
            const grid = document.createElement('div');
            grid.className = 'choice-grid';
            for (let i = 0; i < cards.length; i += 1) {
                const card = cards[i];
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'choice-card';
                btn.dataset.id = card.id;
                btn.setAttribute('aria-label', card.label);
                btn.style.setProperty('--choice-bg', card.bg);
                btn.style.setProperty('--choice-border', card.border);
                btn.style.setProperty('--choice-shadow', card.shadow);

                const art = document.createElement('span');
                art.className = 'choice-art' + (card.artClass ? ' ' + card.artClass : '');
                if (card.artText) {
                    art.textContent = card.artText;
                } else {
                    art.innerHTML = card.artHtml;
                }
                if (card.artScale) {
                    art.style.transform = 'scale(' + card.artScale + ')';
                }

                btn.appendChild(art);
                const capText = card.caption != null ? card.caption : card.label;
                if (capText) {
                    const cap = document.createElement('span');
                    cap.className = 'parent-caption';
                    cap.textContent = capText;
                    btn.appendChild(cap);
                }
                grid.appendChild(btn);
            }
            this.els.playStage.innerHTML = '';
            this.els.playStage.appendChild(grid);
        }

        _setupLettersRound() {
            const GD = global.GameData;
            const VF = global.VisualFactory;
            const completed = this.state.completedByGame.letters || 0;
            const entry = GD.pickRandomAvoiding(
                GD.LETTERS, this.state.lastTargets.letters,
                function (e) { return e.letter; }
            );
            this.state.lastTargets.letters = entry.letter;

            const eased = this._consumeEase('letters');
            const useCase = !eased && completed >= 4 && completed % 2 === 0;
            // The picture cue stays in the prompt for "starts with"
            // rounds at every level: without speech, a bare letter
            // gives a non-reading child nothing to match against.
            const showPictureCue = true;

            if (useCase) {
                const others = GD.shuffleList(
                    GD.LETTERS.filter(function (e) { return e.letter !== entry.letter; })
                ).slice(0, 3);
                const choices = GD.shuffleList([entry].concat(others));
                this.state.round = {
                    kind: 'letter-case',
                    entry: entry,
                    target: { id: entry.lower, label: entry.lower },
                    choices: choices
                };
                this.els.promptVisual.innerHTML =
                    '<span class="prompt-letter-group"><span class="prompt-big-letter">' + entry.letter +
                    '</span><span class="prompt-small-letter">' + entry.lower + '</span></span>';
                this.els.promptParentHint.textContent = 'Tap little ' + entry.lower;
                this.els.promptCard.setAttribute('aria-label', 'Big ' + entry.letter + '. Tap the little ' + entry.lower + '.');
                this.els.promptArrow.classList.remove('hidden');

                this._buildChoiceGrid(choices.map(function (e) {
                    return {
                        id: e.lower,
                        label: e.lower,
                        artText: e.lower,
                        artClass: 'letter-art',
                        caption: '',
                        bg: '#FDF2F8',
                        border: '#F472B6',
                        shadow: '#DB2777'
                    };
                }));
            } else {
                const others = GD.shuffleList(
                    GD.LETTERS.filter(function (e) { return e.letter !== entry.letter; })
                ).slice(0, 3);
                const choices = GD.shuffleList([entry].concat(others));
                this.state.round = {
                    kind: 'letter-picture',
                    entry: entry,
                    showPictureCue: showPictureCue,
                    target: { id: entry.letter, label: entry.word },
                    choices: choices
                };
                this.els.promptVisual.innerHTML = showPictureCue
                    ? '<span class="prompt-letter-group"><span class="prompt-big-letter">' + entry.letter +
                        '</span>' + VF.createLetterPictureSvg(entry.picture) + '</span>'
                    : '<span class="prompt-big-letter">' + entry.letter +
                        '<span class="prompt-small-letter">' + entry.lower + '</span></span>';
                this.els.promptParentHint.textContent = showPictureCue
                    ? entry.letter + ' is for ' + entry.word.toLowerCase()
                    : 'Starts with ' + entry.letter;
                this.els.promptCard.setAttribute('aria-label', 'Letter ' + entry.letter + '. Tap the ' + entry.word + ' picture.');
                this.els.promptArrow.classList.remove('hidden');

                this._buildChoiceGrid(choices.map(function (e) {
                    return {
                        id: e.letter,
                        label: e.word,
                        artHtml: VF.createLetterPictureSvg(e.picture),
                        bg: '#FDF2F8',
                        border: '#F472B6',
                        shadow: '#DB2777'
                    };
                }));
            }

            this._pulsePrompt();
            this._speakCurrentPrompt();
        }

        _setupPatternsRound() {
            const GD = global.GameData;
            const VF = global.VisualFactory;
            const completed = this.state.completedByGame.patterns || 0;
            const type = GD.pickRandomAvoiding(['colours', 'shapes'], this.state.lastTargets.patterns);
            this.state.lastTargets.patterns = type;

            const catalog = type === 'colours' ? GD.COLOURS : GD.SHAPES;
            const items = GD.shuffleList(catalog).slice(0, 3);
            const A = items[0];
            const B = items[1];
            const C = items[2];
            let sequence;
            let nextItem;
            const easedPatterns = this._consumeEase('patterns');
            if (easedPatterns || completed < 2) {
                sequence = [A, B, A, B];
                nextItem = A;
            } else if (completed < 4) {
                sequence = [A, A, B, A, A];
                nextItem = B;
            } else {
                sequence = [A, B, C, A, B];
                nextItem = C;
            }
            const outside = GD.pickRandomAvoiding(
                catalog.filter(function (c) { return items.indexOf(c) === -1; }), null
            );
            const choiceItems = GD.shuffleList([nextItem, B === nextItem ? A : B, C === nextItem ? A : C, outside]
                .filter(function (v, idx, arr) { return arr.indexOf(v) === idx; }));

            this.state.round = {
                kind: 'pattern',
                patternType: type,
                sequence: sequence,
                target: nextItem,
                choices: choiceItems
            };

            function miniHtml(item) {
                const svg = type === 'colours'
                    ? VF.createColourSplatSvg(item, false)
                    : VF.createShapeSvg(item, { withFace: false });
                return '<span class="pattern-mini">' + svg + '</span>';
            }
            this.els.promptVisual.innerHTML =
                '<div class="pattern-row">' +
                sequence.map(miniHtml).join('') +
                '<span class="pattern-next">?</span></div>';
            this.els.promptParentHint.textContent = 'What comes next?';
            this.els.promptCard.setAttribute('aria-label', 'What comes next in the pattern? Tap to hear again.');
            this.els.promptArrow.classList.remove('hidden');

            this._buildChoiceGrid(choiceItems.map(function (item) {
                if (type === 'colours') {
                    return {
                        id: item.id, label: item.label,
                        artHtml: VF.createColourSplatSvg(item, true),
                        bg: item.lightHex, border: item.hex, shadow: item.darkHex
                    };
                }
                return {
                    id: item.id, label: item.label,
                    artHtml: VF.createShapeSvg(item, { withFace: true }),
                    bg: item.cardBg, border: item.hex, shadow: item.darkHex
                };
            }));

            this._pulsePrompt();
            this._speakCurrentPrompt();
        }

        _setupOddOneRound() {
            const GD = global.GameData;
            const VF = global.VisualFactory;
            const category = GD.pickRandomAvoiding(
                ['colours', 'shapes', 'animals', 'size'], this.state.lastTargets.oddone
            );
            this.state.lastTargets.oddone = category;

            let cards;
            let target;
            let promptMinisHtml;

            if (category === 'colours' || category === 'shapes' || category === 'animals') {
                const catalog = category === 'colours' ? GD.COLOURS
                    : (category === 'shapes' ? GD.SHAPES : GD.ANIMALS);
                const base = GD.pickRandomAvoiding(catalog, null);
                const odd = GD.pickRandomAvoiding(
                    catalog.filter(function (c) { return c.id !== base.id; }), null
                );
                target = { id: odd.id, label: odd.label };
                function artFor(item) {
                    if (category === 'colours') {
                        return VF.createColourSplatSvg(item, true);
                    }
                    if (category === 'shapes') {
                        return VF.createShapeSvg(item, { withFace: true });
                    }
                    return VF.createAnimalSvg(item.id);
                }
                function varsFor(item) {
                    if (category === 'colours') {
                        return { bg: item.lightHex, border: item.hex, shadow: item.darkHex };
                    }
                    if (category === 'shapes') {
                        return { bg: item.cardBg, border: item.hex, shadow: item.darkHex };
                    }
                    return { bg: item.cardBg, border: item.cardBorder, shadow: item.accent };
                }
                function miniFor(item) {
                    const svg = category === 'colours'
                        ? VF.createColourSplatSvg(item, false)
                        : (category === 'shapes'
                            ? VF.createShapeSvg(item, { withFace: false })
                            : VF.createAnimalSvg(item.id));
                    return '<span class="pattern-mini">' + svg + '</span>';
                }
                cards = [base, base, base, odd].map(function (item, idx) {
                    const v = varsFor(item);
                    return {
                        id: item.id, label: item.label, artHtml: artFor(item),
                        bg: v.bg, border: v.border, shadow: v.shadow,
                        _odd: idx === 3
                    };
                });
                promptMinisHtml = miniFor(base) + miniFor(base) + miniFor(base);
            } else {
                const star = GD.SHAPES.filter(function (s) { return s.id === 'star'; })[0];
                target = { id: 'star-odd', label: 'Little star' };
                const starArt = VF.createShapeSvg(star, { withFace: true });
                cards = [
                    { id: 'star-big', label: 'Big star', artHtml: starArt, bg: star.cardBg, border: star.hex, shadow: star.darkHex },
                    { id: 'star-big', label: 'Big star', artHtml: starArt, bg: star.cardBg, border: star.hex, shadow: star.darkHex },
                    { id: 'star-big', label: 'Big star', artHtml: starArt, bg: star.cardBg, border: star.hex, shadow: star.darkHex },
                    { id: 'star-odd', label: 'Little star', artHtml: starArt, artScale: 0.48, bg: star.cardBg, border: star.hex, shadow: star.darkHex }
                ];
                const miniStar = '<span class="pattern-mini">' + VF.createShapeSvg(star, { withFace: false }) + '</span>';
                promptMinisHtml = miniStar + miniStar + miniStar;
            }

            cards = GD.shuffleList(cards);
            this.state.round = {
                kind: 'oddone',
                category: category,
                target: target,
                choices: cards
            };
            this.els.promptVisual.innerHTML =
                '<div class="pattern-row">' + promptMinisHtml + '<span class="pattern-next">?</span></div>';
            this.els.promptParentHint.textContent = 'Tap the different one';
            this.els.promptCard.setAttribute('aria-label', 'Tap the one that is different! Tap to hear again.');
            this.els.promptArrow.classList.remove('hidden');

            this._buildChoiceGrid(cards);
            this._pulsePrompt();
            this._speakCurrentPrompt();
        }

        _setupCalendarRound() {
            const GD = global.GameData;
            this.els.gameMascotBtn.classList.add('hidden');
            const completed = this.state.completedByGame.calendar || 0;
            if (this._consumeEase('calendar')) {
                this._setupCalendarTapRound(GD.DAYS, 'days');
                return;
            }
            if (completed === 0) {
                this._setupCalendarTapRound(GD.DAYS, 'days');
                return;
            }
            switch (completed % 6) {
                case 1:
                    this._setupDaysNextRound();
                    break;
                case 2:
                    this._setupCalendarTapRound(GD.MONTHS, 'months');
                    break;
                case 3:
                    this._setupMonthsNextRound();
                    break;
                case 4:
                    this._setupTodayRound();
                    break;
                case 5:
                    this._setupSeasonsRound();
                    break;
                default:
                    this._setupCalendarTapRound(GD.DAYS, 'days');
            }
        }

        _renderCalendarCounter(counted, total, singular) {
            const smallDots = total > 7 && global.innerWidth < 720;
            const dotStyle = smallDots ? ' style="width:22px;height:22px;font-size:0.7rem"' : '';
            let dotsHtml = '<div class="count-dots-strip">';
            for (let i = 0; i < total; i += 1) {
                const isLit = i < counted;
                dotsHtml += '<span class="count-dot' + (isLit ? ' lit' : '') + '"' + dotStyle + '>' +
                    (isLit ? (i + 1) : '') + '</span>';
            }
            dotsHtml += '<span class="count-big-number">' + counted + '</span></div>';
            this.els.promptVisual.innerHTML = dotsHtml;
            this.els.promptParentHint.textContent =
                'Tap each ' + singular + ' (' + counted + '/' + total + ')';
            this.els.promptCard.setAttribute('aria-label', 'Tap each ' + singular + '.');
        }

        _setupCalendarTapRound(entries, kind) {
            const GD = global.GameData;
            const VF = global.VisualFactory;
            const isDays = kind === 'days';
            this.state.round = {
                kind: isDays ? 'calendar-days-tap' : 'calendar-months-tap',
                tapped: 0,
                total: entries.length,
                speech: isDays ? 'Tap each day of the week!' : 'Tap each month of the year!'
            };

            this._renderCalendarCounter(0, entries.length, isDays ? 'day' : 'month');
            this.els.promptArrow.classList.remove('hidden');

            const strip = document.createElement('div');
            strip.className = 'calendar-strip';
            for (let i = 0; i < entries.length; i += 1) {
                const entry = entries[i];
                const col = GD.COLOURS[i % GD.COLOURS.length];
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'calendar-cell';
                btn.dataset.id = entry.id;
                btn.dataset.label = entry.label;
                btn.setAttribute('aria-label', entry.label + ' ' + (i + 1) + ' of ' + entries.length);
                btn.style.setProperty('--choice-bg', col.lightHex);
                btn.style.setProperty('--choice-border', col.hex);
                btn.style.setProperty('--choice-shadow', col.darkHex);
                btn.innerHTML =
                    '<span class="cell-order-badge" aria-hidden="true"></span>' +
                    VF.createCalendarPictureSvg(entry.picture) +
                    '<span class="calendar-cell-short">' + entry.short + '</span>' +
                    '<span class="calendar-cell-name">' + entry.label + '</span>';
                strip.appendChild(btn);
            }

            this.els.playStage.innerHTML = '';
            this.els.playStage.appendChild(strip);
            this._pulsePrompt();
            this._speakCurrentPrompt();
        }

        _handleCalendarTap(cell) {
            const round = this.state.round;
            if (!round) return;

            if (cell.classList.contains('is-tapped')) {
                cell.classList.remove('is-nudge');
                void cell.offsetWidth;
                cell.classList.add('is-nudge');
                this.sound.playGentleHint();
                return;
            }

            cell.classList.add('is-tapped');
            round.tapped += 1;

            const badge = cell.querySelector('.cell-order-badge');
            if (badge) {
                badge.textContent = String(round.tapped);
                badge.classList.add('show');
            }

            this.sound.playPop(round.tapped);
            this.sound.speak(cell.dataset.label || '');
            const isDays = round.kind === 'calendar-days-tap';
            this._renderCalendarCounter(round.tapped, round.total, isDays ? 'day' : 'month');

            if (round.tapped >= round.total) {
                this.state.completedByGame.calendar =
                    (this.state.completedByGame.calendar || 0) + 1;
                this._saveProgress();
                this.state.locked = true;
                this._pulsePrompt();
                const rect = this.els.playStage.getBoundingClientRect();
                this.confetti.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, 40);
                this._awardStar();

                const self = this;
                this._schedule(function () {
                    self.sound.playCelebration();
                    self.sound.speak(global.GameData.pickPraise() + ' Every ' +
                        (isDays ? 'day' : 'month') + '!');
                }, 260);
                this._schedule(function () {
                    self._startNextRound();
                }, 1600);
            }
        }

        _miniCalendarStrip(entries, missingIdx, isMonths) {
            const VF = global.VisualFactory;
            let html = '<div class="week-mini-row' + (isMonths ? ' months-mini-row' : '') + '">';
            for (let i = 0; i < entries.length; i += 1) {
                const entry = entries[i];
                if (i === missingIdx) {
                    html += '<span class="week-mini is-missing"><span class="week-question">?</span>' +
                        '<span class="week-mini-short">' + entry.short + '</span></span>';
                } else {
                    html += '<span class="week-mini">' +
                        VF.createCalendarPictureSvg(entry.picture) +
                        '<span class="week-mini-short">' + entry.short + '</span></span>';
                }
            }
            return html + '</div>';
        }

        _buildCalendarChoiceRow(entries, vars) {
            const VF = global.VisualFactory;
            const row = document.createElement('div');
            row.className = 'numeral-row calendar-choices';
            for (let i = 0; i < entries.length; i += 1) {
                const entry = entries[i];
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'choice-card';
                btn.dataset.id = entry.id;
                btn.setAttribute('aria-label', entry.label);
                btn.style.setProperty('--choice-bg', vars.bg);
                btn.style.setProperty('--choice-border', vars.border);
                btn.style.setProperty('--choice-shadow', vars.shadow);

                const art = document.createElement('span');
                art.className = 'choice-art calendar-choice-art';
                art.innerHTML = VF.createCalendarPictureSvg(entry.picture) +
                    '<span class="calendar-choice-short">' + entry.short + '</span>';

                const cap = document.createElement('span');
                cap.className = 'parent-caption';
                cap.textContent = entry.label;

                btn.appendChild(art);
                btn.appendChild(cap);
                row.appendChild(btn);
            }
            this.els.playStage.innerHTML = '';
            this.els.playStage.appendChild(row);
        }

        _setupDaysNextRound() {
            const GD = global.GameData;
            let missingIdx = 1 + Math.floor(Math.random() * 6); // 1-6
            let guard = 0;
            while (missingIdx === this.state.lastTargets.calendarDay && guard < 12) {
                missingIdx = 1 + Math.floor(Math.random() * 6);
                guard += 1;
            }
            this.state.lastTargets.calendarDay = missingIdx;

            const correct = GD.DAYS[missingIdx];
            const others = GD.shuffleList(
                GD.DAYS.filter(function (d) { return d.id !== correct.id; })
            ).slice(0, 2);
            const entries = GD.shuffleList([correct].concat(others));
            const spokenSeq = GD.DAYS.map(function (d, i) {
                return i === missingIdx ? '...' : d.label;
            }).join(', ');

            this.state.round = {
                kind: 'calendar-days-next',
                target: { id: correct.id, label: correct.label },
                speech: spokenSeq + '... what comes next?'
            };
            this.els.promptVisual.innerHTML = this._miniCalendarStrip(GD.DAYS, missingIdx, false);
            this.els.promptParentHint.textContent = 'What day comes next?';
            this.els.promptCard.setAttribute('aria-label', 'What day comes next?');
            this.els.promptArrow.classList.remove('hidden');
            this._buildCalendarChoiceRow(entries, { bg: '#EFF6FF', border: '#60A5FA', shadow: '#2563EB' });
            this._pulsePrompt();
            this._speakCurrentPrompt();
        }

        _setupMonthsNextRound() {
            const GD = global.GameData;
            let missingIdx = 1 + Math.floor(Math.random() * 11); // 1-11
            let guard = 0;
            while (missingIdx === this.state.lastTargets.calendarMonth && guard < 12) {
                missingIdx = 1 + Math.floor(Math.random() * 11);
                guard += 1;
            }
            this.state.lastTargets.calendarMonth = missingIdx;

            const correct = GD.MONTHS[missingIdx];
            const others = GD.shuffleList(
                GD.MONTHS.filter(function (m) { return m.id !== correct.id; })
            ).slice(0, 2);
            const entries = GD.shuffleList([correct].concat(others));
            const spokenSeq = GD.MONTHS.map(function (m, i) {
                return i === missingIdx ? 'hmm' : m.label;
            }).join(', ');

            this.state.round = {
                kind: 'calendar-months-next',
                target: { id: correct.id, label: correct.label },
                speech: spokenSeq + '. What month is missing?'
            };
            this.els.promptVisual.innerHTML = this._miniCalendarStrip(GD.MONTHS, missingIdx, true);
            this.els.promptParentHint.textContent = 'Which month is missing?';
            this.els.promptCard.setAttribute('aria-label', 'Which month is missing?');
            this.els.promptArrow.classList.remove('hidden');
            this._buildCalendarChoiceRow(entries, { bg: '#FFFBEB', border: '#FBBF24', shadow: '#D97706' });
            this._pulsePrompt();
            this._speakCurrentPrompt();
        }

        _setupTodayRound() {
            const GD = global.GameData;
            const VF = global.VisualFactory;
            const completed = this.state.completedByGame.calendar || 0;
            const todayIdx = (new Date().getDay() + 6) % 7; // Monday-first index
            const askYesterday = Math.floor(completed / 6) % 2 === 1;
            const targetIdx = askYesterday ? (todayIdx + 6) % 7 : (todayIdx + 1) % 7;
            const otherIdx = askYesterday ? (todayIdx + 1) % 7 : (todayIdx + 6) % 7;
            const today = GD.DAYS[todayIdx];
            const target = GD.DAYS[targetIdx];
            const other = GD.DAYS[otherIdx];
            const entries = GD.shuffleList([target, today, other]);

            function boxHtml(day, cls, markerHtml) {
                return '<div class="today-box ' + cls + '">' + markerHtml +
                    VF.createCalendarPictureSvg(day.picture) +
                    '<span class="today-name">' + day.short + '</span></div>';
            }
            const todayBox = boxHtml(today, 'is-today', '<span class="today-star">★</span>');
            const missingBox = '<div class="today-box is-missing">' +
                '<span class="today-arrow">' + (askYesterday ? '←' : '→') + '</span>' +
                '<span class="today-question">?</span>' +
                '<span class="today-name">&nbsp;</span></div>';
            const sideBox = askYesterday
                ? boxHtml(GD.DAYS[(todayIdx + 1) % 7], '', '<span class="today-arrow">→</span>')
                : boxHtml(GD.DAYS[(todayIdx + 6) % 7], '', '<span class="today-arrow">←</span>');

            this.state.round = {
                kind: 'calendar-today',
                target: { id: target.id, label: target.label },
                speech: askYesterday
                    ? 'Today is ' + today.label + '! Tap yesterday!'
                    : 'Today is ' + today.label + '! Tap tomorrow!'
            };
            this.els.promptVisual.innerHTML = '<div class="today-row">' +
                (askYesterday ? missingBox + todayBox + sideBox : sideBox + todayBox + missingBox) +
                '</div>';
            this.els.promptParentHint.textContent = askYesterday ? 'Tap yesterday' : 'Tap tomorrow';
            this.els.promptCard.setAttribute('aria-label', this.state.round.speech);
            this.els.promptArrow.classList.remove('hidden');
            this._buildCalendarChoiceRow(entries, { bg: '#EFF6FF', border: '#60A5FA', shadow: '#2563EB' });
            this._pulsePrompt();
            this._speakCurrentPrompt();
        }

        _setupSeasonsRound() {
            const GD = global.GameData;
            const VF = global.VisualFactory;
            const season = GD.pickRandomAvoiding(
                GD.SEASONS, this.state.lastTargets.calendarSeason,
                function (s) { return s.id; }
            );
            this.state.lastTargets.calendarSeason = season.id;

            const inSeason = GD.MONTHS.filter(function (m) { return m.season === season.id; });
            const correct = inSeason[Math.floor(Math.random() * inSeason.length)];
            const others = GD.shuffleList(
                GD.MONTHS.filter(function (m) { return m.season !== season.id; })
            ).slice(0, 2);
            const entries = GD.shuffleList([correct].concat(others));

            this.state.round = {
                kind: 'calendar-season',
                season: season.id,
                target: { id: correct.id, label: correct.label },
                speech: 'Tap a ' + season.id + ' month!'
            };
            this.els.promptVisual.innerHTML = VF.createCalendarPictureSvg(season.picture);
            this.els.promptParentHint.textContent = 'Tap a ' + season.id + ' month';
            this.els.promptCard.setAttribute('aria-label', this.state.round.speech);
            this.els.promptArrow.classList.remove('hidden');
            this._buildCalendarChoiceRow(entries, { bg: '#FFFBEB', border: '#FBBF24', shadow: '#D97706' });
            this._pulsePrompt();
            this._speakCurrentPrompt();
        }

        _speakCurrentPrompt() {
            const round = this.state.round;
            if (!round) return;

            if (this.state.screen === 'colours') {
                if (round.kind === 'colour-sort') {
                    this.sound.speak('Put the ' + round.bucket.label.toLowerCase() + ' one in the bucket! Tap the ' + round.target.label + '!');
                } else if (round.kind === 'colour-mix') {
                    this.sound.speak(round.mixLabels[0] + ' and ' + round.mixLabels[1] + ' make what colour?');
                } else {
                    this.sound.speak(round.target.speech);
                }
            } else if (this.state.screen === 'counting') {
                if (round.kind === 'multiply') {
                    this.sound.speak(round.groupCount + ' groups of ' + round.groupSize + ' ' + round.theme.plural + '. Count them all. How many altogether?');
                } else if (round.kind === 'sum') {
                    const aNoun = round.a === 1 ? round.theme.singular : round.theme.plural;
                    const bNoun = round.b === 1 ? round.theme.singular : round.theme.plural;
                    this.sound.speak(round.a + ' ' + aNoun + ' plus ' + round.b + ' ' + bNoun + '. How many altogether?');
                } else {
                    const noun = round.targetCount === 1 ? round.theme.singular : round.theme.plural;
                    this.sound.speak('Let us count ' + round.targetCount + ' ' + noun + '!');
                }
            } else if (this.state.screen === 'animals') {
                this.sound.speak('Find the ' + round.target.label + '! ' + round.target.soundText);
            } else if (this.state.screen === 'shapes') {
                this.sound.speak('Find the ' + round.target.label + '!');
            } else if (this.state.screen === 'letters') {
                if (round.kind === 'letter-case') {
                    this.sound.speak('Big ' + round.entry.letter + '! Tap the little ' + round.entry.lower + '!');
                } else if (round.showPictureCue) {
                    this.sound.speak(round.entry.letter + '! ' + round.entry.letter + ' is for ' + round.entry.word + '! Tap the ' + round.entry.word + '!');
                } else {
                    this.sound.speak('Tap the picture that starts with ' + round.entry.letter + '!');
                }
            } else if (this.state.screen === 'patterns') {
                const words = round.sequence.map(function (item) {
                    return item.label.toLowerCase();
                }).join(', ');
                this.sound.speak(words + '... what comes next?');
            } else if (this.state.screen === 'oddone') {
                this.sound.speak('Tap the one that is different!');
            } else if (this.state.screen === 'calendar') {
                this.sound.speak(round.speech);
            }
        }

        _repeatClue() {
            this._pulsePrompt();
            if (this.state.screen === 'animals' && this.state.round) {
                this.sound.playAnimalSound(this.state.round.target.id);
            } else {
                this.sound.playTap();
            }
            this._speakCurrentPrompt();
        }

        _handleChoiceTap(cardEl) {
            const round = this.state.round;
            if (!round || !round.target) return;

            const chosenId = cardEl.dataset.id;
            const isCorrect = chosenId === round.target.id;

            if (!isCorrect) {
                this._handleGentleMiss(cardEl, chosenId);
                return;
            }

            this._noteRoundStruggle();
            this.state.completedByGame[this.state.screen] =
                (this.state.completedByGame[this.state.screen] || 0) + 1;
            if (round.kind === 'multiply') {
                this.state.completedByGame.multiplication =
                    (this.state.completedByGame.multiplication || 0) + 1;
            }
            this._saveProgress();
            this.state.locked = true;
            this._clearHintGlow();
            this._cheerMascot(this.els.gameMascotBtn, this.els.gameMascotArt);

            if (this.state.screen === 'shapes') {
                this._completeShapeRound(cardEl, round.target);
                return;
            }

            cardEl.classList.add('is-celebrate');

            if (this.state.screen === 'animals') {
                this.sound.playAnimalSound(round.target.id);
                const badge = document.createElement('span');
                badge.className = 'animal-friend-badge';
                badge.setAttribute('aria-hidden', 'true');
                badge.innerHTML = global.VisualFactory.createAnimalFriendSvg(round.target.friendId);
                cardEl.appendChild(badge);
            }

            const rect = cardEl.getBoundingClientRect();
            this.confetti.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, 34);
            this._awardStar();

            const self = this;
            this._schedule(function () {
                self.sound.playCelebration();
                const praise = global.GameData.pickPraise();
                const nameText = self.state.screen === 'animals' ? round.target.label : round.target.label;
                self.sound.speak(praise + ' ' + nameText + '!');
            }, this.state.screen === 'animals' ? 280 : 0);

            this._schedule(function () {
                self._startNextRound();
            }, 1350);
        }

        _completeShapeRound(cardEl, targetShape) {
            const VF = global.VisualFactory;
            const holeEl = document.getElementById('puzzle-hole');
            const artEl = cardEl.querySelector('.choice-art');
            const reduced = Boolean(this.reducedMotionQuery && this.reducedMotionQuery.matches);

            const self = this;
            const finishDrop = function () {
                if (self.state.screen !== 'shapes') return;
                if (holeEl) {
                    holeEl.innerHTML = VF.createShapeHoleSvg(targetShape, true);
                    holeEl.classList.add('is-filled');
                }
                self.sound.playSlotSnap();
                const targetRect = holeEl ? holeEl.getBoundingClientRect() : cardEl.getBoundingClientRect();
                self.confetti.burst(targetRect.left + targetRect.width / 2, targetRect.top + targetRect.height / 2, 34);
                self._awardStar();
                self.sound.speak(global.GameData.pickPraise() + ' ' + targetShape.label + '!');

                self._schedule(function () {
                    self._startNextRound();
                }, 1300);
            };

            if (!reduced && holeEl && artEl) {
                const fromRect = artEl.getBoundingClientRect();
                const toRect = holeEl.getBoundingClientRect();
                if (fromRect.width > 0 && toRect.width > 0) {
                    const clone = document.createElement('div');
                    clone.className = 'flying-shape';
                    clone.style.left = fromRect.left + 'px';
                    clone.style.top = fromRect.top + 'px';
                    clone.style.width = fromRect.width + 'px';
                    clone.style.height = fromRect.height + 'px';
                    clone.innerHTML = VF.createShapeSvg(targetShape, { withFace: true });
                    document.body.appendChild(clone);

                    const dx = (toRect.left + toRect.width / 2) - (fromRect.left + fromRect.width / 2);
                    const dy = (toRect.top + toRect.height / 2) - (fromRect.top + fromRect.height / 2);
                    const scale = Math.max(0.55, Math.min(1.1, (toRect.width * 0.85) / fromRect.width));

                    void clone.offsetWidth;
                    clone.style.transform = 'translate(' + dx + 'px, ' + dy + 'px) scale(' + scale + ')';

                    this._schedule(function () {
                        clone.remove();
                        finishDrop();
                    }, 340);
                    return;
                }
            }

            finishDrop();
        }

        _handleGentleMiss(cardEl, chosenId) {
            this.state.wrongCount += 1;
            cardEl.classList.remove('is-wiggle');
            void cardEl.offsetWidth;
            cardEl.classList.add('is-wiggle');

            this._pulsePrompt();

            // Rapid repeat taps on the same card: wiggle only, do not
            // restart the spoken clue over and over (stutter loop).
            const now = Date.now();
            const suppressSpeech = this.state.lastMissId === chosenId && (now - (this.state.lastMissAt || 0)) < 900;
            this.state.lastMissId = chosenId;
            this.state.lastMissAt = now;

            if (this.state.screen === 'animals') {
                const picked = global.GameData.ANIMALS.find(function (a) { return a.id === chosenId; });
                this.sound.playAnimalSound(chosenId);
                if (picked && this.state.round && !suppressSpeech) {
                    const targetLabel = this.state.round.target.label;
                    const self = this;
                    this._schedule(function () {
                        if (self.state.screen === 'animals' && !self.state.locked) {
                            self.sound.speak(picked.label + ' says ' + picked.soundText + ' Find the ' + targetLabel + '!');
                        }
                    }, 350);
                }
            } else {
                this.sound.playGentleHint();
                if (suppressSpeech) {
                    // Wiggle + tone only this time.
                } else if (this.state.screen === 'colours' && this.state.round) {
                    if (this.state.round.kind === 'colour-sort' || this.state.round.kind === 'colour-mix') {
                        this._speakCurrentPrompt();
                    } else {
                        this.sound.speak(this.state.round.target.speech);
                    }
                } else if (this.state.screen === 'shapes' && this.state.round) {
                    this.sound.speak('Find the ' + this.state.round.target.label + '!');
                } else if (this.state.screen === 'letters' ||
                    this.state.screen === 'patterns' ||
                    this.state.screen === 'oddone' ||
                    this.state.screen === 'calendar' ||
                    (this.state.screen === 'counting' && this.state.round &&
                        (this.state.round.kind === 'sum' || this.state.round.kind === 'multiply'))) {
                    this._speakCurrentPrompt();
                }
            }

            // After 2 gentle misses, add a warm guiding sparkle on the matching card.
            if (this.state.wrongCount >= 2 && this.state.round && this.state.round.target) {
                const targetCard = this.els.playStage.querySelector(
                    '.choice-card[data-id="' + this.state.round.target.id + '"]'
                );
                if (targetCard) {
                    targetCard.classList.add('is-hint-glow');
                }
            }

            // Third miss: escalate with a mode-specific scaffold rather
            // than repeating the same feedback.
            if (this.state.wrongCount === 3) {
                this._applyMissScaffold();
            }
        }

        _applyMissScaffold() {
            const round = this.state.round;
            if (!round) return;
            if (this.state.screen === 'counting' && (round.kind === 'sum' || round.kind === 'multiply')) {
                this._pulseNextGroup();
                return;
            }
            if (this.state.screen === 'patterns') {
                const q = this.els.promptVisual.querySelector('.pattern-next');
                if (q) q.classList.add('is-cue-pulse');
                return;
            }
            if (this.state.screen === 'calendar') {
                const q = this.els.promptVisual.querySelector('.week-question, .today-box.is-missing');
                if (q) q.classList.add('is-cue-pulse');
                return;
            }
            // Colours / letters / animals / shapes: pulse the prompt picture.
            const first = this.els.promptVisual.firstElementChild;
            if (first) first.classList.add('is-cue-pulse');
        }

        _pulseNextGroup() {
            const boxes = this.els.playStage.querySelectorAll('.group-box');
            boxes.forEach(function (b) { b.classList.remove('is-next-hint'); });
            for (let i = 0; i < boxes.length; i += 1) {
                if (boxes[i].dataset.state === 'idle') {
                    boxes[i].classList.add('is-next-hint');
                    break;
                }
            }
        }

        _clearHintGlow() {
            const hinted = this.els.playStage.querySelectorAll('.is-hint-glow');
            for (let i = 0; i < hinted.length; i += 1) {
                hinted[i].classList.remove('is-hint-glow');
            }
        }

        _handleCountingTap(btn) {
            const round = this.state.round;
            if (!round) return;

            if (btn.dataset.counted === 'true') {
                // Already counted: cheerful nudge toward next uncounted object, never fail.
                btn.classList.remove('is-nudge');
                void btn.offsetWidth;
                btn.classList.add('is-nudge');
                this.sound.playGentleHint();
                this._nudgeUncountedItem();
                return;
            }

            round.counted += 1;
            btn.dataset.counted = 'true';

            const badge = document.createElement('span');
            badge.className = 'count-number-pop';
            badge.textContent = String(round.counted);
            btn.appendChild(badge);

            this.sound.playPop(round.counted);
            this.sound.speak(String(round.counted), { rate: 0.95, pitch: 1.15 });
            this._renderCountingPrompt();
            this._placeCountingPointer();

            if (round.counted >= round.targetCount) {
                this._noteRoundStruggle();
                this.state.completedByGame.counting = (this.state.completedByGame.counting || 0) + 1;
                this._saveProgress();
                this.state.locked = true;
                this._cheerMascot(this.els.gameMascotBtn, this.els.gameMascotArt);
                const meadowRect = this.els.playStage.getBoundingClientRect();
                this.confetti.burst(meadowRect.left + meadowRect.width / 2, meadowRect.top + meadowRect.height / 2, 40);
                this._awardStar();

                const noun = round.targetCount === 1 ? round.theme.singular : round.theme.plural;
                const self = this;
                this._schedule(function () {
                    self.sound.playCelebration();
                    self.sound.speak(round.targetCount + ' ' + noun + '! ' + global.GameData.pickPraise());
                }, 260);

                this._schedule(function () {
                    self._startNextRound();
                }, 1500);
            }
        }

        _nudgeUncountedItem() {
            if (this.state.round) {
                this.state.round.mistaps = (this.state.round.mistaps || 0) + 1;
            }
            const nextBtn = this.els.playStage.querySelector('.count-item-btn[data-counted="false"]');
            if (!nextBtn) return;
            nextBtn.classList.remove('is-nudge');
            void nextBtn.offsetWidth;
            nextBtn.classList.add('is-nudge');
            this.sound.playGentleHint();
        }
    }

    global.addEventListener('DOMContentLoaded', function () {
        global.kidsLearningApp = new KidsLearningApp();
    });
})(window);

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
