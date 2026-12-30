// Tests for 67 · Thirsty Garden (run with: npm test -- 67-thirsty-garden)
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


    // ---------- The ground ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    ok(LEVELS.every((l) => l.map.length === ROWS && l.map.every((r) => r.length === COLS && /^[.:#wp*dhsIO]+$/.test(r))), 'every map is 16 × 22 known letters');
    ok(LEVELS.every((l) => [...l.map.join('')].filter((t) => t === '*').length === 3), 'three seeds on every level');
    ok(LEVELS.every((l) => { const m = l.map.join(''); return m.split('w').length * 9 - 9 > (m.split('p').length - 1) * l.need + 15; }), 'every pond holds more than the flowers need');
    startLevel(1); const rock = LEVELS[1].map.findIndex((r) => r.startsWith('#'));
    ok(!dig(0, rock) && dig(0, 5) && !dig(0, 5) && S.dug === 1, 'soil can be dug once, rock not at all');
    startLevel(0); const all = inGround(); run(3); ok(inGround() === all && drunk() === 0, 'a closed pond stays where it is');
    startLevel(0); dig(7, 5); run(1); let below = 0; for (let y = 15; y < 18; y++) for (let x = 0; x < WC; x++) if (S.water[y * WC + x]) below++; ok(below > 0 && inGround() === all, 'water falls into a new hole, and none is made or lost');
    let high = 0; for (let y = 0; y < 6; y++) for (let x = 0; x < WC; x++) if (S.water[y * WC + x]) high++; ok(high === 0, 'water never climbs above the pond');

    // ---------- Digging by pointer and keyboard ----------
    const mid = (c, r) => [c * BLOCK + 15, TOP + r * BLOCK + 15];
    startLevel(0); onPointer('move', ...mid(2, 8)); ok(S.dug === 0, 'hovering does not dig');
    onPointer('down', ...mid(2, 8)); onPointer('move', ...mid(6, 11)); onPointer('up', ...mid(6, 11));
    ok(S.dug === 8 && blockAt(6, 11) === ':', 'a fast drag leaves no gaps (' + S.dug + ' blocks)');
    startLevel(0); const c0 = { ...S.cursor }; press('ArrowDown'); ok(S.cursor.row === c0.row + 1 && S.dug === 0, 'arrows move the trowel');
    keys.down = false; press(' '); ok(S.dug === 1, 'Space digs'); press('ArrowRight'); ok(S.dug === 2, 'holding Space and steering digs on');
    keys.fire = false; run(0.6); ok(S.cursor.col > c0.col + 2 && S.dug === 2, 'a held arrow keeps moving'); releaseControls();

    // ---------- Seeds, drains, hot stones, salt and the pipe ----------
    const drop = (l, col, row, value = 1) => { startLevel(l); S.water.fill(0); const k = (row * 3 + 2) * WC + col * 3 + 1; S.water[k] = value; S.dir[k] = 1; return k; };
    drop(0, 7, 7); S.ground[7 * COLS + 7] = ':'; flowStep(); ok(S.seeds[0].awake, 'water wakes a seed');
    drop(4, 7, 12); S.ground[12 * COLS + 7] = ':'; flowStep(); ok(inGround() === 0 && S.lost === 1, 'a drain swallows water');
    drop(6, 7, 8); S.ground[8 * COLS + 7] = ':'; for (let i = 0; i < 90; i++) flowStep(); ok(inGround() === 0, 'hot stones boil water away');
    drop(7, 4, 9); S.ground[9 * COLS + 4] = ':'; flowStep(); ok(S.water.includes(2), 'salt spoils water');
    drop(8, 12, 8); flowStep(); ok(S.water.some((v, k) => v && Math.floor(k / WC / 3) === 14 && Math.floor((k % WC) / 3) === 3), 'the pipe carries water under the stone');
    startLevel(0); drink(S.pots[0], 2); updateGame(STEP); ok(game.result && !game.result.won, 'salty water loses the level');
    startLevel(0); S.water.fill(0); run(1); ok(game.result && !game.result.won, 'no water left loses the level');
    ok(starsFor(3, 10, 12) === 3 && starsFor(2, 10, 12) === 2 && starsFor(3, 13, 12) === 2 && starsFor(0, 99, 12) === 1, 'stars: flowers, seeds, digging');

    // ---------- A robot gardener digs every level ----------
    // Each path is a list of corners [column, row]
    const PLANS = [
      [[[7,5],[7,19]],[[7,11],[8,11]],[[7,18],[8,18]]],
      [[[4,5],[4,7],[12,7],[12,15],[4,15],[4,19]],[[3,18],[4,18]]],
      [[[7,6],[7,9],[3,9],[3,19]],[[7,9],[12,9],[12,19]],[[2,18],[3,18]],[[12,18],[13,18]]],
      [[[2,5],[2,6],[13,6],[13,9],[13,11],[2,11],[2,14],[2,16],[11,16],[11,18],[12,18],[12,19]],[[12,18],[13,18]]],
      [[[7,5],[7,9],[2,9],[2,10],[3,10],[3,12],[2,12],[2,19]],[[2,16],[3,16]],[[2,18],[3,18]]],
      [[[2,4],[2,12],[7,12],[7,19]],[[13,4],[13,12],[8,12],[8,18]]],
      [[[8,5],[8,7],[13,7],[13,12],[4,12],[4,18],[13,18],[13,19]],[[13,18],[14,18]]],
      [[[3,5],[3,6],[10,6],[10,10],[11,10],[11,12],[7,12],[7,17],[5,17],[12,17],[12,19]],[[12,18],[13,18]]],
      [[[3,5],[3,7],[12,7],[12,8]],[[3,15],[3,16],[9,16],[9,17],[12,17],[12,19]],[[12,18],[13,18]]],
      [[[3,5],[3,11],[2,11],[2,19]],[[12,5],[12,11],[13,11],[13,19]],[[3,7],[4,7]],[[3,11],[8,11]],[[1,18],[2,18]],[[13,18],[14,18]]],
    ];
    for (let l = 0; l < 10; l++) {
      random = makeRandom(l + 1); startLevel(l); run(3);
      ok(game.state === 'playing' && drunk() === 0, `level ${l + 1} is not won without digging`);
      for (const path of PLANS[l]) for (let i = 1; i < path.length; i++) digLine({ col: path[i - 1][0], row: path[i - 1][1] }, { col: path[i][0], row: path[i][1] });
      const dug = S.dug; run(90);
      const r = game.result;
      ok(r && r.won && r.stars === 3, `level ${l + 1}: robot ${r ? r.stars : 0} stars, ${dug} blocks (par ${LEVELS[l].par}), ${Math.round(S.time)} s`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
