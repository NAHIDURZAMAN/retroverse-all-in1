// Tests for 111 · Warehouse Wombat (run with: npm test -- 111-warehouse-wombat)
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
    game.silent = true;

    // ---------- Rules ----------
    const room = parseRoom(['######', '#@$ .#', '######']);
    let s = stepRoom(room, room.player, room.boxes, 'right');
    ok(s && s.pushed === 0 && s.boxes[0] === room.boxes[0] + 1, 'walking into a crate pushes it');
    ok(!stepRoom(room, room.player, room.boxes, 'up'), 'walls block the way');
    ok(!stepRoom(room, room.player, [room.boxes[0], room.boxes[0] + 1], 'right'), 'two crates are too heavy to push');
    ok(cornered(parseRoom(['####', '#$@#', '####']), 5) && !cornered(room, 8), 'corners are noticed');
    ok(LEVELS.every(l => { const r = parseRoom(l.map); return r.boxes.length === r.goals.length && r.boxes.length > 0 && l.map.every(row => row.length === r.width) && !allDelivered(r, r.boxes) && r.player > 0; }), 'every room has a wombat, as many crates as marks, and work to do');
    ok(starsFor(LEVELS[0].par, LEVELS[0]) === 3 && starsFor(LEVELS[0].three + 1, LEVELS[0]) === 2 && starsFor(LEVELS[0].two + 1, LEVELS[0]) === 1, 'stars depend on steps');

    // ---------- Controls ----------
    startLevel(0); press('ArrowUp'); ok(S.steps === 1 && S.pushes === 1, 'arrow keys walk and push');
    press('z'); ok(S.steps === 0 && S.pushes === 0 && S.player === S.room.player && S.boxes.join() === S.room.boxes.join(), 'Z undoes a step');
    press('w'); ok(S.steps === 1, 'WASD works too'); press('r'); ok(S.steps === 0, 'R restarts');
    const centre = i => { const p = cellPosition(i); return [p.x, p.y]; };
    onPointer('down', ...centre(S.player - 1)); ok(S.steps === 1, 'tapping next to the wombat takes a step');
    onPointer('down', ...centre(S.room.width + 5)); for (let i = 0; i < 600 && S.queue.length; i++) updateGame(STEP);
    ok(S.player === S.room.width + 5, 'tapping a far square walks there');
    onPointer('down', 550, 630); ok(S.player !== S.room.width + 5, 'the Undo button works');
    startLevel(0); keys.left = true; for (let i = 0; i < 90; i++) updateGame(STEP); keys.left = false; ok(S.steps >= 1, 'holding a direction keeps walking');
    const touch = document.querySelectorAll('.touch-btn');
    startLevel(0); touch[1].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); touch[1].dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    ok(S.steps === 1 && !keys.up, 'the touch arrows work');

    // ---------- Every level can be solved (answers found by a computer search) ----------
    const SOLUTIONS = [
      'uulur',
      'udllluuurrrrdllluldd',
      'llddrullluurduurrdrdllddllurluurd',
      'rrurrrddludluruldluudrrrullulrddlu',
      'ururrdlullddruluuulldrurddrddluluruulldrurdlddrrrruuldrdl',
      'lluuurrdlulddlddruruluurrdlulddldlluurddurrrdlldrdl',
      'rrddlludllurdrrruruulllldrrruurddlddlludllururrrdruurudldddllluulurrurr',
      'ullrdrrrulluurullldldlddrurrlluluurrrrddduuulllddldrrrdrurrdll',
      'uuruulddurrrdlldldlluluurrrddlldlurrrurrululddrdlllddrrudruuudllruur',
      'urrdddllulluurrdulluurdldddrrrurululdrddllluurrurdddrurrulldluldullurdlddrrdrrru',
    ];
    const DIR = { u: 'up', d: 'down', l: 'left', r: 'right' };
    for (let l = 0; l < LEVELS.length; l++) {
      progress = { unlocked: 10, levels: {}, extraBest: 0 };
      startLevel(l);
      const all = [...SOLUTIONS[l]].every(ch => move(DIR[ch]));
      ok(all && game.result && game.result.won && game.result.stars === 3 && S.steps === LEVELS[l].par, `level ${l + 1} is solved in ${S.steps} steps for 3 stars`);
    }
    // A second, independent search confirms that par is the fewest steps (for the smaller rooms)
    for (let l = 0; l < 6; l++) {
      const r = parseRoom(LEVELS[l].map);
      let layer = [[r.player, r.boxes]], depth = 0, done = false;
      const seen = new Set([r.player + ':' + [...r.boxes].sort()]);
      while (layer.length && !done) {
        const next = [];
        depth++;
        for (const [p, b] of layer) for (const d of ['up', 'down', 'left', 'right']) {
          const n = stepRoom(r, p, b, d);
          if (!n) continue;
          const k = n.player + ':' + [...n.boxes].sort();
          if (seen.has(k)) continue;
          seen.add(k); next.push([n.player, n.boxes]);
          if (allDelivered(r, n.boxes)) done = true;
        }
        layer = next;
      }
      ok(done && depth === LEVELS[l].par, `level ${l + 1}: ${depth} is the fewest possible steps`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
