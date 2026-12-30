// Tests for 112 · Firefly Switch (run with: npm test -- 112-firefly-switch)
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
    press('p'); ok(game.state === 'paused', 'P pauses');
    const frozen = JSON.stringify(hudValues()); await sleep(120);
    ok(JSON.stringify(hudValues()) === frozen, 'nothing moves while paused');
    press('p'); ok(game.state === 'playing', 'P resumes');
    press('Escape'); ok(game.state === 'paused', 'Esc pauses'); press('Escape'); ok(game.state === 'levels', 'Esc again goes back to the levels');
    const wasOn = sound.on; press('m'); ok(sound.on === !wasOn, 'M switches the sound'); press('m');
    startLevel(0); Object.defineProperty(document, 'hidden', { value: true, configurable: true });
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
    if (EXTRA) { startExtra(); updateGame(STEP); drawFrame(1); ok(game.state === 'playing' && game.extra, EXTRA.name + ' starts'); }
    game.silent = true;

    // ---------- Rules ----------
    const three = makeBoard(LEVELS[0]);
    const flips = i => bitsOf(three.masks[i], 9).join('');
    ok(flips(4) === '010111010' && flips(0) === '110100000', 'a touch flips the jar and its neighbours');
    const moth = makeBoard({ map: ['ooo', 'oxo', 'ooo'] });
    ok(bitsOf(moth.masks[4], 9).join('') === '101010101', 'a moth jar flips its diagonals');
    const round = makeBoard({ map: ['ooo', 'ooo', 'ooo'], wrap: true });
    ok(bitsOf(round.masks[0], 9).join('') === '111100100', 'joined edges wrap around');
    // Check the solver against trying every set of touches
    const brute = (masks, need) => { let best = null; for (let p = 0; p < 1 << masks.length; p++) { let v = 0n, c = 0; masks.forEach((m, i) => { if (p >> i & 1) { v ^= m; c++; } }); if (v === need && (best === null || c < best)) best = c; } return best; };
    let agree = true;
    const r = makeRandom(9), small = makeBoard(LEVELS[2]);
    for (let n = 0; n < 12; n++) { const need = BigInt(Math.floor(r() * 4096)); const s = solve(small.masks, need), b = brute(small.masks, need); if ((s ? s.length : null) !== b) agree = false; }
    ok(agree, 'the solver finds the shortest answer');
    ok(starsFor(4, 4, false) === 3 && starsFor(4, 4, true) === 2 && starsFor(8, 4, false) === 2 && starsFor(30, 4, false) === 1, 'stars depend on touches, and a hint costs the third star');

    // ---------- Controls ----------
    startLevel(1); const before = S.lit.join('');
    const c = jarCentre(4); onPointer('down', c[0], c[1], 'mouse');
    ok(S.moves === 1 && S.lit.join('') !== before, 'tapping a jar flips it');
    press('z'); ok(S.moves === 0 && S.lit.join('') === before, 'Z takes a touch back');
    startLevel(1); press('ArrowRight'); press('ArrowRight'); press('ArrowDown'); press(' '); ok(S.moves === 1, 'arrows and Space touch a jar');
    onPointer('down', 420, 660, 'mouse'); ok(S.hinted && S.hint >= 0, 'the Hint button rings a jar');
    onPointer('down', 200, 660, 'mouse'); ok(S.moves === 0, 'the Undo button works');
    press('r'); ok(S.moves === 0 && !S.hinted && S.lit.join('') === before, 'R restarts the same puzzle');
    startExtra(); ok(game.extra && solve(S.board.masks, needMask()).length === S.par && S.par >= 4, 'the random meadow can be solved');
    startLevel(3); press('ArrowRight'); for (let i = 0; i < 6; i++) press('ArrowDown'); ok(S.board.jars[S.cursor], 'the cursor stays on a jar across gaps');

    // ---------- Every level can be won ----------
    let last = 0, rising = true;
    for (let l = 0; l < LEVELS.length; l++) {
      progress = { unlocked: 10, levels: {}, extraBest: 0 };
      startLevel(l);
      const best = solve(S.board.masks, needMask());
      const exact = best.length === LEVELS[l].par;
      for (const jar of best) { const p = jarCentre(jar); onPointer('down', p[0], p[1], 'mouse'); }
      ok(exact && game.result && game.result.won && game.result.stars === 3, `level ${l + 1} is won in ${best.length} touches for 3 stars`);
      if (LEVELS[l].par + 1 < last) rising = false;
      last = LEVELS[l].par;
    }
    ok(rising, 'the levels get harder');
    // Following only the Hint button also finishes a level
    startLevel(9); for (let i = 0; i < 40 && !S.solved; i++) { press('h'); touchJar(S.hint); }
    ok(S.solved && S.moves === 11 && game.result.stars === 2, 'hints lead to the solution');
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
