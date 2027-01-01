/* Neon Harbor: player, camera, combat, police and the game loop */
'use strict';

(function () {
  const THREE = window.THREE;
  const E3D = window.E3D;
  const NH = window.NH;
  const S = NH.state;
  const { clamp, angleDiff, lerp } = E3D;

  const WEAPONS = {
    pistol: { name: 'Sable P9 pistol', mag: 12, dmg: 34, rate: 0.26, auto: false, spread: 0.012, recoil: 0.028, reload: 1.2, pellets: 1, range: 90, price: 300, pack: 36, packPrice: 30, level: 1 },
    shotgun: { name: 'Breaker 12 shotgun', mag: 6, dmg: 16, rate: 0.85, auto: false, spread: 0.065, recoil: 0.085, reload: 2.2, pellets: 8, range: 40, price: 900, pack: 18, packPrice: 45, level: 1 },
    rifle: { name: 'Kestrel AR rifle', mag: 30, dmg: 24, rate: 0.11, auto: true, spread: 0.02, recoil: 0.015, reload: 1.8, pellets: 1, range: 160, price: 2200, pack: 90, packPrice: 80, level: 2 },
    sniper: { name: 'Longshore sniper', mag: 5, dmg: 140, rate: 1.3, auto: false, spread: 0.001, recoil: 0.1, reload: 2.6, pellets: 1, range: 400, price: 3500, pack: 15, packPrice: 90, level: 3 },
  };
  const ORDER = ['pistol', 'shotgun', 'rifle', 'sniper'];
  const MODS = {
    mag: { name: 'Extended magazine', price: 400 },
    grip: { name: 'Stabiliser grip (less recoil)', price: 500 },
    quiet: { name: 'Suppressor (quieter)', price: 650 },
  };

  const P = (S.player = { x: -45, y: 0, z: 232, vy: 0, h: Math.PI, yaw: Math.PI, pitch: -0.16, rpitch: 0, vehicle: null, weapons: {}, current: null, health: 100, maxHealth: 100 });
  let game = null, world = null, input = null, model = null;
  const tracers = [];

  const store = () => game.store;
  const level = () => 1 + Math.floor(Math.sqrt((P.xp || 0) / 100));
  const magSize = (id) => Math.round(WEAPONS[id].mag * (P.weapons[id] && P.weapons[id].mods.mag ? 1.5 : 1));

  /* ---------------- saved progress ---------------- */
  function freshSave() {
    return { money: 250, xp: 0, mission: 0, tokens: [], weapons: {}, current: null, outfit: { shirt: 0x1f7a8c, pants: 0x23262e, hair: 0x241a14, hairStyle: 'short', skin: 0xc68a63, hat: null, shoes: 0xe8e8e8 }, garage: [], jobs: 0, time: 17.2, day: 1 };
  }
  function save() {
    if (!P.outfit) return;
    store().set('save', {
      money: Math.round(P.money), xp: P.xp, mission: NH.Story.progress, tokens: P.tokens, weapons: P.weapons, current: P.current,
      outfit: P.outfit, garage: P.garage, jobs: P.jobs, time: game.environment.time, day: game.environment.day,
    });
  }
  function load() {
    const d = Object.assign(freshSave(), store().get('save', {}));
    P.money = d.money;
    P.xp = d.xp;
    P.tokens = d.tokens.slice();
    P.weapons = JSON.parse(JSON.stringify(d.weapons));
    P.current = d.current && P.weapons[d.current] ? d.current : null;
    P.outfit = Object.assign(freshSave().outfit, d.outfit);
    P.garage = d.garage.slice();
    P.jobs = d.jobs;
    NH.Story.progress = d.mission;
    game.environment.time = d.time;
    game.environment.day = d.day;
  }

  function addMoney(n, why) {
    P.money = Math.max(0, P.money + n);
    if (n > 0) game.audio.cash();
    if (why) game.hud.message(`${why}  ${n >= 0 ? '+' : '−'}$${Math.abs(Math.round(n))}`, 3);
  }
  function addXp(n) {
    const before = level();
    P.xp += n;
    if (level() > before) {
      applyLevel();
      P.health = P.maxHealth;
      game.audio.success();
      game.hud.message(`Level ${level()}! Health up.${level() === 2 ? ' Rifles now sold at Ironside.' : level() === 3 ? ' Sniper rifles now sold.' : ''}`, 4);
    }
  }
  function applyLevel() { P.maxHealth = Math.min(150, 100 + (level() - 1) * 10); }

  function giveWeapon(id, ammo) {
    if (!P.weapons[id]) P.weapons[id] = { mag: WEAPONS[id].mag, reserve: ammo === undefined ? WEAPONS[id].pack : ammo, mods: {} };
    else P.weapons[id].reserve += ammo === undefined ? WEAPONS[id].pack : ammo;
    if (!P.current) select(id);
  }
  function select(id) {
    if (id && !P.weapons[id]) return;
    if (P.current !== id) { P.current = id; P.reload = 0; P.cool = 0.25; game.audio.tone(500, 0.05, 'square', 0.08); }
    if (model) model.hold(id);
  }
  function cycleWeapon() {
    const list = [null, ...ORDER.filter((w) => P.weapons[w])];
    select(list[(list.indexOf(P.current) + 1) % list.length]);
    if (list.length === 1) game.hud.message('You have no weapons. Ironside Outfitters sells them.', 3);
  }
  function startReload() {
    const w = P.current && P.weapons[P.current];
    if (!w || P.reload > 0 || w.mag >= magSize(P.current) || w.reserve <= 0) return;
    P.reload = WEAPONS[P.current].reload;
    P.reloadTotal = P.reload;
    game.audio.reload();
  }
  function finishReload() {
    const w = P.weapons[P.current];
    const n = Math.min(magSize(P.current) - w.mag, w.reserve);
    w.mag += n;
    w.reserve -= n;
  }

  /* ---------------- shooting ---------------- */
  const RAY = { o: new THREE.Vector3(), d: new THREE.Vector3() };
  function aimDirection(out) {
    const p = P.pitch + P.rpitch;
    return out.set(Math.sin(P.yaw) * Math.cos(p), Math.sin(p), Math.cos(P.yaw) * Math.cos(p));
  }
  /* turn so that the crosshair (the camera's forward line) rests on a point */
  function aimAt(x, y, z) {
    const cam = game.camera.position;
    P.yaw = Math.atan2(x - cam.x, z - cam.z);
    P.pitch = Math.atan2(y - cam.y, Math.hypot(x - cam.x, z - cam.z));
  }
  /* distance along the ray to an upright cylinder, or null */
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
  function trace(o, d, range) {
    let best = world.col.ray(o, d, range), hit = best < range ? { kind: 'wall' } : null;
    if (d.y < -0.001 && o.y / -d.y < best) { best = o.y / -d.y; hit = { kind: 'ground' }; }
    const test = (t, kind, ref) => { if (t !== null && t < best) { best = t; hit = { kind, ref }; } };
    for (const a of S.agents) if (a.state !== 'down') test(rayCylinder(o, d, a.x, a.z, 0.42, 0, 1.85), 'agent', a);
    for (const q of S.peds) if (q.state !== 'down') test(rayCylinder(o, d, q.x, q.z, 0.38, 0, 1.8), 'ped', q);
    for (const v of S.vehicles) {
      if (v === P.vehicle || Math.abs(v.x - o.x) > range || Math.abs(v.z - o.z) > range) continue;
      for (const k of v.offsets) test(rayCylinder(o, d, v.x + Math.sin(v.h) * k, v.z + Math.cos(v.h) * k, v.r, 0.25, v.model.height), 'vehicle', v);
    }
    return { t: best, hit };
  }
  /* gently pull shots on to enemies close to the crosshair (stronger on touch) */
  function aimAssist(o, d, range) {
    const cone = game.touch ? 0.2 : 0.035;
    let best = null, bestAngle = cone;
    const consider = (x, y, z) => {
      const v = new THREE.Vector3(x - o.x, y - o.y, z - o.z), l = v.length();
      if (l > range || l < 1) return;
      v.divideScalar(l);
      const flat = Math.abs(angleDiff(Math.atan2(v.x, v.z), Math.atan2(d.x, d.z)));
      const angle = game.touch ? flat + Math.abs(Math.asin(v.y) - Math.asin(d.y)) * 0.3 : v.angleTo(d);
      if (angle < bestAngle && world.col.ray(o, v, l) >= l - 0.5) { bestAngle = angle; best = v; }
    };
    for (const a of S.agents) if (a.state !== 'down' && (a.faction === 'crew' || S.wanted > 0)) consider(a.x, 1.2, a.z);
    for (const v of S.vehicles) if (v.target && v.health > 0) consider(v.x, 0.9, v.z);
    if (best) d.copy(best);
    return !!best;
  }
  function tracer(a, b) {
    let t = tracers.find((q) => q.life <= 0);
    if (!t) return;
    const p = t.line.geometry.attributes.position;
    p.setXYZ(0, a.x, a.y, a.z);
    p.setXYZ(1, b.x, b.y, b.z);
    p.needsUpdate = true;
    t.line.visible = true;
    t.life = 0.06;
  }
  function fire() {
    const id = P.current, w = id && P.weapons[id];
    if (!w || P.reload > 0 || P.cool > 0) return false;
    const def = WEAPONS[id];
    if (w.mag <= 0) { P.cool = 0.3; game.audio.empty(); startReload(); if (w.reserve <= 0) game.hud.message('Out of ammo — Ironside sells more.', 2); return false; }
    w.mag--;
    P.cool = def.rate;
    P.combat = 1.2;
    const quiet = !!w.mods.quiet;
    game.audio.shot(quiet ? 'silenced' : id);
    const eye = P.vehicle ? 1.35 : P.crouch ? 1.1 : 1.5;
    const d = aimDirection(RAY.d);
    const cam = game.camera.position;
    const along = Math.max(0, (P.x - cam.x) * d.x + (P.y + eye - cam.y) * d.y + (P.z - cam.z) * d.z);
    const o = RAY.o.set(cam.x + d.x * along, cam.y + d.y * along, cam.z + d.z * along);
    const assisted = aimAssist(o, d, def.range);
    const spread = def.spread * (P.aiming ? 0.4 : 1) * (P.moveSpeed > 3 ? 1.8 : 1) * (P.crouch ? 0.7 : 1) * (assisted ? 0.3 : 1);
    const muzzle = new THREE.Vector3(P.x + Math.sin(P.yaw) * 0.6 - Math.cos(P.yaw) * 0.2, P.y + eye - 0.1, P.z + Math.cos(P.yaw) * 0.6 + Math.sin(P.yaw) * 0.2);
    for (let i = 0; i < def.pellets; i++) {
      const s = d.clone();
      s.x += (Math.random() - 0.5) * 2 * spread;
      s.y += (Math.random() - 0.5) * 2 * spread * (def.pellets > 1 ? 0.6 : 1);
      s.z += (Math.random() - 0.5) * 2 * spread;
      s.normalize();
      const r = trace(o, s, def.range);
      const end = o.clone().addScaledVector(s, r.t);
      if (i < 4) tracer(muzzle, end);
      if (!r.hit) continue;
      const dmg = def.dmg * (def.pellets > 1 ? clamp(1.4 - r.t / 28, 0.3, 1) : 1);
      if (r.hit.kind === 'agent') {
        const a = r.hit.ref;
        if (a.faction === 'police') crime(2, 'You shot at the police');
        NH.hurtAgent(a, dmg);
        NH.puff(end.x, end.y, end.z, 0xd9d2c0, 0.35, 0.25);
      } else if (r.hit.kind === 'ped') {
        const q = r.hit.ref;
        q.hp -= dmg;
        NH.knockDown(q, q.hp <= 0);
        if (q.onHit) q.onHit();
        else crime(2, 'You shot a bystander');
      } else if (r.hit.kind === 'vehicle') {
        const v = r.hit.ref;
        NH.damageVehicle(v, dmg * 0.22);
        NH.puff(end.x, end.y, end.z, 0xffc15a, 0.3, 0.2, { add: true, grow: 0 });
        if (v.type === 'police') crime(2, 'You shot at the police');
        if (v.onShot) v.onShot(v);
        else if (v.traffic && v.ai) { v.ai.mode = 'flee'; v.ai.speed = 18; crime(1, 'Shots fired at a car'); }
      } else {
        NH.puff(end.x, Math.max(0.05, end.y), end.z, r.hit.kind === 'ground' ? 0x8d8472 : 0xc9c4b8, 0.3, 0.4, { vy: 0.8 });
        NH.puff(end.x, Math.max(0.05, end.y), end.z, 0xffd27a, 0.18, 0.12, { add: true, grow: 0 });
      }
    }
    NH.puff(muzzle.x, muzzle.y, muzzle.z, 0xffd27a, quiet ? 0.2 : def.pellets > 1 ? 0.8 : 0.5, 0.06, { add: true, grow: 0, vy: 0 });
    if (!quiet) NH.puff(muzzle.x, muzzle.y, muzzle.z, 0xb9bcc4, 0.2, 0.7, { vy: 0.7, alpha: 0.35, grow: 3 });
    const kick = def.recoil * (w.mods.grip ? 0.6 : 1) * (P.crouch ? 0.8 : 1);
    P.rpitch += kick;
    P.pitch = clamp(P.pitch + kick * 0.18, -1.2, 0.95);
    P.yaw += (Math.random() - 0.5) * kick * 0.5;
    P.recoil = 1;
    P.shake = Math.min(0.5, P.shake + kick * 3);
    /* noise: people run, witnesses call it in */
    const radius = quiet ? 9 : 45;
    const witness = S.peds.some((q) => q.state !== 'down' && Math.hypot(q.x - P.x, q.z - P.z) < radius && !q.onHit) || S.agents.some((a) => a.faction === 'police' && NH.dist2(a, P) < 60);
    NH.scare(P.x, P.z, radius);
    const selfDefence = S.agents.some((a) => a.faction === 'crew' && a.state !== 'down' && NH.dist2(a, P) < 60) || NH.Story.shootingAllowed();
    if (witness && !selfDefence && S.wanted < 1) crime(1, 'Someone reported gunfire');
    return true;
  }
  function punch() {
    if (P.cool > 0) return;
    P.cool = 0.5;
    P.punch = 0.25;
    const fx = Math.sin(P.h), fz = Math.cos(P.h);
    for (const q of [...S.peds, ...S.agents]) {
      if (q.state === 'down') continue;
      const dx = q.x - P.x, dz = q.z - P.z, d = Math.hypot(dx, dz);
      if (d > 1.7 || (dx * fx + dz * fz) / (d || 1) < 0.3) continue;
      game.audio.hit();
      if (q.faction) { NH.hurtAgent(q, 35); if (q.faction === 'police') crime(2, 'You hit an officer'); }
      else { NH.knockDown(q, false); if (q.onHit) q.onHit(); else crime(1, 'You punched someone'); }
      break;
    }
  }

  /* ---------------- police and the wanted level ---------------- */
  function crime(points, why) {
    if (P.down || NH.Story.noPolice) return;
    const before = S.wanted;
    S.heat = Math.min(5, Math.max(S.heat + (points >= 2 ? points * 0.6 : 0.45), points));
    S.wanted = clamp(Math.floor(S.heat), 1, 5);
    S.unseen = 0;
    S.lastSeen = { x: P.x, z: P.z };
    if (S.wanted > before && why) game.hud.message(`${why}. Wanted level ${S.wanted}.`, 3);
  }
  function setWanted(n) {
    S.wanted = n;
    S.heat = n;
    S.unseen = 0;
    S.lastSeen = { x: P.x, z: P.z };
  }
  function clearWanted(message) {
    if (!S.wanted) return;
    S.wanted = 0;
    S.heat = 0;
    for (const v of S.vehicles) if (v.cop) { v.sirenOn = false; v.direct = false; rejoin(v); v.ai.mode = 'cruise'; v.ai.speed = 11; v.ai.halt = false; v.traffic = true; v.cop = false; v.ai.route = []; }
    if (message) { game.hud.message(message, 3); game.audio.success(); }
  }
  function rejoin(v) {
    const n = world.nearestNode(world.graph, v.x, v.z), node = world.graph[n];
    if (!v.ai) NH.startAI(v, node.links[0], n, { driver: 'police', mode: 'route' });
    v.ai.pts = [{ x: node.x, z: node.z, stop: n, from: node.links[0] }];
    v.ai.from = node.links[0];
    v.ai.to = n;
  }
  function spawnCop() {
    const g = world.graph;
    for (let tries = 0; tries < 60; tries++) {
      const a = NH.pick(g), b = g[NH.pick(a.links)];
      const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, d = Math.hypot(x - P.x, z - P.z);
      /* once you have slipped away from where they last saw you, new cars start further off */
      const away = S.lastSeen && Math.hypot(P.x - S.lastSeen.x, P.z - S.lastSeen.z) > 60;
      if (d < (away ? 120 : 75) || d > 190 || S.vehicles.some((v) => Math.hypot(v.x - x, v.z - z) < 10)) continue;
      const v = NH.createVehicle('police', x, z, 0, { props: { cop: true } });
      NH.spawnOnEdge(v, a.id, b.id, 0.5);
      NH.startAI(v, a.id, b.id, { driver: 'police', mode: 'route', speed: 22 });
      v.sirenOn = true;
      v.repath = 0;
      return v;
    }
    return null;
  }
  function chaseDrive(v, dt) {
    const d = NH.dist2(v, P);
    const want = Math.atan2(P.x - v.x, P.z - v.z), diff = angleDiff(want, v.h);
    const ram = P.vehicle && S.wanted >= 3;
    let throttle = d > 16 ? 1 : ram ? 0.8 : d > 8 && !P.vehicle ? 0.25 : P.vehicle && Math.abs(P.vehicle.speed) > 5 ? 0.9 : -0.6;
    if (Math.abs(diff) > 1 && Math.abs(v.speed) > 9) throttle = -0.4;
    if (!ram && d < 9 && v.speed < 1) throttle = 0;
    let steer = clamp(-diff * 1.8, -1, 1);
    v.stuck = Math.abs(v.speed) < 1.2 && throttle > 0.3 ? (v.stuck || 0) + dt : Math.max(0, (v.stuck || 0) - dt * 0.3);
    if (v.stuck > 1.2) { v.reverse = 1.3; v.stuck = 0; }
    if (v.reverse > 0) { v.reverse -= dt; throttle = -1; steer = -steer; }
    NH.drive(v, throttle, steer, false, dt);
  }
  function updatePolice(dt) {
    if (!S.wanted) { P.arrest = 0; game.audio.siren(0); return; }
    const want = Math.min(S.wanted + 1, game.touch ? 4 : 5);
    const cops = S.vehicles.filter((v) => v.cop);
    S.spawnCool = (S.spawnCool || 0) - dt;
    if (cops.filter((v) => v.health > 0).length < want && S.spawnCool <= 0) { spawnCop(); S.spawnCool = cops.length ? 4 - S.wanted * 0.4 : 0.1; }
    let seen = false, nearest = 999;
    for (const v of cops) {
      const d = NH.dist2(v, P);
      if (v.health <= 0 || d > 260) { if (d > 90) NH.removeVehicle(v); else { v.sirenOn = false; v.ai.halt = true; v.direct = false; } continue; }
      nearest = Math.min(nearest, d);
      const sees = d < 75 && NH.canSee(v, P, 75);
      if (sees) seen = true;
      v.repath -= dt;
      const direct = (sees && d < 42) || v.reverse > 0;
      if (direct) {
        v.direct = true;
        v.ai.halt = false;
        if (v.officerOut && d < 30) NH.drive(v, 0, 0, true, dt);
        else chaseDrive(v, dt);
        if (!v.officerOut && d < 17 && Math.abs(v.speed) < 7 && (!P.vehicle || Math.abs(P.vehicle.speed) < 3)) {
          v.officerOut = true;
          const a = NH.spawnAgent('police', v.x + Math.cos(v.h) * 1.7, v.z - Math.sin(v.h) * 1.7, { weapon: 'pistol', accuracy: 0.2 + S.wanted * 0.04, damage: 6, alerted: true, car: v });
          a.h = v.h;
        }
      } else {
        if (v.direct) { v.direct = false; rejoin(v); v.repath = 0; }
        if (v.officerOut && d > 45) v.officerOut = false;
        if (v.repath <= 0) {
          v.repath = 1.4;
          const goal = world.nearestNode(world.graph, S.lastSeen.x, S.lastSeen.z);
          v.ai.route = world.astar(world.graph, v.ai.to, goal).slice(1);
          v.ai.speed = 18 + S.wanted * 2;
          v.ai.mode = 'route';
        }
      }
    }
    for (const a of S.agents) if (a.faction === 'police' && a.state !== 'down' && NH.dist2(a, P) < 50 && NH.canSee(a, P, 50)) seen = true;
    if (seen) { S.unseen = 0; S.lastSeen = { x: P.x, z: P.z }; }
    /* hiding right where they last saw you takes much longer than getting away */
    else S.unseen += dt * (Math.hypot(P.x - S.lastSeen.x, P.z - S.lastSeen.z) > 40 ? 1 : 0.35);
    S.escapeNeed = 9 + S.wanted * 3;
    if (S.unseen > S.escapeNeed) { clearWanted('You lost the police.'); addXp(30); return; }
    game.audio.siren(clamp(1 - nearest / 120, 0, 1));
    /* arrest: standing still next to an officer, or boxed in while stopped */
    let held = false;
    if (!P.vehicle) held = S.agents.some((a) => a.faction === 'police' && a.state !== 'down' && NH.dist2(a, P) < 2.3) && P.moveSpeed < 2.5;
    else held = Math.abs(P.vehicle.speed) < 2 && cops.some((v) => NH.dist2(v, P) < 7);
    P.arrest = held ? (P.arrest || 0) + dt : 0;
    if (P.arrest > (P.vehicle ? 3.5 : 1.3)) knockedOut('arrest');
  }

  /* ---------------- health ---------------- */
  function hurt(amount, source) {
    if (P.down || P.god) return;
    if (P.vehicle && source !== 'crash') {
      NH.damageVehicle(P.vehicle, amount * 0.9);
      amount *= P.vehicle.type === 'bike' ? 0.8 : 0.3;
    }
    P.health -= amount;
    P.hurtAt = game.time;
    P.shake = Math.min(0.8, P.shake + amount / 40);
    if (source !== 'crash') game.audio.hit();
    game.hud.flash('rgba(255,30,40,.75)');
    if (P.health <= 0) knockedOut(source);
  }
  function knockedOut(reason) {
    if (P.down) return;
    P.health = Math.max(0, P.health);
    P.down = { t: 2.6, reason };
    game.audio.fail();
    game.hud.message(reason === 'arrest' ? 'BUSTED' : 'KNOCKED OUT', 2.6);
  }
  function respawn() {
    const reason = P.down.reason;
    P.down = null;
    const fee = Math.min(P.money, Math.round(120 + P.money * 0.05));
    P.money -= fee;
    leaveVehicle(true);
    clearWanted();
    NH.clearPeople();
    NH.Story.fail(reason === 'arrest' ? 'You were arrested' : 'You were knocked out');
    const h = world.PLACES.hospital;
    teleport(h.x + 4, h.z, 0);
    P.health = P.maxHealth;
    game.environment.time = (game.environment.time + 3) % 24;
    game.hud.message(`St. Alba's patched you up. ${reason === 'arrest' ? 'Fine and medical fee' : 'Medical fee'}: $${fee}`, 5);
    NH.managePeds(12);
    save();
  }

  /* ---------------- vehicles ---------------- */
  function nearestVehicle(range) {
    let best = null, bd = range || 3.2;
    for (const v of S.vehicles) {
      if (v.health <= 0 && !v.owned) continue;
      for (const o of v.offsets) {
        const d = Math.hypot(v.x + Math.sin(v.h) * o - P.x, v.z + Math.cos(v.h) * o - P.z) - v.r;
        if (d < bd) { bd = d; best = v; }
      }
    }
    return best;
  }
  function enterVehicle(v) {
    if (v.driver === 'ai' || v.driver === 'police') {
      const x = v.x + Math.cos(v.h) * 1.8, z = v.z - Math.sin(v.h) * 1.8;
      if (!v.noDriver) {
        const q = NH.spawnPed(x, z);
        q.state = 'flee';
        q.t = 8;
        q.fleeFrom = { x: v.x, z: v.z };
      }
      const seen = S.peds.length > 1 || v.cop;
      if (v.cop) crime(2, 'You stole a police cruiser');
      else if (seen && !v.mission) crime(1, 'Carjacking reported');
    }
    v.ai = null;
    v.direct = false;
    v.traffic = false;
    v.cop = false;
    v.sirenOn = false;
    v.parked = false;
    v.driver = 'player';
    v.bump = null;
    P.vehicle = v;
    P.crouch = false;
    P.aiming = false;
    P.camYaw = 0;
    P.lookIdle = 2;
    P.yaw = v.h;
    P.pitch = -0.2;
    model.group.visible = v.type === 'bike';
    model.hold(null);
    game.audio.door();
    NH.Story.entered(v);
  }
  function leaveVehicle(force) {
    const v = P.vehicle;
    if (!v) return true;
    if (!force && Math.abs(v.speed) > 9) { game.hud.message('Slow down before getting out.', 2); return false; }
    v.driver = null;
    v.braking = false;
    P.vehicle = null;
    for (const side of [1, -1, 2]) {
      const p = side === 2 ? { x: v.x - Math.sin(v.h) * (v.model.length / 2 + 0.8), z: v.z - Math.cos(v.h) * (v.model.length / 2 + 0.8) } : { x: v.x + Math.cos(v.h) * (v.r + 0.7) * side, z: v.z - Math.sin(v.h) * (v.r + 0.7) * side };
      const q = { x: p.x, z: p.z };
      const blocked = world.col.pushOut(q, 0.3, 0.3);
      P.x = q.x;
      P.z = q.z;
      if (!blocked) break;
    }
    P.y = 0;
    P.h = v.h;
    model.group.visible = true;
    model.hold(P.current);
    game.audio.door();
    game.audio.engine(false, 0);
    return true;
  }
  function teleport(x, z, h) {
    if (P.vehicle) {
      const v = P.vehicle;
      v.x = x;
      v.z = z;
      v.h = h === undefined ? v.h : h;
      v.vx = v.vz = v.speed = 0;
    }
    P.x = x;
    P.z = z;
    P.y = 0;
    P.vy = 0;
    if (h !== undefined) { P.h = h; P.yaw = h; }
  }
  function spawnOwned(type, x, z, h, color) {
    const v = NH.createVehicle(type, x, z, h, { color, props: { owned: true, parked: true } });
    return v;
  }

  /* ---------------- the player on foot and at the wheel ---------------- */
  function updateOnFoot(dt) {
    const m = input.move, mag = Math.hypot(m.x, m.y);
    if (input.pressed('crouch')) P.crouch = !P.crouch;
    if (input.pressed('run') && game.touch) P.sprint = !P.sprint;
    const sprint = (game.touch ? P.sprint : input.down('run')) && !P.crouch && !P.aiming && m.y > 0.1;
    const walk = input.key('KeyX') || mag < 0.6;
    let speed = P.crouch ? 1.7 : sprint && P.stamina > 0 ? 7.4 : walk ? 1.9 : 4.4;
    if (P.aiming) speed = Math.min(speed, 2.6);
    if (mag < 0.08) speed = 0;
    P.stamina = clamp(P.stamina + (sprint && speed > 6 ? -13 : 18) * dt, 0, 100);
    const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw), rx = -fz, rz = fx;
    let dx = fx * m.y + rx * m.x, dz = fz * m.y + rz * m.x;
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    const facing = P.aiming || P.combat > 0 || P.camMode === 'first';
    if (speed > 0) {
      P.x += dx * speed * dt;
      P.z += dz * speed * dt;
      if (!facing) P.h += angleDiff(Math.atan2(dx, dz), P.h) * Math.min(1, dt * 12);
    }
    if (facing) P.h += angleDiff(P.yaw, P.h) * Math.min(1, dt * 20);
    if (input.pressed('jump') && P.y <= 0.001) { P.vy = 5.4; P.crouch = false; game.audio.jump(); }
    P.vy -= 15 * dt;
    P.y = Math.max(0, P.y + P.vy * dt);
    if (P.y === 0) P.vy = 0;
    world.col.pushOut(P, 0.32, P.y + 0.25);
    for (const v of S.vehicles) {
      if (P.y > 1.2 || Math.abs(v.x - P.x) > 6 || Math.abs(v.z - P.z) > 6) continue;
      for (const o of v.offsets) {
        const ox = v.x + Math.sin(v.h) * o, oz = v.z + Math.cos(v.h) * o, d = Math.hypot(P.x - ox, P.z - oz), min = v.r + 0.3;
        if (d < min && d > 0.001) {
          P.x = ox + ((P.x - ox) / d) * min;
          P.z = oz + ((P.z - oz) / d) * min;
          if (Math.abs(v.speed) > 6 && v.driver !== null && game.time - (P.runOver || 0) > 1) { P.runOver = game.time; hurt(Math.abs(v.speed) * 1.4, 'crash'); P.vy = 3; }
        }
      }
    }
    P.moveSpeed = speed;
    if (speed > 0 && P.y === 0) {
      P.stepT += dt * speed;
      if (P.stepT > (speed > 5 ? 2.1 : 1.3)) { P.stepT = 0; game.audio.step(speed > 5); }
    }
    model.group.position.set(P.x, P.y + 0.04, P.z);
    model.group.rotation.y = P.h;
    const mode = P.down ? 'down' : P.y > 0.05 ? 'jump' : P.crouch ? 'crouch' : P.punch > 0 ? 'punch' : speed > 3 ? 'run' : speed > 0 ? 'walk' : 'idle';
    model.animate(dt, { mode, speed, aim: !!P.current && (P.aiming || P.combat > 0), pitch: P.pitch + P.rpitch, reload: P.reload > 0 ? 1 - P.reload / P.reloadTotal : 0, recoil: P.recoil });
  }
  function updateDriving(dt) {
    const v = P.vehicle, m = input.move;
    const brake = input.down('jump') || input.down('brake');
    NH.drive(v, P.down ? 0 : m.y, P.down ? 0 : m.x, brake || !!P.down, dt);
    if (input.pressed('horn')) { game.audio.horn(); NH.scare(v.x + Math.sin(v.h) * 7, v.z + Math.cos(v.h) * 7, 6); }
    P.x = v.x;
    P.z = v.z;
    P.y = 0;
    P.h = v.h;
    P.moveSpeed = Math.abs(v.speed);
    game.audio.engine(v.health > 0 && v.fuel > 0, clamp((Math.abs(v.speed) / v.spec.max) * 0.8 + Math.abs(m.y) * 0.2, 0, 1), v.type);
    if (Math.abs(v.steer) > 0.5 && Math.abs(v.speed) > 18 && brake) NH.puff(v.x - Math.sin(v.h) * 2, 0.2, v.z - Math.cos(v.h) * 2, 0xcfd2d8, 0.8, 0.7, { alpha: 0.4 });
    if (v.type === 'bike') {
      model.group.position.set(v.x - Math.sin(v.h) * 0.25, 0.04, v.z - Math.cos(v.h) * 0.25);
      model.group.rotation.set(0, v.h, v.model.body.rotation.z);
      model.animate(dt, { mode: 'ride', speed: 0 });
    }
    if (v.health <= 0 && !v.warned) { v.warned = true; game.hud.message('The engine has given up. Get out, or have it towed to a garage.', 4); }
    if (v.fuel <= 0 && !v.warnedFuel) { v.warnedFuel = true; game.hud.message('Out of fuel.', 3); }
  }

  /* ---------------- camera ---------------- */
  function updateCamera(dt) {
    const cam = game.camera, v = P.vehicle;
    const look = input.takeLook(), zoom = input.takeZoom();
    const sens = (P.scoped ? 0.0011 : 0.0048);
    if (look.x || look.y) { P.yaw -= look.x * sens; P.pitch = clamp(P.pitch - look.y * sens * 0.8, -1.2, 0.95); P.lookIdle = 0; }
    else P.lookIdle += dt;
    P.zoom = clamp(P.zoom + zoom * 0.6, -2, 5);
    P.rpitch *= Math.exp(-9 * dt);
    if (v) {
      if (P.lookIdle > 1.1 && Math.abs(v.speed) > 1) {
        P.yaw += angleDiff(v.h, P.yaw) * Math.min(1, dt * 3.5);
        P.pitch = lerp(P.pitch, -0.19, Math.min(1, dt * 2));
      }
    }
    const scoped = !v && P.aiming && P.current === 'sniper';
    P.scoped = scoped;
    const dir = aimDirection(RAY.d);
    const eye = v ? (v.type === 'bike' ? 1.55 : v.model.height + 0.12) : (P.crouch ? 1.15 : 1.62);
    const first = P.camMode === 'first' || scoped;
    if (first) {
      const f = v ? (v.type === 'bike' ? 0.15 : 0.75) : 0.16, h = v ? v.h : P.h;
      cam.position.set(P.x + Math.sin(h) * f, P.y + eye, P.z + Math.cos(h) * f);
    } else {
      const rx = -Math.cos(P.yaw), rz = Math.sin(P.yaw);
      const shoulder = v ? 0 : game.portrait ? (P.aiming ? 0.4 : 0.22) : P.aiming ? 0.65 : 0.42;
      let dist = v ? (v.type === 'bike' ? 5.6 : v.type === 'truck' ? 12 : 7.4) + Math.abs(v.speed) * 0.03 : P.aiming ? (game.portrait ? 3.2 : 2.3) : 4.3;
      if (game.portrait && !P.aiming) dist *= 1.12;
      dist += v || !P.aiming ? P.zoom : 0;
      const t = { x: P.x + rx * shoulder, y: P.y + (v ? 1.9 : P.crouch ? 1.3 : 1.72), z: P.z + rz * shoulder };
      const back = { x: -dir.x, y: -dir.y, z: -dir.z };
      const free = world.col.ray(t, back, dist + 0.3) - 0.3;
      dist = Math.max(0.8, Math.min(dist, free));
      cam.position.set(t.x + back.x * dist, Math.max(0.35, t.y + back.y * dist), t.z + back.z * dist);
    }
    if (P.shake > 0.001) {
      cam.position.x += (Math.random() - 0.5) * P.shake * 0.12;
      cam.position.y += (Math.random() - 0.5) * P.shake * 0.12;
      P.shake *= Math.exp(-7 * dt);
    }
    cam.lookAt(cam.position.x + dir.x * 10, cam.position.y + dir.y * 10, cam.position.z + dir.z * 10);
    const base = game.portrait ? 76 : 62;
    const fov = scoped ? 17 : P.aiming && !v ? base - 14 : base + (v ? Math.min(14, Math.abs(v.speed) * 0.28) : P.moveSpeed > 6 ? 5 : 0);
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 9); cam.updateProjectionMatrix(); }
    if (model) model.rig.visible = !first;
    updateViewWeapon(first && !v && !scoped && !P.down ? P.current : null);
  }
  /* in first person the body is hidden and the weapon is drawn in front of the camera */
  function updateViewWeapon(kind) {
    if (kind !== P.viewKind) {
      if (P.view) { game.camera.remove(P.view); P.view.geometry.dispose(); }
      P.viewKind = kind;
      P.view = kind ? E3D.models.weapon(kind) : null;
      if (P.view) { P.view.castShadow = false; game.camera.add(P.view); }
    }
    if (!P.view) return;
    const dip = P.reload > 0 ? Math.sin((1 - P.reload / P.reloadTotal) * Math.PI) : 0;
    const bob = P.moveSpeed > 0.5 ? Math.sin(game.time * P.moveSpeed * 2.4) * 0.008 : 0;
    const side = P.aiming ? 0.02 : game.portrait ? 0.14 : 0.24;
    P.view.position.set(side, -0.2 - dip * 0.18 + bob + (P.aiming ? -0.05 : 0), (P.aiming ? -0.68 : -0.55) + P.recoil * 0.07);
    P.view.rotation.set(P.recoil * 0.12 - dip * 0.7, Math.PI, 0);
  }

  /* ---------------- HUD, map and GPS ---------------- */
  const DISTRICTS = [
    ['Harbor River', (x) => x > 165 && x < 275], ['Gull Point', (x, z) => z > 312 && x > 340], ['Calder Beach', (x, z) => z > 312], ['Northfields', (x, z) => z < -270],
    ['Ironworks', (x) => x >= 275], ['Western Woods', (x) => x < -372], ['Riverfront', (x) => x > 100], ['Elm Terraces', (x) => x < -180], ['Lantern Row', (x, z) => z > 213 && x > -92], ['Downtown', () => true],
  ];
  const district = () => DISTRICTS.find((d) => d[1](P.x, P.z))[0];
  function route(target) {
    const g = world.graph;
    if (!target) return null;
    if (game.time - (P.routeAt || 0) > 0.7 || !P.route || P.routeKey !== Math.round(target.x) + ':' + Math.round(target.z)) {
      P.routeAt = game.time;
      P.routeKey = Math.round(target.x) + ':' + Math.round(target.z);
      if (Math.hypot(target.x - P.x, target.z - P.z) < 60) P.route = [{ x: P.x, z: P.z }, target];
      else P.route = [{ x: P.x, z: P.z }, ...world.astar(g, world.nearestNode(g, P.x, P.z), world.nearestNode(g, target.x, target.z)).map((i) => g[i]), target];
    } else P.route[0] = { x: P.x, z: P.z };
    return P.route;
  }
  function updateHud() {
    const hud = game.hud, v = P.vehicle;
    hud.health(P.health, P.maxHealth);
    hud.money(P.money);
    hud.info(`Level ${level()} · ${district()}`);
    hud.wanted(S.wanted, S.wanted && S.unseen > 1);
    hud.clock(`${game.environment.clock()}  day ${game.environment.day}${game.environment.weather === 'clear' ? '' : ' · ' + game.environment.weather}`);
    if (v) hud.stats(`${Math.round(Math.abs(v.speed) * 3.6)} km/h\n${v.spec.name}\nBody ${Math.round(v.health)}% · Fuel ${Math.round(v.fuel)}%`);
    else {
      const w = P.current && P.weapons[P.current];
      hud.stats(w ? `${WEAPONS[P.current].name}\n${P.reload > 0 ? 'Reloading…' : `${w.mag} / ${w.reserve}`}` : P.stamina < 98 ? `Stamina ${Math.round(P.stamina)}%` : '');
    }
    hud.crosshair(P.scoped ? 'scope' : !v && P.current && (P.aiming || P.combat > 0 || !game.touch) ? 'dot' : null);
    const act = !P.down && interaction();
    hud.prompt(act ? `${game.touch ? 'USE' : 'E'} · ${act.label}` : null);
    if (game.touch) {
      input.show(v ? ['brake', 'use', 'cam', 'horn', 'map'] : P.current ? ['fire', 'jump', 'use', 'aim', 'run', 'reload', 'weapon', 'crouch', 'cam'] : ['fire', 'jump', 'use', 'run', 'weapon', 'crouch', 'cam', 'map']);
      const run = game.ui.querySelector('[data-id=run]'), cr = game.ui.querySelector('[data-id=crouch]'), aim = game.ui.querySelector('[data-id=aim]'), fb = game.ui.querySelector('[data-id=fire]');
      run.classList.toggle('on', !!P.sprint);
      cr.classList.toggle('on', !!P.crouch);
      aim.classList.toggle('on', !!P.aimToggle);
      const label = P.current ? 'FIRE' : 'PUNCH';
      if (fb.textContent !== label) fb.textContent = label;
    }
  }
  function drawMap() {
    const target = NH.Story.target();
    const blips = NH.Story.blips();
    for (const v of S.vehicles) {
      if (v.cop) blips.push({ x: v.x, z: v.z, color: Math.floor(game.time * 4) % 2 ? '#2f6bff' : '#ff3040', r: 7, edge: true });
      else if (v.owned && v !== P.vehicle) blips.push({ x: v.x, z: v.z, color: '#7dff8a', r: 4 });
    }
    for (const a of S.agents) if (a.state !== 'down') blips.push({ x: a.x, z: a.z, color: a.faction === 'police' ? '#2f6bff' : '#ff3040', r: 5 });
    if (target) blips.push({ x: target.x, z: target.z, color: '#ffd24a', r: 9, edge: true });
    game.hud.drawMinimap({ base: world.mapImage, bounds: { x0: -480, z0: -480, size: 960 }, x: P.x, z: P.z, heading: P.yaw, range: P.vehicle ? 240 : 150, blips, route: route(target) });
  }
  function openMap() {
    const c = document.createElement('canvas');
    c.width = c.height = 640;
    const g = c.getContext('2d'), k = 640 / 960;
    g.drawImage(world.mapImage, 0, 0, 640, 640);
    const dot = (x, z, color, r) => { g.fillStyle = color; g.strokeStyle = '#000'; g.lineWidth = 3; g.beginPath(); g.arc((x + 480) * k, (z + 480) * k, r, 0, 7); g.fill(); g.stroke(); };
    const target = NH.Story.target();
    if (target) dot(target.x, target.z, '#ffd24a', 9);
    dot(P.x, P.z, '#ffffff', 7);
    const items = Object.entries(world.PLACES).map(([id, p]) => ({ label: p.name, note: `${Math.round(Math.hypot(p.x - P.x, p.z - P.z))} m · set GPS`, action: () => { P.waypoint = id; game.hud.message(`GPS set: ${p.name}`, 2); } }));
    if (P.waypoint) items.unshift({ label: 'Clear GPS', action: () => { P.waypoint = null; } });
    game.hud.menu({ title: 'Port Calder', text: `Harbor tokens found: ${P.tokens.length}/${world.TOKENS.length}`, canvas: c, items });
  }

  function interaction() {
    const story = NH.Story.interaction();
    if (story) return story;
    const v = P.vehicle;
    if (v) return Math.abs(v.speed) < 9 ? { label: 'Get out', action: () => leaveVehicle() } : null;
    const near = nearestVehicle();
    if (near) return { label: `${near.driver ? 'Take' : 'Get in'} ${near.spec.name}`, action: () => enterVehicle(near) };
    return null;
  }

  /* ---------------- main loop ---------------- */
  function update(dt) {
    const env = game.environment;
    if (P.down) {
      P.down.t -= dt;
      if (P.down.t <= 0) respawn();
    }
    P.cool = Math.max(0, P.cool - dt);
    P.combat = Math.max(0, P.combat - dt);
    P.punch = Math.max(0, P.punch - dt);
    P.recoil = Math.max(0, P.recoil - dt * 7);
    if (P.reload > 0) { P.reload -= dt; if (P.reload <= 0) { P.reload = 0; finishReload(); } }

    if (!P.down) {
      if (input.pressed('cam')) P.camMode = P.camMode === 'first' ? 'third' : 'first';
      if (input.pressed('map')) { openMap(); return; }
      if (input.pressed('weapon')) cycleWeapon();
      for (let i = 0; i < 4; i++) if (input.pressed('w' + (i + 1))) select(ORDER[i]);
      if (input.pressed('holster')) select(null);
      if (input.pressed('reload')) startReload();
      if (input.pressed('aim') && game.touch) P.aimToggle = !P.aimToggle;
      P.aiming = !P.vehicle && !!P.current && ((game.touch && P.aimToggle) || input.mouseAim || (!game.touch && input.down('aim')));
      const click = input.takeClick();
      const trigger = input.pressed('fire') || click;
      const held = input.down('fire') || input.mouseHeld;
      if (!P.vehicle || P.vehicle.type !== 'bike') {
        if (P.current && (trigger || (held && (WEAPONS[P.current].auto || P.cool === 0)))) fire();
        else if (!P.current && !P.vehicle && trigger) punch();
      }
      if (input.pressed('use')) {
        const act = interaction();
        if (act) { act.action(); if (game.hud.menuOpen) return; }
      }
    }

    if (P.vehicle) updateDriving(dt);
    else {
      if (P.down) { model.animate(dt, { mode: 'down' }); P.moveSpeed = 0; } else updateOnFoot(dt);
    }
    NH.updateVehicles(dt);
    NH.updatePeds(dt);
    NH.updateAgents(dt);
    NH.updateParticles(dt);
    updatePolice(dt);
    NH.Story.update(dt);

    for (const t of tracers) if (t.life > 0) { t.life -= dt; if (t.life <= 0) t.line.visible = false; }
    if (P.health < P.maxHealth * 0.5 && game.time - (P.hurtAt || -99) > 8 && !P.down) P.health = Math.min(P.maxHealth * 0.5, P.health + dt * 4);

    P.manage = (P.manage || 0) - dt;
    if (P.manage <= 0) { P.manage = 0.7; NH.manageTraffic(); NH.managePeds(); }
    P.weather -= dt;
    if (P.weather <= 0) {
      const r = Math.random();
      env.setWeather(r < 0.62 ? 'clear' : r < 0.85 ? 'rain' : 'fog');
      P.weather = 90 + Math.random() * 120;
    }
    game.audio.rain(env.rainAmount);
    P.autosave = (P.autosave || 0) + dt;
    if (P.autosave > 8 && !P.down) { P.autosave = 0; save(); }

    updateCamera(dt);
    game.focus.set(P.x, 0, P.z);
    animateWorld(dt);
    updateHud();
  }
  function animateWorld(dt) {
    world.updateSignals(game.time);
    for (const t of world.turbines) t.rotation.z += dt * 0.9;
    world.water.offset.x += dt * 0.11;
    world.water.offset.y += dt * 0.07;
    P.chimney = (P.chimney || 0) - dt;
    if (P.chimney <= 0) {
      P.chimney = 0.45;
      for (const c of world.chimneys) if (Math.hypot(c.x - P.x, c.z - P.z) < 320) NH.puff(c.x, c.y, c.z, 0x8d9096, 3, 5, { vy: 2.4, vx: 1.2, grow: 3, alpha: 0.4 });
    }
  }

  /* ---------------- set up and reset ---------------- */
  function resetWorld() {
    for (let i = S.vehicles.length - 1; i >= 0; i--) NH.removeVehicle(S.vehicles[i]);
    NH.clearPeople();
    Object.assign(P, { x: -45, y: 0, z: 219, vy: 0, h: Math.PI / 2, yaw: Math.PI / 2, pitch: -0.14, rpitch: 0, vehicle: null, weapons: {}, current: null, crouch: false, sprint: false, aimToggle: false, aiming: false, scoped: false, down: null, camMode: 'third', zoom: 0, lookIdle: 9, shake: 0, cool: 0, combat: 0, punch: 0, recoil: 0, reload: 0, moveSpeed: 0, stepT: 0, stamina: 100, waypoint: null, route: null, weather: 140, god: false, manage: 0, hurtAt: -99, arrest: 0 });
    S.wanted = 0;
    S.heat = 0;
    S.unseen = 0;
    game.audio.quiet();
    game.environment.setWeather('clear');
    game.environment.rainAmount = 0;
    game.environment.fogAmount = 0;
    model.group.visible = true;
    model.group.rotation.set(0, P.h, 0);
  }
  function startWorld() {
    load();
    applyLevel();
    P.health = P.maxHealth;
    model.setColors(P.outfit);
    model.hold(P.current);
    /* rebuild hats and hair to match the saved outfit */
    rebuildPlayer();
    /* a few vehicles waiting near home, and some around town */
    spawnOwned('sedan', -30, 213, -Math.PI / 2, 0x1f7a8c);
    spawnOwned('bike', -60, 218, -Math.PI / 2, 0xd0342c);
    for (const [type, x, z, h] of [['sports', -150, -228, Math.PI / 2], ['suv', -120, 141, 0], ['taxi', -83, -28, 0], ['sedan', -240, 52, Math.PI / 2], ['van', 8, 180, 0], ['suv', 380, 195, Math.PI / 2]]) {
      NH.createVehicle(type, x, z, h, { props: { parked: true } });
    }
    NH.Story.reset();
    model.group.position.set(P.x, 0.04, P.z);
    NH.manageTraffic(40);
    NH.managePeds(8);
    updateCamera(0.016);
    updateHud();
  }
  function rebuildPlayer() {
    game.scene.remove(model.group);
    model = E3D.models.human(P.outfit);
    game.scene.add(model.group);
    model.group.position.set(P.x, P.y + 0.04, P.z);
    model.group.rotation.y = P.h;
    model.hold(P.vehicle ? null : P.current);
    model.group.visible = !P.vehicle || P.vehicle.type === 'bike';
    NH.playerModel = model;
  }

  function init(g) {
    game = g;
    input = g.input;
    S.game = g;
    world = S.world = NH.World.build(g);
    NH.initParticles(g.scene);
    const mat = new THREE.LineBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0.85 });
    for (let i = 0; i < 16; i++) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const line = new THREE.Line(geo, mat);
      line.frustumCulled = false;
      line.visible = false;
      g.scene.add(line);
      tracers.push({ line, life: 0 });
    }
    model = E3D.models.human(freshSave().outfit);
    g.scene.add(model.group);
    g.scene.add(g.camera); /* so the first-person weapon is drawn */
    model.group.position.set(P.x, 0.04, P.z);
    model.group.rotation.y = P.h;
    NH.playerModel = model;
    P.money = 0;
    P.tokens = [];
    g.hud.map.addEventListener('click', () => { if (g.started && !g.paused && !g.hud.menuOpen) openMap(); });
    window.addEventListener('pagehide', () => { if (g.started) save(); });
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyL' && g.started && !g.touch && g.renderer.domElement.requestPointerLock) g.renderer.domElement.requestPointerLock();
    });
    g.debug.NH = NH;
  }

  NH.Core = {
    WEAPONS, ORDER, MODS, P, save, level, addMoney, addXp, giveWeapon, select, magSize, startReload, fire, crime, setWanted, clearWanted, aimAt,
    hurt, knockedOut, enterVehicle, leaveVehicle, teleport, spawnOwned, nearestVehicle, rebuildPlayer, district, aimDirection,
  };
  NH.hurt = hurt;
  NH.crime = crime;
  NH.onRam = (other, hard) => {
    if (other.type === 'police') crime(1, 'You rammed a police car');
    else if (other.traffic && other.driver === 'ai' && hard > 9 && S.peds.length) crime(1, 'Dangerous driving reported');
  };

  const actions = [
    { id: 'fire', label: 'FIRE', keys: ['KeyF'] },
    { id: 'jump', label: 'JUMP', keys: ['Space'] },
    { id: 'use', label: 'USE', keys: ['KeyE', 'Enter'] },
    { id: 'aim', label: 'AIM', keys: ['KeyQ'] },
    { id: 'run', label: 'RUN', keys: ['ShiftLeft', 'ShiftRight'] },
    { id: 'reload', label: 'RELOAD', keys: ['KeyR'] },
    { id: 'weapon', label: 'GUN ⇄', keys: ['Tab'] },
    { id: 'crouch', label: 'CROUCH', keys: ['KeyC'] },
    { id: 'cam', label: 'VIEW', keys: ['KeyV'] },
    { id: 'brake', label: 'BRAKE', keys: [] },
    { id: 'horn', label: 'HORN', keys: ['KeyH'] },
    { id: 'map', label: 'MAP', keys: ['KeyM'] },
    { id: 'w1', keys: ['Digit1'], touch: false }, { id: 'w2', keys: ['Digit2'], touch: false }, { id: 'w3', keys: ['Digit3'], touch: false }, { id: 'w4', keys: ['Digit4'], touch: false },
    { id: 'holster', keys: ['Digit0'], touch: false },
  ];

  E3D.create({
    id: 'neon-harbor',
    title: 'Neon Harbor',
    subtitle: 'Port Calder is being bought, street by street. You are Rook, a night courier from Lantern Row. Drive, fight back and take your city home.',
    buttons: actions,
    environment: { time: 17.2, dayLength: 900, fogFar: 640 },
    help: {
      keys: [['W A S D', 'Move / drive'], ['Mouse drag', 'Look (L locks the mouse)'], ['Shift / X', 'Sprint / walk'], ['Space', 'Jump / handbrake'], ['C', 'Crouch'], ['E', 'Use, talk, get in or out'], ['Click or F', 'Fire'], ['Right button or Q', 'Aim'], ['R · 1-4 · 0', 'Reload · weapons · holster'], ['V · M · H', 'View · map · horn'], ['P or Esc', 'Pause']],
      touch: [['Left stick', 'Move / drive (push fully to jog)'], ['Drag the screen', 'Look around'], ['USE', 'Talk, shop, get in or out'], ['FIRE · AIM', 'Shoot (shots snap to enemies)'], ['Tap the minimap', 'Full map and GPS']],
    },
    init,
    update,
    frame: (dt) => {
      if (game.started) drawMap();
    },
    /* slow fly-over behind the title screen, with the traffic already running */
    attract: (t, g) => {
      const dt = Math.min(0.1, Math.max(0, t - (P.attractT || 0)));
      P.attractT = t;
      if (!S.vehicles.length) NH.manageTraffic(0);
      NH.updateVehicles(dt);
      animateWorld(dt);
      const a = t * 0.04 + 0.6;
      g.camera.position.set(-60 + Math.cos(a) * 190, 75, -10 + Math.sin(a) * 190);
      g.camera.lookAt(-60, 18, -10);
      g.focus.set(-60, 0, -10);
    },
    onStart: () => { resetWorld(); startWorld(); },
    onReset: () => { store().remove('save'); },
    hasSave: (g) => !!g.store.get('save', null),
    pauseItems: () => [{ label: 'Map and GPS', action: openMap }, ...(NH.Story.active ? [{ label: 'Abandon current job', action: () => NH.Story.fail('You walked away from the job') }] : [])],
    selfTest: (g) => NH.selfTest(g),
  });
})();
