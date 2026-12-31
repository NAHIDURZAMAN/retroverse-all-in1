/* Online Ludo between separate browsers, through a local copy of the connection
   service (PeerServer). Run: node tools/test/online.js [--shots DIR] */
'use strict';
const { chromium } = require('playwright');
const { PeerServer } = require('peer');
const jsQR = require('jsqr');
const { createServer } = require('../serve');

const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
let passed = 0, failed = 0;
const check = (ok, name) => { if (ok) passed++; else failed++; console.log(`${ok ? '✓' : '✗'} ${name}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = [];

async function main() {
  const web = createServer({});
  await new Promise((r) => web.listen(0, r));
  const broker = await new Promise((resolve) => { const s = PeerServer({ port: 9321, host: '127.0.0.1', path: '/' }, () => resolve(s)); });
  const base = `http://localhost:${web.address().port}/`;
  const ludo = `${base}games/100-courtyard-ludo/index.html`;
  // Without this, Chrome hides local addresses and two browsers on one computer cannot meet.
  const browser = await chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] });
  const player = async (name, size = { width: 390, height: 844 }) => {
    const context = await browser.newContext({ viewport: size, hasTouch: true });
    await context.addInitScript((n) => {
      if (!location.protocol.startsWith('http')) return;
      window.RETRO_PEER = { host: '127.0.0.1', port: 9321, path: '/', secure: false, config: { iceServers: [] } };
      window.RETRO_AWAY_MS = 1500;
      if (!localStorage.getItem('retroverse:platform')) localStorage.setItem('retroverse:platform', JSON.stringify({ version: 1, id: 'RV-TEST', name: n, favourites: {}, plays: {} }));
    }, name);
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
    return page;
  };
  const waitText = (p, text) => p.waitForFunction((t) => document.body.innerText.includes(t), text, { timeout: 45000 });
  const state = (p) => p.evaluate(() => ({ turn: S.turn, phase: S.phase, die: S.die, tokens: JSON.stringify(S.tokens), seats: S.seats.join(), screen: game.state }));
  const noOverflow = (p) => p.evaluate(() => { const o = document.querySelector('.rv-room'); return document.documentElement.scrollWidth <= innerWidth && (!o || o.scrollWidth <= o.clientWidth); });

  // ---- Create, with a password, on a small phone ----
  const host = await player('Asha', { width: 320, height: 568 });
  await host.goto(`${base}index.html`);
  await host.click('text=Create room');
  await waitText(host, 'Create a Ludo room');
  await host.locator('.rv-card select').selectOption('2');
  await host.getByLabel('Password (optional)').fill('mango');
  await host.locator('.rv-card button.primary').click();
  await host.waitForSelector('.rv-code');
  const code = await host.textContent('.rv-code');
  check(/^RV-[2-9A-Z]{5}$/.test(code), `room code ${code}`);
  check(await host.locator('.rv-card button.primary').isDisabled(), 'the host cannot start alone');
  check(await noOverflow(host), 'lobby fits a 320px phone');
  const image = await host.evaluate(() => { const c = document.querySelector('.rv-qr'); return { w: c.width, h: c.height, d: Array.from(c.getContext('2d').getImageData(0, 0, c.width, c.height).data) }; });
  const qr = jsQR(Uint8ClampedArray.from(image.d), image.w, image.h);
  const link = `${base}?room=${code}`;
  check(qr && qr.data === link, `the QR code holds the invitation link (${qr && qr.data})`);
  check((await host.textContent('.rv-link')) === link, 'the same link is shown as text');
  check((await host.getAttribute('.rv-card a', 'href')).includes(encodeURIComponent(link)), 'WhatsApp share carries the link');
  if (shots) await host.screenshot({ path: `${shots}/lobby-host.png`, fullPage: true });

  // ---- Join by invitation link ----
  const guest = await player('Babu');
  await guest.goto(link);
  await waitText(guest, 'This room has a password');
  await guest.getByLabel('Password').fill('wrong');
  await guest.click('.rv-card button.primary');
  await waitText(guest, 'Wrong password.');
  check(true, 'a wrong password is refused');
  await guest.getByLabel('Password').fill('mango');
  await guest.click('.rv-card button.primary');
  await waitText(guest, 'Babu — you');
  await waitText(host, '2 of 2 players');
  check(true, 'the invitation link joins the room, and both lobbies update');
  if (shots) await guest.screenshot({ path: `${shots}/lobby-guest.png`, fullPage: true });
  check(await host.locator('.rv-card button.primary').isDisabled(), 'start waits for Ready');

  // ---- Full room and unknown code ----
  const third = await player('Chitra');
  await third.goto(link);
  await waitText(third, 'password');
  await third.getByLabel('Password').fill('mango');
  await third.click('.rv-card button.primary');
  await waitText(third, 'This room is full.');
  check(true, 'a full room is refused');
  await third.goto(`${base}index.html#/multiplayer`);
  await third.fill('#code', 'xx');
  await third.click('#join button');
  check((await third.textContent('#code-error')).includes('looks like'), 'a short code is rejected');
  await third.fill('#code', 'rv-zzzzz');
  await third.click('#join button');
  await waitText(third, 'Room not found');
  check(true, 'an unknown code says Room not found');

  // ---- Play ----
  await guest.click('text=I am ready');
  await host.waitForFunction(() => !document.querySelector('.rv-card button.primary').disabled);
  await host.click('text=Start game');
  await guest.waitForFunction(() => document.querySelector('.rv-room').hidden && game.state === 'playing');
  check(true, 'both move from the lobby to the board');
  await sleep(500);
  check((await state(guest)).seats === 'human,,human,', 'two players sit in opposite gardens');
  const tap = async (p) => { const b = await p.locator('#game').boundingBox(); await p.mouse.click(b.x + b.width * 64 / 600, b.y + b.height * 660 / 720); };

  await tap(guest); // not their turn
  await guest.keyboard.press('Space');
  await sleep(400);
  check((await state(host)).phase === 'roll', 'a guest cannot roll out of turn');
  await host.keyboard.press('r');
  await host.keyboard.press('Escape');
  check((await state(host)).screen === 'playing', 'a shared game cannot be restarted or paused by one player');

  await host.evaluate(() => { random = () => 0.99; }); // always a six
  await tap(host);
  await guest.waitForFunction(() => S.die === 6 && S.phase === 'choose');
  check(true, 'the roll shows on the other phone');
  await host.keyboard.press('1');
  await guest.waitForFunction(() => S.tokens[0][0] === 0);
  check(true, 'the move shows on the other phone');
  await host.evaluate(() => { random = () => 0.3; }); // a two
  await host.waitForFunction(() => S.phase === 'roll');
  await tap(host);
  await host.waitForFunction(() => S.phase === 'choose' || S.turn === 2);
  if ((await state(host)).phase === 'choose') await host.keyboard.press('1');
  await guest.waitForFunction(() => S.turn === 2 && S.phase === 'roll', null, { timeout: 20000 });
  await tap(guest);
  await host.waitForFunction(() => S.phase !== 'roll' || S.turn === 0);
  check(true, 'the guest rolls on their own turn');
  await sleep(2500);
  const [a, b] = [await state(host), await state(guest)];
  check(a.tokens === b.tokens && a.turn === b.turn, 'both boards are identical');
  if (shots) await guest.screenshot({ path: `${shots}/board-guest.png` });

  // ---- A dropped player comes back ----
  await guest.reload();
  await host.waitForFunction(() => S.seats[2] !== 'human' || true);
  await guest.waitForFunction(() => typeof S !== 'undefined' && document.querySelector('.rv-room') && document.querySelector('.rv-room').hidden && game.state === 'playing', null, { timeout: 30000 });
  await sleep(1000);
  check((await state(guest)).tokens === (await state(host)).tokens && (await state(host)).seats === 'human,,human,', 'a reloaded guest returns to the same seat');
  await guest.context().setOffline(true);
  await guest.goto('about:blank');
  await host.waitForFunction(() => S.seats[2] === 'ai', null, { timeout: 30000 });
  check(true, 'the computer takes over for a player who stays away');
  await guest.context().setOffline(false);
  await guest.goto(link);
  await host.waitForFunction(() => S.seats[2] === 'human', null, { timeout: 30000 });
  await guest.waitForFunction(() => game.state === 'playing' && document.querySelector('.rv-room').hidden, null, { timeout: 30000 });
  check(true, 'and hands the seat back');

  // ---- Winner, match history and rematch ----
  await host.evaluate(() => { S.tokens = [[56, 56, 56, 55], [], [-1, -1, -1, -1], []]; S.turn = 0; S.phase = 'roll'; S.sixes = 0; S.timer = 0; random = () => 0; });
  await tap(host);
  await waitText(host, 'Asha wins!');
  await waitText(guest, 'Asha wins!');
  check(true, 'both see the winner');
  const matches = (p) => p.evaluate(() => RetroStore.load().matches || []);
  check((await matches(host))[0].won === true && (await matches(guest))[0].won === false, 'match history is saved on both phones');
  await host.click('#retry-btn');
  await guest.waitForFunction(() => game.state === 'playing' && S.tokens[0].every((t) => t === -1), null, { timeout: 20000 });
  check(true, 'rematch starts a fresh board for both');

  // ---- Host leaves ----
  await host.close();
  await waitText(guest, 'Reconnecting');
  check(true, 'guests are told when the host disappears');

  // ---- Four players, computer filling a seat ----
  const four = [await player('One'), await player('Two'), await player('Three')];
  await four[0].goto(`${ludo}?create`);
  await waitText(four[0], 'Create a Ludo room');
  await four[0].getByLabel('Computer fills empty places').check();
  await four[0].click('.rv-card button.primary');
  await four[0].waitForSelector('.rv-code');
  const code4 = await four[0].textContent('.rv-code');
  for (const p of four.slice(1)) {
    await p.goto(`${ludo}?room=${code4}`);
    await p.click('text=I am ready');
  }
  await four[0].waitForFunction(() => !document.querySelector('.rv-card button.primary').disabled);
  await four[0].click('text=Start game');
  for (const p of four.slice(1)) await p.waitForFunction(() => game.state === 'playing' && document.querySelector('.rv-room').hidden);
  check((await state(four[2])).seats === 'human,human,human,ai', 'three friends and one computer player');

  check(!errors.length, `no page errors ${errors.slice(0, 4).join(' | ')}`);
  await browser.close();
  broker.close && broker.close();
  web.close();
  console.log(`${failed ? '✗' : '✓'} ${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}
main().catch((e) => { console.log('✗ stopped: ' + e.message.split('\n')[0]); console.log(errors.join('\n')); process.exit(1); });
