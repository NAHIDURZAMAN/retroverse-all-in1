// Tests for 130 · Mole Miner (run with: npm test -- 130-mole-miner)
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

    // ---------- The maps ----------
    ok(LEVELS.every(l => l.map.length === ROWS && l.map.every(r => r.length === COLS && /^[#\-XoOMbw]+$/.test(r))), 'every map is 11 × 14 and uses known letters');
    ok(LEVELS.every(l => l.map.every((row, r) => [...row].every((ch, c) => ch !== 'O' || r === ROWS - 1 || !'-bwM'.includes(l.map[r + 1][c])))), 'no boulder starts over a tunnel');
    ok(LEVELS.every(l => l.map.join('').split('M').length === 2 && l.map.join('').includes('o')), 'each has one start and crystals to find');

    // ---------- The rules, on a small made-up mine ----------
    const run = (s) => { for (let i = 0; i < Math.round(s * 120) && game.state === 'playing'; i++) updateGame(STEP); };
    const mine = (put = {}) => {
      startLevel(0); S.foes = []; S.boulders = []; S.safe = 0;
      S.grid = Array.from({ length: ROWS }, () => Array(COLS).fill('#')); S.grid[5][5] = '-'; S.grid[13][0] = 'o'; S.ore = 1;
      S.mole = walker(5, 5, MOLE_WALK); Object.assign(S, put);
    };
    const rock = (c, r) => { S.grid[r][c] = '-'; const b = { c, r, y: r, state: 'rest', wait: 0 }; S.boulders.push(b); return b; };
    const beetle = (c, r) => { S.grid[r][c] = '-'; const f = { ...walker(c, r, 2), type: 'b', home: [c, r], away: 0, dead: false, last: null }; S.foes.push(f); return f; };
    mine(); press('ArrowRight'); run(0.5); keys.right = false; ok(S.mole.c >= 6 && S.grid[5][6] === '-', 'an arrow digs a tunnel');
    mine(); S.grid[5][6] = 'o'; S.ore = 2; press('d'); keys.right = false; run(0.5); ok(S.ore === 1 && S.score === 100, 'crystals are collected');
    mine(); S.grid[5][6] = 'X'; press('ArrowRight'); run(0.5); keys.right = false; ok(S.mole.c === 5, 'granite cannot be dug');
    mine(); S.grid[13][0] = '#'; S.grid[5][6] = 'o'; press('ArrowRight'); run(0.4); keys.right = false; ok(game.result && game.result.won && game.result.stars === 3, 'the last crystal wins the level');
    mine(); let b = rock(3, 3); S.grid[4][3] = '-'; S.grid[5][3] = '-'; let f = beetle(3, 5); f.speed = 0; run(1.6); ok(f.dead && b.y === 5 && S.score === 500, 'a falling boulder crushes a beetle');
    mine(); b = rock(5, 4); run(0.3); ok(b.state === 'wobble' && b.y === 4, 'a boulder wobbles before it falls'); run(1); ok(S.lives === 2, 'and lands on a mole that stays');
    mine(); b = rock(6, 5); press('ArrowRight'); keys.right = false; S.grid[5][7] = '-'; S.grid[6][7] = '#'; press('ArrowRight'); run(0.4); keys.right = false; ok(b.c === 7, 'a boulder can be shoved along a tunnel');
    mine(); S.face = 'right'; f = beetle(6, 5); f.speed = 0; press(' '); ok(f.dead && S.grid[5][6] === '#' && S.loads === 0, 'Space buries a beetle next door');
    S.safe = 0; S.mole = walker(0, 0, MOLE_WALK); S.grid[0][0] = '-'; run(9); ok(!f.dead, 'a buried beetle crawls out again later');
    mine({ loads: 0 }); press('ArrowRight'); run(1); keys.right = false; ok(S.loads >= 1, 'digging refills the soil');
    mine(); beetle(5, 5); run(0.1); ok(S.lives === 2 && S.lost === 1, 'a beetle catches the mole');
    mine({ lives: 1 }); beetle(5, 5); run(0.1); ok(game.result && !game.result.won, 'three times and it is over');
    mine(); f = beetle(8, 5); S.grid[5][6] = S.grid[5][7] = '-'; S.level = { ...S.level, wits: 1 }; run(0.7); ok(f.x < 7.5, 'beetles follow the tunnels to you (' + f.x.toFixed(1) + ')');
    startLevel(4); const grub = S.foes.find(x => x.type === 'w'); S.safe = 0; const soil = () => S.grid.flat().filter(v => v === '-').length, before = soil(); for (let i = 0; i < 360; i++) moveFoe(grub, STEP); ok(soil() > before, 'the grub digs its own tunnels');
    startLevel(0); onPointer('down', LEFT + (S.mole.x + 2.5) * TILE, TOP + (S.mole.y + 0.5) * TILE, 'touch'); ok(S.touchDir === 'right', 'a finger steers'); onPointer('up', 0, 0, 'touch'); run(0.5); ok(S.mole.c === S.start[0] + 1, 'a tap takes one step');
    ok(starsFor(0, 40, 45) === 3 && starsFor(1, 40, 45) === 2 && starsFor(2, 60, 45) === 1, 'stars: crystals, lives, time');

    // ---------- Robot: cheapest safe way to the nearest crystal, soil on beetles that come close ----------
    function steer() {
      const m = S.mole;
      const live = S.foes.filter(x => !x.dead);
      const at = fillTarget();
      if (S.loads && at && live.some(x => foeOn(x, ...at) && Math.hypot(x.x - m.x, x.y - m.y) < 1.7)) fill();
      if (m.moving) { for (const d in DIRS) keys[d] = false; return; }
      const danger = (c, r) => {
        let d = 0;
        for (const x of live) { const k = Math.abs(x.x - c) + Math.abs(x.y - r); if (k < 3) d += (3 - k) * 4; }
        for (const rk of S.boulders) if (rk.c === c && r > rk.y - 0.5) {
          let gap = false; for (let y = Math.round(rk.y) + 1; y < r; y++) if (S.grid[y][c] !== '-') gap = true;
          if (!gap) d += rk.state === 'rest' ? 1 : 40;
        }
        return d;
      };
      const best = new Map([[m.c + ',' + m.r, 0]]);
      const open = [{ c: m.c, r: m.r, cost: 0, first: null }];
      let dir = null;
      while (open.length) {
        open.sort((p, q) => p.cost - q.cost);
        const p = open.shift();
        if (S.grid[p.r][p.c] === 'o') { dir = p.first; break; }
        for (const [d, [dc, dr]] of Object.entries(DIRS)) {
          const c = p.c + dc, r = p.r + dr, k = c + ',' + r;
          if (!inside(c, r) || S.grid[r][c] === 'X' || boulderAt(c, r)) continue;
          const cost = p.cost + (S.grid[r][c] === '-' ? 1 : 1.3) + danger(c, r);
          if (!best.has(k) || cost < best.get(k)) { best.set(k, cost); open.push({ c, r, cost, first: p.first || d }); }
        }
      }
      for (const d in DIRS) keys[d] = d === dir;
      S.want = dir;
    }
    function play(l, seed) {
      random = makeRandom(seed); startLevel(l); let n = 0;
      while (game.state === 'playing' && n++ < 120 * 200) { steer(); updateGame(STEP); }
      releaseControls();
      return { stars: game.result ? game.result.stars : 0, t: Math.round(S.time), left: S.ore };
    }
    for (let l = 0; l < 10; l++) { const r = [1, 2, 3, 4, 5, 6, 7, 8].map(s => play(l, s)); ok(r.some(a => a.stars > 0) && r.some(a => a.stars === 3), `level ${l + 1}: robot stars ${r.map(a => a.stars).join(' ')}, seconds ${r.map(a => a.t).join(' ')}, left ${r.map(a => a.left).join(' ')} (par ${LEVELS[l].par})`); }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
