// Tests for 122 · Keyboard Knights (run with: npm test -- 122-keyboard-knights)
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
    press('Escape'); ok(game.state === 'paused', 'Esc pauses');
    const frozen = JSON.stringify(hudValues()); await sleep(120);
    ok(JSON.stringify(hudValues()) === frozen, 'nothing moves while paused');
    press('p'); ok(game.state === 'playing', 'P resumes');
    press('Escape'); press('Escape'); ok(game.state === 'levels', 'Esc again goes back to the levels');
    let wasOn = sound.on; press('m'); ok(sound.on === !wasOn, 'M switches the sound'); press('m');
    startLevel(0); wasOn = sound.on; press('0'); ok(sound.on === !wasOn && game.state === 'playing', '0 switches the sound while playing'); press('0');
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange')); ok(game.state === 'paused', 'a hidden tab pauses the game'); delete document.hidden;
    startLevel(0); endLevel({ stars: 2, score: 123 });
    ok(game.state === 'ending' && progress.unlocked === 2 && progress.levels[1].stars === 2, 'winning saves the stars and unlocks level 2');
    for (let i = 0; i < 60 && game.state !== 'result'; i++) await sleep(50);
    ok(game.state === 'result' && document.querySelectorAll('#result-stars .on').length === 2 && !$('next-btn').classList.contains('hidden'), 'the result screen shows 2 stars and Next level');
    startLevel(0); endLevel({ stars: 1, score: 50 });
    ok(progress.levels[1].stars === 2 && progress.levels[1].best === 123, 'a worse result never replaces a better one');
    startLevel(1); endLevel({ stars: 0, score: 5 }); ok(progress.unlocked === 2 && !progress.levels[2], 'losing unlocks nothing');
    const saved = JSON.parse(localStorage.getItem('retroverse:' + INFO.id)); ok(saved.version === 1 && saved.unlocked === 2 && saved.levels['1'].best === 123, 'saved as retroverse:' + INFO.id);
    loadProgress(); ok(progress.unlocked === 2 && progress.levels[1].best === 123, 'progress is loaded again');
    localStorage.setItem(STORAGE_KEY, '{"version":1,"unlocked":"x","levels":{"1":{"stars":99}}}'); loadProgress();
    ok(progress.unlocked === 1 && progress.levels[1].stars === 3, 'odd values in a save are repaired');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); updateGame(STEP); drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');
    game.silent = true;   // no sounds or particles while the robots play
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };

    // ---------- Words ----------
    ok(LEVELS.every(l => { const p = l.words.split(' '); return p.every(w => /^[a-z]{2,}$/.test(w)) && new Set(p.map(w => w[0])).size >= (l.max || 0) + 2; }), 'every word list is plain letters with enough different first letters');
    ok(LEVELS[0].words.split(' ').every(w => /^[asdfghjkl]+$/.test(w)), 'level 1 uses the home row only');
    for (let l = 0; l < 10; l++) {
      startLevel(l); let clash = false;
      for (let i = 0; i < 120 * 12; i++) { updateGame(STEP); if (new Set(S.blots.map(b => b.word[0])).size !== S.blots.length) clash = true; }
      if (clash) ok(false, 'two blots share a first letter on level ' + (l + 1));
    }
    ok(true, 'blots on screen always start with different letters');

    // ---------- Typing ----------
    const setup = () => { startLevel(0); S.blots = []; S.spawned = 1; S.next = 99; S.blots.push({ word: 'salad', typed: 0, x: 200, y: 100, kind: 'walker', hp: 1, speed: 10, seed: 1 }, { word: 'flag', typed: 0, x: 300, y: 100, kind: 'walker', hp: 1, speed: 10, seed: 2 }); };
    setup(); press('s'); ok(S.target && S.target.word === 'salad' && S.target.typed === 1, 'the first letter picks a blot');
    press('x'); ok(S.wrong === 1 && S.target.typed === 1, 'a wrong letter is counted and keeps the place');
    press('Backspace'); ok(!S.target && S.blots[0].typed === 0, 'Backspace lets go of the word');
    for (const ch of 'flag') press(ch); ok(S.blots.length === 1 && S.blots[0].word === 'salad' && S.right === 5, 'typing a whole word bursts the blot');
    ok(accuracy() === 5 / 6, 'accuracy counts right and wrong keys');
    setup(); press('p'); press('r'); press('m'); ok(game.state === 'playing' && S.wrong === 3, 'P, R and M are letters while playing');
    setup(); S.blots = [{ word: 'dad', typed: 0, x: 200, y: 200, kind: 'shield', hp: 2, speed: 10, seed: 1 }]; for (const ch of 'dad') press(ch);
    ok(S.blots.length === 1 && S.blots[0].hp === 1 && S.blots[0].typed === 0 && S.blots[0].y < 200, 'a shield blot needs a second word and is pushed back');
    setup(); S.blots[0].y = WALL - 0.01; press('s'); updateGame(STEP); ok(S.hearts === 2 && !S.target && S.blots.length === 1, 'a blot at the wall costs a heart');
    setup(); S.hearts = 1; S.blots[0].y = WALL; updateGame(STEP); ok(game.result && !game.result.won, 'no hearts left loses the level');
    setup(); S.blots[0].y = 300; press('Enter'); ok(S.blots[0].y === 300, 'the horn does nothing until it is charged'); S.horn = HORN_NEED; press('Enter'); ok(S.blots[0].y === 150 && S.horn === 0, 'the horn pushes blots back');
    setup(); onPointer('down', ...(() => { const k = keyBoxes.find(b => b.ch === 'f'); return [k.x + 5, k.y + 5]; })()); ok(S.target && S.target.word === 'flag', 'the drawn keys type too');
    onPointer('down', BACK_BOX.x + 5, BACK_BOX.y + 5); ok(!S.target, 'the drawn backspace lets go'); S.horn = HORN_NEED; onPointer('down', W / 2, HORN_BOX.y + 5); ok(S.horn === 0, 'the horn can be tapped');
    ok(starsFor(3, 1) === 3 && starsFor(2, 1) === 2 && starsFor(3, 0.9) === 2 && starsFor(1, 0.5) === 1, 'stars: castle, hearts, accuracy');

    // ---------- Robot: a typist with a fixed speed who always takes the lowest blot ----------
    function play(l, seed, cps, slip) {
      random = makeRandom(seed); startLevel(l); const rng = makeRandom(seed + 77); let wait = 0.6, n = 0;
      while (game.state === 'playing' && n++ < 120 * 600) {
        updateGame(STEP); wait -= STEP;
        if (wait > 0 || game.state !== 'playing') continue;
        if (S.horn >= HORN_NEED && S.blots.some(b => b.y > WALL - 110)) press('Enter');
        const t = S.target || [...S.blots].sort((a, b) => b.y - a.y)[0];
        if (!t) continue;
        if (rng() < slip) press('q'); else press(t.word[t.typed]);
        wait = 1 / cps + (S.target ? 0 : 0.35);
      }
      return { stars: game.result ? game.result.stars : 0, t: Math.round(S.time) };
    }
    for (let l = 0; l < 10; l++) {
      const good = [1, 2, 3].map(s => play(l, s, 3, 0.02));
      const slow = [1, 2, 3].map(s => play(l, s, l < 5 ? 1.5 : 2.2, 0.04));
      ok(good.every(r => r.stars === 3) && slow.every(r => r.stars > 0), `level ${l + 1}: 3 keys/s gets ${good.map(r => r.stars).join(' ')} stars, slower typist ${slow.map(r => r.stars).join(' ')}, seconds ${good.map(r => r.t).join(' ')}`);
    }
    ok(play(9, 1, 0.3, 0).stars === 0, 'the last level can be lost');
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
