// Tests for 128 · Sky Shield (run with: npm test -- 128-sky-shield)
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

    // ---------- Flares, bursts and stones ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const quiet = (l = 0) => { startLevel(l); S.next = 1e9; };
    const stone = (kind, x, y) => addRock(kind, x, y, { x }, 40);
    quiet(); ok(townsLeft() === 6 && flaresLeft() === 24 && S.lamps.length === 3, 'six towns and three lamps with 8 flares each');
    onPointer('down', 60, 200, 'touch'); ok(S.lamps[0].ammo === 7 && S.flares.length === 1, 'a tap fires from the nearest lamp');
    run(0.85); ok(!S.flares.length && S.bursts.length === 1 && S.bursts[0].r > 20, 'the flare bursts where you tapped'); run(1.2); ok(!S.bursts.length, 'the burst fades');
    quiet(); S.aim = { x: 240, y: 300 }; press(' '); ok(S.lamps[1].ammo === 7, 'Space fires at the sight');
    keys.left = true; run(0.3); keys.left = false; ok(S.aim.x < 180, 'arrows move the sight');
    quiet(); S.lamps[0].ammo = 0; fire(20, 200); ok(S.lamps[1].ammo === 7, 'an empty lamp passes the job on');
    quiet(); S.lamps.forEach((l) => { l.ammo = 0; }); ok(!fire(100, 100) && !S.flares.length, 'no flares, no shot');
    quiet(); let r = stone('s', 200, 300); addBurst(200, 315, BURST); run(0.4); ok(!S.rocks.length && S.score === 50, 'a burst breaks a stone');
    quiet(); r = stone('i', 200, 300); addBurst(200, 310, BURST); run(1); ok(S.rocks.length === 1 && r.hp === 1, 'iron survives one burst'); addBurst(r.x, r.y + 10, BURST); run(0.4); ok(!S.rocks.length, 'but not a second');
    quiet(); stone('s', 200, 300); stone('s', 200, 326); addBurst(200, 285, BURST); run(1); ok(!S.rocks.length, 'a broken stone bursts too, so chains happen');
    quiet(); r = stone('e', 200, 200); r.splitY = 201; run(0.1); ok(S.rocks.length === 3 && S.rocks.every((k) => k.kind === 'f'), 'an ember splits in three');
    quiet(); r = stone('w', 200, 100); const xs = []; for (let i = 0; i < 6; i++) { run(0.6); xs.push(r.x); } ok(Math.max(...xs) - Math.min(...xs) > 20, 'wisps sway');
    quiet(); stone('s', TOWNS[1].x, GROUND - 12); run(0.3); ok(townsLeft() === 5 && !S.towns[1].alive, 'a stone that lands darkens a town');
    quiet(); stone('s', LAMPS[0].x, GROUND - 12); run(0.3); ok(!S.lamps[0].alive && flaresLeft() === 16 && townsLeft() === 6, 'or knocks out a lamp');
    quiet(); S.towns.forEach((t, i) => { t.alive = i < 3; }); stone('s', TOWNS[0].x, GROUND - 12); run(0.3); ok(game.result && !game.result.won, 'fewer than three towns: the level is lost');
    quiet(); S.spawned = S.level.rocks; run(0.1); ok(game.result && game.result.stars === 3, 'a clear sky wins');
    ok(starsFor(6, 9, 9) === 3 && starsFor(5, 9, 9) === 2 && starsFor(5, 1, 9) === 1 && starsFor(2, 9, 9) === 0, 'stars: clear, towns, flares');

    // ---------- Robot: fires where each stone is going to be, at most 4 times a second ----------
    function play(l, seed) {
      random = makeRandom(seed); startLevel(l); let n = 0, wait = 0; const aimed = new Map();
      while (game.state === 'playing' && n++ < 120 * 400) {
        if ((wait -= STEP) <= 0) {
          for (const rock of [...S.rocks].sort((a, b) => b.y - a.y)) {
            const shots = (aimed.get(rock) || []).filter((t) => t > S.time);
            if (shots.length >= rock.hp || rock.y < 50) continue;
            let spot = null;
            for (let t = 0.1; t < 4 && !spot; t += 0.03) {
              const p = rockAt(rock, rock.age + t);
              const lamp = S.lamps.filter((k) => k.alive && k.ammo > 0).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
              if (!lamp || p.y > GROUND - 60 || (rock.splitY && p.y > rock.splitY - 8)) break;
              if (Math.hypot(p.x - lamp.x, p.y - (GROUND - 26)) / FLARE_SPEED + 0.2 <= t) spot = { p, t };
            }
            if (spot && fire(spot.p.x, spot.p.y)) { shots.push(S.time + spot.t + 0.5 + shots.length * 0.3); aimed.set(rock, shots); wait = 0.25; break; }
          }
        }
        updateGame(STEP);
      }
      return { stars: game.result ? game.result.stars : 0, flares: flaresLeft(), towns: townsLeft() };
    }
    for (let l = 0; l < 10; l++) { const res = [1, 2, 3, 4, 5].map((s) => play(l, s)); ok(res.every((a) => a.stars > 0) && res.some((a) => a.stars === 3), `level ${l + 1}: robot stars ${res.map((a) => a.stars).join(' ')}, towns ${res.map((a) => a.towns).join(' ')}, flares ${res.map((a) => a.flares).join(' ')} (spare ${LEVELS[l].spare})`); }
    for (let l = 0; l < 10; l++) { random = makeRandom(3); startLevel(l); run(200); ok(game.result && !game.result.won, `level ${l + 1} is lost if you do nothing`); }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
