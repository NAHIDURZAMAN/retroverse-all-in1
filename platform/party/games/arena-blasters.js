/* Foam Frenzy (arena-blasters): a top-down foam-dart battle among pillows and crates. */
(function () {
  'use strict';
  const W = 600, H = 780, TOP = 60, TIME = 130, GOAL = 10, R = 24;
  /* Cover: x, y, width, height, kind (0 crate, 1 cushion). */
  const COVER = [
    [250, 250, 100, 46, 1], [250, 544, 100, 46, 1], [90, 180, 70, 70, 0], [440, 180, 70, 70, 0],
    [90, 590, 70, 70, 0], [440, 590, 70, 70, 0], [0, 397, 110, 46, 1], [490, 397, 110, 46, 1], [266, 386, 68, 68, 0],
  ];
  const SPAWNS = [[55, 110], [545, 730], [545, 110], [55, 730], [300, 110], [300, 730]];
  const r1 = (v) => Math.round(v * 10) / 10;
  const inBox = (x, y, pad, b) => x > b[0] - pad && x < b[0] + b[2] + pad && y > b[1] - pad && y < b[1] + b[3] + pad;
  function clearLine(a, b) {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 12);
    for (let k = 1; k < n; k++) {
      const x = a.x + ((b.x - a.x) * k) / n, y = a.y + ((b.y - a.y) * k) / n;
      if (COVER.some((box) => inBox(x, y, 0, box))) return false;
    }
    return true;
  }
  function move(p, dx, dy, api) {
    p.x = api.clamp(p.x + dx, R, W - R);
    p.y = api.clamp(p.y + dy, TOP + R, H - R);
    for (const [bx, by, bw, bh] of COVER) {
      const nx = api.clamp(p.x, bx, bx + bw), ny = api.clamp(p.y, by, by + bh), d = Math.hypot(p.x - nx, p.y - ny);
      if (d > 0 && d < R) { p.x = nx + ((p.x - nx) / d) * R; p.y = ny + ((p.y - ny) / d) * R; } else if (d === 0) p.y = p.y < by + bh / 2 ? by - R : by + bh + R;
    }
    p.x = r1(p.x); p.y = r1(p.y);
  }
  const facing = (x, y) => Math.round(Math.atan2(H / 2 - y, W / 2 - x) * 100) / 100;
  window.Arena.game({
    id: 'arena-blasters', width: W, height: H,
    controls: { stick: true, buttons: [{ id: 'a', label: 'Fire', key: ' ' }, { id: 'b', label: 'Roll', key: 'f' }] },
    help: 'Steer to aim, hold Fire. First to 10 knockouts wins.',
    setup(n) {
      const s = { time: TIME, p: [], darts: [], snack: null, next: 10 };
      for (let i = 0; i < n; i++) {
        const [x, y] = SPAWNS[i];
        s.p.push({ x, y, a: facing(x, y), hp: 3, wait: 0, safe: 2, ammo: 6, load: 0, cool: 0, roll: 0, rcool: 0, ko: 0, hits: 0 });
      }
      return s;
    },
    step(s, dt, inputs, api) {
      s.time -= dt;
      s.p.forEach((p, i) => {
        const input = inputs[i];
        if (p.hp <= 0) {
          p.wait -= dt;
          if (p.wait > 0) return;
          let best = SPAWNS[0], far = -1;
          for (const spot of SPAWNS) {
            const d = Math.min(...s.p.map((o, j) => (j === i || o.hp <= 0 ? 9999 : Math.hypot(o.x - spot[0], o.y - spot[1]))));
            if (d + api.random(0, 40) > far) { far = d; best = spot; }
          }
          Object.assign(p, { x: best[0], y: best[1], a: facing(best[0], best[1]), hp: 3, safe: 2, ammo: 6, load: 0 });
          return;
        }
        p.safe = Math.max(0, p.safe - dt);
        p.cool -= dt; p.rcool -= dt;
        if (input.x || input.y) p.a = Math.round(Math.atan2(input.y, input.x) * 100) / 100;
        if (input.pressed.b && p.rcool <= 0) { p.roll = 0.22; p.rcool = 2; }
        if (p.roll > 0) { p.roll -= dt; move(p, Math.cos(p.a) * 560 * dt, Math.sin(p.a) * 560 * dt, api); } else if (input.x || input.y) move(p, input.x * 185 * dt, input.y * 185 * dt, api);
        if (p.ammo <= 0) { p.load -= dt; if (p.load <= 0) p.ammo = 6; }
        if ((input.a || input.pressed.a) && p.cool <= 0 && p.ammo > 0) {
          /* A gentle nudge towards whoever is nearly in front. */
          let aim = p.a, best = 0.55;
          s.p.forEach((o, j) => {
            if (j === i || o.hp <= 0) return;
            const want = Math.atan2(o.y - p.y, o.x - p.x), off = Math.abs(Math.atan2(Math.sin(want - p.a), Math.cos(want - p.a)));
            if (off < best && clearLine(p, o)) { best = off; aim = want; }
          });
          s.darts.push({ x: r1(p.x + Math.cos(aim) * R), y: r1(p.y + Math.sin(aim) * R), vx: Math.round(Math.cos(aim) * 460), vy: Math.round(Math.sin(aim) * 460), by: i, life: 1.3 });
          p.cool = 0.32;
          p.ammo -= 1;
          if (p.ammo <= 0) p.load = 1.2;
        }
        if (s.snack && Math.hypot(s.snack[0] - p.x, s.snack[1] - p.y) < R + 14) { p.hp = 3; p.ammo = 6; p.safe = 1.5; s.snack = null; s.next = 10; }
      });
      s.darts = s.darts.filter((d) => {
        for (let k = 0; k < 3; k++) {
          d.x += (d.vx * dt) / 3; d.y += (d.vy * dt) / 3;
          if (d.x < 0 || d.x > W || d.y < TOP || d.y > H || COVER.some((box) => inBox(d.x, d.y, 3, box))) return false;
          for (let j = 0; j < s.p.length; j++) {
            const o = s.p[j];
            if (j === d.by || o.hp <= 0 || Math.hypot(o.x - d.x, o.y - d.y) > R + 4) continue;
            if (o.safe <= 0) {
              o.hp -= 1;
              s.p[d.by].hits += 1;
              if (o.hp <= 0) { o.wait = 2.2; s.p[d.by].ko += 1; }
            }
            return false;
          }
        }
        d.x = r1(d.x); d.y = r1(d.y);
        d.life -= dt;
        return d.life > 0;
      });
      if (!s.snack) {
        s.next -= dt;
        if (s.next <= 0) s.snack = api.random() < 0.5 ? [300, 330] : [300, 510];
      }
      const top = Math.max(...s.p.map((p) => p.ko));
      if (s.time <= 0 || top >= GOAL) {
        s.time = Math.max(0, s.time);
        const rank = s.p.map((p) => p.ko * 1000 + p.hits), best = Math.max(...rank);
        s.winner = best > 0 ? rank.map((v, i) => (v === best ? i : -1)).filter((i) => i >= 0) : -1;
      }
    },
    bot(s, seat) {
      const p = s.p[seat];
      if (!p || p.hp <= 0) return {};
      const o = s.p.filter((q, j) => j !== seat && q.hp > 0).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      if (!o) return {};
      const d = Math.hypot(o.x - p.x, o.y - p.y) || 1, wobble = Math.sin(s.time * 2 + seat) * 0.9;
      const a = Math.atan2(o.y - p.y, o.x - p.x) + (d < 220 ? wobble * 0.4 : wobble);
      return { x: Math.cos(a) * 0.7, y: Math.sin(a) * 0.7, a: d < 320 };
    },
    draw(c, s, seat, api) {
      c.fillStyle = '#2b5f57';
      c.fillRect(0, 0, W, H);
      c.fillStyle = 'rgba(255,255,255,.05)';
      for (let x = 0; x < 10; x++) for (let y = 0; y < 12; y++) if ((x + y) % 2) c.fillRect(x * 60, TOP + y * 60, 60, 60);
      for (const [x, y, w, h, kind] of COVER) {
        c.fillStyle = 'rgba(0,0,0,.25)';
        c.beginPath(); c.roundRect(x + 4, y + 8, w, h, kind ? 20 : 6); c.fill();
        c.fillStyle = kind ? '#b47ee8' : '#c98b4e';
        c.beginPath(); c.roundRect(x, y, w, h, kind ? 20 : 6); c.fill();
        c.strokeStyle = kind ? '#e3c8ff' : '#7a4f27';
        c.lineWidth = 4;
        c.beginPath();
        if (kind) c.roundRect(x + 8, y + 8, w - 16, h - 16, 12);
        else { c.rect(x + 5, y + 5, w - 10, h - 10); c.moveTo(x + 5, y + 5); c.lineTo(x + w - 5, y + h - 5); }
        c.stroke();
      }
      if (s.snack) {
        api.circle(c, s.snack[0], s.snack[1], 19, '#fff6c9');
        api.text(c, '🍪', s.snack[0], s.snack[1] + 2, 26);
      }
      s.p.forEach((p, i) => {
        if (p.hp <= 0) return;
        c.save();
        c.translate(p.x, p.y);
        c.globalAlpha = p.safe > 0 ? 0.55 : 1;
        if (i === seat) { c.beginPath(); c.arc(0, 0, R + 6, 0, Math.PI * 2); c.strokeStyle = '#fff'; c.lineWidth = 4; c.stroke(); }
        c.rotate(p.a);
        c.fillStyle = '#ffb02e';
        c.fillRect(10, 6, 26, 12);
        c.fillStyle = '#2e2a55';
        c.fillRect(30, 7, 9, 10);
        api.circle(c, 0, 0, R - 2, api.colours[i]);
        for (const e of [-8, 8]) { api.circle(c, 9, e, 6, '#fff'); api.circle(c, 11, e, 3, '#17132b'); }
        c.restore();
        const above = Math.max(p.y - R, TOP + 32);
        api.text(c, api.names[i].slice(0, 9), p.x, above - 22, 18);
        for (let k = 0; k < 3; k++) api.circle(c, p.x - 14 + k * 14, above - 7, 5, k < p.hp ? '#ff6b8a' : 'rgba(0,0,0,.4)');
        if (i === seat) for (let k = 0; k < 6; k++) c.fillStyle = k < p.ammo ? '#ffd479' : 'rgba(0,0,0,.35)', c.fillRect(p.x - 23 + k * 8, p.y + R + 8, 6, 9);
      });
      for (const d of s.darts) {
        c.save();
        c.translate(d.x, d.y);
        c.rotate(Math.atan2(d.vy, d.vx));
        c.fillStyle = '#ffb02e';
        c.fillRect(-12, -4, 18, 8);
        api.circle(c, 7, 0, 6, api.colours[d.by]);
        c.restore();
      }
      c.fillStyle = '#14112b';
      c.fillRect(0, 0, W, TOP);
      const w = W / s.p.length;
      s.p.forEach((p, i) => {
        api.text(c, api.names[i].slice(0, s.p.length > 4 ? 6 : 10), w * i + w / 2, 18, s.p.length > 4 ? 17 : 20, api.colours[i]);
        api.text(c, `⭐${p.ko}`, w * i + w / 2, 42, 22);
      });
    },
    status(s, seat) {
      const p = s.p[seat];
      return `${Math.ceil(s.time)}s${p ? (p.hp > 0 ? `  ·  knockouts ${p.ko}/${GOAL}` : '  ·  back in a moment') : ''}`;
    },
  });
})();
