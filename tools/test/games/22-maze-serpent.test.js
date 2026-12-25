// Tests for 22 · Maze Serpent (run with: npm test -- 22-maze-serpent)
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

    // ---------- Mazes ----------
    const D4 = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
    function flood(from, blocked) { const seen = new Set([key(from.x, from.y)]), q = [from]; for (const p of q) for (const d of D4) { const n = nextCell(p, d), k = key(n.x, n.y); if (!blocked.has(k) && !seen.has(k)) { seen.add(k); q.push(n); } } return seen; }
    LEVELS.forEach((l, i) => {
      startLevel(i); const seen = flood(S.body[0], S.walls); let free = 0;
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (!S.walls.has(key(x, y)) && !portalExit(x, y)) { free++; }
      const reach = [...seen].filter(k => !portalExit(k % COLS, Math.floor(k / COLS))).length;
      ok(seen.has(key(...l.gate)) && !S.walls.has(key(l.start[0], l.start[1])) && reach === free, `maze ${i + 1}: every cell and the gate can be reached (${reach}/${free})`);
      ok(S.beetles.every(b => { let x = b.ax, y = b.ay; for (;;) { if (S.walls.has(key(x, y))) return false; if (x === b.bx && y === b.by) return true; x += b.dx; y += b.dy; } }), `maze ${i + 1}: beetles never walk through walls`);
    });

    // ---------- Rules ----------
    const go = n => { S.wait = 0; for (let i = 0; i < n; i++) tick(); };
    startLevel(0); S.fig = { x: 5, y: 15 }; go(2); ok(S.eaten === 1 && S.score === 50, 'eating a fig'); go(2); ok(S.body.length === START_LENGTH + GROW, 'the serpent grows by two');
    startLevel(0); turn(-1, 0); ok(S.turns.length === 0, 'no U-turns'); turn(0, -1); turn(-1, 0); go(2); ok(S.body[0].x === 2 && S.body[0].y === 14 || S.body[0].y === 14, 'two quick turns are both remembered');
    startLevel(0); press('ArrowUp'); go(1); ok(S.dir.y === -1, 'arrow keys turn'); press('a'); go(1); ok(S.dir.x === -1, 'A turns left');
    startLevel(0); onPointer('down', 100, 300); onPointer('move', 100, 250); ok(S.turns[0] && S.turns[0].y === -1, 'swiping up turns up');
    startLevel(0); S.fig = null; go(25); ok(S.lives === 2 && S.body[0].x < 12, 'a wall costs a life and puts the serpent back');
    startLevel(2); S.body = S.body.map(() => ({ x: 23, y: 8 })); go(1); ok(S.body[0].x === 0 && S.lives === 3, 'open mazes wrap around');
    startLevel(4); S.body = S.body.map(() => ({ x: 8, y: 3 })); go(1); ok(S.body[0].x === 15 && S.body[0].y === 14, 'portals lead to each other');
    startLevel(0); S.body = [[5, 5], [5, 6], [6, 6], [6, 5]].map(([x, y]) => ({ x, y })); S.dir = { x: 1, y: 0 }; S.fig = null; go(1); ok(S.lives === 3, 'following your own tail tip is safe');
    startLevel(0); S.body = [[5, 5], [5, 6], [6, 6], [6, 5], [6, 4], [5, 4]].map(([x, y]) => ({ x, y })); S.dir = { x: 1, y: 0 }; go(1); ok(S.lives === 2, 'biting yourself is a crash');
    startLevel(5); S.body = S.body.map(() => ({ x: 8, y: S.beetles[0].y })); go(1); ok(S.lives === 2, 'a beetle costs a life');
    startLevel(0); S.body = S.body.map(() => ({ x: 11, y: 1 })); go(1); ok(game.state === 'playing', 'the gate is shut until every fig is eaten');
    S.open = true; S.fig = null; S.body = S.body.map(() => ({ x: 11, y: 1 })); go(1); ok(game.result && game.result.won, 'then it finishes the level');
    ok(starsFor(3, 10, 20) === 3 && starsFor(2, 10, 20) === 2 && starsFor(1, 30, 20) === 1, 'stars: finish, no crash, time');
    random = makeRandom(4); let fine = true; for (let i = 0; i < 10; i++) { startLevel(i); for (let k = 0; k < 100; k++) { placeFig(); if (S.walls.has(key(S.fig.x, S.fig.y)) || isGate(S.fig.x, S.fig.y)) fine = false; } } ok(fine, 'figs never land in a wall or on the gate');

    // ---------- Robot: shortest path (BFS), and only if there is a way out afterwards ----------
    function route(goal) {
      const start = S.body[0], block = new Map(); S.body.forEach((p, i) => block.set(key(p.x, p.y), S.body.length + S.grow - i));
      const danger = new Set(); S.beetles.forEach(b => { for (let k = -1; k <= 2; k++) danger.add(key(b.x + b.dx * k, b.y + b.dy * k)); });
      const from = new Map([[key(start.x, start.y), null]]), q = [{ ...start, d: 0 }]; let last = null;
      for (const p of q) for (const d of D4) {
        const n = nextCell(p, d), k = key(n.x, n.y); if (from.has(k) || S.walls.has(k) || (p.d < 5 && danger.has(k)) || (block.get(k) || 0) > p.d + 1) continue;
        if (!p.d && d.x === -S.dir.x && d.y === -S.dir.y) continue;
        const e = { ...n, d: p.d + 1, first: p.first || d }; from.set(k, e); q.push(e); last = e; if (goal && n.x === goal.x && n.y === goal.y) return e;
      }
      return goal ? null : last;
    }
    function play(l, seed) {
      random = makeRandom(seed); startLevel(l); S.wait = 0; let n = 0;
      while (game.state === 'playing' && n++ < 4000) {
        const goal = S.open ? { x: S.level.gate[0], y: S.level.gate[1] } : S.fig, r = route(goal) || route(null);
        if (r) S.turns = r.first.x === S.dir.x && r.first.y === S.dir.y ? [] : [r.first];
        S.time += 1 / S.level.speed; tick();
      }
      return { stars: game.result ? game.result.stars : 0, time: Math.round(S.time) };
    }
    for (let l = 0; l < 10; l++) { const r = [1, 2, 3, 4, 5].map(s => play(l, s)); ok(r.filter(a => a.stars > 0).length >= 3 && r.some(a => a.stars === 3), `level ${l + 1}: robot stars ${r.map(a => a.stars).join(' ')}, seconds ${r.map(a => a.time).join(' ')} (par ${LEVELS[l].par})`); }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
