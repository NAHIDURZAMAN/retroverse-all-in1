// Tests for 93 · Castle Keepers (run with: npm test -- 93-castle-keepers)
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
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    ok(STORAGE_KEY === 'retroverse:' + INFO.id && saved.version === 1 && saved.levels[1].stars === 2, 'the save has the usual format');
    localStorage.setItem(STORAGE_KEY, '{"version":1,"unlocked":"x","levels":{"1":{"stars":99}}}'); loadProgress();
    ok(progress.unlocked === 1 && progress.levels[1].stars === 3, 'odd values in a save are repaired');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); updateGame(STEP); drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');
    game.silent = true;   // no sounds or particles while the robots play
    // ---------- Building ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    ok(LEVELS.every(l => l.map.length === ROWS && l.map.every(r => r.length === COLS) && l.map.join('').split('K').length === 2 && l.map.join('').includes('E')), 'every map is 10 × 11 with one keep and at least one gate');
    ok(LEVELS.every((l, i) => { startLevel(i); return S.paths.every(p => p.length > 1 && p[p.length - 1].c === S.keep.c && p[p.length - 1].r === S.keep.r); }), 'every gate has a way to the keep');
    startLevel(0); ok(place('tower', 2, 6) && S.coins === 60, 'a tower costs coins');
    ok(!place('tower', 2, 6) && !place('tower', 4, 0) && !place('mill', 3, 3), 'no building on a taken square, on a gate, or pieces not yet known');
    ok(remove(2, 6) && S.coins === 110 && !at(2, 6), 'a new piece can be taken back for all its coins');
    ok(!remove(S.keep.c, S.keep.r), 'the keep cannot be removed');
    S.coins = 5; ok(!place('wall', 1, 1), 'not without coins');
    startLevel(0); S.coins = 999; const straight = S.paths[0].length; for (let c = 2; c <= 7; c++) place('wall', c, 5); ok(S.paths[0].length > straight && !S.paths[0].some(s => at(s.c, s.r) && at(s.c, s.r).kind === 'wall'), 'raiders walk round a wall');

    // ---------- Raids ----------
    startLevel(0); ok(ringBell() && S.phase === 'raid' && !place('tower', 2, 6), 'no building during a raid'); run(2); ok(S.foes.length > 0, 'raiders come out of the gate');
    run(60); ok(game.result && !game.result.won, 'with no towers the keep falls');
    startLevel(0); S.coins = 999; for (let r = 5; r < 9; r++) { place('tower', 3, r); place('tower', 5, r); } const before = S.coins; ringBell(); run(60);
    ok(S.phase === 'build' && S.night === 1 && S.coins > before + 60, 'a raid beaten brings dawn and coins');
    ringBell(); run(60); ok(game.result && game.result.won && game.result.stars === 3, 'all raids beaten wins with 3 stars');
    startLevel(3); S.coins = 999; place('wall', 4, 6); const w = at(4, 6); S.phase = 'raid'; S.queue = []; addFoe('brute', { c: 4, r: 6 }); S.foes[0].r = 5; S.foes[0].y -= CS; S.foes[0].to = { c: 4, r: 6 }; run(1); ok(w.hp < w.max, 'raiders break what stands in the way');
    startLevel(7); ok(enterCost(0, 'climber') < 9, 'open ground is cheap'); S.coins = 999; place('wall', 3, 3); ok(enterCost(idx(3, 3), 'climber') < enterCost(idx(3, 3), 'bandit'), 'climbers go over walls');
    startLevel(2); S.coins = 999; place('spikes', 4, 6); S.phase = 'raid'; addFoe('bandit', { c: 4, r: 6 }); const hp = S.foes[0].hp; stepFoe(S.foes[0], 0.5); ok(S.foes[0].hp < hp, 'spike pits hurt');
    const a = { type: 'shield', hp: 75 }, b = { type: 'bandit', hp: 45 }; hurt(a, 10, true); hurt(b, 10, true); ok(75 - a.hp < 45 - b.hp, 'shields turn arrows aside');

    // ---------- Keyboard, mouse and touch ----------
    startLevel(4); press('1'); ok(S.pick === 'wall', 'number keys choose a piece'); S.cur = { c: 0, r: 0 }; press('ArrowRight'); press('ArrowDown'); press(' '); ok(at(1, 1) && at(1, 1).kind === 'wall', 'arrows move, Space places');
    press('x'); press(' '); ok(!at(1, 1), 'X removes');
    press('2'); onPointer('down', 2.5 * CS, 6.5 * CS, 'touch'); ok(at(2, 6) && at(2, 6).kind === 'tower', 'a tap places a piece');
    const bt = BUTTONS.find(o => o.id === 'spikes'); onPointer('down', bt.x + 5, bt.y + 5, 'touch'); ok(S.pick === 'spikes', 'the buttons under the grounds work');
    press('n'); ok(S.phase === 'raid', 'N rings the bell'); press('f'); ok(S.fast, 'F speeds the raid up');

    function botBuild(opt) {
      const lvl = S.level, can = (k) => lvl.can.includes(k);
      const dist = (a, b) => Math.hypot(a.c - b.c, a.r - b.r);
      if (can('mill') && opt.mill && S.night === 0) place('mill', clamp(S.keep.c + 3, 0, 9), 10);
      for (let guard = 0; guard < 60; guard++) {
        const road = [];
        for (const path of S.paths) path.forEach((s) => road.push(s));
        const count = (k) => S.grid.filter((p) => p && p.kind === k).length;
        let kind = 'tower';
        if (can('spikes') && count('spikes') < count('tower') * opt.spikes) kind = 'spikes';
        else if (can('sling') && count('sling') < Math.floor(count('tower') * opt.sling)) kind = 'sling';
        if (S.coins < PIECES[kind].cost) return;
        let best = null, value = -1;
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            if (at(c, r) || S.ground[idx(c, r)] === '#' || isGate(c, r)) continue;
            const onRoad = road.some((s) => s.c === c && s.r === r);
            let v = 0;
            if (kind === 'spikes') v = onRoad ? 20 - dist({ c, r }, S.keep) + road.filter((s) => s.c === c && s.r === r).length * 6 : -1;
            else if (!onRoad) {
              const def = PIECES[kind];
              for (const s of road) {
                const d = dist({ c, r }, s);
                if (d <= def.range && d >= (def.near || 0)) v += 1 / (1 + dist(s, S.keep) * 0.15);
              }
              v -= dist({ c, r }, S.keep) * 0.05;
            }
            if (v > value) { value = v; best = { c, r }; }
          }
        }
        if (!best || !place(kind, best.c, best.r)) return;
      }
    }
    function botPlay(l, seed, opt) {
      random = makeRandom(seed); startLevel(l);
      let n = 0;
      while (game.state === 'playing' && n < 120 * 600) {
        if (S.phase === 'build') { botBuild(opt); ringBell(); }
        updateGame(STEP);
        n++;
      }
      return { stars: game.result ? game.result.stars : 0, night: S.night, keep: Math.round(S.keep.hp / S.keep.max * 100), lost: S.lost, t: Math.round(S.time) };
    }
    // ---------- Robot: covers the roads with towers, pits and mangonels ----------
    const styles = [{ spikes: 0.8, sling: 0.7, mill: 0 }, { spikes: 1.3, sling: 0.34, mill: 0 }];
    for (let l = 0; l < 10; l++) {
      const r = styles.map((s, i) => botPlay(l, i + 1, s));
      ok(r.some(a => a.stars === 3), `level ${l + 1}: robot stars ${r.map(a => a.stars).join(' ')}, keep ${r.map(a => a.keep + '%').join(' ')}`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
