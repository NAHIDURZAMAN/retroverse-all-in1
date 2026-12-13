(async function () {
  try {
    localStorage.clear(); state.best = 0;
    const P = () => state.paddle, B = () => state.balls[0];
    ok(state.phase === 'menu' && !menuOverlay.hidden, 'starts on the menu');
    // --- levels ---
    const counts = LEVELS.map((l, i) => buildBricks(i).length);
    ok(counts.join() === '50,40,40,60,52', 'level maps parsed into bricks: ' + counts.join());
    const lv4 = buildBricks(3);
    ok(lv4.filter(b => b.kind === 'steel').length === 18 && lv4.filter(b => b.kind === 'tough').length === 6, 'steel and tough bricks parsed');
    ok(LEVELS.every(l => l.rows.every(r => r.length === COLS)), 'every level row has 10 columns');
    ok(lv4.every(b => b.x >= 0 && b.x + b.w <= W + 0.01), 'bricks fit inside the field');
    // --- start / launch ---
    press('Enter', canvas);
    ok(state.phase === 'ready' && state.balls.length === 1 && B().stuck, 'Enter starts: ball waits on paddle');
    P().targetX = null; P().x = 100; update(0.016); ok(Math.abs(B().x - (100 + P().w / 2)) < 0.01, 'ball rides on the paddle');
    press(' ', canvas); ok(state.phase === 'playing' && !B().stuck && B().vy < 0, 'Space launches upwards');
    ok(Math.abs(Math.hypot(B().vx, B().vy) - BALL_SPEED_START) < 1e-6, 'launch speed = level speed');
    // --- paddle bounce angles ---
    P().x = 200; P().w = PADDLE_W;
    Object.assign(B(), { x: 200 + PADDLE_W / 2, y: PADDLE_Y - 3, vx: 0, vy: 300, speed: 300 }); bounceOffPaddle(B());
    ok(Math.abs(B().vx) < 1e-9 && B().vy < 0, 'centre of paddle: straight up');
    Object.assign(B(), { x: 200 + PADDLE_W, y: PADDLE_Y - 3, vx: 0, vy: 300 }); bounceOffPaddle(B());
    ok(Math.abs(Math.atan2(B().vx, -B().vy) - MAX_PADDLE_ANGLE) < 1e-9, 'right edge: 60° to the right');
    ok(Math.abs(B().vy) >= 0.49 * B().speed, 'ball always keeps a good vertical speed');
    // --- brick side detection ---
    const brick = { x: 200, y: 200, w: BRICK_W, h: BRICK_H };
    let ball = { x: 200 - BALL_R + 1, y: 210, vx: 200, vy: 50 }; bounceOffBrick(ball, brick, 200 - BALL_R - 1, 210);
    ok(ball.vx < 0 && ball.vy > 0, 'hit on the left side flips horizontal speed');
    ball = { x: 215, y: 200 + BRICK_H + BALL_R - 1, vx: 50, vy: -200 }; bounceOffBrick(ball, brick, 215, 200 + BRICK_H + BALL_R + 1);
    ok(ball.vy > 0 && ball.vx > 0, 'hit on the bottom flips vertical speed');
    ball = { x: 215, y: 200 - BALL_R + 1, vx: 50, vy: 200 }; bounceOffBrick(ball, brick, 215, 200 - BALL_R - 1);
    ok(ball.vy < 0, 'hit on the top flips vertical speed');
    ball = { x: 197, y: 197, vx: 100, vy: 100 }; bounceOffBrick(ball, brick, 195, 194);
    ok(ball.vy < 0 && ball.vx > 0, 'corner hit (more above than beside) flips vertical');
    // --- brick hits, hp, combo ---
    state.bricks = buildBricks(3); state.score = 0; state.combo = 0;
    const steel = state.bricks.find(b => b.kind === 'steel'); const n0 = state.bricks.length;
    hitBrick(steel, B()); hitBrick(steel, B());
    ok(state.bricks.length === n0 && steel.hp === 1 && state.score === 0, 'steel survives two hits, no points yet');
    hitBrick(steel, B()); ok(state.bricks.length === n0 - 1 && state.score === 50, 'steel breaks on hit 3 for 50 points');
    const normals = state.bricks.filter(b => b.kind === 'normal');
    hitBrick(normals[0], B()); hitBrick(normals[1], B());
    ok(state.score === 50 + 10 * 2 + 10 * 3, 'combo multiplies points (x2, x3)');
    Object.assign(B(), { x: 300, y: PADDLE_Y - 3, vx: 0, vy: 300 }); P().x = 260; bounceOffPaddle(B());
    ok(state.combo === 0, 'paddle touch resets the combo');
    // --- no tunnelling ---
    state.bricks = [{ x: 200, y: 300, w: BRICK_W, h: BRICK_H, hp: 1, maxHp: 1, kind: 'normal', color: '#f00', flash: 0 }, { x: 0, y: 60, w: 10, h: 10, hp: 9, maxHp: 9, kind: 'steel', color: '#999', flash: 0 }];
    state.balls = [{ x: 220, y: 380, vx: 0, vy: -BALL_SPEED_MAX, speed: BALL_SPEED_MAX, stuck: false }]; state.phase = 'playing';
    moveBall(state.balls[0], 0.05); moveBall(state.balls[0], 0.05); moveBall(state.balls[0], 0.05);
    ok(state.bricks.length === 1 && state.balls[0].vy > 0, 'fast ball hits the brick instead of passing through');
    // --- walls ---
    state.bricks = [{ x: 0, y: 60, w: 10, h: 10, hp: 9, maxHp: 9, kind: 'steel', color: '#999', flash: 0 }];
    Object.assign(B(), { x: W - BALL_R - 1, y: 300, vx: 300, vy: -100 }); moveBall(B(), 0.02); ok(B().vx < 0, 'right wall bounce');
    Object.assign(B(), { x: 200, y: HUD_H + BALL_R + 1, vx: 50, vy: -300 }); moveBall(B(), 0.02); ok(B().vy > 0 && B().y >= HUD_H + BALL_R, 'top bounce under the score bar');
    // --- losing a life ---
    state.lives = 3; Object.assign(B(), { x: 30, y: H - 2, vx: 0, vy: 400 }); P().x = 300; P().targetX = null;
    update(0.05); ok(state.lives === 2 && state.phase === 'ready' && B().stuck, 'ball lost: life lost, new ball on paddle');
    // --- multiball: losing one ball is fine ---
    launchBall(); state.balls.push({ x: 30, y: H - 2, vx: 0, vy: 400, speed: 400 }); Object.assign(B(), { x: 240, y: 300 });
    update(0.05); ok(state.lives === 2 && state.balls.length === 1 && state.phase === 'playing', 'losing one of several balls costs no life');
    // --- power-ups ---
    state.powerups = []; applyPowerup('W'); for (let i = 0; i < 30; i++) updatePaddle(1 / 60);
    ok(Math.abs(P().w - PADDLE_WIDE_W) < 0.01 && state.wideTimer > 14, 'W widens the paddle (smoothly)');
    state.wideTimer = 0.01; for (let i = 0; i < 30; i++) updatePaddle(1 / 60); ok(Math.abs(P().w - PADDLE_W) < 0.01, 'wide paddle wears off');
    Object.assign(B(), { x: 240, y: 300, vx: 100, vy: -300 }); B().speed = Math.hypot(100, 300);
    applyPowerup('M'); ok(state.balls.length === 3 && state.balls.every(b => Math.abs(Math.hypot(b.vx, b.vy) - b.speed) < 1e-6), 'M adds two balls at the same speed');
    const sp = B().speed; applyPowerup('S'); ok(B().speed < sp && B().speed >= BALL_SPEED_START * 0.8 - 1e-9, 'S slows the balls');
    state.lives = 5; applyPowerup('L'); ok(state.lives === 5, 'lives capped at 5'); state.lives = 2; applyPowerup('L'); ok(state.lives === 3, 'L gives a life');
    state.powerups = [{ x: P().x + P().w / 2, y: PADDLE_Y - 30, type: 'L', color: '#f00', label: '♥' }]; const l0 = state.lives;
    for (let i = 0; i < 20; i++) updatePowerups(1 / 60); ok(state.lives === l0 + 1 && state.powerups.length === 0, 'falling power-up caught by the paddle');
    state.powerups = [{ x: 5, y: H - 5, type: 'L', color: '#f00', label: '♥' }]; updatePowerups(0.2); ok(state.powerups.length === 0 && state.lives === l0 + 1, 'missed power-up disappears');
    let counts2 = { W: 0, M: 0, S: 0, L: 0 }; state.powerups = []; for (let i = 0; i < 2000; i++) spawnPowerup(0, 0); state.powerups.forEach(p => counts2[p.type]++); state.powerups = [];
    ok(counts2.L > 100 && counts2.L < 300 && counts2.W > counts2.S, 'weighted power-up drops ' + JSON.stringify(counts2));
    // --- level clear & progression ---
    state.level = 0; state.bricks = []; state.phase = 'playing'; state.balls = [{ x: 240, y: 300, vx: 0, vy: -300, speed: 300 }]; const s0 = state.score;
    update(0.016); ok(state.phase === 'levelclear' && state.score === s0 + 100 && !levelClearOverlay.hidden, 'level clear: bonus and banner');
    await sleep(2000); ok(state.phase === 'ready' && state.level === 1 && state.bricks.length === 40, 'next level loads');
    ok(Math.abs(B().speed - (BALL_SPEED_START + BALL_SPEED_PER_LEVEL)) < 1e-9, 'ball is faster on level 2');
    state.level = LEVELS.length - 1; state.bricks = []; state.phase = 'playing'; launchBall(); state.phase = 'playing'; update(0.016);
    ok(state.phase === 'won', 'clearing the last level wins');
    await sleep(1000); ok(!gameOverOverlay.hidden && document.getElementById('over-title').textContent === 'You Win!', 'victory screen');
    ok(!document.getElementById('new-best').hidden && JSON.parse(localStorage.getItem(STORAGE_KEY)).best === state.score, 'best score saved');
    // --- game over ---
    press('Enter', canvas); ok(state.phase === 'ready' && state.score === 0 && state.lives === 3 && state.level === 0, 'Enter plays again from level 1');
    state.lives = 1; launchBall(); Object.assign(B(), { x: 30, y: H - 2, vx: 0, vy: 400 }); P().x = 300; update(0.05);
    ok(state.phase === 'over', 'last life lost = game over');
    await sleep(1000); ok(document.getElementById('over-title').textContent === 'Game Over', 'game over screen');
    // --- input ---
    press('r'); ok(state.phase === 'ready', 'R restarts');
    P().x = 100; press('ArrowRight', canvas); update(0.1); ok(Math.abs(P().x - (100 + PADDLE_SPEED * 0.1)) < 0.01, 'arrow key moves the paddle');
    document.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowRight', bubbles: true }));
    P().x = W; update(0.016); ok(P().x === W - P().w, 'paddle stays inside the field');
    const rect = canvas.getBoundingClientRect();
    canvas.dispatchEvent(new PointerEvent('pointermove', { clientX: rect.left + rect.width * 0.25, clientY: rect.top + 10, pointerType: 'mouse', bubbles: true }));
    update(0.2); ok(Math.abs(P().x + P().w / 2 - W * 0.25) < 0.5, 'paddle follows the mouse');
    canvas.dispatchEvent(new PointerEvent('pointerdown', { clientX: rect.left + 50, clientY: rect.top + 300, pointerType: 'mouse', bubbles: true }));
    canvas.dispatchEvent(new PointerEvent('pointerup', { clientX: rect.left + 52, clientY: rect.top + 300, pointerType: 'mouse', bubbles: true }));
    ok(state.phase === 'playing', 'a click launches the ball');
    press('p'); ok(state.phase === 'paused' && !pauseOverlay.hidden, 'P pauses'); const bx = B().x; update(0.3); ok(B().x === bx, 'ball frozen while paused');
    press(' ', document.getElementById('resume-btn')); ok(state.phase === 'playing', 'Space resumes');
    press('Escape'); ok(state.phase === 'menu' && !menuOverlay.hidden, 'Esc opens the menu');
    press('m'); ok(!state.soundOn, 'M mutes'); press('m');
    // --- robustness: autoplay every level for a while, the ball must stay in the field ---
    let escaped = 0, progressed = 0;
    for (let lv = 0; lv < LEVELS.length; lv++) {
      startGame(); loadLevel(lv); launchBall(); const start = state.bricks.length;
      for (let i = 0; i < 120 * 40 && (state.phase === 'playing' || state.phase === 'ready'); i++) {
        if (state.phase === 'ready') launchBall();
        P().targetX = B() ? B().x : W / 2; update(1 / 120);
        for (const b of state.balls) if (b.x < BALL_R - 0.01 || b.x > W - BALL_R + 0.01 || b.y < HUD_H + BALL_R - 0.01) escaped++;
      }
      if (state.bricks.length < start) progressed++;
    }
    ok(escaped === 0, 'autoplay: balls never leave the field');
    ok(progressed === LEVELS.length, 'autoplay: bricks get broken on every level');
    clearTimeout(flowTimer); openMenu();
  } catch (e) { ok(false, 'EXCEPTION ' + e.stack); }
  finish();
})();
