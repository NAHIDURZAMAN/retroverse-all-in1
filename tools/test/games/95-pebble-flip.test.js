// Tests for 95 · Pebble Flip (run with: npm test -- 95-pebble-flip)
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
    const b0 = newBoard(8), copy = b0.slice();
    ok(count(b0, 1) === 2 && count(b0, -1) === 2 && legalMoves(b0, 1).join() === '19,26,37,44', 'the opening has four moves');
    const m = playMove(b0, 1, 19);
    ok(m.turned.join() === '27' && count(m.board, 1) === 4 && count(m.board, -1) === 1 && b0.join() === copy.join(), 'a trapped pebble flips and the old board is unchanged');
    ok(flips(b0, 0, 1).length === 0 && flips(b0, 27, 1).length === 0, 'no move on a square that traps nothing or is taken');
    const row = new Array(36).fill(0); row[1] = -1; row[2] = ROCK; row[3] = 1; ok(flips(row, 0, 1).length === 0, 'a rock breaks a line');
    const two = new Array(36).fill(0); two[1] = -1; two[2] = 1; two[6] = -1; two[12] = 1; ok(flips(two, 0, 1).sort().join() === '1,6', 'lines flip in several directions at once');
    ok(weightsFor(newBoard(8, [3, 4]))[0].w === 30 && weightsFor(newBoard(8, LEVELS[4].rocks))[0].w === 30, 'corners are recognised');
    random = makeRandom(3); let sane = true;
    for (let g = 0; g < 100; g++) {
      let b = newBoard(8), who = 1;
      while (!isOver(b)) { const list = legalMoves(b, who); if (list.length) { const r = playMove(b, who, pick(list)); if (!r.turned.length || count(r.board, 0) !== count(b, 0) - 1) sane = false; b = r.board; } who = -who; }
    }
    ok(sane, '100 random games: every move flips something and fills one square');

    // ---------- Computer ----------
    const plain = (b, p, d, passed) => { const list = legalMoves(b, p); if (!list.length) return passed ? (count(b, p) - count(b, -p)) * 1000 : -plain(b, -p, d, true); if (!d) return evaluate(b, p); return Math.max(...list.map((i) => -plain(playMove(b, p, i).board, -p, d - 1))); };
    let same = true;
    for (let g = 0; g < 12; g++) { let b = newBoard(6), w = 1; for (let k = 0; k < g; k++) { const l = legalMoves(b, w); if (l.length) b = playMove(b, w, pick(l)).board; w = -w; } if (search(b, w, 3, -Infinity, Infinity) !== plain(b, w, 3)) same = false; }
    ok(same, 'alpha-beta gives exactly the same answer as checking everything');
    let t0 = performance.now(); bestMove(newBoard(8), -1, 5, 10); let spent = performance.now() - t0;
    ok(spent < 1500, 'the hardest Heron answers quickly (' + Math.round(spent) + ' ms)');

    // ---------- Playing ----------
    ok(starsFor(0, LEVELS[0], 0) === 0 && starsFor(2, LEVELS[0], 0) === 1 && starsFor(4, LEVELS[0], 0) === 2 && starsFor(10, LEVELS[0], 0) === 3 && starsFor(10, LEVELS[0], 1) === 2, 'stars: win, margins, help costs the third star');
    const settle = () => { for (let i = 0; i < 3000 && game.state === 'playing' && (S.anim || !isHuman()); i++) updateGame(STEP); };
    startLevel(3); ok(!place(0), 'an illegal square does nothing');
    S.cursor = 19; press(' '); ok(S.anim && S.board[19] === 1, 'Space places a pebble'); ok(!place(20), 'no second move while pebbles turn');
    settle(); ok(S.turn === 1 && count(S.board, 0) === 58, 'the Heron answers');
    press('u'); ok(count(S.board, 0) === 60 && S.help === 1, 'U takes back the move and counts as help');
    S.cursor = 0; press('ArrowRight'); press('ArrowDown'); ok(S.cursor === 9, 'arrows move the marker');
    press('h'); ok(legalMoves(S.board, 1).includes(S.hint) && S.help === 2, 'H shows a hint');
    startLevel(3); const at = cellCenter(19); onPointer('down', at.x, at.y); ok(S.board[19] === 1, 'clicking a square plays there');
    startLevel(6); ok(S.turn === -1, 'on level 7 the Heron starts'); settle(); ok(S.turn === 1, 'and then it is your turn');
    startLevel(7); ok(S.board[0] === -1, 'level 8 gives the Heron a corner');
    startLevel(0); S.board = new Array(36).fill(0); S.board[0] = 1; S.board[1] = -1; S.board[35] = -1; S.board[34] = 1; S.turn = 1; place(2); settle(); ok(S.turn === 1 || game.state !== 'playing', 'a player with no move passes');
    startExtra(); place(19); settle(); ok(S.turn === -1 && isHuman(), '2 players: white moves by hand');

    // ---------- A robot plays every level ----------
    for (let l = 0; l < 10; l++) {
      let won = 0, stars = 0, diff = 0;
      for (const g of [2, 0, 1, 3]) {
        random = makeRandom(100 * l + g + 1); startLevel(l);
        while (game.state === 'playing') {
          if (!S.anim && S.turn === 1) place(g && random() < 0.1 ? pick(legalMoves(S.board, 1)) : bestMove(S.board, 1, 4 + (g % 3), 10 + (g % 2) * 2));
          if (S.anim) S.anim.t = 0; S.think = 0; updateGame(STEP);
        }
        if (game.result.won) { won = 1; stars = game.result.stars; diff = count(S.board, 1) - count(S.board, -1); break; }
      }
      ok(won, `level ${l + 1} can be won (by ${diff}, ${stars}★)`);
      await sleep(0);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
