// Tests for 137 · Tavern Darts (run with: npm test -- 137-tavern-darts)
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
    game.silent = true;   // no sounds or particles while the robots play

    // ---------- The board ----------
    ok([...ORDER].sort((a, b) => a - b).every((n, i) => n === i + 1), 'the board has each number from 1 to 20 once');
    let aimed = true;
    for (const n of ORDER) for (const ring of [1, 2, 3]) { const p = pointFor(n, ring), h = hitAt(p.x, p.y); if (h.n !== n || h.mult !== ring) aimed = false; }
    ok(aimed, 'every single, double and treble is where it is aimed at');
    ok(hitAt(BX, BY).points === 50 && hitAt(BX + R * 0.09, BY).points === 25 && hitAt(BX + R + 3, BY).points === 0 && hitAt(pointFor(20, 3).x, pointFor(20, 3).y).points === 60, 'bull, outer bull, a miss and treble 20 score 50, 25, 0 and 60');

    // ---------- Rules ----------
    const base = (o) => Object.assign({ mode: 'x01', start: 301, rounds: 5, last: 20 }, o);
    const D = (n, mult = 1) => ({ n, mult, points: n * mult });
    let m = newMatch(base()); addDart(m, D(20, 3)); ok(m.players[0].score === 241, 'a treble 20 takes 60 off 301');
    m = newMatch(base({ start: 50 })); addDart(m, D(20)); let r = addDart(m, D(20, 2));
    ok(r.bust && r.turnOver && m.players[0].score === 50, 'going past zero is bust and restores the turn');
    m = newMatch(base({ start: 20, doubleOut: true })); r = addDart(m, D(20)); ok(r.bust, 'double out: a single may not finish');
    m = newMatch(base({ start: 21, doubleOut: true })); r = addDart(m, D(20)); ok(r.bust, 'double out: leaving 1 is bust');
    m = newMatch(base({ start: 40, doubleOut: true })); addDart(m, D(20, 2)); ok(m.over && m.winner === 0, 'double 20 wins from 40');
    m = newMatch(base({ start: 50, doubleOut: true })); addDart(m, D(25, 2)); ok(m.over, 'the middle of the bull counts as a double');
    m = newMatch(base({ mode: 'clock', last: 2 })); addDart(m, D(5)); ok(m.players[0].at === 1, 'Clock: the wrong number does nothing');
    addDart(m, D(1)); addDart(m, D(2, 3)); ok(m.players[0].at === 25, 'Clock: after the last number comes the bull');
    nextTurn(m); nextTurn(m); addDart(m, D(25)); ok(m.over && m.winner === 0, 'Clock: the bull wins');
    m = newMatch(base({ mode: 'cricket' })); addDart(m, D(20, 3)); ok(m.players[0].marks[0] === 3 && m.players[0].score === 0, 'Cricket: a treble closes a number');
    addDart(m, D(20, 2)); ok(m.players[0].score === 40, 'Cricket: then it scores while the rival is open');
    m.players[1].marks[0] = 3; addDart(m, D(20)); ok(m.players[0].score === 40, 'Cricket: no score on a number both have closed');
    m = newMatch(base({ mode: 'cricket' })); m.players[0].marks = [3, 3, 3, 3, 3, 3, 2]; m.players[1].score = 20; addDart(m, D(25));
    ok(!m.over, 'Cricket: closing everything while behind does not win');
    addDart(m, D(25)); ok(m.players[0].score === 25 && m.over && m.winner === 0, 'Cricket: all closed and ahead wins');
    m = newMatch(base({ mode: 'countup', rounds: 1 })); [20, 20, 20].forEach((n) => addDart(m, D(n))); nextTurn(m); ok(m.p === 1, 'the darts pass to the rival');
    [1, 1, 1].forEach((n) => addDart(m, D(n))); nextTurn(m); ok(m.over && m.winner === 0, 'Count-Up: the higher total wins');
    ok(starsFor(LEVELS[2], false, 10, 0) === 0 && starsFor(LEVELS[2], true, 90, 0) === 1 && starsFor(LEVELS[2], true, LEVELS[2].par2, 0) === 2 && starsFor(LEVELS[2], true, LEVELS[2].par3, 0) === 3 && starsFor(LEVELS[0], true, 15, LEVELS[0].par3) === 3, 'stars: winning, then fewer darts or more points');
    ok(x01Target(40, true, 16).n === 20 && x01Target(40, true, 16).ring === 2 && x01Target(50, true, 16).n === 25, 'the computer knows its finishes');
    let evens = true;
    for (let s = 3; s < 40; s += 2) { const t = x01Target(s, true, 16); if ((s - t.n) % 2 !== 0 || s - t.n < 2) evens = false; }
    ok(evens, 'from an odd number it leaves an even one');

    // ---------- Controls and turns ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    ok(ringSize(0) === RING_MAX && Math.abs(ringSize(PULSE / 2) - RING_MIN) < 0.01, 'the throwing ring shrinks and grows');
    startLevel(2); press(' '); ok(S.draw === 'key', 'Space takes aim'); run(0.75); keys.fire = false; run(0.02);
    ok(S.phase === 'flight', 'letting go throws'); run(0.5); ok(S.match.players[0].thrown === 1 && S.stuck.length === 1, 'the dart sticks');
    startLevel(2); const x0 = S.aim.x; press('ArrowRight'); ok(S.aim.x === x0 + 4, 'arrow keys move the sight'); keys.right = false;
    onPointer('down', 200, 300, 'mouse', 1); ok(S.aim.x === 200 && S.draw === 'pointer', 'the mouse aims'); onPointer('up', 200, 300, 'mouse', 1); ok(S.phase === 'flight', 'and releasing throws');
    startLevel(2); onPointer('down', 100, 600, 'touch', 4); onPointer('move', 130, 590, 'touch', 4); ok(S.aim.x === BX + 30 && S.aim.y === BY - 10, 'a finger drags the sight'); onPointer('cancel', 0, 0, 'touch', 4); ok(!S.draw && S.phase === 'aim', 'a cancelled touch throws nothing');
    startLevel(2); press(' '); press('p'); ok(!S.draw, 'pausing puts the dart down'); press('p'); run(0.2); ok(S.match.players[0].thrown === 0, 'so nothing is thrown on resume');
    startLevel(0); for (let i = 0; i < 3; i++) { S.aim = { x: BX, y: BY }; startDraw('pointer'); loose(); run(0.4); }
    ok(S.phase === 'show', 'after three darts the turn is shown'); run(1.5); ok(S.match.p === 1 && S.stuck.length === 0 && !startDraw('pointer'), 'then the rival throws and you cannot');
    run(12); ok(S.match.p === 0 && S.match.players[1].thrown === 3, 'the computer takes three darts and hands back');

    // ---------- Free match ----------
    showMenu(); clickEl($('extra-btn')); ok(game.state === 'setup' && $('choose-mode').children.length === 6 && $('choose-rival').children.length === 4, 'the free match screen offers six games and four opponents');
    press('Escape'); ok(game.state === 'menu', 'Esc leaves it');
    showSetup(); clickEl($('choose-mode').querySelector('[data-value="cricket"]')); ok($('row-finish').classList.contains('hidden'), 'the finish choice only shows for countdown games');
    clickEl($('setup-start')); ok(game.state === 'playing' && game.extra && S.level.mode === 'cricket' && S.level.two, '2 players Cricket starts');
    for (let i = 0; i < 3; i++) { startDraw('pointer'); loose(); run(0.4); } onPointer('down', 0, 0, 'mouse', 1);
    ok(S.match.p === 1 && !isAI() && startDraw('pointer'), 'player 2 throws by hand, after a tap to move on');
    for (const [mode] of CHOICES.mode) for (const [rival] of CHOICES.rival) {
      Object.assign(setup, { mode, rival, finish: 'double' }); startMatch(); drawFrame(1);
      const side = () => {
        if (S.phase === 'aim' && !isAI()) { const t = chooseTarget(S.match, 10); launch(scatter(pointFor(t.n, t.ring), 8)); }
        S.wait = 0; if (S.flight) S.flight.t = 1; updateGame(STEP);
      };
      for (let i = 0; i < 3000 && game.state === 'playing'; i++) side();
      if (game.state === 'playing') ok(false, `a ${mode} match against ${rival} ends`);
    }
    ok(true, 'every game against every opponent reaches a result');

    // ---------- Robots play every level ----------
    // The robot aims well but not perfectly: it lets go at a random moment near the small ring
    const robot = (l, lazy) => {
      startLevel(l);
      for (let i = 0; i < 20000 && game.state === 'playing'; i++) {
        if (S.phase === 'aim' && !isAI()) {
          const t = chooseTarget(S.match, 12), p = pointFor(t.n, t.ring), sway = swayAt(S.clock);
          moveAim(p.x - sway.x + gauss() * 5, p.y - sway.y + gauss() * 5);
          startDraw('pointer'); S.held = PULSE / 2 + (random() - 0.5) * PULSE * lazy; loose();
        }
        S.wait = 0; if (S.flight) S.flight.t = 1; updateGame(STEP);
      }
      return { won: game.result.won, stars: game.result.stars, darts: S.match.players[0].thrown, points: S.match.players[0].score };
    };
    const summary = [];
    for (let l = 0; l < 10; l++) {
      const stats = [0.2, 0.7].map((lazy, k) => {
        let wins = 0, top = 0, threes = 0; const marks = [];
        for (let g = 0; g < 40; g++) { random = makeRandom(1000 * l + 100 * k + g); const x = robot(l, lazy); if (x.won) { wins++; marks.push(LEVELS[l].mode === 'countup' ? x.points : x.darts); } top = Math.max(top, x.stars); if (x.stars === 3) threes++; }
        marks.sort((a, b) => a - b);
        return { wins, top, threes, median: marks[marks.length >> 1] };
      });
      summary.push(`L${l + 1}: sharp ${stats[0].wins}/40 3★${stats[0].threes} med ${stats[0].median}, average ${stats[1].wins}/40 3★${stats[1].threes} med ${stats[1].median}`);
      ok(stats[0].wins >= 20 && stats[0].top === 3 && stats[1].wins > 0, `level ${l + 1} can be won, with 3★ (sharp ${stats[0].wins}/40, average ${stats[1].wins}/40)`);
    }
    T.out.push(summary.join(' | '));
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
