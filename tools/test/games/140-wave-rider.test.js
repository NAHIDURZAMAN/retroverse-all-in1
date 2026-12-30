// Tests for 140 · Wave Rider (run with: npm test -- 140-wave-rider)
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

    // ---------- Riding ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const go = (l = 0) => { startLevel(l); releaseControls(); };
    go(); keys.down = true; run(0.3); keys.down = false; ok(S.angle < -0.5 && S.h < FACE * 0.4, 'down carves down the face');
    ok(S.v > S.level.speed, 'going down builds speed');
    go(); keys.right = true; keys.down = true; run(0.3); keys.down = false; keys.up = true; for (let i = 0; i < 300 && !S.air; i++) updateGame(STEP); releaseControls(); ok(S.air, 'down for speed, then up, flies off the lip');
    go(); run(3); ok(!S.air && Math.abs(S.x - 200) < 60 && S.wipes === 0, 'hands off, the board holds a safe line');
    const air = (spin, grabbing = 0) => { go(); S.air = true; S.h = FACE + 1; S.vy = -100; S.spin = spin; S.grabbing = grabbing; S.angle = 0.9; updateGame(STEP * 2); };
    air(0); ok(!S.air && S.score === 180 && S.wipes === 0, 'a straight air scores');
    air(Math.PI * 2); ok(S.score === 580, 'a 360 spin scores more');
    air(Math.PI / 2); ok(S.wipes === 1 && S.lives === 2 && S.down > 0, 'landing sideways is a wipe-out');
    run(1.6); ok(S.down === 0 && S.safe > 0, 'then the surfer gets a new start');
    air(0, 0.1); ok(S.wipes === 1, 'landing while still grabbing is a wipe-out');
    go(); trick('Snap', 100); trick('Snap', 100); ok(S.score === 100 + 75 && S.combo === 2, 'repeating a trick pays less, chains pay more');
    go(); S.h = FACE * 0.8; S.angle = 0.9; S.v = 120; updateGame(STEP); keys.down = true; run(0.4); keys.down = false; ok(S.score === 120 && S.last === 'Snap', 'a sharp turn at the lip is a snap');
    go(); S.x = 10; updateGame(STEP); ok(S.wipes === 1, 'the foam catches a slow surfer');
    go(3); S.time = 7; S.x = 80; S.h = FACE * 0.5; S.v = S.level.speed; run(1); S.x = 300; run(0.1); ok(S.last === 'Barrel' && S.score > 100, 'the barrel scores when you come out');
    for (const kind in HAZARDS) { go(); S.safe = 0; S.h = HAZARDS[kind].h * FACE; S.things = [{ kind, x: S.x + 5 }]; updateGame(STEP); ok(S.wipes === 1, 'a ' + kind + ' knocks you off'); }
    go(); S.lives = 1; S.x = 5; updateGame(STEP); ok(game.result && !game.result.won, 'no boards left ends the level');
    go(); S.time = S.level.time; updateGame(STEP); ok(game.result && !game.result.won, 'time running out ends the level');
    go(); onPointer('down', 200, 50); updateGame(STEP * 4); ok(S.angle > 0, 'holding above the surfer carves up'); onPointer('up', 200, 50); ok(S.pointer === null, 'letting go stops steering');
    const btn = document.querySelector('.touch-btn[data-control="up"]'); go(); btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); ok(keys.up, 'touch buttons work'); btn.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); ok(!keys.up, 'and release');
    ok(starsFor(0, 30, 40) === 3 && starsFor(1, 30, 40) === 2 && starsFor(1, 50, 40) === 1, 'stars: score, boards, time');

    // ---------- Robot: pumps down, launches, spins once and keeps clear of hazards ----------
    function play(l, seed) {
      random = makeRandom(seed); go(l); let n = 0, climbing = false; const reasons = []; let lives = 3, halves = 2, airs = 0, flying = false;
      while (game.state === 'playing' && n++ < 120 * 130) {
        releaseControls();
        if (S.air) {
          // decide once, at take-off: half a turn, a full one or none, so the tricks stay fresh
          if (!flying) { flying = true; climbing = false; airs++; halves = Math.min([1, 2, 0][airs % 3], Math.floor((2 * S.vy / AIR_G - 0.12) * 8.5 / Math.PI)); }
          if (S.spin < Math.PI * halves - 0.15) keys.right = true;
          if (S.vy > -AIR_G * 0.1) keys.fire = true;
        } else if (S.down <= 0) {
          flying = false;
          const near = S.things.find((t) => t.x - S.x > -40 && t.x - S.x < 290);
          let goal = null;
          if (near) goal = near.kind === 'log' ? 0.45 : near.kind === 'jelly' ? 0.12 : 0.6;
          if (goal === null && tubeOpen() && S.x < 260) { goal = 0.5; if (S.x > 95) keys.left = true; }
          if (S.x < 110) { goal = goal === null ? S.h / FACE : goal; keys.right = true; }
          if (goal !== null) {
            const want = clamp((goal * FACE - S.h) / 60, -1, 1);
            if (S.angle < want - 0.08) keys.up = true; else if (S.angle > want + 0.08) keys.down = true;
            climbing = false;
          } else {
            if (S.h < FACE * 0.25) climbing = true;
            if (S.air) climbing = false;
            if (climbing) { if (S.angle < 1) keys.up = true; } else if (S.angle > -0.9) keys.down = true;
            keys.right = S.x < 250;
            if (S.x > 330) keys.left = !climbing;
          }
        }
        const before = { x: Math.round(S.x), h: Math.round(S.h), air: S.air };
        updateGame(STEP);
        if (S.lives < lives) { lives = S.lives; reasons.push(before.x + '/' + before.h + (before.air ? 'air' : '') + (before.x < 20 ? 'foam' : '') + (S.things.some((t) => t.x === -999) ? 'hit' : '')); }
      }
      releaseControls();
      return { stars: game.result ? game.result.stars : 0, t: Math.round(S.time), score: S.score, wipes: S.wipes, why: [...reasons] };
    }
    for (let l = 0; l < 10; l++) { const r = [1, 2, 3, 4, 5].map((s) => play(l, s)); ok(r.every((a) => a.stars > 0) && r.some((a) => a.stars === 3), `level ${l + 1}: robot stars ${r.map((a) => a.stars).join(' ')}, seconds ${r.map((a) => a.t).join(' ')} (par ${LEVELS[l].par}), score ${r.map((a) => a.score).join(' ')}, wipes ${r.map((a) => a.wipes).join(' ')} ${JSON.stringify(r.map((a) => a.why))}`); }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
