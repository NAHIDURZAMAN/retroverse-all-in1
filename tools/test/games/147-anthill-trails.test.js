// Tests for 147 · Anthill Trails (run with: npm test -- 147-anthill-trails)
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

    // ---------- Trails and ants ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    startLevel(0); ok(S.workers === 8 && !S.trails.length, 'level 1 starts with 8 workers and no trail');
    press(' '); ok(S.trails.length === 1 && S.trails[0].want === 5, 'Space lays a trail and calls 5 ants');
    press('ArrowUp'); ok(S.trails[0].want === 6, 'Up adds an ant'); press('ArrowDown'); press('ArrowDown'); ok(S.trails[0].want === 4, 'Down takes one away');
    run(14); ok(S.store >= 3, 'ants bring food home (' + S.store + ')');
    press(' '); ok(S.trails[0].shape === 1 && S.trails[0].length > 280, 'Space again bends the trail');
    press('x'); ok(!S.trails.length && !S.ants.length, 'X cuts the trail');
    startLevel(1); press('ArrowRight'); ok(S.selected === 1, 'arrows choose food'); press(' '); ok(S.trails[0].food === 1, 'and the trail goes there');
    startLevel(0); onPointer('down', 240, 300); ok(S.trails.length === 1 && S.trails[0].shape === 0, 'a tap on food lays a trail'); onPointer('down', 240, 300); ok(S.trails[0].shape === 1, 'a second tap bends it');
    startLevel(0); onPointer('down', 240, 560); onPointer('move', 120, 450); onPointer('move', 130, 340); onPointer('up', 240, 302); ok(S.trails.length === 1 && S.trails[0].points.some(p => p.x < 140), 'a trail can be drawn from the nest');
    startLevel(0); onPointer('down', 240, 560); onPointer('move', 60, 400); onPointer('up', 60, 200); ok(!S.trails.length, 'a drawing that misses the food is ignored');
    startLevel(0); onPointer('down', 240, 300); const more = BUTTONS[1]; onPointer('down', more.x + 40, more.y + 30); ok(S.trails[0].want === 6, 'the on-screen buttons work');
    startLevel(0); S.store = 12; press('e'); ok(S.workers === 9 && S.store === 8, 'an egg costs 4 food'); press('g'); ok(S.soldiers.length === 1 && S.store === 0, 'a guard costs 8'); ok(!buy('worker'), 'no food, no egg');

    // ---------- Dangers ----------
    startLevel(2); layTrail(0, null, 0); run(20); ok(S.lost > 0, 'the spider eats ants on the straight way');
    startLevel(2); layTrail(0, null, 1); run(20); ok(S.lost === 0, 'the bent trail goes round the web');
    startLevel(4); const through = [{ x: NEST.x, y: NEST.y }, { x: 180, y: 380 }, { x: 100, y: 180 }]; layTrail(0, through); S.trails[0].want = 1; run(1); const a = S.ants[0]; a.d = distance(through[0], through[1]) - 4; a.dir = 1; Object.assign(a, pointAt(a.trail, a.d)); const d0 = a.d; run(0.5); ok(a.d - d0 < 20, 'puddles slow ants down');
    startLevel(3); S.time = 20; updateGame(STEP); ok(S.beetles.length === 1, 'a beetle arrives on time');
    const beetle = S.beetles[0]; onPointer('down', beetle.x, beetle.y); ok(S.target === beetle, 'tapping a beetle sends the guards'); S.soldiers.push({ x: beetle.x, y: beetle.y, hp: 10, phase: 0 }, { x: beetle.x, y: beetle.y, hp: 10, phase: 1 }); run(12); ok(!S.beetles.length && !S.target, 'guards chase it off');
    startLevel(3); S.soldiers = []; S.pending = []; S.store = 5; S.beetles = [{ x: NEST.x, y: NEST.y - 20, hp: 16, max: 16, big: false, bite: 1, steal: 0 }]; run(3); ok(S.store < 5, 'a beetle at the door eats the pantry');
    startLevel(6); const web = S.webs[0]; rally(web); run(14); ok(web.hp <= 0, 'guards chase the spider off the cake');
    startLevel(7); layTrail(0); S.rain = 0.001; updateGame(STEP); ok(!S.trails.length && !S.ants.length, 'rain washes the trails away');
    startLevel(0); S.store = 24; layTrail(0); run(15); ok(game.result && game.result.won && game.result.stars === 3, 'a full pantry wins');
    startLevel(0); S.time = 149.99; run(0.1); ok(game.result && !game.result.won, 'winter ends the level');
    ok(starsFor(0, 50, LEVELS[0]) === 3 && starsFor(1, 50, LEVELS[0]) === 2 && starsFor(1, 90, LEVELS[0]) === 1, 'stars: food, ants, time');

    // ---------- Robot: safest routes, ants to the nearest food, eggs early, guards at enemies ----------
    function safety(food, shape) {
      const t = makeTrail(0, routePoints(food, shape), shape); let bad = 0;
      for (let d = 0; d < t.length; d += 5) { const p = pointAt(t, d); bad += (S.webs.some(w => w.hp > 0 && inCircle(p, w)) ? 10000 : 0) + (S.puddles.some(w => inCircle(p, w)) ? 3 : 0) + 1; }
      return bad;
    }
    function robot(l, seed) {
      random = makeRandom(seed); startLevel(l); const L = LEVELS[l]; let n = 0;
      while (game.state === 'playing') {
        if (n++ % 60 === 0) {
          const guards = L.beetles.length || L.webs.length ? Math.max(L.soldiers, l === 6 || S.pending.length + S.beetles.length > 0 ? 4 : 0) : 0;
          if (S.soldiers.length < guards && S.store >= 8) buy('soldier');
          while (S.soldiers.length >= guards && S.store >= 4 && S.workers < L.workers + 6 && L.goal - S.store > 12 && buy('worker'));
          const webbed = S.webs.find(w => w.hp > 0 && S.food.some(f => f.amount > 0 && [0, 1, 2].every(s => safety(f, s) >= 1000) && distance(f, w) < w.r + 20));
          const near = S.beetles.slice().sort((a, b) => distance(a, NEST) - distance(b, NEST))[0];
          if (S.soldiers.length >= 2 && (near || (webbed && S.soldiers.length >= 3))) S.target = near || webbed;
          const open = [];
          S.food.forEach((f, i) => {
            if (f.amount <= 0) return;
            const shape = [0, 1, 2].sort((a, b) => safety(f, a) - safety(f, b))[0], cost = safety(f, shape);
            if (cost >= 1000) return;
            const t = trailTo(i);
            if (!t || t.shape !== shape) layTrail(i, null, shape);
            open.push({ i, cost });
          });
          open.sort((a, b) => a.cost - b.cost);
          let free = S.workers;
          for (const t of S.trails) t.want = 0;
          for (const o of open) { const t = trailTo(o.i), take = Math.min(free, 14, S.food[o.i].amount + 1); t.want = take; free -= take; }
          if (free > 0 && open.length) trailTo(open[0].i).want += free;
        }
        updateGame(STEP);
      }
      return { stars: game.result.stars, t: Math.round(S.time), lost: S.lost, got: S.store };
    }
    for (let l = 0; l < 10; l++) { const r = [1, 2, 3].map(s => robot(l, s)); ok(r.every(a => a.stars > 0) && r.some(a => a.stars === 3), `level ${l + 1}: robot stars ${r.map(a => a.stars).join(' ')}, seconds ${r.map(a => a.t).join(' ')} (par ${LEVELS[l].par}), lost ${r.map(a => a.lost).join(' ')}, food ${r.map(a => a.got).join(' ')}`); await sleep(0); }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
