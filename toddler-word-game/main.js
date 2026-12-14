// ES5-compatible (Safari 10.1 floor): var/function only.
document.addEventListener('DOMContentLoaded', function () {
    var game = new Game();
    var ui = new UIManager(game);

    // Logic to handle API key (guarded: localStorage access can throw
    // in Safari private mode / locked-down WebViews)
    var apiKey = null;
    try {
        apiKey = window.localStorage ? window.localStorage.getItem('GEMINI_API_KEY') : null;
    } catch (err) {
        apiKey = null;
    }
    if (!apiKey && window.URLSearchParams) {
        apiKey = new URLSearchParams(window.location.search).get('apikey');
    }
    if (apiKey) {
        game.geminiApiKey = apiKey;
    } else {
        console.info("To use AI hints/stories, set your Gemini API key in localStorage ('GEMINI_API_KEY') or via URL param '?apikey=...'.");
    }

    game.init();
});
