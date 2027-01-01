/* Midnight Circuit: self test. Drives the real game and plays every race to the finish.
   For whole races the player's car is steered by the same driver the rivals use
   (S.autopilot); physics, laps, damage, prizes and menus are the real thing.
   The player's own save is put back afterwards. */
'use strict';

(function () {
  const MC = (window.MC = window.MC || {});

  MC.selfTest = function (game, api) {
    const S = MC.state, input = game.input, results = [];
    const ok = (name, value, extra) => results.push({ name: extra === undefined ? name : `${name} [${extra}]`, ok: !!value });
    const kept = game.store.get('save', null);
    const run = (s) => game.step(s);
    const click = (text) => {
      const b = [...game.ui.querySelectorAll('.e3d-menu .e3d-item')].find((n) => n.textContent.includes(text) && !n.disabled);
      if (b) b.click();
      return !!b;
    };
    const idle = () => { input.virtualMove = null; for (const id of ['nitro', 'drift', 'brake']) input.hold(id, false); };

    game.newGame();
    ok('garage opens on a new career', game.hud.menuOpen && S.mode === 'hub' && S.save.money === 0);
    ok('only the first track is open', S.save.unlocked === 1 && !click(MC.TRACKS[1].name));
    ok('at least four tracks, some wet', MC.TRACKS.length >= 4 && MC.TRACKS.some((t) => t.rain) && MC.TRACKS.some((t) => t.kind === 'coast'), MC.TRACKS.length);
    ok('five or more rivals', api.RIVALS.length >= 5);
    ok('first race starts from the menu', click(MC.TRACKS[0].name) && S.mode === 'count' && S.racers.length === api.RIVALS.length + 1);

    /* driving by hand */
    const me = () => S.player;
    input.virtualMove = { x: 0, y: 1 };
    run(1);
    ok('cars wait for the countdown', Math.abs(me().speed) < 0.1);
    run(4);
    ok('accelerates', S.mode === 'race' && me().speed > 20, `${Math.round(me().speed * 3.6)} km/h`);
    /* alone on the road for the handling checks */
    const rivals = S.racers.splice(0, S.racers.length - 1);
    const straight = () => {
      const T = S.track, s = T.samples[5], p = me();
      Object.assign(p, { x: s.x, z: s.z, h: s.h, idx: 5, speed: 28, side: 0, steer: 0, vx: s.tx * 28, vz: s.tz * 28, hp: 100 });
    };
    straight();
    let h = me().h;
    input.virtualMove = { x: 1, y: 1 };
    run(0.4);
    ok('steers right', Math.atan2(Math.sin(me().h - h), Math.cos(me().h - h)) < -0.2);
    straight();
    me().nitro = 0.2;
    input.hold('drift', true);
    input.virtualMove = { x: 1, y: 1 };
    let slid = 0, filled = 0;
    for (let i = 0; i < 8; i++) { run(0.1); slid = Math.max(slid, Math.abs(me().side)); filled = me().nitro; }
    input.hold('drift', false);
    ok('drifting slides the car', slid > 5, slid.toFixed(1));
    ok('drifting fills nitro', filled > 0.25, filled.toFixed(2));
    input.virtualMove = { x: 0, y: 1 };
    straight();
    run(1);
    const plain = me().speed;
    straight();
    me().nitro = 1;
    input.hold('nitro', true);
    run(1);
    input.hold('nitro', false);
    ok('nitro is faster and drains', me().speed > plain + 6 && me().nitro < 0.8, `${plain.toFixed(0)} → ${me().speed.toFixed(0)}`);
    straight();
    input.hold('brake', true);
    run(0.7);
    input.hold('brake', false);
    ok('brakes', me().speed < 10, me().speed.toFixed(1));
    straight();
    input.virtualMove = { x: 1, y: 1 };
    run(1.5);
    const s = S.track.samples[me().idx];
    const off = Math.abs((me().x - s.x) * s.nx + (me().z - s.z) * s.nz);
    ok('walls hold the car', off <= S.track.half, off.toFixed(1));
    ok('crashing damages the car', me().hp < 100, Math.round(me().hp));
    idle();
    input.press('reset');
    run(0.1);
    ok('reset puts the car back on the road', Math.abs(me().speed - 8) < 3);
    const views = [];
    for (let i = 0; i < 3; i++) { input.press('cam'); run(0.05); views.push(S.cam); }
    ok('three camera views', views.join() === '1,2,0');
    S.racers.unshift(...rivals);

    /* each track: sound layout, then a full race */
    const safe = () => {
      const T = S.track;
      for (let i = 0; i < T.N; i += 3) {
        for (let j = i + 20; j < T.N; j += 3) {
          if (T.N - (j - i) < 20) continue;
          if (Math.hypot(T.samples[i].x - T.samples[j].x, T.samples[i].z - T.samples[j].z) < T.half * 2 + 6) return false;
        }
      }
      return T.samples.every((p) => Math.abs(p.k) < 0.05);
    };
    const race = (label) => {
      S.autopilot = true;
      let t = 0;
      const moved = S.racers.map((c) => c.progress);
      while (S.mode !== 'done' && t < 300) { run(5); t += 5; }
      S.autopilot = false;
      ok(`${label}: finishes`, S.mode === 'done' && S.player.finished > 0, S.result && `${S.result.pos}th of 6, ${S.player.finished.toFixed(1)}s, hp ${Math.round(S.player.hp)}`);
      ok(`${label}: every rival races`, S.racers.every((c, i) => c.isPlayer || c.progress - moved[i] > S.track.N * S.track.def.laps * 0.5));
      ok(`${label}: result shown`, game.hud.menuOpen);
    };
    /* first race with the starter car */
    api.startRace(0);
    ok(`${MC.TRACKS[0].name}: layout is clean`, safe(), `${Math.round(S.track.length)} m`);
    race('starter car, ' + MC.TRACKS[0].name);
    ok('prize money is paid', S.save.money > 0, S.save.money);
    ok('progress is saved', game.store.get('save', {}).money === S.save.money);
    click('garage');
    ok('back to the garage', S.mode === 'hub' && game.hud.menuOpen);

    /* spend winnings */
    S.save.money = 200000;
    click('Upgrades');
    ok('buys an engine upgrade', click('Engine') && S.save.cars.kestrel.eng === 1 && S.save.money < 200000);
    click('Back');
    click('Cars');
    ok('buys and selects a new car', click('Wraith RX') && S.save.car === 'wraith' && S.save.money < 160000);
    ok('paint changes', click('Paint') && S.save.cars.wraith.paint !== 3);
    click('Upgrades');
    for (const n of ['Engine', 'Tyres', 'Nitro', 'Armour']) for (let i = 0; i < 3; i++) click(n);
    ok('fully upgraded', Object.values(S.save.cars.wraith).filter((v) => v === 3).length >= 4);
    click('Back');
    S.save.cars.wraith.hp = 60;
    api.openHub();
    ok('repairs the car', click('Repair') && S.save.cars.wraith.hp === 100);

    /* the whole career, in order */
    for (let i = 0; i < MC.TRACKS.length; i++) {
      api.openHub();
      ok(`${MC.TRACKS[i].name}: open in the career`, click(MC.TRACKS[i].name) && S.track.index === i);
      if (i) ok(`${MC.TRACKS[i].name}: layout is clean`, safe(), `${Math.round(S.track.length)} m`);
      if (MC.TRACKS[i].rain) ok(`${MC.TRACKS[i].name}: it rains`, game.environment.rainAmount > 0.9);
      race(MC.TRACKS[i].name);
      ok(`${MC.TRACKS[i].name}: top three`, S.result.pos <= 3, S.result.pos);
    }
    ok('all tracks unlocked', S.save.unlocked === MC.TRACKS.length);

    if (kept) game.store.set('save', kept);
    else game.store.remove('save');
    api.reload();
    return results;
  };
})();
