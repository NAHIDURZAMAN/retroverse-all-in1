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
  } catch (e) { ok(false, 'EXCEPTION ' + e.stack); }
  ok(window.__errors.length === 0, 'no console errors ' + window.__errors.join(' | '));
  const pre = document.createElement('pre'); pre.id = 'results';
  pre.textContent = out.join('\n') + `\nSUMMARY: ${out.length - fails} passed, ${fails} failed`;
  pre.style.cssText="position:fixed;inset:0;z-index:99;background:#fff;color:#000;font:13px monospace;margin:0;padding:8px;overflow:auto";document.body.appendChild(pre);
})();
