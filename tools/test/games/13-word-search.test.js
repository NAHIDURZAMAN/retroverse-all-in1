// Tests for 13 · Word Search (run with: npm test -- 13-word)
(async function () {
  try {
    localStorage.clear();
    state.progress = { unlocked: 1, levels: {}, daily: {} };
    state.soundOn = true;
    Object.assign(TIMING, { wrongMs: 450, hintMs: 3000, resultMs: 150 });

    const at = (r, c) => {
      const g = geometry();
      const rect = canvas.getBoundingClientRect();
      const p = cellCenter(g, r, c);
      return { clientX: rect.left + p.x / VIEW * rect.width, clientY: rect.top + p.y / VIEW * rect.height };
    };
    const pointer = (type, cell) => canvas.dispatchEvent(new PointerEvent(type, Object.assign({ bubbles: true, cancelable: true, pointerId: 4, isPrimary: true, pointerType: 'mouse', button: 0 }, at(cell.r, cell.c))));
    const startOf = w => ({ r: w.row, c: w.col });
    const findAll = () => state.words.filter(w => !w.found).forEach(w => trySelection(startOf(w), wordEnd(w)));

    // ---------- Start-up ----------
    ok(state.phase === 'menu' && !menuOverlay.hidden, 'starts on the menu');
    ok(document.getElementById('total-stars').textContent === '0 / 30 stars', 'menu shows 0 / 30 stars');
    ok(LEVELS.length === 10, '10 levels');

    // ---------- Seeded random numbers ----------
    const r1 = makeRandom(42), r2 = makeRandom(42), r3 = makeRandom(43);
    const seq1 = [r1(), r1(), r1()], seq2 = [r2(), r2(), r2()], seq3 = [r3(), r3(), r3()];
    ok(seq1.join() === seq2.join() && seq1.join() !== seq3.join(), 'the same seed gives the same numbers; another seed gives others');
    ok(seq1.every(x => x >= 0 && x < 1), 'random numbers are between 0 and 1');
    ok(seedFromText('2026-12-14') === seedFromText('2026-12-14') && seedFromText('2026-12-14') !== seedFromText('2026-12-15'), 'a date always gives the same seed');

    // ---------- The generator ----------
    ok(cellsBetween({ r: 0, c: 0 }, { r: 3, c: 3 }).length === 4 && cellsBetween({ r: 2, c: 5 }, { r: 2, c: 1 }).length === 5 && cellsBetween({ r: 0, c: 0 }, { r: 1, c: 2 }) === null, 'cellsBetween: straight and diagonal lines, nothing for a knight\'s jump');
    let pick = chooseWords(['ANT', 'MANTIS', 'BEE', 'BEETLE', 'MOTH'], 5, 10, makeRandom(1));
    ok(!(pick.includes('ANT') && pick.includes('MANTIS')) && !(pick.includes('BEE') && pick.includes('BEETLE')), 'chooseWords never picks a word hidden inside another');
    ok(chooseWords(['ELEPHANTS', 'CAT'], 2, 6, makeRandom(1)).join() === 'CAT', 'chooseWords skips words longer than the grid');

    let genOk = true, dirsOk = true, onceOk = true;
    LEVELS.forEach((level, i) => {
      for (let t = 0; t < 12; t++) {
        const rng = makeRandom(1000 * i + t);
        const words = chooseWords(level.pool, level.count, level.size, rng);
        const puzzle = generatePuzzle(level.size, words, level.dirs, rng);
        if (!puzzle || words.length !== level.count || puzzle.placed.length !== level.count) { genOk = false; T.out.push('INFO level ' + (i + 1) + ' generation failed'); return; }
        puzzle.placed.forEach(p => {
          if (!level.dirs.some(d => d[0] === p.dir[0] && d[1] === p.dir[1])) dirsOk = false;
          for (let k = 0; k < p.word.length; k++) {
            if (puzzle.grid[(p.row + p.dir[0] * k) * level.size + p.col + p.dir[1] * k] !== p.word[k]) genOk = false;
          }
          if (countWord(puzzle.grid, level.size, p.word) !== 1) onceOk = false;
        });
        if (!puzzle.grid.every(ch => /^[A-Z]$/.test(ch))) genOk = false;
      }
    });
    ok(genOk, 'every level generates (12 seeds each): right word count, letters where the words say, no empty cells');
    ok(dirsOk, 'words only run in the directions the level allows');
    ok(onceOk, 'every word appears exactly once in the grid');
    ok(countWord(['A', 'B', 'C', 'B', 'A', 'X', 'X', 'X', 'X'], 3, 'CBA') === 1 && countWord(['A', 'B', 'C', 'B', 'A', 'X', 'X', 'X', 'X'], 3, 'AB') === 4, 'countWord reads in every direction');

    // ---------- Daily puzzle ----------
    setupDaily('2026-12-14');
    const dailyA = state.grid.join('');
    const dailyWords = state.words.map(w => w.word).join();
    setupDaily('2026-12-14');
    ok(state.grid.join('') === dailyA && state.words.map(w => w.word).join() === dailyWords, 'the Daily puzzle is the same every time on the same day');
    setupDaily('2026-12-15');
    ok(state.grid.join('') !== dailyA, 'a different day gives a different puzzle');
    ok(state.size === 12 && state.words.length === 10, 'the Daily puzzle is 12 × 12 with 10 words');

    // ---------- Menu → levels → intro → play ----------
    openMenu();
    press('Enter', document.body);
    ok(state.phase === 'levels' && !levelsOverlay.hidden, 'Enter on the menu opens the level select');
    const tiles = document.querySelectorAll('.level-tile');
    ok(tiles.length === 10 && !tiles[0].disabled && tiles[1].disabled, 'level 1 open, later levels locked');
    clickEl(tiles[0]);
    ok(state.phase === 'intro' && document.getElementById('intro-title').textContent === 'Garden Gate' && /→ ↓/.test(document.getElementById('intro-facts').textContent), 'level 1 intro: Garden Gate, → ↓ only');
    press('Enter', document.body);
    ok(state.phase === 'playing' && state.size === 8 && state.words.length === 5, 'level 1: 8 × 8 grid with 5 words');
    ok(wordList.children.length === 5 && wordList.children[0].textContent === state.words[0].word, 'the word list shows the words');

    // ---------- Selecting ----------
    let w = state.words[0];
    ok(trySelection(startOf(w), wordEnd(w)) === w.word && w.found, 'selecting a word from first to last letter finds it');
    ok(wordList.children[0].classList.contains('found'), 'the word is crossed off the list');
    w = state.words[1];
    ok(trySelection(wordEnd(w), startOf(w)) === w.word, 'selecting a word backwards (last to first letter) also works');
    const before = state.words.filter(x => x.found).length;
    trySelection({ r: 0, c: 0 }, { r: 0, c: 2 });
    const wrongWord = state.words.find(x => !x.found && x.row === 0 && x.col === 0 && x.dir[1] === 1 && x.word.length === 3);
    ok(wrongWord || (state.words.filter(x => x.found).length === before && state.wrong), 'a wrong selection finds nothing and flashes red');
    ok(trySelection({ r: 0, c: 0 }, { r: 1, c: 2 }) === null, 'a crooked selection is ignored');

    // Drag
    startLevel(0);
    w = state.words[0];
    pointer('pointerdown', startOf(w)); pointer('pointermove', wordEnd(w));
    ok(state.anchor && state.end.r === wordEnd(w).r && state.end.c === wordEnd(w).c, 'dragging shows a selection that snaps to the end letter');
    pointer('pointerup', wordEnd(w));
    ok(w.found && !state.anchor, 'releasing the drag on the last letter finds the word');
    // Two taps
    w = state.words[1];
    pointer('pointerdown', startOf(w)); pointer('pointerup', startOf(w));
    ok(state.anchor && state.anchor.r === w.row && !w.found, 'a tap marks the first letter');
    pointer('pointerdown', wordEnd(w)); pointer('pointerup', wordEnd(w));
    ok(w.found && !state.anchor, 'a second tap on the last letter finds the word');
    // Snapping: a point a little off the line still snaps to a straight line
    const snapped = snapEnd({ r: 0, c: 0 }, { x: geometry().pad + geometry().cell * 3.4, y: geometry().pad + geometry().cell * 0.9 });
    ok(snapped.r === 0 && snapped.c === 3, 'a drag slightly off the row snaps to the row');

    // Keyboard
    w = state.words[2];
    const moveTo = (cell) => {
      while (state.cursor.r < cell.r) press('ArrowDown', canvas);
      while (state.cursor.r > cell.r) press('ArrowUp', canvas);
      while (state.cursor.c < cell.c) press('ArrowRight', canvas);
      while (state.cursor.c > cell.c) press('ArrowLeft', canvas);
    };
    moveTo(startOf(w));
    press(' ', canvas);
    ok(state.anchor && state.showCursor, 'Space starts a selection at the cursor');
    moveTo(wordEnd(w));
    press(' ', canvas);
    ok(w.found, 'moving to the last letter and pressing Space again finds the word');
    press(' ', canvas);
    press('Escape', canvas);
    ok(state.phase === 'playing' && !state.anchor, 'Esc cancels a started selection (without leaving the level)');

    // ---------- Hint ----------
    const target = state.words.find(x => !x.found);
    ok(showHint() === target.word && state.hint.r === target.row && state.hint.c === target.col && state.hintsUsed === 1, 'Hint circles the first letter of a word you haven\'t found');

    // ---------- Win ----------
    startLevel(0);
    findAll();
    ok(state.phase === 'over' && state.lastResult.outcome === 'win', 'finding every word completes the level');
    ok(state.lastResult.stars === 3 && state.progress.unlocked === 2 && state.progress.levels['1'].stars === 3, 'no hints, within par: 3 stars, level 2 unlocked');
    const saved = JSON.parse(localStorage.getItem('retroverse:word-search'));
    ok(saved && saved.version === 1 && saved.unlocked === 2 && saved.levels['1'].stars === 3 && saved.levels['1'].best > 0, 'progress saved under retroverse:word-search (version 1)');
    ok(starsFor(1, 10, 60) === 2 && starsFor(0, 90, 60) === 2 && starsFor(2, 90, 60) === 1, 'stars: 1 for finishing, +1 without hints, +1 within par');
    ok(computeScore(state.words, 10, 60, 0) > computeScore(state.words, 50, 60, 0) && computeScore(state.words, 10, 60, 1) < computeScore(state.words, 10, 60, 0), 'score rewards speed; hints halve it');
    await sleep(300);
    ok(state.phase === 'result' && document.getElementById('result-title').textContent === 'Page Complete!' && document.querySelectorAll('#result-stars .star.on').length === 3, 'the result screen shows 3 stars');
    clickEl(document.getElementById('next-btn'));
    ok(state.phase === 'intro' && state.levelIndex === 1, 'Next level opens level 2');

    // ---------- Secret level ----------
    state.progress.unlocked = 10;
    openIntro(7); beginLevel();
    const first = state.words[0];
    ok(wordList.children[0].textContent === first.word[0] + ' ' + '_ '.repeat(first.word.length - 1).trim(), 'Secret Seeds shows only the first letter and blanks');
    trySelection(startOf(first), wordEnd(first));
    ok(wordList.children[0].textContent === first.word, 'a found secret word is revealed');

    // ---------- Time limit ----------
    openIntro(8); beginLevel();
    ok(state.timeLimit === 240 && document.getElementById('time-label').textContent === 'Left', 'Speed Picking has a 4-minute limit');
    trySelection(startOf(state.words[0]), wordEnd(state.words[0]));
    state.elapsedBefore = 240 * 1000;
    await sleep(150);
    ok(state.phase === 'over' && state.lastResult.outcome === 'time' && state.lastResult.found === 1, 'when time runs out the level ends');
    await sleep(300);
    ok(document.getElementById('result-title').textContent === 'Time\'s Up!' && state.words.filter(x => x.missed).length === state.words.length - 1 && wordList.querySelectorAll('.missed').length === state.words.length - 1, 'the missed words are shown');
    press('r', document.body);
    ok(state.phase === 'playing' && state.levelIndex === 8 && state.words.every(x => !x.found && !x.missed), 'R starts a new puzzle');

    // ---------- Daily mode ----------
    openMenu();
    clickEl(document.getElementById('daily-btn'));
    ok(state.mode === 'daily' && state.phase === 'playing' && document.getElementById('level-number').textContent === 'Daily puzzle', 'the Daily button starts today\'s puzzle');
    findAll();
    ok(state.progress.daily[todayText()] !== undefined && state.lastResult.newBest, 'solving it records today\'s time');
    await sleep(300);
    ok(document.getElementById('result-title').textContent === 'Daily Puzzle Solved!' && document.getElementById('result-stars').hidden, 'Daily result: no stars');
    press('Escape', document.body);
    ok(state.phase === 'menu' && /Today's best/.test(document.getElementById('daily-best').textContent), 'the menu shows today\'s best time');

    // ---------- Pause ----------
    startLevel(0);
    press('p', canvas);
    ok(state.phase === 'paused' && !state.clockRunning, 'P pauses and stops the clock');
    ok(trySelection(startOf(state.words[0]), wordEnd(state.words[0])) === null, 'no selecting while paused');
    clickEl(document.getElementById('resume-btn'));
    ok(state.phase === 'playing' && state.clockRunning, 'Resume continues');
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    ok(state.phase === 'paused', 'hiding the tab pauses the game');
    delete document.hidden;
    togglePause();

    // ---------- Esc, sound ----------
    press('Escape', canvas);
    ok(state.phase === 'levels', 'Esc while playing goes to the level select');
    press('Escape', document.body);
    ok(state.phase === 'menu', 'Esc again goes to the menu');
    const s0 = state.soundOn;
    press('m', document.body);
    ok(state.soundOn === !s0 && soundButton.textContent === 'Sound: ' + (state.soundOn ? 'On' : 'Off'), 'M toggles sound');
    press('m', document.body);

    // ---------- Loading ----------
    localStorage.setItem('retroverse:word-search', JSON.stringify({ version: 1, unlocked: 4, levels: { 1: { stars: 2, best: 900 }, 99: { stars: 3, best: 1 } }, daily: { '2026-12-01': 75, 'nope': 3, '2026-12-02': -4 }, soundOn: false, lastLevel: 3 }));
    state.progress = { unlocked: 1, levels: {}, daily: {} };
    loadProgress();
    ok(state.progress.unlocked === 4 && state.progress.levels['1'].best === 900 && !state.progress.levels['99'] && state.soundOn === false && state.levelIndex === 2, 'loading restores progress and ignores bad entries');
    ok(state.progress.daily['2026-12-01'] === 75 && !('nope' in state.progress.daily) && !('2026-12-02' in state.progress.daily), 'daily times load, bad ones are dropped');
    localStorage.setItem('retroverse:word-search', '{broken');
    let threw = false;
    try { loadProgress(); } catch (e) { threw = true; }
    ok(!threw, 'broken saved data does not crash the game');
    state.soundOn = true;
  } catch (e) {
    ok(false, 'EXCEPTION ' + e.stack);
  }
  finish();
})();
