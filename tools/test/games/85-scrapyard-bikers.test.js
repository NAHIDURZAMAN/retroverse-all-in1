// Tests for 85 · Scrapyard Bikers (run with: npm test -- 85-scrapyard-bikers)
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

    // ---------- Riding ----------
    const run = (s) => { for (let i = 0; i < Math.round(s * 120) && game.state === 'playing'; i++) updateGame(STEP); };
    const alone = (l = 0) => { startLevel(l); S.count = 0; S.rivals = []; S.junk = []; S.track = S.track.map(s => ({ ...s, curve: 0 })); };
    ok(LEVELS.every(l => l.road.length > 3 && THEMES[l.theme] && l.rivals <= NAMES.length && l.rivals <= SHIRTS.length), 'every race has a road, a sky and named riders');
    startLevel(0); run(1); ok(S.me.z === 0 && S.count > 0, 'a countdown comes first'); run(2); ok(S.me.z > 0, 'then everyone rides');
    alone(); run(3); ok(Math.round(S.me.v) === VMAX, 'the throttle is always open');
    keys.down = true; run(1); keys.down = false; ok(S.me.v < VMAX * 0.4, 'down brakes');
    alone(); run(2); keys.right = true; run(0.3); keys.right = false; ok(S.me.x > 0.3, 'right steers right');
    alone(); onPointer('move', 60, 500, 'mouse'); run(3); ok(S.me.x < -0.8, 'the bike follows the pointer');
    alone(); S.me.x = 1.4; run(3); ok(S.me.v < VMAX * 0.5, 'the scrap beside the road is slow');
    alone(); S.track = S.track.map(s => ({ ...s, curve: 4 })); run(3.5); ok(S.me.x < -0.8, 'bends push you outwards');
    alone(); run(2); S.junk = [{ z: S.me.z + 300, x: S.me.x, type: 'drum', hit: false }]; run(0.2); ok(S.me.v < VMAX * 0.7 && S.me.balance < 70 && S.junk[0].hit, 'a drum costs speed and balance');
    alone(); run(2); S.junk = [{ z: S.me.z + 300, x: S.me.x, type: 'oil', hit: false }]; run(0.2); ok(Math.abs(S.me.x) > 0.02, 'oil makes the bike wander');

    // ---------- Shoving ----------
    const pair = (l = 0) => { startLevel(l); S.count = 0; S.junk = []; S.rivals = [S.rivals[0]]; const r = S.rivals[0]; S.me.z = 3000; S.me.v = r.v = 4000; r.z = 3000; r.x = 0.35; return r; };
    let r = pair(); press(' '); ok(r.balance === 35 && r.push > 0 && S.me.swing > 0, 'Space shoves the rider beside you');
    S.cool = 0; press(' '); ok(r.down > 0 && S.kos === 1, 'a second shove knocks them off'); run(2.6); ok(r.down <= 0 && r.balance === LEVELS[0].grit && r.safe > 0, 'they get up again');
    r = pair(); r.z += 900; ok(!shove() && r.balance === 100, 'too far to reach');
    r = pair(); onPointer('down', 300, 500, 'mouse'); ok(r.balance === 35, 'a click shoves');
    r = pair(); onPointer('down', 300, 500, 'touch'); onPointer('up', 300, 500, 'touch'); ok(r.balance === 35, 'a tap shoves');
    r = pair(6); r.wind = 0.1; r.think = 99; run(0.2); ok(S.me.balance < 70, 'rivals shove back');
    r = pair(6); r.wind = 0.3; shove(); ok(r.wind === 0, 'shoving first spoils their swing');
    r = pair(); hurt(S.me, 200, 1, true); ok(S.me.down > 0 && S.falls === 1 && !shove(), 'you can be knocked off too');
    ok(starsFor(1, 1, LEVELS[0]) === 3 && starsFor(3, 0, LEVELS[0]) === 1 && starsFor(2, 1, LEVELS[0]) === 2 && starsFor(4, 5, LEVELS[0]) === 0, 'stars: podium, win, knock-offs');
    alone(); S.me.z = S.length - 10; S.me.v = VMAX; run(0.1); ok(game.result && game.result.won && game.result.stars === 2, 'crossing the line first');
    startLevel(0); S.count = 0; S.me.z = S.length - 10; S.me.v = VMAX; for (const q of S.rivals) q.done = 1; run(0.1); ok(game.result && !game.result.won, 'last place is not enough');

    // ---------- Robot: dodges junk, steers beside riders that are just ahead and shoves them ----------
    function play(l, seed) {
      random = makeRandom(seed); startLevel(l); let k = 0;
      while (game.state === 'playing' && k++ < 120 * 300) {
        const me = S.me;
        let goal = 0;
        const prey = S.rivals.filter(q => q.down <= 0 && q.z - me.z > -250 && q.z - me.z < 1200).sort((a, b) => a.z - b.z)[0];
        if (prey) goal = clamp(prey.x + (prey.x > 0 ? -0.36 : 0.36), -0.9, 0.9);
        const junk = S.junk.find(j => !j.hit && j.z > me.z && j.z - me.z < 2200 && Math.abs(j.x - goal) < 0.3);
        if (junk) goal = junk.x > 0 ? junk.x - 0.42 : junk.x + 0.42;
        S.pointer = goal;
        // Still hunting: brake to stay beside the prey instead of riding past
        keys.down = !!prey && S.kos < S.level.ko && prey.z - me.z < 150 && me.v > prey.v - 300 && S.length - me.z > 6000;
        if (S.rivals.some(q => q.down <= 0 && beside(me, q))) shove();
        updateGame(STEP);
      }
      keys.down = false;
      return { stars: game.result ? game.result.stars : -1, place: S.place, kos: S.kos, t: Math.round(S.time) };
    }
    for (let l = 0; l < 10; l++) { const res = [1, 2, 3, 4, 5, 6].map(s => play(l, s)); ok(res.every(a => a.stars >= 0) && res.filter(a => a.stars > 0).length >= 3 && res.some(a => a.stars === 3), `level ${l + 1}: stars ${res.map(a => a.stars).join(' ')}, places ${res.map(a => a.place).join(' ')}, off ${res.map(a => a.kos).join(' ')}, ${res[0].t} s`); }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
