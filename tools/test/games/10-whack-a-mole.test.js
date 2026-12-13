// Tests for 10 · Whack-a-Mole. The real game loop is stopped and time is
// driven by calling update(dt) by hand, so no test waits real seconds.
(async function () {
  const realRandom = random;
  // Puts a level straight into the 'playing' phase with an empty field
  function startPlaying(n) {
    state.progress.unlocked = Math.max(state.progress.unlocked, n);
    openIntro(n); beginLevel(); update(COUNTDOWN_TIME + 0.01);
    state.spawnTimer = 999;                       // no automatic spawns
    state.holes.forEach(clearHole);
  }
  function popAt(index, kind) {
    const hole = state.holes[index];
    hole.kind = kind; hole.state = 'up'; hole.timer = 1; hole.upTime = 1;
    return hole;
  }
  const keyDown = (key, extra) => document.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ key, bubbles: true, cancelable: true }, extra || {})));

  try {
    localStorage.clear();
    loadProgress();
    ok(state.phase === 'menu' && !menuOverlay.hidden && frameId !== 0, 'starts on the menu with the game loop running');
    stopLoop();
    ok(frameId === 0, 'the loop can be stopped for testing');

    // --- Level data ---
    ok(LEVELS.length === 10, '10 levels');
    ok(LEVELS.every(l => l.target < l.star2 && l.star2 < l.star3), 'every level: target < 2-star < 3-star score');
    ok(LEVELS.every(l => l.max <= l.cols * l.rows && Object.keys(l.weights).every(k => CRITTERS[k])), 'max critters fit the holes, weights only use real critters');
    ok(LEVELS.every((l, i) => i === 0 || l.spawn <= LEVELS[i - 1].spawn && l.up <= LEVELS[i - 1].up), 'difficulty curve: spawns and visible time never get slower');
    let keysOk = true;
    LEVELS.forEach((l, i) => { setupLevel(i + 1); const keys = state.holes.map(h => h.key); if (new Set(keys).size !== l.cols * l.rows || keys.some(k => !k)) keysOk = false; });
    ok(keysOk, 'every hole of every level has its own key');
    ok([MOLE_ART, MOLE_HIT_ART, BUNNY_ART, BOMB_ART].every(a => a.length === SPRITE_H && a.every(r => r.length === SPRITE_W)), 'critter sprites are all 14 × 13 pixels');

    // --- Weighted random ---
    const counts = { mole: 0, golden: 0 };
    for (let i = 0; i < 20000; i++) counts[weightedPick({ mole: 0.82, golden: 0.18 })]++;
    ok(Math.abs(counts.golden / 20000 - 0.18) < 0.02, 'weighted pick follows the weights (golden ' + (counts.golden / 200).toFixed(1) + '%)');
    ok(weightedPick({ mole: 0, bomb: 1 }) === 'bomb', 'zero weights are never picked');

    // --- Level select and locks ---
    openLevels();
    const buttons = levelGrid.querySelectorAll('.level-btn');
    ok(state.phase === 'levels' && buttons.length === 10 && !buttons[0].disabled && buttons[1].disabled, 'level select: level 1 open, level 2 locked');
    ok(openIntro(2) === false && state.phase === 'levels', 'a locked level cannot be opened');
    pressKey('Escape'); ok(state.phase === 'menu', 'Esc on levels goes back to the menu');

    // --- Menu → intro → countdown → playing ---
    press('Enter', canvas);
    ok(state.phase === 'intro' && !introOverlay.hidden && state.level === 1, 'Enter on the menu opens the level 1 intro');
    ok(document.getElementById('intro-goal').textContent.includes('180'), 'intro shows the target score');
    clickEl(document.getElementById('intro-start'));
    ok(state.phase === 'countdown' && introOverlay.hidden, 'Start begins the READY… GO! countdown');
    update(COUNTDOWN_TIME + 0.01);
    ok(state.phase === 'playing' && state.timeLeft === 40, 'after the countdown the round is playing with 40 s');

    // --- Spawning ---
    let maxActive = 0, sameHole = false;
    for (let i = 0; i < 600; i++) {               // 10 seconds at 60 fps
      update(1 / 60);
      maxActive = Math.max(maxActive, activeCount());
      if (state.holes.some(h => h.state !== 'hidden' && !h.kind)) sameHole = true;
    }
    ok(maxActive >= 1 && maxActive <= LEVELS[0].max && !sameHole, 'critters spawn, never more than the level allows (' + maxActive + ')');
    ok(Math.abs(state.timeLeft - 30) < 0.01, 'the clock counts down with delta time');
    startPlaying(10);
    const used = new Set();
    let spawned = 0;
    for (let i = 0; i < 20; i++) { const idx = trySpawn('mole'); if (idx !== -1) { spawned++; if (used.has(idx)) sameHole = true; used.add(idx); } }
    ok(spawned === LEVELS[9].max && !sameHole, 'trySpawn fills only empty holes and stops at the level max (' + spawned + ')');
    const d = [];
    for (let i = 0; i < 500; i++) d.push(nextSpawnDelay());
    ok(Math.min(...d) >= LEVELS[9].spawn * 0.75 - 1e-9 && Math.max(...d) <= LEVELS[9].spawn * 1.25 + 1e-9, 'spawn delays follow the level pace ±25%');

    // --- The hole state machine ---
    startPlaying(1);
    random = () => 0;                              // always the first free hole
    const idx = trySpawn('mole'); const hole = state.holes[idx];
    ok(idx === 0 && hole.state === 'rising', 'a new critter starts rising');
    update(RISE_TIME + 0.001); ok(hole.state === 'up', 'rising → up');
    update(hole.timer + 0.001); ok(hole.state === 'sinking', 'up → sinking');
    state.combo = 3;
    update(SINK_TIME + 0.001);
    ok(hole.state === 'hidden' && state.stats.escaped === 1 && state.combo === 0, 'sinking → hidden; an escaped mole breaks the combo');
    trySpawn('golden');
    ok(Math.abs(state.holes[0].upTime - LEVELS[0].up * GOLDEN_UP_FACTOR * (1 - ROUND_RAMP * 0.5 * roundProgress())) < 1e-9, 'golden moles stay up for a shorter time');
    random = realRandom;

    // --- Whacking ---
    startPlaying(3);
    popAt(0, 'mole');
    ok(whack(0) === 'hit' && state.score === 10 && state.combo === 1 && state.holes[0].state === 'hit', 'hitting a mole: +10, combo 1');
    ok(whack(0) === 'miss', 'a bonked mole cannot be hit twice');
    ok(state.combo === 0 && state.stats.misses === 1, 'swinging at an empty hole is a miss and resets the combo');
    state.score = 0;
    for (let i = 0; i < 5; i++) { popAt(1, 'mole'); whack(1); }
    ok(state.combo === 5 && state.score === 10 * 4 + 20 && comboMultiplier(5) === 2, 'the 5th hit in a row scores ×2 (40 + 20)');
    ok(floaters.some(f => f.text === 'COMBO X2'), 'a COMBO X2 message appears');
    popAt(2, 'golden'); const before = state.score;
    ok(whack(2) === 'golden' && state.score === before + 30 * 2 && state.stats.golden === 1, 'a golden mole scores 30 × the multiplier');
    ok(comboMultiplier(100) === MAX_MULTIPLIER, 'the multiplier stops at ×4');
    popAt(3, 'bunny'); const s0 = state.score;
    ok(whack(3) === 'bunny' && state.score === s0 - BUNNY_PENALTY && state.combo === 0 && state.stats.decoys === 1, 'hitting a bunny: −20 points, combo gone');
    state.score = 5; popAt(3, 'bunny'); whack(3);
    ok(state.score === 0, 'the score never goes below 0');
    startPlaying(6);
    popAt(4, 'bomb'); const t0 = state.timeLeft;
    ok(whack(4) === 'bomb' && Math.abs(state.timeLeft - (t0 - BOMB_PENALTY)) < 1e-9 && state.shake > 0, 'hitting a bomb: −5 seconds and a screen shake');

    // --- Pause and auto-pause ---
    togglePause();
    ok(state.phase === 'paused' && !pauseOverlay.hidden, 'pause shows the pause screen');
    const frozen = state.timeLeft; popAt(5, 'mole'); const frozenTimer = state.holes[5].timer;
    update(5);
    ok(state.timeLeft === frozen && state.holes[5].timer === frozenTimer, 'while paused, time and critters are frozen');
    ok(whack(5) === 'ignored', 'no whacking while paused');
    pressKey('p'); ok(state.phase === 'playing' && pauseOverlay.hidden, 'P resumes');
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    ok(state.phase === 'paused', 'hiding the tab pauses the game');
    delete document.hidden;
    pressKey('Escape'); ok(state.phase === 'levels', 'Esc while paused goes to the level select');

    // --- Pointer hit testing on the scaled canvas ---
    startPlaying(1);
    const target = state.holes[4];
    ok(holeAt(target.x, target.y - 5) === 4 && holeAt(5, 5) === -1, 'holeAt finds the middle hole, and nothing in the sky');
    popAt(4, 'mole');
    const rect = canvas.getBoundingClientRect();
    const clientX = rect.left + target.x / VIEW_W * rect.width;
    const clientY = rect.top + (target.y - 6) / VIEW_H * rect.height;
    canvas.dispatchEvent(new PointerEvent('pointerdown', { clientX, clientY, button: 0, pointerType: 'mouse', bubbles: true, cancelable: true }));
    ok(state.holes[4].state === 'hit' && state.score === 10, 'clicking on the mole (screen coordinates) whacks it');
    const misses = state.stats.misses;
    canvas.dispatchEvent(new PointerEvent('pointerdown', { clientX: rect.left + 4, clientY: rect.top + 4, button: 0, pointerType: 'touch', bubbles: true, cancelable: true }));
    ok(state.stats.misses === misses, 'tapping the sky is not a miss');
    ok(canvas.width % VIEW_W === 0 && canvas.width / VIEW_W === canvas.height / VIEW_H, 'the canvas is scaled by a whole number (' + canvas.width / VIEW_W + '×)');

    // --- Keyboard ---
    popAt(0, 'mole'); keyDown('q');
    ok(state.holes[0].state === 'hit' && state.showKeys && state.cursor === 0, 'Q whacks the top-left hole and shows the key labels');
    popAt(4, 'mole'); keyDown('5');
    ok(state.holes[4].state === 'hit', 'number pad 5 whacks the middle hole');
    keyDown('ArrowRight'); keyDown('ArrowDown');
    ok(state.cursor === 8, 'arrow keys move the cursor (4 → 5 → 8)');
    popAt(8, 'mole'); keyDown(' ');
    ok(state.holes[8].state === 'hit', 'Space whacks the hole under the cursor');
    startPlaying(8);
    ok(holeIndexForKey('1') === 0 && holeIndexForKey('r') === 7 && holeIndexForKey('v') === 15, '4 × 4 keys: 1 = first hole, R = end of row 2, V = last');
    state.score = 50; keyDown('r');
    ok(state.phase === 'playing' && state.stats.misses === 1, 'on 4-column fields R is a hole key, not restart');
    keyDown('R', { shiftKey: true });
    ok(state.phase === 'countdown' && state.score === 0, 'Shift+R restarts the level');

    // --- End of round, stars, unlocking ---
    localStorage.clear(); loadProgress();
    startPlaying(1);
    state.score = 200; state.timeLeft = 0.05;
    update(0.1);
    ok(state.phase === 'timeup' && state.timeLeft === 0, 'when the clock hits 0 the round ends ("TIME!")');
    update(END_DELAY + 0.01);
    ok(state.phase === 'results' && !resultsOverlay.hidden, 'then the results screen opens');
    ok(state.lastResult.cleared && state.lastResult.stars === 1 && state.progress.unlocked === 2, 'reaching the target clears the level (1 star) and unlocks level 2');
    ok(!document.getElementById('next-btn').hidden && !document.getElementById('new-best').hidden, 'results show Next Level and New best!');
    ok(document.querySelectorAll('#result-stars .px-star.on').length === 1, 'results show 1 earned star');
    ok(starsForScore(LEVELS[0], 179) === 0 && starsForScore(LEVELS[0], 330) === 2 && starsForScore(LEVELS[0], 999) === 3, 'star thresholds');
    let r = recordResult(1, 500);
    ok(r.stars === 3 && levelStars(1) === 3 && levelBest(1) === 500, '3 stars and the best score are saved');
    r = recordResult(1, 250);
    ok(levelStars(1) === 3 && levelBest(1) === 500 && !r.newBest, 'a worse score keeps the best stars and score');
    startPlaying(2); state.progress.unlocked = 2;
    state.score = 50; endRound(); update(END_DELAY + 0.01);
    ok(!state.lastResult.cleared && document.getElementById('next-btn').hidden && state.progress.unlocked === 2, 'missing the target: no stars, no Next button, nothing unlocked');
    ok(document.getElementById('result-note').textContent.includes('more points'), 'the result says how many points were missing');
    clickEl(document.getElementById('retry-btn'));
    ok(state.phase === 'countdown' && state.level === 2, 'Retry restarts the same level');
    state.progress.unlocked = 3; startPlaying(1); state.score = 400; endRound(); update(END_DELAY + 0.01);
    clickEl(document.getElementById('next-btn'));
    ok(state.phase === 'intro' && state.level === 2, 'Next Level opens the next intro');

    // --- Saving and loading ---
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    ok(saved.version === 1 && saved.unlocked === 3 && saved.levels[1].stars === 3 && saved.levels[1].best === 500, 'progress is saved as { version: 1, unlocked, levels }');
    state.progress = { unlocked: 1, levels: {} }; loadProgress();
    ok(state.progress.unlocked === 3 && levelBest(1) === 500, 'progress loads back');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress();
    ok(state.progress.unlocked === 1 && totalStars() === 0, 'a broken save starts fresh without errors');
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 99, unlocked: 10, levels: {} })); loadProgress();
    ok(state.progress.unlocked === 1, 'a save from an unknown version is ignored');
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, unlocked: 50, levels: { 1: { stars: 9, best: -5 } } })); loadProgress();
    ok(state.progress.unlocked === 10 && levelStars(1) === 3 && levelBest(1) === 0, 'bad numbers in a save are clamped');

    // --- Sound toggle ---
    const s = state.soundOn; pressKey('m');
    ok(state.soundOn === !s && soundButton.textContent.includes(state.soundOn ? 'On' : 'Off') && JSON.parse(localStorage.getItem(STORAGE_KEY)).soundOn === state.soundOn, 'M toggles the sound and saves it');
    pressKey('m');

    openMenu();
    ok(state.phase === 'menu' && document.getElementById('menu-stars').textContent === String(totalStars()), 'the menu shows the total stars');
    draw();
    ok(true, 'drawing every critter state runs without errors');
  } catch (e) { ok(false, 'EXCEPTION ' + e.stack); }
  random = realRandom;
  finish();
})();
