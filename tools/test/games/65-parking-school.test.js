// Tests for 65-parking-school · Parking School (run with: npm test -- 65-parking-school)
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
    game.silent = true;

    // ---------- The car ----------
    const fresh = (l = 0) => { releaseControls(); startLevel(l); };
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    fresh(); run(1); ok(S.x === 70 && S.y === 240, 'the car waits');
    keys.up = true; run(1); ok(S.x > 100 && S.y === 240, 'Up drives straight');
    keys.up = false; run(1.5); ok(S.v === 0, 'it rolls to a stop');
    let x = S.x; keys.down = true; run(1); ok(S.x < x - 10 && S.v < 0, 'Down reverses'); releaseControls();
    fresh(); keys.up = true; keys.right = true; run(1); ok(S.h > 0.3 && S.y > 240, 'steering right turns clockwise'); releaseControls();
    fresh(); keys.left = true; run(1); ok(S.h === 0 && S.x === 70 && S.wheel === -LOCK, 'a standing car does not turn'); releaseControls();
    fresh(); onPointer('down', 100, 100); onPointer('move', 140, 60); ok(keys.up && keys.right && !keys.left, 'dragging works like a joystick'); onPointer('up', 140, 60); ok(!keys.up && !keys.right, 'and letting go releases it');
    fresh(); S.x = 180; S.y = 180; run(0.1); keys.up = true; S.x = 130; run(0.8); ok(S.faults === 1 && S.cones.some(k => k.down), 'a cone falls and counts once'); releaseControls();
    fresh(); S.x = 560; S.y = 100; keys.up = true; run(2); ok(S.faults === 1 && S.x < W - 30, 'the fence stops the car and one push is one bump'); releaseControls();
    fresh(); S.faults = 3; run(0.1); ok(game.result && !game.result.won, 'three bumps fail');
    fresh(); S.time = S.limit; run(0.1); ok(game.result && !game.result.won, 'the lesson has a time limit');
    fresh(); S.x = S.bay.cx - MID; S.y = S.bay.cy; run(1.5); ok(game.result && game.result.stars === 3, 'stopping in the bay passes');
    fresh(); S.x = S.bay.cx + MID; S.y = S.bay.cy; S.h = Math.PI; ok(parkedAt(S.x, S.y, S.h), 'either way round is fine in an open bay');
    fresh(4); ok(!parkedAt(S.bay.cx, S.bay.cy + MID, -Math.PI / 2) && parkedAt(S.bay.cx, S.bay.cy - MID, Math.PI / 2), 'an arrow bay only accepts the right way round');
    fresh(3); S.x = S.bay.cx - MID; S.y = S.bay.cy; run(1.5); ok(game.state === 'playing', 'the bay does not count before the stop boxes');
    fresh(3); S.x = 240; S.y = 400; run(1); ok(S.next === 1, 'standing on a stop box completes it');
    ok(starsFor(3, 1, 9) === 0 && starsFor(2, 1, 9) === 1 && starsFor(0, 10, 9) === 2 && starsFor(0, 8, 9) === 3, 'star rules');
    for (let l = 0; l < 10; l++) { fresh(l); ok(!hitAt(S.x, S.y, S.h) && !S.blocks.some(b => overlap(S.bay, { ...b, hw: b.hw - 3, hh: b.hh - 3 })), `level ${l + 1}: the start and the bay are clear`); }

    // ---------- Robot driver ----------
    // 1. Plan: search for a chain of short arcs (hybrid A*) that reaches the next task without touching anything.
    const ARC = 10, BEND = Math.tan(LOCK) / AXLES;
    function distances(goal) {
      const C = 10, nx = W / C, ny = H / C, d = new Float32Array(nx * ny).fill(1e9), queue = [];
      const free = (i, j) => { const px = i * C + 5, py = j * C + 5; return !S.blocks.some(b => touchesCircle(b, px, py, 11)) && !S.cones.some(k => Math.hypot(k.x - px, k.y - py) < 17); };
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) if (Math.hypot(i * C + 5 - goal.x, j * C + 5 - goal.y) < 12) { d[j * nx + i] = 0; queue.push([i, j]); }
      for (let q = 0; q < queue.length; q++) {
        const [i, j] = queue[q];
        for (const [a, b, w] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4], [1, -1, 1.4], [-1, 1, 1.4], [-1, -1, 1.4]]) {
          const u = i + a, v = j + b, cost = d[j * nx + i] + w * C;
          if (u < 0 || v < 0 || u >= nx || v >= ny || cost >= d[v * nx + u] || !free(u, v)) continue;
          d[v * nx + u] = cost; queue.push([u, v]);
        }
      }
      return (px, py) => d[clamp(Math.floor(py / C), 0, ny - 1) * nx + clamp(Math.floor(px / C), 0, nx - 1)];
    }
    function plan(goal, done, grow) {
      const far = distances(goal), heap = [], seen = new Set();
      const put = (n) => { heap.push(n); let i = heap.length - 1; while (i && heap[(i - 1) >> 1].f > n.f) { heap[i] = heap[(i - 1) >> 1]; i = (i - 1) >> 1; } heap[i] = n; };
      const take = () => {
        const top = heap[0], last = heap.pop();
        if (heap.length) {
          let i = 0;
          for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].f < heap[c].f) c++; if (heap[c].f >= last.f) break; heap[i] = heap[c]; i = c; }
          heap[i] = last;
        }
        return top;
      };
      put({ x: S.x, y: S.y, h: S.h, g: 0, f: 0, dir: 1, steer: 0, from: null });
      for (let n = 0; heap.length && n < 250000; n++) {
        const at = take();
        if (done(at)) { const path = []; for (let p = at; p.from; p = p.from) path.unshift(p); return path; }
        const key = `${Math.round(at.x / 5)},${Math.round(at.y / 5)},${Math.round((at.h + Math.PI) * 7.6) % 48},${at.dir}`;
        if (seen.has(key)) continue;
        seen.add(key);
        for (const dir of [1, -1]) for (const steer of [-1, 0, 1]) {
          let x = at.x, y = at.y, h = at.h, clear = true;
          for (let i = 0; i < 4 && clear; i++) {
            const turn = dir * (ARC / 4) * BEND * steer;
            x += Math.cos(h + turn / 2) * dir * ARC / 4; y += Math.sin(h + turn / 2) * dir * ARC / 4; h = wrap(h + turn);
            clear = !hitAt(x, y, h, grow);
          }
          if (!clear) continue;
          const g = at.g + ARC * (dir < 0 ? 1.15 : 1) + (dir !== at.dir ? 25 : 0) + (steer !== at.steer ? 4 : 0);
          const rest = far(x + Math.cos(h) * MID, y + Math.sin(h) * MID);
          put({ x, y, h, g, f: g + Math.min(rest, 2000) * 1.6, dir, steer, from: at });
        }
      }
      return null;
    }
    // 2. Drive the plan with the game's own controls
    function tick() { if (game.state === 'playing') updateGame(STEP); }
    function drivePath(path) {
      for (let i = 0; i < path.length && game.state === 'playing';) {
        const { dir, steer } = path[i];
        let length = 0;
        while (i < path.length && path[i].dir === dir && path[i].steer === steer) { length += ARC; i++; }
        releaseControls();
        keys.left = steer < 0; keys.right = steer > 0;
        for (let n = 0; n < 200 && (Math.abs(S.wheel - steer * LOCK) > 1e-6 || Math.abs(S.v) > 0); n++) tick();
        let gone = 0;
        for (let n = 0; n < 6000 && game.state === 'playing'; n++) {
          const speed = S.v * dir, left = length - gone;
          if (left <= speed * speed / 520 + 0.15) break;
          keys.up = keys.down = false;
          if (speed < Math.min(45, 8 + left * 3)) keys[dir > 0 ? 'up' : 'down'] = true;
          tick(); gone += Math.abs(S.v) * STEP;
        }
        for (let n = 0; n < 200 && S.v * dir > 0; n++) { keys.up = dir < 0; keys.down = dir > 0; if (S.v * dir <= 260 * STEP) { keys.up = keys.down = false; } tick(); }
        releaseControls();
      }
    }
    function lesson(l) {
      fresh(l);
      let note = '';
      while (game.state === 'playing') {
        const k = S.next, task = S.tasks[k];
        const goal = task ? { x: task.l + task.w / 2, y: task.t + task.h / 2 } : { x: S.bay.cx, y: S.bay.cy };
        const done = task
          ? (p) => { const mx = p.x + Math.cos(p.h) * MID, my = p.y + Math.sin(p.h) * MID; return mx > task.l + 8 && mx < task.l + task.w - 8 && my > task.t + 8 && my < task.t + task.h - 8; }
          : (p) => parkedAt(p.x, p.y, p.h, 2);
        const path = plan(goal, done, 2);
        if (!path) { note = 'no way to ' + (task ? 'task ' + (k + 1) : 'the bay'); break; }
        drivePath(path);
        for (let n = 0; n < 150; n++) tick();
        if (game.state === 'playing' && S.next === k) { note = `stuck at ${Math.round(S.x)},${Math.round(S.y)} angle ${S.h.toFixed(2)}`; break; }
      }
      const r = game.result || {};
      ok(r.won && S.faults === 0 && r.stars === 3, `level ${l + 1}: robot stars ${r.stars}, bumps ${S.faults}, ${S.time.toFixed(1)}s (par ${LEVELS[l].par}) ${note}`);
      releaseControls();
    }
    for (let l = 0; l < 10; l++) lesson(l);
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
