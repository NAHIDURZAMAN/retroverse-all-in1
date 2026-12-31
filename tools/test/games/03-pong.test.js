(async function () {
  try {
    localStorage.clear();
    const L = () => state.left, R = () => state.right, B = () => state.ball;
    ok(state.phase === 'menu' && !menuOverlay.hidden, 'starts on the menu');
    press('Enter', canvas);
    ok(state.phase === 'serve' && menuOverlay.hidden, 'Enter starts a match (serve phase)');
    // --- serve ---
    update(SERVE_DELAY + 0.05);
    ok(state.phase === 'playing' && Math.abs(Math.hypot(B().vx, B().vy) - BALL_START_SPEED) < 0.01, 'ball served after delay at start speed');
    // --- paddle collision geometry ---
    L().y = 200; B().x = L().x + PADDLE_W + BALL_R - 1; B().y = 245;
    ok(ballHitsPaddle(L()), 'circle overlapping paddle face = hit');
    B().x = L().x + PADDLE_W + BALL_R + 1; ok(!ballHitsPaddle(L()), 'circle just in front = no hit');
    B().x = L().x + PADDLE_W + 4; B().y = 200 - BALL_R - 1; ok(!ballHitsPaddle(L()), 'circle just above paddle = no hit');
    B().y = 200 - 3; B().x = L().x + PADDLE_W + 3; ok(ballHitsPaddle(L()), 'circle touching the corner = hit');
    // --- bounce angles ---
    B().speed = 400; B().y = 245; bounceOffPaddle(L(), 1);
    ok(Math.abs(B().vy) < 1e-9 && B().vx > 0, 'centre hit goes straight back');
    ok(Math.abs(B().speed - 400 * BALL_SPEED_UP) < 1e-9, 'ball speeds up 6% on a hit');
    B().y = 200; bounceOffPaddle(L(), 1);
    ok(B().vy < 0 && Math.abs(Math.atan2(-B().vy, B().vx) - MAX_BOUNCE_ANGLE) < 1e-9, 'top-edge hit leaves at the max angle upwards');
    B().speed = BALL_MAX_SPEED; bounceOffPaddle(L(), 1); ok(B().speed === BALL_MAX_SPEED, 'speed is capped');
    // --- walls ---
    state.phase = 'playing'; Object.assign(B(), { x: 400, y: BALL_R + 2, vx: 100, vy: -300 }); moveBall(0.02);
    ok(B().vy > 0 && B().y >= BALL_R, 'ball bounces off the top edge');
    Object.assign(B(), { x: 400, y: H - BALL_R - 2, vx: 100, vy: 300 }); moveBall(0.02);
    ok(B().vy < 0 && B().y <= H - BALL_R, 'ball bounces off the bottom edge');
    // --- no tunnelling at max speed and max dt ---
    L().y = 200; Object.assign(B(), { x: L().x + PADDLE_W + BALL_R + 30, y: 245, vx: -BALL_MAX_SPEED, vy: 0, speed: BALL_MAX_SPEED });
    moveBall(0.05);
    ok(B().vx > 0 && state.phase === 'playing', 'fastest ball cannot pass through the paddle');
    // --- scoring ---
    L().score = 0; R().score = 0; L().y = 0;
    Object.assign(B(), { x: 5, y: 450, vx: -500, vy: 0 }); moveBall(0.05);
    ok(R().score === 1 && state.phase === 'serve' && state.serveDirection === -1, 'miss on the left: point to right, serve goes to the left player');
    state.phase = 'playing'; R().y = 0; Object.assign(B(), { x: W - 5, y: 450, vx: 500, vy: 0 }); moveBall(0.05);
    ok(L().score === 1 && state.serveDirection === 1, 'miss on the right: point to left');
    // --- prediction ---
    let good = 0;
    for (let i = 0; i < 50; i++) {
      Object.assign(B(), { x: 100 + Math.random() * 300, y: 20 + Math.random() * 460, vx: 300 + Math.random() * 400, vy: (Math.random() * 2 - 1) * 900 });
      const predicted = predictBallY();
      // brute-force simulation
      let x = B().x, y = B().y, vy = B().vy; const dt = 1 / 20000;
      while (x < R().x - BALL_R) { x += B().vx * dt; y += vy * dt; if (y < BALL_R) { y = 2 * BALL_R - y; vy = -vy; } if (y > H - BALL_R) { y = 2 * (H - BALL_R) - y; vy = -vy; } }
      if (Math.abs(y - predicted) < 1.5) good++;
    }
    ok(good === 50, 'CPU prediction matches simulated bounces (' + good + '/50)');
    // --- CPU returns shots ---
    function cpuReturnRate(level, trials) {
      state.difficulty = level; state.mode = 'cpu'; let returned = 0;
      for (let t = 0; t < trials; t++) {
        L().score = 0; R().score = 0; R().y = (H - PADDLE_H) / 2; state.ai.timer = 0;
        const angle = (Math.random() * 2 - 1) * MAX_BOUNCE_ANGLE, sp = 450;
        Object.assign(B(), { x: L().x + 40, y: 60 + Math.random() * 380, vx: Math.cos(angle) * sp, vy: Math.sin(angle) * sp, speed: sp });
        state.ai.error = (Math.random() * 2 - 1) * AI_LEVELS[level].error; state.phase = 'playing';
        for (let s = 0; s < 2000 && state.phase === 'playing' && B().vx > 0; s++) update(1 / 120);
        if (state.phase === 'playing' && B().vx < 0) returned++;
      }
      return returned;
    }
    const hard = cpuReturnRate('hard', 40), easy = cpuReturnRate('easy', 40);
    ok(hard >= 37, 'hard CPU returns almost every shot (' + hard + '/40)');
    ok(easy < hard, 'easy CPU misses more (' + easy + '/40)');
    // --- keyboard paddle ---
    state.mode = 'cpu'; startMatch(); L().y = 100;
    press('s', canvas); update(0.1);
    ok(Math.abs(L().y - (100 + PADDLE_SPEED * 0.1)) < 0.01, 'holding S moves the paddle down at paddle speed');
    document.dispatchEvent(new KeyboardEvent('keyup', { key: 's', bubbles: true })); const y1 = L().y; update(0.1);
    ok(L().y === y1, 'releasing the key stops the paddle');
    press('ArrowUp', canvas); update(0.1); ok(L().y < y1, '1P mode: arrow keys move the left paddle');
    document.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowUp', bubbles: true }));
    L().y = 0; press('w', canvas); update(0.5); ok(L().y === 0, 'paddle stays on the table');
    document.dispatchEvent(new KeyboardEvent('keyup', { key: 'w', bubbles: true }));
    // --- mouse ---
    const rect = canvas.getBoundingClientRect();
    canvas.dispatchEvent(new PointerEvent('pointermove', { clientX: rect.left + 50, clientY: rect.top + rect.height * 0.8, pointerType: 'mouse', bubbles: true }));
    ok(Math.abs(L().targetY - 400) < 1, 'mouse position converted to table units');
    update(0.5); ok(Math.abs(L().y + PADDLE_H / 2 - 400) < 1, 'paddle follows the mouse');
    // --- pause ---
    state.phase = 'playing'; Object.assign(B(), { x: 400, y: 250, vx: 300, vy: 0 });
    press('p', canvas); ok(state.phase === 'paused' && !pauseOverlay.hidden, 'P pauses');
    update(0.5); ok(B().x === 400, 'ball frozen while paused');
    press(' ', document.getElementById('resume-btn')); ok(state.phase === 'playing' && pauseOverlay.hidden, 'Space resumes');
    // --- 2 players ---
    press('Escape'); ok(state.phase === 'menu', 'Esc opens the menu');
    document.querySelector('input[name=mode][value=pvp]').click(); document.querySelector('input[name=target][value="5"]').click();
    ok(difficultyGroup.hidden, 'CPU difficulty hidden in 2P');
    clickEl(document.getElementById('start-btn'));
    ok(state.mode === 'pvp' && state.target === 5, '2P match with 5 points');
    R().y = 100; L().y = 100; press('ArrowDown', canvas); update(0.1);
    ok(R().y > 100 && L().y === 100, '2P: arrows move the right paddle only');
    document.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowDown', bubbles: true }));
    canvas.dispatchEvent(new PointerEvent('pointerdown', { clientX: rect.right - 30, clientY: rect.top + rect.height * 0.2, pointerType: 'touch', buttons: 1, bubbles: true }));
    ok(R().targetY !== null && Math.abs(R().targetY - 100) < 1, '2P: touch on the right half steers the right paddle');
    // --- match end ---
    state.phase = 'playing'; L().score = 4; R().y = 0; Object.assign(B(), { x: W - 5, y: 450, vx: 500, vy: 0 }); moveBall(0.05);
    ok(state.phase === 'over' && state.winner === L(), 'reaching the target wins the match');
    await sleep(1200);
    ok(!gameOverOverlay.hidden && document.getElementById('winner-text').textContent === 'Player 1 Wins!' && document.getElementById('final-score').textContent === '5 – 0', 'match-over screen');
    press('Enter', canvas); ok(state.phase === 'serve' && L().score === 0 && R().score === 0, 'Enter = rematch with scores reset');
    press('r'); ok(state.phase === 'serve', 'R restarts');
    ok(JSON.parse(localStorage.getItem(STORAGE_KEY)).target === 5, 'settings saved');
    press('m'); ok(!state.soundOn && soundButton.textContent === 'Sound: Off', 'M mutes'); press('m');
    // --- real-time loop ---
    state.phase = 'playing'; Object.assign(B(), { x: 400, y: 250, vx: 300, vy: 0 }); await sleep(300);
    ok(B().x > 430, 'real-time loop moves the ball (phase ' + state.phase + ', x ' + Math.round(B().x) + ', focus ' + document.hasFocus() + ')');
    // --- level mode ---
    ok(CAMPAIGN.length === 50 && TIERS.length === 8 && TIERS[0][1] === 1 && TIERS[7][2] === 50 && TIERS.every((t, i) => i === 0 || t[1] === TIERS[i - 1][2] + 1), '50 levels in 8 tiers');
    ok(new Set(CAMPAIGN.map(l => l.name)).size === 50, 'level names are unique');
    ok(new Set(CAMPAIGN.map(l => JSON.stringify(Object.assign({}, l, { name: 0, n: 0, speed: 0 })))).size === 50, 'no two levels differ only by a number');
    const oldSettings = localStorage.getItem(STORAGE_KEY);
    openMenu(); clickEl(document.getElementById('levels-btn'));
    const tiles = () => [...document.querySelectorAll('.level-tile')];
    ok(!levelScreen.hidden && tiles().length === 50 && tiles().filter(b => !b.disabled).length === 1, 'level screen: 50 tiles, only level 1 open');
    ok(tiles().every(b => b.getBoundingClientRect().height >= 44 && b.getBoundingClientRect().width >= 44), 'tiles are at least 44px');
    ok(levelScreen.scrollWidth <= levelScreen.clientWidth, 'level screen has no sideways scroll');
    press('Enter', document.body); ok(state.phase === 'levels', 'Enter on the level screen does not start a quick match');
    clickEl(tiles()[0]); ok(run && run.n === 1 && state.phase === 'playing' && !goalLine.hidden, 'tile starts level 1');
    press('p'); ok(state.phase === 'paused', 'level pauses'); press('p');
    press('r'); ok(run && run.n === 1 && run.t === 0, 'R restarts the level');
    // losing: a paddle that never moves out of the corner
    startLevel(4);
    for (let i = 0; i < 60 * 120 && state.phase === 'playing'; i++) { state.left.y = run.balls[0].y > H / 2 ? 0 : H - state.left.h; state.left.targetY = null; update(1 / 60); }
    ok(state.phase === 'over' && !lastResult.won && !localStorage.getItem(PROGRESS_KEY), 'missing every ball fails the level and saves nothing');

    // --- robot player: proves every level can be won ---
    const realRandom = Math.random;
    let seed = 1;
    Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    // copy only what a look-ahead can change (fast)
    const copyRun = () => Object.assign({}, run, { items: run.items.map(i => Object.assign({}, i)) });
    function arrival(ball) {
      const c = copyRun(), p = Object.assign({}, ball), face = state.left.x + PADDLE_W + BALL_R;
      for (let i = 0; i < 1200 && !(p.vx < 0 && p.x <= face); i++) stepLevelBall(c, p, 1 / 150, run.t + i / 150);
      return p.y;
    }
    // Try several places on the paddle and keep the return that does the most
    function chooseOffset(ball, y) {
      let best = 0, bestScore = -Infinity;
      const hp = run.items.reduce((s, i) => s + i.hp, 0);
      for (const off of [-0.92, -0.75, -0.55, -0.35, -0.15, 0, 0.15, 0.35, 0.55, 0.75, 0.92]) {
        const c = copyRun(), p = Object.assign({}, ball, { y });
        returnBall(p, { x: state.left.x, y: y - off * state.left.h / 2 - state.left.h / 2, h: state.left.h }, 1);
        let i = 0;
        for (; i < 900 && !(p.vx > 0 && p.x >= state.right.x - BALL_R) && !(p.vx < 0 && p.x < 60); i++) stepLevelBall(c, p, 1 / 150, run.t + i / 150);
        let score = (hp - c.items.reduce((s, it) => s + it.hp, 0)) * 1000;
        if (run.rival && p.x >= state.right.x - BALL_R - 1) score += Math.abs(p.y - (state.right.y + state.right.h / 2));
        score += Math.random();
        if (score > bestScore) { bestScore = score; best = off; }
      }
      return best;
    }
    function playLevel(n) {
      startLevel(n);
      const plans = new Map();
      for (let f = 0; f < 60 * 400 && state.phase === 'playing'; f++) {
        let ball = null, eta = Infinity;
        for (const b of run.balls) if (b.wait <= 0 && b.vx < 0 && b.x > 30) { const e = (b.x - 42) / -b.vx; if (e < eta) { eta = e; ball = b; } }
        if (ball) {
          let plan = plans.get(ball);
          if (!plan || f - plan.f > 12) {
            const y = arrival(ball);
            const off = plan && plan.off !== undefined && Math.sign(plan.vx) === Math.sign(ball.vx) ? plan.off : chooseOffset(ball, y);
            plan = { f, y, off, vx: ball.vx };
            plans.set(ball, plan);
          }
          const want = plan.y - plan.off * state.left.h / 2;
          steerLevel(CAMPAIGN[n - 1].mirror ? H - want : want); // the same call a finger makes
        } else plans.clear();
        update(1 / 60);
      }
      return state.phase === 'over' && lastResult.won;
    }
    const failed = [], starsWon = [];
    for (let n = 1; n <= 50; n++) {
      let won = false;
      for (let attempt = 1; attempt <= 4 && !won; attempt++) { seed = n * 1000 + attempt; won = playLevel(n); }
      if (!won) failed.push(n + ':' + CAMPAIGN[n - 1].name + ' ' + JSON.stringify({ t: Math.round(run.t), pts: run.points, miss: run.misses, rally: run.rally, hp: run.items.map(i => i.hp) }));
      else starsWon.push(lastResult.stars);
      clearTimeout(overTimer);
    }
    Math.random = realRandom;
    ok(failed.length === 0, 'robot wins all 50 levels ' + failed.join(' | '));
    let save = JSON.parse(localStorage.getItem(PROGRESS_KEY));
    ok(save.version === 1 && save.unlocked === 50 && Object.keys(save.levels).length === 50 && save.levels[50].stars >= 1 && save.levels[50].best > 0, 'progress saved: unlocked, stars and best time');
    ok(localStorage.getItem(STORAGE_KEY) === oldSettings, 'level play leaves the old settings save alone');
    // unlocking and the result screen
    localStorage.removeItem(PROGRESS_KEY); startLevel(1); run.points = 99; update(1 / 60); await sleep(900);
    ok(!resultOverlay.hidden && readProgress().unlocked === 2, 'winning shows the result and unlocks level 2');
    press('Enter', canvas); ok(run && run.n === 2, 'Enter goes to the next level');
    localStorage.setItem(PROGRESS_KEY, JSON.stringify({ version: 1, unlocked: 10, levels: { 9: { stars: 2, best: 5 } } }));
    openLevels(); ok(tiles().filter(b => !b.disabled).length === 10 && tiles()[8].textContent === '9★★☆', 'a save with fewer levels still loads');
    press('Escape'); ok(state.phase === 'menu' && levelScreen.hidden, 'Esc leaves the level screen');
  } catch (e) { ok(false, 'EXCEPTION ' + e.stack); }
  finish();
})();
