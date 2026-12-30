// Tests for 149 · Green Acre (run with: npm test -- 149-green-acre)
(async function () {
  try {
    // ---------- Screens, saving and pausing ----------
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
    const frozen = JSON.stringify(S); await sleep(120);
    ok(JSON.stringify(S) === frozen, 'nothing moves while paused');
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
    game.silent = true;

    // ---------- Levels ----------
    ok(LEVELS.every(l => l.seeds.every(id => CROPS[id]) && l.seeds.length && l.coins >= CROPS[l.seeds[0]].cost), 'every level sells real seeds and you can afford one');
    ok(Object.values(CROPS).every(c => c.sell > c.cost * 2), 'every crop earns more than its seed');
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };

    // ---------- Plant, water, harvest, sell ----------
    startLevel(0); let p = S.plots[0];
    ok(tend(p) === 'plant' && S.coins === 12 && p.crop === 'radish', 'tapping soil plants a seed and costs coins');
    run(3); ok(p.age === 0, 'a dry seed does not grow');
    ok(tend(p) === 'water' && S.can === 7 && p.moist === 1, 'tapping again waters it'); ok(tend(p) === null && S.can === 7, 'wet soil is not watered twice');
    run(CROPS.radish.grow + 0.1); ok(isRipe(p), 'it ripens');
    ok(tend(p) === 'harvest' && S.barn.length === 1 && !p.crop, 'harvesting fills the barn');
    ok(sell() === 5 && S.coins === 17 && !S.barn.length, 'selling gives coins');
    ok(sell() === 0, 'an empty barn sells nothing');
    startLevel(0); S.can = 0; tend(S.plots[0]); ok(tend(S.plots[0]) === null, 'an empty can waters nothing'); fillCan(); ok(S.can === 8 && tend(S.plots[0]) === 'water', 'the well fills it');
    startLevel(0); tend(S.plots[0]); run(WILT + 0.5); ok(S.plots[0].dead && S.lost === 1, 'a thirsty plant wilts'); ok(tend(S.plots[0]) === 'clear', 'and can be cleared');
    startLevel(0); p = S.plots[0]; p.crop = 'radish'; p.age = 99; run(ROT + 0.5); ok(p.dead, 'a ripe crop left too long spoils');
    startLevel(3); p = S.plots[0]; p.crop = 'corn'; p.moist = 1; p.crow = 7; ok(tend(p) === 'shoo' && !p.crow && !p.dead, 'a tap shoos a crow'); p.crow = 0.5; run(1); ok(p.dead, 'an ignored crow eats the crop');
    startLevel(2); run(8); ok(S.plots.some(q => q.weed), 'weeds appear'); ok(tend(S.plots.find(q => q.weed)) === 'weed', 'and are pulled');
    startLevel(4); const prices = []; for (let i = 0; i < 40; i++) { run(1); prices.push(S.price.carrot); } ok(Math.max(...prices) > CROPS.carrot.sell && Math.min(...prices) < CROPS.carrot.sell, 'market prices move');
    startLevel(5); S.plots[0].crop = 'berry'; S.rainIn = 0.1; run(1); ok(S.plots[0].moist > 0.5, 'rain waters the field');
    startLevel(0); S.coins = 1; updateGame(STEP); ok(game.result && !game.result.won, 'no coins and no crops ends the level');
    startLevel(0); run(LEVELS[0].time + 1); ok(game.result && !game.result.won && /Season/.test(game.result.title), 'the season ends');
    startLevel(0); S.coins = 45; S.barn = ['radish']; sell(); ok(game.result && game.result.won && game.result.stars === 3, 'reaching the goal wins');
    ok(starsFor(1, 50, 60) === 3 && starsFor(2, 50, 60) === 2 && starsFor(2, 70, 60) === 1, 'stars: goal, care, time');

    // ---------- Keyboard and pointer ----------
    startLevel(1); press(' '); ok(S.plots[0].crop === 'radish', 'Space tends the plot under the cursor'); releaseControls();
    press('2'); ok(S.seed === 'carrot', 'number keys choose seeds');
    press('ArrowRight'); press('Enter'); ok(S.plots[1].crop === 'carrot', 'arrows move the cursor'); releaseControls();
    for (let i = 0; i < 5; i++) { press('ArrowDown'); releaseControls(); } S.can = 0; press(' '); ok(S.can === 8, 'the cursor reaches the well'); releaseControls();
    press('ArrowRight'); releaseControls(); S.barn = ['radish']; const had = S.coins; press(' '); ok(S.coins > had, 'and the stall'); releaseControls();
    startLevel(1); let b = seedBoxes()[1]; onPointer('down', b.x + 5, b.y + 5); onPointer('up', 0, 0); ok(S.seed === 'carrot', 'tapping a seed packet selects it');
    onPointer('down', S.plots[0].x + 9, S.plots[0].y + 9); onPointer('move', S.plots[1].x + 9, S.plots[1].y + 9); onPointer('up', 0, 0); ok(S.plots[0].crop && S.plots[1].crop, 'dragging plants a row');
    onPointer('move', S.plots[2].x + 9, S.plots[2].y + 9); ok(!S.plots[2].crop, 'moving without pressing does nothing');
    S.can = 0; onPointer('down', WELL.x + 9, WELL.y + 9); ok(S.can === 8, 'tapping the well');
    S.barn = ['radish']; const c0 = S.coins; onPointer('down', STALL.x + 9, STALL.y + 9); ok(S.coins > c0, 'tapping the stall');

    // ---------- Robot: one action every 0.4 seconds, like a careful farmer ----------
    function act() {
      const L = S.level;
      const crow = S.plots.find(q => q.crow > 0);
      if (crow) return tend(crow);
      if (S.coins + barnValue() >= L.goal || S.barn.length >= 8) return sell();
      const ripe = S.plots.find(isRipe);
      if (ripe) return tend(ripe);
      const dry = S.plots.filter(q => q.crop && !q.dead && !isRipe(q) && q.moist <= 0).sort((a, b) => b.dry - a.dry)[0];
      if (dry) return S.can ? tend(dry) : fillCan();
      const mess = S.plots.find(q => q.weed || q.dead);
      if (mess) return tend(mess);
      const free = S.plots.find(q => !q.crop);
      const seeds = L.seeds.filter(id => CROPS[id].grow < L.time - S.time);
      const affordable = seeds.filter(id => CROPS[id].cost <= S.coins);
      if (free && seeds.length) {
        const growing = S.plots.filter(q => q.crop).length;
        if (S.barn.length && affordable.length < seeds.length) return sell();
        if (affordable.length && (growing < S.plots.length)) { chooseSeed(affordable[affordable.length - 1]); return tend(free); }
      }
      if (S.can < L.can / 2) return fillCan();
      if (S.barn.length && S.trend[S.barn[0]] <= 0) return sell();
    }
    function play(l, seed) {
      random = makeRandom(seed); startLevel(l); let n = 0;
      while (game.state === 'playing' && n++ < 120 * 400) { if (n % 48 === 0) act(); if (game.state === 'playing') updateGame(STEP); }
      return { stars: game.result ? game.result.stars : 0, t: Math.round(S.time), lost: S.lost, coins: S.coins };
    }
    for (let l = 0; l < 10; l++) {
      const r = [1, 2, 3, 4, 5].map(s => play(l, s));
      ok(r.every(a => a.stars > 0) && r.some(a => a.stars === 3), `level ${l + 1}: robot stars ${r.map(a => a.stars).join(' ')}, seconds ${r.map(a => a.t).join(' ')} (par ${LEVELS[l].par}, season ${LEVELS[l].time}), lost ${r.map(a => a.lost).join(' ')}, coins ${r.map(a => a.coins).join(' ')} of ${LEVELS[l].goal}`);
    }
    ok([0, 9].every(l => { startLevel(l); run(400); return game.result && !game.result.won; }), 'doing nothing does not win');
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
