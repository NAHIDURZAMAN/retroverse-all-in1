// Tests for 34 (run with: npm test -- 34-orchard-gems)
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
    const frozen = JSON.stringify(S); await sleep(120);
    ok(JSON.stringify(S) === frozen, 'nothing moves while paused');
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
    ok(JSON.parse(localStorage.getItem('retroverse:' + INFO.id)).version === 1, 'the save uses the collection format');
    localStorage.setItem(STORAGE_KEY, '{"version":1,"unlocked":"x","levels":{"1":{"stars":99}}}'); loadProgress();
    ok(progress.unlocked === 1 && progress.levels[1].stars === 3, 'odd values in a save are repaired');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); updateGame(STEP); drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');
    game.silent = true;   // no sounds or particles while the robots play

    // ---------- Matching ----------
    const empty = () => { startLevel(0); for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) S.cells[r][c].gem = newGem((c + 2 * r) % 5); };
    const set = (list, type, special) => list.forEach(([r, c]) => { S.cells[r][c].gem = newGem(type, special || null); });
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const quiet = () => { for (let i = 0; i < 5000 && game.state === 'playing' && S.phase !== 'idle'; i++) updateGame(STEP); };
    ok(LEVELS.every(l => l.map.length === 8 && l.map.every(r => /^[.#mMk]{8}$/.test(r)) && l.two < l.three), 'level maps are 8 × 8 and the star scores rise');
    for (let l = 0; l < 10; l++) { startLevel(l); if (findRuns().length || !findMoves().length) ok(false, 'level ' + (l + 1) + ' starts clean and playable'); }
    ok(true, 'every level starts without matches and with a move');
    empty(); ok(!findRuns().length, 'the test pattern has no match');
    set([[0, 0], [0, 1], [0, 3]], 5); set([[1, 2]], 5);
    ok(canSwap({ r: 0, c: 2 }, { r: 1, c: 2 }) && !canSwap({ r: 5, c: 5 }, { r: 5, c: 6 }) && !canSwap({ r: 0, c: 0 }, { r: 1, c: 1 }), 'only a neighbour swap that lines up three is allowed');
    empty(); set([[5, 5]], 0); set([[5, 6]], 1); const kinds = [colorAt(5, 5), colorAt(5, 6)]; ok(!trySwap({ r: 5, c: 5 }, { r: 5, c: 6 }), 'a useless swap is refused'); quiet();
    ok(S.moves === LEVELS[0].moves && colorAt(5, 5) === kinds[0] && colorAt(5, 6) === kinds[1], 'and slides back without costing a move');
    const grows = (mine, at) => { empty(); set(mine, 5); return findMatches().map(g => g.special)[at || 0]; };
    ok(grows([[3, 0], [3, 1], [3, 2]]) === null && grows([[3, 0], [3, 1], [3, 2], [3, 3]]) === 'row' && grows([[0, 6], [1, 6], [2, 6], [3, 6]]) === 'col', 'four in a line grows a sickle gem');
    ok(grows([[3, 0], [3, 1], [3, 2], [3, 3], [3, 4]]) === 'star' && grows([[3, 1], [3, 2], [3, 3], [4, 2], [5, 2]]) === 'burst', 'five grows a sun seed, a T shape a blossom');
    empty(); set([[0, 0], [0, 1], [0, 3]], 5); set([[1, 2]], 5); trySwap({ r: 1, c: 2 }, { r: 0, c: 2 }); quiet();
    ok(S.moves === LEVELS[0].moves - 1 && S.score > 0 && S.cells.flat().every(x => x.gem) && !findRuns().length, 'a swap harvests, gems fall and the board fills up again');
    empty(); set([[4, 4]], 0, 'row'); harvest([[4, 4]]); ok([0, 1, 2, 3, 4, 5, 6, 7].every(c => !gemAt(4, c)) && gemAt(3, 0), 'a sickle gem sweeps its row');
    empty(); set([[4, 4]], 0, 'col'); harvest([[4, 4]]); ok([0, 1, 2, 3, 4, 5, 6, 7].every(r => !gemAt(r, 4)), 'or its column');
    empty(); set([[4, 4]], 0, 'burst'); harvest([[4, 4]]); ok(S.cells.flat().filter(x => !x.gem).length === 9, 'a blossom clears nine squares');
    empty(); set([[4, 4]], -1, 'star'); set([[4, 5]], 3); trySwap({ r: 4, c: 4 }, { r: 4, c: 5 }); run(TIME.swap + 0.05);
    ok(!S.cells.flat().some(x => x.gem && x.gem.type === 3), 'a sun seed picks a whole colour');
    empty(); set([[4, 4]], -1, 'star'); set([[4, 5]], -1, 'star'); trySwap({ r: 4, c: 4 }, { r: 4, c: 5 }); run(TIME.swap + 0.05); ok(S.got.reduce((a, b) => a + b) >= 60, 'two sun seeds harvest everything');
    startLevel(3); let n = tasks()[0].left; harvest([[3, 0]]); ok(tasks()[0].left === n - 1, 'a match next to a basket breaks it');
    startLevel(6); n = tasks()[0].left; harvest([[1, 1]]); ok(tasks()[0].left === n - 1 && S.cells[1][1].moss === 1, 'deep moss wears away one layer at a time');
    startLevel(1); harvest([[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7]]); ok(S.got.reduce((a, b) => a + b) === 8, 'harvested gems are counted');
    startLevel(4); harvest([[2, 0], [7, 2]]); collapse(); ok(S.cells[0][0].hole && !S.cells[0][0].gem && gemAt(2, 0) && gemAt(7, 2), 'gems fall around water');
    startLevel(0); S.moves = 3; S.score = 3100; settle(); ok(game.result.won && game.result.score === 3100 + 3 * MOVE_BONUS, 'spare moves give a bonus');
    startLevel(0); S.moves = 0; settle(); ok(game.result && !game.result.won, 'no moves left: the level is lost');
    ok([0, "two", "three"].every((k, i) => starsFor(k ? LEVELS[0][k] : 0, LEVELS[0]) === i + 1), 'stars follow the score');

    // ---------- Controls ----------
    empty(); set([[3, 0], [3, 1], [3, 3]], 5); set([[4, 2]], 5); S.cursor = { r: 4, c: 2 }; press(' '); ok(S.selected && S.selected.r === 4, 'Space picks a gem'); press('ArrowUp'); ok(S.phase === 'swap' && S.moves === LEVELS[0].moves - 1, 'an arrow swaps it');
    quiet(); press('ArrowLeft'); ok(S.cursor.c === 1 && !S.selected, 'arrows move the frame');
    const click = (r, c) => { onPointer('down', gx(c), gy(r)); onPointer('up', gx(c), gy(r)); };
    empty(); set([[3, 0], [3, 1], [3, 3]], 5); set([[4, 2]], 5); click(4, 2); ok(S.selected.r === 4, 'a click picks a gem'); click(4, 2); ok(!S.selected, 'a second click lets it go'); click(4, 2); click(3, 2); ok(S.moves === LEVELS[0].moves - 1, 'clicking two neighbours swaps them');
    empty(); set([[3, 0], [3, 1], [3, 3]], 5); set([[4, 2]], 5); onPointer('down', gx(2), gy(4)); onPointer('move', gx(2) + 2, gy(4) - 40); ok(S.moves === LEVELS[0].moves - 1, 'a swipe swaps');
    empty(); set([[3, 0], [3, 1], [3, 3]], 5); set([[4, 2]], 5); press('h'); ok(S.hint && S.hint.length === 2, 'H shows a hint'); S.hint = null; run(6.2); ok(S.hint, 'a hint also appears after a while');
    startLevel(0); S.cells.flat().forEach((x, i) => { x.gem = newGem((Math.floor(i / 8) % 2) * 2 + (i % 2)); }); ok(!findMoves().length, 'a stuck board'); shuffle(); ok(findMoves().length && !findRuns().length, 'is mixed again for free');

    // ---------- Robot: always takes the hint. Every level must be winnable, and three stars possible ----------
    TIME.swap = TIME.clear = TIME.fall = STEP;
    function play(l, seed) {
      random = makeRandom(seed); startLevel(l); let guard = 0;
      while (game.state === 'playing' && guard++ < 200) { const m = bestMove(); trySwap(m[0], m[1]); let i = 0; while (game.state === 'playing' && S.phase !== 'idle' && i++ < 20000) updateGame(STEP); }
      return { stars: game.result ? game.result.stars : 0, score: S.score, left: S.moves };
    }
    for (let l = 0; l < 10; l++) {
      const r = Array.from({ length: 12 }, (_, s) => play(l, s + 1));
      const wins = r.filter(a => a.stars > 0).length;
      ok(wins >= 6 && r.some(a => a.stars === 3), `level ${l + 1}: robot won ${wins}/12, stars ${r.map(a => a.stars).join(' ')}, scores ${r.map(a => a.score).sort((a, b) => a - b).join(' ')}, spare ${r.map(a => a.left).join(" ")} med ${r.map(a => a.score).sort((a, b) => a - b)[6]} p75 ${r.map(a => a.score).sort((a, b) => a - b)[9]}`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
