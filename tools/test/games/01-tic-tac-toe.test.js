(async function () {
  const out = [];
  let fails = 0;
  const ok = (cond, msg) => { out.push((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) fails++; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const click = el => el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  const key = k => (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  function clickCell(i) {
    const r = canvas.getBoundingClientRect(), s = r.width / 3;
    canvas.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left + (i % 3) * s + s / 2, clientY: r.top + Math.floor(i / 3) * s + s / 2 }));
  }
  try {
    localStorage.clear(); state.scores = {};
    // --- Rules ---
    for (const line of WIN_LINES) for (const p of ['X', 'O']) {
      const b = Array(9).fill(null); line.forEach(i => b[i] = p);
      const r = checkResult(b); if (!r || r.player !== p || r.line !== line) ok(false, 'win line ' + line + ' ' + p);
    }
    ok(true, 'all 8 win lines detected for X and O');
    ok(checkResult(['X','O','X','X','O','O','O','X','X']).player === 'draw', 'full board without line = draw');
    ok(checkResult(['X','O',null,null,null,null,null,null,null]) === null, 'in-progress board = null');
    ok(checkResult(['X','X','X','O','O','X','O','X','O']).player === 'X', 'full board with a line = win, not draw');

    // --- Medium AI ---
    let b = ['X','X',null, null,'O',null, null,null,null];
    ok(chooseCpuMove(b, 'medium') === 2, 'medium blocks X at square 2');
    b = ['X','X',null, 'O','O',null, 'X',null,null];
    ok(chooseCpuMove(b, 'medium') === 5, 'medium prefers winning over blocking');
    for (let i = 0; i < 50; i++) { const e = chooseCpuMove(['X',null,'O',null,'X',null,null,null,null], 'easy'); if (![1,3,5,6,7,8].includes(e)) { ok(false, 'easy picked occupied'); break; } }
    ok(true, 'easy only picks empty squares');

    // --- Hard AI never loses (every human line of play, both starters) ---
    let games = 0, losses = 0, cpuWins = 0;
    function explore(board, turn) {
      const r = checkResult(board);
      if (r) { games++; if (r.player === HUMAN) losses++; if (r.player === CPU) cpuWins++; return; }
      if (turn === CPU) { const m = chooseCpuMove(board, 'hard'); board[m] = CPU; explore(board, HUMAN); board[m] = null; }
      else for (const i of getEmptyCells(board)) { board[i] = HUMAN; explore(board, CPU); board[i] = null; }
    }
    for (let rep = 0; rep < 2; rep++) { explore(Array(9).fill(null), HUMAN); explore(Array(9).fill(null), CPU); }
    ok(losses === 0, `hard CPU never loses (${games} games explored, CPU won ${cpuWins}, lost ${losses})`);

    // --- UI flow: 2 players with mouse ---
    ok(state.phase === 'menu' && !menuOverlay.hidden, 'starts on the menu');
    document.querySelector('input[name=mode][value=pvp]').click();
    ok(difficultyGroup.hidden, 'difficulty hidden for 2 players');
    click(document.getElementById('start-btn'));
    ok(state.phase === 'playing' && menuOverlay.hidden && state.mode === 'pvp', 'start button begins pvp round');
    ok(statusText.textContent === "Player X's turn", 'status shows X turn: ' + statusText.textContent);
    [0, 3, 1, 4].forEach(clickCell);
    clickCell(3); // occupied: ignored
    ok(state.board.join(',') === 'X,X,,O,O,,,,', 'clicks place alternating marks, occupied ignored');
    clickCell(2);
    ok(state.phase === 'over' && state.winner === 'X' && state.winLine.join() === '0,1,2', 'X wins top row');
    ok(document.getElementById('score-x').textContent === '1', 'X score shows 1');
    clickCell(8); ok(state.board[8] === null, 'no moves after game over');
    ok(resultOverlay.hidden, 'result overlay waits for animation');
    await sleep(1300);
    ok(!resultOverlay.hidden && resultTitle.textContent === 'X Wins!', 'result overlay: ' + resultTitle.textContent + ' / ' + resultText.textContent);
    click(document.getElementById('again-btn'));
    ok(state.phase === 'playing' && state.currentPlayer === 'O' && state.board.every(c => c === null), 'play again: board cleared, O starts');

    // --- Keyboard ---
    key('5'); ok(state.board[4] === 'O', 'number key 5 places centre');
    key('ArrowRight'); ok(state.cursorCell === 5 && state.showCursor, 'arrow moves cursor');
    key('d'); ok(state.cursorCell === 3, 'cursor wraps around (D)');
    key('Enter'); ok(state.board[3] === 'X', 'Enter places at cursor');
    key(' '); ok(state.board[3] === 'X' && state.currentPlayer === 'O', 'Space on taken square does nothing');
    key('r'); ok(state.board.every(c => c === null) && state.currentPlayer === 'O', 'R restarts round with same starter');

    // --- Draw ---
    // O X O / O X X / X O O  played in order with O starting
    [0, 1, 2, 4, 3, 5, 8, 6, 7].forEach(i => key(String(i + 1)));
    ok(state.winner === 'draw' && document.getElementById('score-draw').textContent === '1', 'draw detected and counted: ' + state.board.join(''));
    ok(state.roundStarter === 'X', 'starter alternates back to X');

    // --- Persistence ---
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    ok(saved && saved.scores.pvp.X === 1 && saved.scores.pvp.draw === 1, 'scores saved to localStorage');

    // --- CPU mode ---
    key('Escape');
    ok(state.phase === 'menu' && !menuOverlay.hidden, 'Esc opens menu');
    document.querySelector('input[name=mode][value=cpu]').click();
    document.querySelector('input[name=difficulty][value=hard]').click();
    click(document.getElementById('start-btn'));
    ok(state.mode === 'cpu' && state.difficulty === 'hard' && document.getElementById('score-x').textContent === '0', 'cpu-hard has its own score');
    ok(document.getElementById('label-o').textContent === 'CPU · O', 'labels switch to CPU');
    clickCell(0);
    ok(state.cpuThinking && statusText.textContent.startsWith('CPU'), 'CPU thinking after human move');
    clickCell(1); ok(state.board[1] === null, 'input blocked while CPU thinks');
    await sleep(700);
    ok(state.board.filter(Boolean).length === 2 && state.board[4] === 'O', 'hard CPU answers corner with centre');
    // CPU starts next round when human begins a new round after finishing? Force via restart from over
    clickCell(1); await sleep(700); // cpu blocks 2
    ok(state.board[2] === 'O', 'CPU blocks the top row');
    key('Escape'); const before = state.board.filter(Boolean).length;
    await sleep(800);
    ok(state.board.filter(Boolean).length === before, 'opening menu cancels pending CPU moves');
    // CPU starting
    click(document.getElementById('start-btn'));
    state.roundStarter = 'O'; startRound();
    ok(state.cpuThinking, 'CPU moves first when it is the starter');
    await sleep(700);
    ok(state.board.filter(Boolean).length === 1 && state.currentPlayer === 'X', 'CPU opening move placed');

    // --- Sound toggle ---
    const s0 = state.soundOn; key('m');
    ok(state.soundOn === !s0 && soundButton.textContent.includes(state.soundOn ? 'On' : 'Off'), 'M toggles sound');
    key('m');

    // --- Reset score (two clicks) ---
    const rb = document.getElementById('reset-btn'); currentScores().X = 5; updateScoreboard();
    click(rb); ok(currentScores().X === 5 && rb.textContent.includes('Sure'), 'first reset click only arms the button');
    click(rb); ok(currentScores().X === 0 && rb.textContent === 'Reset Score' && document.getElementById('score-x').textContent === '0', 'second click resets the score');
    click(rb); await sleep(3200); ok(rb.textContent === 'Reset Score' && !resetArmed, 'armed reset button times out after 3 s');

    // --- Resize ---
    resizeCanvas();
    ok(canvas.width === Math.round(boardSize * (devicePixelRatio || 1)), 'canvas resolution matches size ' + boardSize);

    // --- Level mode ---
    const oldKey = localStorage.getItem(STORAGE_KEY);
    // Your moves for every level, found by a search robot against the level's own CPU
    const SOLUTIONS = [[0,6,3],[4,0,8],[4,8,6,7],[8,5,2],[8,6,7],[9,5,13],[5,8,7,1],[8,6,2,5],[12,14,9,6],[5,6,7],[4,6,5,1,0],[4,5,2,8],[0,6],[6,3,9,12],[1,2,4,3,5],[10,5,15],[4,0,5,7],[0,15,2,11,14],[12,16,8,20],[9,5,1,4,13,10,11,7],[6,14,11,1,12],[22,16,17,12,15,18],[12,11,17,15,7],[5,9,13],[7,6,8,9],[12,6,18,24],[13,7,11,21,17,23,22,24],[14,5,11,3,8,4,13,7],[21,3,24,0,9,15,10,8],[9,10],[11,12,24,0,18],[12,13,14,18,22,7,19,2,9,4,3,10,0],[21,14,20,22,23],[16,22,12,20,15,8],[2,0,7,6,8],[15,22,14,13,26,18,10,2,6,11,35,27],[15,14,16,13,17],[13,7,8,18,23],[7,15,26,6,21,10],[19,21,26,12,33],[24,0,11,6,29,4,23,34,31,32,3,19,26,10,15],[15,20,21,9,27,13,34],[13,18,23],[15,20,14,16,17,7,27,10,22,32,3,33,18,11,23,0,30,24],[32,33,35,28,14,21],[15,8,22,29],[21,15,20,19,25,10,30],[12,7,6,8,9],[14,20,22,9,33,16,4,2,3,5],[11,2,28,34,4,22,16]];
    localStorage.removeItem(LEVEL_KEY); progressData = loadProgress(); levelDelay = 0;
    ok(LEVELS.length === 50 && LEVEL_PARS.length === 50 && TIERS.length === 8 && TIERS[7].to === 50, '50 levels in 8 tiers');
    const signatures = new Set(LEVELS.map(l => JSON.stringify(Object.assign({}, l, { name: 0 }))));
    ok(signatures.size === 50 && new Set(LEVELS.map(l => l.name)).size === 50, 'no two levels are the same');
    openMenu(); click(document.getElementById('levels-btn'));
    const tiles = [...document.querySelectorAll('.level-tile')];
    ok(!levelScreen.hidden && tiles.length === 50 && !tiles[0].disabled && tiles[1].disabled, 'level screen: 50 tiles, only level 1 open');
    startLevel(2); ok(!state.level, 'locked level cannot be started');
    click(tiles[0]);
    let cleared = 0, three = 0;
    for (let n = 1; n <= 50; n++) {
      if (!state.level || state.level.number !== n) { ok(false, 'level ' + n + ' did not start'); break; }
      for (const cell of SOLUTIONS[n - 1]) {
        const r = canvas.getBoundingClientRect(), size = LEVELS[n - 1].size, s = r.width / size;
        canvas.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left + (cell % size + 0.5) * s, clientY: r.top + (Math.floor(cell / size) + 0.5) * s }));
      }
      if (state.level.done !== 'win') { ok(false, 'level ' + n + ' solution did not win: ' + state.level.done); break; }
      cleared++;
      if (progressData.levels[n].stars === 3) three++;
      if (n < 50) click(document.getElementById('again-btn'));
    }
    ok(cleared === 50, 'robot wins all 50 levels through the board (' + cleared + ')');
    ok(three === 50, 'every level can be won with 3 stars (' + three + ')');
    const stored = JSON.parse(localStorage.getItem(LEVEL_KEY));
    ok(stored.version === 1 && stored.unlocked === 50 && Object.keys(stored.levels).length === 50 && stored.levels['1'].best > 0, 'level progress saved');
    ok(localStorage.getItem(STORAGE_KEY) === oldKey, 'old score save untouched by level mode');

    // losing, move limits, replay and best
    startLevel(13); const openCell = openCells(state.level).find(c => c !== SOLUTIONS[12][0]);
    for (let i = 0; i < 9 && !state.level.done; i++) handleHumanMove(openCells(state.level).slice(-1)[0]);
    ok(state.level.done !== null && state.level.moves <= 2 && openCell !== undefined, 'move limit ends the level');
    const best = progressData.levels[13].best; key('r');
    ok(state.level.number === 13 && state.level.moves === 0 && progressData.levels[13].best === best, 'R replays the level, best kept');

    // a save from a version with fewer levels is kept and extended
    localStorage.setItem(LEVEL_KEY, JSON.stringify({ version: 1, unlocked: 10, levels: { 10: { stars: 2, best: 4 } } }));
    progressData = loadProgress();
    ok(progressData.unlocked === 11 && progressData.levels[10].stars === 2, 'shorter save loads and unlocks the next level');

    // screen sizes
    openLevels();
    const tile = document.querySelector('.level-tile').getBoundingClientRect();
    ok(tile.width >= 44 && tile.height >= 44, 'level tiles are finger sized');
    appElement.style.width = '320px';
    ok(levelScreen.scrollWidth <= 320 && [...document.querySelectorAll('.level-tile')].every(b => b.getBoundingClientRect().right <= appElement.getBoundingClientRect().right), 'level screen fits 320px');
    appElement.style.width = '';
    key('Escape');
    ok(levelScreen.hidden && !menuOverlay.hidden && !state.level && state.board.length === 9, 'Esc returns to the normal menu and 3x3 board');
    click(document.getElementById('start-btn'));
    ok(state.phase === 'playing' && !state.level && getComputedStyle(document.querySelector('.scoreboard')).display !== 'none', 'normal modes still work after levels');
  } catch (e) { ok(false, 'EXCEPTION ' + e.stack); }
  ok(window.__errors.length === 0, 'no console errors ' + window.__errors.join(' | '));
  const pre = document.createElement('pre'); pre.id = 'results';
  pre.textContent = out.join('\n') + `\nSUMMARY: ${out.length - fails} passed, ${fails} failed`;
  pre.style.cssText="position:fixed;inset:0;z-index:99;background:#fff;color:#000;font:13px monospace;margin:0;padding:8px;overflow:auto";document.body.appendChild(pre);
})();
