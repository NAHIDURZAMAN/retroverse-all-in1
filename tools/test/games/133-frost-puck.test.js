// Tests for 133 · Frost Puck (run with: npm test -- 133-frost-puck)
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

    // ---------- The table ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const clear = (i = 0) => { startLevel(i); S.wait = 0; S.message = ''; S.mallets[0].x = 60; S.mallets[0].y = H - 60; S.mallets[1].x = 60; S.mallets[1].y = 60; };
    const shoot = (x, y, vx, vy) => Object.assign(S.puck, { x, y, vx, vy });
    clear(); S.level = { ...S.level, speed: 0, err: 0 };
    shoot(EDGE + PR + 5, 300, -400, 0); run(0.1); ok(S.puck.vx > 0 && S.puck.x >= EDGE + PR, 'the boards bounce the puck');
    shoot(60, 200, 0, -600); S.mallets[1].x = 400; run(0.5); ok(S.puck.vy > 0, 'the end board beside the goal bounces too');
    shoot(W / 2, 120, 0, -600); run(0.4); ok(S.score[0] === 1 && S.puck.y < H / 2 && S.message === 'Goal!', 'a puck in the far goal scores, and the other side serves');
    clear(); S.level = { ...S.level, speed: 0 }; shoot(W / 2, H - 120, 0, 600); run(0.4); ok(S.score[1] === 1 && S.puck.y > H / 2, 'and into your goal scores for the rival');
    clear(); S.level = { ...S.level, speed: 0 }; S.mallets[0].x = 240; S.mallets[0].y = 640; shoot(240, 560, 0, 0); onPointer('down', 240, 660, 'mouse', 1); onPointer('move', 240, 520, 'mouse', 1); run(0.2); ok(S.puck.vy < -200, 'a swinging mallet drives the puck');
    clear(); onPointer('move', 100, 100, 'mouse', 1); run(0.5); ok(Math.abs(S.mallets[0].y - (H / 2 + MR)) < 1, 'your mallet stays in your half');
    clear(); onPointer('down', 300, 600, 'touch', 1); run(0.5); ok(Math.abs(S.mallets[0].y - 564) < 1, 'on touch the mallet rides just ahead of the finger');
    clear(); const x0 = S.mallets[0].x; press('d'); run(0.2); document.dispatchEvent(new KeyboardEvent('keyup', { key: 'd' })); const x1 = S.mallets[0].x; run(0.2); ok(x1 > x0 + 80 && S.mallets[0].x === x1, 'keys move the mallet and let go stops it');
    clear(); S.level = { ...S.level, speed: 0 }; shoot(300, 600, 0, 0); run(CLOCK + 0.1); ok(S.puck.y < H / 2, 'the shot clock gives the puck to the other side');
    clear(3); const bu = S.bumpers[0]; shoot(bu.x, bu.y + 80, 0, -500); run(0.2); ok(S.puck.vy > 0, 'the snowman bounces the puck');
    clear(6); const sx = S.bumpers[0].x; run(1); ok(S.bumpers[0].x !== sx, 'the curling stone slides');
    clear(); shoot(EDGE + PR, H - EDGE - PR, 0, 0); S.mallets[0].x = 70; S.mallets[0].y = H - 70; S.mallets[0].tx = 20; S.mallets[0].ty = H; run(0.3); ok(S.puck.x >= EDGE + PR && S.puck.y <= H - EDGE - PR && Math.hypot(S.puck.x - S.mallets[0].x, S.puck.y - S.mallets[0].y) >= MR + PR - 2, 'a mallet cannot push the puck through the boards');
    ok(starsFor(LEVELS[0], 0, 10) === 3 && starsFor(LEVELS[0], 2, 10) === 2 && starsFor(LEVELS[0], 2, 999) === 1, 'stars: win, goals let in, time');
    startExtra(); S.wait = 0; press('w'); press('ArrowDown'); run(0.2); ok(S.mallets[0].y < H - 100 && S.mallets[1].y > 100, '2 players: WASD moves the bottom mallet, arrows the top one');
    startExtra(); onPointer('down', 100, 100, 'touch', 1); onPointer('down', 400, 700, 'touch', 2); run(0.3); ok(S.mallets[1].x < 200 && S.mallets[0].x > 300, '2 players: one finger on each half');
    startExtra(); S.score = [6, 2]; goal(0); for (let i = 0; i < 60 && game.state !== 'result'; i++) await sleep(50);
    ok(game.state === 'result' && $('result-title').textContent === 'Blue wins!' && progress.unlocked === 1, '2 players: a winner is named');

    // ---------- Robot: plays like the computer, but quick and accurate ----------
    function play(l, seed) {
      random = makeRandom(seed); startLevel(l); S.robot = { speed: 900, err: 14, hit: 1, lag: 0.04, guard: 1, memo: {} }; let n = 0;
      while (game.state === 'playing' && n++ < 120 * 600) updateGame(STEP);
      return { stars: game.result ? game.result.stars : 0, t: Math.round(S.time), s: S.score.join(':') };
    }
    for (let l = 0; l < 10; l++) { const r = []; for (let s = 1; s <= 20 && !r.some((a) => a.stars === 3); s++) r.push(play(l, s)); ok(r.some((a) => a.stars === 3), `level ${l + 1}: robot stars ${r.map((a) => a.stars).join(' ')}, seconds ${r.map((a) => a.t).join(' ')} (par ${LEVELS[l].par}), goals ${r.map((a) => a.s).join(' ')}`); }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
