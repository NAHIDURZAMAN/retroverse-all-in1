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
  } catch (e) { ok(false, 'EXCEPTION ' + e.stack); }
  finish();
})();
