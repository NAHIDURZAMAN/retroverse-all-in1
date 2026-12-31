/* Night Visitor: someone at camp is secretly a cookie sneak. Peek at night, talk it over, then vote. */
(function () {
  'use strict';
  const W = 360, H = 440, ROUNDS = 3;
  const TIMES = { night: 15, talk: 30, vote: 15, result: 8 };
  const shuffle = (list, api) => { for (let i = list.length - 1; i > 0; i--) { const j = api.int(i + 1); [list[i], list[j]] = [list[j], list[i]]; } return list; };
  const seats = (s) => s.score.map((_, i) => i);

  function newRound(s, api) {
    const n = s.score.length, many = n >= 8 ? 2 : 1;
    s.round++;
    if (s.queue.length < many) s.queue.push(...shuffle(seats(s).filter((i) => !s.queue.includes(i)), api));
    s.sneaks = s.queue.splice(0, many);
    const campers = shuffle(seats(s).filter((i) => !s.sneaks.includes(i)), api);
    s.walkers = campers.slice(0, n >= 7 ? 2 : 1);
    s.phase = 'night';
    s.time = TIMES.night;
    s.done = seats(s).map(() => 0);
    s.picks = seats(s).map(() => -1);
    s.reveal = null;
  }
  /* The sneak takes a cookie; everyone else learns whether the friend they watched got up. */
  function morning(s, api) {
    const out = [...s.sneaks, ...s.walkers];
    const victims = s.sneaks.map((i) => (s.picks[i] >= 0 ? s.picks[i] : api.int(s.score.length)));
    s.victim = victims[0];
    s.clues = seats(s).map((i) => {
      if (s.sneaks.includes(i) || s.picks[i] < 0) return null;
      return { who: s.picks[i], up: out.includes(s.picks[i]) };
    });
    s.phase = 'talk';
    s.time = TIMES.talk;
    s.done = seats(s).map(() => 0);
    s.picks = seats(s).map(() => -1);
  }
  function count(s) {
    const tally = seats(s).map(() => 0);
    s.picks.forEach((p) => { if (p >= 0) tally[p]++; });
    const top = Math.max(...tally);
    const leaders = seats(s).filter((i) => top > 0 && tally[i] === top);
    const caught = leaders.length === 1 && s.sneaks.includes(leaders[0]);
    const gain = seats(s).map(() => 0);
    seats(s).forEach((i) => {
      if (s.sneaks.includes(i)) { if (!caught) gain[i] = 3; return; }
      if (s.sneaks.includes(s.picks[i])) gain[i] += 2;
      if (caught) gain[i] += 1;
    });
    gain.forEach((g, i) => { s.score[i] += g; });
    s.reveal = { sneaks: s.sneaks, walkers: s.walkers, tally, gain, caught };
    s.phase = 'result';
    s.time = TIMES.result;
  }
  const canPick = (s, seat, i) => {
    if (s.phase === 'night') return i !== seat;
    return s.phase === 'vote' && i !== seat;
  };

  window.Arena.game({
    id: 'night-visitor', width: W, height: H,
    help: 'Find the secret cookie sneak by voting. The sneak must blend in!',
    setup(n, api) {
      const s = { round: 0, score: new Array(n).fill(0), queue: [], clues: [], victim: -1 };
      newRound(s, api);
      return s;
    },
    step(s, dt, inputs, api) {
      s.time -= dt;
      inputs.forEach((input, seat) => {
        for (const id of input.choice) {
          if (id === 'ready' && s.phase === 'talk') { s.done[seat] = 1; continue; }
          const i = Number(id);
          if (!Number.isInteger(i) || i < 0 || i >= s.score.length || !canPick(s, seat, i)) continue;
          s.picks[seat] = i;
          s.done[seat] = 1;
        }
      });
      const all = s.done.every(Boolean);
      /* A short pause after the last pick, so nobody is rushed. */
      if (all && s.phase !== 'result' && s.time > 2) s.time = 2;
      if (s.time > 0) return;
      if (s.phase === 'night') morning(s, api);
      else if (s.phase === 'talk') { s.phase = 'vote'; s.time = TIMES.vote; s.done = seats(s).map(() => 0); }
      else if (s.phase === 'vote') count(s);
      else if (s.round < ROUNDS) newRound(s, api);
      else {
        s.time = 0;
        const best = Math.max(...s.score);
        s.winner = seats(s).filter((i) => s.score[i] === best);
      }
    },
    publicState(s) {
      return { round: s.round, phase: s.phase, time: Math.ceil(s.time), score: s.score, done: s.done, victim: s.victim, reveal: s.reveal, winner: s.winner };
    },
    secret(s, seat) {
      const sneak = s.sneaks.includes(seat);
      return {
        round: s.round, sneak, walker: s.walkers.includes(seat),
        partner: sneak ? s.sneaks.find((i) => i !== seat) : undefined,
        clue: s.phase === 'night' ? null : s.clues[seat],
        pick: s.picks[seat],
      };
    },
    bot(s, seat, api) {
      if (s.done[seat]) return {};
      if (s.phase === 'talk') return { choice: ['ready'] };
      const others = seats(s).filter((i) => i !== seat);
      return s.phase === 'result' ? {} : { choice: [String(others[api.int(others.length)])] };
    },
    choices(s, seat, api) {
      const me = api.secret || {};
      if (s.phase === 'talk') return [{ id: 'ready', label: s.done[seat] ? 'Waiting for the others…' : '✋ Ready to vote', on: !!s.done[seat] }];
      if (s.phase !== 'night' && s.phase !== 'vote') return [];
      const verb = s.phase === 'vote' ? '🗳️' : me.sneak ? '🍪' : '👀';
      return api.names.map((name, i) => ({ id: String(i), label: `${verb} ${name}`, on: me.pick === i })).filter((_, i) => i !== seat);
    },
    draw(c, s, seat, api) {
      const me = api.secret || {};
      const night = s.phase === 'night';
      const sky = c.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, night ? '#0b0a26' : '#3b4a8c');
      sky.addColorStop(1, night ? '#1d1a3f' : '#c97b84');
      c.fillStyle = sky;
      c.fillRect(0, 0, W, H);
      api.circle(c, 318, 34, 18, night ? '#f6f4ff' : '#ffd479');
      if (night) {
        api.circle(c, 326, 28, 15, '#0d0c29');
        for (let i = 0; i < 22; i++) api.circle(c, (i * 97) % 340 + 8, (i * 53) % 90 + 8, 1.4, '#ffffffaa');
      }
      const title = { night: me.sneak ? 'Pick a cookie to sneak' : 'Pick a tent to watch', talk: 'Talk it over!', vote: 'Who is the sneak?', result: s.reveal && s.reveal.caught ? 'Sneak caught! 🎉' : 'The sneak got away!' }[s.phase];
      api.text(c, `Night ${s.round} of ${ROUNDS}  ·  ${Math.max(0, Math.ceil(s.time))}s`, 150, 24, 15, '#ffd479');
      api.text(c, title, W / 2, 56, 23);

      /* The private card: only this player's device ever draws it. */
      const card = [];
      if (s.phase === 'result') {
        card.push(`Sneak: ${s.reveal.sneaks.map((i) => api.names[i]).join(' & ')}`);
        card.push(`Just sleepwalking: ${s.reveal.walkers.map((i) => api.names[i]).join(' & ')}`);
      } else if (seat < 0) card.push('You are watching the camp.');
      else if (me.round === s.round) {
        if (me.sneak) {
          card.push('🦝 You are the SNEAK. Act innocent!');
          card.push(me.partner !== undefined ? `Your partner: ${api.names[me.partner]}` : 'Don’t get the most votes.');
        } else {
          card.push(me.walker ? '🏕️ Camper (you sleepwalked tonight!)' : '🏕️ You are a camper.');
          if (night) card.push('Who do you want to watch?');
          else if (me.clue) card.push(`${api.names[me.clue.who]} ${me.clue.up ? 'LEFT their tent 👣' : 'stayed in bed 💤'}`);
          else card.push('You watched nobody.');
        }
      }
      c.fillStyle = me.sneak && s.phase !== 'result' ? '#7a2f55ee' : '#17142aee';
      c.beginPath();
      c.roundRect(14, 76, W - 28, 62, 14);
      c.fill();
      card.forEach((line, k) => api.text(c, line, W / 2, 95 + k * 25, k ? 16 : 15, k ? '#ffd479' : '#fff'));
      if (s.phase === 'talk' && s.victim >= 0) api.text(c, `🍪 ${api.names[s.victim]}’s cookie is gone!`, W / 2, 157, 16);
      if (s.phase === 'talk') api.text(c, 'Sleepwalkers also leave their tents…', W / 2, 424, 13, '#fff');

      const n = s.score.length, cols = n <= 4 ? 2 : n <= 9 ? 3 : 4, rows = Math.ceil(n / cols);
      const cw = W / cols, ch = Math.min(116, 236 / rows);
      for (let i = 0; i < n; i++) {
        const inRow = Math.min(cols, n - Math.floor(i / cols) * cols);
        const x = (W - inRow * cw) / 2 + (i % cols + 0.5) * cw, y = 172 + Math.floor(i / cols) * ch + ch / 2;
        const r = Math.min(34, ch * 0.28);
        c.fillStyle = api.colours[i];
        c.beginPath();
        c.moveTo(x - r * 1.4, y + r * 0.6);
        c.lineTo(x, y - r * 1.2);
        c.lineTo(x + r * 1.4, y + r * 0.6);
        c.fill();
        c.fillStyle = '#0c0a18';
        c.beginPath();
        c.moveTo(x - r * 0.45, y + r * 0.6);
        c.lineTo(x, y - r * 0.25);
        c.lineTo(x + r * 0.45, y + r * 0.6);
        c.fill();
        if (s.phase === 'result') {
          if (s.reveal.sneaks.includes(i)) api.text(c, '🦝', x, y - r * 0.2, r);
          api.text(c, `+${s.reveal.gain[i]}  (${s.reveal.tally[i]} 🗳️)`, x, y + r * 0.6 + 27, 11, '#ffd479');
        } else if (s.done[i]) api.text(c, '✅', x + r, y - r * 0.7, 15);
        api.text(c, `${i === seat ? 'You' : api.names[i]} · ${s.score[i]}`, x, y + r * 0.6 + 12, n > 6 ? 12 : 15);
      }
    },
    status(s, seat) { return seat < 0 ? `Night ${s.round}` : `Night ${s.round}  ·  your points ${s.score[seat]}`; },
  });
})();
