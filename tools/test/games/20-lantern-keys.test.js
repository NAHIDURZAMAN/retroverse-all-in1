// Tests for 20 · Lantern Keys (run with: npm test -- 20-lantern-keys)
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

    // ---------- Songs ----------
    ok(noteToMidi('A4') === 69 && noteToMidi('C4') === 60 && noteToMidi('F#5') === 78 && midiToHz(69) === 440, 'note names become the right pitches');
    ok(LEVELS.every(l => l.song.trim().split(/\s+/).every(t => /^(-|[A-G]#?[3-6])(:(\d|\d?\.5))?$/.test(t))), 'every song is written correctly');
    const songs = LEVELS.map(readSong);
    ok(songs.every(s => s.notes.every((n, i) => n.lane >= 0 && n.lane <= 3 && (!i || n.time >= s.notes[i - 1].time))), 'lanes are 0–3 and notes are in time order');
    ok(songs.every(s => s.notes.every((n, i) => !i || n.time > s.notes[i - 1].time || n.lane !== s.notes[i - 1].lane)), 'two notes together are always in different lanes');
    ok(songs.every(s => s.length > 15 && s.length < 100), 'songs last ' + songs.map(s => Math.round(s.length)).join(', ') + ' seconds');
    const first = songs[0].notes; ok(Math.abs(first[1].time - 60 / 88) < 1e-9 && Math.abs(first[7].time - first[6].time - 2 * 60 / 88) < 1e-9, 'one beat and two beats have the right length');
    const king = songs[9].beatTimes; ok(king[1] - king[0] > 1.5 * (king[king.length - 1] - king[king.length - 2]), 'The Mountain King really speeds up');
    ok(songs[3].notes.length > songs[3].notes.filter((n, i, a) => !i || n.time !== a[i - 1].time).length, 'Sleigh Bells has double notes');

    // ---------- Judging ----------
    const jump = (i, offset) => { S.time = S.notes[i].time + offset; };
    startLevel(0); jump(0, 0.03); tapLane(S.notes[0].lane); ok(S.perfect === 1 && S.combo === 1, '30 ms off is perfect');
    jump(1, -0.1); tapLane(S.notes[1].lane); ok(S.good === 1 && S.combo === 2, '100 ms early is good');
    const light = S.light; tapLane(3); ok(S.combo === 0 && S.light < light, 'tapping an empty lane breaks the combo and costs light');
    startLevel(0); jump(0, 0.2); updateGame(STEP); ok(S.missed === 1 && S.light === 92, 'a lantern that floats past is a miss');
    startLevel(0); tapLane(0); ok(S.light === 100, 'tapping during the countdown costs nothing');
    startLevel(0); jump(0, 0); press('dfjk'[S.notes[0].lane]); ok(S.perfect === 1, 'D F J K play the lanes');
    startLevel(0); jump(0, 0); press(['ArrowLeft', 'ArrowDown', 'ArrowUp', 'ArrowRight'][S.notes[0].lane]); ok(S.perfect === 1, 'arrow keys play the lanes');
    startLevel(0); jump(0, 0); onPointer('down', laneX(S.notes[0].lane), 600); ok(S.perfect === 1, 'tapping a lane works');
    ok(starsFor(0.92) === 3 && starsFor(0.8) === 2 && starsFor(0.5) === 1, 'stars follow the accuracy');

    // ---------- Robots with human-like timing errors ----------
    function play(l, wobble, skip) {
      random = makeRandom(l + 5); startLevel(l);
      const plan = S.notes.map(n => ({ n, at: n.time + (random() + random() + random() - 1.5) * wobble, skip: random() < skip }));
      while (game.state === 'playing') { updateGame(STEP); for (const p of plan) if (!p.done && !p.skip && S.time >= p.at) { p.done = true; if (p.n.state === 'waiting' && game.state === 'playing') tapLane(p.n.lane); } }
      return game.result;
    }
    for (let l = 0; l < 10; l++) {
      const a = play(l, 0.05, 0), b = play(l, 0.14, 0.05);
      ok(a.stars === 3 && b.stars >= 1 && b.stars < 3, `level ${l + 1}: careful player ${a.stars}★, sloppy player ${b.stars}★ (${b.reason})`);
    }
    startLevel(0); while (game.state === 'playing') updateGame(STEP); ok(!game.result.won, 'doing nothing loses the level');
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
