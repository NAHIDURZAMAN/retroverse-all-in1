// Tests for 73 · Canal Brawlers (run with: npm test -- 73-canal-brawlers)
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
    game.silent = true;   // no sounds or particles while the robots play


    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    /** An empty street with one foe right in front of the fighter. */
    const duel = (type = 'r', gap = 36) => {
      releaseControls(); startLevel(0); const h = S.hero; h.x = 200; h.y = 350;
      const f = makeFoe(type, 200 + gap, 350); f.inside = true; f.cool = 99; f.side = 0; S.foes = [f, Object.assign(makeFoe('g', 600, 350), { cool: 99 })]; S.barrels = [];
      return f;
    };
    const hit = (move) => { move(); run(0.45); };

    // ---------- Moves and combos ----------
    let f = duel(); let h = S.hero; keys.right = true; keys.down = true; run(0.5); ok(h.x > 260 && h.y > 385, 'arrows walk along and across the street'); releaseControls();
    f = duel(); press('j'); ok(S.hero.move === 'punch', 'J punches'); releaseControls(); run(0.3); ok(f.hp === f.max - 8 && S.combo === 1, 'a punch lands');
    hit(punch); hit(punch); ok(f.state === 'down' && f.hp === f.max - 31 && S.combo === 3, 'the third punch is a finisher that knocks down');
    f = duel('r', 58); hit(punch); ok(f.hp === f.max, 'too far for a punch'); hit(kick); ok(f.hp === f.max - 13, 'but a kick reaches');
    f = duel(); f.y = 395; hit(punch); ok(f.hp === f.max, 'a foe on another line of the street is safe');
    f = duel('c'); hit(punch); ok(f.hp === f.max - 4, 'a crab shell halves punches');
    f = duel(); jump(); run(0.1); ok(S.hero.z > 20, 'L jumps'); kick(); run(0.6); ok(f.state === 'down' && f.hp === f.max - 16, 'a jump kick knocks down');
    f = duel(); const behind = makeFoe('r', 150, 350); behind.cool = 99; behind.inside = true; S.foes.push(behind); spin(); run(0.6); ok(f.hp < f.max && behind.hp < behind.max && S.hero.meter === 0, 'the spin hits both sides and uses the meter');
    spin(); ok(S.hero.move !== 'spin', 'no spin without enough meter');
    f = duel(); onPointer('down', 236, 320, 'mouse', 0); run(0.3); ok(f.hp < f.max, 'a click on a nearby foe punches'); onPointer('down', 100, 380, 'touch', 0); run(1.5); ok(Math.abs(S.hero.x - 100) < 8 && Math.abs(S.hero.y - 380) < 8, 'a tap on the street walks there');

    // ---------- Foes ----------
    f = duel(); f.cool = 0; run(0.2); ok(f.state === 'windup' && S.hero.hp === 100, 'a foe warns before it strikes'); run(0.6); ok(S.hero.hp === 92, 'then it lands');
    f = duel(); f.cool = 0; run(0.2); hit(punch); run(0.2); ok(S.hero.hp === 100, 'a punch interrupts it');
    f = duel(); f.hp = 1; hit(punch); ok(f.state === 'gone' && S.score > 100, 'a beaten foe sees stars'); run(1.2); ok(!S.foes.includes(f), 'and leaves');
    duel(); S.hero.safe = 0; S.hero.hp = 5; hurtHero(8, 300); ok(S.lives === 2 && S.hero.hp === 100, 'no energy left costs a life'); S.lives = 1; S.hero.safe = 0; S.hero.hp = 5; hurtHero(8, 300); ok(game.result && !game.result.won, 'no lives left loses');
    duel(); S.barrels = [{ x: 236, y: 345, hp: 1 }]; S.foes = [Object.assign(makeFoe('g', 600, 300), { cool: 99 })]; S.hero.hp = 40; hit(punch); ok(S.food.length === 1, 'a broken barrel drops a dumpling'); keys.right = true; run(0.3); ok(S.hero.hp === 70, 'which restores energy'); releaseControls();
    duel(); S.foes = []; updateGame(STEP); ok(S.stop === 1 && S.foes.length > 0, 'clearing a stop brings the next');
    S.stop = S.level.waves.length - 1; S.foes = []; updateGame(STEP); ok(game.result && game.result.won, 'clearing the last stop wins');
    ok(starsFor(80, 0, 6, 5) === 3 && starsFor(30, 0, 6, 5) === 2 && starsFor(80, 1, 2, 5) === 1, 'stars: clear, energy, chain');

    // ---------- Robot player: lines up, attacks, spins out of crowds and steps away from the Baron ----------
    function play(l, seed) {
      releaseControls(); random = makeRandom(seed); startLevel(l); let n = 0;
      while (game.state === 'playing' && n++ < 120 * 420) {
        releaseControls();
        const h = S.hero;
        const live = S.foes.filter((o) => o.state !== 'gone' && o.state !== 'down' && o.inside);
        const t = live.sort((a, b) => Math.abs(a.x - h.x) + 2 * Math.abs(a.y - h.y) - Math.abs(b.x - h.x) - 2 * Math.abs(b.y - h.y))[0];
        const food = S.food[0];
        const barrel = S.barrels.find((b) => b.x < S.cam + W - 20);
        const go = (x, y) => { keys.right = x - h.x > 4; keys.left = h.x - x > 4; keys.down = y - h.y > 4; keys.up = h.y - y > 4; };
        const threat = live.find((o) => o.leap && (o.state === 'windup' || o.state === 'swing') && FOES[o.type].boss);
        if (threat) go(h.x, threat.y > 350 ? TOP_Y : LOW_Y);
        else if (food && h.hp <= 70) go(food.x, food.y);
        else if (t) {
          const side = h.x < t.x ? -1 : 1;
          const size = FOES[t.type].size;
          const reach = 44 + (size - 1) * 20;
          const close = Math.abs(t.x - h.x) < reach + 14 && Math.abs(t.y - h.y) < 18;
          if (close) {
            h.face = -side;
            const crowd = live.filter((o) => Math.abs(o.x - h.x) < 80 && Math.abs(o.y - h.y) < 40).length;
            if (h.meter >= SPIN_COST && (crowd > 1 || size > 1.5)) spin();
            else if (t.type === 'c' || size > 1.5) kick(); else punch();
          } else go(t.x + side * reach, t.y);
        } else if (barrel) { if (Math.abs(barrel.x - 34 - h.x) < 8 && Math.abs(barrel.y - h.y) < 20) { h.face = 1; punch(); } else go(barrel.x - 34, barrel.y); }
        else go(S.cam + W * 0.45, 350);
        updateGame(STEP);
      }
      releaseControls();
      return { stars: game.result ? game.result.stars : 0, t: Math.round(S.time), hp: Math.round(S.hero.hp), lost: S.lost, best: S.best };
    }
    for (let l = 0; l < 10; l++) { const r = [1, 2, 3, 4, 5].map((s) => play(l, s)); ok(r.every((a) => a.stars > 0) && r.some((a) => a.stars === 3), `level ${l + 1}: robot stars ${r.map((a) => a.stars).join(' ')}, seconds ${r.map((a) => a.t).join(' ')}, lives lost ${r.map((a) => a.lost).join(' ')}, energy ${r.map((a) => a.hp).join(' ')}, chain ${r.map((a) => a.best).join(' ')} (need ${LEVELS[l].combo})`); }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
