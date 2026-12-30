// Tests for 127 · rock-drifter (run with: npm test -- 127-rock-drifter)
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
    game.silent = true;   // no sounds or particles while the robots play

    // ---------- The field ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    ok(LEVELS.every((l) => /^[siec]+$/.test(l.rocks)), 'every rock letter is known');
    random = makeRandom(3); startLevel(9);
    ok(S.rocks.length === 6 && S.rocks.every((r) => gap(S.ship, r) >= 190), 'rocks start far from the tug');
    ok(shortest(400, 480) === -80 && gap({ x: 2, y: 5 }, { x: W - 2, y: 5 }) === 4, 'distances go across the edges');

    // ---------- Flying and shooting ----------
    const clear = (l = 0) => { startLevel(l); const keep = makeRock('s', 3, 20, 20, 0); S.rocks = [keep]; return keep; };
    clear(); keys.up = true; run(0.5); keys.up = false; ok(S.ship.vy < -80, 'thrust pushes the way the tug points'); const v = Math.abs(S.ship.vy); run(2); ok(Math.abs(S.ship.vy) < v * 0.5, 'and it slowly comes to rest');
    clear(); keys.right = true; run(0.2); keys.right = false; ok(S.ship.a > -Math.PI / 2 + 0.6, 'right arrow turns');
    clear(); S.ship.x = W - 1; S.ship.vx = 200; run(0.05); ok(S.ship.x < 20, 'the edges join up');
    clear(); press(' '); ok(S.shots.length === 1, 'Space shoots'); document.dispatchEvent(new KeyboardEvent('keyup', { key: ' ' }));
    const aimed = (type, size = 3) => { startLevel(0); const r = makeRock(type, size, S.ship.x, 200, 0); S.rocks = [r, makeRock('s', 3, 20, 20, 0)]; shoot(); run(0.5); return r; };
    let r = aimed('s'); ok(!S.rocks.includes(r) && S.rocks.filter((k) => k.size === 2).length === 2 && S.score === 20, 'a big rock breaks into two');
    r = aimed('s', 1); ok(S.rocks.length === 1, 'a small rock is gone');
    r = aimed('i'); ok(S.rocks.includes(r) && r.hp === 1, 'iron survives one hit'); hitRock(r); ok(r.gone, 'but not two');
    aimed('c'); ok(S.shards.length === 1, 'crystal drops a shard'); const before = S.score; S.shards[0].x = S.ship.x; S.shards[0].y = S.ship.y; updateGame(STEP); ok(S.score === before + 100, 'flying over it scores');
    startLevel(0); const e = makeRock('e', 3, 100, 100, 0), near = makeRock('s', 1, 170, 100, 0), far = makeRock('s', 1, 100, 500, 0); S.rocks = [e, near, far]; breakRock(e); ok(near.gone && !far.gone, 'embers blow up their neighbours only');
    clear(); S.safe = 0; Object.assign(S.rocks[0], { x: S.ship.x, y: S.ship.y }); updateGame(STEP); ok(S.lives === 2 && S.hits === 1 && S.safe > 2, 'a crash costs hull and gives a shield');
    clear(); Object.assign(S.rocks[0], { x: S.ship.x, y: S.ship.y }); updateGame(STEP); ok(S.lives === 3, 'the shield protects');
    clear(); S.safe = 0; S.lives = 1; Object.assign(S.rocks[0], { x: S.ship.x, y: S.ship.y }); updateGame(STEP); ok(game.result && !game.result.won, 'the third hit ends the level');
    clear(); const at = S.ship.x + ',' + S.ship.y; press('ArrowDown'); ok(S.ship.x + ',' + S.ship.y !== at && S.blink > 4 && gap(S.ship, S.rocks[0]) > 100, 'down blinks to an empty place');
    const at2 = S.ship.x; blinkAway(); ok(S.ship.x === at2, 'blink needs time to recharge');
    clear(5); run(8.5); ok(S.drones.length === 1 && S.waiting === 1, 'hunters arrive later'); const d = S.drones[0]; hitDrone(d); ok(d.hp === 1, 'a drone takes two hits'); hitDrone(d); updateGame(STEP); ok(!S.drones.length, 'then it is gone');
    clear(6); S.ship.x = W / 2 + 90; S.ship.y = H / 2; run(0.5); ok(S.ship.vx < -5, 'the whirlpool pulls');
    onPointer('down', S.ship.x + 100, S.ship.y, 'mouse', 2); ok(keys.up, 'right mouse button thrusts'); onPointer('up', 0, 0, 'mouse', 2); ok(!keys.up, 'and stops'); onPointer('down', 1, 1, 'touch', 0); ok(keys.shoot && S.aim, 'a finger aims and shoots'); onPointer('up', 1, 1, 'touch', 0); ok(!keys.shoot && !S.aim, 'until it lifts');
    ok(starsFor(0, 50, 60) === 3 && starsFor(1, 50, 60) === 2 && starsFor(1, 70, 60) === 1, 'stars: field, hull, time');

    // ---------- Robot: shoots the easiest target and gets out of the way ----------
    function play(l, seed) {
      random = makeRandom(seed); startLevel(l); let n = 0;
      while (game.state === 'playing' && n++ < 120 * 300) {
        const ship = S.ship;
        let best = null, cost = 1e9, danger = null, soon = 1e9;
        for (const t of [...S.rocks, ...S.drones]) {
          let dx = shortest(t.x - ship.x, W), dy = shortest(t.y - ship.y, H), flight = 0;
          const rvx = t.vx - ship.vx, rvy = t.vy - ship.vy;
          const when = clamp(-(dx * rvx + dy * rvy) / (rvx * rvx + rvy * rvy || 1), 0, 0.9);
          if (Math.hypot(dx + rvx * when, dy + rvy * when) < (t.r || 14) + SHIP_R + 8 && when < soon) { soon = when; danger = t; }
          for (let i = 0; i < 4; i++) flight = Math.hypot(dx + t.vx * flight, dy + t.vy * flight) / SHOT_SPEED;
          dx += t.vx * flight; dy += t.vy * flight;
          const want = Math.atan2(dy, dx), off = Math.atan2(Math.sin(want - ship.a), Math.cos(want - ship.a));
          const c = Math.hypot(dx, dy) + Math.abs(off) * 130 + (t.hp && !t.size ? -150 : 0);
          if (flight < SHOT_LIFE && c < cost) { cost = c; best = { off, far: Math.hypot(dx, dy), r: t.r || 12 }; }
        }
        keys.left = keys.right = keys.up = keys.shoot = false;
        if (danger && S.safe <= 0 && soon < 0.35 && S.blink <= 0) blinkAway();
        if (best) {
          keys.left = best.off < -0.04; keys.right = best.off > 0.04;
          keys.shoot = Math.abs(best.off) < Math.atan(best.r / best.far) + 0.02;
        }
        if (danger && S.safe <= 0 && soon < 0.7) {
          const away = Math.atan2(-shortest(danger.y - ship.y, H), -shortest(danger.x - ship.x, W));
          keys.up = Math.cos(away - ship.a) > 0.4;
        }
        if (S.level.well && gap(ship, WELL) < 150) {
          const away = Math.atan2(ship.y - WELL.y, ship.x - WELL.x), off = Math.atan2(Math.sin(away - ship.a), Math.cos(away - ship.a));
          keys.left = off < -0.1; keys.right = off > 0.1; keys.up = Math.abs(off) < 0.7;
        }
        updateGame(STEP);
      }
      keys.left = keys.right = keys.up = keys.shoot = false;
      return { stars: game.result ? game.result.stars : 0, t: Math.round(S.time), hits: S.hits };
    }
    for (let l = 0; l < 10; l++) { const r = [1, 2, 3, 4, 5, 6, 7, 8].map((s) => play(l, s)); ok(r.filter((a) => a.stars > 0).length >= 4 && r.some((a) => a.stars === 3), `level ${l + 1}: robot stars ${r.map((a) => a.stars).join(' ')}, seconds ${r.map((a) => a.t).join(' ')} (par ${LEVELS[l].par}), hits ${r.map((a) => a.hits).join(' ')}`); }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
