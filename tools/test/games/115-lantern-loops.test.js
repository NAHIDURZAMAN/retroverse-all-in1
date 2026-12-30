// Tests for 115 · Lantern Loops (run with: npm test -- 115-lantern-loops)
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
    game.silent = true;

    // ---------- Rules ----------
    const tiny = parseSquare({ clues: ['2.', '..'], inside: ['11', '00'] });
    ok(tiny.count === 12 && tiny.answer.reduce((a, b) => a + b) === 6, 'the answer loop is the edge of the inside squares');
    const lit = list => Array.from({ length: tiny.count }, (_, e) => (list.includes(e) ? 1 : 0));
    const loop = tiny.answer.map((v, e) => (v ? e : -1)).filter(e => e >= 0);
    ok(!isSolved(tiny, lit([])) && !isSolved(tiny, lit(loop.slice(1))), 'no lanterns or an open path does not win');
    const two = parseSquare({ clues: ['....', '....'], inside: ['1010', '0000'] });
    ok(!isSolved(two, two.answer.slice()), 'two separate loops do not win');
    ok(starsFor(0, 10, LEVELS[0]) === 3 && starsFor(2, 10, LEVELS[0]) === 2 && starsFor(1, 1e4, LEVELS[0]) === 1, 'stars: solved, no hints, in time');

    // ---------- Controls ----------
    startLevel(0); press(' '); ok(S.edges[0] === 1, 'Space lights a lantern'); press(' '); ok(S.edges[0] === 0, 'and takes it down');
    press('x'); ok(S.edges[0] === 2, 'X crosses out'); press('u'); ok(S.edges[0] === 0, 'U undoes');
    press('ArrowLeft'); press('ArrowDown'); press('Enter'); ok(S.edges[S.square.flat] === 1, 'arrow keys reach upright edges too');
    press('ArrowRight'); press('Enter'); ok(S.edges.filter(v => v === 1).length === 1, 'nothing happens in the middle of a square');
    press('h'); ok(S.hints === 1 && S.locked.size === 1, 'H gives a hint');
    press('r'); ok(S.hints === 0 && S.edges.every(v => !v), 'R restarts');
    const m0 = edgePosition(0);
    onPointer('down', m0.x, m0.y + 4, 'mouse', 0); ok(S.edges[0] === 1, 'a click lights the nearest edge');
    onPointer('down', m0.x, m0.y, 'mouse', 2); ok(S.edges[0] === 2, 'a right click crosses out');
    onPointer('down', m0.x, m0.y, 'touch', 0); onPointer('up', m0.x, m0.y, 'touch', 0); ok(S.edges[0] === 1, 'a tap lights');
    onPointer('down', m0.x, m0.y, 'touch', 0); for (let i = 0; i < 60; i++) updateGame(STEP); onPointer('up', m0.x, m0.y, 'touch', 0); ok(S.edges[0] === 2, 'a long press crosses out');
    const mid = b => [b.x + b.w / 2, b.y + b.h / 2];
    onPointer('down', ...mid(TOOLS[0]), 'mouse', 0); onPointer('down', m0.x, m0.y, 'mouse', 0); ok(S.crossing && S.edges[0] === 0, 'the mode button switches taps to crossing');
    onPointer('down', ...mid(TOOLS[1]), 'mouse', 0); ok(S.edges[0] === 2, 'Undo button');
    onPointer('down', ...mid(TOOLS[2]), 'mouse', 0); ok(S.hints === 1, 'Hint button');
    startLevel(0); const box = canvas.getBoundingClientRect(), p0 = edgePosition(0);
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse', button: 0, clientX: box.left + p0.x / W * box.width, clientY: box.top + p0.y / H * box.height }));
    ok(S.edges[0] === 1, 'clicking the canvas works');
    ok(canvas.getBoundingClientRect().bottom <= innerHeight + 1, 'the board fits the window');
    startLevel(0); S.edges = S.square.answer.map(v => (v ? 0 : 1)); hint(); ok(S.edges.filter((v, e) => v === 1 && !S.square.answer[e]).length === S.square.answer.filter(v => !v).length - 1, 'a hint first removes a wrong lantern');

    // ---------- Every square: one answer only, and it can be played ----------
    // An independent exact counter: sweep post by post, remembering only how the
    // open ends on the frontier are joined (no guessing, so nothing is missed)
    function count(level) {
      const w = level.clues[0].length, h = level.clues.length;
      const clue = (x, y) => (level.clues[y][x] === '.' ? -1 : Number(level.clues[y][x]));
      const start = { plug: new Array(w + 1).fill(0), left: 0, cnt: new Array(w).fill(0), done: false };
      let states = new Map([['', { s: start, n: 1 }]]);
      for (let y = 0; y <= h; y++) {
        for (let x = 0; x <= w; x++) {
          const next = new Map();
          for (const { s, n } of states.values()) {
            for (const r of x < w ? [0, 1] : [0]) {
              for (const d of y < h ? [0, 1] : [0]) {
                const up = s.plug[x], lf = s.left, degree = (up ? 1 : 0) + (lf ? 1 : 0) + r + d;
                if (degree !== 0 && degree !== 2) continue;
                if (s.done && (r || d)) continue;
                const t = { plug: s.plug.slice(), left: 0, cnt: s.cnt.slice(), done: s.done };
                t.plug[x] = 0;
                if (up && lf) {
                  if (up === lf) {                      // the loop closes: nothing else may be open
                    if (t.plug.some(Boolean)) continue;
                    t.done = true;
                  } else for (let i = 0; i <= w; i++) if (t.plug[i] === up) t.plug[i] = lf;
                } else {
                  let label = up || lf;
                  if (!label && r) label = 100 + x;     // a new piece of the path
                  if (r) t.left = label;
                  if (d) t.plug[x] = label;
                }
                if (x < w) {
                  if (y > 0 && clue(x, y - 1) >= 0 && t.cnt[x] + r !== clue(x, y - 1)) continue;
                  t.cnt[x] = y < h && clue(x, y) >= 0 ? r : 0;
                }
                if (y < h) {
                  if (x < w && clue(x, y) >= 0) t.cnt[x] += d;
                  if (x > 0 && clue(x - 1, y) >= 0) t.cnt[x - 1] += d;
                }
                const names = new Map();                // number the pieces in a standard way
                const name = v => { if (!v) return 0; if (!names.has(v)) names.set(v, names.size + 1); return names.get(v); };
                t.plug = t.plug.map(name); t.left = name(t.left);
                const key = t.plug.join('') + ':' + t.left + ':' + t.cnt.join('') + t.done;
                const old = next.get(key);
                if (old) old.n = Math.min(2, old.n + n); else next.set(key, { s: t, n });
              }
            }
          }
          states = next;
        }
      }
      let total = 0;
      for (const { s, n } of states.values()) if (s.done) total += n;
      return Math.min(total, 2);
    }
    ok(count({ clues: ['.'] }) === 1 && count({ clues: ['..', '..'] }) === 2 && count({ clues: ['0'] }) === 0, 'the counter counts loops');
    for (let l = 0; l < LEVELS.length; l++) {
      const sq = parseSquare(LEVELS[l]);
      ok(isSolved(sq, sq.answer.slice()), `level ${l + 1}: the stored answer is one loop that matches the numbers`);
      ok(count(LEVELS[l]) === 1, `level ${l + 1}: exactly one answer`);
      progress = { unlocked: 10, levels: {}, extraBest: 0 };
      startLevel(l);
      sq.answer.forEach((v, e) => { if (v) toggle(e, 1); });
      ok(game.result && game.result.won && game.result.stars === 3, `level ${l + 1} can be won with 3 stars`);
    }
    startLevel(9); let n = 0; while (!S.solved && n++ < 300) hint(); ok(S.solved && game.result.won, 'hints alone finish the finale');
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
