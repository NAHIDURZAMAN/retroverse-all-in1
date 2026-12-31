/* Putt Party: everyone putts their own ball on the same mini-golf hole at once. */
(function () {
  'use strict';
  const W = 400, H = 500, R = 9, CUP = 15, TIME = 30, CAP = 8, REACH = 220, POWER = 620;
  const r2 = (v) => Math.round(v * 100) / 100;
  /* Six original holes. walls/sand/water are [x, y, w, h]; bumpers [x, y, r]; movers [y, width, speed]. */
  const HOLES = [
    { name: 'Warm Up', tee: [200, 420], cup: [200, 90], walls: [[120, 240, 160, 20]] },
    { name: 'Zig Zag', tee: [70, 440], cup: [330, 70], walls: [[20, 320, 250, 18], [130, 170, 250, 18]] },
    { name: 'Pinball', tee: [200, 440], cup: [200, 80], bumpers: [[120, 290, 26], [280, 290, 26], [200, 200, 30], [110, 120, 20], [290, 120, 20]] },
    { name: 'Bridge', tee: [200, 440], cup: [200, 80], water: [[20, 220, 140, 70], [240, 220, 140, 70]], sand: [[60, 60, 80, 90], [260, 60, 80, 90]] },
    { name: 'Gatekeeper', tee: [200, 430], cup: [200, 90], walls: [[20, 180, 110, 16], [270, 180, 110, 16]], movers: [[260, 110, 1.6]] },
    { name: 'The Loop', tee: [75, 440], cup: [315, 420], walls: [[190, 130, 20, 350]], sand: [[210, 180, 100, 70]], bumpers: [[80, 80, 24], [320, 80, 24]] },
  ];
  const movers = (hole, t) => (hole.movers || []).map(([y, w, speed]) => [200 - w / 2 + Math.sin(t * speed) * 120, y, w, 16]);
  const inside = (p, [x, y, w, h]) => p.x > x && p.x < x + w && p.y > y && p.y < y + h;

  function tee(s) {
    const h = HOLES[s.hole];
    s.time = TIME; s.t = 0; s.pause = 0;
    for (const b of s.balls) Object.assign(b, { x: h.tee[0], y: h.tee[1], vx: 0, vy: 0, ax: h.tee[0], ay: h.tee[1] - 110, strokes: 0, done: false, wait: 0 });
  }
  const moving = (b) => b.vx !== 0 || b.vy !== 0;

  function roll(s, b, dt) {
    const h = HOLES[s.hole];
    const speed = Math.hypot(b.vx, b.vy);
    const sandy = (h.sand || []).some((z) => inside(b, z));
    const next = Math.max(0, speed - (speed * (sandy ? 4 : 0.9) + (sandy ? 160 : 55)) * dt);
    if (speed > 0) { b.vx *= next / speed; b.vy *= next / speed; }
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x < 20 + R) { b.x = 20 + R; b.vx = Math.abs(b.vx) * 0.8; }
    if (b.x > W - 20 - R) { b.x = W - 20 - R; b.vx = -Math.abs(b.vx) * 0.8; }
    if (b.y < 20 + R) { b.y = 20 + R; b.vy = Math.abs(b.vy) * 0.8; }
    if (b.y > H - 20 - R) { b.y = H - 20 - R; b.vy = -Math.abs(b.vy) * 0.8; }
    const hit = (cx, cy, r, bouncy) => {
      let dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy);
      if (d >= r + R) return;
      if (d < 0.01) { dx = 0; dy = 1; d = 1; }
      const nx = dx / d, ny = dy / d, into = b.vx * nx + b.vy * ny;
      b.x = cx + nx * (r + R); b.y = cy + ny * (r + R);
      if (into < 0) { b.vx -= (1 + bouncy) * into * nx; b.vy -= (1 + bouncy) * into * ny; }
    };
    for (const [x, y, w, ht] of (h.walls || []).concat(movers(h, s.t))) hit(Math.max(x, Math.min(b.x, x + w)), Math.max(y, Math.min(b.y, y + ht)), 0, 0.8);
    for (const [x, y, r] of h.bumpers || []) {
      const before = b.vx * b.vx + b.vy * b.vy;
      hit(x, y, r, 1);
      if (before > 100 && before !== b.vx * b.vx + b.vy * b.vy) { b.vx *= 1.05; b.vy *= 1.05; }
    }
    if ((h.water || []).some((z) => inside(b, z))) { b.x = b.ox; b.y = b.oy; b.vx = b.vy = 0; b.strokes = Math.min(CAP, b.strokes + 1); b.splash = 1.2; }
    const d = Math.hypot(h.cup[0] - b.x, h.cup[1] - b.y), now = Math.hypot(b.vx, b.vy);
    if (d < CUP && now < 270) { b.done = true; b.x = h.cup[0]; b.y = h.cup[1]; b.vx = b.vy = 0; } else if (d < CUP) { b.vx += (h.cup[0] - b.x) * 90 * dt; b.vy += (h.cup[1] - b.y) * 90 * dt; }
    if (Math.hypot(b.vx, b.vy) < 6) b.vx = b.vy = 0;
  }

  window.Arena.game({
    id: 'golf-battle', width: W, height: H,
    controls: { buttons: [{ id: 'a', label: 'Putt', key: ' ' }] },
    help: 'Tap to aim (farther = harder), then Putt. Fewest strokes wins.',
    setup(n) {
      const s = { hole: 0, time: TIME, t: 0, pause: 0, balls: [] };
      for (let i = 0; i < n; i++) s.balls.push({ total: 0, splash: 0, ox: 0, oy: 0 });
      tee(s);
      return s;
    },
    step(s, dt, inputs) {
      if (s.pause > 0) {
        s.pause = r2(s.pause - dt);
        if (s.pause <= 0) {
          if (s.hole >= HOLES.length - 1) {
            const best = Math.min(...s.balls.map((b) => b.total));
            s.winner = s.balls.map((b, i) => (b.total === best ? i : -1)).filter((i) => i >= 0);
          } else { s.hole++; tee(s); }
        }
        return;
      }
      s.t = r2(s.t + dt);
      s.time = r2(s.time - dt);
      s.balls.forEach((b, i) => {
        const input = inputs[i];
        b.splash = r2(Math.max(0, b.splash - dt));
        b.wait = r2(b.wait + dt);
        if (b.done) return;
        for (const p of input.taps) { b.ax = Math.round(p.x); b.ay = Math.round(p.y); }
        if (input.pressed.a && !moving(b) && b.strokes < CAP) {
          const dx = b.ax - b.x, dy = b.ay - b.y, d = Math.hypot(dx, dy);
          if (d > 4) {
            const v = Math.min(1, d / REACH) * POWER;
            b.ox = b.x; b.oy = b.y;
            b.vx = (dx / d) * v; b.vy = (dy / d) * v;
            b.strokes++;
            b.wait = 0;
          }
        }
        for (let k = 0; k < 4 && !b.done; k++) roll(s, b, dt / 4);
        for (const k of ['x', 'y', 'vx', 'vy']) b[k] = r2(b[k]);
      });
      const out = (b) => b.done || (b.strokes >= CAP && !moving(b));
      if (s.time <= 0 || s.balls.every(out)) {
        for (const b of s.balls) {
          b.got = b.done ? b.strokes : CAP;
          b.total += b.got;
        }
        s.pause = 4;
      }
    },
    bot(s, seat) {
      const b = s.balls[seat];
      if (b.done || moving(b) || b.wait < 2.5) return {};
      const [x, y] = HOLES[s.hole].cup;
      const off = () => (Math.random() - 0.5) * 120;
      return { taps: [{ x: b.x + (x - b.x) * 0.7 + off(), y: b.y + (y - b.y) * 0.7 + off() }], pressed: { a: true } };
    },
    draw(c, s, seat, api) {
      const h = HOLES[s.hole];
      c.fillStyle = '#7a4a2b';
      c.fillRect(0, 0, W, H);
      c.fillStyle = '#2f9e54';
      c.fillRect(20, 20, W - 40, H - 40);
      c.fillStyle = 'rgba(255,255,255,.06)';
      for (let y = 20; y < H - 20; y += 80) c.fillRect(20, y, W - 40, 40);
      c.fillStyle = '#e8cb85';
      for (const z of h.sand || []) c.fillRect(...z);
      for (const [x, y, w, ht] of h.water || []) {
        c.fillStyle = '#3b82f6';
        c.fillRect(x, y, w, ht);
        for (let k = 20; k < w; k += 36) api.text(c, '~', x + k, y + ht / 2 + Math.sin(api.time * 2 + k) * 8, 26, '#bfe0ff');
      }
      api.circle(c, h.cup[0], h.cup[1], CUP, '#0c0a18');
      c.fillStyle = '#fff';
      c.fillRect(h.cup[0] - 1.5, h.cup[1] - 48, 3, 48);
      c.fillStyle = '#ff5d5d';
      c.beginPath(); c.moveTo(h.cup[0], h.cup[1] - 48); c.lineTo(h.cup[0] + 24, h.cup[1] - 40); c.lineTo(h.cup[0], h.cup[1] - 30); c.fill();
      api.circle(c, h.tee[0], h.tee[1], 16, 'rgba(255,255,255,.2)');
      for (const [x, y, w, ht] of h.walls || []) { c.fillStyle = '#c98a4b'; c.fillRect(x, y, w, ht); c.fillStyle = '#e8b577'; c.fillRect(x, y, w, 5); }
      for (const [x, y, w, ht] of movers(h, s.t)) { c.fillStyle = '#ff5d5d'; c.fillRect(x, y, w, ht); c.fillStyle = '#ffb0b0'; c.fillRect(x, y, w, 5); }
      for (const [x, y, r] of h.bumpers || []) { api.circle(c, x, y, r, '#e2529f'); api.circle(c, x, y, r * 0.55, '#ffd479'); }
      const me = s.balls[seat];
      if (me && !me.done && !moving(me) && s.pause <= 0) {
        const dx = me.ax - me.x, dy = me.ay - me.y, d = Math.hypot(dx, dy) || 1, len = Math.min(REACH, d), power = len / REACH;
        for (let k = 18; k <= len; k += 14) api.circle(c, me.x + (dx / d) * k, me.y + (dy / d) * k, 3.5, '#fff');
        c.strokeStyle = '#ffd479';
        c.lineWidth = 3;
        c.beginPath(); c.arc(me.x + (dx / d) * len, me.y + (dy / d) * len, 9, 0, Math.PI * 2); c.stroke();
        c.fillStyle = 'rgba(0,0,0,.5)';
        c.fillRect(130, H - 16, 140, 12);
        c.fillStyle = power > 0.75 ? '#ff5d5d' : '#ffd479';
        c.fillRect(132, H - 14, 136 * power, 8);
      }
      const list = s.balls.map((b, i) => i).sort((i, j) => (i === seat) - (j === seat));
      for (const i of list) {
        const b = s.balls[i];
        if (b.done) continue;
        c.globalAlpha = seat >= 0 && i !== seat ? 0.7 : 1;
        api.circle(c, b.x, b.y, R + 2, '#fff');
        api.circle(c, b.x, b.y, R - 1, api.colours[i]);
        c.globalAlpha = 1;
        if (i === seat) api.text(c, 'You', b.x, b.y + 22, 14);
        if (b.splash > 0) api.text(c, '💦', b.x, b.y - 22, 24);
      }
      api.text(c, `${s.hole + 1}. ${h.name}`, 28, 36, 17, '#fff', 'left');
      api.text(c, `${Math.max(0, Math.ceil(s.time))}s`, W - 28, 36, 20, s.time < 8 ? '#ffd479' : '#fff', 'right');
      if (me && me.done && s.pause <= 0) api.text(c, me.strokes === 1 ? 'Hole in one!' : 'In the cup!', W / 2, H / 2, 40, '#ffd479');
      if (s.pause > 0) {
        c.fillStyle = 'rgba(12,10,24,.88)';
        c.fillRect(40, 60, W - 80, 100 + s.balls.length * 40);
        api.text(c, `After hole ${s.hole + 1} of ${HOLES.length}`, W / 2, 92, 24, '#ffd479');
        api.text(c, 'hole   total', W - 58, 124, 14, '#a9a4c6', 'right');
        s.balls.map((b, i) => i).sort((i, j) => s.balls[i].total - s.balls[j].total).forEach((i, row) => {
          const y = 154 + row * 40, b = s.balls[i];
          api.circle(c, 66, y, 10, api.colours[i]);
          api.text(c, api.names[i], 86, y, 20, '#fff', 'left');
          api.text(c, String(b.got), W - 108, y, 20, '#fff', 'right');
          api.text(c, String(b.total), W - 58, y, 22, '#ffd479', 'right');
        });
      }
    },
    status(s, seat) {
      const b = s.balls[seat];
      return `Hole ${s.hole + 1}/${HOLES.length}${b ? `  ·  strokes ${b.strokes}/${CAP}  ·  total ${b.total}` : ''}`;
    },
  });
})();
