// Tests for 43 · Quarry Blasters (run with: npm test -- 43-quarry-blasters)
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

    // ---------- Quarries ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    LEVELS.forEach((l, i) => {
      startLevel(i);
      // Crates can be blasted, so only stone may separate you from a foe
      const seen = new Set([key(1, 1)]), q = [key(1, 1)];
      for (const c of q) for (const d of DIR_LIST) { const x = c % N + d.x, y = Math.floor(c / N) + d.y; if (at(x, y) !== 'stone' && !seen.has(key(x, y))) { seen.add(key(x, y)); q.push(key(x, y)); } }
      const count = Object.values(l.foes).reduce((a, b) => a + b, 0);
      ok(S.foes.length === count && S.foes.every(f => seen.has(key(f.x, f.y)) && at(f.x, f.y) === 'floor') && canEscape(S.me, S.me.speed), `quarry ${i + 1}: ${count} foes reachable, and your first keg can be escaped`);
    });
    startLevel(1); const same = S.grid.join(); startLevel(1); ok(S.grid.join() === same && S.hidden.size === 8, 'a level always grows the same quarry, with 8 things hidden');

    // ---------- Walking and kegs ----------
    const bare = () => { startLevel(0); S.ready = 0; S.grid = S.grid.map(v => (v === 'crate' ? 'floor' : v)); S.foes = [{ kind: 'grub', id: 0, x: 11, y: 11, home: { x: 11, y: 11 }, dir: null, t: 0, range: 2, cool: 99, seen: new Map() }]; S.level = { ...S.level, pace: 0 }; };
    startLevel(0); press(' '); ok(!S.kegs.length, 'no kegs while getting ready');
    bare(); keys.right = true; run(0.6); keys.right = false; ok(S.me.x >= 3, 'held arrows walk');
    bare(); press('ArrowDown'); run(0.5); ok(S.me.y === 2, 'a short press takes one step');
    bare(); press(' '); ok(S.kegs.length === 1, 'Space sets a keg'); press(' '); ok(S.kegs.length === 1, 'only one at first');
    S.me.x = 5; S.me.y = 5; ok(!canStand(1, 1), 'a keg blocks the way'); run(FUSE + 0.1); ok(!S.kegs.length && S.flames.has(key(3, 1)) && S.flames.has(key(1, 3)) && !S.flames.has(key(4, 1)), 'it blasts a cross two cells long');
    ok(!blastCells(1, 1, 2).includes(key(0, 1)) && !blastCells(2, 1, 2).includes(key(2, 2)), 'stone stops a blast');
    bare(); S.grid[key(2, 1)] = 'crate'; S.hidden.set(key(2, 1), 'keg'); placeKeg(S.me); S.me.x = 5; S.me.y = 5; run(FUSE + 0.1); ok(at(2, 1) === 'floor' && !S.flames.has(key(3, 1)) && S.items.get(key(2, 1)) === 'keg', 'a crate breaks, stops the blast and leaves its item');
    run(1); S.me.x = 2; S.me.y = 1; gather(); ok(S.me.max === 2 && !S.items.size, 'picking up a keg item lets you set two');
    bare(); S.me.max = 2; placeKeg(S.me); S.me.x = 3; run(1); placeKeg(S.me); S.me.x = 9; S.me.y = 9; run(FUSE - 0.95); ok(!S.kegs.length, 'one keg sets off the next');
    bare(); placeKeg(S.me); run(FUSE + 0.1); ok(S.lives === 2 && S.me.x === 1 && S.safe > 0, 'your own blast costs a helmet');
    S.lives = 1; hurt(); ok(game.result && !game.result.won, 'three times and it is over');
    bare(); S.foes[0] = { ...S.foes[0], x: 1, y: 1 }; updateGame(STEP); ok(S.lives === 2, 'so does touching a foe');
    bare(); S.foes[0].x = 3; S.foes[0].y = 1; placeKeg(S.me); S.me.x = 5; S.me.y = 5; run(FUSE + 0.1); ok(game.result && game.result.won && game.result.stars === 3, 'blasting the last foe wins');
    ok(starsFor(0, 50, 60) === 3 && starsFor(1, 50, 60) === 2 && starsFor(1, 70, 60) === 1, 'stars: foes, helmets, time');

    // ---------- Pointer ----------
    const centre = (v) => EDGE + (v + 0.5) * CELL;
    bare(); onPointer('down', centre(1), centre(1)); onPointer('up', centre(1), centre(1)); ok(S.kegs.length === 1, 'tapping yourself sets a keg');
    bare(); onPointer('down', centre(5), centre(3)); onPointer('up', centre(5), centre(3)); run(3); ok(S.me.x === 5 && S.me.y === 3, 'tapping a cell walks there');
    bare(); onPointer('down', 100, 100); onPointer('up', 160, 105); run(0.5); ok(S.me.x === 2, 'a swipe takes one step');

    // ---------- Foes ----------
    bare(); S.level = { ...S.level, pace: 2, smart: 1 }; let f = S.foes[0]; Object.assign(f, { x: 5, y: 5 }); S.kegs = [{ id: 1, x: 5, y: 5, fuse: FUSE, range: 2, owner: 'me' }]; S.safe = 99; run(FUSE + 0.2); ok(S.foes.length === 1, 'a sharp foe runs from a keg');
    bare(); S.level = { ...S.level, pace: 2, smart: 1 }; f = S.foes[0]; Object.assign(f, { kind: 'prowler', x: 9, y: 1 }); const d0 = f.x; S.safe = 99; run(1.5); ok(f.x < d0, 'the prowler comes after you');
    bare(); S.level = { ...S.level, pace: 2 }; f = S.foes[0]; Object.assign(f, { kind: 'rival', x: 3, y: 1, cool: 0 }); S.safe = 99; updateGame(STEP); ok(S.kegs.length === 1 && S.kegs[0].owner === 0, 'the rival sets a keg at you'); run(FUSE + 0.2); ok(S.foes.length === 1, 'and gets out of its way');

    // ---------- Robot ----------
    function steer(mem) {
      const me = S.me;
      const danger = dangerMap();
      const here = key(me.x, me.y);
      // Cells near a foe count as blocked
      const threat = new Set();
      for (const f of S.foes) { const c = cellOf(f); threat.add(c); for (const d of DIR_LIST) { const x = c % N + d.x, y = Math.floor(c / N) + d.y; if (at(x, y) === 'floor') threat.add(key(x, y)); } }
      const careful = { hit: danger.hit.slice(), cool: danger.cool.slice() };
      for (const c of threat) { careful.hit[c] = 0; careful.cool[c] = 99; }
      const way = (goal) => route(me, me.speed, careful, goal) || null;
      if (danger.hit[here] !== Infinity) {
        const out = way(calm(danger)) || route(me, me.speed, danger, calm(danger));
        if (out) return out[0];
        // Trapped by the clock: step to whatever burns last
        return DIR_LIST.filter(d => canStand(me.x + d.x, me.y + d.y) && danger.hit[key(me.x + d.x, me.y + d.y)] > danger.hit[here])[0];
      }
      const reach = blastCells(me.x, me.y, me.range);
      const hits = S.foes.some(f => reach.includes(cellOf(f)) || (Math.abs(f.x - me.x) + Math.abs(f.y - me.y) <= 2));
      const crate = DIR_LIST.some(d => at(me.x + d.x, me.y + d.y) === 'crate');
      if ((hits || (crate && !S.kegs.some(k => k.owner === 'me'))) && canEscape(me, me.speed) && placeKeg(me)) return steer(mem);
      if (S.kegs.some(k => k.owner === 'me') && me.max === 1) {   // wait in a calm cell for the blast
        if (!threat.has(here)) return null;
        const out = way(c => !threat.has(c) && danger.hit[c] === Infinity); return out && out[0];
      }
      const item = way(c => S.items.has(c) && danger.hit[c] === Infinity);
      if (item && item[0]) return item[0];
      const foeCells = new Set(S.foes.map(cellOf));
      const aim = (c) => { const x = c % N, y = Math.floor(c / N); return danger.hit[c] === Infinity && (blastCells(x, y, me.range).some(b => foeCells.has(b)) || random() < 0.02); };
      let go = way(aim);
      if (!go || !go.length) go = way(c => danger.hit[c] === Infinity && DIR_LIST.some(d => at(c % N + d.x, Math.floor(c / N) + d.y) === 'crate'));
      if (!go || !go.length) go = way(c => danger.hit[c] === Infinity && c !== here && random() < 0.2);
      return go && go[0];
    }
    function play(l, seed) {
      random = makeRandom(seed); startLevel(l); let n = 0, dir = null;
      while (game.state === 'playing' && n++ < 120 * 600) {
        if (S.ready <= 0 && S.me.t === 0 && n % 6 === 0) { dir = steer(); S.queued = dir || null; }
        updateGame(STEP);
      }
      return { stars: game.result ? game.result.stars : 0, t: Math.round(S.time), left: S.foes.length };
    }
    for (let l = 0; l < 10; l++) {
      const r = [];
      for (let seed = 1; seed <= 60 && (seed <= 3 || !r.some(a => a.stars === 3)); seed++) r.push(play(l, seed));
      const last = r[r.length - 1];
      ok(r.some(a => a.stars === 3), `level ${l + 1}: robot got three stars (${r.length} tries: ${r.map(a => a.stars).join('')}, last ${last.t} s left ${last.left}, par ${LEVELS[l].par})`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
