// Tests for 116 · Ribbon Link (run with: npm test -- 116-ribbon-link)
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
    loadProgress(); ok(progress.unlocked === 2 && progress.levels[1].best === 123, 'progress is loaded again');
    ok(JSON.parse(localStorage.getItem('retroverse:ribbon-link')).version === 1, 'the save uses retroverse:ribbon-link, version 1');
    localStorage.setItem(STORAGE_KEY, '{"version":1,"unlocked":"x","levels":{"1":{"stars":99}}}'); loadProgress();
    ok(progress.unlocked === 1 && progress.levels[1].stars === 3, 'odd values in a save are repaired');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); updateGame(STEP); drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');
    game.silent = true;

    // ---------- Level data ----------
    const good = LEVELS.every(l => {
      setupLevel(l);
      const all = S.solution.flat();
      return all.length === l.size * l.size && new Set(all).size === all.length && all.every(c => c >= 0 && c < l.size * l.size)
        && S.solution.every(p => p.length >= 3 && p.every((c, i) => !i || (adjacent(c, p[i - 1]) && !S.seams.has(seamKey(c, p[i - 1])))));
    });
    ok(good, 'every answer covers its cloth exactly once, step by step and never through a seam');

    // ---------- Rules ----------
    startLevel(0);                               // ribbons: 12:UR 13:RUULLLLD 6:DDRRRD 23:LLLUU
    ok(grab(12) && stepTo(7) && stepTo(8) && linked(0), 'a ribbon joins its two buttons');
    ok(!stepTo(9), 'a joined ribbon goes no further');
    drop(); ok(S.moves === 1 && linkedCount() === 1, 'one stroke is counted');
    grab(7); drop(); ok(S.moves === 1, 'carrying on with the same ribbon is free');
    startLevel(0); grab(13); ok(!stepTo(23) && !stepTo(7), 'no diagonal or far jumps');
    ok(!stepTo(12) && !stepTo(8) && S.paths[1].length === 1, 'another pair’s button cannot be crossed');
    stepTo(14); stepTo(13); ok(S.paths[1].length === 1, 'pulling back shortens the ribbon');
    drop(); ok(S.moves === 0 && S.history.length === 0, 'an empty stroke costs nothing');
    grab(12); stepTo(7); stepTo(2); drop();
    grab(13); [14, 9, 4, 3, 2].forEach(stepTo); drop(); ok(S.paths[0].length === 2 && S.paths[1].length === 6, 'drawing over a ribbon snips it');
    press('z'); ok(S.paths[0].length === 3 && S.paths[1].length === 0, 'Z undoes');
    press('c'); ok(filled() === 0, 'C clears the cloth');
    press('z'); ok(filled() === 3, 'a clear can be undone');
    startLevel(6);
    const [a, b] = [...S.seams][0].split('-').map(Number);
    S.active = 0; S.paths[0] = [a];
    ok(!stepTo(b), 'a seam stops the ribbon');
    S.active = -1;
    ok(starsFor(4, 0, 4) === 3 && starsFor(8, 0, 4) === 2 && starsFor(8, 1, 4) === 1, 'stars depend on strokes and hints');

    // ---------- Controls ----------
    startLevel(0); S.cursor = 12; press(' '); press('ArrowUp'); press('ArrowRight');
    ok(linked(0) && S.active === -1 && S.moves === 1, 'keyboard: Space picks up, arrows sew, joining lets go');
    press('h'); ok(S.hints === 1 && linkedCount() === 2, 'H lays one ribbon');
    press('r'); ok(filled() === 0 && S.hints === 0, 'R restarts');
    const box = canvas.getBoundingClientRect();
    const send = (type, x, y) => canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 5, pointerType: 'touch', clientX: box.left + x / W * box.width, clientY: box.top + y / H * box.height }));
    const at = (type, cell) => { const p = cellCentre(cell); send(type, p.x, p.y); };
    at('pointerdown', 12); at('pointermove', 7); at('pointermove', 8); at('pointerup', 8);
    ok(linked(0) && S.moves === 1 && S.active === -1, 'dragging with a finger sews a ribbon');
    send('pointerdown', 120, 630); ok(filled() === 0, 'the Undo button works');
    send('pointerdown', 480, 630); ok(linkedCount() === 1 && S.hints === 1, 'the Hint button works');
    send('pointerdown', 300, 630); ok(filled() === 0, 'the Clear button works');
    at('pointerdown', 12); at('pointermove', 7); pauseGame();
    ok(S.active === -1 && filled() === 0, 'pausing in mid-drag drops the ribbon safely');

    // ---------- Every level can be won with three stars, by dragging ----------
    for (let l = 0; l < LEVELS.length; l++) {
      progress = { unlocked: 10, levels: {}, extraBest: 0 };
      startLevel(l);
      for (const path of S.solution) {
        at('pointerdown', path[0]);
        for (const cell of path.slice(1)) at('pointermove', cell);
        at('pointerup', path[path.length - 1]);
      }
      ok(game.result && game.result.won && game.result.stars === 3, `level ${l + 1} is sewn for 3 stars`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
