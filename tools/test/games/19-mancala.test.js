// Tests for 19 · Mancala (run with: npm test -- 19-mancala)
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
    let m = playMove(newBoard(6, 4), 0, 2);
    ok(m.again && m.board[6] === 1 && m.board[2] === 0 && m.board[3] === 5, 'four seeds from pit 3 end in the store: go again');
    m = playMove([0, 0, 0, 0, 0, 9, 0, 1, 1, 1, 1, 1, 1, 0], 0, 5);
    ok(m.board[13] === 0, "sowing skips the other player's store");
    m = playMove([1, 0, 3, 0, 0, 0, 2, 1, 1, 1, 1, 5, 1, 0], 0, 0);
    ok(m.captured === 6 && m.board[6] === 8 && m.board[1] === 0 && m.board[11] === 0, 'landing in an empty pit of your own captures the pit opposite');
    m = playMove([1, 0, 3, 0, 0, 0, 2, 1, 1, 1, 1, 0, 1, 0], 0, 0);
    ok(m.captured === 0 && m.board[1] === 1, 'no capture when the opposite pit is empty');
    m = playMove([0, 0, 0, 0, 0, 1, 10, 2, 2, 2, 2, 2, 2, 10], 0, 5);
    ok(m.over && m.board[13] === 22 && m.board[6] === 11, 'when one side is empty the other keeps its seeds');
    const before = newBoard(6, 4), copy = before.slice(); playMove(before, 1, 8);
    ok(before.join() === copy.join(), 'playMove never changes the original board');
    random = makeRandom(3); let kept = true;
    for (let g = 0; g < 200; g++) {
      let b = newBoard(6, 4), who = 0, over = false;
      while (!over) { const r = playMove(b, who, pick(legalMoves(b, who))); b = r.board; over = r.over; if (!r.again) who = 1 - who; if (b.reduce((a, x) => a + x, 0) !== 48) kept = false; }
    }
    ok(kept, '200 random games: all 48 seeds are always on the board');

    // ---------- Computer ----------
    ok(bestMove([1, 0, 0, 0, 0, 1, 0, 1, 1, 1, 1, 8, 1, 0], 0, 1) === 0, 'the computer sees a big capture');
    const plain = (b, p, d) => { const n = pitsOf(b); if (!d) return b[n] - b[2 * n + 1]; const v = legalMoves(b, p).map(i => { const r = playMove(b, p, i); return r.over ? (r.board[n] - r.board[2 * n + 1]) * 10 : plain(r.board, r.again ? p : 1 - p, d - 1); }); return p === 0 ? Math.max(...v) : Math.min(...v); };
    let same = true;
    for (let g = 0; g < 20; g++) { let b = newBoard(6, 3), w = 0; for (let k = 0; k < g % 7; k++) { const r = playMove(b, w, pick(legalMoves(b, w))); if (r.over) break; b = r.board; if (!r.again) w = 1 - w; } if (search(b, w, 4, -Infinity, Infinity) !== plain(b, w, 4)) same = false; }
    ok(same, 'alpha-beta gives exactly the same answer as checking everything');
    const t0 = performance.now(); bestMove(newBoard(6, 4), 1, 7); const spent = performance.now() - t0;
    ok(spent < 1500, 'the hardest Baba answers quickly (' + Math.round(spent) + ' ms)');

    // ---------- Playing ----------
    ok(starsFor(0, LEVELS[0], 0) === 0 && starsFor(1, LEVELS[0], 0) === 1 && starsFor(4, LEVELS[0], 0) === 2 && starsFor(8, LEVELS[0], 0) === 3 && starsFor(8, LEVELS[0], 1) === 2, 'stars: win, margins, and hints cost the third star');
    const settle = () => { for (let i = 0; i < 9000 && game.state === 'playing' && (S.move || !isHuman()); i++) updateGame(STEP); };
    startLevel(3); ok(!sow(8) && !sow(6), "you can't sow from Baba's pits or from a store");
    press('3'); ok(S.move, 'key 3 sows the third pit'); ok(!sow(0), 'no second move while seeds are being sown');
    settle(); ok(S.turn === 0 && S.board[6] === 1, 'the extra turn is yours');
    press('ArrowRight'); press(' '); ok(S.move && S.from === 3 || S.from === 1, 'arrows and Space work'); settle();
    startLevel(3); const at = pitPosition(0); onPointer('down', at.x, at.y); ok(S.move && S.from === 0, 'clicking a pit sows it');
    startLevel(3); press('h'); ok(S.hint >= 0 && S.hints === 1, 'H shows a hint');
    startLevel(4); ok(S.turn === 1, 'on level 5 Baba starts'); settle(); ok(S.turn === 0, 'and then it is your turn');
    startExtra(); sow(0); settle(); ok(S.turn === 1 && isHuman(), '2 players: the second player moves by hand'); press('1'); ok(S.move && S.from === 7, 'player 2 uses the same keys');

    // ---------- A strong robot plays every level ----------
    const summary = [];
    for (let l = 0; l < 10; l++) {
      let wins = 0, top = 0; const diffs = [];
      for (let g = 0; g < 4; g++) {
        random = makeRandom(100 * l + g); startLevel(l);
        while (game.state === 'playing') { if (!S.move && S.turn === 0) sow(g && random() < 0.1 ? pick(legalMoves(S.board, 0)) : bestMove(S.board, 0, 6 + (g % 2))); S.timer = 0; S.think = 0; updateGame(STEP); }
        const d = S.board[S.n] - S.board[2 * S.n + 1]; diffs.push(d); if (d > 0) wins++; top = Math.max(top, game.result.stars);
      }
      summary.push(`L${l + 1}:${diffs.join('/')}`);
      ok(wins > 0, `level ${l + 1} can be won (${wins} of 4 games, best ${top}★)`);
    }
    T.out.push('margins ' + summary.join('  '));
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
