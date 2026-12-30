// Tests for 92 · Frontier Banners (run with: npm test -- 92-frontier-banners)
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
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    ok(STORAGE_KEY === 'retroverse:' + INFO.id && saved.version === 1 && saved.levels[1].stars === 2, 'the save has the usual format');
    localStorage.setItem(STORAGE_KEY, '{"version":1,"unlocked":"x","levels":{"1":{"stars":99}}}'); loadProgress();
    ok(progress.unlocked === 1 && progress.levels[1].stars === 3, 'odd values in a save are repaired');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); updateGame(STEP); drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');
    game.silent = true;   // no sounds or particles while the robots play
    // ---------- The valley ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    startLevel(0);
    ok(units(0).length === 4 && keepOf(0) && keepOf(1) && units(0).every(u => u.order && u.order.type === 'gather'), 'two keeps, and your hands start gathering by themselves');
    const g0 = S.bank[0][0], w0 = S.bank[0][1]; run(20);
    ok(S.bank[0][0] > g0 && S.bank[0][1] > w0, 'gold and timber arrive at the keep');

    // ---------- Building and training ----------
    startLevel(0); ok(!train(0, 'spear'), 'no soldiers without a Yard');
    ok(!canPlace('yard', 240, 100) && !canPlace('yard', 240, 505) && canPlace('yard', 150, 420), 'you can only build on open ground on your side');
    ok(build('yard', 150, 420) && S.bank[0][1] === 30, 'a Yard costs timber');
    run(20); ok(builds(0, 'yard')[0].done === 1, 'a hand raises it');
    S.bank[0] = [500, 500]; ok(train(0, 'spear'), 'the Yard trains spearmen'); run(8); ok(units(0).some(u => u.kind === 'spear'), 'the spearman steps out');
    ok(!train(0, 'archer') && !build('tower', 300, 420), 'level 1 keeps archers and towers for later');
    startLevel(9); S.bank[0] = [999, 999]; for (let i = 0; i < 9; i++) train(0, 'hand');
    ok(popOf(0) <= popCap(0), 'no more folk than there is room for'); const cap = popCap(0); addBuild(0, 'tent', 120, 530); ok(popCap(0) === cap + 6, 'Tents make room for 6 more');

    // ---------- Fighting ----------
    const duel = (a, b, gap) => { startLevel(0); S.units = []; S.builds = S.builds.filter(x => x.kind === 'keep'); S.think = 1e9; const x = addUnit(0, a, 100, 300), y = addUnit(1, b, 100 + (gap || 12), 300); run(30); return x.hp > 0 ? 0 : y.hp > 0 ? 1 : -1; };
    ok(duel('spear', 'rider') === 0, 'spearmen stop riders'); ok(duel('rider', 'archer') === 0, 'riders run down archers'); ok(duel('archer', 'spear', 90) === 0, 'archers are deadly against spearmen');

    // ---------- Keyboard, mouse and touch ----------
    startLevel(9); press('1'); ok(keepOf(0).queue.length === 1, 'key 1 trains a hand'); press('e'); ok(chosen().length === 5, 'E chooses all hands');
    press('x'); press('6'); ok(S.placing === 'yard', 'key 6 picks up the Yard plan'); S.cur = { x: 150, y: 420 }; press(' '); ok(builds(0, 'yard').length === 1 && !S.placing, 'Space puts it down');
    const b = BUTTONS.find(o => o.id === 'hand'); startLevel(0); onPointer('down', b.x + 5, b.y + 5, 'touch'); onPointer('up', b.x + 5, b.y + 5, 'touch'); ok(keepOf(0).queue.length === 1, 'the buttons under the map work by tapping');
    startLevel(0); const h = units(0)[0]; onPointer('down', h.x, h.y, 'mouse'); onPointer('up', h.x, h.y, 'mouse'); ok(h.sel && chosen().length === 1, 'a tap chooses a unit');
    onPointer('down', 100, 300, 'mouse'); onPointer('up', 100, 300, 'mouse'); ok(h.order.type === 'move', 'and a second tap sends it there');
    onPointer('down', 100, 420, 'mouse'); onPointer('move', 400, 500, 'mouse'); onPointer('up', 400, 500, 'mouse'); ok(chosen().length === 4, 'dragging a box chooses many');
    const before = S.cur.x; keys.left = true; run(0.2); keys.left = false; ok(S.cur.x < before && S.showCur, 'arrows move the cursor');

    // ---------- The rival and the end ----------
    startLevel(1); S.think = 0; run(150); ok(units(1).some(soldier), 'the rival trains a band');
    startLevel(3); run(600); ok(game.result && !game.result.won, 'do nothing and the rival takes your keep');
    startLevel(0); keepOf(1).hp = 0; run(0.1); ok(game.result && game.result.won && game.result.stars === 3, 'pull down the red keep to win');

    function botThink(opt) {
      const have = (k) => builds(0, k).length;
      const hands = units(0).filter((u) => u.kind === 'hand').length + keepOf(0).queue.length;
      const can = (id) => S.level.can.includes(id);
      if (hands < opt.hands && popOf(0) < popCap(0)) train(0, 'hand');
      const spot = (kind, list) => { for (const [x, y] of list) if (canPlace(kind, x, y)) return build(kind, x, y); return false; };
      if (!have('yard')) { spot('yard', [[150, 455], [330, 455], [240, 420]]); if (!have('yard')) return; }
      if (popCap(0) - popOf(0) < 2 && popCap(0) < 26 && !builds(0, 'tent').some((b) => b.done < 1)) spot('tent', [[120, 530], [160, 530], [315, 530], [355, 530], [140, 400]]);
      if (can('tower') && have('tower') < opt.towers && S.time > 40) spot('tower', [[200, 440], [285, 440]]);
      const band = units(0).filter(soldier);
      const n = (k) => band.filter((u) => u.kind === k).length + builds(0, 'yard').reduce((s, b) => s + b.queue.filter((q) => q === k).length, 0);
      const foes = units(1).filter(soldier);
      const f = (k) => foes.filter((u) => u.kind === k).length;
      // Answer their band: riders against archers, archers against spears, spears against riders
      const want = [['spear', 3 + f('rider') * 1.5], ['archer', can('archer') ? 2 + f('spear') : 0], ['rider', can('rider') ? 1 + f('archer') : 0]]
        .filter(([, w]) => w > 0).sort((a, b) => n(a[0]) / a[1] - n(b[0]) / b[1])[0][0];
      train(0, want);
      const home = keepOf(0);
      const intruder = nearest(home, units(1).filter(soldier), 210);
      if (intruder && !S.marching) command(band, intruder.x, intruder.y);
      else if (band.length >= opt.army || S.marching) {
        S.marching = band.length >= 3;
        const target = nearest(home, builds(1, 'tower')) || keepOf(1);
        if (target) for (const u of band) if (!u.order || u.order.type === 'move') u.order = { type: 'attack', target };
        for (const u of band) if (u.order && u.order.type === 'attack' && isUnit(u.order.target) === false) {
          const near = nearest(u, units(1).filter(soldier), 70);
          if (near) u.order = { type: 'attack', target: near };
        }
      } else for (const u of band) if (!u.order && u.y < 380) u.order = { type: 'move', x: 240, y: 430 };
    }
    function botPlay(l, seed, opt) {
      random = makeRandom(seed); startLevel(l);
      let n = 0;
      while (game.state === 'playing' && n < 120 * 900) { if (n++ % 120 === 0) botThink(opt); updateGame(STEP); }
      return { stars: game.result ? game.result.stars : 0, t: Math.round(S.time), keep: +S.keepLow.toFixed(2), foe: keepOf(1) ? Math.round(keepOf(1).hp) : 0 };
    }
    // ---------- Robot: gathers, builds, answers the rival band, then marches ----------
    for (let l = 0; l < 10; l++) {
      const opt = l < 8 ? { hands: 8, army: 10, towers: 1 } : { hands: 10, army: 16, towers: 2 };
      const r = (l < 8 ? [1, 2] : [1, 2, 3]).map(s => botPlay(l, s, opt));
      ok(r.every(a => a.stars > 0) && r.some(a => a.stars === 3), `level ${l + 1}: robot stars ${r.map(a => a.stars).join(' ')}, seconds ${r.map(a => a.t).join(' ')} (par ${LEVELS[l].par})`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
