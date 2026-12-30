// Tests for 58 · Meadow Leaper (run with: npm test -- 58-meadow-leaper)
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
    game.silent = true;   // no sounds or particles while the robot plays

    // ---------- Meadows ----------
    ok(Object.values(PIECES).every(p => p.every(r => r.length === p[0].length)), 'every piece of meadow has rows of equal length');
    ok(LEVELS.every(l => { const m = buildMap(l).join(''); return (m.match(/A/g) || []).length === 3 && (m.match(/P/g) || []).length === 1 && (m.match(/H/g) || []).length === 1 && m.includes('C'); }), 'every level has a start, a home, a checkpoint and 3 acorns');

    // ---------- Running and jumping ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const fresh = () => { startLevel(0); S.foes = []; releaseControls(); return S.hero; };
    let p = fresh(); let x = p.x; keys.right = true; run(0.5); keys.right = false; ok(p.x > x + 60 && p.ground, 'arrow right runs');
    p = fresh(); const y = p.y; keys.up = true; let top = y; for (let i = 0; i < 90; i++) { updateGame(STEP); top = Math.min(top, p.y); } const high = y - top;
    releaseControls(); run(0.5); keys.fire = true; updateGame(STEP); keys.fire = false; top = y; for (let i = 0; i < 90; i++) { updateGame(STEP); top = Math.min(top, p.y); }
    ok(high > 3 * TILE && y - top < high / 2, 'holding jump goes higher than a tap (' + Math.round(high) + ' / ' + Math.round(y - top) + ')');
    p = fresh(); press(' '); updateGame(STEP); ok(p.vy < 0, 'Space jumps'); releaseControls();
    p = fresh(); onPointer('down', p.x - camera() + 100, p.y - 10); run(0.3); ok(p.x > S.spawn.x + 30 && p.ground, 'holding the mouse ahead runs there'); onPointer('up', 0, 0);
    const foe = (type, dy, vy) => { p = fresh(); S.foes = [{ type, x: p.x, y: p.y, ox: p.x, oy: p.y, vx: 0, vy: 0, wait: 9, gone: false, down: 0 }]; p.y -= dy; p.vy = vy; p.ground = false; run(0.1); return S.foes[0]; };
    ok(foe('g', 24, 200).gone && S.hearts === 3 && p.vy < 0, 'landing on a grub tucks it in and bounces');
    ok(!foe('b', 24, 200).gone && S.hearts === 2, 'a burr stings even from above');
    foe('g', 0, 0); ok(S.hearts === 2 && S.safe > 0, 'running into a grub costs a heart');
    p = fresh(); p.y = ROWS * TILE + 60; p.ground = false; updateGame(STEP); ok(S.hearts === 2 && p.x === S.spawn.x, 'falling in the water goes back to the start');
    fresh(); S.hearts = 1; hurt(false, 0); ok(game.result && !game.result.won, 'no hearts, level lost');
    p = fresh(); S.items = [{ kind: 'acorn', x: p.x, y: p.y - 14 }]; updateGame(STEP); ok(S.acorns === 1 && !S.items.length, 'acorns are collected');
    ok(starsFor(3, 0) === 3 && starsFor(2, 0) === 2 && starsFor(2, 1) === 1, 'stars: home, acorns, hearts');

    // ---------- Robot: a best-first search over the real rules. It tries holding each key mix for a
    // tenth of a second, on copies of the game, until it gets every acorn and then home, unhurt. ----------
    const copy = (s) => ({ ...s, hero: { ...s.hero }, spawn: { ...s.spawn }, foes: s.foes.map(f => ({ ...f })), movers: s.movers.map(m => ({ ...m })), springs: s.springs.map(a => ({ ...a })) });
    const MOVES = [['right'], ['right', 'up'], ['left'], ['left', 'up'], [], ['up']];
    function solve(l) {
      startLevel(l);
      const goals = S.items.filter(i => i.kind === 'acorn').sort((a, b) => a.x - b.x);
      const score = (s, depth) => {
        const next = goals.find(g => s.items.includes(g));
        const g = next || s.home, h = s.hero;
        return (3 - s.acorns) * 100000 + Math.abs(h.x - g.x) + 0.6 * Math.abs(h.y - g.y) + depth * 0.5;
      };
      const heap = [];
      const put = (n) => { heap.push(n); let i = heap.length - 1; while (i && heap[(i - 1) >> 1].k > n.k) { heap[i] = heap[(i - 1) >> 1]; i = (i - 1) >> 1; } heap[i] = n; };
      const take = () => { const first = heap[0], last = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].k < heap[c].k) c++; if (heap[c].k >= last.k) break; heap[i] = heap[c]; i = c; } heap[i] = last; } return first; };
      const seen = new Set(), visits = new Map();
      put({ s: copy(S), depth: 0, k: 0, path: null });
      let tries = 0;
      while (heap.length && tries < 200000) {
        const node = take();
        for (let m = 0; m < MOVES.length; m++) {
          tries++;
          S = copy(node.s); releaseControls(); game.state = 'playing'; game.result = null;
          for (const k of MOVES[m]) keys[k] = true;
          for (let i = 0; i < 12 && game.state === 'playing'; i++) updateGame(STEP);
          const path = { m, back: node.path };
          if (game.result) { if (game.result.stars === 3) return { path, tries }; continue; }
          if (S.lost) continue;
          const h = S.hero;
          const key = [Math.round(h.x / 14), Math.round(h.y / 14), Math.sign(Math.round(h.vy / 150)), Math.round(h.vx / 100), h.ground, S.wasJump, S.acorns, Math.floor(S.time / 0.7) % 8].join();
          if (seen.has(key)) continue;
          seen.add(key);
          const cell = [h.x >> 5, h.y >> 5, S.acorns].join(), times = visits.get(cell) || 0;
          visits.set(cell, times + 1);
          put({ s: S, depth: node.depth + 1, k: score(S, node.depth + 1) + times, path });
        }
      }
      return null;
    }
    for (let l = 0; l < 10; l++) {
      const found = solve(l);
      let replay = 0, secs = 0;
      if (found) {
        const moves = []; for (let n = found.path; n; n = n.back) moves.unshift(n.m);
        startLevel(l); releaseControls();
        for (const m of moves) { releaseControls(); for (const k of MOVES[m]) keys[k] = true; for (let i = 0; i < 12 && game.state === 'playing'; i++) updateGame(STEP); }
        replay = game.result ? game.result.stars : 0; secs = Math.round(S.time);
      }
      releaseControls();
      ok(replay === 3, `level ${l + 1}: the robot wins with ${replay} stars in ${secs} s (${found ? found.tries : 'no way found'}${found ? ' tries' : ', reached x=' + Math.round(S.hero.x) + ' of ' + S.width})`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
