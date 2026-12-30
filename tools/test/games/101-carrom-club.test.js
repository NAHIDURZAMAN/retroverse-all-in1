// Tests for 101 · Carrom Club (run with: npm test -- 101-carrom-club)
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
    ok(JSON.parse(localStorage.getItem('retroverse:carrom-club')).version === 1, 'saved as retroverse:carrom-club, version 1');
    localStorage.setItem(STORAGE_KEY, '{"version":1,"unlocked":"x","levels":{"1":{"stars":99}}}'); loadProgress();
    ok(progress.unlocked === 1 && progress.levels[1].stars === 3, 'odd values in a save are repaired');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); updateGame(STEP); drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');
    startExtra(); ok(game.state === 'playing' && game.extra && left(S.discs, 0) === 9 && left(S.discs, 1) === 9, '2 players starts with a full board');
    game.silent = true;   // no sounds or particles while the robots play

    // ---------- Physics ----------
    const overlap = (list) => list.some((a, i) => list.some((b, j) => j > i && a.alive && b.alive && Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r - 0.6));
    ok(!overlap(matchCoins(9)), 'the opening coins do not overlap');
    ok(LEVELS.filter(l => l.type === 'solo').every(l => { const d = l.layout.map(([x, y]) => disc(0, x, y)); return !overlap(d) && d.every(c => c.x >= MIN + COIN_R && c.x <= MAX - COIN_R && c.y >= MIN + COIN_R && c.y <= MAX - COIN_R); }), 'every solo layout fits on the board');
    let c = disc(0, 300, 300), sunk = []; c.vx = 400;
    for (let i = 0; i < 600; i++) stepDiscs([c], STEP, sunk);
    ok(c.vx === 0 && c.x > 420 && c.x < MAX && !sunk.length, 'friction stops a sliding coin');
    c = disc(0, 300, 300); c.vx = 1500; for (let i = 0; i < 600; i++) stepDiscs([c], STEP, sunk);
    ok(c.x > MIN && c.x < MAX && c.alive, 'cushions keep a fast coin on the board');
    c = disc(0, 150, 150); c.vx = c.vy = -300; for (let i = 0; i < 300; i++) stepDiscs([c], STEP, sunk);
    ok(!c.alive && sunk[0] === c, 'a coin driven into a corner is pocketed');
    const s = disc(STRIKER, 200, 300), t = disc(0, 250, 300); s.vx = 500; for (let i = 0; i < 30; i++) stepDiscs([s, t], STEP, sunk);
    ok(t.vx > s.vx && t.vx > 0, 'the heavy striker sends a coin on ahead');
    const set = matchCoins(3), copy = JSON.stringify(set);
    const one = simulate(set, { x: 300, angle: -Math.PI / 2, power: 0.9 }, 0), two = simulate(set, { x: 300, angle: -Math.PI / 2, power: 0.9 }, 0);
    ok(JSON.stringify(set) === copy && JSON.stringify(one.discs) === JSON.stringify(two.discs), 'trying a shot never changes the board and always gives the same result');

    // ---------- Rules ----------
    const fresh = () => ({ d: matchCoins(3), q: { pending: null, owner: null } });
    const take = (d, kind) => { const x = d.find(v => v.kind === kind && v.alive); x.alive = false; return x; };
    let r = fresh(), out = resolveShot(r.d, 0, r.q, []);
    ok(out.turn === 1 && out.winner === null, 'a miss passes the turn');
    r = fresh(); ok(resolveShot(r.d, 0, r.q, [take(r.d, 0)]).turn === 0, 'your own coin earns another shot');
    r = fresh(); ok(resolveShot(r.d, 0, r.q, [take(r.d, 1)]).turn === 1 && left(r.d, 1) === 2, "a rival's coin counts for the rival");
    r = fresh(); out = resolveShot(r.d, 0, r.q, [take(r.d, QUEEN)]); ok(out.turn === 0 && r.q.pending === 0, 'the queen waits for a cover');
    resolveShot(r.d, 0, r.q, [take(r.d, 0)]); ok(r.q.owner === 0 && r.q.pending === null, 'the next coin covers her');
    r = fresh(); resolveShot(r.d, 0, r.q, [take(r.d, QUEEN)]); resolveShot(r.d, 0, r.q, []); ok(left(r.d, QUEEN) === 1 && r.q.pending === null, 'without a cover she goes back');
    r = fresh(); resolveShot(r.d, 0, r.q, [take(r.d, 0)]); out = resolveShot(r.d, 0, r.q, [disc(STRIKER, 0, 0)]);
    ok(left(r.d, 0) === 3 && out.turn === 1, 'pocketing the striker brings a coin back');
    r = fresh(); r.q.owner = 1; out = resolveShot(r.d, 0, r.q, [take(r.d, 0), take(r.d, 0), take(r.d, 0)]); ok(out.winner === 0, 'all coins gone with the queen covered wins');
    r = fresh(); out = resolveShot(r.d, 0, r.q, [take(r.d, 0), take(r.d, 0), take(r.d, 0)]); ok(out.winner === null && left(r.d, 0) === 1 && out.turn === 1, 'the last coin comes back while the queen is uncovered');
    ok(starsForSolo(0, LEVELS[0], 0) === 1 && starsForSolo(3, LEVELS[0], 0) === 2 && starsForSolo(6, LEVELS[0], 0) === 3 && starsForSolo(6, LEVELS[0], 1) === 2 && starsForMatch(2, LEVELS[3], 0) === 3 && starsForMatch(0, LEVELS[3], 0) === 1, 'star rules');

    // ---------- Controls ----------
    startLevel(3); const x0 = S.striker.x; press('ArrowLeft'); releaseControls(); ok(S.striker.x < x0, 'the arrows slide the striker');
    press(' '); releaseControls(); ok(S.phase === 'aim', 'Space confirms the place');
    const a0 = S.angle, p0 = S.power; press('ArrowRight'); press('ArrowUp'); releaseControls(); ok(S.angle > a0 && S.power > p0, 'arrows aim and set the power');
    press('Backspace'); releaseControls(); ok(S.phase === 'place', 'Backspace moves the striker again');
    press(' '); press(' '); releaseControls(); ok(S.phase === 'rolling' && S.shots === 1, 'Space flicks');
    ok(!shoot() && S.shots === 1, 'no second flick while discs move');
    startLevel(3); onPointer('down', 200, 488); onPointer('move', 180, 488); onPointer('up', 180, 488);
    ok(Math.abs(S.striker.x - 180) < 1 && S.phase === 'place', 'dragging on the line places the striker');
    onPointer('down', 300, 300); onPointer('up', 300, 250); ok(S.phase === 'rolling', 'dragging on the board aims, letting go flicks');
    startLevel(3); onPointer('down', 300, 300); onPointer('up', S.striker.x, S.striker.y - 10); ok(S.phase === 'place' && !S.shots, 'letting go on the striker cancels');
    startLevel(3); press('h'); ok(S.phase === 'aim' && S.hints === 1, 'H lines up a hint');
    startLevel(3); S.striker.x = 300; S.discs.push(disc(0, 300, 488)); ok(nearestFree(S.discs, 300, 0) !== 300, 'the striker cannot sit on a coin');
    startLevel(3); shoot(); for (let i = 0; i < 2000 && S.phase === 'rolling'; i++) updateGame(STEP);
    for (let i = 0; i < 2000 && !canAct() && game.state === 'playing'; i++) updateGame(STEP);
    ok(canAct(), 'the computer takes its turn and hands it back');
    startExtra(); shoot(); S.sunk = []; for (let i = 0; i < 2000 && S.phase === 'rolling'; i++) updateGame(STEP);
    ok(S.phase === 'place' && isHuman() && S.striker.y === baseY(S.turn), '2 players: the striker moves to the side to play');
    const t0 = performance.now(); planShot(matchCoins(9), 1, {}); const spent = performance.now() - t0;
    ok(spent < 1500, 'the computer answers quickly (' + Math.round(spent) + ' ms)');

    // ---------- A robot plays every level ----------
    const summary = [];
    for (let l = 0; l < 10; l++) {
      let tries = 0;
      do {
        random = makeRandom(50 + l + 100 * tries); startLevel(l);
        let n = 0;
        while (game.state === 'playing' && n++ < 400) {
          if (canAct()) {
            const best = planShot(S.discs, S.turn, { solo: solo(), queenPending: S.queen.pending });
            placeStriker(best.x); S.angle = best.angle + gauss() * 0.003; S.power = best.power; shoot();
          }
          for (let i = 0; i < 3000 && game.state === 'playing' && !canAct(); i++) { S.timer = S.phase === 'show' || S.phase === 'place' ? 1 : S.timer; updateGame(STEP); }
        }
      } while (!(game.result && game.result.won) && ++tries < 4);
      const res = game.result;
      summary.push(`L${l + 1}:${res ? res.stars : '-'}* in ${S.shots}`);
      ok(res && res.won, `level ${l + 1} can be won (${res ? res.stars : 0} stars, ${S.shots} shots, game ${tries + 1})`);
    }
    T.out.push('robot ' + summary.join('  '));
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
