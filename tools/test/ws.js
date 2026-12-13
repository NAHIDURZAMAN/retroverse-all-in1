/* =========================================================
   Tiny WebSocket client (no dependencies)
   ---------------------------------------------------------
   Node 18 has no built-in WebSocket, so this file speaks just
   enough of the protocol to drive Chrome (DevTools Protocol)
   and Firefox (WebDriver BiDi). Messages are JSON with an id;
   send() returns a Promise for the reply with the same id.
   ========================================================= */

'use strict';

const http = require('http');
const crypto = require('crypto');

function encodeFrame(text) {
  const payload = Buffer.from(text);
  let header;
  if (payload.length < 126) {
    header = Buffer.from([0x81, 0x80 | payload.length]);
  } else if (payload.length < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 0x80 | 126;
    header.writeUInt16BE(payload.length, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 0x80 | 127;
    header.writeBigUInt64BE(BigInt(payload.length), 2);
  }
  const mask = crypto.randomBytes(4); // clients must mask every frame
  const masked = Buffer.alloc(payload.length);
  for (let i = 0; i < payload.length; i++) masked[i] = payload[i] ^ mask[i % 4];
  return Buffer.concat([header, mask, masked]);
}

/** Connects to ws://host:port/path. Resolves to { send, close }. */
function connect(host, port, wsPath) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      host,
      port,
      path: wsPath,
      headers: {
        Connection: 'Upgrade',
        Upgrade: 'websocket',
        'Sec-WebSocket-Version': '13',
        'Sec-WebSocket-Key': crypto.randomBytes(16).toString('base64'),
      },
    });
    req.on('error', reject);
    req.on('response', (res) => reject(new Error('WebSocket refused: HTTP ' + res.statusCode)));
    req.end();

    req.on('upgrade', (res, socket) => {
      let buffer = Buffer.alloc(0);
      let fragments = [];
      let nextId = 0;
      const pending = new Map();

      socket.on('data', (chunk) => {
        buffer = Buffer.concat([buffer, chunk]);
        while (buffer.length >= 2) {
          const fin = (buffer[0] & 0x80) !== 0;
          const opcode = buffer[0] & 0x0f;
          let length = buffer[1] & 0x7f;
          let offset = 2;
          if (length === 126) {
            if (buffer.length < 4) return;
            length = buffer.readUInt16BE(2);
            offset = 4;
          } else if (length === 127) {
            if (buffer.length < 10) return;
            length = Number(buffer.readBigUInt64BE(2));
            offset = 10;
          }
          if (buffer.length < offset + length) return; // wait for the rest
          const payload = buffer.subarray(offset, offset + length);
          buffer = buffer.subarray(offset + length);

          if (opcode === 0x8) { socket.end(); return; } // close
          if (opcode === 0x9 || opcode === 0xa) continue; // ping / pong
          fragments.push(payload);
          if (!fin) continue;
          const text = Buffer.concat(fragments).toString();
          fragments = [];

          let message;
          try { message = JSON.parse(text); } catch { continue; }
          if (message.id !== undefined && pending.has(message.id)) {
            pending.get(message.id)(message);
            pending.delete(message.id);
          }
        }
      });

      const send = (method, params = {}) =>
        new Promise((done) => {
          const id = ++nextId;
          pending.set(id, done);
          socket.write(encodeFrame(JSON.stringify({ id, method, params })));
        });

      resolve({ send, close: () => socket.destroy() });
    });
  });
}

module.exports = { connect };
