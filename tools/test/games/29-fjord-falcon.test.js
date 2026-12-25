// Tests for 29 · Fjord Falcon (run with: npm test -- 29-fjord-falcon)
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

    // ---------- The map ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const calm = () => { S.next = 999; S.bases = []; S.planes = []; S.flak = []; };
    let narrow = 999; for (let d = 0; d < 7000; d += 20) narrow = Math.min(narrow, shoreRight(d) - shoreLeft(d)); ok(narrow > 130, 'there is always water between the shores (' + Math.round(narrow) + ' px)');
    ok(LEVELS.every((l, i) => { startLevel(i); return S.bases.length === l.bases && S.bases.every(b => b.x >= 26 && b.x <= W - 26); }), 'every base is on the map');

    // ---------- Two layers ----------
    startLevel(0); calm(); S.planes = [{ type: 'scout', x: S.x, y: 300, home: S.x, t: 0, hp: 1, cool: 9 }]; S.bases = [{ type: 'boat', x: S.x, d: S.dist + 200, hp: 1, cool: 9, drift: 0 }];
    keys.fire = true; run(2); keys.fire = false; ok(S.planes.length === 0 && S.bases.length === 1 && S.score === 20, 'guns hit the plane, not the boat below it');
    startLevel(0); calm(); S.planes = [{ type: 'zep', x: S.x, y: 130, home: S.x, t: 0, hp: 12, cool: 99 }]; S.bases = [{ type: 'boat', x: S.x, d: S.dist + RING + SCROLL * FALL, hp: 1, cool: 9, drift: 0 }];
    press('b'); run(FALL + 0.05); ok(S.hit === 1 && S.planes[0].hp === 12, 'a bomb hits the boat inside the ring, not the airship');
    startLevel(0); calm(); press('b'); press('b'); ok(S.bombs.length === 1, 'bombs need a moment to reload');
    startLevel(0); calm(); S.bases = [{ type: 'depot', x: S.x, d: S.dist + RING + SCROLL * FALL, hp: 1, cool: 9, drift: 0 }]; press('b'); run(FALL + 0.05); ok(S.gifts.length === 1, 'a depot drops a gift'); S.hearts = 3; S.gifts[0].kind = 'heart'; S.gifts[0].x = S.x; S.gifts[0].y = S.y; updateGame(STEP); ok(S.hearts === 4, 'a repair gives a heart back');
    startLevel(0); calm(); S.gifts = [{ x: S.x, y: S.y, kind: 'gun' }]; updateGame(STEP); ok(S.power === 2, 'a second gun'); S.shots = []; S.cool = 0; fire(); ok(S.shots.length === 2, 'two shots at once');
    startLevel(0); calm(); S.safe = 0; S.flak = [{ x: S.x, y: S.y, vx: 0, vy: 0 }]; updateGame(STEP); ok(S.hearts === 5 && S.safe > 1, 'flak costs a heart'); S.flak = [{ x: S.x, y: S.y, vx: 0, vy: 0 }]; updateGame(STEP); ok(S.hearts === 5, 'then you are safe for a moment');
    startLevel(1); calm(); S.bases = [{ type: 'tower', x: 100, d: S.dist + 400, hp: 1, cool: 0, drift: 0 }]; updateGame(STEP); const f = S.flak[0]; ok(f && Math.abs(Math.atan2(f.vy, f.vx) - Math.atan2(S.y - f.y, S.x - f.x)) < 0.01, 'towers aim at the plane');
    startLevel(3); calm(); S.dist = LEVELS[3].length + 1; updateGame(STEP); const dd = S.dist; run(0.5); ok(S.atFort && S.dist === dd && S.bases.length === 3, 'the map stops at the fortress'); S.bases = []; updateGame(STEP); ok(game.result && game.result.won, 'and the level is won when it falls');
    startLevel(0); calm(); S.dist = LEVELS[0].length; run(0.2); ok(game.result && game.result.won, 'reaching the end wins');
    startLevel(0); calm(); S.safe = 0; S.hearts = 1; hurt(); ok(game.result && !game.result.won, 'no hearts left ends the flight');
    startLevel(0); calm(); onPointer('down', 100, 500, 'mouse'); run(1.2); ok(Math.abs(S.x - 100) < 4 && Math.abs(S.y - 500) < 4 && S.shots.length > 0, 'dragging flies and fires'); onPointer('up'); ok(!S.auto, 'letting go stops');
    ok(starsFor(6, 10, 4) === 3 && starsFor(5, 10, 4) === 2 && starsFor(5, 10, 3) === 1, 'stars: arrive, bases, hearts');

    // ---------- Robot: keeps clear of everything for 0.8 s, then lines up a bomb or a shot ----------
    function play(l, seed) {
      random = makeRandom(seed); startLevel(l); keys.fire = true; let n = 0, move = [0, 0];
      while (game.state === 'playing' && n++ < 120 * 160) {
        if (n % 6 === 1) {
          const danger = S.flak.map(p => ({ ...p, r: 30 })).concat(S.planes.map(p => ({ x: p.x, y: p.y, vx: p.type === 'dart' ? p.vx : 0, vy: p.type === 'dart' ? 270 : p.type === 'scout' ? 135 : 0, r: AIR[p.type].r + 32 })));
          const goal = S.bases.map(b => ({ x: b.x, y: mapY(b.d) + RING + (S.atFort ? 0 : SCROLL * 0.6), b })).filter(g => g.y > 250 && g.y < H + 60 && mapY(g.b.d) > 0).sort((a, b) => b.y - a.y)[0];
          const gift = S.gifts[0], prey = S.planes.filter(p => p.y > 0 && p.y < S.y - 60).sort((a, b) => b.y - a.y)[0]; let best = -1e9;
          for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) {
            const len = Math.hypot(dx, dy) || 1; let v = 0;
            for (let t = 0.05; t <= 0.8; t += 0.075) { const x = clamp(S.x + dx / len * SPEED * t, 24, W - 24), y = clamp(S.y + dy / len * SPEED * t, 260, H - 36); for (const d of danger) { const gap = Math.hypot(d.x + d.vx * t - x, d.y + d.vy * t - y); if (gap < d.r) v -= (d.r - gap + 12) * (1.1 - t); } }
            const x = S.x + dx * 35, y = S.y + dy * 35;
            if (gift) v -= Math.hypot(gift.x - x, gift.y - y) * 0.06; else if (goal) v -= Math.hypot(goal.x - x, clamp(goal.y, 330, H - 60) - y) * 0.06; else v -= Math.abs((prey ? prey.x : W / 2) - x) * 0.05 + Math.abs(590 - y) * 0.03;
            if (v > best) { best = v; move = [dx, dy]; }
          }
          const land = S.dist + PLANE_LINE - S.y + RING + (S.atFort ? 0 : SCROLL * FALL); if (S.bases.some(b => Math.hypot(b.x - S.x, b.d - land) < 36)) dropBomb();
        }
        keys.left = move[0] < 0; keys.right = move[0] > 0; keys.up = move[1] < 0; keys.down = move[1] > 0; updateGame(STEP);
      }
      releaseControls(); return { stars: game.result ? game.result.stars : 0, h: S.hearts, b: Math.round(S.hit / S.total * 100) };
    }
    for (let l = 0; l < 10; l++) { const r = [1, 2, 3, 4, 5].map(s => play(l, s)); ok(r.filter(a => a.stars > 0).length >= 3 && r.some(a => a.stars === 3), `level ${l + 1}: robot stars ${r.map(a => a.stars).join(' ')}, hearts ${r.map(a => a.h).join(' ')}, bases % ${r.map(a => a.b).join(' ')}`); }
    startLevel(5); random = makeRandom(4); let k = 0; while (game.state === 'playing' && k++ < 120 * 120) updateGame(STEP); ok(game.result && game.result.stars < 3, 'a player who does nothing gets no three stars');
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
