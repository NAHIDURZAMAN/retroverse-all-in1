// Tests for 60-jewel-delver · Jewel Delver (run with: npm test -- 60-jewel-delver)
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


    // ---------- The caves ----------
    ok(LEVELS.every(l => l.map.length === ROWS && l.map.every(r => r.length === COLS && /^[#B. o*PEkdz]+$/.test(r))), 'every cave is 12 by 15');
    ok(LEVELS.every(l => { const s = l.map.join(''); const n = ch => s.split(ch).length - 1; return n('P') === 1 && n('E') === 1 && n('*') >= l.need && n('k') >= n('d'); }), 'each has one start, one way out, enough diamonds and a key for each gate');

    // ---------- Rules, on tiny made-up caves ----------
    const cave = (rows, need = 1) => { const map = rows.concat(Array(ROWS).fill('############')).slice(0, ROWS); return makeCave({ map, need }); };
    const run = (c, n, dir) => { for (let i = 0; i < n; i++) stepCave(c, dir); return c; };
    const cell = (c, x, y) => c.grid[at(x, y)];
    let c = cave(['############', '#P.o ......#', '#... ......#']);
    run(c, 1); ok(cell(c, 3, 2) !== 'o' && cell(c, 4, 1) !== '*', 'a boulder on soil stays put');
    c = cave(['############', '#P    o    #', '#..........#']); c.grid[at(6, 2)] = ' '; run(c, 1); ok(cell(c, 6, 2) === 'o', 'a boulder over a hole falls');
    c = cave(['############', '#    o     #', '#    P     #', '#..........#']); run(c, 3); ok(!c.dead && cell(c, 5, 1) === 'o', 'a resting boulder over your head is held up');
    stepCave(c, 'down'); ok(!c.dead, 'stepping down is allowed'); stepCave(c, 'left'); ok(!c.dead, 'so is stepping aside');
    c = cave(['############', '#    o     #', '#          #', '#    P     #', '#..........#']); run(c, 3); ok(c.dead.includes('boulder'), 'a falling boulder hits');
    c = cave(['############', '#     o    #', '#     o    #', '#.BBBBBBBB.#']); c.px = 1; run(c, 3); ok(cell(c, 6, 2) !== 'o' || cell(c, 6, 1) !== 'o', 'a stacked boulder rolls off');
    c = cave(['############', '#Po  ......#', '#..........#']); c.grid[at(2, 2)] = 'B'; c.grid[at(3, 2)] = 'B'; stepCave(c, 'right'); ok(c.px === 2 && cell(c, 3, 1) === 'o', 'you can push a boulder');
    c = cave(['############', '#Poo.......#']); stepCave(c, 'right'); ok(c.px === 1, 'but not two at once');
    c = cave(['############', '#P*.E......#']); stepCave(c, 'right'); ok(c.gems === 1 && c.total === 1, 'walking onto a diamond takes it');
    c = cave(['############', '#PE........#'], 2); stepCave(c, 'right'); ok(!c.out && c.px === 1, 'the way out stays shut without diamonds');
    c = cave(['############', '#Pd........#']); stepCave(c, 'right'); ok(c.px === 1, 'a gate needs a key'); c = cave(['############', '#Pkd.......#']); run(c, 2, 'right'); ok(c.px === 3 && c.keys === 0, 'the key opens it');
    c = cave(['############', '#    o     #', '#          #', '#    z     #', '#BBBBBBBBBB#']); c.beetles[0].dir = 0; c.beetles[0].y = 3; fall(c, []); fall(c, []); fall(c, []); ok(!c.beetles.length && c.grid.includes('*'), 'a falling boulder turns a beetle into a diamond');
    c = cave(['############', '#P   z     #', '############']); run(c, 60); ok(c.dead.includes('beetle'), 'beetles walk and bite');
    ok(starsFor(5, 5, 10, 20) === 3 && starsFor(4, 5, 10, 20) === 2 && starsFor(4, 5, 30, 20) === 1, 'stars: way out, all diamonds, time');

    // ---------- Controls ----------
    startLevel(0); press('ArrowRight'); updateGame(TICK); keys.right = false; ok(S.cave.px === 2, 'a key press is one step');
    startLevel(0); keys.right = true; for (let i = 0; i < 8; i++) updateGame(TICK); keys.right = false; ok(S.cave.px > 4, 'holding keeps walking');
    startLevel(0); onPointer('down', 200, 60); updateGame(TICK); onPointer('up', 200, 60); ok(S.cave.px === 2, 'a tap beside the explorer steps that way');
    startLevel(0); onPointer('down', 60, 60); onPointer('move', 60, 120); updateGame(TICK); onPointer('up', 60, 120); ok(S.cave.py === 2, 'a swipe steers');
    startLevel(1); S.cave.dead = 'x'; updateGame(TICK); ok(game.result && !game.result.won, 'being hit loses the level');

    // ---------- Recorded routes: every cave can be finished with all three stars ----------
    const ROUTES = [
      'ddrrrdrrrdrdddddddlllluuuulrrrddrdrdrrd',
      'drdrdddldddrrrrrrldddllllluuruuuruurrrluuudrrdddddrddrddd',
      'rrrrrrrdldlllldrrdddlddlrurrrrrruuddldddddllluulllllrrrrrrddrrr',
      'drdrrrrrudldddlldlrdddlldddrrrrruruuuurudrddddd',
      'rdrrrrrlddllldlrdrrrrrruudldllldddlldldrdrrrrrrluurdddr',
      'drrrrrrdrrddllldddrdrlllllrrddddlulrrrrruuuu.u.uu.uuuddludrrr',
      'ldldddldrddddldrrrrrurrluuuuruluuuddldddddddddrrllllllrrrrrrr',
      'drrrrrurrrrdddddldllllllulluuddrrrrrrdrrdddlldlldllrdrrrrrluuluullllllrrrrrrrruullulldrrrrdddlldlldldlll',
      'rdrrdrrurrrddrddllldllluldlldddrrrrlddldr.rrurrrruruuulllllluuddllldduulddrdddrrrdur.lrurrdr.lllldurrrrdr',
      'rdrrrrrurldldldddlrllluulrrddrrdddllrrrrdrdlddrurllllldlulruruuuruurrurrrulldldllddldddrdd',
    ];
    const NAMES = { u: 'up', d: 'down', l: 'left', r: 'right', '.': '' };
    ROUTES.forEach((route, l) => {
      startLevel(l);
      for (const ch of route) { if (game.state !== 'playing') break; S.want = NAMES[ch]; updateGame(TICK); }
      ok(game.result && game.result.stars === 3, `level ${l + 1}: ${route.length} steps give ${game.result ? game.result.stars : 0} stars (${S.cave.gems} of ${S.cave.total} diamonds, ${Math.round(S.time)} s, par ${LEVELS[l].par})`);
    });
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
