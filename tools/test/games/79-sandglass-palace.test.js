// Tests for 79 · Sandglass Palace (run with: npm test -- 79-sandglass-palace)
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

    // ---------- The palace ----------
    const SYMBOLS = /^[#.SE*+~^YX12AB]+$/;
    ok(LEVELS.every(l => l.map.every(r => r.length === l.map[0].length && SYMBOLS.test(r)) && ['S', 'E', '*'].every(t => l.map.join('').split(t).length === 2)), 'every map is a rectangle with one start, one way out and one scarab');
    const run = (s) => { for (let i = 0; i < Math.round(s * 120) && game.state === 'playing'; i++) updateGame(STEP); };
    const hall = (map, extra = {}) => { startLevel(0); setupLevel({ name: 't', time: 60, gate: 0, map, ...extra }); };
    const settle = () => { let n = 0; do updateGame(STEP); while (game.state === 'playing' && !['stand', 'hang'].includes(S.a.mode) && ++n < 600); };
    const go = (name) => { const did = act(name); settle(); return did; };
    hall(['######', '#....#', '#S...#', '######']); go('right'); ok(S.a.c === 2 && S.a.run > 0, 'a step, then you can keep running');
    hall(['#######', '#.....#', '#S.#..#', '#######']); go('right'); ok(go('up') && S.a.c === 3 && S.a.r === 1, 'climb one square up');
    hall(['######', '#....#', '#..#.#', '#S.#.#', '######']); go('right'); go('up'); ok(S.a.mode === 'hang', 'jump up and catch a high ledge'); go('up'); ok(S.a.mode === 'stand' && S.a.c === 3 && S.a.r === 1, 'and pull yourself over');
    hall(['########', '#......#', '#S.....#', '###.####', '###.####', '########']); go('right'); go('jump'); ok(S.a.c >= 4 && S.a.r === 2 && S.falls === 0, 'a jump crosses a gap');
    hall(['########', '#......#', '#S.....#', '###..###', '########']); go('right'); S.a.run = 0; go('jump'); ok(S.a.mode === 'hang', 'a jump that is just short catches the edge'); go('up'); ok(S.a.c === 5 && S.a.r === 2, 'and you climb out');
    hall(['########', '#......#', '#S.....#', '###.####', '###.####', '###.####', '########']); go('right'); S.a.run = 0; ok(go('right') && S.a.c === 2 && S.falls === 0, 'from a standstill you teeter instead of walking off');
    hall(['#####', '#S..#', '##..#', '##..#', '##..#', '#####']); go('down'); ok(S.a.mode === 'stand' || S.a.mode === 'hang', 'climb down needs an edge');
    hall(['######', '#.S..#', '#.#..#', '#.#..#', '######']); go('down'); ok(S.a.mode === 'hang', 'lower yourself over an edge'); go('down'); ok(S.a.r === 3 && S.hp === 3, 'and let go: the fall is shorter');
    hall(['#####', '#S..#', '##..#', '##..#', '#####']); S.a.c = S.a.x = 2; settle(); run(0.8); ok(S.hp === 2, 'a two-square fall hurts');
    hall(['#####', '#S..#', '##..#', '##..#', '##..#', '#####']); S.a.c = S.a.x = 2; run(1); ok(S.falls === 1, 'a longer fall is too much'); run(1.4); ok(S.a.mode === 'stand' && S.a.c === 1 && S.hp === 3 && S.falls === 1, 'you wake up at the door, and the sand keeps running');
    hall(['#####', '#...#', '#S^.#', '#####']); go('right'); ok(S.falls === 0, 'you do not step onto spikes by accident'); act('jump'); run(0.6); ok(S.falls === 0 && S.a.c === 3, 'but you can jump over them');
    hall(['#####', '#S..#', '#~..#', '#^..#', '#####']); run(0.3); ok(S.a.r === 1, 'a loose stone holds for a moment'); run(0.6); ok(S.falls === 1, 'then drops you');
    hall(['######', '#SX..#', '######']); S.clock = 1.5 - 0.5; act('right'); run(0.3); ok(S.falls === 0, 'an open blade lets you by'); hall(['######', '#SX..#', '######']); S.clock = PERIOD - 0.5; act('right'); run(0.3); ok(S.falls === 1, 'a shut blade does not');
    hall(['######', '#S1A.#', '######'], { gate: 1 }); ok(solid(3, 1), 'a gate is shut'); go('right'); run(0.1); ok(!solid(3, 1), 'a plate opens it'); go('right'); go('left'); go('left'); run(1.5); ok(solid(3, 1), 'and it closes again');
    hall(['######', '#S*+E#', '######']); S.hp = 2; go('right'); run(0.05); ok(S.scarab, 'the scarab is picked up'); go('right'); run(0.05); ok(S.hp === 3, 'water heals'); go('right'); run(0.05); ok(game.result && game.result.stars === 3, 'the way out, with scarab and no falls: three stars');
    startLevel(0); S.sand = 0.05; run(0.2); ok(game.result && !game.result.won, 'when the sand is gone, the level is lost');
    ok(starsFor(false, 2) === 1 && starsFor(true, 2) === 2, 'stars: scarab and falls');
    startLevel(0); press('ArrowRight'); run(0.6); ok(S.a.c === S.start.c + 1 || S.a.c > S.start.c, 'the arrow keys walk'); releaseControls();
    startLevel(0); press(' '); updateGame(STEP); ok(S.a.mode === 'move' && S.a.move.kind === 'leap', 'Space jumps');
    startLevel(0); document.querySelector('[data-control="right"]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); run(1); ok(S.a.c > S.start.c, 'the touch buttons move too'); releaseControls();

    // ---------- Explorer: tries moves from place to place, with the real rules, until it finds the way ----------
    const copy = (s) => ({ ...s, a: { ...s.a, move: s.a.move && { ...s.a.move } }, loose: { ...s.loose }, gates: { ...s.gates }, taken: { ...s.taken }, buf: null });
    function solve(l){
      startLevel(l);
      const map=S.level.map, timed=/[XY]/.test(map.join(''));
      const find=(t)=>{for(let r=0;r<map.length;r++){const c=map[r].indexOf(t);if(c>=0)return{c,r};}};
      const gem=find('*'),out=find('E'),dist=(a,b)=>Math.abs(a.c-b.c)+2*Math.abs(a.r-b.r);
      const h=()=>S.scarab?dist(S.a,out):dist(S.a,gem)+dist(gem,out)+10;
      const mark=()=>[S.a.c,S.a.r,S.a.mode,S.a.dir,S.a.run>0,S.hp,S.scarab,timed?Math.round((S.clock%PERIOD)*5):0,Math.ceil(Math.min(99,S.gates.A)/1.5),Math.ceil(Math.min(99,S.gates.B)/1.5),Object.keys(S.loose).filter(k=>S.loose[k]>0.5).join(';'),Object.keys(S.taken).join()].join('|');
      const heap=[];const push=(p,v)=>{heap.push([p,v]);let i=heap.length-1;while(i){const j=(i-1)>>1;if(heap[j][0]<=heap[i][0])break;[heap[i],heap[j]]=[heap[j],heap[i]];i=j;}};
      const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){heap[0]=last;let i=0;for(;;){let k=2*i+1;if(k>=heap.length)break;if(k+1<heap.length&&heap[k+1][0]<heap[k][0])k++;if(heap[i][0]<=heap[k][0])break;[heap[i],heap[k]]=[heap[k],heap[i]];i=k;}}return top[1];};
      push(0,{s:S,path:[]});const seen=new Set([mark()]);let states=0;
      while(heap.length&&states<300000){const {s:from,path}=pop();for(const name of ['left','right','jumpL','jumpR','up','down','wait']){
        S=copy(from);
        if(name==='wait'){for(let i=0;i<24;i++)updateGame(STEP);}else{if(!act(name)||(S.a.move&&S.a.move.kind==='teeter')){if(S.a.dir===from.a.dir)continue;}else settle();}
        if(game.state!=='playing'){const r=game.result;game.state='playing';game.result=null;if(r&&r.won&&r.stars===3)return{t:Math.round(S.clock),states,path:path.concat(name).join(' ')};continue;}
        if(S.falls||!['stand','hang'].includes(S.a.mode))continue;
        const k=mark();if(seen.has(k))continue;seen.add(k);states++;
        push(S.clock*2+h()*0.6,{s:S,path:path.concat(name)});
      }}
      return { t: null, states };
    }
    const keep = JSON.stringify(progress);
    const realEnd = endLevel;
    endLevel = (r) => { game.state = 'found'; game.result = { won: r.stars > 0, stars: r.stars }; };
    for (let l = 0; l < 10; l++) {
      const r = solve(l);
      ok(r.t !== null && r.t < LEVELS[l].time / 2, `level ${l + 1}: three stars possible in ${r.t} s of ${LEVELS[l].time} s (${r.states} states)`);
    }
    endLevel = realEnd;
    ok(JSON.stringify(progress) === keep, 'the explorer saved nothing');
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
