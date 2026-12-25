// Tests for 23 · Marble Descent (run with: npm test -- 23-marble-descent)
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

    // ---------- Making the shaft ----------
    random = makeRandom(9); let bad = 0, spikes = 0;
    LEVELS.forEach((l, i) => {
      startLevel(i); const all = new Set(S.ledges); while (S.rows < l.floors) { addRow(); S.ledges.forEach(a => all.add(a)); }
      let prev = null; for (let r = 0; r < l.floors; r++) {
        const row = [...all].filter(a => a.row === r), good = row.filter(a => a.type !== 'spike'); spikes += row.length - good.length;
        if (good.length !== 1) bad++; const mid = good[0].x + good[0].w / 2; if (prev !== null && Math.abs(mid - prev) > 171) bad++; prev = mid;
      }
      const goal = [...all].filter(a => a.type === 'goal'); if (goal.length !== 1 || goal[0].row !== l.floors) bad++;
    });
    ok(bad === 0 && spikes > 20, 'every row has one safe ledge within reach, also next to thorns (' + spikes + ' thorn ledges)');

    // ---------- Rolling and landing ----------
    const run = (seconds, fn) => { for (let i = 0; i < seconds * 120 && game.state === 'playing'; i++) { if (fn) fn(); updateGame(STEP); } };
    startLevel(0); run(0.5); ok(S.on && Math.abs(S.y - (S.on.y - R)) < 1e-6, 'the marble rests on its ledge and rises with it');
    keys.right = true; run(0.8); keys.right = false; ok(!S.on || S.on.row > 0, 'rolling right goes over the edge'); 
    startLevel(0); S.x = 60; S.on = null; keys.left = true; run(0.5); keys.left = false; ok(S.x >= WALL + R, 'the walls hold the marble');
    startLevel(0); onPointer('down', 400, 300); ok(S.touch === 1, 'holding the right half rolls right'); onPointer('move', 50, 300); ok(S.touch === -1, 'sliding to the left half rolls left'); onPointer('up', 50, 300); ok(S.touch === 0, 'letting go stops');
    const drop = (type) => { startLevel(0); S.ledges = [{ x: 180, y: 400, w: 120, type, row: 1, time: -1 }]; S.x = 240; S.y = 360; S.on = null; S.vy = 0; S.safe = 0; for (let i = 0; i < 60 && S.floor === 0; i++) updateGame(STEP); return S.ledges[0]; };
    drop('stone'); ok(S.floor === 1 && S.score === 10, 'landing on a new floor scores 10');
    drop('spike'); ok(S.lives === 2, 'thorns cost a life'); drop('spring'); ok(S.vy < 0 && !S.on, 'springs throw the marble up');
    const cr = drop('crumble'); run(0.7); ok(!S.ledges.includes(cr) && !S.on, 'cracked ice breaks'); drop('right'); const bx = S.x; run(0.3); ok(S.x > bx + 20, 'belts carry the marble');
    drop('goal'); ok(game.result && game.result.won, 'solid ground finishes the level');
    startLevel(0); S.y = 30; S.on = null; updateGame(STEP); ok(S.lives === 2 && S.safe > 0 && S.y > 150, 'icicles cost a life and the marble comes back lower down');
    startLevel(0); S.y = H + 40; S.on = null; updateGame(STEP); ok(S.lives === 2 && S.y < H, 'so does falling out of the picture');
    ok(starsFor(3, 6, 10) === 3 && starsFor(2, 6, 10) === 2 && starsFor(1, 1, 10) === 1, 'stars: bottom, no life lost, gems');

    // ---------- Robot: roll off the edge nearest to the next safe ledge, then steer onto it ----------
    function play(l, seed) {
      random = makeRandom(seed); if (l === 'extra') startExtra(); else startLevel(l); let n = 0;
      while (game.state === 'playing' && n++ < 120 * 200) {
        // Right after a spring, roll away from it instead of landing on it again
        const last = S.on || S.ledges.find(a => a.type === 'spring' && a.row === S.floor && a.y > S.y), row = last ? last.row : S.floor;
        const below = S.ledges.filter(a => a.type !== 'spike' && a.y > S.y + R + 2 && (last ? a.row > row : true)).sort((a, b) => a.y - b.y);
        const target = below[0]; let goal = W / 2;
        if (target) {
          const mid = target.type === 'goal' ? S.x : target.x + target.w / 2;
          if (last) { const left = last.x - R - 6, right = last.x + last.w + R + 6; goal = left < WALL + R ? right : right > W - WALL - R ? left : Math.abs(left - mid) < Math.abs(right - mid) ? left : right; if (S.on && S.y > 330 && S.on.time < 0 && S.on.type === 'stone' && target.y > H - 50) goal = S.x; }
          else { const gem = S.gems.find(g => g.y > S.y && g.y < target.y && Math.abs(g.x - mid) < target.w / 2 - 6); goal = gem ? gem.x : mid; }
        }
        const stop = S.x + S.vx * Math.abs(S.vx) / (2 * ROLL) ; keys.left = stop > goal + 4; keys.right = stop < goal - 4; updateGame(STEP);
      }
      keys.left = keys.right = false; return { stars: game.result ? game.result.stars : 0, floor: S.floor };
    }
    for (let l = 0; l < 10; l++) { const r = [1, 2, 3, 4, 5, 6].map(s => play(l, s)); ok(r.filter(a => a.stars > 0).length >= 3 && r.some(a => a.stars === 3), `level ${l + 1}: robot stars ${r.map(a => a.stars).join(' ')}`); }
    const e = [1, 2, 3].map(s => play('extra', s).floor); ok(Math.max(...e) > 30, 'Bottomless shaft: the robot reaches floors ' + e.join(', '));
    startLevel(0); run(60); ok(!game.result.won, 'doing nothing loses the level');
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
