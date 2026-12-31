// Tests for 06 · Rock Paper Scissors (run with: npm test -- 06-rock)
(async function () {
  try {
    localStorage.clear();
    state.levels = {}; state.unlocked = 1; state.soundOn = true;

    // Plays one full round with a forced rival move (skips the countdown timer)
    function playRound(playerMove, rivalMove) {
      state.round.rivalMove = rivalMove;
      chooseMove(playerMove);
      revealRound();
      afterReveal();
    }
    function winMatch() { while (state.phase !== 'result') playRound(ROCK, SCISSORS); }
    function loseMatch() { while (state.phase !== 'result') playRound(ROCK, PAPER); }
    const saved = () => JSON.parse(localStorage.getItem(STORAGE_KEY));

    // --- Rules ---
    ok(state.phase === 'menu' && !menuOverlay.hidden, 'starts on the menu');
    const table = [[0, 2, 1], [1, 0, 2], [2, 1, 0]]; // table[a][b] = outcome(a, b)
    let allOk = true;
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (outcome(a, b) !== table[a][b]) allOk = false;
    ok(allOk, 'outcome(): all 9 combinations (0 draw, 1 first wins, 2 second wins)');
    ok(beats(ROCK) === PAPER && beats(PAPER) === SCISSORS && beats(SCISSORS) === ROCK, 'beats(): Paper > Rock, Scissors > Paper, Rock > Scissors');
    ok(roundPoints(1) === 100 && roundPoints(2) === 150 && roundPoints(4) === 250, 'round points grow with the win streak');
    ok(starsFor(0, 3) === 3 && starsFor(1, 3) === 2 && starsFor(2, 3) === 1 && starsFor(3, 7) === 2 && starsFor(4, 7) === 1, 'stars depend on rounds lost');

    // --- Rivals table ---
    ok(RIVALS.length === 50 && LEVEL_COUNT === 50 && TIERS.length === 8, '50 rivals = 50 levels in 8 tiers');
    ok(RIVALS.every(r => STRATEGIES[r.strategy] && r.name && r.hint && r.quote), 'every rival has a known strategy, name, hint and quote');
    ok(RIVALS.slice(0, 10).map(r => r.target).join() === '3,3,3,4,4,5,5,5,6,7', 'the first ten levels are unchanged');
    ok(new Set(RIVALS.map(r => JSON.stringify([r.strategy, r.options, r.goal, r.moves, r.noRepeat, r.stock, r.drawsLose, r.head, r.clock, r.ban, r.double]))).size === 50 &&
      new Set(RIVALS.map(r => r.name)).size === 50, 'no two levels have the same trick, goal and rules');

    // --- Rival brains ---
    const counts = [0, 0, 0];
    const rnd = createBrain(RIVALS[0]);
    for (let i = 0; i < 3000; i++) counts[rnd.pick()]++;
    ok(counts.every(c => c > 850 && c < 1150), 'random rival is fair ' + counts.join(','));

    const bess = createBrain(RIVALS[1]); let rocks = 0;
    for (let i = 0; i < 1000; i++) if (bess.pick() === ROCK) rocks++;
    ok(rocks > 640 && rocks < 800, 'Boulder Bess plays Rock about 73% of the time (' + rocks + '/1000)');

    const kip = createBrain(RIVALS[2]); const seq = [];
    for (let i = 0; i < 6; i++) { const m = kip.pick(); seq.push(m); kip.learn(ROCK, m); }
    ok(seq.join('') === '012012', 'Clockwork Kip cycles Rock → Paper → Scissors');

    const mo = createBrain(RIVALS[3]); mo.learn(SCISSORS, ROCK);
    ok(mo.pick() === SCISSORS, 'Mimic Mo copies your last move');

    const cap = createBrain(RIVALS[4]); cap.learn(PAPER, ROCK);
    ok(cap.pick() === SCISSORS, 'Captain Counter beats your last move');

    const tally = createBrain(RIVALS[5]);
    [ROCK, PAPER, PAPER, SCISSORS, PAPER].forEach(m => tally.learn(m, ROCK));
    ok(tally.pick() === SCISSORS, 'Professor Tally counters your most-played move');

    const hunch = createBrain(RIVALS[6]);
    hunch.learn(ROCK, SCISSORS); // you won with Rock → expects Rock again → plays Paper
    ok(hunch.pick() === PAPER, 'Madame Hunch: after your win she expects a repeat');
    hunch.learn(ROCK, PAPER);    // you lost to Paper → expects Scissors → plays Rock
    ok(hunch.pick() === ROCK, 'Madame Hunch: after your loss she expects the move that beats hers');

    const oz = createBrain(RIVALS[7]);
    const pattern = [ROCK, ROCK, PAPER]; let ozWins = 0;
    for (let i = 0; i < 60; i++) {
      const you = pattern[i % 3]; const r = oz.pick();
      if (i >= 15 && outcome(r, you) === 1) ozWins++;
      oz.learn(you, r);
    }
    ok(ozWins >= 40, 'Oracle Ozzy (Markov) learns a Rock-Rock-Paper habit: wins ' + ozWins + '/45');

    const shade = createBrain(RIVALS[8]);
    shade.pick(); const t0 = shade.memory.mem.trick;
    shade.learn(ROCK, PAPER); const t1 = shade.memory.mem.trick;   // Shade won: keep the trick
    shade.learn(ROCK, SCISSORS); const t2 = shade.memory.mem.trick; // Shade lost: switch
    ok(t0 === 0 && t1 === 0 && t2 === 1, 'Shifty Shade keeps a trick while winning and switches after losing');

    const boss = createBrain(RIVALS[9]); let bossWins = 0;
    for (let i = 0; i < 40; i++) { const r = boss.pick(); if (outcome(r, ROCK) === 1) bossWins++; boss.learn(ROCK, r); }
    ok(bossWins >= 28, 'Doctor Paradox crushes an always-Rock player: ' + bossWins + '/40');
    const boss2 = createBrain(RIVALS[9]); let cycleWins = 0;
    for (let i = 0; i < 60; i++) { const you = (i % 3); const r = boss2.pick(); if (i >= 15 && outcome(r, you) === 1) cycleWins++; boss2.learn(you, r); }
    ok(cycleWins >= 30, 'Doctor Paradox also learns a cycling player: ' + cycleWins + '/45');

    // --- Menu → levels → intro (keyboard) ---
    press('Enter', document.body);
    ok(state.phase === 'levels' && !levelsOverlay.hidden, 'Enter on the menu opens the level select');
    ok(levelGrid.querySelectorAll('.level-card').length === 50 && levelGrid.querySelectorAll('h3').length === 8 && levelGrid.querySelectorAll('.locked').length === 49, 'level grid: 50 cards, 8 tiers, 49 locked at first');
    ok(levelsOverlay.scrollWidth <= levelsOverlay.clientWidth && levelGrid.querySelector('.level-card').offsetHeight >= 44, 'level screen: no sideways scroll, big cards');
    ok(openIntro(5) === false && state.phase === 'levels', 'a locked level cannot be opened');
    press('Enter', document.body);
    ok(state.phase === 'intro' && !introOverlay.hidden && $('intro-name').textContent === 'Rookie Rocco', 'Enter opens the intro for level 1');
    press('Enter', document.body);
    ok(state.phase === 'choose' && introOverlay.hidden && state.match.target === 3, 'Enter on the intro starts the match');

    // --- The rival commits first ---
    const committed = state.round.rivalMove;
    ok([0, 1, 2].includes(committed), 'the rival has already picked before you choose');
    press('3', document.body);
    ok(state.phase === 'countdown' && state.round.player === SCISSORS && state.round.rivalMove === committed, 'key 3 plays Scissors and starts the countdown; the rival move does not change');

    // --- Timers in update() ---
    update(state.phaseStart + COUNTDOWN_MS - 5);
    ok(state.phase === 'countdown', 'countdown still running before its time');
    update(state.phaseStart + COUNTDOWN_MS + 1);
    ok(state.phase === 'reveal' && state.match.rounds === 1, 'countdown ends in the reveal');
    update(state.phaseStart + REVEAL_MS + 1);
    ok(state.phase === 'choose', 'after the reveal the next round starts');

    // --- Keyboard selection ---
    state.selected = ROCK; press('ArrowRight', document.body);
    ok(state.selected === PAPER && choiceButtons[1].classList.contains('selected'), 'arrow keys move the highlight');
    state.round.rivalMove = ROCK;
    press('Enter', document.body);
    ok(state.phase === 'countdown' && state.round.player === PAPER, 'Enter plays the highlighted move');
    revealRound();
    ok(state.round.outcome === 1 && state.round.word !== '', 'Paper beats Rock and shows a comic word');
    afterReveal();

    // --- Mouse / touch ---
    clickEl(choiceButtons[0]);
    ok(state.phase === 'countdown' && state.round.player === ROCK, 'clicking a move button plays it');
    clickEl(choiceButtons[2]);
    ok(state.round.player === ROCK, 'clicking again during the countdown does nothing');

    // --- Pause ---
    press('p', document.body);
    ok(state.phase === 'paused' && !pauseOverlay.hidden && state.pausedFrom === 'countdown', 'P pauses during the countdown');
    update(performance.now() + 10000);
    ok(state.phase === 'paused', 'time does not run while paused');
    const startBefore = state.phaseStart;
    await sleep(120);
    press('p', document.body);
    ok(state.phase === 'countdown' && pauseOverlay.hidden && state.phaseStart > startBefore + 100, 'P resumes and the phase clock skips the paused time');
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
    delete document.hidden;
    ok(state.phase === 'paused', 'switching tabs pauses the match');
    press('p', document.body);

    // --- Restart ---
    press('r', document.body);
    ok(state.phase === 'choose' && state.match.rounds === 0 && state.match.points === 0, 'R restarts the match');

    // --- Streak points ---
    playRound(ROCK, SCISSORS); playRound(ROCK, SCISSORS);
    ok(state.match.points === 250 && state.match.streak === 2, 'two wins in a row: 100 + 150 points');

    // --- Winning a match ---
    winMatch();
    const r1 = state.lastResult;
    ok(state.phase === 'result' && !resultOverlay.hidden && r1.won && r1.stars === 3, 'a perfect match ends in victory with 3 stars');
    ok(state.unlocked === 2 && state.levels[1].stars === 3 && r1.newBest, 'level 2 unlocks and the result is recorded as a new best');
    ok(saved() && saved().version === 1 && saved().unlocked === 2 && saved().levels[1].stars === 3, 'progress is saved under ' + STORAGE_KEY);
    ok($('result-stars').querySelectorAll('.star.on').length === 3 && !$('next-btn').hidden, 'result screen shows 3 stars and a Next level button');
    clickEl($('next-btn'));
    ok(state.phase === 'intro' && state.level === 2, 'Next level opens the next rival');

    // --- Losing and a worse replay ---
    startMatch(2);
    loseMatch();
    ok(state.phase === 'result' && !state.lastResult.won && state.lastResult.stars === 0, 'losing a match gives 0 stars');
    ok(state.unlocked === 2 && $('next-btn').hidden && $('result-title').textContent === 'Defeated!', 'a loss unlocks nothing and hides Next level');
    startMatch(1);
    playRound(ROCK, PAPER); playRound(ROCK, PAPER); winMatch();
    ok(state.lastResult.stars === 1 && state.levels[1].stars === 3 && !state.lastResult.newBest, 'a worse replay keeps your best stars and score');

    // --- Champion ---
    state.unlocked = 50; state.levels = {}; startMatch(10); winMatch();
    ok($('result-title').textContent === 'Victory!' && !$('next-btn').hidden, 'level 10 now leads on to level 11');
    startMatch(50); state.match.rival = 0; while (state.phase !== 'result') playRound(PAPER, ROCK);
    ok($('result-title').textContent === 'Champion!' && $('next-btn').hidden && state.unlocked === 50, 'beating the last rival makes you Champion');

    // --- Esc / buttons ---
    clickEl($('result-levels-btn'));
    ok(state.phase === 'levels', 'Levels button returns to the level select');
    press('Escape', document.body);
    ok(state.phase === 'menu' && $('total-stars').textContent === String(totalStars()), 'Esc goes back to the menu, which shows the total stars');

    // --- Sound toggle ---
    press('m', document.body);
    ok(!state.soundOn && soundButton.textContent === 'Sound: Off' && saved().soundOn === false, 'M turns the sound off and saves it');
    press('m', document.body);

    // --- Loading saves ---
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, unlocked: 99, levels: { 1: { stars: 7, best: 500 }, 2: { stars: 'x', best: 1 } }, soundOn: false }));
    state.levels = {}; state.unlocked = 1; state.soundOn = true; loadProgress();
    ok(state.unlocked === 50 && state.levels[1].stars === 3 && !state.levels[2] && state.soundOn === false, 'loading clamps bad values and skips broken records');
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, unlocked: 5 }));
    state.unlocked = 1; loadProgress();
    ok(state.unlocked === 1, 'a save from another version is ignored');
    localStorage.setItem(STORAGE_KEY, '{broken');
    loadProgress();
    ok(state.unlocked === 1, 'a broken save does not crash the game');
    state.soundOn = true;
    const old = {}; for (let i = 1; i <= 10; i++) old[i] = { stars: 2, best: 600 };
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, unlocked: 10, levels: old, soundOn: true }));
    state.levels = {}; state.unlocked = 1; loadProgress();
    ok(state.unlocked === 11 && state.levels[10].stars === 2, 'a finished 10-level save keeps its stars and opens level 11');

    // --- Five moves ---
    let five = true;
    for (let a = 0; a < 5; a++) {
      let w = 0;
      for (let b = 0; b < 5; b++) {
        if (outcome(a, b) === 1) { w++; if (!WIN_VERBS[a + '-' + b] || outcome(b, a) !== 2) five = false; }
      }
      if (w !== 2) five = false;
    }
    ok(five, 'Lizard Spock: every move beats exactly two others');

    // --- A robot wins all 50 levels ---
    // It never looks at the rival's chosen move. It knows the trick on the
    // rival's card, replays the past rounds through its own copy of that
    // brain, and samples what it would do next.
    let seed = 1;
    state.rng = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    function robotMove() {
      const rival = currentRival(), past = state.match.brain.memory;
      const chance = new Array(5).fill(0);
      for (let s = 0; s < 12; s++) {
        const copy = createBrain(rival);
        past.player.forEach((mv, i) => { copy.pick(); copy.learn(mv, past.rival[i]); });
        chance[copy.pick()] += 1 / 12;
      }
      let best = -1, bestValue = -Infinity;
      for (const move of allowedMoves()) {
        const p = [0, 0, 0];
        chance.forEach((c, r) => { p[outcome(move, r)] += c; });
        let value = p[1] - p[2];
        if (rival.goal === 'lose') value = p[2] - 2 * p[1];
        else if (rival.goal === 'draws') value = p[0] - p[2];
        else if (rival.goal === 'survive') value = 1 - 2 * p[2];
        else if (rival.goal === 'each' && !state.match.wonWith.includes(move)) value += p[1] * 2;
        if (rival.drawsLose) value -= p[0];
        if (rival.stock) value += usesLeft(move) * 0.01;
        if (value > bestValue) { bestValue = value; best = move; }
      }
      // No winning move open (a closed move can cause that): vary the choice
      const open = allowedMoves();
      if (rival.ban && bestValue <= 0) return open[Math.floor(state.rng() * open.length)];
      return best;
    }
    const failed = [], tries = [];
    for (let level = 1; level <= 50; level++) {
      let won = false, attempt = 0;
      while (!won && attempt < 60) {
        attempt++;
        state.unlocked = level; startMatch(level);
        for (let round = 0; round < 80 && state.phase === 'choose'; round++) {
          if (!chooseMove(robotMove())) break;
          revealRound(); drawScene(performance.now()); afterReveal();
        }
        won = state.phase === 'result' && state.lastResult.won;
      }
      tries.push(attempt);
      if (!won) failed.push(level + ' ' + RIVALS[level - 1].name);
    }
    ok(failed.length === 0, 'robot wins all 50 levels ' + failed.join(', '));
    T.out.push('(attempts per level: ' + tries.join(',') + ')');
    state.rng = Math.random;

    // --- New rules ---
    state.unlocked = 50;
    startMatch(18); playRound(ROCK, ROCK);
    ok(!chooseMove(ROCK) && choiceButtons[0].getAttribute('aria-disabled') === 'true', 'no-repeat level refuses the same move twice');
    startMatch(23);
    ok(choiceButtons[0].querySelector('.choice-left').textContent === '×5', 'limited moves show how many are left');
    startMatch(25); update(state.phaseStart + 5100);
    ok(state.phase === 'countdown', 'the choice clock plays for you when time runs out');
    startMatch(19);
    ok(!choiceButtons[4].hidden, 'five-move levels show Lizard and Spock');
    press('5', document.body);
    ok(state.round.player === LIZARD, 'key 5 plays Lizard');
    startMatch(1);
    ok(choiceButtons[3].hidden, 'three-move levels hide them');

    // --- Drawing every phase ---
    startMatch(3); drawScene(performance.now());
    chooseMove(PAPER); drawScene(performance.now());
    revealRound(); drawScene(performance.now()); drawParticles();
    resizeCanvas(); drawChoiceArt(); drawPortrait(RIVALS[9]);
    ok(canvas.width > 0 && canvas.height > 0, 'all phases draw without errors');
    localStorage.clear();
  } catch (e) { ok(false, 'EXCEPTION ' + e.stack); }
  finish();
})();
