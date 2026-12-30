// Tests for 145 · Cave Copter (run with: npm test -- 145-cave-copter)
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

    // ---------- The caves ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const clear = () => { startLevel(0); S.spikes = []; S.gates = []; S.bats = []; S.winds = []; S.started = true; };
    const rocks = () => JSON.stringify([S.spikes, S.gates, S.bats, S.winds, S.crystals]);
    startLevel(8); const a = rocks(); startLevel(8); ok(a === rocks(), 'a cave is the same every time');
    ok(LEVELS.every(l => { setupLevel(l); for (let d = 0; d < S.length; d += 10) { const [t, b] = wallsAt(d); const y = pathAt(d); if (y - t < 60 || b - y < 60 || t < 0 || b > H) return false; } return true; }), 'every cave has room to fly all the way');
    ok(LEVELS.every(l => { setupLevel(l); return S.spikes.every(s => Math.abs(s.tip - pathAt(s.d)) >= 41) && S.spikes.length >= (l.spikes || 0) * 0.7 && S.gates.every(g => g.open / 2 - g.amp > 25); }), 'spikes and jaws leave the safe line clear');
    startLevel(0); run(1); ok(S.dist === 0 && S.y === 280, 'the copter hovers until the first press');
    clear(); keys.fire = true; run(0.5); keys.fire = false; ok(S.y < 250 && S.vy < 0, 'holding climbs');
    clear(); run(0.5); ok(S.y > 310 && S.vy > 0, 'letting go sinks');
    for (const k of [' ', 'ArrowUp', 'w', 'Enter']) { clear(); press(k); run(0.3); ok(S.y < 280, `the ${k === ' ' ? 'Space' : k} key climbs`); document.dispatchEvent(new KeyboardEvent('keyup', { key: k })); ok(!holding(), 'and letting the key go stops it'); }
    clear(); onPointer('down', 1, 1, 'touch'); run(0.3); ok(S.y < 280, 'a held finger or mouse climbs'); onPointer('up', 1, 1, 'touch'); ok(!holding(), 'and releasing stops it');
    clear(); onPointer('down', 1, 1, 'touch'); pauseGame(); ok(!S.touch, 'pausing lets go of the controls');
    clear(); run(1.5); ok(S.hull === 2 && S.safe > 0, 'touching the floor costs a heart');
    clear(); S.spikes = [{ d: S.dist + 5, top: false, tip: 260, w: 20 }]; run(0.05); ok(S.hull === 2, 'a spike bumps');
    clear(); S.bats = [{ d: 0, off: 0, phase: 0 }]; updateGame(STEP); ok(S.hull === 2, 'a bat bumps');
    clear(); S.gates = [{ d: 0, phase: 0, rate: 0, open: 20, amp: 0 }]; updateGame(STEP); ok(S.hull === 2, 'stone jaws bump');
    clear(); S.winds = [{ d: 0, len: 900, push: -600 }]; run(0.3); ok(S.y < 280, 'a warm draught lifts');
    clear(); S.crystals = [{ d: 2, y: 280 }]; run(0.1); ok(S.got === 1, 'crystals are gathered');
    clear(); S.hull = 1; run(3); ok(game.result && !game.result.won, 'the third bump ends the flight');
    clear(); S.dist = S.length - 1; S.y = pathAt(S.length); run(0.1); ok(game.result && game.result.won, 'reaching the pad wins');
    ok(starsFor(8, 10, 3) === 3 && starsFor(7, 10, 3) === 2 && starsFor(0, 10, 1) === 1, 'stars: arrive, crystals, no bumps');

    // ---------- Robot: holds and lets go to follow the crystals ----------
    function robot(level) {
      startLevel(level); S.started = true; let n = 0;
      while (game.state === 'playing' && n++ < 120 * 200) {
        const next = S.crystals.find((c) => !c.gone && c.d > S.dist - 5 && c.d - S.dist < 90);
        const aim = next ? next.y : pathAt(S.dist + S.level.speed * 0.15);
        keys.fire = S.y + S.vy * 0.2 > aim;
        updateGame(STEP);
      }
      keys.fire = false;
      return { stars: game.result && game.result.stars, got: S.got, all: S.crystals.length, hull: S.hull, time: S.time };
    }
    for (let l = 0; l < 10; l++) {
      const r = robot(l);
      ok(r.stars === 3, `level ${l + 1}: the robot gets ${r.stars} stars, ${r.got}/${r.all} crystals, hull ${r.hull}, ${r.time.toFixed(1)} s`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
