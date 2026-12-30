// Tests for 57 · Cellar Explorer (run with: npm test -- 57-cellar-explorer)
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

    // ---------- Moving ----------
    const run = (s) => { for (let i = 0; i < Math.round(s * 120) && game.state === 'playing'; i++) updateGame(STEP); };
    const flat = (extra = {}) => {   // an empty room with a floor, for trying things out
      startLevel(0); S.rats = []; S.bats = []; S.pipes = []; S.items = []; S.door = { x: -99, y: -99 };
      S.map = Array.from({ length: ROWS }, (_, r) => [...(r === 0 || r === ROWS - 1 ? '#'.repeat(COLS) : '#' + ' '.repeat(COLS - 2) + '#')]);
      for (const [key, ch] of Object.entries(extra)) { const [c, r] = key.split(','); S.map[r][c] = ch; }
      S.p = { ...newExplorer(), x: 100, y: 16 * TILE - PH };
    };
    ok(LEVELS.every(l => l.map.length === ROWS && l.map.every(r => r.length === COLS) && l.map.join('').split('P').length === 2 && l.map.join('').split('D').length === 2 && l.map.join('').includes('k')), 'every map is 15 × 17 with one start, one door and a key');
    flat(); keys.right = true; run(0.5); keys.right = false; ok(Math.abs(S.p.x - 175) < 3 && S.p.ground, 'the arrows walk');
    keys.left = true; run(3); keys.left = false; ok(S.p.x === TILE, 'bricks stop you');
    flat(); press(' '); let high = S.p.y; for (let i = 0; i < 90; i++) { updateGame(STEP); high = Math.min(high, S.p.y); } keys.fire = false;
    ok(16 * TILE - PH - high > 64 && 16 * TILE - PH - high < 80, 'Space jumps a little over two tiles');
    flat({ '3,14': 'H', '3,15': 'H', '3,13': 'H' }); S.p.x = 3 * TILE + 7; keys.up = true; run(1.5); keys.up = false; ok(S.p.y < 13 * TILE, 'ladders are climbed');
    keys.down = true; run(1.5); keys.down = false; ok(S.p.y === 16 * TILE - PH, 'and climbed down again');
    flat({ '3,13': '=' }); S.p.x = 3 * TILE + 7; S.p.y = 13 * TILE - PH - 20; run(0.5); ok(S.p.y === 13 * TILE - PH, 'a plank holds you from above');
    flat({ '3,15': 's' }); S.p.x = 3 * TILE + 7; run(0.45); ok(S.p.y < 12 * TILE, 'a spring throws you high');

    // ---------- Hazards, items and the door ----------
    flat({ '5,15': '^' }); keys.right = true; for (let i = 0; i < 120 && S.lives === 3; i++) updateGame(STEP); keys.right = false; ok(S.lives === 2 && S.p.x === S.start.x, 'spikes cost a life and send you back');
    flat({ '5,16': '~' }); keys.right = true; run(0.8); keys.right = false; ok(S.lives === 2, 'so does the water');
    flat(); S.rats = [patrol(5, 15, true)]; run(15); ok(S.lives < 3, 'rats bite');
    ok(patrolX(S.rats[0] || patrol(5, 15, true), 0.5).x !== patrolX(S.rats[0] || patrol(5, 15, true), 1).x, 'and walk to and fro');
    flat(); S.pipes = [{ x: 109, y: 14 * TILE, bottom: 16 * TILE, phase: 0 }]; run(1.2); ok(S.lives === 2, 'drips hurt');
    flat(); S.items = [{ kind: 'g', x: S.p.x + 40, y: S.p.y + 12, taken: false }]; keys.right = true; run(0.4); keys.right = false; ok(S.gems === 1 && S.score === 100, 'gems are collected');
    flat(); S.door = { x: 96, y: 15 * TILE }; S.keys = 0; run(0.1); ok(game.state === 'playing', 'the door stays shut without the keys'); S.keys = S.allKeys; run(0.1); ok(game.result && game.result.won, 'with the keys it opens');
    flat(); loseLife(); loseLife(); loseLife(); ok(game.result && !game.result.won, 'three lives and it is over');
    flat(); onPointer('down', 450, 300, 'touch'); run(0.3); ok(S.p.x > 130, 'holding the right side walks'); onPointer('up', 450, 300, 'touch'); ok(!S.pointerKeys, 'letting go stops');
    flat(); onPointer('down', 240, 270, 'mouse'); run(0.2); ok(S.p.y < 16 * TILE - PH - 30, 'the middle jumps'); onPointer('up', 240, 270, 'mouse');
    ok(starsFor(true, 0) === 3 && starsFor(false, 0) === 2 && starsFor(false, 1) === 1, 'stars: door, gems, lives');

    // ---------- Solver: searches the real moves to collect everything and leave, without losing a life ----------
    // Every step it tries is made with the game's own movePlayer() and hurt(), so a found route can really be played.
    const MOVES = [{}, { left: 1 }, { right: 1 }, { jump: 1 }, { left: 1, jump: 1 }, { right: 1, jump: 1 }, { up: 1 }, { down: 1 }];
    const HOLD = 12;   // each move is held for a tenth of a second
    // A target only counts once the explorer stands or holds a ladder again, so no route ends in a deadly fall
    function search(p0, t0, targets) {
      const seen = new Set();
      const open = [];                       // buckets by priority
      const push = (n) => {
        const dist = n.got.length ? 0 : Math.min(...targets.map(it => Math.abs(it.x - n.p.x - PW / 2) + Math.abs(it.y - n.p.y - PH / 2) * 1.5));
        const f = Math.floor(n.g * 0.35 + dist / 24);
        (open[f] || (open[f] = [])).push(n);
      };
      const moving = S.rats.length + S.bats.length + S.pipes.length;
      push({ p: p0, t: t0, g: 0, steps: 0, got: [], path: null });
      for (let count = 0; count < 150000;) {
        const bucket = open.find(b => b && b.length);
        if (!bucket) break;
        const n = bucket.pop();
        for (let m = 0; m < MOVES.length; m++) {
          count++;
          const p = { ...n.p };
          let t = n.t, dead = false, got = n.got, used = 0;
          while (used < HOLD && !dead) {
            t += STEP;
            used++;
            movePlayer(p, MOVES[m], STEP);
            if (hurt(p, t)) { dead = true; break; }
            for (const it of targets) if (!got.includes(it) && overlap(p, it.x - 9, it.y - 9, 18, 18)) got = [...got, it];
            if (got.length && (p.ground || p.climbing)) break;
          }
          if (dead) continue;
          const path = { m, n: used, prev: n.path };
          if (got.length && (p.ground || p.climbing)) return { p, t, got, path };
          const key = `${Math.round(p.x / 7)},${Math.round(p.y / 7)},${Math.round(p.vy / 120)},${p.climbing ? 1 : 0}${p.jumpWas ? 1 : 0}${p.ground ? 1 : 0}${p.sprung ? 1 : 0},${got.length},${moving ? Math.floor(t / 0.4) % 24 : 0}`;
          if (seen.has(key)) continue;
          seen.add(key);
          push({ p, t, g: n.g + 1, got, path });
        }
      }
      return null;
    }
    function solve(l) {
      startLevel(l);
      let p = { ...S.p }, t = 0;
      const moves = [];
      const items = [...S.items];
      const door = { x: S.door.x + TILE / 2, y: S.door.y + TILE / 2 + 4, door: true };
      while (true) {
        const left = items.filter(i => !i.done);
        // one floor after the other, from the bottom up
        const low = Math.max(...left.map(i => i.y));
        const r = search(p, t, left.length ? left.filter(i => i.y === low) : [door]);
        if (!r) return { ok: false, missing: left.length ? left.map(i => `${i.kind}@${Math.floor(i.x / TILE)},${Math.floor(i.y / TILE)}`).join(' ') : 'door' };
        const part = [];
        for (let q = r.path; q; q = q.prev) part.unshift([q.m, q.n]);
        moves.push(...part);
        p = r.p; t = r.t;
        for (const it of r.got) { if (it.door) return { ok: true, moves }; it.done = true; }
      }
    }
    for (let l = 0; l < 10; l++) {
      const found = solve(l);
      let stars = 0, secs = 0;
      if (found.ok) {   // play the route again through the real game, with the same controls
        startLevel(l);
        for (const [m, n] of found.moves) {
          S.pointerKeys = MOVES[m];
          for (let i = 0; i < n && game.state === 'playing'; i++) updateGame(STEP);
        }
        for (let i = 0; i < 30 && game.state === 'playing'; i++) updateGame(STEP);
        stars = game.result ? game.result.stars : 0; secs = Math.round(S.time);
      }
      ok(found.ok && stars === 3, `level ${l + 1}: solver ${stars} stars in ${secs} s (par ${LEVELS[l].par})` + (found.ok ? '' : ', cannot reach ' + found.missing) + (found.ok && stars < 3 ? ` [lives ${S.lives} keys ${S.keys} gems ${S.gems}]` : ''));
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
