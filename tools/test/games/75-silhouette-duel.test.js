// Tests for 75 · Silhouette Duel (run with: npm test -- 75-silhouette-duel)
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
    const frozen = JSON.stringify([S.t, S.phase, S.time]); await sleep(120);
    ok(JSON.stringify([S.t, S.phase, S.time]) === frozen, 'nothing moves while paused');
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
    const until = (cond) => { for (let i = 0; i < 3000 && !cond() && game.state === 'playing'; i++) updateGame(STEP); };
    /** Waits for the next blow of the wanted letter and stops `early` seconds before it lands. */
    const blow = (letter, early) => { startLevel(0); S.queue = [letter]; S.level = { ...S.level, phrases: [letter] }; until(() => S.phase === 'wind'); if (early !== undefined) run(S.blow.wind - early); };

    ok(LEVELS.every((l, i) => !i || (l.good <= LEVELS[i - 1].good && l.perfect <= LEVELS[i - 1].perfect)), 'the parry windows get narrower');
    ok(LEVELS.every((l) => l.wind * 0.72 > 0.45 && l.phrases.join('').match(/^[hlxqwHLfg]+$/)), 'every blow can be seen coming (at least 0.45 s)');
    startLevel(0); act('high'); ok(S.phase === 'ready' && !S.anim, 'nothing happens before the duel starts');
    blow('h', 0.05); act('high'); run(0.2); ok(S.hearts === 3 && S.perfects === 1 && S.poise === 1, 'a parry at the last moment is perfect and takes 2 balance');
    blow('h', 0.25); act('high'); run(0.4); ok(S.hearts === 3 && S.perfects === 0 && S.poise === 2, 'an earlier parry still holds but takes 1');
    blow('h', 0.9); act('high'); run(1); ok(S.hearts === 2, 'much too early fails');
    blow('h', 0.05); act('low'); run(0.2); ok(S.hearts === 2, 'the wrong height fails');
    blow('l', 0.05); act('low'); run(0.2); ok(S.hearts === 3, 'low blows are parried low');
    blow('h'); run(2); ok(S.hearts === 2, 'doing nothing costs a heart');
    blow('x', 0.05); act('high'); run(0.2); ok(S.hearts === 2, 'a heavy blow cannot be parried');
    blow('x', 0.05); act('dodge'); run(0.2); ok(S.hearts === 3 && S.poise === 1, 'stepping back from it unbalances the rival');
    blow('h', 0.05); S.poise = 2; act('dodge'); run(0.2); ok(S.hearts === 3 && S.poise === 3, 'stepping back from a light blow is safe but lets the rival recover');
    blow('h', 0.6); act('high'); run(0.15); act('high'); ok(S.lock > 0, 'mashing locks the guard');
    blow('f'); ok(shownKind(S.blow, 0) === 'high' && shownKind(S.blow, S.blow.wind * 0.8) === 'low', 'a feint shows high and comes low');
    ok(S.blow.wind * 0.45 > S.level.good, 'and the truth shows before the parry window');
    blow('h', 0.5); act('strike'); ok(S.marks === 2 && S.lock > 0, 'striking a ready rival does nothing but leave you open');
    blow('h', 0.05); S.poise = 2; act('high'); run(0.1); ok(S.phase === 'opening', 'no balance left: an opening');
    act('strike'); ok(S.marks === 1 && S.poise === 3, 'a strike in the opening takes a mark');
    blow('h', 0.05); S.poise = 2; act('high'); run(2); ok(S.marks === 2 && S.poise === 2 && S.phase !== 'opening', 'a missed opening passes');
    blow('h', 0.05); S.poise = 2; S.marks = 1; act('high'); run(0.1); act('strike'); run(2.2); ok(game.result && game.result.won && game.result.stars === 2, 'the last mark wins the duel');
    ok(starsFor(3, 9, 2) === 3 && starsFor(1, 9, 2) === 2 && starsFor(1, 0, 2) === 1, 'stars: win, hearts, perfect parries');
    blow('h'); S.hearts = 1; run(4); ok(game.result && !game.result.won, 'no hearts left loses');

    // ---------- Keys, buttons and taps ----------
    for (const [k, a] of [['ArrowUp', 'high'], ['s', 'low'], ['ArrowLeft', 'dodge'], [' ', 'strike']]) { blow('h', 0.6); press(k); ok(S.anim === a, `key "${k}" is ${a}`); }
    for (const a of ['high', 'low', 'dodge', 'strike']) { blow('h', 0.6); document.querySelector(`[data-control="${a}"]`).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); ok(S.anim === a, a + ' button'); }
    ok(zoneAt(50, 200) === 'dodge' && zoneAt(300, 100) === 'high' && zoneAt(300, 350) === 'low' && zoneAt(600, 100) === 'strike', 'tap zones of the picture');
    blow('h', 0.6); const box = canvas.getBoundingClientRect(); canvas.dispatchEvent(new PointerEvent('pointerdown', { clientX: box.left + box.width / 2, clientY: box.top + box.height * 0.9, bubbles: true })); ok(S.anim === 'low', 'a tap low on the picture parries low');

    // ---------- Robots ----------
    // It answers each blow `aim` seconds before it lands, wrong by up to `spread` either way
    function play(l, seed, aim, spread) {
      random = makeRandom(seed); const human = makeRandom(seed + 99); startLevel(l); let n = 0, seen = null, when = 0;
      while (game.state === 'playing' && n++ < 120 * 400) {
        const b = S.blow;
        if (S.phase === 'wind' && b !== seen && b.wind - S.t <= (when = seen === b ? when : aim + (human() * 2 - 1) * spread)) { seen = b; act(b.kind === 'heavy' ? 'dodge' : b.kind); }
        if (S.phase === 'opening' && S.t < DUEL.opening - 0.3) act('strike');
        updateGame(STEP);
      }
      return game.result ? game.result.stars : 0;
    }
    const seeds = [1, 2, 3, 4, 5];
    for (let l = 0; l < 10; l++) {
      const sharp = seeds.map((s) => play(l, s, 0.06, 0.02)), human = seeds.map((s) => play(l, s, 0.13, 0.09));
      ok(sharp.every((x) => x === 3) && (l > 4 || human.filter((x) => x > 0).length >= 4), `level ${l + 1}: sharp robot ${sharp.join(' ')} · shaky robot (±0.09 s) ${human.join(' ')}`);
    }
    // Pressing everything all the time must not work
    let lucky = 0;
    for (let l = 0; l < 10; l++) { random = makeRandom(5); startLevel(l); let n = 0; while (game.state === 'playing' && n++ < 120 * 200) { if (n % 12 === 0) { act('high'); act('low'); act('strike'); } updateGame(STEP); } lucky += game.result && game.result.won ? 1 : 0; }
    ok(lucky === 0, 'button mashing never wins (' + lucky + ')');
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
