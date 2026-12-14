// Tests for 11 · Four in a Row (run with: npm test -- 11-four)
(async function () {
  try {
    localStorage.clear();
    state.progress = { unlocked: 1, levels: {} };
    state.soundOn = true;
    Object.assign(TIMING, { thinkMs: 20, aimMs: 20, resultMs: 150, hintMs: 2600 });
    const realPickAiMove = pickAiMove;
    const waitForTurn = async (player, ms = 3000) => {
      const end = performance.now() + ms;
      while (performance.now() < end && !(state.phase !== 'playing' || state.turn === player)) await sleep(15);
    };
    const boardFrom = (cols, rows, moves) => {
      const b = createBoard(cols, rows);
      moves.forEach(([col, player]) => drop(b, col, player));
      return b;
    };
    const pointerAt = (col) => {
      const g = geometry();
      const r = canvas.getBoundingClientRect();
      const x = r.left + colX(g, col) / view.w * r.width;
      const y = r.top + (g.y0 + 20) / view.h * r.height;
      canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 3, isPrimary: true, pointerType: 'mouse', button: 0 }));
    };

    // ---------- Start-up ----------
    ok(state.phase === 'menu' && !menuOverlay.hidden, 'starts on the menu');
    ok(document.getElementById('total-stars').textContent === '0 / 30 stars', 'menu shows 0 / 30 stars');
    ok(LEVELS.length === 10, '10 levels');

    // ---------- The board ----------
    let b = createBoard(7, 6);
    ok(b.open === 42 && b.windows.length === 69, '7 × 6 board: 42 cells and the 69 possible lines of four');
    ok(drop(b, 3, PINK) === 0 && drop(b, 3, MINT) === 1 && b.heights[3] === 2 && cellAt(b, 3, 1) === MINT, 'gravity: candies stack from the bottom row');
    for (let i = 0; i < 4; i++) drop(b, 3, PINK);
    ok(!canDrop(b, 3) && canDrop(b, 2) && !canDrop(b, -1) && !canDrop(b, 7), 'a full column (and a column off the board) refuses candies');
    undrop(b, 3);
    ok(canDrop(b, 3) && b.count === 5, 'undrop takes the top candy back');

    b = boardFrom(7, 6, [[0, PINK], [1, PINK], [2, PINK]]);
    ok(!lineThrough(b, 2, 0, PINK), 'three in a row is not a win');
    drop(b, 3, PINK);
    const across = lineThrough(b, 3, 0, PINK);
    ok(across && across.length === 4 && across[0][0] === 0 && across[3][0] === 3, 'four across wins (line from left to right)');
    b = boardFrom(7, 6, [[5, MINT], [5, MINT], [5, MINT], [5, MINT]]);
    ok(lineThrough(b, 5, 3, MINT) && !lineThrough(b, 5, 3, PINK), 'four up wins, only for its own colour');
    // Diagonal ↗: (0,0) (1,1) (2,2) (3,3)
    b = boardFrom(7, 6, [[0, PINK], [1, MINT], [1, PINK], [2, MINT], [2, MINT], [2, PINK], [3, MINT], [3, MINT], [3, MINT], [3, PINK]]);
    ok(lineThrough(b, 3, 3, PINK) && lineThrough(b, 0, 0, PINK), 'diagonal ↗ wins, found from either end');
    // Diagonal ↘: (3,0) (2,1) (1,2) (0,3)
    b = boardFrom(7, 6, [[3, PINK], [2, MINT], [2, PINK], [1, MINT], [1, MINT], [1, PINK], [0, MINT], [0, MINT], [0, MINT], [0, PINK]]);
    ok(lineThrough(b, 0, 3, PINK) && lineThrough(b, 2, 1, PINK), 'diagonal ↘ wins');
    b = boardFrom(7, 6, [[0, PINK], [1, PINK], [2, PINK], [4, PINK], [5, PINK]]);
    drop(b, 3, PINK);
    ok(lineThrough(b, 3, 0, PINK).length === 6, 'a line of six is returned whole');

    const choco = boardForLevel(LEVELS[5]);
    ok(choco.open === 38 && choco.heights[3] === 2 && cellAt(choco, 1, 0) === BLOCK && choco.windows.length < 69, 'chocolate blocks fill cells, raise columns and break lines');
    const vat = boardForLevel(LEVELS[6]);
    ok(vat.cols === 9 && vat.rows === 7 && vat.order[0] === 4, 'the Big Vat is 9 × 7 and searches from the centre');

    // ---------- The robot's brain ----------
    b = boardFrom(7, 6, [[0, MINT], [6, PINK], [1, MINT], [6, PINK], [2, MINT], [5, PINK]]);
    ok(searchBestMove(b, MINT, 1, 500).col === 3, 'AI takes an immediate win');
    b = boardFrom(7, 6, [[0, PINK], [6, MINT], [1, PINK], [5, MINT], [2, PINK]]);
    ok(searchBestMove(b, MINT, 2, 500).col === 3, 'AI blocks your immediate win');
    ok(searchBestMove(createBoard(7, 6), PINK, 6, 2000).col === 3, 'on an empty board the AI starts in the centre');
    ok(evaluate(boardFrom(7, 6, [[3, PINK], [3, PINK]]), PINK) > 0 && evaluate(boardFrom(7, 6, [[3, PINK], [3, PINK]]), MINT) < 0, 'the heuristic is positive for the side that is ahead');
    let t0 = performance.now();
    const deep = searchBestMove(createBoard(9, 7), MINT, 30, 120);
    const took = performance.now() - t0;
    ok(took < 600 && deep.depth >= 3 && deep.depth < 30, 'iterative deepening stops at the time budget (' + Math.round(took) + ' ms, depth ' + deep.depth + ')');
    b = boardFrom(7, 6, [[3, PINK], [3, MINT]]);
    const snapshot = b.cells.join() + '|' + b.heights.join() + '|' + b.count;
    searchBestMove(b, PINK, 6, 500);
    ok(b.cells.join() + '|' + b.heights.join() + '|' + b.count === snapshot, 'searching leaves the board exactly as it was');

    // ---------- The puzzle level ----------
    const puzzle = boardForLevel(LEVELS[7]);
    const pinks = puzzle.cells.filter(v => v === PINK).length;
    const mints = puzzle.cells.filter(v => v === MINT).length;
    ok(pinks === 6 && mints === 6 && puzzle.count === 12 && puzzle.heights[1] === 3 && puzzle.heights[6] === 2, 'Secret Recipe preset loads (6 + 6 candies, correct heights)');
    ok(!legalColumns(puzzle).some(c => wouldWin(puzzle, c, PINK) || wouldWin(puzzle, c, MINT)), 'the puzzle has no one-move win for either side');
    const forced = searchBestMove(puzzle, PINK, 6, 5000);
    ok(forced.score === WIN_SCORE - 4 && forced.cols.length === 1, 'the puzzle has exactly one first move that forces a win in 3');

    // ---------- Stars and score ----------
    ok(starsFor(5, 9, false) === 3 && starsFor(12, 9, false) === 2 && starsFor(5, 9, true) === 2 && starsFor(12, 9, true) === 1, 'stars: 3 within par, 2 over par, help costs one');
    ok(computeScore(30, 10, false) > computeScore(10, 10, false) && computeScore(30, 10, false) > computeScore(30, 100, false) && computeScore(30, 10, true) < computeScore(30, 10, false), 'score rewards empty cells and speed; help halves it');

    // ---------- Menu → levels → intro → play ----------
    press('Enter', document.body);
    ok(state.phase === 'levels' && !levelsOverlay.hidden, 'Enter on the menu opens the level select');
    const tiles = document.querySelectorAll('.level-tile');
    ok(tiles.length === 10 && !tiles[0].disabled && tiles[1].disabled && tiles[1].querySelector('.lock'), 'level 1 open, later levels locked');
    clickEl(tiles[0]);
    ok(state.phase === 'intro' && document.getElementById('intro-title').textContent === 'Taste Test', 'clicking level 1 opens its intro');
    ok(/Par for ★★★: 9 moves/.test(document.getElementById('intro-facts').textContent), 'the intro lists the par');
    pickAiMove = () => 6;                     // a predictable Whisk for the flow tests
    press('Enter', document.body);
    ok(state.phase === 'playing' && state.turn === PINK && state.board.count === 0, 'Enter on the intro starts the level with your turn');

    // ---------- Turns ----------
    ok(humanDrop(3) && state.board.heights[3] === 1 && state.myMoves === 1 && state.turn === MINT, 'your candy drops and it becomes Whisk\'s turn');
    ok(state.aiThinking && turnText().includes('Whisk'), 'the HUD shows Whisk thinking');
    ok(!humanDrop(2) && state.board.heights[2] === 0, 'you cannot drop while Whisk is thinking');
    await waitForTurn(PINK);
    ok(state.turn === PINK && state.board.heights[6] === 1 && state.history.length === 2, 'Whisk answers, then it is your turn again');
    ok(state.clockRunning, 'the clock is running');

    // ---------- Undo and hint ----------
    ok(undo() && state.history.length === 0 && state.board.count === 0 && state.turn === PINK && state.helpUsed, 'Undo takes back your candy and Whisk\'s answer (and costs a star)');
    ok(!undo(), 'nothing left to undo');
    startLevel(0);
    ok(!state.helpUsed && state.board.count === 0, 'restart clears help and the board');
    for (const col of [0, 1, 2]) { humanDrop(col); await waitForTurn(PINK); }
    ok(showHint() === 3 && state.hint && state.hint.col === 3 && state.helpUsed, 'Hint finds your winning column (and costs a star)');
    startLevel(0);

    // ---------- Keyboard and mouse ----------
    press('4', canvas);
    ok(state.board.heights[3] === 1, 'key 4 drops in column 4');
    await waitForTurn(PINK);
    press('ArrowLeft', canvas); press('ArrowLeft', canvas);
    ok(state.cursor === 1 && state.showCursor, 'arrow keys move the column cursor');
    press(' ', canvas);
    ok(state.board.heights[1] === 1, 'Space drops at the cursor');
    await waitForTurn(PINK);
    pointerAt(5);
    ok(state.board.heights[5] === 1, 'clicking a column drops a candy there');
    await waitForTurn(PINK);
    state.board.heights[0] = state.board.rows;   // pretend column 1 is full
    ok(!humanDrop(0) && state.flash && state.flash.col === 0 && state.turn === PINK, 'a full column flashes and refuses the candy');
    state.board.heights[0] = 0;

    // ---------- Pause ----------
    startLevel(0);
    humanDrop(3);
    press('p', canvas);
    ok(state.phase === 'paused' && !pauseOverlay.hidden && !state.aiThinking, 'P pauses and stops Whisk thinking');
    await sleep(120);
    ok(state.board.count === 1 && state.turn === MINT, 'Whisk does not move while paused');
    clickEl(document.getElementById('resume-btn'));
    await waitForTurn(PINK);
    ok(state.phase === 'playing' && state.board.count === 2, 'after Resume, Whisk takes its turn');
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    ok(state.phase === 'paused', 'hiding the tab pauses the game');
    delete document.hidden;
    togglePause();

    // ---------- Win level 1 ----------
    startLevel(0);
    for (const col of [3, 3, 3]) { humanDrop(col); await waitForTurn(PINK); }
    humanDrop(3);
    ok(state.phase === 'over' && state.outcome === 'win' && state.winLine.length === 4, 'four up in column 4 wins');
    ok(state.lastResult.stars === 3 && state.progress.unlocked === 2 && state.progress.levels['1'].stars === 3, '4 moves (par 9): 3 stars, level 2 unlocked');
    const saved = JSON.parse(localStorage.getItem('retroverse:four-in-a-row'));
    ok(saved && saved.version === 1 && saved.unlocked === 2 && saved.levels['1'].stars === 3 && saved.levels['1'].best > 0, 'progress saved under retroverse:four-in-a-row (version 1)');
    ok(!humanDrop(4), 'no more moves after the game is over');
    await sleep(300);
    ok(state.phase === 'result' && !resultOverlay.hidden && document.getElementById('result-title').textContent === 'Sweet Victory!', 'the result screen appears');
    ok(document.querySelectorAll('#result-stars .star.on').length === 3 && !document.getElementById('new-best').hidden && !document.getElementById('next-btn').hidden, 'result shows 3 stars, New best! and Next level');

    // ---------- Lose ----------
    clickEl(document.getElementById('next-btn'));
    ok(state.phase === 'intro' && state.levelIndex === 1, 'Next level opens level 2');
    clickEl(document.getElementById('intro-start'));
    for (const col of [0, 1, 0, 1]) { if (state.phase === 'playing') { humanDrop(col); await waitForTurn(PINK); } }
    ok(state.phase === 'over' && state.outcome === 'loss' && state.mood === 'happy', 'Whisk lines up four in column 7 and wins (and looks happy)');
    await sleep(300);
    ok(document.getElementById('result-title').textContent === 'Whisk Wins' && document.getElementById('next-btn').hidden && document.getElementById('result-stars').querySelectorAll('.on').length === 0, 'loss: no stars and no Next level');
    ok(state.progress.unlocked === 2, 'a loss unlocks nothing');
    press('r', document.body);
    ok(state.phase === 'playing' && state.levelIndex === 1 && state.board.count === 0, 'R retries the level');

    // ---------- Whisk goes first ----------
    state.progress.unlocked = 10;
    openIntro(4);
    ok(state.board.count === 0 && /Whisk/.test(document.getElementById('intro-facts').textContent), 'level 5 intro says Whisk goes first');
    beginLevel();
    ok(state.turn === MINT, 'Whisk has the first turn');
    await waitForTurn(PINK);
    ok(state.board.count === 1 && state.turn === PINK, 'Whisk drops first, then it is your turn');

    // ---------- The puzzle with the real Whisk ----------
    pickAiMove = realPickAiMove;
    openIntro(7);
    beginLevel();
    ok(state.moveLimit === 3 && document.getElementById('par-label').textContent === 'Limit', 'Secret Recipe has a 3-move limit');
    for (let i = 0; i < 3 && state.phase === 'playing'; i++) {
      humanDrop(searchBestMove(state.board, PINK, 6, 3000).col);
      await waitForTurn(PINK, 5000);
    }
    ok(state.phase === 'over' && state.outcome === 'win' && state.myMoves === 3, 'the forced line beats the real (perfect-defending) Whisk in 3 moves');
    pickAiMove = () => 0;
    startLevel(7);
    for (const col of [6, 6, 6]) { if (state.phase === 'playing') { humanDrop(col); await waitForTurn(PINK); } }
    ok(state.phase === 'over' && state.outcome === 'limit', 'three moves without a win fails the puzzle');
    await sleep(300);
    ok(document.getElementById('result-title').textContent === 'Recipe Failed', 'puzzle failure result');

    // ---------- Two players ----------
    openMenu();
    clickEl(document.getElementById('duo-btn'));
    ok(state.mode === 'duo' && state.phase === 'playing' && state.turn === PINK && document.getElementById('level-number').textContent === 'Two players', '2 Players starts a local game, Strawberry first');
    humanDrop(3);
    ok(state.turn === MINT && !state.aiThinking, 'in duo mode the second player moves by hand');
    humanDrop(3);
    ok(state.turn === PINK && state.myMoves === 2, 'turns alternate');
    ok(undo() && state.turn === MINT && state.board.count === 1 && !state.helpUsed, 'duo Undo takes back one candy');
    startDuo();
    for (const col of [0, 6, 0, 6, 0, 6, 0]) humanDrop(col);
    ok(state.outcome === PINK && state.duoScore[PINK] === 1 && state.duoFirst === MINT, 'Strawberry wins; the score counts and Mint starts the next game');
    await sleep(300);
    ok(document.getElementById('result-title').textContent === 'Strawberry Wins!' && document.getElementById('result-stars').hidden && document.getElementById('retry-btn').textContent === 'Play again', 'duo result: winner, no stars, Play again');
    clickEl(document.getElementById('retry-btn'));
    ok(state.phase === 'playing' && state.turn === MINT, 'Play again: Mint goes first this time');
    startDuo();
    const DRAW = [1, 6, 0, 1, 4, 0, 0, 6, 1, 0, 3, 0, 1, 0, 1, 3, 5, 6, 4, 3, 5, 5, 4, 3, 6, 1, 5, 2, 6, 6, 5, 5, 2, 4, 2, 4, 2, 2, 3, 4, 3, 2];
    state.turn = PINK;
    DRAW.forEach(col => humanDrop(col));
    ok(state.outcome === 'draw' && isFull(state.board) && state.duoScore.draws === 1, 'a full rack with no four is a draw');
    await sleep(300);
    ok(document.getElementById('result-title').textContent === 'It\'s a Draw!', 'draw result');
    press('Escape', document.body);
    ok(state.phase === 'menu', 'Esc in duo mode goes back to the menu');

    // ---------- Esc, sound, levels screen ----------
    pickAiMove = realPickAiMove;
    openIntro(0);
    beginLevel();
    press('Escape', canvas);
    ok(state.phase === 'levels' && state.mode === 'levels', 'Esc while playing goes to the level select');
    ok(document.querySelectorAll('.level-tile .tile-stars span.on').length >= 3, 'level tiles show earned stars');
    press('Escape', document.body);
    ok(state.phase === 'menu' && document.getElementById('total-stars').textContent.startsWith('6 / 30'), 'Esc again goes to the menu, which counts the stars');
    const s0 = state.soundOn;
    press('m', document.body);
    ok(state.soundOn === !s0 && soundButton.textContent === 'Sound: ' + (state.soundOn ? 'On' : 'Off'), 'M toggles sound');
    press('m', document.body);

    // ---------- Loading ----------
    localStorage.setItem('retroverse:four-in-a-row', JSON.stringify({ version: 1, unlocked: 4, levels: { 1: { stars: 2, best: 900 }, 99: { stars: 3, best: 1 } }, soundOn: false, lastLevel: 3 }));
    state.progress = { unlocked: 1, levels: {} };
    loadProgress();
    ok(state.progress.unlocked === 4 && state.progress.levels['1'].best === 900 && !state.progress.levels['99'] && state.soundOn === false && state.levelIndex === 2, 'loading restores progress and ignores bad entries');
    localStorage.setItem('retroverse:four-in-a-row', '{broken');
    let threw = false;
    try { loadProgress(); } catch (e) { threw = true; }
    ok(!threw, 'broken saved data does not crash the game');
    state.soundOn = true;
  } catch (e) {
    ok(false, 'EXCEPTION ' + e.stack);
  }
  finish();
})();
