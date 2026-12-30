// Tests for 87 · Monsoon Rally (run with: npm test -- 87-monsoon-rally)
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
    const frozen = JSON.stringify(hudValues()); await sleep(150);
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
    ok(JSON.parse(localStorage.getItem(STORAGE_KEY)).version === 1, 'the save has version 1');
    localStorage.setItem(STORAGE_KEY, '{"version":1,"unlocked":"x","levels":{"1":{"stars":99}}}'); loadProgress();
    ok(progress.unlocked === 1 && progress.levels[1].stars === 3, 'odd values in a save are repaired');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); updateGame(STEP); drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');
    startLevel(0); onPointer('down', 100, 200, 'touch'); pauseGame(); ok(S.pointer === null, 'pausing lets go of the pointer');
    game.silent = true;   // no sounds or particles while the robots play


    // ---------- The road book ----------
    let clean = true, apart = true;
    for (const level of LEVELS) {
      const { points, calls } = buildStage(level);
      if (!calls.length || points.some((p) => Math.abs(p.a) > 112 * Math.PI / 180)) clean = level.name;
      for (let i = 0; i < points.length; i += 4) for (let j = i + 140; j < points.length; j += 4) if (Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y) < level.half * 2 + 30) apart = level.name;
    }
    ok(clean === true, 'every stage has calls and never turns back downhill ' + clean);
    ok(apart === true, 'no stage crosses or touches itself ' + apart);
    const st = buildStage({ notes: 'S100 L3m S100w', half: 80 });
    ok(st.calls[0].text === 'Left 3, mud' && st.calls[1].text === 'water' && st.points.length > 40, 'notes become corners, surfaces and calls');

    // ---------- Car ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const flat = (surface) => { startLevel(0); S.start = 0; S.rocks = []; S.calls = []; S.points = Array.from({ length: 900 }, (_, i) => ({ x: 0, y: -i * GAP, a: 0, surface })); };
    startLevel(0); keys.up = true; run(1); ok(S.y === 0 && S.time === 0, 'a countdown comes first');
    flat('gravel'); keys.up = true; run(3); const fast = -S.vy; flat('mud'); keys.up = true; run(3); const slow = -S.vy;
    ok(fast > 390 && slow < 295, `mud is slower than gravel (${Math.round(fast)} and ${Math.round(slow)})`);
    flat('gravel'); keys.down = true; S.vy = -300; run(0.4); ok(-S.vy < 120, 'down brakes'); keys.down = false;
    const slide = (surface) => { flat(surface); S.vx = 100; run(0.2); return S.vx; };
    ok(slide('mud') > slide('gravel') * 2, 'the car slides much further in mud');
    flat('gravel'); S.vy = -200; keys.right = true; run(0.5); keys.right = false; ok(S.a > 0.5 && S.x > 0, 'right steers right');
    flat('gravel'); S.x = 130; S.y = -400; S.at = 50; S.vy = -100; run(0.2); ok(S.surface === 'grass', 'off the road is grass');
    flat('gravel'); S.at = 50; S.y = -400; S.x = 130; S.vx = 300; run(0.2); ok(S.damage > 5 && S.x <= LEVELS[0].half + 49, 'the trees stop you and do damage');
    flat('gravel'); S.rocks = [{ x: 0, y: -40, r: 13, hit: false }]; S.vy = -250; run(0.2); ok(S.damage > 10 && S.rocks[0].hit, 'rocks damage the car');
    flat('gravel'); S.damage = 100; run(0.1); ok(game.result && !game.result.won, 'a wrecked car retires');
    flat('gravel'); S.time = LEVELS[0].limit; run(0.1); ok(game.result && !game.result.won && game.result.title === 'Out of time', 'too slow is out of time');
    startLevel(0); S.start = 0; keys.up = false; S.at = S.calls[0].at - 10; S.x = S.points[S.at].x; S.y = S.points[S.at].y; run(0.05); ok(S.call && S.callTime > 0 && S.next === 1, 'the co-driver calls the next corner early');
    startLevel(0); S.start = 0; onPointer('down', W - 20, 100, 'touch'); run(1); ok(S.vy < 0 && S.a > 0.2, 'holding the screen drives towards the finger'); onPointer('up', 0, 0, 'touch'); ok(S.pointer === null, 'letting go stops that');
    const L = LEVELS[0]; ok(starsFor(L.gold, L) === 3 && starsFor(L.silver, L) === 2 && starsFor(L.limit, L) === 1 && starsFor(L.limit + 1, L) === 0, 'stars come from the time');

    // ---------- Robot: aims down the road, dodges rocks, brakes before corners ----------
    function play(l, pace) {
      startLevel(l); let n = 0;
      const tight = (a) => Math.abs(a);
      while (game.state === 'playing' && n++ < 120 * 200) {
        const speed = Math.hypot(S.vx, S.vy);
        const ahead = Math.min(S.points.length - 1, S.at + 8 + Math.floor(speed / 40));
        const p = S.points[ahead];
        let off = 0;
        for (const r of S.rocks) if (!r.hit && r.i > S.at - 2 && r.i < S.at + 40) { const q = S.points[r.i]; const side = (r.x - q.x) * Math.cos(q.a) + (r.y - q.y) * Math.sin(q.a); off = -Math.sign(side) * S.level.half * 0.3; }
        const tx = p.x + Math.cos(p.a) * off, ty = p.y + Math.sin(p.a) * off;
        const want = Math.atan2(tx - S.x, S.y - ty);
        const turn = Math.atan2(Math.sin(want - S.a), Math.cos(want - S.a));
        keys.left = turn < -0.04; keys.right = turn > 0.04;
        let target = 400 * pace;
        for (let i = S.at; i < Math.min(S.points.length - 8, S.at + 40); i += 4) {
          const bend = tight(S.points[i + 8].a - S.points[i].a) / (8 * GAP);
          if (bend > 0.001) {
            const grip = S.points[i].surface === 'gravel' ? 1 : 0.7;
            const corner = 2.0 * grip / bend * pace;
            target = Math.min(target, Math.sqrt(corner * corner + 2 * 350 * Math.max(0, i - S.at - 4) * GAP));
          }
        }
        keys.up = speed < target; keys.down = speed > target + 30;
        updateGame(STEP);
      }
      keys.left = keys.right = keys.up = keys.down = false;
      return { stars: game.result ? game.result.stars : -1, t: +S.time.toFixed(1), d: Math.round(S.damage), at: Math.round(100 * S.at / S.points.length) };
    }
    for (let l = 0; l < 10; l++) {
      const a = play(l, 1), b = play(l, 0.72);
      ok(a.stars === 3 && b.stars >= 1, `stage ${l + 1}: quick robot ${a.stars}★ ${a.t}s ${a.d}% ${a.at}% road (gold ${LEVELS[l].gold}), careful robot ${b.stars}★ ${b.t}s ${b.d}% (limit ${LEVELS[l].limit})`);
    }

  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
