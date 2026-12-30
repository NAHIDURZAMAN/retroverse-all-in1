// Tests for 32 · Gemfall Foundry (run with: npm test -- 32-gemfall)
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

    // ---------- The mould ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const put = (kind, x, y) => { S.piece = { ...makeIngot(kind), x, y }; };
    const fillRow = (y, gap, extra) => { for (let x = 0; x < COLS; x++) S.grid[y][x] = x === gap ? null : { metal: '#888888', gem: false, slag: false, ...extra }; };
    ok(LEVELS.every(l => l.preset.every(r => /^[#@.]{9}$/.test(r) && r.includes('.')) && l.shapes.every(k => SHAPES[k])), 'every level has valid slag rows and shapes');
    ok(LEVELS.every(l => !l.goal.gems || l.gem > 0 || l.preset.join('').split('@').length - 1 >= l.goal.gems), 'every gem goal can be reached');
    startLevel(0); ok(S.grid.length === 16 && S.grid[0].length === 9 && S.piece && S.next, 'a 9 by 16 mould with an ingot and the next one');
    put('block', 3, 0); press('ArrowLeft'); ok(S.piece.x === 2, 'left arrow moves'); press('ArrowRight'); ok(S.piece.x === 3, 'right arrow moves');
    for (let i = 0; i < 12; i++) move(-1); ok(S.piece.x === 0, 'walls stop the ingot');
    put('bar4', 2, 3); press('ArrowUp'); ok(new Set(S.piece.cells.map(c => c.x)).size === 1, 'up turns the ingot'); press('z'); ok(new Set(S.piece.cells.map(c => c.y)).size === 1, 'Z turns it back');
    put('bar4', 0, 2); rotate(1); for (let i = 0; i < 9; i++) move(-1); ok(rotate(1) && fits(S.piece, S.piece.x, S.piece.y), 'turning at a wall pushes the ingot aside');
    startLevel(0); const y0 = S.piece.y; run(2); ok(S.piece.y > y0, 'ingots fall');
    startLevel(0); press(' '); ok(S.used === 1 && pileHeight() >= 1, 'Space drops the ingot');
    startLevel(0); run(30); ok(S.used >= 1, 'a resting ingot sets by itself');
    startLevel(0); const kept = S.piece.kind; press('c'); ok(S.held.kind === kept && !hold(), 'C keeps an ingot, only once per ingot');
    startLevel(0); fillRow(15, 4); S.grid[15][3].gem = true; put('bar2', 4, 0); rotate(1); S.piece.x = 4 - S.piece.cells[0].x; hardDrop();
    ok(S.rows === 1 && S.gems === 1 && S.score >= 250 && S.grid[15].filter(Boolean).length === 1, 'a full row is forged, its gem freed, and the rest falls');
    startLevel(0); fillRow(14, 4); fillRow(15, 4); put('bar2', 3, 0); rotate(1); S.piece.x = 4 - S.piece.cells[0].x; hardDrop(); ok(S.rows === 2, 'two rows can be forged at once');
    startLevel(3); ok(slagLeft() > 20 && !goalMet(), 'level 4 starts with slag');
    startLevel(0); S.rows = 5; fillRow(15, 4); put('bar2', 4, 0); rotate(1); S.piece.x = 4 - S.piece.cells[0].x; hardDrop();
    ok(game.result && game.result.won && game.result.stars === 3, 'reaching the goal wins with stars');
    startLevel(0); for (let i = 0; i < 40 && game.state === 'playing'; i++) hardDrop(); ok(game.result && !game.result.won, 'a mould filled to the top is lost');
    startLevel(7); S.used = LEVELS[7].limit - 1; hardDrop(); ok(game.result && !game.result.won, 'running out of ingots is lost');
    ok(starsFor(26, 8, LEVELS[0]) === 3 && starsFor(27, 8, LEVELS[0]) === 2 && starsFor(27, 9, LEVELS[0]) === 1, 'stars: goal, ingots, pile height');
    startLevel(0); put('block', 0, 0); onPointer('move', cellX(7), 100, 'mouse'); ok(S.piece.x >= 5, 'the ingot follows the mouse'); onPointer('down', cellX(7), 100, 'mouse', 0); ok(S.used === 1, 'a click drops it');
    startLevel(0); put('block', 3, 1); onPointer('down', 100, 100, 'touch'); onPointer('move', 100 + CELL * 2 + 2, 100, 'touch'); onPointer('up', 100 + CELL * 2 + 2, 100, 'touch'); ok(S.piece.x === 5 && S.used === 0, 'dragging a finger moves');
    put('bar3', 3, 3); onPointer('down', 100, 100, 'touch'); onPointer('up', 101, 101, 'touch'); ok(new Set(S.piece.cells.map(c => c.x)).size === 1, 'a tap turns');
    onPointer('down', 100, 100, 'touch'); onPointer('up', 102, 260, 'touch'); ok(S.used === 1, 'a flick down drops');
    startExtra(); fillRow(15, 4); put('bar2', 4, 0); rotate(1); S.piece.x = 4 - S.piece.cells[0].x; hardDrop(); ok(game.state === 'playing' && S.rows === 1, 'the endless furnace goes on');

    // ---------- Robot: tries every turn and column (and the kept ingot), then uses the real controls ----------
    function score(ingot, x) {
      const g = S.grid.map(r => r.slice());
      let y = ingot.y;
      while (fits(ingot, x, y + 1)) y++;
      for (const c of ingot.cells) { if (y + c.y < 0) return -1e9; g[y + c.y][x + c.x] = { gem: c.gem, slag: false }; }
      let lines = 0, gems = 0, slag = 0;
      for (let r = 0; r < ROWS; r++) if (g[r].every(Boolean)) { lines++; gems += g[r].filter(k => k.gem).length; slag += g[r].filter(k => k.slag).length; g.splice(r, 1); g.unshift(Array(COLS).fill(null)); }
      let holes = 0, cover = 0, bumps = 0, total = 0, high = 0, last = null;
      for (let cx = 0; cx < COLS; cx++) {
        let h = 0, filled = 0;
        for (let r = 0; r < ROWS; r++) {
          if (g[r][cx]) { if (!h) h = ROWS - r; filled++; if (g[r][cx].gem) cover += filled - 1; }
          else if (h) { holes++; cover += filled * 0.3; }
        }
        total += h; high = Math.max(high, h); if (last !== null) bumps += Math.abs(h - last); last = h;
      }
      return lines * 7 + gems * 6 + slag * 1.5 - holes * 8 - cover * 0.7 - bumps * 0.9 - total * 0.8 - (high > S.level.heat - 2 ? (high - S.level.heat + 2) * 12 : 0);
    }
    function best(kind, gemCell) {
      let out = null;
      const real = S.piece;
      const base = gemCell ? { ...makeIngot(kind), x: 3, y: 0 } : real;
      let shape = { ...base, cells: base.cells.map(c => ({ ...c })) };
      for (let turns = 0; turns < 4; turns++) {
        for (let x = -3; x < COLS; x++) {
          if (!fits(shape, x, shape.y)) continue;
          const v = score(shape, x);
          if (!out || v > out.v) out = { v, turns, x: x + Math.min(...shape.cells.map(c => c.x)) };
        }
        shape = { ...shape, cells: shape.cells.map(c => ({ x: shape.size - 1 - c.y, y: c.x, gem: c.gem })) };
      }
      return out;
    }
    function play(level, seed) {
      random = makeRandom(seed);
      if (level === 'extra') startExtra(); else startLevel(level);
      let n = 0;
      while (game.state === 'playing' && n++ < 400) {
        let choice = best(S.piece.kind);
        const other = S.held ? S.held.kind : S.next.kind;
        const alt = best(other, true);
        if (alt && alt.v > choice.v + 1) { hold(); choice = best(S.piece.kind); }
        for (let i = 0; i < choice.turns; i++) rotate(1);
        const left = () => S.piece.x + Math.min(...S.piece.cells.map(c => c.x));
        while (left() > choice.x && move(-1));
        while (left() < choice.x && move(1));
        hardDrop();
      }
      return { stars: game.result ? game.result.stars : 0, used: S.used, peak: S.peak, rows: S.rows, gems: S.gems };
    }
    for (let l = 0; l < 10; l++) {
      const r = [1, 2, 3, 4, 5].map(s => play(l, s));
      const wins = r.filter(a => a.stars > 0).length;
      ok(wins >= 4 && r.some(a => a.stars === 3), `level ${l + 1}: robot stars ${r.map(a => a.stars).join(' ')}, ingots ${r.map(a => a.used).join(' ')} (par ${LEVELS[l].par}), pile ${r.map(a => a.peak).join(' ')} (heat ${LEVELS[l].heat})`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
