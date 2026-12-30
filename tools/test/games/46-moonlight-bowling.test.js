// Tests for 46 · Moonlight Bowling (run with: npm test -- 46-moonlight-bowling)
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

    // ---------- Scoring ----------
    ok(scoreRolls(Array(12).fill(10), 10) === 300, 'twelve strikes score 300');
    ok(scoreRolls(Array(21).fill(5), 10) === 150, 'spares of five score 150');
    ok(scoreRolls(Array(20).fill(0), 10) === 0 && scoreRolls([9, 0, 9, 0], 2) === 18, 'misses and open frames');
    ok(scoreRolls([10, 3, 4], 2) === 24 && scoreRolls([6, 4, 5, 2], 2) === 22 && scoreRolls([10], 3) === 10, 'strike and spare bonuses, also half-way through');

    // ---------- Lane and ball ----------
    const roll = () => { for (let i = 0; i < 120 * 8 && S.mode === 'rolling'; i++) updateGame(STEP); };
    const settle = () => { for (let i = 0; i < 300 && S.mode === 'settle'; i++) updateGame(STEP); };
    const shoot = (x, aim, hook, power) => { S.stand = x; throwBall(power, aim, hook); roll(); };
    startLevel(9); ok(S.pins.length === 10 && new Set(ALL_PINS.map(n => Math.round(pinSpot(n).y))).size === 4, 'ten pins in four rows');
    shoot(CX + 22, 0, 0, 0.8); ok(S.rolls[0] >= 6, 'a ball into the pocket knocks the pins down (' + S.rolls[0] + ')');
    startLevel(9); shoot(380 - BALL_R, 0.2, 0, 0.8); ok(S.rolls[0] === 0 && S.ball.gutter, 'a ball in the water scores nothing');
    startLevel(0); shoot(350, 0.2, 0, 0.8); ok(!S.ball.gutter, 'bumpers keep the ball on the jetty');
    startLevel(9); shoot(137, 0, 0, 0.9); const left = S.pins.filter(p => !p.down).length; settle();
    ok(S.inFrame === 1 && S.pins.length === left && left > 0 && S.pins.every(p => !p.down), 'the pins still standing wait for the second ball');
    shoot(343, 0, 0, 0.9); settle(); ok(S.frame === 1 && S.pins.length === 10 && S.inFrame === 0, 'two balls, then a new rack');
    const xAt = (hook, breeze) => { startLevel(9); S.level = { ...S.level, breeze }; S.pins = []; throwBall(0.5, 0, hook); while (S.ball.y > 200) updateGame(STEP); return S.ball.x; };
    ok(xAt(2, 0) > CX + 15 && xAt(-2, 0) < CX - 15 && xAt(0, 45) > CX + 8, 'hook and breeze bend the roll');
    startLevel(5); S.pins = []; let hit = false; S.stand = CX; S.time = 0; const r0 = rafts()[0]; throwBall(0.5, 0, 0); while (S.mode === 'rolling') { updateGame(STEP); if (Math.abs(S.ball.x - CX) > 2) hit = true; } ok(r0 && hit, 'a lantern raft in the way knocks the ball aside');

    // ---------- Tenth-frame rules ----------
    const rig = (n) => { S.pins.forEach((p, i) => { p.down = i < n; }); S.mode = 'rolling'; finishRoll(); nextBall(); };
    startLevel(0); rig(10); ok(S.frame === 1 && S.pins.length === 10, 'a strike ends the frame'); rig(10); ok(S.frame === 1 && S.pins.length === 10 && game.state === 'playing', 'a strike in the last frame earns more balls'); rig(10); ok(game.state === 'playing', 'two bonus balls'); rig(10);
    ok(game.result && game.result.stars === 3 && game.result.score === 60, 'and then the level ends (' + (game.result && game.result.score) + ')');
    startLevel(0); rig(3); rig(4); rig(2); rig(3); ok(game.result && !game.result.won && game.result.score === 12, 'too few points: try again');
    startLevel(3); ok(S.pins.length === 3, 'spare practice sets up its own pins'); rig(3); ok(S.cleared === 1 && S.frame === 1, 'a cleared set counts');

    // ---------- Controls ----------
    startLevel(1); const s0 = S.stand; keys.right = true; updateGame(0.5); keys.right = false; ok(S.stand > s0 + 30, 'arrows move along the line');
    press('e'); press('e'); press('x'); ok(S.aim > 0.015 && S.hook === 1, 'E aims right, X adds hook'); press(' '); ok(S.charging && S.mode === 'aim', 'Space starts the meter'); updateGame(0.45); press(' '); ok(S.mode === 'rolling', 'Space again throws');
    startLevel(1); onPointer('down', 240, 630); onPointer('move', 290, 632); onPointer('up', 290, 632); ok(S.mode === 'aim' && Math.abs(S.stand - 290) < 1, 'dragging sideways moves the ball');
    onPointer('down', 290, 630); onPointer('move', 300, 500); onPointer('up', 305, 380); ok(S.mode === 'rolling' && S.ball.vx > 0 && S.ball.vy < 0, 'a flick throws');
    const curve = readFlick([{ x: 200, y: 600, t: 0 }, { x: 160, y: 500, t: 100 }, { x: 200, y: 400, t: 200 }]); ok(curve.hook > 0 && Math.abs(curve.aim) < 0.01 && curve.power > 0.3, 'a curved flick hooks');

    // ---------- Robot: tries many throws in its head, then rolls the best ----------
    function best() {
      const keep = structuredClone(S), wait = keep.level.rafts ? [0, 0.7, 1.4, 2.1, 2.8] : [0];
      let top = null;
      for (const w of wait) for (let x = CX - S.half + 30; x <= CX + S.half - 30; x += 22) for (const aim of [-0.12, -0.08, -0.04, -0.02, 0, 0.02, 0.04, 0.08, 0.12]) for (const hook of [-1, 0, 1]) {
        if (top && top.v >= 100) break;
        S = structuredClone(keep); S.time += w; S.stand = x; throwBall(0.75, aim, hook); roll();
        const down = S.pins.filter(p => p.down).length;
        const v = down === S.pins.length ? 100 : down;
        if (!top || v > top.v) top = { v, x, aim, hook, w };
      }
      S = keep;
      return top;
    }
    // A clumsy player: the chosen throw with a shaky hand
    function play(l, seed, shake) {
      random = makeRandom(seed); startLevel(l);
      let n = 0;
      while (game.state === 'playing' && n++ < 24) {
        const t = best(), j = makeRandom(seed * 100 + n);
        const wob = (size) => (j() * 2 - 1) * size * shake;
        S.time += t.w + wob(0.1); shoot(t.x + wob(12), t.aim + wob(0.015), t.hook, 0.75 + wob(0.15)); settle();
      }
      return { stars: game.result ? game.result.stars : 0, score: game.result ? game.result.score : 0 };
    }
    for (let l = 0; l < 10; l++) {
      const sharp = play(l, 1, 0), shaky = [2, 3].map(s => play(l, s, 1));
      ok(sharp.stars === 3 && shaky.every(a => a.stars > 0), `level ${l + 1}: sharp robot ${sharp.stars}★ ${sharp.score}, shaky robot ${shaky.map(a => a.stars + '★ ' + a.score).join(', ')}`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
