/* Online play for 100 · Courtyard Ludo. The host runs the game's own rules and
   sends the board to everyone; guests only send "roll" and "move pawn n". */
(function () {
  'use strict';
  if (!window.RetroRoom || !/[?&]embedded/.test(location.search) || /[?&]challenge/.test(location.search)) return;
  /* global S:writable, COLORS, EXTRA, W, sound, game, rollDie, moveToken, pawnSpot, begin, $ */

  // Two players sit in opposite gardens.
  const PLACES = { 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] };
  const colourNames = COLORS.map((c) => c.name);
  let net = null, people = [], lastSent = '', myColour = 0, awayTimers = {};
  let synced = false;
  const gone = new Set(); // seats whose player is not connected
  const colourOf = (seat) => PLACES[people.length][seat];
  const mine = () => S.turn === myColour && S.seats[S.turn] === 'human';

  const original = { updateGame: window.updateGame, endLevel: window.endLevel, drawGame: window.drawGame };

  function act(msg) {
    if (msg.a === 'roll' && S.phase === 'roll') rollDie();
    else if (msg.a === 'move' && Number.isInteger(msg.token)) moveToken(msg.token);
  }
  function request(msg) {
    if (!mine() || game.state !== 'playing') return;
    if (net.host) act(msg); else net.send(msg);
  }
  function choose(token) { if (S.phase === 'choose' && S.choices.includes(token)) request({ a: 'move', token }); }

  function takeOver() {
    window.onPointer = (type, x, y) => {
      if (type !== 'down' || !mine()) return;
      if (S.phase === 'roll') { request({ a: 'roll' }); return; }
      let best = -1, near = 40;
      for (const token of S.choices) {
        const p = pawnSpot(S.turn, token);
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < near) { near = d; best = token; }
      }
      if (best >= 0) choose(best);
    };
    window.onKey = (key) => {
      if (key !== ' ' && Number(key) >= 1 && Number(key) <= 4) { choose(Number(key) - 1); return true; }
      return key === 'h';
    };
    window.onPress = (action) => { if (action === 'fire') { if (S.phase === 'roll') request({ a: 'roll' }); else choose(S.cursor); } };
    // A shared game cannot be paused or restarted by one player.
    window.pauseGame = () => {};
    $('pause-btn').hidden = true;
    window.addEventListener('keydown', (e) => { if (['r', 'R', 'p', 'P', 'Escape'].includes(e.key)) e.stopImmediatePropagation(); }, true);
    $('result-back').addEventListener('click', (e) => { e.stopImmediatePropagation(); window.RetroRoom.leave(); }, true);
    $('result-back').textContent = 'Back to room';

    window.drawGame = (c, time) => {
      original.drawGame(c, time);
      // Say whose turn it is from this player's point of view, and hide the hint button.
      c.fillStyle = '#5b2a1c';
      c.fillRect(120, 668, W - 130, 34);
      c.fillRect(464, 628, 124, 64);
      c.fillStyle = mine() ? '#ffd45c' : '#ffeccb';
      c.font = 'bold 17px Georgia, serif';
      c.textAlign = 'center';
      c.fillText(mine() ? (S.phase === 'roll' ? 'Your turn: tap to roll' : 'Your turn') : `Waiting for ${COLORS[S.turn].name}`, 345, 690, 420);
    };
  }

  /* ---------- Host: send the board whenever it changes ---------- */
  const snapshot = () => JSON.parse(JSON.stringify(S));
  function publish(force) {
    const key = JSON.stringify([S.turn, S.phase, S.die, S.tokens, S.message, S.anim && S.anim.step, S.seats]);
    if (!force && key === lastSent) return;
    lastSent = key;
    net.send({ k: 'state', s: snapshot() });
  }
  function record(winnerColour) {
    if (myColour === undefined) return; // only watching
    window.RetroStore.update((d) => {
      d.matches = [{ game: 'courtyard-ludo', time: Date.now(), players: people.length, won: winnerColour === myColour, winner: COLORS[winnerColour].name }, ...(d.matches || [])].slice(0, 30);
    });
  }
  let result = null;
  function hostRules() {
    window.updateGame = (dt) => { original.updateGame(dt); if (game.state === 'playing') publish(); };
    window.endLevel = (r) => {
      result = { r, winner: S.finished[0] };
      publish(true);
      net.send({ k: 'end', r, winner: result.winner });
      record(result.winner);
      const winner = people.find((p, i) => p && colourOf(i) === result.winner);
      window.RetroRoom.over(`${winner ? winner.name : COLORS[result.winner].name} won`);
      original.endLevel(r);
    };
    // "Play again" on the result screen is a rematch for the whole room.
    window.startExtra = () => { newMatch(); net.send({ k: 'again' }); publish(true); };
  }
  function guestRules() {
    window.updateGame = (dt) => { S.timer -= dt; };
    window.startExtra = () => net.send({ a: 'again' });
  }

  function newMatch() {
    result = null;
    const seats = ['off', 'off', 'off', 'off'];
    people.forEach((p, i) => { if (p) seats[colourOf(i)] = p.bot || gone.has(i) ? 'ai' : 'human'; });
    game.extra = true;
    begin(Object.assign({}, EXTRA.level, { seats }));
    $('hud-level').textContent = `Online · ${net.room.code}`;
  }

  window.RetroRoom.register({
    id: 'courtyard-ludo',
    title: 'Ludo',
    min: 2,
    max: 4,
    colour: (seat, size) => COLORS[PLACES[size][seat]].fill,
    start(connection) {
      net = connection;
      people = net.room.seats;
      myColour = colourOf(net.seat);
      COLORS.forEach((c, i) => { c.name = colourNames[i]; });
      people.forEach((p, i) => { if (p) COLORS[colourOf(i)].name = p.name; });
      takeOver();
      sound.init();
      if (net.host) { hostRules(); newMatch(); publish(true); return; }
      guestRules();
      newMatch();
      // The host's game may still be loading, so ask until the board arrives.
      const ask = () => { if (!synced) { net.send({ a: 'sync' }); setTimeout(ask, 1500); } };
      ask();
    },
    hostReceive(seat, msg) {
      if (!msg) return;
      if (msg.a === 'sync') { publish(true); if (result) net.send({ k: 'end', r: result.r, winner: result.winner }); return; }
      if (msg.a === 'again') { if (game.state === 'result') window.startExtra(); return; }
      if (game.state === 'playing' && S.turn === colourOf(seat) && S.seats[S.turn] === 'human') act(msg);
    },
    receive(msg) {
      if (msg.k === 'state') {
        const before = S.phase;
        S = msg.s; // the board is the host's
        synced = true;
        if (before !== 'rolling' && S.phase === 'rolling') sound.noise(0.18, 0.25, 2200);
      } else if (msg.k === 'again') newMatch();
      else if (msg.k === 'end') { record(msg.winner); original.endLevel(msg.r); }
    },
    // A player who drops is played by the computer until they come back.
    away(seat) {
      gone.add(seat);
      clearTimeout(awayTimers[seat]);
      awayTimers[seat] = setTimeout(() => { const c = colourOf(seat); if (S.seats[c]) { S.seats[c] = 'ai'; publish(true); } }, window.RETRO_AWAY_MS || 20000);
    },
    back(seat) {
      gone.delete(seat);
      clearTimeout(awayTimers[seat]);
      const c = colourOf(seat);
      if (S.seats[c]) S.seats[c] = 'human';
      publish(true);
      if (result) net.send({ k: 'end', r: result.r, winner: result.winner });
    },
  });
})();
