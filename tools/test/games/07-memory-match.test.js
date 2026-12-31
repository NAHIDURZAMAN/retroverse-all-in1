// Tests for 07 · Memory Match (run with: npm test -- 07-memory)
(async function () {
  try {
    localStorage.clear();
    state.progress = { unlocked: 1, levels: {} };
    const body = document.body;
    const faceUpCount = () => state.cards.filter(c => c.faceUp).length;
    // Puts a known deck on the table: symbols given by letter, e.g. 'ABCABC'
    const rig = (letters) => {
      const ids = { A: 'moon', B: 'star', C: 'sun', D: 'key', E: 'owl', F: 'eye' };
      state.cards = letters.split('').map(l => ({ symbol: ids[l], faceUp: false, matched: false }));
      renderBoard();
    };

    // --- Menu and level select ---
    ok(state.phase === 'menu' && !menuOverlay.hidden, 'starts on the title screen');
    ok(document.getElementById('total-stars').textContent === '0' && document.getElementById('max-stars').textContent === '150', 'menu shows 0 / 150 stars');
    press('Enter', body);
    ok(state.phase === 'levels' && !levelsOverlay.hidden, 'Enter opens the level select');
    const tiles = () => [...document.querySelectorAll('.level-tile')];
    ok(tiles().length === 50, '50 level tiles');
    ok([...document.querySelectorAll('.level-grid .tier')].map(h => h.textContent).join() === 'Beginner,Easy,Normal,Advanced,Expert,Master,Challenge,Ultimate', '8 tier headings on the level screen');
    ok(!tiles()[0].disabled && tiles()[1].disabled && tiles()[1].querySelector('.lock') && tiles().slice(1).every(t => t.disabled), 'only level 1 is open, the others show a lock');
    clickEl(tiles()[11]);
    ok(state.phase === 'levels', 'clicking a locked level does nothing');
    clickEl(tiles()[0]);
    ok(state.phase === 'intro' && !introOverlay.hidden && document.getElementById('intro-title').textContent === 'First Page', 'level 1 tile opens its intro');
    ok(board.querySelectorAll('.card').length === 6 && faceUpCount() === 0, 'a face-down deck of 6 cards is dealt behind the intro');

    // --- Data: symbols, levels, shuffle, decks ---
    ok(new Set(SYMBOLS.map(s => s.id)).size === 18 && SYMBOLS.every(s => symbolSvg(s.id).startsWith('<svg')), '18 different symbols, each draws an SVG');
    const badLevels = LEVELS.filter(l => !Number.isInteger(l.pairs) || l.pairs < 3 || l.pairs > SYMBOLS.length * (l.colours ? 2 : 1) ||
      l.size !== l.pairs * l.group + l.cursed || l.cols > 6).map(l => l.number);
    ok(LEVELS.length === 50 && !badLevels.length, '50 levels, every table holds whole sets, enough symbols, at most 6 columns ' + badLevels.join());
    ok(LEVELS.slice(0, 12).every((l, i) => l.pairs === [3, 6, 8, 10, 10, 12, 12, 15, 15, 18, 18, 18][i]) && LEVELS[11].name === 'Forbidden Wing', 'the first 12 levels are unchanged');
    ok(new Set(LEVELS.map(l => l.name)).size === 50 && new Set(LEVELS.map(l => JSON.stringify([l.cols, l.rows, l.mask, l.group, l.cursed, l.chains, l.order, l.wanted, l.colours, l.swapEvery, l.walkEvery, l.shuffleEvery, l.missLimit, l.moveLimit, l.timeLimit, l.peekMs, l.rival]))).size === 50, 'no two levels have the same rules');
    const firstCounts = [0, 0, 0, 0];
    for (let i = 0; i < 8000; i++) firstCounts[shuffle([0, 1, 2, 3])[0]]++;
    ok(firstCounts.every(c => c > 1800 && c < 2200), 'Fisher–Yates shuffle is fair ' + firstCounts.join(','));
    let deckBad = 0;
    for (let pairs = 3; pairs <= 18; pairs++) {
      for (let k = 0; k < 20; k++) {
        const deck = createDeck(pairs);
        const counts = {};
        deck.forEach(c => { counts[c.symbol] = (counts[c.symbol] || 0) + 1; });
        if (deck.length !== pairs * 2 || Object.keys(counts).length !== pairs || !Object.values(counts).every(n => n === 2) ||
            deck.some(c => c.faceUp || c.matched)) deckBad++;
      }
    }
    ok(deckBad === 0, 'every deck (3 to 18 pairs, 320 decks) holds each chosen symbol exactly twice, face down');

    // --- Start, matching ---
    press('Enter', body);
    ok(state.phase === 'playing' && introOverlay.hidden, 'Enter on the intro starts the level');
    ok(document.getElementById('hud-pairs').textContent === '0/3' && document.getElementById('hud-moves').textContent === '0', 'HUD shows 0/3 pairs, 0 moves');
    rig('ABCABC');
    ok(!state.clockStarted, 'the clock waits for the first flip');
    ok(flipCard(0) === true && state.cards[0].faceUp && cardElements[0].classList.contains('flipped'), 'first card flips (CSS class "flipped")');
    ok(state.clockStarted && state.moves === 0, 'first flip starts the clock; one card is not a move yet');
    ok(flipCard(0) === false, 'a face-up card cannot be flipped again');
    flipCard(3);
    ok(state.cards[0].matched && state.cards[3].matched && state.pairsFound === 1 && state.moves === 1, 'a matching pair stays open and counts one move');
    ok(state.score === MATCH_POINTS && state.combo === 1, 'first match scores 100, combo 1');
    ok(cardElements[3].classList.contains('matched') && cardElements[3].getAttribute('aria-label').includes('matched'), 'matched card gets the "matched" look and label');
    ok(flipCard(3) === false, 'a matched card cannot be flipped');

    // --- Mismatch and the lock ---
    flipCard(1); flipCard(5);
    ok(state.locked && state.misses === 1 && state.combo === 0 && state.moves === 2, 'a wrong pair locks the board, counts a miss and a move, resets the combo');
    ok(flipCard(2) === false && !state.cards[2].faceUp && faceUpCount() === 4, 'no third card can be flipped during a mismatch');
    ok(document.getElementById('hud-pairs').textContent === '1/3' && document.getElementById('hud-moves').textContent === '2', 'HUD updated: 1/3 pairs, 2 moves');
    await sleep(MISMATCH_MS + 200);
    ok(!state.locked && !state.cards[1].faceUp && !state.cards[5].faceUp && state.firstPick === -1, 'after the delay the wrong pair turns back and the board unlocks');

    // --- Combo and winning ---
    flipCard(1); flipCard(4);
    ok(state.score === 2 * MATCH_POINTS, 'next match: +100 (combo restarted)');
    flipCard(2); flipCard(5);
    ok(state.lastResult.matchPoints === 3 * MATCH_POINTS + COMBO_POINTS && state.bestCombo === 2, 'second match in a row adds the combo bonus (+150)');
    ok(state.phase === 'won' && !state.clockRunning, 'clearing the board wins and stops the clock');
    ok(flipCard(0) === false, 'no flipping after the level is over');
    await sleep(RESULT_DELAY_MS + 150);
    ok(!resultOverlay.hidden && document.getElementById('result-title').textContent === 'Chapter Complete!', 'results screen appears');
    ok(state.lastResult.stars === 3 && document.querySelectorAll('#result-stars .star.earned').length === 3, '4 moves for 3 pairs = 3 stars, shown on the results screen');
    ok(state.lastResult.bonus.time > 0 && state.lastResult.total === 350 + state.lastResult.bonus.time && document.getElementById('result-score').textContent === String(state.lastResult.total), 'time bonus added to the score');
    ok(!document.getElementById('new-best').hidden && !document.getElementById('next-btn').hidden, '"New best!" and "Next Level" shown');
    const saved = JSON.parse(localStorage.getItem('retroverse:memory-match'));
    ok(saved && saved.version === 1 && saved.unlocked === 2 && saved.levels['1'].stars === 3 && saved.levels['1'].best === state.lastResult.total, 'progress saved: version 1, level 2 unlocked, stars and best score');

    // --- Stars rules ---
    const L3 = LEVELS[4]; // 10 pairs
    ok(computeStars(L3, 18, 0) === 3 && computeStars(L3, 19, 0) === 2 && computeStars(L3, 26, 0) === 2 && computeStars(L3, 27, 0) === 1, 'stars by moves: 10 pairs → ≤18 = 3, ≤26 = 2, more = 1');
    const timed = LEVELS[6]; // 75 s
    ok(computeStars(timed, 10, 30000) === 3 && computeStars(timed, 10, 50000) === 2 && computeStars(timed, 10, 70000) === 1, 'timed level: time left also limits the stars');

    // --- Mouse: next level, clicking cards ---
    clickEl(document.getElementById('next-btn'));
    ok(state.phase === 'intro' && state.level.number === 2 && state.cards.length === 12, '"Next Level" opens level 2 (12 cards)');
    clickEl(document.getElementById('intro-start'));
    ok(state.phase === 'playing', '"Begin" button starts it');
    clickEl(cardElements[0].querySelector('.card-back'));
    ok(state.cards[0].faceUp, 'clicking a card (anywhere on it) flips it');

    // --- Keyboard ---
    state.cursor = 0; press('ArrowLeft', body);
    ok(state.cursor === 0 && cardElements[0].classList.contains('cursor'), 'arrow keys show the focus ring and stop at the edge');
    press('ArrowRight', body); press('ArrowDown', body);
    ok(state.cursor === 1 + state.layout.cols && cardElements[state.cursor].classList.contains('cursor') && !cardElements[0].classList.contains('cursor'), 'arrows move the focus ring across the grid');
    press(' ', body);
    ok(state.cards[state.cursor].faceUp && state.moves === 1, 'Space flips the card under the ring (second card = 1 move)');
    if (state.locked) resolveMismatch();
    press('d', body); press('Enter', body);
    ok(state.cards[state.cursor].faceUp, 'WASD moves and Enter flips too');

    // --- Pause ---
    rig('ABCDEFABCDEF'); state.firstPick = -1; state.locked = false;
    flipCard(0);
    press('p', body);
    ok(state.phase === 'paused' && !pauseOverlay.hidden && !state.clockRunning, 'P pauses, shows a solid overlay over the cards, stops the clock');
    const pausedAt = elapsedMs(); await sleep(250);
    ok(Math.abs(elapsedMs() - pausedAt) < 1 && flipCard(1) === false, 'while paused the clock is frozen and cards cannot be flipped');
    press('p', body);
    ok(state.phase === 'playing' && pauseOverlay.hidden && state.clockRunning, 'P resumes');
    flipCard(1);
    ok(state.locked, 'wrong pair showing');
    press('p', body);
    ok(state.phase === 'paused' && !state.locked && !state.cards[0].faceUp && !state.cards[1].faceUp, 'pausing during a mismatch turns the pair back first');
    clickEl(document.getElementById('resume-btn'));
    ok(state.phase === 'playing', 'Resume button works');

    // --- Restart ---
    flipCard(2);
    press('r', body);
    ok(state.phase === 'playing' && state.moves === 0 && faceUpCount() === 0 && !state.clockStarted && state.cards.length === 12, 'R restarts the level with a fresh deck');

    // --- Twist: peek ---
    startLevel(4); beginLevel();
    ok(state.phase === 'peek' && faceUpCount() === 20 && flipCard(0) === false, 'peek level: all cards shown and no flipping during the peek');
    endPeek();
    ok(state.phase === 'playing' && faceUpCount() === 0, 'after the peek the cards turn over and play begins');

    // --- Twist: move limit ---
    startLevel(5); beginLevel();
    ok(document.getElementById('hud-moves').textContent === '0/24', 'move-limit level shows moves as 0/24');
    rig('ABCDEFABCDEF'); state.moves = 23;
    flipCard(0); flipCard(1); resolveMismatch();
    ok(state.phase === 'lost' && state.lossReason === 'moves' && faceUpCount() === state.cards.length, 'running out of moves loses and reveals every card');
    await sleep(RESULT_DELAY_MS + 150);
    ok(document.getElementById('result-title').textContent === 'Out of Moves' && document.getElementById('next-btn').hidden, 'loss screen: "Out of Moves", no Next button');
    ok(!state.progress.levels[5] && state.progress.unlocked === 2, 'a lost level saves nothing');

    // --- Twist: countdown ---
    startLevel(7); beginLevel();
    ok(document.getElementById('time-label').textContent === 'Candle' && document.getElementById('hud-time').textContent === '1:15', 'timed level shows the candle countdown (1:15)');
    flipCard(0);
    state.startTime -= 76000; checkTimeLimit();
    ok(state.phase === 'lost' && state.lossReason === 'time', 'when the candle runs out the level is lost');
    await sleep(RESULT_DELAY_MS + 150);
    ok(document.getElementById('result-title').textContent === 'The Candle Burned Out', 'loss screen explains the time ran out');

    // --- Twist: restless cards ---
    startLevel(9); beginLevel();
    state.cards[0].matched = true; state.cards[0].faceUp = true;
    const partner = state.cards.findIndex((c, i) => i > 0 && c.symbol === state.cards[0].symbol);
    state.cards[partner].matched = true; state.cards[partner].faceUp = true;
    const before = state.cards.map(c => c.symbol).filter((s, i) => !state.cards[i].matched).sort().join();
    let moved = 0;
    for (let k = 0; k < 10; k++) {
      const order = state.cards.map(c => c.symbol).join();
      reshuffleHidden();
      if (state.cards.map(c => c.symbol).join() !== order) moved++;
    }
    const after = state.cards.map(c => c.symbol).filter((s, i) => !state.cards[i].matched).sort().join();
    ok(before === after && state.cards[0].matched && state.cards[partner].matched && state.cards[0].symbol === state.cards[partner].symbol, 'reshuffle keeps the same symbols and leaves matched cards in place');
    ok(moved >= 9, 'reshuffle really moves the cards (' + moved + '/10 shuffles changed the order)');
    ok(cardElements.every((el, i) => el.querySelector('.card-front').dataset.symbol === state.cards[i].symbol), 'reshuffle redraws the card faces');
    state.misses = 2;
    const a = state.cards.findIndex(c => !c.matched);
    const b = state.cards.findIndex((c, i) => !c.matched && c.symbol !== state.cards[a].symbol && i !== a);
    flipCard(a); flipCard(b);
    board.classList.remove('shuffling'); resolveMismatch();
    ok(state.misses === 3 && board.classList.contains('shuffling'), 'every 3rd miss triggers the shuffle on "Restless Books"');

    // --- Best scores are kept ---
    state.progress.levels[1] = { stars: 3, best: 99999 };
    startLevel(1); beginLevel(); rig('ABCABC');
    flipCard(0); flipCard(1); resolveMismatch(); flipCard(0); flipCard(1); resolveMismatch();
    flipCard(0); flipCard(3); flipCard(1); flipCard(4); flipCard(2); flipCard(5);
    ok(state.phase === 'won' && state.lastResult.stars === 3 && !state.lastResult.newBest && state.progress.levels[1].best === 99999, 'a worse score never replaces the best one');
    await sleep(RESULT_DELAY_MS + 150);
    ok(document.getElementById('new-best').hidden, 'no "New best!" when the record is not beaten');

    // --- Result buttons ---
    clickEl(document.getElementById('retry-btn'));
    ok(state.phase === 'playing' && state.level.number === 1 && resultOverlay.hidden, 'Retry replays the level');
    press('Escape', body);
    ok(state.phase === 'levels', 'Esc during play goes back to the level select');
    press('Escape', body);
    ok(state.phase === 'menu', 'Esc on the level select goes to the menu');

    // --- Auto-pause when the tab is hidden ---
    startLevel(1); beginLevel();
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
    ok(state.phase === 'paused' && !pauseOverlay.hidden, 'hiding the tab pauses the game');
    delete document.hidden; // back to the browser's own value
    press('p', body);
    ok(state.phase === 'playing' && pauseOverlay.hidden, 'P resumes after the auto-pause');

    // --- Results screen: Levels and Menu buttons ---
    const pairOf = i => state.cards.findIndex((c, j) => j !== i && c.symbol === state.cards[i].symbol);
    const solveBoard = () => { for (let i = 0; i < state.cards.length; i++) if (!state.cards[i].matched) { flipCard(i); flipCard(pairOf(i)); } };
    solveBoard();
    await sleep(RESULT_DELAY_MS + 250);
    ok(state.phase === 'won' && !resultOverlay.hidden, 'results screen after solving the board');
    clickEl(document.getElementById('result-levels-btn'));
    ok(state.phase === 'levels' && !levelsOverlay.hidden && resultOverlay.hidden, '"Levels" on the results screen opens the level select');
    startLevel(1); beginLevel(); solveBoard();
    await sleep(RESULT_DELAY_MS + 250);
    clickEl(document.getElementById('result-menu-btn'));
    ok(state.phase === 'menu' && !menuOverlay.hidden && resultOverlay.hidden, '"Menu" on the results screen opens the title screen');

    // --- Loading saved progress ---
    localStorage.setItem('retroverse:memory-match', JSON.stringify({ version: 1, unlocked: 5, levels: { 1: { stars: 3, best: 900 }, 2: { stars: 1, best: 300 } }, soundOn: false }));
    state.progress = { unlocked: 1, levels: {} }; state.soundOn = true;
    loadProgress();
    ok(state.progress.unlocked === 5 && state.progress.levels['2'].stars === 1 && state.soundOn === false, 'progress and sound setting load from localStorage');
    openLevels();
    ok(tiles().filter(t => !t.disabled).length === 5 && tiles()[0].querySelectorAll('.star.earned').length === 3 && tiles()[1].querySelectorAll('.star.earned').length === 1, 'level select shows 5 open levels and the saved stars');
    openMenu();
    ok(document.getElementById('total-stars').textContent === '4', 'menu adds up all the stars (4)');
    localStorage.setItem('retroverse:memory-match', '{broken json');
    let crashed = false; try { loadProgress(); } catch (e) { crashed = true; }
    ok(!crashed && state.progress.unlocked === 5, 'broken saved data is ignored safely');

    // --- Sound toggle ---
    press('m', body);
    ok(state.soundOn === true && soundButton.textContent === 'Sound: On' && JSON.parse(localStorage.getItem('retroverse:memory-match')).soundOn === true, 'M toggles sound and saves it');


    // --- A robot proves every level can be won ---
    // It only uses what a player can see: cards that have been face up, chains,
    // and the glow when cards change places. Nothing hidden is read.
    const realRandom = Math.random;
    const seeded = seed => () => {
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const playRobot = number => {
      startLevel(number); beginLevel();
      const level = state.level;
      let memory = new Map();      // position -> what was seen there
      let shuffles = 0;
      if (state.phase === 'peek') {
        state.cards.forEach((c, i) => memory.set(i, c.symbol));
        endPeek();
      }
      const spend = ms => { if (state.clockStarted) state.startTime -= ms; checkTimeLimit(); };
      const settle = () => {
        if (state.locked) { spend(MISMATCH_MS); state.lastMoves = []; if (state.phase === 'playing') resolveMismatch(); }
        if (shuffles !== state.shuffles) {
          shuffles = state.shuffles;
          [...memory.keys()].forEach(i => { if (!state.cards[i].matched) memory.delete(i); });
        }
        if (state.lastMoves.length) {
          const next = new Map(memory);
          state.lastMoves.forEach(m => next.delete(m[1]));
          state.lastMoves.forEach(m => { if (memory.has(m[0])) next.set(m[1], memory.get(m[0])); });
          memory = next;
          state.lastMoves = [];
        }
      };
      const see = i => { memory.set(i, state.cards[i].symbol); };
      const flip = i => {
        spend(1000);
        if (!flipCard(i)) return false;
        see(i); settle();
        return true;
      };
      const free = () => hiddenCards().filter(i => !state.cards[i].chained);
      const known = symbol => free().filter(i => memory.get(i) === symbol);
      const unknown = () => free().filter(i => !memory.has(i));
      const any = list => list[Math.floor(Math.random() * list.length)];
      for (let turns = 0; turns < 2000 && state.phase === 'playing'; turns++) {
        if (state.turn === 'ghost') {
          spend(GHOST_MS);
          ghostStep();
          openCards().forEach(see);
          state.cards.forEach((c, i) => { if (c.matched) see(i); });
          settle();
          continue;
        }
        let targets = null;
        if (level.order) targets = [state.order[state.pairsFound]];
        if (level.wanted) targets = state.wanted.filter(id => !state.cards.some(c => c.matched && c.symbol === id));
        const complete = list => [...new Set(list.map(i => memory.get(i)))]
          .find(id => id && id !== 'inkblot' && known(id).length === level.group);
        let ready = targets ? targets.find(id => known(id).length === level.group) : complete(free());
        // Nothing left to explore: clear other sets (this opens chains)
        if (!ready && !unknown().length && !level.order) ready = complete(free());
        if (ready) { known(ready).forEach(flip); continue; }
        const first = unknown().length ? any(unknown()) : any(free().filter(i => memory.get(i) !== 'inkblot'));
        flip(first);
        const symbol = memory.get(first);
        if (!state.cards[first].faceUp || state.cards[first].matched || state.locked) continue;
        while (state.phase === 'playing' && state.cards[first].faceUp && !state.cards[first].matched) {
          const wantThis = !targets || targets.includes(symbol);
          const partner = wantThis && known(symbol).find(i => !state.cards[i].faceUp);
          const next = partner !== undefined && partner !== false ? partner
            : unknown().length ? any(unknown()) : any(free().filter(i => !state.cards[i].faceUp));
          if (next === undefined || !flip(next)) break;
        }
      }
      return state.phase === 'won';
    };
    state.soundOn = false;
    state.progress.unlocked = 50;
    const SEEDS = 10;
    stage.style.display = 'none';   // the rules are being tested, not the drawing
    const report = [];
    for (let n = 1; n <= LEVELS.length; n++) {
      let wins = 0;
      for (let k = 0; k < SEEDS; k++) {
        Math.random = seeded(n * 100 + k);
        if (playRobot(n)) wins++;
      }
      Math.random = realRandom;
      report.push(wins);
    }
    clearTimers();
    stage.style.display = '';
    state.soundOn = true;
    const weak = report.map((w, i) => (w >= (i < 12 ? 1 : 8) ? '' : (i + 1) + ':' + w)).filter(Boolean);
    ok(!weak.length, 'robot with a player\'s knowledge wins all 50 levels (8+ of 10 deals on the new ones) ' + weak.join(' '));
    ok(true, 'wins per level out of 10: ' + report.join(' '));

    // --- Each new mechanic ---
    state.progress.unlocked = 50;
    const at = symbol => state.cards.map((c, i) => c.symbol === symbol && !c.cursed ? i : -1).filter(i => i >= 0);
    const begin = n => { startLevel(n); beginLevel(); if (state.phase === 'peek') endPeek(); };
    begin(13);
    let ids = [...new Set(state.cards.map(c => c.symbol))];
    at(ids[0]).slice(0, 2).forEach(i => flipCard(i));
    ok(state.moves === 0 && !state.cards[at(ids[0])[0]].matched, 'triples: two alike are not yet a set');
    flipCard(at(ids[0])[2]);
    ok(at(ids[0]).every(i => state.cards[i].matched) && state.moves === 1 && state.pairsFound === 1, 'triples: the third card completes the set');
    begin(15);
    flipCard(state.cards.findIndex(c => c.cursed));
    ok(state.locked && state.moves === 2, 'inkblot: costs two moves and turns back');
    resolveMismatch();
    begin(16);
    const chained = state.cards.findIndex(c => c.chained);
    ok(chained >= 0 && !flipCard(chained) && cardElements[chained].classList.contains('chained'), 'chained cards cannot be turned');
    [...new Set(state.cards.filter(c => !c.chained).map(c => c.symbol))].slice(0, 2).forEach(id => at(id).forEach(i => flipCard(i)));
    ok(!state.cards.some(c => c.chained), 'chains fall off after two sets');
    begin(17);
    at(state.order[1]).forEach(i => flipCard(i));
    ok(state.locked && state.pairsFound === 0 && document.querySelector('#goal .chip'), 'order: a pair out of turn goes back; the list is shown');
    resolveMismatch();
    at(state.order[0]).forEach(i => flipCard(i));
    ok(state.pairsFound === 1, 'order: the listed pair stays');
    begin(20);
    state.misses = 1;
    const mate = state.cards.findIndex(c => c.symbol !== state.cards[0].symbol);
    const faces = state.cards.map(c => c.symbol);
    flipCard(0); flipCard(mate); resolveMismatch();
    ok(state.lastMoves.length === 2 && state.lastMoves.every(m => state.cards[m[1]].symbol === faces[m[0]]) && document.querySelectorAll('.card.moved').length === 2, 'swap: two glowing cards trade places');
    begin(21);
    state.wanted.forEach(id => at(id).forEach(i => flipCard(i)));
    ok(state.phase === 'won', 'hunt: finding only the marked pairs wins');
    begin(23);
    state.misses = 2;
    const before2 = state.cards.map(c => c.symbol);
    const other = state.cards.findIndex(c => c.symbol !== before2[0]);
    flipCard(0); flipCard(other); resolveMismatch();
    ok(state.cards.every((c, i) => c.symbol === before2[(i + 15) % 16]), 'walkway: every hidden card steps one place on');
    begin(24);
    state.misses = LEVELS[23].missLimit - 1;
    flipCard(0); flipCard(state.cards.findIndex(c => c.symbol !== state.cards[0].symbol)); resolveMismatch();
    ok(state.phase === 'lost' && state.lossReason === 'misses', 'fragile: the mistake limit closes the chapter');
    begin(18);
    flipCard(0); flipCard(state.cards.findIndex(c => c.symbol !== state.cards[0].symbol)); resolveMismatch();
    ok(state.turn === 'ghost' && !flipCard(5), 'duel: after a miss the ghost plays and you have to wait');
    press('p', body);
    ok(state.phase === 'paused' && !ghostStep(), 'duel: the ghost stops while paused');
    press('p', body);
    await sleep(GHOST_MS * 2 + MISMATCH_MS + 400);
    ok(openCards().length > 0 || state.turn === 'you' || state.rivalFound > 0, 'duel: the ghost takes its turn by itself');
    begin(19);
    const sym = state.cards[0].symbol.split('~')[0];
    const gold = state.cards.findIndex(c => c.symbol === sym), violet = state.cards.findIndex(c => c.symbol === sym + '~violet');
    flipCard(gold); flipCard(violet);
    ok(gold >= 0 && violet >= 0 && state.locked, 'two inks: the same symbol in different ink is not a pair');
    resolveMismatch();
    begin(14);
    state.cursor = 0; press('ArrowDown', body);
    ok(state.positions[state.cursor].r > state.positions[0].r, 'shaped table: arrows work across gaps');

    // --- Old saves from the 12-chapter version ---
    const old = {}; for (let i = 1; i <= 12; i++) old[i] = { stars: 2, best: 500 };
    localStorage.setItem('retroverse:memory-match', JSON.stringify({ version: 1, unlocked: 12, levels: old }));
    state.progress = { unlocked: 1, levels: {} };
    loadProgress();
    ok(state.progress.unlocked === 13 && state.progress.levels[12].best === 500, 'a finished 12-chapter save keeps its stars and opens chapter 13');

    // --- Phone layout: no sideways scrolling, every table fits ---
    state.progress.unlocked = 50;
    openLevels();
    ok(levelsOverlay.scrollWidth <= levelsOverlay.clientWidth && tiles().every(t => t.offsetHeight >= 44 && t.offsetWidth >= 44), 'level screen: 50 tiles, no sideways overflow');
    const wide = LEVELS.filter(l => { startLevel(l.number); return board.scrollWidth > stage.clientWidth || board.offsetWidth > stage.clientWidth; }).map(l => l.number);
    ok(!wide.length, 'every table fits the width ' + wide.join());
    press('Escape', body);

    // --- Layout ---
    startLevel(10);
    fitBoard();
    ok(state.layout.cols * state.layout.rows === 36 && board.scrollWidth <= stage.clientWidth, '6 × 6 grid fits inside the stage');
    ok(parseInt(board.style.getPropertyValue('--card-w')) >= 34, 'cards keep a usable size');
    press('Escape', body);
  } catch (e) { ok(false, 'EXCEPTION ' + e.stack); }
  finish();
})();
