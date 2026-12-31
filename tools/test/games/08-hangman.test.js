(async function () {
  const waitFor = async (cond, ms = 4000) => { for (let t = 0; t < ms; t += 25) { if (cond()) return true; await sleep(25); } return cond(); };
  const solve = word => { for (const l of new Set(word.replace(/ /g, ''))) guessLetter(l); };
  const key = l => keyboardEl.querySelector('[data-letter="' + l + '"]');
  const saved = () => JSON.parse(localStorage.getItem('retroverse:hangman'));
  try {
    localStorage.clear();
    state.progress = { unlocked: 1, levels: {} };
    TIMING.wordWon = 60; TIMING.wordLost = 60;

    // --- Start-up and word lists ---
    ok(state.phase === 'menu' && !menuOverlay.hidden, 'starts on the menu');
    ok(LEVELS.length >= 10 && keyboardEl.querySelectorAll('.key').length === 26, '10+ levels and a 26-key keyboard');
    const problems = validateWordLists();
    ok(problems.length === 0, 'word lists: only A–Z and spaces, no duplicates, 15+ words each ' + problems.join(', '));
    ok(Object.values(WORD_LISTS).every(list => list.every(w => /^[A-Z]+( [A-Z]+)*$/.test(w))), 'every word matches /^[A-Z]+( [A-Z]+)*$/');
    let bagOk = true;
    for (let i = 0; i < LEVELS.length; i++) {
      const eligible = wordsForLevel(i);
      const three = pickWords(i, 3);
      if (new Set(three).size !== 3 || !three.every(w => eligible.includes(w))) bagOk = false;
      delete wordBags[i];
      const drawn = []; for (let k = 0; k < eligible.length; k++) drawn.push(pickWords(i, 1)[0]);
      if (new Set(drawn).size !== eligible.length) bagOk = false;
    }
    ok(bagOk, 'word bag: 3 different words per level, every word once before any repeat');
    ok(wordsForLevel(0).every(w => w.length <= 6), 'level 1 only uses short words');

    // --- Menu and level select ---
    press('Enter', document.body);
    ok(state.phase === 'levels' && !levelsOverlay.hidden, 'Enter on the menu opens the level select');
    const cards = document.querySelectorAll('.level-card');
    ok(cards.length === 50 && document.querySelectorAll('.level-card.locked').length === 49 && !cards[0].disabled && cards[1].disabled,
      'only level 1 is open, 49 levels look locked');
    ok([...document.querySelectorAll('.level-grid .tier')].map(h => h.textContent).join() === 'Beginner,Easy,Normal,Advanced,Expert,Master,Challenge,Ultimate', '8 tier headings on the level screen');
    ok(startLevel(1) === false && state.phase === 'levels', 'a locked level cannot be started');
    clickEl(cards[0]);
    ok(state.phase === 'playing' && state.levelIndex === 0 && state.words.length === 3 && levelsOverlay.hidden, 'clicking level 1 starts it with 3 words');

    // --- Guessing ---
    startLevel(0, ['banana', 'apple', 'lemon']);
    ok(state.word === 'BANANA' && shownWord() === '______' && state.balloonsLeft === 8 && state.hintsLeft === 2, 'forced words are upper-cased; 8 balloons, 2 hints');
    ok(guessLetter('a') === 'correct' && shownWord() === '_A_A_A' && state.score === 30, 'lower-case guess counts; all 3 A\'s revealed, +30');
    ok(wordEl.querySelectorAll('.slot.revealed').length === 3 && key('A').classList.contains('right') && key('A').disabled, 'letters written on the board, key A green and disabled');
    ok(guessLetter('A') === 'repeat' && state.score === 30 && state.wrong === 0 && state.balloonsLeft === 8, 'repeating a letter changes nothing');
    const ignored = ['1', '!', 'é', '', 'AB', ' ', 'ß'].map(guessLetter);
    ok(ignored.every(r => r === 'ignored') && state.guessed.size === 1, 'digits, symbols, accents and multi-character input are ignored');
    ok(guessLetter('z') === 'wrong' && state.balloonsLeft === 7 && state.wrong === 1 && state.wrongTotal === 1, 'wrong guess pops a balloon');
    ok(scene.balloons.filter(b => b.popped).length === 1 && key('Z').classList.contains('wrong'), 'one balloon drawn popped, key Z marked wrong');
    press('n', document.body);
    ok(state.guessed.has('N') && shownWord() === '_ANANA' && state.score === 50, 'physical keyboard: N guessed');
    press('Shift', document.body); press('Tab', document.body); press('F5', document.body);
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', ctrlKey: true, bubbles: true }));
    ok(!state.guessed.has('B') && state.guessed.size === 3, 'Shift, Tab, F5 and Ctrl+B are not guesses');
    clickEl(key('B'));
    ok(state.phase === 'between' && state.score === 60 + 50 + 7 * 20 && !document.getElementById('banner').hidden, 'on-screen key solves the word: +50 and +20 per balloon, banner shown');
    ok(guessLetter('Q') === 'ignored', 'no guessing between words');
    await waitFor(() => state.phase === 'playing');
    ok(state.wordIndex === 1 && state.word === 'APPLE' && state.balloonsLeft === 8 && state.guessed.size === 0 && !key('Z').disabled,
      'next word starts with fresh balloons and a fresh keyboard');
    ok(document.getElementById('hud-word').textContent === '2/3' && document.getElementById('hud-score').textContent === '250', 'HUD shows word 2/3 and the score');

    // --- Hints ---
    const before = state.score;
    const hinted = useHint();
    ok(typeof hinted === 'string' && 'APLE'.includes(hinted) && state.guessed.has(hinted) && state.score === before - HINT_COST && state.hintsLeft === 1,
      'hint reveals a hidden letter for −30 (' + hinted + ')');
    ok(wordEl.querySelectorAll('.slot.hinted').length === [...state.word].filter(c => c === hinted).length, 'every copy of the hinted letter is shown in blue');
    press('1', document.body);
    ok(state.hintsLeft === 0 && state.hintsUsed === 2 && document.getElementById('hint-btn').disabled, 'key 1 uses a hint; button disabled when none are left');
    ok(useHint() === false && state.hintsUsed === 2, 'no more hints for this word');
    solve('APPLE');
    await waitFor(() => state.phase === 'playing' && state.wordIndex === 2);
    ok(state.word === 'LEMON' && state.hintsLeft === 2, 'hints refill for the next word');
    solve('LEMON');
    await waitFor(() => state.phase === 'result');

    // --- Level complete ---
    ok(!resultOverlay.hidden && document.getElementById('result-title').textContent === 'Perfect!', 'level complete: result screen, 1 wrong guess = Perfect!');
    ok(document.querySelectorAll('#result-stars .star.on').length === 3 && !document.getElementById('new-best').hidden && !document.getElementById('next-btn').hidden,
      '3 stars, New best!, Next Level button');
    const s1 = saved();
    ok(s1 && s1.version === 1 && s1.unlocked === 2 && s1.levels['1'].stars === 3 && s1.levels['1'].best === state.score && typeof s1.soundOn === 'boolean',
      'progress saved as { version: 1, unlocked: 2, levels: { "1": { stars, best } }, soundOn }');
    ok(starsFor(0) === 3 && starsFor(2) === 3 && starsFor(3) === 2 && starsFor(6) === 2 && starsFor(7) === 1 && starsFor(30) === 1, 'star rules: 0–2 wrong = 3, 3–6 = 2, more = 1');
    clickEl(document.getElementById('next-btn'));
    ok(state.phase === 'playing' && state.levelIndex === 1 && state.balloonsLeft === 8, 'Next Level starts level 2');

    // --- Losing ---
    startLevel(0, ['FIG', 'KIWI', 'LIME']);
    'BCDHJKLM'.split('').forEach(l => guessLetter(l));
    ok(state.phase === 'falling' && state.balloonsLeft === 0 && scene.mode === 'fall', 'last balloon pops: Pip parachutes down');
    ok(wordEl.querySelectorAll('.slot.missed').length === 3 && guessLetter('F') === 'ignored', 'missed letters shown in red, no more guesses');
    await waitFor(() => state.phase === 'result');
    ok(document.getElementById('result-title').textContent === 'Grounded!' && document.getElementById('next-btn').hidden &&
      document.querySelectorAll('#result-stars .star.on').length === 0 && document.getElementById('result-text').textContent.includes('FIG'),
      'failed: Grounded!, no stars, no Next Level, shows the word');
    ok(saved().levels['1'].stars === 3 && saved().levels['1'].best === s1.levels['1'].best, 'a failed try never lowers saved stars or best score');
    press('r', document.body);
    ok(state.phase === 'playing' && state.levelIndex === 0 && state.wrongTotal === 0, 'R on the result screen retries');

    // --- A worse win keeps the old record ---
    startLevel(0, ['FIG', 'KIWI', 'LIME']);
    'BCDHJ'.split('').forEach(l => guessLetter(l));
    ['FIG', 'KIWI', 'LIME'].forEach((w, i) => {});
    solve('FIG'); await waitFor(() => state.wordIndex === 1 && state.phase === 'playing');
    'BCDHJ'.split('').forEach(l => guessLetter(l)); solve('KIWI'); await waitFor(() => state.wordIndex === 2 && state.phase === 'playing');
    solve('LIME'); await waitFor(() => state.phase === 'result');
    ok(document.querySelectorAll('#result-stars .star.on').length === 1 && document.getElementById('new-best').hidden && saved().levels['1'].stars === 3,
      '10 wrong = 1 star; saved record stays 3 stars, no New best');

    // --- Spaces ---
    startLevel(0, ['TABLE TENNIS', 'MISHTI DOI', 'NEW ZEALAND']);
    ok(shownWord() === '_____ ______' && wordEl.querySelectorAll('.word-part').length === 2, 'spaces are shown from the start, words never split');
    solve('TABLE TENNIS');
    ok(state.phase === 'between', 'a two-word answer is solved by letters only');

    // --- Pause ---
    startLevel(0, ['MANGO', 'PEACH', 'GRAPE']);
    press(' ', document.body);
    ok(state.phase === 'paused' && !pauseOverlay.hidden, 'Space pauses');
    ok(guessLetter('M') === 'ignored' && !state.guessed.has('M'), 'no guessing while paused');
    press(' ', document.body);
    ok(state.phase === 'playing' && pauseOverlay.hidden, 'Space resumes');
    document.getElementById('pause-btn').focus();
    press(' ', document.getElementById('pause-btn'));
    ok(state.phase === 'playing', 'Space on a focused button presses the button, it does not pause');
    document.getElementById('pause-btn').blur();
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    delete document.hidden;
    ok(state.phase === 'paused', 'hiding the tab pauses the game');
    press('l', document.body);
    ok(state.phase === 'levels' && !levelsOverlay.hidden, 'L while paused opens the level select');
    ok(!document.querySelectorAll('.level-card')[1].disabled && document.querySelectorAll('.level-card')[2].disabled &&
      document.querySelectorAll('.level-card')[0].querySelectorAll('.star.on').length === 3, 'level 2 now open, level 3 locked, level 1 shows 3 stars');

    // --- Level 10 is unchanged and leads on to 11 ---
    state.progress.unlocked = 10;
    startLevel(9, ['JAZZ', 'QUIZ', 'JINX']);
    ok(state.balloonsLeft === 5 && state.hintsLeft === 1, 'level 10: 5 balloons, 1 hint');
    for (const w of ['JAZZ', 'QUIZ', 'JINX']) { solve(w); await waitFor(() => state.phase !== 'between'); }
    await waitFor(() => state.phase === 'result');
    ok(!document.getElementById('next-btn').hidden && state.progress.unlocked === 11, 'clearing level 10 opens level 11');
    state.progress.unlocked = 50;
    startLevel(49, ['CRYPT', 'GLYPH', 'JAZZ', 'QUIZ', 'JINX']);
    for (let i = 0; i < 5; i++) { solve(state.word); await waitFor(() => state.phase !== 'between'); }
    await waitFor(() => state.phase === 'result');
    ok(document.getElementById('next-btn').hidden && document.getElementById('result-text').textContent.includes('every level') && state.progress.unlocked === 50,
      'clearing level 50: no Next button, "cleared every level", unlock stays at 50');

    // --- Menu, sound, saving and loading ---
    press('Escape', document.body);
    ok(state.phase === 'menu' && !menuOverlay.hidden && Number(document.getElementById('total-stars').textContent) === totalStars() && totalStars() >= 6,
      'Esc opens the menu, which shows the total stars');
    ok(!document.getElementById('continue-btn').hidden && document.getElementById('continue-btn').textContent === 'Continue: Level 50', 'Continue button shows the highest open level');
    const sound = state.soundOn;
    press('0', document.body);
    ok(state.soundOn === !sound && document.getElementById('sound-btn').textContent.includes(state.soundOn ? 'On' : 'Off') && saved().soundOn === state.soundOn, '0 toggles sound and saves it');
    press('0', document.body);

    localStorage.setItem('retroverse:hangman', JSON.stringify({ version: 1, unlocked: 99, levels: { 1: { stars: 7, best: 120 }, 2: { stars: 2, best: 80 }, 77: { stars: 3, best: 1 }, x: 5 }, soundOn: false }));
    state.progress = { unlocked: 1, levels: {} }; state.soundOn = true;
    loadProgress();
    ok(state.progress.unlocked === 50 && state.progress.levels['1'].stars === 3 && state.progress.levels['2'].best === 80 && !state.progress.levels['77'] && !state.progress.levels.x && state.soundOn === false,
      'loading clamps bad values and skips unknown levels');
    localStorage.setItem('retroverse:hangman', '{not json');
    state.progress = { unlocked: 1, levels: {} };
    let threw = false; try { loadProgress(); } catch (e) { threw = true; }
    ok(!threw && state.progress.unlocked === 1, 'broken saved data does not crash the game');
    state.soundOn = true; saveProgress();


    // --- A robot proves every level can be won ---
    // It sees what a player sees (category, blanks, jumbled letters, keys) and
    // guesses the most likely letter among the words that still fit.
    const fits = (word, level) => {
      if (word.length !== state.word.length) return false;
      if (level.spell) {
        const sorted = w => w.split(' ').map(p => p.split('').sort().join('')).join(' ');
        if (sorted(word) !== sorted(state.word)) return false;
      }
      for (let i = 0; i < word.length; i++) {
        if (state.revealed[i] ? word[i] !== state.word[i] : word[i] === ' ' || state.guessed.has(word[i])) return false;
      }
      return true;
    };
    const robotWord = () => {
      const level = LEVELS[state.levelIndex];
      const index = state.wordIndex;
      const missed = new Set();
      let notNext = new Set();     // letters that were not the next one (spelling levels)
      for (let turn = 0; turn < 60 && state.phase === 'playing' && state.wordIndex === index; turn++) {
        const candidates = wordsForLevel(state.levelIndex)
          .filter(w => fits(w, level) && ![...missed].some(l => w.includes(l)) &&
            !(level.spell && notNext.has(w[state.revealed.indexOf(false)])));
        const score = {};
        candidates.forEach(w => {
          const open = level.spell ? [w[state.revealed.indexOf(false)]] : [...new Set([...w].filter((c, i) => !state.revealed[i]))];
          open.filter(l => !vowelBlocked(l)).forEach(l => { score[l] = (score[l] || 0) + (VOWELS.includes(l) && level.vowels ? 0.5 : 1); });
        });
        const letter = Object.keys(score).sort((a, b) => score[b] - score[a] || (a < b ? -1 : 1))[0];
        if (!letter) return false;
        // Like a player, spend a hint when the balloons run low
        if (state.balloonsLeft <= 3 && state.hintsLeft > 0 && useHint()) { notNext = new Set(); continue; }
        if (guessLetter(letter) !== 'wrong') notNext = new Set();
        else if (!state.word.includes(letter)) missed.add(letter);
        else notNext.add(letter);
      }
      return state.phase === 'between';
    };
    const realRandom = Math.random;
    let seed = 7;
    Math.random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    state.soundOn = false;
    state.progress.unlocked = 50;
    TIMING.wordWon = 1e7; TIMING.wordLost = 1e7;   // the robot moves on by itself
    const stuck = [];
    let played = 0;
    for (let n = 0; n < LEVELS.length; n++) {
      const level = LEVELS[n];
      // First try every word on its own, counting how much it costs
      const cost = wordsForLevel(n).map(word => {
        startLevel(n, [word]);
        const solved = robotWord();
        played++;
        if (!solved) stuck.push((n + 1) + ':' + word + ' (' + state.lossReason + ')');
        return { word, pops: level.balloons - state.balloonsLeft };
      });
      // Then a whole level made of the most expensive words
      const worst = cost.sort((a, b) => b.pops - a.pops).slice(0, wordCount(n)).map(c => c.word);
      startLevel(n, worst);
      let cleared = 0;
      for (let k = 0; k < worst.length; k++) {
        if (!robotWord()) break;
        cleared++;
        if (k < worst.length - 1) { clearTimeout(pendingTimer); state.wordIndex++; startWord(); }
      }
      if (cleared !== worst.length) stuck.push((n + 1) + ': hardest set, stopped at ' + state.word + ' (' + state.lossReason + ')');
      else { clearTimeout(pendingTimer); levelComplete(); if (!state.progress.levels[n + 1]) stuck.push((n + 1) + ': not saved'); }
    }
    Math.random = realRandom;
    ok(!stuck.length, 'a letter-counting robot wins all 50 levels, every word and the hardest set (' + played + ' words) ' + stuck.slice(0, 12).join(' | '));

    // --- Each new rule ---
    TIMING.wordWon = 60; TIMING.wordLost = 60;
    const start = (n, words) => startLevel(n - 1, words);
    start(13, ['MANGO', 'LEMON', 'PEACH']);
    ok(guessLetter('A') === 'wrong' && shownWord() === '_____' && !key('A').disabled && guessLetter('M') === 'correct' && guessLetter('A') === 'correct',
      'spell: only the next letter counts, and it can be used when its turn comes');
    ok(document.getElementById('rules-line').textContent.includes('AGMNO'), 'spell: the jumbled letters are shown');
    start(15, ['BANANA', 'PANDA', 'CAMEL']);
    guessLetter('A');
    ok(shownWord() === '_A____' && !key('A').disabled && key('A').classList.contains('right'), 'one copy: only the first A is written and the key stays');
    guessLetter('A'); guessLetter('A');
    ok(shownWord() === '_A_A_A' && key('A').disabled, 'one copy: the key closes after the last A');
    start(16, wordsForLevel(15).slice(0, 5));
    guessLetter([...ALPHABET].find(l => !state.word.includes(l)));
    solve(state.word);
    await waitFor(() => state.phase === 'playing');
    ok(state.wordIndex === 1 && state.balloonsLeft === 8 && document.getElementById('hud-word').textContent === '2/5', 'marathon: balloons carry over to the next word');
    start(17, ['STORM', 'FLOOD', 'HUMID']);
    const places = () => [...ALPHABET].map(l => key(l).style.order).join();
    const firstPlaces = places(); guessLetter('S');
    ok(places() !== firstPlaces, 'wandering keys move after a guess');
    start(18, ['KNEE', 'CHIN', 'SKIN']);
    guessLetter('A'); guessLetter('O');
    ok(guessLetter('E') === 'blocked' && key('E').disabled, 'two vowels: a third vowel cannot be guessed');
    start(20, ['SPARROW', 'PIGEON', 'EAGLE']);
    ['S', 'P', 'A', 'R'].forEach(guessLetter);
    ok(state.balloonsLeft === 6 && state.wrong === 0, 'crow: pecks a balloon on the 4th guess');
    start(21, ['TRAIN', 'TRUCK', 'FERRY']);
    tickTimer(10);
    ok(document.getElementById('rules-line').textContent.includes('35 s'), 'timer: counts down on the board');
    press(' ', document.body); tickTimer(100);
    ok(state.phase === 'paused' && state.timeLeft === 35, 'timer: stops while paused');
    press(' ', document.body); tickTimer(36);
    ok(state.phase === 'falling' && state.lossReason === 'time', 'timer: running out loses the word');
    start(23, ['GUITAR', 'FLUTE', 'DRUM']);
    state.jinx = ['Z']; guessLetter('Z');
    ok(state.balloonsLeft === 5 && state.wrong === 1, 'jinx: a missed jinx letter pops two balloons');
    start(24, ['EGYPT', 'JAPAN', 'NEPAL']);
    guessLetter('Q');
    ok(state.revealed.filter(Boolean).length >= 1, 'parrot: writes a letter after your miss');
    ['Z', 'X', 'V', 'W'].forEach(guessLetter);
    ok(state.phase === 'falling' && state.lossReason === 'parrot', 'parrot: finishing the word beats you');
    start(25, ['PURPLE', 'SILVER', 'CIRCLE']);
    ok(wordEl.classList.contains('fading'), 'vanishing chalk: letters fade');
    start(26, ['BAKER', 'PILOT', 'NURSE']);
    guessLetter('Z');
    ok(!key('Z').disabled && !key('Z').classList.contains('wrong') && guessLetter('Z') === 'wrong', 'forgetful board: a miss is not marked and can cost again');
    start(12, ['CLOCK', 'ECHO', 'COMB']);
    ok(document.getElementById('rules-line').textContent.includes('hands') && wordsForLevel(11).every(w => CLUES[w]), 'riddles: every riddle word has a clue on the board');
    state.soundOn = true;

    // --- Old saves from the 10-level version ---
    const old = {}; for (let i = 1; i <= 10; i++) old[i] = { stars: 2, best: 500 };
    localStorage.setItem('retroverse:hangman', JSON.stringify({ version: 1, unlocked: 10, levels: old }));
    state.progress = { unlocked: 1, levels: {} };
    loadProgress();
    ok(state.progress.unlocked === 11 && state.progress.levels['10'].best === 500, 'a finished 10-level save keeps its stars and opens level 11');

    // --- Phone layout ---
    state.progress.unlocked = 50;
    openLevels();
    ok(levelsOverlay.scrollWidth <= levelsOverlay.clientWidth && [...document.querySelectorAll('.level-card')].every(c => c.offsetHeight >= 44 && c.offsetWidth >= 44 && c.scrollWidth <= c.clientWidth), 'level screen: 50 tiles, no sideways overflow');
    const wide = LEVELS.filter((l, i) => {
      const longest = wordsForLevel(i).sort((a, b) => b.length - a.length)[0];
      startLevel(i, [longest]);
      return wordEl.scrollWidth > wordEl.clientWidth + 2 || document.documentElement.scrollWidth > innerWidth;
    }).map(l => l.name);
    ok(!wide.length, 'the longest word of every level fits ' + wide.join());

    // --- Layout ---
    startLevel(0, ['PHOTOSYNTHESIS', 'APPLE', 'LEMON']);
    const slot = parseInt(wordEl.style.getPropertyValue('--slot'), 10);
    ok(slot >= 14 && slot <= 44 && wordEl.scrollWidth <= wordEl.clientWidth + 2, 'long words shrink to fit the board (slot ' + slot + 'px)');
    ok(canvas.width > 0 && canvas.height > 0, 'scene canvas sized');
    press('Escape', document.body);
  } catch (e) { ok(false, 'EXCEPTION ' + e.stack); }
  finish();
})();
