// Tests for 56 · Pocket Sprout (run with: npm test -- 56-pocket-sprout)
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

    // ---------- Needs and care ----------
    const run = (s) => { for (let i = 0; i < Math.round(s * 120) && game.state === 'playing'; i++) updateGame(STEP); };
    startLevel(0); run(2); ok(S.needs.every((v, i) => v < [62, 68, 58, 75][i]), 'every need slowly goes down');
    startLevel(0); S.needs[0] = 95; ok(care(0, 40) === 5 && S.grown === 5, 'only what was really gained counts as growth');
    startLevel(0); press('1'); ok(S.act.id === 'food', 'key 1 starts feeding'); press('1'); ok(!S.act, 'the same key stops it');
    startLevel(0); press('ArrowRight'); keys.right = false; press(' '); ok(S.act && S.act.id === 'clean', 'arrows and Space pick a care button');
    startLevel(0); onPointer('down', 420, BUTTON_Y + 20, 'touch'); ok(S.act.id === 'sleep', 'tapping a button starts it');
    S.needs[3] = 40; run(2); ok(S.needs[3] > 60 && S.grown > 20, 'sleeping brings rest back'); run(5); ok(!S.act, 'the sprout wakes when rested');
    startLevel(0); startActivity(0); S.act.drops = [{ x: S.act.x, y: BASKET_Y - 20, rot: false }]; S.act.next = 9; run(0.3); ok(S.needs[0] > 69, 'a caught berry feeds');
    S.act.drops = [{ x: S.act.x, y: BASKET_Y - 20, rot: true }]; const f = S.needs[0]; run(0.3); ok(S.needs[0] < f - 9, 'a rotten berry does not');
    keys.left = true; const bx = S.act.x; run(0.3); keys.left = false; ok(S.act.x < bx - 100, 'the basket moves with the arrows');
    startLevel(0); startActivity(1); const spot = S.act.spots[0]; onPointer('down', spot.x, spot.y, 'mouse'); run(0.9); ok(spot.dirt <= 0 && S.needs[1] > 70, 'the sponge scrubs mud away');
    startLevel(0); startActivity(2); S.act.t = 0.75; hitBall(); ok(S.needs[2] > 70 && S.act.done, 'a ball hit inside the ring is fun');
    startLevel(0); startActivity(2); S.act.t = 0.2; press(' '); ok(S.needs[2] === 58, 'too soon counts for nothing'); keys.fire = false;
    startLevel(3); run(15); ok(!!S.bug, 'a bug arrives'); const food = S.needs[0]; run(2); ok(food - S.needs[0] > 7, 'and eats'); press('b'); ok(!S.bug, 'B shoos it');
    startLevel(4); S.time = 14; ok(raining(), 'showers come');
    startLevel(0); S.needs = [0, 50, 50, 50]; run(4); ok(S.wilt > 0.3 && game.state === 'playing', 'an empty need makes it wilt');
    run(8); ok(game.result && !game.result.won, 'left too long, the level is lost');
    ok(starsFor(30, 40, 50) === 3 && starsFor(10, 40, 50) === 2 && starsFor(10, 60, 50) === 1, 'stars: growth, needs, time');

    // Doing nothing never wins
    for (let l = 0; l < 10; l++) { startLevel(l); run(200); ok(game.result && !game.result.won, `level ${l + 1}: doing nothing loses`); }

    // ---------- Robot: cares for the lowest need, with the same controls as a player ----------
    function play(l) {
      startLevel(l); let n = 0;
      while (game.state === 'playing' && n++ < 120 * 400) {
        if (S.bug) shooBug();
        if (!S.act && n % 36 === 0) {
          let low = 0; S.needs.forEach((v, i) => { if (v < S.needs[low]) low = i; });
          startActivity(low);
        }
        const a = S.act;
        // leave a long activity when something else is getting urgent
        if (a && a.id === 'sleep' && Math.min(...S.needs.slice(0, 3)) < 40 && S.needs[3] > 50) startActivity(3);
        if (a && a.id === 'food') { const d = a.drops.filter((x) => !x.rot && x.y < BASKET_Y).sort((p, q) => q.y - p.y)[0]; const bad = a.drops.find((x) => x.rot && x.y > BASKET_Y - 60 && Math.abs(x.x - a.x) < 55); S.pointer = { x: bad ? (bad.x > W / 2 ? bad.x - 80 : bad.x + 80) : d ? d.x : a.x }; }
        if (a && a.id === 'clean') { const s = a.spots.find((x) => x.dirt > 0); if (s) S.pointer = s; }
        if (a && a.id === 'fun' && inRing(a.t) && n % 6 === 0) hitBall();
        updateGame(STEP);
      }
      return { stars: game.result ? game.result.stars : 0, t: Math.round(S.time), low: Math.round(S.lowest) };
    }
    for (let l = 0; l < 10; l++) { const r = play(l); ok(r.stars === 3, `level ${l + 1}: robot ${r.stars} stars in ${r.t} s (par ${LEVELS[l].par}), lowest need ${r.low}`); }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
