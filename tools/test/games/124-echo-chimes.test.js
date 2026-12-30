// Tests for 124 · Echo Chimes (run with: npm test -- 124-echo-chimes)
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
    press('Escape'); ok(game.state === 'paused', 'Esc pauses'); press('p'); ok(game.state === 'playing', 'P resumes'); press('p'); ok(game.state === 'paused', 'P pauses'); press('p');
    clickEl($('pause-btn')); ok(game.state === 'paused', 'the pause button pauses'); press('Escape'); ok(game.state === 'levels', 'Esc again goes back to the levels');
    showMenu(); const wasOn = sound.on; press('m'); ok(sound.on === !wasOn, 'M switches the sound in the menus'); press('m');
    startLevel(0); press('m'); ok(sound.on === !wasOn, 'M switches the sound while playing'); press('m');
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

    // ---------- Tunes and answering ----------
    const step = (until) => { for (let i = 0; i < 6000 && !until() && game.state === 'playing'; i++) updateGame(STEP); return until(); };
    const myTurn = () => step(() => S.phase === 'echo');
    const slotOf = (id) => S.order.indexOf(id);
    const right = () => press(String(slotOf(expected()) + 1));
    const wrong = () => press(String(slotOf((expected() + 1) % S.n) + 1));
    startLevel(0);
    ok(S.n === 4 && S.seq.length === 2 && S.hearts === 3, 'level 1 starts with 4 chimes, a 2 note tune and 3 hearts');
    press('1'); ok(S.pos === 0 && S.mistakes === 0, 'taps are ignored before your turn');
    ok(step(() => S.next === 1) && S.chimes[S.seq[0]].glow > 0.9, 'the tune is played chime by chime');
    ok(myTurn() && S.next === S.seq.length, 'then it is your turn');
    wrong(); ok(S.mistakes === 1 && S.hearts === 2 && S.phase === 'oops', 'a wrong chime costs a heart');
    const tune = S.seq.join(); ok(myTurn() && S.seq.join() === tune && S.pos === 0, 'the same tune is played again');
    press('h'); ok(S.replays === 1 && S.phase === 'listen', 'H plays the tune again');
    myTurn(); right(); right(); ok(S.round === 1 && S.seq.length === 3, 'each round adds one note');
    myTurn(); tap(slotX(slotOf(expected())), 300); ok(S.pos === 1, 'tapping a chime rings it');
    tap(HEAR_BUTTON.x + 20, HEAR_BUTTON.y + 20); ok(S.phase === 'listen' && S.replays === 2, 'the Hear again button works');
    myTurn(); S.cursor = slotOf(expected()); press('Enter'); ok(S.pos === 1, 'arrows and Enter also ring');
    startLevel(0); for (let i = 0; i < 3; i++) { myTurn(); wrong(); }
    ok(game.result && !game.result.won, 'three mistakes end the level');
    startLevel(3); myTurn(); ok(expected() === S.seq[S.seq.length - 1], 'level 4 is answered backwards');
    startLevel(5); myTurn(); ok(S.order.join() !== [...Array(S.n).keys()].join(), 'level 6 moves the chimes');
    press('h'); ok(S.order.join() === [...Array(S.n).keys()].join(), 'they go home while the tune plays');
    startLevel(0); myTurn(); wrong(); while (game.state === 'playing') { myTurn(); if (S.phase === 'echo') right(); }
    ok(game.result.stars === 2, 'one mistake gives 2 stars');

    // ---------- Every level can be won ----------
    for (let l = 0; l < 10; l++) {
      startLevel(l);
      let longest = 0;
      while (game.state === 'playing' && myTurn()) { longest = S.seq.length; while (game.state === 'playing' && S.phase === 'echo') right(); }
      ok(game.result && game.result.stars === 3 && longest === LEVELS[l].start + LEVELS[l].rounds - 1, `level ${l + 1} can be won with 3 stars (longest tune ${longest})`);
      drawFrame(1);
    }
    showMenu(); clickEl($('extra-btn'));
    for (let r = 0; r < 12; r++) { myTurn(); while (S.phase === 'echo') right(); }
    ok(game.state === 'playing' && S.seq.length === 14, 'Endless Evening keeps growing');
    for (let i = 0; i < 3; i++) { myTurn(); wrong(); }
    ok(game.result && progress.extraBest > 0 && progress.extraBest === game.result.score, 'the endless best score is saved');
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
