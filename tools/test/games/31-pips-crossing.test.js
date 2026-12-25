// Tests for 31 · Pip’s Crossing (run with: npm test -- 31-pips-crossing)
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

    // ---------- Rows ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const plain = (type, over) => ({ type, dir: 1, bushes: [], berry: -1, count: 0, color: 0, start: 0, speed: 60, w: 58, ...over });
    const field = (...rows) => { startLevel(0); S.rows = [plain('g'), ...rows, plain('g'), plain('g')]; S.berries = 0; S.x = columnX(4); };
    ok(LEVELS.every(l => /^gg[grwlt]+gg$/.test(l.rows)), 'every level starts and ends on grass');
    ok(LEVELS.every((l, i) => { startLevel(i); return S.rows.every((r, k) => !r.bushes.length || !S.rows[k - 1] || !S.rows[k - 1].bushes.length); }), 'two rows of bushes never touch, so there is always a way');
    const rr = plain('r', { count: 3 }); const a = things(rr, 0), b = things(rr, 0.5); ok(Math.abs(b[0] - a[0] - 30) < 1e-9 && things(rr, 1e4).every(x => x >= -130 && x < W + 130), 'cars are a formula of the time, and come round again');

    // ---------- Hopping ----------
    field(plain('g')); press('ArrowUp'); run(0.2); ok(S.row === 1 && S.x === columnX(4), 'one press is one hop'); press('ArrowLeft'); press('ArrowUp'); run(0.4); ok(S.row === 2 && S.x === columnX(3), 'a second hop is remembered');
    field(plain('g', { bushes: [4] })); press('ArrowUp'); run(0.2); ok(S.row === 0, 'bushes are in the way');
    field(plain('r', { count: 1, start: 130 + W / 2 - 5, speed: 1 })); hop('up'); run(0.2); ok(S.lives === 2 && S.tumble > 0, 'a car knocks Pip over'); run(1); ok(S.row === 0 && S.tumble <= 0, 'he starts again on the last grass');
    field(plain('w', { count: 1, start: 130 + columnX(4), w: 150, speed: 40 })); hop('up'); run(0.2); const lx = S.x; run(0.5); ok(S.row === 1 && S.x > lx + 15, 'a log carries Pip along'); run(8); ok(S.lives === 2, 'but not over the edge');
    field(plain('w', { count: 1, start: 130 + columnX(0), w: 90, speed: 1 })); hop('up'); run(0.2); ok(S.lives === 2 && S.why === 'Splash!', 'no log, no luck');
    ok(padHeight(0, 1) === 1 && padHeight(0, 5) === 0.6 && padHeight(0, 5.7) === 0 && padHeight(-1, 1) === 0, 'lily pads tremble, then sink');
    const tr = plain('t', { wait: 4, speed: 900 }); ok(!train(tr, 1).warn && train(tr, 3).warn && train(tr, 3).x === null && train(tr, 4.3).x > 0, 'the light warns before the train comes'); field(tr); S.time = 4.2; hop('up'); run(0.3); ok(S.lives === 2, 'trains are not to be argued with');
    field(plain('g', { berry: 4 })); S.berries = 1; hop('up'); run(0.2); ok(S.taken === 1, 'strawberries are picked up'); hop('up'); run(0.2); hop('up'); run(0.2); ok(game.result && game.result.stars === 3, 'home with every strawberry: three stars');
    field(plain('g')); S.lives = 1; fail('test'); ok(game.result && !game.result.won, 'after three tumbles Pip needs a rest');
    field(plain('g')); onPointer('down', 100, 300); onPointer('up', 104, 300); run(0.2); ok(S.row === 1, 'a tap hops forward'); onPointer('down', 200, 300); onPointer('up', 120, 310); run(0.2); ok(S.x === columnX(3), 'a swipe hops sideways');
    ok(starsFor(3, 3, 3, 20, 30) === 3 && starsFor(3, 3, 2, 20, 30) === 2 && starsFor(2, 3, 3, 31, 30) === 1, 'stars: home, strawberries, quick and careful');

    // ---------- Robot: searches the next seconds, step by step, because every lane is a formula ----------
    function safe(row, x, time) { const old = [S.time, S.x]; S.time = time; S.x = x; const r = S.rows[row]; const good = r.type === 'w' ? onLog(r) && x > 8 && x < W - 8 : r.type === 'l' ? padHeight(r.pads[columnOf(x)], time) > 0 : !hitBy(r); [S.time, S.x] = old; return good; }
    function plan() {
      const dt = 0.15; const goalBerry = []; S.rows.forEach((r, i) => { if (r.berry >= 0 && i >= S.safeRow && i < S.row + 12) goalBerry.push(i); });
      const first = goalBerry[0]; let open = [{ row: S.row, x: S.x, t: S.time, path: [] }], best = open[0], value = -1e9; const seen = new Set();
      const worth = n => first === undefined ? n.row * 10 : -Math.abs(first - n.row) * 10 - Math.abs(columnX(S.rows[first].berry) - n.x) / CELL * 3;
      for (let depth = 0; depth < 34 && open.length; depth++) {
        const next = [];
        for (const n of open) for (const d of ['up', 'left', 'right', null, 'down']) {
          let row = n.row + (d === 'up' ? 1 : d === 'down' ? -1 : 0), x = n.x + (d === 'left' ? -CELL : d === 'right' ? CELL : 0); const to = S.rows[row]; if (!to || row < 0 || row < Math.floor(S.camera) || x < 12 || x > W - 12) continue;
          if (d && to.type !== 'w') x = columnX(columnOf(x)); if (d && to.bushes.includes(columnOf(x))) continue; const t = n.t + dt; let good = true;
          if (!d && to.type === 'w') x += to.speed * to.dir * dt;
          for (const q of d ? [0.07, 0.1, 0.13, 0.15] : [0.05, 0.1, 0.15]) good = good && (d && q < 0.13 && (to.type === 'w' || to.type === 'l') ? true : safe(row, d && to.type === 'w' ? x + to.speed * to.dir * (q - 0.13) : !d && to.type === 'w' ? x - to.speed * to.dir * (dt - q) : x, n.t + q));
          if (!good) continue; if (d && to.type === 'w') x += to.speed * to.dir * 0.02;
          const key = row + '|' + Math.round(x / 13) + '|' + depth; if (seen.has(key)) continue; seen.add(key); const node = { row, x, t, path: n.path.concat([d]) }; next.push(node);
          const v = worth(node) - depth * 0.8 - (to.type === 'g' ? 0 : 6); if (v > value) { value = v; best = node; }
          if (first !== undefined && row === first && columnOf(x) === S.rows[first].berry && d) return node.path;
        }
        next.sort((p, q) => worth(q) - worth(p)); open = next.slice(0, 140);
      }
      return best.path;
    }
    function play(l, seed, limit) {
      random = makeRandom(seed); if (l === 'extra') startExtra(); else startLevel(l); let n = 0, path = [];
      while (game.state === 'playing' && n++ < 18 / 2 * limit) { if (S.tumble > 0) { path = []; for (let i = 0; i < 18; i++) updateGame(STEP); continue; } if (!path.length) path = plan().slice(0, 6); const d = path.shift(); if (d) hop(d); for (let i = 0; i < 18 && game.state === 'playing'; i++) updateGame(STEP); }
      return { stars: game.result ? game.result.stars : 0, t: Math.round(S.time), lives: S.lives, best: S.best };
    }
    for (let l = 0; l < 10; l++) { const r = [1, 2, 3, 4].map(s => play(l, s, 200)); ok(r.filter(a => a.stars > 0).length >= 3 && r.some(a => a.stars === 3), `level ${l + 1}: robot stars ${r.map(a => a.stars).join(' ')}, seconds ${r.map(a => a.t).join(' ')} (par ${LEVELS[l].par}), tries ${r.map(a => a.lives).join(' ')}`); }
    const e = [1, 2].map(s => play('extra', s, 120).best); ok(Math.max(...e) > 60, 'Endless walk: the robot gets ' + e.join(', ') + ' rows far');
    startExtra(); run(40); ok(game.result && !game.result.won, 'in the endless walk you cannot sit and wait');
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
