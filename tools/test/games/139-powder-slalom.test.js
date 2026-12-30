// Tests for 139 · Powder Slalom (run with: npm test -- 139-powder-slalom)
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

    // ---------- The mountain ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const clear = () => { startLevel(0); S.things = []; S.gates = []; };
    const meet = (thing, air) => { clear(); S.speed = 240; S.dist = 1000; S.air = air || 0; S.things = [{ d: 1010, x: 240, s: 1, v: 0, ...thing }]; run(0.15); };
    startLevel(3); const a = JSON.stringify([S.gates, S.things]); startLevel(3); ok(a === JSON.stringify([S.gates, S.things]), 'a run is the same mountain every time');
    ok(LEVELS.every(l => { setupLevel(l); return S.gates.length >= 6 && S.gates.every((g, i) => !i || Math.abs(g.x - S.gates[i - 1].x) <= (g.d - S.gates[i - 1].d) * 0.6); }), 'every gate can be reached from the one before');
    ok(LEVELS.every(l => { setupLevel(l); return S.things.every(t => (t.type !== 'pine' && t.type !== 'rock') || Math.abs(t.x - lineAt(S.line, t.d)) >= 34); }), 'no pine or rock stands on the clean line');
    clear(); run(1); ok(S.dist > 80 && S.x === 240, 'the skier slides straight down');
    clear(); run(1); keys.right = true; run(0.5); keys.right = false; ok(S.x > 260 && S.heading > 0.5, 'right arrow steers right');
    clear(); run(2); const straight = S.speed; keys.right = true; run(0.6); keys.right = false; ok(S.speed < straight * 0.85, 'across the slope is slower');
    clear(); keys.down = true; run(2); const fast = S.speed; keys.down = false; keys.up = true; run(2); keys.up = false; ok(fast > straight * 1.2 && S.speed < straight * 0.6, 'tucking is faster, braking slower');
    clear(); onPointer('down', 100, 400, 'touch'); run(1.5); ok(Math.abs(S.x - 100) < 25, 'the skier follows a finger'); onPointer('up', 100, 400, 'touch'); ok(S.pointer === null && S.air === 0, 'lifting the finger lets go, without jumping');
    clear(); onPointer('down', 300, 400, 'mouse'); ok(S.air > 0, 'a mouse click jumps');
    clear(); press(' '); ok(S.air > 0, 'Space jumps'); run(0.8); ok(S.air <= 0, 'and lands again');
    meet({ type: 'pine' }); ok(S.hearts === 2 && S.down > 0, 'a pine knocks you over');
    meet({ type: 'pine' }, 0.5); ok(S.hearts === 2, 'pines are too tall to jump');
    for (const type of ['log', 'rock', 'rider']) { meet({ type }); const hit = S.hearts; meet({ type }, 0.5); ok(hit === 2 && S.hearts === 3, type + ': a fall on the ground, safe when jumping'); }
    meet({ type: 'ramp' }); ok(S.air > 0.7 && S.ramp, 'a ramp throws you high'); run(1.2); ok(S.bonus === 150, 'landing earns a bonus');
    meet({ type: 'flake' }); ok(S.flakes === 1, 'snowflakes are collected');
    clear(); S.hearts = 1; meet; S.speed = 240; S.dist = 1000; S.things = [{ type: 'pine', d: 1010, x: 240, s: 1 }]; run(0.2); ok(game.result && !game.result.won, 'the third fall ends the run');
    clear(); S.gates = [{ d: 50, x: 240, w: 100, state: 0 }, { d: 100, x: 400, w: 80, state: 0 }]; run(1.5); ok(S.gates[0].state === 1 && S.gates[1].state === 2 && S.penalty === PENALTY, 'a missed gate costs ' + PENALTY + ' seconds');
    clear(); S.things = [{ type: 'ice', d: 0, x: 240 }]; updateGame(STEP); ok(S.onIce, 'ice is noticed');
    clear(); S.dist = S.length - 5; S.speed = 240; run(0.3); ok(game.result && game.result.won && game.result.stars === 3, 'crossing the finish line wins');
    ok(starsFor(0, 20, 23) === 3 && starsFor(1, 20, 23) === 2 && starsFor(1, 25, 23) === 1, 'stars: finish, gates, time');

    // ---------- Robot: follows the clean line with the arrow keys and jumps what is in the way ----------
    function robot(level, tuck = false) {
  startLevel(level); let n = 0;
  while (game.state === 'playing' && n++ < 120 * 200) {
    const aim = lineAt(S.line, S.dist + 60);
    const want = clamp(Math.atan((aim - S.x) / 45), -1.15, 1.15);
    keys.left = S.heading > want + 0.04; keys.right = S.heading < want - 0.04; keys.down = tuck;
    if (S.things.some((t) => ['log', 'rock', 'rider'].includes(t.type) && t.d - S.dist > 0 && t.d - S.dist < S.speed * 0.2 && Math.abs(t.x - S.x) < (t.type === 'log' ? 62 : t.type === 'rider' ? 45 : 20))) jump();
    updateGame(STEP);
  }
  keys.left = keys.right = keys.down = false;
  return { stars: game.result && game.result.stars, time: totalTime(), hearts: S.hearts, missed: S.gates.filter((g) => g.state === 2).length, gates: S.gates.length, things: S.things.length };
}

    for (let l = 0; l < 10; l++) {
      const r = robot(l);
      ok(r.stars === 3 && r.missed === 0, `level ${l + 1}: the robot gets ${r.stars} stars, ${r.gates} gates, ${r.time.toFixed(1)} s (par ${LEVELS[l].par}), ${r.hearts} hearts left`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
