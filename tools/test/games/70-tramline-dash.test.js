// Tests for 70 · Tramline Dash (run with: npm test -- 70-tramline-dash)
(async function () {
  try {
    // ---------- Screens, saving and pausing ----------
    localStorage.clear(); loadProgress(); random = makeRandom(1); TIMING.ending = 0.05;
    showMenu();
    ok(game.state === 'menu' && $('total-stars').textContent === '0 / 30 ★', 'starts on the menu with 0 / 30 stars');
    ok(LEVELS.length === 10 && new Set(LEVELS.map(l => l.name)).size === 10 && LEVELS.every(l => l.text && starRules(l).length === 3), '10 levels with their own name, text and three star rules');
    ok(LEVELS.every((l, i) => !i || (l.speed > LEVELS[i - 1].speed && l.gap < LEVELS[i - 1].gap && l.length > LEVELS[i - 1].length)), 'each level is faster, tighter and longer');
    clickEl($('levels-btn'));
    ok(document.querySelectorAll('.level-tile').length === 10 && document.querySelectorAll('.level-tile:disabled').length === 9, 'only level 1 is open at first');
    clickEl(document.querySelector('.level-tile'));
    ok(game.state === 'intro' && $('intro-title').textContent === LEVELS[0].name, 'a level tile opens its intro');
    clickEl($('intro-start'));
    ok(game.state === 'playing' && !document.querySelector('.screen.active'), 'Start begins the level');
    press('p'); ok(game.state === 'paused', 'P pauses');
    const frozen = S.dist; await sleep(120); ok(S.dist === frozen, 'nothing moves while paused');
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
    ok(STORAGE_KEY === 'retroverse:tramline-dash', 'saves under retroverse:tramline-dash');
    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); updateGame(STEP); S.dist = S.level.length - 20; drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');
    game.silent = true;

    // ---------- Skating ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const clear = () => { startLevel(2); S.things = []; S.tokens = []; S.gifts = []; };
    const put = (kind, lane, ahead) => { const t = { kind, lane, z: S.dist + ahead, m: 0, len: kind === 't' ? 9 : 0.6, gone: false, tint: 0 }; S.things.push(t); return t; };
    clear(); press('ArrowLeft'); press('ArrowLeft'); ok(S.lane === 0, 'left changes lane and stops at the kerb'); press('d'); press('d'); press('d'); ok(S.lane === 2, 'right works too');
    clear(); press(' '); ok(S.jump > 0, 'Space jumps'); press('ArrowDown'); ok(S.duck > 0 && S.jump === 0, 'down ducks, even in the air');
    for (const [kind, act] of [['l', jump], ['h', duck]]) {
      clear(); put(kind, 1, 3); run(0.6); ok(S.lives === 2, kind + ': running into it costs a heart');
      clear(); put(kind, 1, 3); run(0.1); act(); run(0.6); ok(S.lives === 3, kind + ': the right move gets past');
    }
    clear(); put('t', 1, 3); run(0.1); jump(); run(0.6); ok(S.lives === 2, 'a tram can\'t be jumped');
    clear(); put('t', 0, -2); steer(-1); ok(S.lane === 1 && S.lives === 2, 'skating into the side of a tram bumps you back');
    clear(); put('l', 1, 2); put('l', 1, 5); run(0.8); ok(S.lives === 2, 'after a stumble you get a moment of safety');
    clear(); S.shield = true; put('l', 1, 2); run(0.5); ok(S.lives === 3 && !S.shield, 'the shield takes one bump');
    clear(); S.lives = 1; put('l', 1, 2); run(0.5); ok(game.result && !game.result.won, 'no hearts, no terminus');
    clear(); S.tokens = [{ lane: 1, z: 2, up: false }, { lane: 0, z: 3, up: false }]; run(0.5); ok(S.got === 1, 'tokens are picked up in your own lane');
    clear(); S.magnet = 8; S.tokens = [{ lane: 0, z: 3, up: false }]; run(0.5); ok(S.got === 1, 'the magnet reaches other lanes');
    clear(); S.gifts = [{ lane: 1, z: 2, kind: 's' }]; run(0.5); ok(S.shield, 'gifts are picked up');
    clear(); onPointer('down', 240, 500); onPointer('move', 150, 505); onPointer('up', 140, 505); ok(S.lane === 0, 'a swipe changes lane once');
    onPointer('down', 450, 500); onPointer('up', 450, 500); ok(S.lane === 1, 'a tap on the right goes right'); onPointer('down', 240, 500); onPointer('move', 240, 400); ok(S.jump > 0, 'a swipe up jumps');
    ok(starsFor(3, 9, 9) === 3 && starsFor(2, 9, 9) === 2 && starsFor(1, 0, 9) === 1, 'stars: terminus, no stumble, tokens');

    // ---------- Every street can be run: a robot skates them all ----------
    function robot(l) {
      startLevel(l); let n = 0;
      while (game.state === 'playing' && n++ < 120 * 300) {
        const rows = [...new Set(S.things.filter(t => !t.gone && t.z + t.len / (1 + t.m) > S.dist - 0.4).map(t => t.z))];
        const z = Math.min(...rows);
        const row = S.things.filter(t => t.z === z);
        // Wait until the row before is behind, then head for the lane with tokens and no tram
        const token = S.tokens.find(k => !k.taken && k.z > S.dist - 0.5);
        const free = [S.lane, 1, 0, 2].find(x => !row.some(t => t.lane === x && t.kind === 't'));
        const goal = token && token.z < z + 1 ? token.lane : free;
        if (goal !== undefined && goal !== S.lane) {
          const next = S.lane + Math.sign(goal - S.lane);
          if (!S.things.some(t => t.kind === 't' && !t.gone && t.lane === next && t.z < S.dist + 1 && t.z + t.len / (1 + t.m) > S.dist - 0.6)) steer(Math.sign(goal - S.lane));
        }
        const mine = row.find(t => t.lane === S.lane);
        if (mine && mine.z - S.dist < S.level.speed * 0.22 && mine.z > S.dist) { if (mine.kind === 'l') jump(); if (mine.kind === 'h' && S.duck === 0) duck(); }
        updateGame(STEP);
      }
      return { stars: game.result ? game.result.stars : 0, got: S.got, need: S.need, total: S.total, lives: S.lives };
    }
    for (let l = 0; l < 10; l++) {
      const a = robot(l); ok(a.stars === 3, `level ${l + 1}: robot gets ${a.stars} stars, tokens ${a.got}/${a.total} (need ${a.need}), hearts ${a.lives}`);
    }
    ok(JSON.stringify(buildStreet(LEVELS[4])) === JSON.stringify(buildStreet(LEVELS[4])), 'a level is the same street every time');
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
