/* Challenge mode: everyone in the room plays the same level on their own device
   and sends back the result. Works with every game built on the shared shell
   (startLevel / endLevel). Nothing is saved to the player's own progress. */
(function () {
  'use strict';
  if (!window.RetroRoom || !/[?&]challenge/.test(location.search)) return;
  /* "random" belongs to the game; it is only assigned here. */
  /* eslint-disable no-global-assign, no-unused-vars */
  /* global game, startLevel, makeRandom, random */

  window.RetroRoom.register({
    start(connection) {
      const { level, seed } = connection.challenge;
      const index = level - 1;
      const finishRules = window.endLevel;
      let sent = false, begun = 0;

      // One try each: no restart, quit or next level.
      document.head.appendChild(Object.assign(document.createElement('style'), {
        textContent: '#restart-btn, #quit-btn, #next-btn, #retry-btn, #result-back { display: none !important; }',
      }));
      window.addEventListener('keydown', (e) => { if (['r', 'R', 'Escape'].includes(e.key)) e.stopImmediatePropagation(); }, true);
      window.saveProgress = () => {};
      window.endLevel = (result) => {
        const counts = game.state === 'playing' && game.level === index && !sent;
        finishRules(result);
        if (!counts) return;
        sent = true;
        window.RetroRoom.result({ stars: result.stars, score: Math.round(result.score || 0), time: Math.round((Date.now() - begun) / 1000) });
      };
      // The same seed gives everyone the same luck, where the game allows it.
      if (typeof makeRandom === 'function') random = makeRandom(seed);
      begun = Date.now();
      startLevel(index);
    },
    hostReceive() {},
    receive() {},
    away() {},
    back() {},
  });
})();
