// Tests for 108 · Three Summits (run with: npm test -- 108-three-summits)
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
    const c = (rank, suit = 0) => suit * 13 + rank - 1;
    ok(follows(c(5), c(6, 1), false) && follows(c(6), c(5, 2), false) && !follows(c(5), c(7), true) && !follows(c(5), c(5, 1), true), 'only one higher or one lower fits');
    ok(follows(c(13), c(1), true) && !follows(c(13), c(1), false), 'king and ace only meet when the level allows it');
    const peaks = shapeOf('peaks');
    ok(peaks.length === 28 && peaks.filter((p, i) => isFree(peaks, peaks.map(() => false), i)).length === 10, 'three peaks: 28 cards, 10 free at the start');
    for (let l = 0; l < 10; l++) {
      const d = makeDeal(LEVELS[l]);
      const all = [...d.tableau, d.first, ...d.stock];
      ok(new Set(all).size === all.length && all.every(n => n >= 0 && n < 52) && d.stock.length === LEVELS[l].stock, `level ${l + 1}: one real deck, ${d.stock.length} cards in the pack`);
      startLevel(l);
      for (const m of S.deal.solution) { if (game.state !== 'playing') break; if (m === 'd') drawCard(); else playCard(m); }
      ok(game.state === 'ending' && game.result.stars === 3, `level ${l + 1} can be cleared with 3 stars (${game.result && game.result.reason})`);
    }
    ok(starsFor(0, LEVELS[0], 0) === 1 && starsFor(3, LEVELS[0], 0) === 2 && starsFor(6, LEVELS[0], 0) === 3 && starsFor(6, LEVELS[0], 1) === 2, 'stars: cards kept in the pack, and hints cost the third star');

    // ---------- Playing ----------
    startLevel(2);
    const bad = freeCards().find(i => !follows(S.deal.tableau[i], S.top, true));
    ok(!playCard(bad) && !S.gone[bad], 'a card that does not fit stays put');
    ok(!playCard(0), 'a covered card cannot be played');
    press('d'); ok(S.used === 1 && S.top === S.deal.stock[0], 'D draws from the pack');
    press('u'); ok(S.used === 0 && S.top === S.deal.first, 'U undoes');
    press(' '); ok(S.used === 1, 'Space plays the chosen card (the pack at first)');
    press('ArrowRight'); ok(typeof S.cursor === 'number' && freeCards().includes(S.cursor), 'arrows choose a free card');
    startLevel(2); const s = slots().stock; onPointer('down', s.x + 5, s.y + 5); ok(S.used === 1, 'clicking the pack draws');
    startLevel(0);
    const move = S.deal.solution[0];
    const box = move === 'd' ? slots().stock : cardBox(move);
    onPointer('down', box.x + box.w / 2, box.y + 6); ok(S.history.length === 1, 'tapping a card plays it');
    startLevel(2); const u = slots().buttons[0]; drawCard(); onPointer('down', u.x + 9, u.y + 9); ok(S.used === 0, 'the Undo button works');
    startLevel(2); press('h'); ok(S.hint !== null && S.hints === 1, 'H shows a hint');
    startLevel(2);
    for (let i = 0; i < 80 && game.state === 'playing'; i++) { showHint(); activate(S.hint); }
    ok(game.state === 'ending' && game.result.won, 'following the hints clears the mountain');
    startLevel(9); S.undos = 1; drawCard(); undo(); drawCard(); ok(!undo(), 'undos run out');
    startLevel(9);
    S.deal.tableau.fill(S.deal.stock[S.deal.stock.length - 1]);   // nothing will follow the last card
    while (game.state === 'playing' && packLeft()) drawCard();
    ok(S.stuck && slots().buttons.some(x => x.id === 'giveup'), 'an empty pack with no move is noticed');
    press('g');
    ok(game.state === 'ending' && !game.result.won, 'giving up loses the level');
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
