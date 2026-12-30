// Tests for 91 · Harbor Hero (run with: npm test -- 91-harbor-hero)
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
    const frozen = JSON.stringify([S.time, S.rover.x, S.rover.y]); await sleep(120);
    ok(JSON.stringify([S.time, S.rover.x, S.rover.y]) === frozen, 'nothing moves while paused');
    press('p'); ok(game.state === 'playing', 'P resumes');
    press('Escape'); ok(game.state === 'paused', 'Esc pauses'); press('Escape'); ok(game.state === 'levels', 'Esc again goes back to the levels');
    const wasOn = sound.on; press('m'); ok(sound.on === !wasOn, 'M switches the sound'); press('m');
    startLevel(0); Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange')); ok(game.state === 'paused', 'a hidden tab pauses the game'); delete document.hidden;
    startLevel(0); endLevel({ stars: 2, score: 123 });
    ok(progress.unlocked === 2 && progress.levels[1].stars === 2, 'winning saves the stars and unlocks level 2');
    for (let i = 0; i < 60 && game.state !== 'result'; i++) await sleep(50);
    ok(game.state === 'result' && document.querySelectorAll('#result-stars .on').length === 2 && !$('next-btn').classList.contains('hidden'), 'the result screen shows 2 stars and Next level');
    startLevel(0); endLevel({ stars: 1, score: 50 });
    ok(progress.levels[1].stars === 2 && progress.levels[1].best === 123, 'a worse result never replaces a better one');
    startLevel(1); endLevel({ stars: 0, score: 5 }); ok(progress.unlocked === 2 && !progress.levels[2], 'losing unlocks nothing');
    loadProgress(); ok(progress.unlocked === 2 && progress.levels[1].best === 123, 'progress is loaded again');
    ok(JSON.parse(localStorage.getItem('retroverse:harbor-hero')).version === 1, 'saved as retroverse:harbor-hero');
    localStorage.setItem(STORAGE_KEY, '{"version":1,"unlocked":"x","levels":{"1":{"stars":99}}}'); loadProgress();
    ok(progress.unlocked === 1 && progress.levels[1].stars === 3, 'odd values in a save are repaired');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); updateGame(STEP); drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');
    game.silent = true;

    // ---------- The town ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const at = (t) => Object.assign(S.rover, spot(t), { speed: 0 });
    ok(TOWN.every(r => r.length === COLS && /^[#.,=~]+$/.test(r)), 'the town map is well formed');
    const flood = (sx, sy) => { const d = TOWN.map(r => new Array(COLS).fill(-1)); d[sy][sx] = 0; const q = [[sx, sy]]; for (let i = 0; i < q.length; i++) { const [x, y] = q[i]; for (const [a, b] of DIRS) if (passable(x + a, y + b) && d[y + b][x + a] < 0) { d[y + b][x + a] = d[y][x] + 1; q.push([x + a, y + b]); } } return d; };
    const whole = flood(...PLACES.start);
    ok(TOWN.join('').replace(/#/g, '').length === whole.flat().filter(v => v >= 0).length, 'every open tile can be reached');
    ok(LEVELS.every(l => (l.swim || []).concat(l.boats || []).every(([x, y]) => tileAt(x, y) === '~')), 'swimmers and boats start in water');
    ok(LEVELS.every(l => (l.ducks || []).concat(l.lamps || [], l.meds || []).every(([x, y]) => passable(x, y) && whole[y][x] >= 0)), 'ducklings, lamps and houses can be visited');
    ok(LEVELS.every(l => (l.fires || []).every(([x, y]) => DIRS.some(([a, b]) => passable(x + a, y + b)) || passable(x, y))), 'every fire is within reach of the hose');
    ok(new Set(LEVELS.flatMap(l => makeJobs(l).map(j => j.type))).size === 6, 'six kinds of mission');

    // ---------- Driving ----------
    startLevel(0); let y0 = S.rover.y; keys.left = true; const x0 = S.rover.x; run(0.6); keys.left = false; ok(S.rover.x < x0 - 60 && Math.abs(S.rover.y - y0) < 8, 'the left arrow drives west');
    startLevel(0); at([2, 4]); keys.up = true; run(1); keys.up = false; ok(S.rover.y >= 4 * TILE + RADIUS - 0.5, 'houses stop the rover');
    startLevel(0); at([8, 10]); keys.down = true; run(0.4); keys.down = false; ok(inWater(S.rover), 'the rover swims');
    startLevel(0); press('ArrowUp'); ok(keys.up, 'arrow keys are held down'); document.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowUp' })); ok(!keys.up, 'and released');
    startLevel(0); const sx = S.rover.x; onPointer('down', S.rover.x - camera().x + 200, S.rover.y - camera().y, 'touch'); run(0.5); ok(S.rover.x > sx + 50, 'a held finger drives towards it'); onPointer('up', 0, 0, 'touch'); ok(!touchAim.on, 'lifting the finger lets go');
    const sprint = (fire) => { startLevel(0); const x = S.rover.x; keys.right = true; keys.fire = fire; run(0.8); keys.right = keys.fire = false; return S.rover.x - x; };
    ok(sprint(true) > sprint(false) * 1.2, 'boost is faster');

    // ---------- Jobs ----------
    startLevel(0); at(PLACES.pharmacy); updateGame(STEP); ok(S.jobs[0].state === 'carried' && aboard() === 1, 'medicine is picked up'); at(LEVELS[0].meds[0]); updateGame(STEP); ok(game.result && game.result.won && game.result.stars === 3, 'and delivered: level won');
    startLevel(1); for (const t of LEVELS[1].swim) { at(t); updateGame(STEP); } ok(aboard() === 2 && count('swim', 'wait') === 1, 'only two seats'); at(PLACES.clinic); updateGame(STEP); ok(jobsDone() === 2 && aboard() === 0, 'swimmers go to the clinic');
    startLevel(2); S.carts = []; at([2, 4]); const f = S.jobs[0]; run(0.5); ok(f.hp < 2 && S.tank < 1, 'the hose sprays near a fire'); run(2); ok(f.state === 'done', 'and puts it out'); S.tank = 0; at([13, 4]); run(1); ok(S.jobs[1].hp === 2, 'an empty tank cannot spray'); at([8, 6]); run(2); ok(S.tank === 1, 'water refills the tank');
    startLevel(8); S.carts = []; at([2, 15]); run(1); const hurt = S.jobs[0].hp; at([7, 9]); run(1); ok(S.jobs[0].hp > hurt, 'some fires grow back');
    startLevel(3); S.carts = []; at(LEVELS[3].ducks[0]); updateGame(STEP); ok(S.jobs[0].state === 'carried', 'a duckling follows'); at(PLACES.pond); run(2); ok(S.jobs[0].state === 'done', 'and reaches the pond');
    startLevel(4); S.carts = []; at(LEVELS[4].lamps[0]); run(2.2); ok(S.jobs.find(j => j.type === 'lamp').state === 'done', 'holding still repairs a lamp');
    startLevel(5); S.carts = []; at(LEVELS[5].boats[0]); updateGame(STEP); ok(towing(), 'a boat goes on the hook'); at(LEVELS[5].boats[1]); updateGame(STEP); ok(count('boat', 'carried') === 1, 'one boat at a time'); at(PLACES.dock); run(8); ok(count('boat', 'done') === 1, 'and is moored at the pier');
    startLevel(6); const k = S.carts[0]; Object.assign(S.rover, { x: k.x + 4, y: k.y, speed: 150, angle: 0 }); updateGame(STEP); ok(S.bumps === 1, 'a cart bump is counted'); updateGame(STEP); ok(S.bumps === 1, 'once per crash');
    startLevel(0); S.time = LEVELS[0].limit; updateGame(STEP); ok(game.result && !game.result.won && game.result.stars === 0, 'the day can run out');
    ok(starsFor(0, 10, LEVELS[0]) === 3 && starsFor(9, 10, LEVELS[0]) === 2 && starsFor(9, 999, LEVELS[0]) === 1, 'stars: jobs, bumps, time');

    // ---------- Robot: always heads for the closest useful place ----------
    function play(l, seed) {
      random = makeRandom(seed); startLevel(l);
      let n = 0, goal = null;
      while (game.state === 'playing' && n++ < 120 * 320) {
        const r = S.rover, cx = tileOf(r.x), cy = tileOf(r.y);
        if (n % 10 === 1) {
          const from = flood(cx, cy), far = (p) => from[tileOf(p.y)][tileOf(p.x)] * TILE + dist(r, p) * 0.1;
          const wet = [];
          const list = [];
          for (const j of S.jobs) {
            if (j.state === 'wait') {
              if ((j.type === 'swim' || j.type === 'med') && aboard() >= SEATS) continue;
              if (j.type === 'boat' && towing()) continue;
              if (j.type === 'fire') {
                if (S.tank < 0.35) { for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (TOWN[y][x] === '~') wet.push(spot([x, y])); continue; }
                const side = DIRS.map(([a, b]) => [tileOf(j.x) + a, tileOf(j.y) + b]).find(([x, y]) => passable(x, y));
                list.push(passable(tileOf(j.x), tileOf(j.y)) ? j : spot(side));
              } else list.push(j);
            } else if (j.state === 'carried') list.push(j.type === 'swim' ? spot(PLACES.clinic) : j.type === 'med' ? j.to : j.type === 'duck' ? spot(PLACES.pond) : spot(PLACES.dock));
          }
          const busy = S.spraying ? [S.rover] : list.concat(wet);
          if (S.tank < 0.9 && inWater(r) && count('fire', 'wait')) goal = { x: r.x, y: r.y };
          else goal = busy.map(p => ({ x: p.x, y: p.y })).sort((a, b) => far(a) - far(b))[0] || goal;
        }
        const d = flood(tileOf(goal.x), tileOf(goal.y));
        let gx = goal.x, gy = goal.y;
        if (d[cy][cx] > 0) {
          const [a, b] = DIRS.find(([a, b]) => passable(cx + a, cy + b) && d[cy + b][cx + a] >= 0 && d[cy + b][cx + a] < d[cy][cx]);
          gx = centre(cx + a); gy = centre(cy + b);
          if ((a && Math.abs(r.y - centre(cy)) > 20) || (b && Math.abs(r.x - centre(cx)) > 20)) { gx = centre(cx); gy = centre(cy); }
        }
        const cam = camera();
        touchAim.on = dist(r, { x: gx, y: gy }) > 16; touchAim.x = gx - cam.x; touchAim.y = gy - cam.y;
        updateGame(STEP);
      }
      touchAim.on = false;
      return { stars: game.result ? game.result.stars : 0, t: Math.round(S.time), bumps: S.bumps, left: S.jobs.filter(j => j.state !== 'done').map(j => j.type).join('+') };
    }
    for (let l = 0; l < 10; l++) {
      const res = [1, 2, 3].map(s => play(l, s));
      ok(res.every(a => a.stars > 0) && res.some(a => a.stars === 3), `level ${l + 1}: robot stars ${res.map(a => a.stars).join(' ')}, seconds ${res.map(a => a.t).join(' ')} (par ${LEVELS[l].par}), bumps ${res.map(a => a.bumps).join(' ')} (${LEVELS[l].bumps}) ${res.map(a => a.left).join(' ')}`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
