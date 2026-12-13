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
    ok(cards.length === 10 && document.querySelectorAll('.level-card.locked').length === 9 && !cards[0].disabled && cards[1].disabled,
      'only level 1 is open, 9 levels look locked');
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

    // --- Last level ---
    state.progress.unlocked = 10;
    startLevel(9, ['JAZZ', 'QUIZ', 'JINX']);
    ok(state.balloonsLeft === 5 && state.hintsLeft === 1, 'level 10: 5 balloons, 1 hint');
    for (const w of ['JAZZ', 'QUIZ', 'JINX']) { solve(w); await waitFor(() => state.phase !== 'between'); }
    await waitFor(() => state.phase === 'result');
    ok(document.getElementById('next-btn').hidden && document.getElementById('result-text').textContent.includes('every level') && state.progress.unlocked === 10,
      'clearing level 10: no Next button, "cleared every level", unlock stays at 10');

    // --- Menu, sound, saving and loading ---
    press('Escape', document.body);
    ok(state.phase === 'menu' && !menuOverlay.hidden && Number(document.getElementById('total-stars').textContent) === totalStars() && totalStars() >= 6,
      'Esc opens the menu, which shows the total stars');
    ok(!document.getElementById('continue-btn').hidden && document.getElementById('continue-btn').textContent === 'Continue: Level 10', 'Continue button shows the highest open level');
    const sound = state.soundOn;
    press('0', document.body);
    ok(state.soundOn === !sound && document.getElementById('sound-btn').textContent.includes(state.soundOn ? 'On' : 'Off') && saved().soundOn === state.soundOn, '0 toggles sound and saves it');
    press('0', document.body);

    localStorage.setItem('retroverse:hangman', JSON.stringify({ version: 1, unlocked: 99, levels: { 1: { stars: 7, best: 120 }, 2: { stars: 2, best: 80 }, 44: { stars: 3, best: 1 }, x: 5 }, soundOn: false }));
    state.progress = { unlocked: 1, levels: {} }; state.soundOn = true;
    loadProgress();
    ok(state.progress.unlocked === 10 && state.progress.levels['1'].stars === 3 && state.progress.levels['2'].best === 80 && !state.progress.levels['44'] && !state.progress.levels.x && state.soundOn === false,
      'loading clamps bad values and skips unknown levels');
    localStorage.setItem('retroverse:hangman', '{not json');
    state.progress = { unlocked: 1, levels: {} };
    let threw = false; try { loadProgress(); } catch (e) { threw = true; }
    ok(!threw && state.progress.unlocked === 1, 'broken saved data does not crash the game');
    state.soundOn = true; saveProgress();

    // --- Layout ---
    startLevel(0, ['PHOTOSYNTHESIS', 'APPLE', 'LEMON']);
    const slot = parseInt(wordEl.style.getPropertyValue('--slot'), 10);
    ok(slot >= 14 && slot <= 44 && wordEl.scrollWidth <= wordEl.clientWidth + 2, 'long words shrink to fit the board (slot ' + slot + 'px)');
    ok(canvas.width > 0 && canvas.height > 0, 'scene canvas sized');
    press('Escape', document.body);
  } catch (e) { ok(false, 'EXCEPTION ' + e.stack); }
  finish();
})();
