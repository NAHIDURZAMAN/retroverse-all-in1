// Tests for 09 · Tower of Hanoi (run with: npm test -- 09-tower)
(async function () {
  try {
    localStorage.clear();
    state.progress = { unlocked: 1, levels: {} };
    state.soundOn = true;

    // ---------- Helpers ----------
    const legalReplay = (positions, moves) => {
      // Plays [from, to] or {from, to} moves on a copy of the position; false on any illegal move
      const pegs = pegsFromPositions(positions);
      for (const m of moves) {
        const from = m.from !== undefined ? m.from : m[0];
        const to = m.to !== undefined ? m.to : m[1];
        if (!pegs[from].length) return null;
        const disc = pegs[from][pegs[from].length - 1];
        const top = pegs[to].length ? pegs[to][pegs[to].length - 1] : 0;
        if (top && top < disc) return null;
        pegs[to].push(pegs[from].pop());
      }
      return pegs;
    };
    const pointer = (type, peg, opts = {}) => {
      const r = canvas.getBoundingClientRect();
      const x = opts.x !== undefined ? opts.x : r.left + r.width * (peg + 0.5) / 3;
      const y = r.top + r.height * (opts.yFrac || 0.6);
      canvas.dispatchEvent(new PointerEvent(type, {
        bubbles: true, cancelable: true, clientX: x, clientY: y,
        pointerId: 7, isPrimary: true, pointerType: 'mouse', button: type === 'pointermove' ? -1 : 0
      }));
    };
    const solveCurrent = () => {
      for (const [from, to] of hanoi(state.discs, 0, state.target, 3 - state.target, [])) tryMove(from, to);
    };

    // ---------- Start-up ----------
    ok(state.phase === 'menu' && !menuOverlay.hidden, 'starts on the menu');
    ok(document.getElementById('total-stars').textContent === '0 / 150 stars', 'menu shows 0 / 150 stars');
    ok(LEVELS.length === 50, '50 levels');
    ok(LEVELS.slice(0, 10).map(l => [l.name, l.discs, l.target, (l.start || []).join(''), l.limitExtra || 0].join('|')).join(';') ===
      'First Steps|3|2||0;Four Stones|4|2||0;Lantern Path|5|2||0;The Middle Shrine|5|1||0;Six Moons|6|2||0;Scattered Stones|5|2|02120|0;Seven Gates|7|2||0;The Monk\'s Vow|6|2||5;Temple in Ruins|7|1|2011202|0;The Grand Tower|8|2||0' &&
      LEVELS.slice(0, 10).every(isClassic), 'levels 1–10 are unchanged');
    const shapes = new Set(LEVELS.map(l => JSON.stringify([l.discs, l.target, l.start, l.goal, l.pegs, l.line, l.cycle, l.closed, l.cap, l.banned, l.stone, l.limitExtra, l.timeLimit])));
    ok(shapes.size === 50 && new Set(LEVELS.map(l => l.name)).size === 50, 'all 50 levels differ in rules or layout');

    // ---------- Solvers ----------
    let allExact = true, allLegal = true;
    for (let n = 1; n <= 10; n++) {
      const moves = hanoi(n, 0, 2, 1, []);
      if (moves.length !== 2 ** n - 1) allExact = false;
      const end = legalReplay(new Array(n).fill(0), moves);
      if (!end || end[2].length !== n) allLegal = false;
    }
    ok(allExact, 'recursive solver uses exactly 2^n − 1 moves for 1–10 discs');
    ok(allLegal, 'recursive solver moves are all legal and finish on the goal');

    ok(minMovesFrom(new Array(8).fill(0), 2) === 255 && minMovesFrom([2, 2, 2], 2) === 0, 'minMovesFrom: 255 for 8 discs, 0 when already solved');

    // The search solver agrees with the recursive one on the classic puzzle
    let agree = true;
    for (let t = 0; t < 40; t++) {
      const n = 1 + Math.floor(Math.random() * 6);
      const pos = Array.from({ length: n }, () => Math.floor(Math.random() * 3));
      if (searchSolve({ discs: n, target: 2 }, pos).length !== minMovesFrom(pos, 2)) agree = false;
    }
    ok(agree, 'breadth-first search finds the same shortest length as the recursion');
    let randomOk = true;
    for (let t = 0; t < 150; t++) {
      const n = 1 + Math.floor(Math.random() * 8);
      const pos = Array.from({ length: n }, () => Math.floor(Math.random() * 3));
      const target = Math.floor(Math.random() * 3);
      const plan = solveFrom(pos, target);
      const end = legalReplay(pos, plan);
      if (!end || end[target].length !== n || plan.length !== minMovesFrom(pos, target)) { randomOk = false; break; }
    }
    ok(randomOk, '150 random positions: solveFrom is legal and matches minMovesFrom');
    ok(solveFrom([0, 0, 0, 0], 2).every(m => Array.isArray(m.stack) && m.stack.length >= 1), 'each solver move remembers its recursion stack');

    // ---------- Menu → levels → intro → play ----------
    press('Enter', document.body);
    ok(state.phase === 'levels' && !levelsOverlay.hidden, 'Enter on the menu opens the level select');
    const tiles = document.querySelectorAll('.level-tile');
    ok(tiles.length === 50 && !tiles[0].disabled && tiles[1].disabled && tiles[49].disabled, 'level 1 open, later levels locked');
    ok(tiles[1].querySelector('.lock') !== null, 'locked levels show a lock');
    clickEl(tiles[0]);
    ok(state.phase === 'intro' && !introOverlay.hidden && document.getElementById('intro-title').textContent === 'First Steps', 'clicking level 1 opens its intro');
    press('Enter', document.body);
    ok(state.phase === 'playing' && introOverlay.hidden, 'Enter on the intro starts the level');
    ok(state.pegs[0].join(',') === '3,2,1' && state.minMoves === 7, 'level 1: 3 discs on peg A, fewest moves 7');

    // ---------- Rules ----------
    ok(!canMove(1, 2) && !canMove(0, 0), 'cannot move from an empty peg or onto the same peg');
    ok(tryMove(0, 2) && state.moves === 1 && state.pegs[2].join() === '1', 'legal move: disc 1 to C, 1 move');
    ok(state.clockRunning, 'the clock starts with the first move');
    const before = JSON.stringify(state.pegs);
    ok(!tryMove(0, 2) && JSON.stringify(state.pegs) === before && state.moves === 1, 'a bigger disc cannot go on a smaller one');
    ok(state.flash && state.flash.peg === 2 && state.shakeUntil > performance.now(), 'an illegal move flashes the peg and shakes the temple');
    ok(undo() && state.pegs[0].join(',') === '3,2,1' && state.moves === 2 && state.history.length === 0, 'undo puts the disc back (and counts as a move)');
    ok(!undo(), 'undo with no history does nothing');

    // ---------- Keyboard ----------
    startLevel(0);
    ok(state.moves === 0 && state.pegs[0].length === 3, 'restart resets the level');
    press('1', canvas);
    ok(state.held === 0, 'key 1 lifts the top disc of peg A');
    press('3', canvas);
    ok(state.held === null && state.pegs[2].join() === '1' && state.moves === 1, 'key 3 drops it on peg C');
    press('ArrowLeft', canvas); press('ArrowLeft', canvas);
    ok(state.cursor === 0 && state.showCursor, 'arrow keys move the peg cursor');
    press(' ', canvas);
    ok(state.held === 0, 'Space lifts at the cursor');
    press('ArrowRight', canvas); press(' ', canvas);
    ok(state.pegs[1].join() === '2' && state.moves === 2, 'Space drops at the cursor');
    press('u', canvas);
    ok(state.pegs[0].join(',') === '3,2' && state.moves === 3, 'U undoes');
    canvas.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true }));
    ok(state.pegs[2].length === 0 && state.pegs[0].join(',') === '3,2,1', 'Ctrl+Z undoes too');

    // ---------- Mouse: click and drag ----------
    startLevel(0);
    pointer('pointerdown', 0); pointer('pointerup', 0);
    ok(state.held === 0, 'clicking peg A lifts its top disc');
    pointer('pointerdown', 1); pointer('pointerup', 1);
    ok(state.held === null && state.pegs[1].join() === '1', 'clicking peg B drops it there');
    pointer('pointerdown', 0);
    const r = canvas.getBoundingClientRect();
    pointer('pointermove', 0, { x: r.left + r.width * 0.3 });
    ok(state.drag && state.drag.from === 0, 'moving a pressed pointer starts a drag');
    pointer('pointermove', 2, { x: r.left + r.width * 0.8 });
    pointer('pointerup', 2, { x: r.left + r.width * 0.8 });
    ok(state.drag === null && state.pegs[2].join() === '2' && state.moves === 2, 'dropping the dragged disc on C moves it');
    pointer('pointerdown', 2);
    pointer('pointermove', 1, { x: r.left + r.width * 0.5 });
    pointer('pointerup', 1, { x: r.left + r.width * 0.5 });
    ok(state.pegs[2].join() === '2' && state.moves === 2, 'dragging onto a smaller disc is refused');

    // ---------- Pause ----------
    press('p', canvas);
    ok(state.phase === 'paused' && !pauseOverlay.hidden && !state.clockRunning, 'P pauses, shows the overlay and stops the clock');
    ok(!tryMove(1, 0), 'no moves while paused');
    const frozen = elapsedMs();
    await sleep(120);
    ok(elapsedMs() === frozen, 'time does not pass while paused');
    press('p', document.body);
    ok(state.phase === 'playing' && pauseOverlay.hidden && state.clockRunning, 'P resumes');
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    ok(state.phase === 'paused', 'hiding the tab pauses the game');
    delete document.hidden;
    clickEl(document.getElementById('resume-btn'));
    ok(state.phase === 'playing', 'the Resume button resumes');

    // ---------- Stars and score ----------
    ok(starsFor(7, 7, false, false) === 3 && starsFor(9, 7, false, false) === 2 && starsFor(20, 7, false, false) === 1, 'stars: 3 for fewest, 2 for a little over, 1 otherwise');
    ok(starsFor(7, 7, true, false) === 2 && starsFor(7, 7, true, true) === 1, '"Show me" caps at 2 stars, a demo finish gives 1');
    ok(computeScore(3, 7, 7, 5, false) > computeScore(3, 12, 7, 5, false) && computeScore(3, 7, 7, 5, false) > computeScore(3, 7, 7, 5, true), 'score drops with extra moves and with hints');

    // ---------- Win level 1 ----------
    startLevel(0);
    solveCurrent();
    ok(state.phase === 'won' && state.lastResult.stars === 3 && state.moves === 7, 'solving in 7 moves wins with 3 stars');
    ok(state.progress.unlocked === 2 && state.progress.levels['1'].stars === 3, 'level 2 unlocks and the stars are recorded');
    const saved = JSON.parse(localStorage.getItem('retroverse:tower-of-hanoi'));
    ok(saved && saved.version === 1 && saved.unlocked === 2 && saved.levels['1'].stars === 3 && saved.levels['1'].best > 0, 'progress saved under retroverse:tower-of-hanoi (version 1)');
    await sleep(1100);
    ok(state.phase === 'result' && !resultOverlay.hidden, 'the result screen appears');
    ok(document.querySelectorAll('#result-stars .star.on').length === 3 && !document.getElementById('new-best').hidden, 'result shows 3 stars and "New best!"');
    ok(!document.getElementById('next-btn').hidden, 'Next level button is shown');

    // ---------- Watch the solution ----------
    Object.assign(DEMO_TIMING, { replayTotalMs: 40, minStepMs: 5, maxStepMs: 10, hintStepMs: 5 });
    clickEl(document.getElementById('watch-btn'));
    ok(state.phase === 'demo' && !demoBanner.hidden && state.pegs[0].length === 3, 'Watch the solution resets the tower and shows the banner');
    await sleep(350);
    ok(document.querySelectorAll('#demo-stack li').length > 0 && /recursion depth/.test(document.getElementById('demo-progress').textContent), 'the banner shows the recursion stack');
    press('Escape', document.body);
    ok(state.phase === 'result' && demoBanner.hidden, 'Esc stops the replay and returns to the result');

    // ---------- Next level ----------
    clickEl(document.getElementById('next-btn'));
    ok(state.phase === 'intro' && state.levelIndex === 1 && state.discs === 4, 'Next level opens level 2 (4 discs)');
    clickEl(document.getElementById('intro-start'));
    ok(state.phase === 'playing', 'Begin starts it');

    // ---------- "Show me" ----------
    press('h', canvas);
    ok(state.phase === 'demo' && state.hintUsed, 'H starts "Show me" from the current position');
    await sleep(700);
    ok(state.phase === 'won' || state.phase === 'result', '"Show me" finishes the tower');
    ok(state.lastResult.stars === 1 && state.progress.unlocked === 3, 'a demo finish gives 1 star (and still unlocks the next level)');
    await sleep(1000);

    // ---------- Move limit ----------
    state.progress.unlocked = 10;
    openIntro(7);
    ok(state.moveLimit === state.minMoves + 5 && !document.getElementById('left-counter').hidden, 'level 8 has a move limit and shows "Left"');
    beginLevel();
    for (let i = 0; i < state.moveLimit && state.phase === 'playing'; i++) tryMove(i % 2 ? 1 : 0, i % 2 ? 0 : 1);
    ok(state.phase === 'failed' && state.lastResult.won === false, 'running out of moves fails the level');
    await sleep(1100);
    ok(document.getElementById('result-title').textContent === 'The Vow Is Broken' && document.getElementById('next-btn').hidden, 'failure result: no Next level button');
    press('r', document.body);
    ok(state.phase === 'playing' && state.moves === 0 && state.levelIndex === 7, 'R retries the level');

    // ---------- Scrambled level ----------
    openIntro(5);
    beginLevel();
    ok(positionsFromPegs(state.pegs).join() === '0,2,1,2,0' && state.minMoves === minMovesFrom([0, 2, 1, 2, 0], 2), 'scrambled level starts from its scattered position');

    // ---------- Esc, sound, levels screen ----------
    press('Escape', canvas);
    ok(state.phase === 'levels', 'Esc while playing goes to the level select');
    ok(document.querySelectorAll('.level-tile .tile-stars span.on').length >= 4, 'level tiles show earned stars');
    press('Escape', document.body);
    ok(state.phase === 'menu', 'Esc on the level select goes to the menu');
    const s0 = state.soundOn;
    press('m', document.body);
    ok(state.soundOn === !s0 && soundButton.textContent === 'Sound: ' + (state.soundOn ? 'On' : 'Off'), 'M toggles sound');
    press('m', document.body);

    // ---------- Loading ----------
    localStorage.setItem('retroverse:tower-of-hanoi', JSON.stringify({ version: 1, unlocked: 4, levels: { 1: { stars: 2, best: 900 }, 99: { stars: 3, best: 1 } }, soundOn: false, lastLevel: 3 }));
    state.progress = { unlocked: 1, levels: {} };
    loadProgress();
    ok(state.progress.unlocked === 4 && state.progress.levels['1'].best === 900 && !state.progress.levels['99'] && state.soundOn === false && state.levelIndex === 2, 'loading restores progress and ignores bad entries');
    localStorage.setItem('retroverse:tower-of-hanoi', '{broken');
    let threw = false;
    try { loadProgress(); } catch (e) { threw = true; }
    ok(!threw, 'broken saved data does not crash the game');

    // ---------- A save from the 10-level version ----------
    const old = {};
    for (let i = 1; i <= 10; i++) old[i] = { stars: 2, best: 500 + i };
    localStorage.setItem('retroverse:tower-of-hanoi', JSON.stringify({ version: 1, unlocked: 10, levels: old, soundOn: false, lastLevel: 10 }));
    state.progress = { unlocked: 1, levels: {} };
    loadProgress();
    ok(state.progress.unlocked === 11 && state.progress.levels['10'].best === 510 && Object.keys(state.progress.levels).length === 10, 'a finished 10-level save keeps its records and opens level 11');
    openLevels();
    const headings = Array.from(document.querySelectorAll('.tier-title')).map(h => h.textContent);
    ok(headings.join() === 'Beginner,Easy,Normal,Advanced,Expert,Master,Challenge,Ultimate', 'the level screen shows the 8 tiers');
    const grid = document.getElementById('level-grid');
    ok(levelsOverlay.scrollWidth <= levelsOverlay.clientWidth + 1 && grid.scrollWidth <= grid.clientWidth + 1 &&
      Array.from(grid.querySelectorAll('.level-tile')).every(t => t.offsetWidth >= 44 && t.offsetHeight >= 44), '50 tiles fit without sideways scrolling and are at least 44px');

    // ---------- Robot player: every level, through the real game rules ----------
    state.soundOn = false;
    state.progress = { unlocked: 50, levels: {} };
    const unsolved = [];
    const started = performance.now();
    LEVELS.forEach((level, i) => {
      openIntro(i);
      beginLevel();
      const plan = planFor(level, positionsFromPegs(state.pegs));
      // An independent referee for the extra rules
      let legal = !!plan;
      const pegCount = level.pegs || 3;
      for (const m of plan || []) {
        const d = state.pegs[m.from][state.pegs[m.from].length - 1];
        if (d !== m.disc || state.pegs[m.to].some(x => x < d)) legal = false;
        if (level.stone && level.stone.includes(d)) legal = false;
        if (level.line && Math.abs(m.from - m.to) !== 1) legal = false;
        if (level.cycle && m.to !== (m.from + 1) % pegCount) legal = false;
        if (level.closed && level.closed.some(c => c.includes(m.from) && c.includes(m.to))) legal = false;
        if (level.banned && level.banned.some(b => b[0] === d && b[1] === m.to)) legal = false;
        if (level.cap && state.pegs[m.to].length >= (level.cap[m.to] === undefined ? 99 : level.cap[m.to])) legal = false;
        if (!tryMove(m.from, m.to)) legal = false;
      }
      const won = state.phase === 'won' && state.lastResult.stars === 3 && state.moves === state.minMoves &&
        positionsFromPegs(state.pegs).join() === goalOf(level).join();
      if (!legal || !won) unsolved.push(i + 1);
      draw(performance.now());
    });
    ok(unsolved.length === 0, 'the robot wins all 50 levels in the fewest moves with 3 stars' + (unsolved.length ? ' (failed: ' + unsolved.join() + ')' : ''));
    T.out.push('INFO robot took ' + Math.round(performance.now() - started) + ' ms');
    ok(state.progress.unlocked === 50 && Object.keys(state.progress.levels).length === 50, 'all 50 results are saved');

    // ---------- Rules and limits ----------
    openIntro(10); beginLevel();
    ok(!tryMove(0, 2) && tryMove(0, 1), 'neighbouring-pegs rule refuses A to C');
    openIntro(14); beginLevel();
    press('4', canvas);
    ok(state.pegCount === 4 && !document.getElementById('rule-note').hidden, 'a four-peg level shows its rule');
    openIntro(19); beginLevel();
    ok(!canMove(1, 3), 'a stone disc cannot be moved');
    openIntro(21); beginLevel();
    ok(document.getElementById('rule-note').hidden && state.timeLimit === 90, 'level 22 has a 90 s limit');
    tryMove(0, 1); state.elapsedBefore = 91000; updateHud();
    ok(state.phase === 'failed' && state.lastResult.reason === 'time', 'running out of time fails the level');
    await sleep(1100);
    ok(document.getElementById('result-title').textContent === 'The Incense Burned Out', 'the time-out result screen');
    openIntro(14); beginLevel();
    startDemo('hint');
    ok(state.phase === 'demo' && state.demo.plan.length === state.minMoves, '"Show me" works on a rule level');
    stopDemo(false);
    state.soundOn = true;
  } catch (e) {
    ok(false, 'EXCEPTION ' + e.stack);
  }
  finish();
})();
