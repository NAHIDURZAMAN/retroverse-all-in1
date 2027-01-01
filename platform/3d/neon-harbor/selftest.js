/* Neon Harbor: self test. Drives the real game through its own controls
   (window.GAME3D.selfTest()). The test player cannot be hurt during missions
   and is teleported between places; everything else is the real game. */
'use strict';

(function () {
  const NH = window.NH;
  const S = NH.state;

  NH.selfTest = function (game) {
    const results = [];
    const ok = (name, value, extra) => results.push({ name: extra === undefined ? name : `${name} [${extra}]`, ok: !!value });
    const C = NH.Core, P = S.player, input = game.input, Story = NH.Story;

    game.store.remove('save');
    game.newGame();
    const world = S.world, PL = world.PLACES;
    const run = (s) => game.step(s);
    const idle = () => { input.virtualMove = null; input.hold('fire', false); input.hold('run', false); input.hold('brake', false); };
    const click = (start) => {
      const b = [...game.ui.querySelectorAll('.e3d-menu .e3d-item')].find((n) => n.textContent.startsWith(start) && !n.disabled);
      if (b) b.click();
      return !!b;
    };
    const clearStreet = () => {
      for (let i = S.vehicles.length - 1; i >= 0; i--) if (S.vehicles[i] !== P.vehicle) NH.removeVehicle(S.vehicles[i]);
      NH.clearPeople();
      P.manage = 1e9;
    };
    const calm = () => { idle(); game.hud.closeMenu(); C.leaveVehicle(true); C.clearWanted(); P.health = P.maxHealth; };

    /* ---- the world ---- */
    const seen = new Set([0]), queue = [0];
    while (queue.length) for (const n of world.graph[queue.pop()].links) if (!seen.has(n)) { seen.add(n); queue.push(n); }
    ok('road network is connected', seen.size === world.graph.length, `${seen.size}/${world.graph.length}`);
    ok('city has buildings', world.footprints > 120, world.footprints);
    ok('tokens are not inside walls', Story.tokens().every((t) => !world.col.pushOut({ x: t.x, z: t.z }, 0.3, 0.3)));
    ok('places are reachable on foot', Object.values(PL).every((p) => !world.col.pushOut({ x: p.x, z: p.z }, 0.3, 0.3)));
    const before = { cars: S.vehicles.filter((v) => v.traffic).map((v) => [v, v.x, v.z]), peds: S.peds.map((p) => [p, p.x, p.z]) };
    run(8);
    ok('traffic drives', before.cars.filter(([v, x, z]) => Math.hypot(v.x - x, v.z - z) > 8).length > before.cars.length * 0.5, before.cars.length + ' cars');
    ok('pedestrians walk', before.peds.filter(([p, x, z]) => Math.hypot(p.x - x, p.z - z) > 2).length > before.peds.length * 0.4, before.peds.length + ' people');
    clearStreet();
    P.god = true;
    P.weather = 1e9;

    /* ---- on foot ---- */
    const walk = (seconds) => {
      C.teleport(153, 100, Math.PI);
      input.virtualMove = { x: 0, y: 1 };
      run(seconds);
      input.virtualMove = null;
      return 100 - P.z;
    };
    const jog = walk(1);
    ok('walking moves the player', jog > 2.5, jog.toFixed(1) + ' m');
    input.hold('run', true); /* a toggle on touch screens, held on a keyboard */
    const fast = walk(1);
    input.hold('run', false);
    P.sprint = false;
    ok('sprinting is faster', fast > jog + 1.5, fast.toFixed(1) + ' m');
    input.press('jump');
    run(0.25);
    ok('jumping leaves the ground', P.y > 0.4, P.y.toFixed(2));
    run(1);
    ok('lands again', P.y === 0);
    input.press('crouch');
    run(0.5);
    ok('crouch toggles on', P.crouch);
    input.press('crouch');
    run(0.1);
    ok('crouch toggles off', !P.crouch);
    input.press('cam');
    run(0.1);
    ok('first-person view', P.camMode === 'first' && game.camera.position.distanceTo(new window.THREE.Vector3(P.x, 1.62, P.z)) < 0.5);
    input.press('cam');
    run(0.1);
    ok('third-person view', P.camMode === 'third' && game.camera.position.distanceTo(new window.THREE.Vector3(P.x, 1.7, P.z)) > 2);
    C.teleport(-194, -424, Math.PI);
    input.virtualMove = { x: 0, y: 1 };
    run(3);
    input.virtualMove = null;
    ok('walls stop the player', P.z > -430, P.z.toFixed(2));

    /* ---- every kind of vehicle ---- */
    for (const type of ['sedan', 'sports', 'suv', 'bike']) {
      clearStreet();
      const v = NH.createVehicle(type, -330, -256, Math.PI / 2);
      C.teleport(-330, -256 + v.r + 0.8);
      input.press('use');
      run(0.1);
      ok(`${type}: get in`, P.vehicle === v);
      input.virtualMove = { x: 0, y: 1 };
      run(2);
      ok(`${type}: accelerates`, v.x > -320 && v.speed > 9, `${(v.speed * 3.6) | 0} km/h`);
      const h = v.h;
      input.virtualMove = { x: 1, y: 0.3 };
      run(0.4);
      ok(`${type}: steers right`, NH.state && Math.atan2(Math.sin(v.h - h), Math.cos(v.h - h)) < -0.15);
      input.virtualMove = { x: 0, y: 0 };
      input.hold('brake', true);
      run(4);
      input.hold('brake', false);
      ok(`${type}: brakes`, Math.abs(v.speed) < 1.5);
      idle();
      input.press('use');
      run(0.2);
      ok(`${type}: get out`, !P.vehicle && !v.driver);
    }
    clearStreet();
    const car = NH.createVehicle('sedan', -200, -405, Math.PI);
    C.teleport(-200 + 2, -405);
    C.enterVehicle(car);
    input.virtualMove = { x: 0, y: 1 };
    run(3);
    input.virtualMove = null;
    ok('crashing damages the car', car.health < 95, Math.round(car.health));
    C.teleport(PL.garage.x, PL.garage.z + 1, Math.PI / 2);
    P.money = 100000;
    run(0.2);
    input.press('use');
    run(0.1);
    ok('garage menu opens', game.hud.menuOpen);
    ok('garage repairs', click('Repair') && car.health === 100);
    const paint = car.model.getColor();
    ok('garage resprays', click('Respray') && car.model.getColor() !== paint);
    ok('garage stores the car', click('Store this vehicle') && P.garage.length === 1 && !P.vehicle);
    run(0.1);
    input.press('use');
    run(0.1);
    ok('garage returns the car', click('Take out') && P.garage.length === 0 && S.vehicles.some((v) => v.owned && v.type === 'sedan'));
    game.hud.closeMenu();

    /* ---- shops and weapons ---- */
    calm();
    P.xp = 900;
    C.teleport(PL.guns.x, PL.guns.z);
    run(0.1);
    input.press('use');
    run(0.1);
    for (const id of C.ORDER) click(C.WEAPONS[id].name);
    ok('buys all four weapon types', C.ORDER.every((id) => P.weapons[id]));
    ok('buys a weapon upgrade', click('↳ Extended magazine') && C.ORDER.some((id) => P.weapons[id].mods.mag));
    game.hud.closeMenu();
    clearStreet();
    C.teleport(153, 60, Math.PI);
    for (const id of C.ORDER) {
      C.select(id);
      P.weapons[id].mag = C.magSize(id);
      P.weapons[id].reserve = 60;
      run(0.4);
      input.press('fire');
      run(0.05);
      ok(`${id}: fires and recoils`, P.weapons[id].mag === C.magSize(id) - 1 && P.rpitch > 0);
      input.press('reload');
      run(3);
      ok(`${id}: reloads`, P.weapons[id].mag === C.magSize(id));
    }
    for (const id of C.ORDER) {
      clearStreet();
      C.select(id);
      C.teleport(153, 60, Math.PI);
      P.yaw = Math.PI;
      P.pitch = -0.05;
      P.combat = 0;
      run(1.5);
      const foe = NH.spawnAgent('crew', 153, 52, { guard: true, accuracy: 0 });
      for (let i = 0; i < 40 && foe.state !== 'down'; i++) {
        C.aimAt(foe.x, 1.2, foe.z);
        input.press('fire');
        run(0.3);
      }
      ok(`${id}: takes down a target`, foe.state === 'down');
    }

    /* ---- police ---- */
    calm();
    clearStreet();
    C.teleport(-90, 30);
    C.crime(3, 'test');
    ok('crime gives a wanted level', S.wanted >= 3, S.wanted);
    /* standing still can end in an arrest, so count while the chase is on */
    let closest = 999, most = 0;
    for (let i = 0; i < 25; i++) {
      run(1);
      const cops = S.vehicles.filter((v) => v.cop);
      most = Math.max(most, cops.length);
      for (const v of cops) closest = Math.min(closest, NH.dist2(v, P));
    }
    ok('police respond', most >= 2, most + ' cars');
    ok('police close in', closest < 45, closest | 0);
    const hide = [PL.barn, PL.lighthouse, { x: -430, z: 100 }, { x: 455, z: -440 }, { x: -440, z: 345 }];
    const gap = (p) => Math.min(999, ...S.vehicles.filter((v) => v.cop).map((v) => NH.dist2(v, p)));
    if (!S.wanted) { P.down = null; C.setWanted(3); run(1); }
    for (let i = 0; i < 80 && S.wanted; i++) {
      if (i === 0 || gap(P) < 80) { const h = hide.reduce((a, b) => (gap(b) > gap(a) ? b : a)); C.teleport(h.x, h.z); }
      run(2);
    }
    ok('hiding loses the police', S.wanted === 0);
    clearStreet();
    P.money = 1000;
    P.god = false;
    C.teleport(153, 0);
    C.hurt(500, 'test');
    run(3.2);
    ok('knocked out wakes at hospital with a fee', NH.dist2(P, PL.hospital) < 8 && P.money < 1000 && P.health === P.maxHealth);
    P.money = 1000;
    clearStreet();
    C.teleport(153, 0);
    C.setWanted(1);
    NH.spawnAgent('police', 153, 1.6, { alerted: true });
    for (let i = 0; i < 20 && !P.down; i++) run(0.2);
    run(3.2);
    ok('officers can arrest you', NH.dist2(P, PL.hospital) < 8 && S.wanted === 0 && P.money < 1000);
    P.god = true;

    /* ---- shops, look, economy ---- */
    calm();
    P.money = 100000;
    C.teleport(PL.mall.x, PL.mall.z);
    run(0.1);
    input.press('use');
    run(0.1);
    const shirt = P.outfit.shirt;
    ok('clothing shop changes outfit', click('Jacket') && P.outfit.shirt !== shirt);
    game.hud.closeMenu();
    C.teleport(PL.diner.x, PL.diner.z);
    P.health = 30;
    run(0.1);
    input.press('use');
    run(0.1);
    ok('food restores health', click('Big breakfast') && P.health > 80);
    game.hud.closeMenu();
    NH.createVehicle('suv', PL.petrol.x, PL.petrol.z + 4, 0, { props: { fuel: 20 } });
    C.teleport(PL.petrol.x, PL.petrol.z);
    run(0.1);
    input.press('use');
    run(0.1);
    ok('petrol station refuels', click('Fill up'));
    game.hud.closeMenu();

    /* ---- every story mission, started from its giver ---- */
    const play = (limit) => {
      for (let i = 0; i < limit && Story.active; i++) {
        game.hud.closeMenu();
        idle();
        const step = Story.active.steps[Story.active.i];
        if (step.bot) step.bot();
        run(0.25);
        P.health = P.maxHealth;
      }
      idle();
    };
    Story.progress = 0;
    P.xp = 900;
    for (let n = 0; n < Story.total; n++) {
      calm();
      clearStreet();
      P.manage = 0;
      const m = Story.MISSIONS[n], place = PL[m.giver];
      run(1);
      C.teleport(place.x, place.z);
      run(0.1);
      input.press('use');
      run(0.1);
      const opened = click('Story: ' + m.title) && click("I'm in");
      const started = !!Story.active;
      const money = P.money;
      play(900);
      const stuck = Story.active ? ` stuck at "${Story.active.steps[Story.active.i].text}"` : '';
      ok(`mission ${n + 1} "${m.title}" playable to the end`, opened && started && Story.progress === n + 1 && P.money > money, stuck || game.hud.messageText);
      if (Story.active) Story.fail('test');
    }

    /* ---- side jobs, twice to show they repeat ---- */
    for (const [place, label] of [['taxi', 'Take a fare'], ['courier', 'Take a parcel run']]) {
      let done = 0;
      for (let k = 0; k < 2; k++) {
        calm();
        clearStreet();
        C.teleport(PL[place].x, PL[place].z);
        run(0.1);
        input.press('use');
        run(0.1);
        const jobs = P.jobs;
        if (click(label)) play(200);
        if (P.jobs === jobs + 1) done++;
        if (Story.active) Story.fail('test');
      }
      ok(`side job "${label}" repeats`, done === 2, done);
    }

    /* ---- events, collectibles, weather, saving ---- */
    for (const kind of ['cash', 'snatcher']) {
      calm();
      C.teleport(153, 60);
      Story.startEvent(kind);
      const money = P.money;
      for (let i = 0; i < 20 && Story.event; i++) { const q = Story.event.pos(); C.teleport(q.x + 0.3, q.z); run(0.2); }
      ok(`street event "${kind}" pays out`, P.money > money);
    }
    const token = Story.tokens().find((t) => t.mesh.visible);
    C.teleport(token.x, token.z);
    run(0.1);
    ok('hidden token can be collected', P.tokens.includes(token.id));
    calm();
    game.environment.time = 23;
    game.environment.setWeather('rain');
    run(5);
    ok('night and rain work', game.environment.night > 0.9 && game.environment.rainAmount > 0.9);
    C.save();
    const saved = game.store.get('save', {});
    ok('progress is saved', saved.mission === Story.total && saved.money === Math.round(P.money) && saved.tokens.length === P.tokens.length);
    game.started = false;
    game.start();
    ok('progress is loaded', Story.progress === Story.total && P.money === saved.money && !!P.weapons.sniper);

    game.store.remove('save');
    game.newGame();
    return results;
  };
})();
