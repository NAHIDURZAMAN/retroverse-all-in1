/* Draw and Guess: one player draws a secret word, the others type guesses.
   The host's device keeps the word, the clock and the scores. */
(function () {
  'use strict';
  if (!window.RetroRoom) return;
  const WORDS = ('apple banana mango house tree river boat fish bird cat dog cow horse elephant tiger snake frog butterfly flower sun moon star cloud rain umbrella kite ' +
    'ball bat cycle car bus train plane rocket bridge mountain island school book pencil clock phone camera guitar drum crown ring shoe hat glasses key lamp chair table bed ' +
    'door window ladder cup spoon plate bread egg cake ice-cream pizza carrot onion chilli pumpkin grapes leaf cactus spider octopus whale turtle duck owl rabbit monkey ' +
    'robot ghost heart balloon candle mosque temple rickshaw ferry lantern anchor compass mirror comb brush scissors hammer bucket fan television').split(' ');
  const COLOURS = ['#17122e', '#e5484d', '#3b82f6', '#22a55a', '#e0a400', '#8b5cf6'];
  const SECONDS = 70, ROUNDS = 2;
  const $ = (id) => document.getElementById(id);
  const canvas = $('board'), pen = canvas.getContext('2d');

  let net = null, names = [], view = null, word = '', colour = COLOURS[0], stroke = null, synced = false;
  // Host only
  let game = null, strokes = [], deadline = 0;
  const away = new Set(), bots = new Set();
  // Pictures the computer can draw: lines of x,y pairs on the 600-wide board.
  const ring = (x, y, r) => Array.from({ length: 17 }, (_, i) => [Math.round(x + r * Math.cos(i / 16 * Math.PI * 2)), Math.round(y + r * Math.sin(i / 16 * Math.PI * 2))]);
  const path = (...n) => Array.from({ length: n.length / 2 }, (_, i) => [n[i * 2], n[i * 2 + 1]]);
  const DOODLES = {
    house: [path(150, 300, 300, 160, 450, 300, 150, 300), path(170, 300, 170, 470, 430, 470, 430, 300), path(270, 470, 270, 380, 330, 380, 330, 470)],
    sun: [ring(300, 300, 90), path(300, 180, 300, 100), path(300, 420, 300, 500), path(180, 300, 100, 300), path(420, 300, 500, 300), path(215, 215, 160, 160), path(385, 385, 440, 440), path(385, 215, 440, 160), path(215, 385, 160, 440)],
    tree: [path(270, 480, 270, 340, 330, 340, 330, 480, 270, 480), ring(300, 250, 110)],
    fish: [path(160, 300, 250, 220, 370, 230, 440, 300, 370, 370, 250, 380, 160, 300), path(440, 300, 520, 230, 520, 370, 440, 300), ring(230, 280, 12)],
    apple: [ring(300, 330, 120), path(300, 210, 320, 130), path(320, 160, 390, 130, 340, 190, 320, 160)],
    flower: [ring(300, 220, 40), ring(300, 140, 40), ring(300, 300, 40), ring(220, 220, 40), ring(380, 220, 40), path(300, 340, 300, 520), path(300, 430, 380, 390)],
    car: [path(110, 390, 110, 300, 200, 290, 250, 220, 390, 220, 440, 290, 500, 300, 500, 390, 110, 390), ring(200, 400, 45), ring(410, 400, 45)],
    boat: [path(120, 360, 480, 360, 420, 450, 180, 450, 120, 360), path(300, 360, 300, 130, 440, 320, 300, 320)],
    ladder: [path(230, 100, 230, 500), path(370, 100, 370, 500), path(230, 170, 370, 170), path(230, 260, 370, 260), path(230, 350, 370, 350), path(230, 440, 370, 440)],
    cup: [path(190, 200, 210, 420, 370, 420, 390, 200, 190, 200), path(385, 240, 460, 250, 450, 330, 378, 340)],
    balloon: [ring(300, 220, 120), path(300, 340, 285, 370, 315, 370, 300, 340), path(300, 370, 270, 430, 320, 470, 290, 540)],
    heart: [path(300, 470, 150, 300, 150, 210, 210, 170, 270, 190, 300, 240, 330, 190, 390, 170, 450, 210, 450, 300, 300, 470)],
    star: [path(300, 110, 360, 440, 140, 230, 460, 230, 240, 440, 300, 110)],
    moon: [path(360, 130, 270, 150, 200, 230, 190, 330, 240, 420, 340, 460, 420, 430, 320, 400, 270, 320, 280, 220, 360, 130)],
    key: [ring(190, 300, 80), path(270, 300, 500, 300, 500, 370), path(430, 300, 430, 350)],
    spider: [ring(300, 300, 60), path(250, 270, 150, 200, 110, 270), path(245, 300, 130, 300, 90, 360), path(250, 330, 160, 390, 140, 470), path(350, 270, 450, 200, 490, 270), path(355, 300, 470, 300, 510, 360), path(350, 330, 440, 390, 460, 470)],
  };
  // What a computer player will do this turn: draw, or guess at a certain second.
  let sketch = [], guesses = {};
  function planBots() {
    guesses = {};
    for (const seat of bots) {
      if (seat !== game.drawer && Math.random() < 0.7) guesses[seat] = 12 + Math.floor(Math.random() * 35);
    }
    sketch = bots.has(game.drawer) ? DOODLES[game.word].slice() : [];
  }
  function playBots() {
    if (sketch.length && game.time < SECONDS - 1) hear(game.drawer, { a: 'stroke', s: { c: COLOURS[0], p: sketch.shift() } });
    for (const [seat, at] of Object.entries(guesses)) {
      if (game.phase === 'draw' && game.time <= at) { delete guesses[seat]; guess(Number(seat), game.word); }
    }
  }

  function line(s) {
    pen.strokeStyle = s.c;
    pen.lineWidth = s.c === '#ffffff' ? 34 : 6;
    pen.lineCap = pen.lineJoin = 'round';
    pen.beginPath();
    pen.moveTo(s.p[0][0], s.p[0][1]);
    for (const [x, y] of s.p) pen.lineTo(x, y);
    pen.stroke();
  }
  const wipe = () => pen.clearRect(0, 0, 600, 600);
  const validStroke = (s) => s && (COLOURS.includes(s.c) || s.c === '#ffffff') && Array.isArray(s.p) && s.p.length > 0 && s.p.length < 80
    && s.p.every((q) => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1]));

  const amDrawer = () => view && view.phase === 'draw' && net.seat === view.drawer;

  function paint() {
    if (!view) return;
    $('people').replaceChildren(...names.map((n, i) => {
      const chip = document.createElement('span');
      chip.className = i === view.drawer && view.phase !== 'over' ? 'on' : '';
      const score = document.createElement('b');
      score.textContent = ` ${view.scores[i]}`;
      chip.append(`${i === view.drawer ? '✏️ ' : view.solved.includes(i) ? '✅ ' : ''}${n}`, score);
      return chip;
    }));
    let title;
    if (view.phase === 'over') {
      const best = Math.max(...view.scores);
      title = `🏆 ${names.filter((n, i) => view.scores[i] === best).join(' and ')} wins!`;
    } else if (view.phase === 'reveal') title = `The word was “${view.answer}”`;
    else if (amDrawer()) title = `Draw: ${word || '…'}  ·  ${view.time}s`;
    else title = `${names[view.drawer]} is drawing: ${view.hint}  ·  ${view.time}s`;
    $('title').textContent = title;
    $('tools').hidden = !(amDrawer() || (view.phase === 'over' && net.host));
    for (const b of $('tools').children) b.hidden = (view.phase === 'over') !== (b.id === 'again');
    $('say').hidden = net.seat < 0 || view.phase !== 'draw' || net.seat === view.drawer || view.solved.includes(net.seat);
    $('log').replaceChildren(...view.log.map((entry) => {
      const li = document.createElement('li');
      li.className = entry.good ? 'good' : '';
      li.textContent = entry.text;
      return li;
    }));
    $('log').scrollTop = 1e6;
  }

  /* ---------- Host ---------- */
  function publish() {
    view = { phase: game.phase, drawer: game.drawer, scores: game.scores, solved: game.solved, log: game.log, time: game.time,
      hint: game.word.replace(/[a-z]/g, '_ ').trim(), answer: game.phase === 'draw' ? '' : game.word };
    if (game.phase === 'over' && !game.told) {
      game.told = true;
      const best = Math.max(...game.scores);
      window.RetroRoom.over(`${names.filter((n, i) => game.scores[i] === best).join(' & ')} won`);
    }
    net.send({ k: 'view', view });
    paint();
  }
  function tellDrawer() {
    if (bots.has(game.drawer)) return;
    if (game.drawer === net.seat) { word = game.word; paint(); } else net.send({ k: 'word', word: game.word }, game.drawer);
  }
  function note(text, good) { game.log = [...game.log, { text, good: !!good }].slice(-20); }
  function turn() {
    const total = names.length * ROUNDS;
    do { game.turn++; } while (game.turn < total && away.has(game.turn % names.length));
    if (game.turn >= total) { game.phase = 'over'; publish(); return; }
    // The computer only draws words it has a picture for.
    const list = bots.has(game.turn % names.length) ? Object.keys(DOODLES) : WORDS;
    const left = list.filter((w) => !game.used.includes(w));
    game.word = left[Math.floor(Math.random() * left.length)];
    game.used.push(game.word);
    Object.assign(game, { phase: 'draw', drawer: game.turn % names.length, solved: [], time: SECONDS });
    deadline = Date.now() + SECONDS * 1000;
    strokes = [];
    word = '';
    wipe();
    net.send({ k: 'wipe' });
    planBots();
    publish();
    tellDrawer();
  }
  function reveal() {
    game.phase = 'reveal';
    note(`The word was ${game.word}`);
    deadline = Date.now() + 4000;
    publish();
  }
  function newMatch() {
    game = { turn: -1, scores: names.map(() => 0), used: [], log: [], solved: [], word: '', phase: 'draw', drawer: 0, time: SECONDS };
    turn();
  }
  /* The round ends when every person has guessed; the computer is only waited for when no person is guessing. */
  const everyoneSolved = () => {
    const guessers = names.map((n, i) => i).filter((i) => i !== game.drawer && !away.has(i));
    const people = guessers.filter((i) => !bots.has(i));
    return (people.length ? people : guessers).every((i) => game.solved.includes(i));
  };
  function guess(seat, text) {
    text = String(text || '').trim().slice(0, 30);
    if (!text || game.phase !== 'draw' || seat === game.drawer || seat < 0 || game.solved.includes(seat)) return;
    if (text.toLowerCase().replace(/[^a-z]/g, '') === game.word.replace(/[^a-z]/g, '')) {
      game.solved = [...game.solved, seat];
      game.scores[seat] += 50 + game.time;
      game.scores[game.drawer] += 40;
      note(`${names[seat]} guessed it!`, true);
      if (everyoneSolved()) { reveal(); return; }
    } else note(`${names[seat]}: ${text}`);
    publish();
  }
  function tick() {
    if (!game || game.phase === 'over') return;
    const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    if (game.phase === 'reveal') { if (!left) turn(); return; }
    if (!left) { reveal(); return; }
    if (left !== game.time) { game.time = left; publish(); playBots(); }
  }

  /* A message from a player (the host's own taps come here too). */
  function hear(seat, msg) {
    if (!msg) return;
    if (msg.a === 'sync') { publish(); net.send({ k: 'all', strokes }); if (seat === game.drawer) tellDrawer(); return; }
    if (msg.a === 'guess') guess(seat, msg.text);
    else if (seat === game.drawer && game.phase === 'draw' && msg.a === 'stroke' && validStroke(msg.s) && strokes.length < 3000) {
      strokes.push(msg.s);
      if (seat !== net.seat) line(msg.s);
      net.send({ k: 'stroke', s: msg.s });
    } else if (seat === game.drawer && game.phase === 'draw' && msg.a === 'clear') {
      strokes = [];
      wipe();
      net.send({ k: 'wipe' });
    }
  }
  const act = (msg) => { if (net.host) hear(net.seat, msg); else net.send(msg); };

  /* ---------- Drawing with a finger ---------- */
  const point = (e) => {
    const r = canvas.getBoundingClientRect();
    return [Math.round((e.clientX - r.left) / r.width * 600), Math.round((e.clientY - r.top) / r.height * 600)];
  };
  function flush(keep) {
    if (!stroke || !stroke.p.length) return;
    act({ a: 'stroke', s: stroke });
    stroke = keep ? { c: stroke.c, p: [stroke.p[stroke.p.length - 1]] } : null;
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (!amDrawer()) return;
    canvas.setPointerCapture(e.pointerId);
    stroke = { c: colour, p: [point(e)] };
    line(stroke);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!stroke || !amDrawer()) return;
    stroke.p.push(point(e));
    line({ c: stroke.c, p: stroke.p.slice(-2) });
    if (stroke.p.length >= 8) flush(true);
  });
  canvas.addEventListener('pointerup', () => flush(false));
  canvas.addEventListener('pointercancel', () => flush(false));

  function tools() {
    const make = (label, onclick, props) => Object.assign(document.createElement('button'), { type: 'button', textContent: label, onclick }, props);
    const choose = (c, button) => { colour = c; for (const b of $('tools').children) b.setAttribute('aria-pressed', String(b === button)); };
    const swatches = COLOURS.map((c, i) => {
      const b = make('', () => choose(c, b), { ariaLabel: `Colour ${i + 1}` });
      b.dataset.colour = c;
      b.style.background = c;
      b.setAttribute('aria-pressed', String(!i));
      return b;
    });
    const rubber = make('Rubber', () => choose('#ffffff', rubber), { className: 'ghost' });
    const clear = make('Clear', () => { if (!amDrawer()) return; if (!net.host) wipe(); act({ a: 'clear' }); }, { className: 'ghost' });
    const again = make('Play again', () => newMatch(), { id: 'again' });
    $('tools').replaceChildren(...swatches, rubber, clear, again);
  }
  $('say').addEventListener('submit', (e) => {
    e.preventDefault();
    act({ a: 'guess', text: $('guess').value });
    $('guess').value = '';
  });

  window.RetroRoom.register({
    start(connection) {
      net = connection;
      names = net.room.seats.map((p) => p.name);
      tools();
      net.room.seats.forEach((p, seat) => { if (p.bot) bots.add(seat); });
      if (net.host) { newMatch(); setInterval(tick, 250); return; }
      const ask = () => { if (!synced) { net.send({ a: 'sync' }); setTimeout(ask, 1500); } };
      ask();
    },
    hostReceive: hear,
    receive(msg) {
      if (msg.k === 'view') { synced = true; view = msg.view; if (!amDrawer()) stroke = null; paint(); }
      else if (msg.k === 'word') { word = String(msg.word); paint(); }
      else if (msg.k === 'stroke' && validStroke(msg.s)) { if (!amDrawer()) line(msg.s); }
      else if (msg.k === 'all') { wipe(); msg.strokes.filter(validStroke).forEach(line); }
      else if (msg.k === 'wipe') { wipe(); word = ''; }
    },
    away(seat) {
      away.add(seat);
      if (game.phase === 'draw' && (seat === game.drawer || everyoneSolved())) reveal();
    },
    back(seat) { away.delete(seat); hear(seat, { a: 'sync' }); },
  });
})();
