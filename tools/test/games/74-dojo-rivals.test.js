// Tests for 74 · Dojo Rivals (run with: npm test -- 74-dojo-rivals)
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
    const frozen = JSON.stringify([S.timer, S.clock, S.f[0].x, S.f[1].x]); await sleep(120);
    ok(JSON.stringify([S.timer, S.clock, S.f[0].x, S.f[1].x]) === frozen, 'nothing moves while paused');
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
    game.silent = true;   // no sounds or particles while the robots play

    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const key = (type, k) => document.dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true }));
    const touch = (p, c, type) => document.querySelector(`.touch-btn[data-player="${p}"][data-control="${c}"]`).dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7 + p }));
    /** A fight that has begun, against a rival who does nothing, the two close together. */
    const spar = (gap = 60) => { startLevel(0); S.brain.cfg = temper(9, 0, 0, 0, 0, 0, 0, 9, 1); resetBrain(S.brain); S.brain.wait = 1e9; run(1.4); S.f[0].x = 250; S.f[1].x = 250 + gap; return S.f; };

    // ---------- Rounds ----------
    startLevel(0); ok(S.phase === 'intro' && S.round === 1, 'a round starts with a banner');
    press('d'); run(0.2); ok(S.f[0].x === 190, 'nobody moves before Go'); releaseControls();
    ok(LEVELS.every((l, i) => !i || (l.ai.react <= LEVELS[i - 1].ai.react && l.ai.power >= LEVELS[i - 1].ai.power)), 'each rival reacts at least as fast and hits at least as hard as the one before');

    // ---------- Keys, buttons and the mouse ----------
    let [a, b] = spar(300);
    key('keydown', 'd'); run(0.3); ok(a.x > 290 && a.state === 'walk', 'D walks forward'); key('keyup', 'd'); run(0.05); ok(a.state === 'idle', 'letting go stops');
    key('keydown', 'ArrowLeft'); run(0.3); key('keyup', 'ArrowLeft'); ok(a.x < 280, 'against the computer the arrows move your fighter too');
    key('keydown', 'w'); run(0.2); ok(a.y > 40, 'W jumps'); key('keyup', 'w'); run(1); ok(a.y === 0 && a.state === 'idle', 'and lands again');
    key('keydown', 's'); run(0.1); ok(a.state === 'guard', 'S guards'); key('keyup', 's'); run(0.05);
    for (const [k, m] of [['f', 'punch'], ['g', 'kick']]) { key('keydown', k); run(0.05); ok(a.move === m, k.toUpperCase() + ' is the ' + m); key('keyup', k); run(1); }
    key('keydown', 's'); key('keydown', 'g'); run(0.05); ok(a.move === 'sweep', 'guard and kick make a low sweep'); key('keyup', 's'); key('keyup', 'g'); run(1);
    key('keydown', 'h'); run(0.05); ok(a.state !== 'attack', 'no special move without energy'); key('keyup', 'h'); a.energy = 60; key('keydown', 'h'); run(0.05); ok(a.move === 'wave' && a.energy < 15, 'H spends energy on the special move'); key('keyup', 'h'); run(0.5); ok(S.shots.length === 1, 'the ring flies');
    run(2);
    const x0 = a.x; touch(0, 'right', 'pointerdown'); run(0.3); ok(a.x > x0 + 30, 'the on-screen arrow walks'); touch(0, 'right', 'pointerup'); run(0.05); ok(a.state === 'idle', 'and stops when let go');
    canvas.dispatchEvent(new PointerEvent('pointerdown', { button: 0, bubbles: true })); run(0.05); ok(a.move === 'punch', 'a click on the picture punches'); run(1);
    canvas.dispatchEvent(new PointerEvent('pointerdown', { button: 2, bubbles: true })); run(0.05); ok(a.move === 'kick', 'a right click kicks');

    // ---------- Hitting and guarding ----------
    [a, b] = spar(); pads[0].tap.punch = true; run(0.3); ok(b.hp < 100 && b.energy > 0, 'a punch in reach hurts and fills energy');
    [a, b] = spar(200); pads[0].tap.punch = true; run(0.3); ok(b.hp === 100, 'a punch out of reach misses');
    [a, b] = spar(); b.state = 'guard'; S.brain.hold = 9; pads[0].tap.kick = true; run(0.5); ok(b.hp === 100 && b.guard < 80, 'a guard stops a kick but wears down');
    [a, b] = spar(); S.brain.hold = 9; b.guard = 5; run(0.05); b.guard = 5; pads[0].tap.kick = true; run(0.35); ok(b.state === 'dazed', 'a worn out guard breaks');
    [a, b] = spar(); for (let i = 0; i < 3; i++) { pads[0].tap.punch = true; run(0.24); } ok(b.hp <= 100 - 3 * 3 && b.state === 'down', 'three blows in a row knock down (' + b.hp + ')');
    const hp = b.hp; pads[0].tap.kick = true; run(0.3); ok(b.hp === hp, 'a fighter on the floor cannot be hit');
    [a, b] = spar(250); a.energy = 50; pads[0].tap.special = true; run(0.65); b.y = 120; b.vy = 400; b.state = 'jump'; run(0.4); ok(b.hp === 100, 'a ring can be jumped over');

    // ---------- Winning, losing, stars ----------
    [a, b] = spar(); b.hp = 1; pads[0].tap.punch = true; run(0.3); ok(S.phase === 'over' && a.wins === 1, 'an empty health bar ends the round');
    run(2); ok(S.round === 2 && b.hp === 100 && S.phase === 'intro', 'then round 2 starts fresh');
    run(1.4); b.hp = 0; run(2); ok(game.result && game.result.won && game.result.stars === 3, 'two rounds in full health: 3 stars');
    ok(starsFor(1, 30) === 1 && starsFor(0, 30) === 2 && starsFor(1, 80) === 2, 'stars: match, rounds, health');
    spar(); S.clock = 0.01; S.f[0].hp = 40; run(0.1); ok(S.f[1].wins === 1, 'at time up the healthier fighter wins');
    spar(); S.clock = 0.01; run(0.1); ok(S.f[0].wins === 0 && S.f[1].wins === 0 && S.banner === 'Draw!', 'equal health is a draw');
    startLevel(0); for (let n = 0; n < 2; n++) { run(1.4); S.f[0].hp = 0; run(2); } ok(game.result && !game.result.won && game.result.stars === 0, 'losing two rounds loses the match');

    // ---------- Two players ----------
    showMenu(); clickEl($('extra-btn')); ok(game.state === 'playing' && S.two && !S.brain && document.body.classList.contains('two'), 'Two players starts from the menu');
    run(1.4); [a, b] = S.f;
    key('keydown', 'd'); key('keydown', 'ArrowLeft'); run(0.3); key('keyup', 'd'); key('keyup', 'ArrowLeft'); ok(a.x > 220 && b.x < 420, 'each player moves their own fighter');
    a.x = 250; b.x = 310; key('keydown', 'j'); run(0.3); key('keyup', 'j'); ok(a.hp < 100 && b.hp === 100, 'player 2 punches with J');
    const bx = b.x; touch(1, 'right', 'pointerdown'); run(0.3); touch(1, 'right', 'pointerup'); ok(b.x > bx, 'player 2 has buttons too');
    for (let n = 0; n < 2; n++) { a.hp = 0; run(2); run(1.4); [a, b] = S.f; }
    ok(game.result && game.result.title === 'Player 2 wins!' && progress.unlocked >= 1, 'the match names its winner');
    startLevel(0); ok(!document.body.classList.contains('two'), 'one player again has one set of buttons');

    // ---------- Robots ----------
    // The skilled robot guards what it sees coming, then answers. It only uses the buttons.
    function skilled(f, o) {
      const pad = pads[0], dist = Math.abs(o.x - f.x), dir = o.x > f.x ? 'right' : 'left';
      pad.held.left = pad.held.right = pad.held.down = 0;
      const m = o.state === 'attack' ? MOVES[o.move] : null;
      const shot = S.shots.find((s) => s.owner === 1 && Math.abs(s.x - f.x) < 90);
      if (shot || (m && m.reach && o.t < m.start + m.active && dist < m.reach + (o.move === 'rush' ? 150 : 16))) { pad.held.down = 1; return; }
      if (f.energy >= COST && dist > 150) pad.tap.special = true;
      else if (dist > 88) pad.held[dir] = 1;
      else if (o.state === 'down') return;
      else if (o.state === 'guard') { if (free(f)) pad.tap.kick = true; }
      else if (dist < 70) pad.tap.punch = true;
      else pad.tap.kick = true;
    }
    // The button masher walks in and punches without looking
    function masher(f, o) {
      const pad = pads[0], dist = Math.abs(o.x - f.x);
      pad.held.left = pad.held.right = 0;
      if (dist > 66) pad.held[o.x > f.x ? 'right' : 'left'] = 1; else pad.tap.punch = true;
    }
    function play(l, seed, robot) {
      random = makeRandom(seed); startLevel(l); let n = 0;
      while (game.state === 'playing' && n++ < 120 * 400) { if (S.phase === 'fight' && n % 6 === 0) robot(S.f[0], S.f[1]); updateGame(STEP); }
      releaseControls();
      return game.result ? game.result.stars : 0;
    }
    const seeds = [1, 2, 3, 4, 5, 6];
    let mashed = 0;
    for (let l = 0; l < 10; l++) {
      const r = seeds.map((s) => play(l, s, skilled)), m = seeds.map((s) => play(l, s, masher));
      if (l >= 7) mashed += m.filter((x) => x > 0).length;
      ok(r.some((x) => x > 0), `level ${l + 1}: skilled robot stars ${r.join(' ')} · button masher ${m.join(' ')}`);
      if (l === 0) ok(m.filter((x) => x > 0).length >= 4, 'level 1 can be won by just punching');
    }
    ok(mashed <= 6, 'button mashing rarely wins the later levels (' + mashed + ' of 18)');
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
