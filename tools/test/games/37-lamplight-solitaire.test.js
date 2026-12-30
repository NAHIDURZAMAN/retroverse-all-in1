// Tests for 37 · Lamplight Solitaire (run with: npm test -- 37-lamplight-solitaire)
(async function () {
  try {
    const DECK = (l) => 4 * l.ranks;
    const count = (s) => s.stock.length + s.waste.length + homeCount(s) + s.cols.reduce((n, c) => n + c.length, 0);
    // ---------- Screens, saving and pausing (every game has the same shell) ----------
    localStorage.clear(); loadProgress(); TIMING.ending = 0.05;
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
    game.silent = true;   // no sounds or particles while the robot plays

    // ---------- Rules ----------
    const c = (r, s) => ({ id: r + s * 13, r, s });
    const table = (cols, extra) => Object.assign({ level: { ranks: 13, draw: 1, passes: 0 }, cols, down: cols.map(() => 0), stock: [], waste: [], found: [[], [], [], []], used: 0 }, extra);
    ok(applyMove(table([[c(9, 0)], [c(8, 1)]]), 't1:0>t0'), 'red goes on black, one lower');
    ok(!applyMove(table([[c(9, 0)], [c(8, 2)]]), 't1:0>t0') && !applyMove(table([[c(9, 0)], [c(7, 1)]]), 't1:0>t0'), 'the same colour or a gap is refused');
    ok(applyMove(table([[], [c(13, 1)]]), 't1:0>t0') && !applyMove(table([[], [c(12, 1)]]), 't1:0>t0'), 'only a king fills an empty column');
    ok(applyMove(table([[c(1, 2)]]), 't0:0>f2') && !applyMove(table([[c(2, 2)]]), 't0:0>f2') && !applyMove(table([[c(1, 2)]]), 't0:0>f1'), 'home piles start at the ace, one suit each');
    const flipped = applyMove(table([[c(5, 0), c(1, 1)]], { down: [1] }), 't0:1>f1');
    ok(flipped.down[0] === 0, 'the card underneath turns face up');
    const three = table([[]], { level: { ranks: 13, draw: 3, passes: 2 }, stock: [c(1, 0), c(2, 0), c(3, 0), c(4, 0)] });
    let d = applyMove(three, 'd'); ok(d.waste.length === 3 && d.waste[2].r === 2, 'draw three turns three cards');
    d = applyMove(applyMove(d, 'd'), 'd'); ok(d.used === 1 && d.stock.length === 4 && d.stock[3].r === 4, 'the pile turns over in the same order');
    d = applyMove(applyMove(d, 'd'), 'd'); ok(!applyMove(d, 'd'), 'no more trips than the level allows');

    // ---------- Every level can be won ----------
    const summary = [];
    for (let l = 0; l < 10; l++) {
      startLevel(l);
      const total = S.state.stock.length + S.state.cols.reduce((n, c) => n + c.length, 0);
      const moves = LEVELS[l].sol.split(' ');
      let allowed = true;
      for (const m of moves) { if (game.state !== 'playing') break; if (!play(m)) { allowed = false; break; } }
      for (let i = 0; i < 2000 && game.state === 'playing' && S.auto; i++) updateGame(STEP);
      ok(total === DECK(LEVELS[l]) && allowed && isWon(S.state) && game.result && game.result.stars === 3,
        `level ${l + 1} can be won with 3★ (${S.moves} moves, limit ${parFor(LEVELS[l])[1]})`);
      summary.push(S.moves);
    }
    T.out.push('solution moves ' + summary.join(' '));
    startLevel(0);
    for (let i = 0; i < 500 && game.state === 'playing'; i++) { if (S.auto) updateGame(STEP * 12); else { showHint(); play(S.route.get(stateKey(S.state)) || listMoves(S.state)[0]); } }
    ok(isWon(S.state) && game.result.stars < 3, 'following the hints wins level 1, but hints cost the third star');

    // ---------- Stars, undo, hint ----------
    ok(starsFor(40, 0, [60, 50]) === 3 && starsFor(40, 1, [60, 50]) === 2 && starsFor(55, 0, [60, 50]) === 2 && starsFor(61, 0, [60, 50]) === 1, 'stars: move limits, and hints cost the third star');
    startLevel(1);
    const start = stateKey(S.state);
    ok(!undo(), 'nothing to undo at the start');
    play(LEVELS[1].sol.split(' ')[0]);
    ok(stateKey(S.state) !== start, 'a move changes the table');
    press('u'); ok(stateKey(S.state) === start && S.moves === 2, 'U takes the move back and counts as a move');
    press('h'); ok(S.hint && S.hints === 1, 'H shows a hint');
    press('d'); ok(S.moves === 3, 'D draws or deals');
    press('z'); ok(stateKey(S.state) === start, 'Z undoes too');
    const kept = JSON.stringify(S.state.cols); applyMove(S.state, LEVELS[1].sol.split(' ')[0]);
    ok(JSON.stringify(S.state.cols) === kept, 'applyMove never changes the position it gets');

    // ---------- Keyboard, taps and dragging ----------
    // Walk along the known solution to the first move between two piles
    const toCardMove = (level) => {
      startLevel(level);
      for (const m of LEVELS[level].sol.split(' ')) { if (m !== 'd') return m; play(m); }
    };
    const point = (where) => {
      const L = layout();
      const [id, k] = where.split(':');
      const p = L.piles.find((q) => q.id === id);
      const item = k === undefined ? p.items[p.items.length - 1] : p.items.find((i) => i.k === Number(k));
      return item ? { x: item.x + L.cw / 2, y: item.y + 6 } : { x: p.x + L.cw / 2, y: p.y + 6 };
    };
    const expected = (m) => stateKey(applyMove(S.state, m));
    let move = toCardMove(1), want = expected(move), [from, to] = move.split('>');
    let a = point(from), b = point(to);
    onPointer('down', a.x, a.y); onPointer('up', a.x, a.y); ok(S.sel === from, 'a tap chooses a card');
    onPointer('down', b.x, b.y); onPointer('up', b.x, b.y); ok(stateKey(S.state) === want, 'a second tap moves it there');
    move = toCardMove(1); want = expected(move); [from, to] = move.split('>'); a = point(from); b = point(to);
    onPointer('down', a.x, a.y); onPointer('move', (a.x + b.x) / 2, (a.y + b.y) / 2); onPointer('move', b.x, b.y); onPointer('up', b.x, b.y);
    ok(stateKey(S.state) === want, 'dragging a card moves it');
    move = toCardMove(1); a = point(move.split('>')[0]); const before = stateKey(S.state);
    onPointer('down', a.x, a.y); onPointer('move', 5, H - 90); onPointer('up', 5, H - 90);
    ok(stateKey(S.state) === before && !S.drag, 'a card dropped on nothing goes back');
    onPointer('down', a.x, a.y); onPointer('up', a.x, a.y); onPointer('down', a.x, a.y); onPointer('up', a.x, a.y);
    ok(stateKey(S.state) !== before, 'tapping twice sends a card to a good place');
    move = toCardMove(1); want = expected(move); [from, to] = move.split('>');
    const walk = (where) => {
      const [id, k] = where.split(':');
      S.cursor = { pile: id, k: k === undefined ? Math.max(0, (S.state.cols[Number(id.slice(1))] || []).length - 1) : Number(k) };
    };
    walk(from); press(' '); walk(to); press('Enter');
    ok(stateKey(S.state) === want, 'Space and Enter pick up and put down');
    startLevel(1); press('ArrowRight'); ok(S.cursor.pile === 't1', 'arrows move the cursor');
    for (let i = 0; i < 20; i++) press('ArrowUp'); ok(topPiles().includes(S.cursor.pile), 'up reaches the top row');
    press('ArrowDown'); ok(S.cursor.pile[0] === 't', 'down returns to the columns');
    startLevel(1); const bar = layout().bar; play(LEVELS[1].sol.split(' ')[0]);
    onPointer('down', bar.buttons[0].x + 20, bar.y + 20); ok(stateKey(S.state) === start, 'the Undo button works');
    onPointer('down', bar.buttons[1].x + 20, bar.y + 20); ok(S.hints === 1, 'the Hint button works');
    const draw = point('s'); const moved = S.moves; onPointer('down', draw.x, draw.y); ok(S.moves === moved + 1, 'tapping the pile draws or deals');

    // ---------- Nothing is ever lost ----------
    let whole = true;
    for (let g = 0; g < 60; g++) {
      const next = makeRandom(g);
      let s = dealState(LEVELS[g % 10]);
      for (let n = 0; n < 150; n++) {
        const list = listMoves(s);
        if (!list.length) break;
        const t = applyMove(s, list[Math.floor(next() * list.length)]);
        if (!t || count(t) !== DECK(s.level)) { whole = false; break; }
        s = t;
      }
    }
    ok(whole, '60 random games: every listed move is legal and no card is lost');

    // ---------- Tall and wide tables ----------
    for (const [w, h] of [[720, 1300], [960, 700]]) {
      W = w; H = h;
      let inside = true;
      for (let l = 0; l < 10; l++) {
        startLevel(l);
        const L = layout();
        for (const p of L.piles) for (const i of p.items) if (i.x < 0 || i.x + L.cw > W + 1 || i.y < 0 || i.y + L.ch > H) inside = false;
      }
      ok(inside, `all cards fit a ${w}×${h} table`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
