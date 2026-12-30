// Tests for 113 · Mosaic Clues (run with: npm test -- 113-mosaic-clues)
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

    // ---------- Clue logic ----------
    ok(runs([1, 1, 0, 1, -1, 1]).join() === '2,1,1', 'runs of tiles are counted');
    ok(solveLine([4], [-1, -1, -1, -1, -1]).join() === '-1,1,1,1,-1', 'a long run covers the middle');
    ok(solveLine([], [-1, -1]).join() === '0,0' && solveLine([3], [-1, 0, -1]) === null, 'empty and impossible lines');
    ok(!solveByLogic([[1], [1]], [[1], [1]]).complete, 'a puzzle with two answers is not called solved');
    let bad = '';
    LEVELS.forEach((l, i) => {
      const sol = solutionOf(l.art);
      const res = solveByLogic(rowCluesOf(sol), colCluesOf(sol));
      if (!res.complete || JSON.stringify(res.grid) !== JSON.stringify(sol)) bad += ' ' + (i + 1);
      if (l.art.some(row => row.length !== l.art[0].length || [...row].some(ch => ch !== '.' && !GLAZE[ch]))) bad += ' art' + (i + 1);
    });
    ok(!bad, 'every picture has exactly one answer, found by logic alone' + bad);
    ok(starsFor(50, LEVELS[0], 0) === 3 && starsFor(50, LEVELS[0], 1) === 2 && starsFor(100, LEVELS[0], 0) === 2 && starsFor(100, LEVELS[0], 3) === 1 && starsFor(999, LEVELS[0], 0) === 1, 'stars depend on time and helps');

    // ---------- Controls ----------
    const at = (x, y) => [S.x + (x + 0.5) * S.size, S.y + (y + 0.5) * S.size];
    const tap = (x, y, button = 0) => { onPointer('down', ...at(x, y), 'mouse', button); onPointer('up', ...at(x, y), 'mouse', button); };
    startLevel(0); tap(1, 0); ok(S.grid[0][1] === 1, 'a click lays a tile');
    tap(1, 0); ok(S.grid[0][1] === -1, 'clicking again lifts it');
    tap(0, 0, 2); ok(S.grid[0][0] === 0, 'right click marks a bare cell');
    onPointer('down', ...at(0, 1), 'touch', 0); for (let x = 0; x < 3; x++) onPointer('move', ...at(x, 1), 'touch', 0); onPointer('up', ...at(2, 1), 'touch', 0);
    ok(S.grid[1].join() === '1,1,1,-1,-1', 'dragging lays a row of tiles');
    press('z'); ok(S.grid[1].join() === '-1,-1,-1,-1,-1' && S.grid[0][0] === 0, 'Z undoes a whole stroke');
    press('f'); tap(3, 3); ok(S.marking && S.grid[3][3] === 0, 'mark mode lays crosses'); press('f');
    startLevel(0); press('ArrowRight'); press('ArrowRight'); press(' '); press('ArrowDown'); press('x');
    ok(S.grid[0][1] === 1 && S.grid[1][1] === 0, 'arrows, Space and X play from the keyboard');
    startLevel(0); tap(0, 0); press('c'); ok(S.helps === 1 && S.wrong.length === 1, 'Check points out a wrong tile');
    press('h'); ok(S.helps === 2 && S.grid.flat().filter((v, i) => v === S.sol.flat()[i]).length === 1, 'Hint sets one correct cell');
    onPointer('down', 80, 668, 'touch', 0); ok(S.marking, 'the Mode button works'); toggleMode();
    press('r'); ok(S.helps === 0 && S.grid.flat().every(v => v === -1), 'R clears the board');
    for (let l = 0; l < LEVELS.length; l++) {
      startLevel(l);
      const fits = S.x - 8 >= 0 && S.x + S.cols * S.size <= 640 && S.y + S.rows * S.size <= 626 && S.size >= 30;
      if (!fits) bad += ' ' + (l + 1);
    }
    ok(!bad, 'every board and its numbers fit the screen' + bad);
    startExtra(); ok(game.extra && solveByLogic(S.rowClues, S.colClues).complete, 'the kiln surprise has one answer');

    // ---------- Every level can be won ----------
    for (let l = 0; l < LEVELS.length; l++) {
      progress = { unlocked: 10, levels: {}, extraBest: 0 };
      startLevel(l);
      S.sol.forEach((row, y) => row.forEach((v, x) => { if (v && !S.solved) tap(x, y); }));
      drawFrame(1);
      ok(game.result && game.result.won && game.result.stars === 3, `level ${l + 1} is solved for 3 stars`);
    }
    // Hints alone also finish a picture
    startLevel(1); for (let i = 0; i < 40 && !S.solved; i++) press('h');
    ok(S.solved && game.result.stars === 1, 'hints lead to the finished picture');
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
