/* A tiny MQTT relay for the tests: connect, subscribe, publish, ping. */
'use strict';
const { WebSocketServer } = require('ws');

module.exports = function broker(port) {
  const server = new WebSocketServer({ port, host: '127.0.0.1', handleProtocols: () => 'mqtt' });
  const subs = new Map();
  const count = { published: 0 };
  server.on('connection', (ws) => {
    let buffer = Buffer.alloc(0);
    ws.on('close', () => { for (const set of subs.values()) set.delete(ws); });
    ws.on('message', (data) => {
      buffer = Buffer.concat([buffer, data]);
      for (;;) {
        let n = 0, shift = 0, i = 1;
        for (; ; i++, shift += 7) {
          if (i >= buffer.length) return;
          n += (buffer[i] & 127) * 2 ** shift;
          if (!(buffer[i] & 128)) break;
        }
        const total = i + 1 + n;
        if (buffer.length < total) return;
        const whole = buffer.subarray(0, total), body = buffer.subarray(i + 1, total), type = buffer[0] >> 4;
        buffer = buffer.subarray(total);
        if (type === 1) ws.send(Buffer.from([0x20, 2, 0, 0]));
        else if (type === 8) {
          const topic = body.subarray(4, 4 + body.readUInt16BE(2)).toString();
          if (!subs.has(topic)) subs.set(topic, new Set());
          subs.get(topic).add(ws);
          ws.send(Buffer.from([0x90, 3, body[0], body[1], 0]));
        } else if (type === 3) {
          count.published++;
          const topic = body.subarray(2, 2 + body.readUInt16BE(0)).toString();
          for (const to of subs.get(topic) || []) to.send(whole);
        } else if (type === 12) ws.send(Buffer.from([0xd0, 0]));
      }
    });
  });
  return { count, close: () => server.close() };
};
