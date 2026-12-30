// Tests for 66 · Snip & Snack (run with: npm test -- 66-snip-and-snack)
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


    // ---------- Ropes and physics ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const far = () => Math.hypot(S.snack.x - S.ropes[0].ax, S.snack.y - S.ropes[0].ay);
    ok(LEVELS.every((l) => l.ropes.length >= 1 && l.ropes.length <= 9 && l.berries.length === 3), 'every level has its lines and three berries');
    startLevel(1); let longest = 0; for (let i = 0; i < 360; i++) { updateGame(STEP); longest = Math.max(longest, far() - S.ropes[0].len); }
    ok(longest < 0.01, 'a line never stretches');
    startLevel(0); run(1); ok(Math.abs(S.snack.y - 180) < 1, 'the dumpling hangs still until a line is cut');
    press('1'); ok(S.ropes[0].cut && !cutRope(0), 'key 1 cuts line 1, once'); run(0.3); ok(S.snack.y > 200, 'and the dumpling falls');
    run(3); ok(game.result && game.result.won && game.result.stars === 3, 'straight into Bramble with all berries');
    startLevel(0); onPointer('down', 200, 120); onPointer('move', 280, 120); ok(S.ropes[0].cut, 'a swipe across the line cuts it');
    startLevel(0); onPointer('down', 300, 120); onPointer('move', 380, 120); onPointer('up', 380, 120); onPointer('move', 100, 120); ok(!S.ropes[0].cut, 'a swipe that misses, or a mouse that only hovers, cuts nothing');
    startLevel(1); run(0.5); const sw = ropePoints(S.ropes[0])[8]; ok(swipeCut({ x: sw.x - 20, y: sw.y - 20 }, { x: sw.x + 20, y: sw.y + 20 }) + swipeCut({ x: sw.x - 20, y: sw.y + 20 }, { x: sw.x + 20, y: sw.y - 20 }) === 1, 'a swinging line can be swiped too');

    // ---------- Bubbles, bellows, buds, mushrooms, thorns ----------
    startLevel(3); cutRope(0); cutRope(1); S.snack = { x: 180, y: 440, px: 180, py: 440 }; run(0.3); ok(S.floating && S.snack.y < 440, 'a bubble carries the dumpling up');
    press(' '); ok(!S.floating, 'Space pops it');
    S.floating = true; onPointer('down', S.snack.x, S.snack.y); ok(!S.floating, 'so does a tap');
    startLevel(4); const x0 = S.snack.x; press('ArrowRight'); ok(S.bellows[0].squeeze === 1, 'the right arrow squeezes the bellows'); run(0.3); ok(S.snack.x > x0 + 5, 'and the dumpling is blown along');
    ok(!puff('left'), 'there are no bellows for the other arrow here');
    startLevel(4); onPointer('down', 45, 260); ok(S.bellows[0].squeeze === 1, 'tapping the bellows works too');
    startLevel(6); cutRope(0); S.snack = { x: 280, y: 250, px: 280, py: 250 }; updateGame(STEP); ok(S.ropes.length === 2 && S.buds[0].used, 'a bud throws a new line');
    startLevel(7); S.ropes[0].cut = true; const pad = S.pads[0]; S.snack = { x: pad.x, y: pad.y - 60, px: pad.x, py: pad.y - 60 }; let up = false; for (let i = 0; i < 200; i++) { updateGame(STEP); if (S.snack.y < S.snack.py) up = true; } ok(up, 'a mushroom bounces the dumpling');
    startLevel(5); cutRope(0); cutRope(1); S.snack = { x: 150, y: 480, px: 150, py: 480 }; run(1); ok(game.result && !game.result.won, 'thorns end the try');
    startLevel(0); cutRope(0); S.snack = { x: 10, y: 600, px: 10, py: 600 }; run(3); ok(game.result && !game.result.won, 'falling out of the garden ends the try');
    startLevel(8); const px = S.pet.x; run(0.5); ok(S.pet.x !== px, 'on level 9 Bramble walks about');
    ok(starsFor(0) === 1 && starsFor(1) === 1 && starsFor(2) === 2 && starsFor(3) === 3, 'stars follow the berries');

    // ---------- A robot snips every level to three stars ----------
    // [step number, what to do]: a number cuts that line, a word pops or puffs
    const PLANS = [
      [[12, 0]], [[168, 0]], [[96, 1], [144, 0]], [[24, 0], [96, 1], [108, 'pop']], [[24, 'right'], [60, 0], [84, 'right']],
      [[12, 1], [96, 0]], [[72, 0], [204, 1]], [[156, 0]], [[24, 'left'], [60, 0], [96, 1]],
      [[48, 0], [84, 'right'], [144, 'pop'], [192, 'right'], [240, 1], [360, 2]],
    ];
    const play = (l, shift) => {
      startLevel(l);
      const todo = PLANS[l].slice();
      for (let n = 0; n < 1500 && game.state === 'playing'; n++) {
        while (todo.length && todo[0][0] + shift <= n) { const a = todo.shift()[1]; if (a === 'pop') popBubble(); else if (typeof a === 'number') cutRope(a); else puff(a); }
        updateGame(STEP);
      }
      return game.result && game.result.won ? game.result.stars : 0;
    };
    for (let l = 0; l < 10; l++) {
      const r = [0, -4, 4].map((d) => play(l, d));
      ok(r[0] === 3 && r.every((s) => s > 0), `level ${l + 1} can be won with 3 stars, also a little early or late (${r.join(' ')})`);
    }
    for (let l = 1; l < 10; l++) {
      startLevel(l); LEVELS[l].ropes.forEach((r, i) => cutRope(i)); run(8);
      ok(!(game.result && game.result.stars === 3), `level ${l + 1}: cutting everything at once is not enough`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
