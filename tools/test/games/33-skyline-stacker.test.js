// Tests for 33 · Skyline Stacker (run with: npm test -- 33-skyline)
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

    // ---------- Crane and tower ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    /** Puts a floor so that it lands `off` pixels beside the top of the tower. */
    const put = (off) => {
      S.wait = 0; S.falling = null;
      const u = support();
      S.falling = { x0: u.x + off, x: u.x + off, h: towerHeight(), from: towerHeight(), t: 0, T: 0, wind: 0, at: S.time, w: widthOf(S.built), color: PALETTE[0] };
      return land();
    };
    startLevel(0); const x0 = hookX(); run(0.5); ok(Math.abs(hookX() - x0) > 30, 'the hook swings');
    ok(drop() && !drop(), 'only one floor falls at a time'); run(1.5); ok(!S.falling && (S.floors.length === 1 || S.lives === 2), 'a dropped floor arrives');
    startLevel(0); run(1); press(' '); ok(!!S.falling, 'Space drops'); startLevel(0); press('ArrowDown'); ok(!!S.falling, 'so does the down arrow');
    startLevel(0); onPointer('down'); ok(!!S.falling, 'and a click or tap');
    startLevel(4); run(1.3); const p = predict(); drop(); const at = S.falling.at + S.falling.T; const x = S.falling.x0 + 0.5 * S.falling.wind * S.falling.T ** 2; ok(Math.abs(x - p.x) < 0.01 && Math.abs(at - (S.falling.at + p.T)) < 0.01 && Math.abs(S.falling.wind) > 20, 'wind pushes a falling floor, and the landing can be foreseen');
    startLevel(0); ok(put(4) === 'perfect' && S.floors[0].x === BASE.x && S.perfect === 1, 'a floor close to the centre snaps into place');
    ok(put(30) === 'landed' && S.floors[1].x === BASE.x + 30 && S.wobble > 0, 'an off-centre floor stays where it lands and makes the tower rock');
    ok(put(120) === 'miss' && S.lives === 2 && S.floors.length === 2, 'a floor more than half over the edge falls off');
    startLevel(0); put(0); let last = ''; for (let i = 0; i < 6 && last !== 'topple'; i++) { S.wobble = 0; last = put(45); }
    ok(last === 'topple' && S.lives === 2 && S.floors.length >= 1 && weakFloor() === -1 && S.debris.length > 0, 'a leaning tower topples down to the part that can stand');
    startLevel(0); put(200); put(200); put(200); ok(game.result && !game.result.won, 'three lost floors close the site');
    startLevel(0); for (let i = 0; i < 8; i++) put(0); ok(game.result && game.result.won && game.result.stars === 3, 'all floors, none lost and enough perfect drops give 3 stars');
    ok(starsFor(0, 2, LEVELS[0]) === 3 && starsFor(1, 2, LEVELS[0]) === 2 && starsFor(1, 0, LEVELS[0]) === 1, 'stars: height, no losses, perfect drops');
    startExtra(); for (let i = 0; i < 30; i++) put(0); ok(game.state === 'playing' && S.floors.length === 30, 'the sky has no limit');

    // ---------- Robot: waits until the floor would land near the middle, then presses Space ----------
    // slip: how many seconds early or late the robot's finger may be, like a person's
    function play(l, seed, slip) {
      random = makeRandom(seed); startLevel(l);
      S.swing = rand(0, 6); S.time = rand(0, 10);
      let n = 0, waited = 0, pressIn = null;
      while (game.state === 'playing' && n++ < 120 * 600) {
        if (!S.falling && S.wait <= 0 && S.cam > Math.max(0, towerHeight() - 4 * FH) - 3) {
          waited += STEP;
          // aim a little back towards the middle of the foundation to straighten the tower
          const lean = support().x - BASE.x;
          const aim = Math.abs(lean) > 24 ? -Math.sign(lean) * 14 : 0;
          const off = predict().off - aim;
          if (pressIn === null && Math.abs(off) < (waited < 8 ? 6 : 22)) pressIn = slip ? rand(0, slip * 2) : 0;
          if (pressIn !== null && (pressIn -= STEP) <= 0) { press(' '); pressIn = null; waited = 0; }
        }
        updateGame(STEP);
      }
      return { stars: game.result ? game.result.stars : 0, floors: S.floors.length, perfect: S.perfect };
    }
    for (let l = 0; l < 10; l++) {
      const sharp = [1, 2, 3, 4, 5].map(s => play(l, s, 0));
      const shaky = [1, 2, 3, 4, 5].map(s => play(l, s, 0.05));
      ok(sharp.every(a => a.stars > 0) && sharp.some(a => a.stars === 3), `level ${l + 1}: robot stars ${sharp.map(a => a.stars).join(' ')}, perfect ${sharp.map(a => a.perfect).join(' ')} (par ${LEVELS[l].par})`);
      ok(shaky.filter(a => a.stars > 0).length >= 3, `level ${l + 1}: a shaky robot (±50 ms) gets stars ${shaky.map(a => a.stars).join(' ')}, perfect ${shaky.map(a => a.perfect).join(' ')}`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
