// Tests for 90 · Siren Chase (run with: npm test -- 90-siren-chase)
(async function () {
  try {
    // ---------- Screens, saving and pausing ----------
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
    const frozen = JSON.stringify([S.time, S.runner.x, S.runner.y]); await sleep(120);
    ok(JSON.stringify([S.time, S.runner.x, S.runner.y]) === frozen, 'nothing moves while paused');
    press('p'); ok(game.state === 'playing', 'P resumes');
    press('Escape'); ok(game.state === 'paused', 'Esc pauses'); press('Escape'); ok(game.state === 'levels', 'Esc again goes back to the levels');
    const wasOn = sound.on; press('m'); ok(sound.on === !wasOn, 'M switches the sound'); press('m');
    startLevel(0); Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange')); ok(game.state === 'paused', 'a hidden tab pauses the game'); delete document.hidden;
    startLevel(0); endLevel({ stars: 2, score: 123 });
    ok(progress.unlocked === 2 && progress.levels[1].stars === 2, 'winning saves the stars and unlocks level 2');
    for (let i = 0; i < 60 && game.state !== 'result'; i++) await sleep(50);
    ok(game.state === 'result' && document.querySelectorAll('#result-stars .on').length === 2 && !$('next-btn').classList.contains('hidden'), 'the result screen shows 2 stars and Next level');
    startLevel(0); endLevel({ stars: 1, score: 50 });
    ok(progress.levels[1].stars === 2 && progress.levels[1].best === 123, 'a worse result never replaces a better one');
    startLevel(1); endLevel({ stars: 0, score: 5 }); ok(progress.unlocked === 2 && !progress.levels[2], 'losing unlocks nothing');
    loadProgress(); ok(progress.unlocked === 2 && progress.levels[1].best === 123, 'progress is loaded again');
    ok(JSON.parse(localStorage.getItem('retroverse:siren-chase')).version === 1, 'saved as retroverse:siren-chase');
    localStorage.setItem(STORAGE_KEY, '{"version":1,"unlocked":"x","levels":{"1":{"stars":99}}}'); loadProgress();
    ok(progress.unlocked === 1 && progress.levels[1].stars === 3, 'odd values in a save are repaired');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); updateGame(STEP); drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');
    game.silent = true;

    // ---------- The town ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    LEVELS.forEach((l, i) => {
      startLevel(i);
      let roads = 0, ends = 0;
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (isRoad(x, y)) { roads++; if (DIRS.filter(([a, b]) => isRoad(x + a, y + b)).length < 2) ends++; }
      const reach = distances(l.cols[0], l.rows[0]).flat().filter(d => d >= 0).length;
      ok(reach === roads && ends === 0, `level ${i + 1}: all streets connect, no dead ends`);
    });

    // ---------- Driving ----------
    startLevel(0); S.traffic = []; let y0 = S.cop.y; keys.up = true; run(0.5); keys.up = false; ok(S.cop.y < y0 - 60, 'the up arrow drives north');
    startLevel(0); keys.left = true; run(1); keys.left = false; ok(S.cop.x >= TILE + RADIUS - 0.5, 'buildings stop the car');
    startLevel(0); press('ArrowUp'); ok(keys.up, 'arrow keys are held down'); document.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowUp' })); ok(!keys.up, 'and released');
    startLevel(0); y0 = S.cop.y; onPointer('down', S.cop.x - camera().x, S.cop.y - camera().y - 200, 'touch'); run(0.5); ok(S.cop.y < y0 - 60, 'a held finger drives towards it'); onPointer('up', 0, 0, 'touch'); ok(!touchAim.on, 'lifting the finger lets go');
    const sprint = (fire) => { startLevel(0); const y = S.cop.y; keys.up = true; keys.fire = fire; run(0.8); keys.up = keys.fire = false; return y - S.cop.y; };
    ok(sprint(true) > sprint(false) * 1.2, 'turbo is faster');

    // ---------- Runaway, roadblocks, traffic ----------
    startLevel(2); ok(dist(S.cop, S.runner) > TILE * 4, 'the runaway starts far away');
    const n = S.blocks; press('x'); ok(S.blocks === n - 1 && S.barriers.length === 1, 'X sets a roadblock'); press('x'); ok(S.blocks === n - 1, 'only one per tile');
    startLevel(2); document.querySelector('[data-control="block"]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); ok(S.barriers.length === 1, 'the touch button sets one too');
    startLevel(2); const r = S.runner; S.cop.x = centre(1); S.cop.y = centre(15); r.tx = 1; r.ty = 1; r.nx = 2; r.ny = 1; r.px = 1; r.py = 1; r.x = centre(1); r.y = centre(1); S.barriers = [{ x: 3, y: 1, life: 99 }]; let through = false; for (let i = 0; i < 600; i++) { updateGame(STEP); if (tileOf(r.x) === 3 && tileOf(r.y) === 1) through = true; } ok(!through, 'the runaway cannot pass a roadblock');
    startLevel(0); S.runner.speed = 0; S.cop.x = S.runner.x + 80; S.cop.y = S.runner.y; updateGame(STEP); ok(S.meter > 0, 'following close fills the meter');
    startLevel(0); S.cop.x = S.runner.x + 10; S.cop.y = S.runner.y; updateGame(STEP); ok(S.meter > 0.2, 'a bump fills it much faster');
    startLevel(1); const t = S.traffic[0]; S.cop.x = body(t).x + 5; S.cop.y = body(t).y; updateGame(STEP); ok(S.bumps === 1, 'bumping traffic is counted'); updateGame(STEP); ok(S.bumps === 1, 'once per crash');
    startLevel(4); S.meter = 1; updateGame(STEP); ok(S.caught === 1 && game.state === 'playing' && S.meter === 0, 'the next runaway appears'); S.meter = 1; updateGame(STEP); ok(game.result && game.result.won, 'stopping them all wins');
    startLevel(0); S.time = LEVELS[0].limit; updateGame(STEP); ok(game.result && !game.result.won && game.result.stars === 0, 'they get away when time runs out');
    ok(starsFor(0, 10, LEVELS[0]) === 3 && starsFor(9, 10, LEVELS[0]) === 2 && starsFor(9, 999, LEVELS[0]) === 1, 'stars: stop, bumps, time');

    // ---------- Robot: follows the street route to the runaway ----------
    function play(l, seed) {
      random = makeRandom(seed); startLevel(l);
      let n = 0;
      while (game.state === 'playing' && n++ < 120 * 320) {
        const r = S.runner, cx = tileOf(S.cop.x), cy = tileOf(S.cop.y);
        const d = distances(tileOf(r.x), tileOf(r.y));
        let gx = r.x, gy = r.y;
        if (d[cy][cx] > 1) {
          const [a, b] = DIRS.find(([a, b]) => isRoad(cx + a, cy + b) && d[cy + b][cx + a] < d[cy][cx]);
          gx = centre(cx + a); gy = centre(cy + b);
          // line up with the lane before turning
          if (a && Math.abs(S.cop.y - centre(cy)) > 16) { gx = centre(cx); gy = centre(cy); }
          if (b && Math.abs(S.cop.x - centre(cx)) > 16) { gx = centre(cx); gy = centre(cy); }
        }
        // steer around town cars just ahead
        for (const c of S.traffic) {
          const b = body(c), dx = b.x - S.cop.x, dy = b.y - S.cop.y, far = Math.hypot(dx, dy);
          if (far > 90 || c.wait > 0 || dx * (gx - S.cop.x) + dy * (gy - S.cop.y) <= 0) continue;
          if (Math.abs(gx - S.cop.x) > Math.abs(gy - S.cop.y)) gy = b.y - c.oy * 2.2; else gx = b.x - c.ox * 2.2;
          gx = S.cop.x + clamp(gx - S.cop.x, -45, 45); gy = S.cop.y + clamp(gy - S.cop.y, -45, 45);
        }
        const cam = camera();
        touchAim.on = dist(S.cop, { x: gx, y: gy }) > 18; touchAim.x = gx - cam.x; touchAim.y = gy - cam.y;
        keys.fire = d[cy][cx] > 4;
        updateGame(STEP);
      }
      keys.fire = false; touchAim.on = false;
      return { stars: game.result ? game.result.stars : 0, t: Math.round(S.time), bumps: S.bumps };
    }
    for (let l = 0; l < 10; l++) {
      const res = [1, 2, 3, 4, 5].map(s => play(l, s));
      ok(res.filter(a => a.stars > 0).length >= 4 && res.some(a => a.stars === 3), `level ${l + 1}: robot stars ${res.map(a => a.stars).join(' ')}, seconds ${res.map(a => a.t).join(' ')} (par ${LEVELS[l].par}), bumps ${res.map(a => a.bumps).join(' ')} (${LEVELS[l].bumps})`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
