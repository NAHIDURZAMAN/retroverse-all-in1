/* Connects a game to the room page (room.html) that holds it in a frame.
   A game plugs in with RetroRoom.register({ ... }); see ludo.js. */
(function () {
  'use strict';
  const params = new URLSearchParams(location.search);
  // Old links that pointed at a game go to the room page.
  if (params.has('create') || params.has('room')) {
    const code = params.get('room');
    location.replace('../../room.html' + (code ? `?room=${encodeURIComponent(code)}` : '?create'));
    return;
  }
  if (!params.has('embedded') || window.parent === window) return;

  const post = (msg) => window.parent.postMessage(Object.assign({ rv: 1 }, msg), location.origin);
  window.RetroRoom = {
    register(game) {
      let started = false;
      window.addEventListener('message', (e) => {
        const msg = e.data;
        if (e.source !== window.parent || e.origin !== location.origin || !msg || msg.rv !== 1) return;
        if (msg.t === 'start' && !started) {
          started = true;
          document.querySelectorAll('.rv-home').forEach((a) => a.remove());
          game.start({ room: msg.room, seat: msg.seat, host: msg.host, bots: msg.bots, challenge: msg.challenge, send: (data, to) => post({ t: 'send', data, to }) });
        } else if (!started) return;
        else if (msg.t === 'receive') game.receive(msg.data);
        else if (msg.t === 'receive-host') game.hostReceive(msg.seat, msg.data);
        else if (msg.t === 'away') game.away(msg.seat);
        else if (msg.t === 'back') game.back(msg.seat);
      });
      post({ t: 'loaded' });
    },
    leave: () => post({ t: 'back' }),
    status: (text) => post({ t: 'status', text }),
    result: (result) => post({ t: 'result', result }),
    // The phone running a table says how the game ended, for the room chat.
    over: (text) => post({ t: 'over', text }),
  };
})();
