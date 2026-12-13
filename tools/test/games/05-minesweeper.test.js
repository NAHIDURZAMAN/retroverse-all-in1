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
  } catch (e) { ok(false, 'EXCEPTION ' + e.stack); }
  finish();
})();
