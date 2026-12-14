// Tests for 18 · Apex Circuit (run with: npm test -- 18-apex)
// @webgl: this game needs WebGL, so the runner starts the browser with software WebGL switched on.
(async function () {
  try {
    // ---------- Boot: wait for the 3D scene and the menu ----------
    for (let i = 0; i < 240 && !(window.game && game.state === 'menu'); i++) await sleep(250);
    ok(window.game && game.state === 'menu', 'the game loads and reaches the menu (state ' + (window.game && game.state) + ')');
    await sleep(400);
    const active = () => { const s = document.querySelector('.screen.active'); return s ? s.id : ''; };
    ok(active() === 'menu-screen', 'the main menu is on screen');

    // ---------- Works offline ----------
    const remote = [...document.querySelectorAll('script[src], link[href]')].map((e) => e.getAttribute('src') || e.getAttribute('href')).filter((u) => /^(https?:)?\/\//.test(u));
    ok(remote.length === 0, 'no scripts, styles or fonts are loaded from the internet ' + remote.join(' '));
    ok(window.THREE && THREE.REVISION === '128', 'the local copy of Three.js (r128) is loaded');
    await document.fonts.ready;
    ok(document.fonts.check('800 20px Orbitron') && document.fonts.check('600 20px Rajdhani'), 'the bundled Orbitron and Rajdhani fonts are available');

    // ---------- Championship data and star rules ----------
    ok(EVENTS.length === 10, 'the championship has 10 events');
    ok(EVENTS.every((e) => e.name && e.laps >= 1 && ['trial', 'race', 'duel'].includes(e.type) && e.text), 'every event has a name, laps, a type and a description');
    ok(EVENTS.filter((e) => e.type === 'trial').every((e) => e.silver > e.gold), 'every time trial has a silver time slower than its gold time');
    ok(EVENTS.filter((e) => e.type !== 'trial').every((e) => e.rivals && e.rivals.length >= 1), 'every race and duel has rivals');
    const trial = { type: 'trial', silver: 60, gold: 55 }, race = { type: 'race' }, duel = { type: 'duel', gold: 58 };
    ok(starsFor(trial, 1, 61) === 1 && starsFor(trial, 1, 59) === 2 && starsFor(trial, 1, 54) === 3, 'time trial stars: finish, silver, gold');
    ok(starsFor(race, 4, 70) === 1 && starsFor(race, 3, 70) === 2 && starsFor(race, 1, 70) === 3, 'race stars: finish, podium, win');
    ok(starsFor(duel, 2, 50) === 1 && starsFor(duel, 1, 60) === 2 && starsFor(duel, 1, 57) === 3, 'duel stars: finish, win, win with a fast lap');
    ok(starsFor(race, null, 0) === 0, 'not finishing gives no stars');
    ok(EVENTS.every((e) => goalsFor(e).length === 3), 'every event lists its 3 goals');

    // ---------- Saving: retroverse key, migration, bad data ----------
    localStorage.removeItem(STORAGE_KEY);
    localStorage.setItem('apex_settings', JSON.stringify({ car: 2, color: 3, units: 'mph', quality: 'low' }));
    localStorage.setItem('apex_best_lap', '57.25');
    game.loadProgress();
    ok(game.settings.car === 2 && game.settings.units === 'mph' && game.bestLap === 57.25, 'settings and best lap from the first version are carried over');
    ok(game.progress.unlocked === 1 && Object.keys(game.progress.levels).length === 0, 'a new player starts with event 1 unlocked and no stars');
    game.saveProgress();
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    ok(saved && saved.version === 1 && saved.settings.car === 2 && saved.bestLap === 57.25, 'progress is saved under retroverse:apex-circuit');
    localStorage.setItem(STORAGE_KEY, '{ not json');
    game.loadProgress();
    ok(game.progress.unlocked === 1, 'broken save data does not crash the game');
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, unlocked: 99, levels: { 1: { stars: 7, time: 100, lap: 50 }, 42: { stars: 3 }, x: 1 }, settings: { car: 9, volume: 400, quality: 'ultra' } }));
    game.loadProgress();
    ok(game.progress.unlocked === 10 && game.progress.levels[1].stars === 3 && !game.progress.levels[42], 'out-of-range save values are clamped or dropped');
    ok(game.settings.car === 2 && game.settings.volume === 100 && game.settings.quality === 'low', 'bad settings in the save are ignored');
    // Clean start for the rest of the tests, on low quality (software WebGL is slow)
    localStorage.removeItem('apex_settings'); localStorage.removeItem('apex_best_lap');
    game.settings = Object.assign(game.settings, { car: 0, quality: 'low', units: 'kmh', time: 'day' });
    game.progress = { unlocked: 1, levels: {} };
    game.bestLap = null;
    game.applySettings();
    game.rebuildPlayer();
    game.saveProgress();

    // ---------- Championship screen ----------
    game.openEvents(0);
    await sleep(100);
    ok(active() === 'events-screen', 'the Championship screen opens');
    const tiles = [...document.querySelectorAll('.event-tile')];
    ok(tiles.length === 10 && tiles.filter((t) => t.disabled).length === 9, '10 event tiles, 9 of them locked at the start');
    ok(document.getElementById('event-name').textContent === 'First Laps', 'event 1 is selected and described');
    ok(document.activeElement && document.activeElement.id === 'event-start', 'the Start Event button has keyboard focus');
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true }));
    game.updateMenu(1 / 60);
    ok(active() === 'menu-screen', 'Esc goes back from the Championship screen to the menu');

    // ---------- Field set-up for different events ----------
    game.progress.unlocked = 10;
    game.startRace(0);
    ok(game.ais.length === 0 && game.cars.length === 1 && document.getElementById('hud').classList.contains('solo'), 'a time trial has no rivals and hides the position');
    ok(LAPS === 2 && document.getElementById('hud-lap-total').textContent.includes('2'), 'the event sets its own number of laps');
    game.toMenu();
    game.startRace(4);
    ok(game.ais.length === 1 && game.player.preset.name === CAR_PRESETS[1].name && game.ais[0].preset.name === CAR_PRESETS[1].name, 'Muscle Duel: one rival, both in Bulldog V8s');
    game.toMenu();
    game.startRace(3);
    ok(game.env.night === true, 'Night Practice is raced at night');
    game.toMenu();
    ok(game.env.night === false && game.ais.length === 3 && game.player.preset.name === CAR_PRESETS[0].name, 'back on the menu: day, three rivals and your own car again');
    game.startRace(1);
    ok(game.standings().indexOf(game.player) === 1, 'Club Race: you start 2nd on the grid');
    game.toMenu();
    game.startRace(null);
    ok(game.standings().indexOf(game.player) === 3 && LAPS === 3 && game.event === null, 'Quick Race: 3 laps from the back of the grid, as before');

    // ---------- The race runs: every car drives, no NaN ----------
    for (let k = 0; k < 300 && game.state === 'countdown'; k++) game.updateCountdown(1 / 60);
    ok(game.state === 'racing', 'the countdown leads into the race');
    game.player.ai = new AIDriver(game.player, game.track, 1);
    for (let k = 0; k < 6 * 60; k++) game.updateRacing(1 / 60);
    const fine = game.cars.every((c) => Number.isFinite(c.physics.x) && Number.isFinite(c.physics.z) && Number.isFinite(c.physics.rpm));
    ok(fine, 'after 6 seconds every car has valid physics values');
    ok(game.cars.every((c) => c.physics.speed > 12), 'after 6 seconds every car is moving (speeds ' + game.cars.map((c) => Math.round(c.physics.speed * 3.6)).join(', ') + ' km/h)');

    // ---------- Stuck rivals are put back on the track ----------
    const rival = game.ais[0];
    let recovered = 0;
    const origRecover = rival.recover;
    rival.recover = function () { recovered++; return origRecover.call(this); };
    rival.ai.checkS = null; rival.stuck = 0;
    rival.physics.vx = 2.5; rival.physics.vz = 0;   // creeping at 9 km/h: too fast for the old speed check
    for (let k = 0; k < 4 * 60; k++) rival.ai.update(1 / 60, game.cars, 1);   // physics not stepped: no progress at all
    rival.recover = origRecover;
    ok(recovered >= 1, 'a rival that makes no progress for 3 seconds is put back on the track');
    game.toMenu();

    // ---------- Touch controls ----------
    const inp = game.input;
    inp.clear();
    inp.touch.gas = true; inp.touch.left = true;
    let r = inp.read(0.5);
    ok(r.throttle === 1 && r.steer > 0, 'holding the touch gas and left buttons accelerates and steers left');
    inp.clear();
    r = inp.read(1);
    ok(r.throttle === 0 && Object.values(inp.touch).every((v) => !v), 'letting go (or pausing) releases every touch button');
    const gasBtn = document.querySelector('[data-touch="gas"]');
    gasBtn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1 }));
    ok(inp.touch.gas === true && gasBtn.classList.contains('held'), 'pressing the on-screen gas button is read as throttle');
    gasBtn.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 }));
    ok(inp.touch.gas === false, 'lifting the finger releases it');
    const hadTouch = document.body.classList.contains('touch');
    document.body.classList.add('touch');
    game.startRace(null);
    ok(getComputedStyle(document.getElementById('touch-controls')).display === 'flex', 'on a touch screen the buttons show during a race');
    game.toMenu();
    await sleep(50);
    ok(getComputedStyle(document.getElementById('touch-controls')).display === 'none', 'and they are hidden on the menu');
    document.body.classList.toggle('touch', hadTouch);

    // ---------- Pause when the tab is hidden ----------
    game.startRace(null);
    for (let k = 0; k < 300 && game.state === 'countdown'; k++) game.updateCountdown(1 / 60);
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
    ok(game.state === 'paused', 'switching tabs during a race pauses the game');
    delete document.hidden;
    game.toMenu();

    // ---------- A full event with the robot driver: Hot Lap ----------
    const t0 = performance.now();
    game.startRace(7);
    for (let k = 0; k < 300 && game.state === 'countdown'; k++) game.updateCountdown(1 / 60);
    game.player.ai = new AIDriver(game.player, game.track, 1);
    let t = 0;
    while (game.state === 'racing' && t < 120) { game.updateRacing(1 / 60); t += 1 / 60; }
    const res = game.lastResult || {};
    ok(game.state === 'finished' && res.place === 1, 'the robot finishes the Hot Lap (' + ((performance.now() - t0) / 1000).toFixed(0) + ' s to simulate)');
    ok(res.stars >= 2 && res.lap < EVENTS[7].silver, 'a good lap (' + (res.lap || 0).toFixed(2) + ' s) earns the silver star');
    ok(game.progress.levels[8] && game.progress.levels[8].stars === res.stars && game.progress.unlocked >= 9, 'the result is saved and the next event unlocks');
    ok(JSON.parse(localStorage.getItem(STORAGE_KEY)).levels['8'].stars === res.stars, 'the stars are written to localStorage');
    game.showResults();
    await sleep(100);
    const lit = document.querySelectorAll('#results-stars .star.on').length;
    ok(!document.getElementById('results-stars').hidden && lit === res.stars, 'the results screen shows the stars earned (' + lit + ')');
    ok(!document.getElementById('next-event-btn').hidden, 'the results screen offers the Next Event');
    ok(document.querySelectorAll('#results-goals li').length === 3, 'the results screen lists the 3 goals');
    game.onAction('next-event');
    await sleep(100);
    ok(active() === 'events-screen' && document.getElementById('event-name').textContent === EVENTS[8].name, 'Next Event opens the championship at event 9');
    game.toMenu();
    await sleep(100);
    ok(document.getElementById('menu-stars').textContent.startsWith(String(res.stars)), 'the menu shows the championship star total');

    // Leave a clean save behind
    localStorage.removeItem(STORAGE_KEY);
  } catch (e) {
    ok(false, 'exception: ' + e.message + ' ' + (e.stack || '').split('\n')[1]);
  }
  finish();
})();
