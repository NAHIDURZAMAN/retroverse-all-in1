/* Sky Bouncers (sky-brawlers): jump and punch on floating islands; send the others flying. */
(function () {
  'use strict';
  const W = 520, H = 660, TIME = 150, LIVES = 3, HALF = 17, TALL = 46, GRAVITY = 1500;
  /* Platforms: left, right, top. The first is solid ground; the others can be jumped through. */
  const LAND = [[80, 440, 450], [75, 195, 340], [325, 445, 340], [200, 320, 235]];
  const r1 = (v) => Math.round(v * 10) / 10;
  const START = [[140, 450], [380, 450], [135, 340], [385, 340]];
  const place = (p, x, y) => Object.assign(p, { x, y, vx: 0, vy: 0, dmg: 0, jumps: 2, safe: 2, stun: 0, swing: 0, cool: 0, drop: 0, lift: true, by: -1 });
  window.Arena.game({
    id: 'sky-brawlers', width: W, height: H,
    controls: { stick: true, buttons: [{ id: 'b', label: 'Punch', key: 'f' }, { id: 'a', label: 'Jump', key: ' ' }] },
    help: 'Jump twice, punch (stick up hits upward). Knock others off!',
    setup(n) {
      const s = { time: TIME, p: [] };
      for (let i = 0; i < n; i++) {
        const p = { lives: LIVES, wait: 0, ko: 0, face: i % 2 ? -1 : 1, up: false };
        place(p, ...START[i]);
        s.p.push(p);
      }
      return s;
    },
    step(s, dt, inputs, api) {
      s.time -= dt;
      const wild = s.time < 45 ? 1.5 : 1;
      s.p.forEach((p, i) => {
        if (p.lives <= 0) return;
        if (p.wait > 0) {
          p.wait -= dt;
          if (p.wait <= 0) place(p, 160 + api.random(0, 200), 140);
          return;
        }
        const input = inputs[i];
        p.safe = Math.max(0, p.safe - dt);
        p.stun -= dt; p.swing -= dt; p.cool -= dt; p.drop -= dt;
        if (p.stun <= 0) {
          p.vx += (input.x * 230 - p.vx) * Math.min(1, dt * 12);
          if (Math.abs(input.x) > 0.2) p.face = Math.sign(input.x);
          if (input.pressed.a && p.jumps > 0) { p.vy = -620; p.jumps -= 1; }
          if (input.y > 0.7) p.drop = 0.18;
          if (input.pressed.b && p.cool <= 0) {
            p.cool = 0.42; p.swing = 0.18;
            p.up = input.y < -0.5;
            /* An upward punch in the air gives one extra lift to climb back. */
            if (p.up && p.lift && p.jumps < 2) { p.vy = -640; p.lift = false; }
            const hx = p.x + (p.up ? 0 : p.face * 30), hy = p.y - (p.up ? TALL + 14 : 24);
            s.p.forEach((o, j) => {
              if (j === i || o.lives <= 0 || o.wait > 0 || o.safe > 0 || Math.abs(o.x - hx) > 40 || Math.abs(o.y - 23 - hy) > 40) return;
              o.dmg += 12;
              const power = (230 + o.dmg * 6) * wild;
              o.vx = p.up ? p.face * power * 0.25 : p.face * power;
              o.vy = p.up ? -power * 1.1 : -power * 0.55;
              o.stun = Math.min(0.55, 0.12 + o.dmg / 400);
              o.by = i;
            });
          }
        } else p.vx *= Math.pow(0.35, dt);
        const before = p.y;
        p.vy = Math.min(900, p.vy + GRAVITY * dt);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        LAND.forEach(([l, r, top], k) => {
          if (p.vy >= 0 && before <= top + 0.5 && p.y >= top && p.x > l - 8 && p.x < r + 8 && !(k && p.drop > 0)) {
            p.y = top; p.vy = 0; p.jumps = 2; p.lift = true;
          }
        });
        /* The sides and underside of the main island are solid. */
        if (p.y > 452 && p.y < 540 && p.x > 80 - HALF && p.x < 440 + HALF) p.x = p.x < W / 2 ? 80 - HALF : 440 + HALF;
        p.x = r1(p.x); p.y = r1(p.y); p.vx = r1(p.vx); p.vy = r1(p.vy);
        if (p.x < -40 || p.x > W + 40 || p.y > H + 60 || p.y < -120) {
          p.lives -= 1;
          if (p.by >= 0 && p.by !== i) s.p[p.by].ko += 1;
          p.wait = 1.6;
          p.dmg = 0;
        }
      });
      const left = s.p.filter((p) => p.lives > 0).length;
      if (left <= 1 || s.time <= 0) {
        s.time = Math.max(0, s.time);
        const rank = s.p.map((p) => (p.lives > 0 ? p.lives * 100000 + p.ko * 1000 + (999 - Math.min(999, p.dmg)) : 0)), best = Math.max(...rank);
        s.winner = best > 0 ? rank.map((v, i) => (v === best ? i : -1)).filter((i) => i >= 0) : -1;
      }
    },
    bot(s, seat) {
      const p = s.p[seat];
      if (!p || p.lives <= 0 || p.wait > 0) return {};
      if (p.x < 90 || p.x > 430 || p.y > 455) return { x: p.x < W / 2 ? 1 : -1, pressed: p.vy > 0 ? { a: true, b: p.jumps === 0 } : {}, y: p.jumps === 0 ? -1 : 0 };
      const o = s.p.find((q, j) => j !== seat && q.lives > 0 && q.wait <= 0);
      if (!o) return {};
      const near = Math.abs(o.x - p.x) < 55 && Math.abs(o.y - p.y) < 50;
      return { x: near ? Math.sign(o.x - p.x) * 0.3 : Math.sign(o.x - p.x) * 0.6, pressed: { b: near && p.cool < -0.3, a: o.y < p.y - 60 && p.vy >= 0 && p.jumps > 0 } };
    },
    draw(c, s, seat, api) {
      const sky = c.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#3b2b78');
      sky.addColorStop(0.55, '#7a5fc0');
      sky.addColorStop(1, '#f3a6b8');
      c.fillStyle = sky;
      c.fillRect(0, 0, W, H);
      for (const [x, y, r] of [[70, 130, 26], [430, 190, 34], [120, 590, 40], [400, 620, 46]]) {
        for (const [dx, dy, k] of [[0, 0, 1], [-r, 6, 0.7], [r, 7, 0.75]]) api.circle(c, x + dx, y + dy, r * k, 'rgba(255,255,255,.22)');
      }
      LAND.forEach(([l, r, top], k) => {
        if (!k) {
          c.fillStyle = '#8a5a3b';
          c.beginPath(); c.moveTo(l, top + 8); c.lineTo(r, top + 8); c.lineTo(r - 60, top + 85); c.lineTo(W / 2, top + 105); c.lineTo(l + 60, top + 85); c.closePath(); c.fill();
        }
        c.fillStyle = k ? '#fff4d8' : '#63c46b';
        c.beginPath(); c.roundRect(l, top, r - l, k ? 13 : 18, 7); c.fill();
      });
      s.p.forEach((p, i) => {
        if (p.lives <= 0 || p.wait > 0) return;
        const { x, y } = p;
        c.globalAlpha = p.safe > 0 ? 0.6 : 1;
        c.fillStyle = '#2a2350';
        c.fillRect(x - 13, y - 9, 9, 9);
        c.fillRect(x + 4, y - 9, 9, 9);
        c.fillStyle = api.colours[i];
        c.beginPath(); c.roundRect(x - HALF, y - TALL, HALF * 2, TALL - 6, 16); c.fill();
        c.lineWidth = i === seat ? 4 : 2;
        c.strokeStyle = i === seat ? '#fff' : '#2a2350';
        c.stroke();
        for (const e of [-6, 7]) {
          api.circle(c, x + e + p.face * 3, y - 31, 5.5, '#fff');
          api.circle(c, x + e + p.face * 5, y - 31, 2.8, '#17132b');
        }
        if (p.swing > 0) api.text(c, p.up ? '💥' : '🥊', x + (p.up ? 0 : p.face * 32), y - (p.up ? TALL + 16 : 22), 28);
        c.globalAlpha = 1;
        api.text(c, api.names[i].slice(0, 9), x, y - TALL - 13, 17);
        /* Someone flung above the screen still shows. */
        if (y < 20) { api.circle(c, api.clamp(x, 12, W - 12), 14, 11, api.colours[i]); api.text(c, '▲', api.clamp(x, 12, W - 12), 14, 13, '#17132b'); }
      });
      const w = W / s.p.length;
      s.p.forEach((p, i) => {
        c.fillStyle = 'rgba(20,17,43,.75)';
        c.beginPath(); c.roundRect(w * i + 4, H - 66, w - 8, 60, 10); c.fill();
        api.text(c, api.names[i].slice(0, 9), w * i + w / 2, H - 52, 16, api.colours[i]);
        api.text(c, p.lives > 0 ? `${Math.floor(p.dmg)}%` : 'out', w * i + w / 2, H - 33, 19, p.dmg > 60 ? '#ff8a6a' : '#fff');
        api.text(c, '❤'.repeat(Math.max(0, p.lives)), w * i + w / 2, H - 15, 15, '#ff6b8a');
      });
      if (s.time < 45 && s.time > 41) api.text(c, 'Sudden bounce! Hits fly further', W / 2, 60, 22);
    },
    status(s, seat) {
      const p = s.p[seat];
      return `${Math.ceil(s.time)}s${p ? (p.lives > 0 ? `  ·  lives ${p.lives}` : '  ·  out, watch the finish') : ''}`;
    },
  });
})();
