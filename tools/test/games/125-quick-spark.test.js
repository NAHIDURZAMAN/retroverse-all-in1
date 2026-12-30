// Tests for 125 · Quick Spark (run with: npm test -- 125-quick-spark)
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
    press('Escape'); ok(game.state === 'paused', 'Esc pauses'); press('p'); ok(game.state === 'playing', 'P resumes'); press('p'); ok(game.state === 'paused', 'P pauses'); press('p');
    clickEl($('pause-btn')); ok(game.state === 'paused', 'the pause button pauses'); press('Escape'); ok(game.state === 'levels', 'Esc again goes back to the levels');
    showMenu(); const wasOn = sound.on; press('m'); ok(sound.on === !wasOn, 'M switches the sound in the menus'); press('m');
    startLevel(0); press('m'); ok(sound.on === !wasOn, 'M switches the sound while playing'); press('m');
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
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
    game.silent = true;
    const tap = (x, y) => onPointer('down', x, y, 'touch');
    const mid = (b) => tap(b.x + b.w / 2, b.y + b.h / 2);

    // ---------- Challenges ----------
    const step = (until) => { for (let i = 0; i < 3000 && !until() && game.state === 'playing'; i++) updateGame(STEP); return until(); };
    const shown = () => step(() => S.phase === 'show');
    const KEYS = { up: 'ArrowUp', right: 'ArrowRight', down: 'ArrowDown', left: 'ArrowLeft', any: ' ' };
    const force = (type, answerWanted) => { S.list.fill(type); do { S.trial = makeTrial(type); } while (answerWanted !== undefined && (S.trial.answer === null) === answerWanted); arm(); shown(); };
    startLevel(0);
    ok(S.phase === 'wait' && S.delay >= 0.9 && S.delay <= 2.2, 'a quiet wait comes first');
    press(' '); ok(S.mistakes === 1 && S.hearts === 2 && S.phase === 'wait', 'pressing early is a mistake');
    shown(); updateGame(0.3); press(' '); ok(S.correct === 1 && Math.abs(S.times[0] - 0.3) < 0.02, 'the answer time is measured');
    press(' '); ok(S.mistakes === 1, 'presses right after an answer are ignored');
    step(() => S.phase === 'wait'); ok(S.index === 1, 'then the next one');
    startLevel(1); shown(); press(' '); ok(S.phase === 'show' && S.mistakes === 0, 'Space does not choose a socket');
    press(KEYS[DIRS.find(d => d !== S.trial.answer)]); ok(S.mistakes === 1, 'a wrong socket is a mistake');
    startLevel(1); shown(); tap(PADS[S.trial.answer].x, PADS[S.trial.answer].y); ok(S.correct === 1, 'tapping the socket answers');
    startLevel(0); shown(); tap(LAMP.x, LAMP.y); ok(S.correct === 1, 'tapping the lamp answers');
    startLevel(1); shown(); press({ up: 'w', right: 'd', down: 's', left: 'a' }[S.trial.answer]); ok(S.correct === 1, 'WASD works too');
    startLevel(2); force('gono', false); step(() => S.phase !== 'show'); ok(S.correct === 1 && S.mistakes === 0, 'waiting out a raindrop is right');
    force('gono', false); press(' '); ok(S.mistakes === 1, 'catching a raindrop is a mistake');
    force('gono', true); step(() => S.phase !== 'show'); ok(S.mistakes === 2, 'missing a spark is a mistake');
    startLevel(6); let good = true;
    for (let i = 0; i < 100; i++) { const t = makeTrial('flip'); const n = DIRS.indexOf(t.dir); good = good && t.answer === DIRS[(n + (t.flipped ? 2 : 0)) % 4]; }
    ok(good, 'hollow arrows are answered the opposite way');
    startLevel(0); shown(); pauseGame(); ok(S.phase === 'wait', 'pausing hides the challenge'); resumeGame(); ok(game.state === 'playing', 'and play goes on');
    startLevel(0); for (let i = 0; i < 3; i++) press(' '); ok(game.result && !game.result.won, 'three mistakes end the level');
    ok(LEVELS.every(l => l.window >= l.par * 1.5 && l.types.every(t => PROMPTS[t])), 'every level leaves time to answer');

    // ---------- Every level can be won ----------
    for (let l = 0; l < 10; l++) {
      startLevel(l);
      const seen = new Set();
      while (game.state === 'playing' && shown()) {
        seen.add(S.trial.type);
        updateGame(0.4);
        drawFrame(1);
        if (S.trial.answer) press(KEYS[S.trial.answer]); else step(() => S.phase !== 'show');
        step(() => S.phase !== 'feedback');
      }
      ok(game.result && game.result.stars === 3 && seen.size === LEVELS[l].types.length, `level ${l + 1} can be won with 3 stars`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
