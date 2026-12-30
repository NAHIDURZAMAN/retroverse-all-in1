// Tests for 138 · Windmill Greens (run with: npm test -- 138-windmill-greens)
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

    // ---------- The course ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const rest = () => { for (let i = 0; i < 2400 && S.moving && game.state === 'playing'; i++) updateGame(STEP); };
    const put = (x, y, vx, vy) => { Object.assign(S.ball, { x, y, vx, vy }); S.moving = true; S.still = 0; S.rolling = 0; };
    startLevel(0); ok(!S.moving && S.strokes === 0 && S.ball.x === 240, 'the ball waits on the tee');
    press(' '); ok(S.moving && S.strokes === 1, 'Space putts'); ok(!shoot(0, 1), 'no second putt while the ball rolls'); rest(); ok(!S.moving && S.ball.y < 500, 'the grass slows the ball to a stop');
    startLevel(0); const a0 = S.aim; keys.right = true; run(0.5); keys.right = false; ok(S.aim > a0 + 0.1, 'right arrow turns the aim');
    const p0 = S.power; keys.up = true; run(0.3); keys.up = false; ok(S.power > p0, 'up arrow adds power'); keys.down = true; run(3); keys.down = false; ok(Math.abs(S.power - 0.08) < 1e-9, 'power has a lowest value');
    startLevel(0); onPointer('down', 240, 400, 'touch'); onPointer('move', 240, 495, 'touch'); ok(Math.abs(S.aim + Math.PI / 2) < 0.01 && Math.abs(S.power - 0.5) < 0.01, 'dragging back aims the other way and sets the power'); onPointer('up', 240, 495, 'touch'); ok(S.moving && S.ball.vy < 0, 'letting go putts');
    startLevel(0); onPointer('down', 240, 400, 'mouse'); onPointer('up', 242, 402, 'mouse'); ok(S.strokes === 0, 'a tap without a drag does nothing');
    startLevel(0); put(160, 400, -400, 0); run(0.15); ok(S.ball.vx > 0 && S.ball.x >= 140 + R + WALL - 0.1, 'the ball bounces off the wooden edge');
    startLevel(2); put(240, 480, 0, -200); run(0.2); ok(S.ball.vy > 0, 'a toadstool throws the ball back');
    startLevel(3); put(240, 500, 0, 0); S.moving = false; put(215, 340, 0, 0); run(3); ok(Math.hypot(S.ball.x - 215, S.ball.y - 340) > 5, 'turning sails knock the ball away');
    startLevel(4); S.strokes = 1; S.last = { x: 140, y: 580 }; put(150, 420, 0, -500); run(0.3); ok(S.ball.x === 140 && S.ball.y === 580 && S.strokes === 2 && !S.moving, 'water sends the ball back and costs a stroke');
    startLevel(5); put(240, 605, 300, 0); run(0.2); const grass = Math.hypot(S.ball.vx, S.ball.vy); startLevel(5); put(100, 460, 300, 0); run(0.2); ok(Math.hypot(S.ball.vx, S.ball.vy) < grass * 0.6, 'sand slows the ball much faster');
    startLevel(6); put(200, 320, 0, -100); run(0.3); ok(S.ball.vx > 10, 'the slope bends the path');
    startLevel(7); const lx = logX(S.level.logs[0], S.time); run(0.5); ok(logX(S.level.logs[0], S.time) !== lx, 'the logs roll from side to side');
    startLevel(8); put(360, 460, 0, -300); run(0.12); ok(S.ball.y < 350 && S.ball.x < 200, 'a mole tunnel carries the ball past the fence');
    startLevel(0); put(240, 170, 0, -200); run(0.4); ok(S.sunk && game.result && game.result.won, 'a slow ball drops into the cup');
    startLevel(0); put(240, 165, 0, -800); run(0.05); ok(!S.sunk, 'a very fast ball jumps over the cup');
    startLevel(0); S.strokes = 5; shoot(0, 0.1); rest(); ok(game.result && !game.result.won, 'after the last allowed stroke the hole is lost');
    startLevel(0); put(200, 360, 0, -100); run(0.3); ok(S.clover, 'the clover is picked up by rolling over it');
    ok(starsFor(2, 3, true) === 3 && starsFor(4, 3, true) === 2 && starsFor(4, 3, false) === 1, 'stars: hole, par, clover');
    ok(LEVELS.every(l => { setupLevel(l); return [l.start, l.hole, l.clover].every(([x, y]) => S.walls.every(w => { const [px, py] = nearest(w[0], w[1], w[2], w[3], { x, y }); return Math.hypot(x - px, y - py) >= R + WALL; })); }), 'tee, cup and clover are clear of the walls');

    // ---------- Robot: plays a known line on every hole, using only the game's own rules ----------
    const LINES = [[[0,0.9948,0.92]],[[0,5.4978,1],[0,0,0.6]],[[0,4.0841,0.76],[0,0,0.4]],[[0.4,4.7124,0.68],[0,1.2043,0.72]],[[0,1.1519,1],[0,0.0524,0.76]],[[0,5.1836,0.8],[0,0.1047,0.28]],[[0,3.8223,0.92],[0,0,0.56]],[[0,4.1888,0.84]],[[0,0.8901,0.92],[0,3.194,0.52]],[[0.8,4.6077,0.84],[0,0,0.16]]];
    LINES.forEach((shots, n) => {
      startLevel(n);
      for (const [wait, angle, power] of shots) {
        for (let i = 0; i < wait * 120 && game.state === 'playing'; i++) updateGame(STEP);
        rest(); shoot(angle, power); rest();
      }
      const r = game.result;
      ok(r && r.won && r.stars === 3, `level ${n + 1}: the robot gets 3 stars in ${S.strokes} (par ${LEVELS[n].par})`);
    });
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
