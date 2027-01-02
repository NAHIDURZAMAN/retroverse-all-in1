/* Background music for the home pages, made in code, with a few themes to pick
   from. Browsers usually block sound until the visitor's first tap, so it starts
   as soon as the browser allows. The choice (or "off") is remembered.
   The notes stay above about 200 Hz, because phone speakers cannot play lower. */
(function () {
  'use strict';
  const button = document.getElementById('music');
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!button || !Ctx) return;
  const KEY = 'retroverse:music';

  // "C5" -> 523.25
  const hz = (name) => 440 * Math.pow(2, ({ C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 }[name[0]] + 12 * (Number(name.slice(-1)) - 4) + (name.includes('#') ? 1 : 0)) / 12);

  function tone(ctx, out, type, frequency, at, length, loud, attack) {
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(loud, at + (attack || 0.01));
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(out);
    osc.start(at);
    osc.stop(at + length + 0.05);
  }
  function hit(ctx, out, at, length, loud, from) {
    const size = Math.ceil(ctx.sampleRate * length), data = ctx.createBuffer(1, size, ctx.sampleRate);
    const samples = data.getChannelData(0);
    for (let i = 0; i < size; i++) samples[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / size, 3);
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    source.buffer = data;
    filter.type = 'highpass';
    filter.frequency.value = from;
    gain.gain.value = loud;
    source.connect(filter).connect(gain).connect(out);
    source.start(at);
  }

  // Each theme fills one bar starting at `at`; `bar` counts up for ever.
  const THEMES = {
    arcade: { name: '🕹️ Arcade', length: 2, play(ctx, out, at, bar) {
      const tunes = [['E5', 'G5', 'C6', 'G5', 'E5', 'G5', 'A5', 'G5'], ['D5', 'G5', 'B5', 'G5', 'D5', 'G5', 'A5', 'B5'],
        ['C5', 'E5', 'A5', 'E5', 'C5', 'E5', 'G5', 'E5'], ['F5', 'A5', 'C6', 'A5', 'G5', 'E5', 'D5', 'G5']];
      const bass = [['C4', 'G4'], ['B3', 'G4'], ['A3', 'E4'], ['F3', 'C4']][bar % 4];
      tunes[bar % 4].forEach((n, i) => tone(ctx, out, 'square', hz(n), at + i * 0.25, 0.22, 0.09));
      for (let i = 0; i < 4; i++) { tone(ctx, out, 'triangle', hz(bass[i % 2]), at + i * 0.5, 0.4, 0.28); hit(ctx, out, at + i * 0.5 + 0.25, 0.05, 0.12, 5000); }
    } },
    calm: { name: '🌙 Calm', length: 4.8, play(ctx, out, at, bar) {
      const chords = [['A4', 'C5', 'E5'], ['F4', 'A4', 'C5'], ['C5', 'E5', 'G5'], ['G4', 'B4', 'D5']];
      const chord = chords[bar % 4];
      for (const n of chord) tone(ctx, out, 'triangle', hz(n), at, 5.6, 0.13, 1.2);
      [0, 2, 1, 2].forEach((pick, i) => tone(ctx, out, 'sine', hz(chord[pick]) * 2, at + i * 1.2, 1.6, 0.12));
    } },
    beat: { name: '🎧 Chill beat', length: 2.8, play(ctx, out, at, bar) {
      const chords = [['D4', 'F4', 'A4', 'C5'], ['G4', 'B4', 'D5', 'F5'], ['C4', 'E4', 'G4', 'B4'], ['A4', 'C5', 'E5', 'G5']];
      const step = 0.35;
      for (const n of chords[bar % 4]) { tone(ctx, out, 'triangle', hz(n), at, 1.3, 0.11, 0.03); tone(ctx, out, 'triangle', hz(n), at + 5 * step, 0.9, 0.08, 0.03); }
      [0, 3, 4].forEach((i) => tone(ctx, out, 'sine', 210, at + i * step, 0.16, 0.5));
      [2, 6].forEach((i) => hit(ctx, out, at + i * step, 0.14, 0.4, 1800));
      for (let i = 0; i < 8; i++) hit(ctx, out, at + i * step, 0.04, 0.12, 7000);
    } },
    space: { name: '🚀 Space', length: 3.2, play(ctx, out, at, bar) {
      const chords = [['A4', 'E5', 'A5', 'B5', 'C6'], ['F4', 'C5', 'F5', 'A5', 'C6'], ['G4', 'D5', 'G5', 'A5', 'B5'], ['E4', 'B4', 'E5', 'G5', 'B5']];
      const chord = chords[bar % 4];
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1800;
      filter.connect(out);
      [0, 1, 2, 3, 4, 3, 2, 1].forEach((pick, i) => { tone(ctx, filter, 'sawtooth', hz(chord[pick]), at + i * 0.4, 0.7, 0.11); tone(ctx, out, 'sine', hz(chord[pick]), at + i * 0.4 + 0.2, 0.5, 0.05); });
      tone(ctx, out, 'triangle', hz(chord[0]), at, 3.6, 0.16, 0.8);
    } },
    rain: { name: '🌧️ Rainy lo-fi', length: 3.6, play(ctx, out, at, bar) {
      const chords = [['E4', 'G4', 'B4', 'D5'], ['A4', 'C5', 'E5', 'G5'], ['D4', 'F#4', 'A4', 'C5'], ['G4', 'B4', 'D5', 'F#5']];
      const chord = chords[bar % 4];
      chord.forEach((n, i) => tone(ctx, out, 'sine', hz(n), at + i * 0.05, 2.6, 0.14, 0.08));
      for (let i = 0; i < 4; i++) { tone(ctx, out, 'sine', 205, at + i * 0.9, 0.18, 0.35); hit(ctx, out, at + i * 0.9 + 0.45, 0.16, 0.2, 2200); }
      for (let i = 0; i < 24; i++) hit(ctx, out, at + Math.random() * 3.5, 0.02, 0.1, 6000);
      tone(ctx, out, 'triangle', hz(chord[(bar + 2) % 4]) * 2, at + 1.8, 1.2, 0.07, 0.05);
    } },
    island: { name: '🏝️ Island', length: 2.4, play(ctx, out, at, bar) {
      const tunes = [['G5', 'E5', 'C5', 'E5', 'G5', 'A5'], ['A5', 'F5', 'C5', 'F5', 'A5', 'C6'], ['B5', 'G5', 'D5', 'G5', 'B5', 'A5'], ['C6', 'G5', 'E5', 'G5', 'E5', 'D5']];
      const bass = ['C4', 'F4', 'G4', 'C4'][bar % 4];
      [0, 0.3, 0.6, 1.2, 1.5, 1.8].forEach((when, i) => tone(ctx, out, 'sine', hz(tunes[bar % 4][i]), at + when, 0.35, 0.22));
      [0, 0.9, 1.2].forEach((when) => tone(ctx, out, 'triangle', hz(bass), at + when, 0.35, 0.25));
      for (let i = 0; i < 8; i++) hit(ctx, out, at + i * 0.3, 0.05, i % 2 ? 0.14 : 0.06, 6000);
    } },
    dream: { name: '✨ Dream', length: 4, play(ctx, out, at, bar) {
      const chords = [['C5', 'E5', 'G5', 'B5'], ['A4', 'C5', 'E5', 'G5'], ['F4', 'A4', 'C5', 'E5'], ['G4', 'C5', 'D5', 'G5']];
      const chord = chords[bar % 4];
      tone(ctx, out, 'triangle', hz(chord[0]), at, 4.8, 0.18, 1.4);
      [0, 1, 2, 3, 2, 3, 1, 2].forEach((pick, i) => tone(ctx, out, 'sine', hz(chord[pick]) * 2, at + i * 0.5, 1.4, 0.09, 0.02));
    } },
    march: { name: '🎮 Retro hero', length: 2, play(ctx, out, at, bar) {
      const tunes = [['A4', 'A4', 'E5', 'A4', 'G5', 'E5'], ['F4', 'F4', 'C5', 'F4', 'E5', 'C5'], ['G4', 'G4', 'D5', 'G4', 'F5', 'D5'], ['E4', 'G#4', 'B4', 'E5', 'D5', 'B4']];
      const notes = tunes[bar % 4];
      [0, 0.25, 0.5, 1, 1.25, 1.5].forEach((when, i) => tone(ctx, out, 'square', hz(notes[i]), at + when, 0.22, 0.08));
      for (let i = 0; i < 8; i++) tone(ctx, out, 'triangle', hz(notes[0]), at + i * 0.25, 0.16, i % 2 ? 0.12 : 0.24);
      [0.5, 1.5].forEach((when) => hit(ctx, out, at + when, 0.12, 0.28, 2000));
    } }
  };
  const FIRST = 'beat';

  let choice = FIRST, ctx = null, out = null, timer = 0, next = 0, bar = 0, menu = null;
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'off' || Object.prototype.hasOwnProperty.call(THEMES, saved)) choice = saved;
  } catch (e) { /* storage blocked */ }

  // A compressor keeps the louder volume free of crackle.
  function mixer(context) {
    const gain = context.createGain(), squash = context.createDynamicsCompressor();
    gain.gain.value = 0.9;
    gain.connect(squash).connect(context.destination);
    return gain;
  }
  function plan() {
    const theme = THEMES[choice];
    while (theme && next < ctx.currentTime + 1.5) {
      theme.play(ctx, out, next, bar++);
      next += theme.length;
    }
  }
  function stop() {
    clearInterval(timer);
    timer = 0;
    // Closing also drops the notes already planned, so a new theme starts clean.
    if (ctx) ctx.close();
    ctx = null;
  }
  function play() {
    if (choice === 'off' || document.hidden) return;
    if (!ctx) { ctx = new Ctx(); out = mixer(ctx); next = 0; }
    ctx.resume().catch(() => {}); // closed again before it could start
    if (timer) return;
    next = ctx.currentTime + 0.1;
    plan();
    // While the browser still blocks sound the clock stands still, so this plans nothing more.
    timer = setInterval(plan, 300);
  }
  function label() {
    button.textContent = choice === 'off' ? '🔇' : '🔊';
    button.setAttribute('aria-label', choice === 'off' ? 'Music is off. Choose music' : `Music: ${THEMES[choice].name}. Choose music`);
  }
  function closeMenu() {
    if (menu) menu.remove();
    menu = null;
    button.setAttribute('aria-expanded', 'false');
  }
  function choose(id) {
    stop();
    choice = id;
    bar = 0;
    try { localStorage.setItem(KEY, id); } catch (e) { /* storage blocked */ }
    label();
    closeMenu();
    play();
  }
  function openMenu() {
    menu = document.createElement('div');
    menu.className = 'music-menu';
    menu.setAttribute('role', 'group');
    menu.setAttribute('aria-label', 'Music');
    for (const [id, name] of [...Object.entries(THEMES).map(([key, t]) => [key, t.name]), ['off', '🔇 Off']]) {
      const item = document.createElement('button');
      item.type = 'button';
      item.textContent = name;
      item.setAttribute('data-music', id);
      item.setAttribute('aria-pressed', String(id === choice));
      item.addEventListener('click', () => choose(id));
      menu.appendChild(item);
    }
    button.parentNode.appendChild(menu);
    button.setAttribute('aria-expanded', 'true');
  }

  // The button only opens the list, so tapping it can never switch the music off by surprise.
  button.addEventListener('click', () => { if (menu) closeMenu(); else openMenu(); });
  document.addEventListener('click', (e) => { if (menu && !menu.contains(e.target) && !button.contains(e.target)) closeMenu(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });

  // Start at once where the browser allows it, and on the first tap or key everywhere else.
  // Some phones are slow to release sound that was set up before a tap, so the
  // first real tap sets it up afresh.
  let tapped = false;
  const wake = () => {
    if (ctx && ctx.state === 'running') return;
    if (!tapped && navigator.userActivation && navigator.userActivation.isActive) { tapped = true; stop(); bar = 0; }
    play();
  };
  for (const type of ['pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(type, wake, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else play(); });
  window.RetroMusic = { themes: THEMES, mixer, state: () => (ctx ? ctx.state : 'none'), choice: () => choice };
  label();
  play();
})();
