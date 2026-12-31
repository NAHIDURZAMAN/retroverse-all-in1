/* Challenge mode: everyone in the room plays the same level on their own device
   and sends back the result. Works with every game built on the shared shell
   (startLevel / endLevel). Nothing is saved to the player's own progress. */
(function () {
  'use strict';
  if (!window.RetroRoom || !/[?&]challenge/.test(location.search)) return;
  /* "random" belongs to the game; it is only assigned here. */
  /* eslint-disable no-global-assign */
  /* global game, startLevel, makeRandom, random */

  // One try each: hide every way of restarting or moving to another level.
  const HIDE = ['restart-btn', 'quit-btn', 'quit', 'next-btn', 'retry-btn', 'replay-btn', 'again-btn', 'result-back', 'new-btn', 'watch-btn',
    'levels-btn', 'levels-btn-2', 'levels-nav-btn', 'menu-btn', 'menu-btn-2', 'free-btn', 'next-event-btn',
    'pause-restart-btn', 'pause-levels-btn', 'pause-levels', 'pause-quit', 'pause-quit-btn',
    'result-levels', 'result-menu', 'result-levels-btn', 'result-menu-btn', 'results-levels-btn', 'results-menu-btn']
    .map((id) => `#${id}`).concat('[data-action="restart"]', '[data-action="menu"]', '[data-action="quit"]').join(', ');

  function begin(connection) {
    const { level, seed } = connection.challenge;
    let sent = false;
    const begun = Date.now();
    const report = (r) => {
      if (sent) return;
      sent = true;
      window.RetroRoom.result({ stars: r.stars, score: Math.round(r.score || 0), time: Math.round((Date.now() - begun) / 1000) });
    };
    document.head.appendChild(Object.assign(document.createElement('style'), { textContent: `${HIDE} { display: none !important; }` }));
    window.addEventListener('keydown', (e) => { if (['r', 'R', 'Escape'].includes(e.key)) e.stopImmediatePropagation(); }, true);
    // Nothing played here is saved to the player's own progress.
    Storage.prototype.setItem = () => {};

    const folder = (location.pathname.match(/\/games\/\d+-([a-z0-9-]+)\//) || [])[1];
    const classic = (window.RETRO_CLASSIC || {})[folder];
    if (classic) {
      // The same seed gives everyone the same luck, where the game allows it.
      let a = seed >>> 0;
      Math.random = () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      if (typeof random === 'function' && String(random).includes('[native code]')) random = Math.random;
      const go = () => {
        if (classic.ready && !classic.ready()) { setTimeout(go, 200); return; }
        classic.start(level);
        const poll = setInterval(() => {
          const r = classic.result();
          if (r) { clearInterval(poll); report(r); }
        }, 200);
      };
      go();
      return;
    }
    const index = level - 1;
    const finishRules = window.endLevel;
    window.saveProgress = () => {};
    window.endLevel = (result) => {
      const counts = game.state === 'playing' && game.level === index && !sent;
      finishRules(result);
      if (counts) report(result);
    };
    if (typeof makeRandom === 'function') random = makeRandom(seed);
    startLevel(index);
  }

  window.RetroRoom.register({
    start: begin,
    hostReceive() {},
    receive() {},
    away() {},
    back() {},
  });
})();
