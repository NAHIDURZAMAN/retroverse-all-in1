/* The backup route for game rooms. Many mobile networks do not let two phones
   connect to each other directly, so the same messages can also travel through
   a public MQTT relay over an ordinary secure web connection. Everything is
   encrypted with a key made from the room code before it leaves the phone.

   A connection here behaves like a PeerJS one: send, close, open, and the
   events 'open', 'data' and 'close'. */
(function () {
  'use strict';
  const BROKERS = () => window.RETRO_RELAY || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
  const enc = new TextEncoder(), dec = new TextDecoder();
  const join = (...parts) => {
    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const p of parts) { out.set(p, at); at += p.length; }
    return out;
  };
  const text = (s) => { const b = enc.encode(s); return join([b.length >> 8, b.length & 255], b); };
  function packet(head, body) {
    const size = [];
    let n = body.length;
    do { size.push((n % 128) | (n > 127 ? 128 : 0)); n = Math.floor(n / 128); } while (n);
    return join([head], size, body);
  }
  const random = () => [...crypto.getRandomValues(new Uint8Array(12))].map((v) => v.toString(16).padStart(2, '0')).join('');

  async function secrets(code) {
    const hash = async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
    const key = await crypto.subtle.importKey('raw', await hash(`retroverse key ${code}`), 'AES-GCM', false, ['encrypt', 'decrypt']);
    const topic = 'retroverse/' + [...(await hash(`retroverse topic ${code}`)).slice(0, 12)].map((v) => v.toString(16).padStart(2, '0')).join('');
    return {
      topic,
      async seal(value) {
        const iv = crypto.getRandomValues(new Uint8Array(12));
        return join(iv, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(value)))));
      },
      async unseal(bytes) {
        try { return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, key, bytes.slice(12)))); } catch (e) { return null; }
      },
    };
  }

  /* Just enough MQTT 3.1.1: connect, subscribe to one topic, publish, keep alive. */
  function broker(url, topic, { ready, message, closed }) {
    const ws = new WebSocket(url, 'mqtt');
    ws.binaryType = 'arraybuffer';
    let buffer = new Uint8Array(0), ping = 0, done = false;
    const end = () => { if (done) return; done = true; clearInterval(ping); clearTimeout(limit); try { ws.close(); } catch (e) { /* closed */ } closed(); };
    const limit = setTimeout(end, 8000);
    const write = (bytes) => { if (ws.readyState === 1) ws.send(bytes); };
    ws.onopen = () => write(packet(0x10, join(text('MQTT'), [4, 2, 0, 40], text(`rv${random()}`))));
    ws.onclose = ws.onerror = end;
    ws.onmessage = (e) => {
      buffer = join(buffer, new Uint8Array(e.data));
      for (;;) {
        let n = 0, shift = 0, i = 1;
        for (; ; i++, shift += 7) {
          if (i >= buffer.length) return;
          n += (buffer[i] & 127) * 2 ** shift;
          if (!(buffer[i] & 128)) break;
        }
        if (buffer.length < i + 1 + n) return;
        const type = buffer[0] >> 4, body = buffer.slice(i + 1, i + 1 + n);
        buffer = buffer.slice(i + 1 + n);
        if (type === 2) {
          if (body[1] !== 0) { end(); return; }
          write(packet(0x82, join([0, 1], text(topic), [0])));
        } else if (type === 9) {
          clearTimeout(limit);
          ping = setInterval(() => write(new Uint8Array([0xc0, 0])), 20000);
          ready();
        } else if (type === 3) message(body.slice(2 + (body[0] << 8) + body[1]));
      }
    };
    return { publish: (to, bytes) => write(packet(0x30, join(text(to), bytes))), close: () => { done = true; clearInterval(ping); clearTimeout(limit); ws.close(); } };
  }

  function connection(post) {
    const heard = {};
    const conn = {
      open: false, relayed: true,
      on(name, run) { heard[name] = run; },
      emit(name, value) { if (heard[name]) heard[name](value); },
      send(data) { if (conn.open) post({ t: 'data', data }); },
      close() { if (!conn.open) return; post({ t: 'close' }); conn.open = false; conn.emit('close'); },
      drop() { conn.open = false; conn.emit('close'); },
    };
    return conn;
  }
  /* Messages are sealed and opened one after another, so they stay in order. */
  const queue = () => { let last = Promise.resolve(); return (task) => { last = last.then(task).catch(() => {}); }; };

  /* The creator listens on every relay, and reconnects when a link drops. */
  async function host(code, onConnection) {
    const key = await secrets(code), links = [], guests = new Map();
    let stopped = false;
    BROKERS().forEach((url, index) => {
      const start = () => {
        if (stopped) return;
        const inbox = queue(), outbox = queue();
        const link = broker(url, `${key.topic}/h`, {
          ready() {},
          closed() { setTimeout(start, 3000); },
          message: (bytes) => inbox(async () => {
            const msg = await key.unseal(bytes);
            if (!msg || !/^[0-9a-f]{24}$/.test(msg.from)) return;
            let conn = guests.get(msg.from);
            if (msg.t === 'open') {
              if (conn && conn.open) conn.drop();
              const post = (out) => outbox(async () => links[index].publish(`${key.topic}/g/${msg.from}`, await key.seal(out)));
              conn = connection(post);
              conn.open = true;
              guests.set(msg.from, conn);
              onConnection(conn);
              post({ t: 'opened' });
            } else if (conn && conn.open && msg.t === 'data') conn.emit('data', msg.data);
            else if (conn && conn.open && msg.t === 'close') conn.drop();
          }),
        });
        links[index] = link;
      };
      start();
    });
    return { close() { stopped = true; links.forEach((l) => l.close()); } };
  }

  /* A friend asks each relay in turn until the creator answers. */
  function guest(code) {
    const me = random(), inbox = queue(), outbox = queue();
    let link = null, key = null, over = false, asking = 0, turn = 0, limit = 0;
    const post = (out) => outbox(async () => link.publish(`${key.topic}/h`, await key.seal(Object.assign({ from: me }, out))));
    const conn = connection(post);
    const finish = () => {
      if (over) return;
      over = true;
      clearInterval(asking);
      clearTimeout(limit);
      const was = link;
      // Give a goodbye that was just queued the time to leave.
      outbox(async () => { if (was) was.close(); });
    };
    const close = conn.close;
    conn.close = () => { close(); finish(); };
    const next = () => {
      clearInterval(asking);
      clearTimeout(limit);
      if (over) return;
      const urls = BROKERS();
      if (turn >= urls.length) { finish(); conn.drop(); return; }
      if (link) link.close();
      const mine = broker(urls[turn++], `${key.topic}/g/${me}`, {
        ready() { post({ t: 'open' }); asking = setInterval(() => post({ t: 'open' }), 2000); limit = setTimeout(next, 5000); },
        closed() {
          if (link !== mine) return;
          if (conn.open) { finish(); conn.drop(); } else next();
        },
        message: (bytes) => inbox(async () => {
          const msg = await key.unseal(bytes);
          if (!msg || over) return;
          if (msg.t === 'opened' && !conn.open) { clearInterval(asking); clearTimeout(limit); conn.open = true; conn.emit('open'); } else if (msg.t === 'data') conn.emit('data', msg.data);
          else if (msg.t === 'close') { finish(); conn.drop(); }
        }),
      });
      link = mine;
    };
    secrets(code).then((k) => { key = k; next(); });
    return conn;
  }

  window.RetroRelay = { host, guest, available: () => !!(window.WebSocket && window.crypto && crypto.subtle && BROKERS().length) };
})();
