// Tests for 72 · Dune Convoy (run with: npm test -- 72-dune-convoy)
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
    game.silent = true;   // no sounds or particles while the robots play


    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const fresh = (l) => { releaseControls(); startLevel(l); S.foes = S.foes.filter((f) => f.type === 'C'); S.crates = []; S.hero.safeFor = 0; return S.hero; };

    // ---------- Hero ----------
    let h = fresh(0); keys.right = true; run(1); ok(h.x > 230 && h.face === 1, 'right walks'); keys.right = false;
    press(' '); ok(S.shots.length === 0, 'shots come with the next step'); run(0.05); ok(S.shots.length === 1 && S.shots[0].vx > 0, 'Space shoots'); releaseControls();
    press('ArrowUp'); run(0.2); ok(h.y < GROUND - 60, 'up jumps'); run(1); ok(h.y === GROUND && h.ground, 'and lands again'); releaseControls();
    h = fresh(0); onPointer('down', 300, 100); run(0.05); ok(S.shots[0].vy < 0 && S.shots[0].vx > 0, 'the mouse aims the shot'); onPointer('up', 300, 100); ok(!keys.fire, 'letting go stops');
    h = fresh(1); h.x = LEVELS[1].pits[0][0] + 40; h.y = GROUND; run(1.2); ok(S.lives === 2 && h.y === GROUND, 'a sinkhole costs a life and puts you back');
    h = fresh(0); S.shots.push({ x: h.x, y: h.y - 20, vx: 0, vy: 0, mine: false, r: 5, life: 1 }); run(0.02); ok(h.hp === 4 && h.safeFor > 1, 'a spark hurts, then there is a short shield');
    h.safeFor = 0; h.hp = 1; hurt(); ok(S.lives === 2 && h.hp === 5, 'no health left costs a life'); S.lives = 1; h.safeFor = 0; h.hp = 1; hurt(); ok(game.result && !game.result.won, 'no lives left loses the level');
    h = fresh(0); S.foes = [makeFoe('b', 260)]; keys.fire = true; run(1.5); ok(S.kills === 1 && S.score >= 100, 'shooting scraps a robot'); releaseControls();
    h = fresh(0); S.crates = [{ x: 160, gift: 'w', y: GROUND, hp: 2 }]; keys.fire = true; run(1); keys.fire = false; keys.right = true; run(1); ok(h.gun === 'w', 'a crate gives a fan shot'); releaseControls(); keys.fire = true; S.shots = []; h.cool = 0; run(0.02); ok(S.shots.length === 3, 'which fires three ways'); releaseControls();

    // ---------- Sandskipper ----------
    h = fresh(2); const car = S.buggies[0]; h.x = 100; boardOrLeave(); ok(!S.ride, 'too far away to climb in'); h.x = car.x - 10; press('ArrowDown'); ok(S.ride && hudValues()[0][0] === 'Armour', 'down climbs into the buggy'); releaseControls();
    h.safeFor = 0; hurt(); ok(S.ride.hp === 7 && h.hp === 5, 'the armour takes the damage');
    keys.fire = true; S.shots = []; h.cool = 0; run(0.02); ok(S.shots[0].dmg === 3, 'the cannon hits harder'); releaseControls();
    const scrap = S.kills; S.foes = [makeFoe('b', S.ride.x + 45)]; keys.right = true; run(0.5); ok(S.kills === scrap + 1 && S.ride.hp === 7, 'it runs small robots over'); releaseControls();
    press('ArrowDown'); ok(!S.ride && S.buggies.length === 1, 'and you can hop out again'); releaseControls(); run(1); h.x = S.buggies[0].x; boardOrLeave();
    S.ride.hp = 1; h.safeFor = 0; hurt(); ok(!S.ride && !S.buggies.length && h.safeFor > 1 && h.hp === 5, 'a wrecked buggy throws you out unharmed');

    // ---------- Boss and stars ----------
    h = fresh(4); h.x = S.level.len - 45; S.cam = S.level.len - W; updateGame(STEP); ok(game.state === 'playing', 'the beacon stays dark while the Grinder stands');
    hitFoe(S.boss, 999); h.x = S.level.len - 45; h.y = GROUND; updateGame(STEP); ok(game.result && game.result.won, 'scrap it and the level is won');
    ok(starsFor(0, 20, 30) === 3 && starsFor(1, 20, 30) === 2 && starsFor(1, 40, 30) === 1, 'stars: beacon, lives, time');

    // ---------- Robot player: walks on, shoots, jumps holes and sparks, takes the buggy ----------
    function play(l, seed) {
      releaseControls(); random = makeRandom(seed); startLevel(l); let n = 0;
      while (game.state === 'playing' && n++ < 120 * 300) {
        const o = body();
        if (!S.ride && o.ground && S.buggies.some((c) => Math.abs(c.x - o.x) < 40)) boardOrLeave();
        const b = S.boss && S.boss.hp > 0 && S.boss.awake ? S.boss : null;
        let go = 1;
        if (b && b.x - o.x < 270) go = b.x - o.x < 200 ? -1 : 0;
        // a tough robot close ahead: stop and shoot it first
        if (S.foes.some((f) => f.awake && f.type !== 'C' && f.type !== 'd' && f.x > o.x && f.x - o.x < (S.ride ? 40 : 130))) go = 0;
        keys.right = go > 0; keys.left = go < 0;
        if (go <= 0 && b) o.face = 1;
        keys.fire = true;
        const hole = go > 0 && !overPit(o.x) && [8, 16, 24].some((d) => overPit(o.x + d + (S.ride ? 8 : 0)));
        const spark = S.shots.some((s) => !s.mine && Math.abs(s.vx) > 60 && s.y > o.y - o.h - 6 && s.y < o.y && (s.x - o.x) * s.vx < 0 && Math.abs(s.x - o.x) - o.w / 2 < Math.abs(s.vx) * 0.22);
        const hopper = S.foes.some((f) => f.type === 'h' && f.vy !== 0 && Math.abs(f.x - o.x) < 70);
        if (o.ground && (hole || (spark && ![60, 100, 140].some((d) => overPit(o.x + d)) && ![60, 100].some((d) => overPit(o.x - d))) || hopper && !overPit(o.x + 130))) jump();
        updateGame(STEP);
      }
      releaseControls();
      return { stars: game.result ? game.result.stars : 0, t: Math.round(S.time), lost: S.lost };
    }
    for (let l = 0; l < 10; l++) { const r = [1, 2, 3, 4, 5].map((s) => play(l, s)); ok(r.every((a) => a.stars > 0) && r.some((a) => a.stars === 3), `level ${l + 1}: robot stars ${r.map((a) => a.stars).join(' ')}, seconds ${r.map((a) => a.t).join(' ')}, lives lost ${r.map((a) => a.lost).join(' ')} (par ${LEVELS[l].par})`); }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
