/* global pawnSpot */
/* Game rooms between separate browsers, through a local copy of the connection
   service (PeerServer). Run: node tools/test/online.js [--shots DIR] */
'use strict';
const { chromium } = require('playwright');
const { PeerServer } = require('peer');
const relayBroker = require('./relay-broker');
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
  const relay = relayBroker(9322);
  await new Promise((resolve) => { PeerServer({ port: 9321, host: '127.0.0.1', path: '/' }, resolve); });
  const base = `http://localhost:${web.address().port}/`;
  // Without this, Chrome hides local addresses and two browsers on one computer cannot meet.
  const browser = await chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] });
  const player = async (name, size = { width: 390, height: 844 }) => {
    const context = await browser.newContext({ viewport: size, hasTouch: true });
    await context.addInitScript((n) => {
      if (!location.protocol.startsWith('http')) return;
      window.RETRO_PEER = { host: '127.0.0.1', port: 9321, path: '/', secure: false, config: { iceServers: [] } };
      window.RETRO_RELAY = ['ws://127.0.0.1:9322'];
      window.RETRO_CLOSE_MS = 4000;
      window.RETRO_TURN_MS = 600000; // the test sets the board up by hand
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
  const fits = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.panel, .log, .offer, .log .card')].every((e) => e.scrollWidth <= e.clientWidth + 1));
  const board = async (p) => { const h = await p.waitForSelector('iframe'); return h.contentFrame(); };
  const state = (f) => f.evaluate(() => ({ turn: S.turn, phase: S.phase, tokens: JSON.stringify(S.tokens), seats: S.seats.join(), screen: game.state }));
  const playing = async (p) => { const f = await board(p); await f.waitForFunction(() => window.RetroRoom && game.state === 'playing' && game.extra, null, { timeout: 30000 }); return f; };
  const tap = async (p, f, x = 64, y = 660) => { const b = await (await f.$('#game')).boundingBox(); await p.mouse.click(b.x + b.width * x / 600, b.y + b.height * y / 840); };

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
  check(await host.evaluate(() => !window.hacked && ![...document.querySelectorAll('.log img')].some((i) => !i.closest('.face'))), 'chat text is never run as a page');

  await tab(host, 'Members');
  check(await host.locator('.item .face.on').count() === 3, 'every member who is here has a green ball');
  await tab(host, 'Chat');

  // ---- Favourites and requests ----
  await tab(guest, 'Games');
  await guest.click('[aria-label="Room favourite Ludo"]');
  await tab(third, '♥ Room');
  await waitText(third, 'Ludo');
  check(true, 'the room has its own favourite list, shared by members');
  // ---- Anyone opens a table; the invitation appears in the chat ----
  await tab(host, 'Games');
  await host.locator('.item', { hasText: 'Ludo' }).getByRole('button', { name: 'Play', exact: true }).click();
  await tab(guest, 'Chat');
  await guest.waitForSelector('.log .card');
  check((await guest.textContent('.log .card')).includes('Ludo'), 'opening a table puts an invitation in the chat');
  check((await host.textContent('.offer')).includes('computer player'), 'until someone joins, a computer player fills the place');
  await guest.locator('.log .card').getByRole('button', { name: 'Join' }).click();
  await waitText(host, 'Players (2/4): Asha, Babu');
  check(await fits(host) && await fits(guest), 'the table box and card fit the phones');
  check(!await stray(host) && !await stray(guest), 'no stray words on screen');
  if (shots) { await host.screenshot({ path: `${shots}/room-ready.png` }); await guest.screenshot({ path: `${shots}/room-chat.png` }); }
  await host.click('text=Start game');
  const hf = await playing(host), gf = await playing(guest);
  await tab(third, 'Chat');
  await third.locator('.strip').getByRole('button', { name: 'Watch' }).click();
  const tf = await playing(third);
  await gf.waitForFunction(() => S.seats.join() === 'human,,human,');
  check(true, 'the two ready players get the board; the third watches');
  await tap(guest, gf);
  await sleep(500);
  check((await state(hf)).phase === 'roll', 'a guest cannot roll out of turn');
  await hf.evaluate(() => { random = () => 0.99; });
  await tap(host, hf);
  await gf.waitForFunction(() => S.phase === 'choose');
  await tap(third, tf);
  check((await state(hf)).phase === 'choose', 'a pawn waits for its own player to tap it');
  await hf.waitForFunction(() => S.phase === 'choose');
  const spot = await hf.evaluate(() => pawnSpot(0, 0));
  await tap(host, hf, spot.x, spot.y);
  await tf.waitForFunction(() => S.tokens[0][0] === 0);
  check((await state(gf)).tokens === (await state(hf)).tokens, 'players and watcher see the same board');

  // ---- Chat while playing ----
  await chat(guest, 'Nice move!');
  await waitText(host, 'Nice move!');
  await waitText(third, 'Nice move!');
  check(true, 'players and the watcher share the table chat');
  await host.click('.chattabs >> text=Room chat');
  check(!(await host.textContent('.log')).includes('Nice move!'), 'table chat stays out of the room chat');
  await chat(host, 'Hello room');
  await guest.waitForSelector('.chattabs >> text=Room chat (1)');
  check(true, 'new room messages are counted during a game');
  await host.click('.chattabs >> text=Table chat');
  if (shots) await guest.screenshot({ path: `${shots}/room-playing.png` });

  // ---- A player reloads ----
  await guest.reload();
  const gf2 = await playing(guest);
  await gf2.waitForFunction(() => S.tokens[0][0] === 0 && S.seats.join() === 'human,,human,', null, { timeout: 30000 });
  check(true, 'a reloaded player comes back to the same game');

  // ---- Winner, then back to the room ----
  await hf.evaluate(() => { S.tokens = [[56, 56, 56, 55], [], [-1, -1, -1, -1], []]; S.turn = 0; S.phase = 'roll'; S.sixes = 0; S.timer = 0; random = () => 0; });
  await tap(host, hf);
  await hf.waitForFunction(() => S.phase === 'choose');
  const last = await hf.evaluate(() => pawnSpot(0, 3));
  await tap(host, hf, last.x, last.y);
  await gf2.waitForFunction(() => document.body.innerText.includes('Asha wins!'), null, { timeout: 20000 });
  check(true, 'everyone sees the winner');
  await third.waitForSelector('.chattabs button:has-text("Room chat (")', { timeout: 20000 });
  await third.click('.chattabs >> text=Room chat');
  await waitText(third, 'Asha won');
  check(true, 'the result is posted for the room');
  await host.click('.bar >> text=End game');
  await guest.waitForFunction(() => !document.querySelector('iframe'));
  await tab(guest, 'Chat');
  await waitText(guest, 'Everyone ok?');
  check(true, 'after the game all are back in the same room, chat kept');

  // ---- Tic Tac Toe, Connect Four and Chess between two players ----
  const join = async (p) => { await tab(p, 'Chat'); await p.locator('.strip').getByRole('button', { name: 'Join' }).last().click(); };
  const choose = async (title) => {
    await tab(host, 'Games');
    await host.locator('.item', { hasText: title }).getByRole('button', { name: 'Play', exact: true }).click();
    await join(guest);
    await waitText(host, 'Players (2/');
    await host.click('text=Start game');
    const f = [await board(host), await board(guest)];
    await host.waitForFunction(() => document.querySelector('.status').textContent.length > 0, null, { timeout: 30000 });
    await guest.waitForFunction(() => document.querySelector('.status').textContent.length > 0, null, { timeout: 30000 });
    return f;
  };
  const says = (p, text) => p.waitForFunction((t) => document.querySelector('.status').textContent.includes(t), text, { timeout: 20000 });
  const finishGame = async () => { await host.click('.bar >> text=End game'); await guest.waitForFunction(() => !document.querySelector('iframe')); };

  let [a, b] = await choose('Tic Tac Toe');
  await says(host, 'Your turn');
  await says(guest, 'Waiting for Asha');
  await b.evaluate(() => handleHumanMove(4));
  await sleep(400);
  check(await a.evaluate(() => state.board[4] === null), 'Tic Tac Toe: cannot move out of turn');
  const play = async (cells) => {
    for (let i = 0; i < cells.length; i++) {
      await (i % 2 ? b : a).locator('#game, canvas').first().waitFor();
      await (i % 2 ? b : a).evaluate((c) => handleHumanMove(c), cells[i]);
      await (i % 2 ? a : b).waitForFunction((c) => state.board[c] !== null, cells[i]);
    }
  };
  await play([0, 3, 1, 4, 2]);
  await says(host, 'You win');
  await says(guest, 'Asha wins');
  check(true, 'Tic Tac Toe: a full game, with the winner on both phones');
  await b.click('#again-btn');
  await a.waitForFunction(() => state.phase === 'playing' && state.board.every((c) => c === null));
  await says(guest, 'Your turn');
  check(true, 'Tic Tac Toe: rematch, and the other player starts');
  await finishGame();

  [a, b] = await choose('Connect Four');
  for (const [i, col] of [0, 1, 0, 1, 0, 1, 0].entries()) {
    await (i % 2 ? b : a).evaluate((c) => humanDrop(c), col);
    await (i % 2 ? a : b).waitForFunction((n) => state.history.length >= n, i + 1);
  }
  await says(host, 'You win');
  await says(guest, 'Asha wins');
  check(true, 'Connect Four: a full game, with the winner on both phones');
  await finishGame();

  [a, b] = await choose('Chess');
  await says(host, 'Your turn');
  const move = async (frame, other, from, to, count) => {
    await frame.waitForFunction((n) => S.history.length === n && !S.slide, count - 1);
    await frame.evaluate(([f, t]) => { choose(squareIndex(f)); choose(squareIndex(t)); }, [from, to]);
    await other.waitForFunction((n) => S.history.length >= n, count, { timeout: 15000 });
  };
  await b.evaluate(() => { choose(squareIndex('e7')); choose(squareIndex('e5')); });
  await sleep(400);
  check(await a.evaluate(() => S.history.length === 0), 'Chess: cannot move out of turn');
  await move(a, b, 'f2', 'f3', 1);
  await move(b, a, 'e7', 'e5', 2);
  await guest.reload();
  b = await board(guest);
  await b.waitForFunction(() => typeof S !== 'undefined' && S.history.length === 2, null, { timeout: 30000 });
  check(true, 'Chess: a reloaded player gets the board back');
  await move(a, b, 'g2', 'g4', 3);
  await move(b, a, 'd8', 'h4', 4);
  await says(guest, 'You win');
  await says(host, 'Babu wins');
  check(true, 'Chess: checkmate shows on both phones');
  if (shots) await guest.screenshot({ path: `${shots}/room-chess.png` });
  await finishGame();

  // ---- A two-player game shared between the phones ----
  [a, b] = await choose('Carrom Club');
  await says(host, 'Your turn');
  await says(guest, 'Waiting for Asha');
  check(true, 'Carrom in a room: both phones show whose turn it is');
  await finishGame();

  // ---- Party games: private cards and words travel through the room ----
  for (const title of ['Draw and Guess', 'Colour Clash']) {
    await tab(host, 'Games');
    await host.locator('.item', { hasText: title }).getByRole('button', { name: 'Play', exact: true }).click();
    await join(guest);
    await waitText(host, 'Players (2/');
    await host.click('text=Start game');
    const [h, g] = [await board(host), await board(guest)];
    if (title === 'Colour Clash') {
      await g.waitForFunction(() => document.querySelectorAll('#hand .card').length === 7, null, { timeout: 30000 });
      check(await h.locator('#hand .card').count() === 7, 'Colour Clash in a room: each phone gets its own cards');
    } else {
      await g.waitForFunction(() => document.querySelector('#title').textContent.includes('Asha is drawing'), null, { timeout: 30000 });
      check((await h.textContent('#title')).startsWith('Draw: '), 'Draw and Guess in a room: the drawer gets the word');
    }
    await finishGame();
  }

  // ---- A friend who opens the link too early, and a host whose phone slept ----
  const early = await player('Nila');
  await early.goto(`${base}room.html?room=RV-WAIT2`);
  await early.waitForSelector('text=Waiting for the room', { timeout: 20000 });
  check(true, 'a friend who arrives first is told to wait');
  const late = await player('Omar');
  await late.goto(base + 'index.html');
  await late.evaluate(() => localStorage.setItem('retroverse:rooms', JSON.stringify([{ code: 'RV-WAIT2', name: 'Late room', host: true }])));
  await late.goto(`${base}room.html?open=RV-WAIT2`);
  await early.waitForSelector('text=Members (2)', { timeout: 30000 });
  check(true, 'and joins without tapping anything once the room opens');
  await late.close();
  await early.close();

  // ---- A network that blocks direct connections: everything goes by the relay ----
  const owner = await player('Rima');
  await owner.goto(`${base}room.html?create`);
  await owner.click('button:has-text("Create room")');
  await owner.waitForSelector('text=Invite', { timeout: 30000 });
  const roomCode = new URL(owner.url()).searchParams.get('open');
  const mobile = await player('Sami');
  await mobile.addInitScript(() => { window.RETRO_NO_DIRECT = true; window.RETRO_RELAY_WAIT = 100; });
  const sent = relay.count.published;
  await mobile.goto(`${base}room.html?room=${roomCode}`);
  await mobile.waitForSelector('text=Members (2)', { timeout: 20000 });
  await owner.waitForSelector('text=Members (2)', { timeout: 20000 });
  check(relay.count.published > sent, 'without a direct connection a friend joins by the relay');
  await tab(owner, 'Games');
  await owner.locator('.item', { hasText: 'Ludo' }).getByRole('button', { name: 'Play', exact: true }).click();
  await join(mobile);
  await waitText(owner, 'Players (2/');
  await owner.click('text=Start game');
  const far = await board(mobile);
  await far.waitForFunction(() => document.querySelector('canvas') && typeof S !== 'undefined' && !!S, null, { timeout: 30000 });
  check(true, 'a game starts and reaches the friend through the relay');
  await owner.close();
  await mobile.close();

  // ---- Two tables at once, neither run by the room's creator ----
  const boss = await player('Boss');
  await boss.goto(`${base}room.html?create`);
  await boss.click('button:has-text("Create room")');
  await boss.waitForSelector('.log', { timeout: 30000 });
  const room2 = new URL(boss.url()).searchParams.get('open');
  const folk = [];
  for (const name of ['Ina', 'Jay', 'Kim', 'Lee', 'Mou']) {
    const p = await player(name);
    await p.goto(`${base}room.html?room=${room2}`);
    await p.waitForSelector('.log', { timeout: 30000 });
    folk.push(p);
  }
  const [ina, jay, kim, lee, mou] = folk;
  const open = async (p, title) => { await tab(p, 'Games'); await p.locator('.item', { hasText: title }).getByRole('button', { name: 'Play', exact: true }).click(); };
  await open(ina, 'Tic Tac Toe');
  await join(jay);
  await open(kim, 'Connect Four');
  await tab(lee, 'Chat');
  await lee.locator('.chip', { hasText: 'Connect Four' }).getByRole('button', { name: 'Join' }).click();
  await ina.waitForSelector('text=Players (2/2): Ina, Jay');
  await ina.click('text=Start game');
  await kim.waitForSelector('text=Players (2/2): Kim, Lee');
  await kim.click('text=Start game');
  const [i1, j1, k1, l1] = [await board(ina), await board(jay), await board(kim), await board(lee)];
  for (const [p, text] of [[ina, 'Your turn'], [jay, 'Waiting for Ina'], [kim, 'Your turn'], [lee, 'Waiting for Kim']]) await says(p, text);
  await i1.evaluate(() => handleHumanMove(4));
  await j1.waitForFunction(() => state.board[4] !== null, null, { timeout: 15000 });
  await k1.evaluate(() => humanDrop(3));
  await l1.waitForFunction(() => state.history.length === 1, null, { timeout: 15000 });
  check(true, "two tables play at once, run by members' own phones");
  check(await boss.evaluate(() => !document.querySelector('iframe')), "the room creator's phone loads no game it is not in");
  await tab(mou, 'Chat');
  check(await mou.locator('.chip').count() === 2, 'the strip lists both running tables');
  if (shots) await mou.screenshot({ path: `${shots}/room-two-tables.png` });
  await chat(ina, 'only our table');
  await waitText(jay, 'only our table');
  await mou.locator('.chip', { hasText: 'Tic Tac Toe' }).getByRole('button', { name: 'Watch' }).click();
  const m1 = await board(mou);
  await m1.waitForFunction(() => typeof state !== 'undefined' && state.board && state.board[4] !== null, null, { timeout: 30000 });
  await waitText(mou, 'only our table');
  check(!(await kim.evaluate(() => document.body.innerText)).includes('only our table') && !(await boss.evaluate(() => document.body.innerText)).includes('only our table'),
    'a table chat reaches its players and watchers only');
  await m1.evaluate(() => handleHumanMove(0));
  await sleep(500);
  check(await i1.evaluate(() => state.board[0] === null), 'a watcher cannot move');
  if (shots) await mou.screenshot({ path: `${shots}/room-watching.png` });
  await ina.close();
  await tab(boss, 'Members');
  await boss.waitForSelector('.item:has-text("Ina") .face.off', { timeout: 20000 });
  check(await boss.locator('.item:has-text("Jay") .face.on').count() === 1, 'a member who leaves turns red, the others stay green');
  await waitText(jay, 'went offline');
  check(!await jay.locator('iframe').count() && await kim.locator('iframe').count() === 1, 'a table closes when its starter goes, the other plays on');
  await kim.click('.bar >> text=End game');
  for (const p of [boss, jay, kim, lee, mou]) await p.close();

  // ---- The chat keeps the newest message in view ----
  const talker = await player('Tia');
  await talker.goto(`${base}room.html?create`);
  await talker.click('button:has-text("Create room")');
  await talker.waitForSelector('.log', { timeout: 30000 });
  const below = () => talker.evaluate(() => { const l = document.querySelector('.log'); return l.scrollHeight - l.scrollTop - l.clientHeight; });
  const post = async (words) => { await talker.fill('.chat input', words); await talker.press('.chat input', 'Enter'); await talker.waitForTimeout(700); };
  for (let i = 0; i < 14; i++) await post(`message number ${i}`);
  await talker.setViewportSize({ width: 320, height: 320 });
  await talker.waitForTimeout(300);
  await post('typed with the keyboard open');
  check(await below() < 2, 'the newest message stays in view when the keyboard opens');
  await talker.evaluate(() => { document.querySelector('.log').scrollTop = 0; });
  await post('back to the bottom');
  check(await below() < 2, 'sending a message goes back to the bottom');
  await talker.close();

  // ---- A party game on the engine, and arriving from a game's card ----
  await tab(host, 'Games');
  await host.fill('[aria-label="Search games"]', 'snake arena');
  await host.locator('.item', { hasText: 'Snake Arena' }).getByRole('button', { name: 'Play', exact: true }).click();
  await join(guest);
  await waitText(host, 'Players (2/');
  await host.click('text=Start game');
  const [sh, sg] = [await board(host), await board(guest)];
  await sg.waitForFunction(() => /length/.test(document.getElementById('title').textContent), null, { timeout: 30000 });
  check(/length/.test(await sh.textContent('#title')), 'Snake Arena in a room: both phones play');
  if (shots) await guest.screenshot({ path: `${shots}/room-arena.png` });
  await finishGame();
  await tab(host, 'Games');
  await host.fill('[aria-label="Search games"]', '');
  if (shots) await host.screenshot({ path: `${shots}/room-games.png` });
  const fromCard = await player('Card');
  await fromCard.goto(`${base}room.html?create&game=kart-dash`);
  await fromCard.click('button:has-text("Create room")');
  await fromCard.waitForSelector('.item:has-text("Kart Dash")', { timeout: 30000 });
  check(await fromCard.locator('.item').count() === 1, "a game's card opens a room with that game ready to pick");
  // Nobody else in this room: the computer takes the empty places.
  await fromCard.locator('.item').getByRole('button', { name: 'Play', exact: true }).click();
  check((await fromCard.textContent('.offer')).includes('computer player'), 'alone in a room: a computer player fills the empty place');
  if (shots) await fromCard.screenshot({ path: `${shots}/room-bot-offer.png` });
  await fromCard.click('text=Start game');
  const solo = await board(fromCard);
  await solo.waitForFunction(() => !!window.Arena && !!window.Arena.debug, null, { timeout: 30000 });
  check(true, 'alone in a room: the game starts against the computer');
  await fromCard.close();

  // ---- Challenge: any other game, same level for everyone ----
  await tab(host, 'Games');
  await host.fill('[aria-label="Search games"]', 'sudok');
  await host.fill('[aria-label="Search games"]', 'wombat');
  check(await host.evaluate(() => document.activeElement.type === 'search'), 'searching the games keeps the keyboard open');
  await host.locator('.item', { hasText: 'Warehouse Wombat' }).getByRole('button', { name: 'Challenge' }).click();
  await host.getByLabel('Level').selectOption('3');
  await join(guest);
  await waitText(host, 'Players (2/20)');
  check(await fits(host), 'challenge card fits a 320px phone');
  await host.click('text=Start game');
  const ca = await board(host), cb = await board(guest);
  for (const f of [ca, cb]) await f.waitForFunction(() => typeof game !== 'undefined' && game.state === 'playing' && game.level === 2, null, { timeout: 30000 });
  check(true, 'challenge: both get the same game and level');
  const before = await cb.evaluate(() => JSON.stringify({ ...localStorage }).includes('warehouse-wombat":'));
  await ca.evaluate(() => endLevel({ stars: 2, score: 500 }));
  await cb.evaluate(() => endLevel({ stars: 3, score: 400 }));
  await waitText(host, 'Babu wins!');
  await waitText(guest, 'Babu wins!');
  check(true, 'challenge: more stars wins, and the room is told');
  check(before === await cb.evaluate(() => JSON.stringify({ ...localStorage }).includes('warehouse-wombat":')), 'challenge: own saved progress is not changed');
  if (shots) await guest.screenshot({ path: `${shots}/room-challenge.png` });
  await finishGame();
  await tab(host, 'Games');
  await host.fill('[aria-label="Search games"]', '');

  // The same seed deals the same tiles to everyone, also in the older games
  const deal = async (p) => {
    await p.goto(`${base}index.html`);
    await p.evaluate(() => new Promise((done) => {
      const frame = document.body.appendChild(Object.assign(document.createElement('iframe'), { name: 'deal' }));
      window.onmessage = (e) => {
        if (e.source !== frame.contentWindow || e.data.t !== 'loaded') return;
        frame.contentWindow.postMessage({ rv: 1, t: 'start', seat: 1, challenge: { level: 1, seed: 99 }, room: { seats: [] } }, location.origin);
        setTimeout(done, 500);
      };
      frame.src = 'games/12-2048/index.html?embedded=1&challenge=1';
    }));
    return p.frame('deal').evaluate(() => JSON.stringify(state.cells.map((c) => (c ? c.value : 0))));
  };
  const one = await player('One'), two = await player('Two');
  const first = await deal(one), second = await deal(two);
  check(first === second && first.includes('2'), 'challenge: the same seed deals the same tiles');

  // Every challenge game starts its level and reports a result inside a room
  const harness = await player('Sweep');
  await harness.goto(`${base}index.html`);
  const games = await harness.evaluate(() => window.RETRO_GAMES.filter((g) => g.challenge).map((g) => g.dir));
  const bad = [];
  for (const dir of games) {
    const outcome = await harness.evaluate((d) => new Promise((resolve) => {
      document.querySelectorAll('iframe').forEach((f) => f.remove());
      const frame = document.body.appendChild(Object.assign(document.createElement('iframe'), { style: 'width:390px;height:700px' }));
      const timer = setTimeout(() => { window.onmessage = null; resolve('no answer'); }, 25000);
      window.onmessage = (e) => {
        if (e.source !== frame.contentWindow) return;
        if (e.data.t === 'loaded') {
          frame.contentWindow.postMessage({ rv: 1, t: 'start', host: false, seat: 1, challenge: { level: 2, seed: 7 }, room: { code: 'RV-AAAAA', seats: [] } }, location.origin);
          const inspect = () => {
            const w = frame.contentWindow;
            if (d.includes('apex') && ['loading', 'menu'].includes(w.eval('window.game && game.state || "loading"'))) return setTimeout(inspect, 300);
            if (w.RETRO_CLASSIC && w.RETRO_CLASSIC[d.replace(/^\d+-/, '')]) {
              // The older games: check that a level is running, then end it as the game would.
              const id = d.replace(/^\d+-/, '');
              const running = id === 'neon-moto-rush' || id === 'apex-circuit' ? w.eval('game.state') : w.eval('state.phase');
              if (['menu', 'loading', 'levels'].includes(running)) return resolve(`state ${running}`);
              const end = {
                'snake-game': 'state.level.done = "lose"; completeLevel()', pong: 'endLevel(false)', 'brick-breaker': 'finishLevel(false)',
                minesweeper: 'lose(-1, "time")', 'rock-paper-scissors': 'finishMatch()', 'memory-match': 'endLevel(false)', hangman: 'levelFailed()',
                'tower-of-hanoi': 'levelFailed()', 'whack-a-mole': 'finishRound()', 2048: 'gameEnded("stuck")', 'word-search': 'timeUp()',
                'snakes-and-ladders': 'state.players[0].place = 2; finishGame()', sudoku: 'finishLevel("mistakes")', 'canyon-rider': 'finishLevel()',
                'neon-moto-rush': 'game.endRide(false, "WRECKED")', 'apex-circuit': 'game.player.race.finishTime = 90; game.player.race.bestLap = 30; game.finishRace()',
              }[id];
              return w.eval(end);
            }
            if (w.eval('game.state') !== 'playing' || w.eval('game.level') !== 1) resolve(`state ${w.eval('game.state')}`);
            else w.eval('endLevel({ stars: 1, score: 10 })');
          };
          setTimeout(inspect, 600);
        } else if (e.data.t === 'result') { clearTimeout(timer); resolve('ok'); }
      };
      frame.src = `games/${d}/index.html?embedded=1&challenge=1`;
    }), dir);
    if (outcome !== 'ok') bad.push(`${dir}: ${outcome}`);
  }
  check(games.length === 148 && !bad.length, `all ${games.length} challenge games start and report a result ${bad.slice(0, 12).join(' | ')}`);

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
