// Tests for 146 · Balloon Fiesta (run with: npm test -- 146-balloon-fiesta)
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

    // ---------- Throwing ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    startLevel(0); ok(S.darts === LEVELS[0].darts && S.balloons.length === 12, 'level 1 starts with a full quiver');
    press(' '); ok(S.dart && S.darts === LEVELS[0].darts - 1, 'Space throws one dart'); press(' '); ok(S.used === 1, 'only one dart flies at a time'); run(6); ok(!S.dart, 'the dart lands');
    startLevel(0); keys.right = true; keys.up = true; run(0.5); releaseControls(); ok(S.angle > 10 && S.power > 0.8, 'arrow keys set angle and power');
    startLevel(0); onPointer('down', 120, 400, 'touch'); onPointer('move', 100, 380, 'touch'); ok(S.angle < -20 && !S.dart, 'a finger aims'); onPointer('up', 100, 380, 'touch'); ok(!!S.dart, 'letting go throws');
    startLevel(0); onPointer('up', 100, 380, 'mouse'); ok(!S.dart, 'a release without a press does nothing');
    startLevel(0); onPointer('down', 240, 690, 'touch'); onPointer('up', 240, 690, 'touch'); ok(!S.dart, 'letting go below the thrower cancels');

    // ---------- Balloons ----------
    const only = (list) => { startLevel(0); S.balloons = list.map((b, i) => ({ id: i, bx: b.x, sway: 0, color: 0, hp: b.kind === 't' ? 2 : 1, kind: 'n', ...b })); };
    const straight = () => { S.angle = 0; S.power = 1; throwDart(); run(4); };
    only([{ x: 240, y: 500 }, { x: 240, y: 400 }, { x: 240, y: 300 }, { x: 40, y: 100 }]); straight(); ok(S.balloons.length === 1 && S.score === 50 + 100 + 150, 'one dart pierces several balloons and each is worth more');
    only([{ x: 240, y: 400, kind: 't' }, { x: 40, y: 100 }]); straight(); ok(S.balloons.length === 2 && S.balloons[0].hp === 1, 'a thick skin needs two hits'); straight(); ok(S.balloons.length === 1, 'the second hit pops it');
    only([{ x: 240, y: 400, kind: 'f' }, { x: 300, y: 400, kind: 'f' }, { x: 360, y: 400 }, { x: 40, y: 100 }]); straight(); ok(S.balloons.length === 1, 'fireworks chain');
    only([{ x: 240, y: 400, kind: 'g' }, { x: 40, y: 100 }]); const had = S.darts; straight(); ok(S.darts === had, 'a gift balloon gives the dart back');
    only([{ x: 240, y: 200 }]); S.walls = [{ x: 200, y: 400, w: 80, h: 16, kind: 'wood' }]; straight(); ok(S.balloons.length === 1, 'wood stops a dart');
    only([{ x: 240, y: 500 }, { x: 240, y: 100 }]); S.walls = [{ x: 200, y: 300, w: 80, h: 16, kind: 'spring' }]; S.angle = 0; S.power = 1; throwDart(); let turned = false; for (let i = 0; i < 90; i++) { updateGame(STEP); if (S.dart && S.dart.vy > 0 && S.dart.y < 420) turned = true; } ok(turned && S.balloons.length === 1, 'a drum bounces the dart');
    only([{ x: 240, y: 400 }]); straight(); ok(game.result && game.result.won && game.result.stars === 3, 'popping everything wins with 3 stars');
    only([{ x: 40, y: 100 }]); S.darts = 1; straight(); ok(game.result && !game.result.won, 'no darts left loses');
    ok(starsFor(4, 4) === 3 && starsFor(6, 4) === 2 && starsFor(7, 4) === 1, 'stars count the darts');
    startLevel(6); const x0 = S.balloons[0].x; run(0.5); ok(S.balloons[0].x !== x0, 'ribbon balloons drift');
    ok(LEVELS.every((l, i) => { startLevel(i); return S.balloons.every(b => b.x - Math.abs(b.sway) > 10 && b.x + Math.abs(b.sway) < W - 10 && b.y > 40 && b.y < 500); }), 'every balloon stays on the screen');

    // ---------- Robot: tries many throws on a copy of the field and takes the best ----------
    const copy = (s) => ({ ...s, level: s.level, walls: s.walls, balloons: s.balloons.map(b => ({ ...b })), dart: null });
    function robot(l) {
      startLevel(l); let throws = 0;
      while (game.state === 'playing' && throws++ < 30) {
        const real = S; let best = null;
        for (let angle = -74; angle <= 74; angle += 2) for (let p = 0; p <= 20; p++) {
          S = copy(real); S.angle = angle; S.power = p / 20; throwDart();
          for (let i = 0; i < 720 && S.dart; i++) stepWorld(STEP);
          // Hits count; thick and lonely balloons count more, so that they are not left to the end
          const left = new Map(S.balloons.map(b => [b.id, b]));
          let value = 0;
          for (const b of real.balloons) {
            const after = left.get(b.id), got = b.hp - (after ? after.hp : 0);
            if (got) value += got * (10 + (b.y < 130 ? 4 : 0) - Math.min(4, real.balloons.filter(o => Math.abs(o.x - b.x) + Math.abs(o.y - b.y) < 70).length)) + (b.kind === 'g' && !after ? 12 : 0);
          }
          if (!best || value > best.value) best = { angle, power: p / 20, value };
        }
        S = real; S.angle = best.angle; S.power = best.power; throwDart();
        for (let i = 0; i < 720 && S.dart && game.state === 'playing'; i++) updateGame(STEP);
        if (game.state === 'playing') updateGame(STEP);
      }
      return { stars: game.result ? game.result.stars : 0, used: S.used, left: S.balloons.length };
    }
    for (let l = 0; l < 10; l++) { const r = robot(l); ok(r.stars === 3, `level ${l + 1}: robot ${r.stars} stars, ${r.used} darts (par ${LEVELS[l].par}), ${r.left} left`); await sleep(0); }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
