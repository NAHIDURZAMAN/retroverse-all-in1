// Tests for 107 · Desert Pyramids (run with: npm test -- 107-desert-pyramids)
(async function () {
  try {
    // ---------- Screens, saving and pausing (every game has the same shell) ----------
    localStorage.clear(); loadProgress(); TIMING.ending = 0.05;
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
    game.silent = true;   // no sounds or particles while the robot plays
    // ---------- Rules ----------
    const t = (r, id) => ({ r, id: id === undefined ? r : id, s: 0 });
    // A two-row pyramid: place 0 on top, places 1 and 2 covering it
    const small = (a, b, c, extra) => Object.assign({
      level: { passes: 0 }, places: [{ x: 1, row: 0, over: [1, 2] }, { x: 0, row: 1, over: [] }, { x: 2, row: 1, over: [] }],
      pyr: [a, b, c], stock: [], waste: [], used: 0,
    }, extra);
    let s = small(t(4), t(6), t(7));
    ok(!isFree(s, 0) && isFree(s, 1), 'a tablet with something on it is covered');
    ok(applyMove(s, 'p1+p2') && !applyMove(s, 'p0+p1'), 'two open tablets making 13 lift together; a covered one does not');
    ok(isFree(applyMove(s, 'p1+p2'), 0), 'lifting both covers frees the tablet below');
    ok(!applyMove(small(t(1), t(6), t(8)), 'p1+p2') && !applyMove(s, 'p1') && !applyMove(s, 'p1+p1'), 'other sums, lone non-kings and doubles are refused');
    ok(applyMove(small(t(4), t(13), t(2)), 'p1'), 'a king lifts alone');
    s = small(t(4), t(6), t(2), { waste: [t(13, 20), t(7, 21)] });
    ok(applyMove(s, 'p1+w').waste.length === 1 && applyMove(applyMove(s, 'p1+w'), 'w').waste.length === 0, 'the waste pairs with the pyramid, and its king lifts alone');
    s = small(t(4), t(6), t(2), { level: { passes: 2 }, stock: [t(1, 30), t(2, 31)] });
    let d = applyMove(applyMove(s, 'd'), 'd'); ok(d.waste.length === 2 && d.waste[1].id === 30, 'drawing turns one tablet at a time');
    d = applyMove(d, 'd'); ok(d.used === 1 && d.stock[1].id === 31, 'the pile is gathered up in the same order');
    d = applyMove(applyMove(d, 'd'), 'd'); ok(!applyMove(d, 'd'), 'no more trips than the level allows');
    ok(solve(small(t(13), t(5), t(8))).join(' ') === 'p1+p2 p0', 'the solver clears a small pyramid');
    ok(solve(small(t(1), t(5), t(5))) === null, 'and knows when there is no way');

    // ---------- Every level can be won ----------
    for (let l = 0; l < 10; l++) {
      startLevel(l);
      const level = LEVELS[l];
      const ids = [...S.state.pyr, ...S.state.stock].map(c => c.id);
      let allowed = true;
      for (const m of level.sol.split(' ')) if (!play(m)) { allowed = false; break; }
      ok(ids.length === level.suits * 13 && new Set(ids).size === ids.length && allowed && isWon(S.state) && game.result && game.result.stars === 3,
        `level ${l + 1} can be won with 3★ (${S.moves} moves, limit ${parFor(level)[1]})`);
    }
    startLevel(4);
    for (let i = 0; i < 300 && game.state === 'playing'; i++) { showHint(); play(S.hint[0] === 's' ? 'd' : S.hint.join('+')); }
    ok(isWon(S.state) && game.result.stars < 3, 'following the hints wins, but hints cost the third star');

    // ---------- Stars, undo, hint ----------
    ok(starsFor(40, 0, [60, 50]) === 3 && starsFor(40, 1, [60, 50]) === 2 && starsFor(55, 0, [60, 50]) === 2 && starsFor(61, 0, [60, 50]) === 1, 'stars: move limits, and hints cost the third star');
    startLevel(4);
    const start = stateKey(S.state);
    ok(!undo(), 'nothing to undo at the start');
    press('d'); ok(S.state.waste.length === 1 && S.moves === 1, 'D draws');
    press('u'); ok(stateKey(S.state) === start && S.moves === 2, 'U takes the move back and counts as a move');
    press('h'); ok(S.hint && S.hints === 1, 'H shows a hint');
    press('d'); press('z'); ok(stateKey(S.state) === start, 'Z undoes too');
    press('d'); press('d'); showHint(); ok(S.hint && S.hints === 2, 'a hint also works away from the stored line');

    // ---------- Keyboard, mouse and touch ----------
    const tap = (name) => { const b = layout().where[name]; onPointer('down', b.x + b.w / 2, b.y + 8); };
    const firstPair = () => {
      startLevel(0);
      for (const m of LEVELS[0].sol.split(' ')) { if (m.includes('+')) return m.split('+'); play(m); }
    };
    let [a, b] = firstPair(); let before = leftCount(S.state);
    tap(a); ok(S.sel === a, 'a tap chooses a tablet');
    tap(a); ok(S.sel === null, 'tapping it again lets go');
    tap(a); tap(b); ok(leftCount(S.state) < before && S.sel === null, 'tapping its partner lifts both');
    [a, b] = firstPair(); before = leftCount(S.state);
    S.cursor = a; press(' '); S.cursor = b; press('Enter'); ok(leftCount(S.state) < before, 'Space and Enter pick a pair');
    startLevel(0); const moves = S.moves; tap('s'); ok(S.moves === moves + 1, 'tapping the pile draws');
    press('ArrowDown'); ok(S.cursor === 's', 'down reaches the draw pile');
    press('ArrowRight'); ok(S.cursor === 'w', 'right moves to the waste');
    press('ArrowUp'); ok(S.cursor === openNames()[0], 'up returns to the pyramid');
    press('ArrowRight'); ok(S.cursor === openNames()[1], 'arrows walk along the open tablets');
    tap('p0'); ok(S.sel === null && S.message === 'That tablet is still covered', 'a covered tablet is refused');
    startLevel(4); const bar = layout().buttons; press('d');
    onPointer('down', bar[0].x + 20, bar[0].y + 20); ok(S.state.waste.length === 0, 'the Undo button works');
    onPointer('down', bar[1].x + 20, bar[1].y + 20); ok(S.hints === 1, 'the Hint button works');
    const box = canvas.getBoundingClientRect(); const at = layout().where.s;
    canvas.dispatchEvent(new PointerEvent('pointerdown', { clientX: box.left + (at.x + 10) / W * box.width, clientY: box.top + (at.y + 10) / H * box.height, bubbles: true, pointerType: 'touch' }));
    ok(S.state.waste.length === 1, 'a real pointer event reaches the draw pile');

    // ---------- Nothing is ever lost ----------
    let whole = true;
    for (let g = 0; g < 60; g++) {
      const next = makeRandom(g);
      let p = dealState(LEVELS[g % 10]);
      for (let n = 0; n < 150; n++) {
        const list = listMoves(p);
        if (!list.length) break;
        const q = applyMove(p, list[Math.floor(next() * list.length)]);
        if (!q) { whole = false; break; }
        p = q;
      }
    }
    ok(whole, '60 random games: every listed move is legal');

    // ---------- Tall and wide deserts ----------
    for (const [w, h] of [[720, 900], [720, 1300], [960, 700]]) {
      W = w; H = h;
      let inside = true, clear = true;
      for (let l = 0; l < 10; l++) {
        startLevel(l);
        const L = layout();
        for (const key in L.where) { const r = L.where[key]; if (r.x < 0 || r.x + r.w > W || r.y < 0 || r.y + r.h > L.msg.y) inside = false; }
        const bottom = Math.max(...S.state.places.map((p, i) => L.where['p' + i].y + L.ch));
        if (L.where.s.y < bottom) clear = false;
        drawFrame(1);
      }
      ok(inside, `everything fits a ${w}×${h} desert`);
      ok(clear, `the piles stay below the pyramid at ${w}×${h}`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
