// Tests for 97 · Ink Boxes (run with: npm test -- 97-ink-boxes)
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

    // ---------- Rules ----------
    const page = makePage(3, 3);
    ok(page.boxes.length === 9 && page.lines.length === 24, 'a 3 by 3 page has 9 boxes and 24 lines');
    ok(makePage(3, 3, [[1, 1]]).boxes.length === 8 && makePage(3, 3, [[1, 1]]).lines.length === 24, 'a blot removes its box, not the shared lines');
    ok(makePage(3, 3, [[0, 0]]).lines.length === 22, 'lines that border no box disappear');
    ok(LEVELS.every(l => (l.start || []).every(i => i < makePage(l.cols, l.rows, l.blots).lines.length)), 'every printed line is on its page');
    ok(LEVELS.every(l => { const p = makePage(l.cols, l.rows, l.blots); const m = p.lines.map((_, i) => ((l.start || []).includes(i) ? 3 : 0)); return p.boxes.every((_, b) => sides(p, m, b) < 3); }), 'no level starts with a box ready to take');
    const marks = new Array(24).fill(0);
    for (const i of page.boxes[0].lines.slice(0, 3)) marks[i] = 1;
    const last = page.boxes[0].lines[3];
    ok(closes(page, marks, last).length === 1 && harvest(page, marks) >= 1, 'the fourth side closes a box');
    ok(!isSafe(page, marks, last), 'a box with sides already is not safe to touch');

    // ---------- Computer ----------
    const smart = { skill: 4, slip: 0, solve: 0 };
    ok(chooseLine(page, marks, smart) === last, 'the computer takes a box');
    const plain = (p, m) => { let best = null; for (const l of freeLines(m)) { const got = closes(p, m, l).length; m[l] = 1; const v = got ? got + plain(p, m) : -plain(p, m); m[l] = 0; if (best === null || v > best) best = v; } return best === null ? 0 : best; };
    const tiny = makePage(1, 2);
    const t = new Array(tiny.lines.length).fill(0);
    ok(solveEnd(tiny, t).value === plain(tiny, t.slice()), 'perfect play on two boxes is found');
    const two = makePage(2, 2);
    let same = true;
    random = makeRandom(9);
    for (let g = 0; g < 12; g++) { const m = new Array(12).fill(0); for (let k = 0; k < 5; k++) m[pick(freeLines(m))] = 1; if (solveEnd(two, m).value !== plain(two, m)) same = false; }
    ok(same, 'the fast end solver agrees with checking everything');
    // A chain of three boxes: taking one leaves two, which are handed back to keep control
    const strip = makePage(3, 2);
    const s = new Array(strip.lines.length).fill(0);
    strip.lines.forEach((l, i) => { if (l.across) s[i] = 1; });
    const ends = strip.lines.map((l, i) => i).filter(i => !strip.lines[i].across && strip.lines[i].x === 0 && strip.lines[i].y === 0);
    s[ends[0]] = 1;
    const before = s.join();
    const move = chooseLine(strip, s, smart);
    ok(move >= 0 && s.join() === before, 'thinking never changes the page');
    s[chooseLine(strip, s, smart)] = 2;
    const cross = chooseLine(strip, s, smart);
    ok(closes(strip, s, cross).length === 0, 'with two boxes of a chain left it double-crosses');
    const big = makePage(5, 5);
    const bm = new Array(big.lines.length).fill(0);
    random = makeRandom(2);
    while (freeLines(bm).length > 13) bm[chooseLine(big, bm, { skill: 3, slip: 0, solve: 0 })] = 1;
    const t0 = performance.now(); chooseLine(big, bm, LEVELS[9]); const spent = performance.now() - t0;
    ok(spent < 1500, 'the sharpest Quill answers quickly (' + Math.round(spent) + ' ms)');

    // ---------- Playing ----------
    ok(starsFor(0, LEVELS[0], 0) === 0 && starsFor(1, LEVELS[0], 0) === 1 && starsFor(3, LEVELS[0], 0) === 2 && starsFor(5, LEVELS[0], 0) === 3 && starsFor(5, LEVELS[0], 1) === 2, 'stars: win, margins, and help costs the third star');
    const settle = () => { for (let i = 0; i < 9000 && game.state === 'playing' && !isHuman(); i++) updateGame(STEP); };
    startLevel(0); press(' '); ok(S.marks[0] === 1 && S.turn === 1, 'Space draws the line at the cursor');
    ok(!draw(1), 'not while Quill is thinking'); settle(); ok(S.turn === 0 && S.history.length >= 2, 'Quill answers');
    ok(!draw(0), 'a line cannot be drawn twice');
    press('ArrowDown'); ok(S.cursor !== 0, 'arrows move the cursor');
    const seen = new Set([S.cursor]); const walk = [S.cursor];
    while (walk.length) { const at = walk.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = neighbour(at, dx, dy); if (!seen.has(n)) { seen.add(n); walk.push(n); } } }
    ok(seen.size === S.page.lines.length, 'the arrows can reach every line');
    press('u'); ok(S.history.length === 0 && S.helps === 1 && S.turn === 0, 'U takes back your line and the answer');
    press('h'); ok(S.hint >= 0 && S.helps === 2, 'H shows a hint');
    startLevel(0); const at = lineMiddle(7); onPointer('down', at.x, at.y); ok(S.marks[7] === 1, 'clicking between two dots draws');
    startLevel(4); ok(S.turn === 1, 'on level 5 Quill starts'); settle(); ok(S.turn === 0, 'and then it is your turn');
    startExtra();
    const [a, b, c, d] = S.page.boxes[0].lines;
    draw(a); ok(S.turn === 1, '2 players: the turn passes'); draw(b); draw(c); draw(d);
    ok(S.owner[0] === 1 && S.turn === 1, 'closing a box keeps the turn');
    for (let i = 0; i < S.marks.length; i++) draw(i);
    ok(game.state === 'ending' && score(0) + score(1) === 25, 'a full page ends a 2-player game');

    // ---------- A strong robot plays every level ----------
    const summary = [];
    for (let l = 0; l < 10; l++) {
      let wins = 0, top = 0; const diffs = [];
      for (let g = 0; g < 6; g++) {
        random = makeRandom(100 * l + g + 1); startLevel(l);
        for (let turns = 0; turns < 400 && game.state === 'playing'; turns++) {
          if (!isHuman()) { S.think = 0; updateGame(STEP); continue; }
          draw(bestLine(S.page, S.marks));
        }
        const diff = score(0) - score(1); diffs.push(diff); if (diff > 0) wins++; top = Math.max(top, game.result.stars);
        await sleep(0);
      }
      summary.push(`L${l + 1}:${diffs.join('/')}`);
      ok(wins > 0 && top === 3, `level ${l + 1} can be won (${wins} of 6 games, best ${top}★)`);
    }
    T.out.push('margins ' + summary.join('  '));
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
