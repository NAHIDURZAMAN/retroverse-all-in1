// Tests for 136 · Bullseye Meadow (run with: npm test -- 136-bullseye-meadow)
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

    // ---------- Rules ----------
    ok(ringFor(0, 0, 100).points === 10 && ringFor(0, 0, 100).x && ringFor(15, 0, 100).points === 9 && ringFor(99, 0, 100).points === 1 && ringFor(101, 0, 100).points === 0, 'rings score 10 in the middle down to 1, and 0 outside');
    ok(dropFor(50, 0.5) > dropFor(50, 1) && dropFor(70, 1) > dropFor(30, 1), 'a weak or long shot drops more');
    ok(driftFor(50, 2, 1) > 0 && driftFor(50, -2, 1) < 0 && driftFor(50, 0, 1) === 0, 'the wind pushes the arrow its own way');
    ok(starsFor(LEVELS[0].goals[0] - 1, LEVELS[0]) === 0 && starsFor(LEVELS[0].goals[0], LEVELS[0]) === 1 && starsFor(LEVELS[0].goals[2], LEVELS[0]) === 3, 'stars follow the three score goals');
    ok(LEVELS.every(l => l.goals[0] < l.goals[1] && l.goals[1] < l.goals[2] && l.goals[2] <= l.arrows * 10), 'all goals rise and are reachable');

    // ---------- Controls ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    startLevel(0); press(' '); ok(S.draw === 'key', 'Space starts to draw');
    run(1.2); ok(S.power === 1, 'the bow reaches full draw'); keys.fire = false; run(0.02);
    ok(S.flight && S.left === 4, 'letting go of Space shoots one arrow'); run(2.5); ok(S.stuck.length === 1 && !S.flight, 'the arrow lands');
    startLevel(0); press(' '); run(0.1); keys.fire = false; run(0.02); ok(!S.flight && S.left === 5, 'a tiny draw shoots nothing');
    startLevel(0); const x0 = S.aim.x; press('ArrowRight'); ok(S.aim.x === x0 + 3, 'an arrow key nudges the sight'); run(0.3); keys.right = false; ok(S.aim.x > x0 + 15, 'holding it keeps moving');
    startLevel(0); onPointer('down', 200, 250, 'mouse', 1); ok(S.aim.x === 200 && S.draw === 'pointer', 'the mouse aims and draws'); onPointer('move', 260, 240, 'mouse', 1); ok(S.aim.x === 260, 'and keeps aiming'); run(1); onPointer('up', 260, 240, 'mouse', 1); ok(S.flight, 'releasing the button shoots');
    startLevel(0); onPointer('down', 100, 600, 'touch', 7); onPointer('move', 140, 580, 'touch', 7); ok(S.aim.x === CX + 40 && S.aim.y === CY - 20, 'a finger drags the sight without covering it');
    onPointer('up', 0, 0, 'touch', 9); ok(S.draw === 'pointer', 'another finger does not shoot'); onPointer('cancel', 140, 580, 'touch', 7); ok(!S.draw && S.left === 5, 'a cancelled touch shoots nothing');
    startLevel(0); press(' '); run(1); press('p'); ok(!S.draw, 'pausing lowers the bow'); press('p'); run(0.1); ok(S.left === 5, 'so nothing is shot on resume');
    startExtra(); ok(S.left === 12, 'the free range has 12 arrows');
    for (let i = 0; i < 12; i++) { startDraw('pointer'); run(1); loose(); run(3); }
    ok(game.state !== 'playing' && game.result.score === S.total && progress.extraBest === S.total, 'the free range ends and keeps the best score');

    // ---------- Robots play every level ----------
    const gauss = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
    const shootLevel = (l, error) => {
      startLevel(l);
      while (game.state === 'playing') {
        if (!S.flight && S.rest <= 0 && S.left > 0) {
          startDraw('pointer');
          const ex = gauss() * error, ey = gauss() * error;
          while (S.held < 1.2) updateGame(STEP);
          const L = S.level, at = targetAt(L, S.clock + (0.22 + L.dist * 0.006)), sway = swayAt(L, S.held, S.clock);
          moveAim(at.x - driftFor(L.dist, windAt(S.clock), 1) - sway.x + ex, at.y - dropFor(L.dist, 1) - sway.y + ey);
          loose();
        }
        updateGame(STEP);
      }
      return { total: S.total, stars: game.result.stars };
    };
    const summary = [];
    for (let l = 0; l < 10; l++) {
      let best = 0, passed = 0; const totals = [];
      random = makeRandom(50 + l); const sharp = shootLevel(l, 0);
      for (let g = 0; g < 8; g++) { random = makeRandom(900 * l + g); const r = shootLevel(l, LEVELS[l].radius * 0.3); totals.push(r.total); if (r.stars) passed++; best = Math.max(best, r.stars); }
      summary.push(`L${l + 1}: sharp ${sharp.total}, human-like ${totals.join('/')} goals ${LEVELS[l].goals.join('/')}`);
      ok(sharp.stars === 3 && passed >= 5, `level ${l + 1} can be won (perfect aim 3★, shaky aim passes ${passed} of 8)`);
    }
    T.out.push(summary.join(' | '));
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
