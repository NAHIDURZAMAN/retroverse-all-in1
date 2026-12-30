// Tests for 80 · Rooftop Courier (run with: npm test -- 80-rooftop-courier)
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

    // ---------- Running and jumping ----------
    const run = (s) => { for (let i = 0; i < Math.round(s * 120) && game.state === 'playing'; i++) updateGame(STEP); };
    const free = () => { for (const k in keys) keys[k] = false; };
    startLevel(0); run(0.3); ok(S.p.ground && Math.abs(S.p.y + 28 - 15 * 32) < 0.01, 'the courier stands on the first roof');
    const x0 = S.p.x; keys.right = true; run(0.5); free(); ok(S.p.x > x0 + 80, 'right runs right');
    const jump = (held) => { startLevel(0); run(0.2); const from = S.p.y; let top = from; keys.up = held; press(' '); if (!held) keys.fire = false; for (let i = 0; i < 90; i++) { updateGame(STEP); if (!held) keys.up = keys.fire = false; top = Math.min(top, S.p.y); } free(); return from - top; };
    const high = jump(true), low = jump(false); ok(high > 75 && low < high * 0.6, `holding jump goes higher (${Math.round(high)} against ${Math.round(low)} px)`);
    startLevel(2); run(0.2); S.p.x = 18 * 32 - 18.5; S.p.y = 13 * 32; S.p.vy = 60; keys.right = true; run(0.2); ok(S.p.wall === 1 && S.p.vy <= 100.01, 'pushing against a wall slows the fall');
    keys.up = true; onPress('up'); updateGame(STEP); free(); ok(S.p.vx < -200 && S.p.vy < -400, 'jumping on a wall kicks up and away');
    startLevel(3); S.p.x = 11 * 32; S.p.y = 8 * 32 - 4; S.p.ground = false; run(0.15); ok(S.p.zip === 0, 'the hands catch a cable');
    const zx = S.p.x; run(0.4); ok(S.p.x > zx + 50, 'and ride down it'); onPress('up'); updateGame(STEP); ok(S.p.zip === -1 && S.p.vy < -300, 'jump lets go');
    startLevel(5); S.p.x = 10 * 32 + 7; S.p.y = 17 * 32 - 60; run(0.3); ok(S.p.vy < -600, 'a striped awning throws you up');
    startLevel(6); const c = S.crumble[0]; S.p.x = c.x * 32 + 7; S.p.y = c.y * 32 - 28; run(0.7); ok(c.gone > 0 && S.p.y > c.y * 32 - 20, 'cracked glass gives way'); run(0.1); ok(S.lives >= 2, 'the fall is noticed');

    // ---------- Letters, flags, danger ----------
    startLevel(0); S.p.x = 6 * 32 + 7; S.p.y = 13 * 32; updateGame(STEP); ok(S.got[0] && S.score === 100 && hudValues()[0][1] === '1/4', 'letters are collected');
    startLevel(0); S.p.y = 23 * 32; updateGame(STEP); ok(S.lives === 2 && Math.abs(S.p.x - (2 * 32 + 7)) < 0.01, 'falling costs a life and goes back to the start');
    startLevel(1); S.p.x = 32 * 32 + 7; S.p.y = 15 * 32 - 28; updateGame(STEP); ok(S.lives === 2, 'steam vents hurt');
    startLevel(7); const d = dronePos(LEVELS[7].drones[0], S.time + STEP); S.p.x = d.x - 9; S.p.y = d.y - 14; updateGame(STEP); ok(S.lives === 2, 'drones hurt');
    startLevel(4); S.p.x = 30 * 32 + 7; S.p.y = 13 * 32 - 28; run(0.1); ok(S.cp.flag === 0, 'a flag saves the place'); S.p.y = 23 * 32; updateGame(STEP); ok(Math.abs(S.p.x - (30 * 32 + 7)) < 0.01, 'and you start again there');
    startLevel(0); for (let i = 0; i < 3; i++) { S.p.y = 23 * 32; updateGame(STEP); } ok(game.result && !game.result.won, 'three falls and the parcel goes back');
    startLevel(0); onPointer('down', 470, S.p.y - S.cam.y + 14, 'touch'); const px = S.p.x; run(0.4); ok(S.p.x > px + 40, 'holding a finger ahead runs there'); onPointer('up', 0, 0, 'touch'); ok(S.mouse === null, 'and lifting it stops');
    ok(starsFor(true, 10, 14) === 3 && starsFor(false, 10, 14) === 2 && starsFor(false, 20, 14) === 1, 'stars: delivery, letters, time');

    // ---------- Recorded runs: every level is played to the door with every letter ----------
    // One digit is 8 steps of input: digit % 3 = left, none, right; 3 and more = jump held
    const RUNS = [
      '5 2x5 5 2x5 5x2 2x8 5x3 0 2 3 5x3 2x4 5x4 2x6 5x3 2 4 1 2 4 0 5x3 2x5 5x2 2x6 5x2 2x7 1 5x2 2 3 0 5 2x20',
      '5x3 2x5 5x5 2 1x3 4 5x4 2x2 5x4 2x6 5x3 2x4 5x2 2x10 5 2x7 5x3 2x6 5x4 2x2 1x2 3 5x4 2x2 5x3 2x6 5x2 2x10',
      '5 2x5 5 2x5 5x3 2x6 5 2x5 5x3 2x2 5x3 3 0 5x4 2 4 5 2 3 2 3 2x5 5 2x5 5 2x13 1 2 4 5x3 0 5 0 2x4 5x2 2x5 5x2 2x17',
      '2x18 5 2x14 5 2x9 5x3 2x2 1x4 5x3 2x3 5x2 2x5 5x2 2x30',
      '5x2 2x5 4x2 5 2x6 5x2 2x2 1 2 1 2 5x2 2x6 5x3 2x2 1x2 0 4x2 5x2 2x5 5x5 1 2 1 2 1 5x4 2x3 5x2 2x5 5x2 2x8 5x3 3 0 5 2x6 5x2 2x4 1x2 5x2 2x6 5x3 2x6 5x3 2x4 5x2 2x5 1 5 2x11',
      '5x3 2x5 5x5 2x4 4 1 0 2 0 2x8 5 2x5 5 2x5 5 2x7 5x2 2x8 5 2 4 5x3 2 1x2 0 2 1x5 2x6 5 2x5 5 2x38',
      '5 2x5 5 2x5 5 2x5 5 2x4 5 1 5x3 2 1 2 1 2 5x3 2x6 5x3 2x6 5x4 2x4 5x3 2x6 5x3 2x6 5x3 2x6 5x2 2x6 5x3 2x6 4 5 2x17',
      '5x2 2x6 5x2 2x6 5x2 2x17 5x3 2x4 1 4x3 5 2x4 1x2 5x4 2x3 5x4 2x3 1 2 4x2 3 2x15 1 2 5x2 2 0 5 3 2x15 5x2 2x5 5x4 2x2 4 1x2 0 3 5x2 2x24',
      '5x3 2x3 1x2 2 5x4 2x5 5x2 1x2 2 4 2 5x2 2x2 5x3 4 1 5x3 3 0 3 5x3 1 5x2 2 3 0 3 2x5 5 2x4 5x2 2x10 1 2 5 2x5 5 2x19 5x3 2x2 1 2 1 2 4 5x2 2x3 1 2 1 5x3 2x5 5x3 2x24',
      '5x3 2x5 5x5 2 1x4 5x4 2x2 5x3 2x6 5x2 2x6 5x2 2x7 5x2 2 4 1 2 1 4 2 4 5x3 2x5 5x2 2x2 1x2 2 5x2 2x2 5 4 5 4 2 5x3 0 2 3 5 2x2 1 5x2 2 0x2 5x2 2x19 1 2 5 2x4 5 2x7 4 2x8 4 1 5 2x8 5x3 1 2 1x2 3 2x10 1x3 5x2 2x5 5x2 2x6 5x3 2x30',
    ];
    for (let l = 0; l < 10; l++) {
      startLevel(l); let prev = -1;
      for (const part of RUNS[l].split(' ')) {
        const [a, n] = part.split('x').map(Number);
        for (let i = 0; i < (n || 1) && game.state === 'playing'; i++) {
          keys.left = a % 3 === 0; keys.right = a % 3 === 2; keys.up = a >= 3;
          if (a >= 3 && !(prev >= 3)) onPress('up');
          prev = a;
          for (let s = 0; s < 8 && game.state === 'playing'; s++) updateGame(STEP);
        }
      }
      free();
      ok(game.result && game.result.won && game.result.stars === 3, `level ${l + 1} can be finished with three stars (${S.time.toFixed(1)} s, par ${LEVELS[l].par}, letters ${S.got.filter(Boolean).length}/${S.got.length})`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
