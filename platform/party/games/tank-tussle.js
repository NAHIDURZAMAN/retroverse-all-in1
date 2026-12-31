/* Tank Tussle: little tanks in a fresh maze each round; shells bounce off the walls. */
(function () {
  'use strict';
  const COLS = 5, ROWS = 6, CELL = 120, TOP = 60, W = COLS * CELL, H = ROWS * CELL + TOP;
  const TIME = 180, ROUND = 35, GOAL = 5, R = 23, T = 10, SPEED = 135, SHELL = 270;
  const r1 = (v) => Math.round(v * 10) / 10;
  const STARTS = [[0, 0], [4, 5], [4, 0], [0, 5], [2, 0], [2, 5]];
  /* A connected maze with plenty of the walls knocked out again. */
  function maze(api) {
    const walls = new Set();
    for (let x = 0; x < COLS; x++) {
      for (let y = 0; y < ROWS; y++) {
        if (x < COLS - 1) walls.add(`v${x},${y}`);
        if (y < ROWS - 1) walls.add(`h${x},${y}`);
      }
    }
    const seen = new Set(['0,0']), path = [[0, 0]];
    while (path.length) {
      const [x, y] = path[path.length - 1];
      const open = [[x + 1, y, `v${x},${y}`], [x - 1, y, `v${x - 1},${y}`], [x, y + 1, `h${x},${y}`], [x, y - 1, `h${x},${y - 1}`]]
        .filter(([a, b]) => a >= 0 && b >= 0 && a < COLS && b < ROWS && !seen.has(`${a},${b}`));
      if (!open.length) { path.pop(); continue; }
      const [a, b, wall] = open[api.int(open.length)];
      walls.delete(wall);
      seen.add(`${a},${b}`);
      path.push([a, b]);
    }
    const boxes = [[0, TOP, W, T], [0, H - T, W, T], [0, TOP, T, H - TOP], [W - T, TOP, T, H - TOP]];
    for (const wall of walls) {
      if (api.random() < 0.45) continue;
      const [x, y] = wall.slice(1).split(',').map(Number);
      if (wall[0] === 'v') boxes.push([(x + 1) * CELL - T / 2, TOP + y * CELL - T / 2, T, CELL + T]);
      else boxes.push([x * CELL - T / 2, TOP + (y + 1) * CELL - T / 2, CELL + T, T]);
    }
    return boxes;
  }
  function newRound(s, api) {
    s.walls = maze(api);
    s.shells = [];
    s.left = ROUND;
    s.pause = 0;
    s.p.forEach((p, i) => {
      const [gx, gy] = STARTS[(i + s.round) % STARTS.length];
      p.x = gx * CELL + CELL / 2;
      p.y = TOP + gy * CELL + CELL / 2;
      p.a = Math.round(Math.atan2(H / 2 - p.y, W / 2 - p.x) * 100) / 100;
      p.up = true;
      p.cool = 1;
    });
    s.round += 1;
  }
  const hitWall = (walls, x, y, r) => walls.some(([bx, by, bw, bh]) => Math.hypot(x - Math.max(bx, Math.min(bx + bw, x)), y - Math.max(by, Math.min(by + bh, y))) < r);
  window.Arena.game({
    id: 'tank-tussle', width: W, height: H,
    controls: { stick: true, buttons: [{ id: 'a', label: 'Fire', key: ' ' }] },
    help: 'Shells bounce, even back at you. Last tank rolling scores. First to 5.',
    setup(n, api) {
      const s = { time: TIME, round: 0, p: [], note: '' };
      for (let i = 0; i < n; i++) s.p.push({ score: 0, ko: 0 });
      newRound(s, api);
      return s;
    },
    step(s, dt, inputs, api) {
      s.time -= dt;
      if (s.pause > 0) {
        s.pause -= dt;
        if (s.pause <= 0 && s.time > 0) newRound(s, api);
      } else s.left -= dt;
      s.p.forEach((p, i) => {
        if (!p.up) return;
        const input = inputs[i], push = Math.min(1, Math.hypot(input.x, input.y));
        p.cool -= dt;
        if (push > 0.1) {
          const want = Math.atan2(input.y, input.x), turn = Math.atan2(Math.sin(want - p.a), Math.cos(want - p.a));
          p.a = Math.round((p.a + api.clamp(turn, -5.5 * dt, 5.5 * dt)) * 100) / 100;
          if (Math.abs(turn) < 1.3) {
            const nx = p.x + Math.cos(p.a) * SPEED * push * dt, ny = p.y + Math.sin(p.a) * SPEED * push * dt;
            if (!hitWall(s.walls, nx, p.y, R)) p.x = r1(nx);
            if (!hitWall(s.walls, p.x, ny, R)) p.y = r1(ny);
          }
        }
        if (input.pressed.a && p.cool <= 0 && s.shells.filter((b) => b.by === i).length < 3) {
          p.cool = 0.45;
          const dx = Math.cos(p.a), dy = Math.sin(p.a);
          /* A muzzle pressed against a wall fires from the middle of the tank. */
          const out = hitWall(s.walls, p.x + dx * (R + 7), p.y + dy * (R + 7), 6) ? 0 : R + 7;
          s.shells.push({ x: r1(p.x + dx * out), y: r1(p.y + dy * out), vx: r1(dx * SHELL), vy: r1(dy * SHELL), by: i, age: 0 });
        }
      });
      s.shells = s.shells.filter((b) => {
        b.age = Math.round((b.age + dt) * 1000) / 1000;
        for (let k = 0; k < 4; k++) {
          const nx = b.x + (b.vx * dt) / 4, ny = b.y + (b.vy * dt) / 4;
          if (hitWall(s.walls, nx, b.y, 6)) b.vx = -b.vx; else b.x = nx;
          if (hitWall(s.walls, b.x, ny, 6)) b.vy = -b.vy; else b.y = ny;
          for (let j = 0; j < s.p.length; j++) {
            const o = s.p[j];
            if (!o.up || (j === b.by && b.age < 0.35) || Math.hypot(o.x - b.x, o.y - b.y) > R + 4) continue;
            o.up = false;
            if (j !== b.by) s.p[b.by].ko += 1;
            return false;
          }
        }
        b.x = r1(b.x); b.y = r1(b.y);
        return b.age < 6;
      });
      const up = s.p.map((p, i) => (p.up ? i : -1)).filter((i) => i >= 0);
      if (s.pause <= 0 && s.time > 0 && (up.length <= 1 || s.left <= 0)) {
        if (up.length === 1) { s.p[up[0]].score += 1; s.note = `seat${up[0]}`; } else s.note = '';
        s.pause = 2;
      }
      if (s.time <= 0 || s.p.some((p) => p.score >= GOAL && s.pause <= 0.3)) {
        s.time = Math.max(0, s.time);
        const rank = s.p.map((p) => p.score * 100 + p.ko), best = Math.max(...rank);
        s.winner = best > 0 ? rank.map((v, i) => (v === best ? i : -1)).filter((i) => i >= 0) : -1;
      }
    },
    bot(s, seat) {
      const p = s.p[seat];
      if (!p || !p.up) return {};
      /* Wander the maze and fire now and then when pointing at someone. */
      const phase = Math.floor(s.time / 1.3) + seat * 3, a = ((phase * 7) % 8) * (Math.PI / 4);
      const facing = s.p.some((o, j) => j !== seat && o.up && Math.abs(Math.atan2(Math.sin(Math.atan2(o.y - p.y, o.x - p.x) - p.a), Math.cos(Math.atan2(o.y - p.y, o.x - p.x) - p.a))) < 0.2);
      return { x: Math.cos(a), y: Math.sin(a), pressed: facing ? { a: true } : {} };
    },
    draw(c, s, seat, api) {
      c.fillStyle = '#d9c49a';
      c.fillRect(0, 0, W, H);
      c.fillStyle = 'rgba(120,90,50,.1)';
      for (let x = 0; x < COLS; x++) for (let y = 0; y < ROWS; y++) if ((x + y) % 2) c.fillRect(x * CELL, TOP + y * CELL, CELL, CELL);
      c.fillStyle = '#4b3a6b';
      for (const [x, y, w, h] of s.walls) c.fillRect(x, y, w, h);
      s.p.forEach((p, i) => {
        if (!p.up) { api.text(c, '💨', p.x, p.y, 34); return; }
        c.save();
        c.translate(p.x, p.y);
        if (i === seat) { c.beginPath(); c.arc(0, 0, R + 8, 0, Math.PI * 2); c.strokeStyle = '#fff'; c.lineWidth = 4; c.stroke(); }
        c.rotate(p.a);
        c.fillStyle = '#2d2845';
        c.fillRect(-22, -22, 44, 11);
        c.fillRect(-22, 11, 44, 11);
        c.fillStyle = api.colours[i];
        c.strokeStyle = '#2d2845';
        c.lineWidth = 3;
        c.beginPath(); c.roundRect(-20, -15, 40, 30, 8); c.fill(); c.stroke();
        c.fillStyle = '#2d2845';
        c.fillRect(4, -5, 28, 10);
        api.circle(c, -2, 0, 11, api.colours[i]);
        c.stroke();
        c.restore();
        api.text(c, api.names[i].slice(0, 8), p.x, Math.max(TOP + 20, p.y - R - 15), 17, '#2d2845');
      });
      for (const b of s.shells) { api.circle(c, b.x, b.y, 8, '#2d2845'); api.circle(c, b.x, b.y, 4.5, api.colours[b.by]); }
      c.fillStyle = '#14112b';
      c.fillRect(0, 0, W, TOP);
      const w = W / s.p.length;
      s.p.forEach((p, i) => {
        api.text(c, api.names[i].slice(0, s.p.length > 4 ? 6 : 10), w * i + w / 2, 18, s.p.length > 4 ? 17 : 20, api.colours[i]);
        api.text(c, `🏅${p.score}`, w * i + w / 2, 42, 22);
      });
      if (s.pause > 0) {
        const who = s.note ? api.names[Number(s.note.slice(4))] : '';
        c.fillStyle = 'rgba(20,17,43,.85)';
        c.fillRect(60, H / 2 - 50, W - 120, 100);
        api.text(c, who ? `${who} scores!` : 'No point this time', W / 2, H / 2, 34);
      }
    },
    status(s, seat) {
      const p = s.p[seat];
      return `${Math.ceil(s.time)}s  ·  round ${s.round}${p ? (p.up ? `  ·  score ${p.score}/${GOAL}` : '  ·  knocked out') : ''}`;
    },
  });
})();
