/* Online play for two-player turn games. Every device runs the game in its
   two-player mode; the host checks each move and sends the list of moves, which
   everyone plays in order. A late or returning device simply replays the list. */
(function () {
  'use strict';
  if (!window.RetroRoom || !/[?&]embedded/.test(location.search) || /[?&]challenge/.test(location.search)) return;
  /* global state, startRound, placeMark, startDuo, canDrop, playMove,
     S, startExtra, playTurn, outcome, game, chooseCpuMove, pickAiMove, chooseMove */

  const SPECS = {
    'tic-tac-toe': {
      title: 'Tic Tac Toe',
      hide: '#restart-btn, #menu-btn, #result-menu-btn, #reset-btn',
      again: '#again-btn',
      setup(match) { state.mode = 'pvp'; state.roundStarter = match % 2 ? 'X' : 'O'; startRound(); },
      take(send) { window.handleHumanMove = (i) => send(i); },
      turn: () => (state.phase === 'playing' ? (state.currentPlayer === 'X' ? 0 : 1) : -1),
      bot: () => chooseCpuMove(state.board, 'medium'),
      apply(i) { if (!Number.isInteger(i) || state.board[i] !== null) return false; placeMark(i); return true; },
      winner: () => (state.phase !== 'over' ? null : state.winner === 'draw' ? 'draw' : state.winner === 'X' ? 0 : 1),
    },
    'four-in-a-row': {
      title: 'Connect Four',
      hide: '#undo-btn, #hint-btn, #restart-btn, #pause-btn, #levels-btn, #next-btn, #result-levels, #result-menu',
      again: '#retry-btn',
      setup(match) { state.duoFirst = match % 2 ? 1 : 2; startDuo(); },
      take(send) { window.humanDrop = (col) => { send(col); return true; }; window.togglePause = () => {}; },
      turn: () => (state.phase === 'playing' ? state.turn - 1 : -1),
      bot: () => pickAiMove(state.board, { depth: 4, mistake: 0.15 }),
      apply(col) { if (!Number.isInteger(col) || col < 0 || col >= state.board.cols || !canDrop(state.board, col)) return false; return playMove(col); },
      winner: () => (state.outcome === null ? null : state.outcome === 'draw' ? 'draw' : state.outcome - 1),
    },
    'royal-courtyard': {
      title: 'Chess',
      hide: '#pause-btn, #next-btn, #result-back',
      again: '#retry-btn',
      setup() { startExtra(); },
      take(send, mine) {
        const pick = window.choose;
        window.choose = (sq) => { if (mine()) pick(sq); };
        window.tryMove = (from, to, promo = 0) => {
          const found = S.legal.filter((m) => m.from === from && m.to === to);
          if (!mine() || !found.length) return false;
          if (found[0].promo && !promo) { S.promo = { from, to, cursor: 0 }; S.message = 'Choose the new piece'; return true; }
          S.picked = -1;
          S.promo = null;
          send({ from, to, promo });
          return true;
        };
        window.pauseGame = window.takeBack = window.showHint = () => {};
      },
      turn: () => (game.state === 'playing' ? (S.pos.turn === 1 ? 0 : 1) : -1),
      bot: () => { const m = chooseMove(S.pos, { depth: 2, nodes: 6000, slip: 0.15, noise: 40 }, S.keys); return { from: m.from, to: m.to, promo: m.promo || 0 }; },
      apply(move) {
        if (!move || typeof move !== 'object') return false;
        const found = S.legal.find((m) => m.from === move.from && m.to === move.to && (m.promo || 0) === (move.promo || 0));
        if (!found) return false;
        playTurn(found);
        return true;
      },
      winner: () => (game.state === 'playing' ? null : outcome(S.pos, S.keys) === 'mate' ? (S.pos.turn === 1 ? 1 : 0) : 'draw'),
    },
  };

  const id = Object.keys(SPECS).find((key) => new RegExp(`/\\d+-${key}/`).test(location.pathname));
  if (!id) return;
  const spec = SPECS[id];
  let net = null, names = [], bots = [], gone = [], log = [], applied = 0, match = 1, shown = 0, recorded = 0, synced = false;

  const mine = () => spec.turn() >= 0 && spec.turn() === net.seat;

  function status() {
    const winner = spec.winner();
    const turn = spec.turn();
    let text = '';
    if (winner === 'draw') text = 'A draw!';
    else if (winner !== null) text = winner === net.seat ? 'You win! 🏆' : `${names[winner]} wins!`;
    else if (turn >= 0) text = turn === net.seat ? 'Your turn' : `Waiting for ${names[turn]}`;
    window.RetroRoom.status(text);
    if (winner !== null && recorded !== match && net.seat >= 0) {
      recorded = match;
      window.RetroStore.update((d) => {
        d.matches = [{ game: id, title: spec.title, time: Date.now(), players: 2, won: winner === net.seat, winner: winner === 'draw' ? 'Nobody' : names[winner] }, ...(d.matches || [])].slice(0, 30);
      });
    }
  }

  /* Bring this device's board up to date with the host's list. */
  function follow(number, moves) {
    if (number !== shown) { shown = number; match = number; applied = 0; spec.setup(number); }
    log = moves;
    while (applied < log.length && spec.apply(log[applied])) applied++;
    status();
  }
  let told = 0;
  const publish = () => {
    net.send({ k: 'log', match, log });
    status();
    const winner = spec.winner();
    if (winner !== null && told !== match) { told = match; window.RetroRoom.over(winner === 'draw' ? 'a draw' : `${names[winner]} won`); }
  };
  function rematch() {
    if (spec.winner() === null) return;
    follow(match + 1, []);
    publish();
  }
  function tryIntent(seat, move) {
    if (seat !== spec.turn() || !spec.apply(move)) return;
    log.push(move);
    applied = log.length;
    publish();
  }

  window.RetroRoom.register({
    start(connection) {
      net = connection;
      names = net.room.seats.map((s) => s.name);
      bots = net.room.seats.map((s) => !!s.bot);
      // The computer moves for its own seat, and for a player who has left.
      if (net.host) {
        setInterval(() => {
          const turn = spec.turn();
          if (turn >= 0 && (bots[turn] || Date.now() - gone[turn] > (window.RETRO_AWAY_MS || 20000))) tryIntent(turn, spec.bot());
        }, 1000);
      }
      document.head.appendChild(Object.assign(document.createElement('style'), { textContent: `${spec.hide} { display: none !important; }` }));
      spec.take((move) => {
        if (!mine()) return;
        if (net.host) tryIntent(net.seat, move); else net.send({ a: 'move', move });
      }, mine);
      // A shared game cannot be restarted, undone or paused by one player.
      const allowed = ['Tab', 'Enter', ' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd'];
      window.addEventListener('keydown', (e) => { if (!allowed.includes(e.key) && !/^[1-7]$/.test(e.key)) e.stopImmediatePropagation(); }, true);
      document.addEventListener('click', (e) => {
        if (!e.target.closest(spec.again)) return;
        e.stopImmediatePropagation();
        e.preventDefault();
        if (net.host) rematch(); else net.send({ a: 'again' });
      }, true);
      follow(1, []);
      if (net.host) { publish(); return; }
      const ask = () => { if (!synced) { net.send({ a: 'sync' }); setTimeout(ask, 1500); } };
      ask();
    },
    hostReceive(seat, msg) {
      if (!msg) return;
      if (msg.a === 'sync') publish();
      else if (msg.a === 'again') rematch();
      else if (msg.a === 'move') tryIntent(seat, msg.move);
    },
    receive(msg) {
      if (msg.k !== 'log' || !Array.isArray(msg.log)) return;
      synced = true;
      follow(msg.match, msg.log);
    },
    away(seat) { gone[seat] = Date.now(); },
    back(seat) { delete gone[seat]; publish(); },
  });
})();
