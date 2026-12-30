// Tests for 135 · Hoop Yard (run with: npm test -- 135-hoop-yard)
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
    const frozen = JSON.stringify([hudValues(), S.time]); await sleep(120);
    ok(JSON.stringify([hudValues(), S.time]) === frozen, 'nothing moves while paused');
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
    ok(JSON.parse(localStorage.getItem('retroverse:hoop-yard')).version === 1, 'saved as retroverse:hoop-yard');
    localStorage.setItem(STORAGE_KEY, '{"version":1,"unlocked":"x","levels":{"1":{"stars":99}}}'); loadProgress();
    ok(progress.unlocked === 1 && progress.levels[1].stars === 3, 'odd values in a save are repaired');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); updateGame(STEP); drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');
    game.silent = true;   // no sounds or particles while the robots play

    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };

    // ---------- Aiming and shooting ----------
    startLevel(0); const a0 = S.angle, p0 = S.power; keys.left = true; keys.up = true; run(0.3); keys.left = keys.up = false; ok(S.angle > a0 && S.power > p0, 'arrows set angle and power');
    press(' '); ok(S.ball && S.used === 1, 'Space shoots'); shoot(); ok(S.used === 1, 'one ball at a time');
    startLevel(0); onPointer('down', 200, 400); onPointer('move', 130, 500); ok(Math.abs(S.angle - 55) < 1 && S.power > 0.4, 'pulling back aims'); onPointer('up', 130, 500); ok(!!S.ball, 'letting go shoots');
    startLevel(0); onPointer('down', 200, 400); onPointer('up', 202, 401); ok(!S.ball, 'a tap alone does not shoot');

    // ---------- Physics ----------
    startLevel(0); S.ball = null; const L = S.level; const fly = (b) => { const seen = []; for (let i = 0; i < 900 && !b.dead; i++) { const e = flyBall(L, b, 0, 0, STEP); if (e) seen.push(e); } return seen; };
    const drop = { x: HOOP_X, y: L.rimY - 80, vx: 0, vy: 0, age: 0, spin: 0 }; ok(fly(drop).includes('basket') && drop.made && !drop.rim, 'a ball dropped through the hoop scores');
    const under = { x: HOOP_X, y: L.rimY + 60, vx: 0, vy: -500, age: 0, spin: 0 }; fly(under); ok(under.under && !under.made, 'a ball coming up through the net does not count');
    const edge = { x: HOOP_X - RIM, y: L.rimY - 80, vx: 0, vy: 0, age: 0, spin: 0 }; ok(fly(edge).includes('rim') && edge.rim, 'the rim bounces the ball');
    const wood = { x: 300, y: L.rimY - 60, vx: 500, vy: -100, age: 0, spin: 0 }; ok(fly(wood).includes('board') && wood.board, 'the backboard bounces the ball');
    ok(fly({ x: 50, y: 400, vx: 0, vy: 0, age: 0, spin: 0 }).includes('floor'), 'balls bounce on the floor');

    // ---------- Scoring and stars ----------
    const ball = (o) => ({ from: 100, rim: false, board: false, made: true, ...o });
    startLevel(0); for (let i = 0; i < 3; i++) { S.used++; shotOver(true, ball()); } ok(game.result.stars === 3 && S.swishes === 3, 'three clean baskets: 3 stars');
    startLevel(0); for (let i = 0; i < 3; i++) { S.used++; S.misses++; } for (let i = 0; i < 3; i++) { S.used++; shotOver(true, ball({ rim: true })); } ok(game.result.stars === 1, 'many misses and no swish: 1 star');
    startLevel(0); for (let i = 0; i < 8 && game.state === 'playing'; i++) { S.used++; shotOver(false, ball({ made: false })); } ok(game.result && !game.result.won && S.used === 6, 'the level ends when the baskets can no longer be reached');
    startLevel(3); S.ball = null; ok(!counts({ board: false }) && counts({ board: true }), 'on the bank level only board shots count');
    startLevel(9); run(9.2); ok(S.used === 1 && S.misses === 1, 'the shot clock costs a ball');
    startLevel(5); ok(S.wind !== 0, 'wind blows'); startLevel(7); const hx = hoopAt(S.level, 0).x; ok(Math.abs(hoopAt(S.level, 1.5).x - hx) > 20, 'the hoop rolls');

    // ---------- Robot: searches for an arc, waits for the right moment ----------
    // The imagined shot uses the same physics, so "best" is the solution with the most room around it.
    function solve(wantSwish) {
      const good = (a, p) => { const r = tryShot(a, p); return S.level.bank ? r.bank : wantSwish ? r.swish : r.made; };
      let best = null, bestScore = 0;
      for (let a = 30; a <= 80; a += 2) for (let p = 0.1; p <= 1; p += 0.01) {
        if (!good(a, p)) continue;
        const score = 1 + [[0, 0.006], [0, -0.006], [0.8, 0], [-0.8, 0]].filter(([da, dp]) => good(a + da, p + dp)).length;
        if (score > bestScore) { best = [a, p]; bestScore = score; if (score === 5) return best; }
      }
      return best;
    }
    function play(l, seed, noise) {
      random = makeRandom(seed); startLevel(l); let guard = 0, waited = 0;
      while (game.state === 'playing' && guard++ < 120 * 600) {
        if (!S.ball && S.wait <= 0) {
          let aim = solve(!S.level.bank);
          if (!aim && waited > 1.5) aim = solve(false);
          if (!aim && waited > 4) aim = [55, 0.5];
          if (aim) { S.angle = aim[0] + rand(-noise, noise) * 2; S.power = clamp(aim[1] + rand(-noise, noise) * 0.02, 0, 1); shoot(); waited = 0; }
          else { for (let i = 0; i < 30; i++) updateGame(STEP); waited += 0.25; }
        }
        updateGame(STEP);
      }
      return { stars: game.result ? game.result.stars : 0, made: S.made, used: S.used };
    }
    for (let l = 0; l < 10; l++) {
      const perfect = play(l, 11 + l, 0);
      const shaky = [1, 2, 3].map(s => play(l, s * 13 + l, 0.5));
      ok(perfect.stars === 3, `level ${l + 1}: a sharp robot gets ${perfect.stars}★ (${perfect.made} of ${perfect.used})`);
      ok(shaky.some(a => a.stars > 0), `level ${l + 1}: a shaky robot ${shaky.map(a => a.stars + '★ ' + a.made + '/' + a.used).join(', ')}`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
