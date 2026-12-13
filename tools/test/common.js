// Shared test helpers (injected before each game's tests)
window.T = { out: [], fails: 0 };
window.ok = (cond, msg) => { T.out.push((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) T.fails++; };
window.sleep = ms => new Promise(r => setTimeout(r, ms));
window.pressKey = (k, target) => (target || document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
window.press = (k, target) => (target || document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
window.clickEl = el => el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
window.finish = () => {
  ok(window.__errors.length === 0, 'no console errors ' + window.__errors.join(' | '));
  const pre = document.createElement('pre'); pre.id = 'results';
  pre.style.cssText = 'position:fixed;inset:0;z-index:999;background:#fff;color:#000;font:12px monospace;margin:0;overflow:auto';
  pre.textContent = T.out.join('\n') + `\nSUMMARY: ${T.out.length - T.fails} passed, ${T.fails} failed`;
  document.body.appendChild(pre);
};
