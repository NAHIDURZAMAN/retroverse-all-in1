// Tests for 14 · Snakes and Ladders (run with: npm test -- 14-snakes)
(async function () {
  try {
    localStorage.clear();
    state.progress = { unlocked: 1, levels: {} };
    state.soundOn = true;
    state.speed = 1;
    Object.assign(TIMING, { rollMs: 20, hopMs: 4, pathMs: 20, botThinkMs: 20, afterMoveMs: 10, resultMs: 120 });

    // Load the dice: each number is the next die value. When a 'random' computer player
    // chooses between two dice it also takes one value: 1–3 means "first die", 4–6 "second die".
    // An empty queue rolls 4s.
    const dice = (...values) => {
      const queue = values.map(v => (v - 1) / 6 + 0.01);
      random = () => (queue.length ? queue.shift() : 0.5);
    };
    const waitFor = async (cond, ms = 4000) => {
      const end = performance.now() + ms;
      while (performance.now() < end && !cond()) await sleep(10);
      return cond();
    };
    const you = () => state.players[0];
    const rollButton = document.getElementById('roll-btn');
    const msg = () => document.getElementById('message').textContent;

    // ---------- Start-up ----------
    ok(state.phase === 'menu' && !menuOverlay.hidden, 'starts on the menu');
    ok(document.getElementById('total-stars').textContent === '0 / 30 stars', 'menu shows 0 / 30 stars');
    ok(LEVELS.length === 10, '10 levels');

    // ---------- Board maths: the zig-zag ----------
    const c = (sq, n) => { const x = squareToCell(sq, n); return x.row + ',' + x.col; };
    ok(c(1, 10) === '0,0' && c(10, 10) === '0,9' && c(11, 10) === '1,9' && c(20, 10) === '1,0' && c(21, 10) === '2,0' && c(100, 10) === '9,0',
      'squares zig-zag: 1–10 left to right, 11–20 right to left, 100 top-left');
    ok(c(25, 5) === '4,4' && c(36, 6) === '5,0' && c(49, 7) === '6,6', 'the last square is top-right on odd sizes, top-left on even sizes');
    let unique = true;
    [5, 6, 7, 8, 10].forEach(n => {
      const seen = new Set();
      for (let sq = 1; sq <= n * n; sq++) seen.add(c(sq, n));
      if (seen.size !== n * n) unique = false;
    });
    ok(unique, 'every square has its own cell on every board size');

    // ---------- The level data makes sense ----------
    let dataOk = true;
    LEVELS.forEach((level, i) => {
      const last = level.size * level.size;
      const starts = new Set();
      const ends = new Set();
      const bad = why => { dataOk = false; T.out.push('INFO level ' + (i + 1) + ': ' + why); };
      level.ladders.forEach(([a, b]) => { if (!(a > 1 && b > a && b <= last)) bad('ladder ' + a + '→' + b); starts.add(a); ends.add(b); });
      level.snakes.forEach(([a, b]) => { if (!(a < last && b < a && b >= 1)) bad('snake ' + a + '→' + b); if (starts.has(a)) bad('two things start on ' + a); starts.add(a); ends.add(b); });
      ends.forEach(e => { if (starts.has(e)) bad('chain on ' + e); });
      (level.shields || []).forEach(s => { if (starts.has(s) || s <= 1 || s >= last) bad('shield on ' + s); });
      if (level.bots < 1 || level.bots > 3) bad('bots');
    });
    ok(dataOk, 'every level: ladders go up, snakes go down, nothing starts on the same square, no ladder ends on a snake, shields on free squares');

    // ---------- Rules: moveResult ----------
    setupLevel(0);   // 5 × 5: ladders 3→11, 8→19; snakes 17→4, 23→13
    const p = { pos: 0, shields: 0 };
    let r = moveResult(p, 3);
    ok(r.landed === 3 && r.final === 11 && r.event === 'ladder' && r.path.join() === '1,2,3', 'landing on a ladder\'s foot climbs it');
    r = moveResult({ pos: 10, shields: 0 }, 7);
    ok(r.landed === 17 && r.final === 4 && r.event === 'snake', 'landing on a snake\'s head slides to its tail');
    r = moveResult({ pos: 22, shields: 0 }, 5);
    ok(r.final === 25 && r.finished && r.path.join() === '23,24,25', 'without the exact rule, a big roll stops on the last square');
    ok(p.pos === 0 && p.shields === 0, 'moveResult only predicts: it changes nothing');

    setupLevel(4);   // 7 × 7, exact landing: snakes 45→30, 48→38
    r = moveResult({ pos: 46, shields: 0 }, 5);
    ok(r.bounced && r.path.join() === '47,48,49,48,47' && r.final === 47 && !r.finished, 'exact landing: extra steps bounce back from 49');
    r = moveResult({ pos: 46, shields: 0 }, 2);
    ok(r.final === 38 && r.event === 'snake', 'a bounce (or a step) can land on a snake');
    ok(moveResult({ pos: 46, shields: 0 }, 3).finished, 'the exact roll finishes');

    setupLevel(5);   // shields on 10, 26, 39, 53; snake 21→7
    r = moveResult({ pos: 5, shields: 0 }, 5);
    ok(r.gotShield && r.shields === 1, 'landing on a leaf picks up a shield');
    r = moveResult({ pos: 18, shields: 1 }, 3);
    ok(r.event === 'shielded' && r.final === 21 && r.shields === 0, 'a shield blocks a snake bite and is used up');
    ok(!moveResult({ pos: 4, shields: MAX_SHIELDS }, 6).gotShield, 'you can carry at most ' + MAX_SHIELDS + ' shields');

    ok(starsForPlace(1, 2) === 3 && starsForPlace(2, 2) === 1 && starsForPlace(2, 4) === 2 && starsForPlace(3, 4) === 1, 'stars: 1st = 3, 2nd of 3+ = 2, otherwise 1');
    ok(computeScore(1, 5, 2) > computeScore(2, 5, 2) && computeScore(1, 5, 0) > computeScore(1, 15, 0) && computeScore(1, 5, 2) > computeScore(1, 5, 0), 'score: better place, fewer turns and more ladders score more');

    // ---------- Computer players ----------
    setupLevel(2);   // ladder 4→14, snake 17→7
    const bot = { pos: 0, shields: 0, skill: 'smart' };
    ok(botChooseDie(bot, [4, 2]) === 0 && botChooseDie(bot, [2, 4]) === 1, 'a clever player picks the die that hits a ladder');
    bot.pos = 13;
    ok(botChooseDie(bot, [4, 3]) === 1, 'a clever player dodges a snake');

    // ---------- Menu → levels → intro → play ----------
    openMenu();
    press('Enter', document.body);
    ok(state.phase === 'levels' && !levelsOverlay.hidden, 'Enter on the menu opens the level select');
    const tiles = document.querySelectorAll('.level-tile');
    ok(tiles.length === 10 && !tiles[0].disabled && tiles[1].disabled, 'level 1 open, later levels locked');
    clickEl(tiles[0]);
    ok(state.phase === 'intro' && document.getElementById('intro-title').textContent === 'Seedling Path' && /Coco/.test(document.getElementById('intro-facts').textContent), 'level 1 intro: Seedling Path against Coco');
    dice(3, 2, 6, 1, 1);
    press('Enter', document.body);
    ok(state.phase === 'playing' && state.players.length === 2 && state.current === 0 && state.stage === 'roll', 'level 1 starts with your turn');
    ok(!rollButton.disabled && document.querySelectorAll('#players li').length === 2 && document.querySelector('#players li').classList.contains('active'), 'Roll is ready and the panel lists both explorers');

    // A turn, a ladder, the computer's turn
    clickEl(rollButton);
    ok(state.stage === 'rolling' && rollButton.disabled, 'rolling: the button is disabled while the die tumbles');
    await waitFor(() => state.current === 1);
    ok(you().pos === 11 && you().ladders === 1 && you().turns === 1, 'you rolled 3: up the ladder from 3 to 11');
    ok(rollButton.disabled, 'you can\'t roll on Coco\'s turn');
    await waitFor(() => state.current === 0 && state.stage === 'roll');
    ok(state.players[1].pos === 2, 'Coco rolled 2 by itself');
    // A 6: a snake, then another turn
    clickEl(rollButton);
    await waitFor(() => you().bitten === 1 && state.stage === 'roll');
    ok(you().pos === 4 && state.current === 0 && you().turns === 2, 'you rolled 6: snake from 17 to 4, and it\'s your turn again (still turn 2)');
    clickEl(rollButton);
    await waitFor(() => state.current === 0 && state.stage === 'roll' && state.players[1].pos === 11);
    ok(you().pos === 5 && you().turns === 2, 'the extra roll moved you on (same turn); then Coco took a turn');
    ok(document.getElementById('your-square').textContent === '5' && document.getElementById('your-turns').textContent === '2', 'the status bar shows your square and turns');

    // ---------- Winning ----------
    startLevel(0);
    you().pos = 22;
    dice(3);
    press(' ', document.body);
    await waitFor(() => state.phase !== 'playing');
    ok(state.phase === 'over' && state.lastResult.place === 1 && state.lastResult.stars === 3, 'reaching 25 first: 1st place, 3 stars');
    ok(state.progress.unlocked === 2 && state.progress.levels['1'].stars === 3, 'level 2 unlocked');
    const saved = JSON.parse(localStorage.getItem('retroverse:snakes-and-ladders'));
    ok(saved && saved.version === 1 && saved.unlocked === 2 && saved.levels['1'].stars === 3 && saved.levels['1'].best > 0, 'progress saved under retroverse:snakes-and-ladders (version 1)');
    await waitFor(() => state.phase === 'result');
    ok(document.getElementById('result-title').textContent === 'First Place!' && document.querySelectorAll('#result-stars .star.on').length === 3, 'the result screen shows First Place and 3 stars');
    clickEl(document.getElementById('next-btn'));
    ok(state.phase === 'intro' && state.levelIndex === 1, 'Next level opens level 2');

    // ---------- Losing ----------
    startLevel(0);
    state.players[1].pos = 24;
    dice(1, 1);
    press(' ', document.body);
    await waitFor(() => state.phase !== 'playing');
    ok(state.lastResult && state.lastResult.place === 2 && state.lastResult.stars === 1 && state.players[1].place === 1, 'Coco gets home first: you are 2nd of 2, 1 star');
    ok(state.progress.levels['1'].stars === 3, 'a worse result never lowers your saved stars');
    await waitFor(() => state.phase === 'result');
    ok(document.getElementById('result-title').textContent === 'Second Place' && /1st Coco · 2nd You/.test(document.getElementById('result-text').textContent), 'the result lists the finishing order');
    press('r', document.body);
    ok(state.phase === 'playing' && state.levelIndex === 0 && you().pos === 0 && state.players[1].pos === 0, 'R plays the level again');

    // ---------- Two dice: choosing ----------
    state.progress.unlocked = 10;
    openIntro(2); dice(4, 2); beginLevel();
    ok(!document.getElementById('die-1').hidden && rollButton.textContent === 'Roll dice', 'level 3 shows two dice');
    clickEl(rollButton);
    await waitFor(() => state.stage === 'choose');
    const d0 = document.getElementById('die-0');
    ok(state.dice.join() === '4,2' && !d0.disabled && d0.classList.contains('choosable') && d0.querySelectorAll('.pip').length === 4, 'you rolled 4 and 2: both dice can be chosen');
    ok(/Choose one: 4 → square 4, ladder up to 14! · 2 → square 2/.test(msg()), 'the message shows where each die would take you');
    document.getElementById('die-1').dispatchEvent(new PointerEvent('pointerenter'));
    ok(msg() === 'Die 2: 2 → square 2', 'hovering a die previews it');
    press('2', document.body);
    ok(you().pos === 2 && state.chosen === 1 && document.getElementById('die-0').classList.contains('unused'), 'key 2 uses the second die');
    await waitFor(() => state.current === 0 && state.stage === 'roll');
    ok(state.players[1].pos > 0, 'Coco rolled two dice and picked one');

    // ---------- Exact landing ----------
    openIntro(4); beginLevel();
    you().pos = 46;
    dice(5, 1);
    clickEl(rollButton);
    await waitFor(() => state.stage === 'choose');
    clickEl(document.getElementById('die-0'));
    ok(you().pos === 47 && /bounce back/.test(msg()), 'level 5: rolling 5 from 46 bounces back to 47');

    // ---------- Four explorers ----------
    openIntro(7); beginLevel();
    ok(state.players.length === 4 && state.players.map(x => x.name).join() === 'You,Coco,Kiki,Raja' && state.players.slice(1).every(x => x.skill === 'smart'), 'level 8: four explorers, three clever rivals');
    state.players[1].finished = true;
    state.stage = 'wait';
    nextPlayer();
    ok(state.current === 2, 'finished explorers are skipped');
    cancelSchedule();

    // ---------- Pause ----------
    startLevel(0);
    TIMING.botThinkMs = 300;
    dice(2, 2);
    clickEl(rollButton);
    await waitFor(() => state.current === 1 && state.stage === 'roll');
    press('p', document.body);
    ok(state.phase === 'paused' && !pending.fn, 'P pauses and holds back Coco\'s turn');
    await sleep(450);
    ok(state.players[1].pos === 0 && state.players[1].turns === 0, 'nothing moves while paused');
    ok(!humanRoll(), 'you can\'t roll while paused');
    clickEl(document.getElementById('resume-btn'));
    await waitFor(() => state.players[1].pos === 2);
    ok(state.phase === 'playing' && state.players[1].pos === 2, 'after Resume, Coco carries on');
    TIMING.botThinkMs = 20;
    await waitFor(() => state.current === 0 && state.stage === 'roll');
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    ok(state.phase === 'paused', 'hiding the tab pauses the game');
    delete document.hidden;
    togglePause();
    ok(state.phase === 'playing' && state.stage === 'roll', 'resuming on your turn waits for your roll');

    // ---------- Speed, Esc, sound ----------
    press('f', document.body);
    ok(state.speed < 1 && document.getElementById('speed-btn').textContent === 'Speed: Fast', 'F switches to fast speed');
    ok(JSON.parse(localStorage.getItem('retroverse:snakes-and-ladders')).fast === true, 'the speed is saved');
    press('f', document.body);
    ok(state.speed === 1, 'F again: normal speed');
    press('Escape', document.body);
    ok(state.phase === 'levels' && !pending.fn, 'Esc while playing goes to the level select and stops the turn');
    press('Escape', document.body);
    ok(state.phase === 'menu', 'Esc again goes to the menu');
    const s0 = state.soundOn;
    press('m', document.body);
    ok(state.soundOn === !s0 && soundButton.textContent === 'Sound: ' + (state.soundOn ? 'On' : 'Off'), 'M toggles sound');
    press('m', document.body);

    // ---------- Loading ----------
    localStorage.setItem('retroverse:snakes-and-ladders', JSON.stringify({ version: 1, unlocked: 4, levels: { 1: { stars: 2, best: 900 }, 99: { stars: 3, best: 1 }, 2: { stars: 7, best: 'x' } }, soundOn: false, fast: true, lastLevel: 3 }));
    state.progress = { unlocked: 1, levels: {} };
    state.speed = 1;
    loadProgress();
    ok(state.progress.unlocked === 4 && state.progress.levels['1'].best === 900 && !state.progress.levels['99'] && state.progress.levels['2'].stars === 3 && state.progress.levels['2'].best === 0, 'loading restores progress and cleans up bad entries');
    ok(state.soundOn === false && state.speed < 1 && state.levelIndex === 2, 'sound, speed and the last level are restored');
    localStorage.setItem('retroverse:snakes-and-ladders', '{broken');
    let threw = false;
    try { loadProgress(); } catch (e) { threw = true; }
    ok(!threw, 'broken saved data does not crash the game');
    state.soundOn = true;
    state.speed = 1;
  } catch (e) {
    ok(false, 'EXCEPTION ' + e.stack);
  }
  finish();
})();
