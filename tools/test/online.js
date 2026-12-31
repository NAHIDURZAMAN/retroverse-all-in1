/* Game rooms between separate browsers, through a local copy of the connection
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
// A condition that printed itself instead of showing nothing
const stray = (p) => p.evaluate(() => /(^|\n)(false|undefined|null|\[object [^\]]*\])(\n|$)/.test(document.body.innerText));

async function main() {
  const web = createServer({});
  await new Promise((r) => web.listen(0, r));
  await new Promise((resolve) => { PeerServer({ port: 9321, host: '127.0.0.1', path: '/' }, resolve); });
  const base = `http://localhost:${web.address().port}/`;
  // Without this, Chrome hides local addresses and two browsers on one computer cannot meet.
  const browser = await chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] });
  const player = async (name, size = { width: 390, height: 844 }) => {
    const context = await browser.newContext({ viewport: size, hasTouch: true });
    await context.addInitScript((n) => {
      if (!location.protocol.startsWith('http')) return;
      window.RETRO_PEER = { host: '127.0.0.1', port: 9321, path: '/', secure: false, config: { iceServers: [] } };
      if (!localStorage.getItem('retroverse:platform')) localStorage.setItem('retroverse:platform', JSON.stringify({ version: 1, id: 'RV-TEST', name: n, guest: n !== 'Player', favourites: {}, plays: {} }));
    }, name);
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
    page.on('dialog', (d) => d.accept());
    return page;
  };
  const waitText = (p, text) => p.waitForFunction((t) => document.body.innerText.includes(t), text, { timeout: 45000 });
  const tab = (p, name) => p.locator('nav button', { hasText: name }).click();
  const chat = async (p, text) => { await p.fill('.say input', text); await p.click('.say button'); };
  const fits = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.panel, .log, .offer')].every((e) => e.scrollWidth <= e.clientWidth + 1));
  const board = async (p) => { const h = await p.waitForSelector('iframe'); return h.contentFrame(); };
  const state = (f) => f.evaluate(() => ({ turn: S.turn, phase: S.phase, tokens: JSON.stringify(S.tokens), seats: S.seats.join(), screen: game.state }));
  const playing = async (p) => { const f = await board(p); await f.waitForFunction(() => window.RetroRoom && game.state === 'playing' && game.extra, null, { timeout: 30000 }); return f; };
  const tap = async (p, f) => { const b = await (await f.$('#game')).boundingBox(); await p.mouse.click(b.x + b.width * 64 / 600, b.y + b.height * 660 / 720); };

  // ---- Create a room with a password ----
  const host = await player('Asha', { width: 320, height: 640 });
  await host.goto(`${base}index.html`);
  await host.click('text=Create room');
  await host.getByLabel('Password (optional)').fill('mango');
  await host.click('button.primary');
  await host.waitForSelector('nav');
  const code = new URL(host.url()).searchParams.get('open');
  check(/^RV-[2-9A-Z]{5}$/.test(code), `room code ${code}`);
  await tab(host, 'Members');
  const image = await host.evaluate(() => { const c = document.querySelector('.qr'); return { w: c.width, h: c.height, d: Array.from(c.getContext('2d').getImageData(0, 0, c.width, c.height).data) }; });
  const link = `${base}?room=${code}`;
  const qr = jsQR(Uint8ClampedArray.from(image.d), image.w, image.h);
  check(qr && qr.data === link, 'the QR code holds the invitation link');
  check(await fits(host), 'members tab fits a 320px phone');

  // ---- Join ----
  const guest = await player('Babu');
  await guest.goto(link);
  await waitText(guest, 'This room has a password');
  await guest.getByLabel('Password').fill('wrong');
  await guest.click('button.primary');
  await waitText(guest, 'Wrong password.');
  check(true, 'a wrong password is refused');
  await guest.getByLabel('Password').fill('mango');
  await guest.click('button.primary');
  await waitText(guest, '2 online');
  await waitText(host, '2 online');
  check(true, 'a friend joins by the invitation link');

  const third = await player('Player');
  await third.goto(link);
  await waitText(third, 'Join the room');
  await third.fill('input', 'Chitra');
  await third.click('button.primary');
  await waitText(third, 'This room has a password');
  await third.getByLabel('Password').fill('mango');
  await third.click('button.primary');
  await waitText(third, '3 online');
  check(true, 'a new visitor picks a nickname and joins');

  // ---- Chat ----
  await tab(host, 'Chat');
  await chat(guest, 'Hello, I want to play Ludo');
  await waitText(host, 'I want to play Ludo');
  await waitText(third, 'I want to play Ludo');
  await chat(host, 'Everyone ok?');
  await waitText(guest, 'Everyone ok?');
  check(true, 'chat reaches everyone');
  await chat(third, '<img src=x onerror="window.hacked=1">');
  await waitText(host, '<img src=x');
  check(await host.evaluate(() => !window.hacked && !document.querySelector('.log img')), 'chat text is never run as a page');

  // ---- Favourites and requests ----
  await tab(guest, 'Games');
  await guest.click('[aria-label="Room favourite Ludo"]');
  await tab(third, '♥ Room');
  await waitText(third, 'Ludo');
  check(true, 'the room has its own favourite list, shared by members');
  await guest.click('text=I want to play');
  await waitText(host, 'Babu wants to play Ludo');
  check(true, 'a member can ask to play a game');

  // ---- Choose a game, get ready, play ----
  await tab(host, 'Games');
  await host.locator('.item').getByRole('button', { name: 'Play', exact: true }).click();
  await waitText(guest, 'Play Ludo?');
  check(await host.locator('.offer button.primary').isDisabled(), 'the game cannot start until someone else is ready');
  await guest.click("text=Yes, I'm ready");
  await waitText(host, 'Ready (2/4): Asha, Babu');
  check(await fits(host), 'ready card fits a 320px phone');
  check(!await stray(host) && !await stray(guest), 'no stray words on screen');
  if (shots) { await host.screenshot({ path: `${shots}/room-ready.png` }); await guest.screenshot({ path: `${shots}/room-chat.png` }); }
  await host.click('text=Start game');
  const hf = await playing(host), gf = await playing(guest), tf = await playing(third);
  await gf.waitForFunction(() => S.seats.join() === 'human,,human,');
  check(true, 'the two ready players get the board; the third watches');
  await tap(guest, gf);
  await sleep(500);
  check((await state(hf)).phase === 'roll', 'a guest cannot roll out of turn');
  await hf.evaluate(() => { random = () => 0.99; });
  await tap(host, hf);
  await gf.waitForFunction(() => S.phase === 'choose');
  await tap(third, tf);
  await tf.waitForFunction(() => S.tokens[0][0] === 0);
  check((await state(gf)).tokens === (await state(hf)).tokens, 'players and watcher see the same board');

  // ---- Chat while playing ----
  await guest.click('.bar >> text=Chat');
  await chat(guest, 'Nice move!');
  await waitText(host, 'Chat (1)');
  await host.click('.bar >> text=Chat');
  await waitText(host, 'Nice move!');
  check(true, 'players can chat during the game');
  if (shots) await guest.screenshot({ path: `${shots}/room-playing.png` });

  // ---- A player reloads ----
  await guest.reload();
  const gf2 = await playing(guest);
  await gf2.waitForFunction(() => S.tokens[0][0] === 0 && S.seats.join() === 'human,,human,', null, { timeout: 30000 });
  check(true, 'a reloaded player comes back to the same game');

  // ---- Winner, then back to the room ----
  await hf.evaluate(() => { S.tokens = [[56, 56, 56, 55], [], [-1, -1, -1, -1], []]; S.turn = 0; S.phase = 'roll'; S.sixes = 0; S.timer = 0; random = () => 0; });
  await host.click('.bar >> text=Hide chat');
  await tap(host, hf);
  await gf2.waitForFunction(() => document.body.innerText.includes('Asha wins!'), null, { timeout: 20000 });
  check(true, 'everyone sees the winner');
  await host.click('.bar >> text=End game');
  await guest.waitForFunction(() => !document.querySelector('iframe'));
  await waitText(guest, 'Everyone ok?');
  check(true, 'after the game all are back in the same room, chat kept');

  // ---- More than one room, and reopening ----
  const other = await player('Dipu');
  await other.goto(`${base}room.html?create`);
  await other.click('button.primary');
  await other.waitForSelector('nav');
  const code2 = new URL(other.url()).searchParams.get('open');
  await guest.goto(`${base}?room=${code2}`);
  await waitText(guest, '2 online');
  await guest.goto(`${base}index.html#/multiplayer`);
  check(await guest.locator('.list li', { hasText: 'RV-' }).count() === 2, 'My rooms lists both rooms');
  await host.goto(`${base}index.html#/multiplayer`);
  await waitText(third, 'Reconnecting');
  check(true, 'members are told when the creator leaves');
  await host.locator('.list li', { hasText: code }).locator('a').click();
  await host.waitForSelector('nav');
  await waitText(host, 'Everyone ok?');
  await waitText(third, '2 online');
  await tab(host, '♥ Room');
  await waitText(host, 'Ludo');
  check(true, 'the creator reopens the room with its chat, favourites and members');

  check(!errors.length, `no page errors ${errors.slice(0, 4).join(' | ')}`);
  await browser.close();
  web.close();
  console.log(`${failed ? '✗' : '✓'} ${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}
main().catch((e) => { console.log('✗ stopped: ' + e.message.split('\n')[0] + ' @' + (e.stack.match(/online\.js:\d+/g) || []).join(' ')); console.log(errors.join('\n')); process.exit(1); });
