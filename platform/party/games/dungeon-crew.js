/* Dungeon Crew: heroes clear waves of grumpy critters together, then take on King Grumble. */
(function () {
  'use strict';
  const W = 400, H = 480, LIMIT = 230, WAVES = 5, WALL = 24;
  const KINDS = {
    blob: { hp: 5, speed: 42, r: 15, pts: 10 },
    bat: { hp: 3, speed: 78, r: 11, pts: 15 },
    shroom: { hp: 9, speed: 26, r: 16, pts: 25 },
    king: { hp: 150, speed: 30, r: 38, pts: 200 },
  };
  const r1 = (v) => Math.round(v * 10) / 10;
  const up = (s) => s.heroes.filter((h) => h.hp > 0);
  const near = (list, p) => list.reduce((best, o) => (!best || Math.hypot(o.x - p.x, o.y - p.y) < Math.hypot(best.x - p.x, best.y - p.y) ? o : best), null);

  function monster(s, kind, x, y, api) {
    const k = KINDS[kind], n = s.heroes.length;
    const hp = kind === 'king' ? k.hp * (0.5 + n * 0.5) : k.hp;
    s.mobs.push({ k: kind, x, y, hp, max: hp, cool: api.random(1.5, 3), flash: 0 });
  }
  function startWave(s, api) {
    s.wave++;
    s.rest = 0;
    const gate = () => [[api.random(60, W - 60), WALL + 10], [WALL + 10, api.random(60, H - 160)], [W - WALL - 10, api.random(60, H - 160)]][api.int(3)].map(Math.round);
    if (s.wave > WAVES) { monster(s, 'king', W / 2, 80, api); return; }
    const count = 3 + s.wave * 2 + s.heroes.length;
    for (let i = 0; i < count; i++) {
      const kind = s.wave >= 3 && i % 4 === 0 ? 'shroom' : s.wave >= 2 && i % 3 === 1 ? 'bat' : 'blob';
      const [x, y] = gate();
      monster(s, kind, x, y, api);
    }
  }
  function end(s, won) {
    s.time = Math.max(0, s.time);
    s.result = won ? 'The dungeon is safe!' : 'The crew retreats!';
    const best = Math.max(...s.heroes.map((h) => h.pts));
    s.winner = s.heroes.map((h, i) => (h.pts === best ? i : -1)).filter((i) => i >= 0);
  }
  function hurt(h) {
    if (h.hp <= 0 || h.safe > 0) return;
    h.hp--;
    h.safe = 1.2;
    if (h.hp <= 0) { h.nap = 9; h.help = 0; }
  }
  function damage(s, m, amount, seat) {
    if (m.hp <= 0) return;
    m.hp -= amount;
    m.flash = 0.1;
    s.heroes[seat].pts += amount;
    if (m.hp <= 0) {
      s.heroes[seat].pts += KINDS[m.k].pts;
      if (s.hearts.length < 3 && Math.random() < 0.12) s.hearts.push([Math.round(m.x), Math.round(m.y)]);
    }
  }

  window.Arena.game({
    id: 'dungeon-crew', width: W, height: H,
    controls: { stick: true, buttons: [{ id: 'a', label: 'Zap', key: ' ' }, { id: 'b', label: 'Spin', key: 'b' }] },
    help: 'Hold Zap to shoot, Spin when crowded. Stand by a dizzy friend to help.',
    setup(n) {
      const s = { time: LIMIT, wave: 0, rest: 2, result: '', heroes: [], mobs: [], shots: [], spores: [], hearts: [] };
      for (let i = 0; i < n; i++) s.heroes.push({ x: Math.round(W / 2 + (i - (n - 1) / 2) * 82), y: H - 90, hp: 4, pts: 0, cool: 0, spin: 0, safe: 2, nap: 0, help: 0, fx: 0, fy: -1 });
      return s;
    },
    step(s, dt, inputs, api) {
      s.time -= dt;
      s.heroes.forEach((h, i) => {
        const input = inputs[i];
        h.safe = Math.round(Math.max(0, h.safe - dt) * 1000) / 1000;
        h.cool -= dt;
        h.spin = Math.max(0, h.spin - dt);
        if (h.hp <= 0) {
          h.nap -= dt;
          if (up(s).some((o) => Math.hypot(o.x - h.x, o.y - h.y) < 40)) h.help += dt;
          if (h.help >= 1.5 || h.nap <= 0) { h.hp = 2; h.safe = 2; }
          return;
        }
        const len = Math.hypot(input.x, input.y);
        if (len > 0.15) {
          h.fx = r1(input.x / len);
          h.fy = r1(input.y / len);
          h.x = r1(api.clamp(h.x + input.x / Math.max(1, len) * 130 * dt, WALL + 14, W - WALL - 14));
          h.y = r1(api.clamp(h.y + input.y / Math.max(1, len) * 130 * dt, WALL + 14, H - WALL - 14));
        }
        if ((input.a || input.pressed.a) && h.cool <= 0) {
          const m = near(s.mobs, h);
          let dx = h.fx, dy = h.fy;
          if (m) { const d = Math.hypot(m.x - h.x, m.y - h.y) || 1; dx = (m.x - h.x) / d; dy = (m.y - h.y) / d; }
          s.shots.push({ x: r1(h.x), y: r1(h.y), vx: Math.round(dx * 320), vy: Math.round(dy * 320), by: i });
          h.cool = 0.38;
        }
        if (input.pressed.b && h.spin <= 0) {
          h.spin = 5;
          for (const m of s.mobs) {
            const d = Math.hypot(m.x - h.x, m.y - h.y) || 1;
            if (d > 75 + KINDS[m.k].r) continue;
            damage(s, m, 3, i);
            if (m.k !== 'king') { m.x = r1(api.clamp(m.x + (m.x - h.x) / d * 55, WALL, W - WALL)); m.y = r1(api.clamp(m.y + (m.y - h.y) / d * 55, WALL, H - WALL)); }
          }
          s.spores = s.spores.filter((p) => Math.hypot(p.x - h.x, p.y - h.y) > 90);
        }
        s.hearts = s.hearts.filter((p) => {
          if (h.hp >= 4 || Math.hypot(p[0] - h.x, p[1] - h.y) > 24) return true;
          h.hp++;
          return false;
        });
      });
      for (const p of s.shots) {
        p.x = r1(p.x + p.vx * dt);
        p.y = r1(p.y + p.vy * dt);
        const m = s.mobs.find((o) => o.hp > 0 && Math.hypot(o.x - p.x, o.y - p.y) < KINDS[o.k].r + 5);
        if (m) { damage(s, m, 1, p.by); p.gone = true; }
      }
      s.shots = s.shots.filter((p) => !p.gone && p.x > WALL && p.x < W - WALL && p.y > WALL && p.y < H - WALL).slice(-30);
      const targets = up(s);
      for (const m of s.mobs) {
        if (m.hp <= 0 || !targets.length) continue;
        const k = KINDS[m.k], h = near(targets, m), d = Math.hypot(h.x - m.x, h.y - m.y) || 1;
        m.x = r1(m.x + (h.x - m.x) / d * k.speed * dt);
        m.y = r1(m.y + (h.y - m.y) / d * k.speed * dt);
        m.flash = Math.max(0, m.flash - dt);
        m.cool -= dt;
        if (d < k.r + 10) hurt(h);
        if ((m.k === 'shroom' || m.k === 'king') && m.cool <= 0 && s.spores.length < 30) {
          m.cool = m.k === 'king' ? 2.2 : 3;
          const many = m.k === 'king' ? 10 : 1, base = Math.atan2(h.y - m.y, h.x - m.x);
          for (let j = 0; j < many; j++) {
            const a = base + j * Math.PI * 2 / many;
            s.spores.push({ x: m.x, y: m.y, vx: Math.round(Math.cos(a) * 105), vy: Math.round(Math.sin(a) * 105) });
          }
          if (m.k === 'king' && s.mobs.length < 6) monster(s, 'blob', m.x, m.y + 20, api);
        }
        m.cool = r1(m.cool * 10) / 10;
      }
      for (const p of s.spores) {
        p.x = r1(p.x + p.vx * dt);
        p.y = r1(p.y + p.vy * dt);
        const h = up(s).find((o) => Math.hypot(o.x - p.x, o.y - p.y) < 14);
        if (h) { hurt(h); p.gone = true; }
      }
      s.spores = s.spores.filter((p) => !p.gone && p.x > WALL && p.x < W - WALL && p.y > WALL && p.y < H - WALL);
      const kingDown = s.mobs.some((m) => m.k === 'king' && m.hp <= 0);
      s.mobs = s.mobs.filter((m) => m.hp > 0);
      if (kingDown) end(s, true);
      else if (!up(s).length || s.time <= 0) end(s, false);
      else if (!s.mobs.length) {
        if (s.rest <= 0) {
          s.rest = 2.5;
          for (const h of s.heroes) h.hp = Math.min(4, Math.max(2, h.hp + 1));
        }
        s.rest -= dt;
        if (s.rest <= 0) startWave(s, api);
      }
    },
    bot(s, seat) {
      const h = s.heroes[seat];
      const friend = s.heroes.find((o) => o !== h && o.hp <= 0);
      const m = near(s.mobs, h);
      let x = 0, y = 0;
      const goal = friend || m;
      if (goal) {
        const d = Math.hypot(goal.x - h.x, goal.y - h.y) || 1;
        const way = friend ? (d > 20 ? 1 : 0) : d > 150 ? 1 : d < 80 ? -1 : 0;
        x = (goal.x - h.x) / d * way;
        y = (goal.y - h.y) / d * way;
      }
      return { x, y, a: !!m, pressed: m && h.spin <= 0 && Math.hypot(m.x - h.x, m.y - h.y) < 60 ? { b: true } : {} };
    },
    draw(c, s, seat, api) {
      c.fillStyle = '#4a3f66';
      c.fillRect(0, 0, W, H);
      for (let y = WALL; y < H - WALL; y += 48) {
        for (let x = WALL; x < W - WALL; x += 44) {
          c.fillStyle = (x + y) % 88 < 44 ? '#2a2444' : '#2f2850';
          c.fillRect(x, y, Math.min(44, W - WALL - x), Math.min(48, H - WALL - y));
        }
      }
      for (const [x, y] of [[12, 12], [W - 12, 12], [12, H - 12], [W - 12, H - 12]]) api.text(c, '🔥', x, y, 18);
      for (const p of s.hearts) api.text(c, '❤️', p[0], p[1], 20);
      for (const m of s.mobs) {
        const k = KINDS[m.k], bob = Math.sin(api.time * 8 + m.x * 0.05) * 2;
        const body = m.flash > 0 ? '#fff' : { blob: '#5ee76f', bat: '#8b5cf6', shroom: '#ff8c42', king: '#c4f04a' }[m.k];
        if (m.k === 'bat') for (const side of [-1, 1]) { c.fillStyle = body; c.beginPath(); c.moveTo(m.x, m.y); c.lineTo(m.x + side * 24, m.y - 10 + bob * 4); c.lineTo(m.x + side * 18, m.y + 6); c.fill(); }
        api.circle(c, m.x, m.y + bob, k.r, body);
        if (m.k === 'shroom') { c.fillStyle = '#e5484d'; c.beginPath(); c.arc(m.x, m.y - 5 + bob, k.r + 5, Math.PI, 0); c.fill(); }
        if (m.k === 'king') api.text(c, '👑', m.x, m.y - k.r - 6 + bob, 30);
        for (const side of [-1, 1]) {
          api.circle(c, m.x + side * k.r * 0.35, m.y + bob, k.r * 0.22, '#fff');
          api.circle(c, m.x + side * k.r * 0.35, m.y + 1 + bob, k.r * 0.11, '#0c0a18');
        }
        if (m.k === 'king') {
          c.fillStyle = '#0c0a18';
          c.fillRect(60, 40, W - 120, 10);
          c.fillStyle = '#f0569b';
          c.fillRect(60, 40, (W - 120) * m.hp / m.max, 10);
        }
      }
      s.heroes.forEach((h, i) => {
        if (h.spin > 4.7) { c.strokeStyle = api.colours[i]; c.lineWidth = 8; c.beginPath(); c.arc(h.x, h.y, 75, 0, Math.PI * 2); c.stroke(); }
        if (h.hp <= 0) {
          api.circle(c, h.x, h.y, 13, '#ffffff33');
          api.text(c, '💫', h.x, h.y, 20);
          c.fillStyle = '#5ee76f';
          c.fillRect(h.x - 18, h.y + 18, 36 * Math.min(1, h.help / 1.5), 5);
        } else {
          if (!(h.safe > 0 && Math.floor(api.time * 10) % 2)) {
            api.circle(c, h.x, h.y, 14, api.colours[i]);
            api.circle(c, h.x + h.fx * 8 - h.fy * 4, h.y + h.fy * 8 + h.fx * 4, 3, '#0c0a18');
            api.circle(c, h.x + h.fx * 8 + h.fy * 4, h.y + h.fy * 8 - h.fx * 4, 3, '#0c0a18');
          }
          api.text(c, '♥'.repeat(h.hp), h.x, h.y - 23, 13, '#ff6b81');
        }
        api.text(c, i === seat ? 'You' : api.names[i].slice(0, 8), h.x, h.y + 25, 11);
      });
      for (const p of s.shots) api.circle(c, p.x, p.y, 4.5, api.colours[p.by]);
      for (const p of s.spores) { api.circle(c, p.x, p.y, 6, '#ff5d5d'); api.circle(c, p.x, p.y, 2.5, '#fff'); }
      api.text(c, s.wave > WAVES ? 'King Grumble!' : `Wave ${Math.max(1, s.wave)}/${WAVES}`, W / 2, 13, 15, '#ffd479');
      api.text(c, `${Math.ceil(s.time)}s`, W - 40, 13, 14);
      s.heroes.forEach((h, i) => api.text(c, `${h.pts}`, 36 + i * 46, H - 12, 15, api.colours[i]));
      if (!s.mobs.length && s.winner === undefined) api.text(c, s.wave === WAVES ? 'The king is coming…' : s.wave ? 'Wave cleared! +♥' : 'Get ready!', W / 2, H / 2, 28);
      if (s.result) api.text(c, s.result, W / 2, H / 2, 28);
    },
    status(s, seat) {
      const h = s.heroes[seat];
      return h ? `Your points ${h.pts}${h.hp > 0 ? '' : '  ·  dizzy!'}${h.hp > 0 && h.spin > 0 ? `  ·  spin ${Math.ceil(h.spin)}s` : ''}` : 'Dungeon Crew';
    },
  });
})();
