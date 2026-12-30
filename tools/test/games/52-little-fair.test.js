// Tests for 52 · Little Fair (run with: npm test -- 52-little-fair)
(async function () {
  try {
    // ---------- Screens, saving and pausing ----------
    localStorage.clear(); loadProgress(); random = makeRandom(1); TIMING.ending = 0.05;
    showMenu();
    ok(game.state === 'menu' && $('total-stars').textContent === '0 / 30 ★', 'starts on the menu with 0 / 30 stars');
    ok(LEVELS.length === 10 && new Set(LEVELS.map(l => l.name)).size === 10 && LEVELS.every(l => l.text && starRules(l).length === 3), '10 levels with their own name, text and three star rules');
    clickEl($('levels-btn'));
    ok(document.querySelectorAll('.level-tile').length === 10 && document.querySelectorAll('.level-tile:disabled').length === 9, 'only level 1 is open at first');
    clickEl(document.querySelector('.level-tile')); clickEl($('intro-start'));
    ok(game.state === 'playing', 'Start begins the level');
    press('p'); ok(game.state === 'paused', 'P pauses'); press('p'); ok(game.state === 'playing', 'P resumes');
    press('Escape'); press('Escape'); ok(game.state === 'levels', 'Esc twice goes back to the levels');
    const wasOn = sound.on; press('m'); ok(sound.on === !wasOn, 'M switches the sound'); press('m');
    startLevel(0); Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange')); ok(game.state === 'paused', 'a hidden tab pauses the game'); delete document.hidden;
    startLevel(0); endLevel({ stars: 2, score: 123 }); startLevel(0); endLevel({ stars: 1, score: 50 });
    ok(progress.unlocked === 2 && progress.levels[1].stars === 2 && progress.levels[1].best === 123, 'stars are saved and never get worse');
    loadProgress(); ok(progress.levels[1].best === 123 && JSON.parse(localStorage.getItem('retroverse:little-fair')).version === 1, 'progress is saved and loaded again');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    game.silent = true;
    const tick = (s) => { for (let i = 0; i < s / STEP && game.state === 'playing'; i++) updateGame(STEP); };

    // ---------- Rules ----------
    startLevel(0);
    const order = S.round.order;
    ok(cakeErrors(order, order).length === 0 && cakeErrors(order, { layers: order.layers, icing: (order.icing + 1) % 4, topping: order.topping }).join() === 'icing', 'a cake is checked part by part');
    press('Enter'); ok(S.round.made.layers.length === 1, 'Space/Enter presses the chosen button');
    S.round.made = { layers: [(order.layers[0] + 1) % 2], icing: order.icing, topping: order.topping }; serve();
    ok(S.mistakes === 1 && S.wait === 0, 'a wrong cake is a mistake and can be fixed');
    press('ArrowRight'); ok(S.focus === 1, 'arrow keys move between buttons');
    const b = focusable()[0]; onPointer('down', b.x + 5, b.y + 5); ok(S.round.made.layers.join() === '0', 'clicking adds a sponge');
    startLevel(2);
    onPointer('down', S.round.ducks[0].x, S.round.ducks[0].y); ok(S.round.ducks[0].mark === 1, 'tapping a duck numbers it');
    const wrong = S.round.options.find(v => v !== S.round.answer); answer(wrong, 0, 0); answer(wrong, 0, 0);
    ok(S.mistakes === 1, 'the same wrong number only counts once');
    startLevel(1); const c = S.round.cards; const i = 0, j = c.findIndex((x, k) => k && x.name !== c[0].name);
    flipCard(i); flipCard(j); ok(S.mistakes === 1 && c[i].up, 'two different cards stay up for a moment'); tick(1.2); ok(!c[i].up && !c[j].up, 'then they turn back');
    startLevel(8); ok(S.round.peek === 5, 'the memory bakery shows the order'); tick(5.2); ok(S.round.peek <= 0, 'then hides it');
    ok(starsFor(0, LEVELS[0]) === 3 && starsFor(2, LEVELS[0]) === 2 && starsFor(3, LEVELS[0]) === 1, 'stars depend on mistakes');

    // ---------- Fair random puzzles ----------
    let fine = true;
    for (let seed = 0; seed < 100; seed++) {
      random = makeRandom(seed);
      for (const level of LEVELS) for (const spec of level.rounds) {
        const r = MAKERS[spec.type](spec);
        if (spec.type === 'count' && (!r.options.includes(r.answer) || r.answer < 1 || new Set(r.options).size !== 4)) fine = false;
        if (spec.type === 'pattern' && (!r.options.includes(r.answer) || new Set(r.options).size !== spec.choices)) fine = false;
        if (spec.type === 'match' && r.cards.some(card => r.cards.filter(o => o.name === card.name).length !== 2)) fine = false;
      }
    }
    ok(fine, '100 seeds: every puzzle has exactly one right answer on offer');

    // ---------- A careful player finishes every level with 3 stars, using only taps ----------
    const tap = (bt) => onPointer('down', bt.x + bt.w / 2, bt.y + bt.h / 2);
    for (let l = 0; l < 10; l++) {
      random = makeRandom(200 + l); startLevel(l); drawFrame(1);
      for (let guard = 0; guard < 3000 && game.state === 'playing'; guard++) {
        if (S.wait > 0) { tick(1.2); continue; }
        const r = S.round, list = focusable();
        if (S.type === 'cake') {
          const n = S.spec.flavors;
          for (const f of r.order.layers) tap(list[f]);
          tap(list[n + r.order.icing]); tap(list[2 * n + r.order.topping]); tap(list[3 * n + 1]);
        } else if (S.type === 'match') {
          const open = r.cards.findIndex(x => !x.done);
          tap(list[open]); tap(list[r.cards.findIndex((x, k) => k !== open && x.name === r.cards[open].name)]);
        } else tap(list.find(bt => bt.value === r.answer));
        drawFrame(2);
      }
      for (let i = 0; i < 40 && game.state !== 'result'; i++) await sleep(50);
      ok(game.state === 'result' && game.result.stars === 3, `level ${l + 1} can be finished with 3 stars`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
