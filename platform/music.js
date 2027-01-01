/* A soft background tune for the home pages, made in code. Browsers only allow
   sound after a tap, so it starts on the first one. The button in the header
   turns it off, and that choice is remembered. */
(function () {
  'use strict';
  const button = document.getElementById('music');
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!button || !Ctx) return;
  const KEY = 'retroverse:music';
  let on = true, ctx = null, out = null, timer = 0, next = 0, step = 0;
  try { on = localStorage.getItem(KEY) !== 'off'; } catch (e) { /* storage blocked */ }

  // Four gentle chords, as frequencies.
  const CHORDS = [[220, 261.63, 329.63], [174.61, 220, 261.63], [261.63, 329.63, 392], [196, 246.94, 293.66]];
  const LENGTH = 4.8;
  function note(frequency, at, length, loud, type) {
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(loud, at + Math.min(1.2, length / 3));
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(out);
    osc.start(at);
    osc.stop(at + length + 0.1);
  }
  function plan() {
    while (next < ctx.currentTime + 2) {
      const chord = CHORDS[step++ % CHORDS.length];
      for (const f of chord) note(f / 2, next, LENGTH + 1, 0.05, 'sine');
      [0, 1.2, 2.4, 3.6].forEach((beat) => note(chord[Math.floor(Math.random() * 3)] * 2, next + beat, 1.4, 0.022, 'triangle'));
      next += LENGTH;
    }
  }
  function play() {
    if (!ctx) {
      ctx = new Ctx();
      out = ctx.createGain();
      out.gain.value = 0.6;
      out.connect(ctx.destination);
    }
    ctx.resume();
    if (timer) return;
    next = Math.max(next, ctx.currentTime + 0.1);
    plan();
    timer = setInterval(plan, 500);
  }
  function stop() {
    clearInterval(timer);
    timer = 0;
    if (ctx) ctx.suspend();
  }
  function label() {
    button.textContent = on ? '🔊' : '🔇';
    button.setAttribute('aria-pressed', String(on));
    button.setAttribute('aria-label', on ? 'Turn background sound off' : 'Turn background sound on');
  }

  button.addEventListener('click', () => {
    on = !on;
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) { /* storage blocked */ }
    label();
    if (on) play(); else stop();
  });
  const first = (e) => {
    if (button.contains(e.target)) return;
    document.removeEventListener('click', first, true);
    document.removeEventListener('keydown', first, true);
    if (on) play();
  };
  document.addEventListener('click', first, true);
  document.addEventListener('keydown', first, true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop(); else if (on && ctx) play();
  });
  label();
})();
