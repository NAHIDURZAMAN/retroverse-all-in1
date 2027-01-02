/* Added to every game page: a link back to RetroVerse, and "recently played".
   It sits below the game, so it never covers a board or a control. */
(function () {
  'use strict';
  const dir = decodeURIComponent(location.pathname).split('/').filter((p) => /^\d+-/.test(p)).pop();
  if (!dir) return;
  if (window.RetroStore) window.RetroStore.recordPlay(dir.replace(/^\d+-/, ''));
  // Sound is only set up on the first tap, so this is in place in time.
  document.body.appendChild(Object.assign(document.createElement('script'), { src: '../../platform/loud.js' }));
  const link = document.createElement('a');
  link.href = '../../index.html';
  link.textContent = '← All RetroVerse games';
  link.className = 'rv-home';
  link.style.cssText = 'display:block;flex:none;align-self:center;width:max-content;max-width:100%;margin:12px auto;padding:12px 18px;'
    + 'border:1px solid currentColor;border-radius:10px;color:inherit;font:600 14px/1.4 system-ui,sans-serif;text-decoration:none;';
  document.body.appendChild(link);

  // A room's challenge runs any game, so the online files are added only then.
  if (/[?&]challenge/.test(location.search)) {
    for (const file of ['online/room.js', 'online/challenge-classic.js', 'online/challenge.js']) {
      document.body.appendChild(Object.assign(document.createElement('script'), { src: '../../platform/' + file, async: false }));
    }
  }

  // Small phones: let rows of on-screen buttons wrap instead of running off the screen.
  const rows = new Set([...document.querySelectorAll('.touch-btn')].map((b) => b.parentElement));
  for (const row of rows) { row.style.flexWrap = 'wrap'; row.style.justifyContent = 'center'; row.style.maxWidth = '100%'; }
})();
