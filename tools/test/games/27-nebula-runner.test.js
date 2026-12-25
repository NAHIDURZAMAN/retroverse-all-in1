// Tests for 27 · Nebula Runner (run with: npm test -- 27-nebula-runner)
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
    // ---------- The cave ----------
    let tight = H; LEVELS.forEach((l, i) => { startLevel(i); for (let x = 0; x < l.length * SCROLL + W * 2; x += 10) tight = Math.min(tight, H - rock(x, 1) - rock(x, 2)); });
    ok(tight > 150, `the narrowest place in any cave is ${Math.round(tight)} px high`);
    startLevel(6); ok(rock(0, 1) === 0 && rock(LEVELS[6].length * SCROLL + W, 1) === 0, 'caves are open at the start and for the boss');
    S.scroll = 2000; S.safe = 0; S.y = 5; updateGame(STEP); ok(S.lives === 2 && S.y >= roofAt(S.x), 'rock costs a life and pushes the ship out');
    startLevel(0); ok(rock(3000, 1) === 0, 'levels without a cave have no rock');

    // ---------- Shooting ----------
    startLevel(0); press(' '); ok(S.shots.length === 1, 'Space fires'); S.power = 5; S.cool = 0; S.shots = []; fire(); ok(S.shots.length === 5, 'full power fires five shots');
    const put = (kind, more) => { S.enemies = []; addEnemy(kind, 500, 250, { swing: 0, phase: 0, wait: 9, ...more }); return S.enemies[0]; };
    startLevel(0); S.next = 99; let e = put('drifter'); S.shots = [{ x: e.x - 5, y: e.y, vy: 0 }]; updateGame(STEP); ok(e.dead && S.score === 20 && S.kills === 1, 'a drifter falls after one hit');
    e = put('mine'); e.hp = 1; S.shots = [{ x: e.x - 5, y: e.y, vy: 0 }]; updateGame(STEP); ok(e.dead && S.sparks.length === 8, 'a mine bursts into eight sparks');
    startLevel(1); S.next = 99; S.y = 100; e = put('dart', { wait: 0.3 }); run(0.2); ok(e.y < 250, 'a dart lines up with the ship'); const ey = e.y; run(0.4); ok(e.x < 400 && Math.abs(e.y - ey) < 15, 'then races straight ahead');
    startLevel(0); S.next = 99; S.kills = 7; e = put('drifter'); S.shots = [{ x: e.x, y: e.y, vy: 0 }]; updateGame(STEP); ok(S.capsules.length === 1, 'every eighth enemy leaves a capsule'); S.capsules[0].x = S.x; S.capsules[0].y = S.y; updateGame(STEP); ok(S.power === 2, 'capsules make the guns stronger');
    startLevel(0); S.safe = 0; S.sparks = [{ x: S.x, y: S.y, vx: 0, vy: 0 }]; updateGame(STEP); ok(S.lives === 2, 'a spark costs a life'); S.safe = 0; S.shield = 1; S.sparks = [{ x: S.x, y: S.y, vx: 0, vy: 0 }]; updateGame(STEP); ok(S.lives === 2 && S.shield === 0, 'a shield takes the hit instead');
    startLevel(0); S.sparks = [{ x: 700, y: 50, vx: 0, vy: 0 }]; e = put('drifter'); press('b'); updateGame(STEP); ok(S.sparks.length === 0 && e.dead && S.bombs === 1, 'B sets off a pulse bomb'); S.bombs = 0; pulseBomb(); ok(S.bombs === 0, 'without bombs nothing happens');
    startLevel(0); onPointer('down', 500, 400, 'touch'); onPointer('move', 540, 380, 'touch'); run(0.5); ok(Math.abs(S.x - 170) < 2 && S.shots.length > 0, 'a finger drags the ship from anywhere, and it fires');

    // ---------- The boss ----------
    startLevel(3); S.time = LEVELS[3].length; S.enemies = []; updateGame(STEP); ok(S.boss && S.boss.hp === 80, 'the boss comes at the end of the level');
    S.safe = 999; S.boss.x = W - 130; S.boss.cool = 0; updateGame(STEP); const ys = S.sparks.map(p => p.y).sort((a, b) => a - b); let hole = Math.max(ys[0], H - ys[ys.length - 1]); ys.forEach((y, i) => { if (i) hole = Math.max(hole, y - ys[i - 1]); }); ok(hole > 95, 'a wall of sparks always has a gap (' + Math.round(hole) + ' px)');
    S.boss.hp = 0; updateGame(STEP); ok(game.result && game.result.won, 'beating the boss wins the level');
    ok(starsFor(3, 6, 10) === 3 && starsFor(2, 6, 10) === 2 && starsFor(1, 1, 10) === 1, 'stars: boss, no life lost, enemies shot');

    // ---------- Robot ----------
    function play(l, seed) {
      random = makeRandom(seed); startLevel(l); keys.fire = true; let n = 0, move = [0, 0];
      while (game.state === 'playing' && n++ < 120 * 200) {
        if (n % 5 === 1) {
          const danger = S.sparks.map(p => ({ x: p.x, y: p.y, vx: p.vx, vy: p.vy, r: 27 }));
          S.enemies.forEach(b => danger.push({ x: b.x, y: b.y, vx: b.kind === 'dart' ? (b.wait > 0.25 ? -100 : -520) : b.kind === 'mine' ? -100 : -150, vy: b.ly === undefined ? 0 : (b.y - b.ly) * 24, r: b.kind === 'mine' ? 125 : 42 }));
          S.enemies.forEach(b => { b.ly = b.y; }); if (S.boss) danger.push({ x: S.boss.x, y: S.boss.y, vx: 0, vy: 0, r: S.boss.r + 40 });
          let best = -1e9; const list = S.boss ? [S.boss] : S.enemies.filter(b => b.x > S.x + 30 && b.x < W + 60);
          for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) {
            const len = Math.hypot(dx, dy) || 1; let v = 0;
            for (let t = 0.05; t <= 0.75; t += 0.07) {
              const x = clamp(S.x + dx / len * SHIP_SPEED * t, 30, W * 0.7), y = clamp(S.y + dy / len * SHIP_SPEED * t, 16, H - 16), at = S.scroll + x + SCROLL * t;
              const up = y - rock(at, 1), down = H - rock(at, 2) - y; if (up < 30) v -= (30 - up) * (1.1 - t) * 3; if (down < 30) v -= (30 - down) * (1.1 - t) * 3;
              for (const d of danger) { const gap = Math.hypot(d.x + d.vx * t - x, d.y + d.vy * t - y); if (gap < d.r) v -= (d.r - gap + 12) * (1.1 - t); }
            }
            const x = S.x + dx * 40, y = S.y + dy * 40; v -= Math.min(300, ...list.map(b => Math.abs(b.y - y) + Math.max(0, b.x - x) * 0.12)) * 0.08; v -= Math.abs(x - 170) * 0.03; for (const k of S.capsules) v -= Math.hypot(k.x - x, k.y - y) * 0.05;
            if (v > best) { best = v; move = [dx, dy]; }
          }
        }
        keys.left = move[0] < 0; keys.right = move[0] > 0; keys.up = move[1] < 0; keys.down = move[1] > 0; updateGame(STEP);
      }
      releaseControls(); return { stars: game.result ? game.result.stars : 0, lives: S.lives, time: Math.round(S.time), kills: Math.round(S.kills / Math.max(1, S.seen) * 100) };
    }
    for (let l = 0; l < 10; l++) { const r = [1, 2, 3, 4, 5].map(s => play(l, s)); ok(r.filter(a => a.stars > 0).length >= 3 && r.some(a => a.stars === 3), `level ${l + 1}: robot stars ${r.map(a => a.stars).join(' ')}, lives ${r.map(a => a.lives).join(' ')}, seconds ${r.map(a => a.time).join(' ')}, shot down ${r.map(a => a.kills).join(' ')}%`); }
    startLevel(2); let k = 0; while (game.state === 'playing' && k++ < 120 * 200) updateGame(STEP); ok(game.result && !game.result.won, 'a player who does nothing loses');
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
