/* Sky Rescue: flight model, winch, bucket, cargo, operations and the game loop */
'use strict';

(function () {
  const THREE = window.THREE, E3D = window.E3D, SR = window.SR;
  const { clamp, lerp, angleDiff } = E3D;
  const G = 9.81;
  const MODES = ['chase', 'cockpit', 'winch'];

  let game, input, world, heli, fx;
  const S = (SR.state = {
    p: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, h: 0, yawRate: 0, pitch: 0, roll: 0, rpm: 0, hull: 100, fuel: 100, ground: true },
    save: null, mission: null, people: [], fires: [], crates: [], rings: [], drops: [], aboard: [],
    winch: { out: false, len: 0, hook: new THREE.Vector3(), prev: new THREE.Vector3(), load: null, hold: 0 },
    bucket: { on: false, fill: 0, pos: new THREE.Vector3(), prev: new THREE.Vector3() },
    cam: 0, light: false, wind: new THREE.Vector3(), t: 0, event: 90, right: { x: 0, y: 0 }, virtualRight: null, dirtySave: 0,
  });
  const P = S.p, W = S.winch, B = S.bucket;

  /* ---------------- saved progress ---------------- */
  const fresh = () => ({ money: 0, unlocked: 0, stars: {}, up: {}, paint: 0, owned: [0], saved: 0 });
  const persist = () => game.store.set('save', S.save);
  function load() {
    S.save = Object.assign(fresh(), game.store.get('save', {}));
  }
  const up = (id) => S.save.up[id] || 0;
  const seats = () => 3 + up('cabin');
  const maxCable = () => 30 + up('winch') * 10;

  /* ---------------- scene objects for a job ---------------- */
  const jobObjects = [];
  function addObj(o) { game.scene.add(o); jobObjects.push(o); return o; }
  function clearJob() {
    for (const o of jobObjects) game.scene.remove(o);
    jobObjects.length = 0;
    for (const p of S.people) game.scene.remove(p.model.group);
    S.people = []; S.fires = []; S.crates = []; S.rings = []; S.drops = []; S.aboard = [];
    W.load = null; W.out = false; W.len = 0;
    B.on = false; B.fill = 0;
    for (const id in world.ships) world.setShip(world.ships[id], {});
    S.mission = null;
  }
  let flareTex = null;
  function addPerson(def) {
    const model = E3D.models.human({ shirt: 0xff7a14, pants: 0x283044, skin: [0xc68a63, 0x8a5a3c, 0xe3b08c][S.people.length % 3], hair: 0x241a14 });
    game.scene.add(model.group);
    const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: flareTex, color: 0xff3b2a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    flare.position.y = 2.6;
    model.group.add(flare);
    const p = { def, name: def.name || 'Casualty', model, flare, state: 'waiting', x: def.x, y: 0, z: def.z };
    S.people.push(p);
    placePerson(p, 0);
    return p;
  }
  function placePerson(p, dt) {
    const d = p.def;
    if (d.ship) Object.assign(p, world.shipPoint(d.ship, d.side, d.along));
    else {
      p.x = d.x; p.z = d.z;
      const s = world.surface(d.x, d.z, d.roof ? undefined : world.height(d.x, d.z) + 1);
      p.sea = s.kind === 'water';
      p.y = p.sea ? -1.15 + Math.sin(S.t * 1.7 + d.x) * 0.22 : s.y;
    }
    p.model.group.position.set(p.x, p.y, p.z);
    p.model.group.rotation.y = Math.atan2(P.x - p.x, P.z - p.z);
    p.model.shadow.visible = !p.sea;
    p.model.animate(dt || 0.016, { mode: 'idle', speed: 0 });
    const wave = Math.sin(S.t * 7 + p.x);
    for (const a of p.model.arms) if (p.sea || a.side < 0) { a.sh.rotation.z = a.side * (2.6 + wave * 0.35); a.sh.rotation.x = 0; }
  }
  function ringMesh(r, colour) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.7, 10, 40), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.85 }));
    return addObj(m);
  }
  function crateMesh() {
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.5, 1.6), new THREE.MeshStandardMaterial({ color: 0xb8862f, roughness: 0.75 }));
    m.position.y = 0.75;
    m.castShadow = true;
    const band = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.18, 1.64), new THREE.MeshStandardMaterial({ color: 0x222428, roughness: 0.5, metalness: 0.6 }));
    for (const y of [0.35, 1.15]) { const b = band.clone(); b.position.y = y; g.add(b); }
    g.add(m);
    return addObj(g);
  }

  /* ---------------- operations ---------------- */
  function startMission(i, quiet) {
    const m = SR.MISSIONS[i];
    clearJob();
    respawn();
    S.mission = { i, def: m, time: 0, ring: 0 };
    game.environment.time = m.time;
    game.environment.setWeather(m.weather || 'clear');
    game.environment.rainAmount = m.weather === 'rain' ? 1 : 0;
    game.environment.apply();
    for (const id in m.ships || {}) world.setShip(world.ships[id], m.ships[id]);
    world.update(0);
    for (const r of m.rings || []) {
      const mesh = ringMesh(9, 0x66ccff);
      mesh.position.set(r[0], r[1], r[2]);
      S.rings.push({ x: r[0], y: r[1], z: r[2], mesh, done: false });
    }
    S.rings.forEach((r, k) => { const prev = k ? S.rings[k - 1] : { x: P.x, z: P.z }; r.mesh.rotation.y = Math.atan2(r.x - prev.x, r.z - prev.z); });
    for (const def of m.people || []) addPerson(def);
    for (const f of m.fires || []) {
      const y = world.surface(f[0], f[1]).y;
      S.fires.push({ x: f[0], y, z: f[1], power: 1 });
    }
    for (const c of m.cargo || []) {
      const y = world.surface(c.from[0], c.from[1]).y;
      const crate = { def: c, x: c.from[0], y, z: c.from[1], done: false, mesh: crateMesh(), label: c.label };
      crate.zone = ringMesh(6, 0x50ff90);
      crate.zone.rotation.x = Math.PI / 2;
      S.crates.push(crate);
    }
    if (S.fires.length) { B.on = true; resetHang(); }
    S.light = game.environment.night > 0.6;
    if (!quiet) {
      game.hud.menu({ title: `Op ${i + 1}: ${m.name}`, text: `${m.brief}\n\nPay $${m.pay}. Par time ${Math.round(m.par / 60 * 10) / 10} min.`, close: false, items: [{ label: 'Take off' }] });
    }
  }
  function zoneOf(c) {
    if (c.def.ship) return world.shipPoint(c.def.ship, 0, c.def.along);
    return { x: c.def.to[0], z: c.def.to[1], y: world.surface(c.def.to[0], c.def.to[1]).y };
  }
  function missionComplete() {
    const M = S.mission, m = M.def;
    const stars = 1 + (M.time <= m.par ? 1 : 0) + (P.hull > 75 ? 1 : 0);
    const first = !S.save.stars[M.i];
    const pay = Math.round(m.pay * (first ? 1 : 0.4) * (0.7 + stars * 0.15));
    S.save.money += pay;
    S.save.stars[M.i] = Math.max(stars, S.save.stars[M.i] || 0);
    S.save.unlocked = Math.max(S.save.unlocked, Math.min(SR.MISSIONS.length - 1, M.i + 1));
    persist();
    game.audio.success();
    const i = M.i;
    clearJob();
    game.environment.setWeather('clear');
    const done = Object.keys(S.save.stars).length === SR.MISSIONS.length;
    game.hud.menu({
      title: `${m.name}: complete ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`,
      text: done && i === SR.MISSIONS.length - 1 ? `Dawn breaks over the Halcyon Isles. Every soul accounted for. Chief Aubry hands you the crew's old brass compass: "You're one of us now."\n\nEarned $${pay}.` : `Earned $${pay}. Total $${S.save.money}.`,
      close: false,
      items: [
        ...(i + 1 < SR.MISSIONS.length ? [{ label: `Next: ${SR.MISSIONS[i + 1].name}`, action: () => startMission(i + 1) }] : []),
        { label: 'Hangar (upgrades)', action: hangar },
        { label: 'Operations board', action: board },
        { label: 'Free flight' },
      ],
    });
  }
  function checkMission() {
    const M = S.mission;
    if (!M || M.i === undefined) return;
    if (S.rings.some((r) => !r.done) || S.people.some((p) => p.state !== 'safe') || S.fires.some((f) => f.power > 0) || S.crates.some((c) => !c.done)) return;
    if (M.def.land) {
      const pad = world.pads[M.def.land];
      if (!P.ground || Math.hypot(P.x - pad.x, P.z - pad.z) > pad.r) return;
    }
    missionComplete();
  }
  function board() {
    game.hud.menu({
      title: 'Operations board',
      text: `$${S.save.money}. Lives saved: ${S.save.saved}.`,
      items: [
        ...SR.MISSIONS.map((m, i) => ({ label: `${i + 1}. ${m.name}`, note: i > S.save.unlocked ? 'locked' : S.save.stars[i] ? '★'.repeat(S.save.stars[i]) : `$${m.pay}`, disabled: i > S.save.unlocked, action: () => startMission(i) })),
        { label: 'Hangar (upgrades)', action: hangar },
        ...(S.mission ? [{ label: 'Abandon and fly free', action: () => { clearJob(); game.environment.setWeather('clear'); respawn(); } }] : []),
      ],
    });
  }
  function hangar() {
    const items = SR.UPGRADES.map((u) => {
      const lv = up(u.id), price = u.price * (lv + 1);
      return { label: `${u.name} ${lv}/${u.max}: ${u.note}`, note: lv >= u.max ? 'max' : `$${price}`, disabled: lv >= u.max || S.save.money < price, action: () => { S.save.money -= price; S.save.up[u.id] = lv + 1; persist(); game.audio.cash(); hangar(); } };
    });
    SR.PAINTS.forEach((p, i) => {
      const own = S.save.owned.includes(i);
      items.push({ label: `Paint: ${p.name}`, note: S.save.paint === i ? 'fitted' : own ? 'owned' : `$${p.price}`, disabled: S.save.paint === i || (!own && S.save.money < p.price), action: () => { if (!own) { S.save.money -= p.price; S.save.owned.push(i); } S.save.paint = i; heli.setPaint(p); persist(); hangar(); } });
    });
    game.hud.menu({ title: 'Hangar', text: `$${S.save.money} to spend.`, items });
  }

  /* ---------------- flight ---------------- */
  function respawn() {
    const b = world.pads.base;
    Object.assign(P, { x: b.x, y: b.y, z: b.z, vx: 0, vy: 0, vz: 0, h: Math.PI / 2, yawRate: 0, pitch: 0, roll: 0, hull: 100, fuel: 100, ground: true });
    S.light = false;
    W.out = false; W.len = 0; W.load = null;
    resetHang();
  }
  function resetHang() {
    W.hook.set(P.x, P.y + 2, P.z); W.prev.copy(W.hook);
    B.pos.set(P.x, P.y, P.z); B.prev.copy(B.pos); B.fill = 0;
  }
  function controls() {
    const m = input.move, r = S.virtualRight || S.right;
    const k = (a, b) => (input.key(a) ? 1 : 0) - (input.key(b) ? 1 : 0);
    return {
      fwd: m.y, turn: m.x,
      strafe: clamp(r.x + k('KeyE', 'KeyQ'), -1, 1),
      lift: clamp(r.y + (input.down('up') ? 1 : 0) - (input.down('down') ? 1 : 0), -1, 1),
    };
  }
  function damage(n) {
    P.hull -= n * (1 - up('hull') * 0.2);
    game.audio.crash(Math.min(1, n / 40));
    game.hud.flash('#f33');
    if (P.hull > 0) return;
    const i = S.mission ? S.mission.i : null;
    clearJob();
    respawn();
    game.hud.menu({ title: 'Airframe lost', text: 'The crew got out. Kestrel 7 has been patched up at base.', close: false, items: [...(i === null || i === undefined ? [] : [{ label: 'Retry operation', action: () => startMission(i) }]), { label: 'Back to base' }] });
  }
  function fly(dt) {
    const c = controls();
    P.rpm = Math.min(1, P.rpm + dt / 2.5);
    const dry = P.fuel <= 0;
    const power = P.rpm > 0.85 && !dry ? 1 : 0;
    const carried = W.load && W.load.type === 'crate' ? 0.82 : 1 - B.fill * 0.14;

    /* heading: turning right lowers h (x axis points to the pilot's left) */
    const wantYaw = P.ground ? c.turn * 0.5 : c.turn * 1.35;
    P.yawRate += (-wantYaw * power - P.yawRate) * Math.min(1, dt * 5);
    P.h += P.yawRate * dt;

    const sn = Math.sin(P.h), cs = Math.cos(P.h);
    let vf = P.vx * sn + P.vz * cs, vr = -P.vx * cs + P.vz * sn;
    const vmax = (44 + up('engine') * 7) * carried;
    const airborne = !P.ground;
    /* the stabiliser asks for a tilt that gets to the speed you are pointing at */
    const wantF = airborne ? c.fwd * (c.fwd < 0 ? vmax * 0.45 : vmax) : 0;
    const wantR = airborne ? c.strafe * vmax * 0.4 : 0;
    const limit = 0.5 * carried;
    const tp = clamp(Math.atan(((wantF - vf) * 0.75 + wantF * 0.09) / G), -limit, limit) * power;
    const tr = clamp(Math.atan(((wantR - vr) * 0.9) / G), -limit, limit) * power;
    P.pitch += (tp - P.pitch) * Math.min(1, dt * 3.2);
    P.roll += (tr - P.roll) * Math.min(1, dt * 3.2);
    let af = G * Math.tan(P.pitch) - vf * 0.09, ar = G * Math.tan(P.roll) - vr * 0.05;

    /* wind and gusts push the airframe about */
    const m = S.mission && S.mission.def;
    const wind = (m && m.wind) || 1;
    const gust = 0.65 + 0.35 * Math.sin(S.t * 0.9) + (m && m.storm ? Math.sin(S.t * 2.7) * 0.5 : 0);
    S.wind.set(Math.cos(0.6 + Math.sin(S.t * 0.05)) * wind * gust, 0, Math.sin(0.6 + Math.sin(S.t * 0.05)) * wind * gust);
    /* auto-hover steadies the airframe while the winch is working */
    const hold = airborne ? 0.16 * (1 - up('gyro') * 0.35) * (W.out || W.load ? 0.3 : 1) : 0;

    P.vx += (sn * af - cs * ar + S.wind.x * hold) * dt;
    P.vz += (cs * af + sn * ar + S.wind.z * hold) * dt;

    assist(dt, c);

    let climb = (10 + up('engine') * 2.5) * carried;
    let wantVy = c.lift * climb;
    if (!power) wantVy = dry ? -6 : -3;
    if (m && m.storm && airborne) wantVy += Math.sin(S.t * 1.7) * Math.sin(S.t * 0.63) * 1.6 * (1 - up('gyro') * 0.35);
    /* ground cushion: the radar altimeter softens the last few metres over land */
    const under = world.surface(P.x, P.z, P.y);
    if (power && under.kind !== 'water') wantVy = Math.max(wantVy, -3 - Math.max(0, P.y - under.y) * 0.8);
    P.vy += (wantVy - P.vy) * Math.min(1, dt * 2.6);

    let nx = P.x + P.vx * dt, ny = P.y + P.vy * dt, nz = P.z + P.vz * dt;

    /* walls: something solid ahead that is taller than we are */
    const ahead = world.surface(nx, nz);
    const here = world.surface(P.x, P.z);
    if (ahead.y > ny + 1.6 && ahead.y > here.y + 1.6) {
      const speed = Math.hypot(P.vx, P.vz);
      if (speed > 7) damage((speed - 7) * 1.6);
      P.vx *= -0.3; P.vz *= -0.3;
      nx = P.x; nz = P.z;
      if (P.y < here.y) ny = here.y;
    }
    const surf = world.surface(nx, nz, Math.max(P.y, ny));
    if (surf.kind === 'water' && ny < 0.9) {
      /* flotation bags: you bounce off the sea, at a price */
      if (P.vy < -1) { damage(4 - P.vy); }
      ny = 0.9; P.vy = 2; P.vx *= 0.9; P.vz *= 0.9;
    }
    P.ground = false;
    if (ny <= surf.y && surf.kind !== 'water') {
      if (P.vy < -7) damage((-P.vy - 7) * 7);
      ny = surf.y;
      P.vy = Math.max(0, P.vy);
      P.ground = P.vy <= 0.4;
      const grip = Math.max(0, 1 - dt * 6);
      P.vx *= grip; P.vz *= grip;
      if (surf.kind === 'ship') {
        const id = Object.keys(world.ships).find((k) => Math.hypot(nx - world.ships[k].x, nz - world.ships[k].z) < world.ships[k].len);
        if (id) { const s = world.ships[id]; nx += Math.sin(s.h) * s.v * dt; nz += Math.cos(s.h) * s.v * dt; }
      }
    }
    const E = world.extent - 100;
    if (Math.abs(nx) > E || Math.abs(nz) > E) { game.hud.message('Edge of the patrol area: turn back.', 1.5); nx = clamp(nx, -E, E); nz = clamp(nz, -E, E); }
    P.x = nx; P.y = Math.min(420, ny); P.z = nz;

    /* fuel, refuel and repair */
    const pad = padUnder();
    if (P.ground && pad) {
      P.fuel = Math.min(100, P.fuel + dt * 14);
      P.hull = Math.min(100, P.hull + dt * 6);
    } else if (!P.ground) {
      const before = P.fuel;
      P.fuel = Math.max(0, P.fuel - dt * 0.15 * (1 - up('fuel') * 0.25) * (1 + (1 - carried)));
      if (before > 25 && P.fuel <= 25) game.hud.message('Fuel low. Land on any helipad to refuel.', 4);
    }
    if (dry && !pad && (P.ground || (surf.kind === 'water' && ny < 1.5))) {
      S.save.money = Math.max(0, S.save.money - 150);
      persist();
      respawn();
      game.hud.message('Out of fuel. The boat crew towed you home (−$150).', 5);
    }
  }
  /* winch assist: with the sticks nearly centred, ease the hook over whatever is close */
  function assist(dt, c) {
    if (!W.out || W.load || Math.abs(c.fwd) > 0.35 || Math.abs(c.strafe) > 0.35) return;
    for (const t of S.people.filter((p) => p.state === 'waiting').concat(S.crates.filter((q) => !q.done))) {
      const dx = t.x - W.hook.x, dz = t.z - W.hook.z;
      if (Math.hypot(dx, dz) > 9) continue;
      P.vx += dx * 0.5 * dt;
      P.vz += dz * 0.5 * dt;
      return;
    }
  }
  function padUnder() {
    for (const id in world.pads) {
      const p = world.pads[id];
      if (Math.hypot(P.x - p.x, P.z - p.z) < p.r && Math.abs(P.y - p.y) < 2) return p;
    }
    return null;
  }

  /* ---------------- hanging things: winch hook and bucket ---------------- */
  /* point on the airframe (local) in world space, ignoring the small tilt */
  function local(x, y, z, out) {
    const sn = Math.sin(P.h), cs = Math.cos(P.h);
    return out.set(P.x + x * cs + z * sn, P.y + y, P.z - x * sn + z * cs);
  }
  const anchor = new THREE.Vector3(), tmpV = new THREE.Vector3();
  /* verlet pendulum: never further than len from the anchor, rests on surfaces */
  function swing(pos, prev, from, len, dt, drag, rest) {
    const vx = (pos.x - prev.x) * (1 - drag * dt), vy = (pos.y - prev.y) * (1 - drag * dt), vz = (pos.z - prev.z) * (1 - drag * dt);
    prev.copy(pos);
    pos.x += vx + S.wind.x * 0.14 * dt * dt;
    pos.y += vy - G * dt * dt;
    pos.z += vz + S.wind.z * 0.14 * dt * dt;
    tmpV.copy(pos).sub(from);
    const d = tmpV.length();
    if (d > len) pos.copy(from).addScaledVector(tmpV, len / d);
    const s = world.surface(pos.x, pos.z, Math.max(pos.y, prev.y));
    if (s.kind !== 'water' && pos.y < s.y + rest) { pos.y = s.y + rest; prev.x = lerp(prev.x, pos.x, 0.2); prev.z = lerp(prev.z, pos.z, 0.2); }
  }
  function toggleWinch() {
    if (W.load && W.load.type === 'crate') { game.hud.message('Carrying cargo: fly it in and set it down, or press DROP.', 2.5); return; }
    if (W.load) return;
    if (P.ground) { game.hud.message('Take off before using the winch.', 2); return; }
    W.out = !W.out;
    if (W.out) { W.len = Math.max(W.len, 1); game.audio.tone(300, 0.15, 'square', 0.08, 520); }
  }
  function winch(dt) {
    local(-1.65, 2.6, 0.6, anchor);
    const speed = 7 + up('winch') * 3;
    const load = W.load;
    if (!W.out && !load && W.len <= 0.01) { W.hook.copy(anchor); W.prev.copy(anchor); return; }
    let want = 0;
    if (load && load.type === 'person') want = 0;
    else if (load) want = 10;
    else if (W.out) {
      /* pay out until the hook is just above whatever is below */
      const below = world.surface(W.hook.x, W.hook.z, P.y).y;
      want = clamp(anchor.y - below - 0.9, 2, maxCable());
    }
    W.len += clamp(want - W.len, -speed * dt, speed * dt);
    if (want === 0 && W.len < 0.2) W.len = 0;
    const hang = load && load.type === 'crate' ? 1.9 : 0.4;
    swing(W.hook, W.prev, anchor, Math.max(0.2, W.len), dt, 1.6, hang);

    if (load && load.type === 'person') {
      const p = load.ref;
      p.model.group.position.set(W.hook.x, W.hook.y - 1.5, W.hook.z);
      p.model.group.rotation.y = P.h;
      p.model.animate(dt, { mode: 'sit', speed: 0 });
      if (W.len < 1.2) {
        p.state = 'aboard';
        p.model.group.visible = false;
        S.aboard.push(p);
        W.load = null; W.out = false;
        game.audio.pickup();
        game.hud.message(`${p.name} is aboard (${S.aboard.length}/${seats()}). ${S.people.some((q) => q.state === 'waiting') && S.aboard.length < seats() ? '' : 'Land at a helipad.'}`, 3);
      }
      return;
    }
    if (load) return;
    if (!W.out) return;
    /* anything under the hook? */
    const slow = Math.hypot(P.vx, P.vz) < 7;
    let target = null;
    for (const p of S.people) {
      if (p.state === 'waiting' && Math.hypot(W.hook.x - p.x, W.hook.z - p.z) < 3.6 + up('winch') * 0.4 && Math.abs(W.hook.y - (p.y + 1.4)) < 3) target = { type: 'person', ref: p };
    }
    for (const c of S.crates) {
      if (!c.done && Math.hypot(W.hook.x - c.x, W.hook.z - c.z) < 3.6 && Math.abs(W.hook.y - (c.y + 1.8)) < 3) target = { type: 'crate', ref: c };
    }
    if (!target || !slow) { W.hold = 0; return; }
    if (target.type === 'person' && S.aboard.length >= seats()) { game.hud.message('Cabin full. Deliver your passengers first.', 2); return; }
    W.hold += dt;
    if (W.hold > 0.6) {
      W.hold = 0;
      W.load = target;
      if (target.type === 'person') target.ref.state = 'winching';
      game.audio.pickup();
      game.hud.message(target.type === 'person' ? `Hooked on: winching ${target.ref.name} up.` : `${target.ref.label} hooked. Climb to lift it.`, 3);
    }
  }
  function cargo(dt) {
    for (const c of S.crates) {
      const z = zoneOf(c);
      const carried = W.load && W.load.ref === c;
      if (carried) { c.x = W.hook.x; c.y = W.hook.y - 1.9; c.z = W.hook.z; }
      else if (c.done && c.def.ship) { c.x = z.x; c.z = z.z; c.y = z.y; }
      else {
        const s = world.surface(c.x, c.z, c.y);
        c.y = Math.max(s.y, c.y - 14 * dt);
      }
      c.mesh.position.set(c.x, c.y, c.z);
      c.mesh.rotation.y = P.h * (carried ? 1 : 0);
      c.zone.position.set(z.x, z.y + 0.5, z.z);
      c.zone.visible = !c.done;
      if (c.done) continue;
      const inZone = Math.hypot(c.x - z.x, c.z - z.z) < 6 && Math.abs(c.y - z.y) < 0.6;
      if (inZone && (!carried || Math.hypot(P.vx, P.vz) < 5)) {
        c.done = true;
        if (carried) { W.load = null; W.out = false; }
        if (c.def.ship) { c.x = z.x; c.z = z.z; }
        game.audio.success();
        game.hud.message(`${c.label} delivered.`, 3);
      }
    }
  }
  function drop() {
    if (W.load && W.load.type === 'crate') {
      W.load = null; W.out = false;
      game.audio.door();
      return;
    }
    if (!B.on) { game.hud.message('No water bucket fitted on this sortie.', 2); return; }
    if (B.fill < 0.15) { game.hud.message('Bucket empty. Hover low over the sea to fill it.', 2.5); return; }
    S.drops.push({ x: B.pos.x, y: B.pos.y, z: B.pos.z, vx: P.vx * 0.85, vy: Math.min(0, P.vy), vz: P.vz * 0.85, amount: B.fill });
    B.fill = 0;
    game.audio.burst(0.8, 900, 0.5);
  }
  function water(dt) {
    if (B.on) {
      local(0, 0.6, 0, anchor);
      swing(B.pos, B.prev, anchor, 10, dt, 1.4, 0.2);
      if (B.pos.y < 0.4 && world.height(B.pos.x, B.pos.z) < -0.5 && B.fill < 1) {
        B.fill = Math.min(1, B.fill + dt / (1.8 - up('bucket') * 0.6));
        if (B.fill === 1) { game.audio.pickup(); game.hud.message('Bucket full.', 2); }
      }
    }
    for (let i = S.drops.length - 1; i >= 0; i--) {
      const d = S.drops[i];
      d.vy -= G * dt;
      d.vx *= 1 - dt * 0.35; d.vz *= 1 - dt * 0.35;
      d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      fx.spray(d.x, d.y, d.z, d.vx, d.vy, d.vz, 3);
      const floor = world.surface(d.x, d.z, d.y - d.vy * dt).y;
      if (d.y > floor) continue;
      const reach = 13 + up('bucket') * 3;
      let hit = false;
      for (const f of S.fires) {
        const dist = Math.hypot(d.x - f.x, d.z - f.z);
        if (f.power > 0 && dist < reach && Math.abs(floor - f.y) < 8) {
          f.power = Math.max(0, f.power - d.amount * (1 + up('bucket') * 0.15) * (dist < reach * 0.6 ? 1 : 0.6));
          if (f.power < 0.1) f.power = 0;
          hit = true;
          game.hud.message(f.power ? 'Good hit. Keep going.' : 'Fire out!', 2.5);
        }
      }
      if (!hit && S.fires.length) game.hud.message('Missed the fire.', 1.5);
      for (let k = 0; k < 40; k++) fx.spray(d.x + (Math.random() - 0.5) * 10, floor + 0.5, d.z + (Math.random() - 0.5) * 10, 0, 3 + Math.random() * 4, 0, 1);
      S.drops.splice(i, 1);
    }
    /* fire scorches anyone who flies too low through it */
    for (const f of S.fires) {
      if (f.power > 0 && Math.hypot(P.x - f.x, P.z - f.z) < 8 && P.y - f.y < 7) { P.hull -= dt * 7; if (P.hull <= 0) damage(1); }
    }
  }
  function delivery() {
    if (!S.aboard.length || !P.ground || !padUnder()) return;
    const pad = padUnder();
    const n = S.aboard.length;
    for (const p of S.aboard) p.state = 'safe';
    S.aboard.length = 0;
    S.save.saved += n;
    if (S.mission && S.mission.free) { S.save.money += 350 * n; game.hud.message(`Callout complete. +$${350 * n}`, 4); clearJob(); }
    else game.hud.message(`${n} safe at ${pad.name}.`, 3);
    persist();
    game.audio.success();
  }

  /* in free flight, people now and then need help */
  function randomEvent(dt) {
    if (S.mission) return;
    S.event -= dt;
    if (S.event > 0) return;
    S.event = 120 + Math.random() * 90;
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * 7, r = 650 + Math.random() * 600, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (world.height(x, z) > -8) continue;
      S.mission = { free: true, time: 0, def: { name: 'Distress call', wind: 3 } };
      addPerson({ x, z, name: 'A swimmer' });
      game.hud.message('Distress call! A swimmer is in the water. Follow the marker.', 5);
      game.audio.horn();
      return;
    }
  }

  /* ---------------- where to go next ---------------- */
  function objective() {
    const M = S.mission;
    const pads = Object.values(world.pads);
    const nearestPad = () => pads.reduce((a, b) => (Math.hypot(a.x - P.x, a.z - P.z) < Math.hypot(b.x - P.x, b.z - P.z) ? a : b));
    const near = (list) => list.reduce((a, b) => (Math.hypot(a.x - P.x, a.z - P.z) < Math.hypot(b.x - P.x, b.z - P.z) ? a : b));
    if (!M) return { text: 'Free flight. Press OPS for operations.', at: P.fuel < 30 ? nearestPad() : null };
    const ring = S.rings.find((r) => !r.done);
    if (ring) return { text: `Fly through ring ${S.rings.indexOf(ring) + 1}/${S.rings.length}`, at: ring };
    const carried = W.load && W.load.type === 'crate' && W.load.ref;
    if (carried) { const z = zoneOf(carried); return { text: `Set the ${carried.label.toLowerCase()} down in the green ring`, at: z }; }
    const crate = S.crates.find((c) => !c.done);
    if (crate) return { text: `Hook the ${crate.label.toLowerCase()} with WINCH`, at: crate };
    const burning = S.fires.filter((f) => f.power > 0);
    if (burning.length) {
      if (B.fill < 0.15 && !S.drops.length) {
        /* nearest open water */
        let best = null;
        for (let r = 40; r <= 900 && !best; r += 40) for (let a = 0; a < 24 && !best; a++) {
          const x = burning[0].x + Math.cos((a / 24) * 6.283) * r, z = burning[0].z + Math.sin((a / 24) * 6.283) * r;
          if (world.height(x, z) < -6) best = { x, y: 0, z };
        }
        return { text: 'Fill the bucket: hover low over the sea', at: best };
      }
      return { text: `Drop water on the fire (${burning.length} left)`, at: near(burning) };
    }
    const waiting = S.people.filter((p) => p.state === 'waiting' || p.state === 'winching');
    if (waiting.length && S.aboard.length < seats()) return { text: `Winch up ${near(waiting).name} (${waiting.length} waiting)`, at: near(waiting) };
    if (S.aboard.length) return { text: `Land at a helipad (${S.aboard.length} aboard)`, at: nearestPad() };
    if (M.def.land) return { text: 'Land on the base pad', at: world.pads[M.def.land] };
    return { text: M.def.name, at: null };
  }

  /* ---------------- simulation ---------------- */
  function update(dt) {
    S.t += dt;
    const env = game.environment;
    if (S.mission && S.mission.i !== undefined) { env.time = S.mission.def.time; S.mission.time += dt; }
    world.update(dt);
    if (input.pressed('winch')) toggleWinch();
    if (input.pressed('drop')) drop();
    if (input.pressed('cam')) { S.cam = (S.cam + 1) % MODES.length; game.hud.message(['Chase camera', 'Cockpit camera', 'Winch camera'][S.cam], 1.2); }
    if (input.pressed('light')) S.light = !S.light;
    if (input.pressed('ops')) { board(); return; }
    fly(dt);
    for (const p of S.people) if (p.state === 'waiting') placePerson(p, dt);
    winch(dt);
    cargo(dt);
    water(dt);
    delivery();
    for (const r of S.rings) {
      const next = S.rings.find((q) => !q.done);
      if (r === next && Math.hypot(P.x - r.x, P.y + 1.8 - r.y, P.z - r.z) < 11) { r.done = true; r.mesh.visible = false; game.audio.pickup(); }
      r.mesh.material.color.set(r === next ? 0xffd24a : 0x66ccff);
    }
    randomEvent(dt);
    checkMission();

    /* sound */
    game.audio.engine(P.rpm > 0.05, 0.15 + P.rpm * 0.25 + Math.abs(controls().lift) * 0.15, 'sports');
    S.thump = (S.thump || 0) - dt * P.rpm;
    if (S.thump <= 0) { S.thump = 0.105; game.audio.burst(0.07, 210, 0.22 * P.rpm); }
    game.audio.rain(env.rainAmount * 0.8);
    if (S.mission && S.mission.def.storm && Math.random() < dt / 7) { game.hud.flash('#dfe8ff'); game.audio.burst(1.6, 180, 0.7); }

    hud();
    camera(dt);
  }

  let arrowEl = null, lastObj = null;
  function hud() {
    const o = objective();
    lastObj = o;
    const alt = Math.max(0, P.y - world.surface(P.x, P.z, P.y).y);
    game.hud.objective(o.text);
    game.hud.money(S.save.money);
    game.hud.health(P.hull, 100);
    game.hud.info(`Fuel ${Math.ceil(P.fuel)}%  Seats ${S.aboard.length}/${seats()}${B.on ? `\nWater ${Math.round(B.fill * 100)}%` : ''}`);
    game.hud.stats(`${Math.round(Math.hypot(P.vx, P.vz) * 3.6)} km/h\n${Math.round(alt)} m above`);
    const M = S.mission;
    game.hud.timer(M && M.i !== undefined ? `${(M.time / 60) | 0}:${String((M.time % 60) | 0).padStart(2, '0')}` : null);
    game.hud.clock(game.environment.clock());
    if (o.at) {
      const dx = o.at.x - P.x, dz = o.at.z - P.z, d = Math.hypot(dx, dz);
      /* bearing relative to the nose, clockwise on screen */
      const rel = angleDiff(P.h, Math.atan2(dx, dz));
      arrowEl.style.display = '';
      arrowEl.firstChild.style.transform = `rotate(${rel}rad)`;
      const dy = (o.at.y || 0) - P.y;
      arrowEl.lastChild.textContent = `${d > 950 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m'}${d < 80 ? `  ${dy < 0 ? '↓' : '↑'}${Math.abs(Math.round(dy))} m` : ''}`;
    } else arrowEl.style.display = 'none';
    const pad = padUnder();
    let tip = null;
    if (P.ground && pad && P.fuel < 99) tip = 'Refuelling and repairing…';
    else if (P.ground && S.t < 600 && !S.aboard.length && S.mission) tip = game.touch ? 'Right stick up: take off' : 'Space: take off';
    else if (!P.ground && o.at && !W.out && !W.load && Math.hypot(o.at.x - P.x, o.at.z - P.z) < 25 && (S.people.some((p) => p.state === 'waiting') || S.crates.some((c) => !c.done))) tip = game.touch ? 'Slow down and tap WINCH' : 'Slow down and press F';
    else if (W.out && !W.load) tip = 'Keep the hook on target and hold steady';
    else if (B.on && B.fill > 0.5 && o.at && Math.hypot(o.at.x - P.x, o.at.z - P.z) < 30) tip = game.touch ? 'Tap DROP' : 'Press G to drop';
    game.hud.prompt(tip);
    input.show(['winch', 'drop', 'cam', 'light', 'ops']);
  }

  /* ---------------- camera ---------------- */
  const look = { yaw: 0, pitch: 0, zoom: 1, idle: 0 };
  const camAt = new THREE.Vector3(), camTo = new THREE.Vector3(), camPos = new THREE.Vector3();
  function camera(dt) {
    const l = input.takeLook(), cam = game.camera;
    look.yaw -= l.x * 0.005;
    look.pitch = clamp(look.pitch + l.y * 0.004, -0.5, 1.1);
    look.zoom = clamp(look.zoom + input.takeZoom() * 0.12, 0.6, 2.4);
    if (l.x || l.y) look.idle = 0; else look.idle += dt;
    if (look.idle > 2.5) { const k = Math.min(1, dt * 1.5); look.yaw = angleDiff(look.yaw, 0) * (1 - k); look.pitch *= 1 - k; }
    const mode = MODES[S.cam];
    heli.group.position.set(P.x, P.y, P.z);
    heli.group.rotation.y = P.h;
    heli.tilt.rotation.set(P.pitch, 0, P.roll * 1.15);
    heli.setCockpit(mode === 'cockpit');
    heli.fitPanel(game.portrait);
    heli.rotor.visible = mode !== 'winch';
    if (mode === 'cockpit') {
      heli.group.updateMatrixWorld(true);
      camPos.set(-0.45, 2.12, 1.55);
      heli.tilt.localToWorld(camPos);
      cam.position.copy(camPos);
      const yaw = P.h + look.yaw, pitch = -look.pitch - (game.portrait ? 0.34 : 0.13) - P.pitch * 0.6;
      camTo.set(camPos.x + Math.sin(yaw) * Math.cos(pitch), camPos.y + Math.sin(pitch), camPos.z + Math.cos(yaw) * Math.cos(pitch));
      cam.up.set(0, 1, 0).applyAxisAngle(camAt.copy(camTo).sub(camPos).normalize(), P.roll * 0.7);
      cam.lookAt(camTo);
    } else if (mode === 'winch') {
      cam.up.set(Math.sin(P.h), 0, Math.cos(P.h));
      /* a belly camera beside the winch, looking down the cable */
      local(-2.6, 2.2 + (look.zoom - 1) * 10, -3.5 * look.zoom, camTo);
      cam.position.copy(camTo);
      local(-1.6, -12, 1.2, camTo);
      cam.lookAt(camTo);
    } else {
      cam.up.set(0, 1, 0);
      const dist = (game.portrait ? 21 : 16.5) * look.zoom;
      const yaw = P.h + look.yaw, el = 0.24 + look.pitch;
      camTo.set(P.x - Math.sin(yaw) * Math.cos(el) * dist, P.y + 2 + Math.sin(el) * dist, P.z - Math.cos(yaw) * Math.cos(el) * dist);
      const floor = world.surface(camTo.x, camTo.z).y + 1.5;
      if (camTo.y < floor) camTo.y = floor;
      cam.position.copy(camTo);
      cam.lookAt(P.x + Math.sin(yaw) * 5, P.y + 1.8, P.z + Math.cos(yaw) * 5);
    }
    if (S.mission && S.mission.def.storm) cam.position.y += Math.sin(S.t * 13) * 0.04;
    game.focus.set(P.x, world.surface(P.x, P.z, P.y).y, P.z);
  }

  /* ---------------- particles and drawing-only visuals ---------------- */
  function createFx() {
    const MAX = game.touch ? 900 : 1800;
    const make = (additive) => {
      const pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 4), size = new Float32Array(MAX);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('tint', new THREE.BufferAttribute(col, 4));
      g.setAttribute('size', new THREE.BufferAttribute(size, 1));
      const m = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        uniforms: { scale: { value: 500 } },
        vertexShader: 'attribute float size; attribute vec4 tint; varying vec4 c; uniform float scale; void main(){ c = tint; vec4 p = modelViewMatrix * vec4(position,1.0); gl_PointSize = min(380.0, size * scale / max(1.0, -p.z)); gl_Position = projectionMatrix * p; }',
        fragmentShader: 'varying vec4 c; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = c.a * (1.0 - smoothstep(0.2, 1.0, d)); if (a < 0.01) discard; gl_FragColor = vec4(c.rgb, a); }',
      });
      const pts = new THREE.Points(g, m);
      pts.frustumCulled = false;
      game.scene.add(pts);
      const list = [];
      return {
        add(p) { if (list.length < MAX) list.push(p); },
        tick(dt) {
          let n = 0;
          for (let i = list.length - 1; i >= 0; i--) {
            const p = list[i];
            p.t += dt;
            if (p.t >= p.life) { list[i] = list[list.length - 1]; list.pop(); continue; }
            p.vy -= (p.g || 0) * dt;
            p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
            const k = p.t / p.life;
            pos.set([p.x, p.y, p.z], n * 3);
            col.set([p.c[0], p.c[1], p.c[2], p.a * (1 - k)], n * 4);
            size[n] = p.s * (1 + k * (p.grow || 0));
            n++;
          }
          g.setDrawRange(0, n);
          for (const k in g.attributes) g.attributes[k].needsUpdate = true;
          m.uniforms.scale.value = game.renderer.domElement.height * 0.75;
        },
      };
    };
    const soft = make(false), glow = make(true);
    const rnd = (a) => (Math.random() - 0.5) * a;

    const rainN = game.touch ? 900 : 1800, rp = new Float32Array(rainN * 6);
    const seeds = Array.from({ length: rainN }, () => [rnd(70), rnd(44), rnd(70)]);
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rp, 3));
    const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xbcd4ee, transparent: true, opacity: 0.38 }));
    rain.frustumCulled = false;
    rain.visible = false;
    game.scene.add(rain);

    return {
      spray(x, y, z, vx, vy, vz, n) {
        for (let i = 0; i < n; i++) soft.add({ x: x + rnd(2), y: y + rnd(2), z: z + rnd(2), vx: vx * 0.8 + rnd(5), vy: vy * 0.7 + rnd(4), vz: vz * 0.8 + rnd(5), g: 9, t: 0, life: 0.9 + Math.random() * 0.5, s: 1.3, grow: 2, c: [0.75, 0.88, 0.97], a: 0.75 });
      },
      fire(f) {
        const k = f.power;
        for (let i = 0; i < 3; i++) glow.add({ x: f.x + rnd(9 * k), y: f.y + 0.5, z: f.z + rnd(9 * k), vx: rnd(1.4), vy: 3 + Math.random() * 5, vz: rnd(1.4), t: 0, life: 0.5 + Math.random() * 0.6, s: 3.5 * k + 1, grow: -0.6, c: [1, 0.35 + Math.random() * 0.35, 0.06], a: 0.9 });
        if (Math.random() < 0.35) soft.add({ x: f.x + rnd(6), y: f.y + 6, z: f.z + rnd(6), vx: S.wind.x * 0.6 + rnd(1), vy: 5 + rnd(2), vz: S.wind.z * 0.6 + rnd(1), t: 0, life: 7, s: 5, grow: 4, c: [0.08, 0.08, 0.09], a: 0.55 * k });
      },
      flare(x, y, z) { soft.add({ x, y, z, vx: rnd(0.5) + S.wind.x * 0.2, vy: 2.5, vz: rnd(0.5) + S.wind.z * 0.2, t: 0, life: 3.5, s: 1.2, grow: 4, c: [0.95, 0.3, 0.2], a: 0.5 }); },
      wash(x, y, z, water, k) {
        const a = Math.random() * 7, r = 4 + Math.random() * 3;
        soft.add({ x: x + Math.cos(a) * r, y: y + 0.4, z: z + Math.sin(a) * r, vx: Math.cos(a) * 9, vy: 1 + Math.random() * 2, vz: Math.sin(a) * 9, g: 3, t: 0, life: 0.9, s: 1.5, grow: 2.5, c: water ? [0.8, 0.9, 0.96] : [0.62, 0.55, 0.43], a: 0.35 * k });
      },
      tick(dt) { soft.tick(dt); glow.tick(dt); },
      rain(dt, amount) {
        rain.visible = amount > 0.02;
        if (!rain.visible) return;
        const cam = game.camera.position;
        const wrap = (v, s) => ((v % s) + s) % s - s / 2;
        seeds.forEach((s, i) => {
          s[1] -= dt * 32;
          s[0] += S.wind.x * dt;
          const x = cam.x + wrap(s[0], 70), y = cam.y + wrap(s[1], 44), z = cam.z + wrap(s[2], 70);
          rp.set([x, y, z, x - S.wind.x * 0.03, y + 0.9, z - S.wind.z * 0.03], i * 6);
        });
        rainGeo.attributes.position.needsUpdate = true;
      },
    };
  }

  /* cables, bucket, markers */
  let cable, bucketMesh, bucketLine, hookMesh, marker, impact;
  function createRigging() {
    const line = () => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0x15171a }));
      l.frustumCulled = false;
      game.scene.add(l);
      return l;
    };
    cable = line();
    bucketLine = line();
    hookMesh = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.09, 8, 16), new THREE.MeshStandardMaterial({ color: 0xffd024, emissive: 0x664a00, roughness: 0.4, metalness: 0.5 }));
    hookMesh.castShadow = true;
    bucketMesh = new THREE.Group();
    const bag = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.75, 1.6, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0xe0561a, roughness: 0.6, side: THREE.DoubleSide }));
    bag.castShadow = true;
    const inside = new THREE.Mesh(new THREE.CircleGeometry(1.02, 16).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2a78a8, roughness: 0.1, metalness: 0.4 }));
    bucketMesh.add(bag, inside);
    marker = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 120, 10, 1, true).translate(0, 60, 0), new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
    impact = new THREE.Mesh(new THREE.RingGeometry(5, 6, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x66d8ff, transparent: true, opacity: 0.7, depthWrite: false }));
    game.scene.add(hookMesh, bucketMesh, marker, impact);
  }
  function setLine(l, a, b) {
    const p = l.geometry.attributes.position;
    p.setXYZ(0, a.x, a.y, a.z);
    p.setXYZ(1, b.x, b.y, b.z);
    p.needsUpdate = true;
  }
  let mapTick = 0;
  function frame(dt) {
    const env = game.environment, storm = !!(S.mission && S.mission.def.storm);
    heli.animate(dt, P.rpm, S.t);
    heli.light(S.light);
    world.frame(dt, S.t, storm, game.camera.position);
    world.windsock.rotation.y = Math.atan2(S.wind.x, S.wind.z) - 0;
    const out = W.len > 0.05;
    cable.visible = hookMesh.visible = out;
    if (out) {
      local(-1.65, 2.6, 0.6, anchor);
      setLine(cable, anchor, W.hook);
      hookMesh.position.copy(W.hook);
      hookMesh.rotation.y = P.h;
    }
    bucketLine.visible = bucketMesh.visible = impact.visible = B.on;
    if (B.on) {
      local(0, 0.6, 0, anchor);
      setLine(bucketLine, anchor, B.pos);
      bucketMesh.position.copy(B.pos);
      bucketMesh.children[1].position.y = -0.7 + B.fill * 1.35;
      bucketMesh.children[1].visible = B.fill > 0.05;
      /* where the water would land if released now */
      const floor = world.surface(B.pos.x, B.pos.z, B.pos.y).y;
      const t = Math.sqrt(Math.max(0, (2 * (B.pos.y - floor)) / G));
      impact.position.set(B.pos.x + P.vx * 0.85 * t * 0.8, floor + 0.6, B.pos.z + P.vz * 0.85 * t * 0.8);
      impact.visible = B.fill > 0.15;
    }
    marker.visible = !!(lastObj && lastObj.at) && Math.hypot(lastObj.at.x - P.x, lastObj.at.z - P.z) > 25;
    if (marker.visible) marker.position.set(lastObj.at.x, lastObj.at.y || 0, lastObj.at.z);
    if (dt > 0) {
      for (const f of S.fires) if (f.power > 0) fx.fire(f);
      for (const p of S.people) {
        const dark = env.night > 0.4 || env.rainAmount > 0.5;
        p.flare.visible = p.state === 'waiting';
        p.flare.scale.setScalar((dark ? 2.6 : 1.6) * (1 + Math.sin(S.t * 20) * 0.15));
        if (p.state === 'waiting' && Math.random() < dt * 8) fx.flare(p.x, p.y + 2.6, p.z);
      }
      const s = world.surface(P.x, P.z, P.y);
      const alt = P.y - s.y;
      if (P.rpm > 0.6 && alt < 18) for (let i = 0; i < 3; i++) fx.wash(P.x, s.y, P.z, s.kind === 'water', 1 - alt / 18);
    }
    fx.tick(dt);
    fx.rain(dt, env.rainAmount);
    if (MODES[S.cam] === 'cockpit' && (mapTick & 3) === 0) {
      heli.panel({ alt: P.y, speed: Math.hypot(P.vx, P.vz), fuel: P.fuel, hull: Math.max(0, P.hull), pitch: P.pitch, roll: P.roll, heading: P.h, vs: P.vy, rpm: P.rpm, load: S.aboard.length + '/' + seats() });
    }
    if (game.started && (mapTick++ % 4) === 0) {
      const blips = [];
      for (const id in world.pads) blips.push({ x: world.pads[id].x, z: world.pads[id].z, color: '#e8eefc', r: 5 });
      for (const p of S.people) if (p.state === 'waiting') blips.push({ x: p.x, z: p.z, color: '#ff4a4a', r: 7, edge: true });
      for (const f of S.fires) if (f.power > 0) blips.push({ x: f.x, z: f.z, color: '#ff9a1a', r: 7, edge: true });
      if (lastObj && lastObj.at) blips.push({ x: lastObj.at.x, z: lastObj.at.z, color: '#ffd24a', r: 7, edge: true });
      game.hud.drawMinimap({ base: world.map, bounds: world.bounds, x: P.x, z: P.z, heading: P.h, range: 900, blips, route: lastObj && lastObj.at ? [P, lastObj.at] : null });
    }
  }
  function bigMap() {
    if (!game.started) return;
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d'), E = world.extent, px = (v) => ((v + E) / (E * 2)) * 512;
    g.drawImage(world.map, 0, 0);
    g.font = '700 13px system-ui';
    g.textAlign = 'center';
    g.strokeStyle = '#000';
    g.lineWidth = 3;
    g.fillStyle = '#fff';
    const label = (t, x, z) => { g.strokeText(t, px(x), px(z)); g.fillText(t, px(x), px(z)); };
    for (const s of world.islands) label(s.name, s.x, s.z - s.r * 0.5);
    for (const id in world.pads) label('⊕', world.pads[id].x, world.pads[id].z);
    g.fillStyle = '#ffd24a';
    label('▲ you', P.x, P.z);
    game.hud.menu({ title: 'Halcyon Isles', canvas: c });
  }

  function rightStick() {
    const el = document.createElement('div');
    el.className = 'e3d-stick sr-right' + (game.touch ? '' : ' e3d-hidden');
    const knob = document.createElement('i'), label = document.createElement('span');
    label.className = 'sr-stick-label';
    label.textContent = 'UP / SLIDE';
    el.append(knob, label);
    game.ui.appendChild(el);
    let id = null;
    const move = (e) => {
      const r = el.getBoundingClientRect(), max = r.width * 0.36;
      let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      const l = Math.hypot(dx, dy);
      if (l > max) { dx *= max / l; dy *= max / l; }
      knob.style.transform = `translate(${dx}px,${dy}px)`;
      const dead = (v) => (Math.abs(v) < 0.18 ? 0 : v);
      S.right.x = dead(dx / max);
      S.right.y = dead(-dy / max);
    };
    const end = (e) => { if (e.pointerId === id) { id = null; S.right.x = S.right.y = 0; knob.style.transform = ''; } };
    el.addEventListener('pointerdown', (e) => { game.audio.init(); id = e.pointerId; el.setPointerCapture(id); move(e); });
    el.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('lostpointercapture', end);
  }

  E3D.create({
    id: 'sky-rescue',
    title: 'Sky Rescue',
    subtitle: 'Fly Kestrel 7 for the Halcyon Isles rescue service: winch, firefight and haul through sun, night and storm.',
    buttons: [
      { id: 'winch', label: 'WINCH', keys: ['KeyF'] },
      { id: 'drop', label: 'DROP', keys: ['KeyG'] },
      { id: 'cam', label: 'CAM', keys: ['KeyC'] },
      { id: 'light', label: 'LIGHT', keys: ['KeyL'] },
      { id: 'ops', label: 'OPS', keys: ['KeyM', 'Tab'] },
      { id: 'up', label: 'UP', keys: ['Space'], touch: false },
      { id: 'down', label: 'DOWN', keys: ['ShiftLeft', 'ShiftRight', 'KeyX'], touch: false },
    ],
    environment: { time: 9.5, dayLength: 2400, fogFar: 2300, shadowRadius: 45 },
    help: {
      keys: [['W / S', 'Fly forward / back'], ['A / D', 'Turn'], ['Q / E', 'Slide left / right'], ['Space / Shift', 'Climb / descend'], ['F', 'Winch down / up'], ['G', 'Drop water or cargo'], ['C', 'Camera: chase, cockpit, winch'], ['L', 'Searchlight'], ['M', 'Operations board'], ['Drag / wheel', 'Look around / zoom']],
      touch: [['Left stick', 'Forward, back and turn'], ['Right stick', 'Climb, descend and slide'], ['WINCH', 'Lower the hook; it grabs when steady'], ['DROP', 'Release water or cargo'], ['CAM', 'Chase, cockpit or winch view'], ['OPS', 'Operations and hangar'], ['Drag screen', 'Look around']],
    },
    init(g) {
      game = g;
      input = g.input;
      /* the core's rain stays near sea level, so this game draws its own */
      for (const o of g.scene.children.filter((c) => c.isLineSegments)) g.scene.remove(o);
      g.camera.near = 0.15;
      g.camera.far = 6000;
      g.camera.updateProjectionMatrix();
      g.debug.state = S;
      g.debug.startMission = startMission;
      flareTex = E3D.textures.glow('rgba(255,255,255,1)');
      world = SR.world = SR.createWorld(g);
      load();
      heli = SR.heli = SR.createHeli(SR.PAINTS[S.save.paint] || SR.PAINTS[0]);
      g.scene.add(heli.group);
      fx = createFx();
      createRigging();
      rightStick();
      arrowEl = document.createElement('div');
      arrowEl.className = 'sr-arrow';
      arrowEl.style.display = 'none';
      arrowEl.append(document.createElement('b'), document.createElement('span'));
      arrowEl.firstChild.textContent = '▲';
      g.ui.insertBefore(arrowEl, g.ui.firstChild);
      g.hud.map.addEventListener('click', bigMap);
      /* keep shadows under a helicopter that flies high over hills */
      const env = g.environment, base = env.frame;
      env.frame = (dt) => {
        base(dt);
        env.sun.target.position.y = g.focus.y;
        env.sun.position.y += g.focus.y;
        env.sun.position.sub(env.sun.target.position).multiplyScalar(1.6).add(env.sun.target.position);
        env.sun.target.updateMatrixWorld();
        const cam = env.sun.shadow.camera;
        if (cam.far !== 600) { cam.far = 600; cam.updateProjectionMatrix(); }
        for (const o of g.scene.children) if (o.isPointLight) o.intensity = 0;
      };
      respawn();
      world.update(0);
    },
    hasSave: () => !!game.store.get('save', null),
    onReset() { game.store.remove('save'); },
    onStart() {
      load();
      heli.setPaint(SR.PAINTS[S.save.paint] || SR.PAINTS[0]);
      clearJob();
      S.cam = 0; S.t = 0; S.event = 100; P.rpm = 0.3; S.virtualRight = null;
      look.yaw = look.pitch = 0; look.zoom = 1;
      respawn();
      const next = Object.keys(S.save.stars).length >= SR.MISSIONS.length ? null : S.save.unlocked;
      if (next !== null) startMission(next);
      camera(0);
      hud();
    },
    pauseItems: () => [{ label: 'Operations board', action: board }, { label: 'Hangar', action: hangar }],
    update,
    frame,
    attract(t) {
      P.rpm = 1;
      const b = world.pads.base;
      P.y = b.y + 14 + Math.sin(t * 0.8) * 0.8;
      P.h = 0.9;
      heli.group.position.set(P.x, P.y, P.z);
      heli.group.rotation.y = P.h;
      heli.animate(0.016, 1, t);
      const a = t * 0.12 + 2.4;
      game.camera.up.set(0, 1, 0);
      game.camera.position.set(P.x + Math.sin(a) * 20, P.y + 5, P.z + Math.cos(a) * 20);
      game.camera.lookAt(P.x, P.y - (game.portrait ? 5 : 1), P.z);
      game.focus.set(b.x, b.y, b.z);
      S.t = t;
      world.update(0.016);
    },
    selfTest: (g) => SR.selfTest(g, { S, world, camera, startMission, local, seats, zoneOf, hangar, board }),
  });
})();
