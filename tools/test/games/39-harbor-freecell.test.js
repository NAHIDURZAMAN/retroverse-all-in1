// Tests for 39 · Harbor FreeCell (run with: npm test -- 39-harbor-freecell)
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
    const frozen = S.time; await sleep(150); ok(S.time === frozen, 'the clock stops while paused');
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
    startExtra(); drawFrame(1); ok(game.state === 'playing' && game.extra && S.total === 52, 'Open sea starts a random full deal');
    game.silent = true;

    // ---------- Rules ----------
    const card = (rank, suit) => (rank - 1) * 4 + suit;
    const st = (cols, cells = [-1, -1, -1, -1]) => ({ cells, found: [0, 0, 0, 0], cols });
    let s = st([[card(9, 0)], [card(8, 1)], [card(8, 2)], []]);
    ok(isLegal(s, { from: 't1', to: 't0', n: 1 }) && !isLegal(s, { from: 't2', to: 't0', n: 1 }), 'columns go down in alternating colours');
    ok(isLegal(s, { from: 't2', to: 't3', n: 1 }) && isLegal(s, { from: 't2', to: 'c0', n: 1 }) && !isLegal(s, { from: 't2', to: 'f', n: 1 }), 'empty column and mooring take any card, a pier starts at the Ace');
    s = st([[card(5, 0), card(4, 1), card(3, 0), card(2, 1)], [card(6, 1)]], [1, 2, -1, -1]);
    ok(runLength(s.cols[0]) === 4 && maxCarry(s, false) === 3 && !isLegal(s, { from: 't0', to: 't1', n: 4 }), 'the free moorings limit how long a stack you can carry');
    s.cells = [-1, -1, -1, -1]; ok(isLegal(s, { from: 't0', to: 't1', n: 4 }), 'with room, the whole run moves together');
    s = st([[card(1, 0)], [card(3, 1)]]); ok(autoMove(s).from === 't0', 'an Ace sails home by itself');
    for (let l = 0; l < 10; l++) {
      const cards = deal(LEVELS[l]).cols.flat();
      if (cards.length !== LEVELS[l].ranks * 4 || new Set(cards).size !== cards.length || deal(LEVELS[l]).cols.join() !== deal(LEVELS[l]).cols.join()) ok(false, 'bad deal ' + l);
    }
    ok(true, 'each level has one fixed, complete deck');
    ok(starsFor(30, LEVELS[0], 0, 0) === 3 && starsFor(30, LEVELS[0], 1, 0) === 2 && starsFor(30, LEVELS[0], 0, 1) === 2 && starsFor(31, LEVELS[0], 0, 0) === 1, 'stars: win, par, and no undo or hint');

    // ---------- Controls ---------- (level 1)
    startLevel(0); S.auto = 99;
    S.board = st([[card(2, 0)], [card(3, 1)], [card(5, 2)], [card(6, 0)], [card(4, 3)], []]);
    const tap = (id, index) => { const p = cardPosition(id, index); onPointer('down', p.x + 20, p.y + 8); onPointer('up', p.x + 20, p.y + 8); };
    tap('t0', 0); ok(S.selected && S.selected.from === 't0', 'a tap picks a card up');
    tap('t1', 0); ok(S.board.cols[1].length === 2 && S.moves === 1, 'a second tap puts it down');
    press('z'); ok(S.board.cols[0].length === 1 && S.moves === 0 && S.undos === 1, 'Z undoes');
    tap('t0', 0); tap('t0', 0); ok(S.board.cells[0] === card(2, 0), 'tapping twice sends a card to a mooring');
    startLevel(0); S.auto = 99; S.board = st([[card(2, 0)], [card(3, 1)], [], [], [], []]);
    let a = cardPosition('t0', 0); const b = cardPosition('t1', 0);
    onPointer('down', a.x + 20, a.y + 8); onPointer('move', b.x + 20, b.y + 40); drawFrame(3); onPointer('up', b.x + 20, b.y + 8);
    ok(S.board.cols[1].length === 2, 'dragging a card onto a column works');
    press('z'); S.cursor = { row: 1, i: 0, n: 1 }; press(' '); press('ArrowRight'); press(' ');
    ok(S.board.cols[1].length === 2, 'arrows and Space move cards');
    press('ArrowUp'); press('ArrowUp'); drawFrame(4); ok(S.cursor.row === 0, 'the cursor reaches the moorings');
    startLevel(2); press('h'); ok(S.hint && isLegal(S.board, S.hint) && S.hints === 1, 'H shows a legal hint'); drawFrame(5);
    const u = BUTTONS.hint(); onPointer('down', u.x + 10, u.y + 10); ok(S.hints === 2, 'the Hint button works');

    // ---------- Every level can be won ----------
    for (let l = 0; l < 10; l++) {
      startLevel(l); S.auto = 99;
      const t0 = performance.now();
      const path = solve(S.board, LEVELS[l].ranks, 200000);
      let good = !!path;
      for (const move of path || []) {
        if (game.state !== 'playing') break;
        good = tryMove(move) && good;
        for (let i = 0; i < 60 && game.state === 'playing' && autoMove(S.board); i++) { S.auto = 0; updateGame(STEP); }
        S.auto = 99;
      }
      ok(good && game.state === 'ending' && game.result.won, `level ${l + 1} is solved in ${S.moves} moves (par ${LEVELS[l].par}, ${game.result && game.result.stars}★, ${Math.round(performance.now() - t0)} ms)`);
      ok(S.moves <= LEVELS[l].par, `level ${l + 1} par is reachable`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
