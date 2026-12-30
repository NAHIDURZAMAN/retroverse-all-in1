// Tests for 86 · Dusk Drag (run with: npm test -- 86-dusk-drag)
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
    const frozen = JSON.stringify(hudValues()); await sleep(150);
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
    ok(JSON.parse(localStorage.getItem(STORAGE_KEY)).version === 1, 'the save has version 1');
    localStorage.setItem(STORAGE_KEY, '{"version":1,"unlocked":"x","levels":{"1":{"stars":99}}}'); loadProgress();
    ok(progress.unlocked === 1 && progress.levels[1].stars === 3, 'odd values in a save are repaired');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); updateGame(STEP); drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');
    startLevel(0); onPointer('down', 100, 200, 'touch'); pauseGame(); ok(S.pointer === null, 'pausing lets go of the pointer');
    game.silent = true;   // no sounds or particles while the robots play


    // ---------- Road, driving and collisions ----------
    startLevel(0); const roadA = JSON.stringify(S.road.slice(0, 400)); startLevel(0);
    ok(JSON.stringify(S.road.slice(0, 400)) === roadA && S.road.length >= LEVELS[0].segments, 'the same race always has the same road');
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const clear = () => { startLevel(0); S.start = 0; S.traffic = []; S.cans = []; S.rivals = []; S.road = S.road.map(() => ({ curve: 0, y: 0 })); S.x = 0; };
    startLevel(0); run(1); ok(S.z === 0 && S.time === 0, 'a countdown comes first'); run(2); ok(S.z > 0, 'then the car drives by itself');
    clear(); run(6); ok(Math.abs(S.speed - TOP_SPEED) < 1, 'it reaches top speed');
    keys.fire = true; run(1); ok(S.speed > TOP_SPEED * 1.2 && S.nitro < 0.8, 'nitro makes it faster and drains the bottle'); keys.fire = false;
    clear(); S.speed = 9000; keys.down = true; run(0.5); ok(S.speed < TOP_SPEED * 0.6, 'down brakes'); keys.down = false;
    clear(); keys.right = true; run(0.5); keys.right = false; ok(S.x > 0, 'right steers right');
    clear(); S.road = S.road.map(() => ({ curve: 3, y: 0 })); run(3); ok(S.x < -0.5, 'a right-hand curve pushes the car left');
    clear(); S.x = 1.5; run(4); ok(S.speed <= TOP_SPEED * 0.46, 'the pavement is slow');
    clear(); S.speed = 9000; S.traffic = [{ z: 600, x: 0, speed: 2000, color: '#fff' }]; run(0.3); ok(S.crashes === 1 && S.speed < 3000, 'hitting traffic is a crash');
    clear(); S.speed = 9000; S.nitro = 0; S.traffic = [{ z: 900, x: 0.55, speed: 2000, color: '#fff' }]; run(0.5); ok(S.crashes === 0 && S.near === 1 && S.nitro > 0.19, 'a close pass wins back nitro');
    clear(); S.nitro = 0; S.cans = [{ z: 600, x: 0, taken: false }]; run(1); ok(S.cans[0].taken && S.nitro > 0.6, 'nitro cans are collected');
    clear(); onPointer('down', W - 10, 300, 'mouse'); run(0.4); onPointer('up', W - 10, 300, 'mouse'); ok(S.x > 0 && S.pointer === null, 'holding the pointer steers');
    clear(); onPointer('down', NITRO_BUTTON.x, NITRO_BUTTON.y, 'touch'); run(0.3); ok(S.boost, 'the nitro button on the road works');
    ok(starsFor(4, 0) === 0 && starsFor(3, 0) === 1 && starsFor(1, 2) === 2 && starsFor(1, 1) === 3, 'stars: top three, win, clean win');
    clear(); S.z = S.length - 10; S.speed = 9000; run(0.1); ok(game.result && game.result.won && game.result.stars === 3, 'crossing the line first wins');

    // ---------- Garage ----------
    localStorage.clear(); loadProgress(); loadExtra({}); showMenu();
    clickEl($('garage-btn')); ok(game.state === 'garage' && document.querySelectorAll('.part:disabled').length === 4, 'without stars nothing can be bought');
    progress.levels[1] = { stars: 3, best: 1 }; showGarage(); clickEl(document.querySelector('[data-part="engine"]'));
    ok(upgrades.engine === 1 && cash() === 600 && topSpeed() > TOP_SPEED, 'a part costs cash and makes the car faster');
    loadProgress(); ok(upgrades.engine === 1, 'parts are saved');
    clickEl($('garage-reset')); ok(upgrades.engine === 0 && cash() === 900, 'parts can be sold again');
    press('Escape'); ok(game.state === 'menu', 'Esc leaves the garage');
    loadExtra({ upgrades: { engine: 99, turbo: 'x' } }); ok(upgrades.engine === 3 && upgrades.turbo === 0, 'odd parts in a save are repaired');

    // ---------- Robot: picks a free lane, fires nitro on the straights ----------
    function play(l, parts) {
      loadExtra({ upgrades: parts }); startLevel(l); let n = 0, lane = 0;
      while (game.state === 'playing' && n++ < 120 * 200) {
        const free = (x) => !S.traffic.some((t) => t.z - S.z > -200 && t.z - S.z < 5000 && Math.abs(t.x - x) < 0.45);
        if (!free(lane)) lane = LANES.filter(free).sort((a, b) => Math.abs(a - S.x) - Math.abs(b - S.x))[0] ?? lane;
        keys.left = S.x > lane + 0.04; keys.right = S.x < lane - 0.04;
        keys.fire = Math.abs(segmentAt(S.z + 1500).curve) < 2.5;
        updateGame(STEP);
      }
      keys.left = keys.right = keys.fire = false;
      return { stars: game.result ? game.result.stars : -1, place: S.place, crashes: S.crashes, t: Math.round(S.time) };
    }
    const stock = { engine: 0, turbo: 0, tyres: 0, bottle: 0 };
    const full = { engine: 3, turbo: 3, tyres: 3, bottle: 3 };
    // what 3 stars in every earlier race can pay for
    const earned = (l) => { const p = { ...stock }; let money = l * 900; for (let k = 0; k < 3; k++) for (const id of ['engine', 'tyres', 'bottle', 'turbo']) if (money >= PRICES[k]) { money -= PRICES[k]; p[id]++; } return p; };
    for (let l = 0; l < 10; l++) {
      const a = play(l, stock), b = play(l, earned(l));
      ok(a.stars >= 1 && b.stars === 3, `race ${l + 1}: stock car ${a.stars}★ (place ${a.place}, ${a.t}s, ${a.crashes} crashes), earned parts ${b.stars}★ (place ${b.place}, ${b.t}s, ${b.crashes} crashes)`);
    }
    loadExtra({ upgrades: full }); ok(spent() <= 30 * CASH_PER_STAR, 'all parts can be paid for with stars');
    startLevel(9); let k = 0; while (game.state === 'playing' && k++ < 120 * 200) updateGame(STEP);
    ok(game.result && game.result.stars === 0, 'a driver who never steers does not place');

  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
