// Tests for 144 · River Regatta (run with: npm test -- 144-river-regatta)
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

    // ---------- The river ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const clear = () => { startLevel(0); S.things = []; S.creeks = []; S.countdown = 0; S.x = laneAt(0); S.rivals.forEach((r) => { r.dist = -2000; }); };
    startLevel(3); const a = JSON.stringify([S.things, S.creeks]); startLevel(3); ok(a === JSON.stringify([S.things, S.creeks]), 'a race is the same river every time');
    ok(LEVELS.every(l => { setupLevel(l); return S.things.every(t => t.type === 'log' || Math.abs(t.x - laneAt(t.d)) >= 39); }), 'no rock or whirlpool sits on the fast ribbon');
    ok(LEVELS.every(l => { setupLevel(l); for (let d = 0; d < S.length; d += 40) { const c = centerAt(d); if (c - S.half < 0 || c + S.half > W || Math.abs(laneAt(d) - c) > S.half - 30) return false; } return true; }), 'every river and its ribbon stay on the screen');
    startLevel(0); run(1); ok(S.dist === 0 && S.time === 0, 'the boats wait for the start');
    clear(); run(2); ok(S.dist > 300 && S.time > 1.9, 'the boat rows forward');
    ok(flowAt(laneAt(1000), 1000) > flowAt(laneAt(1000) + 80, 1000) + 50, 'the ribbon is faster water');
    clear(); const x0 = S.x; keys.right = true; run(0.5); keys.right = false; ok(S.x > x0 + 60, 'right arrow steers right');
    clear(); keys.up = true; run(1.5); const fast = S.speed; ok(S.stamina < 0.5, 'rowing hard uses stamina'); keys.up = false; keys.down = true; run(1.5); keys.down = false; ok(fast > S.speed + 80, 'rowing hard is faster than slowing');
    clear(); onPointer('down', 400, 500, 'touch'); run(1); ok(S.x > 300, 'the boat follows a finger'); onPointer('up', 400, 500, 'touch'); ok(S.pointer === null, 'lifting the finger lets go');
    clear(); S.things = [{ type: 'rock', d: 40, x: S.x, r: 14 }]; run(0.5); ok(S.hull === 2, 'a rock dents the hull');
    clear(); S.creeks = [{ d: 0, len: 900, push: 90 }]; const x1 = S.x; run(1); ok(S.x > x1 + 60, 'a side stream pushes the boat');
    clear(); S.things = [{ type: 'pool', d: 40, x: S.x + 30 }]; const x2 = S.x; run(0.5); ok(S.x > x2 + 5, 'a whirlpool drags you in');
    clear(); S.x = 0; updateGame(STEP); ok(S.bank && Math.abs(S.x - centerAt(S.dist)) <= S.half, 'the banks hold the boat in the river');
    clear(); S.hull = 1; S.things = [{ type: 'rock', d: 20, x: S.x, r: 14 }]; run(0.3); ok(game.result && !game.result.won, 'the third dent sinks the boat');
    clear(); S.dist = S.length - 5; run(0.2); ok(game.result && game.result.stars === 3, 'first with no dents earns 3 stars');
    clear(); S.rivals.forEach(r => { r.done = 1; }); S.dist = S.length - 5; run(0.2); ok(game.result && !game.result.won, 'last place does not clear the race');
    ok(starsFor(1, 2) === 2 && starsFor(3, 3) === 2 && starsFor(3, 1) === 1 && starsFor(4, 3) === 0, 'stars: place and hull');
    const idle = LEVELS.map((l, i) => { startLevel(i); run(120); return game.result && game.result.title; });
    ok(!idle.includes('You win!'), 'doing nothing wins no race: ' + idle.join(', '));

    // ---------- Robot: tries a few lines in its head, then steers for the best one with the arrow keys ----------
    const steerFor = (offset) => {
      const aim = clamp(laneAt(S.dist + 50) + offset, centerAt(S.dist + 50) - S.half + 16, centerAt(S.dist + 50) + S.half - 16);
      keys.left = S.x > aim + 4; keys.right = S.x < aim - 4;
    };
    function choose(before) {
      const real = S;
      let best = before, dents = 9;
      for (const offset of [0, before, -20, 20, -40, 40, -65, 65, -95, 95, -130, 130, -10, 10, -30, 30, -52, 52]) {
        S = structuredClone(real); S.hull = 99;
        for (let i = 0; i < 200 && S.dist < S.length - 40; i++) { steerFor(offset); updateGame(STEP); }
        const hit = 99 - S.hull;
        S = real;
        if (hit < dents) { dents = hit; best = offset; }
        if (!hit) break;
      }
      return best;
    }
    function robot(level) {
      startLevel(level); let n = 0, offset = 0;
      while (game.state === 'playing' && n++ < 120 * 200) {
        keys.up = S.stamina > 0.05;
        if (n % 10 === 1 && S.countdown <= 0) offset = choose(offset);
        steerFor(offset);
        updateGame(STEP);
      }
      keys.left = keys.right = keys.up = false;
      return { stars: game.result && game.result.stars, time: S.time, hull: S.hull, place: game.result && game.result.title };
    }
    for (let l = 0; l < 10; l++) {
      const r = robot(l);
      ok(r.stars === 3, `level ${l + 1}: the robot gets ${r.stars} stars, ${r.place}, ${r.time.toFixed(1)} s, hull ${r.hull}`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
