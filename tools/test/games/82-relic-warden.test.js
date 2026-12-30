// Tests for 82 · Relic Warden (run with: npm test -- 82-relic-warden)
(async function () {
  try {
    // ---------- Screens, saving and pausing (every game has the same shell) ----------
    localStorage.clear(); loadProgress(); random = makeRandom(1); TIMING.ending = 0.05;
    showMenu();
    ok(game.state === 'menu' && $('total-stars').textContent === '0 / 30 ★', 'starts on the menu with 0 / 30 stars');
    ok(LEVELS.length === 10 && new Set(LEVELS.map(l => l.name)).size === 10 && LEVELS.every(l => l.text && starRules(l).length === 3), '10 levels with their own name, text and three star rules');
    clickEl($('levels-btn'));
    ok(document.querySelectorAll('.level-tile').length === 10 && document.querySelectorAll('.level-tile:disabled').length === 9, 'only level 1 is open at first');
    clickEl(document.querySelector('.level-tile'));
    ok(game.state === 'intro' && $('intro-title').textContent === LEVELS[0].name, 'a level tile opens its intro');
    clickEl($('intro-start'));
    ok(game.state === 'playing' && !document.querySelector('.screen.active'), 'Start begins the level');
    press('p'); ok(game.state === 'paused', 'P pauses');
    const frozen = JSON.stringify(hudValues()); await sleep(120);
    ok(JSON.stringify(hudValues()) === frozen, 'nothing moves while paused');
    press('p'); ok(game.state === 'playing', 'P resumes');
    press('Escape'); ok(game.state === 'paused', 'Esc pauses'); press('Escape'); ok(game.state === 'levels', 'Esc again goes back to the levels');
    const wasOn = sound.on; press('m'); ok(sound.on === !wasOn, 'M switches the sound'); press('m');
    startLevel(0); Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange')); ok(game.state === 'paused', 'a hidden tab pauses the game'); delete document.hidden;
    startLevel(0); endLevel({ stars: 2, score: 123 });
    ok(game.state === 'ending' && progress.unlocked === 2 && progress.levels[1].stars === 2, 'winning saves the stars and unlocks level 2');
    for (let i = 0; i < 60 && game.state !== 'result'; i++) await sleep(50);
    ok(game.state === 'result' && document.querySelectorAll('#result-stars .on').length === 2 && !$('next-btn').classList.contains('hidden'), 'the result screen shows 2 stars and Next level');
    startLevel(0); endLevel({ stars: 1, score: 50 });
    ok(progress.levels[1].stars === 2 && progress.levels[1].best === 123, 'a worse result never replaces a better one');
    startLevel(1); endLevel({ stars: 0, score: 5 }); ok(progress.unlocked === 2 && !progress.levels[2], 'losing unlocks nothing');
    loadProgress(); ok(progress.unlocked === 2 && progress.levels[1].best === 123, 'progress is loaded again');
    localStorage.setItem(STORAGE_KEY, '{"version":1,"unlocked":"x","levels":{"1":{"stars":99}}}'); loadProgress();
    ok(progress.unlocked === 1 && progress.levels[1].stars === 3, 'odd values in a save are repaired');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); updateGame(STEP); drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');
    if (EXTRA) { startExtra(); updateGame(STEP); drawFrame(1); ok(game.state === 'playing' && game.extra, EXTRA.name + ' starts'); }
    game.silent = true;   // no sounds or particles while the robots play

    const free = () => { for (const k in keys) keys[k] = false; };
    const run = (s) => { for (let i = 0; i < Math.round(s * 120) && game.state === 'playing'; i++) updateGame(STEP); };
    const put = (tx, ty) => { S.p.x = centre(tx); S.p.y = centre(ty); };
    const clear = () => { S.room.foes.length = 0; S.room.shots.length = 0; };

    // ---------- Temples ----------
    for (let l = 0; l < 10; l++) {
      startLevel(l);
      const rooms = Object.values(S.rooms);
      const open = rooms.every((r) => Object.keys(r.doors).every((side) => { const [x, y] = DOOR[side], [dx, dy] = SIDES[side]; return r.grid[y][x] === '.' && r.grid[y - dy][x - dx] === '.'; }));
      ok(open && rooms.filter((r) => r.items.some((i) => i.type === 'R')).length === 1, `temple ${l + 1}: every doorway is clear and there is one relic`);
    }

    // ---------- Walking, doors, keys and chests ----------
    startLevel(0); let x0 = S.p.x; keys.right = true; run(0.5); free(); ok(Math.abs(S.p.x - x0 - 62.5) < 3, 'arrows walk');
    startLevel(0); put(1, 1); keys.left = true; run(0.5); free(); ok(S.p.x >= TILE + HALF - 0.01, 'walls stop you');
    startLevel(0); keys.right = true; run(2.5); free(); ok(S.room.id === 'A', 'walking through a door enters the next room');
    startLevel(0); onPointer('down', centre(10), centre(9)); run(2); ok(Math.hypot(S.p.x - centre(10), S.p.y - centre(9)) < 2, 'a tap walks there');
    startLevel(1); S.room = S.rooms.A; clear(); put(12, 6); keys.right = true; run(1); free(); ok(S.room.id === 'A', 'a locked door stays shut');
    S.keys = 1; keys.right = true; run(1); free(); ok(S.room.id === 'B' && S.keys === 0, 'a key opens it');
    startLevel(1); clear(); put(2, 3); updateGame(STEP); ok(S.chests === 1 && hudValues()[1][1] === '1/2', 'a chest is opened');

    // ---------- Sword, damage and guardians ----------
    startLevel(0); S.room.foes = [makeFoe('s', S.p.x, S.p.y - 34)]; S.p.face = -Math.PI / 2; press(' '); run(0.25); free();
    ok(S.room.foes[0].hp === 2, 'Space swings the sword and hits');
    run(0.2); S.room.foes[0].x = S.p.x; S.room.foes[0].y = S.p.y + 40; swing(); run(0.25); ok(S.room.foes[0].hp === 2, 'but not behind your back');
    startLevel(0); S.room.shots = [{ x: S.p.x, y: S.p.y - 30, vx: 0, vy: 60 }]; S.p.face = -Math.PI / 2; swing(); run(0.3); ok(!S.room.shots.length && S.p.hp === MAX_HP, 'the blade knocks orbs away');
    startLevel(0); hurt(1, 0, 0); hurt(1, 0, 0); ok(S.p.hp === MAX_HP - 1 && S.lost === 1, 'a moment of safety after a hit');
    startLevel(0); S.p.hp = 1; hurt(1, 0, 0); ok(game.result && !game.result.won, 'no hearts left ends the level');
    startLevel(5); S.room = S.rooms.A; clear(); put(5, 2); S.time = 0; run(0.1); ok(S.p.hp === MAX_HP, 'lowered spikes are safe'); S.time = 2; run(0.1); ok(S.p.hp < MAX_HP, 'raised spikes hurt');
    startLevel(2); S.room = S.rooms.B; put(7, 2); updateGame(STEP); ok(sealed() && !S.room.items.find((i) => i.type === 'R').taken && blocksWalk(0, 6), 'the guardian seals the door and guards the relic');
    fell(S.room.foes[0]); put(7, 2); updateGame(STEP); ok(game.result && game.result.won, 'with the guardian gone the relic is yours');
    ok(starsFor(3, 3, 0) === 3 && starsFor(2, 3, 0) === 2 && starsFor(2, 3, 6) === 1, 'stars: relic, all chests, few hearts lost');

    // ---------- A robot warden clears every temple ----------
/* The robot warden: fights what is near, collects, then goes to the next room with something left */
function botStep() {
  const p = S.p, R = S.room;
  for (const k in keys) keys[k] = false;
  const foes = R.foes.filter((f) => f.hp > 0);
  const go = (x, y) => {
    const here = [tileOf(p.x), tileOf(p.y)], goal = [tileOf(x), tileOf(y)];
    let tx = x, ty = y;
    if (here[0] !== goal[0] || here[1] !== goal[1]) {
      const path = findPath(here, goal);
      if (path.length) {
        // go by tile centres so corners never catch
        tx = centre(path[0][0]); ty = centre(path[0][1]);
        const cx = centre(here[0]), cy = centre(here[1]);
        if (path[0][0] !== here[0] && Math.abs(p.y - cy) > 6) { tx = cx; ty = cy; }
        if (path[0][1] !== here[1] && Math.abs(p.x - cx) > 6) { tx = cx; ty = cy; }
        const spike = at(path[0][0], path[0][1]) === '^' && at(here[0], here[1]) !== '^';
        if (spike && !(S.time % 3 < 0.9)) return;
      }
    }
    if (tx - p.x > 1.5) keys.right = true; else if (p.x - tx > 1.5) keys.left = true;
    if (ty - p.y > 1.5) keys.down = true; else if (p.y - ty > 1.5) keys.up = true;
  };
  const near = (list) => list.slice().sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
  // knock away or step out of the path of orbs
  const orb = near(R.shots);
  if (orb && Math.hypot(orb.x - p.x, orb.y - p.y) < 46 && p.cool <= 0) { p.face = Math.atan2(orb.y - p.y, orb.x - p.x); swing(); return; }
  const loot = R.items.filter((i) => !i.taken && (i.type !== 'h' || p.hp < MAX_HP) && (i.type !== 'R' || !foes.length));
  if (foes.length) {
    const f = near(foes);
    const d = Math.hypot(f.x - p.x, f.y - p.y);
    const a = Math.atan2(f.y - p.y, f.x - p.x);
    const charging = f.boss && f.mode === 'charge';
    if (d < REACH + f.r - 4 && p.cool <= 0) { p.face = a; swing(); }
    if (charging || (f.boss && f.mode === 'aim')) {          // step sideways out of the charge
      const va = Math.atan2(f.vy, f.vx);
      let side = Math.sign(Math.sin(a + Math.PI - va)) || 1;
      let ox = Math.cos(va + side * Math.PI / 2), oy = Math.sin(va + side * Math.PI / 2);
      if (bumps(p.x + ox * 50, p.y + oy * 50)) { ox = -ox; oy = -oy; }
      if (ox > 0.35) keys.right = true; else if (ox < -0.35) keys.left = true;
      if (oy > 0.35) keys.down = true; else if (oy < -0.35) keys.up = true;
      return;
    }
    const want = REACH + f.r - 12;
    if (d > want) go(f.x, f.y);
    else if (p.cool > 0.05 && f.type !== 's' && !(f.boss && f.mode === 'dazed')) {   // back off between swings
      let ox = -Math.cos(a), oy = -Math.sin(a);
      if (bumps(p.x + ox * 20, p.y + oy * 20)) { const t = ox; ox = -oy; oy = t; }
      if (ox > 0.35) keys.right = true; else if (ox < -0.35) keys.left = true;
      if (oy > 0.35) keys.down = true; else if (oy < -0.35) keys.up = true;
    }
    return;
  }
  const first = loot.filter((i) => i.type !== 'R');
  if (first.length) { const i = near(first); go(i.x, i.y); return; }
  if (loot.length && !Object.values(S.rooms).some((r) => r.items.some((i) => !i.taken && (i.type === 'c' || i.type === 'k')))) { const i = near(loot); go(i.x, i.y); return; }
  // breadth-first over the rooms to the nearest one with work left
  const wants = (r) => r.foes.some((f) => f.hp > 0) || r.items.some((i) => !i.taken && i.type !== 'h' && i.type !== 'R');
  const relicOk = !Object.values(S.rooms).some((r) => r !== null && r.items.some((i) => !i.taken && (i.type === 'c' || i.type === 'k')));
  const goal = (r) => wants(r) && !(r.items.some((i) => i.type === 'R') && !relicOk) || (relicOk && r.items.some((i) => i.type === 'R' && !i.taken));
  const queue = [[R, null]], seen = new Set([R.id]);
  let keysLeft = S.keys;
  for (let q = 0; q < queue.length; q++) {
    const [r, first] = queue[q];
    if (r !== R && goal(r)) return walkDoor(first);
    for (const [side, d] of Object.entries(r.doors)) {
      if (seen.has(d.to) || (d.locked && keysLeft < 1)) continue;
      seen.add(d.to);
      queue.push([S.rooms[d.to], first || side]);
    }
  }
  // only the relic room is left
  const last = queue.find(([r]) => r !== R && r.items.some((i) => !i.taken && i.type === 'R'));
  if (last) walkDoor(last[1]);
  function walkDoor(side) {
    const [dx, dy] = DOOR[side], [sx, sy] = SIDES[side];
    const inner = [dx - sx, dy - sy];
    const here = [tileOf(p.x), tileOf(p.y)];
    const lined = sx ? Math.abs(p.y - centre(dy)) < 3 : Math.abs(p.x - centre(dx)) < 3;
    if ((here[0] === inner[0] && here[1] === inner[1] && lined) || (here[0] === dx && here[1] === dy)) {
      if (sx) keys[sx > 0 ? 'right' : 'left'] = true; else keys[sy > 0 ? 'down' : 'up'] = true;
    } else go(centre(inner[0]), centre(inner[1]));
  }
}
function botPlay(i, limit = 400) {
  startLevel(i);
  for (let n = 0; n < limit * 120 && game.state === 'playing'; n++) { if (n % 4 === 0) botStep(); updateGame(STEP); }
  for (const k in keys) keys[k] = false;
  return game.result;
}

    for (let l = 0; l < 10; l++) {
      random = makeRandom(1);
      const r = botPlay(l);
      ok(r && r.won && r.stars >= 2, `temple ${l + 1} can be won (${r ? r.stars : 0} stars, ${S.time.toFixed(1)} s, ${S.lost / 2} hearts lost, ${S.chests}/${S.allChests} chests)`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
