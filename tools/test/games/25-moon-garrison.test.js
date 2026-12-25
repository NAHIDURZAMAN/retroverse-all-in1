// Tests for 25 · Moon Garrison (run with: npm test -- 25-moon-garrison)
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

    // ---------- Setting up ----------
    ok(Object.values(PICTURES).every(f => f.every(p => p.every(r => r.length === p[0].length && /^[.#]+$/.test(r)))), 'every picture has equal rows');
    ok(LEVELS.every(l => l.rows.every(r => r.length === l.rows[0].length && /^[abcd.]+$/.test(r))), 'every formation is written correctly');
    startLevel(3); ok(S.invaders.length === 9 + 7 + 5 + 3 + 1, 'empty places stay empty'); startLevel(5); ok(S.walls.length === 0, 'No Cover has no walls');

    // ---------- Rules ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    startLevel(0); S.bomb = 99; const x0 = S.invaders[0].x, y0 = S.invaders[0].y; run(1); ok(S.invaders[0].x > x0 && S.invaders[0].y === y0, 'the block marches sideways'); run(9); ok(S.invaders[0].y > y0 && S.dir === -1, 'at the edge it steps down and turns');
    const slow = marchSpeed(); S.invaders.length = 3; ok(marchSpeed() > slow * 2.5, 'the last few invaders are much faster');
    startLevel(0); press(' '); ok(S.shots.length === 1 && S.fired === 1, 'Space fires'); fire(); ok(S.shots.length === 1, 'the cannon needs a moment to reload'); S.cool = 0; fire(); S.cool = 0; fire(); ok(S.shots.length === 2, 'only two shots at once');
    const shootAt = (v) => { S.shots = [{ x: v.x, y: v.y + 6 }]; S.fired++; updateGame(STEP); };
    startLevel(1); const b = S.invaders.find(v => v.type === 'b'); shootAt(b); ok(S.invaders.includes(b) && b.hp === 1, 'a shell survives the first hit'); shootAt(b); ok(!S.invaders.includes(b) && S.score === 25, 'and falls to the second');
    startLevel(4); shootAt(S.invaders.find(v => v.type === 'd')); ok(S.mites.length === 2, 'a splitter becomes two mites');
    startLevel(0); const n = S.walls.length; S.bombs = [{ x: S.walls[0].x, y: WALL_Y - 5, vx: 0, vy: 200 }]; run(0.1); ok(S.walls.filter(w => w.on).length < n && S.bombs.length === 0, 'walls stop bombs and lose blocks');
    startLevel(0); S.safe = 0; S.bombs = [{ x: S.x, y: CANNON_Y - 5, vx: 0, vy: 200 }]; updateGame(STEP); ok(S.lives === 2 && S.safe > 0, 'a bomb costs a cannon'); S.bombs = [{ x: S.x, y: CANNON_Y - 5, vx: 0, vy: 200 }]; updateGame(STEP); ok(S.lives === 2, 'the new cannon is safe for a moment');
    startLevel(0); S.ufo = { x: 300, y: 36, dir: 1 }; shootAt(S.ufo); ok(!S.ufo && S.rapid > 0 && S.score === 100, 'the saucer gives rapid fire');
    startLevel(0); S.invaders[0].y = CANNON_Y; updateGame(STEP); ok(game.result && !game.result.won, 'landing invaders end the level');
    startLevel(0); onPointer('down', 100, 500, 'touch'); run(0.3); ok(S.x < W / 2 - 60 && S.fired > 0, 'dragging moves and fires'); onPointer('up', 100, 500, 'touch'); const px = S.x; run(0.2); ok(S.x === px, 'letting go stops');
    startLevel(0); keys.right = true; run(0.2); keys.right = false; ok(S.x > W / 2 + 50, 'the arrow keys move');
    ok(starsFor(3, 0.6) === 3 && starsFor(2, 0.7) === 2 && starsFor(1, 0.2) === 1, 'stars: clear, no cannon lost, accuracy');

    // ---------- Robot: leads its shots and steps out of the way ----------
    function play(l, seed) {
      random = makeRandom(seed); startLevel(l); let n = 0, aim = S.x;
      while (game.state === 'playing' && n++ < 120 * 170) {
        if (n % 4 === 1) {
          const all = [...S.bombs.map(b => ({ x: b.x, y: b.y, vx: b.vx, vy: b.vy, r: 26 })), ...S.mites.map(m => ({ x: m.x, y: m.y, vx: m.side * Math.cos(m.time * 2.2) * 75, vy: 92, r: 32 }))];
          const risk = (x) => { let bad = 0; for (const b of all) { const t = (CANNON_Y - b.y) / b.vy; if (t < -0.08 || t > 1.1) continue; const at = clamp(b.x + b.vx * Math.max(t, 0), 0, W), d = Math.abs(at - x), go = Math.abs(x - S.x) / CANNON_SPEED; if (d < b.r) bad += 3 + (1.1 - t) * 3; if (go > t && (b.x - x) * (b.x - S.x) < 0) bad += 2; } return bad; };
          let bestX = S.x, best = 1e9; const targets = [...S.mites.map(m => ({ x: m.x, y: m.y, m: 1 })), ...S.invaders];
          const lead = (v) => v.x + (v.m ? 0 : marchSpeed() * S.dir * (CANNON_Y - v.y) / 560);
          for (let x = 26; x <= W - 26; x += 9) { const cover = Math.min(...targets.map(v => Math.abs(lead(v) - x) + (CANNON_Y - v.y) * 0.05 + Math.abs(v.x - S.x) * 0.25), 999); const c = risk(x) * 220 + cover + Math.abs(x - S.x) * 0.12; if (c < best) { best = c; bestX = x; } }
          aim = bestX;
          // Fire only when something will be there when the shot arrives, and no wall is in the way
          const hit = targets.some(v => Math.abs(lead(v) - S.x) < 12), wall = S.walls.some(b => b.on && Math.abs(b.x + 3.5 - S.x) < 7);
          keys.fire = hit && !wall;
        }
        keys.left = aim < S.x - 3; keys.right = aim > S.x + 3; updateGame(STEP);
      }
      releaseControls(); return { stars: game.result ? game.result.stars : 0, left: S.invaders.length, time: Math.round(S.time), acc: Math.round(accuracy() * 100) };
    }
    for (let l = 0; l < 10; l++) { const r = [1, 2, 3, 4, 5].map(s => play(l, s)); ok(r.filter(a => a.stars > 0).length >= 3 && r.some(a => a.stars === 3), `level ${l + 1}: robot stars ${r.map(a => a.stars).join(' ')}, seconds ${r.map(a => a.time).join(' ')}, accuracy ${r.map(a => a.acc).join(' ')}, left ${r.map(a => a.left).join(' ')}`); }
    startLevel(0); S.lives = 9; let k = 0; while (game.state === 'playing' && k++ < 120 * 400) updateGame(STEP); ok(game.result && !game.result.won, 'a player who does nothing loses');
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
