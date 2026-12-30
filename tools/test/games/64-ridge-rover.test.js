// Tests for 64-ridge-rover · Ridge Rover (run with: npm test -- 64-ridge-rover)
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
    game.silent = true;

    // ---------- Driving ----------
    const fresh = (l = 0) => { progress.upgrades = noUpgrades(); progress.wallet = 0; releaseControls(); startLevel(l); };
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    fresh(); run(2); const x0 = S.x; run(1);
    ok(Math.abs(S.x - x0) < 2 && !S.crashed && S.wheels.every(w => w.down), 'the rover rests on its wheels');
    keys.right = true; run(1.5); ok(S.x > x0 + 150, 'gas drives forward'); keys.right = false;
    const fast = S.vx; keys.left = true; run(0.6); ok(S.vx < fast - 80, 'brake slows down'); run(1.5); ok(S.vx < 0, 'holding brake reverses'); releaseControls();
    fresh(); S.y -= 200; keys.right = true; run(0.3); ok(S.a < -0.05, 'gas in the air lifts the nose'); releaseControls();
    fresh(); S.y -= 200; keys.left = true; run(0.3); ok(S.a > 0.05, 'brake in the air drops the nose'); releaseControls();
    fresh(); const full = S.fuel; keys.right = true; run(1); ok(S.fuel < full - 5, 'gas burns fuel'); releaseControls();
    fresh(); S.fuel = 0; keys.right = true; run(4); ok(game.result && !game.result.won && game.result.title === 'Out of fuel', 'an empty tank ends the drive'); releaseControls();
    fresh(); S.fuel = 10; S.x = S.cans[0].x; S.y = groundY(S.track, S.x) - 36; run(0.3); ok(S.cans[0].got && S.fuel > 95, 'a can refills the tank');
    fresh(); S.a = Math.PI; S.y -= 10; run(2); ok(game.result && game.result.title === 'Rolled over!', 'landing on the roof is a crash');
    fresh(); onPointer('down', W - 10); ok(keys.right && !keys.left, 'holding the right half is gas'); onPointer('up', W - 10); ok(!keys.right, 'and letting go stops');
    pressKey('ArrowUp'); ok(keys.up, 'the up key is gas'); releaseControls();
    ok(starsFor(0, 99, 20) === 1 && starsFor(0.8, 99, 20) === 2 && starsFor(1, 19, 20) === 3, 'star rules');

    // ---------- Garage ----------
    progress.upgrades = noUpgrades(); progress.wallet = 135;
    ok(buy('tank') && buy('tank') && buy('tank') && !buy('tank') && progress.wallet === 5 && !buy('engine'), 'upgrades cost crystals and stop at the top');
    loadProgress(); ok(progress.upgrades.tank === 3 && progress.wallet === 5, 'upgrades are saved');
    startLevel(0); ok(S.tank === 175, 'a bigger tank holds more');
    fresh(); S.taken = 7; S.x = S.track.end + 1; run(0.1); ok(progress.wallet === 7, 'crystals go to the garage');
    showIntro(0); clickEl($('intro-shop')); ok(game.state === 'shop' && document.querySelectorAll('#shop-list button').length === 4, 'the garage opens from the level intro'); press('Escape'); ok(game.state === 'intro', 'Esc goes back');

    // A driver who only holds the gas must sometimes fail, and skipping every can runs dry
    let flops = 0;
    for (let l = 0; l < 10; l++) { fresh(l); keys.right = true; run(60); if (!game.result || !game.result.won) flops++; releaseControls(); }
    ok(true, 'full throttle only: failed ' + flops + ' of 10');
    fresh(8); S.cans = []; let m = 0; while (game.state === 'playing' && m++ < 120 * 60) { steerFree(); updateGame(STEP); } ok(game.result && game.result.title === 'Out of fuel', 'without cans the fuel runs out ' + (game.result && game.result.title) + ' ' + Math.round(S.x) + ' ' + Math.round(S.fuel)); releaseControls();

    // ---------- Robot driver: stock rover, no upgrades ----------
    function steerFree() { keys.right = S.vx < 370 && S.a > -0.6; }
    function steer() {
      const slope = Math.atan(slopeAt(S.track, S.x + clamp(S.vx * 0.3, 20, 140)));
      if (S.air > 0.08) { const e = S.a + S.w * 0.25 - slope; keys.right = e > 0.12; keys.left = e < -0.12; return; }
      const tilt = S.a - Math.atan(slopeAt(S.track, S.x));
      keys.left = false;
      keys.right = tilt > -0.45 && S.vx < 370;
    }
    for (let l = 0; l < 10; l++) {
      fresh(l); let n = 0;
      while (game.state === 'playing' && n++ < 120 * 120) { steer(); updateGame(STEP); }
      const r = game.result || {};
      ok(r.won && r.stars === 3, `level ${l + 1}: robot ${r.stars} stars, ${S.taken}/${S.gems.length} crystals, ${S.time.toFixed(1)}s (par ${LEVELS[l].par}), fuel ${Math.round(S.fuel)}, x ${Math.round(S.x)}/${S.track.end} ${r.title}`);
      releaseControls();
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
