// Tests for 120 · Letter Loom (run with: npm test -- 120-letter-loom)
(async function () {
  try {
    // ---------- Screens, saving and pausing (every game has the same shell) ----------
    localStorage.clear(); loadProgress(); random = makeRandom(1); TIMING.ending = 0.05;
    showMenu();
    ok(game.state === 'menu' && $('total-stars').textContent === '0 / 30 ★', 'starts on the menu with 0 / 30 stars');
    ok(LEVELS.length === 10 && new Set(LEVELS.map(l => l.name)).size === 10 && LEVELS.every(l => l.text && starRules(l).length === 3), '10 levels with their own name, text and three star rules');
    clickEl($('levels-btn'));
    ok(document.querySelectorAll('.level-tile').length === 10 && document.querySelectorAll('.level-tile:disabled').length === 9, 'only level 1 is open at first');
    clickEl(document.querySelector('.level-tile'));
    ok(game.state === 'intro' && $('intro-title').textContent === LEVELS[0].name, 'a level tile opens its intro');
    clickEl($('intro-start'));
    ok(game.state === 'playing' && !document.querySelector('.screen.active'), 'Start begins the level');
    press('Escape'); ok(game.state === 'paused', 'Esc pauses'); press('p'); ok(game.state === 'playing', 'P resumes');
    clickEl($('pause-btn')); ok(game.state === 'paused', 'the pause button pauses'); press('Escape'); ok(game.state === 'levels', 'Esc again goes back to the levels');
    showMenu(); const wasOn = sound.on; press('m'); ok(sound.on === !wasOn, 'M switches the sound in the menus'); press('m');
    startLevel(0); press('0'); ok(sound.on === !wasOn, '0 switches the sound while playing'); press('0');
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange')); ok(game.state === 'paused', 'a hidden tab pauses the game'); delete document.hidden;
    startLevel(0); endLevel({ stars: 2, score: 123 });
    ok(game.state === 'ending' && progress.unlocked === 2 && progress.levels[1].stars === 2, 'winning saves the stars and unlocks level 2');
    for (let i = 0; i < 60 && game.state !== 'result'; i++) await sleep(50);
    ok(game.state === 'result' && document.querySelectorAll('#result-stars .on').length === 2 && !$('next-btn').classList.contains('hidden'), 'the result screen shows 2 stars and Next level');
    startLevel(0); endLevel({ stars: 1, score: 50 });
    ok(progress.levels[1].stars === 2 && progress.levels[1].best === 123, 'a worse result never replaces a better one');
    startLevel(1); endLevel({ stars: 0, score: 5 }); ok(progress.unlocked === 2 && !progress.levels[2], 'losing unlocks nothing');
    loadProgress(); ok(progress.unlocked === 2 && progress.levels[1].best === 123, 'progress is loaded again');
    localStorage.setItem(STORAGE_KEY, '{"version":1,"unlocked":"x","levels":{"1":{"stars":99}}}'); loadProgress();
    ok(progress.unlocked === 1 && progress.levels[1].stars === 3, 'odd values in a save are repaired');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); updateGame(STEP); drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');
    game.silent = true;
    const tap = (x, y) => onPointer('down', x, y, 'touch');
    const mid = (b) => tap(b.x + b.w / 2, b.y + b.h / 2);

    // ---------- Words and spools ----------
    ok(WORDS.every(w => /^[a-z]{3,7}$/.test(w)), 'the word list is plain lower-case words (' + WORDS.length + ')');
    ok(canSpell('meat', 'TEAM') && !canSpell('teem', 'TEAM') && !canSpell('beat', 'TEAM'), 'each spool is used at most once');
    for (const l of LEVELS) {
      const all = wordsFor(l.letters);
      ok(all.length >= l.more + 2 && l.need < l.more && all.some(w => w.length === l.letters.length), `${l.name}: ${all.length} words can be spelled from ${l.letters}, goals ${l.need}/${l.more}`);
    }
    const type = (w) => { for (const ch of w) press(ch); press('Enter'); };
    startLevel(0); type('tea'); ok(S.found[0] === 'tea' && S.score === 10, 'typing and Enter weaves a word');
    type('tea'); ok(S.found.length === 1 && S.message.includes('already'), 'a word counts once');
    type('tae'); ok(S.found.length === 1 && S.message.includes('not in'), 'unknown words are refused');
    press('a'); press('t'); press('Enter'); ok(S.found.length === 1 && S.message.includes('3 letters'), 'short words are refused');
    press('m'); press('a'); press('Backspace'); ok(currentWord() === 'm', 'M is a letter here and Backspace deletes');
    const before = S.spools.join(''); for (let i = 0; i < 6 && S.spools.join('') === before; i++) press(' '); ok(S.spools.join('') !== before && !S.word.length, 'Space shuffles');
    press('2'); ok(game.state === 'playing' && S.message.includes('more'), 'no tying off before the goal');
    startLevel(1); mid(spoolBox(0)); mid(spoolBox(1)); ok(S.word.length === 2, 'tapping spools spells'); mid(spoolBox(0)); ok(S.word.length === 0, 'tapping a used spool takes it off');
    startLevel(0); for (const ch of 'eat') mid(spoolBox(S.spools.findIndex((c, i) => c === ch.toUpperCase() && !S.word.includes(i)))); mid(BUTTONS[2]); ok(S.found[0] === 'eat', 'the Weave button weaves');
    startLevel(0); press('1'); press('1'); ok(S.hints === 1 && S.hinted && S.message.startsWith('Hint'), 'a hint names a missing word once');
    ok(starsFor(3, true, 0, LEVELS[0]) === 0 && starsFor(4, true, 0, LEVELS[0]) === 1 && starsFor(6, false, 0, LEVELS[0]) === 2 && starsFor(6, true, 1, LEVELS[0]) === 2 && starsFor(6, true, 0, LEVELS[0]) === 3, 'star rules');
    startLevel(0); for (const w of ['tea', 'eat', 'ate', 'mat']) type(w); press('2'); ok(game.result && game.result.stars === 1, 'tying off with the goal gives 1 star');

    // ---------- Every level can be won with 3 stars by typing real words ----------
    for (let l = 0; l < 10; l++) {
      startLevel(l);
      const all = [...S.all].sort((a, b) => a.length - b.length);
      const long = all[all.length - 1];
      type(long);
      for (const w of all) { if (game.state !== 'playing') break; if (w !== long) type(w); }
      ok(game.result && game.result.stars === 3, `level ${l + 1} can be won with 3 stars`);
      drawFrame(1);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
