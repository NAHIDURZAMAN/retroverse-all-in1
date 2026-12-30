// Tests for 106 · Twenty-One Tides (run with: npm test -- 106-twentyone-tides)
(async function () {
  try {
    // ---------- Screens, saving and pausing (every game has the same shell) ----------
    localStorage.clear(); loadProgress(); TIMING.ending = 0.05;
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
    game.silent = true;   // no sounds or particles while the robot plays
    // ---------- Rules ----------
    const table = (marks, bag, extra) => Object.assign(newState({ pools: marks, stones: 4, see: 2, skips: 1, floods: 2, deal: 1 }), { bag }, extra);
    const pour = (s, moves) => [...moves].reduce((t, m) => t && applyMove(t, m), s);
    ok(poolTotal(pour(table([21], [1, 6, 2, 2]), '00').pools[0], 21) === 17, 'an ace counts 11 while it fits');
    ok(poolTotal(pour(table([21], [1, 6, 9, 2]), '000').pools[0], 21) === 16, 'and 1 when 11 would overflow');
    ok(pour(table([21], [11, 12, 2, 2]), '00').pools[0].hard === 20, 'fish, crab and whale count 10');
    let s = pour(table([21], [13, 6, 5, 2]), '000');
    ok(s.score === 100 && s.pools[0].stones.length === 0 && s.drained === 1, 'reaching the mark drains by itself for 100');
    s = pour(table([21, 21], [2, 2, 3, 3, 4, 9]), '00000');
    ok(s.score === 80 && !s.pools[0].stones.length, 'five stones without overflowing drain for 80');
    s = pour(table([21], [13, 12, 5, 2]), '000');
    ok(s.floods === 1 && !s.pools[0].stones.length && s.score === 0 && !s.over, 'going over floods the pool');
    s = pour(table([21], [13, 12, 5, 13, 12, 5], {}), '000000');
    ok(s.over && s.floods === 2, 'too many floods end the level');
    s = pour(table([21], [13, 8, 2, 2]), '00');
    ok(drainValue(s, 0) === 35 && applyMove(s, 'a').score === 35, 'draining at 18 pays 35');
    ok(!applyMove(pour(table([21], [13, 5, 2, 2]), '00'), 'a'), 'a pool at 15 cannot be drained');
    s = pour(table([21, 21], [13, 9, 13, 9, 2, 2]), '00a11b');
    ok(s.score === 50 + 60, 'a second clean pool in a row pays 10 more');
    s = pour(table([21], [13, 2, 2]), 'k');
    ok(s.at === 1 && s.skips === 0 && !applyMove(s, 'k'), 'throwing back uses up a skip');
    s = pour(table([21], [13, 9]), '00');
    ok(s.over && s.score === 50, 'the last stone drains every pool that is high enough');
    ok(!applyMove(s, '0') && !applyMove(table([21], [2]), '3') && !applyMove(table([21], [2]), 'z'), 'no moves after the end, or into a missing pool');
    const same = table([21], [5, 5]); applyMove(same, '0');
    ok(same.at === 0 && !same.pools[0].stones.length, 'applyMove never changes the position it gets');
    ok(dealStones(LEVELS[0]).join() === dealStones(LEVELS[0]).join(), 'a level always deals the same tide');

    // ---------- Every level can be won ----------
    const report = [];
    for (let l = 0; l < 10; l++) {
      const level = LEVELS[l];
      startLevel(l);
      let allowed = true;
      for (const m of level.sol) if (!play(m)) { allowed = false; break; }
      ok(allowed && S.state.over && game.result && game.result.stars === 3, `level ${l + 1} can be won with 3★ (${S.state.score} / ${level.goal[2]})`);
      // A player who only reads the stones on show (the hint's own advice)
      let t = newState(level);
      for (let n = 0; n < 200 && !t.over; n++) t = applyMove(t, advise(t));
      ok(t.floods < level.floods && t.score >= level.goal[1], `level ${l + 1}: playing without seeing hidden stones earns 2★ or more (${t.score} / ${level.goal[1]})`);
      report.push(t.score);
    }
    T.out.push('fair-play scores ' + report.join(' '));
    startLevel(0);
    for (let n = 0; n < 200 && game.state === 'playing'; n++) { showHint(); play(S.hint); }
    ok(game.result && game.result.won && game.result.stars === 2, 'following the hints wins, but hints cost the third star');
    startLevel(0);
    for (let n = 0; n < 40 && game.state === 'playing'; n++) play('0');
    ok(game.result && !game.result.won && game.result.stars === 0, 'pouring everything into one pool washes the level out');

    // ---------- Keyboard, mouse and touch ----------
    startLevel(1);
    press('2'); ok(S.state.pools[1].stones.length === 1 && S.cursor === 1, '2 pours into the second pool');
    press('ArrowRight'); ok(S.cursor === 2, 'arrows choose a pool');
    press(' '); ok(S.state.pools[2].stones.length === 1, 'Space pours');
    const skips = S.state.skips; press('s'); ok(S.state.skips === skips - 1, 'S throws a stone back');
    const moves = S.moves; press('d'); ok(S.moves === moves && S.message, 'D refuses a pool that is too low, and says so');
    press('h'); ok(S.hint !== null && S.hints === 1, 'H shows a hint');
    startLevel(1);
    let L = layout();
    onPointer('down', L.pools[0].x, L.pools[0].y); ok(S.state.pools[0].stones.length === 1, 'tapping a pool pours into it');
    onPointer('down', L.buttons[0].x + 20, L.buttons[0].y + 20); ok(S.state.skips === LEVELS[1].skips - 1, 'the Throw back button works');
    onPointer('down', L.buttons[1].x + 20, L.buttons[1].y + 20); ok(S.hints === 1, 'the Hint button works');
    startLevel(1);
    S.state.pools[0] = { stones: [13, 9], hard: 19, aces: 0 };
    onPointer('down', L.pools[0].drain.x + 20, L.pools[0].drain.y + 10); ok(S.state.score === 50, 'the Drain button works');
    startLevel(1);
    const box = canvas.getBoundingClientRect();
    canvas.dispatchEvent(new PointerEvent('pointerdown', { clientX: box.left + L.pools[2].x / W * box.width, clientY: box.top + L.pools[2].y / H * box.height, bubbles: true, pointerType: 'touch' }));
    ok(S.state.pools[2].stones.length === 1, 'a real pointer event reaches the right pool');

    // ---------- Tall and wide beaches ----------
    for (const [w, h] of [[720, 900], [720, 1300], [960, 700]]) {
      W = w; H = h;
      let inside = true;
      for (let l = 0; l < 10; l++) {
        startLevel(l);
        const P = layout();
        for (const p of P.pools) if (p.r < 50 || p.x - p.r < 0 || p.x + p.r > W || p.y - p.r < 150 || p.drain.y + p.drain.h > P.msg.y) inside = false;
        drawFrame(1);
      }
      ok(inside, `all pools fit a ${w}×${h} beach`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
