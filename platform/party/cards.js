/* Colour Clash: match the colour or the symbol and be first to empty your hand.
   The host's device holds the deck; each player is sent only their own cards. */
(function () {
  'use strict';
  if (!window.RetroRoom) return;
  const COLOURS = ['red', 'blue', 'green', 'yellow'];
  const $ = (id) => document.getElementById(id);
  let net = null, names = [], view = null, hand = [], synced = false, choosing = -1;
  // Host only
  let game = null;
  const away = new Set(), bots = new Set(), timers = {};

  const fits = (card, top, colour) => card.c === 'wild' || card.c === colour || card.v === top.v;
  const face = (node, card) => { node.className = `card ${card.c}`; node.textContent = card.v; };
  const myTurn = () => view && view.winner < 0 && view.turn === net.seat;

  function paint() {
    if (!view) return;
    $('people').replaceChildren(...names.map((n, i) => {
      const chip = document.createElement('span');
      chip.className = i === view.turn && view.winner < 0 ? 'on' : '';
      const count = document.createElement('b');
      count.textContent = ` ${view.counts[i]}🂠`;
      chip.append(n, count);
      return chip;
    }));
    $('title').textContent = view.winner >= 0 ? `🏆 ${view.winner === net.seat ? 'You win' : `${names[view.winner]} wins`}!`
      : myTurn() ? 'Your turn' : `${names[view.turn]}'s turn`;
    face($('top'), view.top);
    $('now').textContent = `Colour: ${view.colour}\n${view.note}`;
    $('draw').disabled = !myTurn() || view.drawn;
    $('pass').hidden = !(myTurn() && view.drawn);
    $('again').hidden = !(net.host && view.winner >= 0);
    if (!myTurn()) choosing = -1;
    $('choose').hidden = choosing < 0;
    $('hand').replaceChildren(...hand.map((card, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      face(b, card);
      b.setAttribute('aria-label', `${card.c} ${card.v}`);
      b.disabled = !(myTurn() && fits(card, view.top, view.colour));
      b.onclick = () => {
        if (card.c === 'wild') { choosing = i; paint(); } else act({ a: 'play', i });
      };
      return b;
    }));
  }

  /* ---------- Host ---------- */
  function deck() {
    const cards = [];
    for (const c of COLOURS) {
      cards.push({ c, v: '0' });
      for (const v of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⊘', '⇄', '+2']) cards.push({ c, v }, { c, v });
    }
    for (let i = 0; i < 4; i++) cards.push({ c: 'wild', v: '★' }, { c: 'wild', v: '+4' });
    for (let i = cards.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    return cards;
  }
  function take(seat, number) {
    for (let i = 0; i < number; i++) {
      if (!game.pile.length) {
        // Shuffle what has been played back into the pile.
        game.pile = game.used.splice(0).sort(() => Math.random() - 0.5);
        if (!game.pile.length) return;
      }
      game.hands[seat].push(game.pile.pop());
    }
  }
  const after = (seat, steps) => ((seat + game.direction * steps) % names.length + names.length) % names.length;

  function publish() {
    const shared = { turn: game.turn, top: game.top, colour: game.colour, counts: game.hands.map((h) => h.length), winner: game.winner, drawn: game.drawn, note: game.note };
    view = shared;
    net.send({ k: 'view', view: shared });
    if (game.winner >= 0 && !game.told) { game.told = true; window.RetroRoom.over(`${names[game.winner]} won`); }
    game.hands.forEach((cards, seat) => {
      if (seat === net.seat) hand = cards.slice(); else net.send({ k: 'hand', cards }, seat);
    });
    paint();
    // A player who is away just draws and passes.
    clearTimeout(timers.turn);
    const bot = bots.has(game.turn);
    if (game.winner < 0 && (bot || away.has(game.turn))) timers.turn = setTimeout(computerTurn, bot ? 1200 : window.RETRO_AWAY_MS || 8000);
  }
  /* The computer plays for itself and for anyone who has left. */
  function computerTurn() {
    const seat = game.turn, held = game.hands[seat];
    const i = held.findIndex((card) => fits(card, game.top, game.colour));
    if (i >= 0) {
      const colour = COLOURS.slice().sort((a, b) => held.filter((c) => c.c === b).length - held.filter((c) => c.c === a).length)[0];
      hear(seat, { a: 'play', i, colour });
    } else hear(seat, { a: game.drawn ? 'pass' : 'draw' });
  }
  function pass() {
    game.turn = after(game.turn, 1);
    game.drawn = false;
    publish();
  }
  function newMatch() {
    const pile = deck();
    const first = pile.findIndex((card) => card.c !== 'wild' && /^\d$/.test(card.v));
    const [top] = pile.splice(first, 1);
    game = { pile, used: [], hands: names.map(() => pile.splice(0, 7)), top, colour: top.c, turn: 0, direction: 1, winner: -1, drawn: false, note: '' };
    publish();
  }
  function hear(seat, msg) {
    if (!msg) return;
    if (msg.a === 'sync') { publish(); return; }
    if (seat !== game.turn || game.winner >= 0) return;
    if (msg.a === 'draw' && !game.drawn) {
      take(seat, 1);
      game.drawn = true;
      game.note = `${names[seat]} drew a card`;
      const card = game.hands[seat][game.hands[seat].length - 1];
      if (card && fits(card, game.top, game.colour)) publish(); else pass();
    } else if (msg.a === 'pass' && game.drawn) pass();
    else if (msg.a === 'play' && Number.isInteger(msg.i)) {
      const card = game.hands[seat][msg.i];
      if (!card || !fits(card, game.top, game.colour) || (card.c === 'wild' && !COLOURS.includes(msg.colour))) return;
      game.hands[seat].splice(msg.i, 1);
      game.used.push(game.top);
      game.top = card;
      game.colour = card.c === 'wild' ? msg.colour : card.c;
      game.note = `${names[seat]} played ${card.v}`;
      game.drawn = false;
      let steps = 1;
      if (card.v === '⇄') { game.direction *= -1; if (names.length === 2) steps = 2; }
      if (card.v === '⊘') steps = 2;
      if (card.v === '+2' || card.v === '+4') { take(after(seat, 1), Number(card.v[1])); steps = 2; }
      if (!game.hands[seat].length) game.winner = seat; else game.turn = after(seat, steps);
      publish();
    }
  }
  const act = (msg) => { if (net.host) hear(net.seat, msg); else net.send(msg); };

  $('draw').onclick = () => act({ a: 'draw' });
  $('pass').onclick = () => act({ a: 'pass' });
  $('again').onclick = () => newMatch();
  $('choose').append(...COLOURS.map((colour) => Object.assign(document.createElement('button'), {
    type: 'button', className: colour, textContent: colour[0].toUpperCase() + colour.slice(1),
    onclick: () => { const i = choosing; choosing = -1; act({ a: 'play', i, colour }); paint(); },
  })));

  window.RetroRoom.register({
    start(connection) {
      net = connection;
      names = net.room.seats.map((p) => p.name);
      net.room.seats.forEach((p, seat) => { if (p.bot) bots.add(seat); });
      if (net.host) { newMatch(); return; }
      const ask = () => { if (!synced) { net.send({ a: 'sync' }); setTimeout(ask, 1500); } };
      ask();
    },
    hostReceive: hear,
    receive(msg) {
      if (msg.k === 'view') { synced = true; view = msg.view; paint(); }
      else if (msg.k === 'hand') { hand = msg.cards; paint(); }
    },
    away(seat) { away.add(seat); publish(); },
    back(seat) { away.delete(seat); publish(); },
  });
})();
