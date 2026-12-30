// Tests for 141 · Willow Pond Fishing (run with: npm test -- 141-willow-pond-fishing)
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

    // ---------- Casting ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const go = (l = 0) => { startLevel(l); releaseControls(); };
    const cast = (x) => { press(' '); for (let i = 0; i < 600 && castX(S.power) < x; i++) updateGame(STEP); keys.fire = false; updateGame(STEP); run(0.7); };
    go(); press(' '); ok(S.mode === 'charging', 'Space starts a cast'); run(0.5); ok(S.power > 0.3, 'the power builds'); keys.fire = false; run(0.8); ok(S.mode === 'water' && S.lure.x > 200, 'letting go throws the bait');
    const y = S.lure.y; S.fish = []; run(1); ok(S.lure.y > y + 40, 'the bait sinks while you wait'); const x = S.lure.x; keys.fire = true; run(1); ok(S.lure.x < x - 60, 'holding reels it in'); run(6); keys.fire = false; ok(S.mode === 'ready', 'all the way home, ready to cast again');
    go(2); cast(265); ok(S.mode === 'ready' && S.message.includes('lily'), 'a lily pad catches the cast');
    go(3); press('ArrowDown'); ok(S.bait === 1, 'down changes the bait'); press('ArrowUp'); ok(S.bait === 0, 'up changes it back'); const bb = baitBox(1); onPointer('down', bb.x + 5, bb.y + 5); ok(S.bait === 1 && S.mode === 'ready', 'a tap on a bait picks it'); go(); press('ArrowDown'); ok(S.bait === 0, 'one bait only on day one');

    // ---------- Biting and fighting ----------
    const rig = (kind, state) => { go(); S.mode = 'water'; S.lure = { x: 300, y: 300 }; const f = newFish(kind); f.state = state; f.t = 1; S.fish = [f]; return f; };
    let f = rig('perch', 'bite'); press(' '); ok(S.mode === 'fight' && S.hooked === f, 'a press during the bite hooks the fish');
    f = rig('perch', 'nibble'); press(' '); ok(S.mode === 'water' && f.state === 'swim', 'too early scares it');
    f = rig('perch', 'bite'); run(1.2); ok(f.state === 'swim', 'too late and it is gone');
    f = rig('pike', 'bite'); press(' '); run(12); ok(S.snapped === 1 && S.lines === 2, 'reeling without a rest snaps the line');
    f = rig('pike', 'bite'); press(' '); keys.fire = false; run(4); ok(S.mode === 'ready' && S.snapped === 0, 'a slack line loses the fish');
    const fight = () => { for (let i = 0; i < 120 * 40 && S.mode === 'fight' && game.state === 'playing'; i++) { keys.fire = S.tension < (S.surge > 0 ? 60 : 75); updateGame(STEP); } keys.fire = false; };
    f = rig('perch', 'bite'); press(' '); fight(); ok(S.got.perch === 1 && S.score === 100 && S.snapped === 0, 'careful reeling lands it');
    go(5); S.mode = 'water'; S.lure = { x: 300, y: MUD - 14 }; S.fish = [{ kind: 'boot', x: 305, y: MUD - 12, state: 'boot', t: 0, dir: 1 }]; updateGame(STEP); ok(S.mode === 'fight', 'a boot can be hooked'); fight(); ok(S.score === 0 && S.fish.length === 0, 'and pulled out for no points');
    go(); S.lines = 1; S.mode = 'water'; S.lure = { x: 300, y: 300 }; S.fish = [newFish('pike')]; hook(S.fish[0]); S.tension = 100; keys.fire = true; updateGame(STEP); ok(game.result && !game.result.won, 'three broken lines end the day');
    go(); S.time = S.level.time; updateGame(STEP); ok(game.result && !game.result.won, 'dusk ends the day');
    go(); S.got.darter = 2; S.mode = 'water'; S.lure = { x: 130, y: 220 }; S.fish = [newFish('darter')]; hook(S.fish[0]); fight(); ok(game.result && game.result.won && game.result.stars === 3, 'filling the order wins with three stars');
    ok(starsFor(0, 50, 60) === 3 && starsFor(1, 50, 60) === 2 && starsFor(1, 70, 60) === 1, 'stars: order, line, time');
    ok(LEVELS.every((l) => Object.entries(l.want).every(([k, n]) => l.fish[k] > 0 && FISH[k].likes.some((b) => b < l.baits) && (k !== 'elder' || n === 1))), 'every order can be filled with the fish and baits of that day');
    const fire = document.querySelector('.touch-btn[data-control="fire"]'); go(); fire.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); ok(S.mode === 'charging', 'the touch button casts'); fire.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); run(0.1); ok(S.mode === 'flying', 'and throws on release');

    // ---------- Robot: picks a wanted fish, casts over it, strikes and plays it gently ----------
    function play(l, seed) {
      random = makeRandom(seed); go(l); let n = 0, wait = 0;
      while (game.state === 'playing' && n++ < 120 * 320) {
        const want = Object.keys(S.level.want).filter((k) => (S.got[k] || 0) < S.level.want[k]);
        const kind = want[0], def = FISH[kind];
        if (S.mode === 'ready') {
          keys.fire = false;
          if (!def.likes.includes(S.bait)) { chooseBait(S.bait + 1); continue; }
          const spots = S.fish.filter((k) => k.kind === kind && !S.level.pads.some(([a, b]) => k.x > a - 12 && k.x < b + 12));
          const sinks = (depthY(def.depth) - WATER) / 52;
          const ahead = (k) => { let x = k.x, d = k.dir; for (let t = 0; t < sinks * 0.7; t += 0.1) { x += d * k.speed * 0.1; if (x < 140) d = 1; if (x > 462) d = -1; } return x; };
          const target = spots.length ? clamp(ahead(spots[n % spots.length]), 150, 455) : null;
          if (target !== null && !S.level.pads.some(([a, b]) => target > a - 10 && target < b + 10)) {
            keys.fire = true; startCast();
            while (game.state === 'playing' && castX(S.power) < target && S.charge < 1.25) updateGame(STEP);
            keys.fire = false; wait = 0;
          }
        } else if (S.mode === 'water') {
          wait += STEP;
          const biter = S.fish.find((k) => k.state === 'bite');
          const goal = depthY(def.depth);
          keys.fire = false;
          if (biter) { if (want.includes(biter.kind)) strike(); }
          else if (!busy() && (wait > 9 || S.lure.y > goal + 25)) keys.fire = true;
        } else if (S.mode === 'fight') keys.fire = S.tension < (S.surge > 0 ? 65 : 82);
        updateGame(STEP);
      }
      releaseControls();
      return { stars: game.result ? game.result.stars : 0, t: Math.round(S.time) };
    }
    for (let l = 0; l < 10; l++) { const r = [1, 2, 3, 4, 5].map((s) => play(l, s)); ok(r.every((a) => a.stars > 0) && r.some((a) => a.stars === 3), `level ${l + 1}: robot stars ${r.map((a) => a.stars).join(' ')}, seconds ${r.map((a) => a.t).join(' ')} (par ${LEVELS[l].par})`); }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
