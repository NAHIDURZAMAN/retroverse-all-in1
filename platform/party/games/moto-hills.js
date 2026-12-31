/* Moto Hills: a side-view dirt bike race over jumpy hills. Lean to land on your wheels. */
(function () {
  'use strict';
  const GOAL = 21000, LIMIT = 150, G = 900, R = 16, VW = 480, VH = 540;
  const r2 = (v) => Math.round(v * 100) / 100;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  /* Ground height (bigger is lower). Built from the few numbers kept in the state. */
  function ground(s, x) {
    const ease = Math.max(0, Math.min(1, (x - 250) / 700)) * Math.max(0, Math.min(1, (GOAL + 100 - x) / 500));
    let y = 0;
    for (const w of s.waves) y += w[0] * Math.sin((x / w[1]) * Math.PI * 2 + w[2]);
    y *= ease;
    for (const [at, high, long] of s.ramps) {
      if (x > at && x <= at + long) y -= high * ((x - at) / long) ** 1.4;
      else if (x > at + long && x < at + long + 24) y -= high * (1 - (x - at - long) / 24);
    }
    return y;
  }
  const slope = (s, x) => Math.atan2(ground(s, x + 6) - ground(s, x - 6), 12);
  const order = (s) => s.bikes.map((b, i) => i).sort((i, j) => {
    const p = s.bikes[i], q = s.bikes[j];
    if (p.done && q.done) return p.done - q.done;
    if (p.done || q.done) return p.done ? -1 : 1;
    return q.x - p.x;
  });

  function ride(s, b, input, dt) {
    if (b.wait > 0) {
      b.wait = r2(b.wait - dt);
      if (b.wait <= 0) { b.y = r2(ground(s, b.x)); b.a = r2(slope(s, b.x)); b.v = 60; b.vy = 0; b.air = false; b.safe = 1; }
      return;
    }
    b.safe = r2(Math.max(0, (b.safe || 0) - dt));
    b.fast = r2(Math.max(0, b.fast - dt));
    const lean = input.x || 0, gas = input.a && !b.done, top = b.fast > 0 ? 540 : 420;
    if (!b.air) {
      const a = slope(s, b.x);
      let acc = Math.sin(a) * G * 0.45 - b.v * 0.35;
      if (gas) acc += 430;
      if (input.b) acc -= 520;
      if (b.done) acc -= 300;
      b.v = r2(Math.max(input.b || b.done ? 0 : -120, Math.min(top, b.v + acc * dt)));
      const vx = b.v * Math.cos(a), vy = b.v * Math.sin(a), nx = b.x + vx * dt;
      const fall = b.y + vy * dt + G * dt * dt, floor = ground(s, nx);
      b.x = r2(Math.max(20, nx));
      if (fall < floor - 0.8) { b.air = true; b.y = r2(fall); b.vy = r2(vy + G * dt); b.spun = 0; b.hang = 0; } else {
        b.y = r2(floor);
        b.a = r2(b.a + wrap(slope(s, b.x) + lean * 0.25 - b.a) * Math.min(1, 14 * dt));
      }
      b.vx = r2(vx);
    } else {
      b.hang = r2(b.hang + dt);
      b.vy = r2(b.vy + G * dt);
      b.x = r2(Math.max(20, b.x + b.vx * dt));
      b.y = r2(b.y + b.vy * dt);
      /* An open throttle lifts the nose, so long jumps need leaning forward. */
      const turn = (lean * 4.4 - (gas ? 1.9 : 0)) * dt;
      b.a = r2(wrap(b.a + turn));
      b.spun = r2(b.spun + turn);
      if (b.y >= ground(s, b.x)) {
        const a = slope(s, b.x), off = Math.abs(wrap(b.a - a));
        b.y = r2(ground(s, b.x));
        b.air = false;
        if (off > 1.25 && b.safe <= 0 && b.hang > 0.25) { b.wait = 1.3; b.v = 0; return; }
        b.v = r2(Math.max(0, b.vx * Math.cos(a) + b.vy * Math.sin(a)) * (off > 0.7 ? 0.6 : 0.95));
        if (Math.abs(b.spun) > 5 && off <= 0.7) b.fast = 1.6;
        b.a = r2(a);
      }
    }
    if (b.fast > 0 && !b.air && gas) b.v = r2(Math.min(540, b.v + 500 * dt));
  }

  window.Arena.game({
    id: 'moto-hills', width: VW, height: VH,
    controls: { stick: true, buttons: [{ id: 'b', label: 'Brake', key: 'z' }, { id: 'a', label: 'Gas', key: ' ' }] },
    help: 'Hold Gas. It lifts your nose in the air: push the stick ▶ to land flat.',
    setup(n, api) {
      const s = { t: 0, go: 3, end: LIMIT, waves: [[46, r2(api.random(950, 1200)), r2(api.random(0, 6))], [24, r2(api.random(480, 600)), r2(api.random(0, 6))], [7, r2(api.random(230, 300)), r2(api.random(0, 6))]], ramps: [], bikes: [] };
      for (let x = 1400; x < GOAL - 900; x += Math.round(api.random(1100, 1800))) s.ramps.push([x, Math.round(api.random(60, 110)), Math.round(api.random(170, 230))]);
      for (let i = 0; i < n; i++) s.bikes.push({ x: 120, y: 0, v: 0, vx: 0, vy: 0, a: 0, air: false, wait: 0, fast: 0, spun: 0, hang: 0, done: 0 });
      return s;
    },
    step(s, dt, inputs) {
      if (s.go > 0) { s.go = r2(s.go - dt); return; }
      s.t = r2(s.t + dt);
      s.bikes.forEach((b, i) => {
        ride(s, b, inputs[i], dt);
        if (!b.done && b.x >= GOAL) { b.done = s.t; if (s.end === LIMIT) s.end = r2(Math.min(LIMIT, s.t + 15)); }
      });
      if (s.bikes.every((b) => b.done) || s.t >= s.end) {
        /* Riders level at the line share the win. */
        const first = s.bikes[order(s)[0]];
        s.winner = s.bikes.map((b, i) => (b.done === first.done && (b.done || b.x === first.x) ? i : -1)).filter((i) => i >= 0);
      }
    },
    bot(s, seat) {
      const b = s.bikes[seat];
      return { a: true, b: false, x: b.air ? Math.max(-1, Math.min(1, wrap(slope(s, b.x + b.vx * 0.2) - b.a) * 2)) : 0 };
    },
    camera(s, seat) {
      const b = s.bikes[seat] || s.bikes[order(s)[0]];
      return { x: b.x - 150, y: b.y - 320, w: VW, h: VH };
    },
    draw(c, s, seat, api) {
      const me = s.bikes[seat] || s.bikes[order(s)[0]], vx = me.x - 150, vy = me.y - 320;
      const sky = c.createLinearGradient(0, vy, 0, vy + VH);
      sky.addColorStop(0, '#241b4d'); sky.addColorStop(1, '#ff9a6b');
      c.fillStyle = sky;
      c.fillRect(vx, vy, VW, VH);
      api.circle(c, vx + 370, vy + 130, 46, '#ffd479');
      c.fillStyle = 'rgba(60,35,100,.55)';
      c.beginPath();
      c.moveTo(vx, vy + VH);
      for (let x = 0; x <= VW; x += 20) c.lineTo(vx + x, vy + 320 + Math.sin((vx * 0.25 + x) / 90) * 40 + Math.sin((vx * 0.25 + x) / 37) * 14);
      c.lineTo(vx + VW, vy + VH);
      c.fill();
      c.beginPath();
      c.moveTo(vx - 10, vy + VH + 40);
      for (let x = -10; x <= VW + 10; x += 6) c.lineTo(vx + x, ground(s, vx + x) + R);
      c.lineTo(vx + VW + 10, vy + VH + 40);
      c.closePath();
      c.fillStyle = '#6b3f2a';
      c.fill();
      c.strokeStyle = '#5ee76f';
      c.lineWidth = 7;
      c.beginPath();
      for (let x = -10; x <= VW + 10; x += 6) c.lineTo(vx + x, ground(s, vx + x) + R);
      c.stroke();
      for (let x = Math.ceil(vx / 500) * 500; x < vx + VW; x += 500) if (x > 0 && x < GOAL) api.text(c, `${Math.round((GOAL - x) / 100)} to go`, x, ground(s, x) + 60, 18, 'rgba(255,255,255,.55)');
      for (let k = 0; k < 2; k++) {
        const x = [120, GOAL][k];
        if (x < vx - 60 || x > vx + VW + 60) continue;
        const y = ground(s, x) + R;
        c.fillStyle = '#fff';
        c.fillRect(x - 3, y - 150, 6, 150);
        for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { c.fillStyle = (i + j) & 1 ? '#111' : '#fff'; c.fillRect(x + 3 + i * 14, y - 150 + j * 14, 14, 14); }
        api.text(c, k ? 'FINISH' : 'START', x + 30, y - 165, 20);
      }
      const list = s.bikes.map((b, i) => i).sort((i, j) => (i === seat) - (j === seat));
      for (const i of list) {
        const b = s.bikes[i];
        if (b.x < vx - 60 || b.x > vx + VW + 60) continue;
        c.save();
        c.globalAlpha = seat >= 0 && i !== seat ? 0.75 : 1;
        c.translate(b.x, b.y);
        c.rotate(b.wait > 0 ? b.a + 2.6 : b.a);
        for (const x of [-22, 22]) { api.circle(c, x, 3, 13, '#15121f'); api.circle(c, x, 3, 5, '#cfcbe6'); }
        c.strokeStyle = api.colours[i];
        c.lineWidth = 9;
        c.lineCap = 'round';
        c.beginPath(); c.moveTo(-22, 1); c.lineTo(-6, -12); c.lineTo(12, -10); c.lineTo(22, 2); c.stroke();
        c.lineWidth = 7;
        c.beginPath(); c.moveTo(-8, -16); c.lineTo(0, -32); c.lineTo(15, -20); c.stroke();
        api.circle(c, 3, -42, 11, api.colours[i]);
        api.circle(c, 8, -43, 4, '#15121f');
        if (b.fast > 0) { api.circle(c, -40, 0, 8, '#ff8c42'); api.circle(c, -52, 0, 5, '#ffd479'); }
        c.restore();
        const stack = s.bikes.filter((o, j) => j < i && Math.abs(o.x - b.x) < 55 && Math.abs(o.y - b.y) < 40).length;
        api.text(c, i === seat ? 'You' : api.names[i], b.x, b.y - 72 - stack * 18, 17, i === seat ? '#ffd479' : '#fff');
        if (b.wait > 0) api.text(c, '💫', b.x, b.y - 95, 28);
      }
      /* Progress bar with everyone on it. */
      c.fillStyle = 'rgba(0,0,0,.45)';
      c.fillRect(vx + 16, vy + 16, VW - 32, 14);
      api.text(c, '🏁', vx + VW - 18, vy + 23, 20);
      for (const i of list) api.circle(c, vx + 22 + Math.min(1, s.bikes[i].x / GOAL) * (VW - 60), vy + 23, i === seat ? 11 : 8, api.colours[i]);
      if (me.fast > 0) api.text(c, 'FLIP BOOST!', vx + VW / 2, vy + 70, 30, '#ffd479');
      if (s.go > 0) api.text(c, String(Math.ceil(s.go)), vx + VW / 2, vy + 190, 90, '#ffd479');
      else if (s.t < 1) api.text(c, 'GO!', vx + VW / 2, vy + 190, 80, '#5ee76f');
    },
    status(s, seat) {
      if (s.go > 0) return 'Get ready…';
      const b = s.bikes[seat], left = s.end < LIMIT ? `  ·  ${Math.max(0, Math.ceil(s.end - s.t))}s left` : `  ·  ${Math.ceil(LIMIT - s.t)}s`;
      if (!b) return `Hill race${left}`;
      if (b.done) return `Finished!${left}`;
      return `Place ${order(s).indexOf(seat) + 1}/${s.bikes.length}  ·  ${Math.round((b.x / GOAL) * 100)}%${left}`;
    },
  });
})();
