// Tests for 104 · Velvet Hearts (run with: npm test -- 104-velvet-hearts)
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
    const frozen = S.clock; await sleep(120);
    ok(S.clock === frozen, 'nothing moves while paused');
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
    ok(JSON.parse(localStorage.getItem('retroverse:velvet-hearts')).version === 1, 'saved as retroverse:velvet-hearts, version 1');
    localStorage.setItem(STORAGE_KEY, '{"version":1,"unlocked":"x","levels":{"1":{"stars":99}}}'); loadProgress();
    ok(progress.unlocked === 1 && progress.levels[1].stars === 3, 'odd values in a save are repaired');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); updateGame(STEP); drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');
    game.silent = true;   // no sounds or particles while the robots play

    // ---------- Rules ----------
    const C = (rank, suit) => suit * 13 + RANK_NAMES.indexOf(rank);
    const base = { trick: [], broken: false, trickNo: 3 };
    ok(legalCards({ ...base, trickNo: 0, hand: [C('2', 0), C('A', 0), C('5', 3)] }).join() === '0', 'the 2♣ leads the first trick');
    ok(legalCards({ ...base, hand: [C('4', 0), C('5', 3)] }).join() === String(C('4', 0)), 'hearts cannot be led until broken');
    ok(legalCards({ ...base, hand: [C('4', 3), C('5', 3)] }).length === 2, 'unless only hearts are left');
    ok(legalCards({ ...base, trick: [{ p: 1, c: C('9', 1) }], hand: [C('4', 1), C('A', 2)] }).join() === String(C('4', 1)), 'you must follow suit');
    ok(legalCards({ ...base, trickNo: 0, trick: [{ p: 1, c: 0 }], hand: [QUEEN, C('5', 3), C('9', 1)] }).join() === String(C('9', 1)), 'no points on the first trick');
    ok(trickWinner([{ p: 0, c: C('5', 1) }, { p: 1, c: C('A', 3) }, { p: 2, c: C('9', 1) }]).p === 2, 'the highest card of the led suit wins');
    ok(scoreDeal([13, 0, 8, 5], -1).join() === '13,0,8,5', 'points are counted as taken');
    ok(scoreDeal([0, 26, 0, 0], -1).join() === '26,0,26,26', 'shooting the moon gives the others 26');
    ok(scoreDeal([20, 6, 0, 0], 1).join() === '20,-4,0,0', 'the jack of diamonds takes 10 off');
    ok(starsFor([9, 2, 8, 7], { two: 6, three: 2 }, 0) === 0 && starsFor([7, 9, 9, 9], { two: 6, three: 2 }, 0) === 1 && starsFor([5, 9, 9, 9], { two: 6, three: 2 }, 0) === 2 && starsFor([2, 9, 9, 9], { two: 6, three: 2 }, 0) === 3 && starsFor([2, 9, 9, 9], { two: 6, three: 2 }, 1) === 2, 'stars: win, low scores, and hints cost the third star');

    // ---------- Controls ----------
    random = makeRandom(5); startLevel(1);
    ok(S.phase === 'pass' && S.hands.every(h => h.length === 13) && new Set(S.hands.flat()).size === 52, 'a deal gives 13 different cards to everyone');
    press(' '); press('ArrowRight'); press(' '); press('ArrowRight'); press(' ');
    ok(S.selected.length === 3, 'arrows and Space choose three cards');
    const given = S.selected.slice(); press('ArrowUp');
    ok(S.phase === 'play' && S.hands.every(h => h.length === 13) && new Set(S.hands.flat()).size === 52 && given.every(c => S.hands[1].includes(c)), 'passing left hands the cards to Marigold');
    startLevel(1); for (let i = 0; i < 3; i++) { const r = handSpots()[i]; onPointer('down', r.x + 5, r.y + 30, 'mouse'); }
    ok(S.selected.length === 3, 'clicking cards selects them');
    let b = actionButton(); onPointer('down', b.x + 20, b.y + 20, 'mouse'); ok(S.phase === 'play', 'the Pass button passes');
    press('h'); ok(S.hints === (S.turn === 0 ? 1 : 0), 'H gives a hint only on your turn');
    const toMe = () => { for (let i = 0; i < 3000 && !(S.phase === 'play' && S.turn === 0); i++) { S.timer = 0; updateGame(STEP); } };
    random = makeRandom(6); startLevel(0); toMe();
    press('h'); ok(S.hint.length === 1 && legalCards(viewOf(0)).includes(S.hint[0]), 'the hint is a legal card');
    let at = S.hands[0].indexOf(S.hint[0]), r = handSpots()[at];
    onPointer('down', r.x + 5, r.y + 30, 'touch'); ok(S.hands[0].length === 13 - S.trickNo, 'one finger tap only lifts a card');
    onPointer('down', r.x + 5, r.y + 30, 'touch'); ok(S.hands[0].length === 12 - S.trickNo, 'a second tap plays it');

    // ---------- Computer players ----------
    random = makeRandom(9); let legalAlways = true, sums = true;
    for (let g = 0; g < 40; g++) {
      startLevel(1 + g % 3);
      while (S.phase !== 'summary') {
        if (S.phase === 'pass') { S.selected = choosePass(S.hands[0], g % 3); passCards(); continue; }
        if (S.phase === 'play' && !playCard(chooseCard(viewOf(S.turn), g % 3))) legalAlways = false;
        if (S.phase === 'trickend') takeTrick();
        if (!legalAlways) break;
      }
      const total = S.deal.result.reduce((a, v) => a + v, 0);
      if (![26, 78, 16, 68].includes(total)) sums = false;
    }
    ok(legalAlways, '40 computer deals: every card played is allowed');
    ok(sums, 'every deal hands out the right number of points');
    random = makeRandom(2); const open9 = (c) => (c >= 3 && c < 6) || (c >= 13 && c < 19);
    const hidden = imagineHands(0, [0, 1, 2], [3, 3, 3, 3], Array.from({ length: 52 }, (_, c) => c > 2 && !open9(c)), [[], [true, false, false, false], [false, false, false, false], [false, false, false, false]]);
    ok(hidden[1].length === 3 && hidden[1].every(c => suitOf(c) !== 0) && hidden.every(h => h.length === 3), 'imagined hands respect who is out of a suit');
    random = makeRandom(4); startLevel(9); S.selected = choosePass(S.hands[0], 2); passCards();
    let slow = 0;
    for (let i = 0; i < 8; i++) { const t0 = performance.now(); playCard(expertCard(viewOf(S.turn))); slow = Math.max(slow, performance.now() - t0); if (S.phase === 'trickend') takeTrick(); }
    ok(slow < 900, 'the expert answers quickly (' + Math.round(slow) + ' ms)');

    // ---------- A sensible robot plays every level ----------
    const summary = [];
    for (let l = 0; l < 10; l++) {
      let wins = 0, top = 0, games = 0;
      for (let g = 0; g < 40 && (games < 4 || wins === 0); g++, games++) {
        random = makeRandom(100 * l + g); startLevel(l);
        while (game.state === 'playing') {
          if (S.phase === 'pass') { S.selected = choosePass(S.hands[0], 2); passCards(); }
          else if (S.phase === 'summary') carryOn();
          else if (S.phase === 'play' && S.turn === 0) playCard(sensibleCard(viewOf(0)));
          else { S.timer = 0; updateGame(STEP); }
        }
        if (game.result.won) wins++;
        top = Math.max(top, game.result.stars);
      }
      summary.push(`L${l + 1}:${wins}/${games} ${top}★`);
      ok(wins > 0, `level ${l + 1} can be won (${wins} of ${games} matches, best ${top}★)`);
    }
    T.out.push('robot ' + summary.join('  '));
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
