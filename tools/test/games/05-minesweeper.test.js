(async function () {
  try {
    localStorage.clear(); state.best = {};
    ok(state.phase === 'menu' && !menuOverlay.hidden, 'starts on the menu');
    pressKey('Enter', canvas); ok(state.phase === 'ready' && state.rows === 9 && state.cols === 9 && state.cells.length === 81, 'Enter starts a 9×9 beginner board');
    // --- neighbours ---
    ok(neighbours(0).length === 3 && neighbours(4).length === 5 && neighbours(40).length === 8, 'neighbours: corner 3, edge 5, middle 8');
    ok(neighbours(40).sort((a, b) => a - b).join() === '30,31,32,39,41,48,49,50', 'neighbours of the centre are correct');
    // --- shuffle fairness ---
    const firstCounts = [0, 0, 0, 0];
    for (let i = 0; i < 8000; i++) firstCounts[shuffle([0, 1, 2, 3])[0]]++;
    ok(firstCounts.every(c => c > 1800 && c < 2200), 'shuffle is fair ' + firstCounts.join(','));
    // --- mine placement ---
    let bad = 0;
    for (const diff of ['beginner', 'intermediate', 'expert']) {
      for (let g = 0; g < 60; g++) {
        newGame(diff); const safe = Math.floor(Math.random() * state.cells.length); placeMines(safe);
        const mines = state.cells.filter(c => c.mine).length;
        const safeZone = [safe, ...neighbours(safe)].some(i => state.cells[i].mine);
        const adjOk = state.cells.every((c, i) => c.adjacent === neighbours(i).filter(n => state.cells[n].mine).length);
        if (mines !== DIFFICULTIES[diff].mines || safeZone || !adjOk) bad++;
      }
    }
    ok(bad === 0, 'mines: right count, never on/next to the first click, numbers correct (180 boards)');
    // --- first click opens an area, flood fill matches brute force ---
    let floodBad = 0;
    for (let g = 0; g < 40; g++) {
      newGame('intermediate'); const start = Math.floor(Math.random() * state.cells.length);
      reveal(start);
      // brute-force: recursive region of connected zeros plus their border
      const expected = new Set(); (function visit(i) { if (expected.has(i) || state.cells[i].mine) return; expected.add(i); if (state.cells[i].adjacent === 0) neighbours(i).forEach(visit); })(start);
      const actual = state.cells.map((c, i) => c.revealed ? i : -1).filter(i => i >= 0);
      if (actual.length !== expected.size || !actual.every(i => expected.has(i)) || state.cells[start].adjacent !== 0) floodBad++;
    }
    ok(floodBad === 0, 'first click is a 0 and flood fill matches a brute-force search (40 boards)');
    ok(state.phase === 'playing' && state.revealedSafe === state.cells.filter(c => c.revealed).length, 'phase playing, revealed counter correct');
    // --- flags ---
    newGame('beginner'); reveal(40);
    const hidden = state.cells.findIndex(c => !c.revealed);
    toggleFlag(hidden); ok(state.cells[hidden].flagged && state.flags === 1 && document.getElementById('mines-left').textContent !== '', 'flag placed, counter goes down');
    reveal(hidden); ok(!state.cells[hidden].revealed, 'flagged square cannot be dug');
    toggleFlag(hidden); ok(!state.cells[hidden].flagged && state.flags === 0, 'flag removed');
    const shown = state.cells.findIndex(c => c.revealed); toggleFlag(shown); ok(!state.cells[shown].flagged, 'cannot flag an open square');
    updateCounters(); state.flags = 12; updateCounters(); ok(document.getElementById('mines-left').textContent === '-02', 'too many flags shows a negative counter'); state.flags = 0;
    // --- chording ---
    function setupChord() {
      newGame('beginner'); reveal(40);
      return state.cells.findIndex((c, i) => c.revealed && c.adjacent > 0 && neighbours(i).some(n => !state.cells[n].revealed && !state.cells[n].mine));
    }
    let num = setupChord();
    if (num >= 0) {
      chord(num); ok(state.chordHint && state.chordHint.index === num && state.phase === 'playing', 'chord without enough flags only flashes a hint');
      neighbours(num).forEach(n => { if (state.cells[n].mine) toggleFlag(n); });
      chord(num); ok(neighbours(num).every(n => state.cells[n].revealed || state.cells[n].flagged), 'chord with correct flags opens the neighbours');
      num = setupChord();
      const mineN = neighbours(num).filter(n => state.cells[n].mine); const safeN = neighbours(num).filter(n => !state.cells[n].mine && !state.cells[n].revealed);
      if (safeN.length >= 1 && mineN.length >= 1) {
        // put the flags on the wrong squares
        for (let k = 0; k < state.cells[num].adjacent && k < safeN.length; k++) toggleFlag(safeN[k]);
        const flaggedNow = neighbours(num).filter(n => state.cells[n].flagged).length;
        if (flaggedNow === state.cells[num].adjacent) { chord(num); ok(state.phase === 'lost', 'chord with a wrong flag hits a mine'); }
        else ok(true, 'chord with a wrong flag (skipped: layout)');
      } else ok(true, 'chord with a wrong flag (skipped: layout)');
    } else { ok(false, 'could not set up a chord test'); }
    // --- losing ---
    newGame('beginner'); reveal(40); const someSafe = state.cells.findIndex(c => !c.revealed && !c.mine); toggleFlag(someSafe);
    const mineIndex = state.cells.findIndex(c => c.mine); reveal(mineIndex);
    ok(state.phase === 'lost' && state.cells[mineIndex].exploded, 'digging a mine loses');
    ok(state.cells.filter(c => c.mine).every(c => c.explodeAt > 0), 'every mine is scheduled to explode');
    ok(state.cells[someSafe].wrongFlag, 'wrong flags are marked');
    const frozen = elapsedMs(); await sleep(300); ok(elapsedMs() === frozen, 'clock stops when you lose');
    reveal(someSafe === 0 ? 1 : 0); toggleFlag(5); ok(state.phase === 'lost', 'no moves after losing');
    await sleep(2300); ok(!resultOverlay.hidden && document.getElementById('result-title').textContent === 'Boom!', 'lose screen');
    ok(document.getElementById('status-icon').classList.contains('lost'), 'status icon shows the loss');
    // --- winning ---
    newGame('beginner'); reveal(40); state.startTime -= 7000; // pretend 7 s passed
    state.cells.forEach((c, i) => { if (!c.mine && !c.revealed) reveal(i); });
    ok(state.phase === 'won' && state.cells.filter(c => c.mine).every(c => c.flagged) && state.flags === 10, 'revealing every safe square wins and buoys the mines');
    ok(state.best.beginner === 7 && JSON.parse(localStorage.getItem(STORAGE_KEY)).best.beginner === 7, 'best time saved (7 s)');
    await sleep(1200); ok(!resultOverlay.hidden && document.getElementById('result-title').textContent === 'Ocean Cleared!' && !document.getElementById('new-best').hidden, 'win screen with new best');
    clickEl(document.getElementById('view-btn')); ok(resultOverlay.hidden && state.phase === 'won', 'View Board hides the result');
    // --- timer + pause ---
    newGame('beginner'); ok(elapsedMs() === 0, 'clock waits for the first click');
    reveal(40); await sleep(400); const t1 = elapsedMs(); ok(t1 >= 350, 'clock runs while playing');
    pressKey('p'); ok(state.phase === 'paused' && !pauseOverlay.hidden, 'P pauses (board hidden)');
    const t2 = elapsedMs(); await sleep(400); ok(elapsedMs() === t2, 'clock stops while paused');
    const blocked = state.cells.findIndex(c => !c.revealed && !c.mine); reveal(blocked); ok(!state.cells[blocked].revealed, 'pause blocks digging');
    pressKey('p'); ok(state.phase === 'playing', 'P resumes'); await sleep(200); ok(elapsedMs() > t2, 'clock continues after resume');
    // --- mouse / touch / keyboard ---
    newGame('beginner');
    const rect = canvas.getBoundingClientRect(), s = rect.width / state.cols;
    const at = (i, type, btn) => ({ clientX: rect.left + (i % state.cols) * s + s / 2, clientY: rect.top + Math.floor(i / state.cols) * s + s / 2, pointerType: type, button: btn, buttons: 1, bubbles: true });
    canvas.dispatchEvent(new PointerEvent('pointerdown', at(40, 'mouse', 0))); canvas.dispatchEvent(new PointerEvent('pointerup', at(40, 'mouse', 0)));
    ok(state.cells[40].revealed && state.phase === 'playing', 'left click digs');
    const h2 = state.cells.findIndex(c => !c.revealed);
    canvas.dispatchEvent(new PointerEvent('pointerdown', at(h2, 'mouse', 2))); canvas.dispatchEvent(new MouseEvent('contextmenu', { ...at(h2, 'mouse', 2), cancelable: true }));
    ok(state.cells[h2].flagged, 'right click flags');
    const h3 = state.cells.findIndex(c => !c.revealed && !c.flagged);
    canvas.dispatchEvent(new PointerEvent('pointerdown', at(h3, 'touch', 0))); await sleep(LONG_PRESS_MS + 150); canvas.dispatchEvent(new PointerEvent('pointerup', at(h3, 'touch', 0)));
    ok(state.cells[h3].flagged && !state.cells[h3].revealed, 'long press flags (and does not dig)');
    canvas.dispatchEvent(new MouseEvent('contextmenu', { ...at(h3, 'touch', 2), cancelable: true }));
    ok(state.cells[h3].flagged, 'touch contextmenu does not double-toggle');
    const h4 = state.cells.findIndex(c => !c.revealed && !c.flagged);
    clickEl(modeButton); ok(state.flagMode && modeButton.getAttribute('aria-pressed') === 'true', 'tap mode switches to Flag');
    canvas.dispatchEvent(new PointerEvent('pointerdown', at(h4, 'touch', 0))); canvas.dispatchEvent(new PointerEvent('pointerup', at(h4, 'touch', 0)));
    ok(state.cells[h4].flagged && !state.cells[h4].revealed, 'in flag mode a tap flags');
    clickEl(modeButton); ok(!state.flagMode, 'tap mode back to Dig');
    state.cursor = 0; pressKey('ArrowLeft', canvas); pressKey('ArrowUp', canvas); ok(state.cursor === 0, 'cursor stays on the board');
    pressKey('ArrowRight', canvas); pressKey('s', canvas); ok(state.cursor === state.cols + 1 && state.showCursor, 'arrows / WASD move the cursor');
    const c0 = state.cursor; const wasRevealed = state.cells[c0].revealed;
    if (!wasRevealed) { pressKey('f', canvas); ok(state.cells[c0].flagged, 'F flags at the cursor'); pressKey('f', canvas); pressKey(' ', canvas); ok(state.cells[c0].revealed || state.phase === 'lost', 'Space digs at the cursor'); }
    else { ok(true, 'F flags at the cursor (square already open)'); ok(true, 'Space digs (square already open)'); }
    // --- menu / difficulties ---
    pressKey('Escape'); ok(state.phase === 'menu' && !menuOverlay.hidden, 'Esc opens the menu');
    ok(document.querySelector('[data-best=beginner]').textContent === 'Best: 7 s', 'menu shows best time');
    document.querySelector('input[name=difficulty][value=expert]').click(); clickEl(document.getElementById('start-btn'));
    ok(state.difficulty === 'expert' && state.cells.length === 480 && state.mineCount === 99, 'expert board 480 squares, 99 mines');
    ok((state.rows === 16 && state.cols === 30) || (state.rows === 30 && state.cols === 16), 'expert is 30×16 (or 16×30 on portrait)');
    pressKey('r'); ok(state.phase === 'ready' && state.difficulty === 'expert', 'R = new game, same difficulty');
    pressKey('m'); ok(!state.soundOn, 'M mutes'); pressKey('m');

    // --- 50 levels ---
    localStorage.removeItem(LEVEL_KEY); state.levels = {}; state.unlocked = 1;
    const classicSave = localStorage.getItem(STORAGE_KEY);
    ok(LEVELS.length === 50 && TIERS.length === 8, '50 levels in 8 tiers');
    ok(new Set(LEVELS.map(l => [l.rows, l.cols, l.n, l.shape, l.goal, !!l.time, !!l.digs, !!l.lives, !!l.noFlag, !!l.fog].join())).size === 50 &&
      new Set(LEVELS.map(l => l.name)).size === 50, 'no two levels share size and rules');
    openLevels();
    const tiles = () => document.querySelectorAll('.level-tile');
    ok(tiles().length === 50 && document.querySelectorAll('#level-grid h3').length === 8 && document.querySelectorAll('.level-tile.locked').length === 49, 'level screen: 50 tiles, 8 tier headings, 49 locked');
    const box = document.getElementById('levels');
    ok(box.scrollWidth <= box.clientWidth && tiles()[0].offsetWidth >= 44 && tiles()[0].offsetHeight >= 44, 'no sideways scroll, big tiles');
    ok(startLevel(2) === false, 'locked level cannot start');

    // Independent robot: it looks only at what a player can see (open numbers,
    // pearls, the mine total) and tries every mine layout for small groups.
    function think(mines) {
      const unknown = i => !state.cells[i].rock && !state.cells[i].revealed && !mines.has(i);
      let clues = [];
      state.cells.forEach((c, i) => {
        if (!c.revealed || c.fog) return;
        const set = neighbours(i).filter(unknown);
        if (set.length) clues.push({ set, k: c.adjacent - neighbours(i).filter(n => mines.has(n)).length });
      });
      const rest = state.cells.map((c, i) => i).filter(unknown);
      clues.push({ set: rest, k: state.mineCount - mines.size });
      const safe = new Set(), found = new Set(), seen = new Set(clues.map(c => c.set.join()));
      for (let pass = 0; pass < 3; pass++) {
        for (const c of clues) {
          if (c.k === 0) c.set.forEach(n => safe.add(n));
          if (c.k === c.set.length) c.set.forEach(n => found.add(n));
        }
        if (safe.size || found.size) break;
        const extra = [];
        for (const a of clues) for (const b of clues) {
          if (a.set.length < b.set.length && a.set.every(n => b.set.includes(n))) {
            const set = b.set.filter(n => !a.set.includes(n));
            if (!seen.has(set.join())) { seen.add(set.join()); extra.push({ set, k: b.k - a.k }); }
          }
        }
        clues = clues.concat(extra);
      }
      return { safe, found };
    }
    function playLevel(n) {
      if (!startLevel(n)) return 'did not start';
      const spec = LEVELS[n - 1], mines = new Set();
      for (let turn = 0; turn < 500 && state.phase === 'playing'; turn++) {
        const { safe, found } = think(mines);
        if (!safe.size && !found.size) return 'would have to guess';
        found.forEach(i => { mines.add(i); if (spec.goal === 'buoy' && state.phase === 'playing') toggleFlag(i); });
        for (const i of safe) if (state.phase === 'playing' && !state.cells[i].revealed) reveal(i);
      }
      return state.phase === 'won' ? 'won' : state.phase + ' ' + state.lossReason;
    }
    const failed = [];
    const t0 = performance.now();
    for (let n = 1; n <= 50; n++) {
      const result = playLevel(n);
      if (result !== 'won') failed.push(n + ': ' + result);
      else if (!(state.levels[n].stars === 3)) failed.push(n + ': stars ' + state.levels[n].stars);
    }
    ok(failed.length === 0, 'robot wins all 50 levels without guessing, 3 stars ' + failed.join('; '));
    T.out.push('(50 levels built and played in ' + Math.round(performance.now() - t0) + ' ms)');
    ok(state.unlocked === 50 && JSON.parse(localStorage.getItem(LEVEL_KEY)).version === 1, 'progress saved, level 50 unlocked');
    ok(localStorage.getItem(STORAGE_KEY) === classicSave, 'classic save untouched by level mode');
    const layout = () => state.cells.map(c => +c.mine).join('');
    startLevel(20); const first = layout(); delete boardCache[20]; startLevel(20);
    ok(layout() === first, 'a level has the same board every time');
    // --- level rules ---
    startLevel(1); clickEl(document.getElementById('hint-btn'));
    ok(state.hint >= 0 && state.hintsUsed === 1, 'hint points at a square');
    startLevel(9); state.startTime -= 151000; checkTime();
    ok(state.phase === 'lost' && state.lossReason === 'Time is up', 'time limit loses');
    startLevel(10); toggleFlag(state.cells.findIndex(c => !c.revealed && !c.rock));
    ok(state.flags === 0, 'no-buoy level refuses flags');
    startLevel(6); reveal(state.cells.findIndex(c => c.mine));
    ok(state.phase === 'playing' && state.lives === 2 && state.flags === 1, 'a spare life survives a mine');
    startLevel(16); state.digs = state.digLimit - 1; reveal(state.cells.findIndex(c => !c.revealed && !c.mine && !c.rock));
    ok(state.phase === 'lost' || state.phase === 'won', 'dig limit ends the game');
    startLevel(16); state.digs = state.digLimit - 1; checkDigs();
    ok(state.phase === 'playing', 'the last dig is still allowed');
    startLevel(12); draw(performance.now());
    const br = canvas.getBoundingClientRect(), cs = br.width / (state.cols + 0.5);
    ok(cellFromEvent({ clientX: br.left + cs * 1.2, clientY: br.top + cs * 1.5 }) === state.cols, 'brick grid: tap hits the shifted square');
    pressKey('Escape'); ok(state.phase === 'levels', 'Esc goes back to the levels');
    pressKey('Escape'); ok(state.phase === 'menu', 'Esc again opens the menu');
    startFromMenu(); ok(state.level === 0 && state.topo === 'square' && document.getElementById('level-bar').hidden, 'classic game still works after levels');
    // --- loading ---
    localStorage.setItem(LEVEL_KEY, JSON.stringify({ version: 1, unlocked: 3, levels: { 1: { stars: 3, best: 9 }, 2: { stars: 2, best: 20 } } }));
    state.levels = {}; state.unlocked = 1; loadLevels();
    ok(state.unlocked === 3 && state.levels[2].stars === 2, 'a shorter save loads without reset');
    localStorage.clear();
  } catch (e) { ok(false, 'EXCEPTION ' + e.stack); }
  finish();
})();
