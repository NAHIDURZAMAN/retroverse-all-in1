/* Obstacle Rush: a top-down party dash past spinners, sliding blocks and slime pits, over three rounds. */
(function () {
  'use strict';
  const W = 440, VH = 540, LEN = 1900, ROUNDS = 3, LIMIT = 40, R = 18, ROW = 250;
  const r2 = (v) => Math.round(v * 100) / 100;

  /* One hazard per stretch of the course, in a shuffled order. y runs from 0 (start) to -LEN (finish). */
  function course(api) {
    const kinds = ['spin', 'slide', 'pit', 'roll', 'spin', 'slide', 'pit'];
    for (let i = kinds.length - 1; i > 0; i--) { const j = api.int(i + 1); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
    return kinds.slice(0, 6).map((type, i) => {
      const y = -(i + 1) * ROW - 40, dir = api.int(2) ? 1 : -1, phase = r2(api.random(0, 6));
      if (type === 'spin') return { type, y, x: api.int(2) ? 120 : 320, len: 125, speed: r2(dir * api.random(1.4, 2)), phase };
      if (type === 'slide') return { type, y, speed: r2(api.random(1.3, 1.9)), phase, dir };
      if (type === 'roll') return { type, y, speed: Math.round(dir * api.random(130, 190)), phase };
      return { type, y, gap: Math.round(api.random(40, W - 140)) };
    });
  }
  /* The moving parts of a hazard at time t: [x, y, halfWidth, halfHeight] boxes or balls. */
  const blocks = (o, t) => [0, 1].map((k) => [W / 2 + Math.sin(t * o.speed + o.phase + k * 2.4) * (W / 2 - 62) * o.dir, o.y - 45 + k * 90, 62, 16]);
  const balls = (o, t) => [0, 1, 2].map((k) => {
    const span = W + 80, x = ((((t * o.speed + o.phase * 70 + k * (span / 3)) % span) + span) % span) - 40;
    return [x, o.y, 26];
  });

  function reset(s, api) {
    s.course = course(api);
    s.t = 0; s.go = 3; s.end = LIMIT; s.arrived = 0;
    s.players.forEach((p, i) => {
      Object.assign(p, { x: Math.round((W / (s.players.length + 1)) * (i + 1)), y: 0, check: 0, jump: 0, dive: 0, cool: 0, stun: 0, safe: 0, kx: 0, ky: 0, place: 0 });
    });
  }
  function finishRound(s) {
    const n = s.players.length;
    const list = s.players.map((p, i) => i).sort((a, b) => {
      const p = s.players[a], q = s.players[b];
      if (p.place || q.place) return (p.place || 99) - (q.place || 99);
      return p.y - q.y;
    });
    list.forEach((i, rank) => { const p = s.players[i]; p.got = p.place ? n - rank + 1 : p.y < -100 ? Math.max(0, n - rank - 1) : 0; p.score += p.got; });
    s.pause = 4;
  }
  const knock = (p, dx, dy) => { if (p.safe <= 0) { p.stun = 0.45; p.safe = 1.1; p.kx = r2(dx); p.ky = r2(dy); p.dive = 0; } };

  function move(s, p, input, dt, api) {
    p.safe = r2(Math.max(0, p.safe - dt));
    p.cool = r2(Math.max(0, p.cool - dt));
    p.jump = r2(Math.max(0, p.jump - dt));
    p.dive = r2(Math.max(0, p.dive - dt));
    if (p.stun > 0) {
      p.stun = r2(p.stun - dt);
      p.x += p.kx * dt; p.y += p.ky * dt;
    } else {
      if (input.pressed.a && p.jump <= 0 && p.cool <= 0) { p.jump = 0.55; p.cool = 0.75; }
      if (input.pressed.b && p.cool <= 0) { p.dive = 0.25; p.cool = 1.4; p.dx = r2(input.x || 0); p.dy = r2(input.x || input.y ? input.y : -1); }
      if (p.dive > 0) { p.x += p.dx * 390 * dt; p.y += p.dy * 390 * dt; } else { p.x += input.x * 175 * dt; p.y += input.y * 175 * dt; }
    }
    p.x = r2(api.clamp(p.x, R, W - R));
    p.y = r2(api.clamp(p.y, -LEN - 60, 60));
    if (p.jump > 0) return;
    for (const o of s.course) {
      if (Math.abs(p.y - o.y) > 160) continue;
      if (o.type === 'spin') {
        const a = s.t * o.speed + o.phase;
        for (const turn of [0, Math.PI]) {
          const ex = Math.cos(a + turn), ey = Math.sin(a + turn);
          const t = api.clamp((p.x - o.x) * ex + (p.y - o.y) * ey, 0, o.len);
          if (Math.hypot(p.x - o.x - ex * t, p.y - o.y - ey * t) < R + 9) knock(p, -ey * Math.sign(o.speed) * 330, ex * Math.sign(o.speed) * 330);
        }
        if (Math.hypot(p.x - o.x, p.y - o.y) < R + 18) knock(p, (p.x - o.x) * 9, (p.y - o.y) * 9);
      } else if (o.type === 'slide') {
        for (const [x, y, hw, hh] of blocks(o, s.t)) if (Math.abs(p.x - x) < hw + R - 4 && Math.abs(p.y - y) < hh + R - 4) knock(p, (p.x - x) * 3, p.y > y ? 260 : -90);
      } else if (o.type === 'roll') {
        for (const [x, y, r] of balls(o, s.t)) if (Math.hypot(p.x - x, p.y - y) < r + R - 3) knock(p, Math.sign(o.speed) * 250, 200);
      } else if (Math.abs(p.y - o.y) < 34 && !(p.x > o.gap + 6 && p.x < o.gap + 94) && p.dive <= 0) {
        p.y = p.check ? p.check : 0; p.x = r2(api.clamp(p.x, R, W - R)); p.stun = 0.7; p.kx = 0; p.ky = 0; p.safe = 1.4;
      }
    }
    /* A checkpoint just after each hazard, clear of everything. */
    for (let k = 1; k <= s.course.length; k++) {
      const flag = -k * ROW - 40 - ROW / 2;
      if (p.y <= flag && flag < p.check) p.check = flag;
    }
  }

  window.Arena.game({
    id: 'obstacle-rush', width: W, height: VH,
    controls: { stick: true, buttons: [{ id: 'b', label: 'Dive', key: 'e' }, { id: 'a', label: 'Jump', key: ' ' }] },
    help: 'Run up to the finish. Jump pits and bars. Most points after 3 rounds wins.',
    setup(n, api) {
      const s = { round: 1, pause: 0, players: [] };
      for (let i = 0; i < n; i++) s.players.push({ score: 0, got: 0 });
      reset(s, api);
      return s;
    },
    step(s, dt, inputs, api) {
      if (s.pause > 0) {
        s.pause = r2(s.pause - dt);
        if (s.pause <= 0) {
          if (s.round >= ROUNDS) {
            const best = Math.max(...s.players.map((p) => p.score));
            s.winner = s.players.map((p, i) => (p.score === best ? i : -1)).filter((i) => i >= 0);
          } else { s.round++; reset(s, api); }
        }
        return;
      }
      if (s.go > 0) { s.go = r2(s.go - dt); return; }
      s.t = r2(s.t + dt);
      s.players.forEach((p, i) => {
        if (p.place) return;
        move(s, p, inputs[i], dt, api);
        if (p.y <= -LEN) { p.place = ++s.arrived; if (s.arrived === 1) s.end = r2(Math.min(LIMIT, s.t + 10)); }
      });
      if (s.t >= s.end || s.players.every((p) => p.place)) finishRound(s);
    },
    bot(s, seat) {
      const p = s.players[seat];
      const pit = s.course.find((o) => o.type === 'pit' && p.y - o.y > 0 && p.y - o.y < 80);
      const x = pit ? Math.max(-1, Math.min(1, (pit.gap + 50 - p.x) / 30)) : Math.sin(s.t + seat) * 0.4;
      const wait = pit && Math.abs(pit.gap + 50 - p.x) > 30 && p.y - pit.y < 55;
      return { x, y: wait ? 0 : -0.9, pressed: Math.random() < 0.02 ? { a: true } : {} };
    },
    camera(s, seat) {
      const p = s.players[seat] || s.players.reduce((a, b) => (b.y < a.y ? b : a));
      return { x: 0, y: Math.max(-LEN - 130, Math.min(-VH + 110, p.y - 380)), w: W, h: VH };
    },
    draw(c, s, seat, api) {
      const cam = this.camera(s, seat), top = cam.y;
      for (let y = Math.floor(top / 80) * 80; y < top + VH; y += 80) {
        c.fillStyle = (y / 80) & 1 ? '#3a3470' : '#423b7e';
        c.fillRect(0, y, W, 80);
      }
      c.fillStyle = '#e2529f';
      c.fillRect(0, top, 6, VH); c.fillRect(W - 6, top, 6, VH);
      for (let i = 0; i < 22; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) & 1 ? '#111' : '#fff'; c.fillRect(i * 20, -LEN - 40 + j * 20, 20, 20); }
      api.text(c, 'FINISH', W / 2, -LEN - 70, 34, '#ffd479');
      api.text(c, 'START ▲', W / 2, 55, 24, 'rgba(255,255,255,.5)');
      const me = s.players[seat];
      for (let k = 1; k <= s.course.length; k++) {
        const flag = -k * ROW - 40 - ROW / 2;
        api.text(c, me && me.check <= flag ? '🚩' : '🏳️', 22, flag, 22);
      }
      for (const o of s.course) {
        if (o.y < top - 180 || o.y > top + VH + 180) continue;
        if (o.type === 'pit') {
          c.fillStyle = '#35d07f';
          c.fillRect(0, o.y - 34, o.gap, 68); c.fillRect(o.gap + 100, o.y - 34, W - o.gap - 100, 68);
          for (let x = 18; x < W; x += 44) if (x < o.gap - 8 || x > o.gap + 108) api.circle(c, x, o.y + Math.sin(s.t * 3 + x) * 12, 8, '#8ff0b8');
          c.fillStyle = '#c99a5b';
          c.fillRect(o.gap, o.y - 38, 100, 76);
          c.fillStyle = '#a87a40';
          for (let y = -30; y < 34; y += 16) c.fillRect(o.gap + 4, o.y + y, 92, 3);
        } else if (o.type === 'spin') {
          c.save();
          c.translate(o.x, o.y);
          c.rotate(s.t * o.speed + o.phase);
          c.fillStyle = '#ff8c42';
          c.fillRect(-o.len, -10, o.len * 2, 20);
          c.fillStyle = '#ffd479';
          for (let x = -o.len + 10; x < o.len; x += 40) c.fillRect(x, -10, 16, 20);
          c.restore();
          api.circle(c, o.x, o.y, 18, '#ff5d5d');
        } else if (o.type === 'slide') {
          for (const [x, y, hw, hh] of blocks(o, s.t)) {
            c.fillStyle = '#ff5d5d'; c.fillRect(x - hw, y - hh, hw * 2, hh * 2);
            c.fillStyle = '#ff9a9a'; c.fillRect(x - hw, y - hh, hw * 2, 8);
          }
        } else {
          for (const [x, y, r] of balls(o, s.t)) {
            api.circle(c, x, y, r, '#4aa3ff');
            api.circle(c, x + Math.cos(x / r) * 12, y + Math.sin(x / r) * 12, 7, '#cde6ff');
          }
        }
      }
      s.players.forEach((p, i) => {
        if (p.place) return;
        const up = p.jump > 0 ? Math.sin((p.jump / 0.55) * Math.PI) : 0;
        api.circle(c, p.x, p.y + 6, R - up * 6, 'rgba(0,0,0,.35)');
        const y = p.y - up * 26;
        c.globalAlpha = p.safe > 0 && Math.floor(s.t * 10) % 2 ? 0.5 : 1;
        api.circle(c, p.x, y, R + up * 4 + (i === seat ? 3 : 0), i === seat ? '#fff' : '#17142a');
        api.circle(c, p.x, y, R + up * 4, api.colours[i]);
        api.circle(c, p.x - 6, y - 4, 4, '#17142a'); api.circle(c, p.x + 6, y - 4, 4, '#17142a');
        c.globalAlpha = 1;
        api.text(c, i === seat ? 'You' : api.names[i], p.x, y - 30, 15);
        if (p.stun > 0) api.text(c, '💫', p.x + 18, y - 16, 20);
      });
      /* Who is where. */
      c.fillStyle = 'rgba(0,0,0,.45)';
      c.fillRect(W - 20, top + 30, 10, VH - 60);
      s.players.forEach((p, i) => api.circle(c, W - 15, top + VH - 30 - Math.max(0, Math.min(1, -p.y / LEN)) * (VH - 60), i === seat ? 9 : 6, api.colours[i]));
      if (s.go > 0) {
        api.text(c, `Round ${s.round}`, W / 2, top + 150, 40);
        api.text(c, String(Math.ceil(s.go)), W / 2, top + 230, 90, '#ffd479');
      }
      if (s.pause > 0 || s.winner !== undefined) {
        c.fillStyle = 'rgba(12,10,24,.85)';
        c.fillRect(40, top + 60, W - 80, 90 + s.players.length * 42);
        api.text(c, `Round ${s.round} of ${ROUNDS}`, W / 2, top + 92, 28, '#ffd479');
        s.players.map((p, i) => i).sort((a, b) => s.players[b].score - s.players[a].score).forEach((i, row) => {
          const y = top + 140 + row * 42, p = s.players[i];
          api.circle(c, 70, y, 11, api.colours[i]);
          api.text(c, api.names[i], 92, y, 22, '#fff', 'left');
          api.text(c, `+${p.got}   ${p.score}`, W - 62, y, 22, '#fff', 'right');
        });
      } else if (me && me.place) api.text(c, `You finished #${me.place}!`, W / 2, top + 120, 34, '#ffd479');
    },
    status(s, seat) {
      const p = s.players[seat];
      return `Round ${s.round}/${ROUNDS}  ·  ${Math.max(0, Math.ceil(s.end - s.t))}s${p ? `  ·  ${p.score} pts` : ''}`;
    },
  });
})();
