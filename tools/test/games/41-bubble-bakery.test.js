// Tests for 41 · Bubble Bakery (run with: npm test -- 41-bubble-bakery)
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
    const frozen = JSON.stringify([...S.grid, S.angle, S.used]); await sleep(120);
    ok(JSON.stringify([...S.grid, S.angle, S.used]) === frozen, 'nothing moves while paused');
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
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    ok(STORAGE_KEY === 'retroverse:' + INFO.id && saved.version === 1 && saved.unlocked === 2 && saved.levels['1'].stars === 2, 'the save has the shared format');
    loadProgress(); ok(progress.unlocked === 2 && progress.levels[1].best === 123, 'progress is loaded again');
    localStorage.setItem(STORAGE_KEY, '{"version":1,"unlocked":"x","levels":{"1":{"stars":99}}}'); loadProgress();
    ok(progress.unlocked === 1 && progress.levels[1].stars === 3, 'odd values in a save are repaired');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); updateGame(STEP); drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');
    game.silent = true;   // no sounds or particles while the robots play

    // ---------- The trays ----------
    ok(LEVELS.every(l => l.rows.every((r, i) => r.length === colsIn(i) && /^[slmbpcXB.]+$/.test(r))), 'every row has 10 or 9 places');
    for (let i = 0; i < 10; i++) { startLevel(i); if (loose().length) ok(false, `level ${i + 1} has loose buns ${loose()}`); }
    // A tray with exactly these buns
    const tray = (rows, ball = 's') => { startLevel(0); S.grid.clear(); rows.forEach((t, row) => [...t].forEach((type, col) => { if (type !== '.') S.grid.set(key(row, col), { row, col, type }); })); S.ball = ball; S.next = 'l'; };
    const run = () => { for (let i = 0; i < 600 && S.flying; i++) updateGame(STEP); };
    const shootAt = (row, col, type) => land({ cell: { row, col }, type });

    tray(['ss.......m']); shootAt(0, 2, 's'); ok(!S.grid.has('0,0') && !S.grid.has('0,2') && S.grid.size === 1 && S.score === 30, 'three of a flavour pop');
    tray(['ss.......m']); shootAt(1, 8, 's'); ok(S.grid.size === 4 && S.dry === 1, 'a miss stays on the tray');
    tray(['ss.......m', 'll.......', 'l.........']); shootAt(0, 2, 's'); ok(S.grid.size === 1 && !S.grid.has('1,0'), 'what hung from them falls');
    tray(['lm.......m', 'B........']); shootAt(1, 1, 's'); ok(!S.grid.has('1,0') && !S.grid.has('0,0') && !S.grid.has('1,1') && S.grid.has('0,9'), 'a bomb clears its neighbours');
    tray(['ss.......m', 'X........']); shootAt(0, 2, 's'); ok(!S.grid.has('1,0'), 'burnt buns fall when cut loose');
    tray(['XX.......m']); shootAt(0, 2, 'X'); ok(S.grid.has('0,0') || S.grid.size === 1, 'clusters are by flavour');
    tray(['ss........', 'X........']); shootAt(0, 2, 's'); ok(game.result && game.result.won && game.result.stars === 3, 'clearing all buns wins');
    tray(['m.........']); S.dry = S.level.drop - 1; shootAt(0, 5, 's'); ok(S.down === 1 && cellY(0) === TOP + R + ROW_H && S.dry === 0, 'the trays come down after shots without a pop');
    tray(['m.........']); S.down = 13; shootAt(0, 5, 's'); ok(game.result && !game.result.won, 'buns below the line lose');
    tray(['m.........']); S.used = S.level.shots; shootAt(0, 5, 's'); ok(game.result && !game.result.won, 'no dough left loses');
    ok(starsFor(12, [12, 20]) === 3 && starsFor(13, [12, 20]) === 2 && starsFor(21, [12, 20]) === 1, 'stars by shots used');
    tray(['ss.......m'], 's'); S.next = 's'; shootAt(0, 2, 's'); ok(S.ball === 'm' && S.next === 'm', 'only flavours on the trays are handed out');

    // ---------- Aiming and shooting ----------
    startLevel(0); S.grid.clear(); S.grid.set('0,0', { row: 0, col: 0, type: 'm' });
    const up = trace(0); ok(up.cell.row === 0 && Math.abs(cellX(0, up.cell.col) - GUN.x) <= R, 'straight up reaches the top');
    ok(trace(1.2).path.length > 2, 'shots bounce off the walls');
    startLevel(0); press(' '); ok(!!S.flying && S.used === 1, 'Space shoots'); press(' '); ok(S.used === 1, 'one bun in the air at a time'); run(); ok(!S.flying, 'and it lands');
    startLevel(0); keys.right = true; for (let i = 0; i < 60; i++) updateGame(STEP); keys.right = false; ok(S.angle > 0.4, 'the arrows aim');
    startLevel(0); S.ball = 's'; S.next = 'l'; press('s'); ok(S.ball === 'l' && S.next === 's', 'S swaps');
    onPointer('down', NEXT.x, NEXT.y, 'touch'); onPointer('up', NEXT.x, NEXT.y, 'touch'); ok(S.ball === 's' && !S.flying, 'tapping the next bun swaps and does not shoot');
    onPointer('down', 100, 300, 'touch'); ok(!S.flying && S.angle < 0, 'a finger aims first'); onPointer('up', 100, 300, 'touch'); ok(!!S.flying, 'and shoots when it lets go');
    startLevel(0); onPointer('down', 400, 300, 'mouse'); ok(!!S.flying, 'a click shoots');

    // ---------- Robot: tries many angles with both buns and takes the best ----------
    function value(type, cell) {
      const grid = new Map(S.grid);
      grid.set(key(cell.row, cell.col), { row: cell.row, col: cell.col, type });
      const real = S.grid; S.grid = grid;
      const same = cluster(key(cell.row, cell.col));
      const bombs = around(cell.row, cell.col).map(([r, c]) => grid.get(key(r, c))).filter(b => b && b.type === 'B');
      let v;
      if (same.size >= 3 || bombs.length) {
        const gone = new Set(same.size >= 3 ? same : []);
        bombs.forEach(b => { gone.add(key(b.row, b.col)); around(b.row, b.col).forEach(([r, c]) => gone.add(key(r, c))); });
        gone.forEach(k => grid.delete(k));
        const fell = loose().length;
        v = 100 + gone.size * 8 + fell * 14 - cell.row;
      } else {
        // Nothing pops: build a pair high up, out of the way
        v = same.size * 12 - cell.row * 6;
        for (const [r, c] of around(cell.row, cell.col)) { const b = real.get(key(r, c)); if (b && r < cell.row) v += 1; }
        if (cellY(cell.row) + R > LINE - ROW_H) v -= 500;
      }
      S.grid = real;
      return v;
    }
    function play(l, seed) {
      random = makeRandom(seed); startLevel(l);
      while (game.state === 'playing') {
        let best = null;
        const seen = {};
        for (let a = -MAX_AIM; a <= MAX_AIM; a += 0.023) {
          const cell = trace(a).cell;
          if (!cell) continue;
          for (const swapIt of [false, true]) {
            const type = swapIt ? S.next : S.ball, id = type + key(cell.row, cell.col);
            if (seen[id]) continue;
            seen[id] = true;
            const v = value(type, cell) - (swapIt ? 1 : 0);
            if (!best || v > best.v) best = { v, a, swapIt };
          }
        }
        if (best.swapIt) swap();
        S.angle = best.a; fire(); run();
      }
      return { stars: game.result.stars, used: S.used, left: bunsLeft(), why: game.result.reason };
    }
    for (let l = 0; l < 10; l++) {
      const r = [1, 2, 3, 4, 5, 6].map(s => play(l, s));
      ok(r.filter(a => a.stars > 0).length >= 4 && r.some(a => a.stars === 3), `level ${l + 1}: robot stars ${r.map(a => a.stars).join(' ')}, shots ${r.map(a => a.used).join(' ')}, left ${r.map(a => a.left).join(' ')} (par ${LEVELS[l].par}, ${LEVELS[l].shots})`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
