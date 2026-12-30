// Tests for 76 · Carnival Gallery (run with: npm test -- 76-carnival-gallery)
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

    // ---------- Popgun and targets ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const quiet = (l) => { startLevel(l); S.next = 1e9; };
    const raise = (kind) => { const t = spawnTarget(kind); t.rise = 1; return t; };
    quiet(0); let t = raise('disc'); ok(shoot(t.x, t.y) && S.score === 20 && S.corks === 5 && t.down, 'a bullseye scores and uses a cork');
    run(0.4); ok(!S.targets.length, 'a hit target drops away');
    t = raise('disc'); shoot(t.x + 30, t.y); ok(S.score === 32, 'the rim scores less, plus a streak bonus');
    run(0.4); shoot(5, 100); ok(S.streak === 0 && S.marks.length === 1 && accuracy() === 67, 'a miss leaves a mark and ends the streak');
    run(0.4); t = raise('owl'); shoot(t.x, t.y); ok(S.owls === 1 && S.score === 2, 'an owl costs points');
    quiet(4); t = raise('helm'); shoot(t.x, t.y); ok(!t.down && t.hp === 1, 'a helmet takes the first cork'); run(0.2); shoot(t.x, t.y); ok(t.down, 'and falls to the second');
    quiet(6); t = raise('clock'); const left = S.left; shoot(t.x, t.y); ok(S.left === left + 5, 'a clock gives five seconds');
    quiet(0); for (let i = 0; i < 6; i++) { shoot(5, 100); run(0.2); } ok(S.corks === 0 && S.reload > 0 && !shoot(5, 100), 'six corks, then it reloads by itself'); run(1); ok(S.corks === 6, 'reloading refills');
    quiet(0); shoot(5, 100); press('r'); ok(S.reload > 0 && game.state === 'playing' && S.shots === 1, 'R reloads and does not restart');
    quiet(0); t = raise('disc'); S.aim = { x: t.x, y: t.y }; press(' '); ok(S.hits === 1, 'Space shoots at the crosshair'); releaseControls();
    quiet(0); keys.left = true; run(0.2); releaseControls(); ok(S.aim.x < W / 2, 'arrow keys move the crosshair');
    quiet(0); t = raise('disc'); onPointer('down', t.x, t.y, 'touch'); ok(S.hits === 1, 'a tap shoots');
    quiet(0); shoot(5, 100); onPointer('down', 5, 100, 'mouse', { button: 2 }); ok(S.reload > 0 && S.shots === 1, 'right-click reloads');
    ok(starsFor(100, LEVELS[0], 90, 0) === 0 && starsFor(500, LEVELS[0], 90, 0) === 3 && starsFor(500, LEVELS[0], 20, 1) === 1, 'stars: score, aim, owls');
    quiet(0); S.score = 999; run(40); ok(game.result && game.result.won, 'the clock ends the round');

    // ---------- Robot: sees a target after a short delay, shoots at most 3 times a second ----------
    function play(l, seed, see, rate) {
      random = makeRandom(seed); startLevel(l); let wait = 0, n = 0;
      while (game.state === 'playing' && n++ < 120 * 200) {
        wait -= STEP;
        if (wait <= 0 && !S.reload) {
          const list = S.targets.filter(a => !a.down && a.rise > 0.9 && a.age > see && a.kind !== 'owl').sort((a, b) => (a.life - a.age) - (b.life - b.age));
          if (list.length && shoot(list[0].x, list[0].y)) wait = rate;
          else if (!list.length && S.corks < 3) reload();
        }
        updateGame(STEP);
      }
      return { stars: game.result ? game.result.stars : 0, score: S.score };
    }
    for (let l = 0; l < 10; l++) { const r = [1, 2, 3, 4, 5].map(s => play(l, s, 0.4, 0.35)); ok(r.every(a => a.stars === 3), `level ${l + 1}: robot stars ${r.map(a => a.stars).join(' ')}, scores ${r.map(a => a.score).join(' ')} (goal ${LEVELS[l].goal})`); }
    ok(!play(9, 1, 1.2, 1.5).stars, 'a sleepy player does not pass the finale');
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
