// Tests for 81 · Museum Shadows (run with: npm test -- 81-museum-shadows)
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

    // ---------- Walking and picking up ----------
    const free = () => { for (const k in keys) keys[k] = false; };
    const run = (s) => { for (let i = 0; i < Math.round(s * 120) && game.state === 'playing'; i++) updateGame(STEP); };
    const put = (tx, ty) => { S.p.x = centre(tx); S.p.y = centre(ty); };
    ok(LEVELS.every(l => l.map.length === 18 && l.map.every(r => r.length === 15) && l.map.join('').split('S').length === 2 && l.map.join('').split('X').length === 2 && l.map.join('').includes('T')), 'every map is 15 × 18 with a start, a way out and a treasure');
    startLevel(0); S.guards = []; let x0 = S.p.x; keys.right = true; run(0.5); free(); ok(Math.abs(S.p.x - x0 - 60) < 2, 'arrows walk');
    startLevel(0); S.guards = []; put(1, 1); keys.left = true; run(0.5); free(); ok(S.p.x >= 32 + HALF - 0.01, 'walls stop you');
    startLevel(0); S.guards = []; onPointer('down', centre(10), centre(16)); run(1); ok(Math.abs(S.p.x - centre(10)) < 1, 'a tap walks there');
    startLevel(0); S.guards = []; put(7, 1); updateGame(STEP); ok(treasures()[0].taken && hudValues()[0][1] === '1/1', 'the treasure is picked up');
    put(1, 16); updateGame(STEP); ok(game.result && game.result.won && game.result.stars === 2, 'the door lets you out (2 stars without the sketches)');
    startLevel(0); S.guards = []; put(1, 16); updateGame(STEP); ok(game.state === 'playing', 'no leaving without the treasure');

    // ---------- Sight ----------
    const guardAt = (l, x, y, face, px, py) => { startLevel(l); const g = S.guards[0]; S.guards = [g]; S.cams = []; g.x = centre(x); g.y = centre(y); g.face = g.want = face; g.wait = 99; put(px, py); return g; };
    let g = guardAt(0, 2, 8, 0, 5, 8); updateGame(STEP); ok(g.seen && S.alert > 0, 'a guard sees what is in the cone');
    run(2); ok(game.result && !game.result.won, 'and catches you if you stay');
    g = guardAt(0, 5, 8, 0, 2, 8); updateGame(STEP); ok(!g.seen, 'but not behind their back');
    g = guardAt(0, 4, 6, 0, 8, 6); updateGame(STEP); ok(!g.seen, 'walls block the view');
    g = guardAt(1, 1, 4, 0, 3, 4); updateGame(STEP); ok(!g.seen, 'shadows hide you');
    g = guardAt(1, 2, 4, 0, 3, 4); updateGame(STEP); ok(g.seen, 'unless a guard is very close');
    g = guardAt(0, 2, 8, 0, 5, 8); run(0.2); put(1, 1); const a = S.alert; run(0.5); ok(S.alert < a, 'alarm fades when you hide');
    startLevel(4); S.guards = []; put(3, 5); S.time = 0; run(3); ok(S.worst > 0 || S.cams[0].face !== S.cams[0].from, 'cameras sweep');
    ok(starsFor(true, 0) === 3 && starsFor(true, 0.8) === 2 && starsFor(false, 0.8) === 1, 'stars: escape, sketches, never noticed');

    // ---------- Keys, lasers, coins ----------
    startLevel(3); S.guards = []; ok(blocksWalk(10, 7), 'the gold door is locked'); put(1, 1); updateGame(STEP); ok(S.key && !blocksWalk(10, 7), 'the key opens it');
    startLevel(5); S.guards = []; put(1, 6); S.time = 2.5; updateGame(STEP); ok(game.state === 'playing' && !lasersLit(), 'dark beams are safe'); S.time = 4.1; updateGame(STEP); ok(game.result && !game.result.won, 'lit beams are not');
    startLevel(9); S.guards = []; S.cams = []; put(13, 7); updateGame(STEP); ok(S.lasersOff && !lasersLit(), 'the switch turns the lasers off');
    startLevel(2); g = S.guards[0]; S.guards = [g]; put(10, 7); S.p.face = -Math.PI / 2; press(' '); ok(S.coins === 2 && S.coin, 'Space throws a coin');
    free(); put(1, 16); ok(g.mode === 'go' && g.walk.length > 0, 'a guard hears it'); run(4); ok(g.mode === 'listen' || g.mode === 'back', 'goes to look'); run(12); ok(g.mode === 'patrol' && Math.hypot(g.x - centre(7), g.y - centre(5)) < 1, 'and goes back to the post');
    startLevel(0); press(' '); ok(!S.coin && S.coins === 0, 'no coins, no throw');

    // ---------- Recorded missions: each is finished with every sketch, unseen ----------
    // One letter is one tile (U D L R), W waits, C tosses a coin
    const RUNS = [
      'UUUUULLULULUUURUUUUURRRDDDDRRDDRRRDDLDLDDDDDDLLLLLLLLL',
      'UUUUUUUUUUUUUUUDDRRRRRRUUDDRRUURRRRDDDDDDDDDLLLWLLLUUDDDDRRDDDDRRRR',
      'ULLLLUURUUUUCRWCRUULULLUUUUURRRRDDDRRDDRRDLLLDDDDDLCLLDWWDDDLLLL',
      'RRRRRRRRUUWWWWWWWWUUUUWDWWWURRLLLDLLUWWLULLUUUUULUUULDDDDRWWDRDDDWWWWWWWRRRRRURRUUUUUUURRRDDDDDLLLDDDDLUULDDDDDRDDDRRRR',
      'LLULLUUURRUUUUUUULUUUULLLRRRRRRRRRRRRDDDDDLLLLDDDDDDDDDDLLLLLLLL',
      'RRRRUUUUURUUUURUUULRRDLDDLLLUUUUULULLDDRWWWRRUURRRRRRRRRDDDDDDDDLLLLLDDDDDDDRRRR',
      'UULLLUULLUUUUUULRRUUUUULLDDRRRRRRLUWWWWWWWWWDRRUURRRRRDDDLLDDRRDDDDLLLLDLLUUDDDLLLDDLDDLL',
      'LLLLRRRRRRRRRRUULULLLUUUUUUUUUULLUULLLLDDRRRRDDDDRRRRUUUUUURRRRDDDDDDDDDDDDDDD',
      'UUUUURRRRRUUUUULLLUUUUULLDDRRDWRRURRRRDDRRWWWWWWWWWWWWWWWWWWWWUWDLDLDDDDDDDDDRRRRD',
      'LLLLRRRURUWWRUUUULLLLUULLLWUDDDRRRRRRUUULRRLUUUURRUURRRRDLLLLWWWWWWDLWWLWWLLUULLLLDRRRRWWWWWDRWLDDWWWWWWRLWWWWWWWWWRRWWRRWWWWWWWWWLLDDDDDDDDDDDLLLLLL',
    ];
    const HOLD = { U: 'up', D: 'down', L: 'left', R: 'right' };
    for (let l = 0; l < 10; l++) {
      startLevel(l); free();
      for (const c of RUNS[l]) {
        if (game.state !== 'playing') break;
        free(); if (HOLD[c]) keys[HOLD[c]] = true; if (c === 'C') throwCoin();
        for (let s = 0; s < 32 && game.state === 'playing'; s++) updateGame(STEP);
      }
      free();
      ok(game.result && game.result.won && game.result.stars === 3, `mission ${l + 1} can be finished with three stars (${S.time.toFixed(1)} s, alarm ${S.worst.toFixed(2)})`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
