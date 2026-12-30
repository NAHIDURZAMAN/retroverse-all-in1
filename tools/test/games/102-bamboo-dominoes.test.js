// Tests for 102 · Bamboo Dominoes (run with: npm test -- 102-bamboo-dominoes)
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
    ok(makeSet(6).length === 28 && makeSet(9).length === 55 && makeSet(4).length === 15, 'the sets have 15, 28 and 55 tiles');
    let line = place([], [3, 5], 'right');
    line = place(line, [6, 5], 'right');
    line = place(line, [3, 1], 'left');
    ok(JSON.stringify(line) === '[[1,3],[3,5],[5,6]]', 'tiles are turned so the numbers touch');
    ok(fits([1, 6], line).join() === 'left,right' && fits([2, 2], line).length === 0 && fits([6, 0], line).join() === 'right', 'fits knows which ends a tile matches');
    const keep = JSON.stringify(line); place(line, [1, 1], 'left'); ok(JSON.stringify(line) === keep, 'place never changes the old line');
    ok(legalMoves([[1, 1], [4, 4]], [[1, 1]]).length === 1, 'two equal ends count as one move');
    ok(scoreRound([[], [[6, 6], [1, 2]]], 0).points === 15, 'going out scores the dots left in the other hand');
    const blocked = scoreRound([[[1, 1]], [[5, 6]]], -1);
    ok(blocked.winner === 0 && blocked.points === 9 && scoreRound([[[1, 2]], [[0, 3]]], -1).winner === -1, 'a blocked round goes to the lighter hand, or nobody');
    ok(starsFor(29, 20, LEVELS[2], 0) === 0 && starsFor(30, 29, LEVELS[2], 0) === 1 && starsFor(31, 20, LEVELS[2], 0) === 2 && starsFor(40, 0, LEVELS[2], 0) === 3 && starsFor(40, 0, LEVELS[2], 1) === 2, 'stars: reach the target, margins, hints cost the third');

    // ---------- Computer ----------
    random = makeRandom(5);
    const view = { hand: [[6, 6], [6, 1]], chain: [[6, 2]], set: 6, oppCount: 3, voids: new Set(), block: false };
    ok(legalMoves(view.hand, view.chain).some((m) => JSON.stringify(m) === JSON.stringify(sampleMove(view, 30))), 'the computer only picks legal moves');
    ok(chooseMove({ ...view, hand: [[0, 0]] }, 4, 0) === null, 'no move when nothing fits');
    const heavy = topMove([[1, 2], [2, 6]], [[2, 2]], null, 1); ok(heavy.i === 1, 'a simple panda plays the heaviest tile');
    startLevel(8); S.hands = [[[1, 1]], [[2, 3], [4, 5], [6, 6]]]; const t0 = performance.now(); sampleMove(viewFor(1), 60);
    ok(performance.now() - t0 < 800, 'the strongest Reed answers quickly');

    // ---------- Playing ----------
    startLevel(2);
    ok(S.hands[0].length === 7 && S.hands[1].length === 7 && S.yard.length === 14 && S.turn === 0, 'level 3 deals 7 tiles each and you start');
    ok(!drawOrPass(), 'no drawing while you can play');
    press(' '); ok(S.chain.length === 1 && S.turn === 1, 'Space lays the chosen tile');
    ok(!canAct(), 'you cannot act on Reed’s turn');
    for (let i = 0; i < 600 && S.turn === 1; i++) updateGame(STEP);
    ok(S.turn === 0 || S.roundEnd, 'Reed answers');
    startLevel(2); S.chain = [[2, 3]]; S.hands[0] = [[2, 3], [5, 5]];
    press('1'); ok(S.picked === 0, 'a tile that fits both ends asks which end');
    press('ArrowLeft'); ok(S.chain.length === 2 && S.chain[0][1] === 2, 'left arrow lays it on the left');
    startLevel(2); S.chain = [[2, 3]]; S.hands[0] = [[5, 5]]; const basket = S.yard.length;
    press('d'); ok(S.hands[0].length === 2 && S.yard.length === basket - 1 && S.turn === 0, 'D draws when nothing fits');
    startLevel(3); S.chain = [[2, 3]]; S.hands[0] = [[5, 5]]; press(' ');
    ok(S.turn === 1 && S.voids[0].has(2) && S.voids[0].has(3), 'block dominoes: you pass, and Reed remembers');
    startLevel(3); S.chain = [[2, 3]]; S.hands = [[[5, 5]], [[6, 6]]]; drawOrPass(); drawOrPass();
    ok(S.roundEnd && S.roundEnd.winner === 0 && S.scores[0] === 2, 'two passes block the round');
    press(' '); ok(!S.roundEnd && S.round === 2 && S.chain.length === 0, 'Space starts the next round');
    startLevel(4); ok(S.turn === 1, 'on level 5 Reed starts');
    startLevel(2); const hb = handLayout()[0]; const tile0 = S.hands[0][0].join(); onPointer('down', hb.x + 5, hb.y + 5);
    ok(S.chain.length === 1 && [S.chain[0].join(), [...S.chain[0]].reverse().join()].includes(tile0), 'tapping a tile lays it');
    startLevel(2); press('h'); ok(S.hint >= 0 && S.hints === 1, 'H shows a hint');
    startExtra(); ok(S.hidden && !canAct(), '2 players: tiles stay hidden until the player is ready');
    press(' '); ok(!S.hidden, 'Space shows the tiles'); press(' '); ok(S.turn === 1 && S.hidden, 'and are hidden again for the next player');
    layout(true); S.chain = makeSet(9); const a = tableArea();
    ok(chainLayout().every((t) => t.x >= a.x - 1 && t.x + t.w <= a.x + a.w + 1 && t.y >= a.y - 1 && t.y + t.h <= a.y + a.h + 1), 'even 55 tiles fit on a phone-sized mat');
    startLevel(6); S.hands[0] = makeSet(9).slice(0, 30);
    ok(handLayout().every((p) => p.x >= 0 && p.x + p.w <= W && p.y > 300 && p.y + p.h <= H - 56), 'a big hand stays on screen');
    resize();

    // ---------- A strong robot plays every level ----------
    for (let l = 0; l < 10; l++) {
      let wins = 0, top = 0;
      for (let g = 0; g < 4; g++) {
        random = makeRandom(100 * l + g + 7); startLevel(l);
        for (let k = 0; k < 3000 && game.state === 'playing'; k++) {
          if (S.roundEnd) newRound();
          else if (S.turn === 0) { const m = sampleMove(viewFor(0), 25); if (m) playTile(m.i, m.side); else drawOrPass(); }
          else { S.think = 0; updateGame(STEP); }
        }
        if (game.result && game.result.won) wins++;
        top = Math.max(top, game.result ? game.result.stars : 0);
      }
      ok(wins > 0, `level ${l + 1} can be won (${wins} of 4 matches, best ${top}★)`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
