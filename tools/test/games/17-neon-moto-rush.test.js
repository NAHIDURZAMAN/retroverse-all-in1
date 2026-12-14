// Tests for 17 · Neon Moto Rush (run with: npm test -- 17-neon)
(async function () {
  try {
    // Robot rider: looks ahead in TIME (gap ÷ closing speed), avoids oil, grabs fuel when it's low
    function botInput(opts) {
      opts = opts || {};
      const g = game, p = g.player;
      const top = p.y - p.h / 2, bottom = p.y + p.h / 2;
      const n = ROAD.lanes;
      const steer = CFG.player.steer * (0.75 + 0.45 * Math.min(1, p.speed / CFG.player.baseMax));
      const ttc = [], oil = [], prize = [];
      for (let l = 0; l < n; l++) {
        const cx = laneCenter(l);
        let c = 99, o = 99, z = 0;
        for (const e of g.enemies) {
          if (e.dead || e.y - e.h / 2 > bottom) continue;
          const near = Math.abs(e.x - cx) < e.w / 2 + p.w / 2 + 6 || (e.type === 'changer' && e.shift < 1 && e.lanes.includes(l));
          if (!near) continue;
          const gap = top - (e.y + e.h / 2);
          const t = gap <= 0 ? -1 : gap / Math.max(1, p.speed - e.speed);
          if (e.blocks) c = Math.min(c, t); else o = Math.min(o, t);
        }
        for (const pk of g.pickups) {
          if (Math.abs(pk.x - cx) < 20 && pk.y < bottom && pk.y > top - 500) {
            if (pk.type === 'fuel') z += opts.fuel === false ? -3 : g.fuel < 75 ? 2 : 0.3;
            else z += opts.nitro === false ? -3 : 0.8;
          }
        }
        ttc.push(c); oil.push(o); prize.push(z);
      }
      const cur = clamp(Math.floor((p.x - ROAD.x) / ROAD.laneW), 0, n - 1);
      let best = cur, bestScore = -1e9;
      for (let l = 0; l < n; l++) {
        // time to slide over to lane l; every lane on the way must stay open that long
        const need = Math.abs(laneCenter(l) - p.x) / steer + 0.12;
        let ok = true;
        for (let k = Math.min(l, cur); k <= Math.max(l, cur); k++) if (k !== l && ttc[k] < need * ((Math.abs(k - cur) + 0.5) / (Math.abs(l - cur) + 0.5))) ok = false;
        if (ttc[l] >= 0 && ttc[l] < need) ok = false;
        if (!ok) continue;
        const score = Math.min(ttc[l], 3) + (oil[l] < 0.8 ? -0.8 : 0) + prize[l] - Math.abs(l - cur) * 0.15;
        if (score > bestScore) { bestScore = score; best = l; }
      }
      const tx = laneCenter(best);
      const speedCap = opts.speed || 9999;
      const danger = ttc[best] < 0.6 && ttc[best] >= 0;
      return {
        left: tx < p.x - 6, right: tx > p.x + 6,
        up: !danger && p.speed < speedCap, down: danger || p.speed > speedCap + 40,
      };
    }
    // Ride one level (or free ride) with the robot; returns the result
    function botRide(levelIndex, seed, opts) {
      random = makeRandom(seed);
      if (levelIndex === 'free') game.startFreeRide(); else game.startLevel(levelIndex);
      let t = 0;
      const crashLog = [];
      const origCrash = game.crash;
      game.crash = function (e) {
        const p = game.player;
        crashLog.push(e.type + (e.type === 'changer' ? '(s' + e.shift.toFixed(1) + ')' : '') + '@' + Math.round(game.distance) + ' v' + Math.round(p.speed));
        return origCrash.call(game, e);
      };
      while (game.state === 'playing' && t < 400) {
        Object.assign(game.input.state, botInput(opts));
        game.update(1 / 60); game.updateEffects(1 / 60);
        t += 1 / 60;
      }
      game.crash = origCrash;
      clearTimeout(game.resultTimer);
      const r = Object.assign({}, game.lastResult || { won: false, reason: 'timeout', seconds: t, crashes: game.crashes, distance: game.distance, score: game.score });
      r.log = crashLog;
      random = Math.random;
      return r;
    }
    const step = (seconds, inputFn) => {
      const n = Math.round(seconds * 60);
      for (let i = 0; i < n && game.state === 'playing'; i++) {
        if (inputFn) Object.assign(game.input.state, { left: false, right: false, up: false, down: false }, inputFn());
        game.update(1 / 60); game.updateEffects(1 / 60);
      }
    };
    const $ = id => document.getElementById(id);
    const NONE = () => ({ left: false, right: false, up: false, down: false });
    localStorage.clear();
    game.progress = { unlocked: 1, levels: {}, freeBest: 0 };
    game.soundOn = false; game.sound.setMuted(true);
    TIMING.resultMs = 100;

    // ---------- Start-up and level data ----------
    ok(game.state === 'menu' && $('menu-screen').classList.contains('active') && $('hud').classList.contains('hidden'), 'starts on the menu, HUD hidden');
    game.updateMenu();
    ok($('total-stars').textContent === '0 / 30 ★', 'menu shows 0 / 30 stars');
    ok(LEVELS.length === 10 && LEVELS.every(l => l.name && l.text && l.length >= 1000 && l.par > 0 && [2, 3, 4].includes(l.lanes) && l.spacing[0] < l.spacing[1]), '10 levels, each with a name, story, distance, lanes and par time');
    ok(LEVELS.every(l => l.carSpeed[1] < CFG.player.minSpeed) && freeRideConfig(99999).carSpeed[1] < CFG.player.minSpeed,
      'all traffic is slower than the bike\'s slowest speed (so you can never just hang back behind it)');
    setRoad(4);
    ok(ROAD.laneW === 100 && ROAD.x === 40 && laneCenter(0) === 90, '4 lanes: 100 px lanes, road centred');
    setRoad(3);
    ok(ROAD.laneW === 120 && ROAD.x === 60 && laneCenter(2) === 360, '3 lanes: 120 px lanes');
    ok(starsFor(0, 10, 20) === 3 && starsFor(1, 10, 20) === 2 && starsFor(0, 30, 20) === 2 && starsFor(2, 30, 20) === 1, 'stars: finish, no crashes, within par');
    random = makeRandom(5);
    const w = { a: 0, b: 0 };
    for (let i = 0; i < 1000; i++) w[pickWeighted({ a: 0.8, b: 0.2 })]++;
    ok(w.a > 720 && w.a < 880, 'pickWeighted follows the weights (' + w.a + '/1000)');
    random = Math.random;

    // ---------- Fair traffic: never a wall across every lane ----------
    // Ride with an invincible bike that never steers, and look for a moment when every lane is closed at the same height
    function findWall(levelIndex, seed, seconds, startDistance) {
      random = makeRandom(seed);
      if (levelIndex === 'free') game.startFreeRide(); else game.startLevel(levelIndex);
      game.distance = startDistance || 0;
      game.fuel = 1e9;
      const pass = game.player.h + 30;      // the gap a bike needs to squeeze through
      let walls = 0;
      for (let i = 0; i < seconds * 60 && game.state === 'playing'; i++) {
        game.player.invuln = 99;
        Object.assign(game.input.state, { up: true, left: false, right: false, down: false });
        game.update(1 / 60);
        const blockers = game.enemies.filter(e => e.blocks && !e.dead);
        for (let y = -100; y < H; y += 10) {
          const closed = new Set();
          blockers.forEach(e => {
            if (e.y + e.h / 2 > y && e.y - e.h / 2 < y + pass) {
              for (let l = 0; l < ROAD.lanes; l++) if (Math.abs(e.x - laneCenter(l)) < e.w / 2 + 17) closed.add(l);
            }
          });
          if (closed.size === ROAD.lanes) { walls++; break; }
        }
      }
      random = Math.random;
      return walls;
    }
    let wallFrames = 0;
    [4, 5, 7, 9].forEach(li => { for (let s = 1; s <= 3; s++) wallFrames += findWall(li, s * 13, 40); });
    for (let s = 1; s <= 3; s++) wallFrames += findWall('free', s * 7, 40, 3000);
    ok(wallFrames === 0, 'fair spawning: traffic never closes every lane at once (' + wallFrames + ' frames with a wall, busiest levels + hardest Free Ride)');

    // ---------- Riding basics ----------
    random = makeRandom(1);
    game.startLevel(0);
    game.spawnDist = 1e9; game.pickupDist = 1e9;
    ok(game.state === 'playing' && !$('hud').classList.contains('hidden') && $('hud-level').textContent === 'LV 1 · WARM-UP LAP', 'level 1 starts, HUD shows the level');
    step(2, () => ({ up: true }));
    ok(game.player.speed > 600 * 0.95 && game.distance > 50, 'holding gas reaches top speed');
    step(1.5, () => ({ down: true }));
    ok(game.player.speed === CFG.player.minSpeed, 'braking never goes below the minimum speed');
    const x0 = game.player.x;
    step(0.3, () => ({ left: true }));
    ok(game.player.x < x0 - 40, 'steering left moves the bike left');
    step(3, () => ({ left: true }));
    ok(game.player.x === ROAD.x + 16 + game.player.w / 2, 'the bike stays on the road');

    // Fuel is used by distance
    game.startLevel(3);
    game.pickupDist = 1e9; game.spawnDist = 1e9;
    step(4, () => ({ up: true }));
    const used = 100 - game.fuel, expected = LEVELS[3].fuelPerKm * game.distance / 1000;
    ok(Math.abs(used - expected) < 0.01, 'fuel is used by distance (' + used.toFixed(1) + ' for ' + Math.round(game.distance) + ' m)');
    game.fuel = 0.05;
    step(0.5, () => ({ up: true }));
    await sleep(250);
    ok(game.lastResult && !game.lastResult.won && game.lastResult.reason === 'OUT OF FUEL' && game.state === 'result' && $('result-title').textContent === 'TRY AGAIN' && $('result-stars').hidden, 'running out of fuel ends the level: Try again, no stars');

    // Pickups
    game.startLevel(0);
    game.spawnDist = 1e9; game.pickupDist = 1e9;
    game.fuel = 80;
    let pk = new Pickup('fuel', 1); pk.y = game.player.y; game.pickups.push(pk);
    step(1 / 60, NONE);
    ok(game.fuel === 100 && game.pickups.length === 0, 'a fuel can refills the tank (never above full)');
    pk = new Pickup('nitro', 1); pk.y = game.player.y; game.pickups.push(pk);
    step(1 / 60, NONE);
    ok(game.player.nitro > 2.9 && $('hud-nitro').classList.contains('active'), 'a nitro bottle starts a 3 second boost');
    const car = new Enemy('car', 1, LEVELS[0]); car.y = game.player.y - 20; game.enemies.push(car);
    const before = game.score;
    step(1 / 60, NONE);
    ok(game.lives === 3 && game.crashes === 0 && car.dead && game.score >= before + 50, 'with nitro you smash through a car: no crash, +50');
    step(4.5, NONE);
    ok(game.player.nitro === 0 && game.player.speed <= 600, 'the boost wears off and the speed eases back down');

    // Oil, crashes, lane changers
    const oil = new Enemy('oil', 1, LEVELS[0]); oil.x = game.player.x; oil.y = game.player.y; game.enemies.push(oil);
    step(1 / 60, NONE);
    ok(game.player.skid > 1 && game.crashes === 0, 'oil makes you skid but is not a crash');
    game.player.skid = 0;
    const hit = new Enemy('cone', 1, LEVELS[0]); hit.x = game.player.x; hit.y = game.player.y; game.enemies.push(hit);
    step(1 / 60, NONE);
    ok(game.lives === 2 && game.crashes === 1 && game.player.invuln > 1.9 && $('hud-lives').textContent === '♥♥♡', 'hitting a cone costs a life, then a short time of safety');
    const hit2 = new Enemy('car', 1, LEVELS[0]); hit2.x = game.player.x; hit2.y = game.player.y; game.enemies.push(hit2);
    step(1 / 60, NONE);
    ok(game.lives === 2, 'no crash while blinking (safe time)');
    for (let k = 0; k < 2; k++) {
      game.player.invuln = 0;
      const c = new Enemy('car', 1, LEVELS[0]); c.x = game.player.x; c.y = game.player.y; game.enemies.push(c);
      step(1 / 60, NONE);
    }
    ok(game.lastResult && game.lastResult.reason === 'WRECKED' && game.state === 'over', 'three crashes: wrecked');
    game.startLevel(7);
    random = makeRandom(3);
    const ch = new Enemy('changer', 1, LEVELS[7]);
    ok(Math.abs(ch.target - 1) === 1 && ch.lanes.length === 2, 'a lane changer picks the lane next to it');
    for (let i = 0; i < 120; i++) ch.update(1 / 60, 400);
    ok(ch.shift === 1 && ch.x === laneCenter(ch.target), 'it glides fully into its new lane');
    random = Math.random;

    // ---------- The slow-riding trick no longer works ----------
    random = makeRandom(21);
    game.startFreeRide();
    step(40, () => ({ down: true, up: false, left: false, right: false }));
    ok(game.crashes >= 1, 'riding slowly without steering still runs into traffic (' + game.crashes + ' crashes in 40 s)');
    random = Math.random;

    // ---------- Robot rider: every level can be finished, with 3 stars ----------
    const report = [];
    let allWon = true, allThree = true;
    LEVELS.forEach((lv, i) => {
      let wins = 0, three = 0;
      const times = [];
      for (let s = 1; s <= 6; s++) {
        const r = botRide(i, s * 77);
        if (r.won) { wins++; times.push(r.seconds); }
        if (r.won && r.stars === 3) three++;
      }
      if (!wins) allWon = false;
      if (!three) allThree = false;
      report.push('L' + (i + 1) + ' ' + wins + '/6 won, ' + three + '× 3★, ' + Math.min(...times) + 's/' + lv.par);
    });
    T.out.push('INFO robot rider: ' + report.join(' · '));
    ok(allWon, 'the robot rider finishes every level');
    ok(allThree, 'every level can be won with 3 stars (no crashes, within par)');
    const dry = botRide(3, 9, { fuel: false });
    ok(!dry.won && dry.reason === 'OUT OF FUEL', 'on Fuel Run, a rider who skips the fuel cans runs dry (' + Math.round(dry.distance) + ' m)');

    // ---------- Screens: menu → levels → intro → ride → result → next ----------
    localStorage.clear();
    game.progress = { unlocked: 1, levels: {}, freeBest: 0 };
    game.openMenu();
    press('Enter', document.body);
    ok(game.state === 'levels' && $('levels-screen').classList.contains('active'), 'Enter on the menu opens the levels');
    const tiles = document.querySelectorAll('.level-tile');
    ok(tiles.length === 10 && !tiles[0].disabled && tiles[1].disabled && document.activeElement === tiles[0], 'level 1 open (and focused), the rest locked');
    clickEl(tiles[0]);
    ok(game.state === 'intro' && $('intro-title').textContent === 'Warm-Up Lap' && /Par time: 0:19/.test($('intro-facts').textContent), 'level 1 intro: name and par time');
    clickEl($('intro-start'));
    ok(game.state === 'playing', 'Ride! starts the level');

    press('ArrowUp', document.body);
    ok(game.input.state.up, '↑ holds the gas');
    document.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowUp', bubbles: true }));
    ok(!game.input.state.up, 'releasing ↑ lets go');
    press('a', document.body);
    ok(game.input.state.left, 'A steers left');
    document.dispatchEvent(new KeyboardEvent('keyup', { key: 'a', bubbles: true }));
    const gas = document.querySelector('.touch-btn[data-control="up"]');
    gas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
    ok(game.input.state.up && gas.classList.contains('active'), 'holding the touch ▲ button gives gas');
    gas.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    ok(!game.input.state.up && !gas.classList.contains('active'), 'letting go stops it');

    // Pause
    game.input.state.up = true;
    press('p', document.body);
    ok(game.state === 'paused' && !game.input.state.up && $('pause-screen').classList.contains('active'), 'P pauses and lets go of every control');
    const t0 = game.time;
    await sleep(200);
    ok(game.time === t0, 'the clock stops while paused');
    press(' ', document.body);
    ok(game.state === 'playing', 'Space resumes');
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    ok(game.state === 'paused', 'hiding the tab pauses the game');
    delete document.hidden;
    clickEl($('resume-btn'));

    // Finish level 1 with the robot
    random = makeRandom(77 * 2);
    game.startLevel(0);
    let guard = 0;
    while (game.state === 'playing' && guard++ < 60 * 120) {
      Object.assign(game.input.state, botInput());
      game.update(1 / 60);
    }
    random = Math.random;
    const r1 = game.lastResult;
    ok(r1 && r1.won && game.distance === 1000, 'crossing the finish line wins the level');
    await sleep(250);
    ok(game.state === 'result' && $('result-title').textContent === 'FINISH!' && !$('result-stars').hidden &&
      document.querySelectorAll('#result-stars .star.on').length === r1.stars, 'the result screen shows FINISH! and the stars (' + r1.stars + '★)');
    ok(game.progress.unlocked === 2 && game.progress.levels[1].stars === r1.stars && game.progress.levels[1].time === r1.seconds, 'level 2 unlocked, stars and time recorded');
    const saved = JSON.parse(localStorage.getItem('retroverse:neon-moto-rush'));
    ok(saved && saved.version === 1 && saved.unlocked === 2 && saved.levels['1'].stars === r1.stars, 'progress saved under retroverse:neon-moto-rush (version 1)');
    ok(!$('next-btn').hidden && document.activeElement === $('next-btn'), 'Next level is offered and focused');
    clickEl($('next-btn'));
    ok(game.state === 'intro' && game.levelIndex === 1 && $('intro-title').textContent === 'Cone Zone', 'Next level opens the level 2 intro');
    press('Escape', document.body);
    ok(game.state === 'levels', 'Esc on an intro goes back to the levels');
    press('Escape', document.body);
    ok(game.state === 'menu' && $('total-stars').textContent === r1.stars + ' / 30 ★', 'Esc again: menu, with the new star total');

    // R restarts, Esc quits a ride
    game.startLevel(1);
    step(2, () => ({ up: true }));
    press('r', document.body);
    ok(game.state === 'playing' && game.distance === 0 && game.time === 0 && game.lives === 3, 'R restarts the level');
    press('Escape', document.body);
    ok(game.state === 'levels' && game.sound.engine === null, 'Esc while riding goes to the levels (engine off)');

    // Free Ride: game over and high score
    clickEl($('levels-back'));
    clickEl($('free-btn'));
    ok(game.state === 'playing' && game.mode === 'free' && $('hud-level').textContent === 'FREE RIDE', 'Free Ride starts');
    step(3, () => ({ up: true }));
    game.score = 4321;
    game.fuel = 0.01;
    step(0.2, () => ({ up: true }));
    await sleep(250);
    ok(game.state === 'result' && $('result-title').textContent === 'GAME OVER' && $('result-reason').textContent === 'OUT OF FUEL' && $('result-stars').hidden, 'Free Ride ends with GAME OVER (no stars)');
    ok(game.progress.freeBest >= 4321 && !$('new-record').classList.contains('hidden') && $('next-btn').hidden, 'new Free Ride high score');
    clickEl($('result-menu-btn'));
    ok(game.state === 'menu' && Number($('free-best').textContent) === game.progress.freeBest, 'the menu shows the Free Ride best');

    // Sound
    const s0 = game.soundOn;
    press('m', document.body);
    ok(game.soundOn === !s0 && $('menu-sound-btn').textContent === (game.soundOn ? 'SOUND: ON' : 'SOUND: OFF') && JSON.parse(localStorage.getItem('retroverse:neon-moto-rush')).soundOn === game.soundOn, 'M toggles the sound and remembers it');
    press('m', document.body);

    // ---------- Loading ----------
    localStorage.setItem('retroverse:neon-moto-rush', JSON.stringify({ version: 1, unlocked: 5, levels: { 1: { stars: 3, best: 900, time: 17.2 }, 2: { stars: 9, best: -5 }, 99: { stars: 3 } }, freeBest: 1234, soundOn: false, lastLevel: 4 }));
    game.loadProgress();
    ok(game.progress.unlocked === 5 && game.progress.levels[1].time === 17.2 && game.progress.levels[2].stars === 3 && game.progress.levels[2].best === 0 && !game.progress.levels[99] && game.progress.freeBest === 1234 && game.soundOn === false && game.levelIndex === 3,
      'loading restores progress and cleans up bad values');
    localStorage.setItem('retroverse:neon-moto-rush', '{broken');
    let threw = false;
    try { game.loadProgress(); } catch (e) { threw = true; }
    ok(!threw, 'broken saved data does not crash the game');
    localStorage.clear();
    localStorage.setItem('nmr_highscore', '2500');
    game.progress = { unlocked: 1, levels: {}, freeBest: 0 };
    game.loadProgress();
    ok(game.progress.freeBest === 2500, 'a high score from the old version of the game is kept');
  } catch (e) {
    ok(false, 'EXCEPTION ' + e.stack);
  }
  finish();
})();
