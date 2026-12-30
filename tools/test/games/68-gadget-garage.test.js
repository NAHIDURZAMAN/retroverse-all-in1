// Tests for 68 · Gadget Garage (run with: npm test -- 68-gadget-garage)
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
    game.silent = true;   // no sounds or particles while the robots play

    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const blank = () => loadDesign(Array(ROWS).fill('......'));
    // ---------- Workshop ----------
    startLevel(0); blank();
    ok(S.mode === 'build' && problem() !== '' && !go(), 'an empty grid will not start');
    placeAt(2, 2); ok(S.grid[2][2] === 'D' && stockOf('D') === 0 && S.sel !== 'D', 'the driver is placed and the next part is chosen');
    ok(problem().startsWith('Bolt'), 'a driver alone will not start');
    S.sel = 'm'; placeAt(0, 0); ok(problem().startsWith('Loose') && !go(), 'loose parts will not start');
    placeAt(0, 0); ok(S.grid[0][0] === '.' && stockOf('m') === 2, 'tapping a part takes it off again');
    placeAt(2, 3); ok(problem() === '' && partsUsed() === 1, 'touching parts can start');
    S.sel = 'm'; placeAt(1, 3); placeAt(3, 3); ok(stockOf('m') === 0 && S.grid[3][3] !== 'm', 'the stock runs out');
    blank(); press('1'); press(' '); ok(S.grid[S.row][S.col] === 'D', 'keys choose and place a part');
    press('ArrowRight'); press('2'); press('Enter'); ok(partsUsed() === 1, 'arrows move the cursor');
    press('x'); ok(partsUsed() === 0, 'X removes');
    blank(); S.sel = 'D'; onPointer('down', PAD.x + 2.5 * PAD.size, PAD.y + 2.5 * PAD.size, 'touch'); ok(S.grid[2][2] === 'D', 'a tap places a part');
    onPointer('down', trayX(1) + 10, TRAY.y + 10, 'mouse'); ok(S.sel === S.types[1], 'a tap on the tray chooses');
    press('h'); ok(problem() === '', 'the hint is a working build');
    startLevel(0); ok(S.grid[2][2] === 'D', 'the build is kept for a retry');
    onPointer('down', GO.x + 9, GO.y + 9, 'mouse'); ok(S.mode === 'drive' && S.car.parts.length === 5, 'GO starts the machine');
    press('e'); ok(S.mode === 'build' && !S.car, 'E goes back to the workshop');

    // ---------- Physics ----------
    startLevel(0); loadDesign(LEVELS[0].hint); go(); run(1); ok(Math.abs(S.car.vx) < 5 && S.car.grounded > 0, 'the machine rests on the road');
    const x0 = S.car.x; keys.right = true; run(1.5); keys.right = false; ok(S.car.x > x0 + 150, 'motor wheels drive it');
    startLevel(0); loadDesign(['......', '......', '.bDb..', '.w.w..']); go(); keys.right = true; const w0 = S.car.x; run(1.5); keys.right = false; ok(Math.abs(S.car.x - w0) < 20, 'plain wheels have no motor');
    startLevel(5); loadDesign(LEVELS[5].hint); go(); const y0 = S.car.y; run(1.5); ok(S.car.y < y0 - 40, 'balloons lift');
    const n = S.car.parts.length; press('ArrowDown'); ok(S.car.parts.length === n - 1, 'down pops a balloon');
    startLevel(3); loadDesign(LEVELS[3].hint); go(); keys.fire = true; run(1); ok(S.fuel === 0 && S.car.vx > 200, 'rockets push and burn out'); keys.fire = false;
    startLevel(3); loadDesign(['......', '......', '.bDb..', '.w.w..']); go(); S.car.x = 850; run(3); ok(game.result && !game.result.won, 'falling into the ditch loses');

    // ---------- Robot: builds the hint machine, holds right, keeps it level and fires at the given place ----------
    const FIRE = { 4: [660, 910], 8: [620, 1e4] };
    for (let l = 0; l < 10; l++) {
      random = makeRandom(1); startLevel(l); loadDesign(LEVELS[l].hint); const started = go(); let i = 0;
      while (game.state === 'playing' && i++ < 120 * 40) {
        const lean = S.car.a > 0.25 && !S.car.grounded;
        keys.right = !lean; keys.left = lean;
        const f = FIRE[l + 1]; keys.fire = !!f && S.car.x >= f[0] && S.car.x < f[1];
        updateGame(STEP);
      }
      releaseControls();
      const r = game.result || { stars: 0 };
      ok(started && r.stars === 3, `level ${l + 1}: the hint build earns ${r.stars} stars in ${S.time.toFixed(1)} s with ${partsUsed()} parts`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
