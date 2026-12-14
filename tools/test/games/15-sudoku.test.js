// Tests for 15 · Sudoku (run with: npm test -- 15-sudoku)
(async function () {
  try {
    localStorage.clear();
    state.progress = { unlocked: 1, levels: {} };
    state.soundOn = true;
    Object.assign(TIMING, { wrongMs: 300, resultMs: 150 });

    const emptyCells = () => state.grid.map((v, i) => (v ? -1 : i)).filter(i => i >= 0);
    const fillCorrect = (except = 0) => {
      const cells = emptyCells();
      cells.slice(0, cells.length - except).forEach(i => { state.selected = i; enterDigit(state.solution[i]); });
    };
    const validFull = (grid, dims) => {
      const u = unitsFor(dims);
      return [...u.rows, ...u.cols, ...u.boxes].every(cells => new Set(cells.map(i => grid[i])).size === dims.n && cells.every(i => grid[i] >= 1 && grid[i] <= dims.n));
    };

    // ---------- Start-up ----------
    ok(state.phase === 'menu' && !menuOverlay.hidden, 'starts on the menu');
    ok(document.getElementById('total-stars').textContent === '0 / 30 stars', 'menu shows 0 / 30 stars');
    ok(LEVELS.length === 10, '10 levels');

    // ---------- Board maths ----------
    const d9 = makeDims(9, [3, 3]), d6 = makeDims(6, [2, 3]), d4 = makeDims(4, [2, 2]);
    ok(boxOf(d9, 0, 0) === 0 && boxOf(d9, 4, 4) === 4 && boxOf(d9, 8, 8) === 8 && boxOf(d6, 1, 3) === 1 && boxOf(d6, 2, 0) === 2 && boxOf(d6, 5, 5) === 5, 'boxOf works for 3 × 3 and 2 × 3 boxes');
    ok(peersOf(d9, 0).length === 20 && peersOf(d6, 0).length === 12 && peersOf(d4, 0).length === 7, 'peers: 20 on 9 × 9, 12 on 6 × 6, 7 on 4 × 4');
    ok(digitsInMask(bit(1) | bit(4) | bit(9), 9).join() === '1,4,9', 'bitmasks: bit(d) and digitsInMask');

    // ---------- Solver ----------
    const empty9 = new Array(81).fill(0);
    const full = empty9.slice();
    ok(solve(full, d9, 1, makeRandom(5)) === 1 && validFull(full, d9), 'the solver fills an empty 9 × 9 board correctly');
    const full2 = empty9.slice();
    solve(full2, d9, 1, makeRandom(6));
    ok(full.join() !== full2.join(), 'different seeds give different boards');
    const clash = empty9.slice(); clash[0] = 5; clash[8] = 5;
    ok(countSolutions(clash, d9) === 0, 'a board with a clash has no solutions');
    ok(countSolutions(empty9, d9) === 2, 'an empty board has many solutions (counting stops at 2)');
    const almost = full.slice(); almost[40] = 0;
    ok(countSolutions(almost, d9) === 1 && almost[40] === 0, 'one missing digit: exactly one solution, and the input is not changed');

    // ---------- Generator: every level ----------
    let genOk = true;
    const report = [];
    LEVELS.forEach((level, i) => {
      const dims = makeDims(level.size, level.box);
      let worst = 0, slowest = 0;
      for (let t = 0; t < 5; t++) {
        const t0 = performance.now();
        const made = generatePuzzle(dims, level.givens, makeRandom(100 * i + t));
        slowest = Math.max(slowest, performance.now() - t0);
        const givens = made.puzzle.filter(v => v).length;
        worst = Math.max(worst, givens);
        if (!validFull(made.solution, dims)) genOk = false;
        if (countSolutions(made.puzzle, dims, 2) !== 1) genOk = false;
        if (made.puzzle.some((v, k) => v && v !== made.solution[k])) genOk = false;
        if (givens > level.givens + 4) genOk = false;
      }
      report.push('L' + (i + 1) + ' ' + worst + '/' + level.givens + ' ' + Math.round(slowest) + 'ms');
    });
    T.out.push('INFO givens (worst of 5) / target, slowest: ' + report.join(' · '));
    ok(genOk, 'every level (5 seeds each): a valid solution, exactly one solution, givens match it, close to the target count');

    // ---------- Menu → levels → intro → play ----------
    openMenu();
    press('Enter', document.body);
    ok(state.phase === 'levels' && !levelsOverlay.hidden, 'Enter on the menu opens the level select');
    const tiles = document.querySelectorAll('.level-tile');
    ok(tiles.length === 10 && !tiles[0].disabled && tiles[1].disabled, 'level 1 open, later levels locked');
    clickEl(tiles[0]);
    ok(state.phase === 'intro' && document.getElementById('intro-title').textContent === 'First Sketch' && /4 × 4/.test(document.getElementById('intro-facts').textContent), 'level 1 intro: First Sketch, 4 × 4');
    press('Enter', document.body);
    ok(state.phase === 'playing' && state.dims.n === 4 && state.grid.filter(v => v).length === 8, 'level 1: a 4 × 4 board with 8 digits given');
    ok(document.querySelectorAll('.pad-btn').length === 4, 'the number pad has 4 digits');
    ok(!state.givens[state.selected], 'the first empty square is selected');

    // ---------- Placing digits ----------
    let i = state.selected;
    const right = state.solution[i];
    const wrong = right % 4 + 1;
    ok(enterDigit(wrong) === 'wrong' && state.mistakes === 1 && isWrong(i), 'a wrong digit counts as a mistake and is marked wrong');
    ok(document.getElementById('mistakes').textContent === '1', 'the HUD shows the mistake');
    ok(undo() && state.grid[i] === 0 && state.mistakes === 1, 'Undo takes the digit back (the mistake still counts)');
    ok(enterDigit(right) === 'correct' && state.grid[i] === right && !isWrong(i), 'the right digit is accepted');
    const given = state.givens.indexOf(true);
    state.selected = given;
    const before = state.grid[given];
    ok(enterDigit(1) === 'blocked' && state.grid[given] === before && !erase(), 'given digits can\'t be changed or erased');

    // Keyboard
    state.selected = 0;
    press('ArrowRight', canvas); press('ArrowDown', canvas);
    ok(state.selected === 5, 'arrow keys move the selection');
    press('ArrowUp', canvas); press('ArrowUp', canvas); press('ArrowLeft', canvas); press('ArrowLeft', canvas);
    ok(state.selected === 0, 'the selection stops at the edges');
    i = emptyCells()[0];
    state.selected = i;
    press(String(state.solution[i] % 4 + 1), canvas);
    ok(state.grid[i] === state.solution[i] % 4 + 1, 'digit keys fill the square');
    press('Backspace', canvas);
    ok(state.grid[i] === 0, 'Backspace erases it');
    ok(conflicts().size === 0, 'no conflicts on a board with only correct digits');

    // Pointer
    const rect = canvas.getBoundingClientRect();
    const g = geometry();
    const cr = cellRect(g, 15);
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: rect.left + (cr.x + g.cell / 2) / VIEW * rect.width, clientY: rect.top + (cr.y + g.cell / 2) / VIEW * rect.height, pointerId: 1, isPrimary: true, button: 0 }));
    ok(state.selected === 15, 'clicking a square selects it');

    // Number pad
    i = emptyCells()[0];
    state.selected = i;
    const padButton = document.querySelector('.pad-btn[data-digit="' + state.solution[i] + '"]');
    clickEl(padButton);
    ok(state.grid[i] === state.solution[i], 'the number pad fills the selected square');

    // ---------- Notes ----------
    startLevel(4, makeRandom(9));   // 9 × 9
    i = emptyCells()[0];
    state.selected = i;
    const digit = state.solution[i];
    press('n', canvas);
    ok(state.notesMode && document.getElementById('notes-btn').getAttribute('aria-pressed') === 'true', 'N turns notes on');
    enterDigit(digit); enterDigit(digit % 9 + 1);
    ok(state.notes[i] === (bit(digit) | bit(digit % 9 + 1)) && state.grid[i] === 0, 'notes pencil in candidates without filling the square');
    enterDigit(digit % 9 + 1);
    ok(state.notes[i] === bit(digit), 'the same note again rubs it out');
    press('n', canvas);
    const peer = peerCache[i].find(p => !state.grid[p] && state.solution[p] !== digit);
    state.notes[peer] = bit(digit);
    enterDigit(digit);
    ok(state.grid[i] === digit && state.notes[i] === 0 && state.notes[peer] === 0, 'a correct digit clears its own notes and that note in its row, column and box');

    // ---------- Hints ----------
    state.selected = state.givens.indexOf(true);
    const filled = hint();
    ok(filled >= 0 && state.grid[filled] === state.solution[filled] && state.hintsUsed === 1 && state.selected === filled, 'Hint fills in a square (the easiest one when the selected square is done)');
    i = emptyCells()[0];
    state.selected = i;
    ok(hint() === i && state.grid[i] === state.solution[i], 'Hint fills the selected square when it\'s empty');

    // ---------- Winning ----------
    startLevel(0, makeRandom(1));
    fillCorrect();
    ok(state.phase === 'over' && state.lastResult.outcome === 'win' && state.lastResult.stars === 3, 'solving the board without help or mistakes, within par: 3 stars');
    ok(state.progress.unlocked === 2 && state.progress.levels['1'].stars === 3, 'level 2 unlocked');
    const saved = JSON.parse(localStorage.getItem('retroverse:sudoku'));
    ok(saved && saved.version === 1 && saved.unlocked === 2 && saved.levels['1'].stars === 3 && saved.levels['1'].best > 0, 'progress saved under retroverse:sudoku (version 1)');
    ok(starsFor(1, 0, 10, 60) === 2 && starsFor(0, 1, 10, 60) === 2 && starsFor(0, 0, 90, 60) === 2 && starsFor(2, 1, 90, 60) === 1, 'stars: 1 for solving, +1 with no mistakes and no hints, +1 within par');
    ok(computeScore(81, 100, 480, 0, 0) > computeScore(81, 400, 480, 0, 0) && computeScore(81, 100, 480, 1, 0) < computeScore(81, 100, 480, 0, 0) && computeScore(16, 999, 60, 9, 9) === 50, 'score: faster is better, mistakes and hints cost points, never below 50');
    await sleep(300);
    ok(state.phase === 'result' && document.getElementById('result-title').textContent === 'Blueprint Approved!' && document.querySelectorAll('#result-stars .star.on').length === 3, 'the result screen shows 3 stars');
    clickEl(document.getElementById('next-btn'));
    ok(state.phase === 'intro' && state.levelIndex === 1, 'Next level opens level 2');

    // A slow solve with a mistake: 1 star
    startLevel(0, makeRandom(2));
    i = emptyCells()[0];
    state.selected = i;
    enterDigit(state.solution[i] % 4 + 1);
    state.elapsedBefore = 120 * 1000;
    fillCorrect();
    state.selected = i;
    enterDigit(state.solution[i]);
    ok(state.lastResult.outcome === 'win' && state.lastResult.stars === 1, 'a wrong digit can be fixed and still solve the board; slow + mistake: 1 star');
    ok(state.progress.levels['1'].stars === 3, 'a worse result never lowers your saved stars');

    // ---------- Mistake limit ----------
    state.progress.unlocked = 10;
    openIntro(7);
    ok(/Mistakes allowed: 3/.test(document.getElementById('intro-facts').textContent), 'Careful Builder: 3 mistakes allowed');
    beginLevel();
    i = emptyCells()[0];
    state.selected = i;
    const bad = state.solution[i] % 9 + 1;
    for (let k = 0; k < 3; k++) { enterDigit(bad); erase(); }
    ok(state.phase === 'playing' && document.getElementById('mistakes').textContent === '3/3' && document.getElementById('mistakes-counter').classList.contains('warning'), 'three mistakes: still playing, the counter turns red');
    enterDigit(bad);
    ok(state.phase === 'over' && state.lastResult.outcome === 'mistakes', 'a fourth mistake ends the level');
    await sleep(300);
    ok(document.getElementById('result-title').textContent === 'Plan Rejected' && document.getElementById('next-btn').hidden && document.getElementById('result-score-line').hidden, 'the result says Plan Rejected, with no Next button');
    press('r', document.body);
    ok(state.phase === 'playing' && state.levelIndex === 7 && state.mistakes === 0, 'R starts a new puzzle');

    // ---------- Pause ----------
    press('p', canvas);
    ok(state.phase === 'paused' && !state.clockRunning && !pauseOverlay.hidden, 'P pauses, stops the clock and covers the board');
    ok(enterDigit(1) === 'blocked' && hint() === -1 && !undo(), 'nothing can be changed while paused');
    clickEl(document.getElementById('resume-btn'));
    ok(state.phase === 'playing' && state.clockRunning, 'Resume continues');
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    ok(state.phase === 'paused', 'hiding the tab pauses the game');
    delete document.hidden;
    togglePause();

    // ---------- Esc, sound ----------
    press('Escape', canvas);
    ok(state.phase === 'levels' && !state.clockRunning, 'Esc while playing goes to the level select');
    press('Escape', document.body);
    ok(state.phase === 'menu', 'Esc again goes to the menu');
    const s0 = state.soundOn;
    press('m', document.body);
    ok(state.soundOn === !s0 && soundButton.textContent === 'Sound: ' + (state.soundOn ? 'On' : 'Off'), 'M toggles sound');
    press('m', document.body);

    // ---------- Loading ----------
    localStorage.setItem('retroverse:sudoku', JSON.stringify({ version: 1, unlocked: 4, levels: { 1: { stars: 2, best: 900 }, 99: { stars: 3, best: 1 } }, soundOn: false, lastLevel: 3 }));
    state.progress = { unlocked: 1, levels: {} };
    loadProgress();
    ok(state.progress.unlocked === 4 && state.progress.levels['1'].best === 900 && !state.progress.levels['99'] && state.soundOn === false && state.levelIndex === 2, 'loading restores progress and ignores bad entries');
    localStorage.setItem('retroverse:sudoku', '{broken');
    let threw = false;
    try { loadProgress(); } catch (e) { threw = true; }
    ok(!threw, 'broken saved data does not crash the game');
    state.soundOn = true;
  } catch (e) {
    ok(false, 'EXCEPTION ' + e.stack);
  }
  finish();
})();
