/* Blob Feast: gobble sweets to grow, swallow smaller blobs, split or dash to catch them. */
(function () {
  'use strict';
  const W = 1100, H = 1100, TIME = 150, START = 30, SWEETS = 110;
  const rad = (m) => 4 * Math.sqrt(m);
  const r1 = (v) => Math.round(v * 10) / 10;
  const mass = (p) => p.cells.reduce((t, q) => t + q.m, 0);
  const sweet = (api) => [Math.round(api.random(20, W - 20)), Math.round(api.random(20, H - 20))];
  const cell = (x, y, m) => ({ x: r1(x), y: r1(y), m: r1(m), vx: 0, vy: 0, t: 0 });
  function spawn(s, api) {
    let best = null, far = -1;
    for (let k = 0; k < 8; k++) {
      const x = api.random(90, W - 90), y = api.random(90, H - 90);
      const d = Math.min(9999, ...s.p.flatMap((o) => o.cells.map((q) => Math.hypot(q.x - x, q.y - y) - rad(q.m))));
      if (d > far) { far = d; best = [x, y]; }
    }
    return cell(best[0], best[1], START);
  }
  /* The part of the world a player sees, shaped like their screen. */
  function view(s, seat) {
    const p = s.p[seat];
    if (!p) return { x: 0, y: 0, w: W, h: H };
    let x = p.x, y = p.y, spread = 0;
    if (p.cells.length) {
      const m = mass(p);
      x = p.cells.reduce((t, q) => t + q.x * q.m, 0) / m;
      y = p.cells.reduce((t, q) => t + q.y * q.m, 0) / m;
      spread = Math.max(...p.cells.map((q) => Math.hypot(q.x - x, q.y - y) + rad(q.m)));
    }
    const box = document.getElementById('board').getBoundingClientRect();
    const shape = box.width && box.height ? Math.max(0.6, Math.min(1.8, box.height / box.width)) : 1.2;
    const w = Math.min(820, 400 + Math.max(0, spread - 22) * 3.2);
    return { x: x - w / 2, y: y - (w * shape) / 2, w, h: w * shape };
  }
  window.Arena.game({
    id: 'blob-feast', width: W, height: H,
    controls: { stick: true, buttons: [{ id: 'a', label: 'Split', key: ' ' }, { id: 'b', label: 'Dash', key: 'f' }] },
    help: 'Eat sweets and smaller blobs. Biggest after 2½ minutes wins.',
    setup(n, api) {
      const s = { time: TIME, p: [], food: [] };
      for (let i = 0; i < n; i++) {
        const c = spawn(s, api);
        s.p.push({ cells: [c], x: c.x, y: c.y, hx: 1, hy: 0, wait: 0, safe: 3, cool: 0 });
      }
      for (let i = 0; i < SWEETS; i++) s.food.push(sweet(api));
      return s;
    },
    step(s, dt, inputs, api) {
      s.time -= dt;
      s.p.forEach((p, i) => {
        const input = inputs[i];
        if (!p.cells.length) {
          p.wait -= dt;
          if (p.wait <= 0) { p.cells = [spawn(s, api)]; p.safe = 3; }
          return;
        }
        p.safe = Math.max(0, Math.round((p.safe - dt) * 1000) / 1000);
        p.cool = Math.max(0, p.cool - dt);
        const len = Math.hypot(input.x, input.y);
        if (len > 0.1) { p.hx = input.x / len; p.hy = input.y / len; }
        if (input.pressed.a) {
          for (const q of p.cells.slice()) {
            if (p.cells.length >= 4 || q.m < 36) continue;
            q.m /= 2;
            const half = cell(q.x, q.y, q.m);
            half.vx = p.hx * 520; half.vy = p.hy * 520;
            half.t = q.t = 7;
            p.cells.push(half);
          }
        }
        if (input.pressed.b && p.cool <= 0 && mass(p) >= 36) {
          p.cool = 2.5;
          for (const q of p.cells) {
            if (q.m < 24) continue;
            q.m *= 0.92;
            q.vx += p.hx * 420; q.vy += p.hy * 420;
            s.food.push([Math.round(api.clamp(q.x - p.hx * (rad(q.m) + 12), 8, W - 8)), Math.round(api.clamp(q.y - p.hy * (rad(q.m) + 12), 8, H - 8))]);
          }
        }
        const total = mass(p), cx = p.cells.reduce((t, q) => t + q.x * q.m, 0) / total, cy = p.cells.reduce((t, q) => t + q.y * q.m, 0) / total;
        for (const q of p.cells) {
          const speed = 190 * Math.pow(START / Math.max(START, q.m), 0.22), r = rad(q.m);
          let x = q.x + (input.x * speed + q.vx) * dt, y = q.y + (input.y * speed + q.vy) * dt;
          if (p.cells.length > 1 && q.t <= 0) { x += (cx - q.x) * 1.8 * dt; y += (cy - q.y) * 1.8 * dt; }
          q.x = r1(api.clamp(x, r * 0.6, W - r * 0.6));
          q.y = r1(api.clamp(y, r * 0.6, H - r * 0.6));
          q.vx = r1(q.vx * Math.pow(0.02, dt)); q.vy = r1(q.vy * Math.pow(0.02, dt));
          q.t = Math.max(0, Math.round((q.t - dt) * 1000) / 1000);
          if (q.m > 120) q.m -= (q.m - 120) * 0.014 * dt;
          for (let k = s.food.length - 1; k >= 0; k--) {
            const f = s.food[k];
            if (Math.abs(f[0] - q.x) < r && Math.abs(f[1] - q.y) < r && Math.hypot(f[0] - q.x, f[1] - q.y) < r) { q.m += 1.8; s.food.splice(k, 1); }
          }
          q.m = Math.min(1400, Math.round(q.m * 1000) / 1000);
        }
        /* Own pieces push apart, or join again once the split has worn off. */
        for (let a = 0; a < p.cells.length; a++) {
          for (let b = p.cells.length - 1; b > a; b--) {
            const u = p.cells[a], v = p.cells[b], d = Math.hypot(u.x - v.x, u.y - v.y) || 0.1;
            if (u.t <= 0 && v.t <= 0) {
              if (d < Math.max(rad(u.m), rad(v.m))) { u.m += v.m; p.cells.splice(b, 1); }
            } else if (d < rad(u.m) + rad(v.m) && u.t < 6.6 && v.t < 6.6) {
              const push = (rad(u.m) + rad(v.m) - d) / 2;
              v.x = r1(v.x + ((v.x - u.x) / d) * push); v.y = r1(v.y + ((v.y - u.y) / d) * push);
              u.x = r1(u.x - ((v.x - u.x) / d) * push); u.y = r1(u.y - ((v.y - u.y) / d) * push);
            }
          }
        }
        p.x = p.cells[0].x; p.y = p.cells[0].y;
      });
      /* Swallowing. */
      s.p.forEach((p, i) => {
        s.p.forEach((o, j) => {
          if (i === j || o.safe > 0) return;
          for (const q of p.cells) {
            for (let k = o.cells.length - 1; k >= 0; k--) {
              const v = o.cells[k];
              if (q.m > v.m * 1.15 && Math.hypot(q.x - v.x, q.y - v.y) < rad(q.m) - rad(v.m) * 0.3) { q.m = Math.min(1400, q.m + v.m * 0.8); o.cells.splice(k, 1); }
            }
          }
          if (!o.cells.length && o.wait <= 0) o.wait = 3;
        });
      });
      s.p.forEach((p) => { if (p.cells.length) p.wait = 0; });
      while (s.food.length < SWEETS) s.food.push(sweet(api));
      s.food.splice(0, Math.max(0, s.food.length - SWEETS - 40));
      if (s.time <= 0) {
        s.time = 0;
        const sizes = s.p.map((p) => Math.floor(mass(p))), best = Math.max(...sizes);
        s.winner = best > 0 ? sizes.map((m, i) => (m === best ? i : -1)).filter((i) => i >= 0) : -1;
      }
    },
    bot(s, seat) {
      const p = s.p[seat], q = p && p.cells[0];
      if (!q) return {};
      let goal = null, near = 1e9;
      for (const f of s.food) { const d = Math.hypot(f[0] - q.x, f[1] - q.y); if (d < near) { near = d; goal = f; } }
      if (!goal) return {};
      return { x: (goal[0] - q.x) / (near || 1), y: (goal[1] - q.y) / (near || 1) };
    },
    camera: view,
    draw(c, s, seat, api) {
      const cam = view(s, seat);
      c.fillStyle = '#07060f';
      c.fillRect(cam.x, cam.y, cam.w, cam.h);
      c.fillStyle = '#151233';
      c.fillRect(0, 0, W, H);
      c.strokeStyle = 'rgba(255,255,255,.06)';
      c.lineWidth = 2;
      c.beginPath();
      for (let v = 0; v <= W; v += 55) { c.moveTo(v, 0); c.lineTo(v, H); c.moveTo(0, v); c.lineTo(W, v); }
      c.stroke();
      c.strokeStyle = '#8b5cf6';
      c.lineWidth = 8;
      c.strokeRect(0, 0, W, H);
      for (const f of s.food) {
        const colour = api.colours[(f[0] + f[1]) % api.colours.length];
        api.circle(c, f[0], f[1], 7, colour);
        api.circle(c, f[0] - 2, f[1] - 2, 2.2, 'rgba(255,255,255,.8)');
      }
      const all = s.p.flatMap((p, i) => p.cells.map((q) => ({ q, p, i }))).sort((a, b) => a.q.m - b.q.m);
      for (const { q, p, i } of all) {
        const r = rad(q.m);
        c.globalAlpha = p.safe > 0 ? 0.6 : 1;
        api.circle(c, q.x, q.y, r, api.colours[i]);
        c.lineWidth = i === seat ? 4 : 2;
        c.strokeStyle = i === seat ? '#fff' : 'rgba(0,0,0,.35)';
        c.stroke();
        api.circle(c, q.x - r * 0.35, q.y - r * 0.45, r * 0.16, 'rgba(255,255,255,.55)');
        for (const side of [-1, 1]) {
          const ex = q.x + p.hx * r * 0.3 - p.hy * side * r * 0.3, ey = q.y + p.hy * r * 0.3 + p.hx * side * r * 0.3;
          api.circle(c, ex, ey, r * 0.2, '#fff');
          api.circle(c, ex + p.hx * r * 0.08, ey + p.hy * r * 0.08, r * 0.11, '#17132b');
        }
        c.globalAlpha = 1;
        api.text(c, api.names[i], q.x, q.y + r + 11, 15);
      }
      const u = cam.w / 340;
      /* Arrows at the edge point to blobs out of sight. */
      s.p.forEach((p, i) => {
        const q = p.cells[0];
        if (i === seat || seat < 0 || !q || (q.x > cam.x && q.x < cam.x + cam.w && q.y > cam.y && q.y < cam.y + cam.h)) return;
        api.circle(c, api.clamp(q.x, cam.x + 9 * u, cam.x + cam.w - 9 * u), api.clamp(q.y, cam.y + 9 * u, cam.y + cam.h - 9 * u), 6 * u, api.colours[i]);
      });
      const board = s.p.map((p, i) => ({ i, m: Math.floor(mass(p)) })).sort((a, b) => b.m - a.m).slice(0, 4);
      c.fillStyle = 'rgba(0,0,0,.45)';
      c.fillRect(cam.x + 4 * u, cam.y + 4 * u, 106 * u, (board.length * 16 + 6) * u);
      board.forEach((e, k) => api.text(c, `${k + 1}. ${api.names[e.i].slice(0, 8)} ${e.m}`, cam.x + 10 * u, cam.y + (15 + k * 16) * u, 12 * u, api.colours[e.i], 'left'));
    },
    status(s, seat) {
      const p = s.p[seat];
      return `${Math.ceil(s.time)}s${p ? (p.cells.length ? `  ·  size ${Math.floor(mass(p))}` : '  ·  back in a moment') : ''}`;
    },
  });
})();
