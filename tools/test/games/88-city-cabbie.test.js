// Tests for 88 · City Cabbie (run with: npm test -- 88-city-cabbie)
(async function () {
  try {
    // ---------- Screens, saving and pausing (every game has the same shell) ----------
    localStorage.clear(); loadProgress(); TIMING.ending = 0.05;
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
    const frozen = S.time; await sleep(120);
    ok(S.time === frozen, 'nothing moves while paused');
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
    const saved = JSON.parse(localStorage.getItem('retroverse:' + INFO.id)); ok(saved.version === 1 && saved.unlocked === 2 && saved.levels['1'].stars === 2, 'the save has the shared format');
    loadProgress(); ok(progress.unlocked === 2 && progress.levels[1].best === 123, 'progress is loaded again');
    localStorage.setItem(STORAGE_KEY, '{"version":1,"unlocked":"x","levels":{"1":{"stars":99}}}'); loadProgress();
    ok(progress.unlocked === 1 && progress.levels[1].stars === 3, 'odd values in a save are repaired');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); updateGame(STEP); drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');
    game.silent = true;   // no sounds or particles while the robots play
    const run = (s) => { for (let i = 0; i < Math.round(s * 120) && game.state === 'playing'; i++) updateGame(STEP); };
    const free = () => { for (const k in keys) keys[k] = false; };
    // ---------- Driving ----------
    startLevel(0); const x0 = S.car.x;
    keys.up = true; run(1); free(); ok(S.car.x > x0 + 80 && S.car.v > 150, 'the cab drives forward');
    keys.down = true; run(2); free(); ok(S.car.v < -50, 'brake, then reverse');
    startLevel(0); keys.up = true; keys.right = true; run(0.5); free(); ok(S.car.a > 0.5, 'and it steers');
    startLevel(0); S.car.a = Math.PI / 2; keys.up = true; run(2); free(); ok(S.car.y <= S.height - R && S.bumps >= 1, 'the edge of town stops the cab and counts a bump ' + S.bumps);
    startLevel(0); onPointer('down', S.car.x - S.cam.x + 160, S.car.y - S.cam.y); const px = S.car.x; run(1); ok(S.car.x > px + 80, 'holding ahead of the cab drives there'); onPointer('up', 0, 0); ok(S.mouse === null, 'and letting go stops asking');
    startLevel(0); const f = S.fares[0]; S.car.x = f.from.x; S.car.y = f.from.y; run(0.6); ok(S.riding && target() === f.to, 'stopping beside a passenger lets them in');
    S.car.x = f.to.x; S.car.y = f.to.y; run(0.6); ok(!S.riding && S.fare === 1 && S.score >= 100, 'and dropping them off pays');
    startLevel(0); S.time = LEVELS[0].limit - 0.01; run(0.1); ok(game.result && !game.result.won, 'running out of time loses');
    startLevel(6); S.fuel = 1; keys.up = true; run(3); free(); ok(game.result && !game.result.won && /tank/.test(game.result.reason), 'an empty tank loses');
    startLevel(6); S.fuel = 100; S.car.x = S.pump.x; S.car.y = S.pump.y; run(1); ok(S.fuel > 2000, 'the pump fills the tank');
    startLevel(5); const p = S.puddles[0]; S.car.x = p.x; S.car.y = p.y; S.car.v = 150; S.car.slip = -1; updateGame(STEP); ok(S.car.slip > 0, 'a puddle makes the wheels slide');
    ok(starsFor(0, 10, LEVELS[0]) === 3 && starsFor(9, 10, LEVELS[0]) === 2 && starsFor(9, 999, LEVELS[0]) === 1, 'stars: fares, care, speed');

    // ---------- A robot driver plays every shift ----------
    const G = 16;
    const findPath = (from, to, avoid) => {
      const cols = Math.ceil(S.width / G), rows = Math.ceil(S.height / G);
      const cost = (cx, cy) => {
        const x = cx * G + G / 2, y = cy * G + G / 2;
        if (hitsSolid(x, y, R + 4)) return 0;
        return hitsSolid(x, y, R + 22) ? 4 : 1;
      };
      const id = (x, y) => y * cols + x;
      const start = id(Math.floor(from.x / G), Math.floor(from.y / G)), end = id(Math.floor(to.x / G), Math.floor(to.y / G));
      const dist = new Map([[start, 0]]), back = new Map(), open = [[0, start]];
      while (open.length) {
        let k = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[k][0]) k = i;
        const [, at] = open.splice(k, 1)[0];
        if (at === end) break;
        const ax = at % cols, ay = Math.floor(at / cols);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
          const x = ax + dx, y = ay + dy;
          if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
          const c = cost(x, y); if (!c) continue;
          const d = dist.get(at) + c * Math.hypot(dx, dy), n = id(x, y);
          if (dist.has(n) && dist.get(n) <= d) continue;
          dist.set(n, d); back.set(n, at);
          open.push([d + Math.hypot(x - end % cols, y - Math.floor(end / cols)), n]);
        }
      }
      if (!back.has(end) && start !== end) return null;
      const path = [{ x: to.x, y: to.y }];
      for (let n = back.get(end); n !== undefined && n !== start; n = back.get(n)) path.unshift({ x: (n % cols) * G + G / 2, y: Math.floor(n / cols) * G + G / 2 });
      return path;
    };
    const play = () => {
      let path = null, goal = null, at = 0, still = 0, back = 0;
      while (game.state === 'playing') {
        const car = S.car, t = target();
        if (t !== goal) { goal = t; path = findPath(car, t); at = 0; if (!path) return 'no way to the target'; }
        // the next few points of the path
        let best = at, bd = 1e9;
        for (let i = at; i < Math.min(path.length, at + 20); i++) { const d = Math.hypot(path[i].x - car.x, path[i].y - car.y); if (d < bd) { bd = d; best = i; } }
        at = best;
        if (bd > 60) { path = findPath(car, t) || path; at = 0; }
        const aim = path[Math.min(path.length - 1, at + 3)], later = path[Math.min(path.length - 1, at + 8)];
        const diff = angleDiff(Math.atan2(aim.y - car.y, aim.x - car.x), car.a);
        const bend = Math.abs(angleDiff(Math.atan2(later.y - aim.y, later.x - aim.x), car.a));
        const dist = Math.hypot(t.x - car.x, t.y - car.y);
        let want = Math.min(200, Math.max(30, dist * 1.4));
        if (bend > 0.5 || Math.abs(diff) > 0.4) want = Math.min(want, 85);
        if (Math.abs(diff) > 1.1) want = Math.min(want, 40);
        if (dist < 24) want = 0;
        if (S.traffic.some(o => inFront(car, car.a, o, 66))) want = 0;
        free();
        if (back > 0) { back -= STEP; keys.down = true; keys.left = diff > 0; keys.right = diff < 0; }
        else {
          if (car.v < want) keys.up = true; else if (car.v > want + 12) keys.down = car.v > 0;
          keys.left = diff < -0.06; keys.right = diff > 0.06;
          still = want > 0 && Math.abs(car.v) < 12 ? still + STEP : Math.abs(car.v) < 2 && dist >= 40 ? still + STEP : 0;
          if (still > 1) { back = 0.7; still = 0; path = null; goal = null; }
        }
        updateGame(STEP);
      }
      free();
      return '';
    };
    for (let l = 0; l < 10; l++) {
      startLevel(l);
      const why = play();
      ok(game.result && game.result.won && game.result.stars === 3, `level ${l + 1} can be finished with three stars (${why} ${S.time.toFixed(1)} s, par ${LEVELS[l].par}, bumps ${S.bumps}/${LEVELS[l].bumps}, carried ${S.fare}/${LEVELS[l].fares})`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
