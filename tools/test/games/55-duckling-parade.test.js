// Tests for 55 · Duckling Parade (run with: npm test -- 55-duckling-parade)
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
    ok(JSON.parse(localStorage.getItem('retroverse:' + INFO.id)).version === 1, 'the save has version 1');
    localStorage.setItem(STORAGE_KEY, '{"version":1,"unlocked":"x","levels":{"1":{"stars":99}}}'); loadProgress();
    ok(progress.unlocked === 1 && progress.levels[1].stars === 3, 'odd values in a save are repaired');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); updateGame(STEP); drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');
    game.silent = true;   // no sounds or particles while the robots play
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };


    // ---------- The lane ----------
    const lanes = LEVELS.map(buildLane);
    ok(lanes.every((l, i) => l.lost.length + LEVELS[i].start === goals(LEVELS[i]).total && goals(LEVELS[i]).total <= 45), 'every level has the ducklings its stars ask for');
    ok(JSON.stringify(buildLane(LEVELS[3])) === JSON.stringify(lanes[3]), 'a level is the same lane every time');
    const clearAll = () => { S.things = []; S.lost = []; S.length = 1e9; };
    const still = () => { startLevel(0); clearAll(); };

    // ---------- The crowd ----------
    still(); run(1); ok(S.chicks.length === 3 && S.dist > 90, 'the family sets off');
    keys.right = true; run(0.5); keys.right = false; const turnedAt = S.x; run(0.02);
    ok(chickPos(S.chicks[0]).x < turnedAt - 30, 'ducklings are still where the mother walked before');
    run(2); ok(Math.abs(chickPos(S.chicks[0]).x - turnedAt) < 1, 'and follow her there');
    still(); S.lost = [{ x: W / 2, d: 120, taken: false }]; run(2); ok(S.chicks.length === 4 && S.lost[0].taken, 'a lost duckling joins the line');
    still(); for (let i = 0; i < 9; i++) S.chicks.push(newChick(S.chicks.length)); run(1);
    const width = () => Math.max(...S.chicks.map(c => c.off)) - Math.min(...S.chicks.map(c => c.off)); const length = () => Math.max(...S.chicks.map(c => c.lag));
    const w0 = width(), l0 = length(); keys.fire = true; run(1); ok(S.huddle && width() < 1 && w0 > 30 && length() > l0, 'huddling makes a thin, long line');
    run(6); ok(!S.huddle && S.tired, 'they cannot huddle for ever'); keys.fire = false; run(5); ok(!S.tired && S.breath === BREATH, 'and get their breath back');
    still(); run(1); const d0 = S.dist; keys.down = true; run(1); ok(S.dist === d0, 'Wait stops the parade'); keys.down = false;

    // ---------- Bumps ----------
    const meet = (thing) => { startLevel(0); clearAll(); S.things = [thing]; run(4); return [S.hearts, S.chicks.length]; };
    ok(meet({ kind: 'hedge', d: 200, x: W / 2, gap: 150 }).join() === '3,3', 'the whole crowd fits through a wide gap');
    let r = meet({ kind: 'hedge', d: 200, x: W / 2, gap: 46 }); ok(r[0] === 3 && r[1] === 1, 'a narrow gap clips the ducklings walking at the sides');
    keys.fire = false; startLevel(0); clearAll(); S.things = [{ kind: 'hedge', d: 200, x: W / 2, gap: 58 }]; keys.fire = true; run(3); keys.fire = false; ok(S.chicks.length === 3, 'in single file they all pass');
    r = meet({ kind: 'rock', d: 200, x: W / 2, r: 20 }); ok(r[0] === 2 && r[1] === 0, 'a rock in the way costs a heart and scatters those behind');
    r = meet({ kind: 'drain', d: 200, lo: W / 2 + 10, hi: W - 40 }); ok(r[0] === 3 && r[1] === 2, 'a drain takes only those who walk over it');
    startLevel(0); clearAll(); const bale = { kind: 'bale', d: 200, r: 24, phase: 0, pace: 1 }; ok(Math.abs(baleX(bale, 0) - baleX(bale, 1)) > 100, 'bales roll across');
    startLevel(0); clearAll(); S.hearts = 1; S.things = [{ kind: 'rock', d: 150, x: W / 2, r: 20 }]; run(3); ok(game.result && !game.result.won, 'three bumps and the walk is over');
    still(); while (S.chicks.length < S.goal.need) S.chicks.push(newChick(S.chicks.length)); S.length = 100; run(2); ok(game.result && game.result.won && game.result.stars === 1, 'reaching the pond with just enough ducklings wins 1 star');
    still(); S.chicks = []; S.length = 100; run(2); ok(game.result && !game.result.won, 'arriving alone does not');
    const g = goals(LEVELS[0]); ok(starsFor(g.three, g) === 3 && starsFor(g.two, g) === 2 && starsFor(g.need - 1, g) === 0, 'stars count ducklings');

    // ---------- Touch and mouse ----------
    still(); onPointer('down', 100, 500, 'touch', 7); run(1.5); ok(Math.abs(S.x - 100) < 2, 'a finger steers'); onPointer('up', 100, 500, 'touch', 7); onPointer('move', 400, 500, 'touch', 8); run(0.3); ok(Math.abs(S.x - 100) < 2, 'a second finger elsewhere does not');
    still(); onPointer('move', 380, 500, 'mouse', 1); run(1.5); ok(Math.abs(S.x - 380) < 2, 'the mouse steers by moving');
    still(); const btn = document.querySelector('[data-control="fire"]'); btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); run(0.2); ok(S.huddle, 'the Huddle button works'); btn.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); run(0.1); ok(!S.huddle, 'until it is let go');

    // ---------- Robot: walks to the safe spot of the next thing, huddles for narrow gaps, waits for bales ----------
    function play(l) {
      startLevel(l); let guard = 0, waitNow = false;
      const points = () => [...S.things.map(t => ({ d: t.d + 14, x: t.kind === 'bale' ? null : t.safe })), ...S.lost.filter(p => !p.taken).map(p => ({ d: p.d, x: p.x }))].filter(p => p.x !== null).sort((a, b) => a.d - b.d);
      // Would anyone be hit by a bale if the parade waited `pause` seconds and then walked on?
      const safe = (pause) => {
        const v = S.level.speed;
        for (const t of S.things) {
          if (t.kind !== 'bale' || t.d < S.dist - 420 || t.d > S.dist + 90) continue;
          for (const [lag, x, rad] of [[0, S.x, MAMA_R], ...S.chicks.map(c => [c.lag, chickPos(c).x, CHICK_R])]) {
            const arrive = (t.d - (S.dist - lag)) / v;
            for (let k = -36; k <= 36; k += 4) {
              const at = arrive + k / v;
              if (at < 0) continue;
              const bx = Math.max(LEFT_EDGE, x);
              if (touches(t, bx, t.d + k, rad + 3, S.time + pause + at)) return false;
            }
          }
        }
        return true;
      };
      while (game.state === 'playing' && guard++ < 120 * 400) {
        const next = points().find(p => p.d > S.dist);
        S.pointer = next ? next.x : W / 2;
        keys.fire = S.things.some(t => t.narrow && t.d - S.dist < 55 && S.dist - t.d < 60 + S.chicks.length * 9.5);
        if (guard % 6 === 1) {
          // Never stop while somebody stands in a bale's way
          const inLane = S.things.some(t => t.kind === 'bale' && [S.dist, ...S.chicks.map(c => S.dist - c.lag)].some(d => Math.abs(d - t.d) < 36));
          waitNow = !inLane && !safe(0);
        }
        keys.down = waitNow;
        updateGame(STEP);
      }
      keys.down = keys.fire = false;
      return { stars: game.result ? game.result.stars : 0, n: S.chicks.length, all: S.goal.total, hearts: S.hearts, t: Math.round(S.time) };
    }
    for (let l = 0; l < 10; l++) { const a = play(l); ok(a.stars === 3, `level ${l + 1}: robot brings ${a.n}/${a.all}, ${a.hearts} hearts, ${a.t} s, ${a.stars} stars`); }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
