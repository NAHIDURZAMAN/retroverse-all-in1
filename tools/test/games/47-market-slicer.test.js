// Tests for 47 · Market Slicer (run with: npm test -- 47-market-slicer)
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

    // ---------- Waves ----------
    startLevel(0); random = makeRandom(3);
    ok(LEVELS.every((l) => planWaves(l).reduce((n, w) => n + w.kinds.filter(k => !KINDS[k].hazard).length, 0) === l.count), 'every level throws exactly its count of produce');
    ok(!planWaves(LEVELS[0]).some(w => w.kinds.some(k => KINDS[k].hazard)) && planWaves(LEVELS[2]).some(w => w.kinds.some(k => KINDS[k].hazard)), 'hazards join from level 3');
    startLevel(9); const high = SOFT.every(() => { const it = toss('tomato', 480); let y = it.y, v = it.vy; while (v < 0) { v += 4; y += v / 120; } return y > 100 && y < 360; }); ok(high, 'things fly high enough to reach and stay on screen');

    // ---------- Slicing ----------
    const put = (kind, x, y) => { const it = { kind, x, y, vx: 0, vy: 0, r: KINDS[kind].r, hp: KINDS[kind].hp || 1, angle: 0, spin: 0, cool: 0 }; S.items.push(it); return it; };
    const fresh = () => { startLevel(2); S.waves = [{ at: 1e9, kinds: [] }]; };
    ok(segmentDistance(0, 5, -10, 0, 10, 0) === 5 && segmentDistance(20, 0, 0, 0, 10, 0) === 10, 'distance to a stroke');
    fresh(); put('tomato', 100, 300); put('lemon', 200, 300); put('kiwi', 300, 300); slash(50, 300, 350, 300, { n: 0 });
    ok(S.chopped === 3 && S.score === 60 && S.halves.length === 6 && !S.items.length, 'one stroke, three cuts and a combo');
    fresh(); put('tomato', 100, 300); slash(50, 380, 350, 380, { n: 0 }); ok(S.chopped === 0, 'a stroke that misses cuts nothing');
    fresh(); const p = put('pumpkin', 200, 300); slash(150, 300, 250, 300, { n: 0 }); slash(150, 300, 250, 300, { n: 0 }); ok(S.chopped === 0 && p.hp === 1, 'a pumpkin survives the first stroke'); p.cool = 0; slash(150, p.y, 250, p.y, { n: 0 }); ok(S.chopped === 1, 'and splits on the second');
    fresh(); put('coal', 200, 300); slash(150, 300, 250, 300, { n: 0 }); ok(S.lives === 2 && S.stung === 1 && S.chopped === 0, 'a coal costs a life');
    fresh(); S.lives = 1; put('wasps', 200, 300); slash(150, 300, 250, 300, { n: 0 }); updateGame(STEP); ok(game.result && !game.result.won, 'three stings end the level');
    fresh(); put('tomato', 200, FLOOR - 1).vy = 300; put('coal', 100, FLOOR - 1).vy = 300; updateGame(0.05); ok(S.missed === 1 && !S.items.length, 'only dropped produce counts as dropped');
    const end = (chopped, stung, missed) => { startLevel(0); S.waves = []; S.chopped = chopped; S.stung = stung; S.missed = missed; updateGame(STEP); return game.result.stars; };
    ok(end(14, 0, 0) === 3 && end(12, 1, 2) === 2 && end(10, 1, 4) === 1 && end(8, 0, 6) === 0, 'stars: chops, no hazards, few drops');

    // ---------- Controls ----------
    fresh(); put('tomato', 100, 300); onPointer('move', 150, 300); ok(S.chopped === 0, 'moving without pressing cuts nothing');
    onPointer('down', 60, 300); onPointer('move', 61, 300); ok(S.chopped === 0, 'a resting finger cuts nothing'); onPointer('move', 160, 300); onPointer('up', 160, 300); ok(S.chopped === 1 && !S.stroke, 'a swipe cuts');
    fresh(); const x0 = S.knife.x; keys.right = true; updateGame(0.2); keys.right = false; ok(S.knife.x > x0 + 80 && S.knife.on, 'arrows move the knife');
    put('lemon', S.knife.x, S.knife.y); press(' '); ok(S.chopped === 1, 'Space slices where the knife is');
    fresh(); S.knife.cool = 0; put('lemon', S.knife.x, S.knife.y); press('Enter'); ok(S.chopped === 1, 'Enter slices too');

    // ---------- Robots ----------
    // Is it safe to make this stroke?
    const safe = (ax, ay, bx, by) => S.items.every(o => !KINDS[o.kind].hazard || segmentDistance(o.x, o.y, ax, ay, bx, by) > o.r + 6);
    const ready = () => S.items.filter(it => !KINDS[it.kind].hazard && it.cool <= 0 && it.y < H - 60);
    // Keyboard only: walks the knife with the arrow keys and presses Space, looking 30 times a second
    function keyboard(l, seed) {
      random = makeRandom(seed); startLevel(l); let n = 0, goal = null;
      while (game.state === 'playing' && n++ < 120 * 200) {
        const k = S.knife;
        if (n % 4 === 0) {
          // The thing that will be lost first, counting the walk there
          goal = null; let best = 1e9;
          for (const it of ready()) { const t = (-it.vy + Math.sqrt(it.vy * it.vy + 2 * S.level.grav * (FLOOR - it.y))) / S.level.grav; const cost = t + Math.hypot(it.x - k.x, it.y - k.y) / KNIFE_SPEED * 2; if (cost < best) { best = cost; goal = it; } }
          keys.left = keys.right = keys.up = keys.down = false;
          if (goal) { keys.left = goal.x < k.x - 14; keys.right = goal.x > k.x + 14; keys.up = goal.y < k.y - 14; keys.down = goal.y > k.y + 14; }
          if (goal && k.cool <= 0 && Math.hypot(goal.x - k.x, goal.y - k.y) < goal.r + 12) {
            const side = -k.side;
            if (safe(k.x - REACH * 0.8, k.y - REACH * 0.6 * side, k.x + REACH * 0.8, k.y + REACH * 0.6 * side)) onPress('fire');
          }
        }
        updateGame(STEP);
      }
      keys.left = keys.right = keys.up = keys.down = false;
      return { stars: game.result ? game.result.stars : 0, chopped: S.chopped };
    }
    // Swiper: a short stroke through one thing at a time, at most five a second
    function swiper(l, seed) {
      random = makeRandom(seed); startLevel(l); let n = 0;
      while (game.state === 'playing' && n++ < 120 * 200) {
        if (n % 24 === 0) {
          const it = ready().filter(o => o.vy > -250).find(o => safe(o.x - 45, o.y, o.x + 45, o.y));
          if (it) { onPointer('down', it.x - 45, it.y); onPointer('move', it.x + 45, it.y); onPointer('up', it.x + 45, it.y); }
        }
        updateGame(STEP);
      }
      return { stars: game.result ? game.result.stars : 0, chopped: S.chopped };
    }
    for (let l = 0; l < 10; l++) {
      const a = [1, 2, 3].map(s => keyboard(l, s)), b = [1, 2, 3].map(s => swiper(l, s));
      ok(a.every(r => r.stars > 0) && b.every(r => r.stars > 0) && a.concat(b).some(r => r.stars === 3), `level ${l + 1}: keyboard ${a.map(r => r.stars + '★ ' + r.chopped).join(', ')} · swipes ${b.map(r => r.stars + '★ ' + r.chopped).join(', ')}`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
