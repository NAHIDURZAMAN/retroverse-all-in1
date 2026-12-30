// Tests for 71 · Iron Sparrow (run with: npm test -- 71-iron-sparrow)
(async function () {
  try {
    // ---------- Screens, saving and pausing ----------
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
    const frozen = S.time; await sleep(120); ok(S.time === frozen, 'nothing moves while paused');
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
    ok(STORAGE_KEY === 'retroverse:iron-sparrow', 'saves under retroverse:iron-sparrow');
    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); updateGame(STEP); S.cam = S.length - W; if (S.boss) S.boss.awake = true; S.foes.forEach(f => { f.x = S.cam + 100; }); drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');
    ok(LEVELS[4].boss && LEVELS[9].boss, 'bosses at the end of levels 5 and 10');
    game.silent = true;

    // ---------- Hero and guns ----------
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    const clear = () => { startLevel(0); S.foes = []; S.items = []; };
    const up = (k) => document.dispatchEvent(new KeyboardEvent('keyup', { key: k, bubbles: true }));
    clear(); pressKey('ArrowRight'); run(0.5); up('ArrowRight'); ok(S.hero.x > 130, 'arrows run');
    clear(); run(0.1); press(' '); run(0.3); ok(S.hero.y < GROUND - 60, 'Space jumps'); run(1); ok(S.hero.y === GROUND, 'and lands again');
    clear(); press('j'); run(0.1); up('j'); ok(S.shots.length === 1 && S.shots[0].vx > 0 && Math.abs(S.shots[0].vy) < 1, 'J fires straight ahead');
    clear(); press('ArrowUp'); press('j'); run(0.05); up('j'); up('ArrowUp'); ok(S.shots[0].vy < -500, 'holding up fires upwards');
    clear(); onPointer('down', 40, 100); run(0.05); ok(S.shots[0].vy < -500, 'the pointer aims'); onPointer('up', 40, 100); run(1); ok(!S.shots.length, 'letting go stops firing');
    clear(); S.items = [{ kind: 'S', x: 50, y: GROUND - 16 }]; run(0.1); press('j'); run(0.05); up('j'); ok(S.hero.gun === 'S' && S.shots.length === 3, 'the spread shot fires three');
    clear(); addFoe('w', 200, GROUND); press('j'); run(1.2); up('j'); ok(S.wrecked === 1, 'shots wreck a walker');
    clear(); addFoe('w', 40, GROUND); run(0.3); ok(S.hero.hp === MAX_HP - 1, 'touching a robot costs one heart, then there is a moment of safety');
    clear(); S.bolts = [{ x: 80, y: GROUND - 34, vx: -200, vy: 0 }]; press('ArrowDown'); run(0.5); up('ArrowDown'); ok(S.hero.hp === MAX_HP, 'ducking lets a high bolt pass');
    clear(); startLevel(1); S.foes = []; S.hero.x = 2 * PIECE + 165; S.cam = S.hero.x - 200; run(1.2); ok(S.hero.hp === MAX_HP - 1 && S.hero.y <= GROUND, 'falling down a pit costs a heart and you climb back');
    clear(); S.hero.hp = 1; addFoe('w', 40, GROUND); run(0.3); ok(game.result && !game.result.won, 'no hearts, game over');
    ok(starsFor(MAX_HP, 3, 4) === 3 && starsFor(1, 3, 4) === 2 && starsFor(1, 0, 4) === 1, 'stars: finish, hearts, robots');

    // ---------- Every level can be won: a robot player runs them all ----------
    function play(l) {
      startLevel(l); let n = 0;
      while (game.state === 'playing' && n++ < 120 * 240) {
        const p = S.hero;
        const b = S.boss && S.boss.awake ? S.boss : null;
        const near = S.foes.filter(f => f.awake && f.x - S.cam < W - 10 && f.x > S.cam).sort((a, c) => Math.abs(a.x - p.x) - Math.abs(c.x - p.x))[0];
        const target = near || b;
        if (target) onPointer('down', target.x - S.cam, target.y - target.h / 2); else S.mouse = null;
        keys.right = true; keys.left = false;
        if (near && near.kind !== 'd' && Math.abs(near.x - p.x) < 130 && p.onGround) keys.right = false;
        if (near && near.kind !== 'd' && near.x - p.x < 70 && near.x > p.x && p.x > S.cam + 30) { keys.right = false; keys.left = onSolid(p.x - 40); }
        if (b) keys.right = p.x < S.arena + 180;
        const held = (x) => onSolid(x) || S.ledges.some(d => d.y === p.y && x > d.x - 6 && x < d.x + d.w + 6);
        const pit = p.onGround && !held(p.x + 14) && !onSolid(p.x + 40);
        const danger = S.bolts.some(m => Math.abs(m.x - p.x) < 62 && m.y > p.y - 50 && Math.sign(p.x - m.x) === Math.sign(m.vx));
        const close = near && near.kind !== 'd' && near.kind !== 't' && Math.abs(near.x - p.x) < 55;
        const turret = near && near.kind === 't' && near.x - p.x < 60 && near.x > p.x;
        if (turret) keys.right = true;
        if (p.onGround && (pit || danger || close || turret)) onPress('jump');
        if (pit || (!p.onGround && !onSolid(p.x))) { keys.right = true; keys.left = false; }
        updateGame(STEP);
      }
      S.mouse = null; keys.right = keys.left = false;
      return { stars: game.result && game.result.won ? game.result.stars : 0, hp: S.hero.hp, w: S.wrecked, total: S.total, t: Math.round(S.time), x: Math.round(S.hero.x), len: S.length };
    }
    for (let l = 0; l < 10; l++) {
      const a = play(l); ok(a.stars > 0, `level ${l + 1}: robot wins with ${a.stars} stars, hearts ${a.hp}, robots ${a.w}/${a.total}, ${a.t} s, x ${a.x}/${a.len}`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
