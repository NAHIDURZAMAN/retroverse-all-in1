// Tests for 119 · Patchwork Jigsaw (run with: npm test -- 119-patchwork-jigsaw)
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
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    ok(saved.version === 1 && saved.unlocked === 2 && saved.levels['1'].stars === 2, 'the save has the shared format');
    localStorage.setItem(STORAGE_KEY, '{"version":1,"unlocked":"x","levels":{"1":{"stars":99}}}'); loadProgress();
    ok(progress.unlocked === 1 && progress.levels[1].stars === 3, 'odd values in a save are repaired');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); updateGame(STEP); drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');
    game.silent = true;

    // ---------- Pictures and shapes ----------
    ok(LEVELS.every((l) => typeof PICTURES[l.picture] === 'function') && new Set(LEVELS.map((l) => l.picture)).size === 10, 'every level has its own picture');
    const looks = LEVELS.map((l, i) => paintPicture(l.picture, 120, 90, 500 + i).toDataURL());
    ok(new Set(looks).size === 10, 'the ten pictures are all different');
    ok(looks[0] === paintPicture('barn', 120, 90, 500).toDataURL(), 'a picture is painted the same way every time');
    const cuts = cutShapes(5, 4, makeRandom(3));
    const round = (pts) => JSON.stringify(pts.map((p) => p.map((v) => Math.round(v * 1000))));
    let fits = true;
    let flat = true;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 5; c++) {
        const [top, right, bottom] = pieceOutline(cuts, c, r);
        if (c < 4) fits = fits && round(right) === round(pieceOutline(cuts, c + 1, r)[3].map(([x, y]) => [x + 1, y]).reverse());
        if (r < 3) fits = fits && round(bottom) === round(pieceOutline(cuts, c, r + 1)[0].map(([x, y]) => [x, y + 1]).reverse());
        if (r === 0) flat = flat && top.every((p) => p[1] === 0);
      }
    }
    ok(fits, 'neighbouring pieces share exactly the same cut');
    ok(flat, 'border pieces have straight edges');
    ok(LEVELS.every((l, i) => !i || l.count >= LEVELS[i - 1].count) && LEVELS[9].count === 48, 'the puzzles grow from 9 to 48 pieces');
    ok(starsFor(LEVELS[0].three, LEVELS[0]) === 3 && starsFor(LEVELS[0].three + 1, LEVELS[0]) === 2 && starsFor(LEVELS[0].two + 1, LEVELS[0]) === 1, 'stars depend on slips');

    // ---------- Every level can be finished with taps and drags ----------
    const tap = (x, y) => { onPointer('down', x, y); onPointer('up', x, y); };
    function bringToTray(id) {
      for (let k = 0; k < 8 && Math.floor(S.tray.indexOf(id) / PER_PAGE) !== S.page; k++) tap(NEXT.x + 5, NEXT.y + 5);
      return slotPosition(S.tray.indexOf(id) % PER_PAGE);
    }
    for (let l = 0; l < LEVELS.length; l++) {
      progress = { unlocked: 10, levels: {}, extraBest: 0 };
      startLevel(l);
      S.pieces.forEach((p, id) => {
        const slot = bringToTray(id);
        onPointer('down', slot.x, slot.y);
        onPointer('up', slot.x, slot.y);
        while (p.turn) tap(TURN.x + 5, TURN.y + 5);
        const home = homePosition(p);
        if (id % 2) tap(home.x, home.y);
        else { onPointer('down', slot.x, slot.y); onPointer('move', home.x, home.y); onPointer('up', home.x, home.y); }
      });
      drawFrame(3);
      ok(S.done && S.pieces.every((p) => p.placed) && game.result && game.result.won && game.result.stars === 3 && S.misses === 0, `level ${l + 1}: all ${LEVELS[l].count} pieces fit, 3 stars`);
    }

    // ---------- Mistakes, turning and peeking ----------
    progress = { unlocked: 10, levels: {}, extraBest: 0 };
    startLevel(0);
    let id = S.tray[0];
    const other = S.pieces.find((p) => p !== S.pieces[id]);
    ok(!place(id, homePosition(other).x, homePosition(other).y) && S.misses === 1 && S.tray.length === 9, 'a wrong place is a slip and the piece stays in the tray');
    ok(!place(id, 5, 5) && S.misses === 1, 'dropping beside the quilt costs nothing');
    ok(!turnPiece(id), 'the first levels have no turning');
    tap(PEEK.x + 5, PEEK.y + 5);
    ok(S.peeks === 1 && S.peek > 0 && slips() === 3, 'a peek counts as two slips');
    for (let i = 0; i < 360; i++) updateGame(STEP);
    ok(S.peek === 0 && S.time > 2.9, 'the peek ends and the clock runs');
    startLevel(6);
    id = S.tray[0];
    S.pieces[id].turn = 1;
    const home = homePosition(S.pieces[id]);
    ok(!place(id, home.x, home.y) && S.misses === 1, 'a turned piece does not fit yet');
    let slot = slotPosition(0);
    tap(slot.x, slot.y); tap(slot.x, slot.y);
    ok(S.pieces[id].turn === 2, 'tapping the chosen piece again turns it');
    press('e'); press('e'); ok(S.pieces[id].turn === 0, 'E turns it');
    press('q'); ok(S.pieces[id].turn === 3, 'Q turns it back');
    const box = canvas.getBoundingClientRect();
    canvas.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: box.left + slot.x / W * box.width, clientY: box.top + slot.y / H * box.height }));
    ok(S.pieces[id].turn === 0, 'right click turns it');
    onPointer('down', slot.x, slot.y, 'touch'); onPointer('move', home.x, home.y + 50); onPointer('up', home.x, home.y + 50);
    ok(S.pieces[id].placed, 'a finger drag holds the piece above the finger');
    slot = slotPosition(0);
    onPointer('down', slot.x, slot.y); onPointer('move', 300, 200); pauseGame();
    ok(game.state === 'paused' && !S.drag, 'pausing lets go of a dragged piece');
    resumeGame();

    // ---------- Keyboard ----------
    startLevel(0);
    press('ArrowRight'); ok(S.trayAt === 1 && S.keyboard, 'arrows move along the tray');
    press('a'); press('Enter'); ok(S.zone === 'board' && S.chosen === S.tray[0], 'Enter picks a piece up');
    press('x'); ok(S.zone === 'tray' && S.chosen === -1, 'X puts it back');
    for (let n = 0; n < 9; n++) {
      press('Enter');
      const p = S.pieces[S.chosen];
      for (let k = 0; k < 9 && S.cursor % 3 !== p.c; k++) press('ArrowRight');
      for (let k = 0; k < 9 && Math.floor(S.cursor / 3) !== p.r; k++) press('ArrowDown');
      press(' ');
    }
    ok(S.done && S.misses === 0 && game.result.stars === 3, 'a whole quilt can be made with the keyboard');
    startLevel(9);
    ok(pageCount() === 4, '48 pieces fill 4 tray pages');
    press('n'); ok(S.page === 1, 'N turns the tray page'); press('b'); ok(S.page === 0, 'B turns it back');
    press('r'); ok(S.tray.length === 48 && S.misses === 0, 'R restarts');
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
