// Tests for 53 · Tiny Builders (run with: npm test -- 53-tiny-builders)
(async function () {
  try {
    // ---------- Screens, saving and pausing ----------
    localStorage.clear(); loadProgress(); TIMING.ending = 0.05;
    showMenu();
    ok(game.state === 'menu' && $('total-stars').textContent === '0 / 30 ★', 'starts on the menu with 0 / 30 stars');
    ok(LEVELS.length === 10 && new Set(LEVELS.map(l => l.name)).size === 10 && LEVELS.every(l => l.text && starRules(l).length === 3), '10 levels with their own name, text and three star rules');
    ok(LEVELS.every(l => l.map.length === N && l.map.every((row, y) => row.length === N && (y % (N - 1) ? row[0] === '#' && row[N - 1] === '#' : row === '#'.repeat(N)))), 'every yard is 8 × 8 with trees all round');
    clickEl($('levels-btn'));
    ok(document.querySelectorAll('.level-tile:disabled').length === 9, 'only level 1 is open at first');
    clickEl(document.querySelector('.level-tile')); clickEl($('intro-start'));
    ok(game.state === 'playing', 'Start begins the level');
    press('p'); ok(game.state === 'paused', 'P pauses'); press('p'); ok(game.state === 'playing', 'P resumes');
    press('Escape'); press('Escape'); ok(game.state === 'levels', 'Esc twice goes back to the levels');
    const wasOn = sound.on; press('m'); ok(sound.on === !wasOn, 'M switches the sound'); press('m');
    startLevel(0); Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange')); ok(game.state === 'paused', 'a hidden tab pauses the game'); delete document.hidden;
    startLevel(0); endLevel({ stars: 2, score: 123 }); startLevel(0); endLevel({ stars: 1, score: 50 });
    ok(progress.unlocked === 2 && progress.levels[1].stars === 2 && progress.levels[1].best === 123, 'stars are saved and never get worse');
    loadProgress(); ok(progress.levels[1].best === 123 && JSON.parse(localStorage.getItem('retroverse:tiny-builders')).version === 1, 'progress is saved and loaded again');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    game.silent = true;
    const tick = (s) => { for (let i = 0; i < s / STEP && game.state === 'playing'; i++) updateGame(STEP); };

    // ---------- Rules and controls ----------
    startLevel(0);
    const start = S.state.at[0];
    press('ArrowRight'); ok(S.state.at[0] === start + 1 && S.moves === 1, 'arrows drive one square');
    press('u'); ok(S.state.at[0] === start && S.moves === 0, 'U undoes');
    press('ArrowDown'); press('ArrowDown'); ok(S.moves === 1, 'trees block the way');
    startLevel(0); press(' '); ok(S.moves === 0 && !S.state.load[0], 'nothing to do when nothing is near');
    const tapAt = (sq) => { const [x, y] = center(sq); onPointer('down', x, y); tick(4); };
    tapAt(2 * N + 2); ok(S.state.load[0] === 'S', 'tapping the pile drives there and loads');
    tapAt(S.yard.sites[1]); ok(S.state.step === 1 && !S.state.load[0], 'tapping the site drives there and builds');
    startLevel(2); press('Tab'); ok(S.sel === 1, 'Tab switches machine'); press('1'); ok(S.sel === 0, 'number keys pick a machine');
    startLevel(3);
    const dozer = S.yard.kinds.indexOf('Z'), truck = S.yard.kinds.indexOf('T'), before = S.state.rubble.length;
    const through = route(S.yard, S.state, dozer, (at) => S.state.rubble.includes(at));
    select(dozer); through.forEach((d) => move(d));
    ok(S.state.rubble.length === before - 1, 'the dozer clears rubble');
    ok(route(S.yard, S.state, truck, (at) => at === parseLevel(LEVELS[3]).state.rubble[0] + 100) === null, 'no route means null');
    startLevel(4);
    ok(inReach(S.yard, 10, 12, 2) && !inReach(S.yard, 10, 12, 1) && !inReach(S.yard, 10, 19, 2), 'the crane reaches two squares in a straight line');
    startLevel(0); press('h'); ok(S.hint && S.hints === 1, 'H shows a hint');
    onPointer('down', 240, 690); ok(S.moves === 0, 'the Undo button is safe with nothing to undo');
    ok(starsFor(15, LEVELS[0], 0) === 3 && starsFor(15, LEVELS[0], 1) === 2 && starsFor(16, LEVELS[0], 0) === 2 && starsFor(40, LEVELS[0], 0) === 1, 'stars depend on moves and hints');

    // ---------- A robot builds every level ----------
    for (let l = 0; l < 10; l++) {
      startLevel(l); drawFrame(1);
      while (S.state.step < S.yard.plan.length) {
        const moves = solveStep(S.yard, S.state);
        if (!moves) break;
        for (const m of moves) { S.sel = m.m; if (m.dir === 'work') act(); else move(m.dir); }
        drawFrame(2);
      }
      const used = S.moves;
      tick(1.5);
      for (let i = 0; i < 40 && game.state !== 'result'; i++) await sleep(50);
      ok(game.state === 'result' && game.result.stars === 3, `level ${l + 1} can be built with 3 stars (${used} moves, par ${LEVELS[l].par})`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
