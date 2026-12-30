// Tests for 50 · Catapult Castaways (run with: npm test -- 50-catapult-castaways)
(async function () {
  try {
    // ---------- Screens, saving and pausing (every game has the same shell) ----------
    localStorage.clear(); loadProgress(); TIMING.ending = 0.05;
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
    game.silent = true;   // no sounds or particles while the robots play

    // ---------- Physics and rules ----------
    for (let l = 0; l < 10; l++) {
      startLevel(l); const n = S.bodies.length, start = S.bodies.map((b) => [b.x, b.y, b.hp]); S.used = 1;
      for (let i = 0; i < 600; i++) stepWorld(STEP);
      const still = S.bodies.length === n && S.bodies.every((b, i) => b.hp === start[i][2] && Math.hypot(b.x - start[i][0], b.y - start[i][1]) < 5);
      ok(still, `level ${l + 1}: the fort stands still on its own`);
    }
    startLevel(0); press(' '); ok(S.flying && S.used === 1 && S.queue.length === 3, 'Space fires');
    startLevel(0); keys.up = true; updateGame(0.5); keys.up = false; keys.left = true; updateGame(0.5); keys.left = false;
    ok(S.aim.angle > 55 && S.aim.power < 0.6, 'the arrow keys aim');
    startLevel(0); onPointer('down', 200, 300); onPointer('move', 120, 330); ok(S.aim.power > 0.6 && S.aim.angle > 15 && !S.used, 'dragging back aims'); onPointer('up', 120, 330); ok(S.used === 1 && S.flying, 'letting go fires');
    startLevel(0); onPointer('down', 200, 300); onPointer('up', 202, 301); ok(!S.used, 'a tiny drag does not fire');
    startLevel(3); fire(); for (let i = 0; i < 40; i++) updateGame(STEP); special(); ok(S.bodies.filter((b) => b.kind === 'shot').length === 3, 'the triple nut splits');
    startLevel(6); fire(); for (let i = 0; i < 40; i++) updateGame(STEP); special(); ok(!S.bodies.some((b) => b.kind === 'shot' && !b.gone), 'the puffer bursts');
    startLevel(0); S.queue = ['c']; S.aim = { angle: 80, power: 0.2 }; fire();
    for (let i = 0; i < 2000 && game.state === 'playing'; i++) updateGame(STEP);
    ok(game.result && !game.result.won, 'running out of shots loses');
    ok(starsFor(1, 1) === 3 && starsFor(2, 1) === 2 && starsFor(3, 1) === 1, 'stars depend on the shots used');

    // ---------- Every level can be won: recorded shots [angle, power, seconds until the second tap] ----------
    const SHOTS = [
      [[16, 0.85, 0]], [[16, 0.85, 0], [8, 0.65, 0]], [[12, 0.8, 0]], [[24, 0.7, 0.6]], [[8, 0.9, 0]],
      [[20, 1, 0]], [[8, 0.6, 1]], [[8, 0.95, 0.4], [8, 0.75, 0]], [[20, 0.9, 0], [52, 0.7, 0], [20, 0.85, 1.1]], [[12, 0.9, 1.1], [8, 0.95, 1.1]],
    ];
    SHOTS.forEach((shots, l) => {
      startLevel(l);
      for (const [angle, power, tap] of shots) {
        if (game.state !== 'playing') break;
        S.aim.angle = angle; S.aim.power = power; fire();
        let t = 0, done = false;
        while (game.state === 'playing' && S.flying) { t += STEP; if (!done && tap && t >= tap) { special(); done = true; } updateGame(STEP); }
      }
      const r = game.result;
      ok(r && r.won && r.stars === 3, `level ${l + 1}: won with ${S.used} shot(s), ${r ? r.stars : 0} stars`);
    });
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
