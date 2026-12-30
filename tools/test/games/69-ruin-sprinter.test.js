// Tests for 69 · Ruin Sprinter (run with: npm test -- 69-ruin-sprinter)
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

    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const only = (...things) => { startLevel(0); S.things = things.map((t) => ({ size: 0.6, lane: 0, up: 0.55, ...t })); S.next = 1e9; };
    // ---------- Moving ----------
    only(); press('ArrowLeft'); run(0.4); ok(S.lane === -1 && S.x === -1, 'left changes lane');
    press('ArrowLeft'); press('ArrowRight'); run(0.4); ok(S.lane === 0, 'there are only three lanes');
    press('ArrowUp'); run(0.3); ok(height() > 1.2, 'up jumps'); run(0.6); ok(height() === 0, 'and lands');
    press('ArrowDown'); run(0.05); ok(S.slide > 0, 'down slides'); press(' '); run(0.05); ok(S.jump > 0 && S.slide === 0, 'a jump ends a slide');
    onPointer('down', 200, 400); onPointer('move', 260, 402); run(0.4); onPointer('up', 260, 402); ok(S.lane === 1, 'a swipe moves');

    // ---------- Things on the road ----------
    only({ kind: 'low', at: 8 }); run(1.5); ok(S.hits === 1 && game.state === 'playing', 'a stone makes you stumble');
    only({ kind: 'low', at: 8 }); run(0.45); press('ArrowUp'); run(1); ok(S.hits === 0, 'jumping clears it');
    only({ kind: 'arch', at: 8 }); run(0.5); press('ArrowDown'); run(1); ok(S.hits === 0, 'sliding passes an arch');
    only({ kind: 'pillar', at: 8 }); run(1.5); ok(S.hits === 1, 'a pillar is in the way');
    only({ kind: 'pillar', at: 8 }); press('ArrowLeft'); run(1.5); ok(S.hits === 0, 'another lane goes round it');
    only({ kind: 'low', at: 8 }, { kind: 'low', at: 14 }, { kind: 'low', at: 20 }); run(3); ok(game.result && !game.result.won, 'three stumbles and the crows win');
    only({ kind: 'gap', at: 8, size: 3 }); run(1.5); ok(game.result && !game.result.won, 'a hole ends the run');
    only({ kind: 'gap', at: 8, size: 3 }); run(0.5); press('ArrowUp'); run(1); ok(game.state === 'playing', 'a jump crosses the hole');
    only({ kind: 'turn', at: 14, dir: -1 }); run(2); ok(game.result && !game.result.won, 'missing a corner ends the run');
    only({ kind: 'turn', at: 14, dir: -1 }); press('ArrowLeft'); ok(S.lane === -1 && !S.turn, 'far from the corner, left is a lane change'); run(0.7); press('ArrowLeft'); ok(S.turn === -1, 'near it, left turns'); run(1); ok(game.state === 'playing' && S.lane === 0, 'and the run goes on');
    only({ kind: 'coin', at: 6 }, { kind: 'coin', at: 9, lane: 1 }); run(1.2); ok(S.coins === 1, 'coins in your lane are collected');
    const road = () => { random = Math.random; startLevel(6); extendRoad(9999); return JSON.stringify(S.things); };
    ok(road() === road(), 'a level is the same road every time');
    startLevel(9); extendRoad(9999); ok(S.things.every((t) => t.at < LEVELS[9].length) && S.things.filter((t) => t.kind === 'turn').length >= 4, 'the road ends before the gate and has corners');

    // ---------- Robot: reads the road a moment ahead ----------
    function robot() {
      const v = speedAt(S.dist);
      const corner = turnReady();
      if (corner && S.turn !== corner.dir) act(corner.dir < 0 ? 'left' : 'right');
      if (!corner) {
        const pillars = S.things.filter((o) => o.kind === 'pillar' && !o.done && o.at - S.dist < v * 0.8);
        const coin = S.things.find((o) => o.kind === 'coin' && !o.done && o.at > S.dist);
        let goal = coin && coin.at - S.dist < v * 0.8 ? coin.lane : S.lane;
        const blocked = (l) => pillars.some((p) => p.at === pillars[0].at && p.lane === l);
        if (pillars.length && blocked(goal)) goal = [-1, 0, 1].find((l) => !blocked(l));
        if (goal !== S.lane) act(goal < S.lane ? 'left' : 'right');
      }
      const first = S.things.find((o) => !o.done && ['low', 'arch', 'gap'].includes(o.kind) && o.at > S.dist - 0.3);
      if (!first) return;
      const d = first.at - S.dist;
      if (first.kind === 'low' && d < v * 0.28 && S.jump === 0) act('up');
      if (first.kind === 'gap' && d < v * 0.2 && S.jump === 0) act('up');
      if (first.kind === 'arch' && d < v * 0.25 && S.slide === 0) act('down');
    }
    for (let l = 0; l < 10; l++) {
      startLevel(l); let n = 0;
      while (game.state === 'playing' && n++ < 120 * 120) { robot(); updateGame(STEP); }
      const r = game.result || { stars: 0 };
      ok(r.stars === 3, `level ${l + 1}: robot stars ${r.stars}, coins ${S.coins}/${S.coinsTotal}, ${S.time.toFixed(0)} s`);
    }
    random = makeRandom(3); startExtra(); let m = 0;
    while (game.state === 'playing' && m++ < 120 * 90) { robot(); updateGame(STEP); }
    ok(game.state === 'playing' && S.dist > 1200, 'the endless run goes on (' + Math.floor(S.dist) + ' m)');
    S.hits = 2; stumble(); ok(game.result && progress.extraBest === game.result.score && progress.extraBest > 1000, 'and keeps the best score');
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
