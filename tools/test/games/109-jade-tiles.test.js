// Tests for 109 · Jade Tiles (run with: npm test -- 109-jade-tiles)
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
    const row = [{ x: 0, y: 0, z: 0 }, { x: 2, y: 0, z: 0 }, { x: 4, y: 0, z: 0 }, { x: 2, y: 0, z: 1 }];
    const on = [true, true, true, true];
    ok(!isFree(row, on, 1) && isFree(row, on, 3), 'a covered tile is held, the top one is free');
    ok(!isFree(row, [true, true, true, false], 1) && isFree(row, on, 0) && isFree(row, [false, true, true, false], 1), 'a tile needs an open left or right side');
    ok(pairOrder([{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }], [true, true], makeRandom(1)) === null, 'two tiles on top of each other can never be paired');
    ok(ART.length === 24, '24 pictures');
    for (let l = 0; l < 10; l++) {
      const d = makeDeal(LEVELS[l]);
      const clash = d.places.some((a, i) => d.places.some((b, j) => j > i && a.z === b.z && Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2));
      const held = d.places.every(a => a.z === 0 || d.places.some(b => b.z === a.z - 1 && Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2));
      ok(d.places.length % 2 === 0 && !clash && held && LEVELS[l].kinds <= ART.length, `level ${l + 1}: ${d.places.length} tiles, well stacked`);
      startLevel(l);
      for (const [a, b] of S.solution) { select(a); select(b); }
      ok(game.state === 'ending' && game.result.stars === 3, `level ${l + 1} can be cleared with 3 stars`);
    }
    ok(starsFor(1, 0, 1, LEVELS[0]) === 1 && starsFor(0, 1, 1, LEVELS[0]) === 2 && starsFor(0, 0, 999, LEVELS[0]) === 2 && starsFor(0, 0, 1, LEVELS[0]) === 3, 'stars: no mix, then no hint and quick');

    // ---------- Mixing ----------
    let good = true;
    for (let l = 0; l < 10; l++) {
      startLevel(l); random = makeRandom(l);
      for (const [a, b] of S.solution.slice(0, 5)) { select(a); select(b); }
      const before = S.faces.filter((f, i) => S.alive[i]).sort().join();
      const result = mixFaces(S.places, S.faces, S.alive, random);
      if (!result || result.faces.filter((f, i) => S.alive[i]).sort().join() !== before) { good = false; continue; }
      S.faces = result.faces;
      for (const [a, b] of result.order) { select(a); select(b); }
      if (game.state !== 'ending') good = false;
    }
    ok(good, 'after mixing, every level keeps the same pictures and can still be cleared');

    // ---------- Playing ----------
    startLevel(1);
    const [a, b] = S.solution[0];
    const tap = (i) => { const box = tileBox(i); onPointer('down', box.x + box.w / 2, box.y + box.h / 2); };
    tap(a); ok(S.picked === a, 'tapping picks a tile');
    tap(a); ok(S.picked === -1, 'tapping it again puts it down');
    tap(a); tap(b); ok(!S.alive[a] && !S.alive[b] && S.left === S.places.length - 2, 'tapping its twin takes both');
    press('u'); ok(S.alive[a] && S.alive[b] && S.left === S.places.length, 'U puts them back');
    const held = S.places.findIndex((p, i) => !isFree(S.places, S.alive, i));
    ok(!select(held) && S.picked === -1, 'a held tile cannot be picked');
    press('ArrowRight'); const first = S.cursor; press('ArrowRight'); ok(first >= 0 && S.cursor !== first && isFree(S.places, S.alive, S.cursor), 'arrows move between free tiles');
    press(' '); ok(S.picked === S.cursor, 'Space picks the tile');
    press('h'); ok(S.hint.length === 2 && S.faces[S.hint[0]] === S.faces[S.hint[1]] && S.hints === 1, 'H shows a matching pair');
    press('x'); ok(S.mixed === 1 && S.mixes === LEVELS[1].mixes - 1, 'X mixes the tiles');
    const t = S.time; updateGame(1); ok(S.time === t + 1, 'the clock runs');
    startLevel(0); S.faces = S.faces.map((f, i) => i); S.mixes = 0; checkBoard();
    ok(S.stuck && buttons().some(x => x.id === 'giveup'), 'no pairs left is noticed');
    press('g'); ok(game.state === 'ending' && !game.result.won, 'giving up loses the level');
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
