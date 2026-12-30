// Tests for 131 · Penguin Push (run with: npm test -- 131-penguin-push)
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

    // ---------- The maps ----------
    ok(LEVELS.every(l => l.map.length === ROWS && l.map.every(r => r.length === COLS && /^[.IXPsfc]+$/.test(r))), 'every map is 11 × 13 and uses known letters');
    ok(LEVELS.every(l => l.map.join('').split('P').length === 2 && /[sfc]/.test(l.map.join(''))), 'each has one penguin and some crabs');

    // ---------- The rules, on a small made-up floe ----------
    const run = (s) => { for (let i = 0; i < Math.round(s * 120) && game.state === 'playing'; i++) updateGame(STEP); };
    const floe = (put = {}) => {
      startLevel(0); S.foes = []; S.safe = 0; S.grid = Array.from({ length: ROWS }, () => Array(COLS).fill('.'));
      S.hero = walker(2, 6, WADDLE); S.face = 'right'; for (let c = 0; c < COLS; c++) S.grid[12][c] = 'I';
      S.foes.push(crab(10, 0, 's', 0)); Object.assign(S, put);
    };
    const crab = (c, r, type = 's', speed = 2) => ({ ...walker(c, r, speed), type, home: [c, r], dead: false, last: null, stuck: 0, chip: 0, target: null });
    floe(); press('ArrowRight'); run(0.4); keys.right = false; ok(S.hero.c >= 3, 'the penguin waddles');
    floe(); S.grid[6][3] = 'I'; press('ArrowRight'); run(0.3); keys.right = false; ok(S.hero.c === 2 && S.face === 'right', 'ice is solid: walking into it only turns you');
    press(' '); run(1.5); ok(S.grid[6][10] === 'I' && S.grid[6][3] === '.', 'Space shoves a block and it slides to the edge');
    floe(); S.grid[6][3] = 'I'; S.grid[6][7] = 'X'; shove(); run(1); ok(S.grid[6][6] === 'I', 'it stops in front of a rock');
    floe(); S.grid[6][3] = 'I'; S.grid[6][4] = 'I'; shove(); ok(S.grid[6][3] === '.' && !S.slides.length && S.grid[6][4] === 'I', 'a block with something behind it shatters');
    floe(); S.grid[6][3] = 'I'; const a = crab(5, 6, 's', 0), b = crab(8, 6, 's', 0); S.foes.push(a, b); shove(); run(1.2); ok(a.dead && b.dead && S.score === 600, 'a sliding block flattens crabs, more points for two');
    floe(); const w = crab(6, 0, 's', 2); for (const [c, r] of [[5, 0], [7, 0], [6, 1]]) S.grid[r][c] = 'I'; S.foes.push(w); run(1); ok(!w.dead, 'a walled-in crab waits a moment'); run(1); ok(w.dead, 'and then gives up');
    floe(); const ch = crab(6, 0, 'c', 2); for (const [c, r] of [[5, 0], [7, 0], [6, 1]]) S.grid[r][c] = 'I'; S.foes.push(ch); run(2); ok(!ch.dead && [S.grid[0][5], S.grid[0][7], S.grid[1][6]].includes('.'), 'a chipper breaks its way out');
    floe(); S.foes = [crab(10, 6, 's', 2)]; S.level = { ...S.level, wits: 1 }; run(1); ok(S.foes[0].x < 8.5, 'crabs come after you');
    floe(); S.foes.push(crab(2, 6, 's', 0)); run(0.05); ok(S.lives === 2 && S.lost === 1, 'a crab pinches the penguin');
    floe({ lives: 1 }); S.foes.push(crab(2, 6, 's', 0)); run(0.05); ok(game.result && !game.result.won, 'three times and it is over');
    floe(); S.grid[6][3] = 'I'; S.foes = [crab(6, 6, 's', 0)]; shove(); run(1); ok(game.result && game.result.won && game.result.stars === 3, 'the last crab wins the level');
    floe(); S.grid[12].fill('.'); run(8); ok(S.grid.flat().includes('I'), 'new ice freezes when there is too little');
    startLevel(0); S.hero = walker(1, 2, WADDLE); onPointer('down', px(1), py(1), 'touch'); ok(S.face === 'up' && S.grid[1][1] === '.', 'tapping the block next to you shoves it'); onPointer('up', 0, 0, 'touch');
    startLevel(0); onPointer('down', px(S.hero.x + 2), py(S.hero.y), 'touch'); ok(S.touchDir === 'right', 'a finger steers'); onPointer('up', 0, 0, 'touch'); run(0.5); ok(S.hero.c === S.start[0] + 1, 'a tap takes one step');
    ok(starsFor(0, 50, 60) === 3 && starsFor(1, 50, 60) === 2 && starsFor(2, 70, 60) === 1, 'stars: crabs, lives, time');

    // ---------- Robot: stand behind a block that points at a crab, shove when one is in the lane ----------
    function steer() {
      const h = S.hero;
      for (const d in DIRS) keys[d] = false;
      if (h.moving) return;
      const live = S.foes.filter(f => !f.dead);
      const near = (c, r) => live.reduce((sum, f) => { const k = Math.abs(f.x - c) + Math.abs(f.y - r); return sum + (k < 2.5 ? (2.5 - k) * 8 : 0); }, 0);
      const shots = [];
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        if (S.grid[r][c] !== 'I') continue;
        for (const [d, [dc, dr]] of Object.entries(DIRS)) {
          if (!free(c - dc, r - dr) || !free(c + dc, r + dr)) continue;
          let gap = 99, hit = false;
          for (let i = 1; free(c + dc * i, r + dr * i); i++) for (const f of live) {
            const k = Math.abs(f.x - c - dc * i) + Math.abs(f.y - r - dr * i);
            // will it still be there when the block arrives?
            const later = i / SLIDE * f.speed;
            const fx = f.moving ? f.x + (f.tc - f.c) * later : f.x, fy = f.moving ? f.y + (f.tr - f.r) * later : f.y;
            if (Math.abs(fx - c - dc * i) < 0.55 && Math.abs(fy - r - dr * i) < 0.55) hit = true;
            gap = Math.min(gap, k);
          }
          shots.push({ c: c - dc, r: r - dr, d, gap, hit });
        }
      }
      const now = shots.find(s => s.hit && s.c === h.c && s.r === h.r);
      if (now) { S.face = now.d; shove(); return; }
      const best = new Map([[h.c + ',' + h.r, { cost: 0, first: null }]]);
      const open = [{ c: h.c, r: h.r, cost: 0, first: null }];
      while (open.length) {
        open.sort((p, q) => p.cost - q.cost);
        const p = open.shift();
        for (const [d, [dc, dr]] of Object.entries(DIRS)) {
          const c = p.c + dc, r = p.r + dr, k = c + ',' + r;
          if (!free(c, r)) continue;
          const cost = p.cost + 1 + near(c, r);
          if (!best.has(k) || cost < best.get(k).cost) { const n = { c, r, cost, first: p.first || d }; best.set(k, n); open.push(n); }
        }
      }
      let goal = null, value = 1e9;
      for (const s of shots) {
        const way = best.get(s.c + ',' + s.r);
        if (!way) continue;
        const v = way.cost + (way.cost ? 0 : near(h.c, h.r)) + s.gap * 3 - (s.hit ? 8 : 0);
        if (v < value) { value = v; goal = way; }
      }
      let dir = goal && goal.first;
      // Nothing to walk to: break a way out towards the crabs
      if (!goal) { const d = Object.keys(DIRS).find(x => cellAt(h.c + DIRS[x][0], h.r + DIRS[x][1]) === 'I'); if (d) { S.face = d; shove(); } }
      if (dir) { keys[dir] = true; S.want = dir; }
    }
    function play(l, seed) {
      random = makeRandom(seed); startLevel(l); let n = 0;
      while (game.state === 'playing' && n++ < 120 * 300) { if (n % 4 === 1) steer(); updateGame(STEP); }
      releaseControls();
      return { stars: game.result ? game.result.stars : 0, t: Math.round(S.time), left: S.foes.filter(f => !f.dead).length, lives: S.lives };
    }
    for (let l = 0; l < 10; l++) { const r = [1, 2, 3, 4, 5, 6, 7, 8].map(s => play(l, s)); ok(r.some(a => a.stars > 0) && r.some(a => a.stars === 3), `level ${l + 1}: robot stars ${r.map(a => a.stars).join(' ')}, seconds ${r.map(a => a.t).join(' ')}, left ${r.map(a => a.left).join(' ')} (par ${LEVELS[l].par})`); }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
