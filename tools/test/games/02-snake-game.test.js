(async function () {
  try {
    localStorage.clear(); state.best = {};
    const cells = () => state.snake.map(p => p.x + ',' + p.y).join(' ');
    ok(state.phase === 'menu' && !menuOverlay.hidden, 'starts on the menu');
    press('Enter', canvas);
    ok(state.phase === 'playing' && menuOverlay.hidden, 'Enter starts the game');
    ok(cells() === '5,10 4,10 3,10' && state.food !== null, 'snake starts length 3 heading right, food placed');
    state.food = { x: 0, y: 0 };
    state.phase = 'paused'; // freeze the real loop; we step by hand
    step(); ok(state.snake[0].x === 6 && state.snake.length === 3, 'step moves head right, length kept');
    // reversal is ignored
    queueDirection('left'); ok(state.directionQueue.length === 0, 'cannot reverse into yourself');
    queueDirection('right'); ok(state.directionQueue.length === 0, 'same direction not queued');
    // two quick turns in one step
    queueDirection('up'); queueDirection('left');
    ok(state.directionQueue.length === 2, 'two quick turns are both queued');
    step(); step();
    ok(state.snake[0].x === 5 && state.snake[0].y === 9, 'queued turns happen on consecutive steps: ' + cells());
    // eating
    state.snake = [{x:5,y:5},{x:4,y:5},{x:3,y:5}]; state.direction = DIRECTIONS.right; state.directionQueue = [];
    state.food = { x: 6, y: 5 }; state.score = 0; state.foodsEaten = 0; const before = state.stepMs;
    step();
    ok(state.snake.length === 4 && state.score === 10, 'eating food grows by 1 and scores 10');
    ok(state.food && !isOnSnake(state.food, state.snake), 'new food is not on the snake');
    ok(state.stepMs === before - SPEED_UP_MS, 'snake speeds up after eating');
    // bonus every 5th food
    state.foodsEaten = 4; state.food = { x: 7, y: 5 }; state.bonus = null; step();
    ok(state.bonus !== null && state.bonus.stepsLeft === BONUS_LIFETIME - 1, 'bonus star appears after 5th food');
    state.bonus = { x: state.snake[0].x + 1, y: 5, stepsLeft: 10 }; state.food = { x: 0, y: 19 }; const s0 = state.score, l0 = state.snake.length;
    step(); ok(state.score === s0 + 50 && state.bonus === null && state.snake.length === l0 + 1, 'bonus gives 50 and grows');
    state.bonus = { x: 0, y: 0, stepsLeft: 1 }; step(); ok(state.bonus === null, 'bonus expires');
    // moving into the tail cell is allowed (tail moves away)
    state.snake = [{x:5,y:5},{x:5,y:6},{x:6,y:6},{x:6,y:5}]; state.direction = DIRECTIONS.right; state.directionQueue = []; state.food = {x:0,y:0};
    step(); ok(state.phase === 'paused' && state.snake[0].x === 6 && state.snake[0].y === 5, 'chasing your own tail is allowed');
    // self collision
    state.snake = [{x:5,y:5},{x:5,y:6},{x:6,y:6},{x:6,y:5},{x:6,y:4}]; state.direction = DIRECTIONS.right; state.directionQueue = [];
    step(); ok(state.phase === 'over', 'hitting your body ends the game');
    // walls
    startGame(); state.phase = 'paused'; state.walls = 'solid';
    state.snake = [{x:19,y:3},{x:18,y:3},{x:17,y:3}]; state.direction = DIRECTIONS.right; state.food = {x:0,y:0};
    step(); ok(state.phase === 'over', 'solid wall ends the game');
    startGame(); state.phase = 'paused'; state.walls = 'wrap';
    state.snake = [{x:19,y:3},{x:18,y:3},{x:17,y:3}]; state.direction = DIRECTIONS.right; state.food = {x:5,y:5};
    step(); ok(state.phase === 'paused' && state.snake[0].x === 0 && state.snake[0].y === 3, 'wrap mode: right edge -> left edge');
    state.snake = [{x:4,y:0},{x:4,y:1},{x:4,y:2}]; state.direction = DIRECTIONS.up; step();
    ok(state.snake[0].y === 19, 'wrap mode: top edge -> bottom edge');
    ok(partPosition(0, 0.5).y === 19, 'no interpolation across a wrap');
    state.walls = 'solid';
    // full board
    state.snake = []; for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) state.snake.push({ x, y });
    state.food = null; state.bonus = null; ok(randomFreeCell() === null, 'no free cell when board is full');
    // real-time loop + keyboard
    state.walls = 'solid'; startGame();
    const h0 = state.snake[0].x; await sleep(500);
    ok(state.snake[0].x > h0, 'game loop moves the snake in real time');
    press('ArrowUp'); ok(state.directionQueue.length === 1 && state.directionQueue[0] === DIRECTIONS.up, 'arrow key queues a turn');
    press('p'); ok(state.phase === 'paused' && !pauseOverlay.hidden, 'P pauses');
    const frozen = cells(); await sleep(600); ok(cells() === frozen, 'nothing moves while paused');
    press(' '); ok(state.phase === 'playing' && pauseOverlay.hidden, 'Space resumes');
    // die and check game over screen + best
    state.snake = [{x:19,y:3},{x:18,y:3},{x:17,y:3}]; state.direction = DIRECTIONS.right; state.directionQueue = []; state.score = 120; state.accumulator = state.stepMs;
    await sleep(100);
    ok(state.phase === 'over', 'wall hit in real time ends game');
    await sleep(1100);
    ok(!gameOverOverlay.hidden && document.getElementById('final-score').textContent === '120', 'game over screen shows score');
    ok(!document.getElementById('new-best').hidden && document.getElementById('best').textContent === '0120', 'new best shown and HUD updated');
    ok(JSON.parse(localStorage.getItem(STORAGE_KEY)).best['normal-solid'] === 120, 'best score saved');
    press('Enter', canvas); ok(state.phase === 'playing' && state.score === 0, 'Enter plays again');
    press('r'); ok(state.phase === 'playing' && state.snake.length === 3, 'R restarts');
    press('Escape'); ok(state.phase === 'menu' && !menuOverlay.hidden, 'Esc opens the menu');
    document.querySelector('input[name=walls][value=wrap]').click(); document.querySelector('input[name=speed][value=fast]').click();
    clickEl(document.getElementById('start-btn'));
    ok(state.walls === 'wrap' && state.speed === 'fast' && state.stepMs === SPEEDS.fast, 'menu settings applied');
    ok(document.getElementById('best').textContent === '0000', 'separate best per setting');
    // D-pad
    const up = document.querySelector('.dpad-btn.up'); up.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
    ok(state.directionQueue.some(d => d === DIRECTIONS.up), 'D-pad queues a turn');
    // swipe
    state.directionQueue = []; state.direction = DIRECTIONS.up;
    canvas.dispatchEvent(new PointerEvent('pointerdown', { clientX: 100, clientY: 100, bubbles: true }));
    canvas.dispatchEvent(new PointerEvent('pointerup', { clientX: 20, clientY: 110, bubbles: true }));
    ok(state.directionQueue[0] === DIRECTIONS.left, 'swipe left turns left');
    // visibility pause
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
    ok(state.phase === 'paused', 'auto-pause when tab is hidden');
    delete document.hidden;
    press('m'); ok(state.soundOn === false && soundButton.getAttribute('aria-pressed') === 'false', 'M mutes'); press('m');

    // --- Level mode ---
    const oldKey = localStorage.getItem(STORAGE_KEY);
    // One winning run per level, found by a search robot: the direction on every step
    const RUNS = ["UDLRLRUURRLDDUUURLDDDURRLLUUURRRRRRUUUUDLRRLLRRUDLUUDU","UUDLLLULRUDLUULLLRDLLLRURLLLLRRDRUURLRRUUDRRURRURDRDUDU","DDLDDRLLLLLRRRRRRUUULDUUDURRUUDDDLUUDDDUDUUUULRLLLRRLLLLRRDUUUUDDDDRRRDDDURL","RLURUDRURURRLUUDRUDRLDRDDDDDDLLLULLLLLLRRRRLUUUURLRDRRRDUUDUDUDUDUULRUDUDDDDDDUUURDDUUUURRDDRLLRDU","URLLLLDUUUUUUUULLLLUUUUUUUUUUUUUULUUURLLLLDUUUUUUUUUUUUUUUURLLLLUUUUUUUUUUUUUUUURLL","UUUUUUULLDUURLLLLLLUUURLLLLDUUUUUUUUUUUURUUULDLLLLLDUULLLLLLL","UUUDUURLRUUURUDUDRUURLRLDDULDLRDULLLDDULDUUDDDUDDDDDDDRUDUUDDDUDUDUDUDRRRUDUDRRUDDRDDDUDDDDULLULLLLRRDLLLDLDUDDULDDLDDUDUU","DUUUURLLDUUURUUUUUUUUUUULLLLLLLUUULDUUUUURLLDURLLDULLLUUUUUURLLLLLLLDURLLLLDURUUUUULLLULLLLLLLLLLUUURLLUURLLLLLLLL","LLLLLLLLLLLDUUULLDUUUULUUURLLLUUUUUUUUUUUUUULLLLLLLLLLLLDUUUURLLLLLLLLLLLUUUULLLLLLLLLLLLLLL","UDLULLUUDUURLDUUURDURLRLRLLRRRLLLUUUDUDULLRRRDDDLRRRDDLLDUDDUDDDUUDURRRURRLLLLL","UUUUUUUUURLLLLLLDUUUUUULLLLLLLLLLLLUURURDURDUUUUUURUUUUUUURLLLLLLLLLDUUUURDURDU","RURLLRLRRUDRLULRUUUDRDDURRRLRUDUULRRRRLRLRLLDDLLDUDLLDLUDRRUURRRLLRLLRRDDDUURDDUUDU","UUUUUURLLLLLLLLLULDLLLLLLLLLLDUUUUUUUUURDRLLLLLLLLLULLDLLLLLLLLLUUUUUUUURLLLLL","DURLRDRRDDRLRDRRLLRLUDLRUDDULLUDUDDDLLLDDDUUDUUDULRLUUDUDUDDDDDRLLLDDUUUDLLLRDLRDDRRLRL","RLDUDUUUDDURLUDDDDDDUUDDULRLDRLRLLRRUDRRLRDDDDLLLLLLURRRLRLLLDUDDULDUULDULLL","DUUUUUUULLUUUUUUURLLLLLLLLLLDRLLLLUUUULLLLLLLLLLUULLLLDURLLLLLUURDUUUURLDUUUUURLLUUUUUUUUULLUUULDUUUUUUUUUUUURL","DDRLLDUURLRRUUUURRUURRLLLULLLRLUDLRRRLRRRLRLUUDUULDDUDUDLDRLLRRRLRUUULURURLLLUDRLLL","DUUUUUUULLLLUUUUUURLLLLLLLUUUUUUUUULLLDUUUUULDUURURUUUUUURLLLLLLLLLLLUUUUULLLLLLLLDUUUURLDRDUUUUUUUUUURLLL","DLDUDDUDLDLDRRUDDUDDRRLLLRRRUDDULRRLDDLRRRLLLDRLDDDLRRUURLRUUDURUUDLDDLDDDUUUUDULRRLULRL","LRUUDDRLLRURLLUURRRRRULDUDUDUUDLRLRLRRRLLLRRRRURUDDRLRRURRLLLLRLLRDDLDUULLDULLRLLLLLRRUULLUDUURRLRRLRLUDUDUDRLLLRLRL","RUDRLRRRDDDLRRRDDLLLRUDDLUUDRLRLRRDDUDRLDDRLLDDURDDRDLRLLRLUUDDDDDUDUUUUUDDDURDURRLLLRDRDUDUDDDUDDDUUDLUDUDUDULLRLRRLLLRLLL","ULLLLRURDRDDURLLRRRRURLLUDRRURRRRRDLDULRDDLLDLLRLRLRRLRRRLRUUUDUDDDRRDRRLRRLDRRDDUDUDUDDRURLRRUURLUURLUULLRUDLUDDDDUUDLRDDUDLDLLRRDLLLDUDUL","UUUULDUUUUUUUUUUULUUUUUUUUUUUUULUUUURDUUUUUUUURLLLLLLDURLLLLUUULLLLLDUUUUUUURLL","UDDLLLDUDRLDUURUDDUULUULUDDUULRDUDDUUDUDDUDDDRLUUDRLRLRURRURRUUULUDDLUDDDRDDURLDDDUDDDUDUUDUULUUUURRURLUUDDUUUUDLRUULLLDLRRLRDUDDLRDUUUU","URLLLLDULLDUUUUURLLLLLLLLDURUULLLLLLLLLLLLLLLURLLLUUUUUUUUUUUUUURLLLLLLLLL","DUUUUULLUUUUUUUUUURLUUULLDUURLLLLLLLLLLUUURLDUUUULDUUUULDUURL","LRRLDRLRRLDUULLRRRLLRLDDDDLUURUUURLLRDURLRRURUDDULULRLLRLRLUUDRURLRRRRRLLUDDUULDUUDUUULLRLRLRLLDUURRDRRLLRLLDDLDLDLLRRLLRDDRRDLLLUDUDRURLLLLLLLRUDDDRDDRDLLUDURRLDULLULRULLRLRRLLUDURLURLLRLRRUULRURLLDULDDDRRUULULDUURRRULLULLDURLLUULLLRLLLLDLLDLDUDDLRLRURRRLDRLRLRLRLRDUULRRDLLLRLRLLLL","DRLLDURLLUUUULLUUUUUUUUULLDUUUUUUULLLLDUUUURLLLLUUUUUURLDUUUUUUUUUUURURLUUUUUUUURLLL","UURLLLDURLLLLLLLDUUUUUUUURLLLLLLLLDULULUUULLLLLLLLUUURLLLLLLLDUUUUUUULLLLLLLDRDUUUUUULLLLLLLLLDUUUUURLLLLLLLLUUURUULDLDUULLLDRLLLURLDURLLLDRDURLDLLLLLDURLLLLLLLLDUUUURLLDRLLUUUUUUURLDUUUUUUULLLLLLLULDUUUUUULLLLLDLLLLDUULLLLDUUUUUULLLLLLLDLLLLLLUUUURLLLLLLLLUULLLLLLLLLLURUUULURLLLLUUUURLLDUURLLUUUUUU","RRURRRURURURURRURUULLRDUUDDLRLDLDULDULDLDLDDDLLLURLRLLLDRRRLRLLRLULRRLRRLRRRLRLUUUULRUDUDDDUDDDRDDDRRRRRLRDUDDDDUDUDRURUDUURRRLL","DUUDRLRRRRRRRRLRRRULUULRDDULUURRLULRRLLULLUUUULRRLRUDLLLRULUDLURLLDUDDDDDDDDDRDUDRLDRRRLLLLLDDLULLUUDRDRDDLULDDRLUUUDDDDLRURURLRUURLUDUDURRULLLRDDDRUDRDDULLLRLRRLLRULRLUDDLDLLDDUDUU","DUURDUUURLLLLLLLLULLUUUUUUUUUUUUULLLLLLLDUUUUULLLLLDUUUUUUUURLLURLLLLLLLLLLLLLUUUUUUUUULLLLLLLULLLLLLDUUUUURDUURLLLLLLLLLUURLDUULLLLLLLLLLLLLULLUUULDUUUUURLLLLLLLU","DUDULDDURRRRLLLRRLLRRRRUUUUDDDLRDDUUUDDLLDRRUDDDDUDDRDDLDDDDDLLRRRRRLLLLLLUURUURLURRLLLDLLRLUDLRLRUDDDUULULUURRRLLLLLRLRRLRRLDDLDUUUUDUDDDUUDLLLDLLLRDLRLRRL","LRUUDUDURRLRRLLURRDDDDDDDUDUULRRRLRLLLRLDLLRRURUDDDRUDRUDRUURUDLDLDDDLLRDDDUUDUDUUDULUUUUDUDRRLLURRDURRLRLLL","LURUURLULLUULUULDLDDUUDDULRRLDDUDUURRLLLRLLDUDRDDDDDULRUDDDUUUUULRLLDRRRLURRRDUDDUDUUUDDDULLRD","DUULDURLLLLLLLLLLLLDRULLLLLLLLLLLLLLUUUURLURUUURDUURLUUUURLLLLUUUUULLLLLLLURLLLLLLDUUUUULLLLLLLDRLLURLLLUUUULULULDURLURLDUUUUUUUUUUULLLLLLLLL","DDLLRRRLULUUUDDDLURLUURLRLULRDUDUUDUUURRLRRUURUDRLLUDUDLRRRRDDDULLRDUDLLDRDDUUUUUDURLLRLURRUURLLL","LLLLDDDUURDDURRRRRRRLUUDUUUUUDDUUUDUUULRRLDLDDLRLRULRRLLLRUDLDUUDUUUDDUDDUDDDU","LDDRLDDUDUUDLLULRUDDLUURRDRUDULUUDRLLLRDDRRDRDDRUUURURURLUDUULDUUDURRDURDLLULDUUDDUDUDLLRRLLL","DUUUURLLLLLLLUUUUUUUUUUULLUUULLLLLLLLLDUUUUUUUUURLLLLLLLLLLLLLUUULUULLLLLLLLDUUUUUUUURDUUULLLUURDRLLUUUUUUUUUUUUUUURLDUUUUULDUUULDUUULLLLLLLLUUUUUUURL","RUUUUUUUDRURLDDDUUUUUDDDRDDUDURLUUUDDUDRUUDDUUUDDRDRDUUDDUURLLUULUUURLUUULRDUUDRDLDULRRLLLDLDULRLRRUURDRDLDUDDLRRRLDDDLUUDURUUUDDDDDDDUUDRRDDDUDUURLLLRRRRDUURLRRDRRLDUUDUU","UDURUULRULUDLLRDLDURRLUUDDLRUDDDURRLLRLLDRLLRURLLLRRDDUUUDDLLLDDDLDULLLRRDLRDUDDUDRRUUDRRLLLUDRRRRDUDDULRUU","UUUUUUULLLDUUUUULLLLLUUUULLLLLULLUUUULLLLLLLUUUUUULLLLLLDUUUUUURLLLLDLLLLLLUUUUUUUUUUUUUUULLLLLLLLDRLLLLLLDUUUUUUUUUUUUULLLLLLLLU","LDRLRDDRDDRDURRRRLDLULLRLUDUULRRRRUDLUUDRRDUUDUDRRRLDDDUDRLRLRLUUDDUUURDUDDDDULUUUDUUDUUDLULUDLLLULLDDDUULRUURUURLURRRDUDURUU","RDDRRLDRLLRRLUUUDLUDDDLLLRRLRLRRRRLURUDRLLLLLRRRRLLLRRDUUUDUUUDUUUDDULLRRRLRLRRLLRUDDRRLLRLRRUUDUDLRULRRLULULUUL","UUUUUURLLLLLURLLLLLDUUUUULDUUUULDLLLLLLDLLLLLLURLLLLLLLUURDUURLLLUUUUUUUUUUUULLLLLLLULLLLLLURLLDRLLLDUUUUUUUUUUUULUUUUUULLLLLLLURLLURURURDRDRDRDRLLLLL","DDLDUUULUDUUDDRRLLLUDUUDUUUURDUDDUUDDULLULLLRUUDDURLLDRLRRDDDUURLRDDULDDUURDLRUDURURUUDRRURURUUUUDULDDULRLLRDLDDUDLLULDDLRDDDDULLRDRRRLUUUUUDDUDDUUUUUULURLRRRLDURDLRRULLRRRLDURRLDRLDDRRDUDURDDRRRLDURUUUDULRUDLRLRRRLLRRULLUUDRDRRDRLDRDDURRRDRLRDDDRUDDUDLULRLLUUULULULLLRLDURDRLDDUDRRRRRLRDRDURRUDLUUULLLRDLRDDLRULUULLUDDURUDLDLDDDUUURLDURRDULDRLRRRRRULLRUUUULULURRUULRLDUDLRLUUUDRLRLRRLDDUDRRURDDDLRLU","LDUDLUDUUUDUDDUDLRRRDDDDRRLRRRRRLRRRLLUDDDDURDDRLLDUUDUDLRRRRRDUDUDDDLLRRLULRLRLLURUUUUDULUDDRRRLDLRDDDUUDRDURRLRRLLRLUUUU","LLLDDDUDURRDURURLLRRRULDLLLRRLRRLLRLRURLLLUDUDULUULRUUDDDDUDLLDDLDUDUUDDDDRURLUDUURLRRUURRLLUDDRRUURRDUURU","DULLLLDLUUURLLLLDRDLLLLDLLUUUUUUUUUUUUURLLLLLLLLLLLLLDUUUUULLLLDULLLLLLULLUUUUUULULDLLLLLLULLLUUUUURURURLUUURUUURUURLLLDURDUUULULDUULDLDLULLULULLUUUUUUUUR"];
    const NAMES = { U: 'up', D: 'down', L: 'left', R: 'right' };
    localStorage.removeItem(LEVEL_KEY); progressData = loadProgress();
    ok(LEVELS.length === 50 && LEVEL_PARS.length === 50 && TIERS.length === 8 && TIERS[7].to === 50, '50 levels in 8 tiers');
    const signatures = new Set(LEVELS.map(l => JSON.stringify(Object.assign({}, l, { name: 0 }))));
    ok(signatures.size === 50 && new Set(LEVELS.map(l => l.name)).size === 50, 'no two levels are the same');
    openMenu(); clickEl(document.getElementById('levels-btn'));
    const tiles = [...document.querySelectorAll('.level-tile')];
    ok(!levelScreen.hidden && tiles.length === 50 && !tiles[0].disabled && tiles[1].disabled, 'level screen: 50 tiles, only level 1 open');
    startLevel(2); ok(!state.level, 'locked level cannot be started');
    clickEl(tiles[0]);
    const x0 = state.snake[0].x; await sleep(500);
    ok(state.waiting && state.snake[0].x === x0, 'a level waits for your first move');
    press('ArrowRight'); await sleep(500);
    ok(!state.waiting && state.snake[0].x > x0, 'steering starts the level');
    press('r');
    let cleared = 0, three = 0;
    for (let n = 1; n <= 50; n++) {
      if (!state.level || state.level.number !== n) { ok(false, 'level ' + n + ' did not start'); break; }
      // play with the real controls, one step at a time (no waiting for the clock)
      for (const move of RUNS[n - 1]) {
        if (state.phase !== 'playing') break;
        queueDirection(NAMES[move]); step();
      }
      if (state.level.done !== 'win') { ok(false, 'level ' + n + ' run did not win: ' + state.level.done + ' at step ' + state.level.steps); break; }
      cleared++;
      if (progressData.levels[n].stars === 3) three++;
      if (n < 50) playAgain();
    }
    ok(cleared === 50, 'robot wins all 50 levels (' + cleared + ')');
    ok(three === 50, 'every level can be won with 3 stars (' + three + ')');
    await sleep(1100);
    ok(!gameOverOverlay.hidden && document.getElementById('over-title').textContent === 'All Clear!', 'final result screen');
    const stored = JSON.parse(localStorage.getItem(LEVEL_KEY));
    ok(stored.version === 1 && stored.unlocked === 50 && Object.keys(stored.levels).length === 50 && stored.levels['1'].best > 0, 'level progress saved');
    ok(localStorage.getItem(STORAGE_KEY) === oldKey, 'old best-score save untouched by level mode');

    // losing and replay
    startLevel(3); state.waiting = false;
    for (let i = 0; i < 40 && state.phase === 'playing'; i++) step();
    ok(state.level.done === 'lose', 'crashing loses the level');
    const best = progressData.levels[3].best; press('r');
    ok(state.level.number === 3 && state.level.steps === 0 && progressData.levels[3].best === best, 'R replays the level, best kept');
    press('p'); ok(state.phase === 'paused', 'levels can be paused'); press('p');

    localStorage.setItem(LEVEL_KEY, JSON.stringify({ version: 1, unlocked: 10, levels: { 10: { stars: 2, best: 90 } } }));
    progressData = loadProgress();
    ok(progressData.unlocked === 11 && progressData.levels[10].stars === 2, 'shorter save loads and unlocks the next level');

    // screen sizes
    openLevels();
    const tile = document.querySelector('.level-tile').getBoundingClientRect();
    ok(tile.width >= 44 && tile.height >= 44, 'level tiles are finger sized');
    appElement.style.width = '320px';
    ok(levelScreen.scrollWidth <= 320 && [...document.querySelectorAll('.level-tile')].every(b => b.getBoundingClientRect().right <= appElement.getBoundingClientRect().right), 'level screen fits 320px');
    appElement.style.width = '';
    press('Escape'); ok(levelScreen.hidden && !menuOverlay.hidden && !state.level, 'Esc returns to the normal menu');
    clickEl(document.getElementById('start-btn'));
    ok(state.phase === 'playing' && !state.level && state.food !== null && !state.waiting, 'classic game still works after levels');
  } catch (e) { ok(false, 'EXCEPTION ' + e.stack); }
  finish();
})();
