// ES5-compatible (Safari 10.1 floor): var/function only.
function UIManager(game) {
    var self = this;
    this.game = game;
    this.game.onStateChange = function () { self.render(); };

    this.scoreDisplay = document.getElementById('score-display-val');
    this.targetWord = document.getElementById('target-word');
    this.optionsGrid = document.getElementById('options-grid');
    this.clueBtn = document.getElementById('clue-btn');
    this.actionBar = document.getElementById('action-bar');
    this.confettiContainer = document.getElementById('confetti-container');

    this.initEvents();
}

UIManager.prototype.initEvents = function () {
    var self = this;
    this.clueBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        self.game.generateClue();
    });

    document.getElementById('speak-target-btn').addEventListener('click', function () {
        self.game.speak(self.game.target.word);
    });
};

UIManager.prototype.render = function () {
    var target = this.game.target;
    var options = this.game.options;
    var gameState = this.game.gameState;
    var score = this.game.score;
    var isGenerating = this.game.isGenerating;
    var self = this;

    // Update Score
    this.scoreDisplay.textContent = score;

    // Update Target Word
    this.targetWord.textContent = target ? target.word : 'Loading...';

    // Update Clue Button State
    this.clueBtn.style.display = gameState === 'playing' ? 'flex' : 'none';
    if (isGenerating && gameState === 'playing') {
        this.clueBtn.classList.add('loading');
        this.clueBtn.innerHTML = '<div class="spinner"></div>';
    } else {
        this.clueBtn.classList.remove('loading');
        this.clueBtn.innerHTML = '<i data-lucide="sparkles"></i>';
    }

    // Render Options
    this.optionsGrid.innerHTML = '';
    options.forEach(function (option) {
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'option-card';

        var isCorrect = (gameState === 'success' || gameState === 'storytelling') && option.id === target.id;
        var isWrong = (gameState === 'success' || gameState === 'storytelling') && option.id !== target.id;

        if (isCorrect) button.classList.add('correct');
        if (isWrong) button.classList.add('wrong');
        if (gameState !== 'playing') button.disabled = true;

        button.innerHTML =
            '<div class="icon-wrapper" style="color: ' + option.color + '">' +
                '<i data-lucide="' + option.icon + '" class="lucide-icon"></i>' +
            '</div>';

        button.onclick = function () { self.game.handleOptionClick(option); };
        self.optionsGrid.appendChild(button);
    });

    // Render Action Bar
    this.actionBar.innerHTML = '';
    if (gameState === 'success' || gameState === 'storytelling') {
        var actionsDiv = document.createElement('div');
        actionsDiv.className = 'actions-container animate-in';

        if (gameState === 'success') {
            var storyBtn = document.createElement('button');
            storyBtn.type = 'button';
            storyBtn.className = 'btn-story';
            storyBtn.disabled = isGenerating;
            storyBtn.innerHTML = isGenerating
                ? '<div class="spinner"></div><span>Making Magic...</span>'
                : '<i data-lucide="book-open"></i><span>Story Time!</span><i data-lucide="sparkles"></i>';
            storyBtn.onclick = function () { self.game.generateStory(); };
            actionsDiv.appendChild(storyBtn);
        }

        var nextBtn = document.createElement('button');
        nextBtn.type = 'button';
        nextBtn.className = 'btn btn-indigo';
        nextBtn.innerHTML = '<span>Next</span><i data-lucide="arrow-right"></i>';
        nextBtn.onclick = function () { self.game.newRound(); };
        actionsDiv.appendChild(nextBtn);

        this.actionBar.appendChild(actionsDiv);

        if (gameState === 'storytelling' && !isGenerating) {
            var indicator = document.createElement('div');
            indicator.className = 'story-indicator pulse';
            indicator.innerHTML = '<i data-lucide="volume-2"></i><span>Reading a story...</span>';
            this.actionBar.appendChild(indicator);
        }
    }

    // Confetti
    if (gameState === 'success' || gameState === 'storytelling') {
        this.showConfetti();
    } else {
        this.hideConfetti();
    }

    // Initialize Lucide Icons (vendored patched build; nameAttr keeps the
    // call valid for both this build and newer lucide versions)
    if (window.lucide) {
        window.lucide.createIcons({ icons: window.lucide.icons, nameAttr: 'data-lucide' });
    }
};

UIManager.prototype.showConfetti = function () {
    if (this.confettiContainer.children.length > 0) return;

    var colors = ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff00ff', '#00ffff'];
    var i;
    for (i = 0; i < 30; i++) {
        var confetti = document.createElement('div');
        confetti.className = 'confetti';
        confetti.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
        confetti.style.left = Math.random() * 100 + '%';
        confetti.style.top = Math.random() * 100 + '%';
        confetti.style.animationDuration = (0.5 + Math.random()) + 's';
        confetti.style.animationDelay = Math.random() * 0.2 + 's';
        this.confettiContainer.appendChild(confetti);
    }
};

UIManager.prototype.hideConfetti = function () {
    this.confettiContainer.innerHTML = '';
};
