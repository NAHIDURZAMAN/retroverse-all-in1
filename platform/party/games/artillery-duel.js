/* Artillery Duel ("Hill Poppers"): take turns lobbing fizz bombs across hills that crumble. */
(function () {
  'use strict';
  const W = 360, H = 440, STEP = 6, COLS = W / STEP + 1, FLOOR = 420, G = 260, V = 4, LIMIT = 210, TURN = 15, BLAST = 44;
  const ground = (s, x) => {
    const f = Math.max(0, Math.min(COLS - 1.001, x / STEP)), i = Math.floor(f);
    return s.land[i] + (s.land[i + 1] - s.land[i]) * (f - i);
  };
  const living = (s) => s.tanks.map((t, i) => (t.hp > 0 ? i : -1)).filter((i) => i >= 0);
  const muzzle = (t) => { const a = t.angle * Math.PI / 180; return { x: t.x + Math.cos(a) * 16, y: t.y - 10 - Math.sin(a) * 16, vx: Math.cos(a) * t.power * V, vy: -Math.sin(a) * t.power * V }; };

  function nextTurn(s, api) {
    const alive = living(s);
    if (alive.length <= 1 || s.clock <= 0) return finish(s);
    let i = s.turn;
    do i = (i + 1) % s.tanks.length; while (s.tanks[i].hp <= 0);
    s.turn = i;
    s.time = TURN;
    s.wind = Math.round(api.random(-45, 45));
    s.shot = null;
  }
  function finish(s) {
    const best = Math.max(...s.tanks.map((t) => (t.hp > 0 ? t.hp * 1000 + t.dealt : 0)));
    const top = s.tanks.map((t, i) => (t.hp > 0 && t.hp * 1000 + t.dealt === best ? i : -1)).filter((i) => i >= 0);
    s.winner = top.length ? top : -1;
    s.shot = null;
  }
  function explode(s, x, y) {
    for (let i = 0; i < COLS; i++) {
      const d = Math.abs(i * STEP - x);
      if (d >= BLAST) continue;
      const half = Math.sqrt(BLAST * BLAST - d * d), top = y - half, bottom = y + half;
      /* Remove the part of the column that is inside the circle; what was above falls down. */
      const cut = Math.max(0, bottom - Math.max(s.land[i], top));
      s.land[i] = Math.round(Math.min(FLOOR, s.land[i] + cut));
    }
    const late = s.clock < LIMIT - 130 ? 2 : 1;
    s.tanks.forEach((t, i) => {
      if (t.hp <= 0) return;
      const d = Math.hypot(t.x - x, t.y - 8 - y);
      if (d < BLAST + 12) {
        const hurt = Math.min(t.hp, Math.round((12 + 38 * Math.max(0, 1 - d / (BLAST + 12))) * late));
        t.hp -= hurt;
        if (i !== s.turn) s.tanks[s.turn].dealt += hurt;
      }
      t.y = Math.round(ground(s, t.x));
    });
    s.boom = { x: Math.round(x), y: Math.round(y), t: 0.5 };
  }

  window.Arena.game({
    id: 'artillery-duel', width: W, height: H,
    controls: { stick: true, buttons: [{ id: 'a', label: 'Fire!', key: ' ' }] },
    help: 'Tap the sky to aim (stick to fine-tune), then Fire. Mind the wind!',
    setup(n, api) {
      const p1 = api.random(0, 6), p2 = api.random(0, 6), s = { clock: LIMIT, time: TURN, turn: 0, wind: Math.round(api.random(-30, 30)), land: [], tanks: [], shot: null, boom: null };
      for (let i = 0; i < COLS; i++) s.land.push(Math.round(310 + Math.sin(i * 0.11 + p1) * 48 + Math.sin(i * 0.27 + p2) * 20));
      const spots = Array.from({ length: n }, (_, i) => Math.round(30 + (W - 60) * (n === 1 ? 0.5 : i / (n - 1))));
      for (let i = 0; i < n; i++) s.tanks.push({ x: spots[i], y: Math.round(ground(s, spots[i])), hp: 100, angle: spots[i] < W / 2 ? 60 : 120, power: 55, dealt: 0 });
      return s;
    },
    step(s, dt, inputs, api) {
      s.clock -= dt;
      if (s.boom) { s.boom.t -= dt; if (s.boom.t <= 0) s.boom = null; }
      const t = s.tanks[s.turn];
      if (s.shot) {
        const p = s.shot;
        for (let k = 0; k < 4 && s.shot; k++) {
          const h = dt / 4;
          p.vx += s.wind * h;
          p.vy += G * h;
          p.x += p.vx * h;
          p.y += p.vy * h;
          p.age += h;
          const hit = s.tanks.some((o, i) => o.hp > 0 && (i !== s.turn || p.age > 0.3) && Math.hypot(o.x - p.x, o.y - 8 - p.y) < 13);
          if (hit || (p.x >= 0 && p.x <= W && p.y >= ground(s, p.x))) { explode(s, p.x, p.y); s.shot = null; s.pause = 1; } else if (p.x < -60 || p.x > W + 60 || p.age > 7) { s.shot = null; s.pause = 0.6; }
        }
        if (s.shot) for (const k of ['x', 'y', 'vx', 'vy', 'age']) s.shot[k] = Math.round(s.shot[k] * 100) / 100;
        return;
      }
      if (s.pause > 0) { s.pause -= dt; if (s.pause <= 0) nextTurn(s, api); return; }
      if (t.hp <= 0) { nextTurn(s, api); return; }
      s.time -= dt;
      const input = inputs[s.turn];
      for (const tap of input.taps) {
        const dx = tap.x - t.x, dy = Math.max(0, t.y - 10 - tap.y);
        t.angle = Math.round(Math.atan2(dy, dx) * 180 / Math.PI);
        t.power = Math.round(api.clamp(Math.hypot(dx, dy) / 2.2, 15, 100));
      }
      t.angle = Math.round(api.clamp(t.angle - input.x * 50 * dt, 0, 180) * 10) / 10;
      t.power = Math.round(api.clamp(t.power - input.y * 35 * dt, 15, 100) * 10) / 10;
      if (input.pressed.a || s.time <= 0) { s.shot = Object.assign(muzzle(t), { age: 0 }); s.time = 0; }
    },
    bot(s, seat, api) {
      if (s.turn !== seat || s.shot || s.pause > 0 || s.time > TURN - 2) return {};
      const me = s.tanks[seat], foes = living(s).filter((i) => i !== seat);
      if (!foes.length) return {};
      /* Try a range of shots on paper, keep the closest, then wobble it. */
      const foe = s.tanks[foes[0]];
      let best = { miss: 1e9, angle: 60, power: 60 };
      for (let angle = 25; angle <= 155; angle += 10) {
        for (let power = 25; power <= 100; power += 5) {
          const p = muzzle({ x: me.x, y: me.y, angle, power });
          for (let k = 0; k < 140; k++) {
            p.vx += s.wind * 0.05;
            p.vy += G * 0.05;
            p.x += p.vx * 0.05;
            p.y += p.vy * 0.05;
            if (p.x >= 0 && p.x <= W && p.y >= ground(s, p.x)) break;
          }
          const miss = Math.hypot(p.x - foe.x, p.y - foe.y);
          if (miss < best.miss) best = { miss, angle, power };
        }
      }
      const a = (best.angle + api.random(-5, 5)) * Math.PI / 180, d = (best.power + api.random(-5, 5)) * 2.2;
      return { taps: [{ x: me.x + Math.cos(a) * d, y: me.y - 10 - Math.sin(a) * d }], pressed: { a: true } };
    },
    draw(c, s, seat, api) {
      const sky = c.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#201a4a');
      sky.addColorStop(1, '#c96f8f');
      c.fillStyle = sky;
      c.fillRect(0, 0, W, H);
      api.circle(c, 290, 92, 26, '#ffd479');
      c.fillStyle = '#2f8f6b';
      c.beginPath();
      c.moveTo(0, H);
      s.land.forEach((y, i) => c.lineTo(i * STEP, y));
      c.lineTo(W, H);
      c.fill();
      c.strokeStyle = '#8ff0b0';
      c.lineWidth = 3;
      c.beginPath();
      s.land.forEach((y, i) => (i ? c.lineTo(i * STEP, y) : c.moveTo(0, y)));
      c.stroke();
      s.tanks.forEach((t, i) => {
        if (t.hp <= 0) { api.text(c, '💤', t.x, t.y - 10, 16); return; }
        const a = t.angle * Math.PI / 180;
        c.strokeStyle = '#f6f4ff';
        c.lineWidth = 6;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(t.x, t.y - 10);
        c.lineTo(t.x + Math.cos(a) * 18, t.y - 10 - Math.sin(a) * 18);
        c.stroke();
        api.circle(c, t.x, t.y - 8, 11, api.colours[i]);
        api.circle(c, t.x - 4, t.y - 11, 2.5, '#0c0a18');
        api.circle(c, t.x + 4, t.y - 11, 2.5, '#0c0a18');
        const ly = t.y - 36 - (i % 2) * 24;
        c.fillStyle = '#0c0a18aa';
        c.fillRect(t.x - 20, ly + 7, 40, 6);
        c.fillStyle = api.colours[i];
        c.fillRect(t.x - 20, ly + 7, 0.4 * t.hp, 6);
        api.text(c, i === seat ? 'You' : api.names[i].slice(0, 8), api.clamp(t.x, 26, W - 26), ly, 12);
        if (i === s.turn) api.text(c, '▼', t.x, ly - 16 + Math.sin(api.time * 6) * 3, 16, '#ffd479');
      });
      const t = s.tanks[s.turn];
      if (!s.shot && t.hp > 0 && s.turn === seat && !(s.pause > 0)) {
        /* Only the start of the path, so there is still some skill in it. */
        const p = muzzle(t);
        for (let k = 1; k <= 9; k++) {
          const u = k * 0.055;
          api.circle(c, p.x + p.vx * u + s.wind * u * u / 2, p.y + p.vy * u + G * u * u / 2, 3.2 - k * 0.22, '#fff');
        }
      }
      if (s.shot) {
        api.circle(c, s.shot.x, s.shot.y, 6, '#ffd479');
        api.circle(c, s.shot.x, s.shot.y, 3, '#fff');
        if (s.shot.y < 0) api.text(c, '▲', api.clamp(s.shot.x, 10, W - 10), 66, 18, '#ffd479');
      }
      if (s.boom) {
        c.globalAlpha = Math.max(0, s.boom.t * 2);
        api.circle(c, s.boom.x, s.boom.y, BLAST, '#ffd479');
        api.circle(c, s.boom.x, s.boom.y, BLAST * 0.55, '#fff');
        c.globalAlpha = 1;
      }
      const wind = Math.round(Math.abs(s.wind) / 9);
      api.text(c, `Wind ${s.wind < 0 ? '⬅' : '➡'} ${wind}`, 10, 18, 17, '#fff', 'left');
      api.text(c, `${Math.max(0, Math.ceil(s.clock))}s${s.clock < LIMIT - 130 ? '  ×2 DAMAGE' : ''}`, W - 10, 18, 15, '#ffd479', 'right');
      api.text(c, s.turn === seat ? `Your shot! ${Math.ceil(s.time)}` : `${api.names[s.turn]}’s shot`, W / 2, 44, 19);
      if (s.turn === seat) api.text(c, `angle ${Math.round(t.angle)}°  ·  power ${Math.round(t.power)}`, W / 2, H - 9, 13);
    },
    status(s, seat) {
      const t = s.tanks[seat];
      return t ? (t.hp > 0 ? `Health ${t.hp}  ·  damage dealt ${t.dealt}` : 'Napping — watch the finish') : 'Hill Poppers';
    },
  });
})();
