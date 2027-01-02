/* Online play for 100 · Courtyard Ludo. The host runs the game's own rules and
   sends the board to everyone; guests only send "roll" and "move pawn n". */
(function () {
  'use strict';
  if (!window.RetroRoom || !/[?&]embedded/.test(location.search) || /[?&]challenge/.test(location.search)) return;
  /* global S:writable, COLORS, EXTRA, sound, game, rollDie, moveToken, bestToken, pawnSpot, begin, rattle, $ */

  // Two players sit in opposite gardens.
  const PLACES = { 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] };
  const colourNames = COLORS.map((c) => c.name);
  let net = null, people = [], lastSent = '', myColour = 0, awayTimers = {};
  let synced = false;
  const gone = new Set(); // seats whose player is not connected
  const colourOf = (seat) => PLACES[people.length][seat];
  const mine = () => S.turn === myColour && S.seats[S.turn] === 'human';

  const original = { updateGame: window.updateGame, endLevel: window.endLevel };
  // With two or more people, a turn is played by itself after this long.
  const TURN_SECONDS = (window.RETRO_TURN_MS || 20000) / 1000;
  let spent = 0, stage = '';
  function countdown(dt) {
    const waiting = (S.phase === 'roll' || S.phase === 'choose') && S.seats[S.turn] === 'human' && S.seats.filter((s) => s === 'human').length > 1;
    if (!waiting) { S.left = 0; stage = ''; return; }
    const now = `${S.turn}:${S.phase}`;
    if (now !== stage) { stage = now; spent = 0; }
    spent += dt;
    S.left = Math.max(0, 1 - spent / TURN_SECONDS);
    if (S.left) return;
    stage = '';
    if (S.phase === 'roll') rollDie(); else moveToken(bestToken(S.tokens, S.turn, S.die, S.level.enter));
  }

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
      // The sound button sits at the right of the line under the board.
      if (type === 'down' && x > 530 && y > 790) { sound.on = !sound.on; return; }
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

    window.LUDO_VIEW = { me: myColour };
  }

  /* ---------- Host: send the board whenever it changes ---------- */
  const snapshot = () => JSON.parse(JSON.stringify(S));
  function publish(force) {
    const key = JSON.stringify([S.turn, S.phase, S.die, S.tokens, S.message, S.anim && S.anim.step, S.seats, Math.ceil(S.left * 40)]);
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
    window.updateGame = (dt) => { original.updateGame(dt); if (game.state === 'playing') { countdown(dt); publish(); } };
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
  // The rules run on the host, so a guest makes the same noises from what changed.
  function hear(before) {
    if (before.phase !== 'rolling' && S.phase === 'rolling') rattle();
    if (S.anim && S.anim.step && (!before.anim || before.anim.step !== S.anim.step)) sound.tone(300 + S.anim.step * 40, 0.14, 'triangle', 0.3);
    const yard = (s) => s.tokens.flat().filter((t) => t === -1).length;
    const home = (s) => s.tokens.flat().filter((t) => t === 56).length;
    if (yard(S) > yard(before)) sound.tone(300, 0.45, 'sawtooth', 0.28, 90);
    if (home(S) > home(before)) sound.tone(660, 0.4, 'triangle', 0.32, 1320);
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
    S.faces = [null, null, null, null];
    people.forEach((p, i) => { if (p) S.faces[colourOf(i)] = p.bot ? '🤖' : window.RetroStore.avatarId(p.avatar); });
    $('hud-level').textContent = `Online · ${net.room.code}`;
    $('hud').style.display = 'none'; // the board says it all, and needs the room
    window.dispatchEvent(new Event('resize'));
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
        const before = S;
        S = msg.s; // the board is the host's
        if (synced) hear(before);
        synced = true;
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
