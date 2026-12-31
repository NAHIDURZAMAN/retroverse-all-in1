/* Kart Dash: three laps of a twisty circuit, with boost and pick-up items. */
(function () {
  'use strict';
  const W = 1600, H = 1700, ROAD = 92, LAPS = 3, LIMIT = 150, TOP = 235;
  /* The circuit's middle line, smoothed into many short pieces. */
  const BENDS = [[300, 1450], [220, 1050], [330, 720], [200, 380], [430, 180], [760, 260], [950, 540], [1180, 480], [1220, 220], [1420, 200], [1430, 620], [1180, 880], [1430, 1150], [1350, 1500], [960, 1520], [780, 1220], [580, 1520]];
  const PATH = [];
  BENDS.forEach((p1, i) => {
    const at = (k) => BENDS[(i + k + BENDS.length) % BENDS.length];
    const p0 = at(-1), p2 = at(1), p3 = at(2);
    for (let k = 0; k < 6; k++) {
      const t = k / 6;
      const f = (j) => 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t * t * t);
      PATH.push([f(0), f(1)]);
    }
  });
  const N = PATH.length;
  const node = (i) => PATH[((i % N) + N) % N];
  const START = 2;
  const ICONS = { turbo: '⚡', puddle: '🛢️', rocket: '🚀' };
  const r2 = (v) => Math.round(v * 100) / 100;

  /* Distance from a point to piece i of the road, and how far along it. */
  function near(x, y, i) {
    const a = node(i), b = node(i + 1), dx = b[0] - a[0], dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)));
    return { d: Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t), t };
  }
  /* Where a kart is on the lap. Only nearby pieces count, so cutting across does not help. */
  function locate(k) {
    let best = null;
    const from = Math.floor(k.prog);
    for (let i = from - 4; i <= from + 6; i++) {
      const n = near(k.x, k.y, i);
      if (!best || n.d < best.d) best = { d: n.d, prog: i + n.t };
    }
    return best;
  }
  const spin = (k, time) => { if (k.safe <= 0) { k.spin = time; k.safe = time + 1.5; k.v *= 0.3; } };
  const laps = (k) => Math.max(0, Math.floor((k.prog - START) / N));
  const order = (s) => s.karts.map((k, i) => i).sort((a, b) => {
    const p = s.karts[a], q = s.karts[b];
    if (p.done && q.done) return p.done - q.done;
    if (p.done || q.done) return p.done ? -1 : 1;
    return q.prog - p.prog;
  });

  window.Arena.game({
    id: 'kart-dash', width: W, height: H,
    controls: { stick: true, buttons: [{ id: 'a', label: 'Boost', key: ' ' }, { id: 'b', label: 'Item', key: 'e' }] },
    help: 'Point the stick where to drive. Grab ? boxes. First to 3 laps wins.',
    setup(n) {
      const s = { t: 0, go: 3, end: LIMIT, karts: [], boxes: [], puddles: [], rockets: [] };
      const a = node(START), b = node(START + 1), ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      for (let i = 0; i < n; i++) {
        const side = (i % 2 ? 1 : -1) * 30, back = Math.floor(i / 2) * 44;
        s.karts.push({ x: r2(a[0] - Math.cos(ang) * back - Math.sin(ang) * side), y: r2(a[1] - Math.sin(ang) * back + Math.cos(ang) * side), a: r2(ang), v: 0, prog: START - back / 60, boost: 1, item: '', spin: 0, safe: 0, off: false, done: 0 });
      }
      for (const at of [20, 46, 70, 92]) {
        const p = node(at), q = node(at + 1), m = Math.atan2(q[1] - p[1], q[0] - p[0]);
        for (const side of [-48, 0, 48]) s.boxes.push({ x: Math.round(p[0] - Math.sin(m) * side), y: Math.round(p[1] + Math.cos(m) * side), wait: 0 });
      }
      return s;
    },
    step(s, dt, inputs, api) {
      if (s.go > 0) { s.go = r2(s.go - dt); return; }
      s.t = r2(s.t + dt);
      const places = order(s);
      for (const b of s.boxes) if (b.wait > 0) b.wait = r2(b.wait - dt);
      s.karts.forEach((k, i) => {
        const input = inputs[i];
        k.safe = r2(Math.max(0, k.safe - dt));
        let want = null;
        if (input.x || input.y) want = Math.atan2(input.y, input.x);
        const boosting = input.a && k.boost > 0.02 && !k.done;
        k.boost = r2(api.clamp(k.boost + (boosting ? -0.55 : 0.09) * dt, 0, 1));
        let top = k.off ? TOP * 0.5 : TOP;
        if (boosting) top += 110;
        if (k.fast > 0) { k.fast = r2(k.fast - dt); top = TOP + 150; }
        if (k.done) top = 60;
        if (k.spin > 0) { k.spin = r2(k.spin - dt); k.a = r2(k.a + 12 * dt); top = 40; } else if (want !== null) {
          const turn = Math.atan2(Math.sin(want - k.a), Math.cos(want - k.a));
          k.a = r2(k.a + api.clamp(turn, -3.8 * dt, 3.8 * dt));
        }
        k.v = r2(k.v + api.clamp(top - k.v, -420 * dt, 200 * dt));
        if (k.spin <= 0) {
          k.x = r2(api.clamp(k.x + Math.cos(k.a) * k.v * dt, 20, W - 20));
          k.y = r2(api.clamp(k.y + Math.sin(k.a) * k.v * dt, 20, H - 20));
        }
        const at = locate(k);
        k.off = at.d > ROAD;
        if (at.d < ROAD + 60) k.prog = r2(at.prog);
        if (!k.done && laps(k) >= LAPS) { k.done = s.t; if (s.end === LIMIT) s.end = r2(Math.min(LIMIT, s.t + 20)); }
        if (!k.item && !k.done) {
          for (const b of s.boxes) {
            if (b.wait <= 0 && Math.hypot(b.x - k.x, b.y - k.y) < 34) {
              b.wait = 4;
              const last = places.indexOf(i) === places.length - 1;
              k.item = ['turbo', 'puddle', 'rocket'][last ? (api.int(2) ? 0 : 2) : api.int(3)];
              break;
            }
          }
        }
        if (input.pressed.b && k.item && k.spin <= 0) {
          if (k.item === 'turbo') k.fast = 1.4;
          else if (k.item === 'puddle') {
            s.puddles.push({ x: Math.round(k.x - Math.cos(k.a) * 50), y: Math.round(k.y - Math.sin(k.a) * 50) });
            if (s.puddles.length > 12) s.puddles.shift();
          } else {
            const rank = places.indexOf(i);
            const aim = rank > 0 ? places[rank - 1] : places[1];
            s.rockets.push({ x: k.x, y: k.y, to: aim, life: 6, prog: k.prog });
          }
          k.item = '';
        }
      });
      for (let i = 0; i < s.karts.length; i++) {
        for (let j = i + 1; j < s.karts.length; j++) {
          const p = s.karts[i], q = s.karts[j], d = Math.hypot(q.x - p.x, q.y - p.y);
          if (d > 0.1 && d < 34) {
            const push = (34 - d) / 2 / d, dx = (q.x - p.x) * push, dy = (q.y - p.y) * push;
            p.x = r2(p.x - dx); p.y = r2(p.y - dy); q.x = r2(q.x + dx); q.y = r2(q.y + dy);
          }
        }
      }
      s.puddles = s.puddles.filter((o) => {
        const hit = s.karts.find((k) => !k.done && k.safe <= 0 && Math.hypot(k.x - o.x, k.y - o.y) < 30);
        if (hit) spin(hit, 1.1);
        return !hit;
      });
      /* Rockets follow the road, then home in on their target. */
      s.rockets = s.rockets.filter((o) => {
        const k = s.karts[o.to];
        o.life = r2(o.life - dt);
        const d = k ? Math.hypot(k.x - o.x, k.y - o.y) : 9999;
        let tx = k.x, ty = k.y;
        if (d > 170) {
          const at = locate(o), next = node(Math.floor(at.prog) + 3);
          o.prog = r2(at.prog);
          tx = next[0]; ty = next[1];
        }
        const a = Math.atan2(ty - o.y, tx - o.x);
        o.x = r2(o.x + Math.cos(a) * 470 * dt);
        o.y = r2(o.y + Math.sin(a) * 470 * dt);
        if (d < 30) { spin(k, 1.3); return false; }
        return o.life > 0;
      });
      if (s.karts.every((k) => k.done) || s.t >= s.end) {
        /* Karts level at the line share the win. */
        const first = s.karts[order(s)[0]];
        s.winner = s.karts.map((k, i) => (k.done === first.done && (k.done || k.prog === first.prog) ? i : -1)).filter((i) => i >= 0);
      }
    },
    bot(s, seat) {
      const k = s.karts[seat], to = node(Math.floor(k.prog) + 4), a = Math.atan2(to[1] - k.y, to[0] - k.x);
      return { x: Math.cos(a), y: Math.sin(a), a: k.boost > 0.7, pressed: k.item && Math.random() < 0.02 ? { b: true } : {} };
    },
    camera(s, seat) {
      const k = s.karts[seat] || s.karts[order(s)[0]];
      return { x: k.x - 240, y: k.y - 270, w: 480, h: 540 };
    },
    draw(c, s, seat, api) {
      const me = s.karts[seat] || s.karts[order(s)[0]], vx = me.x - 240, vy = me.y - 270;
      c.fillStyle = '#2f7d46';
      c.fillRect(vx, vy, 480, 540);
      c.fillStyle = 'rgba(255,255,255,.05)';
      for (let x = Math.floor(vx / 120) * 120; x < vx + 480; x += 240) c.fillRect(x, vy, 120, 540);
      const trace = () => { c.beginPath(); PATH.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); };
      c.lineJoin = c.lineCap = 'round';
      trace(); c.strokeStyle = '#f6f4ff'; c.lineWidth = ROAD * 2 + 18; c.stroke();
      c.setLineDash([30, 30]); c.strokeStyle = '#ff5d5d'; c.stroke(); c.setLineDash([]);
      c.strokeStyle = '#4a4766'; c.lineWidth = ROAD * 2; c.stroke();
      c.setLineDash([22, 30]); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 5; c.stroke(); c.setLineDash([]);
      /* Start line. */
      const a = node(START), b = node(START + 1);
      c.save();
      c.translate(a[0], a[1]);
      c.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
      for (let i = -8; i < 8; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) & 1 ? '#111' : '#fff'; c.fillRect(j * 12, i * 11.5, 12, 11.5); }
      c.restore();
      for (const o of s.puddles) { api.circle(c, o.x, o.y, 22, '#181426'); api.circle(c, o.x - 6, o.y - 6, 7, '#5b4b8a'); }
      for (const bx of s.boxes) {
        if (bx.wait > 0) continue;
        c.fillStyle = '#ffd479';
        c.fillRect(bx.x - 15, bx.y - 15, 30, 30);
        api.text(c, '?', bx.x, bx.y + 1, 24, '#3a2500');
      }
      s.karts.forEach((k, i) => {
        c.save();
        c.translate(k.x, k.y);
        c.rotate(k.a);
        c.fillStyle = 'rgba(0,0,0,.3)';
        c.fillRect(-20, -14, 46, 34);
        c.fillStyle = '#15121f';
        for (const [x, y] of [[-19, -19], [9, -19], [-19, 11], [9, 11]]) c.fillRect(x, y, 12, 8);
        c.fillStyle = api.colours[i];
        c.beginPath(); c.moveTo(27, 0); c.lineTo(12, -13); c.lineTo(-22, -13); c.lineTo(-22, 13); c.lineTo(12, 13); c.closePath(); c.fill();
        api.circle(c, -4, 0, 9, '#fff');
        api.circle(c, 0, 0, 4, '#15121f');
        if (k.fast > 0 || k.v > TOP + 40) { api.circle(c, -30, 0, 8, '#ff8c42'); api.circle(c, -40, 0, 5, '#ffd479'); }
        c.restore();
        api.text(c, i === seat ? 'You' : api.names[i], k.x, k.y - 32, 18, i === seat ? '#ffd479' : '#fff');
      });
      for (const o of s.rockets) api.text(c, '🚀', o.x, o.y, 30);
      /* Heads-up: map, boost and item. */
      const mx = vx + 370, my = vy + 8, sc = 100 / W;
      c.fillStyle = 'rgba(0,0,0,.55)';
      c.fillRect(mx, my, 102, H * sc + 2);
      c.save();
      c.translate(mx, my);
      c.scale(sc, sc);
      trace(); c.strokeStyle = '#8f8ab0'; c.lineWidth = 80; c.stroke();
      s.karts.forEach((k, i) => api.circle(c, k.x, k.y, i === seat ? 70 : 52, api.colours[i]));
      c.restore();
      if (s.karts[seat]) {
        c.fillStyle = 'rgba(0,0,0,.55)';
        c.fillRect(vx + 10, vy + 10, 140, 18);
        c.fillStyle = '#5ee7e0';
        c.fillRect(vx + 13, vy + 13, 134 * me.boost, 12);
        api.circle(c, vx + 36, vy + 66, 28, 'rgba(0,0,0,.55)');
        api.text(c, ICONS[me.item] || '·', vx + 36, vy + 68, 30);
        if (me.off && !me.done && me.spin <= 0) {
          const to = node(Math.floor(me.prog) + 2), ang = Math.atan2(to[1] - me.y, to[0] - me.x);
          c.save();
          c.translate(me.x + Math.cos(ang) * 70, me.y + Math.sin(ang) * 70);
          c.rotate(ang);
          c.fillStyle = '#ffd479';
          c.beginPath(); c.moveTo(18, 0); c.lineTo(-10, -14); c.lineTo(-10, 14); c.fill();
          c.restore();
        }
      }
      if (s.go > 0) api.text(c, String(Math.ceil(s.go)), me.x, me.y - 100, 90, '#ffd479');
      else if (s.t < 1) api.text(c, 'GO!', me.x, me.y - 100, 80, '#5ee76f');
    },
    status(s, seat) {
      if (s.go > 0) return 'Get ready…';
      const k = s.karts[seat], left = s.end < LIMIT ? `  ·  ${Math.max(0, Math.ceil(s.end - s.t))}s left` : '';
      if (!k) return `Kart race${left}`;
      if (k.done) return `Finished!${left}`;
      return `Lap ${Math.min(LAPS, laps(k) + 1)}/${LAPS}  ·  place ${order(s).indexOf(seat) + 1}/${s.karts.length}${left}`;
    },
  });
})();
