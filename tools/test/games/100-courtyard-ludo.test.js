// Tests for 100 · Courtyard Ludo (run with: npm test -- 100-courtyard-ludo)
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
    ok(JSON.parse(localStorage.getItem('retroverse:courtyard-ludo')).version === 1, 'saved as retroverse:courtyard-ludo, version 1');
    localStorage.setItem(STORAGE_KEY, '{"version":1,"unlocked":"x","levels":{"1":{"stars":99}}}'); loadProgress();
    ok(progress.unlocked === 1 && progress.levels[1].stars === 3, 'odd values in a save are repaired');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); updateGame(STEP); drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');
    game.silent = true;   // no sounds or particles while the robots play

    // ---------- Board and rules ----------
    ok(TRACK.length === 52 && new Set(TRACK.map(String)).size === 52, 'the path has 52 different tiles');
    ok(TRACK.every((c, i) => { const n = TRACK[(i + 1) % 52]; return Math.max(Math.abs(c[0] - n[0]), Math.abs(c[1] - n[1])) === 1; }), 'every tile touches the next one');
    ok([0, 1, 2, 3].every(p => String(cellOf(p, 0)) === String(turnCell(TRACK[0], p))), 'each colour starts in the same place, turned a quarter');
    ok(String(cellOf(0, 51)) === '1,7' && String(cellOf(2, 55)) === '9,7', 'the home lanes lead to the middle');
    ok(!canMove(-1, 3, [1, 6]) && canMove(-1, 1, [1, 6]) && !canMove(-1, 1, [6]) && canMove(-1, 6, [6]), 'a 6 (or a 1) lets a pawn out');
    ok(canMove(53, 3, [6]) && !canMove(53, 4, [6]) && !canMove(56, 1, [6]), 'home needs an exact roll');
    let m = applyMove([[2], [], [44], []], 0, 0, 3);     // marigold place 44 is track square 18
    ok(m.to === 5 && !m.captured.length, 'an ordinary move');
    const spot = (player, index) => (index - 13 * player + 52) % 52;
    m = applyMove([[2], [], [spot(2, 5)], []], 0, 0, 3);
    ok(m.captured.length === 1 && m.tokens[2][0] === -1, 'landing on a lone rival sends it home');
    m = applyMove([[2], [], [spot(2, 8)], []], 0, 0, 6);
    ok(!m.captured.length && m.tokens[2][0] === spot(2, 8), 'star tiles are safe');
    m = applyMove([[2], [], [spot(2, 5), spot(2, 5)], []], 0, 0, 3);
    ok(!m.captured.length, 'two pawns together are safe');
    const before = [[2], [], [spot(2, 5)], []], copy = JSON.stringify(before); applyMove(before, 0, 0, 3);
    ok(JSON.stringify(before) === copy, 'applyMove never changes the original');
    ok(threats([[10], [], [spot(2, 7)], []], 0, 0) === 1 && threats([[10], [], [spot(2, 12)], []], 0, 0) === 0, 'the computer sees a pawn chasing from behind');
    ok(bestToken([[2, 20], [], [spot(2, 5), -1], []], 0, 3, [6]) === 0, 'the computer takes a capture');
    ok(starsFor(1, LEVELS[0], 0, 0) === 3 && starsFor(1, LEVELS[0], 2, 0) === 2 && starsFor(1, LEVELS[0], 0, 1) === 2 && starsFor(1, LEVELS[0], 4, 0) === 1 && starsFor(2, LEVELS[0], 0, 0) === 0 && starsFor(2, LEVELS[4], 0, 0) === 1, 'star rules');

    // ---------- Playing and controls ----------
    const run = () => { for (let i = 0; i < 400 && game.state === 'playing' && !(isHuman() && (S.phase === 'roll' || (S.phase === 'choose'))); i++) { S.timer = 0; updateGame(STEP); } };
    startLevel(3); ok(!moveToken(0), 'no move before the die is thrown');
    press(' '); ok(S.phase === 'rolling', 'Space rolls the die');
    startLevel(3); rollDie(3); S.timer = 0; updateGame(STEP); S.timer = 0; updateGame(STEP); S.timer = 0; updateGame(STEP);
    ok(S.phase !== 'moving', 'a pawn waits to be tapped, even when it is the only choice');
    startLevel(3); S.tokens[0] = [0, 10, -1]; rollDie(2); S.timer = 0; updateGame(STEP);
    ok(S.phase === 'choose' && S.choices.length === 2, 'two pawns can move');
    press('ArrowRight'); ok(S.cursor === 1, 'arrows pick a pawn');
    press('h'); ok(S.hint >= 0 && S.hints === 1, 'H shows a hint');
    press(' '); ok(S.phase === 'moving' && S.anim.token === 1, 'Space moves it'); run(); ok(S.tokens[0][1] === 12, 'it arrives two tiles on');
    startLevel(3); S.tokens[0] = [0, 10, -1]; rollDie(2); S.timer = 0; updateGame(STEP);
    const at = pawnSpot(0, 1); onPointer('down', at.x, at.y); ok(S.anim && S.anim.token === 1, 'tapping a pawn moves it');
    startLevel(3); S.tokens[0] = [0, 10, -1]; rollDie(2); S.timer = 0; updateGame(STEP); press('1'); ok(S.anim && S.anim.token === 0, 'key 1 moves the first pawn');
    startLevel(3); onPointer('down', 300, 300); ok(S.phase === 'rolling', 'tapping the board rolls');
    startLevel(3); S.sixes = 2; rollDie(6); S.timer = 0; updateGame(STEP); ok(S.phase === 'wait' && !S.again, 'a third six in a row loses the turn');
    startLevel(3); S.tokens[0] = [56, 56, 53]; rollDie(3); S.timer = 0; updateGame(STEP); S.timer = 0; updateGame(STEP); moveToken(2); run(); ok(game.state === 'ending' && game.result.won, 'bringing the last pawn home wins');

    startLevel(3); const own = pawnSpot(0, 0), rival = pawnSpot(2, 0);
    ok(own.x > 300 && own.y > BOARD_Y + 300 && rival.x < 300 && rival.y < BOARD_Y + 300, 'your own home is at the bottom right');

    // ---------- Party game ----------
    showMenu(); clickEl($('extra-btn'));
    ok(game.state === 'setup' && document.querySelectorAll('.seat').length === 4, 'the party button asks who is playing');
    cycleSeat(1); cycleSeat(1); ok($('setup-start').disabled, 'one garden alone cannot start');
    cycleSeat(2); cycleSeat(3); cycleSeat(3); ok(!$('setup-start').disabled, 'a person and the computer can');
    press('Escape'); ok(game.state === 'menu', 'Esc leaves the setup');
    EXTRA.level.seats = ['human', 'human', 'ai', 'ai'];
    showSetup(); clickEl($('setup-start'));
    ok(game.state === 'playing' && game.extra && S.tokens.every(t => t.length === 4), '4 players, 4 pawns each');
    let plies = 0, sawSecond = false;
    while (game.state === 'playing' && plies++ < 60000) {
      if (isHuman() && S.turn === 1) sawSecond = true;
      if (isHuman() && S.phase === 'roll') rollDie();
      else if (isHuman() && S.phase === 'choose') moveToken(bestToken(S.tokens, S.turn, S.die, S.level.enter));
      else { S.timer = 0; updateGame(STEP); }
    }
    ok(sawSecond && game.state === 'ending' && / wins!$/.test(game.result.title), 'a whole party game ends with a winner');

    // ---------- A robot plays every level ----------
    const summary = [];
    for (let l = 0; l < 10; l++) {
      let wins = 0, top = 0, unfinished = 0;
      const games = 60;
      for (let g = 0; g < games; g++) {
        random = makeRandom(1000 * l + g + 7); startLevel(l);
        let n = 0;
        while (game.state === 'playing' && n++ < 40000) {
          if (isHuman() && S.phase === 'roll') rollDie();
          else if (isHuman() && S.phase === 'choose') moveToken(bestToken(S.tokens, S.turn, S.die, S.level.enter));
          else { S.timer = 0; updateGame(STEP); }
        }
        if (game.state === 'playing') unfinished++;
        else { if (game.result.won) wins++; top = Math.max(top, game.result.stars); }
      }
      summary.push(`L${l + 1}:${wins}/${games} ${top}*`);
      ok(wins > 3 && top === 3 && !unfinished, `level ${l + 1} can be won with 3 stars (${wins} of ${games} games)`);
    }
    T.out.push('wins ' + summary.join('  '));
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
