/* Dance Beat: the same arrows fall for everyone. Tap each one as it reaches the line. */
(function () {
  'use strict';
  const W = 360, H = 460, LINE = 372, FALL = 1.7, BEAT = 60 / 112, LEAD = 3, SONG = 96;
  const TURNS = [-Math.PI / 2, Math.PI, 0, Math.PI / 2], TINT = ['#f0569b', '#5ee7e0', '#5ee76f', '#ffd479'];
  const round = (v) => Math.round(v * 100) / 100;
  let seen = -1, seenAt = 0, audio = null, beatPlayed = -1, bound = false;

  /* A soft drum, only once the player has touched the screen (browsers require it). */
  function thump(strong) {
    if (!audio || audio.state !== 'running') return;
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
    o.frequency.setValueAtTime(strong ? 150 : 110, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.14);
    g.gain.setValueAtTime(strong ? 0.35 : 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g).connect(audio.destination);
    o.start(t);
    o.stop(t + 0.2);
  }
  /* Arrows are drawn, not typed, so they look the same on every phone. */
  function arrow(c, x, y, lane, fill) {
    c.save();
    c.translate(x, y);
    c.rotate(TURNS[lane]);
    c.fillStyle = fill;
    c.beginPath();
    for (const [px, py] of [[0, -18], [17, 0], [7, 0], [7, 17], [-7, 17], [-7, 0], [-17, 0]]) c.lineTo(px, py);
    c.fill();
    c.restore();
  }
  function listen() {
    if (bound) return;
    bound = true;
    window.addEventListener('pointerdown', () => {
      try { audio = audio || new window.AudioContext(); audio.resume(); } catch { audio = null; }
    });
  }

  function hit(s, seat, lane) {
    const p = s.players[seat], t = s.t - p.off;
    const early = 0.2, late = p.hits < 6 ? 0.45 : 0.25;
    let best = -1, gap = 9;
    for (let i = 0; i < s.notes.length; i++) {
      const [when, l] = s.notes[i], d = t - when / 100;
      if (l !== lane || p.marks[i] !== '0' || d < -early || d > late) continue;
      if (Math.abs(d) < gap) { gap = Math.abs(d); best = i; }
    }
    if (best < 0) { p.combo = 0; p.score = Math.max(0, p.score - 20); p.say = 'Oops'; p.at = round(s.t); return; }
    const kind = gap < 0.1 ? 2 : 1;
    p.marks = p.marks.slice(0, best) + kind + p.marks.slice(best + 1);
    p.combo++;
    p.hits++;
    p.score += (kind === 2 ? 100 : 60) + Math.min(50, p.combo * 2);
    p.say = kind === 2 ? 'Perfect!' : 'Good';
    p.at = round(s.t);
    /* Learn this player's network delay, so a far-away guest is judged fairly. */
    p.off = round(Math.max(-0.05, Math.min(0.4, p.off + (s.t - s.notes[best][0] / 100 - p.off) * 0.25)));
  }

  window.Arena.game({
    id: 'dance-beat', width: W, height: H,
    help: 'Tap an arrow’s column when it reaches the line. Keep your combo!',
    setup(n, api) {
      const notes = [];
      let lane = api.int(4);
      for (let beat = 0; beat * BEAT < SONG - 4; beat++) {
        const part = beat * BEAT / (SONG - 4);
        const add = (at, l) => notes.push([Math.round((LEAD + at * BEAT) * 100), l]);
        if (beat % 16 === 15) continue;
        if (part < 0.25 && beat % 2) continue;
        lane = (lane + 1 + api.int(3)) % 4;
        add(beat, lane);
        if (part > 0.45 && beat % 8 === 0) add(beat, (lane + 2) % 4);
        if (part > 0.6 && beat % 4 === 2) add(beat + 0.5, (lane + 1 + api.int(3)) % 4);
      }
      return { t: 0, notes, players: Array.from({ length: n }, () => ({ score: 0, combo: 0, hits: 0, off: 0, say: '', at: -9, marks: '0'.repeat(notes.length) })) };
    },
    step(s, dt, inputs) {
      s.t = Math.round((s.t + dt) * 1000) / 1000;
      s.players.forEach((p, seat) => {
        for (const tap of inputs[seat].taps) {
          if (tap.x >= 0 && tap.x <= W && tap.y > 120 && tap.y <= H) hit(s, seat, Math.min(3, Math.floor(tap.x / (W / 4))));
        }
        for (let i = 0; i < s.notes.length; i++) {
          if (p.marks[i] === '0' && s.t - p.off - s.notes[i][0] / 100 > 0.46) {
            p.marks = p.marks.slice(0, i) + 'x' + p.marks.slice(i + 1);
            p.combo = 0;
            p.say = 'Miss';
            p.at = round(s.t);
          }
        }
      });
      if (s.t >= LEAD + SONG) {
        const best = Math.max(...s.players.map((p) => p.score));
        s.winner = best > 0 ? s.players.map((p, i) => (p.score === best ? i : -1)).filter((i) => i >= 0) : -1;
      }
    },
    bot() { return {}; },
    draw(c, s, seat, api) {
      listen();
      const now = api.time;
      if (s.t !== seen) { seen = s.t; seenAt = now; }
      const over = s.winner !== undefined && s.winner !== null;
      const t = s.t + (over ? 0 : Math.min(0.15, now - seenAt));
      const beat = Math.floor((t - LEAD) / BEAT), pulse = 1 - (((t - LEAD) / BEAT % 1) + 1) % 1;
      if (beat !== beatPlayed && t < LEAD + SONG - 3 && !over) { beatPlayed = beat; thump(beat % 4 === 0); }
      c.fillStyle = '#141030';
      c.fillRect(0, 0, W, H);
      for (let l = 0; l < 4; l++) {
        c.fillStyle = l % 2 ? '#1d1742' : '#221a4c';
        c.fillRect(l * 90, 112, 90, H - 112);
      }
      /* The dancers and the scoreboard. */
      const n = s.players.length, cw = W / Math.min(4, n);
      s.players.forEach((p, i) => {
        const x = (i % 4 + 0.5) * cw, y = 28 + Math.floor(i / 4) * 54;
        const hop = p.combo ? pulse * pulse * 7 : 0;
        api.circle(c, x, y - hop, 12, api.colours[i]);
        api.circle(c, x - 4, y - 2 - hop, 2, '#0c0a18');
        api.circle(c, x + 4, y - 2 - hop, 2, '#0c0a18');
        api.text(c, `${i === seat ? 'You' : api.names[i].slice(0, 8)} ${p.score}`, x, y + 22, 12, i === seat ? '#ffd479' : '#fff');
      });
      const me = s.players[seat] || s.players[0];
      c.fillStyle = `rgba(255,255,255,${0.25 + 0.4 * Math.max(0, pulse)})`;
      c.fillRect(0, LINE - 2, W, 4);
      for (let l = 0; l < 4; l++) {
        c.strokeStyle = TINT[l];
        c.lineWidth = 3;
        c.beginPath();
        c.roundRect(l * 90 + 13, LINE - 32, 64, 64, 16);
        c.stroke();
        arrow(c, l * 90 + 45, LINE, l, TINT[l]);
        api.text(c, 'TAP', l * 90 + 45, H - 20, 14, '#ffffff66');
      }
      for (let i = 0; i < s.notes.length; i++) {
        const [when, l] = s.notes[i], left = when / 100 - t;
        if (left > FALL || left < -0.35 || me.marks[i] === '1' || me.marks[i] === '2') continue;
        const y = LINE - (left / FALL) * (LINE - 120);
        c.fillStyle = TINT[l];
        c.beginPath();
        c.roundRect(l * 90 + 17, y - 26, 56, 52, 14);
        c.fill();
        arrow(c, l * 90 + 45, y, l, '#141030');
      }
      if (s.t - me.at < 0.5 && seat >= 0) api.text(c, me.say, W / 2, 214, 30, me.say === 'Perfect!' ? '#ffd479' : me.say === 'Good' ? '#5ee76f' : '#ff8c8c');
      if (me.combo > 2 && seat >= 0) api.text(c, `${me.combo} combo`, W / 2, 248, 18);
      if (t < LEAD) api.text(c, t < LEAD - 2 ? 'Get ready…' : `${Math.ceil(LEAD - t)}`, W / 2, 180, 40);
    },
    status(s, seat) {
      const p = s.players[seat];
      const left = Math.max(0, Math.ceil(LEAD + SONG - s.t));
      return p ? `${left}s  ·  score ${p.score}` : `${left}s`;
    },
  });
})();
