/* Tap-a-Story word & picture banks (ES5, file:// safe, no dependencies).
   Every entry: { word, pic, speak?, cat, kind?, unc? }
   - word:  the written word shown on screen.
   - speak: curated speech text if it differs (defaults to word).
   - pic:   picture emoji shown inside the word button. Chosen from the
            classic emoji set so it renders on very old iPads (iOS 10).
   - unc:   uncountable food (bread, milk) - never takes "a/an". */
(function (global) {
  'use strict';

  var kids = [
    { word: 'Mia', pic: '👧', cat: 'character', kind: 'child' },
    { word: 'Leo', pic: '👦', cat: 'character', kind: 'child' },
    { word: 'Amara', pic: '👧', cat: 'character', kind: 'child' },
    { word: 'Ravi', pic: '👦', cat: 'character', kind: 'child' },
    { word: 'Sofia', pic: '👧', cat: 'character', kind: 'child' },
    { word: 'Kenji', pic: '👦', cat: 'character', kind: 'child' },
    { word: 'Poppy', pic: '👧', cat: 'character', kind: 'child' },
    { word: 'Noah', pic: '👦', cat: 'character', kind: 'child' },
    { word: 'Aisha', pic: '👧', cat: 'character', kind: 'child' },
    { word: 'Omar', pic: '👦', cat: 'character', kind: 'child' },
    { word: 'Grace', pic: '👧', cat: 'character', kind: 'child' },
    { word: 'Finn', pic: '👦', cat: 'character', kind: 'child' },
    { word: 'Yuki', pic: '👧', cat: 'character', kind: 'child' },
    { word: 'Hugo', pic: '👦', cat: 'character', kind: 'child' },
    { word: 'Esme', pic: '👧', cat: 'character', kind: 'child' },
    { word: 'Sam', pic: '👦', cat: 'character', kind: 'child' },
    { word: 'Nia', pic: '👧', cat: 'character', kind: 'child' },
    { word: 'Zac', pic: '👦', cat: 'character', kind: 'child' },
    { word: 'Lila', pic: '👧', cat: 'character', kind: 'child' },
    { word: 'Ezra', pic: '👦', cat: 'character', kind: 'child' }
  ];

  var creatures = [
    { word: 'cat', pic: '🐱', cat: 'animal', kind: 'creature' },
    { word: 'dog', pic: '🐶', cat: 'animal', kind: 'creature' },
    { word: 'bear', pic: '🐻', cat: 'animal', kind: 'creature' },
    { word: 'rabbit', pic: '🐰', cat: 'animal', kind: 'creature' },
    { word: 'frog', pic: '🐸', cat: 'animal', kind: 'creature' },
    { word: 'fox', pic: '🦊', cat: 'animal', kind: 'creature' },
    { word: 'owl', pic: '🦉', cat: 'animal', kind: 'creature' },
    { word: 'duck', pic: '🦆', cat: 'animal', kind: 'creature' },
    { word: 'mouse', pic: '🐭', cat: 'animal', kind: 'creature' },
    { word: 'penguin', pic: '🐧', cat: 'animal', kind: 'creature' },
    { word: 'monkey', pic: '🐵', cat: 'animal', kind: 'creature' },
    { word: 'elephant', pic: '🐘', cat: 'animal', kind: 'creature' },
    { word: 'lion', pic: '🦁', cat: 'animal', kind: 'creature' },
    { word: 'pig', pic: '🐷', cat: 'animal', kind: 'creature' },
    { word: 'cow', pic: '🐮', cat: 'animal', kind: 'creature' },
    { word: 'horse', pic: '🐴', cat: 'animal', kind: 'creature' },
    { word: 'turtle', pic: '🐢', cat: 'animal', kind: 'creature' },
    { word: 'bird', pic: '🐦', cat: 'animal', kind: 'creature' },
    { word: 'fish', pic: '🐠', cat: 'animal', kind: 'creature' },
    { word: 'robot', pic: '🤖', cat: 'animal', kind: 'creature' },
    { word: 'dragon', pic: '🐲', cat: 'animal', kind: 'creature' },
    { word: 'unicorn', pic: '🦄', cat: 'animal', kind: 'creature' }
  ];

  var foods = [
    { word: 'apple', pic: '🍎', cat: 'food' },
    { word: 'banana', pic: '🍌', cat: 'food' },
    { word: 'orange', pic: '🍊', cat: 'food' },
    { word: 'egg', pic: '🥚', cat: 'food' },
    { word: 'cake', pic: '🎂', cat: 'food' },
    { word: 'carrot', pic: '🥕', cat: 'food' },
    { word: 'strawberry', pic: '🍓', cat: 'food' },
    { word: 'lemon', pic: '🍋', cat: 'food' },
    { word: 'pear', pic: '🍐', cat: 'food' },
    { word: 'pizza', pic: '🍕', cat: 'food' },
    { word: 'cherry', pic: '🍒', cat: 'food' },
    { word: 'bread', pic: '🍞', cat: 'food', unc: true },
    { word: 'cheese', pic: '🧀', cat: 'food', unc: true },
    { word: 'milk', pic: '🥛', cat: 'food', unc: true },
    { word: 'grapes', pic: '🍇', cat: 'food', unc: true },
    { word: 'soup', pic: '🍲', cat: 'food', unc: true }
  ];

  var objects = [
    { word: 'ball', pic: '⚽', cat: 'object' },
    { word: 'balloon', pic: '🎈', cat: 'object' },
    { word: 'book', pic: '📖', cat: 'object' },
    { word: 'hat', pic: '🎩', cat: 'object' },
    { word: 'umbrella', pic: '☂️', cat: 'object' },
    { word: 'key', pic: '🔑', cat: 'object' },
    { word: 'bell', pic: '🔔', cat: 'object' },
    { word: 'drum', pic: '🥁', cat: 'object' },
    { word: 'flower', pic: '🌸', cat: 'object' },
    { word: 'star', pic: '⭐', cat: 'object' },
    { word: 'box', pic: '📦', cat: 'object' },
    { word: 'shoe', pic: '👟', cat: 'object' },
    { word: 'ring', pic: '💍', cat: 'object' },
    { word: 'cup', pic: '☕', cat: 'object' }
  ];

  var places = [
    { word: 'park', pic: '🌳', cat: 'place' },
    { word: 'beach', pic: '🏖️', cat: 'place' },
    { word: 'garden', pic: '🌷', cat: 'place' },
    { word: 'forest', pic: '🌲', cat: 'place' },
    { word: 'zoo', pic: '🦁', cat: 'place' },
    { word: 'market', pic: '🛒', cat: 'place' },
    { word: 'library', pic: '📚', cat: 'place' },
    { word: 'mountains', pic: '⛰️', cat: 'place' },
    { word: 'school', pic: '🏫', cat: 'place' },
    { word: 'river', pic: '🏞️', cat: 'place' },
    { word: 'home', pic: '🏠', cat: 'place' }
  ];

  /* Picturable adjectives with an intuitive symbol picture. Object
     adjectives describe a shape/look; weather adjectives describe a day. */
  var objectAdjectives = [
    { word: 'shiny', pic: '✨', cat: 'objadj' },
    { word: 'round', pic: '⚪', cat: 'objadj' },
    { word: 'soft', pic: '☁️', cat: 'objadj' },
    { word: 'long', pic: '📏', cat: 'objadj' }
  ];

  var weatherAdjectives = [
    { word: 'sunny', pic: '☀️', cat: 'weather' },
    { word: 'rainy', pic: '🌧️', cat: 'weather' },
    { word: 'snowy', pic: '❄️', cat: 'weather' },
    { word: 'windy', pic: '💨', cat: 'weather' }
  ];

  global.TapStoryData = {
    KIDS: kids,
    CREATURES: creatures,
    CHARACTERS: kids.concat(creatures),
    FOODS: foods,
    OBJECTS: objects,
    PLACES: places,
    OBJECT_ADJECTIVES: objectAdjectives,
    WEATHER_ADJECTIVES: weatherAdjectives
  };
})(window);
