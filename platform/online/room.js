/* Online rooms. Phones connect directly to the host (WebRTC, through PeerJS):
   there is no RetroVerse server. The host's browser owns the room and the game.
   A game plugs in with RetroRoom.register({ ... }); see ludo.js. */
(function () {
  'use strict';
  const params = new URLSearchParams(location.search);
  if (!params.has('create') && !params.has('room')) return;

  const Store = window.RetroStore;
  const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const PREFIX = 'retroverse-';
  const base = document.currentScript.src.replace(/room\.js.*$/, '');
  const siteRoot = new URL('../../', base).href;
  const el = (tag, props, ...kids) => {
    const node = Object.assign(document.createElement(tag), props || {});
    node.append(...kids.filter((k) => k !== null && k !== undefined && k !== false));
    return node;
  };
  const clean = (s, max) => String(s || '').replace(/\p{Cc}/gu, '').trim().slice(0, max);
  const randomText = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (v) => ALPHABET[v % 32]).join('');
  const normalCode = (s) => {
    const t = String(s || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/^RV/, '');
    return t.length === 5 ? 'RV-' + t : '';
  };

  let game = null, peer = null, overlay = null, started = false, mySeat = -1;
  const isHost = params.has('create');
  const profile = Store.load();
  let myName = clean(profile.name, 16) || 'Player';
  const myAvatar = Store.AVATARS.includes(profile.avatar) ? profile.avatar : Store.AVATARS[0];
  // Kept for this tab only, so a reload or dropped signal gets the same seat back.
  const myKey = sessionStorage.getItem('rv-key') || randomText(12);
  sessionStorage.setItem('rv-key', myKey);

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      document.head.appendChild(el('script', { src: base + 'lib/' + src, onload: resolve, onerror: reject }));
    });
  }

  /* ---------- Screen ---------- */
  function show(...content) {
    if (!overlay) {
      overlay = el('div', { className: 'rv-room', role: 'dialog', ariaLabel: 'Online room' });
      // Typing a name must not trigger the game's keyboard shortcuts.
      overlay.addEventListener('keydown', (e) => e.stopPropagation());
      document.body.appendChild(overlay);
    }
    overlay.hidden = false;
    for (const node of document.body.children) if (node !== overlay) node.inert = true;
    overlay.replaceChildren(el('div', { className: 'rv-card' }, ...content));
  }
  function hide() {
    if (overlay) overlay.hidden = true;
    for (const node of document.body.children) node.inert = false;
  }
  const button = (text, onclick, extra) => el('button', Object.assign({ type: 'button', textContent: text, onclick }, extra));
  const leave = () => { if (peer) peer.destroy(); location.href = siteRoot + 'index.html#/multiplayer'; };
  const fail = (text) => { hide(); show(el('h2', { textContent: 'Online room' }), el('p', { textContent: text }), button('Back', leave, { className: 'primary' })); };

  function banner(text) {
    let box = document.querySelector('.rv-banner');
    if (!text) { if (box) box.remove(); return; }
    if (!box) box = document.body.appendChild(el('div', { className: 'rv-banner', role: 'status' }));
    box.textContent = text;
  }

  function openPeer(id) {
    return new Promise((resolve, reject) => {
      const p = new window.Peer(id, Object.assign({ debug: 0 }, window.RETRO_PEER));
      const timer = setTimeout(() => { p.destroy(); reject(new Error('timeout')); }, 15000);
      p.on('open', () => { clearTimeout(timer); resolve(p); });
      p.on('error', (e) => { clearTimeout(timer); reject(e); });
    });
  }

  /* =====================  HOST  ===================== */
  const room = { code: '', name: '', size: 4, password: '', locked: false, bots: false, seats: [] };
  const conns = new Map(); // seat -> connection

  const publicRoom = () => ({ code: room.code, name: room.name, size: room.size, locked: room.locked,
    seats: room.seats.map((s) => s && { name: s.name, avatar: s.avatar, ready: s.ready, online: s.online, host: s.host }) });
  const send = (conn, msg) => { if (conn && conn.open) conn.send(msg); };
  const broadcast = (msg) => { for (const conn of conns.values()) send(conn, msg); };

  function setupForm() {
    const name = el('input', { maxLength: 24, value: `${myName}'s room` });
    const size = el('select', {}, ...[2, 3, 4].filter((n) => n >= game.min && n <= game.max)
      .map((n) => el('option', { value: n, textContent: `${n} players`, selected: n === 4 })));
    const password = el('input', { maxLength: 20, autocomplete: 'off', placeholder: 'No password' });
    const bots = el('input', { type: 'checkbox' });
    show(el('h2', { textContent: `Create a ${game.title} room` }),
      el('label', {}, 'Room name', name), el('label', {}, 'Players', size), el('label', {}, 'Password (optional)', password),
      el('label', { className: 'rv-check' }, bots, ' Computer fills empty places'),
      button('Create room', () => {
        Object.assign(room, { name: clean(name.value, 24) || 'RetroVerse room', size: Number(size.value), password: password.value.trim(), bots: bots.checked });
        createRoom();
      }, { className: 'primary' }),
      button('Cancel', leave));
  }

  async function createRoom(attempt = 0) {
    show(el('p', { textContent: 'Creating your room…' }), button('Cancel', leave));
    room.code = 'RV-' + randomText(5);
    try {
      peer = await openPeer(PREFIX + room.code);
    } catch (e) {
      if (e.type === 'unavailable-id' && attempt < 3) return createRoom(attempt + 1);
      return fail('Could not reach the connection service. Check your internet and try again.');
    }
    room.seats = Array.from({ length: room.size }, () => null);
    room.seats[0] = { name: myName, avatar: myAvatar, ready: true, online: true, host: true, key: myKey, seen: Date.now() };
    mySeat = 0;
    peer.on('connection', accept);
    peer.on('disconnected', () => { if (!peer.destroyed) peer.reconnect(); });
    setInterval(watch, 2000);
    lobby(publicRoom());
  }

  function accept(conn) {
    let seat = -1;
    conn.on('data', (msg) => {
      if (!msg || typeof msg !== 'object') return;
      if (seat < 0) {
        if (msg.t !== 'join') return;
        const key = clean(msg.key, 24);
        const back = room.seats.findIndex((s) => s && !s.host && s.key === key);
        const refuse = (reason) => { send(conn, { t: 'refused', reason }); setTimeout(() => conn.close(), 500); };
        if (back < 0) {
          if (room.password && msg.password !== room.password) return refuse('password');
          if (started) return refuse('This game has already started.');
          if (room.locked) return refuse('The host has locked this room.');
          seat = room.seats.indexOf(null);
          if (seat < 0) return refuse('This room is full.');
          room.seats[seat] = { name: clean(msg.name, 16) || 'Player', avatar: Store.AVATARS.includes(msg.avatar) ? msg.avatar : Store.AVATARS[0], ready: false, host: false, key };
        } else seat = back;
        Object.assign(room.seats[seat], { online: true, seen: Date.now() });
        if (conns.get(seat) && conns.get(seat) !== conn) conns.get(seat).close();
        conns.set(seat, conn);
        send(conn, { t: 'welcome', seat, game: game.id });
        sync();
        if (started) { send(conn, { t: 'start', room: publicRoom() }); game.back(seat); }
        return;
      }
      if (conns.get(seat) !== conn) return;
      const s = room.seats[seat];
      s.seen = Date.now();
      if (!s.online) { s.online = true; sync(); if (started) game.back(seat); }
      if (msg.t === 'ready') { s.ready = !!msg.ready; sync(); }
      else if (msg.t === 'leave') drop(seat);
      else if (msg.t === 'game' && started) game.hostReceive(seat, msg.data);
    });
    conn.on('close', () => { if (seat >= 0 && conns.get(seat) === conn) lost(seat); });
  }

  function lost(seat) {
    const s = room.seats[seat];
    if (!s || !s.online) return;
    if (!started) return drop(seat);
    s.online = false;
    sync();
    game.away(seat);
  }
  function drop(seat) {
    const conn = conns.get(seat);
    conns.delete(seat);
    if (started) { room.seats[seat].online = false; room.seats[seat].key = ''; game.away(seat); } else room.seats[seat] = null;
    if (conn) setTimeout(() => conn.close(), 300);
    sync();
  }
  function watch() {
    broadcast({ t: 'ping' });
    for (const seat of conns.keys()) if (Date.now() - room.seats[seat].seen > 12000) lost(seat);
  }
  function sync() {
    broadcast({ t: 'room', room: publicRoom() });
    if (!started) lobby(publicRoom());
  }

  const canStart = () => {
    const people = room.seats.filter(Boolean);
    return people.every((s) => s.ready) && people.length >= (room.bots ? 1 : game.min);
  };
  function startGame() {
    if (!canStart()) return;
    started = true;
    broadcast({ t: 'start', room: publicRoom() });
    hide();
    game.start({ room: publicRoom(), seat: 0, host: true, bots: room.bots, send: (data) => broadcast({ t: 'game', data }) });
  }

  /* =====================  GUEST  ===================== */
  let link = null, lastSeen = 0, tries = 0, password = '', closed = false;

  function joinForm(message) {
    const pass = el('input', { maxLength: 20, autocomplete: 'off' });
    show(el('h2', { textContent: 'This room has a password' }), message && el('p', { className: 'rv-error', textContent: message }),
      el('label', {}, 'Password', pass),
      button('Join room', () => { password = pass.value.trim(); connect(); }, { className: 'primary' }), button('Cancel', leave));
  }

  /* Someone who came straight from an invitation can choose a name first. */
  function askName() {
    const name = el('input', { maxLength: 16, placeholder: 'Nickname', autocomplete: 'nickname' });
    show(el('h2', { textContent: `Join a ${game.title} room` }), el('label', {}, 'Your nickname', name),
      button('Continue as Guest', () => {
        myName = clean(name.value, 16) || 'Player';
        Store.update((d) => { d.name = myName; d.guest = true; });
        connect();
      }, { className: 'primary' }), button('Cancel', leave));
  }

  async function connect() {
    const code = normalCode(params.get('room'));
    if (!code) return fail('That room code is not valid. A code looks like RV-7K92Q.');
    if (!started) show(el('p', { textContent: `Joining room ${code}…` }), button('Cancel', leave));
    try {
      if (!peer || peer.destroyed) {
        peer = await openPeer(undefined);
        peer.on('error', (e) => { if (e.type === 'peer-unavailable') retry(); });
        peer.on('disconnected', () => { if (!peer.destroyed) peer.reconnect(); });
      }
    } catch (e) {
      return started ? retry() : fail('Could not reach the connection service. Check your internet and try again.');
    }
    const conn = peer.connect(PREFIX + code, { reliable: true });
    link = conn;
    lastSeen = Date.now();
    conn.on('open', () => send(conn, { t: 'join', key: myKey, name: myName, avatar: myAvatar, password }));
    conn.on('data', (msg) => { if (conn === link) fromHost(msg); });
    conn.on('close', () => { if (conn === link) retry(); });
  }

  function retry() {
    if (closed || !link) return;
    link.close();
    link = null;
    tries++;
    if (mySeat < 0 && tries > 1) { closed = true; return fail('Room not found. Check the code, and ask the host to keep the game open on their screen.'); }
    if (tries > 20) { closed = true; banner(''); return fail('Lost the connection to the host.'); }
    if (mySeat >= 0) banner('Reconnecting to the host…');
    setTimeout(connect, 2000);
  }

  function fromHost(msg) {
    if (!msg || typeof msg !== 'object') return;
    lastSeen = Date.now();
    if (msg.t === 'ping') send(link, { t: 'pong' });
    else if (msg.t === 'refused') {
      closed = true;
      if (msg.reason === 'password') { closed = false; link = null; return joinForm(password ? 'Wrong password.' : ''); }
      fail(clean(msg.reason, 80));
    } else if (msg.t === 'welcome') {
      if (msg.game !== game.id) return fail('That room is for another game.');
      mySeat = msg.seat;
      tries = 0;
      banner('');
    } else if (msg.t === 'room') {
      Object.assign(room, msg.room);
      if (!msg.room.seats[mySeat]) { closed = true; return fail('The host removed you from the room.'); }
      if (!started) lobby(msg.room);
    } else if (msg.t === 'start' && !started) {
      started = true;
      hide();
      game.start({ room: msg.room, seat: mySeat, host: false, send: (data) => send(link, { t: 'game', data }) });
    } else if (msg.t === 'closed') { closed = true; banner(''); fail('The host closed the room.'); }
    else if (msg.t === 'game' && started) game.receive(msg.data);
  }

  /* =====================  LOBBY  ===================== */
  const inviteUrl = (code) => `${siteRoot}?room=${code}`;

  function qrCanvas(text) {
    const qr = window.qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    const n = qr.getModuleCount(), cell = 8, quiet = 4;
    const canvas = el('canvas', { width: (n + quiet * 2) * cell, height: (n + quiet * 2) * cell, className: 'rv-qr' });
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'QR code with the invitation link');
    const c = canvas.getContext('2d');
    c.fillStyle = '#fff';
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.fillStyle = '#000';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) c.fillRect((x + quiet) * cell, (y + quiet) * cell, cell, cell);
    return canvas;
  }

  function copy(text, node) {
    const done = () => { node.textContent = 'Copied ✓'; };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, () => window.prompt('Copy this:', text));
    else window.prompt('Copy this:', text);
  }

  function invite(data) {
    const url = inviteUrl(data.code);
    const text = `Join my ${game.title} game on RetroVerse. Room ${data.code}`;
    const canvas = qrCanvas(url);
    return el('div', { className: 'rv-invite' }, canvas,
      el('p', { className: 'rv-link', textContent: url }),
      el('div', { className: 'rv-buttons' },
        button('Copy link', (e) => copy(url, e.target)),
        button('Copy code', (e) => copy(data.code, e.target)),
        el('a', { textContent: 'WhatsApp', target: '_blank', rel: 'noopener', href: `https://wa.me/?text=${encodeURIComponent(`${text}: ${url}`)}` }),
        navigator.share && button('Share…', () => navigator.share({ title: 'RetroVerse', text, url }).catch(() => {})),
        button('Save QR', () => el('a', { download: `retroverse-${data.code}.png`, href: canvas.toDataURL('image/png') }).click())));
  }

  function lobby(data) {
    const me = data.seats[mySeat];
    const people = data.seats.filter(Boolean).length;
    show(el('h2', { textContent: data.name }),
      el('p', { className: 'rv-code', textContent: data.code }),
      el('p', { textContent: `${game.title} · ${people} of ${data.size} players${data.locked ? ' · locked' : ''}` }),
      el('ul', { className: 'rv-seats' }, ...data.seats.map((s, i) => el('li', {},
        el('span', { className: 'rv-dot', textContent: '●', style: `color:${game.colour(i, data.size)}` }),
        el('span', { className: 'rv-name', textContent: s ? `${s.avatar} ${s.name}${s.host ? ' (host)' : ''}${i === mySeat ? ' — you' : ''}` : 'Waiting for a player…' }),
        s && el('span', { textContent: !s.online ? 'Offline' : s.ready ? 'Ready ✓' : 'Not ready' }),
        isHost && s && !s.host && button('Remove', () => { send(conns.get(i), { t: 'refused', reason: 'The host removed you from the room.' }); drop(i); }, { className: 'rv-small' })))),
      isHost && button('Start game', startGame, { className: 'primary', disabled: !canStart() }),
      !isHost && me && button(me.ready ? 'Not ready' : 'I am ready', () => send(link, { t: 'ready', ready: !me.ready }), { className: 'primary' }),
      invite(data),
      el('div', { className: 'rv-buttons' },
        isHost && button(data.locked ? 'Unlock room' : 'Lock room', () => { room.locked = !room.locked; sync(); }),
        button(isHost ? 'Close room' : 'Leave room', () => {
          closed = true;
          if (isHost) broadcast({ t: 'closed' }); else send(link, { t: 'leave' });
          setTimeout(leave, 300);
        })),
      isHost && el('p', { className: 'rv-note', textContent: 'Keep this page open: your phone runs the room. If you close it, the room ends.' }));
  }

  window.RetroRoom = {
    async register(adapter) {
      game = adapter;
      document.head.appendChild(el('link', { rel: 'stylesheet', href: base + 'room.css' }));
      show(el('p', { textContent: 'Loading…' }));
      try {
        await Promise.all([loadScript('peerjs.min.js'), loadScript('qrcode.js')]);
      } catch (e) {
        return fail('Could not load the online files. Check your internet and reload.');
      }
      if (!window.RTCPeerConnection) return fail('This browser does not support online play.');
      if (isHost) return setupForm();
      setInterval(() => { if (link && !closed && Date.now() - lastSeen > 12000) retry(); }, 3000);
      return myName === 'Player' && !profile.guest && normalCode(params.get('room')) ? askName() : connect();
    },
    leave,
  };
})();
