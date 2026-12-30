// Tests for 129 · Beetle Bramble (run with: npm test -- 129-beetle-bramble)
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

    // ---------- Crawlers ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const bare = (l = 0) => { startLevel(l); S.shrooms.forEach((r) => r.fill(null)); S.safe = 0; };
    const seg = (c, r, dx = 1) => ({ c, r, pc: c, pr: r, dx, dy: 1, dive: false });
    bare(); S.chains = [[seg(5, 3), seg(4, 3), seg(3, 3)]]; stepChains(); ok(S.chains[0].map((s) => s.c).join() === '6,5,4', 'the body follows the head');
    bare(); S.chains = [[seg(14, 3)]]; stepChains(); let h = S.chains[0][0]; ok(h.r === 4 && h.dx === -1, 'at the wall it drops a row and turns');
    bare(); plant(6, 3); S.chains = [[seg(5, 3)]]; stepChains(); h = S.chains[0][0]; ok(h.r === 4 && h.c === 5 && h.dx === -1, 'a toadstool turns it too');
    bare(); plant(6, 3); S.shrooms[3][6].poison = true; S.chains = [[seg(5, 3)]]; for (let i = 0; i < 17; i++) stepChains(); ok(S.chains[0][0].r === ROWS - 1, 'a purple one sends it diving down');
    bare(); S.chains = [[seg(14, ROWS - 1)]]; stepChains(); ok(S.chains[0][0].r === ROWS - 2 && S.chains[0][0].dy === -1, 'at the bottom it climbs again');
    bare(); S.chains = [[seg(5, 3), seg(4, 3), seg(3, 3), seg(2, 3)]]; hitSegment(S.chains[0], 2); ok(S.chains.length === 2 && S.chains[0].length === 2 && S.chains[1].length === 1 && shroomAt(3, 3), 'a hit in the middle makes two crawlers and a toadstool'); ok(S.score === 10, 'body pieces score 10'); hitSegment(S.chains[0], 0); ok(S.score === 110, 'heads score 100');
    bare(); plant(7, 10); const p = { x: cx(7), y: cy(10) }; shotHits(p); shotHits(p); ok(shroomAt(7, 10).hp === 1, 'toadstools shrink'); shotHits(p); ok(!shroomAt(7, 10) && S.score === 5, 'and vanish after three hits');
    startLevel(0); S.shrooms.forEach((r) => r.fill(null)); press(' '); ok(S.shots.length === 1, 'Space squirts');
    bare(); keys.left = true; run(0.4); keys.left = false; ok(S.bug.x < 160, 'arrows move the beetle');
    bare(); keys.up = true; run(1.5); keys.up = false; ok(S.bug.y === cy(ZONE), 'but only within its patch');
    bare(); onPointer('down', 100, 650, 'mouse'); run(0.5); ok(Math.abs(S.bug.x - 100) < 3 && keys.fire, 'it follows the mouse and squirts while held'); onPointer('up', 100, 650, 'mouse'); ok(!keys.fire, 'and stops when let go');
    onPointer('down', 200, 690, 'touch'); ok(S.pointer.y === 634, 'it walks above a finger'); onPointer('up', 200, 690, 'touch');
    bare(); S.chains = [[seg(7, ROWS - 1)]]; S.bug.x = cx(7); updateGame(STEP); ok(S.lives === 2 && S.caught === 1 && S.chains[0][0].r === 0 && S.safe > 1, 'touching a crawler costs a life and it starts over');
    S.lives = 1; S.safe = 0; S.pause = 0; S.chains = [[seg(7, ROWS - 1)]]; S.bug.x = cx(7); updateGame(STEP); ok(game.result && !game.result.won, 'the third time it is over');
    bare(); S.chains = []; updateGame(STEP); ok(game.result && game.result.stars === 3, 'clearing every crawler wins');
    bare(1); S.chains = []; updateGame(STEP); ok(game.state === 'playing' && S.wave === 1 && S.chains.length === 1, 'the next crawler walks in');
    bare(4); S.snailIn = 0; plant(3, 5); updateCreatures(STEP); S.snail.y = cy(5); S.snail.x = cx(3); S.snail.vx = 70; updateCreatures(STEP); ok(shroomAt(3, 5).poison, 'the snail turns toadstools purple');
    bare(2); S.cricketIn = 0; updateCreatures(STEP); ok(!!S.cricket, 'the cricket visits');
    bare(3); S.acornIn = 0; run(1); ok(S.acorn && S.acorn.y > 60, 'acorns fall');
    ok(starsFor(0, 50, 60) === 3 && starsFor(1, 50, 60) === 2 && starsFor(1, 70, 60) === 1, 'stars: clear, lives, time');

    // ---------- Robot: stands under the lowest piece, steps aside from danger, never stops squirting ----------
    function play(l, seed) {
      random = makeRandom(seed); startLevel(l); let n = 0, goal = START.x; keys.fire = true;
      while (game.state === 'playing' && n++ < 120 * 500) {
        if (n % 6 === 0) {
          const bodies = S.chains.flatMap((c) => c.map((s) => ({ s, ...segmentPos(s) })));
          const low = bodies.sort((a, b) => b.y - a.y || Math.abs(a.x - S.bug.x) - Math.abs(b.x - S.bug.x))[0];
          const foes = bodies.map((b) => ({ x: b.x, y: b.y, vx: b.s.dive ? 0 : b.s.dx * CELL * S.level.speed, vy: 0 }));
          for (const f of [S.cricket, S.acorn]) if (f) foes.push({ x: f.x, y: f.y, vx: f.vx || 0, vy: f.vy || 135 });
          const danger = (x) => foes.some((f) => [0, 0.1, 0.2, 0.3].some((t) => Math.hypot(f.x + f.vx * t - x, f.y + f.vy * t - START.y) < 28));
          goal = low ? clamp(low.x + (low.s.dive ? 0 : low.s.dx * CELL * S.level.speed * Math.min(0.4, (START.y - low.y) / 660)), 12, W - 12) : START.x;
          if (danger(goal) || danger(S.bug.x)) {
            const safe = []; for (let x = 16; x < W; x += 16) if (!danger(x)) safe.push(x);
            if (safe.length) goal = safe.sort((a, b) => Math.abs(a - S.bug.x) - Math.abs(b - S.bug.x))[0];
          }
          S.pointer = { x: goal, y: START.y };
        }
        updateGame(STEP);
      }
      keys.fire = false;
      return { stars: game.result ? game.result.stars : 0, t: Math.round(S.time), lives: S.lives, left: crawlersLeft() };
    }
    for (let l = 0; l < 10; l++) { const res = [1, 2, 3, 4, 5].map((s) => play(l, s)); ok(res.every((a) => a.stars > 0) && res.some((a) => a.stars === 3), `level ${l + 1}: robot stars ${res.map((a) => a.stars).join(' ')}, seconds ${res.map((a) => a.t).join(' ')} (par ${LEVELS[l].par}), left ${res.map((a) => a.left).join(' ')}`); }
    for (let l = 0; l < 10; l++) { random = makeRandom(3); startLevel(l); run(300); ok(game.result && !game.result.won, `level ${l + 1} is lost if you do nothing`); }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
