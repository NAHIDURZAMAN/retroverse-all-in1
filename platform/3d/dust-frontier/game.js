/* Dust Frontier: rider, horse, camera, shooting, people, animals and the game loop */
'use strict';

(function () {
  const THREE = window.THREE, E3D = window.E3D, DF = window.DF;
  const { clamp, lerp, angleDiff, rng } = E3D;
  const M = DF.Missions, Jobs = DF.Jobs, PLACES = DF.PLACES;

  const GUNS = {
    revolver: { name: 'Reed revolver', kind: 'pistol', mag: 6, dmg: 34, rate: 0.45, reload: 2, spread: 0.012, recoil: 0.06, range: 90, sound: 'pistol' },
    rifle: { name: 'Long repeater', kind: 'sniper', mag: 8, dmg: 70, rate: 0.9, reload: 2.6, spread: 0.003, recoil: 0.085, range: 260, sound: 'rifle' },
  };
  const HATS = [['Tan stockman', 0xa9824f], ['Black gambler', 0x17130f], ['White planter', 0xe8dfc8], ['Red felt', 0x7a2a22]];
  const SHIRTS = [['Faded indigo', 0x35547a], ['Rust red', 0x8c3d28], ['Sage green', 0x5f7050], ['Bone white', 0xd9cfb8], ['Black', 0x211d1c]];
  const COATS = [['Chestnut', 0x7a4326], ['Black', 0x201a17], ['Grey', 0x9d9891], ['Palomino', 0xc99a52], ['Bay', 0x5a2c17]];
  const CACHES = [[292, -225], [-362, -38], [172, 296], [-38, -372], [335, 20]];
  const SEASON = ['clear', 'clear', 'clear', 'fog', 'clear', 'rain'];

  let game, world, input, hud, audio, scene;
  const P = { x: -200, y: 0, z: 124, h: 1.8, yaw: 1.8, pitch: -0.12, vy: 0, jy: 0 };
  const H = { x: -202, z: 128, y: 0, h: 1.6, speed: 0, jy: 0, vy: 0 };
  let hero, horse, heroKey = '';
  const S = { foes: [], deer: [], cows: [], folk: [], bottles: [], givers: [], fx: [], god: false };
  const V = () => new THREE.Vector3();
  const tmp = V(), aim = V(), camPos = V();
  let random = rng(9);
  let marker, markerRing;

  /* ---------------- save ---------------- */
  function freshSave() {
    return { money: 20, mission: 0, weapons: {}, current: null, pelts: 0, tonics: 1, caches: [], hat: 0, shirt: 0, coat: 0, hats: [0], upgrades: {}, jobs: 0, time: 8.5, day: 1, x: -200, z: 124 };
  }
  function save() {
    if (!P.weapons) return;
    game.store.set('save', {
      money: Math.round(P.money), mission: M.progress, weapons: P.weapons, current: P.current, pelts: P.pelts, tonics: P.tonics,
      caches: P.caches, hat: P.hat, shirt: P.shirt, coat: P.coat, hats: P.hats, upgrades: P.upgrades, jobs: Jobs.count,
      time: game.environment.time, day: game.environment.day, x: Math.round(P.x), z: Math.round(P.z),
    });
  }
  function load() {
    const d = Object.assign(freshSave(), game.store.get('save', {}));
    Object.assign(P, { money: d.money, weapons: JSON.parse(JSON.stringify(d.weapons)), current: d.current, pelts: d.pelts, tonics: d.tonics, caches: d.caches.slice(), hat: d.hat, shirt: d.shirt, coat: d.coat, hats: d.hats.slice(), upgrades: Object.assign({}, d.upgrades) });
    M.progress = d.mission;
    M.active = null;
    Jobs.active = null;
    Jobs.count = d.jobs;
    game.environment.time = d.time;
    game.environment.day = d.day;
    P.x = d.x;
    P.z = d.z;
  }

  /* ---------------- figures ---------------- */
  function dressHero() {
    const key = P.hat + ':' + P.shirt;
    if (key !== heroKey) {
      if (hero) scene.remove(hero.group);
      hero = DF.westerner({ shirt: SHIRTS[P.shirt][1], pants: 0x4a4038, hair: 0x3a2314, hairStyle: 'bun', skin: 0xb97f58, hat: HATS[P.hat][1], mask: undefined });
      scene.add(hero.group);
      heroKey = key;
    }
    hero.hold(P.current ? GUNS[P.current].kind : null);
  }
  function makeHorse() {
    if (horse) scene.remove(horse.group);
    horse = DF.animal('horse', COATS[P.coat][1]);
    scene.add(horse.group);
  }
  function removeAll(list, keep) {
    for (let i = list.length - 1; i >= 0; i--) {
      if (keep && keep(list[i])) continue;
      scene.remove(list[i].model ? list[i].model.group : list[i].mesh);
      list.splice(i, 1);
    }
  }

  /* ---------------- money, health, weapons ---------------- */
  function message(text, seconds) { hud.message(text, seconds || 3); }
  function reward(n, why) {
    P.money += n;
    audio.success();
    message(`${why}  +$${n}`, 4);
    save();
  }
  function spend(n) {
    if (P.money < n) { message('Not enough money.', 2); return false; }
    P.money -= n;
    audio.cash();
    return true;
  }
  const magSize = (id) => GUNS[id].mag + (id === 'rifle' && P.upgrades.tube ? 4 : 0);
  function giveWeapon(id, ammo) {
    const w = P.weapons[id] || (P.weapons[id] = { mag: GUNS[id].mag, reserve: 0 });
    w.mag = magSize(id);
    w.reserve = Math.max(w.reserve, ammo);
    select(id);
  }
  function topUp(id, n) { const w = P.weapons[id]; if (w && w.mag + w.reserve === 0) w.reserve = n; }
  function supply() {
    for (const id of Object.keys(P.weapons)) { const w = P.weapons[id]; w.reserve = Math.max(w.reserve, id === 'revolver' ? 36 : 24); }
    P.health = P.maxHealth;
  }
  function select(id) {
    if (id && !P.weapons[id]) return;
    P.current = id;
    P.reload = 0;
    P.cool = 0.25;
    if (hero) hero.hold(id ? GUNS[id].kind : null);
  }
  function swap() {
    const list = [null, ...Object.keys(GUNS).filter((g) => P.weapons[g])];
    if (list.length === 1) { message('You have no gun yet. Tobias at your camp is holding one for you.', 3); return; }
    select(list[(list.indexOf(P.current) + 1) % list.length]);
    audio.tone(500, 0.05, 'square', 0.08);
  }
  function reload() {
    const w = P.current && P.weapons[P.current];
    if (!w || P.reload > 0 || w.mag >= magSize(P.current) || w.reserve <= 0) return;
    P.reload = P.reloadTotal = GUNS[P.current].reload * (P.upgrades.loader ? 0.6 : 1);
    audio.reload();
  }
  function drinkTonic() {
    if (!P.tonics) { message('No tonics left. Pettibone sells them.', 2); return; }
    if (P.health >= P.maxHealth) { message('You are fine as you are.', 2); return; }
    P.tonics--;
    P.health = Math.min(P.maxHealth, P.health + 60);
    audio.pickup();
  }
  function hurt(n, why) {
    if (S.god) return;
    P.health -= n;
    P.calm = 5;
    hud.flash('rgba(180,20,10,.8)');
    audio.hit();
    if (P.health <= 0) knockOut(why);
  }
  function knockOut(why) {
    const fee = Math.min(P.money, 25);
    P.money -= fee;
    M.fail(DG, why || 'you were knocked out');
    Jobs.cancel(DG);
    removeAll(S.foes);
    P.mounted = false;
    P.duel = null;
    teleport(PLACES.camp.x, PLACES.camp.z, 0);
    H.x = P.x + 3;
    H.z = P.z - 2;
    P.health = P.maxHealth;
    message(`Tobias dragged you back to camp. Doctoring: $${fee}.`, 5);
  }

  /* ---------------- movement ---------------- */
  function teleport(x, z, yaw) {
    P.x = x;
    P.z = z;
    P.y = DF.ground(x, z);
    P.jy = P.vy = 0;
    if (yaw !== undefined) P.h = P.yaw = yaw;
    if (P.mounted) { H.x = x; H.z = z; H.h = P.h; H.speed = 0; }
  }
  /* move a body on the ground: refuses steep climbs, slides along walls */
  function slide(o, dx, dz, radius, jump) {
    const y0 = DF.ground(o.x, o.z), len = Math.hypot(dx, dz);
    if (len < 1e-6) return 0;
    const ok = (nx, nz) => (DF.ground(nx, nz) - y0) <= len * 1.25 + 0.06 && Math.abs(nx) < DF.LIMIT && Math.abs(nz) < DF.LIMIT;
    const ox = o.x, oz = o.z;
    if (ok(o.x + dx, o.z + dz)) { o.x += dx; o.z += dz; }
    else if (ok(o.x + dx, o.z)) o.x += dx;
    else if (ok(o.x, o.z + dz)) o.z += dz;
    world.col.pushOut(o, radius, y0 + (jump || 0) + 0.2);
    return Math.hypot(o.x - ox, o.z - oz);
  }
  const wading = (x, z) => !DF.onBridge(x, z) && Math.abs(x - DF.riverX(z)) < 22 && DF.terrain(x, z) < (world.damBlown ? -1.15 : -1.85);

  function mount() {
    P.mounted = true;
    P.crouch = false;
    P.h = H.h;
    P.x = H.x;
    P.z = H.z;
    audio.tone(180, 0.18, 'triangle', 0.1, 110);
  }
  function dismount() {
    if (Math.abs(H.speed) > 3) { message('Rein in before you step down.', 2); return false; }
    P.mounted = false;
    H.speed = 0;
    const sx = Math.cos(H.h), sz = -Math.sin(H.h);
    P.x = H.x;
    P.z = H.z;
    slide(P, sx * 1.4, sz * 1.4, 0.45);
    return true;
  }
  function whistle() {
    if (P.mounted) { audio.tone(300, 0.2, 'triangle', 0.1, 180); return; }
    audio.tone(900, 0.18, 'sine', 0.2, 1600);
    const d = Math.hypot(H.x - P.x, H.z - P.z);
    if (d > 45) {
      H.x = P.x - Math.sin(P.yaw) * 14;
      H.z = P.z - Math.cos(P.yaw) * 14;
      world.col.pushOut(H, 1, DF.ground(H.x, H.z) + 0.2);
    }
    H.called = true;
  }

  function updateOnFoot(dt) {
    const m = input.move, mag = Math.min(1, Math.hypot(m.x, m.y));
    const s = Math.sin(P.yaw), c = Math.cos(P.yaw);
    const dx = s * m.y - c * m.x, dz = c * m.y + s * m.x;
    const run = (P.running || input.key('ShiftLeft') || input.key('ShiftRight') || input.down('run')) && !P.crouch && !P.aiming;
    const speed = mag * (P.crouch ? 2 : run ? 7 : P.aiming ? 2.4 : 3.6) * (wading(P.x, P.z) ? 0.55 : 1);
    let moved = 0;
    if (mag > 0.05) {
      moved = slide(P, (dx / mag) * speed * dt, (dz / mag) * speed * dt, 0.45, P.jy) / dt;
      if (!P.aiming) P.h += angleDiff(Math.atan2(dx, dz), P.h) * Math.min(1, dt * 12);
    }
    if (P.aiming || P.fireFace > 0) P.h = P.yaw;
    if (input.pressed('jump') && P.jy === 0) { P.vy = 5; P.crouch = false; audio.jump(); }
    if (input.pressed('crouch')) P.crouch = !P.crouch;
    if (P.jy > 0 || P.vy > 0) { P.vy -= 14 * dt; P.jy = Math.max(0, P.jy + P.vy * dt); if (P.jy === 0) P.vy = 0; }
    P.y = DF.ground(P.x, P.z) + P.jy;
    P.speed = moved;
    if (moved > 0.5 && P.jy === 0) {
      P.stepT = (P.stepT || 0) + dt * (moved > 5 ? 3.2 : 2);
      if (P.stepT > 1) { P.stepT = 0; audio.step(moved > 5); }
    }
    updateHorseFree(dt);
  }
  function updateHorseFree(dt) {
    const d = Math.hypot(P.x - H.x, P.z - H.z);
    if (H.called && d > 3.2) {
      H.h = Math.atan2(P.x - H.x, P.z - H.z);
      H.speed = Math.min(9, d);
      slide(H, Math.sin(H.h) * H.speed * dt, Math.cos(H.h) * H.speed * dt, 1);
    } else { H.called = false; H.speed = 0; }
    H.jy = 0;
    H.y = DF.ground(H.x, H.z);
  }
  function updateRiding(dt) {
    const m = input.move;
    const gallop = P.running || input.key('ShiftLeft') || input.key('ShiftRight') || input.down('run');
    const top = wading(H.x, H.z) ? 5 : gallop ? 15 : 7.5;
    const target = m.y > 0.1 ? top * Math.min(1, m.y) : m.y < -0.1 ? -2 : 0;
    H.speed += clamp(target - H.speed, -(m.y < -0.1 ? 14 : 6) * dt, 5.5 * dt);
    H.h -= m.x * dt * lerp(2.3, 1.5, Math.min(1, Math.abs(H.speed) / 15));
    if (Math.abs(H.speed) > 0.05) {
      const moved = slide(H, Math.sin(H.h) * H.speed * dt, Math.cos(H.h) * H.speed * dt, 1, H.jy);
      /* bumping into something stops the horse */
      if (moved < Math.abs(H.speed) * dt * 0.4) H.speed *= Math.max(0, 1 - dt * 8);
    }
    if (input.pressed('jump') && H.jy === 0) { H.vy = 6; audio.jump(); }
    if (H.jy > 0 || H.vy > 0) { H.vy -= 14 * dt; H.jy = Math.max(0, H.jy + H.vy * dt); if (H.jy === 0) H.vy = 0; }
    H.y = DF.ground(H.x, H.z);
    P.x = H.x;
    P.z = H.z;
    P.y = H.y + H.jy;
    P.h = H.h;
    P.speed = Math.abs(H.speed);
    if (P.speed > 0.5 && H.jy === 0) {
      P.stepT = (P.stepT || 0) + dt * (P.speed > 8 ? 4.6 : 2.6);
      if (P.stepT > 1) { P.stepT = 0; audio.burst(0.07, 420, 0.28); }
    }
  }

  /* ---------------- camera ---------------- */
  function updateCamera(dt) {
    const look = input.takeLook();
    const k = P.aiming ? 0.55 : 1;
    P.yaw -= look.x * 0.0042 * k;
    P.pitch = clamp(P.pitch - look.y * 0.0032 * k, -1.2, 0.9);
    P.lookIdle = look.x || look.y ? 0 : (P.lookIdle || 0) + dt;
    if (P.mounted && !P.aiming && P.lookIdle > 1.2 && P.speed > 1) {
      P.yaw += angleDiff(H.h, P.yaw) * Math.min(1, dt * 2.2);
      P.pitch = lerp(P.pitch, -0.14, Math.min(1, dt));
    }
    const p = P.pitch + P.kick;
    aim.set(Math.sin(P.yaw) * Math.cos(p), Math.sin(p), Math.cos(P.yaw) * Math.cos(p));
    const eye = (P.mounted ? 2.45 : P.crouch ? 1.15 : 1.66);
    const first = P.camMode === 'first';
    if (first) camPos.set(P.x + Math.sin(P.yaw) * 0.16, P.y + eye, P.z + Math.cos(P.yaw) * 0.16);
    else {
      const dist = P.aiming ? 2.4 : P.mounted ? 6.4 : 4.2, side = P.mounted ? 0.45 : 0.6;
      const pivot = tmp.set(P.x - Math.cos(P.yaw) * side, P.y + eye + (P.mounted ? 0.35 : 0.1), P.z + Math.sin(P.yaw) * side);
      const back = camPos.copy(aim).negate();
      let d = world.col.ray(pivot, back, dist);
      d = Math.max(0.8, d - 0.25);
      camPos.multiplyScalar(d).add(pivot);
      camPos.y = Math.max(camPos.y, DF.terrain(camPos.x, camPos.z) + 0.35);
    }
    game.camera.position.copy(camPos);
    game.camera.lookAt(camPos.x + aim.x, camPos.y + aim.y, camPos.z + aim.z);
    hero.group.visible = !first;
    const base = game.portrait ? 76 : 62;
    const fov = P.aiming ? (P.current === 'rifle' ? 26 : base - 16) : base + (P.mounted && P.speed > 9 ? 6 : 0);
    if (Math.abs(game.camera.fov - fov) > 0.1) { game.camera.fov = lerp(game.camera.fov, fov, Math.min(1, dt * 10)); game.camera.updateProjectionMatrix(); }
    game.focus.set(P.x, P.y, P.z);
  }

  /* ---------------- shooting ---------------- */
  function rayCylinder(o, d, x, z, r, y0, y1) {
    const ox = o.x - x, oz = o.z - z;
    const a = d.x * d.x + d.z * d.z, b = 2 * (ox * d.x + oz * d.z), c = ox * ox + oz * oz - r * r;
    const disc = b * b - 4 * a * c;
    if (disc < 0 || a < 1e-6) return null;
    const t = (-b - Math.sqrt(disc)) / (2 * a);
    if (t < 0) return null;
    const y = o.y + d.y * t;
    return y >= y0 && y <= y1 ? t : null;
  }
  function wallDistance(o, d, range) {
    let best = world.col.ray(o, d, range);
    for (let t = 1.5; t < best; t += 1.5) {
      if (o.y + d.y * t < DF.terrain(o.x + d.x * t, o.z + d.z * t)) return t;
    }
    return best;
  }
  /* everything that can be shot, as upright cylinders */
  function targets() {
    const out = [];
    for (const f of S.foes) if (f.hp > 0 && (!f.passive || P.duel)) out.push({ o: f, kind: 'foe', x: f.x, z: f.z, y0: f.y, y1: f.y + 1.95, r: 0.42 });
    for (const d of S.deer) if (d.hp > 0) out.push({ o: d, kind: 'deer', x: d.x, z: d.z, y0: d.y, y1: d.y + 1.8, r: 0.6 });
    for (const b of S.bottles) if (!b.broken) out.push({ o: b, kind: 'bottle', x: b.x, z: b.z, y0: b.y - 0.2, y1: b.y + 0.25, r: 0.2 });
    for (const f of S.folk) if (f.model.group.visible && !f.down) out.push({ o: f, kind: 'folk', x: f.x, z: f.z, y0: f.y, y1: f.y + 1.85, r: 0.35 });
    return out;
  }
  function aimAt(x, y, z) {
    const c = game.camera.position;
    P.yaw = Math.atan2(x - c.x, z - c.z);
    P.pitch = Math.atan2(y - c.y, Math.hypot(x - c.x, z - c.z));
    P.kick = 0;
  }
  /* on touch screens a shot snaps to a nearby target */
  function autoAim() {
    let best = null, score = 1e9;
    const c = game.camera.position;
    for (const t of targets()) {
      if (t.kind === 'folk') continue;
      const dx = t.x - c.x, dz = t.z - c.z, d = Math.hypot(dx, dz);
      const off = Math.abs(angleDiff(Math.atan2(dx, dz), P.yaw));
      if (d > GUNS[P.current].range || off > (d < 25 ? 0.5 : 0.25)) continue;
      const y = t.y0 + (t.y1 - t.y0) * 0.62;
      tmp.set(dx, y - c.y, dz).normalize();
      if (wallDistance(c, tmp, d) < d - 1) continue;
      const s = off * 60 + d * 0.3;
      if (s < score) { score = s; best = { x: t.x, y, z: t.z }; }
    }
    if (best) aimAt(best.x, best.y, best.z);
  }
  function tracer(a, b, colour) {
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a.clone(), b.clone()]), new THREE.LineBasicMaterial({ color: colour, transparent: true, opacity: 0.8 }));
    scene.add(line);
    S.fx.push({ mesh: line, life: 0.08 });
  }
  function puff(pos, colour, size, life, rise) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: colour, transparent: true, depthWrite: false }));
    s.position.copy(pos);
    s.scale.setScalar(size);
    scene.add(s);
    S.fx.push({ mesh: s, life, max: life, grow: size * 1.8, rise: rise || 0 });
  }
  let glowTex;
  function fire() {
    if (!P.current) { message('Draw a gun first (SWAP).', 2); return false; }
    if (P.duel && P.duel.wait > 0) { P.duel.wait = 2.5 + random() * 2; message('Too early! Wait for the word DRAW.', 2); return false; }
    const g = GUNS[P.current], w = P.weapons[P.current];
    if (P.cool > 0 || P.reload > 0) return false;
    if (w.mag <= 0) { P.cool = 0.3; audio.empty(); reload(); if (w.reserve <= 0) message('Out of ammunition — Pettibone sells it.', 2); return false; }
    if (game.touch) autoAim();
    w.mag--;
    P.cool = g.rate;
    audio.shot(g.sound);
    const p = P.pitch + P.kick;
    const dir = V().set(Math.sin(P.yaw) * Math.cos(p), Math.sin(p), Math.cos(P.yaw) * Math.cos(p));
    const spread = g.spread * (P.aiming ? 0.25 : P.mounted && P.speed > 3 ? 1.8 : 1);
    dir.x += (random() - 0.5) * spread;
    dir.y += (random() - 0.5) * spread;
    dir.z += (random() - 0.5) * spread;
    dir.normalize();
    const o = game.camera.position.clone();
    /* ignore anything between the camera and the shooter */
    o.addScaledVector(dir, Math.max(0, Math.hypot(P.x - o.x, P.z - o.z) - 0.2));
    let best = wallDistance(o, dir, g.range), hit = null;
    for (const t of targets()) {
      const d = rayCylinder(o, dir, t.x, t.z, t.r, t.y0, t.y1);
      if (d !== null && d < best) { best = d; hit = t; }
    }
    const end = o.clone().addScaledVector(dir, best);
    const muzzle = V().set(P.x + Math.sin(P.yaw) * 0.7 - Math.cos(P.yaw) * 0.25, P.y + (P.mounted ? 2.2 : 1.35), P.z + Math.cos(P.yaw) * 0.7 + Math.sin(P.yaw) * 0.25);
    tracer(muzzle, end, 0xffe6a8);
    puff(muzzle, 0xffb040, 0.6, 0.07);
    puff(muzzle, 0xcccccc, 0.35, 0.7, 0.6);
    if (hit) damage(hit, g.dmg * (P.upgrades.barrel ? 1.25 : 1));
    else puff(end, 0xc9a878, 0.35, 0.35, 0.5);
    P.kick += g.recoil * (P.crouch ? 0.6 : 1);
    P.recoil = 1;
    P.fireFace = 0.8;
    for (const d of S.deer) if (Math.hypot(d.x - P.x, d.z - P.z) < 45) d.scared = 5;
    for (const f of S.folk) if (Math.hypot(f.x - P.x, f.z - P.z) < 30) f.scared = 6;
    for (const f of S.foes) if (!f.passive && Math.hypot(f.x - P.x, f.z - P.z) < 55) f.alerted = true;
    return true;
  }
  function damage(t, n) {
    const o = t.o;
    audio.hit();
    if (t.kind === 'bottle') {
      o.broken = true;
      o.mesh.visible = false;
      audio.burst(0.15, 5000, 0.4, 'highpass');
      puff(o.mesh.position, 0x88ffcc, 0.5, 0.35);
    } else if (t.kind === 'folk') {
      o.down = 8;
      const fine = Math.min(P.money, 25);
      P.money -= fine;
      message(`The Marshal fines you $${fine}. Mind where you shoot!`, 3);
    } else {
      o.hp -= n;
      o.alerted = true;
      o.scared = 6;
      if (o.hp <= 0) {
        o.gone = 0;
        if (t.kind === 'foe') {
          const w = P.weapons[P.current];
          if (w) w.reserve += P.current === 'revolver' ? 6 : 3;
          P.money += 5;
          message(o.boss ? 'Crane Mott is down.' : 'Rider down  +$5 and ammunition', 2);
          if (o.boss) P.duel = null;
        } else message('Clean shot. Walk over and take the pelt.', 3);
      }
    }
  }

  /* ---------------- enemies ---------------- */
  function spawnBandit(x, z, opts) {
    const o = opts || {};
    const model = o.boss
      ? DF.westerner({ shirt: 0x1d1a1c, pants: 0x161414, hat: 0x0e0c0c, beard: 0x8a8580, skin: 0xb88a6a })
      : DF.westerner({ shirt: [0x5b3a2a, 0x44483a, 0x6a2d26, 0x39394a][S.foes.length % 4], pants: 0x2f2a26, hat: 0x2a201a, mask: [0x7a1f1a, 0x1f2a4a, 0x222222][S.foes.length % 3] });
    model.hold('pistol');
    scene.add(model.group);
    const f = { x, z, y: DF.ground(x, z), h: 0, hp: o.hp || 60, tag: o.tag, alerted: !!o.alerted, passive: !!o.passive, guard: !!o.guard, boss: !!o.boss, cool: 1 + random() * 2, model, speed: 0, strafe: random() < 0.5 ? -1 : 1 };
    model.group.position.set(x, f.y, z);
    S.foes.push(f);
    return f;
  }
  const alive = (tag) => S.foes.filter((f) => f.tag === tag && f.hp > 0).length;
  function clearTag(tag) { removeAll(S.foes, (f) => f.tag !== tag); }
  function nearestFoe() {
    let best = null, d = 1e9;
    for (const f of S.foes) { const q = Math.hypot(f.x - P.x, f.z - P.z); if (f.hp > 0 && q < d) { d = q; best = f; } }
    return best;
  }
  function updateFoes(dt) {
    for (let i = S.foes.length - 1; i >= 0; i--) {
      const f = S.foes[i];
      if (f.hp <= 0) {
        f.gone += dt;
        f.model.animate(dt, { mode: 'down' });
        if (f.gone > 12) { scene.remove(f.model.group); S.foes.splice(i, 1); }
        continue;
      }
      const dx = P.x - f.x, dz = P.z - f.z, d = Math.hypot(dx, dz);
      if (!f.passive && d < (f.guard ? 32 : 60)) f.alerted = true;
      let moving = 0;
      const toward = Math.atan2(dx, dz);
      if (f.alerted && !f.passive) {
        f.h = toward;
        let dirH = null;
        if (d > (f.guard ? 30 : 17)) dirH = toward;
        else if (d < 8) dirH = toward + Math.PI;
        else if (Math.floor(game.time / 2.5 + i) % 3 === 0) dirH = toward + f.strafe * Math.PI / 2;
        if (dirH !== null && !f.guard) moving = slide(f, Math.sin(dirH) * 3.4 * dt, Math.cos(dirH) * 3.4 * dt, 0.45) / dt;
        f.cool -= dt;
        if (f.cool <= 0 && d < 48) {
          f.cool = 1.8 + random() * 1.6;
          const a = V().set(f.x, f.y + 1.45, f.z), b = V().set(P.x, P.y + (P.mounted ? 2 : P.crouch ? 0.8 : 1.3), P.z);
          const dir = b.clone().sub(a), len = dir.length();
          dir.divideScalar(len);
          if (wallDistance(a, dir, len) >= len - 0.6) {
            audio.shot('pistol', clamp(1 - d / 70, 0.15, 0.7));
            const chance = clamp(0.55 - d / 110, 0.08, 0.5) * (P.speed > 4 ? 0.5 : 1) * (P.crouch ? 0.6 : 1) * (1 - game.environment.night * 0.25);
            const hit = random() < chance;
            if (!hit) b.add(V().set(random() * 2 - 1, random() * 0.8, random() * 2 - 1));
            tracer(a, b, 0xffc080);
            puff(a, 0xffa030, 0.5, 0.08);
            if (hit) { hurt(8, 'the Ledger Riders got you'); if (!S.foes.length) return; }
          }
        }
      } else if (f.passive) f.h = toward;
      f.y = DF.ground(f.x, f.z);
      f.model.group.position.set(f.x, f.y, f.z);
      f.model.group.rotation.y = f.h;
      f.model.animate(dt, { mode: moving > 0.3 ? 'run' : 'idle', speed: moving, aim: f.alerted && !f.passive && d < 48 });
    }
  }

  /* ---------------- deer and cattle ---------------- */
  function spawnDeer(x, z) {
    const model = DF.animal('deer');
    scene.add(model.group);
    const d = { x, z, y: DF.ground(x, z), h: random() * 6.3, hp: 60, scared: 0, think: random() * 3, speed: 0, home: [x, z], model };
    S.deer.push(d);
    return d;
  }
  function huntTarget() {
    let best = null, q = 1e9;
    for (const d of S.deer) { const v = Math.hypot(d.x - P.x, d.z - P.z); if (v < q) { q = v; best = d; } }
    return best || PLACES.hunting;
  }
  function updateDeer(dt) {
    for (let i = S.deer.length - 1; i >= 0; i--) {
      const d = S.deer[i];
      if (d.hp <= 0) {
        d.model.animate(dt, 0, { down: true });
        d.gone += dt;
        if (d.gone > 90) { scene.remove(d.model.group); S.deer.splice(i, 1); }
        continue;
      }
      const dist = Math.hypot(P.x - d.x, P.z - d.z);
      const alarm = P.crouch ? 7 : P.speed > 4 ? 30 : 15;
      if (dist < alarm) d.scared = 4;
      d.scared -= dt;
      d.think -= dt;
      if (d.scared > 0) { d.h = Math.atan2(d.x - P.x, d.z - P.z); d.speed = 8; }
      else if (d.think <= 0) {
        d.think = 2 + random() * 5;
        d.speed = random() < 0.6 ? 0 : 1.2;
        d.h = Math.hypot(d.x - d.home[0], d.z - d.home[1]) > 20 ? Math.atan2(d.home[0] - d.x, d.home[1] - d.z) : random() * 6.3;
      }
      if (d.speed > 0 && slide(d, Math.sin(d.h) * d.speed * dt, Math.cos(d.h) * d.speed * dt, 0.7) < d.speed * dt * 0.4) d.h += 1.7;
      d.y = DF.ground(d.x, d.z);
      d.model.group.position.set(d.x, d.y, d.z);
      d.model.group.rotation.y = d.h;
      if (dist < 140) d.model.animate(dt, d.speed, { graze: d.speed === 0 && d.think > 1.5 });
    }
    /* the herd slowly comes back */
    P.herdT = (P.herdT || 0) + dt;
    if (P.herdT > 8) {
      P.herdT = 0;
      if (S.deer.filter((d) => d.hp > 0).length < 6 && Math.hypot(P.x - PLACES.hunting.x, P.z - PLACES.hunting.z) > 40) spawnDeer(PLACES.hunting.x + random() * 50 - 25, PLACES.hunting.z + random() * 50 - 25);
    }
  }
  function collectPelt(d) {
    P.pelts++;
    scene.remove(d.model.group);
    S.deer.splice(S.deer.indexOf(d), 1);
    audio.pickup();
    message(`Pelt collected (${P.pelts} carried).`, 3);
  }
  function spawnCow(x, z) {
    const model = DF.animal('cow');
    scene.add(model.group);
    S.cows.push({ x, z, y: DF.ground(x, z), h: random() * 6.3, speed: 0, in: false, model });
  }
  const inCorral = (c) => { const r = world.CORRAL; return c.x > r.x0 + 0.5 && c.x < r.x1 - 1.5 && c.z > r.z0 + 0.5 && c.z < r.z1 - 0.5; };
  /* where a cow should be heading: the gate, then the middle of the corral */
  function cowGoal(c) {
    const gz = (world.CORRAL.z0 + world.CORRAL.z1) / 2;
    if (c.in) return { x: -212, z: gz };
    const lined = c.x < -188 && Math.abs(c.z - gz) < 4;
    if (lined) return { x: -212, z: gz };
    return { x: -192, z: gz };
  }
  function updateCows(dt) {
    for (const c of S.cows) {
      if (!c.in && inCorral(c) && c.x < -202) { c.in = true; audio.tone(140, 0.5, 'sawtooth', 0.12, 95); message('One in the corral.', 2); }
      const dist = Math.hypot(P.x - c.x, P.z - c.z);
      const goal = cowGoal(c);
      if (c.in) {
        c.speed = Math.hypot(c.x - goal.x, c.z - goal.z) > 6 ? 1 : 0;
        if (c.speed) c.h = Math.atan2(goal.x - c.x, goal.z - c.z);
      } else if (dist < 18) {
        const away = Math.atan2(c.x - P.x, c.z - P.z), to = Math.atan2(goal.x - c.x, goal.z - c.z);
        /* driven cattle favour the gate once they are near it */
        const pull = Math.hypot(c.x + 192, c.z - 159) < 45 ? 0.85 : 0.2;
        c.h = away + angleDiff(to, away) * pull;
        c.speed = dist < 9 ? 5 : 3;
      } else c.speed = 0;
      if (c.speed > 0 && slide(c, Math.sin(c.h) * c.speed * dt, Math.cos(c.h) * c.speed * dt, 0.8) < c.speed * dt * 0.4) slide(c, Math.cos(c.h) * c.speed * dt, -Math.sin(c.h) * c.speed * dt, 0.8);
      c.y = DF.ground(c.x, c.z);
      c.model.group.position.set(c.x, c.y, c.z);
      c.model.group.rotation.y = c.h;
      c.model.animate(dt, c.speed, { graze: !c.speed && !c.in });
    }
  }
  const penned = () => S.cows.filter((c) => c.in).length;
  function strayTarget() { return S.cows.find((c) => !c.in) || { x: -210, z: 159 }; }

  /* ---------------- townsfolk and their days ---------------- */
  const SPOTS = { store: [-62, -10], saloon: [-66, 10], bank: [-14, -10], stable: [-12, 10], barber: [-90, 10], church: [8, 22], well: [-96, -6], gunsmith: [-38, -10] };
  function makeFolk() {
    const jobs = [['store', 'gunsmith', 'saloon'], ['stable', 'well', 'saloon'], ['bank', 'store', 'saloon'], ['church', 'well', 'store'], ['barber', 'bank', 'church'], ['gunsmith', 'stable', 'saloon'], ['well', 'barber', 'store'], ['saloon', 'store', 'bank']];
    const n = game.touch ? 6 : 8;
    for (let i = 0; i < n; i++) {
      const model = DF.westerner({ shirt: [0xd9cfb8, 0x4a6a58, 0x7a4a6a, 0x35547a, 0x9a6a3a, 0x5a5a5a][i % 6], pants: [0x2f2a26, 0x4a3a2a, 0x22232a][i % 3], skin: [0xc68a63, 0x8a5a3c, 0xe0ac86][i % 3], hairStyle: i % 2 ? 'long' : 'short', hat: i % 3 ? 0x5a3f28 : null });
      scene.add(model.group);
      const s = SPOTS[jobs[i][0]];
      S.folk.push({ x: s[0] + i % 3, z: s[1] * 0.6, y: 0, h: 0, i, spots: jobs[i], model, scared: 0, down: 0 });
    }
    for (const id of Object.keys(M.PEOPLE)) {
      const p = M.PEOPLE[id];
      const model = DF.westerner(id === 'odalys' ? { shirt: 0x8c5a38, pants: 0x3a3550, hat: 0xa9824f, hairStyle: 'long', hair: 0x888078, skin: 0x8a5a3c }
        : id === 'tobias' ? { shirt: 0x6a5a40, pants: 0x3a2f26, hat: 0x3a2a1c, beard: 0xcfcac0, skin: 0xd09a74 }
          : { shirt: 0x2a3552, pants: 0x1f1c1a, hat: 0x17130f, hairStyle: 'bun', hair: 0x17100c, skin: 0xa8714e });
      model.group.position.set(p.x, DF.ground(p.x, p.z), p.z);
      scene.add(model.group);
      S.givers.push({ id, p, model });
    }
  }
  function updateFolk(dt) {
    const hour = game.environment.time;
    for (const f of S.folk) {
      const asleep = hour >= 22 || hour < 6;
      const key = hour < 12 ? f.spots[0] : hour < 18 ? f.spots[1] : f.spots[2];
      const s = SPOTS[key];
      let tx = s[0] + ((f.i % 3) - 1) * 1.3 + Math.sin(game.time * 0.07 + f.i * 2) * 5, tz = s[1] * (0.55 + 0.35 * Math.abs(Math.sin(game.time * 0.05 + f.i)));
      const under = f.scared > 0 || S.foes.some((q) => q.alerted && q.hp > 0 && Math.hypot(q.x - f.x, q.z - f.z) < 40);
      if (under) { tx = s[0]; tz = s[1]; }
      f.model.group.visible = !asleep && !(under && Math.hypot(tx - f.x, tz - f.z) < 1.5);
      f.scared -= dt;
      let v = 0;
      if (f.down > 0) f.down -= dt;
      else {
        const d = Math.hypot(tx - f.x, tz - f.z);
        if (d > 0.8) {
          f.h = Math.atan2(tx - f.x, tz - f.z);
          v = under ? 4 : 1.3;
          if (slide(f, Math.sin(f.h) * v * dt, Math.cos(f.h) * v * dt, 0.35) < v * dt * 0.3) slide(f, Math.cos(f.h) * v * dt, -Math.sin(f.h) * v * dt, 0.35);
        }
      }
      f.y = DF.ground(f.x, f.z);
      if (f.model.group.visible) {
        f.model.group.position.set(f.x, f.y, f.z);
        f.model.group.rotation.y = f.h;
        if (Math.hypot(f.x - P.x, f.z - P.z) < 110) f.model.animate(dt, { mode: f.down > 0 ? 'down' : v > 2 ? 'run' : v ? 'walk' : 'idle', speed: v });
      }
    }
    for (const g of S.givers) {
      g.model.animate(dt, { mode: 'idle' });
      if (Math.hypot(g.p.x - P.x, g.p.z - P.z) < 12) g.model.group.rotation.y = Math.atan2(P.x - g.p.x, P.z - g.p.z);
    }
  }

  /* ---------------- world events ---------------- */
  function updateEvents(dt) {
    const env = game.environment;
    P.weatherT -= dt;
    if (P.weatherT <= 0) {
      P.weatherT = 90 + random() * 90;
      env.setWeather(SEASON[Math.floor(random() * SEASON.length)]);
    }
    audio.rain(env.rainAmount);
    /* ambushes out on the open road */
    P.ambushT -= dt;
    if (P.ambushT <= 0) {
      P.ambushT = 150 + random() * 120;
      if (!M.active && !Jobs.active && !S.god && M.progress >= 3 && P.mounted && Math.hypot(P.x + 60, P.z - 40) > 150 && alive('ambush') === 0) ambush();
    }
    if (alive('ambush') && S.foes.every((f) => f.tag !== 'ambush' || Math.hypot(f.x - P.x, f.z - P.z) > 110)) clearTag('ambush');
  }
  function ambush() {
    for (const a of [-0.5, 0.5]) {
      const x = clamp(P.x + Math.sin(P.h + a) * 32, -410, 410), z = clamp(P.z + Math.cos(P.h + a) * 32, -410, 410);
      spawnBandit(x, z, { tag: 'ambush', alerted: true });
    }
    message('Ambush! Riders on the road.', 3);
  }
  function startDuel() {
    P.duel = { wait: 3 + random() * 2, draw: 0 };
    if (!P.current) select('revolver');
    message('Stand steady... wait for it...', 3);
  }
  function updateDuel(dt) {
    const d = P.duel, mott = S.foes.find((f) => f.tag === 'mott' && f.hp > 0);
    if (!d || !mott) return;
    if (d.wait > 0) {
      d.wait -= dt;
      if (d.wait <= 0) { d.draw = game.touch ? 3.2 : 2.4; audio.tone(880, 0.5, 'square', 0.2); message('DRAW!', 2); }
    } else {
      d.draw -= dt;
      if (d.draw <= 0) {
        audio.shot('pistol');
        tracer(V().set(mott.x, mott.y + 1.4, mott.z), V().set(P.x, P.y + 1.3, P.z), 0xffc080);
        d.wait = 3 + random() * 2;
        hurt(34, 'Mott was faster');
        if (P.duel) message('Mott was faster! Steady yourself...', 3);
      }
    }
  }

  /* ---------------- shops and menus ---------------- */
  function menu(o) { hud.menu(o); }
  function storeMenu() {
    const ammo = (id, n, price) => ({ label: `${n} ${id} rounds`, note: `$${price}`, keep: true, disabled: !P.weapons[id], action: () => { if (spend(price)) { P.weapons[id].reserve += n; save(); } } });
    const items = [
      { label: `Health tonic (you have ${P.tonics})`, note: '$15', keep: true, action: () => { if (spend(15)) { P.tonics++; save(); storeMenu(); } } },
      ammo('revolver', 24, 10), ammo('rifle', 16, 18),
      { label: `Sell ${P.pelts} pelt(s)`, note: `+$${P.pelts * 20}`, disabled: !P.pelts, action: () => { const n = P.pelts; P.pelts = 0; reward(n * 20, 'Pelts sold'); } },
    ];
    for (let i = 0; i < HATS.length; i++) {
      const own = P.hats.includes(i);
      items.push({ label: `Hat: ${HATS[i][0]}`, note: P.hat === i ? 'wearing' : own ? 'wear' : '$25', disabled: P.hat === i, action: () => { if (own || spend(25)) { if (!own) P.hats.push(i); P.hat = i; dressHero(); save(); } } });
    }
    for (let i = 0; i < SHIRTS.length; i++) items.push({ label: `Shirt: ${SHIRTS[i][0]}`, note: P.shirt === i ? 'wearing' : '$8', disabled: P.shirt === i, action: () => { if (spend(8)) { P.shirt = i; dressHero(); save(); } } });
    menu({ title: "Pettibone's General Store", text: `You have $${Math.floor(P.money)}.`, items });
  }
  function gunsmithMenu() {
    const up = (key, label, price, need) => ({ label, note: P.upgrades[key] ? 'fitted' : `$${price}`, disabled: !!P.upgrades[key] || !P.weapons[need], action: () => { if (spend(price)) { P.upgrades[key] = true; save(); message('Fitted.', 2); } } });
    menu({ title: 'Gunsmith', text: 'Work on the guns you own.', items: [up('loader', 'Speed loader (reload faster)', 80, 'revolver'), up('barrel', 'Rifled barrels (+25% damage)', 160, 'revolver'), up('tube', 'Long magazine (rifle +4)', 110, 'rifle')] });
  }
  function stableMenu() {
    menu({
      title: 'Livery stable', text: 'Change horses: same heart, different coat.',
      items: COATS.map(([name], i) => ({ label: name, note: P.coat === i ? 'yours' : '$40', disabled: P.coat === i, action: () => { if (spend(40)) { P.coat = i; makeHorse(); save(); } } })),
    });
  }
  function boardMenu() {
    const busy = !!(Jobs.active || M.active);
    menu({
      title: 'Job board', text: M.active ? 'Finish your current mission first.' : Jobs.active ? 'You already have a job.' : 'Honest work, mostly.',
      items: [
        { label: 'Bounty: Ledger Riders', note: '$90', disabled: busy || !P.weapons.revolver, action: () => Jobs.bounty(DG) },
        { label: 'Delivery run (timed)', note: 'paid by distance', disabled: busy, action: () => Jobs.delivery(DG) },
        { label: 'Give up current job', disabled: !Jobs.active, action: () => Jobs.cancel(DG) },
      ],
    });
  }
  function campMenu() {
    const rest = (label, hour) => ({ label, action: () => { if (game.environment.time > hour) game.environment.day++; game.environment.time = hour; game.environment.apply(); P.health = P.maxHealth; save(); message('You slept. Progress saved.', 3); } });
    menu({ title: 'Your camp', text: 'Rest by the fire. Progress is saved.', items: [rest('Sleep until morning', 7), rest('Rest until noon', 12), rest('Wait for nightfall', 21)] });
  }
  function bigMap() {
    const c = document.createElement('canvas');
    c.width = c.height = 480;
    const g = c.getContext('2d');
    g.drawImage(world.mapImage, 0, 0);
    const dot = (x, z, colour, label) => {
      g.fillStyle = colour;
      g.strokeStyle = '#000';
      g.beginPath();
      g.arc((x + 480) / 2, (z + 480) / 2, 5, 0, 7);
      g.fill();
      g.stroke();
      if (label) { g.fillStyle = '#fff'; g.font = '700 11px system-ui'; g.lineWidth = 3; g.strokeText(label, (x + 480) / 2 + 7, (z + 480) / 2 + 4); g.fillText(label, (x + 480) / 2 + 7, (z + 480) / 2 + 4); g.lineWidth = 1; }
    };
    for (const k of ['camp', 'ranch', 'hunting', 'redtooth', 'dam']) dot(PLACES[k].x, PLACES[k].z, '#f4e1b0', PLACES[k].name);
    dot(-50, 0, '#f4e1b0', 'Saltlick Crossing');
    const t = objectiveTarget();
    if (t) dot(t.x, t.z, '#ffd24a', 'Goal');
    dot(P.x, P.z, '#5de4ff', 'You');
    menu({ title: 'The Ochre Valley', text: `Old prospector caches found: ${P.caches.length}/${CACHES.length}`, canvas: c });
  }

  /* ---------------- interaction ---------------- */
  function interaction() {
    const near = (x, z, r) => Math.hypot(P.x - x, P.z - z) < r;
    const reach = P.mounted ? 2.5 : 0;
    const s = M.step();
    if (s && s.use) { const t = s.at(DG); if (near(t.x, t.z, (t.r || 3.5) + reach)) return { label: s.use, run: () => M.use(DG) }; }
    const giver = M.giver();
    if (giver && near(giver.x, giver.z, 3.5 + reach)) return { label: `Talk to ${giver.name}`, run: () => M.offer(DG) };
    const d = S.deer.find((q) => q.hp <= 0 && near(q.x, q.z, 2.8 + reach));
    if (d) return { label: 'Take the pelt', run: () => collectPelt(d) };
    for (let i = 0; i < CACHES.length; i++) {
      if (!P.caches.includes(i) && near(CACHES[i][0], CACHES[i][1], 3 + reach)) return { label: 'Dig up the cache', run: () => { P.caches.push(i); reward(75, 'A prospector cache'); } };
    }
    if (!P.mounted) {
      if (near(PLACES.store.x, PLACES.store.z, 3)) return { label: 'Shop', run: storeMenu };
      if (near(PLACES.gunsmith.x, PLACES.gunsmith.z, 3)) return { label: 'Gunsmith', run: gunsmithMenu };
      if (near(PLACES.stable.x, PLACES.stable.z, 3)) return { label: 'Stable', run: stableMenu };
      if (near(Jobs.board.x, Jobs.board.z, 2.6)) return { label: 'Job board', run: boardMenu };
      if (near(PLACES.saloon.x, PLACES.saloon.z, 3)) return { label: 'Hot supper ($5)', run: () => { if (spend(5)) { P.health = P.maxHealth; message('You feel much better.', 2); } } };
      if (near(PLACES.camp.x, 125, 5)) return { label: 'Rest at camp', run: campMenu };
      if (near(H.x, H.z, 3)) return { label: 'Mount Ember', run: mount };
      return null;
    }
    return Math.abs(H.speed) < 3 ? { label: 'Dismount', run: dismount } : null;
  }

  /* ---------------- HUD ---------------- */
  function objectiveTarget() {
    const s = M.step();
    if (s && s.at) return s.at(DG);
    if (Jobs.active) return Jobs.active.kind === 'bounty' ? nearestFoe() || Jobs.active : Jobs.active;
    return M.giver();
  }
  function updateHud() {
    const s = M.step(), t = objectiveTarget(), m = M.current();
    let text = s ? s.text : Jobs.text() || (m ? `See ${M.PEOPLE[m.giver].name} for "${m.name}".` : 'The valley is free. Ride, hunt, work the job board.');
    if (t) { const d = Math.round(Math.hypot(t.x - P.x, t.z - P.z)); if (d > 6) text += `  (${d} m)`; }
    hud.objective(text);
    hud.timer(s && s.time ? Math.ceil(M.active.clock) + ' s' : Jobs.active && Jobs.active.clock ? Math.ceil(Jobs.active.clock) + ' s' : null);
    hud.health(P.health, P.maxHealth);
    hud.money(P.money);
    const info = [];
    if (s && s.info) info.push(s.info(DG));
    if (P.pelts) info.push(`Pelts ${P.pelts}`);
    if (P.tonics) info.push(`Tonics ${P.tonics}`);
    hud.info(info.join('\n'));
    const w = P.current && P.weapons[P.current];
    hud.stats(w ? `${GUNS[P.current].name}\n${P.reload > 0 ? 'reloading…' : `${w.mag} / ${w.reserve}`}` : P.mounted ? `${Math.round(P.speed * 3.6)} km/h` : null);
    hud.clock(`${game.environment.clock()}  day ${game.environment.day}${game.environment.weather === 'clear' ? '' : ' · ' + game.environment.weather}`);
    hud.crosshair(P.current ? 'dot' : null);
    const ids = [];
    if (P.current) ids.push('fire');
    ids.push('use', 'run', 'jump');
    if (P.current) ids.push('aim', 'reload');
    if (Object.keys(P.weapons).length) ids.push('swap');
    if (!P.mounted) ids.push('horse', 'crouch');
    input.show(ids);
    for (const el of game.ui.querySelectorAll('.e3d-btn')) {
      if (el.dataset.id === 'run') el.classList.toggle('on', !!P.running);
      if (el.dataset.id === 'aim') el.classList.toggle('on', !!P.aimToggle);
    }
  }
  function updateMarker() {
    const t = objectiveTarget();
    marker.visible = !!t;
    markerRing.visible = !!t;
    if (!t) return;
    const y = DF.ground(t.x, t.z);
    const moving = t.model;
    marker.position.set(t.x, y + (moving ? 3 : 3.6) + Math.sin(game.time * 3) * 0.2, t.z);
    marker.rotation.y = game.time * 2;
    markerRing.position.set(t.x, y + 0.15, t.z);
    markerRing.visible = !moving;
    markerRing.scale.setScalar(1 + Math.sin(game.time * 4) * 0.08);
  }

  /* ---------------- the loop ---------------- */
  function update(dt) {
    P.cool = Math.max(0, P.cool - dt);
    P.fireFace = Math.max(0, P.fireFace - dt);
    P.recoil = Math.max(0, P.recoil - dt * 5);
    P.kick = lerp(P.kick, 0, Math.min(1, dt * 7));
    P.calm = Math.max(0, P.calm - dt);
    if (!P.calm && P.health < P.maxHealth) P.health = Math.min(P.maxHealth, P.health + dt * 3);
    if (P.reload > 0) {
      P.reload -= dt;
      if (P.reload <= 0) {
        const w = P.weapons[P.current], n = Math.min(magSize(P.current) - w.mag, w.reserve);
        w.mag += n;
        w.reserve -= n;
      }
    }
    if (game.touch) { if (input.pressed('aim')) P.aimToggle = !P.aimToggle; if (input.pressed('run')) P.running = !P.running; }
    P.aiming = !!P.current && (game.touch ? !!P.aimToggle : input.down('aim') || input.mouseAim);
    if (input.pressed('swap')) swap();
    if (input.pressed('reload')) reload();
    if (input.pressed('horse')) whistle();
    if (input.pressed('cam')) P.camMode = P.camMode === 'first' ? 'third' : 'first';
    if (input.pressed('tonic')) drinkTonic();
    if (input.pressed('map')) { bigMap(); return; }
    const move = input.move;
    if (game.touch && Math.hypot(move.x, move.y) < 0.1) P.running = false;

    if (P.mounted) updateRiding(dt); else updateOnFoot(dt);
    updateCamera(dt);
    const clicked = input.takeClick();
    if (input.pressed('fire') || clicked) fire();
    updateCamera(0);

    /* figures */
    horse.group.position.set(H.x, H.y + H.jy, H.z);
    horse.group.rotation.y = H.h;
    horse.animate(dt, Math.abs(H.speed), { jump: H.jy > 0.15, graze: !P.mounted && !H.called });
    const armed = !!P.current, aimed = armed && (P.aiming || P.fireFace > 0);
    const reloading = P.reload > 0 ? 1 - P.reload / P.reloadTotal : 0;
    if (P.mounted) {
      const bob = Math.abs(Math.sin(game.time * (6 + P.speed * 0.5))) * Math.min(0.1, P.speed * 0.008);
      hero.group.position.set(H.x, H.y + H.jy + horse.seat - 0.86 + bob, H.z);
    } else hero.group.position.set(P.x, P.y, P.z);
    hero.group.rotation.y = P.mounted && aimed ? P.yaw : P.h;
    hero.animate(dt, {
      mode: P.mounted ? 'ride' : P.jy > 0.05 ? 'jump' : P.crouch ? 'crouch' : P.speed > 5 ? 'run' : P.speed > 0.3 ? 'walk' : 'idle',
      speed: P.speed, aim: aimed, pitch: P.pitch, reload: reloading, recoil: P.recoil,
    });

    updateFoes(dt);
    updateDeer(dt);
    updateCows(dt);
    updateFolk(dt);
    updateDuel(dt);
    updateEvents(dt);
    for (let i = S.fx.length - 1; i >= 0; i--) {
      const f = S.fx[i];
      f.life -= dt;
      if (f.grow) { f.mesh.scale.addScalar(f.grow * dt); f.mesh.position.y += f.rise * dt; f.mesh.material.opacity = clamp(f.life / f.max, 0, 1); }
      if (f.life <= 0) { scene.remove(f.mesh); f.mesh.material.dispose(); if (f.mesh.isLine) f.mesh.geometry.dispose(); S.fx.splice(i, 1); }
    }
    M.update(DG, dt);
    Jobs.update(DG, dt);
    if (game.hud.menuOpen) return;

    const act = interaction();
    hud.prompt(act ? `${game.touch ? 'USE' : '[E]'}  ${act.label}` : null);
    if (act && input.pressed('use')) { act.run(); if (game.hud.menuOpen) return; }
    updateMarker();
    updateHud();
    P.saveT = (P.saveT || 0) + dt;
    if (P.saveT > 10) { P.saveT = 0; save(); }
  }

  /* what the missions may call */
  const DG = {
    player: P, horse: H,
    message, reward, menu, hurt, giveWeapon, topUp, supply, spawnBandit, alive, clearTag, nearestFoe, spawnCow, penned, strayTarget, huntTarget, startDuel,
    sound: (n) => audio[n](),
    near: (t, r) => Math.hypot(P.x - t.x, P.z - t.z) < r,
    pelts: () => P.pelts,
    stockHerd() { while (S.deer.length < 7) spawnDeer(PLACES.hunting.x + random() * 44 - 22, PLACES.hunting.z + random() * 44 - 22); },
    takePelts(n, each) { P.pelts = Math.max(0, P.pelts - n); P.money += n * each; audio.cash(); },
    setTime(h) { game.environment.time = h; game.environment.setWeather('clear'); P.weatherT = 240; game.environment.apply(); },
    spawnBottles() {
      const glass = new THREE.MeshStandardMaterial({ color: 0x3f8a5a, roughness: 0.15, metalness: 0.4 });
      const geo = E3D.mergeGeometries([new THREE.CylinderGeometry(0.09, 0.09, 0.26, 10), new THREE.CylinderGeometry(0.03, 0.08, 0.16, 8).translate(0, 0.2, 0)]);
      for (let i = 0; i < 5; i++) {
        const x = -86 + i * 2, z = 108, y = DF.terrain(x, z) + 1.3;
        const mesh = new THREE.Mesh(geo, glass);
        mesh.position.set(x, y, z);
        scene.add(mesh);
        S.bottles.push({ x, y, z, mesh, broken: false });
      }
    },
    bottlesLeft: () => S.bottles.filter((b) => !b.broken).length,
    placeForDuel(x, z) {
      if (P.mounted) { H.speed = 0; dismount(); }
      teleport(x, z, Math.PI / 2);
      P.pitch = -0.03;
    },
    blowDam() {
      world.blowDam(true);
      const x = DF.riverX(DF.DAM_Z);
      for (let i = 0; i < 26; i++) puff(V().set(x + random() * 36 - 18, random() * 5, DF.DAM_Z + random() * 6 - 3), i % 3 ? 0x998877 : 0xffa040, 3 + random() * 4, 1.5 + random() * 1.5, 2 + random() * 3);
      audio.crash(1);
      audio.burst(2.5, 500, 0.8);
      message('BOOM! The Ochre is running again.', 4);
    },
    cleanup() {
      removeAll(S.foes, (f) => f.tag === 'bounty' || f.tag === 'ambush' || f.hp <= 0);
      removeAll(S.cows);
      removeAll(S.bottles);
      P.duel = null;
      if (world.damBlown !== M.progress >= 7) world.blowDam(M.progress >= 7);
    },
  };

  function reset(g) {
    random = rng(9);
    removeAll(S.foes);
    removeAll(S.deer);
    removeAll(S.cows);
    removeAll(S.bottles);
    for (const f of S.fx) scene.remove(f.mesh);
    S.fx.length = 0;
    S.god = false;
    load();
    Object.assign(P, { health: 100, maxHealth: 100, mounted: false, crouch: false, running: false, aiming: false, aimToggle: false, duel: null, cool: 0, reload: 0, kick: 0, recoil: 0, fireFace: 0, calm: 0, camMode: 'third', weatherT: 120, ambushT: 120, speed: 0, jy: 0, vy: 0 });
    P.y = DF.ground(P.x, P.z);
    P.h = P.yaw = -1.25;
    P.pitch = -0.14;
    Object.assign(H, { x: P.x - 1.5, z: P.z + 3, h: -1.6, speed: 0, jy: 0, vy: 0, called: false });
    H.y = DF.ground(H.x, H.z);
    heroKey = '';
    dressHero();
    makeHorse();
    world.blowDam(M.progress >= 7);
    g.environment.setWeather('clear');
    g.environment.rainAmount = g.environment.fogAmount = 0;
    for (let i = 0; i < 7; i++) spawnDeer(PLACES.hunting.x + random() * 50 - 25, PLACES.hunting.z + random() * 50 - 25);
    g.environment.apply();
  }

  E3D.create({
    id: 'dust-frontier',
    title: 'Dust Frontier',
    subtitle: 'Wren Calloway rides home to a valley where one man has bought the river. Take it back.',
    buttons: [
      { id: 'fire', label: 'FIRE', keys: ['KeyF'] },
      { id: 'use', label: 'USE', keys: ['KeyE'] },
      { id: 'run', label: 'RUN', keys: [] },
      { id: 'jump', label: 'JUMP', keys: ['Space'] },
      { id: 'aim', label: 'AIM', keys: ['KeyZ'] },
      { id: 'reload', label: 'LOAD', keys: ['KeyR'] },
      { id: 'swap', label: 'SWAP', keys: ['KeyQ'] },
      { id: 'horse', label: 'HORSE', keys: ['KeyH'] },
      { id: 'crouch', label: 'CROUCH', keys: ['KeyC'] },
      { id: 'cam', label: 'CAM', keys: ['KeyX'], touch: false },
      { id: 'map', label: 'MAP', keys: ['KeyM'], touch: false },
      { id: 'tonic', label: 'TONIC', keys: ['KeyT'], touch: false },
    ],
    environment: { time: 8.5, dayLength: 900, fogFar: 640, shadowRadius: 48 },
    help: {
      keys: [['W A S D', 'Walk / ride and steer'], ['Shift', 'Run / gallop'], ['Space', 'Jump'], ['E', 'Use, talk, mount'], ['H', 'Whistle for horse'], ['Mouse drag', 'Look'], ['Click or F', 'Shoot'], ['Right button or Z', 'Aim'], ['R / Q', 'Reload / change gun'], ['C / X / M / T', 'Crouch / view / map / tonic']],
      touch: [['Left stick', 'Walk / ride and steer'], ['Drag screen', 'Look around'], ['RUN', 'Run or gallop'], ['USE', 'Talk, shop, mount'], ['SWAP, FIRE', 'Draw a gun; shots snap to targets'], ['Tap minimap', 'Big map']],
    },
    init(g) {
      game = g;
      input = g.input;
      hud = g.hud;
      audio = g.audio;
      scene = g.scene;
      world = DF.build(g);
      glowTex = E3D.textures.glow('rgba(255,255,255,1)');
      marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.4).scale(0.8, 1.3, 0.8), new THREE.MeshBasicMaterial({ color: 0xffd24a, fog: false }));
      markerRing = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.08, 6, 28).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.7 }));
      scene.add(marker, markerRing);
      const sign = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.3, 0.12), new THREE.MeshStandardMaterial({ map: E3D.textures.sign('JOB BOARD', '#5a3c22', '#f2dfae') }));
      sign.position.set(Jobs.board.x, DF.ground(Jobs.board.x, Jobs.board.z) + 1.4, Jobs.board.z + 0.7);
      scene.add(sign);
      const chestGeo = new THREE.BoxGeometry(0.8, 0.45, 0.5);
      const chestMat = new THREE.MeshStandardMaterial({ color: 0x6b4a26, roughness: 0.6, metalness: 0.3, emissive: 0x553300, emissiveIntensity: 0.4 });
      for (const [x, z] of [...CACHES, [250.6, -173]]) { const m = new THREE.Mesh(chestGeo, chestMat); m.position.set(x, DF.terrain(x, z) + 0.22, z); m.castShadow = true; scene.add(m); }
      makeFolk();
      reset(g);
      hud.map.addEventListener('click', () => { if (g.started && !g.paused && !g.hud.menuOpen) bigMap(); });
      g.renderer.domElement.addEventListener('click', () => {
        const el = g.renderer.domElement;
        if (!g.touch && g.started && !document.pointerLockElement && el.requestPointerLock) {
          try { const r = el.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* not allowed here */ }
        }
      });
      g.debug.state = S;
      g.debug.player = P;
      g.debug.horse = H;
    },
    hasSave: (g) => !!g.store.get('save', null),
    onReset: (g) => g.store.remove('save'),
    onStart(g) {
      reset(g);
      updateCamera(1);
      message('Dust Frontier\nOdalys is waiting on the porch of Juniper Ranch.', 5);
    },
    update,
    frame(dt) {
      world.animate(game.time, dt);
      if (!game.started) return;
      P.mapT = (P.mapT || 0) + dt;
      if (P.mapT < 0.05 && dt) return;
      P.mapT = 0;
      const blips = [{ x: H.x, z: H.z, color: '#b98a5a', r: 5 }];
      for (const f of S.foes) if (f.hp > 0) blips.push({ x: f.x, z: f.z, color: '#ff4a3a', r: 6 });
      for (const d of S.deer) blips.push({ x: d.x, z: d.z, color: d.hp > 0 ? '#d8b080' : '#ffffff', r: 4 });
      for (const c of S.cows) blips.push({ x: c.x, z: c.z, color: '#ffffff', r: 5 });
      const t = objectiveTarget();
      if (t) blips.push({ x: t.x, z: t.z, color: '#ffd24a', r: 8, edge: true });
      hud.drawMinimap({ base: world.mapImage, bounds: { x0: -480, z0: -480, size: 960 }, x: P.x, z: P.z, heading: P.yaw, range: P.mounted ? 220 : 130, blips });
    },
    attract(t) {
      const a = t * 0.05 + 2.2;
      game.camera.position.set(-40 + Math.sin(a) * 85, 24, Math.cos(a) * 60);
      game.camera.lookAt(-35, 3, 0);
      game.focus.set(-40, 0, 0);
      updateFolk(0.016);
    },
    pauseItems: () => [
      { label: 'Change view (first / third person)', action: () => { P.camMode = P.camMode === 'first' ? 'third' : 'first'; } },
      { label: 'Map', action: bigMap },
      { label: 'Drink a health tonic', action: drinkTonic },
    ],
    selfTest: (g) => DF.selfTest(g, { DG, P, H, S, GUNS, CACHES, teleport, aimAt, interaction, save, ambush, spawnDeer, world: () => world }),
  });
})();
