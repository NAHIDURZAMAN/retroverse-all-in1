// Tests for 134 · Rally Table (run with: npm test -- 134-rally-table)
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
    const frozen = JSON.stringify([hudValues(), S.time]); await sleep(120);
    ok(JSON.stringify([hudValues(), S.time]) === frozen, 'nothing moves while paused');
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
    ok(JSON.parse(localStorage.getItem('retroverse:rally-table')).version === 1, 'saved as retroverse:rally-table');
    localStorage.setItem(STORAGE_KEY, '{"version":1,"unlocked":"x","levels":{"1":{"stars":99}}}'); loadProgress();
    ok(progress.unlocked === 1 && progress.levels[1].stars === 3, 'odd values in a save are repaired');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); updateGame(STEP); drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');
    game.silent = true;   // no sounds or particles while the robots play

    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const until = (fn) => { for (let i = 0; i < 1200 && !fn() && game.state === 'playing'; i++) updateGame(STEP); };

    // ---------- Serve, flight and bounce ----------
    startLevel(0); run(1); ok(S.phase === 'serve', 'your serve waits for you'); press(' '); ok(S.phase === 'fly' && S.ball.from === 'me', 'Space serves');
    until(() => S.ball.bounced); ok(S.ball.bounced && S.ball.z > NET_Z && Math.abs(S.ball.x) <= HALF, 'the serve lands on the other side');
    const shot = (tx, tz, top, side, netted) => { startLevel(0); S.ball = { x: 0, y: 20, z: -4, bounced: false }; strike('me', tx, tz, top, side, 0.9, netted); const seen = []; const b = { ...S.ball }; for (let i = 0; i < 600; i++) { const e = advance(b, 1 / 120); if (e) seen.push([e, b.x, b.z]); if (e && e !== 'bounce') break; } return seen; };
    for (const [top, side] of [[0, 0], [0.9, 0], [-0.9, 0], [0, 0.9]]) { const s = shot(30, 210, top, side); ok(s[0][0] === 'bounce' && Math.abs(s[0][1] - 30) < 3 && Math.abs(s[0][2] - 210) < 6 && s[1][0] === 'arrive', `spin ${top}/${side} lands where aimed and reaches the other bat`); }
    ok(shot(95, 210, 0, 0)[0][0] === 'out', 'wide of the table is out'); ok(shot(0, 150, 0, 0, true)[0][0] === 'net', 'a low ball hits the net');
    const kick = (side) => { const s = shot(0, 210, 0, side); return s[1][1]; }; ok(kick(0.9) > 15 && kick(-0.9) < -15, 'sidespin kicks sideways off the table');

    // ---------- Your bat ----------
    const hit = (off, top, side, inTop) => { startLevel(0); random = () => 0.5; S.ball = { x: 0, y: 10, z: -4, top: inTop || 0, side: 0, bounced: true, from: 'them' }; S.phase = 'fly'; keys.up = top > 0; keys.down = top < 0; S.pad.vx = side * 230; playerHit(off); keys.up = keys.down = false; const t = S.ball; const w = predictLanding(t); random = makeRandom(5); return w; };
    function predictLanding(ball) { const b = { ...ball }; for (let i = 0; i < 600; i++) { const e = advance(b, 1 / 120); if (e) return { e, x: b.x, z: b.z }; } return null; }
    ok(hit(0.9, 0, 0).x > 40 && hit(-0.9, 0, 0).x < -40 && Math.abs(hit(0, 0, 0).x) < 6, 'where the ball strikes the bat decides the direction');
    ok(hit(0, 0, 0, -1).e === 'net', 'backspin drops into the net if you do not lift it'); ok(hit(0, 1, 0, -1).e === 'bounce', 'brushing up lifts backspin over');
    ok(hit(0, 0, 0, 1).z > 260 && hit(0, -1, 0, 1).z < 255, 'brushing down holds topspin on the table');
    startLevel(0); onPointer('move', W / 2 + 100, 560, 'mouse'); run(0.5); ok(S.pad.x > 30, 'the bat follows the pointer');
    const x0 = S.pad.x; keys.left = true; run(0.2); keys.left = false; ok(S.pad.x < x0 - 20, 'left moves the bat');
    startLevel(0); onPointer('down', W / 2, 560, 'touch'); run(0.3); onPointer('up', W / 2, 560, 'touch'); ok(S.phase === 'fly', 'a tap serves');
    startLevel(0); for (let i = 0; i < 8; i++) { onPointer('move', W / 2, 600 - i * 20, 'touch'); run(0.02); } ok(brush().top > 0.3, 'swiping up gives topspin');

    // ---------- Points and stars ----------
    startLevel(0); point(true, 'x'); ok(S.me === 1 && S.phase === 'point', 'a point is scored'); run(1.2); ok(S.phase === 'serve' && myServe(), 'two serves each'); point(true, 'x'); run(1.2); ok(!myServe(), 'then the serve changes'); run(1.5); ok(S.phase === 'fly' && S.ball.from === 'them', 'the opponent serves by itself');
    startLevel(0); S.spins = 9; S.me = 4; point(true, 'x'); ok(game.result.stars === 3, 'win, few points given away and spin shots: 3 stars');
    startLevel(0); S.me = 4; S.them = 4; point(true, 'x'); ok(game.result.stars === 1, 'a close win is 1 star');
    startLevel(0); S.them = 4; point(false, 'x'); ok(game.result && !game.result.won, 'the opponent can win');

    // ---------- Robot: a decent but imperfect player ----------
    function play(l, seed, skill) {
      random = makeRandom(seed); startLevel(l); let n = 0, off = 0, last = null, spinY = 0, moveSide = 0;
      while (game.state === 'playing' && n++ < 120 * 900) {
        const b = S.ball;
        if (S.phase === 'serve' && myServe() && S.wait <= 0) { keys.up = random() < 0.8; serve(); keys.up = false; }
        if (S.phase === 'fly' && b.from === 'them') {
          if (last !== S.rally + ':' + S.me + ':' + S.them) {
            last = S.rally + ':' + S.me + ':' + S.them;
            const edge = skill * 0.75;
            off = (S.ai.x > 0 ? -edge : edge) + rand(-0.15, 0.15) - b.side * 0.3;
            spinY = b.top > 0.2 ? -1 : b.top < -0.2 ? 1 : random() < 0.8 ? 1 : 0;
            if (random() > skill) off += rand(-0.6, 0.6);
          }
          const where = predict(b);
          if (where) S.pointer = where.x - off * REACH;
          keys.up = spinY > 0; keys.down = spinY < 0;
        } else { keys.up = keys.down = false; S.pointer = 0; }
        updateGame(STEP);
      }
      keys.up = keys.down = false;
      return { stars: game.result ? game.result.stars : 0, score: S.me + '-' + S.them, spins: S.spins };
    }
    for (let l = 0; l < 10; l++) {
      const r = [1, 2, 3, 4, 5, 6].map(s => play(l, s * 7 + l, 0.92));
      ok(r.filter(a => a.stars > 0).length >= 3 && r.some(a => a.stars === 3), `level ${l + 1}: robot ${r.map(a => a.stars + '★ ' + a.score + ' s' + a.spins).join(', ')}`);
    }
    startLevel(9); random = makeRandom(3); run(60); ok(!game.result || !game.result.won, 'standing still never wins');
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
