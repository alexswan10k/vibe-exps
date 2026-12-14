/* Procedural generation helpers for Paws and Whiskers (ES5, Safari 10.1-safe).
   Shuffled decks (no repeat until the deck is exhausted, never the same
   card first after a reshuffle) drive cat needs, feelings targets,
   kind scenarios and count modes; care praise lines vary per need with
   no immediate repeat. Pure generators, also used by the test harness. */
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

    var PRAISE = {
        food: ["Yum yum! Full tummy!", "Yum! That fish was tasty!", "Mmm! Happy tummy!"],
        drink: ["Glug glug! Nice drink!", "Slurp! Fresh water!", "Ahh! Thirsty cat says thanks!"],
        groom: ["Purrrr! So soft and shiny!", "Purr purr! Silky fur!", "Lovely brushing!"],
        play: ["Wheee! Great playing!", "Yay! Best game ever!", "Zoom! So much fun!"],
        sleep: ["Cosy nap time. Shhh...", "Sleep tight, little cat.", "Zzz... cosy rest."],
        outside: ["Stretch! Fresh air!", "Outside fun! Sunshine!", "Fresh air makes whiskers wiggle!"]
    };
    var lastPraiseByNeed = {};

    function carePraise(needId) {
        var list = PRAISE[needId] || ["Lovely!"];
        var pick = list[Math.floor(Math.random() * list.length)];
        var guard = 0;
        while (list.length > 1 && pick === lastPraiseByNeed[needId] && guard < 8) {
            pick = list[Math.floor(Math.random() * list.length)];
            guard += 1;
        }
        lastPraiseByNeed[needId] = pick;
        return pick;
    }

    global.ProcGen = {
        shuffle: shuffle,
        makeDeck: makeDeck,
        carePraise: carePraise,
        PRAISE: PRAISE
    };
})(window);
