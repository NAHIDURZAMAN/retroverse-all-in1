/* Noggin Kick: side-view head football. Seats 0 and 2 defend the left goal, 1 and 3 the right. */
(function () {
  'use strict';
  const W = 520, H = 520, FLOOR = 450, GOAL_W = 56, GOAL_TOP = 290, HEAD = 30, BALL = 17, TIME = 100, EXTRA = 40, TARGET = 5;
  const r2 = (v) => Math.round(v * 100) / 100;
  const side = (i) => i % 2;
  const dirOf = (i) => (side(i) ? -1 : 1);

  function kickoff(s) {
    s.players.forEach((p, i) => {
      const x = [130, 390, 205, 315][i];
      Object.assign(p, { x, y: FLOOR, vx: 0, vy: 0, kick: 0, cool: 0 });
    });
    s.ball = { x: W / 2, y: 150, vx: 0, vy: 0 };
    s.wait = 1.5;
    s.still = 0;
  }
  /* Push the ball off a circle that is moving at (vx, vy). */
  function bounce(b, x, y, r, vx, vy) {
    let dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy);
    if (d >= r + BALL) return false;
    if (d < 0.01) { dx = 0; dy = -1; d = 1; }
    const nx = dx / d, ny = dy / d, into = (b.vx - vx) * nx + (b.vy - vy) * ny;
    b.x = x + nx * (r + BALL); b.y = y + ny * (r + BALL);
    if (into < 0) { b.vx -= 1.75 * into * nx; b.vy -= 1.75 * into * ny; }
    return true;
  }
  function ballStep(s, dt) {
    const b = s.ball;
    b.vy += 700 * dt;
    b.x += b.vx * dt; b.y += b.vy * dt;
    b.vx *= 1 - 0.25 * dt;
    if (b.y > FLOOR - BALL) { b.y = FLOOR - BALL; b.vy = b.vy > 90 ? -b.vy * 0.72 : 0; b.vx *= 1 - 0.8 * dt; }
    if (b.y < BALL) { b.y = BALL; b.vy = Math.abs(b.vy) * 0.7; }
    if (b.x < BALL) { b.x = BALL; b.vx = Math.abs(b.vx) * 0.7; }
    if (b.x > W - BALL) { b.x = W - BALL; b.vx = -Math.abs(b.vx) * 0.7; }
    /* Crossbars, and the net above them slopes so the ball cannot rest there. */
    for (const [post, push] of [[GOAL_W, 1], [W - GOAL_W, -1]]) {
      const x = push > 0 ? Math.min(b.x, post) : Math.max(b.x, post);
      if (bounce(b, x, GOAL_TOP, 5, 0, 0)) b.vx += push * 130 * dt * 8;
    }
    for (const p of s.players) {
      bounce(b, p.x, p.y - 52, HEAD, p.vx, p.vy);
      bounce(b, p.x, p.y - 14, 14, p.vx, p.vy);
    }
    const speed = Math.hypot(b.vx, b.vy);
    if (speed > 720) { b.vx *= 720 / speed; b.vy *= 720 / speed; }
  }

  window.Arena.game({
    id: 'head-ball', width: W, height: H,
    controls: { stick: true, buttons: [{ id: 'b', label: 'Kick', key: 'e' }, { id: 'a', label: 'Jump', key: ' ' }] },
    help: 'Head or kick the ball into the other goal. First to 5, or most goals.',
    setup(n) {
      const s = { time: TIME, extra: false, score: [0, 0], players: [], wait: 0, flash: 0, scorer: 0 };
      for (let i = 0; i < n; i++) s.players.push({});
      kickoff(s);
      return s;
    },
    step(s, dt, inputs, api) {
      s.flash = r2(Math.max(0, s.flash - dt));
      if (s.wait > 0) { s.wait = r2(s.wait - dt); return; }
      s.time = r2(s.time - dt);
      s.players.forEach((p, i) => {
        const input = inputs[i];
        p.cool = Math.max(0, p.cool - dt); p.kick = Math.max(0, p.kick - dt);
        p.vx = input.x * 220;
        if ((input.pressed.a || input.y < -0.7) && p.y >= FLOOR) p.vy = -470;
        p.vy += 1200 * dt;
        p.x = api.clamp(p.x + p.vx * dt, HEAD - 6, W - HEAD + 6);
        p.y += p.vy * dt;
        if (p.y >= FLOOR) { p.y = FLOOR; p.vy = 0; }
        if (input.pressed.b && p.cool <= 0) {
          p.kick = 0.22; p.cool = 0.45;
          const b = s.ball, dir = dirOf(i), ahead = (b.x - p.x) * dir;
          if (ahead > -12 && ahead < 76 && b.y > p.y - 70 && b.y < p.y + 6) { b.vx = dir * 430; b.vy = -370; }
        }
      });
      /* Players cannot stand inside each other. */
      for (let i = 0; i < s.players.length; i++) {
        for (let j = i + 1; j < s.players.length; j++) {
          const p = s.players[i], q = s.players[j], dx = q.x - p.x;
          if (Math.abs(dx) < 42 && Math.abs(q.y - p.y) < 60) { const push = (42 - Math.abs(dx)) / 2 * (dx < 0 ? -1 : 1); p.x -= push; q.x += push; }
        }
      }
      for (let k = 0; k < 3; k++) ballStep(s, dt / 3);
      const b = s.ball;
      s.still = Math.hypot(b.vx, b.vy) < 25 ? r2(s.still + dt) : 0;
      if (s.still > 3) { b.vy = -350; b.vx = api.random(-200, 200); s.still = 0; }
      for (const p of s.players) for (const k of ['x', 'y', 'vx', 'vy', 'kick', 'cool']) p[k] = r2(p[k]);
      for (const k of ['x', 'y', 'vx', 'vy']) b[k] = r2(b[k]);
      let goal = -1;
      if (b.y > GOAL_TOP + 6 && b.x < GOAL_W - 8) goal = 1;
      else if (b.y > GOAL_TOP + 6 && b.x > W - GOAL_W + 8) goal = 0;
      if (goal >= 0) {
        s.score[goal]++;
        s.flash = 1.5;
        s.scorer = goal;
        kickoff(s);
      }
      const [a, c] = s.score;
      const team = (t) => s.players.map((p, i) => i).filter((i) => side(i) === t);
      if (a >= TARGET || c >= TARGET || (s.extra && a !== c)) s.winner = team(a > c ? 0 : 1);
      else if (s.time <= 0) {
        if (a !== c) s.winner = team(a > c ? 0 : 1);
        else if (!s.extra) { s.extra = true; s.time = EXTRA; } else s.winner = -1;
      }
    },
    bot(s, seat) {
      const p = s.players[seat], b = s.ball, dir = dirOf(seat), want = b.x - dir * 30;
      const close = Math.abs(b.x - p.x) < 70;
      const pressed = {};
      if (close && b.y < p.y - 80 && b.y > p.y - 190) pressed.a = true;
      if (close && b.y > p.y - 70) pressed.b = true;
      return { x: Math.max(-0.85, Math.min(0.85, (want - p.x) / 30)), y: 0, pressed };
    },
    draw(c, s, seat, api) {
      const sky = c.createLinearGradient(0, 0, 0, FLOOR);
      sky.addColorStop(0, '#171345'); sky.addColorStop(1, '#4a3a8c');
      c.fillStyle = sky;
      c.fillRect(0, 0, W, H);
      for (let row = 0; row < 4; row++) for (let i = 0; i < 21; i++) api.circle(c, i * 26 + (row % 2) * 13, 170 + row * 24 + (s.flash > 0 ? Math.sin(api.time * 14 + i + row) * 5 : 0), 9, api.colours[(i * 7 + row * 3) % 10] + '55');
      c.fillStyle = '#2f9e54';
      c.fillRect(0, FLOOR, W, H - FLOOR);
      c.fillStyle = '#38b362';
      for (let x = 0; x < W; x += 80) c.fillRect(x, FLOOR, 40, H - FLOOR);
      c.fillStyle = '#fff';
      c.fillRect(W / 2 - 2, FLOOR, 4, H - FLOOR);
      for (const [x, t] of [[0, 0], [W - GOAL_W, 1]]) {
        c.strokeStyle = 'rgba(255,255,255,.35)';
        c.lineWidth = 1.5;
        for (let k = 0; k <= GOAL_W; k += 14) { c.beginPath(); c.moveTo(x + k, GOAL_TOP); c.lineTo(x + k, FLOOR); c.stroke(); }
        for (let y = GOAL_TOP; y <= FLOOR; y += 16) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + GOAL_W, y); c.stroke(); }
        c.fillStyle = '#fff';
        c.fillRect(x, GOAL_TOP - 5, GOAL_W, 10);
        api.circle(c, t ? x : x + GOAL_W, GOAL_TOP, 7, '#fff');
      }
      /* Scoreboard: each team in its first player's colour. */
      c.fillStyle = 'rgba(0,0,0,.45)';
      c.fillRect(110, 16, 300, 82);
      for (const t of [0, 1]) {
        const x = t ? 350 : 170;
        api.text(c, String(s.score[t]), x, 48, 46, api.colours[t]);
        api.text(c, s.players.map((p, i) => i).filter((i) => side(i) === t).map((i) => (i === seat ? 'You' : api.names[i])).join(' & '), x, 82, 15);
      }
      api.text(c, String(Math.max(0, Math.ceil(s.time))), W / 2, 48, 30, '#ffd479');
      if (s.extra) api.text(c, 'golden goal', W / 2, 74, 13, '#ffd479');
      s.players.forEach((p, i) => {
        const dir = dirOf(i), col = api.colours[i], swing = p.kick > 0 ? Math.sin((p.kick / 0.22) * Math.PI) : 0;
        api.circle(c, p.x, FLOOR + 6, 24, 'rgba(0,0,0,.25)');
        c.fillStyle = col;
        c.fillRect(p.x - 13, p.y - 30, 26, 20);
        c.fillStyle = '#17142a';
        c.fillRect(p.x - 18, p.y - 11, 15, 11);
        c.save();
        c.translate(p.x + dir * 8, p.y - 16);
        c.rotate(-dir * swing * 1.3);
        c.fillRect(dir > 0 ? -4 : -18, 6 + swing * 4, 22, 11);
        c.restore();
        api.circle(c, p.x, p.y - 52, HEAD, col);
        api.circle(c, p.x + dir * 12, p.y - 58, 9, '#fff');
        api.circle(c, p.x + dir * 15, p.y - 58, 4.5, '#17142a');
        c.strokeStyle = '#17142a';
        c.lineWidth = 3;
        c.beginPath(); c.arc(p.x + dir * 8, p.y - 45, 9, 0.2 * Math.PI, 0.8 * Math.PI); c.stroke();
        api.text(c, i === seat ? '▼ You' : api.names[i], p.x, p.y - 96, 16, i === seat ? '#ffd479' : '#fff');
      });
      api.circle(c, s.ball.x, s.ball.y, BALL, '#fff');
      for (let k = 0; k < 5; k++) api.circle(c, s.ball.x + Math.cos(s.ball.x / 20 + k * 1.256) * 11, s.ball.y + Math.sin(s.ball.x / 20 + k * 1.256) * 11, 3.5, '#17142a');
      api.circle(c, s.ball.x, s.ball.y, 5, '#17142a');
      if (s.flash > 0) api.text(c, 'GOAL!', W / 2, 140, 60, api.colours[s.scorer]);
      else if (s.wait > 0) api.text(c, 'Ready…', W / 2, 130, 34);
    },
    status(s, seat) {
      const me = seat >= 0 && s.players[seat] ? `  ·  you shoot ${side(seat) ? '◀' : '▶'}` : '';
      return `${s.score[0]} – ${s.score[1]}  ·  ${Math.max(0, Math.ceil(s.time))}s${me}`;
    },
  });
})();
