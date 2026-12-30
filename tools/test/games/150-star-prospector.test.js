// Tests for 150 · Star Prospector (run with: npm test -- 150-star-prospector)
(async function () {
  try {
    // ---------- Screens, saving and pausing ----------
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
    const frozen = JSON.stringify([S.ship, S.time]); await sleep(120);
    ok(JSON.stringify([S.ship, S.time]) === frozen, 'nothing moves while paused');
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
    localStorage.setItem(STORAGE_KEY, '{"version":1,"unlocked":"x","crystals":-4,"gear":{"drill":99,"hull":"a"},"levels":{"1":{"stars":99}}}'); loadProgress();
    ok(progress.unlocked === 1 && progress.levels[1].stars === 3 && progress.crystals === 0 && progress.gear.drill === 3 && !progress.gear.hull, 'odd values in a save are repaired');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1 && !progress.gear.drill, 'a broken save starts fresh');

    // ---------- Hangar ----------
    showMenu(); clickEl($('hangar-btn'));
    ok(game.state === 'hangar' && document.querySelectorAll('.gear').length === 5 && document.querySelectorAll('.gear:disabled').length === 5, 'with no crystals nothing can be bought');
    progress.crystals = 110; showHangar(); clickEl(document.querySelector('[data-gear="hull"]'));
    ok(progress.gear.hull === 1 && progress.crystals === 80, 'buying takes crystals');
    ok(buyGear('hull') && !buyGear('hull'), 'the price rises and stops you when the wallet is empty');
    loadProgress(); ok(progress.gear.hull === 2 && progress.crystals === 10, 'upgrades are saved');
    startLevel(0); ok(S.maxHull === 150 && S.hull === 150, 'hull plating works');
    progress.gear = { hold: 3 }; startLevel(0); ok(S.hold === 17, 'a bigger hold works');
    progress.gear = {}; press('Escape'); press('Escape'); showMenu();

    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); updateGame(STEP); drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');
    ok(LEVELS.every((l, i) => { startLevel(i); return S.rocks.reduce((n, k) => n + ROCKS[k.type].ore, 0) >= l.quota * 1.5; }), 'every sector holds much more ore than its gate needs');
    startLevel(3); const first = JSON.stringify([S.rocks, S.mines]); startLevel(3); ok(first === JSON.stringify([S.rocks, S.mines]), 'a sector is the same every time');
    game.silent = true;

    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const empty = () => { startLevel(0); S.rocks = []; S.ship.y = S.gate.y - 300; };

    // ---------- Flying, drilling, ore and the gate ----------
    empty(); let y = S.ship.y; keys.up = true; run(0.5); keys.up = false; ok(S.ship.y < y - 30, 'the ship flies up');
    empty(); let x = S.ship.x; press('d'); run(0.5); document.dispatchEvent(new KeyboardEvent('keyup', { key: 'd' })); ok(S.ship.x > x + 30 && !keys.right, 'D flies right and letting go stops the thrust');
    empty(); x = S.ship.x; onPointer('down', W / 2 + 100, S.ship.y - S.cam.y, 'touch'); run(1.5); onPointer('up', 0, 0, 'touch'); ok(Math.abs(S.ship.x - x - 100) < 12 && !S.pointer, 'a held finger flies the ship there');
    const rock = (type) => { empty(); const k = { type, x: S.ship.x, y: S.ship.y - 62, r: ROCKS[type].r, hp: ROCKS[type].hp, max: ROCKS[type].hp, vx: 0, vy: 0, spin: 0, turn: 0, shape: [1, 1, 1] }; S.rocks = [k]; return k; };
    let k = rock('i'); keys.fire = true; run(1); ok(S.rocks.length === 1 && k.hp < k.max && S.drilling === k, 'the drill cuts a rock');
    run(1.8); keys.fire = false; ok(!S.rocks.length && S.chunks.length + S.cargo === 4, 'a broken rock drops its ore');
    run(3); ok(S.cargo === 4 && !S.chunks.length, 'the magnet collects it');
    k = rock('c'); k.hp = 99; keys.fire = true; run(6); ok(S.hot && !S.drilling, 'the drill overheats'); run(3); keys.fire = false; ok(!S.hot, 'and cools down');
    k = rock('v'); k.y = S.ship.y - 66; keys.fire = true; run(2); keys.fire = false; ok(!S.rocks.length && S.hull < 100, 'a volatile rock hurts when close');
    empty(); S.mines = [{ x: S.ship.x, y: S.ship.y }]; run(0.05); ok(S.hull === 75 && !S.mines.length, 'a mine takes a quarter of the hull');
    empty(); S.holes = [{ x: S.ship.x + 120, y: S.ship.y }]; x = S.ship.x; run(0.6); ok(S.ship.x > x + 10, 'a black hole pulls');
    empty(); S.drones = [{ x: S.ship.x + 100, y: S.ship.y, vx: 0, vy: 0, hp: 1.4, max: 1.4, wait: 0 }]; run(1.4); ok(S.hull < 100, 'a pirate drone hunts the ship');
    keys.fire = true; for (let i = 0; i < 600 && S.drones.length; i++) { S.drones[0].x = S.ship.x + 40; S.drones[0].y = S.ship.y; updateGame(STEP); } keys.fire = false; ok(!S.drones.length, 'the drill cuts up a drone');
    empty(); S.cargo = 8; S.chunks = [{ x: S.ship.x, y: S.ship.y, vx: 0, vy: 0, gem: false }]; run(0.1); ok(S.cargo === 8 && S.chunks.length === 1, 'a full hold takes no more ore');
    empty(); S.ship.y = S.gate.y; S.cargo = 8; S.hull = 50; run(1.5); ok(S.charge === 8 && S.cargo === 0 && S.hull > 55 && !S.open, 'the gate takes the ore and patches the hull');
    S.cargo = 2; S.gems = 7; const had = progress.crystals; run(1); ok(S.open === true && game.result && game.result.won && game.result.stars === 3 && progress.crystals === had + 7, 'filling the gate opens it, and flying through wins and banks the crystals');
    empty(); damage(500); ok(game.result && !game.result.won, 'no hull, no ship');
    ok(starsFor(1, 50, 60) === 3 && starsFor(0.2, 50, 60) === 2 && starsFor(0.2, 70, 60) === 1, 'stars: gate, hull, time');

    // ---------- Robot: a simple pilot with no upgrades flies every sector ----------
    function play(l, seed) {
      random = makeRandom(seed); progress.gear = {}; startLevel(l);
      let n = 0, target = null, fix = false;
      while (game.state === 'playing' && n++ < 120 * 600) {
        const s = S.ship;
        const nearest = (list) => list.reduce((a, b) => (!a || dist(b, s) < dist(a, s) ? b : a), null);
        const ore = nearest(S.chunks.filter(c => !c.gem));
        const need = S.level.quota - S.charge - S.cargo;
        let goal, stop = 0;
        keys.fire = false;
        const foe = S.drones.find(e => dist(e, s) < 120);
        if (S.hull < S.maxHull * 0.55) fix = true; if (S.hull > S.maxHull * 0.9) fix = false;
        if (S.open || need <= 0 || S.cargo >= S.hold || fix) goal = S.gate;
        else if (ore && dist(ore, s) < 260) goal = ore;
        else {
          if (!S.rocks.includes(target)) target = nearest(S.rocks);
          if (!target) goal = ore || S.gate; else { goal = target; stop = standOff(target) + (target.type === 'v' ? 0 : 4); }
        }
        if (foe || (stop && dist(s, goal) < stop + 6)) keys.fire = true;
        let d = dist(s, goal) || 1, vx = (goal.x - s.x) / d, vy = (goal.y - s.y) / d;
        const left = Math.max(0, d - stop);
        // steer around whatever is in the way
        const avoid = (o, r, w) => {
          const e = dist(s, o) || 1, gap = e - r - SHIP_R;
          if (o === goal || gap > 60 || e > d) return;
          const ax = (s.x - o.x) / e, ay = (s.y - o.y) / e, f = w * (1 - Math.max(0, gap) / 60);
          const side = (vx * -ay + vy * ax) >= 0 ? 1 : -1;
          vx += (ax * 0.8 - ay * side) * f; vy += (ay * 0.8 + ax * side) * f;
        };
        S.rocks.forEach(o => avoid(o, o.r, 1.1));
        S.mines.forEach(o => avoid(o, 16, 2));
        S.holes.forEach(o => avoid(o, 90, 1.6));
        const len = Math.hypot(vx, vy) || 1;
        const reach = stop ? left : (goal === S.gate ? left : left + 30);
        S.pointer = { x: s.x + vx / len * Math.min(reach, 120), y: s.y + vy / len * Math.min(reach, 120) };
        updateGame(STEP);
      }
      keys.fire = false;
      return { stars: game.result ? game.result.stars : 0, t: Math.round(S.time), hull: Math.round(S.hull), got: S.charge };
    }
    for (let l = 0; l < 10; l++) { const r = [1, 2, 3].map(seed => play(l, seed)); ok(r.every(a => a.stars > 0) && r.some(a => a.stars === 3), `level ${l + 1}: robot stars ${r.map(a => a.stars).join(' ')}, seconds ${r.map(a => a.t).join(' ')} (par ${LEVELS[l].par}), hull ${r.map(a => a.hull).join(' ')}, ore ${r.map(a => a.got).join(' ')}/${LEVELS[l].quota}`); }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
