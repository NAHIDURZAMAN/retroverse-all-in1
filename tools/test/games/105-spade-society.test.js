// Tests for 105 · Spade Society (run with: npm test -- 105-spade-society)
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
    ok(JSON.parse(localStorage.getItem('retroverse:spade-society')).version === 1, 'saved as retroverse:spade-society, version 1');
    localStorage.setItem(STORAGE_KEY, '{"version":1,"unlocked":"x","levels":{"1":{"stars":99}}}'); loadProgress();
    ok(progress.unlocked === 1 && progress.levels[1].stars === 3, 'odd values in a save are repaired');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); updateGame(STEP); drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');
    game.silent = true;   // no sounds or particles while the robots play

    // ---------- Rules ----------
    const C = (rank, suit) => suit * 13 + RANK_NAMES.indexOf(rank);
    ok(legalCards({ trick: [], broken: false, hand: [C('4', 0), C('A', 2)] }).join() === String(C('4', 0)), 'spades cannot be led until broken');
    ok(legalCards({ trick: [], broken: false, hand: [C('4', 2), C('A', 2)] }).length === 2, 'unless only spades are left');
    ok(legalCards({ trick: [{ p: 1, c: C('9', 1) }], broken: false, hand: [C('4', 1), C('A', 2)] }).join() === String(C('4', 1)), 'you must follow suit');
    ok(trickWinner([{ p: 0, c: C('A', 1) }, { p: 1, c: C('2', 2) }, { p: 2, c: C('K', 1) }], SPADES).p === 1, 'a small spade beats a high diamond');
    let r = scoreTeam([4, 3, 3, 2], [5, 0, 3, 0], 0, 0, 10);
    ok(r.points === 71 && r.bags === 1, 'a made bid scores 10 a trick plus 1 a bag');
    ok(scoreTeam([4, 3, 3, 2], [3, 0, 3, 0], 0, 0, 10).points === -70, 'a missed bid loses 10 a trick');
    ok(scoreTeam([0, 3, 4, 3], [0, 0, 4, 0], 0, 0, 10).points === 140, 'a made nil adds 100');
    r = scoreTeam([0, 3, 4, 3], [2, 0, 4, 0], 0, 0, 10);
    ok(r.points === -58 && r.bags === 2, 'a failed nil loses 100 and its tricks are bags');
    r = scoreTeam([2, 3, 2, 3], [4, 0, 3, 0], 0, 8, 10);
    ok(r.penalty === 100 && r.bags === 1 && r.points === -57, 'ten bags cost 100 points');
    ok(starsFor(0, { two: 20, three: 50 }, 0) === 0 && starsFor(1, { two: 20, three: 50 }, 0) === 1 && starsFor(20, { two: 20, three: 50 }, 0) === 2 && starsFor(50, { two: 20, three: 50 }, 0) === 3 && starsFor(50, { two: 20, three: 50 }, 1) === 2, 'stars: win, margins, and hints cost the third star');

    // ---------- Controls ----------
    random = makeRandom(5); startLevel(0);
    ok(S.phase === 'bid' && S.turn === 0 && S.hands.every(h => h.length === 13) && new Set(S.hands.flat()).size === 52, 'a deal gives 13 different cards and you bid first');
    S.myBid = 3; press('ArrowRight'); press('ArrowRight'); press('ArrowLeft'); ok(S.myBid === 4, 'arrows change the bid');
    for (let i = 0; i < 20; i++) press('ArrowLeft'); ok(S.myBid === 1, 'no nil on level 1');
    press(' '); ok(S.bids[0] === 1, 'Space bids');
    startLevel(3); for (let i = 0; i < 20; i++) changeBid(-1); ok(S.myBid === 0, 'level 4 allows nil');
    let b = bidButtons(); onPointer('down', b.more.x + 9, b.more.y + 9, 'mouse'); onPointer('down', b.ok.x + 9, b.ok.y + 9, 'mouse');
    ok(S.bids[0] === 1, 'the bid buttons work with a pointer');
    const toMe = () => { for (let i = 0; i < 3000 && !(S.phase === 'play' && S.turn === 0); i++) { if (S.phase === 'bid' && S.turn === 0) placeBid(3); S.timer = 0; updateGame(STEP); } };
    random = makeRandom(6); startLevel(0); toMe();
    press('h'); ok(S.hint.length === 1 && legalCards(viewOf(0)).includes(S.hint[0]) && S.hints === 1, 'H shows a legal card');
    let at = S.hands[0].indexOf(S.hint[0]), spot = handSpots()[at], had = S.hands[0].length;
    onPointer('down', spot.x + 5, spot.y + 30, 'touch'); ok(S.hands[0].length === had, 'one finger tap only lifts a card');
    onPointer('down', spot.x + 5, spot.y + 30, 'touch'); ok(S.hands[0].length === had - 1, 'a second tap plays it');
    toMe(); had = S.hands[0].length;
    for (let i = 0; i < 13 && S.hands[0].length === had; i++) { press(' '); if (S.hands[0].length === had) press('ArrowRight'); }
    ok(S.hands[0].length === had - 1, 'arrows and Space play a card');

    // ---------- Computer players ----------
    random = makeRandom(9); let legalAlways = true, all13 = true;
    for (let g = 0; g < 40; g++) {
      startLevel(3);
      while (S.phase !== 'summary' && legalAlways) {
        if (S.phase === 'bid') placeBid(chooseBid(S.hands[S.turn], g % 3, true, S.bids[(S.turn + 2) % 4]));
        else if (S.phase === 'play') legalAlways = playCard(chooseCard(viewOf(S.turn), g % 3));
        else takeTrick();
      }
      if (S.won.reduce((a, v) => a + v, 0) !== 13) all13 = false;
    }
    ok(legalAlways, '40 computer deals: every card played is allowed');
    ok(all13, 'every deal has 13 tricks');
    random = makeRandom(4); startLevel(9);
    while (S.phase === 'bid') placeBid(chooseBid(S.hands[S.turn], 2, true, S.bids[(S.turn + 2) % 4]));
    let slow = 0;
    for (let i = 0; i < 8; i++) { const t0 = performance.now(); playCard(expertCard(viewOf(S.turn))); slow = Math.max(slow, performance.now() - t0); if (S.phase === 'trickend') takeTrick(); }
    ok(slow < 900, 'the expert answers quickly (' + Math.round(slow) + ' ms)');
    startLevel(0); S.phase = 'summary'; S.handNo = 1; S.score = [50, 50]; S.deal = [0, 1].map(t => scoreTeam([3, 3, 3, 3], [3, 4, 3, 3], t, 0, 10)); drawFrame(1); carryOn();
    ok(game.state === 'playing' && S.phase === 'bid', 'level scores bring one more deal');

    // ---------- A sensible robot plays every level ----------
    const summary = [];
    for (let l = 0; l < 10; l++) {
      let wins = 0, top = 0, games = 0;
      for (let g = 0; g < 30 && (games < 4 || wins === 0); g++, games++) {
        random = makeRandom(100 * l + g); startLevel(l);
        while (game.state === 'playing') {
          if (S.phase === 'summary') carryOn();
          else if (S.phase === 'bid' && S.turn === 0) placeBid(chooseBid(S.hands[0], 2, S.level.nil, S.bids[2]));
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
