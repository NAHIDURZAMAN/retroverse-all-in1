// Tests for 21 · Kite Drift (run with: npm test -- 21-kite-drift)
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

    // ---------- Flying ----------
    ok(hits(0, 0, 5, 3, 0, 10, 10) && !hits(0, 0, 5, 4, 4, 10, 10), 'circle against rectangle, also at the corners');
    startLevel(0); for (let i = 0; i < 100; i++) updateGame(STEP); ok(S.x === 0 && S.y === 330, 'the kite waits for the first tap');
    press(' '); ok(S.started && S.vy === LIFT, 'Space lifts the kite');
    updateGame(STEP); const y1 = S.y; for (let i = 0; i < 60; i++) updateGame(STEP); ok(S.y > y1 - 70 && S.vy > 0, 'then it falls again');
    startLevel(0); onPointer('down', 5, 5); ok(S.started, 'a tap lifts the kite'); startLevel(0); press('ArrowUp'); ok(S.started, 'so does the up arrow');
    startLevel(0); lift(); S.y = 5; S.vy = -400; updateGame(STEP); ok(S.y === KITE_R, "the kite can't leave through the top");
    startLevel(0); lift(); S.y = GROUND; updateGame(STEP); ok(S.patches === 2 && S.vy < 0, 'touching the ground costs a patch and bounces the kite up');
    const p2 = S.patches; S.y = GROUND; updateGame(STEP); ok(S.patches === p2, 'no second tear while the kite blinks');
    startLevel(0); lift(); S.x = S.gates[0].x - KITE_X; S.y = 20; updateGame(STEP); ok(S.patches === 2, 'a banner tears the kite');
    startLevel(4); lift(); const wind = S.winds[0]; S.x = wind.x + 5 - KITE_X; S.y = S.gates[0].y; S.vy = 0; updateGame(STEP); ok(Math.abs(S.vy - (GRAVITY - 420) * STEP) < 1e-6, 'warm air makes the kite lighter');
    ok(starsFor(3, 8, 10) === 3 && starsFor(2, 8, 10) === 2 && starsFor(3, 7, 10) === 2 && starsFor(1, 0, 10) === 1, 'stars: finish, no tears, ribbons');

    // ---------- Robot ----------
    function fly(l, seed) {
      random = makeRandom(seed); if (l === 'extra') startExtra(); else startLevel(l); lift(); let steps = 0;
      while (game.state === 'playing' && steps++ < 120 * 150) {
        const wx = S.x + KITE_X, g = S.gates.find(a => a.x + GATE_W + KITE_R > wx), r = S.ribbons.find(a => !a.taken && a.x > wx);
        // Aim at where the gate WILL be when the kite gets there
        const late = g ? clamp((g.x + GATE_W / 2 - wx) / speedNow(), 0, 2) : 0;
        const gy = g ? g.base + Math.sin((S.time + late) * 1.6 + g.phase) * g.sway : 330;
        let goal = gy + 16; const near = !g || g.x - wx < 95;
        if (r && !near && r.x < g.x) goal = clamp(r.y + 14, gy - 130, gy + 110);
        if (g && g.x - wx < 40) goal = clamp(goal, g.y - g.hole / 2 + 84, g.y + g.hole / 2 - 26);
        if (S.y > goal && S.vy > -20) lift(); updateGame(STEP);
      }
      return { ...game.result, passed: S.passed };
    }
    for (let l = 0; l < 10; l++) { const r = [1, 2, 3, 4, 5].map(s => fly(l, s)); ok(r.filter(a => a.won).length >= 3 && r.some(a => a.stars === 3), `level ${l + 1}: robot stars ${r.map(a => a.stars).join(' ')}`); }
    const e = [1, 2, 3].map(s => fly('extra', s).passed); ok(Math.max(...e) > 25, 'Endless wind: the robot passes ' + e.join(', ') + ' gates');
    startLevel(0); lift(); let n = 0; while (game.state === 'playing' && n++ < 9999) updateGame(STEP); ok(game.state === 'ending' && !game.result.won, 'never tapping again loses the level');
    startExtra(); lift(); S.passed = 7; S.score = 777; S.patches = 1; S.safe = 0; S.y = GROUND; updateGame(STEP); ok(progress.extraBest >= 777, 'Endless wind saves its best score');
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
