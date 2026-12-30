// Tests for 51 · Bouncy Burrow (run with: npm test -- 51-bouncy-burrow)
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

    // ---------- Maps ----------
    ok(LEVELS.every((l) => l.map.length === 12 && new Set(l.map.map((r) => r.replace(/ /g, '').length)).size === 1), 'every map is 12 even rows');
    ok(LEVELS.every((l) => /S/.test(l.map.join('')) && /E/.test(l.map.join('')) && /o/.test(l.map.join(''))), 'every map has a start, rings and a door');

    // ---------- The ball ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    startLevel(0); run(0.5); const x0 = S.ball.x, y0 = S.ball.y; keys.right = true; run(0.5); keys.right = false; ok(S.ball.x > x0 + 50, 'it rolls');
    run(0.5); keys.up = true; let top = y0; for (let i = 0; i < 60; i++) { updateGame(STEP); top = Math.min(top, S.ball.y); } keys.up = false;
    ok(y0 - top > 100 && y0 - top < 135, 'it bounces almost three rows high');
    startLevel(0); S.ball.x = S.door.x; S.ball.y = S.door.y; updateGame(STEP); ok(game.state === 'playing', 'the door stays shut while rings are left');
    startLevel(1); S.ball.x = 6.5 * TILE; S.ball.y = 11.5 * TILE; updateGame(STEP); ok(S.lives === 4 && S.ball.x === S.spawn.x, 'thorns cost a life');
    startLevel(1); const lamp = S.lamps[0]; S.ball.x = lamp.x; S.ball.y = lamp.y; updateGame(STEP); die(); ok(Math.abs(S.ball.x - lamp.x) < 1, 'a lantern is a checkpoint');
    startLevel(0); for (let i = 0; i < 5; i++) die(); ok(game.result && !game.result.won, 'five lives and it is over');
    startLevel(3); S.ball = { ...S.ball, x: 4.5 * TILE, y: 9 * TILE, vy: 100 }; let high = 1e9; for (let i = 0; i < 160; i++) { updateGame(STEP); high = Math.min(high, S.ball.y); } ok(high < 5 * TILE, 'a mushroom throws the ball high');
    startLevel(6); S.ball = { ...S.ball, x: 8.5 * TILE, y: 11 * TILE - R, vy: 100, ground: false }; run(0.6); ok(S.map[11][8] === '.', 'old clay crumbles');
    startLevel(7); S.ball = { ...S.ball, x: 12.5 * TILE, y: 10.5 * TILE, vy: 0 }; run(2); ok(S.ball.y < 10 * TILE && S.lives === 5, 'the ball floats in water');
    ok(starsFor(0, 20, 30) === 3 && starsFor(1, 20, 30) === 2 && starsFor(1, 40, 30) === 1, 'stars: rings, lives, time');

    // ---------- Every level can be won: a recorded run for each (keys x tenths of a second) ----------
    const RUNS = [
      '2x10 6x1 2x8 6x1 2x28',
      '6x1 2x6 0x1 1x1 6x1 2x8 6x1 0x1 2x7 6x1 2x9 6x1 2x6 0x2 6x1 2x5 1x2 2x1',
      '6x1 2x10 6x1 2x6 6x1 2x6 6x1 2x14 1x1 2x1 6x1 2x2 6x2 2x2 1x1 2x1 1x4 2x1',
      '6x1 2x16 5x1 1x8 4x1 2x1 0x1 1x4 2x1 0x2 1x2 2x10 6x1 2x8 6x1 2x10 0x1 1x1 2x1 0x1 1x2 2x19 1x2',
      '2x9 0x1 1x1 2x1 1x1 2x1 6x1 2x2 1x1 2x12 6x1 2x9 6x1 2x12',
      '6x1 2x8 6x1 2x6 1x1 2x14 6x1 2x36',
      '6x1 2x8 6x1 2x7 0x1 5x1 0x1 2x7 6x1 1x1 2x8 6x1 2x5 0x1 2x1 0x1 6x1 2x24',
      '6x1 2x6 0x1 5x1 2x8 6x1 2x9 1x2 5x1 1x1 2x2 6x1 2x12 6x1 2x16 6x1 2x12 0x1 1x1 2x1 1x1 2x1 1x1 2x1 6x1 2x1 0x1 2x1 1x2 2x1 1x1 2x1',
      '2x7 6x2 2x1 6x1 2x1 6x1 1x2 2x1 1x3 2x2 1x1 2x1 6x1 0x1 2x1 1x1 2x2 6x1 2x1 1x1 2x1 1x2 0x1 2x2 6x1 2x1 0x1 1x1 0x1 1x1 2x3 5x1 2x6 0x1 1x1 2x2 1x1 5x1 2x3 0x2 1x3 0x1 1x1 2x18 6x1 2x9 6x1 2x6 0x2 1x3 0x1 1x1 0x1 2x3 1x1 4x1 1x1 6x1 2x2 6x1 2x1 0x1 2x3',
      '2x6 6x1 2x2 0x1 1x1 2x1 1x2 2x1 6x1 2x8 6x1 2x3 1x1 2x1 1x1 2x1 0x1 2x1 4x1 2x7 1x2 6x1 2x3 0x1 1x1 0x1 1x2 2x8 1x2 2x19 6x1 2x8 6x1 2x8 0x1 1x1 0x1 2x1 6x1 2x5 1x2 0x1 2x1',
    ];
    RUNS.forEach((text, l) => {
      startLevel(l);
      for (const part of text.split(' ')) {
        const [a, times] = part.split('x').map(Number);
        keys.left = !!(a & 1); keys.right = !!(a & 2); keys.up = !!(a & 4);
        for (let i = 0; i < 12 * times && game.state === 'playing'; i++) updateGame(STEP);
      }
      keys.left = keys.right = keys.up = false;
      const r = game.result;
      ok(r && r.won && r.stars === 3, `level ${l + 1}: finished in ${formatTime(S.time)} with ${r ? r.stars : 0} stars`);
    });
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
