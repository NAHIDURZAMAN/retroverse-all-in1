// Tests for 118 · Prism Paths (run with: npm test -- 118-prism-paths)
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
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    ok(saved.version === 1 && saved.unlocked === 2 && saved.levels['1'].stars === 2, 'the save has the shared format');
    localStorage.setItem(STORAGE_KEY, '{"version":1,"unlocked":"x","levels":{"1":{"stars":99}}}'); loadProgress();
    ok(progress.unlocked === 1 && progress.levels[1].stars === 3, 'odd values in a save are repaired');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); updateGame(STEP); drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');
    game.silent = true;

    // ---------- Light rules ----------
    const b = parseBoard(['>W .. .. ..', '.. .. *R ..', '.. .. .. ..']);
    ok(b.w === 4 && b.h === 3 && b.cells[0].type === 'lamp' && b.cells[6].colour === 1, 'a room is read from its rows');
    let t = traceLight(b, {});
    ok(t.lit.size === 3 && !isSolved(b, t.got), 'a beam runs straight to the edge');
    const down = parseBoard(['>W .. fR ..', '.. .. .. ..', '.. .. *R ..']);
    t = traceLight(down, { 2: { type: 'mirror', face: '\\' } });
    ok(t.got[10] === 7 && !isSolved(down, t.got), 'a mirror turns the beam down (a mirror placed on glass replaces it in the trace)');
    t = traceLight(parseBoard(['>W fR .. ..', '.. .. *R ..']), { 2: { type: 'mirror', face: '\\' } });
    ok(t.got[6] === 1, 'red glass lets only red through');
    t = traceLight(parseBoard(['>W .. *W', '.. .. ..', '.. *W ..']), { 1: { type: 'prism', face: '\\' } });
    ok(t.got[2] === 7 && t.got[7] === 7, 'a prism sends the beam on and also reflects it');
    t = traceLight(parseBoard(['>R *Y <G']), {});
    ok(t.got[1] === 3, 'red and green make yellow');
    t = traceLight(parseBoard(['>W .. ## *W']), {}); ok(!t.got[3], 'stone stops light');
    t = traceLight(parseBoard(['.. .. ..', '>W .. ..', '.. .. ..']), { 4: { type: 'prism', face: '/' }, 1: { type: 'prism', face: '\\' }, 0: { type: 'mirror', face: '/' }, 3: { type: 'mirror', face: '\\' } });
    ok(t.segments.length < 60, 'a loop of light ends');

    // ---------- Every level: the answer works with the real controls ----------
    const SOLUTIONS = [
      [[11, 'm', '\\']],
      [[21, 'm', '/'], [27, 'm', '/']],
      [[1, 'm', '/'], [25, 'm', '\\'], [28, 'm', '\\']],
      [[27, 'm', '\\'], [29, 'm', '/'], [34, 'm', '/'], [43, 'm', '\\']],
      [[30, 'm', '/'], [32, 'm', '/'], [37, 'p', '/']],
      [[12, 'm', '/'], [31, 'm', '\\'], [33, 'p', '\\']],
      [[28, 'm', '/'], [45, 'm', '/'], [51, 'm', '\\'], [52, 'm', '/']],
      [[14, 'p', '/'], [18, 'm', '\\'], [22, 'm', '/'], [53, 'm', '\\']],
      [[9, 'm', '\\'], [11, 'p', '/'], [29, 'm', '\\'], [31, 'm', '\\'], [60, 'm', '\\']],
      [[10, 'p', '\\'], [11, 'm', '\\'], [23, 'm', '\\'], [29, 'm', '\\'], [45, 'm', '\\']],
    ];
    for (let l = 0; l < LEVELS.length; l++) {
      progress = { unlocked: 10, levels: {}, extraBest: 0 };
      startLevel(l);
      ok(!isSolved(S.board, S.light.got), `level ${l + 1} starts unsolved`);
      for (const [cell, type, face] of SOLUTIONS[l]) {
        chooseTool(type === 'm' ? 'mirror' : 'prism');
        const p = cellPosition(cell);
        onPointer('down', p.x, p.y);
        if (face === '\\') onPointer('down', p.x, p.y);
      }
      ok(S.solved && game.result && game.result.won && game.result.stars === 3 && used() === LEVELS[l].par, `level ${l + 1} is solved with ${used()} pieces for 3 stars`);
      ok(left('mirror') >= 0 && left('prism') >= 0, `level ${l + 1}: the answer fits the pieces given`);
    }

    // ---------- A search confirms that par is the fewest pieces (levels 1 to 8) ----------
    function fewest(level) {
      const board = parseBoard(level.rows);
      const pieces = {};
      const seen = new Set();
      const search = (depth, m, p) => {
        const light = traceLight(board, pieces);
        if (isSolved(board, light.got)) return true;
        if (!depth) return false;
        for (const c of light.lit) {
          if (board.cells[c] || pieces[c]) continue;
          for (const type of ['mirror', 'prism']) {
            if (type === 'mirror' ? !m : !p) continue;
            for (const face of ['/', '\\']) {
              pieces[c] = { type, face };
              const key = Object.keys(pieces).map((k) => k + pieces[k].type + pieces[k].face).join();
              const found = !seen.has(key) && search(depth - 1, m - (type === 'mirror'), p - (type === 'prism'));
              seen.add(key);
              delete pieces[c];
              if (found) return true;
            }
          }
        }
        return false;
      };
      for (let d = 0; d <= level.par; d++) { seen.clear(); if (search(d, level.mirrors, level.prisms)) return d; }
      return -1;
    }
    for (let l = 0; l < 8; l++) ok(fewest(LEVELS[l]) === LEVELS[l].par, `level ${l + 1}: ${LEVELS[l].par} is the fewest possible pieces`);
    ok(starsFor(3, { par: 3 }) === 3 && starsFor(4, { par: 3 }) === 2 && starsFor(5, { par: 3 }) === 1, 'stars depend on pieces used');

    // ---------- Controls ----------
    startLevel(1);
    const empty = S.board.cells.findIndex((c) => !c);
    S.cursor = empty;
    press(' '); ok(S.pieces[empty].face === '/' && S.showCursor, 'Space places a mirror');
    press('Enter'); ok(S.pieces[empty].face === '\\', 'Enter turns it');
    press(' '); ok(!S.pieces[empty], 'a third press takes it back');
    press(' '); press('z'); ok(!S.pieces[empty], 'Z undoes');
    press(' '); press('x'); ok(!S.pieces[empty], 'X removes');
    const at = S.cursor; press('ArrowRight'); press('a'); ok(S.cursor === at, 'arrows and WASD move the cursor');
    press('q'); ok(S.tool === 'prism', 'Q switches the tool'); press(' '); ok(used() === 0, 'no prisms can be placed without stock');
    press('1'); press(' '); press('c'); ok(used() === 0, 'C clears the room'); press('z'); ok(used() === 1, 'and Z brings it back');
    press('r'); ok(used() === 0, 'R restarts');
    onPointer('down', 100, 640); ok(S.tool === 'mirror', 'the Mirror button works');
    const q = cellPosition(empty); onPointer('down', q.x, q.y); onPointer('down', 420, 640); ok(used() === 0, 'the Undo button works');
    onPointer('down', q.x, q.y);
    const box = canvas.getBoundingClientRect();
    canvas.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: box.left + q.x / W * box.width, clientY: box.top + q.y / H * box.height }));
    ok(used() === 0, 'right click takes a piece back');
    const taken = S.board.cells.findIndex((c) => c);
    ok(!cycle(taken) && used() === 0, 'nothing can be put on a lamp, stone or crystal');
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
