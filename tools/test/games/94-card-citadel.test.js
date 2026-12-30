// Tests for 94 · Card Citadel (run with: npm test -- 94-card-citadel)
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
    ok(!EXTRA && !$('extra-btn'), 'no extra mode button');
    game.silent = true;   // no sounds or particles while the robots play

    // ---------- Cards ----------
    startLevel(8);
    ok(S.sides[0].hand.length === 4 && S.sides[0].hand.length + S.sides[0].queue.length === 9 && new Set([...S.sides[0].hand, ...S.sides[0].queue]).size === 9, 'a hand of four and the other cards waiting');
    const hold = (id) => { const d = S.sides[0]; const all = [...d.hand, ...d.queue].filter((c) => c !== id); d.hand = [id, ...all.slice(0, 3)]; d.queue = all.slice(3); d.spark = 10; };
    hold('acorn'); const next = S.sides[0].queue[0];
    ok(playCard(0, 0, 1, 450) && S.sides[0].spark === 7 && S.units.length === 1 && S.units[0].lane === 1, 'a card costs spark and sends a soldier up its lane');
    ok(S.sides[0].hand[0] === next && S.sides[0].queue[S.sides[0].queue.length - 1] === 'acorn', 'the played card goes to the back of the queue');
    hold('ox'); S.sides[0].spark = 4; ok(!playCard(0, 0, 0, 450) && S.sides[0].spark === 4, 'too little spark: nothing happens');
    S.units = []; hold('burr'); playCard(0, 0, 0, 100); ok(S.units.length === 3 && S.units.every((u) => u.y > RIVER), 'soldiers can only be placed on your own half');
    startLevel(8); hold('hail'); S.sides[1].spark = 10; const foe = () => { S.units.push({ side: 1, lane: 0, x: 160, y: 200, r: 10, hp: 100, max: 500 }); return S.units[S.units.length - 1]; };
    let f = foe(); playCard(0, 0, 0, 200); ok(f.hp === 0, 'Hailfall hurts the rival');
    hold('rain'); S.units = [{ side: 0, lane: 0, x: 160, y: 400, r: 10, hp: 100, max: 500 }]; playCard(0, 0, 0, 400); ok(S.units[0].hp === 330, 'Warm Rain heals your soldiers');

    // ---------- Battle ----------
    startLevel(0); S.sides[1].think = 1e9; hold('ox'); playCard(0, 0, 0, 450);
    const y0 = S.units[0].y; for (let i = 0; i < 240; i++) updateGame(STEP);
    ok(S.units[0].y < y0 - 40, 'soldiers march towards the rival');
    towerOf(1, 0).hp = 0; S.units[0].y = 140; S.units[0].x = 160; ok(targetOf(S.units[0]) === keepOf(1), 'after a gate tower falls the keep is next');
    keepOf(1).hp = 1; hurt(keepOf(1), 5); updateGame(STEP); ok(game.state === 'ending' && game.result.stars === 3, 'toppling the keep wins with 3 stars');
    ok(starsFor(1, 0, false) === 0 && starsFor(0, 1, true) === 1 && starsFor(0, 0, false) === 2 && starsFor(0, 0, true) === 3, 'star rules');
    startLevel(0); S.time = STEP / 2; towerOf(1, 1).hp = 0; updateGame(STEP); ok(game.result.won && game.result.stars === 2, 'at time-up more towers wins');
    startLevel(0); S.time = STEP / 2; updateGame(STEP); ok(!game.result.won, 'an even battle is a draw, not a win');
    startLevel(0); keepOf(0).hp = 0; updateGame(STEP); ok(!game.result.won, 'losing your keep loses');

    // ---------- Controls ----------
    startLevel(0); S.sides[0].spark = 10; press('2'); ok(S.sel === 1, 'number keys choose a card');
    press('ArrowRight'); press(' '); ok(S.units.some((u) => u.side === 0 && u.lane === 1) && S.lane === 1, 'arrows choose a lane and Space plays');
    S.units = []; S.sides[0].spark = 10; press('q'); ok(S.units.every((u) => u.lane === 0) && S.units.length > 0, 'Q plays in the left lane');
    startLevel(0); S.sides[0].spark = 10; const r = cardRect(2); onPointer('down', r.x + 40, r.y + 40); onPointer('move', 440, 500); onPointer('up', 440, 500);
    ok(S.sel === 2 && S.units.length > 0 && S.units[0].lane === 1, 'a card can be dragged to a lane');
    startLevel(0); S.sides[0].spark = 10; onPointer('down', 160, 420); ok(S.units.length > 0 && S.units[0].lane === 0, 'tapping the field plays the chosen card');

    // ---------- A robot plays every level with the same spark as a player ----------
    for (let l = 0; l < 10; l++) {
      let wins = 0, top = 0, games = 0;
      for (let g = 0; g < 8 && !wins; g++) {
        random = makeRandom(100 * l + g + 1); startLevel(l); games++;
        let wait = 0;
        while (game.state === 'playing') { wait -= STEP; if (wait <= 0) { wait = 0.5; think(0, 0); } updateGame(STEP); }
        if (game.result.won) wins++; top = Math.max(top, game.result.stars);
      }
      ok(wins > 0, `level ${l + 1} can be won (game ${games}, ${top}★)`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
