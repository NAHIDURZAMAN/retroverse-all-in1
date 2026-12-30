// Tests for 54 · Garage Encore (run with: npm test -- 54-garage-encore)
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
    ok(JSON.parse(localStorage.getItem('retroverse:' + INFO.id)).version === 1, 'the save has version 1');
    localStorage.setItem(STORAGE_KEY, '{"version":1,"unlocked":"x","levels":{"1":{"stars":99}}}'); loadProgress();
    ok(progress.unlocked === 1 && progress.levels[1].stars === 3, 'odd values in a save are repaired');
    localStorage.setItem(STORAGE_KEY, '{broken'); loadProgress(); ok(progress.unlocked === 1, 'a broken save starts fresh');
    for (let i = 0; i < 10; i++) { startLevel(i); drawFrame(1); updateGame(STEP); drawFrame(2); }
    ok(true, 'all 10 levels can be drawn');
    game.silent = true;   // no sounds or particles while the robots play
    const run = (s) => { for (let i = 0; i < s * 120 && game.state === 'playing'; i++) updateGame(STEP); };


    // ---------- Charts ----------
    ok(LEVELS.every(l => Object.values(l.riffs).every(r => parseRiff(r).every(bar => bar.reduce((s, n) => s + n.beats, 0) === 4))), 'every bar of every riff has four beats');
    ok(LEVELS.every(l => [...l.order].every(k => l.riffs[k])), 'every song only plays riffs it has');
    const songs = LEVELS.map(buildSong);
    ok(songs.every(s => s.notes.every((n, i) => !i || n.time >= s.notes[i - 1].time + s.notes[i - 1].hold + 0.15)), 'no note starts while a hold is still ringing');
    ok(songs.every(s => s.notes.every(n => n.lanes.length < 2 || n.lanes[0] !== n.lanes[1])), 'chords use two different frets');
    ok(songs[0].notes.every(n => n.lanes[0] < 2 && !n.hold && n.lanes.length === 1) && songs[2].notes.some(n => n.hold) && songs[5].notes.some(n => n.lanes.length === 2), 'the parts arrive one at a time');

    // ---------- Strumming ----------
    const only = (over) => { startLevel(0); S.notes = [{ time: S.time + 1, lanes: [1], hold: 0, state: 'waiting', tapped: [], midis: [52], ...over }]; S.song.end = 99; return S.notes[0]; };
    const fret = (k, down = true) => document.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k, bubbles: true }));
    let n = only(); run(1); fret('s'); press(' '); ok(n.state === 'hit' && S.streak === 1 && S.score === 80, 'hold the fret and strum on the line: a perfect hit');
    n = only(); run(0.88); fret('s'); press('ArrowDown'); ok(n.state === 'hit' && S.score === 50, 'a little early is still good');
    n = only(); run(1); fret('d'); press(' '); ok(n.state === 'waiting' && S.streak === 0 && S.crowd === 57, 'the wrong fret clanks');
    n = only(); run(1); press(' '); ok(n.state === 'waiting', 'strumming with no fret clanks');
    n = only(); run(1); fret('a'); fret('s'); press(' '); ok(n.state === 'hit', 'a lower fret may stay down');
    n = only(); run(1); fret('s'); ok(n.state === 'waiting', 'a fret alone does not play: it has to be strummed');
    n = only(); run(1.3); ok(n.state === 'missed' && S.crowd === 53, 'a note that passes is missed');
    n = only({ lanes: [0, 2], midis: [52, 55] }); run(1); fret('a'); press(' '); ok(n.state === 'waiting', 'a chord needs both frets'); fret('d'); press(' '); ok(n.state === 'hit', 'then it plays');
    n = only({ hold: 1 }); run(1); fret('s'); press(' '); const s0 = S.score; run(0.5); ok(S.holding === n && S.score > s0 + 30, 'a hold note keeps scoring'); run(0.7); ok(n.state === 'done' && !S.holding, 'until the cable ends');
    n = only({ hold: 1 }); run(1); fret('s'); press(' '); run(0.3); fret('s', false); run(0.1); const s1 = S.score; run(0.3); ok(!S.holding && S.score === s1, 'letting go stops it');
    fret('a', false); fret('d', false);

    // ---------- Touch and mouse ----------
    const tap = (lane, type = 'down', id = lane + 1) => onPointer(type, laneX(lane), 660, 'touch', id);
    n = only(); run(1); tap(1); ok(n.state === 'hit', 'tapping the pad is fret and strum'); tap(1, 'up');
    n = only({ lanes: [0, 3], midis: [52, 59] }); run(1); tap(0); ok(n.state === 'waiting' && S.streak === 0, 'one finger of a chord waits for the other'); tap(3); ok(n.state === 'hit', 'two fingers play the chord'); tap(0, 'up'); tap(3, 'up');
    n = only({ hold: 1 }); run(1); tap(1); run(0.5); ok(S.holding === n, 'a finger kept down holds'); tap(1, 'up'); run(0.1); ok(!S.holding, 'lifting it lets go');
    startLevel(0); run(40); ok(game.result && !game.result.won && S.crowd === 0, 'if nobody plays, the crowd goes home');
    ok(starsFor(1) === 3 && starsFor(0.85) === 2 && starsFor(0.5) === 1, 'stars come from the share of notes hit');

    // ---------- Robot: plays through the real keys, a little early or late like a person ----------
    function play(l, seed, spread, skip = 0) {
      random = makeRandom(seed); startLevel(l);
      const plan = S.notes.map(note => ({ note, at: note.time + rand(-spread, spread), skip: random() < skip }));
      let i = 0, guard = 0;
      while (game.state === 'playing' && guard++ < 120 * 300) {
        while (i < plan.length && S.time >= plan[i].at) {
          const p = plan[i++];
          if (p.skip) continue;
          fretKeys.fill(false); p.note.lanes.forEach(k => { fretKeys[k] = true; }); strum();
        }
        updateGame(STEP);
      }
      fretKeys.fill(false);
      return { stars: game.result ? game.result.stars : 0, hits: S.hits, all: S.notes.length, t: Math.round(S.time) };
    }
    for (let l = 0; l < 10; l++) {
      const good = play(l, l + 1, 0.05), loose = play(l, l + 11, 0.12, 0.12);
      ok(good.stars === 3 && good.hits === good.all && loose.stars >= 1, `level ${l + 1}: ${good.hits}/${good.all} notes, ${good.t} s, stars ${good.stars} careful and ${loose.stars} loose`);
    }
  } catch (e) {
    ok(false, 'the tests crashed: ' + e.message + ' ' + e.stack);
  }
  finish();
})();
