/* The party engine. A game describes its rules; this file does the rest:
   the room connection, touch and keyboard controls, scaling and syncing.

   The host's device runs the rules. Everyone else sends their controls and
   draws the state the host sends back, so the state must be plain JSON.

   Arena.game({
     id, width, height,                 // size of the world, in drawing units
     controls: { stick: true, buttons: [{ id: 'a', label: 'Fire', key: ' ' }] },
     help: 'one short line',
     setup(n, api) -> state,            // n players
     step(state, dt, inputs, api),      // host only, 30 times a second
     draw(c, state, seat, api),         // every device; seat is -1 for a watcher
     status(state, seat, names) -> text,
     camera(state, seat) -> { x, y, w, h },   // optional: part of the world to show
     choices(state, seat) -> [{ id, label }], // optional: buttons under the game
     secret(state, seat) -> object,     // optional: only that player receives it (api.secret)
     publicState(state) -> object,      // optional: hide things from the others
     bot(state, seat, api) -> input,    // controls for a player who has left
   })
   inputs[seat] = { x, y (stick, -1..1), a, b, c (button held), pressed: { a: true },
                    taps: [{ x, y }], choice: ['id'] }
   End a game by setting state.winner (a seat, an array of seats, or -1 for a draw). */
(function () {
  'use strict';
  const COLOURS = ['#f0569b', '#5ee7e0', '#ffd479', '#8b5cf6', '#5ee76f', '#ff8c42', '#4aa3ff', '#ff5d5d', '#c4f04a', '#f6f4ff'];
  const $ = (id) => document.getElementById(id);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const emptyInput = () => ({ x: 0, y: 0, a: false, b: false, c: false, pressed: {}, taps: [], choice: [] });

  function game(spec) {
    const canvas = $('board'), c = canvas.getContext('2d');
    let net = null, names = [], state = null, mine = null, synced = false, view = { x: 0, y: 0, w: spec.width, h: spec.height, scale: 1, ox: 0, oy: 0 };
    let inputs = [], timer = null, last = 0, sentAt = 0, choiceKey = '';
    const away = new Set();
    const local = { x: 0, y: 0, a: false, b: false, c: false, pressed: {}, taps: [], choice: [] };

    const api = {
      W: spec.width, H: spec.height, colours: COLOURS,
      get names() { return names; },
      get secret() { return mine; },
      get time() { return performance.now() / 1000; },
      random: (a = 0, b = 1) => a + Math.random() * (b - a),
      int: (n) => Math.floor(Math.random() * n),
      clamp,
      dist: (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
      circle(ctx, x, y, r, fill) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); },
      text(ctx, str, x, y, size = 24, fill = '#fff', align = 'center') {
        ctx.font = `800 ${size}px system-ui, sans-serif`;
        ctx.textAlign = align;
        ctx.textBaseline = 'middle';
        ctx.fillStyle = fill;
        ctx.fillText(str, x, y);
      },
    };

    /* ---------- Controls ---------- */
    const controls = spec.controls || {};
    const buttons = controls.buttons || [];
    const keysDown = new Set();
    let stickPointer = null;
    function keyStick() {
      if (stickPointer !== null) return;
      const has = (...k) => k.some((key) => keysDown.has(key));
      local.x = (has('ArrowRight', 'd') ? 1 : 0) - (has('ArrowLeft', 'a') ? 1 : 0);
      local.y = (has('ArrowDown', 's') ? 1 : 0) - (has('ArrowUp', 'w') ? 1 : 0);
    }
    function press(id, down) {
      if (down && !local[id]) local.pressed[id] = true;
      local[id] = down;
      flush(true);
    }
    function buildControls() {
      const pad = $('pad');
      pad.hidden = !controls.stick && !buttons.length;
      if (controls.stick) {
        const stick = $('stick'), knob = stick.firstElementChild;
        stick.hidden = false;
        const move = (e) => {
          const r = stick.getBoundingClientRect(), max = r.width / 2;
          let dx = e.clientX - (r.left + max), dy = e.clientY - (r.top + max);
          const d = Math.hypot(dx, dy);
          if (d > max) { dx *= max / d; dy *= max / d; }
          local.x = Math.abs(dx) < max * 0.18 ? 0 : Math.round(dx / max * 100) / 100;
          local.y = Math.abs(dy) < max * 0.18 ? 0 : Math.round(dy / max * 100) / 100;
          knob.style.transform = `translate(${dx}px, ${dy}px)`;
          flush();
        };
        const end = (e) => {
          if (e.pointerId !== stickPointer) return;
          stickPointer = null;
          local.x = local.y = 0;
          knob.style.transform = '';
          flush(true);
        };
        stick.addEventListener('pointerdown', (e) => { stickPointer = e.pointerId; stick.setPointerCapture(e.pointerId); move(e); });
        stick.addEventListener('pointermove', (e) => { if (e.pointerId === stickPointer) move(e); });
        stick.addEventListener('pointerup', end);
        stick.addEventListener('pointercancel', end);
      }
      for (const b of buttons) {
        const el = Object.assign(document.createElement('button'), { type: 'button', textContent: b.label, className: 'act' });
        el.dataset.id = b.id;
        el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); press(b.id, true); });
        for (const type of ['pointerup', 'pointercancel']) el.addEventListener(type, () => press(b.id, false));
        el.addEventListener('contextmenu', (e) => e.preventDefault());
        $('acts').appendChild(el);
      }
      window.addEventListener('keydown', (e) => {
        const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        const b = buttons.find((x) => x.key === key);
        if (b) { e.preventDefault(); if (!e.repeat) press(b.id, true); return; }
        if (!controls.stick) return;
        keysDown.add(key);
        keyStick();
        if (key.startsWith('Arrow')) e.preventDefault();
        flush();
      });
      window.addEventListener('keyup', (e) => {
        const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        const b = buttons.find((x) => x.key === key);
        if (b) { press(b.id, false); return; }
        if (keysDown.delete(key)) { keyStick(); flush(true); }
      });
      canvas.addEventListener('pointerdown', (e) => {
        const r = canvas.getBoundingClientRect();
        const x = (e.clientX - r.left - view.ox) / view.scale + view.x, y = (e.clientY - r.top - view.oy) / view.scale + view.y;
        local.taps.push({ x: Math.round(x), y: Math.round(y) });
        flush(true);
      });
    }

    /* Send this device's controls to the host. */
    let flushAt = 0, lastSent = '';
    function flush(now) {
      if (!net || net.seat < 0 || net.host) return;
      const t = performance.now();
      if (!now && t - flushAt < 50) return;
      const text = JSON.stringify(local);
      if (text === lastSent && !local.taps.length && !local.choice.length) return;
      flushAt = t;
      lastSent = text;
      net.send({ a: 'input', input: JSON.parse(text) });
      local.pressed = {};
      local.taps = [];
      local.choice = [];
    }
    /* Merge controls that arrive (a press must not be lost between two steps). */
    function take(seat, from) {
      const to = inputs[seat];
      if (!to || !from) return;
      to.x = clamp(Number(from.x) || 0, -1, 1);
      to.y = clamp(Number(from.y) || 0, -1, 1);
      for (const k of ['a', 'b', 'c']) to[k] = !!from[k];
      for (const k of Object.keys(from.pressed || {})) if (['a', 'b', 'c'].includes(k)) to.pressed[k] = true;
      if (Array.isArray(from.taps)) to.taps.push(...from.taps.slice(0, 5).filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y)));
      if (Array.isArray(from.choice)) to.choice.push(...from.choice.slice(0, 3).map(String));
    }

    /* ---------- Host ---------- */
    let told = false;
    function publish() {
      const done = state.winner !== undefined && state.winner !== null;
      if (done && !told) {
        const winners = [].concat(state.winner).filter((w) => w >= 0).map((w) => names[w]);
        window.RetroRoom.over(winners.length ? `${winners.join(' & ')} won` : 'a draw');
      }
      told = done;
      const shared = spec.publicState ? spec.publicState(state) : state;
      net.send({ k: 'state', s: shared });
      if (spec.secret) {
        names.forEach((n, seat) => {
          const s = spec.secret(state, seat);
          if (seat === net.seat) mine = s; else net.send({ k: 'secret', s }, seat);
        });
      }
    }
    function step(dt) {
      if (state.winner === undefined || state.winner === null) {
        take(net.seat, local);
        local.pressed = {};
        local.taps = [];
        local.choice = [];
        for (const seat of away) if (spec.bot) Object.assign(inputs[seat], emptyInput(), spec.bot(state, seat, api));
        spec.step(state, dt, inputs, api);
        for (const i of inputs) { i.pressed = {}; i.taps = []; i.choice = []; }
      }
    }
    function newMatch() {
      inputs = names.map(emptyInput);
      state = spec.setup(names.length, api);
      publish();
    }
    function tick() {
      const now = performance.now();
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      step(dt);
      if (now - sentAt > 55) { sentAt = now; publish(); }
    }

    /* ---------- Drawing ---------- */
    function frame() {
      requestAnimationFrame(frame);
      if (!state) return;
      const box = canvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(box.width * dpr) || canvas.height !== Math.round(box.height * dpr)) {
        canvas.width = Math.round(box.width * dpr);
        canvas.height = Math.round(box.height * dpr);
      }
      const seat = net.seat;
      const cam = spec.camera ? spec.camera(state, seat, api) : { x: 0, y: 0, w: spec.width, h: spec.height };
      const scale = Math.min(box.width / cam.w, box.height / cam.h);
      view = { x: cam.x, y: cam.y, scale, ox: (box.width - cam.w * scale) / 2, oy: (box.height - cam.h * scale) / 2 };
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, box.width, box.height);
      c.save();
      c.translate(view.ox, view.oy);
      c.scale(scale, scale);
      c.beginPath();
      c.rect(0, 0, cam.w, cam.h);
      c.clip();
      c.translate(-cam.x, -cam.y);
      spec.draw(c, state, seat, api);
      c.restore();
      const over = state.winner !== undefined && state.winner !== null;
      let text = spec.status ? spec.status(state, seat, names, api) : '';
      if (over) {
        const winners = [].concat(state.winner).filter((w) => w >= 0);
        text = winners.length ? `🏆 ${winners.map((w) => (w === seat ? 'You' : names[w])).join(' & ')} ${winners.length > 1 || winners[0] === seat ? 'win' : 'wins'}!` : 'A draw!';
      }
      if ($('title').textContent !== text) $('title').textContent = text;
      $('again').hidden = !(over && net.host);
      const choices = !over && seat >= 0 && spec.choices ? spec.choices(state, seat, api) : [];
      const key = JSON.stringify(choices);
      if (key !== choiceKey) {
        choiceKey = key;
        $('choices').replaceChildren(...choices.map((ch) => Object.assign(document.createElement('button'), {
          type: 'button', textContent: ch.label, disabled: !!ch.disabled, className: ch.on ? 'on' : '',
          onclick: () => { local.choice.push(String(ch.id)); flush(true); },
        })));
      }
      if (!net.host) flush();
    }

    window.RetroRoom.register({
      start(connection) {
        net = connection;
        names = net.room.seats.map((p) => p.name);
        $('help').textContent = spec.help || '';
        net.room.seats.forEach((p, seat) => { if (p.bot) away.add(seat); });
        buildControls();
        requestAnimationFrame(frame);
        if (net.host) {
          newMatch();
          last = performance.now();
          timer = setInterval(tick, 33);
          $('again').onclick = () => { newMatch(); };
          window.Arena.debug = { get state() { return state; }, inputs: () => inputs, run(seconds, drive) {
            clearInterval(timer);
            for (let i = 0; i < seconds * 30 && (state.winner === undefined || state.winner === null); i++) { if (drive) drive(inputs, state); step(1 / 30); }
            publish();
            last = performance.now();
            timer = setInterval(tick, 33);
          } };
          return;
        }
        const ask = () => { if (!synced) { net.send({ a: 'sync' }); setTimeout(ask, 1500); } };
        ask();
      },
      hostReceive(seat, msg) {
        if (!msg) return;
        if (msg.a === 'sync') publish();
        else if (msg.a === 'input' && seat >= 0) { away.delete(seat); take(seat, msg.input); }
      },
      receive(msg) {
        if (msg.k === 'state') { state = msg.s; synced = true; } else if (msg.k === 'secret') mine = msg.s;
      },
      away(seat) { away.add(seat); if (inputs[seat]) inputs[seat] = emptyInput(); },
      back(seat) { away.delete(seat); publish(); },
    });
  }

  window.Arena = { game, COLOURS };
  /* Load the game named in the address. */
  const id = new URLSearchParams(location.search).get('g') || '';
  if (/^[a-z0-9-]+$/.test(id) && window.RetroRoom) document.body.appendChild(Object.assign(document.createElement('script'), { src: `games/${id}.js` }));
})();
