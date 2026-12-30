// Tests for 35 (run with: npm test -- 35-big-top-dash)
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
    ok(JSON.parse(localStorage.getItem('retroverse:' + INFO.id)).version === 1, 'the save uses the collection format');
    localStorage.setItem(STORAGE_KEY, '{"version":1,"unlocked":"x","levels":{"1":{"stars":99}}}'); loadProgress();
    ok(progress.unlocked === 1 && progress.levels[1].stars === 3, 'odd values in a save are repaired');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); updateGame(STEP); drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');
    game.silent = true;   // no sounds or particles while the robots play

    // ---------- Running, jumping, ducking ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    ok(LEVELS.every(l => /^\.\.[.cdBshgGt]+\.$/.test(l.course)) && LEVELS.every((l, i) => !i || l.speed > LEVELS[i - 1].speed), 'courses are well formed and get faster');
    const flat = () => { startLevel(0); S.things = []; S.tickets = []; };
    const peak = (fn) => { let top = 0; for (let i = 0; i < 200; i++) { if (fn) fn(i); updateGame(STEP); top = Math.max(top, S.h); } return top; };
    flat(); const x0 = S.x; run(1); ok(Math.abs(S.x - x0 - LEVELS[0].speed) < 3, 'she runs by herself');
    flat(); keys.up = true; onPress('up'); const full = peak(); keys.up = false;
    flat(); onPress('up'); const low = peak(); ok(full > 110 && low < full * 0.7, 'holding the button jumps higher (' + Math.round(full) + ' / ' + Math.round(low) + ')');
    flat(); keys.up = true; onPress('up'); const two = peak(i => { if (i === 39) onPress('up'); }); keys.up = false; ok(two > full + 60 && S.ground, 'a second press somersaults even higher');
    flat(); jump(true); jump(true); run(0.2); const v = S.vy; jump(true); ok(S.vy === v, 'but there is no third jump');
    flat(); keys.down = true; updateGame(STEP); ok(S.duck && tall() === 38, 'down ducks'); keys.down = false; updateGame(STEP); ok(!S.duck, 'and stands up again');
    flat(); press(' '); ok(!S.ground, 'Space jumps');
    flat(); press('ArrowUp'); ok(!S.ground, 'so does the up arrow');
    flat(); onPointer('down', 100, 200); onPointer('up', 100, 200); ok(!S.ground, 'a tap jumps');
    flat(); onPointer('down', 100, 200); onPointer('move', 100, 240); updateGame(STEP); ok(S.duck && S.ground, 'a swipe down ducks');
    const put = (type, more) => { flat(); S.things = [{ type, x: S.x + PX + 40, w: 36, done: false, ...more }]; run(0.4); return 3 - S.lives; };
    ok(put('c', { high: 42 }) === 1 && put('s', { low: 48 }) === 1 && put('h', { w: 14 }) === 1, 'crates, sandbags and hoop stands hurt');
    keys.down = false; flat(); S.duckTime = 2; S.things = [{ type: 's', x: S.x + PX + 40, w: 34, low: 48 }]; run(0.5); ok(S.lives === 3, 'ducking passes under a sandbag');
    put('g', { w: 110 }); ok(S.lives === 2 && S.ground && S.h === 0, 'a gap drops you into the net and you climb out behind it');
    flat(); S.things = [{ type: 't', x: S.x + PX + 30, w: 60 }]; const up = peak(); ok(up > 220, 'a trampoline throws you high (' + Math.round(up) + ')');
    flat(); S.tickets = [{ x: S.x + PX + 30, h: 30, taken: false }]; run(0.3); ok(S.got === 1 && S.score === 10, 'tickets are collected');
    flat(); S.lives = 1; S.things = [{ type: 'c', x: S.x + PX + 30, w: 40, high: 42 }]; run(0.3); ok(game.result && !game.result.won, 'three bumps end the show');
    flat(); S.x = S.end - PX - 5; run(0.2); ok(game.result && game.result.won, 'reaching the curtain wins');
    ok(starsFor(0.5, 2) === 1 && starsFor(0.7, 1) === 2 && starsFor(0.9, 0) === 3 && starsFor(0.5, 0) === 2, 'stars: end, tickets, no bumps');

    // ---------- Robot: a runner who reacts in time finishes every act cleanly ----------
    function play(l, late) {
      startLevel(l); const sp = LEVELS[l].speed; let n = 0; const used = new Set();
      while (game.state === 'playing' && n++ < 120 * 120) {
        const me = S.x + PX;
        const o = S.things.find(t => t.type !== 't' && t.x + t.w / 2 + HALF > me);
        keys.down = false; keys.up = true;
        if (o) {
          if (o.type === 's') keys.down = o.x - me < o.w / 2 + HALF + sp * 0.12;
          else if (o.type === 'G') {
            if (!used.has(o) && S.ground && o.x - o.w / 2 - me < sp * 0.06 + late * sp) { used.add(o); onPress('up'); }
            else if (used.has(o) && !S.ground && S.vy < 40 && S.flips === 0) onPress('up');
          } else if (!used.has(o) && S.ground && (o.x - me) / (o.type === 'B' ? sp + ROLL : sp) <= JUMP / GRAVITY - late) { used.add(o); onPress('up'); }
        }
        updateGame(STEP);
      }
      keys.up = keys.down = false;
      return { stars: game.result ? game.result.stars : 0, share: Math.round(S.got / S.total * 100), bumps: S.bumps };
    }
    for (let l = 0; l < 10; l++) {
      const r = [0, -0.04, 0.04].map(late => play(l, late));
      ok(r[0].stars === 3 && r.every(a => a.stars > 0), `level ${l + 1}: robot (on time, early, late) stars ${r.map(a => a.stars).join(' ')}, tickets ${r.map(a => a.share + '%').join(' ')}, bumps ${r.map(a => a.bumps).join(' ')}`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
