// Tests for 77 · Pumpkin Patrol (run with: npm test -- 77-pumpkin-patrol)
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

    // ---------- Walking, tossing and napping ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const quiet = (l) => { releaseControls(); startLevel(l); S.queue = ''; S.total = 99; };
    const at = (type, x, y) => { const z = spawnZombie(type); z.x = x; z.y = y; z.wake = 0; return z; };
    quiet(0); let x = S.me.x; keys.right = true; run(0.5); ok(S.me.x > x + 60, 'arrow keys walk'); releaseControls();
    quiet(0); keys.left = true; run(9); ok(S.me.x >= ME + 6, 'the farmer stays in the patch'); releaseControls();
    quiet(0); let z = at('s', S.me.x, S.me.y - 120); keys.fire = true; run(1.2); ok(!S.zombies.includes(z) && S.nappers.length === 1 && S.napped === 1, 'two seeds send a shuffler to sleep'); releaseControls();
    quiet(0); z = at('b', S.me.x + 150, S.me.y); onPointer('down', z.x, z.y, 'mouse'); run(0.6); ok(z.hp < 8, 'holding the mouse tosses where it points'); onPointer('up', z.x, z.y, 'mouse'); ok(!S.mouseDown, 'letting go stops');
    quiet(0); onPointer('down', 200, 500, 'touch', { pointerId: 2 }); pauseGame(); resumeGame(); ok(!S.stick, 'pausing lets go of the walking stick');
    quiet(0); x = S.me.x; onPointer('down', 200, 500, 'touch', { pointerId: 1 }); onPointer('move', 260, 500, 'touch', { pointerId: 1 }); at('s', 60, 100); run(0.4); ok(S.me.x > x + 40 && S.seeds.length > 0, 'a dragged finger walks and tosses by itself'); onPointer('up', 260, 500, 'touch', { pointerId: 1 }); ok(!S.stick, 'lifting the finger stops');
    quiet(1); const [bx, by, br] = S.level.bales[0]; S.me.x = bx; S.me.y = by + br + 60; keys.up = true; run(1); releaseControls(); ok(Math.hypot(S.me.x - bx, S.me.y - by) >= br + ME - 0.1, 'hay blocks the way'); ok(!clearShot({ x: bx - 80, y: by }, { x: bx + 80, y: by }), 'and blocks seeds');
    quiet(0); at('s', S.me.x + 10, S.me.y); run(0.05); ok(S.hearts === 3 && S.safe > 0, 'a zombie that reaches you costs a heart'); S.hearts = 1; S.safe = 0; at('s', S.me.x, S.me.y); run(0.05); ok(game.result && !game.result.won, 'no hearts, no patrol');
    quiet(0); takeTreat('triple'); keys.fire = true; at('b', S.me.x, 80); updateGame(STEP); ok(S.seeds.length === 3, 'triple seeds'); releaseControls();
    quiet(0); at('s', S.me.x + 90, S.me.y); at('s', S.me.x - 90, S.me.y); takeTreat('pie'); ok(!S.zombies.length, 'a pie splash sends the neighbours to sleep'); S.hearts = 2; takeTreat('heart'); ok(S.hearts === 3, 'a heart heals');
    quiet(0); S.treats = [{ x: S.me.x, y: S.me.y, kind: 'rapid', life: 5 }]; updateGame(STEP); ok(S.rapid > 0 && !S.treats.length, 'treats are picked up by walking over them');
    startLevel(0); S.queue = ''; run(2.5); ok(S.wave === 1 && S.queue.length > 0, 'the next wave follows');
    ok(starsFor(0, 10, 20) === 3 && starsFor(2, 10, 20) === 2 && starsFor(2, 30, 20) === 1, 'stars: hearts and time');
    ok(LEVELS.every(l => l.waves.every(w => /^[sqhbK]+$/.test(w))), 'every wave names known zombies');

    // ---------- Robot: keeps away from zombies and hay, collects treats, tosses all the time ----------
    function play(l, seed) {
      random = makeRandom(seed); releaseControls(); startLevel(l); let n = 0; keys.fire = true;
      while (game.state === 'playing' && n++ < 120 * 300) {
        if (n % 6 === 0) {
          let best = null, bestCost = 1e18;
          for (let a = 0; a < 17; a++) {
            const step = a === 16 ? 0 : 40;
            const p = { x: clamp(S.me.x + Math.cos(a * Math.PI / 8) * step, 19, W - 19), y: clamp(S.me.y + Math.sin(a * Math.PI / 8) * step, 40, H - 19) };
            collide(p, ME);
            let cost = Math.hypot(p.x - W / 2, p.y - H / 2) * 0.004;
            for (const z of S.zombies) { const d = Math.max(4, Math.hypot(p.x - z.x, p.y - z.y) - z.r - ME); if (d < 150) cost += ((150 - d) / d) ** 2; }
            cost += Math.max(0, 70 - p.x) * 0.03 + Math.max(0, p.x - W + 70) * 0.03 + Math.max(0, 90 - p.y) * 0.03 + Math.max(0, p.y - H + 70) * 0.03;
            const treat = S.treats[0]; if (treat) cost += Math.hypot(p.x - treat.x, p.y - treat.y) * 0.006;
            if (!S.zombies.some(z => clearShot(p, z)) && S.zombies.length) cost += 1.5;
            if (cost < bestCost) { bestCost = cost; best = a; }
          }
          const dx = best === 16 ? 0 : Math.cos(best * Math.PI / 8), dy = best === 16 ? 0 : Math.sin(best * Math.PI / 8);
          keys.left = dx < -0.38; keys.right = dx > 0.38; keys.up = dy < -0.38; keys.down = dy > 0.38;
        }
        updateGame(STEP);
      }
      releaseControls(); return { stars: game.result ? game.result.stars : 0, t: Math.round(S.time), lost: S.lost };
    }
    for (let l = 0; l < 10; l++) { const r = [1, 2, 3, 4, 5].map(s => play(l, s)); ok(r.every(a => a.stars > 0) && r.some(a => a.stars === 3), `level ${l + 1}: robot stars ${r.map(a => a.stars).join(' ')}, seconds ${r.map(a => a.t).join(' ')} lost ${r.map(a => a.lost).join(' ')} (par ${LEVELS[l].par})`); }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
