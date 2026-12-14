/**
 * Immutable game catalogs and pure round-generation helpers for Little Explorer.
 * Designed for non-reading 4-year-olds: distinct high-contrast colours, 1-5 counting,
 * expressive animals, and foundational geometric shapes.
 */
(function (global) {
    'use strict';

    var COLOURS = Object.freeze([
        {
            id: 'red',
            label: 'Red',
            hex: '#FF3B4E',
            darkHex: '#C81E31',
            lightHex: '#FFE2E5',
            speech: 'Tap the red one!'
        },
        {
            id: 'blue',
            label: 'Blue',
            hex: '#1D84FF',
            darkHex: '#0E5BC0',
            lightHex: '#DFEEFF',
            speech: 'Tap the blue one!'
        },
        {
            id: 'yellow',
            label: 'Yellow',
            hex: '#FFC914',
            darkHex: '#C99600',
            lightHex: '#FFF6D1',
            speech: 'Tap the yellow one!'
        },
        {
            id: 'green',
            label: 'Green',
            hex: '#22C55E',
            darkHex: '#158D42',
            lightHex: '#DCFCE7',
            speech: 'Tap the green one!'
        },
        {
            id: 'orange',
            label: 'Orange',
            hex: '#FF7A1A',
            darkHex: '#C75200',
            lightHex: '#FFEBDC',
            speech: 'Tap the orange one!'
        },
        {
            id: 'purple',
            label: 'Purple',
            hex: '#9353FF',
            darkHex: '#6326C9',
            lightHex: '#EFE5FF',
            speech: 'Tap the purple one!'
        }
    ]);

    var COUNTING_THEMES = Object.freeze([
        { id: 'apple', singular: 'apple', plural: 'apples', bgHex: '#FFE7E8', borderHex: '#FF9AA2' },
        { id: 'star', singular: 'star', plural: 'stars', bgHex: '#FFF6D6', borderHex: '#FFD166' },
        { id: 'duck', singular: 'duck', plural: 'ducks', bgHex: '#FFF4CC', borderHex: '#FFC93C' },
        { id: 'strawberry', singular: 'strawberry', plural: 'strawberries', bgHex: '#FFE4EC', borderHex: '#FF85A1' },
        { id: 'ladybug', singular: 'ladybug', plural: 'ladybugs', bgHex: '#FFEAE3', borderHex: '#FF7B54' },
        { id: 'cupcake', singular: 'cupcake', plural: 'cupcakes', bgHex: '#F3E8FF', borderHex: '#C084FC' }
    ]);

    var ANIMALS = Object.freeze([
        {
            id: 'dog',
            label: 'Puppy',
            soundText: 'Woof woof!',
            friendId: 'bone',
            cardBg: '#FFF3E0',
            cardBorder: '#FFB74D',
            accent: '#E68A2E'
        },
        {
            id: 'cat',
            label: 'Kitty',
            soundText: 'Meow!',
            friendId: 'yarn',
            cardBg: '#FCE4EC',
            cardBorder: '#F48FB1',
            accent: '#E91E63'
        },
        {
            id: 'duck',
            label: 'Duck',
            soundText: 'Quack quack!',
            friendId: 'pond',
            cardBg: '#FFFDE7',
            cardBorder: '#FFD54F',
            accent: '#F59E0B'
        },
        {
            id: 'cow',
            label: 'Cow',
            soundText: 'Mooo!',
            friendId: 'clover',
            cardBg: '#E8F5E9',
            cardBorder: '#81C784',
            accent: '#2E7D32'
        },
        {
            id: 'frog',
            label: 'Frog',
            soundText: 'Ribbit!',
            friendId: 'lily',
            cardBg: '#E0F7FA',
            cardBorder: '#4DD0E1',
            accent: '#00838F'
        },
        {
            id: 'sheep',
            label: 'Sheep',
            soundText: 'Baaa!',
            friendId: 'cloud',
            cardBg: '#EDE7F6',
            cardBorder: '#B39DDB',
            accent: '#5E35B1'
        },
        {
            id: 'pig',
            label: 'Piggy',
            soundText: 'Oink oink!',
            friendId: 'mud',
            cardBg: '#FFEAF2',
            cardBorder: '#F8A5C2',
            accent: '#D81B60'
        },
        {
            id: 'lion',
            label: 'Lion',
            soundText: 'Roar!',
            friendId: 'crown',
            cardBg: '#FFF8E1',
            cardBorder: '#FFCA28',
            accent: '#D97706'
        }
    ]);

    var SHAPES = Object.freeze([
        {
            id: 'circle',
            label: 'Circle',
            hex: '#FF4D6D',
            darkHex: '#C9184A',
            cardBg: '#FFF0F3'
        },
        {
            id: 'square',
            label: 'Square',
            hex: '#2196F3',
            darkHex: '#1565C0',
            cardBg: '#EBF5FF'
        },
        {
            id: 'triangle',
            label: 'Triangle',
            hex: '#22C55E',
            darkHex: '#15803D',
            cardBg: '#ECFDF3'
        },
        {
            id: 'star',
            label: 'Star',
            hex: '#FFB703',
            darkHex: '#D97706',
            cardBg: '#FFFBEB'
        },
        {
            id: 'heart',
            label: 'Heart',
            hex: '#EC4899',
            darkHex: '#BE185D',
            cardBg: '#FDF2F8'
        },
        {
            id: 'diamond',
            label: 'Diamond',
            hex: '#8B5CF6',
            darkHex: '#6D28D9',
            cardBg: '#F5F3FF'
        }
    ]);

    var MINI_GAMES = Object.freeze([
        {
            id: 'colours',
            label: 'Colours',
            bg: '#FFF1F2',
            border: '#FB7185',
            shadow: '#E11D48'
        },
        {
            id: 'counting',
            label: 'Counting 1–20',
            bg: '#FFFBEB',
            border: '#FBBF24',
            shadow: '#D97706'
        },
        {
            id: 'animals',
            label: 'Animals',
            bg: '#ECFDF5',
            border: '#34D399',
            shadow: '#059669'
        },
        {
            id: 'shapes',
            label: 'Shapes',
            bg: '#EFF6FF',
            border: '#60A5FA',
            shadow: '#2563EB'
        },
        {
            id: 'letters',
            label: 'Letters',
            bg: '#FDF2F8',
            border: '#F472B6',
            shadow: '#DB2777'
        },
        {
            id: 'patterns',
            label: 'Patterns',
            bg: '#F5F3FF',
            border: '#A78BFA',
            shadow: '#7C3AED'
        },
        {
            id: 'oddone',
            label: 'Odd One Out',
            bg: '#ECFEFF',
            border: '#22D3EE',
            shadow: '#0891B2'
        },
        {
            id: 'calendar',
            label: 'Calendar',
            bg: '#FFF7ED',
            border: '#FB923C',
            shadow: '#EA580C'
        }
    ]);

    // Week order used everywhere in the Calendar game: Monday first.
    var DAYS = Object.freeze([
        { id: 'mon', label: 'Monday', short: 'MON', picture: 'moon' },
        { id: 'tue', label: 'Tuesday', short: 'TUE', picture: 'tree' },
        { id: 'wed', label: 'Wednesday', short: 'WED', picture: 'umbrella' },
        { id: 'thu', label: 'Thursday', short: 'THU', picture: 'rain' },
        { id: 'fri', label: 'Friday', short: 'FRI', picture: 'flower' },
        { id: 'sat', label: 'Saturday', short: 'SAT', picture: 'sun' },
        { id: 'sun', label: 'Sunday', short: 'SUN', picture: 'star' }
    ]);

    // Seasonal pictures are generic (no specific holidays).
    var MONTHS = Object.freeze([
        { id: 'jan', label: 'January', short: 'JAN', picture: 'snowman', season: 'winter' },
        { id: 'feb', label: 'February', short: 'FEB', picture: 'snowflake', season: 'winter' },
        { id: 'mar', label: 'March', short: 'MAR', picture: 'blossom', season: 'spring' },
        { id: 'apr', label: 'April', short: 'APR', picture: 'rain', season: 'spring' },
        { id: 'may', label: 'May', short: 'MAY', picture: 'flower', season: 'spring' },
        { id: 'jun', label: 'June', short: 'JUN', picture: 'sun', season: 'summer' },
        { id: 'jul', label: 'July', short: 'JUL', picture: 'waves', season: 'summer' },
        { id: 'aug', label: 'August', short: 'AUG', picture: 'sun', season: 'summer' },
        { id: 'sep', label: 'September', short: 'SEP', picture: 'leaf', season: 'autumn' },
        { id: 'oct', label: 'October', short: 'OCT', picture: 'acorn', season: 'autumn' },
        { id: 'nov', label: 'November', short: 'NOV', picture: 'rain', season: 'autumn' },
        { id: 'dec', label: 'December', short: 'DEC', picture: 'snowman', season: 'winter' }
    ]);

    var SEASONS = Object.freeze([
        { id: 'spring', label: 'Spring', picture: 'flower' },
        { id: 'summer', label: 'Summer', picture: 'sun' },
        { id: 'autumn', label: 'Autumn', picture: 'leaf' },
        { id: 'winter', label: 'Winter', picture: 'snowflake' }
    ]);

    // Letter-sound picture pairs for the Letters game (age-5 progression).
    // `picture` keys are understood by VisualFactory.createLetterPictureSvg.
    var LETTERS = Object.freeze([
        { letter: 'A', lower: 'a', word: 'Apple', picture: 'apple' },
        { letter: 'B', lower: 'b', word: 'Ball', picture: 'ball' },
        { letter: 'C', lower: 'c', word: 'Cat', picture: 'cat' },
        { letter: 'D', lower: 'd', word: 'Dog', picture: 'dog' },
        { letter: 'E', lower: 'e', word: 'Egg', picture: 'egg' },
        { letter: 'F', lower: 'f', word: 'Frog', picture: 'frog' },
        { letter: 'G', lower: 'g', word: 'Grapes', picture: 'grapes' },
        { letter: 'H', lower: 'h', word: 'Heart', picture: 'heart' },
        { letter: 'K', lower: 'k', word: 'Kite', picture: 'kite' },
        { letter: 'L', lower: 'l', word: 'Lion', picture: 'lion' },
        { letter: 'M', lower: 'm', word: 'Moon', picture: 'moon' },
        { letter: 'O', lower: 'o', word: 'Orange', picture: 'orange' },
        { letter: 'P', lower: 'p', word: 'Pig', picture: 'pig' },
        { letter: 'S', lower: 's', word: 'Star', picture: 'star' },
        { letter: 'T', lower: 't', word: 'Tree', picture: 'tree' },
        { letter: 'U', lower: 'u', word: 'Umbrella', picture: 'umbrella' }
    ]);

    // Colour-sorting objects: each picture keyed to one catalog colour.
    var SORT_OBJECTS = Object.freeze([
        { id: 'apple', label: 'Apple', colourId: 'red', picture: 'apple' },
        { id: 'car', label: 'Car', colourId: 'blue', picture: 'car' },
        { id: 'banana', label: 'Banana', colourId: 'yellow', picture: 'banana' },
        { id: 'frog', label: 'Frog', colourId: 'green', picture: 'frog' },
        { id: 'orange', label: 'Orange', colourId: 'orange', picture: 'orange' },
        { id: 'grapes', label: 'Grapes', colourId: 'purple', picture: 'grapes' }
    ]);

    // Simple colour-mixing pairs (results stay inside the colour catalog).
    var COLOUR_MIXES = Object.freeze([
        { id: 'red-yellow', aId: 'red', bId: 'yellow', resultId: 'orange' },
        { id: 'blue-yellow', aId: 'blue', bId: 'yellow', resultId: 'green' },
        { id: 'red-blue', aId: 'red', bId: 'blue', resultId: 'purple' }
    ]);

    var PRAISE_PHRASES = Object.freeze([
        'Yay!',
        'Great job!',
        'Awesome!',
        'You did it!',
        'Super!',
        'Brilliant!',
        'Wow!',
        'Well done!',
        'Hooray!',
        'Fantastic!',
        'You star!',
        'Magic!'
    ]);

    /**
     * Returns a new shuffled copy of an array using Fisher-Yates.
     */
    function shuffleList(items) {
        var copy = items.slice();
        for (var i = copy.length - 1; i > 0; i -= 1) {
            var j = Math.floor(Math.random() * (i + 1));
            var tmp = copy[i];
            copy[i] = copy[j];
            copy[j] = tmp;
        }
        return copy;
    }

    /**
     * Picks one item from a list, avoiding previousId when possible.
     */
    function pickRandomAvoiding(items, previousId, keyFn) {
        var getKey = keyFn || function (item) { return item.id; };
        var pool = items.length > 1 && previousId != null
            ? items.filter(function (item) { return getKey(item) !== previousId; })
            : items;
        return pool[Math.floor(Math.random() * pool.length)];
    }

    /**
     * Builds a 4-choice matching round (target + 3 distractors, shuffled).
     */
    function createChoiceRound(catalog, previousTargetId, choiceCount) {
        var count = Math.min(choiceCount || 4, catalog.length);
        var target = pickRandomAvoiding(catalog, previousTargetId);
        var others = shuffleList(
            catalog.filter(function (item) { return item.id !== target.id; })
        ).slice(0, count - 1);
        return {
            target: target,
            choices: shuffleList([target].concat(others))
        };
    }

    /**
     * Builds a tap-to-count round. Defaults to 1-5 (early rounds);
     * pass min/max to grow toward 6-10 as the child progresses (age 5).
     */
    function createCountingRound(previousCount, previousThemeId, minCount, maxCount) {
        var min = typeof minCount === 'number' ? minCount : 1;
        var max = typeof maxCount === 'number' ? maxCount : 5;
        var numbers = [];
        for (var n = min; n <= max; n += 1) {
            numbers.push(n);
        }
        var count = pickRandomAvoiding(numbers, previousCount, function (n) { return n; });
        var theme = pickRandomAvoiding(COUNTING_THEMES, previousThemeId);
        return {
            targetCount: count,
            theme: theme
        };
    }

    /**
     * Builds a simple visual sum by tier: 'five' (sum <= 5), 'ten' (sum <= 10),
     * or 'teen' (sum 11-19, counted on from the first group).
     * Returns the two groups, the total, and shuffled numeral choices
     * (the total plus two near distractors).
     */
    function createSumRound(previousSum, tier) {
        function roll() {
            if (tier === 'teen') {
                var a = 3 + Math.floor(Math.random() * 7); // 3-9
                var b = 3 + Math.floor(Math.random() * 8); // 3-10
                return { a: a, b: b, sum: a + b };
            }
            if (tier === 'five') {
                var a = 1 + Math.floor(Math.random() * 4); // 1-4
                var b = 1 + Math.floor(Math.random() * (5 - a)); // 1..(5-a)
                return { a: a, b: b, sum: a + b };
            }
            var a = 1 + Math.floor(Math.random() * 6); // 1-6
            var maxB = Math.min(5, 10 - a);
            var b = 1 + Math.floor(Math.random() * maxB); // 1..maxB
            return { a: a, b: b, sum: a + b };
        }
        function inTier(r) {
            if (tier === 'teen') return r.sum >= 11 && r.sum <= 19;
            if (tier === 'five') return r.sum >= 2 && r.sum <= 5;
            return r.sum >= 3 && r.sum <= 10;
        }
        var round = roll();
        var guard = 0;
        while ((!inTier(round) || round.sum === previousSum) && guard < 24) {
            round = roll();
            guard += 1;
        }
        var near = shuffleList([round.sum - 2, round.sum - 1, round.sum + 1, round.sum + 2])
            .filter(function (n) { return n >= 1 && n <= 20 && n !== round.sum; })
            .slice(0, 2);
        var choices = shuffleList(
            [round.sum].concat(near).map(function (n) {
                return { id: String(n), label: String(n) };
            })
        );
        return {
            a: round.a,
            b: round.b,
            sum: round.sum,
            groups: [round.a, round.b],
            theme: pickRandomAvoiding(COUNTING_THEMES, null),
            choices: choices
        };
    }

    /**
     * Builds a multiplication-as-equal-groups round (never notation-only):
     * `groupCount` equal groups of `groupSize` objects. Difficulty grows with
     * the number of multiplication rounds already completed, up to 5 groups
     * of 5. Returns group sizes, the total, theme, and numeral choices.
     */
    function createMultiplicationRound(previousTotal, multLevel) {
        function roll() {
            var groupCount;
            var sizeMin;
            var sizeMax;
            if (multLevel < 2) {
                groupCount = 2; sizeMin = 2; sizeMax = 4;
            } else if (multLevel < 4) {
                groupCount = 2; sizeMin = 3; sizeMax = 5;
            } else if (multLevel < 6) {
                groupCount = 3; sizeMin = 2; sizeMax = 4;
            } else {
                groupCount = 3 + Math.floor(Math.random() * 3); // 3-5
                sizeMin = 3; sizeMax = 5;
            }
            var size = sizeMin + Math.floor(Math.random() * (sizeMax - sizeMin + 1));
            return {
                groupCount: groupCount,
                groupSize: size,
                total: groupCount * size
            };
        }
        var round = roll();
        var guard = 0;
        while (round.total === previousTotal && guard < 12) {
            round = roll();
            guard += 1;
        }
        var groups = [];
        for (var i = 0; i < round.groupCount; i += 1) {
            groups.push(round.groupSize);
        }
        var near = shuffleList([round.total - 2, round.total - 1, round.total + 1, round.total + 2, round.total - 3, round.total + 3])
            .filter(function (n) { return n >= 1 && n <= 25 && n !== round.total; })
            .slice(0, 2);
        var choices = shuffleList(
            [round.total].concat(near).map(function (n) {
                return { id: String(n), label: String(n) };
            })
        );
        return {
            groups: groups,
            groupCount: round.groupCount,
            groupSize: round.groupSize,
            total: round.total,
            theme: pickRandomAvoiding(COUNTING_THEMES, null),
            choices: choices
        };
    }

    function mixHex(hex, otherHex, otherShare) {
        function parse(h) {
            return [
                parseInt(h.slice(1, 3), 16),
                parseInt(h.slice(3, 5), 16),
                parseInt(h.slice(5, 7), 16)
            ];
        }
        var c = parse(hex);
        var o = parse(otherHex);
        var mixed = c.map(function (v, i) {
            return Math.round(v * (1 - otherShare) + o[i] * otherShare);
        });
        return '#' + mixed.map(function (v) {
            var s = v.toString(16);
            return s.length === 1 ? '0' + s : s;
        }).join('').toUpperCase();
    }

    var SHADE_VARIANTS = Object.freeze(['light', 'base', 'dark']);

    /**
     * Returns a shade variant of a colour for shade-discrimination rounds:
     * 'light' mixes toward white, 'dark' toward black, 'base' is unchanged.
     */
    function createShadeVariant(colour, variant) {
        var hex = colour.hex;
        var darkHex = colour.darkHex;
        // Card background follows the variant too, so light/base/dark
        // same-hue cards are not identical behind the splat.
        var lightHex = colour.lightHex;
        var share = (global.ProcGen && global.ProcGen.shadeShare) ? global.ProcGen.shadeShare(variant) : 0;
        if (variant === 'light') {
            var ls = share || 0.42;
            hex = mixHex(colour.hex, '#FFFFFF', ls);
            darkHex = colour.hex;
            lightHex = mixHex(colour.lightHex, '#FFFFFF', Math.min(0.6, ls + 0.03));
        } else if (variant === 'dark') {
            var ds = share || 0.32;
            hex = mixHex(colour.hex, '#1E293B', ds);
            darkHex = mixHex(colour.darkHex, '#000000', Math.min(0.5, ds - 0.02));
            lightHex = mixHex(colour.lightHex, colour.hex, 0.5);
        }
        var name = variant === 'base'
            ? colour.label
            : (variant === 'light' ? 'Light ' : 'Dark ') + colour.label.toLowerCase();
        return {
            id: colour.id + '-' + variant,
            baseId: colour.id,
            variant: variant,
            label: colour.label,
            shadeName: name,
            hex: hex,
            darkHex: darkHex,
            lightHex: lightHex,
            speech: 'Tap the ' + name.toLowerCase() + ' one!'
        };
    }

    var lastPraise = null;
    function pickPraise() {
        var phrase = PRAISE_PHRASES[Math.floor(Math.random() * PRAISE_PHRASES.length)];
        var guard = 0;
        while (phrase === lastPraise && guard < 8) {
            phrase = PRAISE_PHRASES[Math.floor(Math.random() * PRAISE_PHRASES.length)];
            guard += 1;
        }
        lastPraise = phrase;
        return phrase;
    }

    global.GameData = Object.freeze({
        COLOURS: COLOURS,
        COUNTING_THEMES: COUNTING_THEMES,
        ANIMALS: ANIMALS,
        SHAPES: SHAPES,
        MINI_GAMES: MINI_GAMES,
        LETTERS: LETTERS,
        SORT_OBJECTS: SORT_OBJECTS,
        COLOUR_MIXES: COLOUR_MIXES,
        DAYS: DAYS,
        MONTHS: MONTHS,
        SEASONS: SEASONS,
        SHADE_VARIANTS: SHADE_VARIANTS,
        shuffleList: shuffleList,
        pickRandomAvoiding: pickRandomAvoiding,
        createChoiceRound: createChoiceRound,
        createCountingRound: createCountingRound,
        createSumRound: createSumRound,
        createMultiplicationRound: createMultiplicationRound,
        createShadeVariant: createShadeVariant,
        pickPraise: pickPraise
    });
})(window);
