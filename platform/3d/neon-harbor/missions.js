/* Neon Harbor: story missions, side jobs, random events, shops and collectibles */
'use strict';

(function () {
  const THREE = window.THREE;
  const E3D = window.E3D;
  const NH = window.NH;
  const S = NH.state;

  const at = (x, z) => ({ x, z });
  const core = () => NH.Core;
  const P = () => S.player;
  const game = () => S.game;
  const PL = () => S.world.PLACES;
  const near = (p, r) => Math.hypot(P().x - p.x, P().z - p.z) < r;
  const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
  /* shop prices drift from day to day */
  const priceMul = () => 0.85 + (((game().environment.day * 7919) % 31) / 100);
  const price = (base) => Math.round((base * priceMul()) / 5) * 5;
  const jobMul = () => 1 + 0.08 * (core().level() - 1);

  const Story = (NH.Story = { progress: 0, active: null, noPolice: false, event: null });
  let tokens = [], beam = null, rings = [], eventTimer = 40;

  /* ---------------- steps ---------------- */
  /* Every step has: text, target(), update(dt) -> finished, and bot(), which the
     self test uses to play the step through the real game controls. */
  function botStand(p) {
    const C = core();
    if (P().vehicle) C.leaveVehicle(true);
    C.teleport(p.x, p.z);
  }
  function botBoard(v) {
    const C = core();
    if (P().vehicle === v) return true;
    if (P().vehicle) C.leaveVehicle(true);
    C.teleport(v.x + Math.cos(v.h) * (v.r + 0.8), v.z - Math.sin(v.h) * (v.r + 0.8));
    game().input.press('use');
    return false;
  }
  const goto = (text, point, radius, o) => {
    const opt = o || {};
    return {
      text,
      target: () => (opt.vehicle && P().vehicle !== opt.vehicle() ? opt.vehicle() : point),
      use: opt.use ? { label: opt.use, point, radius } : null,
      update() {
        if (opt.vehicle && P().vehicle !== opt.vehicle()) return false;
        if (opt.use) return !!this.done;
        if (opt.stop && P().vehicle && Math.abs(P().vehicle.speed) > 3) return false;
        return near(point, radius);
      },
      bot() {
        if (opt.vehicle) {
          if (botBoard(opt.vehicle())) core().teleport(point.x, point.z);
        } else if (opt.use) {
          botStand(point);
          game().input.press('use');
        } else core().teleport(point.x, point.z);
      },
    };
  };
  const board = (text, vehicle) => ({
    text,
    target: () => vehicle(),
    update: () => P().vehicle === vehicle(),
    bot: () => { botBoard(vehicle()); },
  });
  function botShoot(t) {
    const C = core(), p = P();
    if (p.vehicle) C.leaveVehicle(true);
    C.giveWeapon('rifle', 0);
    C.select('rifle');
    const w = p.weapons.rifle;
    w.reserve = 200;
    if (w.mag === 0) C.startReload();
    /* stand a few metres away with a clear line of sight (no wall or car in between) */
    const covered = (from) => S.vehicles.some((v) => v.offsets.some((o) => {
      const x = v.x + Math.sin(v.h) * o - from.x, z = v.z + Math.cos(v.h) * o - from.z, dx = t.x - from.x, dz = t.z - from.z;
      const k = E3D.clamp((x * dx + z * dz) / (dx * dx + dz * dz), 0, 1);
      return Math.hypot(x - dx * k, z - dz * k) < v.r + 0.15;
    }));
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, spot = { x: t.x + Math.sin(a) * 7, z: t.z + Math.cos(a) * 7 };
      const probe = { x: spot.x, z: spot.z };
      if (S.world.col.pushOut(probe, 0.4, 0.3) || !NH.canSee(spot, t, 30) || covered(spot)) continue;
      C.teleport(spot.x, spot.z, Math.atan2(t.x - spot.x, t.z - spot.z));
      break;
    }
    C.aimAt(t.x, 1.2, t.z);
    game().input.hold('fire', true);
  }
  /* stop a fleeing car: ram it or shoot it */
  const stopCar = (text, car) => {
    let farT = 0;
    return {
      text,
      target: () => car(),
      update(dt) {
        const v = car();
        farT = NH.dist2(v, P()) > 320 ? farT + dt : 0;
        if (farT > 15) { Story.fail('You lost them'); return false; }
        if (v.health > 45) return false;
        v.ai.halt = true;
        v.ai.speed = 0;
        v.speed = 0;
        game().hud.message('The car is finished. They are not going anywhere.', 3);
        return true;
      },
      bot() {
        const C = core(), v = car(), p = P();
        if (!p.vehicle) {
          const mine = NH.createVehicle('suv', v.x - Math.sin(v.h) * 9, v.z - Math.cos(v.h) * 9, v.h, { props: { botCar: true } });
          C.teleport(mine.x + 1.8, mine.z);
          C.enterVehicle(mine);
        }
        const mine = p.vehicle;
        NH.repairVehicle(mine);
        mine.x = v.x - Math.sin(v.h) * 6;
        mine.z = v.z - Math.cos(v.h) * 6;
        mine.h = v.h;
        mine.vx = Math.sin(v.h) * 30;
        mine.vz = Math.cos(v.h) * 30;
        p.x = mine.x;
        p.z = mine.z;
        game().input.virtualMove = { x: 0, y: 1 };
      },
    };
  };

  /* ---------------- mission scenery ---------------- */
  function missionCar(m, type, x, z, h, color, props) {
    const v = NH.createVehicle(type, x, z, h, { color, props: Object.assign({ mission: true, noDriver: true }, props) });
    m.vehicles.push(v);
    return v;
  }
  function missionCrew(m, x, z, o) {
    const a = NH.spawnAgent('crew', x, z, o);
    m.agents.push(a);
    return a;
  }
  function fleeCar(m, type, from, to, color, speed, armour) {
    const g = S.world.graph;
    const a = S.world.nearestNode(g, from.x, from.z), b = S.world.nearestNode(g, to.x, to.z);
    const v = missionCar(m, type, 0, 0, 0, color, { target: true, armour: armour || 1 });
    NH.spawnOnEdge(v, a, b, 0.4);
    NH.startAI(v, a, b, { mode: 'flee', speed });
    v.noDriver = false;
    return v;
  }

  /* ---------------- the story ---------------- */
  const MISSIONS = [
    {
      title: 'Warm Delivery', giver: 'noodle', reward: 250, xp: 120, time: 200,
      brief: 'Vee: "Three orders, all going cold. My riders quit the day Tidewater bought their building. Take your scooter and go!"',
      build: () => [
        goto('Deliver to Elm Terraces', at(-318, -51), 6),
        goto('Deliver to Harbor Street', at(-135, 39), 6),
        goto('Deliver to the riverfront bench', at(150, 122), 7),
      ],
    },
    {
      title: 'Loose Wheels', giver: 'garage', reward: 600, xp: 180, combat: true,
      brief: 'Pell: "Tidewater\'s hired muscle towed my Comet to the Dockside yard over the river. Bring it home. Take this old pistol, they will not ask nicely."',
      start(m) {
        core().giveWeapon('pistol', 48);
        m.car = missionCar(m, 'sports', 308, 75, -Math.PI / 2, 0xe8c11c);
        for (const [x, z] of [[318, 64], [300, 90], [326, 86]]) missionCrew(m, x, z, { guard: true, accuracy: 0.25, damage: 6, hp: 70 });
      },
      build: (m) => [
        goto('Get to the Dockside yard across the river', PL().yard, 45),
        board('Take the yellow Comet GT', () => m.car),
        goto("Drive the Comet back to Pell's Garage", PL().garage, 9, { vehicle: () => m.car, stop: true }),
      ],
      bonus: (m) => Math.round(m.car.health * 3),
    },
    {
      title: 'Paper Trail', giver: 'noodle', reward: 900, xp: 220, combat: true,
      brief: 'Vee: "A Tidewater courier just left the tower with the forged flood reports. Stop that black sedan. Ram it, shoot the tyres, I do not care."',
      start(m) { core().giveWeapon('pistol', 24); m.car = fleeCar(m, 'sedan', at(-90, -60), at(0, -60), 0x0c0d10, 17); },
      build: (m) => [
        stopCar('Stop the courier\'s black sedan', () => m.car),
        {
          text: 'Take the case from the wreck (get out)',
          target: () => m.car,
          get use() { return { label: 'Take the documents', point: m.car, radius: 4.5 }; },
          update() { return !!this.done; },
          bot() { botStand({ x: m.car.x + Math.cos(m.car.h) * 2.2, z: m.car.z - Math.sin(m.car.h) * 2.2 }); game().input.press('use'); },
        },
        goto('Bring the case to Vee', PL().noodle, 6),
      ],
    },
    {
      title: 'Midnight Sprint', giver: 'petrol', reward: 1200, xp: 260,
      brief: 'Jax, a street racer: "Tidewater\'s drivers race for pink slips at Volta. Beat both of them round the river loop and their garage logbook is yours."',
      start(m) {
        m.checks = [at(60, -260), at(250, -260), at(340, -150), at(340, 30), at(220, 30), at(0, 30), at(-90, -100), at(-90, -260), at(-45, -260)];
        const g = S.world.graph, W = S.world;
        const nodes = [];
        let from = W.nearestNode(g, 0, -260);
        for (const c of m.checks) {
          const to = W.nearestNode(g, c.x, c.z);
          nodes.push(...W.astar(g, from, to).slice(1));
          from = to;
        }
        nodes.push(W.nearestNode(g, 0, -260)); /* run through the finish line */
        m.rivals = [[0x1fd1c0, 20, -257], [0xb3231f, 22, -251]].map(([color, speed, z]) => {
          const v = missionCar(m, 'sports', -48, z, Math.PI / 2, color);
          const a = W.nearestNode(g, -90, -260), b = W.nearestNode(g, 0, -260);
          NH.startAI(v, a, b, { mode: 'race', speed, route: nodes.filter((n, i) => n !== (i ? nodes[i - 1] : b)) });
          v.ai.halt = true;
          v.cp = 0;
          return v;
        });
      },
      build: (m) => {
        let count = 3.5, cp = 0;
        const line = at(-52, -263);
        return [
          {
            text: 'Bring any vehicle to the start line on the highway',
            target: () => line,
            update: () => !!P().vehicle && near(line, 9) && Math.abs(P().vehicle.speed) < 3,
            bot() {
              if (!P().vehicle) { const v = missionCar(m, 'sports', line.x, line.z, Math.PI / 2, 0xffffff); v.noDriver = true; botBoard(v); } else core().teleport(line.x, line.z, Math.PI / 2);
            },
          },
          {
            text: 'Get ready…',
            target: () => m.checks[0],
            update(dt) {
              const before = Math.ceil(count);
              count -= dt;
              const n = Math.ceil(count);
              if (n !== before && n <= 3) game().hud.message(n > 0 ? String(n) : 'GO!', 0.9);
              if (n > 0 && n <= 3 && n !== before) game().audio.tone(440, 0.2, 'square', 0.2);
              if (P().vehicle) P().vehicle.vx *= n > 0 ? 0.9 : 1, P().vehicle.vz *= n > 0 ? 0.9 : 1;
              if (count > 0) return false;
              for (const v of m.rivals) v.ai.halt = false;
              return true;
            },
            bot() {},
          },
          {
            text: 'Race!',
            target: () => m.checks[cp],
            update() {
              for (const v of m.rivals) {
                if (Math.hypot(v.x - m.checks[v.cp].x, v.z - m.checks[v.cp].z) < 16) v.cp++;
                if (v.cp >= m.checks.length) { Story.fail('A rival took the flag'); return false; }
              }
              if (near(m.checks[cp], 13)) { cp++; game().audio.pickup(); }
              const place = 1 + m.rivals.filter((v) => v.cp > cp).length;
              if (cp >= m.checks.length) return true;
              game().hud.timer(`Checkpoint ${cp + 1}/${m.checks.length} · P${place}`);
              this.text = `Race! Gate ${cp + 1} of ${m.checks.length}`;
              return false;
            },
            bot() { if (P().vehicle) core().teleport(m.checks[cp].x, m.checks[cp].z); },
          },
        ];
      },
    },
    {
      title: 'Hold the Row', giver: 'noodle', reward: 1400, xp: 300, combat: true, quietPolice: true,
      brief: 'Vee: "They know we have the papers. Wren is sending a crew to burn me out tonight. Stand with the Row. Grab my husband\'s old shotgun."',
      start(m) {
        core().giveWeapon('shotgun', 36);
        core().select('shotgun');
        game().environment.time = 21.5;
        m.shop = { x: PL().noodle.x, z: PL().noodle.z + 5, hp: 100 };
        m.wave = 0;
      },
      build: (m) => {
        const spots = [[2, 209], [88, 211], [12, 213], [80, 208], [0, 160]];
        const spawn = (n) => {
          for (let i = 0; i < n; i++) {
            const [x, z] = spots[(i + m.wave) % 4];
            missionCrew(m, x + i * 1.5, z + (i % 2) * 2, { target: m.shop, accuracy: 0.22, damage: 5, hp: 65, alerted: true });
          }
          m.wave++;
          game().hud.message(`Wave ${m.wave} of 3!`, 2.5);
        };
        let pause = 2;
        return [{
          text: "Defend Auntie Vee's Noodles",
          target: () => m.agents.find((a) => a.state !== 'down') || m.shop,
          update(dt) {
            game().hud.timer(`Vee's: ${Math.max(0, Math.ceil(m.shop.hp))}%`);
            if (m.shop.hp <= 0) { Story.fail('The noodle bar was wrecked'); return false; }
            if (m.agents.some((a) => a.state !== 'down')) return false;
            if (m.wave >= 3) return true;
            pause -= dt;
            if (pause <= 0) { spawn(m.wave + 2); pause = 3; }
            return false;
          },
          bot() { const t = m.agents.find((a) => a.state !== 'down'); if (t) botShoot(t); },
        }];
      },
    },
    {
      title: 'Glass Tower', giver: 'noodle', reward: 2200, xp: 380,
      brief: 'Vee: "Inspector Hale says the real ledger sits in Tidewater Tower. Copy it, shake off Wren\'s bought cops, then meet Hale at the Gull Point lighthouse."',
      build: () => [
        goto('Go to the Tidewater Tower entrance on foot', PL().tower, 3.5, { use: 'Copy the ledger' }),
        {
          text: 'The alarm is up! Lose the police (stay out of sight)',
          target: () => PL().lighthouse,
          enter() { core().setWanted(3); game().audio.fail(); },
          update: () => S.wanted === 0,
          bot() {
            if (P().vehicle) core().leaveVehicle(true);
            /* move to another hiding place whenever a cruiser gets close */
            const cops = S.vehicles.filter((v) => v.cop && v.health > 0);
            if (!cops.some((v) => NH.dist2(v, P()) < 80) && this.hidden) return;
            const gap = (p) => Math.min(999, ...cops.map((v) => NH.dist2(v, p)));
            const spots = [PL().barn, PL().lighthouse, at(-430, 100), at(455, -440), at(-440, 345), at(150, -420)];
            const best = spots.reduce((a, b) => (gap(b) > gap(a) ? b : a));
            core().teleport(best.x, best.z);
            this.hidden = true;
          },
        },
        goto('Meet Inspector Hale at Gull Point lighthouse', PL().lighthouse, 6),
      ],
    },
    {
      title: 'Last Light', giver: 'lighthouse', reward: 5000, xp: 600, combat: true,
      brief: 'Hale: "The warrant is signed, but Wren is running for the airstrip in an armoured 4x4. I cannot trust my own people. Stop him, Rook."',
      start(m) {
        core().giveWeapon('rifle', 120);
        m.car = fleeCar(m, 'suv', at(90, -260), at(340, -260), 0x0a0a0c, 18, 0.55);
      },
      build: (m) => {
        let out = false;
        return [
          stopCar("Stop Wren's black 4x4 (north side of town)", () => m.car),
          {
            text: "Take down Wren's bodyguards",
            enter() {
              if (out) return;
              out = true;
              const v = m.car;
              for (const [s, f] of [[1, 0.5], [-1, 0.5], [1, -1.5], [-1, -1.5]]) missionCrew(m, v.x + Math.cos(v.h) * 2 * s + Math.sin(v.h) * f, v.z - Math.sin(v.h) * 2 * s + Math.cos(v.h) * f, { accuracy: 0.24, damage: 6, hp: 80, alerted: true });
            },
            target: () => m.agents.find((a) => a.state !== 'down') || m.car,
            update: () => m.agents.every((a) => a.state === 'down'),
            bot() { const t = m.agents.find((a) => a.state !== 'down'); if (t) botShoot(t); },
          },
          {
            text: 'Arrest Cassius Wren',
            target: () => m.car,
            get use() { return { label: 'Arrest Wren', point: m.car, radius: 4.5 }; },
            update() { return !!this.done; },
            bot() { botStand({ x: m.car.x + Math.cos(m.car.h) * 2.2, z: m.car.z - Math.sin(m.car.h) * 2.2 }); game().input.press('use'); },
          },
        ];
      },
      outro: 'Wren is in handcuffs and the flood reports are exposed as forgeries. Lantern Row stays. The city is yours to roam, Rook.',
    },
  ];

  /* ---------------- side jobs (repeatable) ---------------- */
  function spot(minD, maxD, from) {
    const walks = S.world.walks;
    for (let i = 0; i < 200; i++) {
      const n = NH.pick(walks), d = Math.hypot(n.x - from.x, n.z - from.z);
      if (d >= minD && d <= maxD) return at(n.x, n.z);
    }
    return at(-135, 39);
  }
  const SIDE = {
    taxi: {
      title: 'Cab fare', side: true, xp: 60,
      start(m) {
        const rank = PL().taxi;
        m.car = S.vehicles.find((v) => v.type === 'taxi' && !v.ai && v.health > 30 && NH.dist2(v, rank) < 60) || NH.createVehicle('taxi', rank.x - 2, rank.z - 8, 0, { props: { parked: true } });
        m.from = spot(60, 200, rank);
        m.to = spot(150, 380, m.from);
        m.reward = Math.round((40 + Math.hypot(m.to.x - m.from.x, m.to.z - m.from.z) * 0.45) * jobMul());
        m.fare = NH.spawnPed(m.from.x, m.from.z);
        m.fare.wait = 1e9;
        m.fare.onHit = () => Story.fail('You hurt your passenger');
      },
      build: (m) => [
        board('Get in a cab', () => m.car),
        Object.assign(goto('Pick up your passenger (stop beside them)', m.from, 9, { vehicle: () => m.car, stop: true }), {
          leave() { if (m.fare) { NH.removePerson(S.peds, m.fare); m.fare = null; game().audio.door(); game().hud.message('"Quickly, please!"', 2.5); } },
        }),
        goto('Drive your passenger to the drop-off', m.to, 9, { vehicle: () => m.car, stop: true }),
      ],
    },
    courier: {
      title: 'Parcel run', side: true, xp: 70, time: 170,
      start(m) {
        m.drops = [spot(80, 220, PL().courier)];
        m.drops.push(spot(80, 220, m.drops[0]), spot(80, 220, PL().courier));
        let d = 0, p = PL().courier;
        for (const q of m.drops) { d += Math.hypot(q.x - p.x, q.z - p.z); p = q; }
        m.reward = Math.round((60 + d * 0.3) * jobMul());
        m.time = Math.round(60 + d * 0.2);
      },
      build: (m) => m.drops.map((p, i) => goto(`Drop parcel ${i + 1} of ${m.drops.length}`, p, 6)),
    },
  };

  /* ---------------- the mission runner ---------------- */
  Story.begin = function (def) {
    if (Story.active) return;
    const m = { def, i: -1, vehicles: [], agents: [], time: def.time || 0, reward: def.reward || 0 };
    Story.active = m;
    clearEvent();
    Story.noPolice = !!def.quietPolice;
    if (Story.noPolice) core().clearWanted();
    if (def.start) def.start(m);
    m.steps = def.build(m);
    if (m.time) m.clock = m.time;
    nextStep();
    game().audio.success();
  };
  function nextStep() {
    const m = Story.active;
    if (m.i >= 0 && m.steps[m.i].leave) m.steps[m.i].leave();
    m.i++;
    if (m.i >= m.steps.length) return complete();
    const s = m.steps[m.i];
    game().input.hold('fire', false);
    if (s.enter) s.enter();
    game().hud.message(s.text, 3);
  }
  function cleanup(m) {
    for (const v of m.vehicles) {
      v.mission = false;
      v.target = false;
      if (P().vehicle === v) continue;
      if (NH.dist2(v, P()) > 40 || v.ai) NH.removeVehicle(v);
    }
    for (const a of m.agents) if (a.state !== 'down' && S.agents.includes(a)) NH.removePerson(S.agents, a);
    if (m.fare) NH.removePerson(S.peds, m.fare);
    Story.active = null;
    Story.noPolice = false;
    game().hud.timer(null);
    game().input.hold('fire', false);
  }
  function complete() {
    const m = Story.active, def = m.def;
    const total = m.reward + (def.bonus ? def.bonus(m) : 0);
    cleanup(m);
    core().addXp(def.xp);
    core().addMoney(total);
    if (def.side) P().jobs++;
    else Story.progress = Math.max(Story.progress, MISSIONS.indexOf(def) + 1);
    game().audio.success();
    game().hud.message(`${def.title} complete!  +${money(total)}${def.outro ? '\n' + def.outro : ''}`, def.outro ? 9 : 4);
    core().save();
  }
  Story.fail = function (reason) {
    const m = Story.active;
    if (!m) return;
    cleanup(m);
    game().audio.fail();
    game().hud.message(`Job failed: ${reason}. ${m.def.side ? '' : 'Go back to try again.'}`, 4.5);
  };
  Story.shootingAllowed = () => !!(Story.active && Story.active.def.combat);
  Story.entered = () => {};
  Story.nextMission = () => MISSIONS[Story.progress] || null;
  Story.total = MISSIONS.length;

  /* ---------------- shops ---------------- */
  function pay(cost) {
    if (P().money < cost) { game().audio.empty(); game().hud.message('You cannot afford that.', 2); return false; }
    P().money -= cost;
    game().audio.cash();
    return true;
  }
  /* a menu that redraws itself after every purchase */
  function shop(make) {
    const o = make();
    game().hud.menu({
      title: o.title,
      text: `${o.text ? o.text + '\n' : ''}You have ${money(P().money)}`,
      items: o.items.map((it) => Object.assign({}, it, {
        action: () => { if (it.action) it.action(); if (!it.leave && !game().hud.menuOpen) shop(make); },
      })),
      onClose: () => core().save(),
    });
  }
  function missionItems(id) {
    const out = [], m = Story.nextMission();
    if (m && m.giver === id && !Story.active) out.push({ label: `Story: ${m.title}`, note: `pays ${money(m.reward)}`, leave: true, action: () => briefing(m) });
    return out;
  }
  function briefing(m) {
    game().hud.menu({ title: m.title, text: m.brief, items: [{ label: "I'm in", action: () => Story.begin(m) }] });
  }
  const food = (name, heal, cost) => ({ label: name, note: money(price(cost)), disabled: P().health >= P().maxHealth, action: () => { if (pay(price(cost))) P().health = Math.min(P().maxHealth, P().health + heal); } });
  const COLOURS = [['Teal', 0x1f7a8c], ['Crimson', 0xc0303c], ['Black', 0x17181d], ['White', 0xe8e8ec], ['Mustard', 0xd9a520], ['Violet', 0x6d3fb5], ['Forest', 0x2f6b45], ['Orange', 0xe0691c], ['Navy', 0x1d2f66], ['Pink', 0xe4629b]];
  const HAIR = [['Black', 0x17120f], ['Brown', 0x5a3a1e], ['Blonde', 0xc9a14a], ['Auburn', 0x7a2f1c], ['Silver', 0xb9bcc4], ['Blue', 0x2255cc]];
  const SKIN = [['Tone 1', 0xf1c6a0], ['Tone 2', 0xd9a47c], ['Tone 3', 0xc68a63], ['Tone 4', 0x9a6540], ['Tone 5', 0x6e4529], ['Tone 6', 0x4e3020]];
  const STYLES = ['short', 'long', 'bun', 'bald'];
  function cycle(label, key, list, cost) {
    const cur = list.findIndex((c) => c[1] === P().outfit[key]);
    const next = list[(cur + 1) % list.length];
    return { label: `${label}: ${cur < 0 ? 'custom' : list[cur][0]}`, note: `${next[0]} ${cost ? money(price(cost)) : 'free'}`, action: () => { if (!cost || pay(price(cost))) { P().outfit[key] = next[1]; core().rebuildPlayer(); } } };
  }
  function lookItems(cost) {
    const style = STYLES[(STYLES.indexOf(P().outfit.hairStyle) + 1) % STYLES.length];
    return [
      cycle('Skin', 'skin', SKIN, 0),
      { label: `Hair style: ${P().outfit.hairStyle}`, note: `${style} ${cost ? money(price(20)) : 'free'}`, action: () => { if (!cost || pay(price(20))) { P().outfit.hairStyle = style; core().rebuildPlayer(); } } },
      cycle('Hair colour', 'hair', HAIR, cost ? 20 : 0),
    ];
  }

  const SHOPS = {
    noodle: () => ({ title: "Auntie Vee's Noodles", text: '"Sit. Eat. Then save the neighbourhood."', items: [...missionItems('noodle'), food('Bowl of noodles (+40 health)', 40, 15), food('Feast (full health)', 200, 30)] }),
    diner: () => ({ title: 'Bluebird Diner', items: [food('Coffee and pie (+25 health)', 25, 8), food('Big breakfast (+60 health)', 60, 20)] }),
    hospital: () => ({ title: "St. Alba's Hospital", items: [food('Full treatment', 500, 60)] }),
    police: () => ({ title: 'Calder Police', text: 'The desk sergeant looks up without much interest.', items: [{ label: 'Pay outstanding fines (clears wanted)', note: money(price(250) * Math.max(1, S.wanted)), disabled: !S.wanted || S.wanted > 2, action: () => { if (pay(price(250) * S.wanted)) core().clearWanted('Your record is clean.'); } }] }),
    guns: () => {
      const C = core(), p = P(), items = [];
      for (const id of C.ORDER) {
        const d = C.WEAPONS[id], w = p.weapons[id], locked = C.level() < d.level;
        if (!w) items.push({ label: d.name, note: locked ? `needs level ${d.level}` : money(price(d.price)), disabled: locked, action: () => { if (pay(price(d.price))) { C.giveWeapon(id); C.select(id); } } });
        else {
          items.push({ label: `Ammo: ${d.name} (+${d.pack})`, note: money(price(d.packPrice)), action: () => { if (pay(price(d.packPrice))) w.reserve += d.pack; } });
          for (const [mod, info] of Object.entries(C.MODS)) if (!w.mods[mod]) items.push({ label: `↳ ${info.name}`, note: money(price(info.price)), action: () => { if (pay(price(info.price))) w.mods[mod] = true; } });
        }
      }
      return { title: 'Ironside Outfitters', items };
    },
    mall: () => ({
      title: 'Calder Galleria', text: 'New look, new you.',
      items: [
        cycle('Jacket', 'shirt', COLOURS, 40), cycle('Trousers', 'pants', COLOURS, 30), cycle('Trainers', 'shoes', COLOURS, 25),
        { label: P().outfit.hat === null ? 'Buy a cap' : 'Take off the cap', note: P().outfit.hat === null ? money(price(25)) : 'free', action: () => { if (P().outfit.hat !== null) P().outfit.hat = null; else if (pay(price(25))) P().outfit.hat = P().outfit.shirt; core().rebuildPlayer(); } },
        ...lookItems(true), food('Food court (+40 health)', 40, 18),
      ],
    }),
    home: () => ({
      title: 'Your flat', text: 'Lantern Row flats, third floor.',
      items: [
        { label: 'Save progress', action: () => { core().save(); game().hud.message('Saved.', 2); } },
        { label: 'Sleep until morning', action: () => sleep(8) },
        { label: 'Sleep until evening', action: () => sleep(20) },
        ...lookItems(false),
      ],
    }),
    petrol: () => {
      const v = P().vehicle || S.vehicles.find((q) => q.driver === null && NH.dist2(q, PL().petrol) < 14);
      const cost = v ? price(Math.round((100 - v.fuel) * 0.8) + 5) : 0;
      return { title: 'Volta Fuel', items: [...missionItems('petrol'), { label: v ? `Fill up the ${v.spec.name}` : 'Bring a vehicle to fill up', note: v ? money(cost) : '', disabled: !v || v.fuel > 99, action: () => { if (pay(cost)) { v.fuel = 100; v.warnedFuel = false; } } }, food('Energy bar (+15 health)', 15, 6)] };
    },
    garage: () => {
      const C = core(), p = P(), v = p.vehicle, items = [...missionItems('garage')];
      if (v && !v.mission) {
        const cost = price((100 - v.health) * 3 + 20);
        items.push({ label: 'Repair', note: money(cost), disabled: v.health >= 100, action: () => { if (pay(cost)) { NH.repairVehicle(v); v.warned = false; } } });
        const paint = NH.PAINTS[(NH.PAINTS.indexOf(v.model.getColor()) + 1) % NH.PAINTS.length];
        items.push({ label: 'Respray (new colour; loses the police if unseen)', note: money(price(150)), action: () => { if (pay(price(150))) { v.model.setColor(paint); if (S.wanted && S.unseen > 2) C.clearWanted('Fresh paint. The police are looking for someone else.'); } } });
        items.push({ label: 'Engine tune (+15% speed)', note: v.tune > 1 ? 'fitted' : money(price(1200)), disabled: v.tune > 1, action: () => { if (pay(price(1200))) v.tune = 1.15; } });
        items.push({ label: 'Store this vehicle', note: `${p.garage.length}/6`, disabled: p.garage.length >= 6, leave: true, action: () => { p.garage.push({ type: v.type, color: v.model.getColor(), tune: v.tune }); C.leaveVehicle(true); NH.removeVehicle(v); C.save(); game().hud.message('Stored in your garage.', 2); } });
      }
      const forecourt = () => ({ x: -112, z: -243 });
      const deliver = (type, color, tune) => {
        for (const q of S.vehicles.filter((q) => !q.driver && NH.dist2(q, forecourt()) < 6)) NH.removeVehicle(q);
        const n = C.spawnOwned(type, forecourt().x, forecourt().z, Math.PI / 2, color);
        n.tune = tune || 1;
        game().hud.message(`Your ${n.spec.name} is waiting on the forecourt.`, 3);
      };
      p.garage.forEach((g, i) => items.push({ label: `Take out: ${NH.SPEC[g.type].name}`, note: 'stored', leave: true, action: () => { p.garage.splice(i, 1); deliver(g.type, g.color, g.tune); C.save(); } }));
      for (const type of ['bike', 'sedan', 'suv', 'sports']) items.push({ label: `Buy ${NH.SPEC[type].name}`, note: money(price(NH.SPEC[type].price)), leave: true, action: () => { if (pay(price(NH.SPEC[type].price))) { deliver(type); C.save(); } } });
      return { title: "Pell's Garage", text: v ? 'On the ramp: ' + v.spec.name + ` (body ${Math.round(v.health)}%)` : 'Drive a vehicle up to the doors for repairs and paint.', items };
    },
    lighthouse: () => ({ title: 'Gull Point lighthouse', text: Story.progress >= 7 ? 'Hale: "Quiet night, for once."' : 'Inspector Hale is watching the water.', items: missionItems('lighthouse') }),
    taxi: () => ({ title: 'Cab rank', items: [{ label: 'Take a fare', note: Story.active ? 'finish your job first' : 'repeatable', disabled: !!Story.active, leave: true, action: () => Story.begin(SIDE.taxi) }] }),
    courier: () => ({ title: 'Courier depot', items: [{ label: 'Take a parcel run', note: Story.active ? 'finish your job first' : 'repeatable', disabled: !!Story.active, leave: true, action: () => Story.begin(SIDE.courier) }] }),
  };
  function sleep(hour) {
    const env = game().environment;
    if (env.time >= hour) env.day++;
    env.time = hour;
    env.setWeather('clear');
    P().health = P().maxHealth;
    core().clearWanted();
    core().save();
    game().hud.message(`You slept. It is ${env.clock()}.`, 3);
  }

  /* what the Use button does here, or null */
  Story.interaction = function () {
    const m = Story.active, p = P(), v = p.vehicle;
    if (m) {
      const step = m.steps[m.i], u = step && step.use;
      if (u && !v && near(u.point, u.radius)) return { label: u.label, action: () => { step.done = true; game().audio.pickup(); } };
    }
    for (const [id, make] of Object.entries(SHOPS)) {
      const place = PL()[id];
      const drive = id === 'garage' || id === 'petrol';
      if (v ? !drive || Math.abs(v.speed) > 4 || !near(place, 9) : !near(place, 3.6)) continue;
      if (id === 'lighthouse' && !missionItems(id).length) continue;
      if (id === 'police' && !S.wanted) continue;
      return { label: missionItems(id).length ? `Talk · ${place.name}` : place.name, action: () => shop(make) };
    }
    return null;
  };
  Story.target = function () {
    const m = Story.active;
    if (m) { const t = m.steps[m.i].target(); return t ? at(t.x, t.z) : null; }
    const p = P();
    if (p.waypoint) {
      if (near(PL()[p.waypoint], 6)) p.waypoint = null;
      else return PL()[p.waypoint];
    }
    if (Story.event) return Story.event.pos();
    const next = Story.nextMission();
    return next ? PL()[next.giver] : null;
  };
  Story.blips = function () {
    const out = [];
    for (const [id, p] of Object.entries(PL())) if (id !== 'home' && id !== 'yard' && id !== 'barn' && id !== 'tower') out.push({ x: p.x, z: p.z, color: p.icon, r: 5 });
    for (const t of tokens) if (t.mesh.visible && Math.hypot(t.x - P().x, t.z - P().z) < 70) out.push({ x: t.x, z: t.z, color: '#ffd700', r: 4 });
    if (Story.event) out.push(Object.assign({ color: '#ff9f1c', r: 7, edge: true }, Story.event.pos()));
    return out;
  };

  /* ---------------- random street events ---------------- */
  function clearEvent() {
    const e = Story.event;
    if (!e) return;
    if (e.ped && !e.ped.removed) NH.removePerson(S.peds, e.ped);
    if (e.mesh) game().scene.remove(e.mesh);
    Story.event = null;
  }
  Story.startEvent = function (kind) {
    clearEvent();
    const p = P();
    const s = spot(20, 70, p);
    if (kind === 'snatcher') {
      const ped = NH.spawnPed(s.x, s.z);
      ped.model.setColors({ shirt: 0xff7a00, pants: 0x111111 });
      ped.state = 'flee';
      ped.t = 45;
      ped.fleeFrom = { x: p.x, z: p.z };
      const e = (Story.event = { kind, ped, t: 45, pos: () => at(ped.x, ped.z) });
      ped.onHit = () => {
        if (Story.event !== e) return;
        ped.onHit = null;
        Story.event = null;
        const reward = Math.round(120 * jobMul());
        core().addXp(40);
        core().addMoney(reward, 'You stopped a bag snatcher.');
      };
      game().hud.message('"Stop! My bag!" Catch the runner in orange.', 3.5);
    } else {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 0.2), new THREE.MeshStandardMaterial({ color: 0x8a6a2c, emissive: 0xffb020, emissiveIntensity: 0.7 }));
      mesh.position.set(s.x, 0.4, s.z);
      game().scene.add(mesh);
      Story.event = { kind: 'cash', mesh, t: 60, pos: () => at(s.x, s.z) };
      game().hud.message('Someone dropped a case nearby (orange dot).', 3);
    }
  };
  function updateEvent(dt) {
    const e = Story.event;
    if (!e) {
      if (Story.active || S.wanted) return;
      eventTimer -= dt;
      if (eventTimer <= 0) { eventTimer = 70 + Math.random() * 60; Story.startEvent(Math.random() < 0.5 ? 'snatcher' : 'cash'); }
      return;
    }
    e.t -= dt;
    if (e.kind === 'snatcher') {
      e.ped.fleeFrom = { x: P().x, z: P().z };
      if (!P().vehicle && NH.dist2(e.ped, P()) < 1.1) { const f = e.ped.onHit; NH.knockDown(e.ped, false); if (f) f(); return; }
      if (e.ped.state !== 'down') e.ped.state = 'flee';
    } else {
      e.mesh.rotation.y += dt * 2;
      if (NH.dist2(e.mesh.position, P()) < 2) {
        const n = 60 + ((Math.random() * 15) | 0) * 10;
        clearEvent();
        core().addXp(15);
        core().addMoney(n, 'Found a lost case.');
        return;
      }
    }
    if (e.t <= 0 || NH.dist2(e.pos(), P()) > 160) clearEvent();
  }

  /* ---------------- tokens and markers ---------------- */
  function buildMarkers() {
    const scene = game().scene;
    const geo = new THREE.CylinderGeometry(0.55, 0.55, 0.12, 6).rotateX(Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffd24a, emissive: 0xffaa00, emissiveIntensity: 0.9, metalness: 0.9, roughness: 0.25 });
    const glowMat = new THREE.SpriteMaterial({ map: E3D.textures.glow('rgba(255,200,60,1)'), transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending });
    tokens = S.world.TOKENS.map(([x, z], i) => {
      const p = { x, z };
      for (let k = 0; k < 6; k++) S.world.col.pushOut(p, 1, 0.3);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(p.x, 1.1, p.z);
      const g = new THREE.Sprite(glowMat);
      g.scale.setScalar(2.6);
      mesh.add(g);
      scene.add(mesh);
      return { x: p.x, z: p.z, id: i, mesh };
    });
    const ringGeo = new THREE.TorusGeometry(0.8, 0.07, 8, 32).rotateX(Math.PI / 2);
    rings = Object.entries(PL()).filter(([id]) => SHOPS[id]).map(([id, p]) => {
      const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: p.icon, transparent: true, opacity: 0.85 }));
      m.position.set(p.x, 0.12, p.z);
      scene.add(m);
      return { id, m };
    });
    beam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 60, 20, 1, true).translate(0, 30, 0), new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    scene.add(beam);
  }
  Story.tokens = () => tokens;

  Story.reset = function () {
    if (Story.active) cleanup(Story.active);
    clearEvent();
    eventTimer = 45;
    if (!beam) buildMarkers();
    for (const t of tokens) t.mesh.visible = !P().tokens.includes(t.id);
  };

  Story.update = function (dt) {
    const p = P(), m = Story.active;
    if (!beam) return;
    for (const t of tokens) {
      if (!t.mesh.visible) continue;
      t.mesh.rotation.y += dt * 2.4;
      if (Math.abs(t.x - p.x) < 3 && Math.hypot(t.x - p.x, t.z - p.z) < (p.vehicle ? 2.8 : 1.5)) {
        t.mesh.visible = false;
        p.tokens.push(t.id);
        game().audio.pickup();
        core().addXp(25);
        const all = p.tokens.length === tokens.length;
        core().addMoney(all ? 2100 : 100, all ? 'All harbor tokens found!' : `Harbor token ${p.tokens.length}/${tokens.length}`);
      }
    }
    for (const r of rings) r.m.scale.setScalar(1 + Math.sin(game().time * 3) * 0.06);
    if (m && !p.down) {
      const step = m.steps[m.i];
      if (m.clock !== undefined) {
        m.clock -= dt;
        game().hud.timer(`${Math.floor(Math.max(0, m.clock) / 60)}:${String(Math.floor(Math.max(0, m.clock) % 60)).padStart(2, '0')}`);
        if (m.clock <= 0) Story.fail('Out of time');
      }
      if (Story.active === m && m.car && !m.car.target && (m.car.health <= 0 || m.car.removed)) Story.fail('The vehicle was wrecked');
      if (Story.active === m && step.update(dt) && Story.active === m) nextStep();
    }
    updateEvent(dt);
    const cur = Story.active;
    game().hud.objective(cur ? cur.steps[cur.i].text : p.tokens && Story.nextMission() ? `Next: ${Story.nextMission().title} — follow the yellow route to ${PL()[Story.nextMission().giver].name}` : 'Story complete. Explore Port Calder.');
    const target = Story.target();
    beam.visible = !!target && Math.hypot(target.x - p.x, target.z - p.z) > 3;
    if (beam.visible) {
      beam.position.set(target.x, 0, target.z);
      beam.scale.x = beam.scale.z = Math.min(1.6, 0.4 + Math.hypot(target.x - p.x, target.z - p.z) / 120);
    }
  };

  Story.MISSIONS = MISSIONS;
  Story.SIDE = SIDE;
  Story.SHOPS = SHOPS;
})();
