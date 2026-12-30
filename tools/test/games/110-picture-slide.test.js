// Tests for 110 · Picture Slide (run with: npm test -- 110-picture-slide)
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

    // ---------- Pictures ----------
    const data = PICTURES.map((_, i) => pictureCanvas(i).getContext('2d').getImageData(0, 0, ART_SIZE, ART_SIZE).data);
    const sample = d => { let s = ''; for (let k = 0; k < d.length; k += 4 * 9973) s += d[k] + ',' + d[k + 1] + ';'; return s; };
    ok(PICTURES.length === 10 && new Set(data.map(sample)).size === 10 && new Set(LEVELS.map(l => l.art)).size === 10, 'ten different pictures, one for each level');
    let twins = '';
    LEVELS.forEach((l, li) => {
      const k = ART_SIZE / Math.max(l.cols, l.rows), ox = (ART_SIZE - k * l.cols) / 2, oy = (ART_SIZE - k * l.rows) / 2, tiles = [];
      const c = pictureCanvas(l.art).getContext('2d');
      for (let y = 0; y < l.rows; y++) for (let x = 0; x < l.cols; x++) tiles.push(c.getImageData(ox + x * k, oy + y * k, k, k).data);
      for (let a = 0; a < tiles.length - 1; a++) for (let b = a + 1; b < tiles.length - 1; b++) {
        let n = 0;
        for (let i = 0; i < tiles[a].length; i += 4) if (Math.abs(tiles[a][i] - tiles[b][i]) + Math.abs(tiles[a][i + 1] - tiles[b][i + 1]) + Math.abs(tiles[a][i + 2] - tiles[b][i + 2]) > 45) n++;
        if (n < tiles[a].length / 4 * 0.04) twins += ` L${li + 1}:${a}~${b}`;
      }
    });
    ok(!twins, 'every tile of a board can be told from the others' + twins);

    // ---------- Rules ----------
    let t = solvedTiles(3, 3);
    ok(isSolved(t) && slideLine(t, 3, 6) === 2 && t.join() === '0,1,2,3,4,5,8,6,7', 'a tile two away slides the whole line');
    ok(slideLine(t, 3, 1) === 0 && slideLine(t, 3, 6) === 0, 'tiles off the line, or the gap itself, do nothing');
    ok(slideLine(t, 3, 8) === 2 && isSolved(t), 'sliding back solves it again');
    ok(slideLine(t, 3, 2) === 2 && t.join() === '0,1,8,3,4,2,6,7,5', 'columns slide too');
    ok(JSON.stringify(scramble(4, 4, 50, makeRandom(5))) === JSON.stringify(scramble(4, 4, 50, makeRandom(5))), 'the same seed gives the same puzzle');
    ok(starsFor(20, LEVELS[0], false) === 3 && starsFor(20, LEVELS[0], true) === 2 && starsFor(40, LEVELS[0], false) === 2 && starsFor(99, LEVELS[0], false) === 1, 'stars depend on moves, and peeking costs the third star');

    // ---------- Controls ----------
    const gapAt = () => S.tiles.indexOf(S.tiles.length - 1);
    startLevel(0); let g = gapAt();
    const dir = g % 3 < 2 ? 'ArrowLeft' : 'ArrowRight';
    press(dir); ok(gapAt() !== g && S.moves === 1, 'arrow keys slide a tile');
    startLevel(0); g = gapAt(); const n = neighbours(g, 3, 3)[0];
    const at = c => [S.x + (c % S.cols + 0.5) * S.size, S.y + (Math.floor(c / S.cols) + 0.5) * S.size];
    onPointer('down', ...at(n)); onPointer('up', ...at(n)); ok(gapAt() === n && S.moves === 1, 'tapping a tile slides it');
    startLevel(0); g = gapAt(); const sx = g % 3 < 2 ? -1 : 1;
    onPointer('down', 5, 5); onPointer('up', 5 + sx * 80, 5); ok(S.moves === 1, 'a swipe slides a tile');
    press('h'); const m = S.moves; press('ArrowLeft'); press('ArrowRight'); ok(S.peek && S.moves === m && S.peeked, 'peeking shows the picture and holds the tiles');
    press('h'); ok(!S.peek, 'H again goes back');
    press('n'); ok(showNumbers, 'N shows numbers'); drawFrame(1); press('n');
    onPointer('down', 100, 660); ok(S.peek, 'the Peek button works'); onPointer('down', 100, 660);
    press('r'); ok(S.moves === 0 && !S.peeked, 'R restarts the same puzzle');
    startExtra(); ok(game.extra && S.cols === 4 && !isSolved(S.tiles), 'the surprise puzzle is scrambled');

    // ---------- Every level can be solved (by undoing the scramble) ----------
    for (let l = 0; l < LEVELS.length; l++) {
      progress = { unlocked: 10, levels: {}, extraBest: 0 };
      startLevel(l);
      const path = S.path.slice();
      const started = !isSolved(S.tiles);
      for (let i = path.length - 2; i >= 0 && !S.solved; i--) slideCell(path[i]);
      ok(started && game.result && game.result.won && game.result.stars === 3 && S.moves <= LEVELS[l].three, `level ${l + 1} is solved in ${S.moves} moves for 3 stars`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
