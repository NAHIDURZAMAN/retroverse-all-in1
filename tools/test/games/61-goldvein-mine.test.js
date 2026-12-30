// Tests for 61-goldvein-mine · Goldvein Mine (run with: npm test -- 61-goldvein-mine)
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


    // ---------- The claw ----------
    progress.bag = emptyBag();
    ok(LEVELS.every(l => l.items.every(([k, x, y]) => KINDS[k] && x > 20 && x < W - 20 && y > 150 && y < H - 20)), 'all treasure lies inside the mine');
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const only = (kind, x = 240, y = 300, extra = []) => { startLevel(0); S.items = [[kind, x, y], ...extra].map(([k, px, py]) => ({ kind: k, x: px, y: py, dir: 1, ...KINDS[k] })); S.phase = 0; S.angle = 0; };
    startLevel(0); const a0 = S.angle; run(0.5); ok(S.angle !== a0 && S.len === REST, 'the claw swings on its rope');
    press(' '); ok(S.mode === 'out', 'Space drops it');
    only('m', 240, 300, [['n', 40, 200]]); S.level = { ...S.level, swing: 0 }; drop(); run(0.55); ok(S.mode === 'in' && S.load.kind === 'm', 'it grabs what it touches'); run(3); ok(S.money === KINDS.m.value && S.mode === 'swing', 'the gold is banked');
    const haul = (kind) => { only(kind, 240, 400, [['n', 40, 200]]); S.level = { ...S.level, swing: 0 }; drop(); let n = 0; do { updateGame(STEP); n++; } while (S.mode !== 'swing'); return n; };
    ok(haul('R') > haul('n') * 1.5, 'heavy things come up slowly');
    only('n', 40, 200); S.level = { ...S.level, swing: 0 }; drop(); run(4); ok(S.mode === 'swing' && S.money === 0, 'a miss comes back empty');
    only('t', 240, 300, [['N', 290, 320], ['n', 40, 200]]); S.level = { ...S.level, swing: 0 }; drop(); run(1.5); ok(S.items.length === 1 && S.money === 0, 'a powder keg blows up its neighbours');
    only('R', 240, 400, [['n', 40, 200]]); S.level = { ...S.level, swing: 0 }; progress.bag.boom = 1; drop(); run(1); press('b'); ok(!S.load && progress.bag.boom === 0, 'dynamite gets rid of a haul');
    only('O'); const mx = S.items[0].x; run(0.3); ok(S.items[0].x !== mx, 'moles move');
    startLevel(0); S.time = 0.05; run(1); ok(game.result && !game.result.won, 'time runs out');
    startLevel(0); S.money = 600; S.time = 0; run(0.1); ok(game.result.stars === 1, 'the goal is one star');
    ok(starsFor(499, 500) === 0 && starsFor(500, 500) === 1 && starsFor(625, 500) === 2 && starsFor(750, 500) === 3, 'star limits');
    only('n'); S.money = 100; S.items = []; run(0.1); ok(game.state !== 'playing', 'an empty mine ends the day');
    startLevel(0); onPointer('down', 1, 1); ok(S.mode === 'out', 'a tap drops the claw');

    // ---------- Wallet and shop ----------
    progress.wallet = 0; progress.bag = emptyBag(); startLevel(0); S.money = 800; finishLevel(); ok(progress.wallet === 250, 'gold above the goal goes into the wallet');
    progress.wallet = 600; ok(buy('tonic') && !buy('tonic') && buy('boom') && buy('boom') && progress.wallet === 210, 'the shop sells, one tonic at a time');
    ok(buy('clock') && !buy('boom') && progress.wallet === 80, 'you can buy only what you can pay for');
    loadProgress(); ok(progress.wallet === 80 && progress.bag.boom === 2 && progress.bag.tonic === 1, 'wallet and bag are saved');
    startLevel(0); ok(S.used.tonic && S.time === LEVELS[0].time + 12, 'bought helpers work in the next level'); restart(); ok(S.used.tonic, 'and survive a restart'); finishLevel(); ok(!progress.bag.tonic && !progress.bag.clock && progress.bag.boom === 2, 'they are used up afterwards');
    showIntro(0); clickEl($('intro-shop')); ok(game.state === 'shop' && document.querySelectorAll('#shop-list button').length === 4, 'the shop opens from the level intro'); press('Escape'); ok(game.state === 'intro', 'Esc goes back');

    // ---------- Robot miner: takes whatever pays best per second (no shopping) ----------
    function rate(angle) {
      for (let d = REST; ; d += 3) {
        const x = HX + Math.sin(angle) * d, y = HY + Math.cos(angle) * d;
        if (x < 6 || x > W - 6 || y > H - 6) return 0;
        const it = S.items.find(k => Math.hypot(k.x - x, k.y - y) < k.r + 3);
        if (it) return it.kind === 't' ? 0 : it.value / (d / 430 + d * it.weight / 430);
      }
    }
    function play(l, seed) {
      random = makeRandom(seed); progress.bag = emptyBag(); startLevel(l); let n = 0, best = 0, since = 0;
      while (game.state === 'playing' && n++ < 120 * 120) {
        if (S.mode === 'swing') {
          if (since === 0) { best = 0; for (let a = -SPREAD; a <= SPREAD; a += 0.02) best = Math.max(best, rate(a)); }
          if (n % 3 === 0) { const r = rate(S.angle); if (r > 0 && r >= best * (since < 480 ? 0.85 : 0.2)) drop(); }
          since++;
        } else since = 0;
        updateGame(STEP);
      }
      return { stars: game.result.stars, money: game.result.score, t: Math.round(n / 120) };
    }
    for (let l = 0; l < 10; l++) { const r = [1, 2, 3, 4, 5].map(s => play(l, s)); ok(r.every(a => a.stars > 0) && r.some(a => a.stars === 3), `level ${l + 1}: robot stars ${r.map(a => a.stars).join(' ')}, money ${r.map(a => a.money).join(' ')} (goal ${LEVELS[l].goal}, total ${LEVELS[l].items.reduce((s, [k]) => s + KINDS[k].value, 0)})`); }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
