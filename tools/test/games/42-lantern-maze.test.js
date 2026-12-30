// Tests for 42 · Lantern Maze (run with: npm test -- 42-lantern-maze)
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

    // ---------- Mazes ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    LEVELS.forEach((l, i) => {
      startLevel(i);
      const far = distances([START]);
      let open = 0, reached = 0, dead = 0, mirrored = true;
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        if (isOpen(x, y) !== isOpen(COLS - 1 - x, y)) mirrored = false;
        if (!isOpen(x, y)) continue;
        open++; if (far[key(x, y)] < Infinity) reached++;
        if (DIR_LIST.filter(d => isOpen(x + d.x, y + d.y)).length < 2) dead++;
      }
      ok(open === reached && dead === 0 && mirrored && S.oil.size === 4 && [...S.oil].every(k => !S.walls.has(k)), `maze ${i + 1}: mirrored, no dead ends (${dead}), all ${reached}/${open} cells reachable`);
    });
    ok(new Set(LEVELS.map((l, i) => { startLevel(i); return [...S.walls].join(); })).size === 10, 'all 10 mazes are different');
    startLevel(0); const same = [...S.walls].join(); startLevel(0); ok([...S.walls].join() === same, 'a level always grows the same maze');

    // ---------- Walking ----------
    startLevel(0); press('ArrowLeft'); run(1); ok(S.me.x === 7 && S.time === 0, 'a short "ready" comes first'); const n = S.flies.size; run(0.9); ok(S.me.x < 7 && S.flies.size < n && S.score > 0, 'arrows walk and fireflies are gathered');
    startLevel(0); S.ready = 0; S.wisps = []; press('a'); run(0.1); const at = spot(S.me).x; press('d'); run(0.05); ok(spot(S.me).x > at, 'you can turn around in the middle of a step');
    startLevel(0); onPointer('down', 100, 100); onPointer('move', 100, 40); ok(S.me.want === DIRS.up, 'a swipe turns that way'); onPointer('up', 100, 40);
    onPointer('down', 470, (START.y + 0.5) * CELL); onPointer('up', 470, (START.y + 0.5) * CELL); ok(S.me.want === DIRS.right, 'a tap turns towards the tapped spot');
    startLevel(2); S.ready = 0; S.wisps = []; S.me = { x: 0, y: 9, dir: null, want: DIRS.left, face: DIRS.left, t: 0 }; run(0.25); ok(S.me.x >= 13, 'the moon gate leads to the other side');

    // ---------- Wisps: four different habits ----------
    startLevel(5); S.phase = 'hunt'; S.me = { x: 7, y: 13, dir: null, want: null, face: DIRS.left, t: 0 };
    const [c, s, f, p] = S.wisps; c.x = 9; c.y = 11; p.x = 1; p.y = 1;
    const t = S.wisps.map(targetFor);
    ok(t[0].x === 7 && t[0].y === 13, 'Cinder aims at you');
    ok(t[1].x === 3 && t[1].y === 13, 'Sleet aims ahead of you');
    ok(t[2].x === 1 && t[2].y === 15, 'Fern aims at the far side from Cinder');
    ok(t[3].x === 7, 'Plum is brave from far away'); p.x = 7; p.y = 11; ok(targetFor(p) === p.kind.corner, 'and shy up close');
    S.phase = 'rest'; ok(S.wisps.every(w => targetFor(w) === w.kind.corner), 'resting wisps go to their corners');
    startLevel(9); S.ready = 0; run(2.5); ok(S.wisps.filter(w => w.wait > 0).length === 3, 'the wisps leave the den one by one');

    // ---------- Lamp oil and being caught ----------
    startLevel(0); S.ready = 0; lampOil(); const w = S.wisps[0]; ok(w.scared && S.fright > 0, 'lamp oil scares the wisps');
    w.wait = 0; w.x = S.me.x; w.y = S.me.y; const sc = S.score; updateGame(STEP); ok(w.home && S.score === sc + 100 && S.lives === 3, 'a scared wisp can be snuffed out');
    run(5); ok(!w.home, 'and it finds its way home');
    startLevel(0); S.ready = 0; S.wisps[0].wait = 0; S.wisps[0].x = S.me.x; S.wisps[0].y = S.me.y; const before = S.flies.size; updateGame(STEP); ok(S.lives === 2 && S.lost === 1 && S.flies.size === before && S.ready > 0, 'being caught costs a flame but keeps your fireflies');
    S.lives = 1; caught(); ok(game.result && !game.result.won, 'three times and it is over');
    startLevel(0); S.ready = 0; S.wisps = []; S.flies = new Set([key(6, 13)]); press('ArrowLeft'); run(0.5); ok(game.result && game.result.won && game.result.stars === 3, 'the last firefly wins the level');
    ok(starsFor(0, 50, 60) === 3 && starsFor(1, 50, 60) === 2 && starsFor(1, 70, 60) === 1, 'stars: fireflies, flames, time');

    // ---------- Robot: nearest firefly, keeping away from the wisps ----------
    function steer() {
      const me = S.me;
      const hunters = S.wisps.filter(w => !w.scared && !w.home && w.wait < 0.7);
      const danger = hunters.length ? distances(hunters.map(w => ({ x: w.t > 0.5 ? wrapX(w.x + w.dir.x) : w.x, y: w.t > 0.5 ? w.y + w.dir.y : w.y }))) : null;
      const near = (k) => (danger ? danger[k] : Infinity);
      const prey = new Set(S.fright > 1.5 ? S.wisps.filter(w => w.scared).map(w => key(w.x, w.y)) : []);
      const pressed = hunters.some(w => Math.hypot(w.x - me.x, w.y - me.y) < 5);
      const goal = (k) => (prey.size ? prey.has(k) : S.flies.has(k) || (pressed && S.oil.has(k)) || (!S.flies.size && S.oil.has(k)));
      // Shortest way to a goal through cells you can reach well before any wisp
      let best = null;
      for (const margin of [4, 2.5, 1.2, 0.5]) {
        const seen = new Set([key(me.x, me.y)]), queue = [{ x: me.x, y: me.y, n: 0, first: null }];
        for (const p of queue) {
          if (p.first && goal(key(p.x, p.y))) { best = p.first; break; }
          for (const d of DIR_LIST) {
            const x = wrapX(p.x + d.x), y = p.y + d.y, k = key(x, y);
            if (!isOpen(x, y) || seen.has(k) || near(k) * SPEED / S.level.speed <= Math.min(p.n + 1, 8) * 0.8 + margin - 1) continue;
            seen.add(k); queue.push({ x, y, n: p.n + 1, first: p.first || d });
          }
        }
        if (best) break;
      }
      if (!best) {   // nowhere safe to go: run to the neighbour farthest from every wisp
        let far = -1;
        for (const d of DIR_LIST) { const x = wrapX(me.x + d.x), y = me.y + d.y; if (isOpen(x, y) && near(key(x, y)) > far) { far = near(key(x, y)); best = d; } }
      }
      me.want = best;
    }
    function play(l, seed) {
      random = makeRandom(seed); startLevel(l); let n = 0, last = '';
      while (game.state === 'playing' && n++ < 120 * 600) {
        const here = S.me.x + ',' + S.me.y;
        if (here !== last || n % 12 === 0) { last = here; steer(); }
        updateGame(STEP);
      }
      return { stars: game.result ? game.result.stars : 0, t: Math.round(S.time), left: S.flies.size, lives: S.lives };
    }
    for (let l = 0; l < 10; l++) {
      const r = [];
      for (let seed = 1; seed <= 40 && (seed <= 3 || !r.some(a => a.stars === 3)); seed++) r.push(play(l, seed));
      ok(r.some(a => a.stars === 3), `level ${l + 1}: robot got three stars (${r.length} tries: ${r.map(a => a.stars).join('')}, last ${r[r.length - 1].t} s, par ${LEVELS[l].par})`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
