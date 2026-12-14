// Tests for 16 · Canyon Rider (run with: npm test -- 16-canyon)
(async function () {
  try {
    localStorage.clear();
    state.progress = { unlocked: 1, levels: {} };
    state.soundOn = false;
    Object.assign(TIMING, { resultMs: 150 });
    const NONE = { gas: false, brake: false, back: false, forward: false };
    // Run the physics directly (no waiting for animation frames)
    const sim = (seconds, inputFn) => {
      const steps = Math.round(seconds / PHYS.step);
      for (let i = 0; i < steps; i++) {
        state.input = typeof inputFn === 'function' ? inputFn() : Object.assign({}, NONE, inputFn);
        tick(PHYS.step);
        if (state.phase !== 'playing') break;
      }
    };
    const angleDiff = a => Math.atan2(Math.sin(a), Math.cos(a));
    // A robot rider: gas up to a speed, and lean to keep the bike parallel to the ground ahead
    const pilot = maxSpeed => () => {
      const f = state.bike.frame;
      const g1 = groundY(f.x + 1.8), g0 = groundY(f.x - 0.4);
      const target = Number.isFinite(g1) && Number.isFinite(g0) && Math.abs(g1 - g0) < 3 ? Math.atan2(g1 - g0, 2.2) : 0;
      const u = 3 * angleDiff(target - f.a) - 0.5 * f.av;
      return { gas: f.vx < maxSpeed, brake: f.vx > maxSpeed + 4, back: u > 0.15, forward: u < -0.15 };
    };
    const f = () => state.bike.frame;
    const lift = h => { f().y += h; state.bike.wheels.forEach(w => { w.y += h; }); };

    // ---------- Start-up ----------
    ok(state.phase === 'menu' && !menuOverlay.hidden, 'starts on the menu');
    ok(document.getElementById('total-stars').textContent === '0 / 30 stars', 'menu shows 0 / 30 stars');
    ok(LEVELS.length === 10 && LEVELS.every((l, i) => trackFor(i).gems.length === 3 && trackFor(i).finishX > 50), '10 levels, each with 3 gems and a finish line');
    ok(LEVELS.every((l, i) => trackFor(i).checkpoints.every((cp, k, a) => cp > START_X && cp < trackFor(i).finishX && (k === 0 || cp > a[k - 1]))), 'checkpoints are in order between the start and the finish');

    // ---------- Terrain queries ----------
    setupLevel(2);   // First Jump: a gap after the first ramp
    ok(groundY(-5) === 0 && groundY(START_X) === 0, 'the start is flat ground at height 0');
    const gapX = trackFor(2).chains[1][0][0] - 1;
    ok(groundY(gapX) === -Infinity, 'over a gap there is no ground');
    ok(deepestContact(-5, 0.2, 0.36) && !deepestContact(-5, 1, 0.36), 'a circle touching the ground is found; one above it is not');
    ok(Math.abs(rotate(1, 0, Math.PI / 2).y - 1) < 1e-9, 'rotate turns a frame-local point by the bike\'s angle');

    // ---------- Physics ----------
    startLevel(0);
    sim(3, NONE);
    ok(!state.bike.crashed && Math.abs(f().a) < 0.02 && Math.abs(f().vx) < 0.05 && Math.abs(f().x - START_X) < 0.1 && f().y > 0.4, 'standing still: the bike rests on its wheels without sinking, sliding or tipping');
    sim(2, { gas: true });
    ok(f().vx > 6 && f().x > START_X + 5, 'gas makes the bike go (' + f().vx.toFixed(1) + ' m/s after 2 s)');
    startLevel(0);
    let maxAngle = 0;
    for (let k = 0; k < 10; k++) { sim(0.05, { gas: true, back: true }); maxAngle = Math.max(maxAngle, f().a); }
    ok(maxAngle > 0.25 && !state.bike.crashed, 'gas + lean back lifts the front wheel (a wheelie, ' + maxAngle.toFixed(2) + ' rad)');
    sim(2, { gas: true, back: true });
    ok(state.bike.crashed, 'holding the wheelie too long flips the bike over backwards: crash!');
    startLevel(0);
    sim(1.2, () => ({ gas: true, forward: true }));
    const fast = f().vx;
    sim(1.5, { brake: true });
    ok(fast > 4 && Math.abs(f().vx) < 0.6, 'the brake stops the bike');
    sim(3, { brake: true });
    ok(f().vx < -0.5, 'holding the brake while stopped rolls slowly backwards');

    startLevel(0);
    lift(6);
    sim(0.4, { back: true });
    const spinBack = f().av;
    startLevel(0);
    lift(6);
    sim(0.4, { forward: true });
    ok(spinBack > 1 && f().av < -1, 'in the air, leaning back spins the bike backwards and leaning forward spins it forwards');

    // ---------- Crashes and checkpoints ----------
    startLevel(0);
    f().a = Math.PI;                 // upside down: the helmet is in the ground
    lift(-0.2);
    sim(0.05, NONE);
    ok(state.bike.crashed && state.crashes === 1 && document.getElementById('crashes').textContent === '1', 'the helmet touching the ground is a crash');
    sim(TIMING.respawnMs / 1000 + 0.1, NONE);
    ok(!state.bike.crashed && Math.abs(f().x - START_X) < 0.5, 'after a crash you come back at the start (no checkpoint yet)');
    const cp = state.track.checkpoints[0];
    spawnBike(cp + 0.5);
    sim(0.1, NONE);
    ok(state.checkpointIndex === 0, 'riding past a flag reaches the checkpoint');
    ok(giveUp() && state.crashes === 2, 'Checkpoint (C) sends you back, counting as a crash');
    sim(0.5, NONE);
    ok(!state.bike.crashed && Math.abs(f().x - (cp + 1)) < 0.5, 'you come back at the checkpoint');

    startLevel(2);
    spawnBike(gapX);
    f().y = 1; state.bike.wheels.forEach(w => { w.y = 0.7; });
    sim(3, NONE);
    ok(state.crashes >= 1, 'falling into a canyon gap is a crash');

    // ---------- Gems and flips ----------
    startLevel(0);
    const gem = state.track.gems[0];
    spawnBike(gem.x);
    f().y = gem.y;
    sim(0.02, NONE);
    ok(state.gemsTaken[0] && document.getElementById('gems').textContent === '1/3', 'touching a gem collects it');
    landed(Math.PI * 2 + 0.2);
    landed(-Math.PI * 4 + 0.3);
    landed(1.5);
    ok(state.flips === 3 && document.getElementById('flips').textContent === '3', 'a full turn in the air is a flip (two turns = two flips; a half turn is not)');

    // ---------- Stars and score ----------
    ok(starsFor(true, 10, 15) === 3 && starsFor(false, 10, 15) === 2 && starsFor(true, 20, 15) === 2 && starsFor(false, 20, 15) === 1, 'stars: finish, all gems, within par');
    ok(computeScore(10, 15, 3, 1, 0) > computeScore(10, 15, 2, 1, 0) && computeScore(10, 15, 3, 2, 0) > computeScore(10, 15, 3, 1, 0) && computeScore(10, 15, 3, 1, 1) < computeScore(10, 15, 3, 1, 0) && computeScore(99, 15, 0, 0, 20) === 100, 'score: gems and flips add, crashes subtract, never below 100');

    // ---------- Every level can be finished (by the robot rider) ----------
    const report = [];
    let allDone = true, allGems = true, allPar = true;
    LEVELS.forEach((level, i) => {
      let best = null;
      for (const speed of [9, 11, 13]) {
        state.progress.unlocked = 10;
        startLevel(i);
        sim(90, pilot(speed));
        if (state.phase === 'over' && state.lastResult && (!best || state.lastResult.seconds < best.seconds)) best = state.lastResult;
      }
      if (!best) { allDone = false; report.push('L' + (i + 1) + ' ✗'); return; }
      if (best.gems < 3) allGems = false;
      if (best.seconds > level.par) allPar = false;
      report.push('L' + (i + 1) + ' ' + best.seconds + 's/' + level.par + ' g' + best.gems);
    });
    T.out.push('INFO robot rider: ' + report.join(' · '));
    ok(allDone, 'the robot rider finishes every level');
    ok(allGems, 'every gem can be reached (the robot collects all 3 on every level)');
    ok(allPar, 'every par time is reachable (the robot beats it)');

    // ---------- Menu → levels → intro → play → finish ----------
    localStorage.clear();
    state.progress = { unlocked: 1, levels: {} };
    openMenu();
    press('Enter', document.body);
    ok(state.phase === 'levels' && !levelsOverlay.hidden, 'Enter on the menu opens the level select');
    const tiles = document.querySelectorAll('.level-tile');
    ok(tiles.length === 10 && !tiles[0].disabled && tiles[1].disabled, 'level 1 open, later levels locked');
    clickEl(tiles[0]);
    ok(state.phase === 'intro' && document.getElementById('intro-title').textContent === 'Sunrise Trail' && /Gems: 3/.test(document.getElementById('intro-facts').textContent), 'level 1 intro: Sunrise Trail, 3 gems');
    press('Enter', document.body);
    ok(state.phase === 'playing', 'Enter starts riding');

    // Keyboard and touch controls
    press('ArrowUp', document.body);
    ok(state.keys.gas, '↑ holds the gas');
    document.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowUp', bubbles: true }));
    ok(!state.keys.gas, 'releasing ↑ lets go of the gas');
    press('a', document.body);
    ok(state.keys.back, 'A leans back');
    document.dispatchEvent(new KeyboardEvent('keyup', { key: 'a', bubbles: true }));
    const gasButton = document.querySelector('.pad-btn[data-action="gas"]');
    gasButton.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 7 }));
    combineInput();
    ok(state.touch.gas && state.input.gas && gasButton.classList.contains('held'), 'holding the on-screen Gas button gives gas');
    gasButton.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 7 }));
    combineInput();
    ok(!state.input.gas && !gasButton.classList.contains('held'), 'letting go of the button stops it');

    // Ride to the finish with the robot
    sim(60, pilot(13));
    ok(state.phase === 'over' && state.lastResult.stars === 3 && state.lastResult.gems === 3, 'crossing the finish line: all gems and within par = 3 stars');
    ok(state.progress.unlocked === 2 && state.progress.levels['1'].stars === 3 && state.progress.levels['1'].time > 0, 'level 2 unlocked, best time recorded');
    const saved = JSON.parse(localStorage.getItem('retroverse:canyon-rider'));
    ok(saved && saved.version === 1 && saved.unlocked === 2 && saved.levels['1'].stars === 3, 'progress saved under retroverse:canyon-rider (version 1)');
    await sleep(400);
    ok(state.phase === 'result' && document.getElementById('result-title').textContent === 'Finish!' && document.querySelectorAll('#result-stars .star.on').length === 3, 'the result screen shows 3 stars');
    clickEl(document.getElementById('next-btn'));
    ok(state.phase === 'intro' && state.levelIndex === 1, 'Next level opens level 2');
    clickEl(document.getElementById('intro-start'));

    // ---------- Pause, restart, Esc, sound ----------
    state.keys.gas = true;
    press('p', document.body);
    ok(state.phase === 'paused' && !state.keys.gas && !pauseOverlay.hidden, 'P pauses and lets go of every control');
    const t0 = state.time;
    await sleep(200);
    ok(state.time === t0, 'the clock stops while paused');
    clickEl(document.getElementById('resume-btn'));
    ok(state.phase === 'playing', 'Resume continues');
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    ok(state.phase === 'paused', 'hiding the tab pauses the game');
    delete document.hidden;
    togglePause();
    sim(1, { gas: true });
    press('r', document.body);
    ok(state.phase === 'playing' && state.time === 0 && Math.abs(f().x - START_X) < 0.01, 'R restarts the level');
    press('Escape', document.body);
    ok(state.phase === 'levels', 'Esc while riding goes to the level select');
    press('Escape', document.body);
    ok(state.phase === 'menu', 'Esc again goes to the menu');
    const s0 = state.soundOn;
    press('m', document.body);
    ok(state.soundOn === !s0 && soundButton.textContent === 'Sound: ' + (state.soundOn ? 'On' : 'Off'), 'M toggles sound');
    press('m', document.body);

    // ---------- Loading ----------
    localStorage.setItem('retroverse:canyon-rider', JSON.stringify({ version: 1, unlocked: 4, levels: { 1: { stars: 2, best: 900, time: 14.2 }, 99: { stars: 3, best: 1 } }, soundOn: false, lastLevel: 3 }));
    state.progress = { unlocked: 1, levels: {} };
    loadProgress();
    ok(state.progress.unlocked === 4 && state.progress.levels['1'].time === 14.2 && !state.progress.levels['99'] && state.soundOn === false && state.levelIndex === 2, 'loading restores progress and ignores bad entries');
    localStorage.setItem('retroverse:canyon-rider', '{broken');
    let threw = false;
    try { loadProgress(); } catch (e) { threw = true; }
    ok(!threw, 'broken saved data does not crash the game');
  } catch (e) {
    ok(false, 'EXCEPTION ' + e.stack);
  }
  finish();
})();
