/* Procedural generation helpers for Pip's Play Park (ES5, Safari 10.1-safe).
   - makeDeck: shuffled decks with no immediate repeat across reshuffles
     (seesaw friend order, sort rule order).
   - rampJitter(level): small per-run distance offsets that preserve each
     level's outcome class by construction (level 1 still falls short of
     the basket at 545, level 2 still lands 545-635, level 3 still
     overshoots), so every generated run stays solvable as designed. */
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
            },
            order: function () {
                return deck.slice();
            }
        };
    }

    function randInt(min, max) {
        return min + Math.floor(Math.random() * (max - min + 1));
    }

    function rampJitter(level) {
        if (level === 1) return { ground: randInt(-25, 25), fly: 0 };
        if (level === 2) return { ground: randInt(-25, 25), fly: 0 };
        return { ground: randInt(-20, 20), fly: randInt(-40, 40) };
    }

    global.ProcGen = {
        shuffle: shuffle,
        makeDeck: makeDeck,
        rampJitter: rampJitter
    };
})(window);
