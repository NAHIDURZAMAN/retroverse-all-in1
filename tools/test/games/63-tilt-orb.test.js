// Tests for 63 · Tilt Orb (run with: npm test -- 63-tilt-orb)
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
    game.silent = true;   // no sounds or particles while the robot plays

    // ---------- The board ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const put = (p, vx = 0, vy = 0) => Object.assign(S.orb, { x: p.x, y: p.y, vx, vy });
    const find = (ch) => { for (let r = 0; r < 21; r++) { const c = S.map[r].indexOf(ch); if (c >= 0) return center(c, r); } return null; };
    ok(LEVELS.every(l => l.map.length === 21 && l.map.every(r => r.length === 15) && l.map.join('').split('*').length === 4 && /S/.test(l.map.join('')) && /G/.test(l.map.join(''))), 'every board is 15 × 21 with a start, a cup and 3 beads');
    startLevel(0); const x0 = S.orb.x; run(0.5); ok(S.orb.x === x0, 'a level board keeps the orb still');
    press('ArrowRight'); run(0.4); ok(S.orb.x > x0 + 20 && S.tilt.x > 0.9, 'the right arrow tilts right'); releaseControls(); press('s'); const y0 = S.orb.y; run(0.4); ok(S.orb.y > y0 + 20, 'S tilts down'); releaseControls();
    startLevel(0); onPointer('down', 200, 300, 'touch', 1); onPointer('move', 270, 300, 'touch', 1); run(0.4); ok(S.orb.x > x0 + 20, 'dragging tilts the board'); onPointer('up', 270, 300, 'touch', 1); run(0.5); ok(Math.abs(S.tilt.x) < 0.05, 'letting go levels it');
    startLevel(0); keys.left = true; run(2); keys.left = false; ok(S.orb.x >= CELL + R - 0.01, 'walls stop the orb');
    startLevel(0); put(S.holes[0]); updateGame(STEP); ok(S.falls === 1 && S.falling > 0, 'the orb falls into a hole'); run(1); ok(S.orb.x === S.spawn.x && S.falling <= 0, 'and comes back at the start');
    for (let i = 0; i < 4; i++) { put(S.holes[0]); updateGame(STEP); run(1); } ok(game.result && !game.result.won, 'five falls end the game');
    startLevel(0); put(S.beads[0]); updateGame(STEP); ok(S.got === 1, 'beads are picked up'); S.falls = 0; put(S.holes[0]); updateGame(STEP); run(1); ok(S.got === 1 && S.beads[0].taken, 'and stay picked up after a fall');
    startLevel(6); const door = find('D'); ok(solid('D'), 'the gate is shut'); put(S.keyAt); updateGame(STEP); ok(S.key && !solid('D') && door, 'the key opens it');
    startLevel(7); put(S.flags[0]); updateGame(STEP); ok(S.flags[0].on && S.spawn.x === S.flags[0].x, 'a flag becomes the new start');
    const drift = (ch, lv) => { startLevel(lv); put(find(ch), 100, 0); run(0.1); return S.orb.vx; };
    ok(drift('i', 3) > 90 && drift('m', 2) < 65, 'ice slides, moss brakes');
    startLevel(5); put(find('>')); run(0.15); ok(S.orb.vx > 20, 'a slope pulls the orb');
    startLevel(4); const pin = S.pins[0]; put({ x: pin.x - 22, y: pin.y }, 100, 0); run(0.05); ok(S.orb.vx < -100, 'a brass pin bounces it away');
    startLevel(0); put(S.cup); updateGame(STEP); ok(game.result.won && game.result.stars === 2, 'the cup ends the level');
    ok(starsFor(3, 0, 10, 40) === 3 && starsFor(3, 1, 10, 40) === 2 && starsFor(2, 0, 50, 40) === 1, 'stars: cup, beads, no falls in time');

    // ---------- Robot: finds a way square by square and tilts towards the next one ----------
    function route(goal) {
      const at = (p) => [Math.floor(p.x / CELL), Math.floor((p.y - TOP) / CELL)];
      const [sc, sr] = at(S.orb), [gc, gr] = at(goal), from = new Map([[sc + ',' + sr, null]]), queue = [[sc, sr]];
      while (queue.length) {
        const [c, r] = queue.shift();
        if (c === gc && r === gr) { const path = []; for (let k = [c, r]; k; k = from.get(k + '')) path.unshift(center(...k)); return path; }
        for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nc = c + dc, nr = r + dr, ch = S.map[nr] && S.map[nr][nc];
          if (!ch || solid(ch) || ch === 'O' || ch === 'B' || from.has(nc + ',' + nr)) continue;
          from.set(nc + ',' + nr, [c, r]); queue.push([nc, nr]);
        }
      }
      return null;
    }
    function play(l) {
      startLevel(l); let n = 0, path = [], target = null;
      while (game.state === 'playing' && n++ < 120 * 200) {
        const bead = S.beads.find(b => !b.taken && route(b) && (!target || target === b));
        const goal = bead || (S.keyAt && !S.key ? S.keyAt : S.beads.find(b => !b.taken) || S.cup);
        if (goal !== target) { target = goal; path = route(goal) || []; }
        while (path.length > 1 && Math.hypot(path[0].x - S.orb.x, path[0].y - S.orb.y) < 7) path.shift();
        const p = path[0] || goal;
        const vx = clamp((p.x - S.orb.x) * 7, -90, 90), vy = clamp((p.y - S.orb.y) * 7, -90, 90);
        const slope = SLOPES[cellAt(S.orb.x, S.orb.y)] || [0, 0];
        const tx = (vx - S.orb.vx) * 0.03 + S.orb.vx * 0.003 - slope[0] * SLOPE / ACCEL;
        const ty = (vy - S.orb.vy) * 0.03 + S.orb.vy * 0.003 - slope[1] * SLOPE / ACCEL;
        onPointer('down', 0, 0, 'mouse', 9); onPointer('move', tx * 70, ty * 70, 'mouse', 9);
        updateGame(STEP);
      }
      return { stars: game.result ? game.result.stars : 0, t: Math.round(S.time), falls: S.falls, got: S.got };
    }
    for (let l = 0; l < 10; l++) { const a = play(l); ok(a.stars === 3, `level ${l + 1}: robot ${a.stars} stars, ${a.t} s (par ${LEVELS[l].par}), ${a.falls} falls, ${a.got} beads`); }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
