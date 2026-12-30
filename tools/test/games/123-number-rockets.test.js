// Tests for 123 · Number Rockets (run with: npm test -- 123-number-rockets)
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
    press('Escape'); ok(game.state === 'paused', 'Esc pauses');
    const frozen = JSON.stringify(hudValues()); await sleep(120);
    ok(JSON.stringify(hudValues()) === frozen, 'nothing moves while paused');
    press('p'); ok(game.state === 'playing', 'P resumes');
    press('Escape'); press('Escape'); ok(game.state === 'levels', 'Esc again goes back to the levels');
    let wasOn = sound.on; press('m'); ok(sound.on === !wasOn, 'M switches the sound'); press('m');
    startLevel(0); wasOn = sound.on; press('m'); ok(sound.on === !wasOn && game.state === 'playing', 'm switches the sound while playing'); press('m');
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange')); ok(game.state === 'paused', 'a hidden tab pauses the game'); delete document.hidden;
    startLevel(0); endLevel({ stars: 2, score: 123 });
    ok(game.state === 'ending' && progress.unlocked === 2 && progress.levels[1].stars === 2, 'winning saves the stars and unlocks level 2');
    for (let i = 0; i < 60 && game.state !== 'result'; i++) await sleep(50);
    ok(game.state === 'result' && document.querySelectorAll('#result-stars .on').length === 2 && !$('next-btn').classList.contains('hidden'), 'the result screen shows 2 stars and Next level');
    startLevel(0); endLevel({ stars: 1, score: 50 });
    ok(progress.levels[1].stars === 2 && progress.levels[1].best === 123, 'a worse result never replaces a better one');
    startLevel(1); endLevel({ stars: 0, score: 5 }); ok(progress.unlocked === 2 && !progress.levels[2], 'losing unlocks nothing');
    const saved = JSON.parse(localStorage.getItem('retroverse:' + INFO.id)); ok(saved.version === 1 && saved.unlocked === 2 && saved.levels['1'].best === 123, 'saved as retroverse:' + INFO.id);
    loadProgress(); ok(progress.unlocked === 2 && progress.levels[1].best === 123, 'progress is loaded again');
    localStorage.setItem(STORAGE_KEY, '{"version":1,"unlocked":"x","levels":{"1":{"stars":99}}}'); loadProgress();
    ok(progress.unlocked === 1 && progress.levels[1].stars === 3, 'odd values in a save are repaired');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); updateGame(STEP); drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');
    game.silent = true;   // no sounds or particles while the robots play
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };

    // ---------- Sums ----------
    const value = (t) => { let m;
      if ((m = t.match(/^Double (\d+)$/))) return 2 * m[1];
      if ((m = t.match(/^Half of (\d+)$/))) return m[1] / 2;
      if ((m = t.match(/^(\d+) \+ \? = (\d+)$/))) return m[2] - m[1];
      m = t.match(/^(\d+) (.) (\d+)$/); const a = +m[1], b = +m[3];
      return m[2] === '+' ? a + b : m[2] === '−' ? a - b : m[2] === '×' ? a * b : m[2] === '÷' ? a / b : NaN; };
    let bad = '';
    for (let l = 0; l < 10; l++) for (let i = 0; i < 400; i++) {
      startLevel(l); const nums = S.rocks.map(r => r.n);
      if (value(S.q.text) !== S.q.answer || !Number.isInteger(S.q.answer) || S.q.answer < 0 || nums.length !== LEVELS[l].lanes || new Set(nums).size !== nums.length || !nums.includes(S.q.answer) || nums.some(n => n < 0 || !Number.isInteger(n))) bad = (l + 1) + ': ' + S.q.text + ' ' + nums;
    }
    ok(!bad, '4000 sums have a right answer and different rocks ' + bad);

    // ---------- Rocket ----------
    const rightLane = () => S.rocks.find(r => r.n === S.q.answer).lane;
    startLevel(0); press('ArrowLeft'); ok(S.lane === 0, 'left arrow steers'); press('ArrowLeft'); ok(S.lane === 0, 'the rocket stays on screen'); press('ArrowRight'); press(' '); ok(S.shot && S.shot.lane === 1, 'Space fires');
    startLevel(0); press(String(rightLane() + 1)); run(1); ok(S.solved === 1 && S.shields === 4 && S.score > 0, 'the right rock solves the sum'); run(1); ok(S.rocks.length === 3 && S.wait <= 0, 'and a new sum arrives');
    startLevel(0); const wrong = S.rocks.find(r => r.n !== S.q.answer), q = S.q; press(String(wrong.lane + 1)); run(1); ok(S.shields === 3 && S.mistakes === 1 && S.q === q && S.rocks.length === 2, 'a wrong rock costs a shield and the sum stays');
    startLevel(0); S.rocks.forEach(r => { r.y = DANGER; }); updateGame(STEP); ok(S.shields === 3 && S.wait > 0 && S.note.startsWith('It was'), 'a missed answer is shown');
    startLevel(0); S.shields = 1; S.rocks.forEach(r => { r.y = DANGER; }); updateGame(STEP); ok(game.result && !game.result.won, 'no shields left ends the mission');
    startLevel(3); onPointer('down', laneX(rightLane()), 100, 'touch'); run(1); ok(S.solved === 1, 'tapping a rock shoots it');
    ok(starsFor(0, 10, 20) === 3 && starsFor(2, 10, 20) === 2 && starsFor(2, 30, 20) === 1, 'stars: sums, mistakes, time');

    // ---------- Robot: a child who thinks for some seconds, then steers and fires ----------
    function play(l, seed, think, slip) {
      random = makeRandom(seed); startLevel(l); const rng = makeRandom(seed + 5); let wait = think, n = 0;
      while (game.state === 'playing' && n++ < 120 * 600) {
        updateGame(STEP);
        if (game.state !== 'playing' || S.wait > 0 || S.shot) { wait = think; continue; }
        if ((wait -= STEP) > 0) continue;
        let goal = rightLane(); if (rng() < slip) goal = S.rocks.find(r => r.n !== S.q.answer)?.lane ?? goal;
        if (S.lane === goal) { press(' '); wait = think; } else { press(goal < S.lane ? 'ArrowLeft' : 'ArrowRight'); wait = 0.15; }
      }
      return { stars: game.result ? game.result.stars : 0, t: Math.round(S.time) };
    }
    for (let l = 0; l < 10; l++) {
      const good = [1, 2, 3].map(s => play(l, s, 2.5, 0));
      const slow = [1, 2, 3].map(s => play(l, s, 7, 0.1));
      ok(good.every(r => r.stars === 3) && slow.every(r => r.stars > 0), `level ${l + 1}: quick pilot ${good.map(r => r.stars).join(' ')} stars in ${good.map(r => r.t).join(' ')}s (par ${LEVELS[l].par}), slow pilot ${slow.map(r => r.stars).join(' ')}`);
    }
    ok(play(9, 1, 40, 0).stars === 0, 'the last level can be lost');
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
