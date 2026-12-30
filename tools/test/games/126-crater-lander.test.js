// Tests for 126 · crater-lander (run with: npm test -- 126-crater-lander)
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

    // ---------- The moon ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const flat = (l) => l.pads.every((i) => l.ground[i][1] === l.ground[i + 1][1] && l.ground[i + 1][0] - l.ground[i][0] >= 50);
    ok(LEVELS.every((l) => l.ground[0][0] === 0 && l.ground[l.ground.length - 1][0] === W && l.ground.every((p, i) => !i || p[0] > l.ground[i - 1][0])), 'every surface runs from edge to edge');
    ok(LEVELS.every(flat) && LEVELS.every((l) => l.pads.length || l.barge), 'every pad is flat and wide enough');

    // ---------- Flying ----------
    startLevel(0); run(1); ok(S.vy > 20 && S.fuel === S.level.fuel, 'gravity pulls and no fuel is used');
    startLevel(0); keys.up = true; run(1); keys.up = false; ok(S.vy < -50 && Math.abs(S.fuel - (S.level.fuel - 1)) < 0.05, 'the engine pushes up and burns fuel');
    startLevel(0); keys.right = true; run(0.3); keys.right = false; ok(S.a > 0.5, 'right arrow tilts the lander'); keys.up = true; run(0.5); keys.up = false; ok(S.vx > 10, 'a tilted engine pushes sideways');
    startLevel(0); S.fuel = 0; keys.up = true; run(0.5); keys.up = false; ok(!S.thrust && S.vy > 0, 'an empty tank gives no push');
    startLevel(4); run(1); ok(S.vx > 5, 'the dust wind pushes');
    startLevel(0); S.x = 2; S.vx = -50; updateGame(STEP); ok(S.x === 14 && S.vx > 0, 'the edges keep the lander on the screen');

    // ---------- Landing ----------
    const drop = (set, l = 0) => { startLevel(l); const p = S.pads[0]; Object.assign(S, { x: (p.x0 + p.x1) / 2, y: p.y - FOOT - 1, vx: 0, vy: 15, a: 0 }, set); run(0.3); return game.result; };
    ok(drop({}).won && game.result.stars === 3, 'a gentle touchdown with a full tank gives 3 stars');
    ok(drop({ vy: 35 }).won && game.result.stars === 2, 'a hard touchdown loses the soft star');
    ok(drop({ fuel: 3 }).stars === 2, 'little fuel loses the fuel star');
    ok(!drop({ vy: 70 }).won, 'too fast is a crash');
    ok(!drop({ vx: 40 }).won, 'too much drift is a crash');
    ok(!drop({ a: 0.5 }).won, 'landing tilted is a crash');
    ok(!drop({ x: 40, y: 573 }).won && S.dead, 'rough ground is a crash');
    drop({}, 6); ok(!game.result && S.pads[0].done && S.landed && S.fuel === S.level.fuel, 'the first of two deliveries fills the tank');
    const y0 = S.y; keys.up = true; run(0.6); keys.up = false; ok(!S.landed && S.y < y0 - 5, 'and the lander takes off again');
    startLevel(8); const r = S.rocks[0]; S.x = r.x; S.y = r.y; updateGame(STEP); ok(game.result && !game.result.won, 'a boulder is a crash');
    startLevel(7); const b0 = S.pads[0].x0; run(1); ok(S.pads[0].x0 !== b0, 'the barge moves');
    onPointer('down', 400, 200); run(0.5); ok(S.a > 0.3 && S.thrust, 'a held pointer fires and leans towards it'); onPointer('up', 400, 200); ok(S.pointer === null && !keys.fire, 'letting go stops');
    ok(starsFor(true, 60, 50) === 3 && starsFor(false, 60, 50) === 2 && starsFor(false, 40, 50) === 1, 'stars: landed, soft, fuel');

    // ---------- Robot pilot: climbs over everything on the way, then comes down gently ----------
    function play(l) {
      startLevel(l);
      let n = 0, pad = null, wanted = 0, spent = 0, cruise = 0, from = 0, hop = false;
      while (game.state === 'playing' && n++ < 120 * 150) {
        const open = S.pads.filter((p) => !p.done);
        if (open.length && pad !== open[0]) {
          pad = open[0]; from = S.x; hop = !!S.landed || S.y < 130;
          const to = pad.barge ? W / 2 : (pad.x0 + pad.x1) / 2;
          let top = pad.y;
          for (let x = Math.min(from, to) - 16; x <= Math.max(from, to) + 16; x += 4) top = Math.min(top, groundY(S.level.ground, x));
          cruise = top - 45;
        }
        const tx = (pad.x0 + pad.x1) / 2;
        const off = tx - S.x;
        const height = pad.y - FOOT - S.y;
        const over = Math.abs(off) < (pad.x1 - pad.x0) / 2 - 14;
        let wantX = clamp(off * 0.7, -55, 55) + pad.vx;
        let wantY;
        if (!over) wantY = clamp((cruise - S.y) * 0.9, -45, 30);
        else wantY = Math.min(height > 90 ? 55 : 14 + height * 0.3, 55);
        if (!over && S.y > cruise + 25) wantX = clamp(wantX, -8, 8);       // climb first
        if (over && height < 25) wantY = 14;
        // Wait above a boulder's path until it has passed
        for (const r of S.rocks) {
          if (S.y < r.y - r.r - 12 && r.y - S.y < 90) {
            const at = ((r.x + r.speed * 1.4 - S.x) % (W + 2 * r.r));
            if (Math.abs(at) < 90 || Math.abs(r.x - S.x) < 70) wantY = Math.min(wantY, (r.y - r.r - 45 - S.y) * 1.5);
          } else if (Math.abs(r.y - S.y) < r.r + 40 && Math.abs(r.x - S.x) < 110) wantY = r.y > S.y ? -45 : 55;
        }
        const ax = (wantX - S.vx) * 1.8 - S.wind;
        const ay = S.level.g + (S.vy - wantY) * 2.4;                       // upward push needed
        const tilt = height < 14 && over ? 0.0 : clamp(Math.atan2(ax, Math.max(ay, 25)), -0.75, 0.75);
        keys.left = S.a > tilt + 0.04; keys.right = S.a < tilt - 0.04;
        if (n % 6 === 1) wanted = clamp(Math.hypot(ax, Math.max(0, ay)) / THRUST, 0, 1);
        spent += wanted;
        keys.up = spent >= 1;
        if (keys.up) spent -= 1;
        updateGame(STEP);
      }
      keys.up = keys.left = keys.right = false;
      return { stars: game.result ? game.result.stars : 0, t: Math.round(S.time), fuel: fuelPercent(), why: game.result ? game.result.reason : 'still flying ' + Math.round(S.x) + ',' + Math.round(S.y) };
    }
    for (let l = 0; l < 10; l++) { const r = play(l); ok(r.stars === 3, `level ${l + 1}: robot pilot got ${r.stars} stars in ${r.t} s, fuel ${r.fuel}% (needs ${LEVELS[l].reserve}) – ${r.why}`); }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
