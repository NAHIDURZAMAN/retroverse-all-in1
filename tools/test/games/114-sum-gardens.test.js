// Tests for 114 · Sum Gardens (run with: npm test -- 114-sum-gardens)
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
    const g = parseGarden(['###', '#12', '#31']);
    ok(g.runs.length === 4 && g.runs.map(r => r.sum).join() === '3,4,4,3', 'sums are worked out for every run');
    const vals = a => [0, 0, 0, 0, a[0], a[1], 0, a[2], a[3]];
    ok(isSolved(g, vals([1, 2, 3, 1])) && !isSolved(g, vals([2, 1, 3, 1])) && runState(g.runs[0], vals([2, 2, 0, 0])) === 'wrong' && runState(g.runs[0], vals([1, 0, 0, 0])) === 'open', 'runs are judged right, wrong or open');
    ok(repeats(g, vals([2, 2, 0, 0])).size === 2, 'repeated numbers are noticed');
    ok(starsFor(0, 10, LEVELS[0]) === 3 && starsFor(1, 10, LEVELS[0]) === 2 && starsFor(1, 1e4, LEVELS[0]) === 1, 'stars: solved, no hints, in time');

    // ---------- Controls ----------
    startLevel(1); const first = S.cursor; press('5'); ok(S.values[first] === 5, 'number keys plant');
    press('Backspace'); ok(S.values[first] === 0, 'Backspace clears'); press('u'); ok(S.values[first] === 5, 'U undoes'); press('z'); ok(S.values[first] === 0, 'Z undoes');
    press('n'); press('3'); ok(S.noting && S.notes[first] === 4 && S.values[first] === 0, 'N writes pencil notes'); press('3'); ok(S.notes[first] === 0, 'a note can be rubbed out'); press('n');
    press('ArrowRight'); ok(S.cursor !== first && S.garden.answer[S.cursor], 'arrow keys move between beds'); press('ArrowLeft'); ok(S.cursor === first, 'and back');
    press('h'); ok(S.hints === 1 && S.values[first] === S.garden.answer[first], 'H gives a hint'); press('0'); ok(S.values[first] === S.garden.answer[first], 'a hinted bed stays');
    press('r'); ok(S.hints === 0 && S.values.every(v => !v), 'R restarts');
    const last = S.garden.beds[S.garden.beds.length - 1];
    onPointer('down', cellPosition(last).x, cellPosition(last).y); ok(S.cursor === last, 'a click picks a bed');
    const mid = b => [b.x + b.w / 2, b.y + b.h / 2];
    onPointer('down', ...mid(DIGIT_KEYS[6])); ok(S.values[last] === 7, 'the number buttons plant');
    onPointer('down', ...mid(TOOLS[1])); ok(S.values[last] === 0, 'Erase button');
    onPointer('down', ...mid(TOOLS[2])); ok(S.values[last] === 7, 'Undo button');
    onPointer('down', ...mid(TOOLS[0])); ok(S.noting, 'Notes button');
    onPointer('down', ...mid(TOOLS[3])); ok(S.hints === 1, 'Hint button');
    const box = canvas.getBoundingClientRect();
    startLevel(1); const at = cellPosition(last);
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', clientX: box.left + at.x / W * box.width, clientY: box.top + at.y / H * box.height }));
    ok(S.cursor === last, 'touching the canvas picks a bed');
    ok(canvas.getBoundingClientRect().bottom <= innerHeight + 1, 'the board fits the window');
    startLevel(0); updateGame(1.5); ok(S.time >= 1.5, 'the clock runs');

    // ---------- Every garden: one answer only, and it can be played ----------
    // An independent counter (stops at 2): fill the bed with the fewest choices first
    function count(map) {
      const gd = parseGarden(map), v = gd.answer.map(() => 0);
      const sets = {};
      for (let m = 0; m < 512; m++) { let n = 0, s = 0; for (let d = 1; d <= 9; d++) if (m >> (d - 1) & 1) { n++; s += d; } (sets[n + ',' + s] = sets[n + ',' + s] || []).push(m); }
      const of = {}; gd.beds.forEach(c => of[c] = gd.runs.filter(r => r.cells.includes(c)));
      const allowed = run => { let used = 0; for (const c of run.cells) if (v[c]) used |= 1 << (v[c] - 1); let u = 0; for (const m of sets[run.cells.length + ',' + run.sum] || []) if ((m & used) === used) u |= m; return u & ~used; };
      let found = 0;
      (function go() {
        if (found > 1) return;
        const cand = {}; let best = -1, n = 99;
        for (const c of gd.beds) if (!v[c]) {
          cand[c] = allowed(of[c][0]) & allowed(of[c][1]);
          let k = 0; for (let m = cand[c]; m; m &= m - 1) k++;
          if (!k) return;
          if (k < n) { n = k; best = c; }
        }
        // a number that only one empty bed of a run can still take must go there
        for (const r of gd.runs) {
          let used = 0; for (const c of r.cells) if (v[c]) used |= 1 << (v[c] - 1);
          let must = 511; for (const m of sets[r.cells.length + ',' + r.sum] || []) if ((m & used) === used) must &= m;
          for (let m = must & ~used; m; m &= m - 1) {
            const where = r.cells.filter(c => !v[c] && cand[c] & (m & -m));
            if (!where.length) return;
            if (where.length === 1 && n > 1) { n = 1; best = where[0]; cand[best] = m & -m; }
          }
        }
        if (best < 0) { found++; return; }
        for (let m = cand[best]; m; m &= m - 1) { v[best] = 32 - Math.clz32(m & -m); go(); v[best] = 0; }
      })();
      return found;
    }
    ok(count(['###', '#12', '#21']) === 2, 'the counter can tell two answers apart');
    for (let l = 0; l < LEVELS.length; l++) {
      const gd = parseGarden(LEVELS[l].map);
      ok(LEVELS[l].map.every(r => r.length === gd.width) && gd.runs.every(r => r.cells.length >= 2 && new Set(r.cells.map(c => gd.answer[c])).size === r.cells.length) && gd.beds.every(c => gd.runs.filter(r => r.cells.includes(c)).length === 2), `level ${l + 1}: every bed is in two proper runs`);
      ok(count(LEVELS[l].map) === 1, `level ${l + 1}: exactly one answer`);
      progress = { unlocked: 10, levels: {}, extraBest: 0 };
      startLevel(l);
      for (const c of S.garden.beds) { S.cursor = c; press(String(S.garden.answer[c])); }
      ok(game.result && game.result.won && game.result.stars === 3, `level ${l + 1} can be won with 3 stars`);
    }
    startLevel(9); let n = 0; while (!S.solved && n++ < 200) hint(); ok(S.solved && game.result.won, 'hints alone finish the grand garden');
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
