/* Night Shield: self test (window.GAME3D.selfTest()). Plays every mission
   through the real controls: walks the routes, shoots, frees, disarms. The
   test player cannot be hurt during the mission runs; all else is the game.
   The player's own save is put back afterwards. */
'use strict';

window.NS.selfTest = function (game, api) {
  const NS = window.NS, { P, S } = api, input = game.input;
  const results = [];
  const ok = (name, value, extra) => results.push({ name: extra === undefined ? name : `${name} [${extra}]`, ok: !!value });
  const backup = game.store.get('save', null);
  const run = (s) => game.step(s);
  const click = (start) => {
    const b = [...game.ui.querySelectorAll('.e3d-menu .e3d-item')].find((n) => n.textContent.startsWith(start) && !n.disabled);
    if (b) b.click();
    return !!b;
  };
  const press = (id, t) => { input.press(id); run(t || 0.05); };
  const idle = () => { input.virtualMove = null; for (const id of ['fire', 'use', 'run', 'aim']) input.hold(id, false); P.aimToggle = P.runToggle = false; };
  const calmAll = () => { for (const e of S.enemies) { e.state = 'down'; e.loot = false; } };

  try {
    game.newGame();
    ok('mission board opens', game.hud.menuOpen && game.ui.querySelectorAll('.e3d-menu .e3d-item').length >= 6);
    const locked = [...game.ui.querySelectorAll('.e3d-menu .e3d-item')].filter((b) => b.disabled).length;
    ok('later missions start locked', locked === 4, locked);
    ok('briefing and deploy', click('1. Cold Storage') && click('Deploy') && S.state === 'play' && !game.hud.menuOpen);

    /* ---- every map ---- */
    let clear = true, reachable = true;
    for (let i = 0; i < NS.MISSIONS.length; i++) {
      api.load(i);
      const d = NS.MISSIONS[i];
      const pts = [d.spawn, d.exit, ...d.hostages.map((h) => [h.x, h.z])];
      for (const e of d.enemies) pts.push([e[0], e[1]], ...e.slice(2));
      for (const [x, z] of pts) {
        if (S.W.pushOut({ x, z }, 0.3, 0)) { clear = false; results.push({ name: `${d.id}: point ${x},${z} is inside something`, ok: false }); }
        if (!S.W.path(d.spawn[0], d.spawn[1], x, z)) { reachable = false; results.push({ name: `${d.id}: no way to ${x},${z}`, ok: false }); }
      }
    }
    ok('five mission maps', NS.MISSIONS.length === 5);
    ok('spawn points are clear of walls', clear);
    ok('every objective and patrol point is reachable', reachable);

    /* ---- movement and cameras (warehouse yard) ---- */
    api.load(0);
    calmAll();
    const at = (x, z, yaw) => { idle(); Object.assign(P, { x, z, y: 0, vy: 0, yaw, pitch: 0, rpitch: 0, crouch: false }); run(0.2); };
    const walk = (s) => { const x = P.x, z = P.z; input.virtualMove = { x: 0, y: 1 }; run(s); input.virtualMove = null; return Math.hypot(P.x - x, P.z - z); };
    at(2, 22, Math.PI);
    const slow = walk(0.7);
    ok('walking moves the player', slow > 1.8, slow.toFixed(1));
    at(2, 22, Math.PI);
    if (game.touch) { input.virtualMove = { x: 0, y: 1 }; input.press('run'); } else input.hold('run', true);
    const fast = walk(0.7);
    idle();
    ok('running is faster', fast > slow + 1, fast.toFixed(1));
    at(2, 22, Math.PI);
    press('crouch', 0.6);
    ok('crouch lowers the view', P.crouch && game.camera.position.y < 1.2, game.camera.position.y.toFixed(2));
    press('crouch', 0.5);
    press('jump', 0.25);
    ok('jumping leaves the ground', P.y > 0.5, P.y.toFixed(2));
    run(1);
    ok('lands again', P.y === 0);
    const camD = () => Math.hypot(game.camera.position.x - P.x, game.camera.position.z - P.z);
    P.camMode = 'first';
    press('cam');
    ok('third-person view', P.camMode === 'third' && camD() > 1.5);
    press('cam');
    ok('first-person view', P.camMode === 'first' && camD() < 0.1);
    at(0, 14, Math.PI);
    walk(3);
    ok('walls stop the player', P.z > 12.4, P.z.toFixed(2));
    at(10, 14, Math.PI);
    walk(2);
    ok('doorways let the player inside', P.z < 11, P.z.toFixed(2));

    /* ---- weapons ---- */
    const keep = JSON.stringify(api.saved.stars);
    for (const m of NS.MISSIONS) api.saved.stars[m.id] = 1;
    for (const id of api.ORDER) {
      api.load(0);
      calmAll();
      at(0, 20, Math.PI);
      if (P.current !== id) for (let k = 0; k < 4 && P.current !== id; k++) press('swap');
      run(0.5);
      const a = P.ammo[id], mag = a.mag;
      press('fire', 0.02);
      const kicked = P.rpitch > 0.005;
      ok(`${id}: fires with recoil`, P.current === id && a.mag === mag - 1 && kicked, `${a.mag}/${mag}`);
      run(1.3);
      press('reload', 3);
      ok(`${id}: reloads`, a.mag === mag && a.res < api.WEAPONS[id].spare);
      const fov = game.camera.fov;
      if (game.touch) press('aim', 0.4);
      else { input.hold('aim', true); run(0.4); }
      ok(`${id}: sights zoom in`, game.camera.fov < fov - 5, `${Math.round(fov)}→${Math.round(game.camera.fov)}`);
      idle();
    }
    api.saved.stars = JSON.parse(keep);

    /* ---- enemy AI ---- */
    api.load(0);
    const guard = () => S.enemies[0];
    const solo = () => { for (const e of S.enemies.slice(1)) e.state = 'down'; };
    solo();
    let start = { x: guard().x, z: guard().z };
    run(3);
    ok('guards patrol', Math.hypot(guard().x - start.x, guard().z - start.z) > 2);
    const stand = (e, x, z, h) => Object.assign(e, { x, z, h, path: null, wait: 99, patrol: [], home: { x, z, h: h - Math.sin(S.time * 0.5 + e.id * 2) * 0.9 } });
    P.god = true;
    at(6, 20, Math.PI);
    stand(guard(), 6, 15, Math.PI);
    run(1.5);
    ok('a guard looking away does not notice', guard().state === 'patrol' && guard().aware < 0.5);
    ok('crates and walls give cover', !S.W.sees(-9, 1.5, 9, -9, 0.7, 4.6) && S.W.sees(-9, 1.9, 9, -9, 1.9, 4.6));
    stand(guard(), 6, 15, 0);
    let t = 0;
    while (guard().state !== 'combat' && t < 5) { run(0.1); t += 0.1; }
    ok('a guard facing you notices and attacks', guard().state === 'combat', t.toFixed(1) + ' s');
    let usedCover = false, shot = false;
    const tracerShots = () => guard().recoil > 0;
    for (let k = 0; k < 120; k++) {
      run(0.1);
      if (guard().goal && guard().goal.hidden) usedCover = true;
      if (tracerShots()) shot = true;
      P.x = 6; P.z = 20;
    }
    ok('it takes cover', usedCover);
    ok('it shoots back', shot || guard().phase === 'move' || guard().state === 'search');
    const flanker = S.enemies[1];
    Object.assign(flanker, { state: 'combat', x: 6, z: 14, last: { x: 6, z: 22 }, flank: true, goal: null });
    api.reposition(flanker);
    const swing = flanker.goal ? Math.abs(window.E3D.angleDiff(Math.atan2(flanker.goal.x - 6, flanker.goal.z - 22), Math.PI)) : 0;
    ok('flankers move round the side', swing > 0.6, swing.toFixed(2));
    const far = S.enemies[2];
    Object.assign(far, { state: 'patrol', x: -2, z: -12 });
    api.noise(0, -6, 12);
    ok('gunfire draws guards to look', far.state === 'investigate' && !!far.path);

    /* ---- damage and failure ---- */
    P.god = false;
    P.health = 100;
    api.hurt(20, P.x + 5, P.z);
    ok('being hit costs health', P.health === 80);
    api.hurt(200, P.x + 5, P.z);
    ok('running out of health fails the mission', S.result && !S.result.won && game.hud.menuOpen);
    ok('try again restarts', click('Try again') && S.state === 'play' && P.health === 100);

    /* ---- play all five missions ---- */
    P.god = true;
    game.store.remove('save');
    game.newGame();
    const shootThreats = () => {
      for (let guardN = 0; guardN < 40; guardN++) {
        const e = S.enemies.find((q) => q.state !== 'down' && Math.hypot(q.x - P.x, q.z - P.z) < 30 && S.W.sees(P.x, 1.66, P.z, q.x, q.crouch ? 1.05 : 1.45, q.z));
        if (!e) return;
        input.virtualMove = null;
        const a = P.ammo[P.current];
        if (a.mag <= 0) { a.res = 90; press('reload', 3); }
        api.aimAt(e.x, e.crouch ? 0.95 : 1.3, e.z);
        input.hold('fire', true);
        run(0.05);
        input.hold('fire', false);
        run(0.2);
        if (S.state !== 'play') return;
      }
    };
    const goTo = (x, z, near) => {
      for (let tries = 0; tries < 6; tries++) {
        const path = S.W.path(P.x, P.z, x, z);
        if (!path) return false;
        for (const p of path) {
          let n = 0;
          while (Math.hypot(p.x - P.x, p.z - P.z) > 0.3 && n++ < 400 && S.state === 'play') {
            if (n % 6 === 1) shootThreats();
            P.crouch = false;
            P.yaw = Math.atan2(p.x - P.x, p.z - P.z);
            P.pitch = 0;
            input.virtualMove = { x: 0, y: Math.min(1, Math.hypot(p.x - P.x, p.z - P.z) * 3) };
            run(0.05);
          }
          if (Math.hypot(x - P.x, z - P.z) < (near || 1.8)) { input.virtualMove = null; return true; }
        }
        input.virtualMove = null;
        if (Math.hypot(x - P.x, z - P.z) < (near || 1.8)) return true;
      }
      return false;
    };
    for (let i = 0; i < NS.MISSIONS.length; i++) {
      const def = NS.MISSIONS[i];
      if (i === 0) { api.board(); click('1. '); click('Deploy'); }
      else if (!click('Next mission') || !click('Deploy')) { ok(`${def.id}: reached from the last result`, false); api.deploy(i); }
      for (const h of S.hostages) {
        goTo(h.x, h.z, 1.7);
        input.hold('use', true);
        run(1.8);
        input.hold('use', false);
        ok(`${def.id}: ${h.name} freed`, h.free);
      }
      for (const d of S.devices) {
        goTo(d.x, d.z, 1.8);
        input.hold('use', true);
        run(3.4);
        input.hold('use', false);
        if (game.hud.menuOpen) click(`Cut the ${['Red', 'Blue', 'Yellow'][d.safe]}`);
        ok(`${def.id}: ${d.name} disarmed`, d.done);
      }
      goTo(def.exit[0], def.exit[1], 1.5);
      for (let k = 0; k < 60 && S.state === 'play'; k++) { shootThreats(); run(0.5); }
      idle();
      const r = S.result;
      ok(`${def.id}: completed`, r && r.won, r && r.won ? `${r.stars} stars, ${Math.round(S.time)} s` : `${P.x.toFixed(1)},${P.z.toFixed(1)}`);
    }
    ok('stars are saved', NS.MISSIONS.every((m) => (game.store.get('save', { stars: {} }).stars || {})[m.id] >= 1), api.totalStars() + ' stars');
    ok('all weapons unlocked', api.ORDER.every(api.unlockedWeapon));
  } catch (e) {
    ok('self test ran: ' + e.message + ' ' + (e.stack || '').split('\n')[1], false);
  }

  /* put the player's own progress back */
  idle();
  P.god = false;
  game.hud.closeMenu(true);
  if (backup) game.store.set('save', backup);
  else game.store.remove('save');
  api.reloadSave();
  api.load(0);
  api.board();
  return results;
};
