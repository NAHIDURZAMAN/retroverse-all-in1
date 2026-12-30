// Tests for 117 · Pipe Works (run with: npm test -- 117-pipe-works)
(async function () {
  try {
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
    loadProgress(); ok(progress.unlocked === 2 && progress.levels[1].best === 123, 'progress is loaded again');
    ok(JSON.parse(localStorage.getItem('retroverse:pipe-works')).version === 1, 'the save uses retroverse:pipe-works, version 1');
    localStorage.setItem(STORAGE_KEY, '{"version":1,"unlocked":"x","levels":{"1":{"stars":99}}}'); loadProgress();
    ok(progress.unlocked === 1 && progress.levels[1].stars === 3, 'odd values in a save are repaired');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); updateGame(STEP); drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');
    game.silent = true;

    // ---------- Rules ----------
    ok(rotate(1) === 2 && rotate(8) === 1 && rotate(3, 2) === 12 && rotate(5, 2) === 5, 'pieces turn clockwise');
    ok(turnsNeeded(1, 8) === 1 && turnsNeeded(1, 4) === 2 && turnsNeeded(5, 10) === 1 && turnsNeeded(5, 5) === 0, 'the fewest turns are counted either way');
    ok(neighbour(3, false, 2, 2) === -1 && neighbour(3, true, 2, 2) === 0 && neighbour(3, true, 1, 1) === 7, 'only wrapping yards join their edges');
    startLevel(3);
    const bolt = [...S.bolts][0];
    ok(!turn(bolt, 1) && S.turns === 0, 'a bolted piece cannot turn');
    const free = S.pipes.findIndex((m, i) => m && !S.bolts.has(i) && rotate(m) !== m);
    const before = S.pipes[free];
    turn(free, 1); ok(S.pipes[free] === rotate(before) && S.turns === 1, 'a turn is counted');
    press('z'); ok(S.pipes[free] === before && S.turns === 0, 'Z takes it back');
    togglePin(free); ok(!turn(free, 1), 'a pinned piece stays put'); togglePin(free);
    ok(starsFor(5, 10, 8, 20) === 3 && starsFor(9, 10, 8, 20) === 2 && starsFor(9, 30, 8, 20) === 1, 'stars depend on turns and time');

    // ---------- Controls ----------
    startLevel(1);
    const at = S.cursor; press('ArrowRight'); ok(S.cursor === at + 1, 'arrows move the cursor');
    let m = S.pipes[S.cursor]; press(' '); ok(S.pipes[S.cursor] === rotate(m), 'Space turns');
    press('x'); ok(S.pipes[S.cursor] === m, 'X turns back');
    press('f'); ok(S.pins.has(S.cursor), 'F pins');
    press('r'); ok(S.turns === 0 && !S.pins.size && S.pipes.join() === S.start.join(), 'R restarts the same yard');
    const box = canvas.getBoundingClientRect();
    const tap = (x, y, button = 0) => canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 3, button, clientX: box.left + x / W * box.width, clientY: box.top + y / H * box.height }));
    const c = cellCentre(0);
    m = S.pipes[0]; tap(c.x, c.y); ok(S.pipes[0] === rotate(m), 'a tap turns a pipe');
    tap(c.x, c.y, 2); ok(S.pipes[0] === m, 'a right-click turns it back');
    tap(100, 630); ok(S.turns === 1, 'the Undo button works');
    tap(400, 630); ok(S.tool === 'left', 'the Tool button changes the tool');
    m = S.pipes[0]; tap(c.x, c.y); ok(S.pipes[0] === rotate(m, 3), 'the other-way tool works by touch');
    tap(400, 630); tap(c.x, c.y); ok(S.pins.has(0), 'the pin tool works by touch');

    // ---------- Every yard is fair and can be won with three stars ----------
    for (let l = 0; l < LEVELS.length; l++) {
      progress = { unlocked: 10, levels: {}, extraBest: 0 };
      startLevel(l);
      const n = S.n, pipes = S.answer.filter(Boolean);
      // The answer is one tree: as many joints as pieces minus one, all matched
      const joints = pipes.reduce((sum, mask) => sum + openings(mask), 0) / 2;
      const scrambled = !isSolved() && pipes.length === n * n - LEVELS[l].rocks && joints === pipes.length - 1;
      const ways = S.pipes.map((mask, cell) => {
        for (let k = 0; k < 4; k++) if (rotate(mask, k) === S.answer[cell]) return k === 3 ? [-1] : Array(k).fill(1);
        return null;
      });
      const center = (cell) => { const p = cellCentre(cell); return [p.x, p.y]; };
      ways.forEach((list, cell) => list.forEach((way) => { if (game.state === 'playing') tap(...center(cell), way > 0 ? 0 : 2); }));
      ok(scrambled && game.result && game.result.won && game.result.stars === 3 && S.turns <= S.par, `level ${l + 1} is watered in ${S.turns} turns (limit ${S.limit}) for 3 stars`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
