// Tests for 148 · Brigade Heroes (run with: npm test -- 148-brigade-heroes)
(async function () {
  try {
    // ---------- Screens, saving and pausing ----------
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
    const frozen = JSON.stringify(S); await sleep(120);
    ok(JSON.stringify(S) === frozen, 'nothing moves while paused');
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

    // ---------- Levels ----------
    ok(LEVELS.every(l => l.map.every(r => r.length === l.map[0].length && /^[.Fpcdrb]+$/.test(r))), 'every map is a proper grid');
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const at = (row, col) => S.win.find(w => w.row === row && w.col === col);

    // ---------- Water ----------
    startLevel(0); let f = at(1, 1), c = centre(f);
    onPointer('down', c.x, c.y, 'mouse'); run(2.2); onPointer('up', c.x, c.y, 'mouse');
    run(0.1); ok(f.fire === 0 && f.wet > 0 && !keys.fire, 'holding the hose on a fire puts it out');
    ok(S.water < 0.9, 'spraying empties the tank'); const low = S.water; run(1); ok(S.water > low, 'and it fills again');
    startLevel(0); S.win.forEach(w => { w.fire = 0; }); at(3, 3).fire = 0.5; keys.fire = true; aimAt(20, 40); run(LEVELS[0].tank + 0.1); ok(S.dry && !S.spraying, 'an empty tank stops the hose'); keys.fire = false;
    startLevel(4); S.time = Math.PI / 2 / 0.8; aimAt(200, 200); keys.fire = true; updateGame(STEP); ok(S.hit.x > 225, 'wind pushes the water'); keys.fire = false;
    startLevel(0); const before = S.aim.x; press('ArrowLeft'); run(0.3); ok(S.aim.x < before - 50, 'arrows move the aim'); releaseControls();
    press(' '); run(0.1); ok(S.spraying, 'Space sprays'); releaseControls();

    // ---------- Fire ----------
    startLevel(1); at(0, 1).fire = 1; run(20); ok(fireCount() > 2 && S.damage > 0, 'fire spreads and damages the building');
    startLevel(0); S.damage = 99.9999; updateGame(STEP); ok(game.result && !game.result.won, 'too much damage loses');
    startLevel(0); at(1, 3).fire = 1; at(1, 3).who.air = 0.01; run(1); ok(game.result && !game.result.won && /air/.test(game.result.reason), 'running out of air loses');

    // ---------- Ladder ----------
    startLevel(0); let p = at(1, 3); at(1, 3).fire = 0.5; ok(!sendLadder(p) && !S.ladder, 'the ladder does not go into a fire');
    p.fire = 0; S.aim = centre(p); press('e'); ok(S.ladder && S.ladder.target === p, 'E sends the ladder');
    ok(!sendLadder(at(1, 3)), 'one ladder at a time');
    run(5); ok(S.saved === 1 && !S.ladder && !p.who, 'the person comes down safely');
    startLevel(0); c = centre(at(1, 3)); onPointer('down', c.x, c.y, 'touch'); ok(S.ladder && !keys.fire, 'a tap on a person calls the ladder');
    at(1, 3).fire = 0.4; run(5); ok(S.saved === 0 && at(1, 3).who && !S.ladder, 'fire sends the ladder back');
    ok(starsFor(10, 20, LEVELS[0]) === 3 && starsFor(30, 20, LEVELS[0]) === 2 && starsFor(30, 99, LEVELS[0]) === 1, 'stars: saved, damage, time');

    // ---------- Robot: a firefighter who needs a moment to move to each new target ----------
    function play(l, seed) {
      random = makeRandom(seed); startLevel(l);
      let target = null, wait = 0, n = 0, think = 0;
      const value = (w) => (w.who ? 100 : 0) + neighbours(w).filter(x => x.who).length * 20 + w.fire * 5 + (w.row) - Math.hypot(centre(w).x - S.aim.x, centre(w).y - S.aim.y) / 20;
      while (game.state === 'playing' && n++ < 120 * 300) {
        if (!S.ladder && --think <= 0) {
          const free = S.win.filter(w => w.who && w.fire <= 0).sort((a, b) => a.who.air - b.who.air)[0];
          if (free) sendLadder(free); think = 40;
        }
        if (!target || target.fire <= 0) {
          target = S.win.filter(w => w.fire > 0).sort((a, b) => value(b) - value(a))[0] || null;
          wait = 0.45;
        }
        wait -= STEP;
        if (target) { const c = centre(target); aimAt(c.x - gust(S.time), c.y); }
        keys.fire = !!target && wait <= 0;
        updateGame(STEP);
      }
      keys.fire = false;
      return { stars: game.result ? game.result.stars : 0, t: Math.round(S.time), dmg: Math.ceil(S.damage), why: game.result && game.result.reason };
    }
    for (let l = 0; l < 10; l++) {
      const r = [1, 2, 3, 4, 5].map(s => play(l, s));
      ok(r.every(a => a.stars > 0) && r.some(a => a.stars === 3), `level ${l + 1}: robot stars ${r.map(a => a.stars).join(' ')}, seconds ${r.map(a => a.t).join(' ')} (par ${LEVELS[l].par}), damage ${r.map(a => a.dmg).join(' ')} (limit ${LEVELS[l].dmg})${r.every(a => a.stars > 0) ? '' : ' ' + r.find(a => !a.stars).why}`);
    }
    // Doing nothing must not win
    ok([0, 4, 9].every(l => { startLevel(l); run(200); return game.result && !game.result.won; }), 'leaving the fire alone loses');
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
