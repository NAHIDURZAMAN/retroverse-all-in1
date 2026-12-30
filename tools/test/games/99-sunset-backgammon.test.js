// Tests for 99 · Sunset Backgammon (run with: npm test -- 99-sunset-backgammon)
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

    // ---------- Rules ----------
    const st = (mine, theirs) => newState({ mine, theirs });
    let s = newState(LEVELS[2]);
    ok(pips(s, 0) === 167 && pips(s, 1) === 167 && checkersLeft(s, 0) === 15, 'the opening position: 15 checkers and 167 pips each');
    ok(s.pts[23] === 2 && s.pts[0] === -2 && s.pts[5] === 5, 'both sides are set up as mirror images');
    ok(LEVELS.every((l) => { const x = newState(l); return x.pts.length === 24 && checkersLeft(x, 0) === x.total[0] && checkersLeft(x, 1) === x.total[1] && Object.entries(l.mine).every(([pt, n]) => ownAt(x, 0, pt - 1) === n) && Object.entries(l.theirs).every(([pt, n]) => ownAt(x, 1, pt - 1) === n); }), 'no level puts both sides on the same point');
    s = st({ 25: 1, 6: 2 }, { 5: 2 });
    ok(singleMoves(s, 0, 2).length === 1 && singleMoves(s, 0, 2)[0].from === BAR, 'a checker on the bar must move first');
    s = st({ 25: 1 }, { 3: 2 });
    ok(legalMoves(s, 0, [3, 3, 3, 3]).length === 0 && legalMoves(s, 0, [2]).length === 1, 'entry is blocked by two or more rival checkers');
    s = st({ 10: 1 }, { 18: 1 });
    let x = playMove(s, 0, { from: 9, to: 6, die: 3 });
    ok(x.bar[1] === 1 && ownAt(x, 0, 6) === 1, 'landing on a lone checker sends it to the bar');
    ok(s.bar[1] === 0, 'playMove never changes the original');
    s = st({ 7: 1, 4: 1 }, { 1: 2 });
    ok(!singleMoves(s, 0, 6).some((m) => m.to === -1), 'no bearing off until every checker is home');
    s = st({ 4: 1, 2: 1 }, { 1: 2 });
    ok(singleMoves(s, 0, 6).length === 1 && singleMoves(s, 0, 6)[0].from === 3, 'a bigger number bears off only the farthest checker');
    ok(singleMoves(s, 0, 2).some((m) => m.from === 1 && m.to === -1), 'the exact number bears off');
    s = st({ 11: 1 }, { 19: 2 });   // rival holds your 6-point: 11 can move 4 then nothing, or 5 then nothing
    let ms = legalMoves(st({ 14: 1 }, { 19: 2, 20: 2 }), 0, [3, 2]);
    ok(ms.length > 0, 'moves are found around blocks');
    // Point 13 with 6 and 5: either die alone works, both together do not, so the 6 must be used
    ms = legalMoves(st({ 13: 1 }, { 23: 2 }), 0, [6, 5]);
    ok(ms.length === 1 && ms[0].die === 6, 'if only one die can be played it must be the larger');
    // Only the 2 first lets both dice be used
    ms = legalMoves(st({ 13: 1 }, { 18: 2 }), 0, [6, 2]);
    ok(ms.length === 1 && ms[0].die === 2, 'you must use both dice when you can');
    ok(turnOptions(st({ 13: 1 }, { 18: 2 }), 0, [6, 2]).every((o) => o.moves.length === 2), 'whole turns use both dice');
    ok(turnOptions(newState(LEVELS[2]), 0, [3, 3, 3, 3]).every((o) => o.moves.length === 4), 'doubles are played four times');
    ok(winPoints(st({ 25: 0 }, { 6: 2 }), 0) === 2 && winPoints(st({}, { 24: 1 }), 0) === 3, 'gammon and backgammon are recognised');
    x = st({}, { 6: 2 }); x.total[1] = 3; ok(winPoints(x, 0) === 1, 'a single game once the rival has borne off');
    random = makeRandom(5); let sane = true, agree = true;
    for (let g = 0; g < 60; g++) {
      let b = newState(LEVELS[2]), who = 0;
      for (let k = 0; k < 400 && checkersLeft(b, 0) && checkersLeft(b, 1); k++) {
        const dice = rollDice(), opts = turnOptions(b, who, dice);
        if (k % 9 === 0 && opts.length) {
          const first = new Set(legalMoves(b, who, dice).map((m) => m.from + ':' + m.die));
          if (!opts.every((o) => first.has(o.moves[0].from + ':' + o.moves[0].die))) agree = false;
          if (maxUse(b, who, dice) !== opts[0].moves.length) agree = false;
        }
        if (opts.length) b = pick(opts).state;
        if (checkersLeft(b, 0) > 15 || checkersLeft(b, 1) > 15 || b.bar[0] < 0) sane = false;
        who = 1 - who;
      }
    }
    ok(sane, '60 random games stay legal');
    ok(agree, 'move-by-move rules agree with whole turns');

    // ---------- Computer ----------
    const full = { skill: 3, slip: 0, noise: 0 };
    let turn = chooseTurn(st({ 13: 2 }, { 20: 1, 6: 3 }), 0, [3, 2], { skill: 2, slip: 0, noise: 0 });
    ok(turn && turn.moves.length === 2, 'the computer plays both dice');
    turn = chooseTurn(newState(LEVELS[2]), 0, [3, 1], full);
    ok(ownAt(turn.state, 0, 4) === 2, 'with 3 and 1 it makes the 5-point');
    let t0 = performance.now(); chooseTurn(newState(LEVELS[9]), 1, [2, 2, 2, 2], full); let spent = performance.now() - t0;
    ok(spent < 2500, 'the hardest Pim answers quickly (' + Math.round(spent) + ' ms)');

    // ---------- Playing ----------
    ok(starsFor(10, 1, LEVELS[2], false) === 1 && starsFor(30, 1, LEVELS[2], false) === 2 && starsFor(70, 1, LEVELS[2], false) === 3 && starsFor(70, 1, LEVELS[2], true) === 2 && starsFor(10, 2, LEVELS[2], false) === 3, 'stars: pips left, gammon, and a hint costs the third');
    const run = () => { for (let i = 0; i < 9000 && game.state === 'playing' && (S.anim || !isHuman()); i++) updateGame(STEP); };
    const tap = (place) => { S.anim = null; let u = 854, v = 520; if (place === BAR) { u = 412; v = 350; } else if (place >= 0) { const a = pointXY(absOf(S.turn, place)); u = a.x; v = a.base + a.dir * 40; } const p = toScreen(u, v); onPointer('down', p.x, p.y); };
    const myTurn = (dice) => { S.turn = 0; S.anim = null; S.dice = dice.slice(); S.left = dice.slice(); startMoving(); };
    startLevel(2); myTurn([3, 1]);
    tap(7); ok(S.selected === 7, 'tapping a checker selects it'); tap(4); ok(ownAt(S.state, 0, 4) === 1 && S.left.join() === '1', 'tapping a glowing spot moves it');
    press('z'); ok(S.left.join() === '3,1' && ownAt(S.state, 0, 7) === 3, 'Z undoes a move');
    tap(7); tap(4); tap(5); tap(4); ok(S.phase === 'done' && ownAt(S.state, 0, 4) === 2, 'after both dice, the turn waits for Done');
    S.anim = null; press(' '); ok(S.turn === 1, 'Space ends the turn'); run(); ok(S.turn === 0 && S.phase === 'roll', 'Pim rolls, moves and hands over');
    press(' '); ok(S.phase !== 'roll' && S.dice.length >= 2, 'Space rolls the dice');
    startLevel(2); myTurn([6, 5]); press('ArrowRight'); press(' '); ok(S.selected !== null, 'arrows and Space pick a checker'); press(' '); ok(S.left.length === 1, 'and Space moves it');
    startLevel(2); myTurn([6, 5]); press('h'); ok(S.hint && S.helped && S.selected === S.hint.from, 'H shows a hint');
    startLevel(5); myTurn([1, 2]); ok(S.selected === BAR, 'a checker on the bar is picked up for you'); tap(22); ok(S.state.bar[0] === 1, 'and can be entered');
    startLevel(0); S.state = st({ 2: 1 }, { 6: 5 }); myTurn([3, 4]); tap(1); tap(-1); ok(game.state === 'ending' && game.result.won && game.result.stars === 3, 'bearing off the last checker wins');
    startExtra(); S.turn = 1; S.dice = [3, 1]; S.left = [3, 1]; startMoving(); tap(7); tap(4); ok(ownAt(S.state, 1, 4) === 1, '2 players: the second player moves by hand');
    startLevel(2); myTurn([6, 5]); const wide = portrait; portrait = true; tap(12); ok(S.selected === 12, 'taps land correctly on the upright board'); portrait = wide;

    // ---------- A strong robot plays every level ----------
    const summary = [];
    for (let l = 0; l < 10; l++) {
      let wins = 0, top = 0, games = 0;
      for (let g = 0; g < 12 && !wins; g++) {
        random = makeRandom(1000 * l + g + 1); startLevel(l); games++;
        for (let guard = 0; guard < 4000 && game.state === 'playing'; guard++) {
          if (!S.anim && S.turn === 0) {
            if (S.phase === 'move') {
              const best = chooseTurn(S.state, 0, S.left, { skill: 2, slip: 0, noise: 0 });
              for (const m of best.moves) { choose(m.from); if (S.selected !== m.from) choose(m.from); choose(m.to); S.anim = null; }
            } else mainAction();
          }
          S.timer = 0; if (S.anim) S.anim.t = MOVE_TIME; if (game.state === 'playing') updateGame(STEP);
        }
        if (game.result && game.result.won) { wins++; top = game.result.stars; }
      }
      summary.push(`L${l + 1}:${games}`);
      ok(wins > 0, `level ${l + 1} can be won (game ${games}, ${top}★)`);
    }
    T.out.push('games needed ' + summary.join('  '));
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
