// Tests for 44 · River Pearls (run with: npm test -- 44-river-pearls)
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
    ok(JSON.parse(localStorage.getItem('retroverse:river-pearls')).version === 1, 'saved as retroverse:river-pearls, version 1');
    localStorage.setItem(STORAGE_KEY, '{"version":1,"unlocked":"x","levels":{"1":{"stars":99}}}'); loadProgress();
    ok(progress.unlocked === 1 && progress.levels[1].stars === 3, 'odd values in a save are repaired');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    for (let i = 0; i < 10; i++) { startLevel(i); updateGame(STEP); drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');
    game.silent = true;   // no sounds or particles while the robots play

    // ---------- The rivers ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    for (let l = 0; l < 10; l++) {
      startLevel(l); let cross = 0, near = 1e9;
      for (let i = 0; i < S.path.length; i += 4) {
        const [x, y] = S.path[i]; if (x > 0) near = Math.min(near, Math.hypot(x - S.gun.x, y - S.gun.y));
        for (let j = i + 40; j < S.path.length; j += 4) if (Math.hypot(x - S.path[j][0], y - S.path[j][1]) < D - 1) cross++;
      }
      ok(!cross && near > 40 && S.path.every(([x, y]) => x > -40 && x < W - 8 && y > 8 && y < H - 8), `level ${l + 1}: the river stays inside, never crosses itself and leaves room for the otter (${Math.round(S.length)} px, nearest ${Math.round(near)})`);
    }

    // ---------- The chain ----------
    const make = (colors, start = 600) => { startLevel(0); S.toCome = 0; S.chain = colors.map((color, i) => ({ s: start - i * D, color, power: null, ox: 0, oy: 0, pull: 0 })); };
    make([0, 1, 1, 0]); ok(!checkMatch(1, false) && S.chain.length === 4, 'two of a colour stay');
    make([0, 1, 1, 1, 2]); ok(checkMatch(2, false) && S.chain.length === 2 && S.score === 30, 'three of a colour pop');
    make([0, 0, 1, 1, 1, 0]); checkMatch(3, false); run(1.5); ok(S.chain.length === 0 && S.score > 60, 'the gap closes and makes a combo');
    make([2, 1, 1, 1, 0]); const front = S.chain[0].s; checkMatch(2, false); run(0.2); ok(Math.abs(S.chain[0].s - front) < 1, 'different colours wait for the rear to arrive');
    make([0, 1, 2]); S.chain[0].s = 700; const tail = S.chain[2].s; run(1); ok(S.chain[2].s > tail && S.chain[0].s === 700, 'the rear pushes forward');
    make([0, 1, 1, 0]); let at = pointAt(S.chain[1].s + R); insertPearl(1, { x: at.x, y: at.y - 8, color: 1 }); ok(S.chain.length === 2, 'a shot pearl joins the chain and completes a group');
    make([0, 1, 2]); insertPearl(1, { ...pointAt(S.chain[1].s - R), color: 3 }); ok(S.chain.map(p => p.color).join('') === '0132' && S.chain.every((p, i) => !i || S.chain[i - 1].s - p.s >= D - 0.01), 'pearls move up to make room');
    make([0, 1, 1, 1, 2]); S.chain[2].power = 'slow'; checkMatch(2, false); ok(S.slow > 0, 'a calm pearl slows the river');
    make([0, 1, 1, 1, 2, 3]); S.chain[2].power = 'bomb'; checkMatch(2, false); ok(S.chain.length < 3, 'a bomb pearl takes its neighbours');
    make([0, 1, 1, 1, 2]); S.chain[2].power = 'back'; checkMatch(2, false); const b0 = S.chain[S.chain.length - 1].s; run(0.5); ok(S.chain[S.chain.length - 1].s < b0, 'a back pearl pushes the river upstream');
    make([3, 3]); S.next = [0, 1]; fixShooter(); ok(S.next.join() === '3,3', 'the otter only holds colours that are still there');

    // ---------- Controls ---------- 
    startLevel(0); const a0 = S.angle; keys.right = true; run(0.3); keys.right = false; ok(S.angle > a0, 'arrows turn the otter');
    const [n0, n1] = S.next; press('x'); ok(S.next[0] === n1 && S.next[1] === n0, 'X swaps the pearls'); press(' '); ok(!!S.shot, 'Space shoots');
    startLevel(0); onPointer('down', 400, 320, 'mouse', 0); ok(Math.abs(S.angle) < 0.01 && !!S.shot, 'a click aims and shoots');
    startLevel(0); onPointer('down', 240, 500, 'touch', 0); ok(!S.shot, 'a finger aims first'); onPointer('up', 240, 500, 'touch', 0); ok(!!S.shot, 'and shoots when it lets go');
    startLevel(0); const k = S.next[1]; onPointer('down', S.gun.x, S.gun.y, 'touch', 0); onPointer('up', S.gun.x, S.gun.y, 'touch', 0); ok(!S.shot && S.next[0] === k, 'a tap on the otter only swaps');
    startLevel(0); S.chain = [{ s: S.length - 1, color: 0, power: null, ox: 0, oy: 0, pull: 0 }]; run(3); ok(game.result && !game.result.won, 'the whirlpool ends the level');
    ok(starsFor(0.5, 50, 60) === 3 && starsFor(0.9, 50, 60) === 2 && starsFor(0.9, 70, 60) === 1, 'stars: cleared, safe distance, time');

    // ---------- Robot: looks along every direction and shoots at the best group ----------
    function aim() {
      let best = null;
      for (let slot = 0; slot < 2; slot++) {
        const color = S.next[slot];
        for (let a = -Math.PI; a < Math.PI; a += 0.035) {
          let i = -1, x = 0, y = 0;
          for (let d = 40; d < 700 && i < 0; d += 8) { x = S.gun.x + Math.cos(a) * d; y = S.gun.y + Math.sin(a) * d; if (x < -10 || x > W + 10 || y < -10 || y > H + 10) break; i = hitAt(x, y); }
          if (i < 0) continue;
          const c = S.chain, h = c[i], f = pointAt(h.s + R), b = pointAt(h.s - R);
          const at = Math.hypot(f.x - x, f.y - y) < Math.hypot(b.x - x, b.y - y) ? i : i + 1;
          let n = 0; for (let j = at - 1; j >= 0 && c[j].color === color; j--) n++; for (let j = at; j < c.length && c[j].color === color; j++) n++;
          const score = (n >= 2 ? 100 + n * 10 : n * 20) + (1 - i / c.length) * 8 - slot;
          if (!best || score > best.score) best = { score, a, slot };
        }
      }
      return best;
    }
    function play(l, seed) {
      random = makeRandom(seed); startLevel(l); let wait = 1, n = 0;
      while (game.state === 'playing' && n++ < 120 * 600) {
        wait -= STEP;
        if (wait <= 0 && !S.shot && !S.losing) {
          const b = aim();
          if (b) { if (b.slot) swapPearls(); S.angle = b.a; shoot(); }
          wait = 0.8;          // about as quick as a good player
        }
        updateGame(STEP);
      }
      return { stars: game.result ? game.result.stars : 0, t: Math.round(S.time), reach: Math.round(S.reach * 100) };
    }
    for (let l = 0; l < 10; l++) {
      const r = [1, 2, 3, 4, 5].map(s => play(l, s));
      ok(r.filter(a => a.stars > 0).length >= 4 && r.some(a => a.stars === 3), `level ${l + 1}: robot stars ${r.map(a => a.stars).join(' ')}, seconds ${r.map(a => a.t).join(' ')} (par ${LEVELS[l].par}), river % ${r.map(a => a.reach).join(' ')}`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
