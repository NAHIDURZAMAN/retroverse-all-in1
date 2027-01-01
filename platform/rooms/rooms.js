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
  const MAX_MEMBERS = 20;
  const MAX_TABLES = 8;
  const AWAY_CLOSE_MS = window.RETRO_CLOSE_MS || 45000; // a table whose starter is gone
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
  /* Rebuilds a box only when what it shows has changed, so a tap is never lost
     to a button being replaced under the finger. */
  const refill = (box, state, make) => {
    const key = JSON.stringify(state);
    if (box.dataset.state === key) return;
    box.dataset.state = key;
    fill(box, ...make());
  };
  const button = (text, onclick, extra) => el('button', Object.assign({ type: 'button', textContent: text, onclick }, extra));
  const clean = (s, max) => String(s || '').replace(/\p{Cc}/gu, '').trim().slice(0, max);
  const randomText = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (v) => ALPHABET[v % 32]).join('');
  const normalCode = (s) => {
    const t = String(s || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/^RV/, '');
    return t.length === 5 ? 'RV-' + t : '';
  };
  const safeAvatar = (a) => Store.avatarId(a);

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

  const boot = randomText(8); // new on every page load, so a reload can be told from a dropped connection
  let relay = null, peer = null, isHost = false, myId = '', code = '', password = '', closed = false;
  let room = null; // what members see: {code,name,locked,members,chat,favs,tables}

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
  const boots = new Map(); // member id -> page load id
  const gone = new Map(); // member id -> when they dropped

  const send = (conn, msg) => { if (conn && conn.open) conn.send(msg); };
  const broadcast = (msg) => { for (const c of conns.values()) send(c, msg); };

  function persist() {
    remember({ code, name: room.name, host: true, password, favs: room.favs, chat: room.chat,
      members: room.members.filter((m) => m.id !== myId).map((m) => ({ id: m.id, name: m.name, avatar: m.avatar, key: keys.get(m.id) })) });
  }
  /* A table's chat is only sent to the people at that table. */
  const inTable = (t, id) => t.players.some((p) => p.id === id) || t.seated.includes(id) || t.watchers.includes(id);
  const viewFor = (id) => Object.assign({}, room, { tables: room.tables.map((t) => (inTable(t, id) ? t : Object.assign({}, t, { chat: [] }))) });
  function sync() {
    for (const [id, c] of conns) send(c, { t: 'room', room: viewFor(id) });
    persist();
    update();
  }
  function post(list, entry) {
    entry.n = ++room.seq;
    list.push(entry);
    if (list.length > 100) list.splice(0, list.length - 100);
  }
  function say(text, from, extra) {
    post(room.chat, Object.assign(from ? { from: from.id, name: from.name, avatar: from.avatar, text } : { text }, extra));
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
      chat: saved.chat || [], favs: (saved.favs || []).filter(known), tables: [], seq: 0 };
    for (const c of room.chat) c.n = ++room.seq;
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
        // A reload loses the game their phone was running.
        if (boots.has(id) && boots.get(id) !== msg.boot) for (const t of [...room.tables]) if (t.owner === id && t.status !== 'open') closeTable(t, `${title(t)} ended: ${member.name} reloaded the page`);
        boots.set(id, msg.boot);
        gone.delete(id);
        Object.assign(member, { name: clean(msg.name, 16) || 'Player', avatar: safeAvatar(msg.avatar), online: true });
        const old = conns.get(id);
        conns.set(id, conn);
        if (old && old !== conn) old.close();
        seen.set(id, Date.now());
        send(conn, { t: 'welcome', id });
        sync();
        playerBack(id);
        return;
      }
      if (conns.get(id) !== conn) return;
      seen.set(id, Date.now());
      const member = room.members.find((m) => m.id === id);
      if (!member) return;
      if (!member.online) { member.online = true; sync(); playerBack(id); }
      if (msg.t === 'leave') remove(id, `${member.name} left the room`);
      else if (msg.t === 'game') route(id, msg.tid, msg.data, msg.to);
      else if (msg.t !== 'pong') action(member, msg);
    });
    conn.on('close', () => { if (id && conns.get(id) === conn) lost(id); });
  }

  /* Things any member may do. The member is known from the connection, never from the message. */
  function action(member, msg) {
    const me_ = member.id;
    const t = msg.tid ? tableOf(msg.tid) : null;
    const runs = t && (t.owner === me_ || me_ === 'host'); // who may start, change or end a table
    if (msg.t === 'chat') {
      const text = clean(msg.text, 300);
      const times = (talk.get(me_) || []).filter((when) => Date.now() - when < 4000);
      if (!text || times.length >= 6 || (msg.tid && (!t || !inTable(t, me_)))) return;
      talk.set(me_, [...times, Date.now()]);
      if (t) post(t.chat, { from: me_, name: member.name, avatar: member.avatar, text });
      else say(text, member);
    } else if (msg.t === 'open' && known(msg.game)) {
      if (busyAt(me_) || room.tables.filter((x) => x.status !== 'done').length >= MAX_TABLES) return;
      const table = { tid: randomText(6), id: msg.game, kind: GAMES[msg.game] && msg.kind !== 'challenge' ? 'together' : 'challenge', level: 1, status: 'open',
        owner: me_, ownerName: member.name, seated: [me_], players: [], watchers: [], chat: [], bots: null, results: {}, round: '', seed: 0 };
      if (table.kind === 'challenge' && !CHALLENGES[msg.game]) return;
      room.tables.push(table);
      say(`${member.name} opened a ${title(table)} table`, null, { table: table.tid, game: table.id, kind: table.kind });
    } else if (msg.t === 'sit' && t && t.status === 'open') {
      if (t.seated.includes(me_) || busyAt(me_) || t.seated.length >= infoOf(t).max) return;
      t.seated.push(me_);
    } else if (msg.t === 'stand' && t) {
      if (!stand(t, me_)) return;
    } else if (msg.t === 'set' && runs && t.status === 'open') {
      if (Number.isInteger(msg.level) && CHALLENGES[t.id] && msg.level >= 1 && msg.level <= CHALLENGES[t.id].levels) t.level = msg.level;
      if (Number.isInteger(msg.bots) && msg.bots >= 0 && msg.bots <= MAX_MEMBERS) t.bots = msg.bots;
    } else if (msg.t === 'start' && runs && t.status === 'open') {
      if (!startTable(t)) return;
    } else if (msg.t === 'end' && runs) {
      closeTable(t, t.status === 'playing' ? `${title(t)} table closed` : '');
    } else if (msg.t === 'watch') {
      for (const x of room.tables) x.watchers = x.watchers.filter((i) => i !== me_);
      if (t && t.status !== 'open' && !t.players.some((p) => p.id === me_)) t.watchers.push(me_);
    } else if (msg.t === 'over' && t && t.owner === me_ && t.status !== 'open') {
      const text = clean(msg.text, 60);
      if (!text || (t.overText === text && Date.now() - t.overAt < 5000)) return;
      Object.assign(t, { overText: text, overAt: Date.now(), status: 'done' });
      say(`${infoOf(t).icon} ${title(t)}: ${text}`, null, { again: t.id, kind: t.kind });
    } else if (msg.t === 'result' && t && t.status === 'playing' && t.kind === 'challenge' && msg.round === t.round) {
      // Only a player in this round, and only their first result.
      const number = (v, max) => (Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : 0);
      if (!t.players.some((p) => p.id === me_) || t.results[me_]) return;
      t.results[me_] = { stars: number(msg.stars, 3), score: number(msg.score, 1e9), time: number(msg.time, 1e6) };
      say(`${member.name} finished: ${'★'.repeat(t.results[me_].stars) || 'no stars'} · ${t.results[me_].score} points`);
      finishChallenge(t);
    } else if (msg.t === 'fav' && known(msg.game)) {
      room.favs = room.favs.includes(msg.game) ? room.favs.filter((i) => i !== msg.game) : [...room.favs, msg.game];
    } else return;
    sync();
  }
  const act = (msg) => { if (isHost) action(me(), msg); else send(link, msg); };

  function finishChallenge(t) {
    if (t.status !== 'playing' || !t.players.every((p) => t.results[p.id])) return;
    t.status = 'done';
    say(`🏆 ${ranking(t)[0].name} wins the ${title(t)} challenge!`, null, { again: t.id, kind: t.kind });
  }

  function lost(id) {
    const member = room.members.find((m) => m.id === id);
    if (!member || !member.online) return;
    member.online = false;
    gone.set(id, Date.now());
    sync();
    for (const t of room.tables) if (t.owner !== id) tellOwner(t, 'away', id);
  }
  /* Take a member away from one table. Says whether anything changed. */
  function stand(t, id) {
    const here = t.seated.includes(id);
    if (t.status === 'done') {
      // A finished table goes when the phone running it leaves.
      if (t.owner === id) { closeTable(t, ''); return true; }
      tellOwner(t, 'away', id);
    } else if (!here) return false;
    else if (t.owner === id) { closeTable(t, t.status === 'playing' ? `${title(t)} ended: ${t.ownerName} left` : `${t.ownerName} closed the ${title(t)} table`); return true; }
    else if (t.status === 'playing') {
      const player = t.players.find((p) => p.id === id);
      if (player) say(`${player.name} left the ${title(t)} table`);
      tellOwner(t, 'away', id);
      if (t.kind === 'challenge') { t.players = t.players.filter((p) => p.id !== id); finishChallenge(t); }
    }
    t.seated = t.seated.filter((i) => i !== id);
    return true;
  }
  function remove(id, note) {
    const conn = conns.get(id);
    for (const t of [...room.tables]) { t.watchers = t.watchers.filter((i) => i !== id); stand(t, id); }
    conns.delete(id);
    keys.delete(id);
    boots.delete(id);
    gone.delete(id);
    room.members = room.members.filter((m) => m.id !== id);
    say(note);
    if (conn) setTimeout(() => conn.close(), 300);
    sync();
  }
  function watch() {
    broadcast({ t: 'ping' });
    for (const id of conns.keys()) if (Date.now() - seen.get(id) > 12000) lost(id);
    const old = room.tables.filter((t) => Date.now() - (gone.get(t.owner) || Infinity) > AWAY_CLOSE_MS);
    for (const t of old) closeTable(t, `${title(t)} ended: ${t.ownerName} went offline`);
    if (old.length) sync();
  }

  /* ---------- Tables: several games can run in one room ---------- */
  const tableOf = (tid) => room.tables.find((t) => t.tid === tid) || null;
  const title = (t) => infoOf(t).title;
  /* The table a member is sitting at. Finished tables do not count. */
  const busyAt = (id) => room.tables.find((t) => t.status !== 'done' && t.seated.includes(id)) || null;
  const seatIn = (t, id) => t.players.findIndex((p) => p.id === id);
  /* Best first: more stars, then more points, then faster. */
  const ranking = (g) => g.players.filter((p) => g.results[p.id]).map((p) => Object.assign({ name: p.name }, g.results[p.id]))
    .sort((a, b) => b.stars - a.stars || b.score - a.score || a.time - b.time);
  const scoreLine = (g) => (g.players.every((p) => g.results[p.id]) ? `🏆 ${ranking(g)[0].name} wins!  ·  ` : '') + [...ranking(g).map((r, i) => (r.time === 9999 ? `${i + 1}. ${r.name} ${'★'.repeat(r.stars)}` : `${i + 1}. ${r.name} ${'★'.repeat(r.stars) || '☆'} ${r.score} (${r.time}s)`)),
    ...g.players.filter((p) => !g.results[p.id]).map((p) => `${p.name}: playing…`)].join('  ·  ');
  /* Computer players fill the empty places. Unless the starter chooses a number,
     there are just enough of them for the game to start. */
  const seatedPeople = (t) => room.members.filter((m) => m.online && t.seated.includes(m.id))
    .sort((a, b) => t.seated.indexOf(a.id) - t.seated.indexOf(b.id));
  function botRange(t) {
    const info = infoOf(t), people = Math.min(seatedPeople(t).length, info.max);
    if (t.kind === 'challenge') return { least: 0, most: 1, now: t.bots === null ? Number(people < 2) : Math.min(1, t.bots) };
    const least = Math.max(0, info.min - people), most = Math.max(least, info.max - people);
    return { least, most, now: t.bots === null ? least : Math.max(least, Math.min(most, t.bots)) };
  }
  function startTable(t) {
    const info = infoOf(t);
    const ready = seatedPeople(t).slice(0, info.max);
    // The starter's phone runs the game, so they must be there.
    if (!ready.some((m) => m.id === t.owner)) return false;
    const bots = botRange(t).now;
    t.status = 'playing';
    t.round = randomText(6);
    t.seed = crypto.getRandomValues(new Uint32Array(1))[0];
    t.results = {};
    t.players = ready.map((m) => ({ id: m.id, name: m.name, avatar: m.avatar }));
    t.seated = ready.map((m) => m.id);
    for (let i = 1; i <= bots; i++) t.players.push({ id: `bot${i}`, name: bots > 1 ? `🤖 Computer ${i}` : '🤖 Computer', bot: true });
    // In a challenge the computer sets a score to beat, decided before anyone plays.
    if (t.kind === 'challenge' && bots) t.results.bot1 = { stars: 1 + (t.seed % 2), score: 0, time: 9999 };
    say(`${info.title} started: ${t.players.map((m) => m.name).join(', ')}`);
    return true;
  }
  function closeTable(t, note) {
    room.tables = room.tables.filter((x) => x !== t);
    if (note) say(note);
  }

  /* Tell the phone that runs a table that one of its players dropped or returned. */
  function tellOwner(t, what, id) {
    const seat = t.status === 'open' ? -1 : seatIn(t, id);
    if (seat < 0) return;
    if (t.owner !== myId) send(conns.get(t.owner), { t: 'seat', tid: t.tid, what, seat });
    else if (frameTid === t.tid) toFrame({ t: what, seat });
  }
  function playerBack(id) {
    for (const t of room.tables) if (t.owner !== id && t.seated.includes(id)) tellOwner(t, 'back', id);
  }

  /* Game messages pass through the room: from the phone running the table to its
     players and watchers, and from them back to that phone. */
  function route(id, tid, data, to) {
    const t = room && tableOf(tid);
    if (!t || t.status === 'open' || !data || typeof data !== 'object') return;
    const deliver = (who) => {
      if (who === t.owner) return;
      if (who === myId) { if (frameTid === tid) toFrame({ t: 'receive', data }); } else send(conns.get(who), { t: 'game', tid, data });
    };
    if (id === t.owner) {
      // Something only one player may see, such as their cards.
      if (Number.isInteger(to)) { if (t.players[to] && !t.players[to].bot) deliver(t.players[to].id); return; }
      for (const who of new Set([...t.seated, ...t.watchers])) deliver(who);
      return;
    }
    if (!inTable(t, id)) return;
    const seat = t.seated.includes(id) ? seatIn(t, id) : -1;
    // Watchers may only ask for the board.
    if (seat < 0 && data.a !== 'sync') return;
    if (t.owner !== myId) send(conns.get(t.owner), { t: 'game-host', tid, seat, data });
    else if (frameTid === tid) toFrame({ t: 'receive-host', seat, data });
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
        send(conn, { t: 'join', key, name: myName, avatar: myAvatar, password, boot });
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
    } else if (msg.t === 'game') { if (msg.tid === frameTid) toFrame({ t: 'receive', data: msg.data }); }
    else if (msg.t === 'game-host') { if (msg.tid === frameTid) toFrame({ t: 'receive-host', seat: msg.seat, data: msg.data }); }
    else if (msg.t === 'seat') { if (msg.tid === frameTid && (msg.what === 'away' || msg.what === 'back')) toFrame({ t: msg.what, seat: msg.seat }); }
    else if (msg.t === 'removed') { closed = true; forget(code); message('Removed', 'The host removed you from the room.'); }
    else if (msg.t === 'closed') { closed = true; message('Room closed', 'The host closed the room.'); }
  }

  /* ========================  GAME FRAME  ======================== */
  let frame = null, frameRound = '', frameTid = '', frameReady = false, statusText = '';

  const toFrame = (msg) => { if (frame && frameReady) frame.contentWindow.postMessage(Object.assign({ rv: 1 }, msg), location.origin); };

  window.addEventListener('message', (e) => {
    if (!frame || e.source !== frame.contentWindow || e.origin !== location.origin || !e.data || e.data.rv !== 1) return;
    const msg = e.data;
    const t = tableOf(frameTid);
    if (!t) return;
    if (msg.t === 'loaded') {
      frameReady = true;
      const seat = t.seated.includes(myId) ? seatIn(t, myId) : -1;
      toFrame({ t: 'start', host: t.owner === myId, seat, bots: t.bots, challenge: { level: t.level, seed: t.seed }, room: { code, seats: t.players.map((p) => ({ name: p.name, bot: !!p.bot, avatar: p.avatar })) } });
    } else if (msg.t === 'result' && msg.result) {
      const r = msg.result;
      act({ t: 'result', tid: t.tid, round: t.round, stars: r.stars, score: r.score, time: r.time });
    } else if (msg.t === 'over') {
      if (t.owner === myId) act({ t: 'over', tid: t.tid, text: msg.text });
    } else if (msg.t === 'status') {
      statusText = clean(msg.text, 60);
      parts.status.textContent = statusText;
    } else if (msg.t === 'send') {
      if (isHost) route(myId, t.tid, msg.data, msg.to); else send(link, { t: 'game', tid: t.tid, data: msg.data, to: msg.to });
    } else if (msg.t === 'back') backToRoom();
  });

  /* ========================  SCREEN  ======================== */
  // table: the table on screen. chatTab: which chat is open under a game.
  const view = { q: '', tab: 'chat', invite: false, table: '', minimised: false, chatTab: 'table', hideChat: false, readRoom: 0, readTable: 0, opened: new Set() };
  let parts = null;

  function build() {
    app.className = 'room';
    const log = el('div', { className: 'log' });
    log.setAttribute('role', 'log');
    const input = el('input', { maxLength: 300, placeholder: 'Type a message', autocomplete: 'off', ariaLabel: 'Message' });
    const form = el('form', { className: 'say', onsubmit: (e) => {
      e.preventDefault();
      const tid = onScreen() && view.chatTab === 'table' ? view.table : undefined;
      if (clean(input.value, 300)) { view.follow = true; act({ t: 'chat', tid, text: input.value }); pinChat(); }
      input.value = '';
    } }, input, el('button', { type: 'submit', className: 'primary', textContent: 'Send' }));
    parts = { head: el('header'), banner: el('div', { className: 'banner', role: 'status' }), offer: el('div', { className: 'offer' }), tabs: el('nav'), strip: el('div', { className: 'strip' }), panel: el('div', { className: 'panel' }),
      log, form, chatTabs: el('div', { className: 'chattabs' }), stage: el('div', { className: 'stage', hidden: true }), scores: el('div', { className: 'scores' }), bar: el('div', { className: 'bar' }), status: el('div', { className: 'status', role: 'status' }) };
    parts.chat = el('div', { className: 'chat' }, parts.chatTabs, log, form);
    // The chat stays on the newest message, unless the reader has scrolled up.
    view.follow = true;
    log.addEventListener('scroll', () => { if (log.clientHeight) view.follow = log.scrollHeight - log.scrollTop - log.clientHeight < 40; });
    // The keyboard, a game or a tab change resizes the chat without any scrolling.
    if (window.ResizeObserver) new ResizeObserver(() => pinChat()).observe(log);
    fill(app, parts.head, parts.banner, parts.offer, parts.tabs, parts.strip, parts.panel, parts.chat, parts.stage);
    parts.stage.append(parts.scores, parts.status, parts.bar);
  }

  /* Is a table filling the screen? */
  const onScreen = () => !!view.table && !view.minimised;

  function openTableView(t) {
    view.table = t.tid;
    view.minimised = false;
    view.tab = 'chat';
    view.chatTab = 'table';
    view.hideChat = false;
    view.follow = true;
  }
  function watchTable(t) {
    openTableView(t);
    if (!t.seated.includes(myId)) act({ t: 'watch', tid: t.tid });
    update();
  }
  /* Players keep their seat and can return. Watchers, and players of a finished game, are done. */
  function backToRoom() {
    const t = tableOf(view.table);
    view.tab = 'chat';
    view.follow = true;
    if (t && t.status === 'playing' && t.seated.includes(myId)) view.minimised = true;
    else {
      view.table = '';
      closeFrame();
      if (t && t.seated.includes(myId)) act({ t: 'stand', tid: t.tid });
      else act({ t: 'watch', tid: '' });
    }
    update();
  }

  /* The chat box is never rebuilt, so half-typed messages and the keyboard stay. */
  function update() {
    if (!room) return;
    if (!parts || !parts.head.isConnected) build();
    // A game you sit at opens by itself, once.
    const mine = room.tables.find((t) => t.status === 'playing' && t.seated.includes(myId));
    if (mine && !view.opened.has(mine.round)) {
      view.opened.add(mine.round);
      const old = tableOf(view.table);
      openTableView(mine);
      // Leaving a finished game for a new one also gives up the old seat.
      if (old && old !== mine && old.seated.includes(myId)) act({ t: 'stand', tid: old.tid });
    }
    let t = view.table ? tableOf(view.table) : null;
    if (!t) { view.table = ''; view.minimised = false; closeFrame(); }

    parts.head.replaceChildren(button('‹', leaveScreen, { className: 'icon', ariaLabel: 'My rooms' }),
      el('div', {}, el('h1', { textContent: room.name }), el('small', { textContent: `${room.code} · ${room.members.filter((m) => m.online).length} online` })),
      button('Invite', () => { view.invite = !view.invite; view.tab = 'members'; update(); }));
    parts.banner.textContent = offline ? 'The room creator is away. Reconnecting…' : '';
    parts.banner.hidden = !offline;
    drawLobby();

    const news = room.chat.filter((c) => c.n > view.readRoom && c.from !== myId).length;
    parts.tabs.replaceChildren(...[['chat', `Chat${view.tab !== 'chat' && news ? ` (${news})` : ''}`], ['games', 'Games'], ['favs', '♥ Room'], ['members', `Members (${room.members.length})`]]
      .map(([id, text]) => button(text, () => { view.tab = id; view.follow = true; update(); }, { className: view.tab === id ? 'on' : '' })));

    drawStage(t);
    const full = onScreen();
    parts.strip.hidden = full || view.tab !== 'chat';
    drawStrip();
    parts.panel.hidden = full || view.tab === 'chat';
    parts.chat.hidden = full ? view.hideChat : view.tab !== 'chat';
    if (view.tab === 'games' || view.tab === 'favs') drawGames(view.tab === 'favs');
    else if (view.tab === 'members') drawMembers();
    drawChat();
    if (full) drawBar(t);
  }

  const playersText = (t) => (t.status === 'open' ? `${Math.min(t.seated.length, infoOf(t).max)}/${infoOf(t).max}` : `${t.players.length} playing`);
  const namesAt = (t) => (t.status === 'open' ? t.seated.map((id) => (room.members.find((m) => m.id === id) || { name: '?' }).name) : t.players.map((p) => p.name)).join(', ');

  /* The one thing this person can do with a table. */
  function tableButton(t, extra) {
    if (t.status === 'open') {
      if (t.seated.includes(myId)) return button('Joined ✓', () => {}, Object.assign({ disabled: true }, extra));
      return button('Join', () => act({ t: 'sit', tid: t.tid }), Object.assign({ className: 'primary', disabled: !!busyAt(myId) || t.seated.length >= infoOf(t).max }, extra));
    }
    if (t.seated.includes(myId)) return button('Return', () => watchTable(t), Object.assign({ className: 'primary' }, extra));
    return button('Watch', () => watchTable(t), Object.assign({ disabled: !!busyAt(myId) }, extra));
  }

  const tableState = () => room.tables.map((t) => [t.tid, t.status, t.seated, t.players.length, namesAt(t)]);

  function drawStrip() {
    const live = room.tables.filter((t) => t.status !== 'done' && !(t.status === 'open' && t.seated.includes(myId)));
    refill(parts.strip, [myId, tableState()], () => [...live.map((t) => el('div', { className: 'chip' },
      el('span', {}, el('b', { textContent: `${infoOf(t).icon} ${title(t)}` }), el('small', { textContent: `${playersText(t)} · ${namesAt(t)}` })), tableButton(t))),
    !busyAt(myId) && button('+ New table', () => { view.tab = 'games'; update(); })]);
  }

  /* The table you opened or joined, while it waits to start. */
  function drawLobby() {
    const t = busyAt(myId);
    parts.offer.hidden = !t || t.status !== 'open' || onScreen();
    if (parts.offer.hidden) return fill(parts.offer);
    const info = infoOf(t), runs = t.owner === myId || isHost;
    const range = botRange(t);
    const levels = t.kind === 'challenge' && el('label', { className: 'check' }, 'Level ', el('select', { ariaLabel: 'Level', disabled: !runs, onchange: (e) => act({ t: 'set', tid: t.tid, level: Number(e.target.value) }) },
      ...Array.from({ length: CHALLENGES[t.id].levels }, (_, i) => el('option', { value: i + 1, textContent: i + 1, selected: t.level === i + 1 }))));
    fill(parts.offer, el('b', { textContent: t.kind === 'challenge' ? `🏁 ${info.title} challenge` : `${info.icon} ${info.title} table` }),
      t.kind === 'challenge' && el('small', { textContent: 'Everyone plays the same level on their own phone. Best result wins.' }), levels,
      el('small', { textContent: `Players (${Math.min(t.seated.length, info.max)}/${info.max}): ${namesAt(t)}` }),
      runs && range.most > range.least && el('label', { className: 'check' }, '🤖 Computer players ', el('select', { ariaLabel: 'Computer players', onchange: (e) => act({ t: 'set', tid: t.tid, bots: Number(e.target.value) }) },
        ...Array.from({ length: range.most - range.least + 1 }, (_, i) => el('option', { value: range.least + i, textContent: range.least + i, selected: range.now === range.least + i })))),
      range.now > 0 && el('small', { textContent: t.kind === 'challenge' ? '🤖 The computer sets a score to beat.' : `🤖 ${range.now} computer ${range.now > 1 ? 'players fill' : 'player fills'} the empty ${range.now > 1 ? 'places' : 'place'}.` }),
      !runs && el('small', { textContent: `Waiting for ${t.ownerName} to start…` }),
      el('div', { className: 'buttons' },
        runs && button('Start game', () => act({ t: 'start', tid: t.tid }), { className: 'primary' }),
        t.owner === myId || (isHost && !t.seated.includes(myId)) ? button('Cancel', () => act({ t: 'end', tid: t.tid })) : button('Leave table', () => act({ t: 'stand', tid: t.tid }))));
  }

  /* The game's own screenshot, or nothing if it has none. */
  function picture(id, missing) {
    const g = (window.RETRO_GAMES || []).concat(window.PARTY_GAMES || []).find((x) => x.id === id);
    return g ? el('img', { src: `assets/thumbs/${g.dir || g.id}.jpg`, alt: '', loading: 'lazy', onerror: (e) => e.target.replaceWith(missing()) }) : missing();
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
      return el('div', { className: 'item' }, picture(id, () => el('span', { className: 'big', textContent: icon })),
        el('span', { className: 'grow' }, el('b', { textContent: info.title }), el('small', { textContent: note })),
        button(fav ? '♥' : '♡', () => act({ t: 'fav', game: id }), { className: 'icon', ariaLabel: `Room favourite ${info.title}`, ariaPressed: String(fav) }),
        button(playText, () => { view.tab = 'chat'; view.follow = true; act({ t: 'open', game: id, kind }); update(); }, { className: 'primary', disabled: !!busyAt(myId) }));
    };
    const together = Object.keys(GAMES).filter((id) => pick(id, GAMES[id].title)).map((id) => {
      const g = GAMES[id];
      return entry(id, g, 'together', g.icon, g.min === g.max ? `${g.min} players` : `${g.min}–${g.max} players`);
    });
    const challenges = Object.values(CHALLENGES).filter((g) => !GAMES[g.id] && pick(g.id, g.title))
      .map((g) => entry(g.id, g, 'challenge', '🏁', `${g.cats[0]} · ${g.levels} levels`));
    fill(parts.list, busyAt(myId) && el('p', { textContent: 'You are at a table. Finish or leave it to start another game.' }), together.length && el('h2', { textContent: 'Play together' }), ...together,
      challenges.length && el('h2', { textContent: `Challenge (${challenges.length})` }), ...challenges,
      !together.length && !challenges.length && el('p', { textContent: favouritesOnly && !q ? 'No favourites yet. Tap ♡ on a game in the Games tab.' : 'No games match.' }));
  }

  /* A player's picture with a ball at its top right: green when online, red when not. */
  const isOnline = (id) => room.members.some((m) => m.id === id && m.online && !(offline && m.host));
  const face = (avatar, on, size) => el('span', { className: `face ${size || ''} ${on ? 'on' : 'off'}`, title: on ? 'Online' : 'Offline' }, el('img', { src: Store.avatarUrl(avatar), alt: Store.avatarName(avatar) }));

  function drawMembers() {
    const url = `${siteRoot}?room=${room.code}`;
    const list = room.members.map((m) => el('div', { className: 'item' }, face(m.avatar, isOnline(m.id), 'big'),
      el('span', { className: 'grow' }, el('b', { textContent: m.name + (m.host ? ' (host)' : '') + (m.id === myId ? ' — you' : '') }), el('small', { textContent: isOnline(m.id) ? 'Online' : 'Offline' })),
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

  /* A table's invitation, or a finished game, as a card in the room chat. */
  function card(c) {
    if (c.again) {
      return el('div', { className: 'card' }, el('b', { textContent: c.text }),
        known(c.again) && button('Play again', () => { view.tab = 'chat'; view.follow = true; if (onScreen()) backToRoom(); act({ t: 'open', game: c.again, kind: c.kind }); }, { disabled: !!busyAt(myId) }));
    }
    const t = tableOf(c.table);
    const live = t && t.status !== 'done';
    return el('div', { className: 'card' },
      picture(c.game, () => document.createTextNode('')),
      el('b', { textContent: c.text }),
      el('small', { textContent: !live ? 'This table is finished' : t.status === 'open' ? `Waiting · ${playersText(t)} · ${namesAt(t)}` : `Playing · ${namesAt(t)}` }),
      live && tableButton(t));
  }

  function drawChat() {
    const t = onScreen() ? tableOf(view.table) : null;
    const table = t && view.chatTab === 'table';
    const list = table ? t.chat : room.chat;
    parts.chatTabs.hidden = !t;
    if (t) {
      const newRoom = table ? room.chat.filter((c) => c.n > view.readRoom && c.from !== myId).length : 0;
      const newTable = table ? 0 : t.chat.filter((c) => c.n > view.readTable && c.from !== myId).length;
      refill(parts.chatTabs, [table, newRoom, newTable], () => [
        button(`Table chat${newTable ? ` (${newTable})` : ''}`, () => { view.chatTab = 'table'; view.follow = true; update(); }, { className: table ? 'on' : '' }),
        button(`Room chat${newRoom ? ` (${newRoom})` : ''}`, () => { view.chatTab = 'room'; view.follow = true; update(); }, { className: table ? '' : 'on' })]);
    }
    refill(parts.log, [myId, table ? view.table : '', list, table ? 0 : tableState(), room.members.map((m) => isOnline(m.id))], () => list.map((c) => {
      if (c.table || c.again) return card(c);
      if (c.from === undefined) return el('p', { className: 'note', textContent: c.text });
      return el('p', { className: c.from === myId ? 'mine' : 'msg' }, el('small', {}, face(c.avatar, isOnline(c.from)), c.name), el('span', { textContent: c.text }));
    }));
    if (parts.chat.hidden) return;
    const last = list.length ? list[list.length - 1].n : 0;
    if (table) view.readTable = Math.max(view.readTable, last); else view.readRoom = Math.max(view.readRoom, last);
    pinChat();
  }

  function drawStage(t) {
    // A challenge is played on each person's own phone, so only its players have a game to load.
    const wants = t && t.status !== 'open' && (t.kind !== 'challenge' || t.players.some((p) => p.id === myId));
    if (!wants) closeFrame();
    else if (frameRound !== t.round) {
      closeFrame();
      frameRound = t.round;
      frameTid = t.tid;
      frame = el('iframe', { src: infoOf(t).url, title: title(t), allow: 'autoplay' });
      parts.stage.prepend(frame);
      view.readRoom = room.seq || view.readRoom; // count only messages that arrive during the game
    }
    const full = !!t && !view.minimised;
    // The game keeps running while its player looks around the room, so it is moved aside, not hidden.
    parts.stage.hidden = !t;
    parts.stage.classList.toggle('aside', !full);
    app.classList.toggle('playing', full);
    parts.scores.hidden = !(t && t.kind === 'challenge');
    if (!parts.scores.hidden) parts.scores.replaceChildren(el('b', { textContent: `🏁 ${title(t)} · Level ${t.level}` }), el('p', { textContent: scoreLine(t) }));
    parts.scores.classList.toggle('tall', !wants);
  }
  function drawBar(t) {
    const player = t.seated.includes(myId), runs = t.owner === myId || isHost;
    refill(parts.bar, [t.tid, t.status, player, runs, view.hideChat], () => [
      button(view.hideChat ? 'Show chat' : 'Hide chat', () => { view.hideChat = !view.hideChat; update(); }),
      player && t.owner !== myId && t.status === 'playing' && button('Leave table', () => { act({ t: 'stand', tid: t.tid }); view.table = ''; closeFrame(); update(); }),
      button('Back to room', backToRoom),
      runs && button('End game', () => act({ t: 'end', tid: t.tid }))]);
  }
  function closeFrame() {
    if (frame) frame.remove();
    frame = null;
    frameReady = false;
    frameRound = '';
    frameTid = '';
    statusText = '';
    if (parts) parts.status.textContent = '';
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
