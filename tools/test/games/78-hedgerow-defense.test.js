// Tests for 78 · Hedgerow Defense (run with: npm test -- 78-hedgerow-defense)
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

    // ---------- The garden ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const quiet = (l, dew = 999) => { startLevel(l); S.next = 1e9; S.rain = 1e9; S.dew = dew; };
    ok(LEVELS.every(l => l.cards.every(k => PLANTS[k]) && l.waves.every(w => [...w].every(t => PESTS[t]))), 'every level uses known helpers and pests');
    quiet(0, 100); ok(plant('hog', 2, 6) && S.dew === 0 && !plant('well', 2, 6) && !plant('well', 1, 6), 'planting costs dew and needs a free bed');
    S.dew = 500; ok(!plant('hog', 1, 6), 'a card needs time before it is ready again');
    ok(!plant('frog', 0, 0), 'a helper that is not on a card cannot be planted');
    ok(dig(2, 6) && !S.plants.length, 'the spade digs a helper up');
    quiet(0); plant('well', 0, 7); run(5.5); ok(S.drops.length === 1, 'a dew well makes a drop'); const had = S.dew; run(6); ok(S.dew === had + 25 && !S.drops.length, 'drops collect themselves in the end');
    quiet(0); plant('hog', 1, 6); addPest('s', 1); S.pests[0].y = 100; run(10); ok(!S.pests.length && S.kills === 1, 'a hedgehog shoots down a slug');
    quiet(1); plant('bramble', 1, 5); addPest('s', 1); S.pests[0].y = rowY(4); run(8); ok(S.pests[0].eating && S.plants[0].hp < PLANTS.bramble.hp, 'a bramble holds a slug while it chews');
    quiet(3); plant('hog', 1, 5); addPest('c', 1); S.pests[0].y = rowY(5) - 45; run(1.2); ok(S.pests[0].leapt && S.pests[0].y > rowY(5) && S.plants[0].hp === PLANTS.hog.hp, 'a cricket leaps over');
    quiet(5); plant('bramble', 1, 5); addPest('m', 1); S.pests[0].y = rowY(5) - 40; run(4); ok(S.pests[0].y > rowY(5), 'a moth flies over a bramble');
    quiet(4); plant('chilli', 2, 4); for (const l of [1, 2, 3]) { addPest('b', l); S.pests[S.pests.length - 1].y = rowY(4) - 60; } run(1); ok(!S.pests.length && !S.plants.length, 'a chilli pot clears the beds around it');
    quiet(6); plant('lavender', 0, 6); addPest('b', 0); S.pests[0].y = 120; run(3); ok(S.pests[0].slow > 0, 'lavender slows a pest');
    quiet(7); plant('hive', 2, 6); for (const l of [1, 2, 3]) { addPest('n', l); S.pests[S.pests.length - 1].y = 120; } run(2.5); ok(S.pests.every(q => q.hp < PESTS.n.hp), 'a hive guards three lanes');
    quiet(1); S.wave = 1; addPest('s', 4); addPest('s', 4); S.pests[0].y = FENCE - 5; S.pests[1].y = 100; run(2); ok(S.usedGeese === 1 && !S.pests.length && game.state === 'playing', 'a goose clears the whole lane once');
    addPest('s', 4); S.pests[0].y = FENCE + 14; run(1); ok(game.result && !game.result.won, 'a second pest in that lane loses the garden');
    ok(starsFor(0, 0) === 3 && starsFor(1, 0) === 2 && starsFor(1, 3) === 1, 'stars: goose and lost helpers');
    quiet(0, 200); onKey('2'); ok(S.pick === 'hog', '2 picks the second card'); press('ArrowLeft'); press(' '); ok(plantAt(1, 6), 'arrows and Space plant it');
    quiet(0, 200); const cr = cardRect(0); onPointer('down', cr.x + 5, cr.y + 30); onPointer('down', colX(3), rowY(7)); ok(plantAt(3, 7) && plantAt(3, 7).kind === 'well', 'tapping a card and a bed plants');
    S.drops = [{ x: 100, y: 100, to: 100, age: 0 }]; const d0 = S.dew; onPointer('down', 104, 104); ok(S.dew === d0 + 25, 'tapping a drop collects it');

    // ---------- Robot gardener: wells at the back, then hedgehogs, then help where it is needed ----------
    function think() {
      [...S.drops].forEach((d) => { if (d.age > 0.5) collect(d); });
      const has = (k) => S.cards.some((c) => c.kind === k);
      const ready = (k) => has(k) && S.cards.find((c) => c.kind === k).wait <= 0 && S.dew >= PLANTS[k].cost;
      const count = (k, lane) => S.plants.filter((p) => p.kind === k && (lane === undefined || p.col === lane)).length;
      const put = (k, c, rows) => ready(k) && rows.some((r) => !plantAt(c, r) && !S.pests.some((q) => q.lane === c && q.type !== 'm' && Math.abs(q.y - rowY(r)) < 45) && plant(k, c, r));
      const lanes = S.level.lanes;
      const seen = S.pests.filter((q) => q.y > TOP);
      const load = (l) => seen.filter((q) => q.lane === l).reduce((a, q) => a + q.hp * (1 + Math.max(0, q.y - 200) / 200), 0);
      const hot = [...lanes].sort((a, b) => load(b) - load(a));
      // A crowd or a pest that is nearly home: chilli
      if (ready('chilli')) {
        for (const q of [...seen].sort((a, b) => b.y - a.y)) {
          const r = clamp(rowOf(q.y) + 1, 0, ROWS - 1);
          const c = clamp(q.lane, 1, 3);
          const near = seen.filter((o) => Math.abs(o.lane - c) <= 1 && Math.abs(o.y - rowY(r)) < CH * 1.4).reduce((a, o) => a + o.hp, 0);
          if ((near >= 40 || (q.y > rowY(5) && q.hp > 4)) && [c, q.lane].some((cc) => !plantAt(cc, r) && plant('chilli', cc, r))) return;
        }
      }
      // Lanes under attack with no shooter come first
      for (const l of hot) if (load(l) > 0 && !count('hog', l) && !count('hive', l)) { if (put('hog', l, [6, 5, 7])) return; if (put('bramble', l, [5, 4])) return; return; }
      // A bramble in front of anything that walks and has come a long way
      for (const q of seen) if (q.type !== 'm' && q.y > 190 && q.hp > 6 && !count('bramble', q.lane)) { const r = rowOf(q.y) + 1; if (r >= 2 && r <= 4 && put('bramble', q.lane, [r, r + 1])) return; }
      if (count('well') < 4 && put('well', [0, 4, 2, 1, 3].find((c) => !plantAt(c, 7)) ?? 2, [7])) return;
      for (const l of lanes) if (!count('hog', l)) { put('hog', l, [6, 5]); return; }
      for (const l of hot) if (load(l) > 14) { if (!count('frog', l) && put('frog', l, [5, 4])) return; if (count('hog', l) < 2 && put('hog', l, [5, 6, 4])) return; }
      if (count('well') < 6 && put('well', [0, 4, 2, 1, 3].find((c) => !plantAt(c, 7)) ?? 0, [7])) return;
      if (has('hive') && count('hive') < 2) { put('hive', count('hive') ? 3 : 1, [7, 5]); if (S.dew < PLANTS.hive.cost) return; }
      if (has('frog')) for (const l of hot) if (!count('frog', l)) { put('frog', l, [5, 4]); return; }
      for (const l of hot) if (count('hog', l) < 2) { put('hog', l, [5, 6, 4]); return; }
      if (has('lavender')) for (const l of hot) if (!count('lavender', l)) { put('lavender', l, [4, 3]); return; }
      for (const l of hot) if (count('hog', l) < 3) { put('hog', l, [4, 5, 6, 3]); return; }
    }
    function play(l, seed) {
      random = makeRandom(seed); startLevel(l); let n = 0;
      while (game.state === 'playing' && n < 120 * 600) { if (n++ % 30 === 0) think(); updateGame(STEP); }
      return { stars: game.result ? game.result.stars : 0, t: Math.round(S.time), geese: S.usedGeese, lost: S.lostPlants, wave: S.wave };
    }
    for (let l = 0; l < 10; l++) { const r = [1, 2, 3].map(s => play(l, s)); ok(r.every(a => a.stars > 0) && r.some(a => a.stars === 3), `level ${l + 1}: robot stars ${r.map(a => a.stars).join(' ')}, geese ${r.map(a => a.geese)}, lost ${r.map(a => a.lost)}, wave ${r.map(a => a.wave)}, seconds ${r.map(a => a.t).join(' ')}`); }
    // Doing nothing must not be enough
    for (const l of [0, 4, 9]) { startLevel(l); run(600); ok(game.result && !game.result.won, `level ${l + 1} is lost without helpers`); }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
