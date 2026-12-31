/* Lane Clash ("Toy Box Clash"): spend energy to march toys down three lanes into the other side's forts. */
(function () {
  'use strict';
  const W = 360, H = 460, FIELD = 370, LIMIT = 150, LANES = [60, 180, 300], FORT = 480, HOME = [FIELD - 30, 30];
  /* Duckies swarm Slingers, Slingers wear down Robots, Robots squash Duckies. */
  const UNITS = [
    { name: 'Ducky', icon: '🐤', cost: 2, hp: 34, hit: 8, speed: 52, range: 16, r: 13, beats: 1 },
    { name: 'Slinger', icon: '🐸', cost: 3, hp: 44, hit: 11, speed: 30, range: 76, r: 15, beats: 2 },
    { name: 'Robot', icon: '🤖', cost: 5, hp: 150, hit: 17, speed: 22, range: 18, r: 19, beats: 0 },
  ];
  const team = (seat) => seat % 2;
  const forts = (s, t) => s.forts[t].filter((hp) => hp > 0).length;

  function send(s, seat, lane) {
    const kind = s.pick[seat], u = UNITS[kind], t = team(seat);
    if (s.energy[seat] < u.cost || s.units.length >= 60) return;
    s.energy[seat] -= u.cost;
    s.units.push({ k: kind, t, s: seat, l: lane, y: HOME[t] + (t ? 16 : -16), hp: u.hp, cool: 0 });
  }
  function finish(s) {
    const sum = (t) => forts(s, t) * 10000 + s.forts[t].reduce((a, b) => a + Math.max(0, b), 0);
    const a = sum(0), b = sum(1);
    s.winner = a === b ? -1 : s.pick.map((_, i) => i).filter((i) => team(i) === (a > b ? 0 : 1));
  }

  window.Arena.game({
    id: 'lane-clash', width: W, height: H,
    help: 'Tap a toy, then tap a lane. Knock down 2 forts to win.',
    setup(n) {
      return { time: LIMIT, pick: new Array(n).fill(0), energy: new Array(n).fill(4), units: [], forts: [[FORT, FORT, FORT], [FORT, FORT, FORT]] };
    },
    step(s, dt, inputs) {
      s.time -= dt;
      const n = s.pick.length, rate = s.time < 60 ? 1.3 : 0.7;
      for (let i = 0; i < n; i++) {
        /* With three players the one on their own earns twice as fast. */
        const lone = n === 3 && team(i) === 1 ? 2 : 1;
        s.energy[i] = Math.min(10, s.energy[i] + rate * lone * dt);
        for (const tap of inputs[i].taps) {
          if (tap.y >= FIELD) s.pick[i] = Math.max(0, Math.min(2, Math.floor(tap.x / (W / 3))));
          else if (tap.x >= 0 && tap.x <= W && tap.y >= 0) send(s, i, Math.max(0, Math.min(2, Math.floor(tap.x / (W / 3)))));
        }
        s.energy[i] = Math.round(s.energy[i] * 1000) / 1000;
      }
      for (const p of s.units) {
        if (p.hp <= 0) continue;
        const u = UNITS[p.k], dir = p.t ? 1 : -1;
        p.cool -= dt;
        let foe = null, near = u.range + 12;
        for (const o of s.units) {
          if (o.t === p.t || o.l !== p.l || o.hp <= 0) continue;
          const d = Math.abs(o.y - p.y) - UNITS[o.k].r / 2;
          if (d < near) { near = d; foe = o; }
        }
        const goal = HOME[1 - p.t], atFort = s.forts[1 - p.t][p.l] > 0 && Math.abs(goal - p.y) < u.range + 24;
        if (foe) {
          if (p.cool <= 0) { foe.hp -= u.hit * (u.beats === foe.k ? 1.8 : 1); p.cool = 0.8; }
        } else if (atFort) {
          if (p.cool <= 0) { s.forts[1 - p.t][p.l] = Math.max(0, s.forts[1 - p.t][p.l] - u.hit); p.cool = 0.8; }
        } else {
          p.y += dir * u.speed * dt;
          /* Past a fallen fort, a toy turns to the nearest fort still standing. */
          if (s.forts[1 - p.t][p.l] <= 0 && (p.t ? p.y >= goal : p.y <= goal)) {
            const next = [0, 1, 2].filter((l) => s.forts[1 - p.t][l] > 0).sort((a, b) => Math.abs(a - p.l) - Math.abs(b - p.l))[0];
            if (next !== undefined) p.l = next;
            p.y = goal - dir * 8;
          }
        }
        p.y = Math.round(p.y * 10) / 10;
        p.cool = Math.round(p.cool * 100) / 100;
      }
      /* Forts throw a small pebble back at whoever is closest. */
      s.zap = (s.zap || 0) - dt;
      if (s.zap <= 0) {
        s.zap = 1;
        for (const t of [0, 1]) {
          for (let l = 0; l < 3; l++) {
            if (s.forts[t][l] <= 0) continue;
            const foe = s.units.find((o) => o.t !== t && o.l === l && o.hp > 0 && Math.abs(o.y - HOME[t]) < 90);
            if (foe) foe.hp -= 7;
          }
        }
      }
      s.units = s.units.filter((p) => p.hp > 0);
      if (forts(s, 0) <= 1 || forts(s, 1) <= 1 || s.time <= 0) { s.time = Math.max(0, s.time); finish(s); }
    },
    bot(s, seat, api) {
      if (s.energy[seat] < 6 || api.random() > 0.05) return {};
      return { taps: [{ x: api.int(3) * 120 + 60, y: FIELD + 40 }, { x: api.int(3) * 120 + 60, y: 200 }] };
    },
    draw(c, s, seat, api) {
      const mine = seat < 0 ? 0 : team(seat);
      /* Every player sees their own forts at the bottom. */
      const flip = (y) => (mine ? FIELD - y : y);
      c.fillStyle = '#3a7d55';
      c.fillRect(0, 0, W, FIELD);
      for (let l = 0; l < 3; l++) {
        c.fillStyle = '#c9a36b';
        c.beginPath();
        c.roundRect(LANES[l] - 40, 6, 80, FIELD - 12, 20);
        c.fill();
      }
      c.fillStyle = '#4aa3ff';
      c.fillRect(0, FIELD / 2 - 3, W, 6);
      for (const t of [0, 1]) {
        for (let l = 0; l < 3; l++) {
          const hp = s.forts[t][l], x = LANES[l], y = flip(HOME[t]);
          if (hp <= 0) { api.text(c, '💥', x, y, 30); continue; }
          c.fillStyle = t === mine ? '#8b5cf6' : '#e2529f';
          c.beginPath();
          c.roundRect(x - 28, y - 18, 56, 36, 8);
          c.fill();
          for (let k = -1; k <= 1; k++) c.fillRect(x + k * 20 - 7, y - 25, 14, 10);
          c.fillStyle = '#0c0a18';
          c.fillRect(x - 24, y - 4, 48, 9);
          c.fillStyle = '#5ee76f';
          c.fillRect(x - 24, y - 4, 48 * hp / FORT, 9);
        }
      }
      for (const p of s.units) {
        const u = UNITS[p.k], y = flip(p.y), x = LANES[p.l] + (p.s - 1) * 9;
        api.circle(c, x, y, u.r + 3, api.colours[p.s]);
        api.circle(c, x, y, u.r, '#fdf6e3');
        api.text(c, u.icon, x, y + 1, u.r * 1.35, '#000');
        c.fillStyle = '#0c0a18';
        c.fillRect(x - u.r, y - u.r - 8, u.r * 2, 4);
        c.fillStyle = p.t === mine ? '#5ee76f' : '#ff5d5d';
        c.fillRect(x - u.r, y - u.r - 8, u.r * 2 * Math.max(0, p.hp) / u.hp, 4);
      }
      c.fillStyle = '#17142a';
      c.fillRect(0, FIELD, W, H - FIELD);
      const energy = seat < 0 ? 0 : s.energy[seat];
      c.fillStyle = '#ffffff22';
      c.fillRect(8, FIELD + 6, W - 16, 14);
      c.fillStyle = '#5ee7e0';
      c.fillRect(8, FIELD + 6, (W - 16) * energy / 10, 14);
      api.text(c, `⚡ ${Math.floor(energy)}`, W / 2, FIELD + 14, 13, '#fff');
      UNITS.forEach((u, k) => {
        const x = k * 120 + 6, on = seat >= 0 && s.pick[seat] === k;
        c.fillStyle = energy >= u.cost ? '#322a6b' : '#201d38';
        c.beginPath();
        c.roundRect(x, FIELD + 24, 108, 62, 12);
        c.fill();
        if (on) { c.strokeStyle = '#ffd479'; c.lineWidth = 4; c.stroke(); }
        api.text(c, u.icon, x + 28, FIELD + 55, 30);
        api.text(c, u.name, x + 76, FIELD + 45, 13);
        api.text(c, `⚡${u.cost}`, x + 76, FIELD + 66, 16, '#ffd479');
      });
      api.text(c, `${s.time < 60 ? '⚡' : ''}${Math.ceil(s.time)}s`, 120, FIELD / 2 - 14, 13);
    },
    status(s, seat) {
      if (seat < 0) return 'Toy Box Clash';
      const t = team(seat);
      return `Your forts ${forts(s, t)}  ·  theirs ${forts(s, 1 - t)}${s.pick.length > 2 ? `  ·  ${t ? 'Pink' : 'Teal'} team` : ''}`;
    },
  });
})();
