/* Procedural generation helpers for Little Explorer (ES5, Safari 10.1-safe).
   - shadeShare(variant): randomised mix shares inside each shade band, so
     light/dark discrimination rounds vary beyond three fixed shades.
   - jitterTransform(): small random scale/rotation for counting objects,
     so subitising arrays are not identical grids every round.
   - recentSignature memory helpers live in script.js (per-screen). */
(function (global) {
    'use strict';

    function shuffle(items) {
        var copy = items.slice();
        for (var i = copy.length - 1; i > 0; i -= 1) {
            var j = Math.floor(Math.random() * (i + 1));
            var tmp = copy[i];
            copy[i] = copy[j];
            copy[j] = tmp;
        }
        return copy;
    }

    function makeDeck(items) {
        var deck = shuffle(items.slice());
        var last = null;
        return {
            next: function () {
                if (!deck.length) {
                    deck = shuffle(items.slice());
                    if (deck.length > 1 && last !== null && deck[0] === last) {
                        var tmp = deck[0];
                        deck[0] = deck[1];
                        deck[1] = tmp;
                    }
                }
                last = deck.shift();
                return last;
            }
        };
    }

    function shadeShare(variant) {
        if (variant === 'light') return 0.34 + Math.random() * 0.16; // 0.34-0.50 toward white
        if (variant === 'dark') return 0.24 + Math.random() * 0.16;  // 0.24-0.40 toward ink
        return 0;
    }

    function jitterTransform() {
        var scale = 0.88 + Math.random() * 0.24; // 0.88-1.12
        var rot = Math.round((Math.random() * 12 - 6) * 10) / 10; // -6..6 deg
        return 'scale(' + scale.toFixed(2) + ') rotate(' + rot + 'deg)';
    }

    global.ProcGen = {
        shuffle: shuffle,
        makeDeck: makeDeck,
        shadeShare: shadeShare,
        jitterTransform: jitterTransform
    };
})(window);
