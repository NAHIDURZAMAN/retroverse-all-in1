/* Sky Rescue: self test. An autopilot that only uses the game's controls (the
   two sticks and the buttons) flies and completes every operation. */
'use strict';

(function () {
  const SR = (window.SR = window.SR || {});
  const E3D = window.E3D;
  const { clamp } = E3D;

  SR.selfTest = function (game, api) {
    const results = [];
    const ok = (name, value, extra) => results.push({ name: extra === undefined ? name : `${name} [${extra}]`, ok: !!value });
    const { S, world } = api, P = S.p, input = game.input;
    const click = (start) => {
      const b = [...game.ui.querySelectorAll('.e3d-menu .e3d-item')].find((n) => n.textContent.startsWith(start) && !n.disabled);
      if (b) b.click();
      return !!b;
    };
    const stop = () => { input.virtualMove = null; S.virtualRight = null; };
    const step = (s) => game.step(s || 0.05);
    const press = (id) => { input.press(id); step(); };

    game.store.remove('save');
    game.newGame();
    ok('briefing opens', game.hud.menuOpen);
    click('Take off');

    /* steer towards a hover point: forward/slide set speed, lift sets height */
    function steer(x, y, z, cruise) {
      const dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz);
      const sn = Math.sin(P.h), cs = Math.cos(P.h);
      const f = dx * sn + dz * cs, r = -dx * cs + dz * sn;
      /* cruise just high enough to clear whatever lies on the way */
      let top = 0;
      for (let i = 0; i <= 24; i++) top = Math.max(top, world.surface(P.x + dx * i / 24, P.z + dz * i / 24).y);
      const alt = d > 40 ? Math.max(Math.min(cruise, top + 45), y) : y;
      const k = d > 40 && P.y < alt - 25 ? 0 : 1; /* climb before going */
      input.virtualMove = { x: 0, y: clamp(f / 90, -1, 1) * k };
      S.virtualRight = { x: clamp(r / 30, -1, 1) * k, y: clamp((alt - P.y) / 6, -1, 1) };
    }
    function until(cond, target, opts) {
      const o = opts || {};
      for (let t = 0; t < (o.limit || 150); t += 0.1) {
        if (cond()) { stop(); return true; }
        if (game.hud.menuOpen) break;
        const p = target();
        steer(p.x, p.y, p.z, o.cruise === undefined ? 270 : o.cruise);
        step(0.1);
      }
      stop();
      return cond();
    }
    /* hover point that puts a hanging load over (x, z) */
    const over = (x, y, z, ox, oz) => {
      const sn = Math.sin(P.h), cs = Math.cos(P.h);
      return { x: x - (ox * cs + oz * sn), y, z: z - (-ox * sn + oz * cs) };
    };
    const land = (pad) => {
      until(() => Math.hypot(P.x - pad.x, P.z - pad.z) < 4 && Math.hypot(P.vx, P.vz) < 3, () => ({ x: pad.x, y: pad.y + 14, z: pad.z }));
      return until(() => P.ground, () => ({ x: pad.x, y: pad.y - 3, z: pad.z }), { cruise: 0 });
    };
    const nearestPad = (x, z) => Object.values(world.pads).reduce((a, b) => (Math.hypot(a.x - x, a.z - z) < Math.hypot(b.x - x, b.z - z) ? a : b));

    /* ---- flying basics ---- */
    step(3);
    ok('parked on the base pad', P.ground);
    S.virtualRight = { x: 0, y: 1 };
    step(3);
    stop();
    ok('helicopter climbs', P.y - world.pads.base.y > 10, (P.y - world.pads.base.y).toFixed(0) + ' m');
    const a = { x: P.x, z: P.z, h: P.h };
    input.virtualMove = { x: 0, y: 1 };
    step(3);
    ok('flies forward and tilts nose down', Math.hypot(P.x - a.x, P.z - a.z) > 14 && P.pitch > 0.05);
    input.virtualMove = { x: 1, y: 0 };
    step(1);
    ok('turns', Math.abs(P.h - a.h) > 0.5);
    stop();
    step(8);
    ok('stabiliser brings it to a hover', Math.hypot(P.vx, P.vz) < 3, Math.hypot(P.vx, P.vz).toFixed(1) + ' m/s');
    for (let i = 0; i < 3; i++) { press('cam'); game.render(0.02); }
    ok('three cameras cycle', S.cam === 0);
    press('winch');
    step(4);
    ok('winch cable pays out', S.winch.len > 5, S.winch.len.toFixed(0) + ' m');
    press('winch');
    step(6);
    ok('winch reels in', S.winch.len < 0.1);

    /* ---- every operation ---- */
    for (let i = 0; i < SR.MISSIONS.length; i++) {
      const def = SR.MISSIONS[i];
      game.hud.closeMenu();
      api.startMission(i);
      click('Take off');
      step(2);
      const notes = [];
      for (const r of S.rings.slice()) until(() => r.done, () => ({ x: r.x, y: r.y - 1.8, z: r.z }), { cruise: 0 });
      for (const c of S.crates.slice()) {
        const off = [-1.65, 0.6];
        until(() => Math.hypot(P.x - over(c.x, 0, c.z, ...off).x, P.z - over(c.x, 0, c.z, ...off).z) < 2 && Math.hypot(P.vx, P.vz) < 2, () => over(c.x, c.y + 16, c.z, ...off));
        press('winch');
        until(() => S.winch.load && S.winch.load.ref === c, () => over(c.x, c.y + 16, c.z, ...off), { limit: 40, cruise: 0 });
        notes.push(S.winch.load ? 'hooked' : 'not hooked');
        const hx = P.x, hz = P.z;
        until(() => P.y > 60, () => ({ x: hx, y: 80, z: hz }), { cruise: 0 });
        until(() => c.done || Math.hypot(P.x - over(api.zoneOf(c).x, 0, api.zoneOf(c).z, ...off).x, P.z - over(api.zoneOf(c).x, 0, api.zoneOf(c).z, ...off).z) < 4, () => { const z = api.zoneOf(c); return over(z.x, z.y + 40, z.z, ...off); }, { cruise: 90 });
        /* lower it gently on to the target */
        until(() => c.done, () => { const z = api.zoneOf(c); const p = over(z.x, 0, z.z, ...off); p.y = Math.max(z.y + 8, P.y - 2); return p; }, { cruise: 0, limit: 90 });
      }
      for (const f of S.fires.slice()) {
        for (let n = 0; n < 4 && f.power > 0; n++) {
          if (S.bucket.fill < 0.9) {
            let sea = null;
            for (let r = 20; r < 900 && !sea; r += 20) for (let k = 0; k < 32 && !sea; k++) {
              const x = f.x + Math.cos(k / 32 * 6.283) * r, z = f.z + Math.sin(k / 32 * 6.283) * r;
              if (world.height(x, z) < -9 && world.surface(x, z).kind === 'water') sea = { x, z };
            }
            until(() => Math.hypot(P.x - sea.x, P.z - sea.z) < 8, () => ({ x: sea.x, y: 40, z: sea.z }));
            until(() => S.bucket.fill >= 0.99, () => ({ x: sea.x, y: 7, z: sea.z }), { cruise: 0, limit: 40 });
          }
          const y = f.y + 26;
          until(() => Math.hypot(S.bucket.pos.x - f.x, S.bucket.pos.z - f.z) < 5 && Math.hypot(P.vx, P.vz) < 4 && P.y > f.y + 18, () => ({ x: f.x, y, z: f.z }));
          press('drop');
          step(5);
        }
        notes.push(f.power ? 'fire left' : 'fire out');
      }
      for (let n = 0; n < S.people.length * 2; n++) {
        const p = S.people.find((q) => q.state === 'waiting');
        if (p && S.aboard.length < api.seats()) {
          const off = [-1.65, 0.6];
          until(() => Math.hypot(P.x - over(p.x, 0, p.z, ...off).x, P.z - over(p.x, 0, p.z, ...off).z) < 2.5 && Math.hypot(P.vx, P.vz) < 3 && Math.abs(P.y - p.y - 16) < 4, () => over(p.x, p.y + 16, p.z, ...off));
          press('winch');
          until(() => p.state === 'aboard', () => over(p.x, p.y + 16, p.z, ...off), { limit: 60, cruise: 0 });
          if (p.state !== 'aboard') notes.push('missed ' + p.name);
        } else if (S.aboard.length) {
          land(nearestPad(P.x, P.z));
          step(1);
        }
      }
      if (S.aboard.length) { land(nearestPad(P.x, P.z)); step(1); }
      if (def.land && !game.hud.menuOpen) land(world.pads[def.land]);
      step(1);
      ok(`op ${i + 1} "${def.name}" completed`, S.save.stars[i] > 0, `${S.save.stars[i] || 0} stars, hull ${Math.round(P.hull)}, fuel ${Math.round(P.fuel)}${S.save.stars[i] ? '' : ' ' + notes.join(',') + ' ' + (game.hud.objectiveText || '')}`);
    }

    /* ---- progress and upgrades ---- */
    game.hud.closeMenu();
    const money = S.save.money;
    api.hangar();
    ok('upgrade can be bought', click('Turbine tune') && S.save.up.engine === 1 && S.save.money < money);
    const saved = game.store.get('save', {});
    ok('progress is saved', saved.up && saved.up.engine === 1 && Object.keys(saved.stars).length === SR.MISSIONS.length);
    game.hud.closeMenu();

    game.store.remove('save');
    game.newGame();
    game.hud.closeMenu();
    return results;
  };
})();
