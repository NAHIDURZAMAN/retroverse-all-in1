/* Snake Arena: steer, eat glowing dots to grow, and make others run into you. */
(function () {
  'use strict';
  const W = 1400, H = 1400, TIME = 120;
  const spawn = (api) => {
    const x = api.random(200, W - 200), y = api.random(200, H - 200), a = Math.atan2(H / 2 - y, W / 2 - x);
    return { x, y, a, body: [[x, y]], len: 14, alive: true, wait: 0, safe: 2 };
  };
  window.Arena.game({
    id: 'snake-arena', width: W, height: H,
    controls: { stick: true, buttons: [{ id: 'a', label: 'Boost', key: ' ' }] },
    help: 'Eat dots. Don’t hit other snakes or the wall. Longest after 2 minutes wins.',
    setup(n, api) {
      const s = { time: TIME, snakes: [], food: [] };
      for (let i = 0; i < n; i++) s.snakes.push(spawn(api));
      for (let i = 0; i < 160; i++) s.food.push([Math.round(api.random(20, W - 20)), Math.round(api.random(20, H - 20))]);
      return s;
    },
    step(s, dt, inputs, api) {
      s.time -= dt;
      s.snakes.forEach((p, i) => {
        if (!p.alive) { p.wait -= dt; if (p.wait <= 0) s.snakes[i] = spawn(api); return; }
        p.safe -= dt;
        const input = inputs[i];
        if (input.x || input.y) {
          const want = Math.atan2(input.y, input.x);
          const turn = Math.atan2(Math.sin(want - p.a), Math.cos(want - p.a));
          p.a += api.clamp(turn, -3.6 * dt, 3.6 * dt);
        }
        const fast = input.a && p.len > 14;
        if (fast) p.len -= 5 * dt;
        const speed = fast ? 270 : 160;
        p.x += Math.cos(p.a) * speed * dt;
        p.y += Math.sin(p.a) * speed * dt;
        const head = p.body[0];
        if (Math.hypot(p.x - head[0], p.y - head[1]) >= 9) p.body.unshift([Math.round(p.x), Math.round(p.y)]);
        while (p.body.length > p.len) p.body.pop();
        for (const f of s.food) {
          if (Math.hypot(f[0] - p.x, f[1] - p.y) < 20) { p.len += 1; f[0] = Math.round(api.random(20, W - 20)); f[1] = Math.round(api.random(20, H - 20)); }
        }
        const crashed = p.x < 0 || p.y < 0 || p.x > W || p.y > H || (p.safe <= 0 && s.snakes.some((o, j) => j !== i && o.alive && o.body.some((q) => Math.hypot(q[0] - p.x, q[1] - p.y) < 17)));
        if (crashed) {
          for (let k = 0; k < p.body.length; k += 3) s.food.push([p.body[k][0], p.body[k][1]]);
          s.food.splice(0, Math.max(0, s.food.length - 260));
          p.alive = false;
          p.wait = 3;
        }
      });
      if (s.time <= 0) {
        s.time = 0;
        const best = Math.max(...s.snakes.map((p) => (p.alive ? p.len : 0)));
        s.winner = s.snakes.map((p, i) => (p.alive && p.len === best ? i : -1)).filter((i) => i >= 0);
      }
    },
    bot(s, seat) {
      const p = s.snakes[seat];
      if (!p || !p.alive) return {};
      // Head for the nearest dot, but turn away from walls and other snakes.
      let best = null, near = Infinity;
      for (const f of s.food) { const d = Math.hypot(f[0] - p.x, f[1] - p.y); if (d < near) { near = d; best = f; } }
      const blocked = (x, y) => x < 30 || y < 30 || x > W - 30 || y > H - 30 || s.snakes.some((o, j) => j !== seat && o.alive && o.body.some((q) => Math.hypot(q[0] - x, q[1] - y) < 30));
      const want = best ? Math.atan2(best[1] - p.y, best[0] - p.x) : p.a;
      const a = [want, p.a, p.a + 1, p.a - 1, p.a + 2, p.a - 2].find((t) => !blocked(p.x + Math.cos(t) * 70, p.y + Math.sin(t) * 70));
      const go = a === undefined ? p.a + 2.5 : a;
      return { x: Math.cos(go), y: Math.sin(go) };
    },
    camera(s, seat) {
      const p = s.snakes[seat];
      if (!p) return { x: 0, y: 0, w: W, h: H };
      return { x: p.x - 270, y: p.y - 270, w: 540, h: 540 };
    },
    draw(c, s, seat, api) {
      c.fillStyle = '#131028';
      c.fillRect(0, 0, W, H);
      c.strokeStyle = '#e2529f';
      c.lineWidth = 8;
      c.strokeRect(0, 0, W, H);
      s.food.forEach((f, i) => api.circle(c, f[0], f[1], 6, api.colours[i % api.colours.length]));
      s.snakes.forEach((p, i) => {
        if (!p.alive) return;
        for (let k = p.body.length - 1; k >= 0; k--) api.circle(c, p.body[k][0], p.body[k][1], k ? 10 : 13, api.colours[i]);
        api.circle(c, p.x + Math.cos(p.a) * 6, p.y + Math.sin(p.a) * 6, 4, '#0c0a18');
        api.text(c, api.names[i], p.x, p.y - 26, 16);
      });
    },
    status(s, seat) {
      const p = s.snakes[seat];
      return `${Math.ceil(s.time)}s${p ? (p.alive ? `  ·  length ${Math.floor(p.len)}` : '  ·  back in a moment') : ''}`;
    },
  });
})();
