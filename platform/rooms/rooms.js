/* Game rooms with chat. Devices connect directly to the room's creator (WebRTC
   through PeerJS); there is no RetroVerse server, so a room is live only while
   its creator has it open. Games run in a frame and talk to this page. */
/* global RetroRelay */
(function () {
  'use strict';
  /* global Peer, qrcode */
  const Store = window.RetroStore;
  const GAMES = {
    'tic-tac-toe': { title: 'Tic Tac Toe', icon: '❌', url: 'games/01-tic-tac-toe/index.html', min: 2, max: 2 },
    'four-in-a-row': { title: 'Connect Four', icon: '🔴', url: 'games/11-four-in-a-row/index.html', min: 2, max: 2 },
    'royal-courtyard': { title: 'Chess', icon: '♟️', url: 'games/49-royal-courtyard/index.html', min: 2, max: 2 },
    'courtyard-ludo': { title: 'Ludo', icon: '🎲', url: 'games/100-courtyard-ludo/index.html', min: 2, max: 4 },
  };
  for (const g of window.PARTY_GAMES || []) {
    GAMES[g.id] = { title: g.title, icon: g.icon, min: g.min, max: g.max, url: g.url || `platform/party/play.html?g=${g.id}` };
  }
  // Two-player games shared live between the host's and the guest's phones.
  const SHARED = { mancala: '🫘', 'teahouse-checkers': '⛀', 'clubhouse-pool': '🎱', 'village-football': '⚽', 'pebble-flip': '⚫', 'five-stones': '⚪',
    'ink-boxes': '✏️', 'mill-masters': '🔘', 'sunset-backgammon': '🎲', 'carrom-club': '🎯', 'lucky-pips': '🎲', 'glow-trails': '🏍️',
    'frost-puck': '🏒', 'tavern-darts': '🎯', 'shuttle-court': '🏸' };
  for (const g of window.RETRO_GAMES || []) {
    if (SHARED[g.id]) GAMES[g.id] = { title: g.title, icon: SHARED[g.id], url: `games/${g.dir}/index.html`, min: 2, max: 2 };
  }
  // Every other game on the shared shell: same level for all, best result wins.
  const CHALLENGES = Object.fromEntries((window.RETRO_GAMES || []).filter((g) => g.challenge).map((g) => [g.id, g]));
  const known = (id) => !!(GAMES[id] || CHALLENGES[id]);
  const infoOf = (g) => (g.kind === 'challenge'
    ? { title: CHALLENGES[g.id].title, icon: '🏁', url: `games/${CHALLENGES[g.id].dir}/index.html?embedded=1&challenge=1`, min: 2, max: MAX_MEMBERS }
    : Object.assign({}, GAMES[g.id], { url: `${GAMES[g.id].url}${GAMES[g.id].url.includes('?') ? '&' : '?'}embedded=1` }));
  const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const PREFIX = 'retroverse-';
  const SAVED = 'retroverse:rooms';
  const MAX_MEMBERS = 12;
  const app = document.getElementById('app');
  const siteRoot = new URL('./', location.href).href.split('?')[0];
  const params = new URLSearchParams(location.search);

  const el = (tag, props, ...kids) => {
    const node = Object.assign(document.createElement(tag), props || {});
    node.append(...kids.filter((k) => k !== null && k !== undefined && k !== false));
    return node;
  };
  /* Replaces a box's contents, skipping the "false" left by conditions. */
  const fill = (box, ...kids) => box.replaceChildren(...kids.filter((k) => k !== null && k !== undefined && k !== false && k !== ''));
  const button = (text, onclick, extra) => el('button', Object.assign({ type: 'button', textContent: text, onclick }, extra));
  const clean = (s, max) => String(s || '').replace(/\p{Cc}/gu, '').trim().slice(0, max);
  const randomText = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (v) => ALPHABET[v % 32]).join('');
  const normalCode = (s) => {
    const t = String(s || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/^RV/, '');
    return t.length === 5 ? 'RV-' + t : '';
  };
  const safeAvatar = (a) => (Store.AVATARS.includes(a) ? a : Store.AVATARS[0]);

  /* ---------- Rooms remembered on this device ---------- */
  function savedRooms() {
    try { const list = JSON.parse(localStorage.getItem(SAVED)); return Array.isArray(list) ? list : []; } catch (e) { return []; }
  }
  function remember(entry) {
    const list = savedRooms();
    const old = list.find((r) => r.code === entry.code) || {};
    const next = [Object.assign(old, entry, { last: Date.now() }), ...list.filter((r) => r.code !== entry.code)].slice(0, 20);
    try { localStorage.setItem(SAVED, JSON.stringify(next)); } catch (e) { /* storage blocked */ }
  }
  function forget(code) {
    try { localStorage.setItem(SAVED, JSON.stringify(savedRooms().filter((r) => r.code !== code))); } catch (e) { /* ignore */ }
  }

  const profile = Store.load();
  let myName = clean(profile.name, 16) || 'Player';
  const myAvatar = safeAvatar(profile.avatar);

  let relay = null, peer = null, isHost = false, myId = '', code = '', password = '', closed = false;
  let room = null; // what everyone sees: {code,name,locked,members,chat,favs,game}

  const goHome = () => { closed = true; if (relay) relay.close(); if (peer) peer.destroy(); location.href = siteRoot + 'index.html#/multiplayer'; };
  const me = () => room && room.members.find((m) => m.id === myId);

  function message(title, text, ...actions) {
    app.className = 'page';
    fill(app, el('h1', { textContent: title }), text && el('p', { textContent: text }), ...actions,
      button('Back', goHome));
  }
  function openPeer(id) {
    return new Promise((resolve, reject) => {
      const p = new Peer(id, Object.assign({ debug: 0 }, window.RETRO_PEER));
      const timer = setTimeout(() => { p.destroy(); reject(new Error('timeout')); }, 15000);
      p.on('open', () => { clearTimeout(timer); resolve(p); });
      p.on('error', (e) => { clearTimeout(timer); reject(e); });
    });
  }

  /* ========================  HOST  ======================== */
  const keys = new Map(); // member id -> secret key (never sent to anyone)
  const conns = new Map(); // member id -> connection
  const seen = new Map();
  const talk = new Map(); // member id -> recent message times

  const send = (conn, msg) => { if (conn && conn.open) conn.send(msg); };
  const broadcast = (msg) => { for (const c of conns.values()) send(c, msg); };

  function persist() {
    remember({ code, name: room.name, host: true, password, favs: room.favs, chat: room.chat,
      members: room.members.filter((m) => m.id !== myId).map((m) => ({ id: m.id, name: m.name, avatar: m.avatar, key: keys.get(m.id) })) });
  }
  function sync() {
    broadcast({ t: 'room', room });
    persist();
    update();
  }
  function say(text, from) {
    room.chat.push(from ? { from: from.id, name: from.name, avatar: from.avatar, text } : { text });
    room.chat = room.chat.slice(-100);
  }

  function createForm() {
    const name = el('input', { maxLength: 24, value: `${myName}'s room` });
    const pass = el('input', { maxLength: 20, autocomplete: 'off', placeholder: 'No password' });
    app.className = 'page';
    fill(app, el('h1', { textContent: 'Create a room' }),
      el('label', {}, 'Room name', name), el('label', {}, 'Password (optional)', pass),
      button('Create room', () => {
        // Arrived from a game's card: open the room with that game ready to pick.
        const wanted = GAMES[params.get('game')];
        if (wanted) Object.assign(view, { tab: 'games', q: wanted.title });
        openRoom({ code: 'RV-' + randomText(5), name: clean(name.value, 24) || 'My room', password: pass.value.trim() });
      }, { className: 'primary' }),
      button('Cancel', goHome));
  }

  async function openRoom(saved) {
    isHost = true;
    code = saved.code;
    password = saved.password || '';
    message('Opening your room…', '');
    try {
      peer = await openPeer(PREFIX + code);
    } catch (e) {
      if (e.type === 'unavailable-id' || !RetroRelay.available()) {
        return message('Could not open the room', e.type === 'unavailable-id' ? 'It may already be open in another tab. Close it and try again in a minute.' : 'Check your internet and try again.',
          button('Try again', () => openRoom(saved), { className: 'primary' }));
      }
      // Only the relay for now; keepOpen() keeps trying for a direct connection too.
      peer = { destroyed: true, disconnected: true, on() {}, destroy() {} };
    }
    myId = 'host';
    room = { code, name: saved.name, locked: false, members: [{ id: 'host', name: myName, avatar: myAvatar, online: true, host: true }],
      chat: saved.chat || [], favs: (saved.favs || []).filter(known), game: null };
    for (const m of saved.members || []) {
      keys.set(m.id, m.key);
      room.members.push({ id: m.id, name: m.name, avatar: m.avatar, online: false });
    }
    history.replaceState(null, '', `?open=${code}`);
    peer.on('connection', accept);
    keepOpen(saved);
    if (RetroRelay.available()) RetroRelay.host(code, accept).then((r) => { relay = r; });
    setInterval(watch, 2000);
    persist();
    update();
  }

  /* Phones pause a page when you switch to another app (to send the link, for
     example), and the room stops being reachable. Register it again on return. */
  function keepOpen(saved) {
    let hiddenAt = 0, busy = false;
    const again = async () => {
      if (closed || busy || !isHost) return;
      if (!peer.destroyed) { if (peer.disconnected) peer.reconnect(); return; }
      busy = true;
      try {
        peer = await openPeer(PREFIX + code);
        peer.on('connection', accept);
        listen();
      } catch (e) { /* the server may still hold the old name: try again shortly */ }
      busy = false;
    };
    const listen = () => {
      peer.on('disconnected', () => setTimeout(again, 500));
      peer.on('error', () => setTimeout(again, 2000));
    };
    listen();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { hiddenAt = Date.now(); return; }
      // The link to the server can be dead without saying so, so make a new one.
      if (!peer.destroyed && hiddenAt && Date.now() - hiddenAt > 2000) peer.disconnect();
      again();
    });
    window.addEventListener('online', again);
    setInterval(again, 4000);
  }

  function accept(conn) {
    let id = '';
    conn.on('data', (msg) => {
      if (!msg || typeof msg !== 'object') return;
      if (!id) {
        if (msg.t !== 'join') return;
        const key = clean(msg.key, 24);
        const refuse = (reason) => { send(conn, { t: 'refused', reason }); setTimeout(() => conn.close(), 500); };
        let member = room.members.find((m) => key && keys.get(m.id) === key);
        if (!member) {
          if (password && msg.password !== password) return refuse('password');
          if (room.locked) return refuse('The host has locked this room.');
          if (room.members.length >= MAX_MEMBERS) return refuse('This room is full.');
          member = { id: randomText(8), avatar: safeAvatar(msg.avatar) };
          keys.set(member.id, key);
          room.members.push(member);
          member.name = clean(msg.name, 16) || 'Player';
          say(`${member.name} joined the room`);
        }
        id = member.id;
        Object.assign(member, { name: clean(msg.name, 16) || 'Player', avatar: safeAvatar(msg.avatar), online: true });
        const old = conns.get(id);
        conns.set(id, conn);
        if (old && old !== conn) old.close();
        seen.set(id, Date.now());
        send(conn, { t: 'welcome', id });
        sync();
        return;
      }
      if (conns.get(id) !== conn) return;
      seen.set(id, Date.now());
      const member = room.members.find((m) => m.id === id);
      if (!member) return;
      if (!member.online) { member.online = true; sync(); playerBack(id); }
      if (msg.t === 'leave') remove(id, `${member.name} left the room`);
      else if (msg.t === 'game') fromPlayer(id, msg.data);
      else if (msg.t !== 'pong') action(member, msg);
    });
    conn.on('close', () => { if (id && conns.get(id) === conn) lost(id); });
  }

  /* Things any member may do. The member is known from the connection, never from the message. */
  function action(member, msg) {
    const g = room.game;
    if (msg.t === 'chat') {
      const text = clean(msg.text, 300);
      const times = (talk.get(member.id) || []).filter((t) => Date.now() - t < 4000);
      if (!text || times.length >= 6) return;
      talk.set(member.id, [...times, Date.now()]);
      say(text, member);
    } else if (msg.t === 'ready' && g && g.status === 'ready') {
      g.ready = g.ready.filter((i) => i !== member.id);
      if (msg.ready) g.ready.push(member.id);
    } else if (msg.t === 'want' && known(msg.game)) {
      say(`${member.name} wants to play ${(GAMES[msg.game] || CHALLENGES[msg.game]).title}`);
    } else if (msg.t === 'result' && g && g.status === 'playing' && g.kind === 'challenge' && msg.round === g.round) {
      // Only a player in this round, and only their first result.
      const number = (v, max) => (Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : 0);
      if (!g.players.some((p) => p.id === member.id) || g.results[member.id]) return;
      g.results[member.id] = { stars: number(msg.stars, 3), score: number(msg.score, 1e9), time: number(msg.time, 1e6) };
      say(`${member.name} finished: ${'★'.repeat(g.results[member.id].stars) || 'no stars'} · ${g.results[member.id].score} points`);
      if (g.players.every((p) => g.results[p.id])) {
        const best = ranking(g)[0];
        say(`🏆 ${best.name} wins the ${CHALLENGES[g.id].title} challenge!`);
      }
    } else if (msg.t === 'fav' && known(msg.game)) {
      room.favs = room.favs.includes(msg.game) ? room.favs.filter((i) => i !== msg.game) : [...room.favs, msg.game];
    } else return;
    sync();
  }
  const act = (msg) => { if (isHost) action(me(), msg); else send(link, msg); };

  function lost(id) {
    const member = room.members.find((m) => m.id === id);
    if (!member || !member.online) return;
    member.online = false;
    if (room.game && room.game.status === 'ready') room.game.ready = room.game.ready.filter((i) => i !== id);
    sync();
    const seat = seatOf(id);
    if (seat >= 0) toFrame({ t: 'away', seat });
  }
  function remove(id, note) {
    const conn = conns.get(id);
    conns.delete(id);
    keys.delete(id);
    const seat = seatOf(id);
    room.members = room.members.filter((m) => m.id !== id);
    if (room.game && room.game.status === 'ready') room.game.ready = room.game.ready.filter((i) => i !== id);
    say(note);
    if (conn) setTimeout(() => conn.close(), 300);
    if (seat >= 0) toFrame({ t: 'away', seat });
    sync();
  }
  function watch() {
    broadcast({ t: 'ping' });
    for (const id of conns.keys()) if (Date.now() - seen.get(id) > 12000) lost(id);
  }

  /* ---------- Choosing and running a game ---------- */
  const seatOf = (id) => (room.game && room.game.status === 'playing' ? room.game.players.findIndex((p) => p.id === id) : -1);
  /* Best first: more stars, then more points, then faster. */
  const ranking = (g) => g.players.filter((p) => g.results[p.id]).map((p) => Object.assign({ name: p.name }, g.results[p.id]))
    .sort((a, b) => b.stars - a.stars || b.score - a.score || a.time - b.time);
  const scoreLine = (g) => (g.players.every((p) => g.results[p.id]) ? `🏆 ${ranking(g)[0].name} wins!  ·  ` : '') + [...ranking(g).map((r, i) => (r.time === 9999 ? `${i + 1}. ${r.name} ${'★'.repeat(r.stars)}` : `${i + 1}. ${r.name} ${'★'.repeat(r.stars) || '☆'} ${r.score} (${r.time}s)`)),
    ...g.players.filter((p) => !g.results[p.id]).map((p) => `${p.name}: playing…`)].join('  ·  ');
  function propose(gameId, kind) {
    room.game = { id: gameId, kind, level: 1, status: 'ready', ready: ['host'], bots: null, results: {} };
    say(`Let's play ${infoOf(room.game).title}! Tap "Yes, I'm ready".`);
    sync();
  }
  /* Computer players fill the empty places. Unless the host chooses a number,
     there are just enough of them for the game to start. */
  const readyPeople = (g) => room.members.filter((m) => m.online && g.ready.includes(m.id));
  function botRange(g) {
    const info = infoOf(g), people = Math.min(readyPeople(g).length, info.max);
    if (g.kind === 'challenge') return { least: 0, most: 1, now: g.bots === null ? Number(people < 2) : Math.min(1, g.bots) };
    const least = Math.max(0, info.min - people), most = Math.max(least, info.max - people);
    return { least, most, now: g.bots === null ? least : Math.max(least, Math.min(most, g.bots)) };
  }
  function startGame() {
    const g = room.game, info = infoOf(g);
    const ready = readyPeople(g).slice(0, info.max);
    if (!ready.length) return;
    const bots = botRange(g).now;
    g.status = 'playing';
    g.round = randomText(6);
    g.seed = crypto.getRandomValues(new Uint32Array(1))[0];
    g.results = {};
    g.players = ready.map((m) => ({ id: m.id, name: m.name }));
    for (let i = 1; i <= bots; i++) g.players.push({ id: `bot${i}`, name: bots > 1 ? `🤖 Computer ${i}` : '🤖 Computer', bot: true });
    // In a challenge the computer sets a score to beat, decided before anyone plays.
    if (g.kind === 'challenge' && bots) g.results.bot1 = { stars: 1 + (g.seed % 2), score: 0, time: 9999 };
    say(`${info.title} started: ${g.players.map((m) => m.name).join(', ')}`);
    sync();
  }
  function endGame() {
    room.game = null;
    say('The game was closed');
    sync();
  }
  function fromPlayer(id, data) {
    if (!room.game || room.game.status !== 'playing' || !data || typeof data !== 'object') return;
    const seat = seatOf(id);
    // Watchers may only ask for the board.
    if (data.a === 'sync') toFrame({ t: 'receive-host', seat, data });
    else if (seat >= 0) toFrame({ t: 'receive-host', seat, data });
  }
  function playerBack(id) {
    const seat = seatOf(id);
    if (seat >= 0) toFrame({ t: 'back', seat });
  }

  /* ========================  GUEST  ======================== */
  let attempt = 0, link = null, lastSeen = 0, tries = 0, offline = false;

  const myKey = () => {
    const saved = savedRooms().find((r) => r.code === code && !r.host);
    if (saved && saved.key) return saved.key;
    const key = randomText(16);
    remember({ code, key, host: false, name: code });
    return key;
  };

  function askName() {
    const name = el('input', { maxLength: 16, placeholder: 'Nickname', autocomplete: 'nickname' });
    app.className = 'page';
    fill(app, el('h1', { textContent: 'Join the room' }), el('label', {}, 'Your nickname', name),
      button('Continue as Guest', () => {
        myName = clean(name.value, 16) || 'Player';
        Store.update((d) => { d.name = myName; d.guest = true; });
        connect();
      }, { className: 'primary' }), button('Cancel', goHome));
  }
  function askPassword(wrong) {
    const pass = el('input', { maxLength: 20, autocomplete: 'off' });
    app.className = 'page';
    fill(app, el('h1', { textContent: 'This room has a password' }), wrong && el('p', { className: 'error', textContent: 'Wrong password.' }),
      el('label', {}, 'Password', pass), button('Join room', () => { password = pass.value.trim(); connect(); }, { className: 'primary' }), button('Cancel', goHome));
  }

  let nextTry = 0;
  const MAX_TRIES = 40;
  const waiting = () => message(`Joining room ${code}…`, tries
    ? 'Waiting for the room. Ask the person who created it to keep RetroVerse open on their screen.'
    : 'Connecting…', button('Cancel', goHome));
  async function connect() {
    clearTimeout(nextTry);
    nextTry = 0;
    if (closed) return;
    if (!room) waiting();
    const saved = savedRooms().find((r) => r.code === code);
    password = password || (saved && saved.password) || '';
    const key = myKey();
    const mine = ++attempt;
    let spare = false, slow = 0, later = 0;
    const tried = [];
    const stop = () => { clearTimeout(slow); clearTimeout(later); };
    const use = (conn) => {
      tried.push(conn);
      conn.on('open', () => {
        // The first route to open carries the room; the other is dropped.
        if (mine !== attempt || link) return conn.close();
        link = conn;
        lastSeen = Date.now();
        stop();
        for (const other of tried) if (other !== conn) other.close();
        send(conn, { t: 'join', key, name: myName, avatar: myAvatar, password });
      });
      conn.on('data', (msg) => { if (conn === link) fromHost(msg); });
      conn.on('close', () => { if (conn === link) retry(); });
    };
    const other = () => {
      if (spare || link || mine !== attempt || !RetroRelay.available()) return;
      spare = true;
      for (const url of RetroRelay.urls()) use(RetroRelay.guest(code, url));
    };
    // Nothing answered: start again.
    slow = setTimeout(() => { if (mine === attempt && !link) { tried.forEach((c) => c.close()); retry(true); } }, 14000);
    later = setTimeout(other, window.RETRO_RELAY_WAIT || 3500);
    try {
      if (window.RETRO_NO_DIRECT || !window.RTCPeerConnection) throw new Error('no direct connection');
      if (!peer || peer.destroyed || peer.disconnected) {
        if (peer) peer.destroy();
        peer = await openPeer(undefined);
        peer.on('error', (e) => { if (e.type === 'peer-unavailable') other(); });
        peer.on('disconnected', () => { if (!peer.destroyed) peer.reconnect(); });
      }
      if (mine === attempt && !link) use(peer.connect(PREFIX + code, { reliable: true }));
    } catch (e) { other(); }
  }
  function retry(force) {
    if (closed || (!link && !force)) return;
    const old = link;
    link = null;
    attempt++;
    if (old) old.close();
    tries++;
    if (!room && tries >= MAX_TRIES) {
      return message('Could not join', 'The room did not answer. Check the code, and ask its creator to keep it open. If it is open, try Wi-Fi on both phones: some mobile networks block the connection.',
        button('Try again', () => { tries = 0; connect(); }, { className: 'primary' }), button('Cancel', goHome));
    }
    if (room) { offline = true; update(); } else waiting();
    clearTimeout(nextTry);
    nextTry = setTimeout(connect, room ? Math.min(1500 + tries * 500, 8000) : 1500);
  }
  // Coming back to the screen: try straight away.
  document.addEventListener('visibilitychange', () => { if (!document.hidden && nextTry && !isHost) connect(); });
  function fromHost(msg) {
    if (!msg || typeof msg !== 'object') return;
    lastSeen = Date.now();
    if (msg.t === 'ping') send(link, { t: 'pong' });
    else if (msg.t === 'welcome') { myId = msg.id; tries = 0; offline = false; }
    else if (msg.t === 'refused') {
      if (msg.reason === 'password') { const wrong = !!password; link = null; password = ''; remember({ code, password: '' }); return askPassword(wrong); }
      closed = true;
      message('Cannot join', clean(msg.reason, 80));
    } else if (msg.t === 'room') {
      room = msg.room;
      offline = false;
      remember({ code, name: room.name, host: false, password, favs: room.favs });
      update();
    } else if (msg.t === 'game') toFrame({ t: 'receive', data: msg.data });
    else if (msg.t === 'removed') { closed = true; forget(code); message('Removed', 'The host removed you from the room.'); }
    else if (msg.t === 'closed') { closed = true; message('Room closed', 'The host closed the room.'); }
  }

  /* ========================  GAME FRAME  ======================== */
  let frame = null, frameRound = '', frameReady = false, statusText = '';

  const toFrame = (msg) => { if (frame && frameReady) frame.contentWindow.postMessage(Object.assign({ rv: 1 }, msg), location.origin); };

  window.addEventListener('message', (e) => {
    if (!frame || e.source !== frame.contentWindow || e.origin !== location.origin || !e.data || e.data.rv !== 1) return;
    const msg = e.data;
    if (msg.t === 'loaded') {
      frameReady = true;
      const g = room.game;
      toFrame({ t: 'start', host: isHost, seat: seatOf(myId), bots: g.bots, challenge: { level: g.level, seed: g.seed }, room: { code, seats: g.players.map((p) => ({ name: p.name, bot: !!p.bot })) } });
    } else if (msg.t === 'result' && room.game && msg.result) {
      const r = msg.result;
      act({ t: 'result', round: room.game.round, stars: r.stars, score: r.score, time: r.time });
      if (isHost) sync();
    } else if (msg.t === 'status') {
      statusText = clean(msg.text, 60);
      parts.status.textContent = statusText;
    } else if (msg.t === 'send') {
      if (!isHost) send(link, { t: 'game', data: msg.data });
      else if (Number.isInteger(msg.to)) {
        // Something only one player may see, such as their cards.
        const player = room.game && room.game.players[msg.to];
        if (!player) return;
        if (player.id === myId) toFrame({ t: 'receive', data: msg.data });
        else if (conns.has(player.id)) send(conns.get(player.id), { t: 'game', data: msg.data });
      } else broadcast({ t: 'game', data: msg.data });
    } else if (msg.t === 'back') {
      if (isHost) endGame(); else { view.tab = 'chat'; view.minimised = true; update(); }
    }
  });

  /* ========================  SCREEN  ======================== */
  const view = { q: '', tab: 'chat', invite: false, read: 0, chatOpen: false, minimised: false };
  let parts = null;

  function build() {
    app.className = 'room';
    const log = el('div', { className: 'log' });
    log.setAttribute('role', 'log');
    const input = el('input', { maxLength: 300, placeholder: 'Type a message', autocomplete: 'off', ariaLabel: 'Message' });
    const form = el('form', { className: 'say', onsubmit: (e) => { e.preventDefault(); if (clean(input.value, 300)) { view.follow = true; act({ t: 'chat', text: input.value }); pinChat(); } input.value = ''; } },
      input, el('button', { type: 'submit', className: 'primary', textContent: 'Send' }));
    parts = { head: el('header'), banner: el('div', { className: 'banner', role: 'status' }), offer: el('div', { className: 'offer' }), tabs: el('nav'), panel: el('div', { className: 'panel' }),
      log, form, stage: el('div', { className: 'stage', hidden: true }), bar: el('div', { className: 'bar' }), status: el('div', { className: 'status', role: 'status' }) };
    parts.chat = el('div', { className: 'chat' }, log, form);
    // The chat stays on the newest message, unless the reader has scrolled up.
    view.follow = true;
    log.addEventListener('scroll', () => { if (log.clientHeight) view.follow = log.scrollHeight - log.scrollTop - log.clientHeight < 40; });
    // The keyboard, a game or a tab change resizes the chat without any scrolling.
    if (window.ResizeObserver) new ResizeObserver(() => pinChat()).observe(log);
    fill(app, parts.head, parts.banner, parts.offer, parts.tabs, parts.panel, parts.chat, parts.stage);
    parts.stage.append(parts.status, parts.bar);
  }

  /* The chat box is never rebuilt, so half-typed messages and the keyboard stay. */
  function update() {
    if (!room) return;
    if (!parts || !parts.head.isConnected) build();
    const g = room.game;
    const playing = g && g.status === 'playing';
    if (!playing) { view.minimised = false; view.chatOpen = false; closeFrame(); }

    parts.head.replaceChildren(button('‹', leaveScreen, { className: 'icon', ariaLabel: 'My rooms' }),
      el('div', {}, el('h1', { textContent: room.name }), el('small', { textContent: `${room.code} · ${room.members.filter((m) => m.online).length} online` })),
      button('Invite', () => { view.invite = !view.invite; view.tab = 'members'; update(); }));
    parts.banner.textContent = offline ? 'The room creator is away. Reconnecting…' : '';
    parts.banner.hidden = !offline;
    drawOffer(g);

    const unread = view.tab === 'chat' ? 0 : room.chat.length - view.read;
    parts.tabs.replaceChildren(...[['chat', `Chat${unread > 0 ? ` (${unread})` : ''}`], ['games', 'Games'], ['favs', '♥ Room'], ['members', `Members (${room.members.length})`]]
      .map(([id, text]) => button(text, () => { view.tab = id; update(); }, { className: view.tab === id ? 'on' : '' })));

    parts.panel.hidden = view.tab === 'chat';
    // During a game the chat shows only when opened, so unread messages get counted.
    parts.chat.hidden = playing && !view.minimised ? !view.chatOpen : view.tab !== 'chat';
    if (view.tab === 'games' || view.tab === 'favs') drawGames(view.tab === 'favs');
    else if (view.tab === 'members') drawMembers();
    drawChat();
    if (playing && (g.kind !== 'challenge' || seatOf(myId) >= 0)) drawStage(g);
    else if (playing) parts.stage.hidden = true;
  }

  function drawOffer(g) {
    const watching = g && g.kind === 'challenge' && g.status === 'playing' && seatOf(myId) < 0;
    parts.offer.hidden = !g || (g.status === 'playing' && !view.minimised && !watching);
    if (!g) return fill(parts.offer);
    const info = infoOf(g);
    if (g.status === 'playing') {
      return fill(parts.offer, el('b', { textContent: `${info.icon} ${info.title} is being played` }),
        g.kind === 'challenge' && el('small', { textContent: `Level ${g.level}  ·  ${scoreLine(g)}` }),
        !watching && button(seatOf(myId) >= 0 ? 'Return to game' : 'Watch', () => { view.minimised = false; view.tab = 'chat'; update(); }, { className: 'primary' }),
        watching && isHost && button('End game', endGame));
    }
    const names = room.members.filter((m) => g.ready.includes(m.id)).map((m) => m.name);
    const mine = g.ready.includes(myId);
    const enough = readyPeople(g).length >= 1;
    const range = botRange(g);
    const levels = g.kind === 'challenge' && el('label', { className: 'check' }, 'Level ', el('select', { ariaLabel: 'Level', disabled: !isHost, onchange: (e) => { g.level = Number(e.target.value); sync(); } },
      ...Array.from({ length: CHALLENGES[g.id].levels }, (_, i) => el('option', { value: i + 1, textContent: i + 1, selected: g.level === i + 1 }))));
    fill(parts.offer, el('b', { textContent: g.kind === 'challenge' ? `🏁 ${info.title} challenge?` : `${info.icon} Play ${info.title}?` }),
      g.kind === 'challenge' && el('small', { textContent: 'Everyone plays the same level on their own phone. Best result wins.' }), levels,
      el('small', { textContent: `Ready (${Math.min(names.length, info.max)}/${info.max}): ${names.join(', ') || 'nobody yet'}` }),
      isHost && range.most > range.least && el('label', { className: 'check' }, '🤖 Computer players ', el('select', { ariaLabel: 'Computer players', onchange: (e) => { g.bots = Number(e.target.value); sync(); } },
        ...Array.from({ length: range.most - range.least + 1 }, (_, i) => el('option', { value: range.least + i, textContent: range.least + i, selected: range.now === range.least + i })))),
      range.now > 0 && el('small', { textContent: g.kind === 'challenge' ? '🤖 The computer sets a score to beat.' : `🤖 ${range.now} computer ${range.now > 1 ? 'players fill' : 'player fills'} the empty ${range.now > 1 ? 'places' : 'place'}.` }),
      el('div', { className: 'buttons' },
        isHost ? button('Start game', startGame, { className: 'primary', disabled: !enough }) : button(mine ? 'Not ready' : "Yes, I'm ready", () => act({ t: 'ready', ready: !mine }), { className: 'primary' }),
        isHost && button('Cancel', () => { room.game = null; sync(); })));
  }

  /* The search box is kept between updates so typing is not interrupted. */
  function drawGames(favouritesOnly) {
    if (!parts.find) {
      parts.find = el('input', { type: 'search', value: view.q, placeholder: 'Search games', ariaLabel: 'Search games', oninput: (e) => { view.q = e.target.value; drawGames(view.tab === 'favs'); } });
      parts.list = el('div', { className: 'list' });
    }
    if (parts.panel.firstChild !== parts.find) fill(parts.panel, parts.find, parts.list);
    const q = view.q.trim().toLowerCase();
    const pick = (id, title) => (!favouritesOnly || room.favs.includes(id)) && title.toLowerCase().includes(q);
    const entry = (id, info, kind, icon, note) => {
      const fav = room.favs.includes(id);
      const playText = kind === 'challenge' ? 'Challenge' : 'Play';
      return el('div', { className: 'item' }, el('span', { className: 'big', textContent: icon }),
        el('span', { className: 'grow' }, el('b', { textContent: info.title }), el('small', { textContent: note })),
        button(fav ? '♥' : '♡', () => act({ t: 'fav', game: id }), { className: 'icon', ariaLabel: `Room favourite ${info.title}`, ariaPressed: String(fav) }),
        isHost ? button(playText, () => { view.tab = 'chat'; propose(id, kind); }, { className: 'primary', disabled: !!room.game })
          : button('I want to play', () => { view.tab = 'chat'; act({ t: 'want', game: id }); update(); }));
    };
    const together = Object.keys(GAMES).filter((id) => pick(id, GAMES[id].title)).map((id) => {
      const g = GAMES[id];
      return entry(id, g, 'together', g.icon, g.min === g.max ? `${g.min} players` : `${g.min}–${g.max} players`);
    });
    const challenges = Object.values(CHALLENGES).filter((g) => !GAMES[g.id] && pick(g.id, g.title))
      .map((g) => entry(g.id, g, 'challenge', '🏁', `${g.cats[0]} · ${g.levels} levels`));
    fill(parts.list, together.length && el('h2', { textContent: 'Play together' }), ...together,
      challenges.length && el('h2', { textContent: `Challenge (${challenges.length})` }), ...challenges,
      !together.length && !challenges.length && el('p', { textContent: favouritesOnly && !q ? 'No favourites yet. Tap ♡ on a game in the Games tab.' : 'No games match.' }));
  }

  function drawMembers() {
    const url = `${siteRoot}?room=${room.code}`;
    const list = room.members.map((m) => el('div', { className: 'item' }, el('span', { className: 'big', textContent: m.avatar }),
      el('span', { className: 'grow' }, el('b', { textContent: m.name + (m.host ? ' (host)' : '') + (m.id === myId ? ' — you' : '') }), el('small', { textContent: m.online ? '● Online' : 'Offline' })),
      isHost && !m.host && button('Remove', () => { send(conns.get(m.id), { t: 'removed' }); remove(m.id, `${m.name} was removed`); })));
    const share = [];
    if (view.invite || room.members.length < 2) {
      const canvas = qrCanvas(url);
      const text = `Join my RetroVerse room ${room.code}`;
      const copy = (value) => (e) => { const done = () => { e.target.textContent = 'Copied ✓'; }; if (navigator.clipboard) navigator.clipboard.writeText(value).then(done, () => window.prompt('Copy this:', value)); else window.prompt('Copy this:', value); };
      share.push(isHost && el('p', { className: 'status', textContent: 'After sending the link, come back here and keep this screen open while your friends join.' }),
        el('p', { className: 'code', textContent: room.code }), canvas, el('p', { className: 'link', textContent: url }),
        el('div', { className: 'buttons' }, button('Copy link', copy(url)), button('Copy code', copy(room.code)),
          el('a', { textContent: 'WhatsApp', target: '_blank', rel: 'noopener', href: `https://wa.me/?text=${encodeURIComponent(`${text}: ${url}`)}` }),
          navigator.share && button('Share…', () => navigator.share({ title: 'RetroVerse', text, url }).catch(() => {})),
          button('Save QR', () => el('a', { download: `retroverse-${room.code}.png`, href: canvas.toDataURL('image/png') }).click())));
    }
    fill(parts.panel, ...list, ...share,
      el('div', { className: 'buttons' },
        isHost && button(room.locked ? 'Unlock room' : 'Lock room', () => { room.locked = !room.locked; sync(); }),
        button(isHost ? 'Delete room' : 'Leave room', () => {
          if (!window.confirm(isHost ? 'Delete this room for good?' : 'Leave this room?')) return;
          closed = true;
          if (isHost) broadcast({ t: 'closed' }); else send(link, { t: 'leave' });
          forget(room.code);
          setTimeout(goHome, 300);
        })));
  }

  function pinChat() {
    if (view.follow) parts.log.scrollTop = parts.log.scrollHeight;
  }

  function drawChat() {
    parts.log.replaceChildren(...room.chat.map((c) => (c.from === undefined ? el('p', { className: 'note', textContent: c.text })
      : el('p', { className: c.from === myId ? 'mine' : 'msg' }, el('small', { textContent: `${c.avatar} ${c.name}` }), el('span', { textContent: c.text })))));
    if (!parts.chat.hidden) { view.read = room.chat.length; pinChat(); }
  }

  function drawStage(g) {
    if (frameRound !== g.round) {
      closeFrame();
      frameRound = g.round;
      frame = el('iframe', { src: infoOf(g).url, title: infoOf(g).title, allow: 'autoplay' });
      parts.stage.prepend(frame);
      view.read = room.chat.length; // count only messages that arrive during the game
    }
    parts.stage.hidden = view.minimised;
    app.classList.toggle('playing', !view.minimised);
    app.classList.toggle('chatting', view.chatOpen);
    const unread = room.chat.length - view.read;
    if (g.kind === 'challenge') parts.status.textContent = `Level ${g.level}  ·  ${scoreLine(g)}`;
    parts.bar.replaceChildren(button(view.chatOpen ? 'Hide chat' : `💬 Chat${unread > 0 ? ` (${unread})` : ''}`, () => { view.chatOpen = !view.chatOpen; view.tab = 'chat'; update(); }),
      button(isHost ? 'End game' : 'Back to room', () => { if (isHost) endGame(); else { view.minimised = true; view.chatOpen = false; update(); } }));
  }
  function closeFrame() {
    if (frame) frame.remove();
    frame = null;
    frameReady = false;
    frameRound = '';
    statusText = '';
    if (parts) parts.status.textContent = '';
    if (parts) { parts.stage.hidden = true; app.classList.remove('playing', 'chatting'); }
  }

  function leaveScreen() {
    if (isHost && room.members.some((m) => !m.host && m.online) && !window.confirm('Friends are in the room. It goes offline until you open it again. Leave?')) return;
    goHome();
  }

  function qrCanvas(text) {
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    const n = qr.getModuleCount(), cell = 8, quiet = 4;
    const canvas = el('canvas', { width: (n + quiet * 2) * cell, height: (n + quiet * 2) * cell, className: 'qr' });
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'QR code with the invitation link');
    const c = canvas.getContext('2d');
    c.fillStyle = '#fff';
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.fillStyle = '#000';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) c.fillRect((x + quiet) * cell, (y + quiet) * cell, cell, cell);
    return canvas;
  }

  /* ---------- Start ---------- */
  setInterval(() => { if (link && !closed && Date.now() - lastSeen > 12000) retry(); }, 3000);
  if (!window.RTCPeerConnection && !RetroRelay.available()) message('Not supported', 'This browser does not support online play.');
  else if (params.has('create')) createForm();
  else if (params.has('open') || params.has('room')) {
    code = normalCode(params.get('open') || params.get('room'));
    const saved = savedRooms().find((r) => r.code === code);
    if (!code) message('Wrong code', 'A room code looks like RV-7K92Q.');
    else if (saved && saved.host) openRoom(saved);
    else if (myName === 'Player' && !profile.guest) askName();
    else connect();
  } else goHome();
})();
