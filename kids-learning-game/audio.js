/**
 * Pure WebAudio synth engine + optional speechSynthesis helper.
 * Respects browser autoplay rules: AudioContext is created and resumed
 * only after a user gesture, and every call is guarded against restricted environments.
 */
(function (global) {
    'use strict';

    const COUNT_SCALE_HZ = [523.25, 587.33, 659.25, 783.99, 1046.5]; // C5 D5 E5 G5 C6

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


    class SoundEngine {
        constructor() {
            this.muted = this._loadMutePreference();
            this.speechEnabled = this._loadSpeechPreference();
            this._celebrationCount = 0;
            this.ctx = null;
            this.masterGain = null;
            this.unlocked = false;
            this._resumePromise = null;
        }

        _loadMutePreference() {
            try {
                return global.localStorage && global.localStorage.getItem('kids_game_muted') === '1';
            } catch (err) {
                return false;
            }
        }

        _loadSpeechPreference() {
            try {
                // Talking is on unless a grown-up turned it off ('0').
                return !(global.localStorage && global.localStorage.getItem('kids_game_speech') === '0');
            } catch (err) {
                return true;
            }
        }

        _saveSpeechPreference() {
            try {
                if (global.localStorage) {
                    global.localStorage.setItem('kids_game_speech', this.speechEnabled ? '1' : '0');
                }
            } catch (err) {
                // Ignore storage failures in restricted file:// contexts.
            }
        }

        setSpeechEnabled(enabled) {
            this.speechEnabled = Boolean(enabled);
            this._saveSpeechPreference();
            if (!this.speechEnabled) {
                this.stopSpeech();
            }
            return this.speechEnabled;
        }

        isSpeechEnabled() {
            return this.speechEnabled;
        }

        _saveMutePreference() {
            try {
                if (global.localStorage) {
                    global.localStorage.setItem('kids_game_muted', this.muted ? '1' : '0');
                }
            } catch (err) {
                // Ignore storage failures in restricted file:// contexts.
            }
        }

        /**
         * Lazily initializes and resumes AudioContext inside a user interaction.
         */
        unlock() {
            try {
                const AudioCtx = global.AudioContext || global.webkitAudioContext;
                if (!AudioCtx) {
                    return false;
                }
                if (!this.ctx) {
                    this.ctx = new AudioCtx();
                    this.masterGain = this.ctx.createGain();
                    this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.75, this.ctx.currentTime);
                    this.masterGain.connect(this.ctx.destination);
                }
                this._tryResume();
                this.unlocked = true;
                return true;
            } catch (err) {
                return false;
            }
        }

        setMuted(muted) {
            this.muted = Boolean(muted);
            this._saveMutePreference();
            if (this.masterGain && this.ctx) {
                try {
                    this.masterGain.gain.setTargetAtTime(
                        this.muted ? 0 : 0.75,
                        this.ctx.currentTime,
                        0.02
                    );
                } catch (err) {
                    // Ignore audio context state errors.
                }
            }
            if (this.muted) {
                this.stopSpeech();
            }
            return this.muted;
        }

        toggleMuted() {
            return this.setMuted(!this.muted);
        }

        isMuted() {
            return this.muted;
        }

        /**
         * Resumes a suspended context at most once at a time. Called from
         * user-gesture handlers (via unlock) and as a cheap no-op guard from
         * scheduled sounds, so we never spam resume() or autoplay warnings.
         */
        _tryResume() {
            if (!this.ctx || this.ctx.state !== 'suspended' || this._resumePromise) {
                return;
            }
            try {
                const self = this;
                const p = this.ctx.resume();
                if (p && typeof p.then === 'function') {
                    this._resumePromise = p.then(
                        function () { self._resumePromise = null; },
                        function () { self._resumePromise = null; }
                    );
                }
            } catch (err) {
                this._resumePromise = null;
            }
        }

        _ensureReady() {
            if (this.muted) {
                return null;
            }
            // Never create/resume an AudioContext outside a user gesture:
            // gesture handlers call unlock() first. Scheduled sounds before
            // the first tap are silently skipped instead of warning.
            if (!this.unlocked) {
                return null;
            }
            if (!this.ctx || !this.masterGain) {
                return null;
            }
            if (this.ctx.state === 'suspended') {
                // Resume is async: return the context anyway so tones queued
                // by the current gesture (e.g. playTap right after unlock)
                // still sound once the context starts.
                this._tryResume();
            }
            return this.ctx;
        }

        _tone(freqStart, freqEnd, duration, type, volume, delay, filterFreq) {
            const ctx = this._ensureReady();
            if (!ctx) return;

            const startTime = ctx.currentTime + (delay || 0);
            const dur = Math.max(0.04, duration || 0.16);
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();

            osc.type = type || 'sine';
            osc.frequency.setValueAtTime(Math.max(40, freqStart), startTime);
            if (freqEnd && freqEnd !== freqStart) {
                osc.frequency.exponentialRampToValueAtTime(
                    Math.max(40, freqEnd),
                    startTime + dur
                );
            }

            const peak = Math.max(0.01, volume || 0.22);
            gain.gain.setValueAtTime(0.0001, startTime);
            gain.gain.linearRampToValueAtTime(peak, startTime + 0.014);
            gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

            if (filterFreq) {
                const filter = ctx.createBiquadFilter();
                filter.type = 'lowpass';
                filter.frequency.setValueAtTime(filterFreq, startTime);
                osc.connect(filter);
                filter.connect(gain);
            } else {
                osc.connect(gain);
            }

            gain.connect(this.masterGain);
            osc.start(startTime);
            osc.stop(startTime + dur + 0.02);
        }

        playTap() {
            this._tone(440, 620, 0.09, 'sine', 0.18, 0);
        }

        playPop(stepIndex) {
            const step = Math.max(1, stepIndex || 1);
            // Pentatonic for 1-5, then keeps rising a semitone per count so
            // counting into the teens/twenties still sounds like going up.
            const base = step <= COUNT_SCALE_HZ.length
                ? COUNT_SCALE_HZ[step - 1]
                : COUNT_SCALE_HZ[COUNT_SCALE_HZ.length - 1] * Math.pow(2, (step - COUNT_SCALE_HZ.length) / 12);
            this._tone(base * 0.72, base, 0.15, 'triangle', 0.24, 0);
            this._tone(base, base * 1.02, 0.22, 'sine', 0.16, 0.03);
        }

        playAppearPop(index) {
            const idx = Math.max(0, Math.min(COUNT_SCALE_HZ.length - 1, index || 0));
            const freq = COUNT_SCALE_HZ[idx] * 0.85;
            this._tone(freq * 0.8, freq * 1.12, 0.11, 'sine', 0.14, 0);
        }

        /**
         * Soft encouraging nudge — never a harsh buzzer.
         */
        playGentleHint() {
            this._tone(330, 294, 0.14, 'sine', 0.16, 0);
            this._tone(294, 311, 0.16, 'sine', 0.12, 0.11);
        }

        playSlotSnap() {
            this._tone(260, 520, 0.12, 'triangle', 0.24, 0);
            this._tone(659.25, 783.99, 0.24, 'sine', 0.2, 0.08);
        }

        playCelebration() {
            // Three rotating melodies so back-to-back wins do not
            // sound identical every time.
            const variants = [
                [523.25, 659.25, 783.99, 1046.5],
                [659.25, 783.99, 1046.5, 1318.5],
                [523.25, 587.33, 659.25, 783.99, 1046.5]
            ];
            this._celebrationCount = (this._celebrationCount || 0) + 1;
            const notes = variants[this._celebrationCount % variants.length];
            for (let i = 0; i < notes.length; i += 1) {
                this._tone(notes[i], notes[i] * 1.01, 0.28, 'triangle', 0.2, i * 0.08);
                this._tone(notes[i] * 2, notes[i] * 2, 0.2, 'sine', 0.07, i * 0.08 + 0.02);
            }
        }

        playGrandStarBonus() {
            const notes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
            for (let i = 0; i < notes.length; i += 1) {
                this._tone(notes[i], notes[i], 0.34, 'triangle', 0.2, i * 0.07);
            }
        }

        /**
         * Plays a synthesized playful animal call using WebAudio oscillators and filters.
         */
        playAnimalSound(animalId) {
            const ctx = this._ensureReady();
            if (!ctx) return;

            switch (animalId) {
                case 'dog':
                    this._tone(340, 140, 0.12, 'sawtooth', 0.18, 0, 950);
                    this._tone(380, 150, 0.14, 'sawtooth', 0.2, 0.17, 1050);
                    break;
                case 'cat':
                    this._playCatMeow(ctx);
                    break;
                case 'duck':
                    this._playDuckQuack(ctx, 0);
                    this._playDuckQuack(ctx, 0.19);
                    break;
                case 'cow':
                    this._playCowMoo(ctx);
                    break;
                case 'frog':
                    this._tone(190, 480, 0.09, 'triangle', 0.22, 0, 1200);
                    this._tone(210, 620, 0.13, 'triangle', 0.24, 0.12, 1400);
                    break;
                case 'sheep':
                    this._playSheepBleat(ctx);
                    break;
                case 'pig':
                    this._tone(165, 290, 0.13, 'sawtooth', 0.15, 0, 700);
                    this._tone(185, 325, 0.14, 'sawtooth', 0.16, 0.17, 750);
                    break;
                case 'lion':
                    this._tone(145, 92, 0.45, 'sawtooth', 0.16, 0, 460);
                    this._tone(110, 76, 0.48, 'triangle', 0.18, 0.03, 380);
                    break;
                default:
                    this.playTap();
            }
        }

        _playCatMeow(ctx) {
            const start = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(490, start);
            osc.frequency.linearRampToValueAtTime(740, start + 0.14);
            osc.frequency.exponentialRampToValueAtTime(390, start + 0.42);
            gain.gain.setValueAtTime(0.0001, start);
            gain.gain.linearRampToValueAtTime(0.22, start + 0.05);
            gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.44);
            osc.connect(gain);
            gain.connect(this.masterGain);
            osc.start(start);
            osc.stop(start + 0.46);
        }

        _playDuckQuack(ctx, delay) {
            const start = ctx.currentTime + delay;
            const osc = ctx.createOscillator();
            const filter = ctx.createBiquadFilter();
            const gain = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(520, start);
            osc.frequency.exponentialRampToValueAtTime(360, start + 0.13);
            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(1150, start);
            filter.Q.setValueAtTime(4.2, start);
            gain.gain.setValueAtTime(0.0001, start);
            gain.gain.linearRampToValueAtTime(0.25, start + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.14);
            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.masterGain);
            osc.start(start);
            osc.stop(start + 0.16);
        }

        _playCowMoo(ctx) {
            const start = ctx.currentTime;
            const osc = ctx.createOscillator();
            const filter = ctx.createBiquadFilter();
            const gain = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(148, start);
            osc.frequency.linearRampToValueAtTime(168, start + 0.18);
            osc.frequency.exponentialRampToValueAtTime(128, start + 0.62);
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(480, start);
            gain.gain.setValueAtTime(0.0001, start);
            gain.gain.linearRampToValueAtTime(0.2, start + 0.08);
            gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.64);
            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.masterGain);
            osc.start(start);
            osc.stop(start + 0.66);
        }

        _playSheepBleat(ctx) {
            const start = ctx.currentTime;
            const osc = ctx.createOscillator();
            const lfo = ctx.createOscillator();
            const lfoGain = ctx.createGain();
            const filter = ctx.createBiquadFilter();
            const gain = ctx.createGain();

            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(310, start);
            lfo.frequency.setValueAtTime(14, start);
            lfoGain.gain.setValueAtTime(22, start);
            lfo.connect(lfoGain);
            lfoGain.connect(osc.frequency);

            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(1100, start);

            gain.gain.setValueAtTime(0.0001, start);
            gain.gain.linearRampToValueAtTime(0.18, start + 0.04);
            gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.48);

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.masterGain);
            lfo.start(start);
            osc.start(start);
            lfo.stop(start + 0.5);
            osc.stop(start + 0.5);
        }

        /**
         * Speaks a short friendly phrase if Web Speech API is available and unmuted.
         */
        speak(text, options) {
            if (this.muted || !this.speechEnabled || !text) {
                return false;
            }
            text = cleanSpeechText(text);
            if (!text) return false;
            try {
                if (!('speechSynthesis' in global) || typeof global.SpeechSynthesisUtterance !== 'function') {
                    return false;
                }
                const synth = global.speechSynthesis;
                if (!options || options.interrupt !== false) {
                    synth.cancel();
                }
                const utterance = new global.SpeechSynthesisUtterance(text);
                utterance.lang = 'en-US';
                utterance.rate = (options && options.rate) || 0.92;
                utterance.pitch = (options && options.pitch) || 1.12;
                utterance.volume = 0.95;

                const voices = typeof synth.getVoices === 'function' ? synth.getVoices() : [];
                if (voices && voices.length > 0) {
                    const preferred = voices.find(function (v) {
                        return /en[-_]/i.test(v.lang) && /samantha|karen|daniel|google|aria|ava/i.test(v.name);
                    }) || voices.find(function (v) {
                        return /en/i.test(v.lang);
                    });
                    if (preferred) {
                        utterance.voice = preferred;
                    }
                }
                synth.speak(utterance);
                return true;
            } catch (err) {
                return false;
            }
        }

        stopSpeech() {
            try {
                if ('speechSynthesis' in global && typeof global.speechSynthesis.cancel === 'function') {
                    global.speechSynthesis.cancel();
                }
            } catch (err) {
                // Ignore speech cleanup errors.
            }
        }
    }

    global.SoundEngine = SoundEngine;
})(window);
