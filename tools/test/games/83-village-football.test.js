// Tests for 83 · Village Football (run with: npm test -- 83-village-football)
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

    const free = () => { for (const k in keys) keys[k] = false; };
    const run = (s) => { for (let i = 0; i < Math.round(s * 120) && game.state === 'playing'; i++) updateGame(STEP); };
    const clear = () => { S.players.forEach((p) => { if (p !== S.ctl[0] && !p.keeper) { p.x = 40; p.y = p.team ? 60 + p.n * 30 : 500 + p.n * 14; p.stun = 99; } }); };

    // ---------- Kick-off, running, passing, shooting ----------
    startLevel(0);
    ok(S.players.length === 10 && S.players.filter((p) => p.keeper).length === 2 && S.ball.owner === S.ctl[0], 'five a side, and you kick off');
    clear(); let p = S.ctl[0]; let y0 = p.y; keys.up = true; run(0.4); free(); ok(y0 - p.y > 35 && S.ball.owner === p && S.ball.y < p.y, 'arrows run with the ball');
    startLevel(0); p = S.ctl[0]; run(0.1); press('Shift'); ok(!S.ball.owner && S.ctl[0] !== p, 'Shift passes to a team-mate');
    run(1); ok(S.ball.owner && S.ball.owner.team === 0, 'and the pass arrives');
    startLevel(0); clear(); p = S.ctl[0]; p.x = 240; p.y = 180; run(0.05); press(' '); run(0.2); ok(S.charge[0] > 0.1, 'holding Space builds power');
    document.dispatchEvent(new KeyboardEvent('keyup', { key: ' ' })); run(0.05); ok(!S.ball.owner && S.ball.vy < -200 && S.shots[0] === 1, 'letting go shoots at goal');
    startLevel(0); clear(); S.ball.owner = null; Object.assign(S.ball, { x: 240, y: TOP + 20, vx: 0, vy: -300 }); S.players[5].x = 60; run(0.2);
    ok(S.score[0] === 1 && hudValues()[0][1] === 1, 'a ball in the net is a goal');
    run(1.6); ok(S.ball.owner && S.ball.owner.team === 1, 'the others kick off next');
    startLevel(9); S.ball.owner = null; const k = S.players[5]; Object.assign(S.ball, { x: k.x, y: k.y + 30, vx: 0, vy: -250 }); run(0.3);
    ok(S.ball.owner === k && S.score[0] === 0, 'the keeper saves');
    startLevel(0); p = S.ctl[0]; S.ball.owner = null; Object.assign(S.ball, { x: LEFT + 10, y: 300, vx: -200, vy: 0 }); run(0.2); ok(S.ball.vx > 0, 'the fence bounces the ball back');
    startLevel(0); clear(); const foe = S.players[8]; p = S.ctl[0]; take(foe); foe.stun = 99; foe.x = 240; foe.y = 300; p.x = 240; p.y = 350; run(0.05);
    press(' '); run(0.3); free(); ok(S.ball.owner && S.ball.owner.team === 0, 'a tackle wins the ball');
    startLevel(0); clear(); p = S.ctl[0]; onPointer('down', 240, 20); ok(!S.ball.owner && S.ball.vy < 0, 'a tap on the goal shoots');

    // ---------- Full time and stars ----------
    ok(starsFor(1, 0) === 2 && starsFor(3, 0) === 3 && starsFor(3, 1) === 2 && starsFor(2, 1) === 1 && starsFor(1, 1) === 0 && starsFor(0, 2) === 0, 'stars: win, by two, nothing conceded');
    startLevel(0); S.time = 0.01; run(0.05); ok(S.golden && game.state === 'playing', 'level scores give a golden goal');
    run(2); goal(0); ok(game.result && game.result.won, 'and the golden goal wins it');
    startLevel(0); S.score = [0, 2]; S.time = 0.01; run(0.05); ok(game.result && !game.result.won, 'fewer goals loses');

    // ---------- Two players ----------
    startExtra(); ok(S.two && document.body.classList.contains('two') && $('hud-level').textContent === '2 players', 'two players starts');
    let a = S.ctl[0], b = S.ctl[1]; const ax = a.x, bx = b.x;
    press('d'); press('ArrowLeft'); run(0.2); ok(S.ctl[0].x > ax && b.x < bx, 'WASD and the arrows steer different players');
    free(); press('p'); ok(game.state === 'paused', 'and it pauses'); press('p');
    S.score = [2, 1]; S.time = 0.01; run(0.05); ok(game.result && game.result.title === 'Red wins!', 'the winner is named');
    ok(progress.unlocked === 1 || progress.unlocked === 2, 'a friendly match keeps the cup as it was');

    // ---------- The computer can score ----------
    let conceded = 0;
    for (let seed = 1; seed <= 3; seed++) { random = makeRandom(seed); startLevel(9); run(200); conceded += S.score[1]; }
    ok(conceded > 3, 'the champions score against a player who stands still (' + conceded + ' in 3 matches)');

    // ---------- A robot player wins the cup using only the buttons ----------
/* The robot player: uses only the buttons */
let botHold = 0;
function botStep() {
  for (const k in keys) keys[k] = false;
  if (S.freeze > 0) { botHold = 0; return; }
  const p = S.ctl[0], b = S.ball;
  const rivals = S.players.filter((o) => o.team === 1 && !o.keeper);
  const keeper = S.players.find((o) => o.team === 1 && o.keeper);
  const nearest = rivals.reduce((a, o) => (Math.hypot(o.x - p.x, o.y - p.y) < Math.hypot(a.x - p.x, a.y - p.y) ? o : a));
  const steer = (x, y) => {
    if (x - p.x > 6) keys.right = true; else if (p.x - x > 6) keys.left = true;
    if (y - p.y > 6) keys.down = true; else if (p.y - y > 6) keys.up = true;
  };
  if (b.owner === p) {
    const dist = Math.hypot(W / 2 - p.x, p.y - TOP);
    const gap = Math.hypot(nearest.x - p.x, nearest.y - p.y);
    if (botHold > 0 || dist < 190) {                     // shoot at the far corner
      keys[keeper.x > W / 2 ? 'left' : 'right'] = true;
      botHold++;
      if (botHold < 6) keys.fire = true; else botHold = 0;
      return;
    }
    const front = gap < 60 && nearest.y < p.y + 10;
    if (front) {
      const mate = bestMate(p, 0, -1);
      if (mate && mate.y < p.y - 40 && room(p, mate, 0) > 30) { keys.up = true; onPress('pass'); return; }
      steer(p.x + (p.x > nearest.x ? 100 : -100), p.y - 40);
    } else steer(W / 2 + (p.x > W / 2 ? 60 : -60), TOP);
    return;
  }
  botHold = 0;
  steer(b.x + b.vx * 0.2, b.y + b.vy * 0.2);
  if (b.owner && b.owner.team === 1 && !b.owner.keeper && Math.hypot(b.x - p.x, b.y - p.y) < 30) onPress('fire');
}
function botPlay(i) {
  startLevel(i);
  botHold = 0;
  for (let n = 0; n < 400 * 120 && game.state === 'playing'; n++) { if (n % 6 === 0) botStep(); updateGame(STEP); }
  for (const k in keys) keys[k] = false;
  return game.result;
}

    for (let l = 0; l < 10; l++) {
      let r = null, seed = 0;
      while (seed < 6 && !(r && r.won)) { random = makeRandom(++seed); r = botPlay(l); }
      ok(r && r.won, `match ${l + 1} can be won (${S.score[0]}-${S.score[1]}, ${r ? r.stars : 0} stars, seed ${seed})`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
