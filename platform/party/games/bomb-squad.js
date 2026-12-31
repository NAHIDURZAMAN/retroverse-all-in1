/* Fizz Bombers (bomb-squad): drop fizz bombs on a grid, clear boxes, collect power-ups. */
(function () {
  'use strict';
  const COLS = 9, ROWS = 11, S = 40, TOP = 40, W = COLS * S, H = ROWS * S + TOP;
  const TIME = 200, ROUND = 60, GOAL = 3, FUSE = 2.4;
  const SPAWNS = [[0, 0], [8, 10], [8, 0], [0, 10], [0, 4], [8, 6]];
  const POWER = ['🔥', '💣', '👟', '🫧'];
  const r2 = (v) => Math.round(v * 100) / 100;
  const r3 = (v) => Math.round(v * 1000) / 1000;
  const at = (x, y) => y * COLS + x;
  /* Grid: 0 floor, 1 pillar, 2 box, 3+ a power-up lying on the floor. */
  function newRound(s, api) {
    s.grid = [];
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const near = SPAWNS.some(([a, b]) => Math.abs(a - x) + Math.abs(b - y) <= 1);
        s.grid.push(x % 2 && y % 2 ? 1 : !near && api.random() < 0.72 ? 2 : 0);
      }
    }
    s.bombs = [];
    s.fire = [];
    s.left = ROUND;
    s.pause = 0;
    s.rain = 0;
    s.p.forEach((p, i) => {
      const [x, y] = SPAWNS[i];
      Object.assign(p, { x, y, up: true, range: 2, max: 1, speed: 3.2, shield: 0, safe: 1, dir: 1 });
    });
    s.round += 1;
  }
  function walk(s, p, horizontal, sign, dist) {
    const main = horizontal ? 'x' : 'y', side = horizontal ? 'y' : 'x';
    const lane = Math.round(p[side]), off = lane - p[side];
    if (Math.abs(off) > 0.001) {
      const slide = Math.min(Math.abs(off), dist);
      p[side] = r2(p[side] + Math.sign(off) * slide);
      dist -= slide;
      if (dist <= 0.001) return;
    }
    let target = p[main] + sign * dist;
    const ahead = sign > 0 ? Math.ceil(target - 0.001) : Math.floor(target + 0.001);
    const x = horizontal ? ahead : lane, y = horizontal ? lane : ahead;
    const inside = x >= 0 && y >= 0 && x < COLS && y < ROWS;
    const bomb = inside && s.bombs.some((b) => b.x === x && b.y === y && !(Math.abs(p.x - b.x) < 0.95 && Math.abs(p.y - b.y) < 0.95));
    if (!inside || s.grid[at(x, y)] === 1 || s.grid[at(x, y)] === 2 || bomb) {
      target = sign > 0 ? Math.max(p[main], ahead - 1) : Math.min(p[main], ahead + 1);
    }
    p[main] = r2(target);
  }
  function explode(s, b, api) {
    const cells = [[b.x, b.y]];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (let k = 1; k <= b.range; k++) {
        const x = b.x + dx * k, y = b.y + dy * k;
        if (x < 0 || y < 0 || x >= COLS || y >= ROWS || s.grid[at(x, y)] === 1) break;
        cells.push([x, y]);
        if (s.grid[at(x, y)] === 2) break;
      }
    }
    for (const [x, y] of cells) {
      const k = at(x, y);
      if (s.grid[k] === 2) s.grid[k] = api.random() < 0.38 ? 3 + api.int(POWER.length) : 0;
      else if (s.grid[k] >= 3) s.grid[k] = 0;
      for (const other of s.bombs) if (other.x === x && other.y === y) other.t = Math.min(other.t, 0.08);
      s.fire.push({ x, y, t: 0.45, by: b.by });
    }
  }
  window.Arena.game({
    id: 'bomb-squad', width: W, height: H,
    controls: { stick: true, buttons: [{ id: 'a', label: 'Drop', key: ' ' }] },
    help: 'Drop fizz bombs, dodge the splash. First to win 3 rounds.',
    setup(n, api) {
      const s = { time: TIME, round: 0, p: [], note: -1 };
      for (let i = 0; i < n; i++) s.p.push({ stars: 0, ko: 0 });
      newRound(s, api);
      return s;
    },
    step(s, dt, inputs, api) {
      s.time -= dt;
      if (s.pause > 0) {
        s.pause -= dt;
        if (s.pause <= 0) {
          if (s.p.some((p) => p.stars >= GOAL)) s.time = 0;
          else if (s.time > 0) newRound(s, api);
        }
      } else s.left -= dt;
      s.p.forEach((p, i) => {
        if (!p.up) return;
        const input = inputs[i];
        p.safe = Math.max(0, r3(p.safe - dt));
        if (Math.hypot(input.x, input.y) > 0.25) {
          const h = Math.abs(input.x) > Math.abs(input.y), sign = Math.sign(h ? input.x : input.y);
          if (h) p.dir = sign;
          walk(s, p, h, sign, p.speed * dt);
        }
        const x = Math.round(p.x), y = Math.round(p.y), k = at(x, y);
        if (input.pressed.a && s.bombs.filter((b) => b.by === i).length < p.max && !s.bombs.some((b) => b.x === x && b.y === y)) {
          s.bombs.push({ x, y, t: FUSE, range: p.range, by: i });
        }
        if (s.grid[k] >= 3) {
          const got = s.grid[k] - 3;
          if (got === 0) p.range = Math.min(5, p.range + 1);
          else if (got === 1) p.max = Math.min(4, p.max + 1);
          else if (got === 2) p.speed = Math.min(5, r2(p.speed + 0.5));
          else p.shield = 1;
          s.grid[k] = 0;
        }
      });
      /* Long rounds: fizz starts raining so that someone has to move. */
      if (s.pause <= 0 && s.left < 18) {
        s.rain -= dt;
        if (s.rain <= 0) {
          s.rain = 0.2 + Math.max(0, s.left) / 40;
          const x = api.int(COLS), y = api.int(ROWS);
          if (s.grid[at(x, y)] !== 1) s.bombs.push({ x, y, t: 1.4, range: 2, by: -1 });
        }
      }
      for (const b of s.bombs) b.t = r3(b.t - dt);
      for (let k = 0; k < s.bombs.length; k++) {
        if (s.bombs[k].t <= 0) { const [b] = s.bombs.splice(k, 1); explode(s, b, api); k = -1; }
      }
      for (const f of s.fire) f.t = r3(f.t - dt);
      s.fire = s.fire.filter((f) => f.t > 0);
      s.p.forEach((p, i) => {
        if (!p.up || p.safe > 0 || s.pause > 0) return;
        const hit = s.fire.find((f) => Math.abs(f.x - p.x) < 0.65 && Math.abs(f.y - p.y) < 0.65);
        if (!hit) return;
        if (p.shield) { p.shield = 0; p.safe = 1.2; return; }
        p.up = false;
        if (hit.by >= 0 && hit.by !== i) s.p[hit.by].ko += 1;
      });
      const up = s.p.map((p, i) => (p.up ? i : -1)).filter((i) => i >= 0);
      if (s.pause <= 0 && s.time > 0 && (up.length <= 1 || s.left <= 0)) {
        s.note = up.length === 1 ? up[0] : -1;
        if (s.note >= 0) s.p[s.note].stars += 1;
        s.pause = 2.2;
      }
      if (s.time <= 0) {
        s.time = 0;
        const rank = s.p.map((p) => p.stars * 100 + p.ko), best = Math.max(...rank);
        s.winner = best > 0 ? rank.map((v, i) => (v === best ? i : -1)).filter((i) => i >= 0) : -1;
      }
    },
    bot(s, seat) {
      const p = s.p[seat];
      if (!p || !p.up) return {};
      /* A left player only steps out of the way of bombs. */
      const x = Math.round(p.x), y = Math.round(p.y);
      const danger = (a, b) => s.fire.some((f) => f.x === a && f.y === b) || s.bombs.some((m) => (m.x === a && Math.abs(m.y - b) <= m.range) || (m.y === b && Math.abs(m.x - a) <= m.range));
      if (!danger(x, y)) return {};
      const free = (a, b) => a >= 0 && b >= 0 && a < COLS && b < ROWS && (s.grid[at(a, b)] === 0 || s.grid[at(a, b)] >= 3);
      const ways = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => free(x + dx, y + dy));
      const way = ways.find(([dx, dy]) => !danger(x + dx, y + dy)) || ways[0];
      return way ? { x: way[0], y: way[1] } : {};
    },
    draw(c, s, seat, api) {
      c.fillStyle = '#14112b';
      c.fillRect(0, 0, W, H);
      const px = (x) => x * S + S / 2, py = (y) => TOP + y * S + S / 2;
      s.grid.forEach((v, k) => {
        const x = k % COLS, y = Math.floor(k / COLS), left = x * S, top = TOP + y * S;
        c.fillStyle = (x + y) % 2 ? '#6fbf73' : '#7ccb7e';
        c.fillRect(left, top, S, S);
        if (v === 1) {
          c.fillStyle = '#56608a'; c.beginPath(); c.roundRect(left + 1, top + 1, S - 2, S - 2, 9); c.fill();
          c.fillStyle = '#7d89b8'; c.beginPath(); c.roundRect(left + 4, top + 4, S - 8, S - 13, 7); c.fill();
        } else if (v === 2) {
          c.fillStyle = '#c98b4e'; c.beginPath(); c.roundRect(left + 2, top + 2, S - 4, S - 4, 5); c.fill();
          c.strokeStyle = '#80532a'; c.lineWidth = 2.5;
          c.strokeRect(left + 6, top + 6, S - 12, S - 12);
          c.beginPath(); c.moveTo(left + 6, top + S - 6); c.lineTo(left + S - 6, top + 6); c.stroke();
        } else if (v >= 3) {
          api.circle(c, px(x), py(y), 15, '#fff8d6');
          api.text(c, POWER[v - 3], px(x), py(y) + 1, 21);
        }
      });
      for (const b of s.bombs) {
        const r = 13 + Math.sin(b.t * 12) * 2;
        api.circle(c, px(b.x), py(b.y) + 1, r, '#2a2350');
        c.lineWidth = 3;
        c.strokeStyle = b.by < 0 ? '#fff' : api.colours[b.by];
        c.stroke();
        api.circle(c, px(b.x) - 4, py(b.y) - 4, 3.5, '#fff');
        api.text(c, '✨', px(b.x) + 9, py(b.y) - 13, 13);
      }
      for (const f of s.fire) {
        api.circle(c, px(f.x), py(f.y), 19, 'rgba(255,150,60,.9)');
        api.circle(c, px(f.x), py(f.y), 11, '#ffe680');
        api.circle(c, px(f.x) + 9, py(f.y) - 8, 4, '#fff');
      }
      s.p.forEach((p, i) => {
        if (!p.up) return;
        const x = px(p.x), y = py(p.y);
        c.globalAlpha = p.safe > 0 ? 0.65 : 1;
        api.circle(c, x, y + 2, 16, api.colours[i]);
        c.lineWidth = i === seat ? 4 : 2;
        c.strokeStyle = i === seat ? '#fff' : '#2a2350';
        c.stroke();
        for (const e of [-6, 6]) { api.circle(c, x + e, y - 2, 4.5, '#fff'); api.circle(c, x + e + p.dir * 1.5, y - 2, 2.4, '#17132b'); }
        if (p.shield) { c.beginPath(); c.arc(x, y + 1, 20, 0, Math.PI * 2); c.strokeStyle = '#9fe8ff'; c.lineWidth = 3; c.stroke(); }
        c.globalAlpha = 1;
        c.lineWidth = 3;
        c.strokeStyle = '#17132b';
        c.font = '800 11px system-ui, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.strokeText(api.names[i].slice(0, 8), x, y - 21);
        api.text(c, api.names[i].slice(0, 8), x, y - 21, 11);
      });
      const w = W / s.p.length;
      s.p.forEach((p, i) => {
        api.text(c, api.names[i].slice(0, s.p.length > 4 ? 6 : 10), w * i + w / 2, 12, 12, api.colours[i]);
        api.text(c, `${'★'.repeat(p.stars)}${'☆'.repeat(Math.max(0, GOAL - p.stars))}`, w * i + w / 2, 29, 15, '#ffd479');
      });
      if (s.pause > 0) {
        c.fillStyle = 'rgba(20,17,43,.85)';
        c.fillRect(30, H / 2 - 32, W - 60, 64);
        api.text(c, s.note >= 0 ? `${api.names[s.note]} wins the round!` : 'Nobody wins the round', W / 2, H / 2, 22);
      }
    },
    status(s, seat) {
      const p = s.p[seat];
      const rain = s.left < 18 && s.pause <= 0 ? '  ·  fizz rain!' : '';
      return `${Math.ceil(s.time)}s  ·  round ${s.round}${p && !p.up ? '  ·  splashed' : rain}`;
    },
  });
})();
