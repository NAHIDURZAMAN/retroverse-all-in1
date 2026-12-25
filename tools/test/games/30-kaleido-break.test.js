// Tests for 30 · Kaleido Break (run with: npm test -- 30-kaleido-break)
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

    // ---------- Windows ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    ok(LEVELS.every(l => l.map.every(r => /^[rogbvHX*.]{5}$/.test(r))), 'every half window is 5 panes wide'); ok(mirror('rogb.') === 'rogb..bgor', 'the other half is a mirror image');
    startLevel(4); ok(S.left === S.bricks.filter(b => b.type !== 'X').length && S.bricks.some(b => b.type === 'X'), 'lead is not counted as glass');

    // ---------- Ball and bar ----------
    startLevel(0); run(0.5); ok(S.balls[0].stuck, 'the ball waits on the bar'); press(' '); ok(!S.balls[0].stuck && S.balls[0].vy < 0, 'Space launches it');
    const from = (off) => { startLevel(0); S.bricks = []; S.balls = [{ x: S.bar.x + off, y: BAR_Y - 20, vx: 0, vy: 300, stuck: false, off: 0 }]; run(0.1); return S.balls[0]; };
    ok(Math.abs(from(0).vx) < 5 && from(35).vx > 150 && from(-35).vx < -150, 'where the ball hits the bar decides its direction');
    const b0 = { x: 1, y: 1 }; startLevel(0); aimBall(b0, 0.01); ok(Math.abs(b0.vy) > 80, 'the ball never flies almost flat');
    const one = (type) => { startLevel(0); const k = { type, row: 0, col: 4, x: 200, y: 200, hp: type === 'H' ? 2 : 1, slide: false, flash: 0 }; S.bricks = [k, { ...k, x: 0, y: 0, row: 9, col: 9, type: 'r', hp: 1 }]; S.left = type === 'X' ? 1 : 2; S.balls = [{ x: 222, y: 240, vx: 0, vy: -300, stuck: false, off: 0 }]; run(0.1); return k; };
    let k = one('r'); ok(!S.bricks.includes(k) && S.balls[0].vy > 0 && S.score === 10, 'glass breaks and the ball bounces back'); k = one('H'); ok(S.bricks.includes(k) && k.hp === 1, 'thick glass survives one hit'); hitBrick(k); ok(!S.bricks.includes(k), 'but not two'); k = one('X'); ok(S.bricks.includes(k) && S.balls[0].vy > 0, 'lead never breaks');
    startLevel(2); const fire = S.bricks.find(b => b.type === '*' && b.row === 1), n = S.bricks.length; hitBrick(fire); ok(n - S.bricks.length >= 8, 'fire glass takes its neighbours with it (' + (n - S.bricks.length) + ' panes)');
    startLevel(5); const sl = S.bricks.find(b => b.slide), sx = sl.x; run(0.6); ok(sl.x !== sx, 'shutter rows slide');

    // ---------- Gifts ----------
    startLevel(0); launch(); takeGift('multi'); ok(S.balls.length === 3, 'three balls'); takeGift('wide'); run(1); ok(S.bar.w > 125, 'a wide bar'); const v = ballSpeed(); takeGift('slow'); ok(ballSpeed() < v * 0.7, 'slow motion'); takeGift('life'); ok(S.lives === 4, 'an extra ball');
    startLevel(0); takeGift('laser'); keys.fire = true; const glass = S.left; run(1.2); keys.fire = false; ok(S.left < glass, 'beams break glass');
    startLevel(0); takeGift('glue'); S.balls = [{ x: S.bar.x + 10, y: BAR_Y - 20, vx: 0, vy: 300, stuck: false, off: 0 }]; run(0.1); ok(S.balls[0].stuck, 'a sticky bar holds the ball');
    startLevel(0); S.gifts = [{ x: S.bar.x, y: BAR_Y - 20, kind: 'life' }]; run(0.3); ok(S.lives === 4 && !S.gifts.length, 'gifts are caught with the bar');
    startLevel(0); S.balls = [{ x: 9, y: H + 30, vx: 0, vy: 300, stuck: false, off: 0 }]; updateGame(STEP); ok(S.lives === 2 && S.balls[0].stuck, 'losing the last ball costs a life'); S.lives = 1; S.balls[0] = { x: 9, y: H + 30, vx: 0, vy: 300, stuck: false }; updateGame(STEP); ok(game.result && !game.result.won, 'three times and it is over');
    startLevel(0); S.balls.push({ x: 9, y: H + 30, vx: 0, vy: 300, stuck: false }); updateGame(STEP); ok(S.lives === 3 && S.balls.length === 1, 'losing one of several balls is free');
    startLevel(0); onPointer('move', 120, 300, 'mouse'); run(0.5); ok(Math.abs(S.bar.x - 120) < 2, 'the bar follows the pointer'); onPointer('down', 120, 300, 'touch'); ok(S.balls[0].stuck, 'a finger aims first'); onPointer('up', 120, 300, 'touch'); ok(!S.balls[0].stuck, 'and launches when it lets go');
    ok(starsFor(0, 50, 60) === 3 && starsFor(1, 50, 60) === 2 && starsFor(1, 70, 60) === 1, 'stars: glass, balls, time');

    // ---------- Robot: goes to where the lowest ball will land and aims at the nearest glass ----------
    function play(l, seed) {
      random = makeRandom(seed); startLevel(l); let n = 0, wob = 0; keys.fire = true;
      while (game.state === 'playing' && n++ < 120 * 420) {
        if (S.balls.some(b => b.stuck)) launch();
        let goal = null, soon = 1e9;
        for (const b of S.balls) if (b.vy > 0) { const t = (BAR_Y - R - b.y) / b.vy; if (t < soon) { soon = t; const span = W - 2 * R - 8; let x = b.x - R - 4 + b.vx * t; x = ((x % (2 * span)) + 2 * span) % (2 * span); goal = (x > span ? 2 * span - x : x) + R + 4; } }
        if (goal === null) { const b = S.balls[0]; goal = b ? b.x : W / 2; }
        if (soon < 0.05 || n % 240 === 0) wob = rand(-0.75, 0.75);
        const gift = S.gifts.find(g => g.y > 420); if (gift && soon > 0.9) goal = gift.x; else goal -= wob * S.bar.w / 2;
        S.pointer = goal; updateGame(STEP);
      }
      keys.fire = false; return { stars: game.result ? game.result.stars : 0, t: Math.round(S.time), left: S.left };
    }
    for (let l = 0; l < 10; l++) { const r = [1, 2, 3, 4, 5].map(s => play(l, s)); ok(r.every(a => a.stars > 0) && r.some(a => a.stars === 3), `level ${l + 1}: robot stars ${r.map(a => a.stars).join(' ')}, seconds ${r.map(a => a.t).join(' ')} (par ${LEVELS[l].par})`); }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
