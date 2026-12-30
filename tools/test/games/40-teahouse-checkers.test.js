// Tests for 40 · Teahouse Checkers (run with: npm test -- 40-teahouse-checkers)
(async function () {
  try {
    // ---------- Screens, saving and pausing ----------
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
    startMove(legalMoves(S.board, 1)[0]); const frozen = S.anim.t; await sleep(150); ok(S.anim && S.anim.t === frozen, 'nothing moves while paused');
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
    loadProgress(); ok(progress.unlocked === 2 && progress.levels[1].best === 123, 'progress is loaded again');
    localStorage.setItem(STORAGE_KEY, '{"version":1,"unlocked":"x","levels":{"1":{"stars":99}}}'); loadProgress();
    ok(progress.unlocked === 1 && progress.levels[1].stars === 3, 'odd values in a save are repaired');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); updateGame(STEP); drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');
    startExtra(); drawFrame(1); ok(game.state === 'playing' && game.extra && S.level.two, '2 players starts');
    game.silent = true;

    // ---------- Rules ----------
    const rows = (...r) => parseBoard(r);
    const e = '........';
    ok(legalMoves(parseBoard(OPENING), 1).length === 7 && countPieces(parseBoard(OPENING), 1) === 12, 'the opening has 12 pieces and 7 moves');
    let b = rows(e, e, e, e, '...x....', '....o...', e, 'o.......');
    let m = legalMoves(b, 1);
    ok(m.length === 1 && m[0].caps.length === 1, 'a jump is compulsory');
    b = rows(e, e, e, e, e, '....o...', '...x....', e);
    ok(!legalMoves(b, 1).some(x => x.caps.length), 'a man never jumps backwards');
    b = rows(e, e, e, e, e, '....O...', '...x....', e);
    ok(legalMoves(b, 1)[0].caps.length === 1, 'a king jumps backwards');
    b = rows(e, e, '.....x..', e, '...x....', '..o.....', e, e);
    m = legalMoves(b, 1);
    ok(m.length === 1 && m[0].caps.length === 2 && m[0].path.length === 3, 'multi-jumps must be finished');
    ok(countPieces(playMove(b, m[0]), -1) === 0 && countPieces(b, -1) === 2, 'playMove captures and never changes the old board');
    b = rows(e, '..x.x...', '.o......', e, e, e, e, e);
    m = legalMoves(b, 1);
    ok(m.length === 1 && m[0].caps.length === 1 && playMove(b, m[0])[3] === 2, 'reaching the far row crowns a man and ends the turn');
    ok(legalMoves(rows(e, e, e, e, e, 'x.......', '.o......', '..o.....'), -1).length === 0, 'a blocked side has no moves');
    ok(starsFor(1, 7, LEVELS[0], false) === 3 && starsFor(1, 7, LEVELS[0], true) === 2 && starsFor(1, 1, LEVELS[0], false) === 1 && starsFor(-1, 7, LEVELS[0], false) === 0 && starsFor(0, 7, LEVELS[0], false) === 0, 'stars: win, pieces left, no undo or hint');
    ok(bestMove(rows(e, e, '...x....', e, '.....x..', '....o...', '.......o', e), 1, 4).caps.length === 1, 'the computer takes a forced capture');
    for (let l = 0; l < 10; l++) { setupLevel(LEVELS[l]); if (!legalMoves(S.board, 1).length || !legalMoves(S.board, -1).length || S.board.some((p, i) => p && !DARK.includes(i))) ok(false, 'bad setup ' + l); }
    ok(true, 'every level starts from a sound position');
    const t0 = performance.now(); bestMove(parseBoard(OPENING), -1, 7); ok(performance.now() - t0 < 1500, 'the hardest Pekoe answers quickly (' + Math.round(performance.now() - t0) + ' ms)');

    // ---------- Controls ----------
    const settle = () => { for (let i = 0; i < 4000 && game.state === 'playing' && (S.anim || !isHuman()); i++) updateGame(STEP); };
    const tap = (sq) => { const p = squareCenter(sq); onPointer('down', p.x, p.y); };
    startLevel(0); tap(40); tap(33); ok(S.anim, 'tapping a piece and a dot moves it'); settle();
    ok(S.turn === 1 && S.history.length === 1, 'Pekoe answers');
    press('z'); ok(S.board.join() === parseBoard(OPENING).join() && S.undos === 1, 'Z takes the move back');
    startLevel(0); S.cursor = 42; press(' '); press('ArrowUp'); press('ArrowRight'); press(' '); ok(S.anim, 'arrows and Space move'); settle();
    startLevel(0); press('h'); ok(S.hint && S.hints === 1, 'H shows a hint'); drawFrame(3);
    onPointer('down', BUTTONS.hint.x + 5, BUTTONS.hint.y + 5); ok(S.hints === 2, 'the Hint button works');
    startLevel(4); ok(S.turn === -1, 'on level 5 Pekoe starts'); settle(); ok(S.turn === 1, 'then it is your turn');
    startExtra(); S.board = rows(e, e, '.....x..', e, '...x....', '..o.....', e, e);
    tap(42); tap(28); ok(S.steps.length === 1 && !S.anim, 'a double jump is tapped hop by hop'); drawFrame(4); tap(14); ok(S.anim, 'and then moves'); settle();
    for (let i = 0; i < 60 && game.state !== 'result'; i++) await sleep(50);
    ok(game.state === 'result' && $('result-title').textContent === 'Red wins!', '2 players: the winner is named');
    startExtra(); S.board = rows(e, e, '.....x..', e, '...x....', '..o.....', e, e); tap(42); tap(14); ok(S.anim, 'tapping the far end of a multi-jump also works');

    // ---------- A robot wins every level ----------
    const robot = [[6, 0], [6, 0], [6, 0], [6, 0], [6, 0], [6, 0], [6, 0], [6, 0], [6, 2], [8, 0]];
    for (let l = 0; l < 10; l++) {
      const [depth, seed] = robot[l];
      random = makeRandom(100 * l + seed); startLevel(l);
      for (let i = 0; i < 600 && game.state === 'playing'; i++) {
        if (!S.anim) startMove(S.turn === 1 ? bestMove(S.board, 1, depth) : chooseMove(S.board, -1, S.level));
        while (S.anim && game.state === 'playing') { S.anim.t = HOP_TIME; updateGame(STEP); }
      }
      ok(game.state === 'ending' && game.result.won, `level ${l + 1} can be won (${game.result && game.result.stars}★, ${game.result && game.result.reason})`);
      await sleep(0);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
