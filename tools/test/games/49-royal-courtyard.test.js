// Tests for 49 · Royal Courtyard (run with: npm test -- 49-royal-courtyard)
(async function () {
  try {
    // ---------- Screens, saving and pausing ----------
    localStorage.clear(); loadProgress(); random = makeRandom(1); TIMING.ending = 0.05;
    showMenu();
    ok(game.state === 'menu' && $('total-stars').textContent === '0 / 30 ★', 'starts on the menu with 0 / 30 stars');
    ok(LEVELS.length === 10 && new Set(LEVELS.map(l => l.name)).size === 10 && LEVELS.every(l => l.text && starRules(l).length === 3), '10 levels with name, text and three star rules');
    clickEl($('levels-btn'));
    ok(document.querySelectorAll('.level-tile').length === 10 && document.querySelectorAll('.level-tile:disabled').length === 9, 'only level 1 is open at first');
    clickEl(document.querySelector('.level-tile'));
    clickEl($('intro-start'));
    ok(game.state === 'playing', 'Start begins the level');
    press('p'); ok(game.state === 'paused', 'P pauses');
    press('p'); ok(game.state === 'playing', 'P resumes');
    press('Escape'); press('Escape'); ok(game.state === 'levels', 'Esc pauses, then goes back to the levels');
    const wasOn = sound.on; press('m'); ok(sound.on === !wasOn, 'M switches the sound'); press('m');
    startLevel(0); Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange')); ok(game.state === 'paused', 'a hidden tab pauses the game'); delete document.hidden;
    startLevel(0); endLevel({ stars: 2, score: 123 });
    ok(progress.unlocked === 2 && progress.levels[1].stars === 2, 'winning saves stars and unlocks level 2');
    for (let i = 0; i < 60 && game.state !== 'result'; i++) await sleep(50);
    ok(game.state === 'result' && document.querySelectorAll('#result-stars .on').length === 2, 'the result screen shows 2 stars');
    const saved = JSON.parse(localStorage.getItem('retroverse:royal-courtyard'));
    ok(saved.version === 1 && saved.unlocked === 2 && saved.levels['1'].best === 123, 'the save has the shared format');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); }
    ok(true, 'all 10 levels can be drawn');
    game.silent = true;

    // ---------- Move generation: the published "perft" counts ----------
    const PERFT = [
      ['start position', START_FEN, [20, 400, 8902, 197281]],
      ['castling and pins', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', [48, 2039, 97862]],
      ['en passant ending', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812, 43238]],
      ['promotions', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', [6, 264, 9467]],
      ['promotion with check', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', [44, 1486, 62379]],
      ['busy middle game', 'r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10', [46, 2079, 89890]],
    ];
    for (const [name, fen, counts] of PERFT) {
      const pos = fromFen(fen), before = JSON.stringify(pos);
      const got = counts.map((_, d) => perft(pos, d + 1));
      ok(got.join() === counts.join() && JSON.stringify(pos) === before, `perft ${name}: ${got.join(', ')}`);
    }

    // ---------- Special moves and endings ----------
    const sq = squareIndex;
    const find = (pos, uci) => legalMoves(pos).find(m => squareName(m.from) + squareName(m.to) + (m.promo ? LETTERS[m.promo - 1] : '') === uci);
    const position = (fen, two = true) => { if (two) startExtra(); else startLevel(0); S.pos = fromFen(fen); S.keys = [positionKey(S.pos)]; S.legal = legalMoves(S.pos); };
    const settle = () => { S.slide = null; };
    position('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
    ok(tryMove(sq('e1'), sq('g1')) && S.pos.b[sq('f1')] === ROOK && S.pos.b[sq('g1')] === KING, 'short castling moves the rook too');
    settle(); ok(tryMove(sq('e8'), sq('c8')) && S.pos.b[sq('d8')] === -ROOK, 'long castling works for the dark side');
    ok(!find(fromFen('4kr2/8/8/8/8/8/8/R3K2R w KQ - 0 1'), 'e1g1'), 'no castling through an attacked square');
    position('4k3/3p4/8/4P3/8/8/8/4K3 b - - 0 1');
    tryMove(sq('d7'), sq('d5')); settle();
    ok(tryMove(sq('e5'), sq('d6')) && S.pos.b[sq('d5')] === 0 && S.pos.b[sq('d6')] === PAWN, 'en passant captures the pawn that passed');
    position('8/P3k3/8/8/8/8/8/4K3 w - - 0 1');
    tryMove(sq('a7'), sq('a8')); ok(S.promo && S.pos.b[sq('a7')] === PAWN, 'reaching the last row asks which piece');
    drawFrame(1); press('n'); ok(S.pos.b[sq('a8')] === KNIGHT, 'N promotes to a knight');
    position('8/P3k3/8/8/8/8/8/4K3 w - - 0 1');
    tryMove(sq('a7'), sq('a8')); onPointer('down', promoBox(0).x + 20, promoBox(0).y + 20); ok(S.pos.b[sq('a8')] === QUEEN, 'the queen can be tapped');
    ok(!find(fromFen('4r1k1/8/8/8/8/8/4B3/4K3 w - - 0 1'), 'e2d3'), 'a pinned piece may not leave the king in check');
    const end = (fen, uci) => { position(fen); const m = find(S.pos, uci); playTurn(m); return game.result; };
    ok(end('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', 'a1a8').title === 'Light wins!', 'back-rank checkmate is seen');
    ok(end('7k/8/5K2/8/8/8/8/6Q1 w - - 0 1', 'g1g6').reason.startsWith('Stalemate'), 'stalemate is a draw');
    ok(end('4k3/8/8/8/8/8/3n4/4K3 w - - 0 1', 'e1d2').reason.startsWith('Not enough'), 'bare kings are a draw');
    ok(end('4k3/8/8/8/8/8/8/R3K3 w - - 99 60', 'a1a2').reason.startsWith('Fifty'), 'the fifty-move rule');
    startExtra();
    for (const uci of 'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8'.split(' ')) { settle(); playTurn(find(S.pos, uci)); }
    ok(game.result && game.result.reason.includes('three times'), 'a position seen three times is a draw');
    ok(deadPosition(fromFen('2b1k3/8/8/8/8/8/8/4KB2 w - - 0 1')) === true && deadPosition(fromFen('1b2k3/8/8/8/8/8/8/4KB2 w - - 0 1')) === false, 'bishops: dead only on the same colour');

    // ---------- Controls ----------
    startLevel(0); S.cursor = sq('e2'); press(' '); ok(S.picked === sq('e2'), 'Space picks up a piece');
    press('ArrowUp'); press('ArrowUp'); press(' '); ok(S.pos.b[sq('e4')] === PAWN, 'arrows and Space move it');
    ok(!tryMove(sq('d2'), sq('d4')), 'no move on the Castellan\'s turn');
    for (let i = 0; i < 600 && S.pos.turn !== 1; i++) updateGame(STEP);
    ok(S.pos.turn === 1 && S.history.length === 2, 'the Castellan answers');
    settle(); press('u'); ok(S.history.length === 0 && S.pos.b[sq('e2')] === PAWN && S.helped, 'U takes back both moves');
    const at = (name) => [squareXY(sq(name)).x + 30, squareXY(sq(name)).y + 30];
    startLevel(0); onPointer('down', ...at('d2')); onPointer('up', ...at('d4')); ok(S.pos.b[sq('d4')] === PAWN, 'a piece can be dragged');
    startLevel(0); onPointer('down', ...at('g1')); onPointer('up', ...at('g1')); onPointer('down', ...at('f3')); ok(S.pos.b[sq('f3')] === KNIGHT, 'or clicked, then its square');
    startLevel(0); press('h'); ok(S.hint && S.helped, 'H shows a hint');
    startExtra(); tryMove(sq('e2'), sq('e4')); settle(); tryMove(sq('e7'), sq('e5')); ok(S.pos.b[sq('e5')] === -PAWN, 'two players move both colours');

    // ---------- Computer ----------
    let m = chooseMove(fromFen('r5k1/8/8/8/8/8/5PPP/6K1 b - - 0 1'), LEVELS[9]);
    ok(squareName(m.from) + squareName(m.to) === 'a8a1', 'the Castellan finds a mate in one');
    m = chooseMove(fromFen('4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1'), { depth: 2, nodes: 5000 });
    ok(squareName(m.to) === 'd5', 'and takes a free queen');
    let t0 = performance.now(); chooseMove(fromFen('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1'), LEVELS[9]);
    ok(performance.now() - t0 < 6000, 'the hardest level answers in time (' + Math.round(performance.now() - t0) + ' ms)');
    ok(starsFor(LEVELS[0], 20, false) === 3 && starsFor(LEVELS[0], 90, false) === 2 && starsFor(LEVELS[0], 20, true) === 1, 'star rules');

    // ---------- Every level can be won: recorded games, with the Castellan thinking again ----------
    const WINS = [
      { seed: 1000, moves: 'd2d4 d7d6 c1e3 g8f6 b1c3 c7c5 d4c5 c8d7 g1f3 b8a6 c5d6 h8g8 d6e7 f8e7 f3e5 d7f5 c3b5 e7c5 e3c5 a6c5 b5d6 e8d8 d6f5 d8c8 f5e7 c8c7 e7g8 a8g8 e5f7 c7b8 d1d6 b8c8 d6c5 c8d7 e1c1 d7e8 f7g5 a7a6 c5e5 e8f8 d1d8 f6e8 d8e8' },
      { seed: 2000, moves: 'b1c3 h7h5 e2e4 g8f6 f1e2 g7g6 e4e5 f6g4 e2g4 h5g4 d1g4 c7c6 g4d4 g6g5 d4a7 d8c7 d2d4 f7f6 g1e2 f6e5 c1g5 e8d8 d4e5 b8a6 f2f4 b7b6 a7c7 a6c7 e1g1 b6b5 e2d4 d7d5 e5d6 c7e6 d6e7 f8e7 d4c6 d8c7 c6e7 c8d7 c3d5 c7b7 d5f6 b7c7 h2h4 e6d4 a1d1 d7e8 f6e8 c7b7 e8d6 b7a6 d1d4 a6a5 e7d5 a5a6 b2b4 a6a7 g1f2 a7a6 f2e3 a6a7 f4f5 a7a6 f5f6 a6a7 f6f7 a7a6 f7f8q a6a7 f8f7 a7a6 f7b7' },
      { seed: 3000, moves: 'b1c3 h7h6 d2d4 b8c6 d4d5 e7e5 d5c6 d7c6 d1d8 e8d8 c1e3 a7a5 e1c1 c8d7 g1f3 f7f6 c3e4 h8h7 c2c4 g8e7 e4c5 e7d5 c5d7 d5e7 d7f6 d8c8 f6h7 b7b5 f3e5 b5c4 h7f8 c6c5 e3c5 e7g8 f8e6 a5a4 d1d8 c8b7 d8g8 g7g5 g8g7 g5g4 g7c7 b7b8 e5d7 b8a8 c7a7' },
      { seed: 4000, moves: 'b1c3 g7g6 d2d4 f7f6 g1f3 f8h6 e2e4 h6c1 a1c1 e7e6 f1d3 g8e7 e1g1 d7d6 d4d5 a8b8 f3d4 e6d5 c3d5 e7d5 e4d5 c7c5 d5c6 e8f8 c2c3 d6d5 d1b3 d8d6 c6c7 b8a8 c3c4 d6c7 c4d5 c7d6 b3a3 d6a3 b2a3 c8d7 c1c7 d7c8 d4e6 c8e6 d5e6 f8e8 d3b5 e8d8 f1c1 f6f5 e6e7' },
      { seed: 5000, moves: 'b1c3 c7c5 g1f3 h7h6 d2d4 e7e6 c1e3 b7b6 d4c5 b6c5 c3e4 d8b6 a2a4 e6e5 d1d5 b6b4 e3d2 b4b2 d2c3 c8b7 d5e5 f8e7 e4d6 e8d8 c3a5 b2b6 a5b6 a7b6 d6f7 d8e8 f7h8 g8f6 h8g6 b8c6 e5c7 c6b8 c7b7 a8a6 b7b8 e7d8 b8d6 a6a5 d6f8' },
      { seed: 6000, moves: 'b1c3 b8c6 d2d4 d7d6 d4d5 c6a5 e2e4 c8d7 b2b4 a5c6 d5c6 b7c6 f1d3 c6c5 b4c5 d6c5 c1f4 g8h6 c3b5 a8c8 b5a7 c8a8 a7b5 a8c8 g1f3 c7c6 b5c3 h6g4 e1g1 h7h6 h2h4 d7e6 f3e5 h6h5 a2a4 f7f6 e5c4 d8d7 c4b6 d7b7 b6c8 b7c8 f2f3 c5c4 f3g4 c4d3 g4h5 d3c2 d1c2 h8h5 a1b1 h5h4 b1b8 e8d8 c2d3 e6d7 f1d1 h4h1 g1h1 d8e8 d3d7 e8f7 d7c8 g7g6 c8f8 f7e6 f8g8' },
      { seed: 7000, moves: 'b1c3 b8c6 d2d4 g8f6 c1f4 f6g4 g1f3 f7f5 d4d5 e7e5 f4g3 f5f4 d5c6 f4g3 c6d7 d8d7 h2g3 a7a5 e2e3 f8e7 f1d3 h7h6 e1g1 g7g5 c3e4 c7c6 a2a4 c6c5 d3b5 c5c4 d1d5 g4f6 b5d7 c8d7 d5b7 a8c8 f3e5 d7f5 e4f6 e7f6 b7f7 e8d8 a1d1 f5d7 d1d7' },
      { seed: 8000, moves: 'b1c3 c7c5 g1f3 e7e6 d2d4 f8d6 c3e4 d8c7 c1e3 c5c4 e4d6 c7d6 b2b3 b7b5 b3c4 b5c4 f3e5 b8c6 e5c4 d6b4 c4d2 b4c3 g2g4 c6d4 e3d4 c3d4 e2e3 d4e5 f1d3 g8h6 e1g1 e5c7 c2c4 c8a6 f2f4 c7c5 d1f3 d7d5 f1c1 c5a5 d2b3 a5a3 g4g5 h6g8 c1d1 g8e7 b3d4 e8g8 c4d5 e7d5 e3e4 d5c7 e4e5 a3c5 d3a6 c7a6 a2a3 c5c7 h2h4 g7g6 a3a4 c7a5 f3f1 a6c5 f1c4 a5b6 a4a5 b6c7 d4b3 f8c8 a1c1 g8f8 c4c5 c7c5 b3c5 c8c7 c5e6 f7e6 c1c7 h7h6 g5h6 f8g8 d1d6 a8f8 d6e6 g8h8 e6e7 h8g8 e7g7 g8h8 g7h7 h8g8 c7g7' },
      { seed: 9000, moves: 'b1c3 g8f6 d2d4 d7d5 c1e3 c8e6 g1h3 b8c6 h3g5 h7h5 g5e6 f7e6 d1d3 f6g4 d3g6 e8d7 e1c1 g4e3 f2e3 h8h6 g6f7 d7c8 e3e4 d5e4 c3e4 c6b4 c2c3 b4a6 d4d5 e6e5 f7f5 e7e6 d5e6 d8e7 d1d7 g7g6 d7e7 f8e7 f5f7 c7c5 f7e7 g6g5 e7d7 c8b8 d7d8' },
      { seed: 10000, moves: 'b1c3 g8f6 d2d4 b8c6 c1f4 d7d6 g1f3 c8f5 e2e3 e7e6 f1d3 f8e7 e3e4 f5g6 e1g1 e8g8 a2a3 d6d5 e4e5 f6e4 g2g4 a7a5 d1e2 f7f5 g4f5 e6f5 c3d5 e7a3 b2a3 c6d4 f3d4 c7c6 d5c7 d8c7 d4e6 c7e7 e6f8 a8f8 f2f3 e4c5 d3c4 c5e6 c4e6 e7e6 c2c4 c6c5 e2d3 e6e7 d3d5 f8f7 a1b1 h7h5 e5e6 f7f6 f4g5 b7b6 b1b6 h5h4 g5h4 f5f4 h4f6 g7f6 b6b8 g6e8 d5h5 g8g7 b8e8 e7e8 h5e8 g7h6 e6e7 h6g5 e8g8 g5h5 e7e8q h5h6 e8g6' },
    ];
    for (let l = 0; l < 10; l++) {
      random = makeRandom(WINS[l].seed); startLevel(l);
      let legal = true;
      for (const uci of WINS[l].moves.split(' ')) {
        if (game.state !== 'playing') { legal = false; break; }
        S.slide = null;
        if (S.pos.turn === -1) { S.think = 0; updateGame(STEP); const p = S.last; if (squareName(p.from) + squareName(p.to) !== uci.slice(0, 4)) { legal = false; break; } continue; }
        const move = find(S.pos, uci);
        if (!move) { legal = false; break; }
        playTurn(move);
      }
      ok(legal && game.result && game.result.won && game.result.stars >= 2, `level ${l + 1} can be won (${game.result ? game.result.stars : 0}★)`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
