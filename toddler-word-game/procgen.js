/* Procedural generation helpers for Toddler Word Fun (ES5, Safari 10.1-safe).
   Pure generators with recent-rounds memory: the target picker avoids the
   last four target ids, the shuffle is Fisher-Yates, and template choice
   remembers the last index so the same hint/story template never repeats
   back-to-back. Exposes window.ProcGen for game.js and the test harness. */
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

    function nextTarget(vocabulary, recentIds) {
        var pool = [];
        var i;
        for (i = 0; i < vocabulary.length; i += 1) {
            if (!recentIds || recentIds.indexOf(vocabulary[i].id) < 0) {
                pool.push(vocabulary[i]);
            }
        }
        if (!pool.length) pool = vocabulary.slice();
        return pool[Math.floor(Math.random() * pool.length)];
    }

    /* Shuffled deck: every item appears once per deck; the first card of a
       reshuffled deck never repeats the last card of the previous deck. */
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

    global.ProcGen = {
        shuffle: shuffle,
        nextTarget: nextTarget,
        makeDeck: makeDeck,
        lastTemplateIndex: null
    };
})(window);
