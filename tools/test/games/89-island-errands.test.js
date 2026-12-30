// Tests for 89 · Island Errands (run with: npm test -- 89-island-errands)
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
    const frozen = S.time; await sleep(120);
    ok(S.time === frozen, 'nothing moves while paused');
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
    const saved = JSON.parse(localStorage.getItem('retroverse:' + INFO.id)); ok(saved.version === 1 && saved.unlocked === 2 && saved.levels['1'].stars === 2, 'the save has the shared format');
    loadProgress(); ok(progress.unlocked === 2 && progress.levels[1].best === 123, 'progress is loaded again');
    localStorage.setItem(STORAGE_KEY, '{"version":1,"unlocked":"x","levels":{"1":{"stars":99}}}'); loadProgress();
    ok(progress.unlocked === 1 && progress.levels[1].stars === 3, 'odd values in a save are repaired');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); updateGame(STEP); drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');
    game.silent = true;   // no sounds or particles while the robots play
    const run = (s) => { for (let i = 0; i < Math.round(s * 120) && game.state === 'playing'; i++) updateGame(STEP); };
    const free = () => { for (const k in keys) keys[k] = false; };
    // ---------- The island ----------
    startLevel(0);
    const onLand = (s) => goes('walk', tileAt(s.x, s.y));
    ok(Object.values(P).every(s => onLand(middle(s))), 'every named place is on open ground');
    ok(LEVELS.every(l => l.shells.length === 3 && l.shells.every(s => onLand(middle(s))) && l.tasks.every(t => t.steps.every(st => (st.spots || []).every(s => onLand(middle(s)))))), 'every shell and thing to gather can be stood on');
    ok(BOATS.every(b => tileAt(middle(b).x, middle(b).y) === SEA), 'the boats float');

    // ---------- Walking, pedalling, rowing ----------
    startLevel(0); const y0 = S.me.y; keys.down = true; run(0.5); free(); ok(S.me.y > y0 + 50, 'arrow keys walk');
    startLevel(0); S.me.x = BIKES[0][0] * TILE + 20; S.me.y = BIKES[0][1] * TILE + 20; press(' '); ok(S.me.mode === 'bike', 'Space gets on a bicycle'); press('e'); ok(S.me.mode === 'walk', 'and E gets off');
    startLevel(5); Object.assign(S.me, middle(P.eastDock)); S.me.x = 38 * TILE + 20; action(); ok(S.me.mode === 'boat', 'the boat can be boarded from the dock');
    keys.right = true; run(1); free(); ok(S.me.x > 40 * TILE, 'and rows out to sea'); ok(action() === false && S.me.mode === 'boat', 'you cannot get out in open water');
    keys.left = true; run(3); free(); ok(tileAt(S.me.x, S.me.y) === SEA, 'a boat cannot go on land');
    ok(action() && S.me.mode === 'walk' && goes('walk', tileAt(S.me.x, S.me.y)), 'beside land you step ashore');
    startLevel(0); const sx = P.square[0] * TILE + 20 - S.cam.x, sy = P.square[1] * TILE + 20 - S.cam.y; onPointer('down', sx + 100, sy); onPointer('up', sx + 100, sy); run(1.5); ok(S.me.x > P.square[0] * TILE + 100, 'a tap walks there');
    startLevel(0); onPointer('down', sx - 100, sy); run(1); ok(S.me.x < P.square[0] * TILE, 'holding leads the way'); onPointer('up', 0, 0); ok(S.mouse === null, 'and lifting stops');

    // ---------- Errands, friends, animals ----------
    startLevel(0); Object.assign(S.me, middle(P.bakery)); updateGame(STEP); ok(S.items[0] === 'bread' && S.tasks[0].at === 1, 'the baker hands over a loaf');
    Object.assign(S.me, middle(P.post)); updateGame(STEP); ok(game.result && game.result.won && S.items.length === 0, 'delivering it finishes the day');
    startLevel(3); Object.assign(S.me, middle(P.wood)); updateGame(STEP); ok(S.followers.length === 1, 'the cat starts to follow');
    Object.assign(S.me, middle(P.school)); updateGame(STEP); ok(S.followers[0].lost && S.tasks[0].at === 1, 'it is left behind if you race off');
    startLevel(4); const k = S.crabs[0]; Object.assign(S.me, { x: k.x, y: k.y }); updateGame(STEP); ok(S.me.stun > 0, 'a crab pinches');
    startLevel(0); S.time = sunset(LEVELS[0]); updateGame(STEP); ok(game.result && !game.result.won, 'the day ends at sunset');
    ok(starsFor(true, 10, 20) === 3 && starsFor(false, 10, 20) === 2 && starsFor(false, 30, 20) === 1, 'stars: errands, shells, time');

    // ---------- A robot islander plays every day, on foot and by boat ----------
    const dist = (a) => Math.hypot(a.x - S.me.x, a.y - S.me.y);
    for (let l = 0; l < 10; l++) {
      startLevel(l);
      let goal = null, since = 0, stuck = '';
      while (game.state === 'playing') {
        since += STEP;
        if (since > 0.6 && !S.path.length && !S.legs.length) goal = null;
        const shells = S.shells.filter(s => !s.found);
        const jobs = targets();
        const lost = S.followers.find(f => f.lost);
        if (!goal || since > 8 || (lost && goal.kind !== 'lost')) {
          let list = shells.length ? shells : jobs;                // shells first: the last errand ends the day
          if (lost) list = [{ x: lost.x, y: lost.y, kind: 'lost' }];
          list.sort((a, b) => dist(a) - dist(b));
          goal = list[0]; since = 0;
          if (!travel(goal)) { stuck = `no way to ${Math.floor(goal.x / TILE)},${Math.floor(goal.y / TILE)}`; break; }
        }
        updateGame(STEP);
        if (goal && dist(goal) < 20) goal = null;
      }
      ok(game.result && game.result.won && game.result.stars === 3, `level ${l + 1} can be finished with three stars (${stuck} ${S.time.toFixed(1)} s, par ${LEVELS[l].par}, errands ${S.done}/${S.tasks.length}, shells ${S.shells.filter(s => s.found).length}/3, at ${Math.floor(S.me.x / TILE)},${Math.floor(S.me.y / TILE)} ${S.me.mode})`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
