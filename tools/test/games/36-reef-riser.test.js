// Tests for 36 · Reef Riser (run with: npm test -- 36-reef-riser)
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
    const frozen = JSON.stringify(S); await sleep(120);
    ok(JSON.stringify(S) === frozen, 'nothing moves while paused');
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
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    ok(STORAGE_KEY === 'retroverse:' + INFO.id && saved.version === 1 && saved.unlocked === 2 && saved.levels['1'].stars === 2, 'the save has the shared format');
    loadProgress(); ok(progress.unlocked === 2 && progress.levels[1].best === 123, 'progress is loaded again');
    localStorage.setItem(STORAGE_KEY, '{"version":1,"unlocked":"x","levels":{"1":{"stars":99}}}'); loadProgress();
    ok(progress.unlocked === 1 && progress.levels[1].stars === 3, 'odd values in a save are repaired');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); updateGame(STEP); drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');
    game.silent = true;   // no sounds or particles while the robots play

    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };
    // Empties the sea of level 1 so one thing can be tried at a time
    const calm = (l = 0) => { startLevel(l); S.level = { ...S.level, fish: 0 }; S.fish = []; S.jellies = []; S.puffers = []; S.hooks = []; S.pearlWait = 1e9; S.hunterWait = 1e9; S.me.safe = 0; };
    const put = (size, dx = 0) => { const f = { size, r: SIZES[size], dir: 1, speed: 0, t: 0, x: S.me.x + dx, y: S.me.y }; S.fish.push(f); return f; };

    // ---------- Eating and growing ----------
    calm(); put(0); updateGame(STEP); ok(S.fish.length === 0 && S.food === 2 && S.lives === 3, 'a smaller fish is food');
    calm(); put(1); updateGame(STEP); ok(S.lives === 2 && S.caught === 1 && S.me.safe > 2, 'a bigger fish costs a life, then you are protected');
    put(5); updateGame(STEP); ok(S.lives === 2, 'protected fish are not caught again');
    calm(); S.food = 6; put(0); updateGame(STEP); ok(S.tier === 1 && myRadius() === MY_SIZES[1], 'eating makes you grow');
    put(1); updateGame(STEP); ok(S.lives === 3 && S.fish.length === 0, 'and then that size is food too');
    calm(); S.lives = 1; put(3); updateGame(STEP); ok(game.result && !game.result.won, 'no lives left: the level is lost');
    calm(); S.food = 49; put(0); updateGame(STEP); ok(game.result.won && game.result.stars === 3, 'a full meter wins with three stars');
    ok(starsFor(0, 70, 60) === 2 && starsFor(1, 70, 60) === 1, 'stars: lives and time');
    ok(LEVELS.every(l => tierFor(l.goal, l) === Math.min(4, l.mix.length - 1)), 'growth never passes the biggest food of the level');

    // ---------- Swimming ----------
    calm(); keys.right = true; run(0.5); keys.right = false; ok(S.me.x > W / 2 + 60 && S.me.face === 1, 'arrow keys swim');
    calm(); onPointer('move', 100, 200, 'mouse'); run(2); ok(Math.hypot(S.me.x - 100, S.me.y - 200) < 4, 'the fish follows the mouse');
    calm(); onPointer('move', 100, 300, 'touch'); run(2); ok(Math.abs(S.me.y - 250) < 4, 'with a finger it swims above the finger');
    const dist = (dash) => { calm(); keys.right = true; keys.fire = dash; run(0.4); keys.right = keys.fire = false; return S.me.x - W / 2; };
    ok(dist(true) > dist(false) * 1.4, 'Space dashes faster');
    calm(); keys.fire = true; run(3); keys.fire = false; ok(S.stamina < 0.05, 'the dash runs out'); run(4); ok(S.stamina === 1, 'and comes back');
    calm(); onPointer('down', 10, 10, 'mouse'); ok(S.mouseDash, 'holding the mouse button dashes'); onPointer('up', 10, 10, 'mouse'); ok(!S.mouseDash, 'letting go stops');

    // ---------- Dangers ----------
    calm(2); S.jellies = [{ x: S.me.x, y: S.me.y, t: 0, r: 17 }]; updateGame(STEP); ok(S.me.stun > 1 && S.lives === 3, 'jellyfish stun but do not catch you');
    calm(); S.puffers = [{ x: S.me.x, y: S.me.y, vx: 0, t: 5, r: 30, gone: 0 }]; updateGame(STEP); ok(S.lives === 2, 'a puffed puffer hurts');
    calm(); S.tier = 1; S.puffers = [{ x: S.me.x, y: S.me.y, vx: 0, t: 0, r: 12, gone: 0 }]; updateGame(STEP); ok(S.food > 0 && S.puffers[0].gone > 0, 'a small puffer is food');
    calm(); S.hooks = [{ x: S.me.x, y: S.me.y, depth: S.me.y + 10, t: 3, wait: 0 }]; updateGame(STEP); ok(S.lives === 2, 'a hook catches you');
    calm(5); S.hunterWait = 0; updateGame(STEP); const pike = S.fish.find(f => f.hunter); ok(!!pike, 'the pike comes'); const d0 = Math.abs(pike.x - S.me.x); run(1); ok(Math.abs(pike.x - S.me.x) < d0, 'and swims after you');
    calm(4); const x0 = S.me.x; run(2); ok(Math.abs(S.me.x - x0) > 20, 'the current pushes');
    calm(); S.pearl = { x: S.me.x, y: S.me.y, t: 5 }; updateGame(STEP); ok(!S.pearl && S.food === 3 && S.score === 250, 'pearls give points and food');

    // ---------- Robot player: goes to the nearest food and steers away from teeth ----------
    function play(l, seed) {
      random = makeRandom(seed); startLevel(l); let n = 0;
      while (game.state === 'playing' && n++ < 120 * 400) {
        if (n % 6 === 0) {
          const m = S.me, r = myRadius();
          let fx = 0, fy = 0, panic = false;
          const flee = (x, y, reach) => { const dx = m.x - x, dy = m.y - y, d = Math.hypot(dx, dy) || 1; if (d < reach) { const k = (reach - d) / reach * 5; fx += dx / d * k; fy += dy / d * k; if (d < reach * 0.6) panic = true; } };
          for (const f of S.fish) if (!edible(f)) flee(f.x + f.dir * f.speed * 0.45, f.y, f.r + r + 75);
          S.jellies.forEach(j => flee(j.x, j.y, j.r + r + 40));
          S.puffers.forEach(p => { if (!p.gone && p.t % 7 > 3.3) flee(p.x + p.vx * 0.4, p.y, 30 + r + 55); });
          S.hooks.forEach(h => { if (h.wait <= 0) flee(h.x - 4, h.y + 15, r + 55); });
          let best = null, bd = 1e9;
          for (const f of S.fish) if (edible(f) && f.x > -5 && f.x < W + 5) {
            let d = Math.hypot(f.x - m.x, f.y - m.y) - f.size * 25;
            for (const g of S.fish) if (!edible(g) && Math.hypot(g.x - f.x, g.y - f.y) < g.r + 70) d += 300;
            if (d < bd) { bd = d; best = f; }
          }
          if (best) { const dx = best.x + best.dir * best.speed * 0.25 - m.x, dy = best.y - m.y, d = Math.hypot(dx, dy) || 1; fx += dx / d; fy += dy / d; } else fy += (H / 2 - m.y) / 300;
          if (m.x < 60) fx += (60 - m.x) / 40; if (m.x > W - 60) fx -= (m.x - W + 60) / 40;
          if (m.y < 90) fy += (90 - m.y) / 50; if (m.y > H - 90) fy -= (m.y - H + 90) / 50;
          const k = Math.hypot(fx, fy) || 1;
          S.pointer = { x: m.x + fx / k * 80, y: m.y + fy / k * 80 };
          keys.fire = panic || (S.level.skittish && bd < 100 && S.stamina > 0.5);
        }
        updateGame(STEP);
      }
      keys.fire = false;
      return { stars: game.result ? game.result.stars : 0, t: Math.round(S.time), food: S.food };
    }
    for (let l = 0; l < 10; l++) {
      const r = [1, 2, 3, 4, 5, 6, 7, 8].map(s => play(l, s));
      ok(r.filter(a => a.stars > 0).length >= 5 && r.some(a => a.stars === 3), `level ${l + 1}: robot stars ${r.map(a => a.stars).join(' ')}, seconds ${r.map(a => a.t).join(' ')} (par ${LEVELS[l].par})`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
