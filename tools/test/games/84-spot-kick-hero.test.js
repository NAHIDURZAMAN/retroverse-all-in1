// Tests for 84 · Spot Kick Hero (run with: npm test -- 84-spot-kick-hero)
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

    // ---------- Shooting ----------
    const run = (s) => { for (let i = 0; i < Math.round(s * 120) && game.state === 'playing'; i++) updateGame(STEP); };
    const calm = (l) => { startLevel(l); S.level = { ...LEVELS[l], read: 0, sway: 0, wind: 0 }; S.wind = 0; };
    calm(0); const ax = S.aim.x; keys.left = true; run(0.5); keys.left = false; ok(S.aim.x < ax - 100, 'arrows move the aim');
    press(' '); ok(S.phase === 'power', 'Space starts the power bar'); run(0.5); ok(S.power > 0.1, 'the power bar swings'); press(' '); ok(S.phase === 'shot', 'Space again kicks');
    calm(0); onPointer('down', 100, 170); ok(S.phase === 'power' && S.aim.x === 100, 'a tap aims'); run(0.3); onPointer('down', 300, 300); ok(S.phase === 'shot' && S.aim.x === 100, 'a second tap kicks without moving the aim');
    ok(judge(240, 200, GOAL) === 'in' && judge(20, 200, GOAL) === 'wide' && judge(240, 90, GOAL) === 'wide' && judge(GOAL.x + 2, 200, GOAL) === 'post' && judge(240, GOAL.y, GOAL) === 'post', 'in, wide and off the post');
    const kickAt = (x, y, p, dive) => { calm(0); S.aim = { x, y }; S.phase = 'power'; S.power = p; random = () => 0.5; shoot(); random = makeRandom(1); if (dive) S.dive = { fx: 240, x: dive[0], y: dive[1] }; run(1); return S.mine[0]; };
    ok(kickAt(90, 165, 0.65, [390, 165]) === true && S.message === 'GOAL!', 'a corner shot past a diving keeper is a goal');
    ok(kickAt(240, 235, 0.5, [240, 225]) === false && S.message === 'Saved!', 'a shot at the keeper is saved');
    ok(kickAt(240, 150, 1, [390, 265]) === false && S.message === 'Wide!', 'full power sails over the bar');
    calm(3); S.level = LEVELS[3]; newTurn('aim'); ok(Math.abs(S.wind) === LEVELS[3].wind, 'wind blows on windy days');
    startLevel(2); const kx = S.keeper.x; run(0.5); ok(S.keeper.x !== kx, 'a bouncing keeper moves on the line');

    // ---------- Keeping ----------
    const face = (x, y) => { calm(0); newTurn('runup'); S.shot = { x, y, side: 0, bend: 0, time: 0.9 }; };
    face(80, 290); keys.left = true; run(1); ok(S.gloves.x === HOME.x && S.phase === 'runup', 'gloves stay put before the kick'); run(0.4); ok(S.phase === 'save' && S.gloves.x < HOME.x, 'and move once the ball is kicked'); keys.left = false;
    face(80, 290); run(RUNUP + 0.05); onPointer('move', 80, 290); run(1); ok(S.theirs[0] === false && S.saves === 1, 'gloves on the ball make a save');
    face(80, 290); run(RUNUP + 1); ok(S.theirs[0] === true && S.message === 'They score', 'standing still lets it in');
    face(OWN.x - 30, 300); run(RUNUP + 1); ok(S.theirs[0] === false && S.saves === 0 && S.message === 'They miss!', 'a miss is no save');
    calm(4); const shots = []; random = makeRandom(5); for (let i = 0; i < 400; i++) shots.push(planShot()); const lies = shots.filter(s => (s.x < 200 && s.side === 1) || (s.x > 280 && s.side === -1)).length; ok(lies > 30 && lies < 200, 'the arrow sometimes lies on level 5 (' + lies + ' of 400)');

    // ---------- Shootout ----------
    const y = true, n = false;
    ok(decided([y, y, y], [n, n, n], 5) === 'win' && decided([n, n, n], [y, y, y], 5) === 'lose' && decided([y, y], [n, n], 5) === null, 'it ends as soon as it is settled');
    ok(decided([y, y, y, y, y], [y, y, y, y, y], 5) === null && decided([y, y, y, y, y, y], [y, y, y, y, y], 5) === null && decided([y, y, y, y, y, y], [y, y, y, y, y, n], 5) === 'win', 'level after five: sudden death');
    ok(starsFor([y, y, y, y, n], [y, y, n, n, n], LEVELS[1]) === 3 && starsFor([y, y, y, n, n], [y, y, n, n, n], LEVELS[1]) === 2 && starsFor([y, y, y, n, n], [y, y, y, n, n], LEVELS[1]) === 1, 'stars: win, misses, goals let in');
    calm(0); S.mine = [n, n]; S.theirs = [y, y]; nextKick(); ok(game.result && !game.result.won, 'losing ends the level');

    // ---------- Robot: shoots for the corner away from the keeper and reaches for the ball after 0.28 s ----------
    function play(l, seed) {
      random = makeRandom(seed); startLevel(l); let k = 0, want = 0.66, left = true;
      while (game.state === 'playing' && k++ < 120 * 600) {
        if (S.phase === 'aim') {
          left = S.level.sway ? S.keeper.x > 240 : random() < 0.5;
          onPointer('move', (left ? GOAL.x + 36 : GOAL.x + GOAL.w - 36) - S.wind, GOAL.y + 34); want = 0.6 + random() * 0.14; strike();
        } else if (S.phase === 'power' && Math.abs(S.power - want) < 0.02 && S.meterT % 2 < 1) strike();
        else if (S.phase === 'save' && S.ball.t > 0.28) onPointer('move', S.ball.tx, S.ball.ty);
        updateGame(STEP);
      }
      return { stars: game.result ? game.result.stars : -1, text: game.result && game.result.reason };
    }
    for (let l = 0; l < 10; l++) { const r = [1, 2, 3, 4, 5, 6, 7, 8].map(s => play(l, s).stars); ok(r.every(a => a >= 0) && r.filter(a => a > 0).length >= 4 && r.some(a => a === 3), `level ${l + 1}: robot stars ${r.join(' ')}`); }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
