// Tests for 121 · Morning Crossword (run with: npm test -- 121-morning-crossword)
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
    press('Escape'); ok(game.state === 'paused', 'Esc pauses'); press('p'); ok(game.state === 'playing', 'P resumes');
    clickEl($('pause-btn')); ok(game.state === 'paused', 'the pause button pauses'); press('Escape'); ok(game.state === 'levels', 'Esc again goes back to the levels');
    showMenu(); const wasOn = sound.on; press('m'); ok(sound.on === !wasOn, 'M switches the sound in the menus'); press('m');
    startLevel(0); press('0'); ok(sound.on === !wasOn, '0 switches the sound while playing'); press('0');
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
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
    game.silent = true;
    const tap = (x, y) => onPointer('down', x, y, 'touch');
    const mid = (b) => tap(b.x + b.w / 2, b.y + b.h / 2);

    // ---------- Grids and clues ----------
    for (const l of LEVELS) {
      const { entries, numbers } = readGrid(l.rows);
      const words = entries.map(e => e.word).sort().join(' ');
      ok(l.rows.every(r => r.length === l.rows[0].length && /^[A-Z.]+$/.test(r)) && words === Object.keys(l.clues).sort().join(' '), `${l.name}: every word in the grid has its clue (${entries.length} words)`);
      ok(entries.every(e => entries.every(o => !new RegExp('\\b' + o.word + 'S?\\b', 'i').test(l.clues[e.word]))), l.name + ': no clue gives an answer away');
      // all squares hang together
      const all = new Set(l.rows.flatMap((r, y) => [...r].map((c, x) => (c === '.' ? '' : x + ',' + y))).filter(Boolean));
      const seen = new Set([all.values().next().value]);
      for (const k of seen) { const [x, y] = k.split(',').map(Number); for (const n of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (all.has(n.join(','))) seen.add(n.join(',')); }
      ok(seen.size === all.size && Math.max(...Object.values(numbers)) <= entries.length, l.name + ': one connected grid');
    }
    ok(readGrid(['CAT', 'A..', 'R..']).entries.map(e => e.number + (e.down ? 'D' : 'A') + e.word).join(' ') === '1ACAT 1DCAR', 'numbering');

    // ---------- Typing, moving and help ----------
    startLevel(0); const first = currentEntry();
    ok(first === S.entries[0] && !first.down, 'the first across word is chosen');
    press('m'); ok(S.typed[first.cells[0].y][first.cells[0].x] === 'M' && S.x === first.cells[1].x, 'letters (M too) fill the grid and move on');
    press('Backspace'); ok(filledCount() === 0 && S.x === first.cells[0].x, 'Backspace goes back and clears');
    press('Tab'); ok(currentEntry() === S.entries[1], 'Tab goes to the next clue'); press('PageUp'); ok(currentEntry() === first, 'and back');
    const cross = first.cells.find(c => entryAt(c.x, c.y, true)); select(cross.x, cross.y, false); press(' '); ok(S.down, 'Space turns at a crossing');
    press('ArrowRight'); ok(!S.down, 'an arrow across turns back');
    const g = gridBox(); tap(g.x + (cross.x + 0.5) * g.size, g.y + (cross.y + 0.5) * g.size); ok(S.x === cross.x && S.y === cross.y && S.down, 'tapping the chosen square turns it');
    startLevel(0); mid(BUTTONS.find(b => b.key === 'q')); ok(filledCount() === 1, 'the letter keys on screen type');
    press('2'); ok(S.wrong.size === 1 && S.checks === 1, 'Check marks a wrong letter');
    startLevel(0); press('1'); ok(S.reveals === 1 && filledCount() === 1 && S.shown.size === 1, 'Reveal gives one letter');
    press('3'); ok(S.list, 'all clues can be listed'); drawFrame(1); mid(listRow(2)); ok(!S.list && currentEntry() === S.entries[2], 'tapping a listed clue goes there');
    ok(starsFor(0, 0, 10, LEVELS[0]) === 3 && starsFor(0, 1, 10, LEVELS[0]) === 2 && starsFor(2, 0, 10, LEVELS[0]) === 2 && starsFor(3, 0, 10, LEVELS[0]) === 1 && starsFor(0, 0, 999, LEVELS[0]) === 2, 'star rules');

    // ---------- Every level can be solved by typing the answers ----------
    for (let l = 0; l < 10; l++) {
      startLevel(l);
      for (let i = 0; i < S.entries.length && game.state === 'playing'; i++) {
        const e = S.entries[i];
        select(e.cells[0].x, e.cells[0].y, e.down);
        for (const ch of e.word) if (game.state === 'playing') press(ch.toLowerCase());
      }
      ok(game.result && game.result.stars === 3, `level ${l + 1} can be solved with 3 stars`);
      drawFrame(1);
    }
    startLevel(0); S.entries.forEach(e => e.cells.forEach(c => { S.typed[c.y][c.x] = 'Q'; })); ok(!checkSolved() && game.state === 'playing' && S.message.includes('not right'), 'a full wrong grid does not win');
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
