// Tests for 48 · Rocket Postman (run with: npm test -- 48-rocket-postman)
(async function () {
  try {
    // ---------- Screens, saving and pausing ----------
    localStorage.clear(); loadProgress(); random = makeRandom(1); TIMING.ending = 0.05;
    showMenu();
    ok(game.state === 'menu' && $('total-stars').textContent === '0 / 30 ★', 'starts on the menu with 0 / 30 stars');
    ok(LEVELS.length === 10 && new Set(LEVELS.map(l => l.name)).size === 10 && LEVELS.every(l => l.text), '10 named levels with text');
    ok(LEVELS.every((l, i) => i === 0 || l.gap <= LEVELS[i - 1].gap + 5) && LEVELS[9].speed > LEVELS[0].speed, 'openings narrow and speed rises');
    clickEl($('levels-btn'));
    ok(document.querySelectorAll('.level-tile').length === 10 && document.querySelectorAll('.level-tile:disabled').length === 9, 'only level 1 is open at first');
    clickEl(document.querySelector('.level-tile'));
    clickEl($('intro-start'));
    ok(game.state === 'playing', 'Start begins the level');
    press('p'); ok(game.state === 'paused', 'P pauses');
    const frozen = S.dist + ':' + S.y; await sleep(120);
    ok(S.dist + ':' + S.y === frozen, 'nothing moves while paused');
    press('p'); ok(game.state === 'playing', 'P resumes');
    press('Escape'); press('Escape'); ok(game.state === 'levels', 'Esc pauses, then goes back to the levels');
    const wasOn = sound.on; press('m'); ok(sound.on === !wasOn, 'M switches the sound'); press('m');
    startLevel(0); Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange')); ok(game.state === 'paused', 'a hidden tab pauses the game'); delete document.hidden;
    startLevel(0); endLevel({ stars: 2, score: 123 });
    ok(progress.unlocked === 2 && progress.levels[1].stars === 2, 'winning saves stars and unlocks level 2');
    for (let i = 0; i < 60 && game.state !== 'result'; i++) await sleep(50);
    ok(game.state === 'result' && document.querySelectorAll('#result-stars .on').length === 2, 'the result screen shows 2 stars');
    const saved = JSON.parse(localStorage.getItem('retroverse:rocket-postman'));
    ok(saved.version === 1 && saved.unlocked === 2 && saved.levels['1'].best === 123, 'the save has the shared format');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); S.dist = 3000; drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');

    // ---------- Controls ----------
    const run = (seconds) => { for (let i = 0; i < seconds * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    startLevel(0); run(2.2); ok(S.y > 400, 'without thrust you sink to the quay');
    startLevel(0); document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true })); run(0.6);
    ok(S.y < 260, 'holding Space flies up');
    document.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true })); ok(!holding(), 'letting go stops the rocket');
    startLevel(0); press('ArrowUp'); ok(holding(), 'the up arrow flies'); releaseControls();
    startLevel(0); canvas.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, pointerType: 'touch', bubbles: true })); ok(holding(), 'touching the screen flies');
    canvas.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, bubbles: true })); ok(!holding(), 'lifting the finger stops');
    const btn = document.querySelector('.touch-btn');
    btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); ok(holding(), 'the rocket button flies');
    btn.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); ok(!holding(), 'and releases');
    onPointer('down'); pauseGame(); resumeGame(); ok(!holding(), 'pausing lets go of the rocket');

    // ---------- Rules ----------
    game.silent = true;
    ok(starsFor(0.2, 0) === 1 && starsFor(0.6, 2) === 2 && starsFor(0.9, 1) === 2 && starsFor(0.9, 0) === 3, 'star rules');
    startLevel(0); S.ready = 0;
    const chimney = S.course.obstacles[0];
    S.dist = chimney.x - PX + 20; S.y = GROUND - R; updateGame(STEP);
    ok(S.lives === 2 && S.hits === 1, 'flying into a chimney costs a parcel');
    updateGame(STEP); ok(S.lives === 2, 'a short safe time follows a bump');
    S.safe = 0; S.shield = true; updateGame(STEP); ok(S.lives === 2 && !S.shield, 'a bubble absorbs one bump');
    S.safe = 0; S.lives = 1; updateGame(STEP); ok(game.state === 'ending' && !game.result.won, 'three bumps fail the round');
    ok(JSON.stringify(newCourse(LEVELS[9], 110).obstacles) === JSON.stringify(newCourse(LEVELS[9], 110).obstacles), 'a level is always built the same way');
    startExtra(); S.ready = 0;
    for (let i = 0; i < 120 * 60 && game.state === 'playing'; i++) { S.safe = 1; updateGame(STEP); }
    ok(S.dist > 10000 && S.course.obstacles.length > 0 && S.course.obstacles.length < 30, 'the night shift keeps building and tidying its route');
    S.safe = 0; S.lives = 1; const o = S.course.obstacles.find(q => q.kind === 'chimney' && q.x > S.dist + PX);
    if (o) { S.dist = o.x - PX + 20; S.y = GROUND - R; updateGame(STEP); ok(game.state === 'ending', 'the night shift ends after the last bump'); }

    // ---------- A robot pilot finds a clean flight through every level, then flies it for real ----------
    const TICK = 12;   // the pilot decides ten times a second
    function plan(level) {
      const course = newCourse(level, level.seed);
      const letters = course.letters;
      let beam = [{ y: 300, vy: 0, dist: 0, got: 0, last: -1, path: null }];
      while (beam.length && beam[0].dist + PX < course.end) {
        const next = new Map();
        for (const s of beam) {
          for (const hold of [false, true]) {
            const b = { y: s.y, vy: s.vy, dist: s.dist, got: s.got, last: s.last, path: { hold, prev: s.path } };
            let crashed = false;
            for (let k = 0; k < TICK && !crashed && b.dist + PX < course.end; k++) {
              fly(course, b, hold, STEP);
              const x = b.dist + PX;
              for (let i = b.last + 1; i < letters.length && letters[i].x - x < 30; i++) if (touches(letters[i], x, b.y)) { b.got++; b.last = i; }
              crashed = !!hitAt(course, b.dist, b.y);
            }
            if (crashed) continue;
            const key = Math.round(b.y / 7) * 1000 + Math.round(b.vy / 50);
            const old = next.get(key);
            if (!old || old.got < b.got) next.set(key, b);
          }
        }
        beam = [...next.values()].sort((a, b) => b.got - a.got).slice(0, 220);
      }
      const best = beam[0];
      if (!best) return null;
      const moves = [];
      for (let p = best.path; p; p = p.prev) moves.push(p.hold);
      return { moves: moves.reverse(), share: best.got / letters.length };
    }
    for (let l = 0; l < 10; l++) {
      const route = plan(LEVELS[l]);
      if (!route) { ok(false, `level ${l + 1} has no clean route`); continue; }
      startLevel(l); S.ready = 0;
      let i = 0;
      for (const hold of route.moves) {
        keys.fire = hold;
        for (let k = 0; k < TICK && game.state === 'playing'; k++, i++) updateGame(STEP);
      }
      keys.fire = false;
      ok(game.result && game.result.won && S.hits === 0 && game.result.stars === 3,
        `level ${l + 1} can be won with 3 stars (${game.result ? game.result.stars : 0}★, ${S.hits} bumps, pilot got ${Math.round(route.share * 100)}% letters)`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
