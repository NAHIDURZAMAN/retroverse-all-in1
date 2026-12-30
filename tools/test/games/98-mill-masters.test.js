// Tests for 98 · Mill Masters (run with: npm test -- 98-mill-masters)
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
    const st = (str, turn = 0, hand = [0, 0], fly = true) => ({ b: [...str].map((ch) => (ch === 'o' ? 1 : ch === 'x' ? 2 : 0)), turn, hand: hand.slice(), fly });
    const at = (mine, his) => { const a = Array(24).fill('.'); mine.forEach((i) => { a[i] = 'o'; }); his.forEach((i) => { a[i] = 'x'; }); return a.join(''); };
    ok(MILLS.length === 16 && NEIGHBOURS.every((n, i) => n.every((j) => NEIGHBOURS[j].includes(i))) && NEIGHBOURS.reduce((a, n) => a + n.length, 0) === 64, '16 mills and 32 lines between the 24 points');
    ok(legalMoves(newState(LEVELS[2])).length === 24, 'an empty board has 24 places for the first stone');
    let s = st(at([0, 1], [8, 9]), 0, [1, 1]);
    let ms = legalMoves(s).filter((m) => m.to === 2);
    ok(ms.length === 2 && ms.every((m) => m.take === 8 || m.take === 9), 'closing a mill takes one rival stone');
    s = st(at([0, 1], [8, 9, 10, 20]), 0, [1, 0]);
    ok(takeable(s, 0).join() === '20', 'a stone in a mill is safe while others are free');
    s = st(at([0, 1], [8, 9, 10]), 0, [1, 0]);
    ok(takeable(s, 0).length === 3, 'if every stone is in a mill, any may be taken');
    s = st(at([0, 12, 14, 18], [3, 9, 11, 20]));
    ok(legalMoves(s).filter((m) => m.from === 0).map((m) => m.to).sort().join() === '1,7', 'stones slide only along lines');
    s = st(at([0, 12, 18], [3, 9, 11, 20]));
    ok(legalMoves(s).filter((m) => m.from === 0).length === 24 - 7, 'three stones may fly');
    s.fly = false; ok(legalMoves(s).filter((m) => m.from === 0).length === 2, 'no flying when the level clips wings');
    ok(hasLost(st(at([0, 2], [8, 9, 11]))), 'two stones left loses');
    ok(hasLost(st(at([0, 2, 4, 6], [1, 3, 5, 7]))), 'a blocked side loses');
    ok(!hasLost(st(at([0, 2], [8, 9, 11]), 0, [1, 0])), 'stones still in hand count');
    const before = newState(LEVELS[2]), copy = stateKey(before); playMove(before, legalMoves(before)[0]);
    ok(stateKey(before) === copy, 'playMove never changes the original');
    random = makeRandom(3); let sound_ = true;
    for (let g = 0; g < 100; g++) {
      let x = newState(LEVELS[2]);
      for (let k = 0; k < 150 && !hasLost(x); k++) { x = playMove(x, pick(legalMoves(x))); if (onBoard(x, 0) + x.hand[0] > 9 || onBoard(x, 1) + x.hand[1] > 9 || x.b.length !== 24) sound_ = false; }
    }
    ok(sound_, '100 random games stay legal');
    ok(LEVELS.filter((l) => l.board).every((l) => l.board.length === 24 && !hasLost(newState(l)) && !MILLS.some((m) => m.every((i) => newState(l).b[i] === 2))), 'set positions are playable');

    // ---------- Computer ----------
    s = st(at([0, 1, 12, 17], [8, 9, 20, 22]), 1, [2, 2]);
    let best = bestMove(s, 1);
    ok((best.to === 10 || best.to === 21) && best.take >= 0, 'the computer closes its mill');
    s = st(at([0, 1], [8, 13]), 1, [3, 3]);
    ok(bestMove(s, 3).to === 2, 'the computer blocks your mill');
    let t0 = performance.now(); bestMove(newState(LEVELS[9]), 5); let spent = performance.now() - t0;
    ok(spent < 1500, 'the hardest Quill answers quickly (' + Math.round(spent) + ' ms)');

    // ---------- Playing ----------
    ok(starsFor(3, LEVELS[2], false) === 1 && starsFor(5, LEVELS[2], false) === 2 && starsFor(8, LEVELS[2], false) === 3 && starsFor(8, LEVELS[2], true) === 2, 'stars: stones left, and hint or undo costs the third');
    const settle = () => { for (let i = 0; i < 9000 && game.state === 'playing' && (S.anim || !isHuman()); i++) updateGame(STEP); };
    const tap = (i) => { const p = pointXY(i); onPointer('down', p.x, p.y); };
    startLevel(2); tap(0); settle(); ok(S.state.b[0] === 1 && onBoard(S.state, 1) === 1, 'tapping places a stone and Quill replies');
    press('z'); ok(onBoard(S.state, 0) === 0 && onBoard(S.state, 1) === 0 && S.helped, 'Z undoes your turn and the reply');
    startLevel(2); S.cursor = 0; press('ArrowRight'); ok(S.cursor === 1, 'arrows walk the board'); press(' '); settle(); ok(S.state.b[1] === 1, 'Space places');
    startLevel(2); press('h'); ok(S.hint && S.helped, 'H shows a hint');
    startLevel(3); ok(S.state.turn === 1, 'on level 4 Quill starts'); settle(); ok(isHuman() && onBoard(S.state, 1) === 1, 'then it is your turn');
    startExtra(); tap(0); settle(); tap(8); settle(); tap(1); settle(); tap(9); settle(); tap(2);
    ok(S.pending && S.message.includes('Mill'), '2 players: a mill asks which stone to take');
    ok(!choose(0), 'your own stone cannot be taken'); tap(8); settle(); ok(S.state.b[8] === 0 && S.state.b[2] === 1 && S.state.turn === 1, 'the chosen stone is taken');
    S.state = st(at([0, 2, 4, 9], [3, 11, 13, 20]), 1); tap(11); tap(19); settle(); ok(S.state.b[19] === 2 && S.state.b[11] === 0, 'player 2 selects and slides a stone');

    // ---------- A strong robot plays every level ----------
    const summary = [];
    for (let l = 0; l < 10; l++) {
      let wins = 0, top = 0, games = 0; const log = [];
      for (let g = 0; g < 8 && (wins < 1 || (g < 2 && l < 6)); g++) {
        random = makeRandom(100 * l + g + 1); startLevel(l); games++;
        for (let guard = 0; guard < 600 && game.state === 'playing'; guard++) {
          if (!S.anim && S.state.turn === 0) commit(bestMove(S.state, 5 + (g % 3 === 2 ? 1 : 0), g < 4 ? 150000 : 500000, S.seen), false);
          S.think = 0; if (S.anim) S.anim.t = SLIDE_TIME; updateGame(STEP);
        }
        if (game.result && game.result.won) wins++; top = Math.max(top, game.result ? game.result.stars : 0);
        log.push(game.result ? game.result.stars : '?');
      }
      summary.push(`L${l + 1}:${log.join('')}`);
      ok(wins > 0, `level ${l + 1} can be won (${wins} of ${games} games, best ${top}★)`);
    }
    T.out.push('stars ' + summary.join('  '));
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
