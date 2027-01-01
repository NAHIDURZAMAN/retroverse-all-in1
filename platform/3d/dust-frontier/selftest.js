/* Dust Frontier: self test. Plays all eight missions and the side jobs through
   the game's own controls. The test teleports between places and cannot be hurt
   in fights; everything else is the real game. */
'use strict';

(function () {
  const DF = window.DF;

  DF.selfTest = function (game, api) {
    const { P, H, S, CACHES, teleport, aimAt } = api;
    const M = DF.Missions, Jobs = DF.Jobs, PL = DF.PLACES, input = game.input;
    const results = [];
    const ok = (name, value, extra) => results.push({ name: extra === undefined ? name : `${name} [${extra}]`, ok: !!value });
    const run = (s) => game.step(s);
    const press = (id) => { input.press(id); run(1 / 60); };
    const click = (start) => {
      const b = [...game.ui.querySelectorAll('.e3d-menu .e3d-item')].find((n) => n.textContent.startsWith(start) && !n.disabled);
      if (b) b.click();
      return !!b;
    };
    const go = (x, z, yaw) => { teleport(x, z, yaw); run(1 / 60); };
    const useAt = (t) => { go(t.x, t.z); press('use'); };
    const dist = (a, x, z) => Math.hypot(a.x - x, a.z - z);
    const stepNo = () => (M.active ? M.active.step : -1);

    /* shoot at something with the real gun; stands a few metres away */
    const shootAt = (t, height, away) => {
      const from = [[0, 1], [1, 0], [-1, 0], [0, -1]];
      for (let k = 0; k < 4; k++) {
        if (away) go(t.x + from[k][0] * away, t.z + from[k][1] * away, Math.atan2(-from[k][0], -from[k][1]));
        run(0.95);
        const w = P.current && P.weapons[P.current];
        if (w && w.mag === 0) { press('reload'); run(3); }
        const y = () => (t.model ? t.model.group.position.y : DF.ground(t.x, t.z)) + height;
        for (let i = 0; i < 3; i++) { aimAt(t.x, t.mesh ? t.y : y(), t.z); run(1 / 60); }
        aimAt(t.x, t.mesh ? t.y : y(), t.z);
        const before = t.hp;
        press('fire');
        if (t.mesh ? t.broken : t.hp < before) return true;
        if (!away) return false;
      }
      return false;
    };
    const fight = (tag) => {
      for (let n = 0; n < 40 && S.foes.some((f) => f.tag === tag && f.hp > 0); n++) {
        const f = S.foes.find((q) => q.tag === tag && q.hp > 0);
        shootAt(f, 1.2, 7);
      }
      run(0.2);
    };

    game.store.remove('save');
    game.newGame();
    S.god = true;
    const world = api.world();

    /* ---- the world ---- */
    ok('places can be stood on', Object.values(PL).every((p) => !world.col.pushOut({ x: p.x, z: p.z }, 0.3, DF.ground(p.x, p.z) + 0.2)));
    ok('mission people stand clear of walls', Object.values(M.PEOPLE).every((p) => !world.col.pushOut({ x: p.x, z: p.z }, 0.25, DF.ground(p.x, p.z) + 0.2)));
    ok('river is lower than the town', DF.terrain(DF.riverX(100), 100) < -1.5);
    ok('mesas rise above the valley', DF.terrain(325, 90) > 40);

    /* ---- on foot ---- */
    go(-50, 0, -Math.PI / 2);
    input.virtualMove = { x: 0, y: 1 };
    run(1);
    const walked = -50 - P.x;
    ok('walking moves the rider', walked > 2.5, walked.toFixed(1) + ' m');
    go(-40, 0, -Math.PI / 2);
    if (game.touch) press('run'); else input.hold('run', true);
    run(1);
    ok('running is faster', -40 - P.x > walked + 2, (-40 - P.x).toFixed(1) + ' m');
    input.hold('run', false);
    input.virtualMove = null;
    run(0.2);
    press('jump');
    run(0.2);
    ok('jumping leaves the ground', P.jy > 0.3);
    run(1);
    press('crouch');
    ok('crouching', P.crouch);
    press('crouch');
    press('cam');
    ok('first-person view', P.camMode === 'first' && dist(game.camera.position, P.x, P.z) < 0.5);
    press('cam');
    ok('third-person view', P.camMode === 'third' && dist(game.camera.position, P.x, P.z) > 2);

    /* ---- horse ---- */
    go(-130, 0, -Math.PI / 2);
    H.x = -250;
    H.z = 0;
    press('horse');
    run(8);
    ok('horse comes when whistled', dist(H, P.x, P.z) < 5, dist(H, P.x, P.z).toFixed(1) + ' m');

    /* ---- the eight missions ---- */
    const begin = (n) => {
      const g = M.PEOPLE[M.list[n].giver];
      if (P.mounted) { H.speed = 0; press('use'); }
      useAt(g);
      const accepted = click('Accept');
      run(0.2);
      ok(`mission ${n + 1} "${M.list[n].name}" starts`, accepted && M.active && M.progress === n);
    };
    const finish = (n) => ok(`mission ${n + 1} "${M.list[n].name}" completed`, M.progress === n + 1 && !M.active, `step ${stepNo()}`);

    /* 1 */
    begin(0);
    go(-200, 124, 0);
    H.x = -200;
    H.z = 126;
    run(0.1);
    press('use');
    run(0.1);
    ok('mounting the horse', P.mounted && stepNo() === 1);
    go(-180, 70, Math.PI / 2);
    const x0 = P.x;
    input.virtualMove = { x: 0, y: 1 };
    run(2);
    ok('riding covers ground', P.x - x0 > 8, (P.x - x0).toFixed(1) + ' m');
    const yaw0 = H.h;
    input.virtualMove = { x: 1, y: 0.5 };
    run(0.5);
    ok('the horse steers', Math.abs(Math.atan2(Math.sin(H.h - yaw0), Math.cos(H.h - yaw0))) > 0.4);
    input.virtualMove = null;
    run(3);
    useAt(PL.store);
    useAt(M.PEOPLE.odalys);
    finish(0);

    /* 2 */
    begin(1);
    H.x = P.x;
    H.z = P.z + 2;
    press('use');
    for (let n = 0; n < 220 && M.progress === 1; n++) {
      const c = S.cows.find((q) => !q.in);
      if (!c) { run(1); continue; }
      const gz = (world.CORRAL.z0 + world.CORRAL.z1) / 2;
      const goal = c.x < -188 && Math.abs(c.z - gz) < 4 ? { x: -212, z: gz } : { x: -192, z: gz };
      const dx = c.x - goal.x, dz = c.z - goal.z, l = Math.hypot(dx, dz) || 1;
      teleport(c.x + (dx / l) * 7, c.z + (dz / l) * 7, Math.atan2(-dx, -dz));
      run(0.35);
    }
    finish(1);

    /* 3 */
    begin(2);
    ok('the revolver is yours', P.current === 'revolver' && P.weapons.revolver);
    if (P.mounted) { H.speed = 0; press('use'); }
    for (const b of S.bottles.slice()) {
      go(b.x, 114, Math.PI);
      for (let i = 0; i < 4 && !b.broken; i++) shootAt(b, 0);
    }
    run(0.2);
    finish(2);
    const w = P.weapons.revolver;
    w.mag = 1;
    press('reload');
    run(2.5);
    ok('reloading fills the cylinder', w.mag === 6, w.mag);

    /* 4 */
    begin(3);
    ok('the rifle is yours', P.current === 'rifle');
    go(PL.hunting.x, PL.hunting.z);
    run(0.2);
    for (let n = 0; n < 8 && P.pelts < 3; n++) {
      let d = S.deer.find((q) => q.hp > 0);
      if (!d) d = api.spawnDeer(PL.hunting.x, PL.hunting.z);
      d.x = PL.hunting.x;
      d.z = PL.hunting.z + 20;
      d.speed = 0;
      d.scared = 0;
      d.think = 30;
      go(d.x, d.z - 20, 0);
      P.crouch = true;
      run(0.1);
      shootAt(d, 0.9);
      if (d.hp <= 0) { useAt(d); }
      P.crouch = false;
    }
    ok('hunting and skinning', P.pelts >= 3, P.pelts + ' pelts');
    useAt(PL.store);
    finish(3);

    /* 5 */
    begin(4);
    ok('night falls for the raid', game.environment.night > 0.6);
    go(-226, 130);
    run(0.3);
    const raider = S.foes[0], rd = raider ? dist(raider, P.x, P.z) : 0;
    run(2);
    ok('riders close in', raider && dist(raider, P.x, P.z) < rd - 2);
    fight('raid1');
    fight('raid2');
    useAt(M.PEOPLE.odalys);
    finish(4);

    /* 6 */
    begin(5);
    go(PL.redtooth.x - 40, PL.redtooth.z + 30);
    run(0.3);
    fight('camp');
    useAt({ x: 250, z: -173 });
    useAt(M.PEOPLE.boone);
    finish(5);

    /* 7 */
    begin(6);
    useAt(PL.gunsmith);
    go(14, -262);
    run(0.3);
    fight('dam');
    const dx = DF.riverX(DF.DAM_Z);
    useAt({ x: dx - 18, z: DF.DAM_Z + 5 });
    useAt({ x: dx + 18, z: DF.DAM_Z + 5 });
    ok('the fuse is burning', stepNo() === 5 && M.active.clock > 5);
    go(8, -230);
    run(0.3);
    finish(6);
    ok('the dam is blown', world.damBlown);

    /* 8 */
    begin(7);
    useAt({ x: -52, z: 0 });
    run(0.2);
    const mott = S.foes.find((f) => f.tag === 'mott');
    ok('the duel begins', mott && P.duel && P.duel.wait > 0);
    press('fire');
    ok('firing early is refused', mott.hp > 0);
    for (let i = 0; i < 100 && P.duel && P.duel.wait > 0; i++) run(0.1);
    shootAt(mott, 1.2);
    ok('Mott is beaten to the draw', mott.hp <= 0);
    run(0.2);
    fight('last');
    useAt({ x: -14, z: -9 });
    ok('the ending is shown', game.hud.menuOpen);
    game.hud.closeMenu();
    finish(7);
    ok('all eight missions done', M.progress === M.list.length);

    /* ---- side jobs and town ---- */
    run(0.2);
    useAt(Jobs.board);
    ok('job board opens', click('Delivery'));
    run(0.1);
    let money = P.money;
    go(Jobs.active.x, Jobs.active.z);
    run(0.2);
    ok('delivery pays', !Jobs.active && P.money > money);
    useAt(Jobs.board);
    click('Bounty');
    run(0.1);
    money = P.money;
    const bx = Jobs.active.x, bz = Jobs.active.z;
    go(bx, bz + 20);
    fight('bounty');
    ok('bounty pays', !Jobs.active && P.money > money + 80);
    P.money = 500;
    useAt(PL.store);
    const t0 = P.tonics;
    click('Health tonic');
    ok('store sells goods', P.tonics === t0 + 1);
    click('Hat: Black');
    ok('clothes can be changed', P.hat === 1);
    game.hud.closeMenu();
    useAt(PL.gunsmith);
    ok('gunsmith fits upgrades', click('Speed loader') && P.upgrades.loader);
    useAt(PL.stable);
    ok('stable changes the horse', click('Black') && P.coat === 1);
    useAt({ x: PL.camp.x, z: 123 });
    ok('sleeping at camp', click('Sleep until morning') && Math.abs(game.environment.time - 7) < 0.1);
    money = P.money;
    useAt({ x: CACHES[0][0], z: CACHES[0][1] });
    ok('hidden cache found', P.caches.length === 1 && P.money === money + 75);
    go(150, 100);
    api.ambush();
    ok('road ambush appears', S.foes.filter((f) => f.tag === 'ambush').length === 2);
    fight('ambush');
    const a = game.environment.time;
    run(5);
    ok('time passes', game.environment.time > a);
    for (const weather of ['rain', 'fog']) { game.environment.setWeather(weather); run(5); }
    ok('weather changes', game.environment.fogAmount > 0.9);
    game.environment.setWeather('clear');

    /* ---- saving ---- */
    api.save();
    const saved = game.store.get('save', {});
    P.money = 0;
    M.progress = 0;
    game.started = false;
    game.start();
    ok('progress is saved and loaded', M.progress === 8 && P.money === saved.money && P.coat === 1 && world.damBlown, `$${P.money}`);

    /* failing: being knocked out ends the mission */
    game.newGame();
    useAt(M.PEOPLE.odalys);
    click('Accept');
    api.DG.hurt(999, 'test');
    ok('knock-out returns you to camp', !M.active && P.health === 100 && dist(P, PL.camp.x, PL.camp.z) < 1);

    input.virtualMove = null;
    game.store.remove('save');
    game.newGame();
    return results;
  };
})();
