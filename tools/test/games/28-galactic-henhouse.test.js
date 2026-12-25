// Tests for 28 · Galactic Henhouse (run with: npm test -- 28-galactic-henhouse)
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

    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    // ---------- Formations ----------
    let inside = true, smooth = true;
    for (const [name, f] of Object.entries(FORMATIONS)) for (const n of [12, 14, 18, 21, 28]) for (let i = 0; i < n; i++) { let old = f(i, n, 0); for (let t = 0; t < 40; t += 0.05) { const p = f(i, n, t); if (p.x < 15 || p.x > W - 15 || p.y < 20 || p.y > 365) inside = false; if (Math.hypot(p.x - old.x, p.y - old.y) > 26) smooth = false; old = p; } }
    ok(inside, 'every formation stays on the screen, above the rocket'); ok(smooth, 'hens never jump from place to place');
    ok(LEVELS.every(l => l.waves.every(([k]) => FORMATIONS[k] || k === 'rain' || k === 'boss')), 'every wave is a known kind');
    startLevel(0); run(5); ok(S.hens.every(h => h.ready) && S.hens.length === 14, 'the first wave flies into place');

    // ---------- Fighting ----------
    const shootAt = (h, damage = 1) => { S.shots = [{ x: h.x, y: h.y, vx: 0, damage, r: 5, kind: 'single' }]; updateGame(STEP); };
    startLevel(5); S.egg = 99; run(4); let h = S.hens[0]; shootAt(h); ok(!h.dead, 'a helmet hen survives one hit'); shootAt(h); ok(h.dead && S.score === 40, 'but not two');
    startLevel(0); S.corn = [{ x: S.x, y: S.y, vy: 0, spin: 0 }]; S.dropped = 1; updateGame(STEP); ok(S.caught === 1 && S.score === 25, 'corn is caught');
    startLevel(0); S.safe = 0; layEgg(S.x, S.y); updateGame(STEP); ok(S.lives === 2 && S.safe > 0, 'an egg costs a life'); layEgg(S.x, S.y); updateGame(STEP); ok(S.lives === 2, 'then you are safe for a moment');
    startLevel(0); openGift({ weapon: 'fork' }); ok(S.weapon === 'fork' && S.power === 1, 'a gift changes the weapon'); openGift({ weapon: 'fork' }); ok(S.power === 2, 'the same gift again makes it stronger'); S.cool = 0; S.shots = []; fire(); ok(S.shots.length === 4, 'the pitchfork spreads out');
    openGift({ weapon: 'beam' }); S.cool = 0; S.shots = []; fire(); ok(S.shots.length === 1 && S.shots[0].damage === 4, 'the milk beam hits hard');
    startLevel(2); S.wave = 1; S.hens = []; startWave(); run(4); ok(S.popcorn.length > 3, 'popcorn meteors rain down');
    startLevel(4); S.hens = []; S.wave = 1; startWave(); S.safe = 999; let laid = 0; for (let i = 0; i < 120 * 14; i++) { const before = S.boss.attack; updateGame(STEP); laid += S.boss.attack - before; } ok(laid >= 6, 'Commander Cluck keeps attacking (' + laid + ' times in 14 s)'); S.eggs = []; S.corn = []; S.boss.hp = 0; updateGame(STEP); ok(!S.boss && S.corn.length === 7, 'and drops seven cobs when he is beaten'); run(6); ok(game.result && game.result.won, 'then the level is won');
    startLevel(0); onPointer('down', 100, 650, 'touch'); onPointer('move', 60, 640, 'touch'); run(0.4); ok(Math.abs(S.x - W / 2 + 40) < 2 && S.shots.length > 0, 'a finger drags the rocket from anywhere, and it fires');
    startLevel(0); press(' '); ok(S.shots.length === 1, 'Space fires');
    ok(starsFor(3, 6, 10) === 3 && starsFor(2, 6, 10) === 2 && starsFor(1, 1, 10) === 1, 'stars: waves, no life lost, corn');

    // ---------- Robot ----------
    function play(l, seed) {
      random = makeRandom(seed); startLevel(l); keys.fire = true; let n = 0, move = [0, 0];
      while (game.state === 'playing' && n++ < 120 * 240) {
        if (n % 5 === 1) {
          const danger = [...S.eggs.map(p => ({ x: p.x, y: p.y, vx: p.vx, vy: p.vy, r: 34 })), ...S.popcorn.map(p => ({ x: p.x, y: p.y, vx: p.vx, vy: p.vy, r: p.r + 27 })), ...S.hens.filter(q => q.y > 250).map(q => ({ x: q.x, y: q.y, vx: 0, vy: 0, r: 75 }))];
          let best = -1e9; const list = S.boss ? [S.boss] : [...S.hens, ...S.popcorn];
          for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) {
            const len = Math.hypot(dx, dy) || 1; let v = 0;
            for (let t = 0.05; t <= 0.75; t += 0.07) { const x = clamp(S.x + dx / len * SPEED * t, 24, W - 24), y = clamp(S.y + dy / len * SPEED * t, 400, H - 36); for (const d of danger) { const gap = Math.hypot(d.x + d.vx * t - x, d.y + d.vy * t - y); if (gap < d.r) v -= (d.r - gap + 12) * (1.1 - t); } }
            const x = S.x + dx * 40, y = S.y + dy * 40; const items = [...S.corn, ...S.gifts].filter(k => k.y > 180); const near = items.length ? Math.min(...items.map(k => Math.abs(k.x - x) + Math.abs(k.y - y) * 0.3 - k.y * 0.4)) : 0; v -= near * 0.09;
            v -= Math.min(300, ...list.map(b => Math.abs(b.x - x))) * (items.length ? 0.02 : 0.06) + Math.abs(y - 610) * 0.03; if (v > best) { best = v; move = [dx, dy]; }
          }
        }
        keys.left = move[0] < 0; keys.right = move[0] > 0; keys.up = move[1] < 0; keys.down = move[1] > 0; updateGame(STEP);
      }
      releaseControls(); return { stars: game.result ? game.result.stars : 0, lives: S.lives, time: Math.round(S.time), corn: Math.round(S.caught / Math.max(1, S.dropped) * 100) };
    }
    for (let l = 0; l < 10; l++) { const r = [1, 2, 3, 4, 5].map(s => play(l, s)); ok(r.filter(a => a.stars > 0).length >= 3 && r.some(a => a.stars === 3), `level ${l + 1}: robot stars ${r.map(a => a.stars).join(' ')}, lives ${r.map(a => a.lives).join(' ')}, seconds ${r.map(a => a.time).join(' ')}, corn ${r.map(a => a.corn).join(' ')}%`); }
    startLevel(1); let k = 0; while (game.state === 'playing' && k++ < 120 * 200) updateGame(STEP); ok(game.result && !game.result.won, 'a player who does nothing loses');
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
