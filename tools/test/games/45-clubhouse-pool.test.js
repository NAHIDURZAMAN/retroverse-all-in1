// Tests for 45 · Clubhouse Pool (run with: npm test -- 45-clubhouse-pool)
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
    ok(JSON.parse(localStorage.getItem('retroverse:clubhouse-pool')).version === 1, 'saved as retroverse:clubhouse-pool, version 1');
    localStorage.setItem(STORAGE_KEY, '{"version":1,"unlocked":"x","levels":{"1":{"stars":99}}}'); loadProgress();
    ok(progress.unlocked === 1 && progress.levels[1].stars === 3, 'odd values in a save are repaired');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    for (let i = 0; i < 10; i++) { startLevel(i); updateGame(STEP); drawFrame(2); }
    startExtra(); updateGame(STEP); drawFrame(1); ok(game.state === 'playing' && game.extra && S.balls.length === 16, '2 players starts with a full rack');
    game.silent = true;   // no sounds or particles while the robots play

    // ---------- Physics ----------
    const roll = () => { for (let i = 0; i < 3000 && S.phase === 'rolling'; i++) updateGame(STEP); };
    const table = (...list) => { startLevel(0); S.balls = [ball(0, 200, 200), ...list]; };
    const sim = (balls, n = 2400) => { const ev = newEvents(); for (let i = 0; i < n && moving(balls); i++) stepBalls(balls, STEP, ev); return ev; };
    let b = [ball(0, 100, 200)]; strike(b[0], 0, 0.3, 0); sim(b); ok(!moving(b) && b[0].x > 300, 'friction stops a rolling ball (' + Math.round(b[0].x) + ')');
    b = [ball(0, 100, 200), ball(1, 300, 200)]; strike(b[0], 0, 0.4, 0); let ev = sim(b); ok(ev.first === 1 && b[1].x > b[0].x + 100, 'a full hit passes the speed to the object ball');
    const after = (spin) => { const k = [ball(0, 100, 200), ball(1, 300, 200)]; strike(k[0], 0, 0.5, spin); sim(k); return k[0].x; };
    ok(after(1) > after(0) + 40 && after(-1) < after(0) - 40, 'follow rolls on and draw comes back');
    b = [ball(0, 200, 200)]; strike(b[0], Math.PI / 3, 0.6, 0); ev = sim(b); ok(ev.rails > 0 && b[0].x >= R && b[0].x <= TW - R && b[0].y >= R && b[0].y <= TH - R, 'cushions keep the ball on the table');
    b = [ball(0, 100, 100)]; strike(b[0], Math.atan2(-100, -100), 0.4, 0); ev = sim(b); ok(b[0].out && ev.potted[0] === 0, 'a corner pocket takes the ball');
    b = [ball(1, 400, 200), ball(0, 400, 300)]; b.reverse(); strike(b[0], -Math.PI / 2, 0.4, 0); ev = sim(b); ok(ev.potted.includes(1), 'a middle pocket takes a straight shot');
    let lost = 0; random = makeRandom(5); for (let i = 0; i < 40; i++) { const k = [ball(0, 200, 200), ...rack(15)]; strike(k[0], rand(-3.14, 3.14), rand(0.5, 1), 0); sim(k); lost += k.filter(q => !q.out && (q.x < -1 || q.x > TW + 1 || q.y < -1 || q.y > TH + 1)).length; }
    ok(lost === 0, '40 wild shots and no ball ever leaves the table');

    // ---------- Rules ----------
    const match = (...list) => { startLevel(6); S.balls = [ball(0, 200, 200), ...list]; S.shots = 3; S.groups = ['solid', 'stripe']; };
    const result = (potted, first) => { S.shots++; S.ev = { first, potted, knocks: [], rails: 0 }; for (const k of S.balls) if (potted.includes(k.n)) k.out = true; S.phase = 'rolling'; endShot(); };
    match(ball(1, 300, 100), ball(2, 500, 100), ball(8, 600, 200), ball(9, 700, 300));
    result([1], 1); ok(S.turn === 0 && S.phase === 'aim', 'potting your own ball gives another shot');
    result([], 2); ok(S.turn === 1 && S.phase === 'aim', 'a miss passes the turn');
    result([], 2); ok(S.turn === 0 && S.phase === 'place' && S.fouls[1] === 1, 'hitting the wrong ball first is a foul with ball in hand');
    match(ball(1, 300, 100), ball(8, 600, 200), ball(9, 700, 300)); result([0], 1); ok(S.turn === 1 && !S.balls[0].out && S.phase === 'place', 'a potted white comes back for the other player');
    match(ball(8, 600, 200), ball(9, 700, 300)); result([8], 8); ok(game.result.won && game.result.stars === 2, 'black after your group wins (' + game.result.stars + ' stars, rival has 1 left)');
    match(ball(1, 300, 100), ball(8, 600, 200), ball(9, 700, 300)); result([8], 8); ok(game.result && !game.result.won, 'the black too early loses');
    match(ball(1, 300, 100), ball(8, 600, 200), ball(9, 700, 300)); S.groups = [null, null]; result([9], 9); ok(S.groups[0] === 'stripe' && S.groups[1] === 'solid', 'the first pot decides solids or stripes');
    startLevel(0); S.shots = S.level.limit - 1; result([], null); ok(game.result && !game.result.won, 'practice ends when the shots run out');

    // ---------- Controls ----------
    startLevel(0); const a0 = S.angle; keys.right = true; for (let i = 0; i < 60; i++) updateGame(STEP); keys.right = false; ok(S.angle > a0, 'arrows aim');
    keys.up = true; const p0 = S.power; for (let i = 0; i < 60; i++) updateGame(STEP); keys.up = false; ok(S.power > p0, 'up adds power');
    press('q'); ok(S.spin === 1, 'Q changes spin'); press(' '); ok(S.phase === 'rolling' && S.shots === 1, 'Space shoots');
    const at = (x, y) => toScreen(x, y);
    startLevel(0); onPointer('move', ...at(200, 300), 'mouse'); ok(Math.abs(S.angle - Math.PI / 2) < 0.01, 'the mouse aims');
    onPointer('down', ...at(200, 300), 'mouse', 0); onPointer('up', ...at(200, 300), 'mouse', 0); ok(S.phase === 'aim', 'a plain click does not shoot');
    onPointer('down', ...at(200, 300), 'mouse', 0); onPointer('move', ...at(200, 180), 'mouse'); ok(Math.abs(S.power - 0.6) < 0.01, 'pulling back sets the power'); onPointer('up', ...at(200, 180), 'mouse', 0); ok(S.phase === 'rolling', 'letting go shoots');
    startLevel(0); onPointer('down', ...at(200, 200), 'touch', 0); onPointer('move', ...at(95, 200), 'touch'); ok(Math.abs(S.angle) < 0.01 && S.power > 0.3, 'a finger pulls back from the white ball'); onPointer('up', ...at(95, 200), 'touch', 0); ok(S.phase === 'rolling', 'and shoots');
    startLevel(0); S.phase = 'place'; onPointer('down', ...at(300, 120), 'touch', 0); onPointer('up', ...at(300, 120), 'touch', 0); ok(S.phase === 'aim' && Math.abs(S.balls[0].x - 300) < 1, 'ball in hand: tap to place');
    upright = true; ok(toTable(...toScreen(123, 45)).join() === '123,45', 'the upright table maps back and forth'); resize();

    // ---------- The computer player ----------
    let slowest = 0;
    for (let s = 1; s <= 6; s++) { random = makeRandom(s); startLevel(9); S.shots = 1; for (const q of S.balls) { q.x = clamp(rand(20, 780), 20, 780); q.y = rand(20, 380); } const t0 = performance.now(); planShot(); slowest = Math.max(slowest, performance.now() - t0); }
    ok(slowest < 1500, 'the computer thinks quickly (slowest ' + Math.round(slowest) + ' ms)');

    // ---------- Robot: the computer player takes both seats, with a steady hand for "you" ----------
    function play(l, seed) {
      random = makeRandom(seed); startLevel(l); let n = 0;
      while (game.state === 'playing' && n++ < 120 * 900) {
        if (S.phase !== 'rolling' && !isBot()) {
          if (S.phase === 'place') botPlace();
          const p = planShot(); S.angle = p.angle; S.power = p.power; S.spin = p.spin; shoot(); S.spin = 0;
        }
        if (isBot()) S.think = Math.min(S.think, 0);
        updateGame(STEP);
      }
      return { stars: game.result ? game.result.stars : 0, shots: S.shots };
    }
    for (let l = 0; l < 4; l++) { const r = play(l, 1); ok(r.stars === 3, `level ${l + 1}: robot stars ${r.stars} in ${r.shots} shots (par ${LEVELS[l].par})`); }
    for (let l = 4; l < 10; l++) {
      const r = []; for (let s = 1; s <= 8 && !r.some(a => a.stars === 3); s++) r.push(play(l, s));
      ok(r.some(a => a.stars === 3), `level ${l + 1}: robot stars ${r.map(a => a.stars).join(' ')} against ${LEVELS[l].rival}`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
