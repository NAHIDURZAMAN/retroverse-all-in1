// Tests for 12 · 2048 (run with: npm test -- 12-2048)
(async function () {
  try {
    localStorage.clear();
    state.progress = { unlocked: 1, levels: {}, endlessBest: 0, endlessTile: 0 };
    state.saved = null;
    state.soundOn = true;
    Object.assign(TIMING, { slideMs: 30, popMs: 30, resultMs: 150, hintMs: 1800 });
    random = () => 0;                     // predictable spawns: first empty cell, always a 2
    const same = (a, b) => a.join() === b.join();
    const R = ROCK;

    // ---------- Start-up ----------
    ok(state.phase === 'menu' && !menuOverlay.hidden, 'starts on the menu');
    ok(document.getElementById('total-stars').textContent === '0 / 30 stars' && document.getElementById('continue-btn').hidden, 'menu: 0 / 30 stars, no Continue button');
    ok(LEVELS.length === 10, '10 levels');

    // ---------- Sliding numbers ----------
    let s = slideNumbers([2, 2, 2, 2]);
    ok(same(s.values, [4, 4, 0, 0]) && s.points === 8, '2 2 2 2 → 4 4 (each tile merges once), 8 points');
    ok(same(slideNumbers([4, 4, 8, 0]).values, [8, 8, 0, 0]), '4 4 8 → 8 8, not 16');
    ok(same(slideNumbers([2, 0, 2, 4]).values, [4, 4, 0, 0]), 'gaps close before merging: 2 _ 2 4 → 4 4');
    ok(same(slideNumbers([2, 4, 2, 4]).values, [2, 4, 2, 4]) && slideNumbers([2, 4, 2, 4]).points === 0, 'no equal neighbours: nothing changes');
    ok(same(slideNumbers([8, 8, 8]).values, [16, 8, 0]), 'three in a line: the two nearest the wall merge');

    const board = [
      2, 0, 0, 2,
      0, 4, 4, 0,
      2, 0, 0, 0,
      2, 0, 8, 8
    ];
    ok(same(moveValues(board, 4, 'left').board, [4, 0, 0, 0, 8, 0, 0, 0, 2, 0, 0, 0, 2, 16, 0, 0]), 'move left');
    ok(same(moveValues(board, 4, 'right').board, [0, 0, 0, 4, 0, 0, 0, 8, 0, 0, 0, 2, 0, 0, 2, 16]), 'move right');
    ok(same(moveValues(board, 4, 'up').board, [4, 4, 4, 2, 2, 0, 8, 8, 0, 0, 0, 0, 0, 0, 0, 0]), 'move up');
    ok(same(moveValues(board, 4, 'down').board, [0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 4, 2, 4, 4, 8, 8]), 'move down');
    ok(moveValues(board, 4, 'left').points === 4 + 8 + 16, 'points = the values of the new tiles');
    ok(same(moveValues([0, 2, R, 2, 0, 0, 0, 0, 0], 3, 'left').board, [2, 0, R, 2, 0, 0, 0, 0, 0]), 'an asteroid stops tiles');
    ok(same(moveValues([2, R, 2, 0, 0, 0, 0, 0, 0], 3, 'left').board, [2, R, 2, 0, 0, 0, 0, 0, 0]) && !moveValues([2, R, 2, 0, 0, 0, 0, 0, 0], 3, 'left').moved, 'tiles cannot merge through an asteroid');
    const stuck = [2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2];
    ok(!canMove(stuck, 4) && canMove([2, 2, 4, 8, 4, 8, 2, 4, 2, 4, 8, 2, 4, 2, 4, 8], 4), 'game over only when no move changes the board');

    // ---------- Moving tile objects matches the number rules ----------
    setupLevel(0);
    let agree = true, idsKept = true;
    for (let t = 0; t < 200; t++) {
      const size = 3 + (t % 3);
      state.size = size;
      state.rocks = new Array(size * size).fill(false);
      if (t % 4 === 0) { state.rocks[4] = true; }
      const values = state.rocks.map(r => r ? R : (Math.random() < 0.4 ? 0 : 2 ** (1 + Math.floor(Math.random() * 4))));
      setBoardFromValues(values);
      const dir = DIRS[t % 4];
      const expected = moveValues(values, size, dir);
      const result = moveTiles(dir);
      if (!same(boardValues(), expected.board) || result.points !== expected.points || result.moved !== expected.moved) { agree = false; break; }
    }
    ok(agree, '200 random boards: the animated tiles end up exactly like moveValues()');
    state.size = 4; state.rocks = new Array(16).fill(false);
    setBoardFromValues([2, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4]);
    const idFour = state.cells[15].id;
    moveTiles('left');
    ok(state.cells[12] && state.cells[12].id === idFour && state.cells[12].fromC === 3, 'a sliding tile keeps its id and remembers where it came from');
    ok(state.cells[0].value === 4 && state.cells[0].kind === 'merge' && state.ghosts.length === 2, 'a merge makes a new tile and two gliding ghosts');
    random = () => 0.95;
    const spawned = spawnTile(0);
    ok(spawned && spawned.value === 4, 'spawns a 4 when the random number is ≥ 0.9');
    random = () => 0;

    // ---------- Hint AI ----------
    const only = [2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 8, 8];
    ok(bestDirection(only, 4) === 'left' || bestDirection(only, 4) === 'right', 'expectimax picks a move that works when only one row can merge');
    ok(bestDirection(stuck, 4) === null, 'no hint when no move is possible');

    // ---------- Menu → levels → intro → play ----------
    openMenu();
    press('Enter', document.body);
    ok(state.phase === 'levels' && !levelsOverlay.hidden, 'Enter on the menu opens the level select');
    const tiles = document.querySelectorAll('.level-tile');
    ok(tiles.length === 10 && !tiles[0].disabled && tiles[1].disabled && tiles[0].querySelector('.num').textContent === '64', 'level 1 open (goal 64), later levels locked');
    clickEl(tiles[0]);
    ok(state.phase === 'intro' && document.getElementById('intro-title').textContent === 'First Light', 'clicking level 1 opens its intro');
    press('Enter', document.body);
    ok(state.phase === 'playing' && boardValues().filter(v => v > 0).length === 2, 'the level starts with two tiles');
    ok(!state.clockRunning, 'the clock waits for the first move');

    // ---------- Moves, bump, undo, hint ----------
    setBoardFromValues([2, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    press('ArrowLeft', canvas);
    ok(state.moves === 1 && state.score === 4 && boardValues()[0] === 4 && boardValues()[1] === 2, 'ArrowLeft: 2 + 2 merge into 4 (+4 points), and a new 2 appears');
    ok(state.clockRunning, 'the clock starts with the first move');
    press('ArrowLeft', canvas);
    ok(state.moves === 1 && state.bump && state.bump.dir === 'left', 'a move that changes nothing is not counted (the board bumps)');
    press('d', canvas);
    ok(state.moves === 2, 'WASD works too');
    ok(undo() && state.moves === 1 && state.score === 4 && same(boardValues().slice(0, 2), [4, 2]) && state.helpUsed, 'Undo restores the board, score and moves (and counts as help)');
    startLevel(0);
    ok(!state.helpUsed && state.score === 0 && state.moves === 0, 'restart clears everything');
    const hintDir = showHint();
    ok(DIRS.includes(hintDir) && state.hint && state.hint.dir === hintDir && state.helpUsed, 'Hint shows a direction (and counts as help)');

    // ---------- Swipe ----------
    startLevel(0);
    setBoardFromValues([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2]);
    const r = canvas.getBoundingClientRect();
    const swipe = (x1, y1, x2, y2) => {
      canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.left + x1, clientY: r.top + y1, pointerId: 5, isPrimary: true, pointerType: 'touch', button: 0 }));
      canvas.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: r.left + x2, clientY: r.top + y2, pointerId: 5, isPrimary: true, pointerType: 'touch', button: 0 }));
    };
    swipe(200, 200, 200, 60);
    ok(boardValues()[3] === 2 && state.moves === 1, 'swiping up slides the tiles up');
    swipe(200, 200, 205, 210);
    ok(state.moves === 1, 'a tiny tap is not a swipe');

    // ---------- Win level 1 ----------
    startLevel(0);
    setBoardFromValues([32, 32, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    playMove('left');
    ok(state.phase === 'over' && state.lastResult.outcome === 'win' && highestTile() === 64, 'making a 64 completes level 1');
    ok(state.lastResult.stars === 3 && state.progress.unlocked === 2 && state.progress.levels['1'].stars === 3, 'no help, within par: 3 stars, level 2 unlocked');
    const saved = JSON.parse(localStorage.getItem('retroverse:2048'));
    ok(saved && saved.version === 1 && saved.unlocked === 2 && saved.levels['1'].stars === 3 && saved.levels['1'].best === 64 && saved.current === null, 'progress saved under retroverse:2048 (version 1), no game in progress');
    ok(!playMove('right'), 'no moves after the level is over');
    await sleep(300);
    ok(state.phase === 'result' && !resultOverlay.hidden && document.getElementById('result-title').textContent === 'Goal Reached!', 'the result screen appears');
    ok(document.querySelectorAll('#result-stars .star.on').length === 3 && !document.getElementById('next-btn').hidden, 'result shows 3 stars and Next level');
    ok(starsFor(true, 10, 60) === 2 && starsFor(false, 99, 60) === 2 && starsFor(true, 99, 60) === 1, 'stars: 1 for the goal, +1 without help, +1 within par');

    // ---------- Stuck ----------
    clickEl(document.getElementById('next-btn'));
    clickEl(document.getElementById('intro-start'));
    ok(state.phase === 'playing' && state.levelIndex === 1 && state.goal === 128, 'Next level: make 128');
    setBoardFromValues(stuck);
    afterMove();
    ok(state.phase === 'over' && state.lastResult.outcome === 'stuck', 'a full board with no merges ends the level');
    await sleep(300);
    ok(document.getElementById('result-title').textContent === 'Out of Space' && document.getElementById('next-btn').hidden, 'stuck result: no Next level');
    press('r', document.body);
    ok(state.phase === 'playing' && state.moves === 0 && state.levelIndex === 1, 'R retries');

    // ---------- Special levels ----------
    state.progress.unlocked = 10;
    openIntro(2); beginLevel();
    ok(state.size === 3 && state.cells.length === 9, 'level 3 is 3 × 3');
    openIntro(4); beginLevel();
    ok(state.rocks[0] && state.rocks[15] && boardValues()[0] === R && boardValues()[15] === R, 'level 5 has asteroids in two corners');
    let rocksSafe = true;
    random = Math.random;
    for (let i = 0; i < 40; i++) { setBoardFromValues(boardValues().map(v => v === R ? R : 0)); spawnTile(0); if (state.cells[0] || state.cells[15]) rocksSafe = false; }
    random = () => 0;
    ok(rocksSafe, 'new tiles never appear on an asteroid');
    openIntro(5); beginLevel();
    ok(state.moveLimit === 160 && document.getElementById('moves-label').textContent === 'Fuel', 'level 6 has 160 moves of fuel');
    state.moves = 159;
    setBoardFromValues([2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    playMove('right');
    ok(state.phase === 'over' && state.lastResult.outcome === 'fuel', 'running out of fuel ends the level');
    await sleep(300);
    ok(document.getElementById('result-title').textContent === 'Out of Fuel', 'fuel result');

    // ---------- Saving a game in progress ----------
    openIntro(1); beginLevel();
    setBoardFromValues([2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 8]);
    playMove('left');
    const midGame = boardValues().slice();
    const midScore = state.score;
    let store = JSON.parse(localStorage.getItem('retroverse:2048'));
    ok(store.current && store.current.levelIndex === 1 && same(store.current.values, midGame), 'the game in progress is saved after every move');
    openMenu();
    state.saved = null;
    loadProgress();
    openMenu();
    ok(state.saved && !document.getElementById('continue-btn').hidden && document.getElementById('continue-btn').textContent === 'Continue Level 2', 'the menu offers Continue Level 2');
    clickEl(document.getElementById('continue-btn'));
    ok(state.phase === 'playing' && state.levelIndex === 1 && same(boardValues(), midGame) && state.score === midScore && state.moves === 1, 'Continue restores the board, score and moves');
    store.current.values = [2, 2];
    localStorage.setItem('retroverse:2048', JSON.stringify(store));
    state.saved = null;
    loadProgress();
    ok(state.saved === null, 'a broken saved game is ignored');

    // ---------- Endless ----------
    openMenu();
    clickEl(document.getElementById('endless-btn'));
    ok(state.mode === 'endless' && state.phase === 'playing' && document.getElementById('level-number').textContent === 'Endless', 'Endless starts a 4 × 4 game');
    setBoardFromValues([1024, 1024, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    playMove('left');
    ok(state.phase === 'playing' && state.goalReached && state.toast && /Supernova/.test(state.toast.text), 'making 2048 in Endless celebrates and keeps going');
    setBoardFromValues(stuck);
    state.score = 5000;
    afterMove();
    ok(state.progress.endlessBest === 5000 && state.lastResult.newBest, 'Endless game over records the best score');
    await sleep(300);
    ok(document.getElementById('result-title').textContent === 'Game Over' && document.getElementById('result-stars').hidden && document.getElementById('retry-btn').textContent === 'New game', 'Endless result: Game Over, no stars, New game');
    press('Escape', document.body);
    ok(state.phase === 'menu' && /5000/.test(document.getElementById('endless-best').textContent), 'Esc goes to the menu, which shows the Endless best');

    // ---------- Pause ----------
    startLevel(0);
    playMove('left') || playMove('right');
    press('p', canvas);
    ok(state.phase === 'paused' && !state.clockRunning, 'P pauses and stops the clock');
    const movesBefore = state.moves;
    press('ArrowUp', canvas); press('ArrowDown', canvas);
    ok(state.moves === movesBefore, 'no moves while paused');
    clickEl(document.getElementById('resume-btn'));
    ok(state.phase === 'playing' && state.clockRunning, 'Resume continues');
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    ok(state.phase === 'paused', 'hiding the tab pauses the game');
    delete document.hidden;
    togglePause();

    // ---------- Esc, sound, levels screen ----------
    press('Escape', canvas);
    ok(state.phase === 'levels', 'Esc while playing goes to the level select');
    ok(document.querySelectorAll('.level-tile .tile-stars span.on').length >= 3, 'level tiles show earned stars');
    press('Escape', document.body);
    ok(state.phase === 'menu', 'Esc again goes to the menu');
    const s0 = state.soundOn;
    press('m', document.body);
    ok(state.soundOn === !s0 && soundButton.textContent === 'Sound: ' + (state.soundOn ? 'On' : 'Off'), 'M toggles sound');
    press('m', document.body);

    // ---------- Loading ----------
    localStorage.setItem('retroverse:2048', JSON.stringify({ version: 1, unlocked: 4, levels: { 1: { stars: 2, best: 900 }, 99: { stars: 3, best: 1 } }, endlessBest: 1234, soundOn: false, lastLevel: 3 }));
    state.progress = { unlocked: 1, levels: {}, endlessBest: 0, endlessTile: 0 };
    loadProgress();
    ok(state.progress.unlocked === 4 && state.progress.levels['1'].best === 900 && !state.progress.levels['99'] && state.progress.endlessBest === 1234 && state.soundOn === false && state.levelIndex === 2, 'loading restores progress and ignores bad entries');
    localStorage.setItem('retroverse:2048', '{broken');
    let threw = false;
    try { loadProgress(); } catch (e) { threw = true; }
    ok(!threw, 'broken saved data does not crash the game');
    state.soundOn = true;
  } catch (e) {
    ok(false, 'EXCEPTION ' + e.stack);
  }
  finish();
})();
