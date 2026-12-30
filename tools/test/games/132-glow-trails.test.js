// Tests for 132 · Glow Trails (run with: npm test -- 132-glow-trails)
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

    // ---------- The arena ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const go = (i) => { startLevel(i); S.phase = 'run'; S.message = ''; S.sparkWait = 1e9; };
    startLevel(0); const at = S.cycles[0].y; run(1); ok(S.cycles[0].y === at, 'riders wait for the countdown'); run(1); ok(S.cycles[0].y < at && S.grid[at * S.n + S.cycles[0].x] === 1, 'then they ride and leave a trail');
    go(0); steer(0, 2); ok(!S.cycles[0].queue.length, 'turning straight back is ignored'); steer(0, 3); steer(0, 2); ok(S.cycles[0].queue.join() === '3,2', 'two quick turns are remembered');
    go(0); const c = S.cycles[0]; S.cycles[1].x = 1; S.cycles[1].y = 1; S.cycles[1].path = [[1, 1]]; c.y = 0; run(0.4); ok(!c.alive && S.lost === 1 && S.message === 'You crashed', 'riding into the wall loses the round'); run(2); ok(S.round === 2 && S.cycles[0].alive, 'and a new round begins');
    go(0); S.cycles[1].alive = true; S.grid[(S.cycles[1].y + 1) * S.n + S.cycles[1].x] = -1; S.grid[S.cycles[1].y * S.n + S.cycles[1].x - 1] = -1; S.grid[S.cycles[1].y * S.n + S.cycles[1].x + 1] = -1; run(0.4); ok(S.won === 1, 'a boxed-in rival gives you the round');
    go(0); const a = S.cycles[0], b = S.cycles[1]; a.x = 10; a.y = 10; a.dir = 1; b.x = 12; b.y = 10; b.dir = 3; a.human = b.human = true; moveRiders([a, b]); ok(!a.alive && !b.alive && S.won === 0 && S.lost === 0, 'a head-on crash is a draw');
    go(0); boost(0); const y0 = S.cycles[0].y, ry = S.cycles[1].path.length; run(0.5); ok(y0 - S.cycles[0].y >= 6 && S.cycles[1].path.length - ry <= 4 && S.cycles[0].charge < 0.75, 'boost rides twice as fast and uses charge');
    go(0); S.spark = { x: S.cycles[0].x, y: S.cycles[0].y - 1 }; run(0.2); ok(S.sparks === 1 && !S.spark, 'a spark is collected by riding over it');
    go(0); S.sparkWait = 0; updateGame(STEP); ok(S.spark && cellAt(S.spark.x, S.spark.y) === 0, 'sparks appear on free cells');
    ok(LEVELS.every((l, i) => { setupLevel(l); return S.cycles.every((r) => [1, 2, 3, 4].every((k) => cellAt(r.x + DX[r.dir] * k, r.y + DY[r.dir] * k) === 0)); }), 'every start has free room ahead');
    ok(starsFor(3, 3, 0) === 3 && starsFor(0, 3, 0) === 2 && starsFor(0, 3, 1) === 1, 'stars: win, sparks, no lost round');

    // ---------- Controls ----------
    go(0); press('a'); ok(S.cycles[0].queue[0] === 3, 'WASD steers'); go(0); press('ArrowRight'); ok(S.cycles[0].queue[0] === 1, 'arrows steer'); press(' '); ok(S.cycles[0].boost > 0, 'Space boosts');
    go(0); onPointer('down', 300, 300, 'touch', 1); onPointer('move', 240, 305, 'touch', 1); ok(S.cycles[0].queue[0] === 3, 'a swipe steers');
    go(0); clickEl(document.querySelector('[data-control="left"]')); document.querySelector('[data-control="left"]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); ok(S.cycles[0].queue[0] === 3, 'the on-screen arrows steer');
    startExtra(); S.phase = 'run'; press('a'); press('ArrowRight'); ok(S.cycles[0].queue[0] === 3 && S.cycles[1].queue[0] === 1, '2 players: WASD is Cyan, arrows are Pink');
    onPointer('down', 100, 100, 'touch', 1); onPointer('down', 100, 500, 'touch', 2); onPointer('move', 160, 100, 'touch', 1); onPointer('move', 160, 500, 'touch', 2); ok(S.cycles[1].queue.length >= 1 && S.cycles[0].queue.length >= 1, '2 players: each half of the screen takes a swipe');
    startExtra(); S.won = 2; S.phase = 'run'; S.cycles[1].alive = false; checkRound(); for (let i = 0; i < 60 && game.state !== 'result'; i++) await sleep(50);
    ok(game.state === 'result' && $('result-title').textContent === 'Cyan wins!' && progress.unlocked === 1, '2 players: a winner is named, the levels stay as they are');

    // ---------- Robot: a careful rider that also goes for sparks ----------
    function play(l, seed) {
      random = makeRandom(seed); startLevel(l); let n = 0;
      while (game.state === 'playing' && n++ < 120 * 600) {
        S.cycles[0].brain = { brain: 2, slip: 0, greed: S.sparks < LEVELS[l].sparks ? 40 : 0 };
        updateGame(STEP);
      }
      return { stars: game.result ? game.result.stars : 0, t: Math.round(S.time) };
    }
    for (let l = 0; l < 10; l++) { const r = []; for (let s = 1; s <= 80 && !r.some((a) => a.stars === 3); s++) r.push(play(l, s)); ok(r.some((a) => a.stars === 3), `level ${l + 1}: robot stars ${r.map((a) => a.stars).join(' ')}, seconds ${r.map((a) => a.t).join(' ')}`); }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
