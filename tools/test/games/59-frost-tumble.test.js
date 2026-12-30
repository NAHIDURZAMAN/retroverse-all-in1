// Tests for 59 · Frost Tumble (run with: npm test -- 59-frost-tumble)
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

    // ---------- Stages ----------
    ok(LEVELS.every(l => l.map.length === 9 && l.map.every(r => r.length === 15) && (l.map.join('').match(/P/g) || []).length === 1), 'every stage has nine rows of 15 and one Mirri');
    const above = (l) => S.ledges.some(o => o.y > l.y && o.y - l.y <= 3 * TILE && o.x0 < l.x1 && o.x1 > l.x0);
    const stuck = []; LEVELS.forEach((l, i) => { startLevel(i); S.ledges.filter(a => a.y !== FLOOR && !above(a)).forEach(a => stuck.push([i + 1, a.y / TILE, a.x0 / TILE])); }); ok(!stuck.length, 'every ledge can be reached from the one below ' + stuck.join(' '));

    // ---------- Frost and snowballs ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const fresh = (foes) => { random = makeRandom(1); startLevel(0); releaseControls(); S.foes = []; return foes.map(([t, x, y]) => Object.assign(addFoe(t, x, y || FLOOR), { think: 99, vx: 0 })); };
    let p; fresh([['s', 400]]); p = S.hero; let x = p.x; keys.right = true; run(0.3); releaseControls(); ok(p.x > x + 30, 'arrow right walks');
    p.x = 30; keys.up = true; run(0.05); releaseControls(); run(0.8); ok(p.y === FLOOR, 'up jumps and lands again');
    p.x = 240; keys.up = true; run(0.05); releaseControls(); run(0.8); ok(p.y === 13 * TILE, 'a jump reaches the next ledge from below');
    keys.down = true; run(0.05); releaseControls(); run(0.6); ok(p.y === FLOOR, 'down drops through a ledge');
    let [a] = fresh([['s', 130]]); press(' '); run(0.3); ok(a.state === 'walk' && a.frost === 1, 'one puff only half freezes');
    keys.fire = true; run(0.7); releaseControls(); ok(a.state === 'ball', 'three puffs make a snowball');
    run(8.5); ok(a.state === 'walk' && a.frost === 0, 'an unkicked snowball melts again');
    let b; [a, b] = fresh([['s', 80], ['s', 300]]); a.state = 'ball'; S.hero.x = 52; S.hero.face = 1; press(' '); ok(a.state === 'roll', 'frost button next to a snowball kicks it');
    run(2); ok(!S.foes.includes(a) && !S.foes.includes(b) && S.gems.length + 1 > 1, 'the rolling ball bowls over the next imp and breaks on the wall');
    run(2); ok(game.result && game.result.won, 'no imps left wins the stage');
    fresh([['s', 60]]); run(0.1); ok(S.lives === 2 && S.safe > 0, 'touching an imp costs a life');
    [a] = fresh([['s', 60]]); a.state = 'ball'; run(0.3); ok(S.lives === 3, 'snowballs are harmless');
    fresh([['s', 400]]); S.lives = 1; hurt(); ok(game.result && !game.result.won, 'three catches and the stage is lost');
    startLevel(9); const boss = S.foes.find(f => f.type === 'K'); S.puffs = [{ x: boss.x - 20, y: boss.y - 20, vx: 360, life: 0.3 }]; updatePuffs(STEP); ok(boss.frost === 0 && boss.hp === 5, 'frost cannot touch Old Smokestack');
    a = addFoe('s', boss.x - 60, FLOOR); startRolling(a, 1); run(0.3); ok(boss.hp === 4 && !S.foes.includes(a), 'a snowball hurts it');
    ok(starsFor(0, 50, 60) === 3 && starsFor(1, 50, 60) === 2 && starsFor(1, 70, 60) === 1, 'stars: clear, lives, time');

    // ---------- Robot: climbs to the nearest snowball or imp, puffs, and kicks ----------
    // Which ledge is under a point, and the first step of the way from one ledge to another
    const under = (x, y) => S.ledges.filter(l => x > l.x0 - 6 && x < l.x1 + 6 && l.y >= y - 1).sort((m, n) => m.y - n.y)[0];
    const links = (l) => S.ledges.filter(o => o !== l && o.x0 < l.x1 - 8 && o.x1 > l.x0 + 8 && Math.abs(o.y - l.y) <= (o.y < l.y ? 3 : 12) * TILE);
    function nextStep(from, to) {
      const queue = [[from, null]], seen = new Set([from]);
      while (queue.length) {
        const [l, first] = queue.shift();
        if (l === to) return first;
        for (const o of links(l)) if (!seen.has(o)) { seen.add(o); queue.push([o, first || o]); }
      }
      return null;
    }
    function steer(reach) {
      releaseControls();
      const p = S.hero;
      if (!S.foes.length) return;
      // Puff at any imp that is close, level with Mirri and in the way
      const close = S.foes.find(f => f.type !== 'K' && f.state === 'walk' && Math.abs(f.y - p.y) < 22 && Math.abs(f.x - p.x) < reach);
      if (close) {
        const dir = Math.sign(close.x - p.x) || 1;
        if (p.face !== dir) keys[dir > 0 ? 'right' : 'left'] = true;
        keys.fire = true;
        return;
      }
      const balls = S.foes.filter(f => f.state === 'ball' && f.ground);
      const imps = S.foes.filter(f => f.state === 'walk' && f.type !== 'K');
      const far = (f) => Math.abs(f.y - p.y) * 3 + Math.abs(f.x - p.x);
      const goal = (balls.length ? balls : imps).sort((a, b) => far(a) - far(b))[0];
      if (!goal || !p.ground) { if (goal) keys[goal.x > p.x ? 'right' : 'left'] = !(Math.abs(goal.x - p.x) < 20); return; }
      const from = under(p.x, p.y), to = under(goal.x, goal.y - 4);
      const via = from !== to ? nextStep(from, to) : null;
      if (via) {
        const lo = Math.max(from.x0, via.x0) + 12, hi = Math.min(from.x1, via.x1) - 12;
        const x = clamp(goal.x, lo, Math.max(lo, hi));
        if (Math.abs(p.x - x) > 4) keys[x > p.x ? 'right' : 'left'] = true;
        else if (!S.foes.some(f => f.state === 'walk' && Math.abs(f.x - p.x) < 44 && Math.abs(f.y - via.y) < 40)) keys[via.y < from.y ? 'up' : 'down'] = true;   // wait if an imp is in the way
        return;
      }
      // Same ledge: a ball is kicked from the side that leaves the longer run
      const dx = goal.x - p.x, dir = Math.sign(dx) || 1;
      if (goal.state === 'ball') {
        if (Math.abs(dx) < 34) { if (p.face !== dir) keys[dir > 0 ? 'right' : 'left'] = true; keys.fire = true; }
        else keys[dir > 0 ? 'right' : 'left'] = true;
      } else if (Math.abs(dx) > reach - 20) keys[dir > 0 ? 'right' : 'left'] = true;
      else { if (p.face !== dir) keys[dir > 0 ? 'right' : 'left'] = true; keys.fire = true; }
    }
    // Before acting, the robot tries its keys on a copy of the stage, and picks others if Mirri would get caught
    const copy = (s) => ({ ...s, hero: { ...s.hero }, foes: s.foes.map(f => ({ ...f })), puffs: s.puffs.map(q => ({ ...q })), gems: s.gems.map(g => ({ ...g })) });
    const OTHERS = [['up'], ['left'], ['right'], ['fire'], ['left', 'up'], ['right', 'up'], ['down'], []];
    function dodge() {
      const real = S, wanted = Object.keys(keys).filter(k => keys[k]);
      const safe = (list) => {
        S = copy(real); releaseControls(); for (const k of list) keys[k] = true;
        for (let i = 0; i < 48 && game.state === 'playing'; i++) updateGame(STEP);
        const good = S.lost === real.lost;
        game.state = 'playing'; game.result = null;
        return good;
      };
      const choice = [wanted, ...OTHERS].find(safe) || wanted;
      S = real; releaseControls(); for (const k of choice) keys[k] = true;
    }
    function play(l, seed) {
      random = makeRandom(seed); startLevel(l);
      for (let n = 0; game.state === 'playing' && n < 120 * 300; n++) { if (n % (3 + seed % 9) === 0) { steer(60 + 25 * (seed % 4)); dodge(); } updateGame(STEP); }
      releaseControls();
      return { stars: game.result ? game.result.stars : 0, t: Math.round(S.time), left: S.foes.length };
    }
    for (let l = 0; l < 10; l++) {
      const r = [];
      for (let seed = 1; seed <= 60 && !r.some(a => a.stars === 3); seed++) r.push(play(l, seed));
      const best = r.reduce((a, b) => (b.stars > a.stars ? b : a));
      ok(best.stars === 3, `level ${l + 1}: robot best ${best.stars} stars in ${best.t} s (par ${LEVELS[l].par}), ${r.filter(a => a.stars).length} of ${r.length} tries won`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
