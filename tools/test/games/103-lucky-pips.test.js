// Tests for 103 · Lucky Pips (run with: npm test -- 103-lucky-pips)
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
    const s = (row, d) => scoreFor(ROW_NAMES.indexOf(row), d);
    ok(s('Twos', [2, 2, 5, 2, 1]) === 6 && s('Sixes', [1, 2, 3, 4, 5]) === 0, 'number rows add only their number');
    ok(s('Triple', [4, 4, 4, 1, 2]) === 15 && s('Triple', [4, 4, 3, 1, 2]) === 0 && s('Quartet', [6, 6, 6, 6, 1]) === 25 && s('Quartet', [6, 6, 6, 1, 1]) === 0, 'triple and quartet');
    ok(s('Cottage', [3, 3, 5, 5, 5]) === 25 && s('Cottage', [3, 3, 5, 5, 6]) === 0 && s('Cottage', [2, 2, 2, 2, 2]) === 25, 'cottage is three and two');
    ok(s('Short Ladder', [3, 4, 5, 6, 3]) === 30 && s('Short Ladder', [1, 2, 3, 5, 6]) === 0 && s('Long Ladder', [2, 3, 4, 5, 6]) === 40 && s('Long Ladder', [1, 2, 3, 4, 6]) === 0, 'ladders');
    ok(s('Firefly Five', [5, 5, 5, 5, 5]) === 50 && s('Firefly Five', [5, 5, 5, 5, 4]) === 0 && s('Anything', [1, 2, 3, 4, 6]) === 16, 'five of a kind and anything');
    ok(totalOf({ 0: 3, 1: 6, 2: 9, 3: 12, 4: 15, 5: 18 }) === 98 && totalOf({ 0: 3, 5: 24 }) === 27, 'the bonus comes at 63');
    ok(rowPoints(LEVELS[5], 10, [1, 2, 3, 4, 5]) === 80, 'a doubled row is worth twice');
    ok(openRows(LEVELS[7], { 0: 1 }).join() === '1', 'top to bottom opens one row at a time');
    ok(LEVELS.every((l) => l.goals[0] > 0 && l.goals[0] < l.goals[1] && l.goals[1] < l.goals[2]), 'goals rise from 1 to 3 stars');
    ok(starsFor(44, LEVELS[0], 0) === 0 && starsFor(45, LEVELS[0], 0) === 1 && starsFor(54, LEVELS[0], 0) === 2 && starsFor(62, LEVELS[0], 0) === 3 && starsFor(62, LEVELS[0], 1) === 2, 'stars: goals, hints cost the third');

    // ---------- Advisor ----------
    ok(bestHold(LEVELS[3], {}, [6, 2, 6, 6, 1], 1).join() === 'true,false,true,true,false', 'holds three sixes');
    ok(bestHold(LEVELS[3], {}, [2, 3, 4, 5, 6], 2).every(Boolean), 'keeps a long ladder');
    ok(bestRow(LEVELS[3], {}, [5, 5, 5, 5, 5]) === 11, 'puts five alike in Firefly Five');
    const t0 = performance.now(); bestHold(LEVELS[4], {}, [1, 2, 3, 4, 6], 3);
    ok(performance.now() - t0 < 400, 'advice comes quickly');

    // ---------- Playing ----------
    startLevel(3);
    ok(!scoreRow(0) && !toggleHold(0), 'you must roll before holding or scoring');
    press(' '); ok(S.rollsLeft === 2, 'Space rolls');
    for (let i = 0; i < 80 && S.rolling; i++) updateGame(STEP);
    press('1'); ok(S.held[0], 'key 1 holds the first die'); const kept = S.dice[0];
    press(' '); for (let i = 0; i < 80 && S.rolling; i++) updateGame(STEP);
    ok(S.dice[0] === kept && S.rollsLeft === 1, 'a held die stays');
    press(' '); for (let i = 0; i < 80 && S.rolling; i++) updateGame(STEP); ok(!roll(), 'only three throws');
    press('ArrowDown'); ok(S.cursor === 1, 'arrows move down the card');
    press('Enter'); ok(S.cards[0][1] !== undefined && S.rollsLeft === 3 && !S.held[0], 'Enter scores the row');
    ok(!(roll(), (S.rolling = 0), scoreRow(1)), 'a filled row cannot be used again');
    startLevel(3); game.silent = true; const db = dieRect(2), rb = buttons()[0]; onPointer('down', rb.x + 5, rb.y + 5); onPointer('down', db.x + 5, db.y + 5);
    ok(S.rollsLeft === 2 && S.held[2], 'tapping rolls and holds'); const row = rowRect(12); onPointer('down', row.x + 40, row.y + 10);
    ok(S.cards[0][12] !== undefined, 'tapping a row scores it');
    startLevel(3); roll(); press('h'); ok(S.hints === 1 && S.message.startsWith('Hint'), 'H gives a hint');
    startExtra(); roll(); scoreRow(0); ok(S.turn === 1 && S.rollsLeft === 3, '2 players take turns');
    for (let k = 0; k < 30 && game.state === 'playing'; k++) { roll(); scoreRow(openRows(S.level, card())[0]); }
    ok(game.state === 'ending' && /wins|draw/.test(game.result.title), 'the 2 player game ends with a winner');
    for (const portrait of [true, false]) {
      layout(portrait); startLevel(3);
      const all = [...LEVELS[3].rows.map(rowRect), ...[0, 1, 2, 3, 4].map(dieRect), ...buttons()];
      ok(all.every((r) => r.x >= 0 && r.x + r.w <= W && r.y >= 0 && r.y + r.h <= H), 'everything fits the ' + (portrait ? 'phone' : 'wide') + ' layout');
    }
    resize();

    // ---------- A robot following the advisor plays every level ----------
    for (let l = 0; l < 10; l++) {
      let top = 0; const scores = [];
      for (let g = 0; g < 16; g++) {
        random = makeRandom(100 * l + g + 3); startLevel(l);
        while (game.state === 'playing') {
          S.rolling = 0; roll(); S.rolling = 0;
          while (S.rollsLeft) { const h = bestHold(S.level, card(), S.dice, S.rollsLeft); if (h.every(Boolean)) break; S.held = h; roll(); S.rolling = 0; }
          scoreRow(bestRow(S.level, card(), S.dice));
        }
        top = Math.max(top, game.result.stars); scores.push(game.result.score);
      }
      ok(top === 3, `level ${l + 1} can be won with 3 stars (best ${top}★, ${Math.min(...scores)}–${Math.max(...scores)} points)`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
