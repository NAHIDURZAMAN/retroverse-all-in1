// Tests for 96 · Five Stones (run with: npm test -- 96-five-stones)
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

    // ---------- Rules ----------
    const at = (x, y, n) => y * n + x;
    const b9 = newBoard(9, [], [[0, 0, 0], [1, 1, 0], [2, 2, 0], [3, 3, 0]]);
    ok(!winLine(b9, 9, at(3, 3, 9)), 'four in a row is not yet a win');
    b9[at(4, 4, 9)] = 1;
    ok(winLine(b9, 9, at(2, 2, 9)).length === 5, 'five on a diagonal wins, found from the middle');
    const six = newBoard(9, [], [[0, 2, 1], [1, 2, 1], [2, 2, 1], [3, 2, 1], [4, 2, 1], [5, 2, 1]]);
    ok(winLine(six, 9, at(5, 2, 9)).length === 6, 'six in a row wins too');
    ok(!winLine(newBoard(9, [[4, 2]], [[0, 2, 0], [1, 2, 0], [2, 2, 0], [3, 2, 0], [5, 2, 0]]), 9, 18), 'a rock breaks a line');
    ok(!winLine(newBoard(9, [], [[7, 0, 0], [8, 0, 0], [0, 1, 0], [1, 1, 0], [2, 1, 0]]), 9, 7), 'a line never wraps round the edge');
    const open3 = newBoard(9, [], [[3, 4, 0], [4, 4, 0]]);
    ok(shapeAt(open3, 9, at(5, 4, 9), 0).threes === 1 && shapeAt(open3, 9, at(2, 4, 9), 0).fours === 0, 'an open three is recognised');
    const open4 = newBoard(9, [], [[2, 4, 0], [3, 4, 0], [4, 4, 0]]);
    ok(shapeAt(open4, 9, at(5, 4, 9), 0).fours === 2, 'an open four has two winning ends');

    // ---------- Computer ----------
    const easy = { depth: 1, slip: 0, guard: 1, vcf: 0 };
    const four = newBoard(9, [], [[1, 1, 1], [2, 1, 1], [3, 1, 1], [4, 1, 1], [0, 1, 0]]);
    ok(chooseMove(four, 9, 1, easy) === at(5, 1, 9), 'the computer finishes its own five');
    ok(chooseMove(four, 9, 0, easy) === at(5, 1, 9), 'the computer blocks your five');
    const fork = newBoard(11, [], [[2, 5, 0], [3, 5, 0], [4, 5, 0], [5, 2, 0], [5, 3, 0], [5, 4, 0], [1, 5, 1], [5, 1, 1]]);
    const first = forcedWin(fork.slice(), 11, 0, 4);
    ok(first >= 0, 'it can plan a win made of forcing fours');
    const copy = fork.join(); chooseMove(fork, 11, 0, LEVELS[9]); ok(fork.join() === copy, 'thinking never changes the board');
    random = makeRandom(5);
    const mid = newBoard(15, [], [[7, 7, 0], [8, 8, 1], [6, 8, 0], [8, 6, 1], [7, 9, 0]]);
    const t0 = performance.now(); chooseMove(mid, 15, 1, LEVELS[9]); const spent = performance.now() - t0;
    ok(spent < 2000, 'the hardest Sorrel answers quickly (' + Math.round(spent) + ' ms)');

    // ---------- Playing ----------
    ok(starsFor(false, 5, LEVELS[0], 0) === 0 && starsFor(true, 20, LEVELS[0], 0) === 1 && starsFor(true, 12, LEVELS[0], 0) === 2 && starsFor(true, 8, LEVELS[0], 0) === 3 && starsFor(true, 8, LEVELS[0], 1) === 2, 'stars: win, few stones, and help costs the third star');
    const settle = () => { for (let i = 0; i < 2000 && game.state === 'playing' && !isHuman(); i++) updateGame(STEP); };
    startLevel(0); press(' '); ok(S.board[40] === 1 && S.turn === 1, 'Space places a stone in the middle');
    ok(!place(0), 'not while Sorrel is thinking'); settle(); ok(S.history.length === 2 && S.turn === 0, 'Sorrel answers');
    ok(!place(40), 'a taken point cannot be used');
    press('ArrowRight'); press('ArrowDown'); ok(S.cursor === 50, 'arrows move the cursor');
    press('u'); ok(S.history.length === 0 && S.used[0] === 0 && S.helps === 1, 'U takes back your stone and the answer');
    press('h'); ok(S.hint >= 0 && S.helps === 2, 'H shows a hint');
    startLevel(0); const p = pointPosition(12); onPointer('down', p.x, p.y, 'mouse'); ok(S.board[12] === 1, 'clicking a point places a stone');
    startLevel(9); const q = pointPosition(20); onPointer('down', q.x, q.y, 'touch'); ok(S.board[20] === 0 && S.armed === 20, 'on a big board the first tap only marks');
    onPointer('down', q.x, q.y, 'touch'); ok(S.board[20] === 1, 'the second tap places');
    startLevel(4); ok(S.turn === 1, 'on level 5 Sorrel starts'); settle(); ok(S.turn === 0 && S.used[1] === 1, 'and then it is your turn');
    startExtra(); place(0); ok(S.turn === 1 && isHuman(), '2 players: the second player moves by hand');
    for (const i of [15, 1, 16, 2, 17, 3, 18, 4]) place(i);
    ok(game.state === 'ending' && game.result.title === 'Dark wins!', 'five in a row ends a 2-player game');

    // ---------- A strong robot plays every level ----------
    const summary = [];
    for (let l = 0; l < 10; l++) {
      let wins = 0, top = 0; const used = [];
      for (let g = 0; g < 3; g++) {
        random = makeRandom(100 * l + g + 1); startLevel(l);
        let opening = g;
        for (let turns = 0; turns < 300 && game.state === 'playing'; turns++) {
          if (!isHuman()) { S.think = 0; updateGame(STEP); continue; }
          // later games open a little differently
          const opening1 = opening > 0 && S.used[0] === 0 ? candidates(S.board, S.size)[g * 3 % candidates(S.board, S.size).length] : -1;
          const move = opening1 >= 0 ? opening1 : bestMove(S.board, S.size, 0);
          place(move);
        }
        if (game.result && game.result.won) { wins++; top = Math.max(top, game.result.stars); used.push(S.used[0]); } else used.push('x');
        await sleep(0);
      }
      summary.push(`L${l + 1}:${used.join('/')}`);
      ok(wins > 0 && top === 3, `level ${l + 1} can be won (${wins} of 3 games, best ${top}★)`);
    }
    T.out.push('stones ' + summary.join('  '));
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
