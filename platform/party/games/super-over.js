/* Super Over: a cricket duel. One player picks the line and pace, the other times the shot; then turns move on. */
(function () {
  'use strict';
  const W = 400, H = 480, BALLS = 6, OUTS = 2, PICK = 7;
  const FLIGHT = [1.6, 1.25, 0.95], PACE = ['Slow', 'Medium', 'Fast'], LINE = ['Left', 'Middle', 'Right'];
  const r2 = (v) => Math.round(v * 100) / 100;
  const innings = (n) => (n <= 3 ? n * 2 : n);
  let seen = { t: -1, at: 0 };

  function nextBall(s) {
    Object.assign(s, { phase: 'bowl', t: 0, line: 1, pace: 1, shot: -1, at: 0 });
  }
  function startInnings(s) {
    const n = s.runs.length;
    s.bat = s.turn % n;
    s.bowl = (s.turn + 1) % n;
    s.balls = 0; s.outs = 0; s.over = [];
    nextBall(s);
  }
  /* What happened, from how far off the timing was and whether the shot matched the line. */
  function judge(s, api) {
    const err = s.shot < 0 ? 9 : Math.abs(s.at - FLIGHT[s.pace]), match = s.shot === s.line;
    if (err <= 0.07) return match ? [6, 'SIX!'] : [2, 'Two runs'];
    if (err <= 0.13) return match ? [4, 'FOUR!'] : [1, 'One run'];
    if (err <= 0.21) return match ? [2, 'Two runs'] : [1, 'One run'];
    if (err <= 0.3) return !match && api.random() < 0.5 ? [-1, 'CAUGHT!'] : [1, 'Edged one'];
    if (s.line === 1 || api.random() < 0.25) return [-1, 'BOWLED!'];
    return [0, s.shot < 0 ? 'Dot ball' : 'Missed!'];
  }
  function resolve(s, api) {
    const [runs, text] = judge(s, api);
    s.phase = 'result'; s.t = 0; s.text = text; s.got = runs;
    s.balls++;
    if (runs < 0) s.outs++; else s.runs[s.bat] += runs;
    s.over.push(runs);
  }

  window.Arena.game({
    id: 'super-over', width: W, height: H,
    controls: { buttons: [{ id: 'a', label: '◀ Hit', key: 'a' }, { id: 'b', label: '▲ Hit', key: ' ' }, { id: 'c', label: 'Hit ▶', key: 'd' }] },
    help: 'Batter: hit as the ball reaches the ring, on its side. Bowler: fool them.',
    setup(n) {
      const s = { turn: 0, runs: Array(n).fill(0), text: '', got: 0 };
      startInnings(s);
      return s;
    },
    step(s, dt, inputs, api) {
      s.t = r2(s.t + dt);
      if (s.phase === 'bowl') {
        const input = inputs[s.bowl];
        let go = s.t > 0.5 && (input.pressed.a || input.pressed.b || input.pressed.c);
        for (const id of input.choice) {
          if (/^l[012]$/.test(id)) s.line = Number(id[1]);
          else if (/^p[012]$/.test(id)) s.pace = Number(id[1]);
          else if (id === 'go') go = true;
        }
        if (go || s.t >= PICK) { s.phase = 'run'; s.t = 0; }
      } else if (s.phase === 'run') {
        const p = inputs[s.bat].pressed;
        if (s.shot < 0 && (p.a || p.b || p.c)) {
          s.shot = p.a ? 0 : p.b ? 1 : 2;
          s.at = s.t;
        }
        if (s.t >= FLIGHT[s.pace] + 0.32 || (s.shot >= 0 && s.t >= FLIGHT[s.pace])) resolve(s, api);
      } else if (s.t >= 1.8) {
        if (s.balls >= BALLS || s.outs >= OUTS) {
          s.turn++;
          if (s.turn >= innings(s.runs.length)) {
            const best = Math.max(...s.runs);
            s.winner = s.runs.map((v, i) => (v === best ? i : -1)).filter((i) => i >= 0);
          } else startInnings(s);
        } else nextBall(s);
      }
    },
    /* The batter must not see the line and pace before the ball is released. */
    publicState(s) { return s.phase === 'bowl' ? Object.assign({}, s, { line: null, pace: null }) : s; },
    secret(s, seat) { return seat === s.bowl && s.phase === 'bowl' ? { line: s.line, pace: s.pace } : null; },
    choices(s, seat, api) {
      if (s.phase !== 'bowl' || seat !== s.bowl) return [];
      const me = api.secret || { line: 1, pace: 1 };
      return LINE.map((label, i) => ({ id: `l${i}`, label, on: me.line === i }))
        .concat(PACE.map((label, i) => ({ id: `p${i}`, label, on: me.pace === i })), [{ id: 'go', label: '🏏 Bowl!' }]);
    },
    bot(s, seat) {
      if (s.phase === 'bowl' && seat === s.bowl) return s.t > 1.5 ? { choice: [`l${Math.floor(Math.random() * 3)}`, `p${Math.floor(Math.random() * 3)}`, 'go'] } : {};
      if (s.phase === 'run' && seat === s.bat && s.shot < 0 && s.t >= FLIGHT[s.pace] - 0.05 - Math.random() * 0.1) {
        const side = Math.random() < 0.7 ? s.line : Math.floor(Math.random() * 3);
        return { pressed: { [['a', 'b', 'c'][side]]: true } };
      }
      return {};
    },
    draw(c, s, seat, api) {
      c.fillStyle = '#2b8a4b';
      c.fillRect(0, 0, W, H);
      for (let r = 280; r > 40; r -= 80) api.circle(c, W / 2, 250, r, (r / 80) % 2 > 1 ? '#2b8a4b' : '#31995a');
      c.fillStyle = '#d9b77c';
      c.beginPath(); c.moveTo(160, 90); c.lineTo(240, 90); c.lineTo(310, 445); c.lineTo(90, 445); c.fill();
      c.fillStyle = '#fff';
      c.fillRect(150, 128, 100, 3);
      c.fillRect(105, 390, 190, 4);
      const wickets = (x, y, size, broken) => {
        c.fillStyle = '#ffd479';
        for (let k = -1; k <= 1; k++) {
          c.save();
          c.translate(x + k * size * 9, y);
          c.rotate(broken ? k * 0.5 + 0.15 : 0);
          c.fillRect(-size * 2, -size * 34, size * 4, size * 34);
          c.restore();
        }
      };
      wickets(W / 2, 112, 0.7, false);
      wickets(W / 2, 452, 1.4, s.phase === 'result' && s.text === 'BOWLED!');
      const person = (x, y, size, col) => {
        c.fillStyle = col;
        c.fillRect(x - 13 * size, y - 40 * size, 26 * size, 30 * size);
        c.fillStyle = '#f6f4ff';
        c.fillRect(x - 12 * size, y - 10 * size, 9 * size, 18 * size);
        c.fillRect(x + 3 * size, y - 10 * size, 9 * size, 18 * size);
        api.circle(c, x, y - 52 * size, 14 * size, col);
      };
      const flight = FLIGHT[s.pace === null || s.pace === undefined ? 1 : s.pace];
      if (seen.t !== s.t) seen = { t: s.t, at: api.time };
      const t = s.phase === 'run' ? s.t + Math.min(0.08, api.time - seen.at) : s.t;
      person(W / 2 - 42, 122, 0.8, api.colours[s.bowl]);
      /* The ring shows where to hit the ball. */
      c.strokeStyle = 'rgba(255,255,255,.8)';
      c.lineWidth = 3;
      c.beginPath(); c.arc(W / 2, 370, 62, 0, Math.PI * 2); c.setLineDash([8, 8]); c.stroke(); c.setLineDash([]);
      person(W / 2 - 98, 400, 1.3, api.colours[s.bat]);
      /* Bat. */
      c.save();
      c.translate(W / 2 - 78, 362);
      const swung = s.shot >= 0 && s.phase !== 'bowl';
      c.rotate(swung ? -1.5 + (s.shot - 1) * 0.5 : 0.35);
      c.fillStyle = '#e8b577';
      c.fillRect(-6, 0, 14, 58);
      c.restore();
      if (s.phase === 'run') {
        const u = Math.min(1.2, t / flight), side = Math.max(0, Math.min(1, (u - 0.2) / 0.6));
        const x = W / 2 + (s.line - 1) * 40 * side * Math.max(1, u), y = 110 + 260 * u * u * 0.65 + 260 * u * 0.35;
        const hop = Math.abs(Math.sin(Math.min(1.4, u / 0.65) * Math.PI)) * (u < 0.65 ? 30 : 18);
        api.circle(c, x, y + 4, 5 + u * 7, 'rgba(0,0,0,.25)');
        api.circle(c, x, y - hop, 6 + u * 9, '#e5484d');
        api.circle(c, x - 2 - u * 2, y - hop - 2 - u * 2, 2 + u * 2, '#ffb0b0');
      }
      if (s.phase === 'result') {
        if (s.got > 0) {
          const u = Math.min(1, s.t), dir = (s.shot - 1) * 0.9;
          api.circle(c, W / 2 + dir * 220 * u, 370 - 300 * u * (s.got / 6), 12 - 6 * u, '#e5484d');
        }
        api.text(c, s.text, W / 2, 210, 46, s.got < 0 ? '#ff5d5d' : '#ffd479');
      }
      c.fillStyle = 'rgba(12,10,24,.8)';
      c.fillRect(6, 6, W - 12, 62);
      const name = (i) => (i === seat ? 'You' : api.names[i]);
      api.text(c, `🏏 ${name(s.bat)}  ${s.runs[s.bat]}`, 16, 26, 20, api.colours[s.bat], 'left');
      api.text(c, `⚾ ${name(s.bowl)}`, W - 16, 26, 18, api.colours[s.bowl], 'right');
      for (let i = 0; i < BALLS; i++) {
        const v = s.over[i];
        api.circle(c, 26 + i * 27, 51, 11, v === undefined ? 'rgba(255,255,255,.15)' : v < 0 ? '#ff5d5d' : v >= 4 ? '#8b5cf6' : '#4a4766');
        if (v !== undefined) api.text(c, v < 0 ? 'W' : String(v), 26 + i * 27, 52, 13);
      }
      api.text(c, `outs ${s.outs}/${OUTS}`, W - 16, 51, 15, '#fff', 'right');
      /* Everyone's score down the side. */
      s.runs.forEach((v, i) => {
        api.circle(c, W - 72, 86 + i * 22, 7, api.colours[i]);
        api.text(c, `${name(i).slice(0, 6)} ${v}`, W - 8, 87 + i * 22, 13, '#fff', 'right');
      });
      if (s.phase === 'bowl') {
        const left = Math.max(0, Math.ceil(PICK - s.t));
        api.text(c, seat === s.bowl ? 'Pick line and pace' : seat === s.bat ? 'Get ready to hit!' : `${name(s.bowl)} is bowling`, W / 2, 210, 28);
        api.text(c, String(left), W / 2, 250, 30, '#ffd479');
        if (seat === s.bowl && api.secret) {
          c.fillStyle = 'rgba(12,10,24,.8)';
          c.fillRect(W / 2 - 90, 268, 180, 34);
          api.text(c, `${LINE[api.secret.line]} · ${PACE[api.secret.pace]}`, W / 2, 285, 20, '#5ee7e0');
        }
      }
    },
    status(s, seat) {
      const role = seat === s.bat ? 'You bat' : seat === s.bowl ? 'You bowl' : 'Watching';
      return `${role}  ·  innings ${Math.min(s.turn + 1, innings(s.runs.length))}/${innings(s.runs.length)}  ·  ball ${Math.min(BALLS, s.balls + (s.phase === 'result' ? 0 : 1))}/${BALLS}`;
    },
  });
})();
