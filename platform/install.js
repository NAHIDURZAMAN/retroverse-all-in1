/* The "Install app" button. Android/desktop Chrome can install directly;
   iPhone Safari has no install button, so it gets the steps instead. */
(function () {
  'use strict';
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
  if (window.matchMedia('(display-mode: standalone)').matches || navigator.standalone) return;

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn ghost install';
  button.textContent = '📲 Install app';
  let prompt = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e; });
  window.addEventListener('appinstalled', () => button.remove());
  button.addEventListener('click', async () => {
    if (prompt) {
      const asked = prompt;
      prompt = null;
      asked.prompt();
      await asked.userChoice;
      return;
    }
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    window.alert(ios ? 'To install: tap the Share button, then "Add to Home Screen".'
      : 'To install: open the browser menu (⋮), then tap "Install app" or "Add to Home screen".');
  });
  document.querySelector('.top').appendChild(button);
})();
