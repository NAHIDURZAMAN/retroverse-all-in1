// Tests for 142 · Gully Cricket (run with: npm test -- 142-gully-cricket)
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

    // ---------- Timing and shots ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    ok(gradeFor(0, 0.05) === 3 && gradeFor(-0.08, 0.05) === 2 && gradeFor(0.15, 0.05) === 1 && gradeFor(0.3, 0.05) === 0, 'timing gives perfect, good, edge or a miss');
    const shot = (g, loft, z, x = 0, field = [0], win) => resolveShot(g, loft, z, x, field, win);
    ok(shot(3, false, 1).runs === 4 && shot(3, false, 0).runs === 2 && shot(1, false, 0).runs === 0, 'fielders save runs along the ground');
    ok(shot(3, true, 0).runs === 6 && shot(2, true, 1).runs === 4 && shot(2, true, 0).out === 'caught', 'lofted shots go far or get caught');
    ok(shot(3, true, 2, 0, [0], 2).out === 'window' && shot(2, true, 2, 0, [0], 2).runs === 4, 'a perfect loft at the window is out');
    ok(shot(3, false, 2, -0.6).runs === 2 && shot(3, false, 1, -0.6).runs === 4, 'swinging across the line costs a grade');

    startLevel(0); ok(S.phase === 'ready' && document.querySelectorAll('.bowl-only:not(.hidden)').length === 0, 'batting shows batting buttons');
    run(1.15); ok(S.phase === 'fly', 'the bowler delivers'); S.t = S.ball.flight; S.ball.line = 0; S.ball.spin = 0; S.field = [0]; press(' ');
    ok(S.runs === 4 && S.phase === 'after' && S.used === 1, 'Space at the right moment drives for four'); press(' '); ok(S.runs === 4, 'only one swing per ball');
    startLevel(0); run(1.15); S.ball.line = 0; S.ball.spin = 0; S.t = S.ball.flight; S.field = [0]; keys.right = true; press('ArrowUp'); ok(S.runs === 6 && S.hit.zone === 2, 'holding right and Up lofts for six'); keys.right = false;
    startLevel(0); run(1.15); S.t = S.ball.flight; onPointer('down', 240, 100); ok(S.hit && S.hit.loft && S.hit.zone === 1, 'a tap high in the middle lofts straight');
    startLevel(0); run(1.15); S.ball.line = 0; S.ball.spin = 0; run(3); ok(S.lost === 1 && S.log[0] === 'W', 'leaving a straight ball gets you bowled');
    startLevel(0); run(1.15); S.ball.line = 0.7; S.ball.spin = 0; run(2); ok(S.lost === 0 && S.used === 1, 'a wide-of-stumps ball left alone is safe');
    startLevel(0); S.runs = 12; S.used = 3; S.phase = 'after'; S.t = 2; updateGame(STEP); ok(game.result && game.result.won && game.result.stars === 3, 'reaching the target wins');
    startLevel(0); S.used = 12; S.phase = 'after'; S.t = 2; updateGame(STEP); ok(game.result && !game.result.won, 'running out of balls loses');
    ok(starsFor(LEVELS[0], 12, 12, 1) === 1 && starsFor(LEVELS[2], 13, 12, 1) === 3 && starsFor(LEVELS[2], 19, 12, 0) === 1, 'star rules for bat and bowl');

    // ---------- Bowling ----------
    startLevel(2); ok(S.phase === 'aim' && document.querySelectorAll('.bat-only:not(.hidden)').length === 0, 'bowling shows bowling buttons');
    press('ArrowLeft'); press('ArrowDown'); press('3'); ok(S.aim.line < 0 && S.aim.length === 2 && S.aim.spin === 1, 'arrows aim and 3 sets the spin'); press('x'); ok(S.aim.spin === -1, 'X cycles the spin');
    onPointer('down', 240 + 57, 480); ok(Math.abs(S.aim.line - 0.6) < 0.01 && S.aim.length === 1, 'a tap on the pitch aims');
    press(' '); ok(S.phase === 'meter', 'Space starts the needle'); run(0.3); press(' '); ok(S.phase === 'fly' && S.ball, 'Space lets go');
    run(2); ok(S.used === 1 || S.runs === 1, 'the rival plays the ball');
    startLevel(2); release(1); S.ball.line = 1.4; run(2); ok(S.runs === 1 && S.used === 0 && S.log[0] === 'wd', 'a wild ball is a wide and is bowled again');
    startExtra(); for (let i = 0; i < 3; i++) { run(1.15); S.ball.line = 0; S.ball.spin = 0; run(3.5); }
    ok(game.result && game.result.stars === 1, 'endless nets ends after three wickets');

    // ---------- Robots: every match can be won, with three stars ----------
    function play(l, seed, sloppy) {
      random = makeRandom(seed); const noise = makeRandom(seed + 99); startLevel(l); let n = 0, at = 0, zone = 1, loft = false, last = 0;
      while (game.state === 'playing' && n++ < 120 * 200) {
        const lv = S.level;
        if (lv.mode === 'bat') {
          if (S.phase === 'fly' && !S.swung) {
            if (!at) {
              const x = arrivalX(S.ball), side = sideOf(x);
              const zones = [1, 0, 2].filter(z => !(side === 0 && z === 2) && !(side === 2 && z === 0));
              const open = zones.find(z => !S.field.includes(z) && z !== lv.window);
              zone = open !== undefined ? open : zones.find(z => z !== lv.window); loft = zone !== lv.window;
              if (zone === undefined) { zone = zones[0]; loft = false; }
              at = S.ball.flight + (noise() - 0.5) * 2 * sloppy;
            }
            if (S.t >= at) swing(zone, loft);
          } else at = 0;
        } else {
          if (S.phase === 'aim') {
            const side = S.field.includes(0) ? -1 : 1;                 // bowl to a fielder
            last++; S.aim.line = side * (last % 2 ? 0.55 : 0.2); S.aim.length = last % 3 ? 1 : 2; S.aim.spin = [0, 1, -1][last % 3]; bowlButton();
          } else if (S.phase === 'meter') release((noise() - 0.5) * 2 * sloppy * 4);
        }
        updateGame(STEP);
      }
      return { stars: game.result ? game.result.stars : 0, runs: S.runs };
    }
    for (let l = 0; l < 10; l++) {
      const good = [1, 2, 3, 4, 5, 6, 7, 8].map(s => play(l, s, 0.03)), ok3 = good.filter(a => a.stars === 3).length, wins = good.filter(a => a.stars > 0).length;
      ok(wins >= 3 && ok3 >= 1, `level ${l + 1}: robot stars ${good.map(a => a.stars).join(' ')} runs ${good.map(a => a.runs).join(' ')}`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
