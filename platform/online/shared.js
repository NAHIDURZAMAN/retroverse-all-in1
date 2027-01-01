/* Head-to-head play for games that have a two-player mode on one screen.
   The host's device runs the game; the guest sends taps and keys to it and
   draws the board the host sends back. */
(function () {
  'use strict';
  if (!window.RetroRoom || !/[?&]embedded/.test(location.search) || /[?&]challenge/.test(location.search)) return;
  /* global S:writable, H, NET_X, keys, game, startExtra, startMatch, $, LEVELS, begin, START,
     thrown, roll, card, bestRow, bestHold, scoreRow */

  // Turn games say whose turn it is. Live games say which player owns a point of the screen.
  const SPECS = {
    mancala: { turn: () => S.turn },
    'teahouse-checkers': { turn: () => (S.turn === 1 ? 0 : 1) },
    'clubhouse-pool': { turn: () => S.turn },
    'pebble-flip': { turn: () => (S.turn === 1 ? 0 : 1) },
    'five-stones': { turn: () => S.turn },
    'ink-boxes': { turn: () => S.turn },
    'mill-masters': { turn: () => S.state.turn },
    'sunset-backgammon': { turn: () => S.turn },
    'carrom-club': { turn: () => S.turn },
    'lucky-pips': { turn: () => S.turn },
    'tavern-darts': { turn: () => S.match.p, begin: () => startMatch() },
    'village-football': { live: true, pads: true },
    'glow-trails': { live: true, owner: (x, y) => (y < H / 2 ? 1 : 0), arrows: true },
    'frost-puck': { live: true, owner: (x, y) => (y < H / 2 ? 1 : 0) },
    'shuttle-court': { live: true, pads: true, owner: (x) => (x > NET_X ? 1 : 0) },
  };
  const id = (location.pathname.match(/\/games\/\d+-([a-z0-9-]+)\//) || [])[1];
  const spec = SPECS[id];
  if (!spec) return;

  /* ---------- Copying the board, keeping shared objects shared ---------- */
  function pack(root) {
    const nodes = [], seen = new Map();
    const value = (v) => {
      if (typeof v === 'number') return Number.isFinite(v) ? v : ['n', String(v)];
      if (v === undefined) return ['u'];
      if (v === null || typeof v !== 'object') return typeof v === 'function' ? ['u'] : v;
      if (seen.has(v)) return ['r', seen.get(v)];
      const at = nodes.length;
      seen.set(v, at);
      nodes.push(null);
      if (Array.isArray(v)) nodes[at] = ['a', v.map(value)];
      else if (v instanceof Set) nodes[at] = ['s', [...v].map(value)];
      else if (v instanceof Map) nodes[at] = ['m', [...v].map(([k, x]) => [value(k), value(x)])];
      else if (ArrayBuffer.isView(v)) nodes[at] = ['t', v.constructor.name, Array.from(v)];
      else nodes[at] = ['o', Object.keys(v).map((k) => [k, value(v[k])])];
      return ['r', at];
    };
    return JSON.stringify([value(root), nodes]);
  }
  const TYPED = { Int8Array, Uint8Array, Int16Array, Uint16Array, Int32Array, Uint32Array, Float32Array, Float64Array };
  function unpack(text) {
    const [root, nodes] = JSON.parse(text);
    const made = nodes.map((n) => (n[0] === 'a' ? [] : n[0] === 's' ? new Set() : n[0] === 'm' ? new Map() : n[0] === 't' ? TYPED[n[1]].from(n[2]) : {}));
    const value = (v) => {
      if (!Array.isArray(v)) return v;
      return v[0] === 'r' ? made[v[1]] : v[0] === 'n' ? Number(v[1]) : undefined;
    };
    nodes.forEach((n, i) => {
      if (n[0] === 'a') n[1].forEach((v) => made[i].push(value(v)));
      else if (n[0] === 's') n[1].forEach((v) => made[i].add(value(v)));
      else if (n[0] === 'm') n[1].forEach(([k, v]) => made[i].set(value(k), value(v)));
      else if (n[0] === 'o') n[1].forEach(([k, v]) => { if (k !== '__proto__') made[i][k] = value(v); });
    });
    return value(root);
  }

  let net = null, names = [], synced = false, last = '', result = null, sentAt = 0, sentPads = '';
  const theirPads = {};
  const mouse = {};
  const real = { onPointer: window.onPointer, onKey: window.onKey, onPress: window.onPress, updateGame: window.updateGame, endLevel: window.endLevel };
  const PADS = ['left', 'right', 'up', 'down', 'fire', 'pass'];
  const ARROW = { w: 'ArrowUp', a: 'ArrowLeft', s: 'ArrowDown', d: 'ArrowRight', ArrowUp: 'ArrowUp', ArrowLeft: 'ArrowLeft', ArrowDown: 'ArrowDown', ArrowRight: 'ArrowRight', ' ': 'Enter', Enter: 'Enter' };
  const PRESS = { up: 'ArrowUp', right: 'ArrowRight', down: 'ArrowDown', left: 'ArrowLeft', fire: 'Enter' };

  const headline = (r) => String(r.title || 'Game over').replace(/Player 1|Player 2/g, (p) => names[p === 'Player 1' ? 0 : 1]);
  function status() {
    let text;
    if (result) text = headline(result);
    else if (net.seat < 0) text = 'You are watching';
    else if (spec.live) text = `You are player ${net.seat + 1}${spec.owner ? (id === 'shuttle-court' ? (net.seat ? ' (right side)' : ' (left side)') : net.seat ? ' (top)' : ' (bottom)') : net.seat ? ' (Blue)' : ' (Red)'}`;
    else text = spec.turn() === net.seat ? `Your turn (player ${net.seat + 1})` : `Waiting for ${names[spec.turn()]}`;
    window.RetroRoom.status(text);
  }

  /* ---------- Playing against the computer ---------- */
  // The game's own one-player mode: a level about a third of the way up.
  const VS = { 'clubhouse-pool': (l) => !!l.rival, 'carrom-club': (l) => l.type === 'match', 'sunset-backgammon': (l) => l.mine === START };
  function computerLevel() {
    const list = LEVELS.filter((l) => !l.two && (!VS[id] || VS[id](l)));
    return Object.assign({}, list[Math.floor(list.length * 0.35)]);
  }
  /* The dice game has no computer of its own, so it takes the second card here. */
  function diceBot() {
    const human = { onPointer: window.onPointer, onKey: window.onKey, onPress: window.onPress };
    for (const [name, run] of Object.entries(human)) window[name] = (...args) => { if (S.turn !== 1) run(...args); };
    setInterval(() => {
      if (game.state !== 'playing' || S.turn !== 1 || S.rolling > 0) return;
      if (!thrown()) { roll(); return; }
      if (S.rollsLeft) {
        const keep = bestHold(S.level, card(), S.dice, S.rollsLeft);
        if (!keep.every(Boolean)) { S.held = keep; roll(); return; }
      }
      scoreRow(bestRow(S.level, card(), S.dice));
    }, 900);
  }
  function solo() {
    const start = () => {
      if (id === 'lucky-pips') { startExtra(); return; }
      game.extra = true;
      begin(computerLevel());
    };
    start();
    if (id === 'lucky-pips') diceBot();
    // Watchers see this board too.
    window.updateGame = (dt) => { real.updateGame(dt); if (game.state === 'playing') publish(); };
    window.endLevel = (r) => {
      publish(true);
      net.send({ k: 'end', r });
      window.RetroRoom.over(headline(r));
      real.endLevel(r);
    };
    window.RetroRoom.status('You against the computer 🤖');
    $('result-back').addEventListener('click', (e) => { e.stopImmediatePropagation(); window.RetroRoom.leave(); }, true);
    $('result-back').textContent = 'Back to room';
    document.addEventListener('click', (e) => {
      if (!e.target.closest('#retry-btn')) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      start();
    }, true);
  }

  /* Run one input as if the given player had made it on the host's screen. */
  function play(seat, kind, args) {
    if (game.state !== 'playing') return;
    if (!spec.live && spec.turn() !== seat) return;
    if (kind === 'pointer') {
      const [type, x, y, pointer, finger] = args;
      const key = `${seat}:${finger}`;
      // In live games each player may only touch their own side.
      if (spec.owner) {
        if (type === 'down') { if (spec.owner(x, y) !== seat) return; mouse[key] = true; } else if (!mouse[key] && !(pointer === 'mouse' && spec.owner(x, y) === seat)) return;
        if (type === 'up') delete mouse[key];
      }
      real.onPointer(type, x, y, pointer, seat * 1000 + (finger || 0));
    } else if (kind === 'press') {
      let action = String(args[0]);
      if (spec.live) {
        const base = action.replace('2', '');
        if (spec.arrows) { if (seat) real.onKey(PRESS[base] || ''); else real.onPress(base); return; }
        action = seat ? `${base}2` : base;
      }
      real.onPress(action);
    } else if (kind === 'key') {
      let key = String(args[0]);
      if (spec.live) {
        if (spec.arrows) { if (!ARROW[key]) return; key = seat ? ARROW[key] : key; } else if (seat) return;
      }
      real.onKey(key);
    }
  }

  function input(kind, args) {
    if (net.seat < 0) return false;
    if (net.host) play(net.seat, kind, args);
    else net.send({ a: 'input', kind, args });
    return true;
  }

  let movedAt = 0;
  function takeOver() {
    window.onPointer = (type, x, y, pointer, finger) => {
      if (type === 'move') { const now = Date.now(); if (now - movedAt < 30) return; movedAt = now; }
      input('pointer', [type, x, y, pointer, finger]);
    };
    window.onPress = (action) => { input('press', [action]); };
    window.onKey = (key) => input('key', [key]);
    // One player cannot pause, take back the other's move or ask for the answer.
    for (const name of ['pauseGame', 'takeBack', 'undo', 'undoMove', 'showHint', 'hint', 'useHint']) {
      if (typeof window[name] === 'function') window[name] = () => {};
    }
    const hidden = $('pause-btn');
    if (hidden) hidden.hidden = true;
    window.addEventListener('keydown', (e) => { if (['r', 'R', 'p', 'P', 'Escape'].includes(e.key)) e.stopImmediatePropagation(); }, true);
    $('result-back').addEventListener('click', (e) => { e.stopImmediatePropagation(); window.RetroRoom.leave(); }, true);
    $('result-back').textContent = 'Back to room';
    document.addEventListener('click', (e) => {
      if (!e.target.closest('#retry-btn')) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      if (net.host) rematch(); else net.send({ a: 'again' });
    }, true);
  }

  function publish(force) {
    const now = Date.now();
    if (!force && now - sentAt < (spec.live ? 50 : 80)) return;
    const board = pack(S);
    if (!force && board === last) return;
    sentAt = now;
    last = board;
    net.send({ k: 'board', s: board });
    status();
  }
  function fresh() {
    result = null;
    (spec.begin || startExtra)();
  }
  function rematch() {
    if (game.state !== 'result') return;
    fresh();
    net.send({ k: 'again' });
    publish(true);
  }

  window.RetroRoom.register({
    start(connection) {
      net = connection;
      names = net.room.seats.map((p) => p.name);
      if (net.host && net.room.seats[1] && net.room.seats[1].bot) { solo(); return; }
      takeOver();
      fresh();
      if (net.host) {
        window.updateGame = (dt) => {
          if (spec.pads) for (const name of PADS) keys[`${name}2`] = !!theirPads[name];
          real.updateGame(dt);
          if (game.state === 'playing') publish();
        };
        window.endLevel = (r) => {
          result = r;
          publish(true);
          net.send({ k: 'end', r });
          status();
          window.RetroRoom.over(headline(r));
          real.endLevel(r);
        };
        publish(true);
        return;
      }
      // The guest only draws; its held buttons are sent to the host.
      window.updateGame = () => {
        if (spec.pads && net.seat === 1) {
          const down = Object.fromEntries(PADS.map((n) => [n, !!(keys[n] || keys[`${n}2`])]));
          const text = JSON.stringify(down);
          if (text !== sentPads) { sentPads = text; net.send({ a: 'pads', down }); }
        }
      };
      window.endLevel = () => {};
      const ask = () => { if (!synced) { net.send({ a: 'sync' }); setTimeout(ask, 1500); } };
      ask();
    },
    hostReceive(seat, msg) {
      if (!msg) return;
      if (msg.a === 'sync') { last = ''; publish(true); if (result) net.send({ k: 'end', r: result }); return; }
      if (seat !== 1) return;
      if (msg.a === 'again') rematch();
      else if (msg.a === 'pads' && msg.down) for (const name of PADS) theirPads[name] = !!msg.down[name];
      else if (msg.a === 'input' && Array.isArray(msg.args)) play(1, msg.kind, msg.args);
    },
    receive(msg) {
      if (msg.k === 'board') { S = unpack(msg.s); synced = true; status(); }
      else if (msg.k === 'again') fresh();
      else if (msg.k === 'end') { result = msg.r; status(); real.endLevel(msg.r); }
    },
    away(seat) { if (seat === 1) for (const name of PADS) theirPads[name] = false; },
    back() { last = ''; publish(true); },
  });
})();
