// Tests for 26 · Swarm Garden (run with: npm test -- 26-swarm-garden)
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

    // ---------- Curves, waves, pools ----------
    const line = [[0, 0], [10, 0], [20, 0], [30, 0]]; ok(Math.abs(bezier(line, 0.5).x - 15) < 1e-9 && bezier(line, 0).x === 0 && bezier(line, 1).x === 30, 'a Bézier curve starts and ends in the right place');
    const legs = ['L', 'R', 'T'].map(s => wayIn(s, { x: 100, y: 90 })); ok(legs.every(l => l[0][3].join() === l[1][0].join() && l[1][3].join() === '100,90'), 'every way in is one unbroken curve that ends at home');
    ok(LEVELS.every(l => l.waves.every(w => w.every(q => /^[whmf]\d+@[LRTX]$/.test(q)))), 'every wave is written correctly');
    const p0 = shots.length; startLevel(0); for (let i = 0; i < 500; i++) { S.cool = 0; fire(); movePool(shots, 0.05); } ok(shots.length === p0, 'the pool never grows, however much you fire');
    startLevel(9); ok(S.bugs.length === 20 && S.bugs.every(b => b.home.x > 25 && b.home.x < W - 25), 'every bug has a place on the screen');
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    startLevel(0); S.dive = 99; run(6); ok(S.bugs.every(b => b.mode === 'line'), 'after a few seconds the swarm has lined up');
    S.dive = 0; updateGame(STEP); ok(S.bugs.some(b => b.mode === 'dive'), 'then one of them dives'); const dv = S.bugs.find(b => b.mode === 'dive'); S.dive = 99; S.safe = 99; run(5); ok(dv.mode === 'line', 'and flies back to its place');

    // ---------- Fighting ----------
    const shootAt = (b) => { shots.forEach(s => { s.live = false; }); launch(shots, b.x, b.y, 0, 0); updateGame(STEP); };
    startLevel(3); S.dive = 99; run(5); S.score = 0; const wv = S.bugs[0]; shootAt(wv); ok(!S.bugs.includes(wv) && S.score === 20, 'a wasp falls after one hit');
    startLevel(7); S.dive = 99; run(5); const hn = S.bugs[0]; shootAt(hn); shootAt(hn); ok(S.bugs.includes(hn), 'a hornet survives two hits'); shootAt(hn); ok(!S.bugs.includes(hn), 'but not three');
    startLevel(0); S.safe = 0; launch(stings, S.x, S.y, 0, 0); updateGame(STEP); ok(S.lives === 2 && S.safe > 0, 'a sting costs a life'); launch(stings, S.x, S.y, 0, 0); updateGame(STEP); ok(S.lives === 2, 'then you are safe for a moment');
    startLevel(0); S.pollen = [{ x: S.x, y: S.y }]; updateGame(STEP); ok(S.power === 2, 'pollen makes the shots stronger'); shots.forEach(s => { s.live = false; }); S.cool = 0; fire(); ok(shots.filter(s => s.live).length === 2, 'two shots at once');
    startLevel(0); S.bugs = []; run(1); ok(S.wave === 1 && S.bugs.length === 8, 'the next wave follows'); S.bugs = []; run(1); S.bugs = []; run(1); ok(game.result && game.result.won, 'after the last wave the level is won');
    startLevel(0); keys.left = keys.up = true; run(0.2); keys.left = keys.up = false; ok(S.x < W / 2 && S.y < 600 && Math.abs(Math.hypot(S.x - W / 2, S.y - 600) - PLAYER_SPEED * 0.2) < 3, 'flying diagonally is not faster');
    startLevel(0); onPointer('down', 50, 700, 'touch'); onPointer('move', 90, 690, 'touch'); run(0.4); ok(Math.abs(S.x - W / 2 - 40) < 2 && shots.some(s => s.live), 'a finger drags the ladybird from anywhere, and it fires');
    ok(starsFor(3, 10, 20) === 3 && starsFor(2, 10, 20) === 2 && starsFor(1, 30, 20) === 1, 'stars: waves, no life lost, time');

    // ---------- Robot: tries nine directions, looks 0.7 s ahead, keeps clear, then lines up a shot ----------
    function play(l, seed) {
      random = makeRandom(seed); startLevel(l); keys.fire = true; let n = 0, move = [0, 0];
      while (game.state === 'playing' && n++ < 120 * 240) {
        if (n % 5 === 1) {
          const danger = stings.filter(p => p.live).map(p => ({ x: p.x, y: p.y, vx: p.vx, vy: p.vy, r: 27 }));
          S.bugs.forEach(b => { if (b.y < 280 || (b.mode === 'enter' && b.t < 0)) return; danger.push({ x: b.x, y: b.y, vx: (b.x - (b.lx ?? b.x)) * 24, vy: (b.y - (b.ly ?? b.y)) * 24, r: 46 }); });
          S.bugs.forEach(b => { b.lx = b.x; b.ly = b.y; });
          let best = -1e9; const targets = S.bugs.filter(b => b.t >= 0 || b.mode === 'line');
          for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) {
            const len = Math.hypot(dx, dy) || 1; let v = 0;
            for (let t = 0.05; t <= 0.7; t += 0.065) { const x = clamp(S.x + dx / len * PLAYER_SPEED * t, 22, W - 22), y = clamp(S.y + dy / len * PLAYER_SPEED * t, 420, H - 40); for (const d of danger) { const gap = Math.hypot(d.x + d.vx * t - x, d.y + d.vy * t - y); if (gap < d.r) v -= (d.r - gap + 12) * (1 - t); } }
            const x = S.x + dx * 40, y = S.y + dy * 40, pol = S.pollen[0];
            const near = Math.min(400, ...targets.map(b => Math.abs(b.x - x) + Math.abs(b.y - y) * 0.05)); v -= near * 0.05 + Math.abs(y - 610) * 0.03; if (pol) v -= Math.hypot(pol.x - x, pol.y - y) * 0.05;
            if (v > best) { best = v; move = [dx, dy]; }
          }
        }
        keys.left = move[0] < 0; keys.right = move[0] > 0; keys.up = move[1] < 0; keys.down = move[1] > 0; updateGame(STEP);
      }
      releaseControls(); return { stars: game.result ? game.result.stars : 0, time: Math.round(S.time), lives: S.lives };
    }
    for (let l = 0; l < 10; l++) { const r = [1, 2, 3, 4, 5].map(s => play(l, s)); ok(r.filter(a => a.stars > 0).length >= 3 && r.some(a => a.stars === 3), `level ${l + 1}: robot stars ${r.map(a => a.stars).join(' ')}, lives ${r.map(a => a.lives).join(' ')}, seconds ${r.map(a => a.time).join(' ')} (par ${LEVELS[l].par})`); }
    startLevel(2); let k = 0; while (game.state === 'playing' && k++ < 120 * 200) updateGame(STEP); ok(game.result && !game.result.won, 'a player who does nothing loses');
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
