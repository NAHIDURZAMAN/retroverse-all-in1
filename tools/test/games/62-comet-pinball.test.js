// Tests for 62 · Comet Pinball (run with: npm test -- 62-comet-pinball)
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
    const put = (x, y, vx = 0, vy = 0) => Object.assign(S.ball, { x, y, vx, vy, held: 0 });
    ok(LEVELS.every((l, i) => { setupLevel(l); return S.goals.length >= 3; }), 'every table has at least three lights');
    startLevel(0); run(1); ok(inLane(), 'the comet waits in the plunger lane');
    keys.fire = true; run(0.6); ok(S.charge > 0.4, 'holding Space pulls the plunger'); keys.fire = false; run(0.05); ok(S.ball.vy < -900, 'letting go launches');
    let minX = 999; for (let i = 0; i < 240; i++) { updateGame(STEP); minX = Math.min(minX, S.ball.x); } ok(minX < LANE_X - 60, 'the comet leaves the lane along the round top (x ' + Math.round(minX) + ')');
    for (const p of [0, 1]) { startLevel(0); launch(p); let out = false; for (let i = 0; i < 360; i++) { updateGame(STEP); if (S.ball.x < LANE_X - 20) out = true; } ok(out, 'a plunger pull of ' + p + ' is enough to get out'); }
    startLevel(0); put(222, 400, 0, 0); keys.left = true; run(0.2); ok(Math.abs(S.flippers[0].a - FLIP.up) < 0.01 && S.flippers[1].a === FLIP.rest, 'the left key raises only the left flipper'); keys.left = false; run(0.2); ok(S.flippers[0].a === FLIP.rest, 'and it drops again');
    const flick = (press) => { startLevel(0); put(170, 615, 0, 100); run(0.02); keys.left = press; let top = 999; for (let i = 0; i < 90; i++) { updateGame(STEP); top = Math.min(top, S.ball.y); } keys.left = false; return top; };
    ok(flick(true) < 420 && flick(false) > 560, 'a flipping flipper shoots the comet up the table (' + Math.round(flick(true)) + ')');
    startLevel(0); put(150, 222, 0, 200); run(0.06); ok(S.ball.vy < 0 && S.score >= 100, 'a bumper kicks the comet away');
    startLevel(0); put(120, 150); updateGame(STEP); ok(left() === 2 && S.score === 300, 'rolling over a beacon lights it');
    startLevel(2); const t = S.goals.find(g => g.kind === 'target'); put(t.x, t.y - 24, 0, 300); run(0.05); ok(t.hp === 0 && S.ball.vy < 0, 'a target drops after one hit');
    startLevel(4); put(S.hole.x, S.hole.y); updateGame(STEP); ok(S.ball.held > 0 && S.score === 1000, 'the black hole swallows the comet'); run(1.2); ok(S.ball.held <= 0 && Math.hypot(S.ball.x - 222, S.ball.y - 200) > 20, 'and spits it out');
    startLevel(6); const m = S.goals.find(g => g.kind === 'mover'), mx = m.x; run(0.5); ok(m.x !== mx, 'flying comets move');
    startLevel(0); S.save = 5; put(222, H + 40); updateGame(STEP); ok(S.lives === 3 && inLane(), 'the comet saver gives it back'); put(222, H + 40); updateGame(STEP); ok(S.lives === 2 && S.lost === 1, 'later a drain costs a comet'); S.lives = 1; put(222, H + 40); updateGame(STEP); ok(game.result && !game.result.won, 'no comets left ends the game');
    startLevel(0); put(222, 300); nudge(); nudge(); ok(!S.tilted, 'two shakes are fine'); nudge(); keys.left = true; run(0.1); ok(S.tilted && S.flippers[0].a === FLIP.rest, 'the third tilts the table'); keys.left = false;
    startLevel(0); put(222, 400); onPointer('down', 100, 500, 'touch', 1); onPointer('down', 400, 500, 'touch', 2); run(0.2); ok(S.flippers.every(f => Math.abs(f.a - FLIP.up) < 0.01), 'two fingers work both flippers'); onPointer('up', 100, 500, 'touch', 1); onPointer('up', 400, 500, 'touch', 2);
    startLevel(0); onPointer('down', 440, 600, 'touch', 3); run(0.5); onPointer('up', 440, 600, 'touch', 3); run(0.05); ok(S.ball.vy < -900, 'a finger pulls the plunger');
    startLevel(0); press('ArrowLeft'); press('/'); ok(keys.left && keys.right, 'arrow and slash keys are flippers'); releaseControls();
    ok(starsFor(1, 500, 500) === 3 && starsFor(2, 500, 500) === 2 && starsFor(2, 1, 500) === 1, 'stars: lights, comets, score');
    // ---------- Robot: flips when the comet comes down to a flipper ----------
    function play(l, seed) {
      random = makeRandom(seed); startLevel(l); let n = 0, hold = [0, 0], wait = [0, 0], reach = [0, 0];
      while (game.state === 'playing' && n++ < 120 * 600) {
        if (inLane() && S.ball.held <= 0) launch(rand(0, 1));
        S.flippers.forEach((f, i) => {
          const along = (S.ball.x - f.x) * -f.side, key = i ? 'right' : 'left';
          if (hold[i] > 0) hold[i]--; else if (wait[i] > 0) wait[i]--;
          else if (along > reach[i] && along < 84 && S.ball.y > 590 - (FLIP.len - along) * 0.1 && S.ball.y < 660 && S.ball.vy > -50) { hold[i] = 24; wait[i] = 14; reach[i] = rand(8, 60); }
          keys[key] = hold[i] > 0;
        });
        updateGame(STEP);
      }
      keys.left = keys.right = false;
      return { stars: game.result ? game.result.stars : 0, t: Math.round(S.time), left: left(), score: S.score, lost: S.lost };
    }
    for (let l = 0; l < 10; l++) { const r = [1, 2, 3, 4, 5, 6, 7, 8].map(s => play(l, s)); ok(r.some(a => a.stars === 3) && r.filter(a => a.stars > 0).length >= 4, `level ${l + 1}: robot stars ${r.map(a => a.stars).join(' ')}, seconds ${r.map(a => a.t).join(' ')}, score ${r.map(a => a.score).join(' ')} (goal ${LEVELS[l].par}), dark ${r.map(a => a.left).join(' ')}`); }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
