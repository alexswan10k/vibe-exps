/* Procedural generation for Words & Stories (ES5, Safari 10.1-safe).
   - makeDeck: shuffled decks, no repeat until exhausted, reshuffle never
     repeats the previous deck's last card first. Used for build words,
     stories, feeling scenarios and trace letters.
   - genRhyme: builds a fresh rhyme round from rhyme families. The prompt
     and answer come from one family; both wrong choices come from other
     families, so exactly one choice rhymes by construction. The family
     never repeats back-to-back. */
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

    function pick(arr) {
        return arr[Math.floor(Math.random() * arr.length)];
    }

    /* Rhyme families: word + picture. Every word in a family rhymes with
       every other word in the same family (same ending sound). */
    var FAMILIES = [
        { ending: 'at', words: [
            { word: 'cat', pic: '🐱' }, { word: 'hat', pic: '🎩' },
            { word: 'bat', pic: '🦇' }, { word: 'rat', pic: '🐭' }] },
        { ending: 'og', words: [
            { word: 'dog', pic: '🐶' }, { word: 'frog', pic: '🐸' },
            { word: 'log', pic: '🪵' }] },
        { ending: 'un', words: [
            { word: 'sun', pic: '🌞' }, { word: 'bun', pic: '🍞' },
            { word: 'run', pic: '🏃' }] },
        { ending: 'ig', words: [
            { word: 'pig', pic: '🐷' }, { word: 'dig', pic: '⛏️' },
            { word: 'wig', pic: '💇' }] },
        { ending: 'ay', words: [
            { word: 'day', pic: '🌈' }, { word: 'hay', pic: '🌾' },
            { word: 'way', pic: '🛣️' }, { word: 'say', pic: '💬' }] },
        { ending: 'ee', words: [
            { word: 'bee', pic: '🐝' }, { word: 'key', pic: '🔑' },
            { word: 'tree', pic: '🌳' }] },
        { ending: 'ox', words: [
            { word: 'fox', pic: '🦊' }, { word: 'box', pic: '📦' },
            { word: 'ox', pic: '🐂' }] },
        { ending: 'an', words: [
            { word: 'ant', pic: '🐜' }, { word: 'pan', pic: '🍳' },
            { word: 'can', pic: '🥫' }] },
        { ending: 'eg', words: [
            { word: 'egg', pic: '🥚' }, { word: 'leg', pic: '🦵' },
            { word: 'peg', pic: '🧷' }] }
    ];

    var lastFamilyIdx = -1;
    var usedPairs = [];

    function pairKey(famIdx, a, b) {
        return famIdx + ':' + a + '>' + b;
    }

    function genRhyme() {
        var famIdx = Math.floor(Math.random() * FAMILIES.length);
        var guard = 0;
        while (famIdx === lastFamilyIdx && guard < 20) {
            famIdx = Math.floor(Math.random() * FAMILIES.length);
            guard += 1;
        }
        var fam = FAMILIES[famIdx];
        var prompt = pick(fam.words);
        var answer = prompt;
        guard = 0;
        while ((answer.word === prompt.word || usedPairs.indexOf(pairKey(famIdx, prompt.word, answer.word)) >= 0) && guard < 30) {
            answer = pick(fam.words);
            guard += 1;
        }
        if (answer.word === prompt.word) {
            answer = fam.words[(fam.words.indexOf(prompt) + 1) % fam.words.length];
        }
        usedPairs.push(pairKey(famIdx, prompt.word, answer.word));
        if (usedPairs.length > 40) usedPairs.shift();
        lastFamilyIdx = famIdx;

        var wrong = [];
        var tries = 0;
        while (wrong.length < 2 && tries < 60) {
            tries += 1;
            var otherFam = pick(FAMILIES);
            if (otherFam === fam) continue;
            var cand = pick(otherFam.words);
            var dup = false;
            var wi;
            for (wi = 0; wi < wrong.length; wi += 1) {
                if (wrong[wi].word === cand.word) dup = true;
            }
            if (!dup && cand.word !== prompt.word && cand.word !== answer.word) {
                wrong.push({ word: cand.word, pic: cand.pic });
            }
        }
        return {
            prompt: prompt.word,
            promptPic: prompt.pic,
            answer: answer.word,
            answerPic: answer.pic,
            wrong: wrong
        };
    }

    var PRAISE = ["Yes!", "Well done!", "Great thinking!", "You did it!", "Super!"];
    var lastPraise = null;
    function pickPraise() {
        var p = pick(PRAISE);
        var guard = 0;
        while (p === lastPraise && guard < 8) {
            p = pick(PRAISE);
            guard += 1;
        }
        lastPraise = p;
        return p;
    }

    global.ProcGen = {
        shuffle: shuffle,
        makeDeck: makeDeck,
        genRhyme: genRhyme,
        FAMILIES: FAMILIES,
        pickPraise: pickPraise
    };
})(window);
