// Tests for 24 · Cloud Hopper (run with: npm test -- 24-cloud-hopper)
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

    // ---------- Building the sky ----------
    random = makeRandom(8); const peak = JUMP * JUMP / 2 / GRAVITY; let far = 0, high = 0;
    LEVELS.forEach((l, i) => { startLevel(i); while (S.top < l.height - 150) addCloud(); const c = S.clouds; let last = 0; c.forEach(k => { far = Math.max(far, k.up - last); last = k.up; }); high = Math.max(high, l.height - last); });
    ok(far < peak - 15, `clouds are at most ${Math.round(far)} px apart, a jump is ${Math.round(peak)} px high`);
    ok(high < 160 + peak, 'the moon can be reached from the last cloud');

    // ---------- Bouncing ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    startLevel(0); let top = 0; for (let i = 0; i < 60; i++) { updateGame(STEP); top = Math.max(top, S.up); } S.clouds = []; for (let i = 0; i < 60; i++) { updateGame(STEP); top = Math.max(top, S.up); } ok(Math.abs(top - FEET - peak) < 5, 'a jump really is ' + Math.round(peak) + ' px high');
    const onto = type => { startLevel(0); const k = { x: 240, up: 300, w: 80, type, dir: 1, speed: 50, gone: 0, squash: 0 }; S.clouds = [k]; S.x = 240; S.up = 340; S.vy = 0; for (let i = 0; i < 90 && S.vy <= 0; i++) updateGame(STEP); return k; };
    onto('cloud'); ok(S.vy === JUMP, 'landing on a cloud bounces'); onto('spring'); ok(S.vy === SPRING, 'a spring jumps much higher');
    const pf = onto('puff'); run(0.5); ok(!S.clouds.includes(pf), 'a puff is gone after one bounce'); const dr = onto('drift'); const dx = dr.x; run(0.2); ok(dr.x !== dx, 'drifting clouds move');
    startLevel(0); S.clouds = [{ x: 240, up: 120, w: 80, type: 'cloud', dir: 1, speed: 0, gone: 0, squash: 0 }]; S.up = 100; S.vy = 500; updateGame(STEP); run(0.1); ok(S.vy < JUMP && S.up > 140, 'Luma jumps up through clouds from below');
    startLevel(0); S.x = 2; S.vx = -300; keys.left = true; run(0.1); keys.left = false; ok(S.x > W - 60, 'the sides of the sky are joined');
    startLevel(0); S.up = 900; S.vy = 0; updateGame(STEP); const cam = S.camera; S.clouds = []; run(0.3); ok(S.camera === cam && cam > 500, 'the camera only goes up');
    S.clouds = []; S.up = S.camera - 60; updateGame(STEP); ok(S.balloons === 2 && S.vy > 0, 'falling uses a rescue balloon');
    startLevel(4); S.storms = [{ x: S.x, up: S.up }]; updateGame(STEP); ok(S.balloons === 2, 'a storm cloud stings'); updateGame(STEP); ok(S.balloons === 2, 'but not twice in a row');
    startLevel(0); S.stars = [{ x: S.x, up: S.up, taken: false }]; updateGame(STEP); ok(S.taken === 1 && S.bonus === 50, 'stars are collected');
    startLevel(0); onPointer('down', 30, 300); ok(S.touch === -1, 'holding the left half steers left'); onPointer('up', 30, 300); ok(S.touch === 0, 'letting go stops');
    startLevel(0); S.up = LEVELS[0].height + 5; updateGame(STEP); ok(game.result && game.result.won, 'reaching the moon wins');
    ok(starsFor(3, 7, 10) === 3 && starsFor(2, 7, 10) === 2 && starsFor(1, 0, 10) === 1, 'stars: moon, no balloon, stars');

    // ---------- Robot: aims for the highest cloud it can land on in time ----------
    function play(l, seed) {
      random = makeRandom(seed); if (l === 'extra') startExtra(); else startLevel(l); let n = 0;
      while (game.state === 'playing' && n++ < 120 * 160) {
        const wrap = d => ((d + W * 1.5) % W) - W / 2; let best = null, value = -1e9;
        for (const k of S.clouds) {
          if (k.gone) continue; const h = S.up - FEET - k.up, disc = S.vy * S.vy + 2 * GRAVITY * h; if (disc < 0) continue;
          const time = (S.vy + Math.sqrt(disc)) / GRAVITY; if (time <= 0.02) continue;
          let kx = k.x; if (k.type === 'drift') { kx += k.dir * k.speed * time; const a = k.w / 2, b = W - a; if (kx < a) kx = 2 * a - kx; if (kx > b) kx = 2 * b - kx; }
          const d = wrap(kx - S.x); if (Math.abs(d) > MAX_SPEED * time * 0.85 + k.w / 2 - 12) continue;
          const near = S.storms.some(s => Math.hypot(wrap(s.x - kx), s.up - k.up - 20) < 90);
          const star = S.stars.some(s => Math.abs(s.up - k.up - 55) < 30 && Math.abs(s.x - kx) < 40) ? 90 : 0;
          const v = k.up + star - (near ? 60 : 0) + (k.type === 'spring' ? 60 : 0); if (v > value) { value = v; best = d; }
        }
        for (const s of S.storms) { const d = wrap(s.x - S.x), u = s.up - S.up; if (Math.abs(d) < 60 && Math.abs(u) < 110 && u * S.vy > 0) best = d > 0 ? -60 : 60; }
        const aim = (best || 0) - S.vx * 0.09; keys.left = aim < -5; keys.right = aim > 5; updateGame(STEP);
      }
      keys.left = keys.right = false; return { stars: game.result ? game.result.stars : 0, up: Math.floor(S.best / 10) };
    }
    for (let l = 0; l < 10; l++) { const r = [1, 2, 3, 4, 5, 6].map(s => play(l, s)); ok(r.filter(a => a.stars > 0).length >= 3 && r.some(a => a.stars === 3), `level ${l + 1}: robot stars ${r.map(a => a.stars).join(' ')}`); }
    const e = [1, 2, 3].map(s => play('extra', s).up); ok(Math.max(...e) > 600, 'Endless sky: the robot climbs ' + e.join(', ') + ' m');
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
