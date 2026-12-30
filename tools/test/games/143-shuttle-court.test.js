// Tests for 143 · Shuttle Court (run with: npm test -- 143-shuttle-court)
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

    // ---------- The shuttle ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const a = aimShot(100, 400, 600, FLOOR, 1.2), at = flightAt(a, 1.2);
    ok(Math.abs(at.x - 600) < 0.01 && Math.abs(at.y - FLOOR) < 0.01, 'an aimed shot lands where it was aimed');
    ok(['clear', 'drop', 'serve'].every(k => [60, 200, 370].every(x => yAtNet(makeShot(k, x, FLOOR - 60, 600)) <= NET_Y - 13)), 'clears, drops and serves always pass over the net');
    ok(Math.abs(predict(makeShot('clear', 150, 400, 650), FLOOR).x - 650) < 8, 'the landing spot can be predicted');

    // ---------- Rallies ----------
    startLevel(0); ok(S.phase === 'serve' && !S.shuttle, 'you serve first'); press(' '); ok(S.phase === 'rally' && S.shuttle.vx > 0 && S.hits === 1, 'Space serves');
    startExtra(); ok(document.body.classList.contains('two'), 'two players get two sets of buttons');
    const x0 = S.players[0].x, x1 = S.players[1].x; keys.right = true; keys.left2 = true; run(0.2); keys.right = keys.left2 = false;
    ok(S.players[0].x > x0 && S.players[1].x < x1, 'both players move with their own keys');
    press('w'); press('ArrowUp'); run(0.15); ok(S.players[0].y < FLOOR && S.players[1].y < FLOOR, 'both can jump'); run(1); ok(S.players[1].y === FLOOR, 'and come down again');
    startExtra(); press(' '); const inReach = (side) => { const p = S.players[side]; S.shuttle = { x: p.x + dirOf(p) * 24, y: p.y - 95, vx: 0, vy: 10 }; };
    inReach(1); press('Enter'); run(0.05); ok(S.last.side === 1 && S.shuttle.vx < 0 && S.hits === 2, 'player 2 returns with Enter');
    S.players[0].cool = 0; inReach(0); press('s'); run(0.05); ok(S.last.kind === 'drop', 'S plays a drop shot');
    S.players[1].y = FLOOR - 80; S.players[1].vy = 0; S.players[1].cool = 0; inReach(1); press('Enter'); run(0.02); ok(S.last.kind === 'smash' && predict(S.shuttle, FLOOR).t < 1, 'a high hit in the air is a smash');
    startExtra(); serve(false); S.shuttle = { x: 600, y: FLOOR - 2, vx: 0, vy: 200 }; run(0.1); ok(S.score[0] === 1, 'landing in scores for the hitter side'); run(1.5); ok(S.phase === 'serve' && S.server === 0, 'the winner serves');
    startExtra(); serve(false); S.shuttle = { x: 780, y: FLOOR - 2, vx: 0, vy: 200 }; run(0.1); ok(S.score[1] === 1 && /Out/.test(S.message), 'landing outside is a point for the other side');
    startExtra(); serve(false); S.shuttle = { x: NET_X - 10, y: NET_Y + 40, vx: 500, vy: 0 }; run(1.5); ok(S.score[1] === 1, 'a shuttle in the net loses the point');
    startExtra(); S.score = [10, 3]; serve(false); point(0, ''); run(2); ok(game.result && game.result.title === 'Player 1 wins!', 'two players: first to 11 wins');
    startLevel(0); S.score = [4, 0]; S.smashWins = 1; serve(false); point(0, ''); run(2); ok(game.result && game.result.stars === 3, 'winning cleanly with a smash gives three stars');
    ok(starsFor(LEVELS[0], 4, 0) === 1 && starsFor(LEVELS[0], 2, 0) === 2, 'star rules');
    startLevel(0); onPointer('down', 120, 200); ok(S.phase === 'rally', 'a click serves'); run(0.5); ok(Math.abs(S.players[0].x - 120) < 10, 'the player walks to the pointer');

    // ---------- Robot player: runs under the shuttle, jumps for high ones, plays away from the rival ----------
    function play(l, seed, late) {
      random = makeRandom(seed); startLevel(l); let n = 0, wait = 0, lastHits = -1, goJump = false;
      while (game.state === 'playing' && n++ < 120 * 600) {
        const me = S.players[0], him = S.players[1], s = S.shuttle;
        if (S.phase === 'serve' && S.server === 0 && S.t > 0.4) swing(0, false);
        if (S.phase === 'rally' && S.last.side === 1) {
          if (S.hits !== lastHits) { lastHits = S.hits; wait = late; goJump = S.last.kind !== 'smash' && predict(s, FLOOR - 190).x < 330; }
          wait -= STEP;
          if (wait <= 0) {
            const p = predict(s, goJump ? FLOOR - 190 : FLOOR - 95);
            me.pointer = predict(s, FLOOR).x < LEFT_LINE - 12 ? 210 : clamp(p.x - 24, 40, NET_X - 28);
            if (goJump && s.x < NET_X && s.vy > 0 && Math.abs(s.x - (me.x + 24)) < 60 && s.y > FLOOR - 300 && s.y < FLOOR - 200) jump(me);
            const ahead = { x: s.x + s.vx * 0.03, y: s.y + s.vy * 0.03 };
            if (canReach(me, ahead) && (!goJump || ahead.y > FLOOR - 250)) { me.pointer = him.x > 580 ? clamp(me.x + 60, 40, NET_X - 28) : clamp(me.x - 60, 40, NET_X - 28); me.move = him.x > 580 ? 1 : -1; swing(0, him.x > 640 && !goJump); }
          }
        } else if (S.phase === 'rally') me.pointer = 200;
        updateGame(STEP);
      }
      return { stars: game.result ? game.result.stars : 0, score: S.score.join(':') + '/' + S.smashWins };
    }
    for (let l = 0; l < 10; l++) {
      const r = [1, 2, 3, 4, 5, 6].map(s => play(l, s, 0.03)), wins = r.filter(a => a.stars > 0).length, three = r.filter(a => a.stars === 3).length;
      ok(wins >= 2 && three >= 1, `level ${l + 1}: robot stars ${r.map(a => a.stars).join(' ')}, scores ${r.map(a => a.score).join(' ')}`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
