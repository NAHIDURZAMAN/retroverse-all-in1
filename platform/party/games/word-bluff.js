/* Word Bluff: build a word from shared letters - a real one, or a cheeky fake - and see who buys it. */
(function () {
  'use strict';
  const W = 360, H = 430, ROUNDS = 3, LETTERS = 8;
  const TIMES = { build: 35, judge: 22, reveal: 9 };
  const VOWELS = 'AAAEEEEIIOOOU', CONSONANTS = 'BBCCDDDFGGHHKLLLMMNNNPPRRRRSSSSTTTTVWY';
  const seats = (s) => s.score.map((_, i) => i);
  const word = (s, seat) => s.draft[seat].map((i) => s.letters[i]).join('');

  function newRound(s, api) {
    s.round++;
    const letters = [];
    const add = (bag, count) => {
      while (count) {
        const l = bag[api.int(bag.length)];
        if (letters.filter((x) => x === l).length < 2) { letters.push(l); count--; }
      }
    };
    add(VOWELS, 3);
    add(CONSONANTS, LETTERS - 3);
    for (let i = letters.length - 1; i > 0; i--) { const j = api.int(i + 1); [letters[i], letters[j]] = [letters[j], letters[i]]; }
    Object.assign(s, { letters, phase: 'build', time: TIMES.build, draft: seats(s).map(() => []), sent: seats(s).map(() => 0), words: seats(s).map(() => ''), marks: seats(s).map(() => []), result: null });
  }
  function toJudge(s) {
    s.words = seats(s).map((i) => (s.draft[i].length >= 2 ? word(s, i) : ''));
    s.phase = 'judge';
    s.time = s.words.some(Boolean) ? TIMES.judge : 3;
    s.sent = seats(s).map(() => 0);
  }
  /* A word stands unless at least half of the other players call it fake. */
  function reveal(s) {
    const n = s.score.length, gain = seats(s).map(() => 0);
    const fake = seats(s).map((w) => seats(s).filter((v) => v !== w && s.marks[v].includes(w)).length);
    const ok = seats(s).map((w) => !!s.words[w] && fake[w] * 2 < n - 1);
    const longest = Math.max(0, ...seats(s).map((w) => (ok[w] ? s.words[w].length : 0)));
    seats(s).forEach((w) => {
      if (ok[w]) gain[w] += s.words[w].length + (s.words[w].length === longest ? 3 : 0);
    });
    /* With three or more, judging with the crowd earns a point. Only for those who pressed Done or marked something. */
    if (n > 2) {
      seats(s).forEach((v) => {
        if (!s.sent[v] && !s.marks[v].length) return;
        seats(s).forEach((w) => { if (w !== v && s.words[w] && s.marks[v].includes(w) === !ok[w]) gain[v] += 1; });
      });
    }
    gain.forEach((g, i) => { s.score[i] += g; });
    s.result = { ok, fake, gain };
    s.phase = 'reveal';
    s.time = TIMES.reveal;
  }

  window.Arena.game({
    id: 'word-bluff', width: W, height: H,
    help: 'Spell a word, real or made up. Then call out your friends’ fakes!',
    setup(n, api) {
      const s = { round: 0, score: new Array(n).fill(0) };
      newRound(s, api);
      return s;
    },
    step(s, dt, inputs, api) {
      s.time -= dt;
      inputs.forEach((input, seat) => {
        for (const id of input.choice) {
          const i = /^\d+$/.test(id) ? Number(id) : -1;
          if (s.phase === 'build' && !s.sent[seat]) {
            const d = s.draft[seat];
            if (id === 'del') d.pop();
            else if (id === 'send' && d.length >= 2) s.sent[seat] = 1;
            else if (i >= 0 && i < LETTERS && !d.includes(i)) d.push(i);
          } else if (s.phase === 'judge' && !s.sent[seat]) {
            if (id === 'done') s.sent[seat] = 1;
            else if (i >= 0 && i !== seat && s.words[i]) s.marks[seat] = s.marks[seat].includes(i) ? s.marks[seat].filter((x) => x !== i) : [...s.marks[seat], i];
          }
        }
      });
      if (s.phase !== 'reveal' && s.sent.every(Boolean) && s.time > 1) s.time = 1;
      if (s.time > 0) return;
      if (s.phase === 'build') toJudge(s);
      else if (s.phase === 'judge') reveal(s);
      else if (s.round < ROUNDS) newRound(s, api);
      else {
        s.time = 0;
        const best = Math.max(...s.score);
        s.winner = best > 0 ? seats(s).filter((i) => s.score[i] === best) : -1;
      }
    },
    publicState(s) {
      return { round: s.round, phase: s.phase, time: Math.ceil(s.time), score: s.score, sent: s.sent, letters: s.letters, words: s.phase === 'build' ? [] : s.words, result: s.result, winner: s.winner };
    },
    secret(s, seat) { return { round: s.round, draft: s.draft[seat], marks: s.marks[seat] }; },
    bot(s, seat, api) {
      if (s.phase === 'reveal' || s.sent[seat] || api.random() > 0.04) return {};
      if (s.phase === 'judge') return { choice: ['done'] };
      return { choice: [s.draft[seat].length >= 3 ? 'send' : String(api.int(LETTERS))] };
    },
    choices(s, seat, api) {
      const me = api.secret && api.secret.round === s.round ? api.secret : { draft: [], marks: [] };
      const sent = !!s.sent[seat];
      if (s.phase === 'build') {
        if (sent) return [{ id: 'wait', label: 'Sent! Waiting…', disabled: true }];
        return [
          ...s.letters.map((l, i) => ({ id: String(i), label: l, disabled: me.draft.includes(i) })),
          { id: 'del', label: '⌫ Undo', disabled: !me.draft.length },
          { id: 'send', label: '✓ Send word', disabled: me.draft.length < 2 },
        ];
      }
      if (s.phase !== 'judge') return [];
      if (sent) return [{ id: 'wait', label: 'Judged! Waiting…', disabled: true }];
      return [
        ...s.words.map((w, i) => ({ id: String(i), label: `${me.marks.includes(i) ? '❌' : '✅'} ${w}`, on: me.marks.includes(i), w, i })).filter((ch) => ch.w && ch.i !== seat),
        { id: 'done', label: '👍 Done' },
      ].map(({ id, label, on }) => ({ id, label, on }));
    },
    draw(c, s, seat, api) {
      const me = api.secret && api.secret.round === s.round ? api.secret : { draft: [], marks: [] };
      c.fillStyle = '#1b1640';
      c.fillRect(0, 0, W, H);
      api.text(c, `Round ${s.round} of ${ROUNDS}  ·  ${Math.max(0, Math.ceil(s.time))}s`, W / 2, 18, 15, '#ffd479');
      api.text(c, { build: 'Make a word!', judge: 'Spot the fakes', reveal: 'The verdict' }[s.phase], W / 2, 46, 24);
      const tile = (x, y, size, letter, fill) => {
        c.fillStyle = fill;
        c.beginPath();
        c.roundRect(x, y, size, size, size * 0.2);
        c.fill();
        api.text(c, letter, x + size / 2, y + size / 2 + 1, size * 0.6, '#1b1640');
      };
      const n = s.score.length;
      const top = 74;
      if (s.phase === 'build') {
        s.letters.forEach((l, i) => tile(20 + (i % 4) * 82, 74 + Math.floor(i / 4) * 66, 58, l, me.draft.includes(i) ? '#6b6590' : '#fdf0d5'));
        const mine = me.draft.map((i) => s.letters[i]);
        c.fillStyle = '#ffffff14';
        c.beginPath();
        c.roundRect(14, 212, W - 28, 52, 14);
        c.fill();
        if (!mine.length) api.text(c, seat < 0 ? 'Players are spelling…' : 'Tap the letters below', W / 2, 238, 15, '#a9a4c6');
        mine.forEach((l, i) => tile((W - mine.length * 40) / 2 + i * 40, 220, 36, l, '#5ee7e0'));
      }
      const rh = Math.min(44, 340 / n);
      seats(s).forEach((i) => {
        if (s.phase === 'build') {
          /* Two columns, so everyone fits under the letters. */
          const x = 16 + (i % 2) * 172, cy = 292 + Math.floor(i / 2) * 34;
          api.circle(c, x + 8, cy, 8, api.colours[i]);
          api.text(c, i === seat ? 'You' : api.names[i].slice(0, 8), x + 22, cy, 15, '#fff', 'left');
          api.text(c, `${s.score[i]}`, x + 128, cy, 15, '#ffd479', 'right');
          api.text(c, s.sent[i] ? '✓' : '…', x + 146, cy, 16, s.sent[i] ? '#5ee76f' : '#a9a4c6');
          return;
        }
        const y = top + i * rh + rh / 2;
        api.circle(c, 22, y, Math.min(9, rh / 3), api.colours[i]);
        const size = Math.min(16, rh * 0.62);
        api.text(c, i === seat ? 'You' : api.names[i].slice(0, 9), 38, y, size, '#fff', 'left');
        api.text(c, `${s.score[i]}`, W - 16, y, size, '#ffd479', 'right');
        if (s.phase === 'judge') {
          const marked = me.marks.includes(i);
          api.text(c, s.words[i] || '—', 210, y, Math.min(20, rh * 0.7), marked ? '#ff8c8c' : '#fff');
          if (marked) api.text(c, '❌', 288, y, size);
        } else {
          const ok = s.result.ok[i];
          api.text(c, s.words[i] || '—', 180, y, Math.min(19, rh * 0.65), ok ? '#5ee76f' : '#ff8c8c');
          if (s.words[i]) api.text(c, ok ? '✓' : '✗', 262, y, size, ok ? '#5ee76f' : '#ff8c8c');
          api.text(c, `+${s.result.gain[i]}`, 300, y, size);
        }
      });
      if (s.phase === 'judge') api.text(c, 'Tap a word below to call it fake', W / 2, H - 12, 13, '#a9a4c6');
    },
    status(s, seat) { return seat < 0 ? `Round ${s.round}` : `Round ${s.round}  ·  your points ${s.score[seat]}`; },
  });
})();
