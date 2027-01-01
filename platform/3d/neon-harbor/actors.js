/* Neon Harbor: vehicles, traffic, pedestrians, police, gunmen and particles */
'use strict';

(function () {
  const THREE = window.THREE;
  const E3D = window.E3D;
  const NH = (window.NH = window.NH || {});
  const { clamp, angleDiff } = E3D;

  const SPEC = {
    sedan: { name: 'Meridian sedan', max: 31, accel: 9, turn: 2.1, grip: 7, mass: 1.4, price: 2500 },
    sports: { name: 'Comet GT', max: 46, accel: 15, turn: 2.35, grip: 8.5, mass: 1.3, price: 6500 },
    suv: { name: 'Atlas 4x4', max: 29, accel: 8, turn: 1.95, grip: 6.5, mass: 2, price: 3800 },
    bike: { name: 'Kite 600', max: 42, accel: 14, turn: 2.6, grip: 9, mass: 0.35, price: 1800 },
    taxi: { name: 'City cab', max: 30, accel: 9, turn: 2.1, grip: 7, mass: 1.4, price: 0 },
    police: { name: 'Police cruiser', max: 36, accel: 11, turn: 2.3, grip: 8, mass: 1.6, price: 0 },
    van: { name: 'Delivery van', max: 25, accel: 7, turn: 1.8, grip: 6, mass: 2.4, price: 0 },
    truck: { name: 'Hauler', max: 22, accel: 5.5, turn: 1.45, grip: 6, mass: 4, price: 0 },
  };
  const PAINTS = [0xc8ccd2, 0x1c1f26, 0xb3231f, 0x1f4f99, 0x2e6b4a, 0xe0e3e7, 0x6d2e7a, 0xd97a1f, 0x3b8ea5, 0x7a7f88];

  const S = (NH.state = { game: null, world: null, vehicles: [], peds: [], agents: [], player: null, wanted: 0, unseen: 0, particles: [], nextId: 1 });
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[(Math.random() * a.length) | 0];
  const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

  /* ---------------- particles ---------------- */
  let pool = [];
  function initParticles(scene) {
    const tex = E3D.textures.glow('rgba(255,255,255,1)');
    pool = [];
    S.particles = [];
    for (let i = 0; i < 90; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
      s.visible = false;
      scene.add(s);
      pool.push(s);
    }
  }
  function puff(x, y, z, color, size, life, o) {
    const s = pool.find((p) => !p.visible);
    if (!s) return;
    const opt = o || {};
    s.visible = true;
    s.position.set(x, y, z);
    s.material.color.set(color);
    s.material.blending = opt.add ? THREE.AdditiveBlending : THREE.NormalBlending;
    s.scale.setScalar(size);
    s.userData = { life, t: 0, vx: opt.vx || 0, vy: opt.vy === undefined ? 0.5 : opt.vy, vz: opt.vz || 0, grow: opt.grow === undefined ? 1.6 : opt.grow, size, alpha: opt.alpha || 0.8, g: opt.g || 0 };
    s.material.opacity = s.userData.alpha;
    S.particles.push(s);
  }
  function updateParticles(dt) {
    for (let i = S.particles.length - 1; i >= 0; i--) {
      const s = S.particles[i], u = s.userData;
      u.t += dt;
      if (u.t >= u.life) { s.visible = false; S.particles.splice(i, 1); continue; }
      u.vy -= u.g * dt;
      s.position.x += u.vx * dt;
      s.position.y += u.vy * dt;
      s.position.z += u.vz * dt;
      s.scale.setScalar(u.size * (1 + (u.grow * u.t) / u.life));
      s.material.opacity = u.alpha * (1 - u.t / u.life);
    }
  }

  /* ---------------- vehicles ---------------- */
  function createVehicle(type, x, z, h, opts) {
    const o = opts || {}, spec = SPEC[type];
    const color = o.color !== undefined ? o.color : type === 'taxi' || type === 'police' ? undefined : pick(PAINTS);
    const model = type === 'bike' ? E3D.models.bike({ color }) : E3D.models.car({ type, color });
    S.game.scene.add(model.group);
    const len = model.length;
    const v = {
      id: S.nextId++, type, spec, model, x, z, h: h || 0, speed: 0, vx: 0, vz: 0, health: 100, fuel: 100,
      driver: null, ai: null, owned: false, braking: false, steer: 0, bump: null, hornTime: 0, sirenOn: false, smoke: 0, tune: 1,
      r: type === 'bike' ? 0.5 : model.width / 2 + 0.08,
      offsets: type === 'bike' ? [-0.6, 0.6] : type === 'truck' ? [-2.3, -0.8, 0.8, 2.3] : [-len / 2 + 1, 0, len / 2 - 1],
    };
    Object.assign(v, o.props);
    S.vehicles.push(v);
    syncVehicle(v, 0);
    return v;
  }
  function removeVehicle(v) {
    const i = S.vehicles.indexOf(v);
    if (i >= 0) S.vehicles.splice(i, 1);
    S.game.scene.remove(v.model.group);
    v.model.dispose();
    v.removed = true;
  }
  function syncVehicle(v, dt) {
    const g = v.model.group;
    g.position.set(v.x, 0.05, v.z);
    g.rotation.y = v.h;
    v.model.spin(v.speed * dt);
    v.model.steer(v.steer * 0.45);
    v.model.brake(v.braking);
    v.model.body.rotation.z = v.type === 'bike' ? v.steer * Math.min(1, Math.abs(v.speed) / 15) * 0.55 : -v.steer * clamp(v.speed / 30, -1, 1) * 0.04;
    const lit = !!v.driver;
    v.model.beam.visible = lit && v.health > 0;
    if (v.model.siren) v.model.siren(S.game.time, v.sirenOn);
  }

  function damageVehicle(v, amount) {
    if (amount <= 0 || v.invulnerable) return;
    v.health = Math.max(0, v.health - amount * (v.armour || 1));
    if (v.health === 0 && !v.wrecked) {
      v.wrecked = true;
      for (let i = 0; i < 8; i++) puff(v.x + rnd(-1, 1), 1, v.z + rnd(-1, 1), 0x222226, rnd(1, 2), rnd(1, 2));
      if (NH.onWreck) NH.onWreck(v);
    }
  }
  function repairVehicle(v) { v.health = 100; v.wrecked = false; }

  /* push the vehicle out of walls; returns the strongest impact speed */
  function collideWorld(v) {
    let impact = 0;
    const fx = Math.sin(v.h), fz = Math.cos(v.h);
    for (const o of v.offsets) {
      const p = { x: v.x + fx * o, z: v.z + fz * o };
      const bx = p.x, bz = p.z;
      const hit = S.world.col.pushOut(p, v.r, 0.3);
      if (!hit) continue;
      v.x += p.x - bx;
      v.z += p.z - bz;
      const vn = v.vx * hit.nx + v.vz * hit.nz;
      if (vn < 0) {
        impact = Math.max(impact, -vn);
        v.vx -= hit.nx * vn * 1.25;
        v.vz -= hit.nz * vn * 1.25;
        /* a glancing hit turns the car along the wall */
        const side = (fx * hit.nz - fz * hit.nx) * Math.sign(o || 1);
        v.h += clamp(side * -vn * 0.012, -0.05, 0.05);
      }
    }
    return impact;
  }

  /* driving physics: throttle and steer are -1..1 */
  function drive(v, throttle, steer, handbrake, dt) {
    const spec = v.spec, dead = v.health <= 0 || v.fuel <= 0;
    let power = dead ? 0 : (v.health < 25 ? 0.55 : 1) * v.tune;
    const fx = Math.sin(v.h), fz = Math.cos(v.h);
    let fwd = v.vx * fx + v.vz * fz;
    v.braking = handbrake || (throttle < -0.05 && fwd > 0.5);
    const top = spec.max * v.tune * (v.health < 25 ? 0.5 : 1);
    if (throttle > 0.05) {
      if (fwd < -0.5) fwd += 22 * throttle * dt;
      else fwd += spec.accel * throttle * power * Math.max(0, 1 - Math.pow(Math.max(0, fwd) / top, 2)) * dt;
    } else if (throttle < -0.05) {
      if (fwd > 0.5) fwd += 24 * throttle * dt;
      else fwd = Math.max(-9, fwd + spec.accel * 0.6 * throttle * power * dt);
    }
    fwd -= fwd * (dead ? 1.2 : Math.abs(throttle) > 0.05 ? 0.04 : 0.45) * dt;
    if (handbrake) fwd -= Math.sign(fwd) * Math.min(Math.abs(fwd), 12 * dt);
    v.steer += (steer - v.steer) * Math.min(1, dt * 9);
    const turn = v.steer * spec.turn * clamp(fwd / 7, -1, 1) / (1 + Math.abs(fwd) / 42) * (handbrake ? 1.45 : 1);
    v.h -= turn * dt;
    const nfx = Math.sin(v.h), nfz = Math.cos(v.h);
    /* split the old velocity into forward and sideways; tyres kill the sideways part */
    const rx = -nfz, rz = nfx;
    let lat = v.vx * rx + v.vz * rz;
    const wet = S.game.environment.rainAmount;
    lat *= Math.exp(-(handbrake ? 1.4 : spec.grip * (1 - wet * 0.45)) * dt);
    const along = v.vx * nfx + v.vz * nfz;
    const f = fwd + (along - (v.vx * fx + v.vz * fz)) * 0.6;
    v.vx = nfx * f + rx * lat;
    v.vz = nfz * f + rz * lat;
    v.x += v.vx * dt;
    v.z += v.vz * dt;
    const impact = collideWorld(v);
    if (impact > 5) {
      damageVehicle(v, (impact - 5) * 2.2);
      if (v.driver === 'player') {
        S.game.audio.crash(impact / 40);
        if (impact > 16 && NH.hurt) NH.hurt((impact - 16) * 0.8, 'crash');
      }
      for (let i = 0; i < 4; i++) puff(v.x + Math.sin(v.h) * 2, 0.7, v.z + Math.cos(v.h) * 2, 0xffc15a, 0.25, 0.4, { add: true, vx: rnd(-4, 4), vz: rnd(-4, 4), vy: rnd(1, 4), g: 12, grow: 0 });
    }
    v.speed = v.vx * Math.sin(v.h) + v.vz * Math.cos(v.h);
    if (v.driver === 'player' && !dead) v.fuel = Math.max(0, v.fuel - Math.abs(v.speed) * dt * 0.012);
  }

  function collideVehicles() {
    const list = S.vehicles;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (Math.abs(a.x - b.x) > 9 || Math.abs(a.z - b.z) > 9) continue;
        if (!a.driver && !b.driver && !a.bump && !b.bump) continue;
        let best = null;
        for (const oa of a.offsets) {
          const ax = a.x + Math.sin(a.h) * oa, az = a.z + Math.cos(a.h) * oa;
          for (const ob of b.offsets) {
            const bx = b.x + Math.sin(b.h) * ob, bz = b.z + Math.cos(b.h) * ob;
            const d = Math.hypot(ax - bx, az - bz), over = a.r + b.r - d;
            if (over > 0 && (!best || over > best.over)) best = { over, nx: d > 0.01 ? (ax - bx) / d : 1, nz: d > 0.01 ? (az - bz) / d : 0 };
          }
        }
        if (!best) continue;
        const { over, nx, nz } = best;
        const ma = a.spec.mass, mb = b.spec.mass, sa = mb / (ma + mb), sb = ma / (ma + mb);
        a.x += nx * over * sa;
        a.z += nz * over * sa;
        b.x -= nx * over * sb;
        b.z -= nz * over * sb;
        /* two AI drivers only nudge each other, so junctions do not turn into wrecks */
        if (a.ai && b.ai && !a.direct && !b.direct && a.driver !== 'player' && b.driver !== 'player') continue;
        const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
        if (rel >= -0.3) continue;
        const k = -rel * 1.3;
        a.vx += nx * k * sa;
        a.vz += nz * k * sa;
        b.vx -= nx * k * sb;
        b.vz -= nz * k * sb;
        for (const [c, share, sign] of [[a, sa, 1], [b, sb, -1]]) {
          if (c.ai || !c.driver) c.bump = { vx: c.ai ? nx * sign * k * share : c.vx, vz: c.ai ? nz * sign * k * share : c.vz, t: c.driver ? 0.7 : 1.6 };
          c.speed = c.vx * Math.sin(c.h) + c.vz * Math.cos(c.h);
        }
        const hard = -rel;
        if (hard > 4) {
          const dmg = (hard - 4) * 1.7;
          damageVehicle(a, dmg * sa * 2);
          damageVehicle(b, dmg * sb * 2);
          if (a.driver === 'player' || b.driver === 'player') {
            S.game.audio.crash(hard / 40);
            const other = a.driver === 'player' ? b : a;
            if (NH.onRam) NH.onRam(other, hard);
          }
          puff((a.x + b.x) / 2, 0.8, (a.z + b.z) / 2, 0xffc15a, 0.6, 0.3, { add: true });
        }
      }
    }
  }

  /* ---------------- AI drivers ---------------- */
  const LANE = 3.1, CORNER = 9;
  function lanePoint(a, b, atStart, inset) {
    const g = S.world.graph, A = g[a], B = g[b];
    const l = Math.hypot(B.x - A.x, B.z - A.z) || 1, dx = (B.x - A.x) / l, dz = (B.z - A.z) / l;
    const c = Math.min(inset === undefined ? CORNER : inset, l / 3);
    const p = atStart ? A : B, s = atStart ? c : -c;
    return { x: p.x + dx * s - dz * LANE, z: p.z + dz * s + dx * LANE, dx, dz };
  }
  /* append the turn at node b (coming from a, leaving to c) and the run to c */
  function extendPath(ai, a, b, c) {
    const p0 = lanePoint(a, b, false), p1 = lanePoint(b, c, true);
    const cross = p0.dx * p1.dz - p0.dz * p1.dx;
    let cx = (p0.x + p1.x) / 2, cz = (p0.z + p1.z) / 2;
    if (Math.abs(cross) > 0.3) {
      const t = ((p1.x - p0.x) * p1.dz - (p1.z - p0.z) * p1.dx) / cross;
      cx = p0.x + p0.dx * t;
      cz = p0.z + p0.dz * t;
    } else if (a === c) {
      cx += p0.dx * 6;
      cz += p0.dz * 6;
    }
    const turning = Math.abs(cross) > 0.3 || a === c;
    for (let i = 1; i <= 5; i++) {
      const t = i / 5, u = 1 - t;
      ai.pts.push({ x: u * u * p0.x + 2 * u * t * cx + t * t * p1.x, z: u * u * p0.z + 2 * u * t * cz + t * t * p1.z, turn: turning });
    }
    const end = lanePoint(b, c, false);
    ai.pts.push({ x: end.x, z: end.z, stop: c, from: b });
    ai.from = b;
    ai.to = c;
  }
  /* put a driver into v on the road from node a to node b */
  function startAI(v, a, b, o) {
    const opt = o || {};
    v.driver = opt.driver || 'ai';
    v.ai = { pts: [], from: a, to: b, mode: opt.mode || 'cruise', speed: opt.speed || 11, route: (opt.route || []).slice(), blocked: 0, ignore: 0, waypoint: 0 };
    const end = lanePoint(a, b, false);
    v.ai.pts.push({ x: end.x, z: end.z, stop: b, from: a });
  }
  function spawnOnEdge(v, a, b, t) {
    const s = lanePoint(a, b, true), e = lanePoint(a, b, false);
    v.x = s.x + (e.x - s.x) * t;
    v.z = s.z + (e.z - s.z) * t;
    v.h = Math.atan2(s.dx, s.dz);
  }
  function nextNode(v) {
    const ai = v.ai, g = S.world.graph, node = g[ai.to];
    if (ai.route.length) {
      while (ai.route.length && ai.route[0] === ai.to) ai.route.shift();
      if (ai.route.length && node.links.includes(ai.route[0])) return ai.route.shift();
      if (ai.route.length) { ai.route = S.world.astar(g, ai.to, ai.route[ai.route.length - 1]).slice(1); if (ai.route.length) return ai.route.shift(); }
    }
    if (ai.onRouteEnd) ai.onRouteEnd(v);
    let options = node.links.filter((n) => n !== ai.from);
    if (!options.length) return ai.from;
    if (ai.mode === 'flee') {
      const p = S.player;
      options = options.slice().sort((x, y) => dist2(g[y], p) - dist2(g[x], p));
      return Math.random() < 0.8 ? options[0] : pick(options);
    }
    return pick(options);
  }

  function blockedAhead(v, range) {
    const fx = Math.sin(v.h), fz = Math.cos(v.h);
    const check = (o, half) => {
      const dx = o.x - v.x, dz = o.z - v.z, ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
      return ahead > 0.5 && ahead < range + half && side < 2.2 ? ahead - half : null;
    };
    let near = null;
    const take = (d, what) => { if (d !== null && (!near || d < near.d)) near = { d, what }; };
    if (v.ai.ignore <= 0) for (const o of S.vehicles) if (o !== v && Math.abs(o.x - v.x) < range + 6 && Math.abs(o.z - v.z) < range + 6) take(check(o, o.model.length / 2), 'car');
    const p = S.player;
    if (p && !p.vehicle) take(check(p, 0.4), 'player');
    for (const q of S.peds) if (Math.abs(q.x - v.x) < range && Math.abs(q.z - v.z) < range) take(check(q, 0.4), 'ped');
    return near;
  }

  function followPath(v, dt) {
    const ai = v.ai;
    let target = ai.pts[0];
    if (!target) return;
    const d = dist2(target, v);
    /* fast drivers may round a point loosely, so two of them never fight over the same spot */
    if (d < Math.max(ai.mode === 'cruise' ? 0.8 : 3.2, v.speed * dt * 1.5)) {
      ai.pts.shift();
      if (target.stop !== undefined) {
        const c = nextNode(v);
        extendPath(ai, target.from, target.stop, c);
      }
      target = ai.pts[0];
    }
    let want = ai.speed;
    if (target.turn) want = Math.min(want, ai.mode === 'cruise' ? 6.5 : 13);
    if (v.health <= 0) want = 0;
    if (v.health < 40) want *= 0.75;
    if (ai.halt) want = 0;
    /* obey the traffic lights */
    if (ai.mode === 'cruise' && target.stop !== undefined && S.world.graph[target.stop].lights) {
      const sig = S.world.signal(S.game.time), axis = Math.abs(Math.sin(v.h)) > 0.7 ? 'x' : 'z';
      const left = dist2(target, v);
      if ((sig.axis !== axis || sig.amber) && left < 14 && left > 1.5) want = Math.min(want, Math.max(0, (left - 2.5) * 1.2));
    }
    if (ai.mode === 'cruise' || ai.mode === 'route') {
      const b = blockedAhead(v, 5 + v.speed * 1.1);
      if (b) {
        want = Math.min(want, Math.max(0, (b.d - 4) * 1.6));
        if (want < 0.5 && b.what !== 'car' && v.hornTime <= 0) { v.hornTime = 5 + Math.random() * 5; if (S.player && dist2(v, S.player) < 25) S.game.audio.horn(); }
      }
      ai.blocked = want < 0.3 && b && b.what === 'car' ? ai.blocked + dt : 0;
      if (ai.blocked > 6) { ai.ignore = 3; ai.blocked = 0; }
    }
    ai.ignore -= dt;
    v.hornTime -= dt;
    const before = v.speed;
    v.speed += clamp(want - v.speed, -22 * dt, 6 * dt);
    v.braking = v.speed < before - 0.01 || v.speed < 0.2;
    const tx = target.x - v.x, tz = target.z - v.z, l = Math.hypot(tx, tz) || 1;
    const head = Math.atan2(tx, tz), diff = angleDiff(head, v.h);
    v.h += diff * Math.min(1, dt * (3 + v.speed * 0.25));
    v.steer = clamp(-diff * 2, -1, 1);
    const move = Math.min(l, v.speed * dt);
    v.vx = (tx / l) * v.speed;
    v.vz = (tz / l) * v.speed;
    v.x += (tx / l) * move;
    v.z += (tz / l) * move;
  }

  function updateVehicles(dt) {
    for (const v of S.vehicles) {
      if (v.bump) {
        v.bump.t -= dt;
        if (v.driver !== 'player' && !v.direct) {
          v.x += v.bump.vx * dt;
          v.z += v.bump.vz * dt;
          v.bump.vx *= Math.exp(-3 * dt);
          v.bump.vz *= Math.exp(-3 * dt);
          v.vx = v.bump.vx;
          v.vz = v.bump.vz;
          v.speed = 0;
          collideWorld(v);
        }
        if (v.bump.t <= 0) v.bump = null;
      } else if (v.ai && v.driver !== 'player' && !v.direct) followPath(v, dt);
      else if (!v.driver && (Math.abs(v.speed) > 0.05 || Math.abs(v.vx) + Math.abs(v.vz) > 0.1)) drive(v, 0, 0, true, dt);
      else if (!v.driver) { v.speed = 0; v.vx = v.vz = 0; }
      /* smoke from damaged engines */
      if (v.health < 55) {
        v.smoke -= dt;
        if (v.smoke <= 0) {
          v.smoke = v.health < 25 ? 0.09 : 0.3;
          const f = v.model.length / 2 - 0.6;
          puff(v.x + Math.sin(v.h) * f, 1.1, v.z + Math.cos(v.h) * f, v.health < 25 ? 0x26262a : 0x9a9ca2, 0.8, 1.6, { vy: 1.6, grow: 2.6, alpha: 0.6 });
        }
      }
    }
    collideVehicles();
    for (const v of S.vehicles) syncVehicle(v, dt);
  }

  /* keep a believable amount of traffic around the player */
  const TRAFFIC_TYPES = ['sedan', 'sedan', 'sedan', 'suv', 'suv', 'taxi', 'sports', 'van', 'truck', 'bike'];
  function randomEdge(minD, maxD) {
    const g = S.world.graph, p = S.player;
    for (let tries = 0; tries < 40; tries++) {
      const a = pick(g), b = g[pick(a.links)];
      const t = rnd(0.2, 0.8), x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < minD || d > maxD) continue;
      if (Math.hypot(b.x - a.x, b.z - a.z) < 30) continue;
      if (S.vehicles.some((v) => Math.hypot(v.x - x, v.z - z) < 14)) continue;
      return { a: a.id, b: b.id, t };
    }
    return null;
  }
  function manageTraffic(minD) {
    const max = S.game.touch ? 14 : 22;
    const night = S.game.environment.night;
    const want = Math.round(max * (1 - night * 0.45));
    let n = 0;
    for (let i = S.vehicles.length - 1; i >= 0; i--) {
      const v = S.vehicles[i];
      if (!v.traffic) continue;
      if (v.driver !== 'ai' || v.health <= 0) {
        if (dist2(v, S.player) > 130 && v.driver !== 'player') removeVehicle(v);
        continue;
      }
      if (dist2(v, S.player) > 260) { removeVehicle(v); continue; }
      n++;
    }
    for (let i = n; i < want; i++) {
      const e = randomEdge(minD === undefined ? 90 : minD, 230);
      if (!e) break;
      const type = pick(TRAFFIC_TYPES);
      const v = createVehicle(type, 0, 0, 0, { props: { traffic: true } });
      spawnOnEdge(v, e.a, e.b, e.t);
      startAI(v, e.a, e.b, { speed: rnd(9, 13) });
      v.speed = 8;
    }
  }

  /* ---------------- people ---------------- */
  const SKINS = [0xf1c6a0, 0xd9a47c, 0xc68a63, 0x9a6540, 0x6e4529, 0x4e3020];
  const SHIRTS = [0xd1495b, 0x2d5da8, 0x3c8c5a, 0xe0a72d, 0x7b4fb0, 0xdfe2e8, 0x23262e, 0x1f9ea8, 0xc96f2e];
  const PANTS = [0x2a2f3a, 0x3d4a63, 0x6b5d48, 0x17181c, 0x55565e];
  const HAIRS = [0x241a14, 0x5a3a1e, 0x0e0c0b, 0x9b6b33, 0x8a8a8a, 0x7a1f1f];
  function randomLook() {
    return { skin: pick(SKINS), shirt: pick(SHIRTS), pants: pick(PANTS), hair: pick(HAIRS), hairStyle: pick(['short', 'short', 'long', 'bun', 'bald']), height: rnd(0.93, 1.06), hat: Math.random() < 0.15 ? pick(SHIRTS) : null };
  }
  function makePerson(look, x, z) {
    const model = E3D.models.human(look);
    S.game.scene.add(model.group);
    model.group.position.set(x, 0.04, z);
    return model;
  }
  function removePerson(list, p) {
    const i = list.indexOf(p);
    if (i >= 0) list.splice(i, 1);
    S.game.scene.remove(p.model.group);
    p.model.group.traverse((m) => { if (m.isMesh) m.geometry.dispose(); });
    p.removed = true;
  }

  function spawnPed(x, z, node) {
    const p = { model: makePerson(randomLook(), x, z), x, z, h: rnd(0, 6), node, path: [], wait: rnd(0, 3), state: 'walk', t: 0, hp: 40, speed: 0, pace: rnd(1.1, 1.7) };
    S.peds.push(p);
    return p;
  }
  /* daily routine: where is this person heading at this hour? */
  function destinationFor(hour) {
    const places = S.world.PLACES;
    const r = Math.random();
    if (hour >= 7 && hour < 10) return r < 0.7 ? { x: rnd(-160, 70), z: rnd(-130, 100), why: 'work' } : { x: places.diner.x, z: places.diner.z, why: 'breakfast' };
    if (hour >= 12 && hour < 14) return r < 0.5 ? { x: places.noodle.x, z: places.noodle.z, why: 'lunch' } : { x: places.diner.x, z: places.diner.z, why: 'lunch' };
    if (hour >= 17 && hour < 21) return r < 0.6 ? { x: rnd(-340, -190), z: rnd(-150, 280), why: 'home' } : { x: places.mall.x, z: places.mall.z, why: 'shopping' };
    return { x: S.player.x + rnd(-90, 90), z: S.player.z + rnd(-90, 90), why: 'stroll' };
  }
  function planPed(p) {
    const w = S.world.walks, goal = destinationFor(S.game.environment.time);
    const a = p.node !== undefined ? p.node : S.world.nearestNode(w, p.x, p.z);
    const b = S.world.nearestNode(w, goal.x, goal.z);
    const path = S.world.astar(w, a, b).slice(1, 6);
    if (!path.length && w[a].links.length) path.push(pick(w[a].links));
    p.path = path;
    p.why = goal.why;
  }
  function walkTo(p, tx, tz, speed, dt) {
    const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
    if (d < 0.4) { p.speed = 0; return true; }
    p.h += angleDiff(Math.atan2(dx, dz), p.h) * Math.min(1, dt * 8);
    const step = Math.min(d, speed * dt);
    p.x += (dx / d) * step;
    p.z += (dz / d) * step;
    S.world.col.pushOut(p, 0.3, 0.4);
    p.speed = speed;
    return false;
  }
  function animatePerson(p, dt, mode, extra) {
    const m = p.model, far = S.player && dist2(p, S.player) > 110;
    m.group.visible = !far;
    m.group.position.set(p.x, 0.04, p.z);
    m.group.rotation.y = p.h;
    if (!far) m.animate(dt, Object.assign({ mode, speed: p.speed }, extra));
  }
  function knockDown(p, fatal) {
    if (p.state === 'down') return;
    p.state = 'down';
    p.t = fatal ? 14 : 6;
    p.fatal = fatal;
    p.speed = 0;
  }
  function scare(x, z, radius) {
    for (const p of S.peds) {
      if (p.state !== 'down' && Math.hypot(p.x - x, p.z - z) < radius) { p.state = 'flee'; p.t = rnd(5, 8); p.fleeFrom = { x, z }; }
    }
  }
  function updatePeds(dt) {
    for (let i = S.peds.length - 1; i >= 0; i--) {
      const p = S.peds[i];
      /* hit by a car? */
      for (const v of S.vehicles) {
        if (p.state === 'down' || Math.abs(v.speed) < 3) continue;
        if (Math.abs(v.x - p.x) < 4 && Math.abs(v.z - p.z) < 4 && v.offsets.some((o) => Math.hypot(v.x + Math.sin(v.h) * o - p.x, v.z + Math.cos(v.h) * o - p.z) < v.r + 0.25)) {
          knockDown(p, false);
          p.x += v.vx * 0.12;
          p.z += v.vz * 0.12;
          if (v.driver === 'player' && NH.crime) { NH.crime(1, 'You knocked someone over'); S.game.audio.hit(); }
        }
      }
      if (p.state === 'down') {
        p.t -= dt;
        animatePerson(p, dt, 'down');
        if (p.t <= 0) {
          if (p.fatal) removePerson(S.peds, p);
          else { p.state = 'flee'; p.t = 4; p.fleeFrom = { x: S.player.x, z: S.player.z }; p.hp = 40; }
        }
        continue;
      }
      let mode = 'idle';
      if (p.state === 'flee') {
        p.t -= dt;
        const dx = p.x - p.fleeFrom.x, dz = p.z - p.fleeFrom.z, l = Math.hypot(dx, dz) || 1;
        walkTo(p, p.x + (dx / l) * 8, p.z + (dz / l) * 8, 4.4, dt);
        mode = 'run';
        if (p.t <= 0) { p.state = 'walk'; p.path = []; p.node = undefined; }
      } else if (p.wait > 0) {
        p.wait -= dt;
        p.speed = 0;
      } else {
        if (!p.path.length) planPed(p);
        const next = p.path[0];
        if (next === undefined) p.wait = 2;
        else {
          const n = S.world.walks[next];
          mode = 'walk';
          if (walkTo(p, n.x + ((i % 5) - 2) * 0.35, n.z + ((i % 3) - 1) * 0.35, p.pace, dt)) {
            p.node = next;
            p.path.shift();
            if (!p.path.length) p.wait = rnd(3, 10); /* arrived: go in, chat, look around */
          }
          p.stuck = Math.hypot(p.x - (p.px || 0), p.z - (p.pz || 0)) < p.pace * dt * 0.3 ? (p.stuck || 0) + dt : 0;
          p.px = p.x;
          p.pz = p.z;
          if (p.stuck > 2) { p.path = []; p.node = undefined; p.stuck = 0; }
        }
      }
      animatePerson(p, dt, mode);
    }
  }
  function managePeds(minD) {
    const env = S.game.environment, max = S.game.touch ? 16 : 26;
    const h = env.time, busy = h >= 7 && h < 21 ? 1 : h >= 21 || h < 1 ? 0.55 : 0.3;
    const want = Math.round(max * busy * (1 - env.rainAmount * 0.4));
    const walks = S.world.walks, p = S.player;
    const min = minD === undefined ? 45 : minD;
    for (let i = S.peds.length - 1; i >= 0; i--) if (dist2(S.peds[i], p) > 150) removePerson(S.peds, S.peds[i]);
    const near = walks.filter((n) => { const d = Math.hypot(n.x - p.x, n.z - p.z); return d <= 120 && d >= min; });
    while (S.peds.length < want && near.length) {
      const n = pick(near);
      spawnPed(n.x + rnd(-0.8, 0.8), n.z + rnd(-0.8, 0.8), n.id);
    }
  }

  /* ---------------- armed people: police officers and hired crew ---------------- */
  function spawnAgent(faction, x, z, o) {
    const opt = o || {};
    const look = faction === 'police'
      ? { skin: pick(SKINS), shirt: 0x1b2c57, pants: 0x151a2c, hair: pick(HAIRS), hat: 0x131c3a }
      : { skin: pick(SKINS), shirt: 0x8c1f2b, pants: 0x15161a, hair: pick(HAIRS), hat: Math.random() < 0.5 ? 0x15161a : null };
    const a = Object.assign({ model: makePerson(look, x, z), faction, x, z, h: 0, hp: opt.hp || 100, state: 'alive', cool: rnd(0.8, 1.8), speed: 0, t: 0, weapon: opt.weapon || 'pistol', accuracy: opt.accuracy || 0.34, damage: opt.damage || 7 }, opt);
    a.model.hold(a.weapon);
    S.agents.push(a);
    return a;
  }
  function hurtAgent(a, dmg) {
    if (a.state === 'down') return;
    a.hp -= dmg;
    a.alerted = true;
    if (a.hp <= 0) {
      a.state = 'down';
      a.t = 12;
      a.model.hold(null);
      if (NH.onAgentDown) NH.onAgentDown(a);
    }
  }
  function canSee(from, to, range) {
    const dx = to.x - from.x, dz = to.z - from.z, d = Math.hypot(dx, dz);
    if (d > range) return false;
    if (d < 2) return true;
    return S.world.col.ray({ x: from.x, y: 1.5, z: from.z }, { x: dx / d, y: -0.3 / d, z: dz / d }, d) >= d - 0.6;
  }
  function updateAgents(dt) {
    const P = S.player;
    for (let i = S.agents.length - 1; i >= 0; i--) {
      const a = S.agents[i];
      if (a.state === 'down') {
        a.t -= dt;
        animatePerson(a, dt, 'down');
        if (a.t <= 0) removePerson(S.agents, a);
        continue;
      }
      if (a.faction === 'police' && (S.wanted === 0 || dist2(a, P) > 120)) {
        if (S.wanted === 0) a.t += dt;
        if (a.t > 6 || dist2(a, P) > 120) { removePerson(S.agents, a); continue; }
        a.speed = 0;
        animatePerson(a, dt, 'idle');
        continue;
      }
      /* crew may be told to attack a fixed point (a shop) instead of the player */
      const aim = a.target && a.target.hp > 0 && dist2(a, P) > 12 ? a.target : P;
      const d = dist2(a, aim), seen = canSee(a, aim, 55);
      if (seen && d < (a.sight || 45)) a.alerted = true;
      let mode = 'idle', aiming = false;
      if (!a.alerted && !a.target) {
        animatePerson(a, dt, 'idle');
        continue;
      }
      const arresting = a.faction === 'police' && S.wanted < 2 && !P.vehicle;
      const stopAt = arresting ? 1.6 : 11;
      if (d > stopAt || !seen) {
        if (!a.guard || d < 25) {
          const side = a.detour > 0 ? a.side : 0;
          const dx = aim.x - a.x, dz = aim.z - a.z, l = Math.hypot(dx, dz) || 1;
          const ox = a.x, oz = a.z;
          walkTo(a, a.x + (dx / l - (dz / l) * side * 1.5) * 4, a.z + (dz / l + (dx / l) * side * 1.5) * 4, a.faction === 'police' ? 4.6 : 3.6, dt);
          a.detour = (a.detour || 0) - dt;
          if (Math.hypot(a.x - ox, a.z - oz) < dt * 1.2 && a.detour <= 0) { a.detour = 1.5; a.side = Math.random() < 0.5 ? -1 : 1; }
          mode = 'run';
        }
      } else a.speed = 0;
      if (seen && d < 30 && !arresting) {
        aiming = true;
        a.h += angleDiff(Math.atan2(aim.x - a.x, aim.z - a.z), a.h) * Math.min(1, dt * 10);
        a.cool -= dt;
        if (a.cool <= 0) {
          a.cool = rnd(0.9, 1.7);
          a.recoil = 1;
          const vol = clamp(1 - dist2(a, P) / 80, 0.1, 0.6);
          S.game.audio.shot(a.weapon, vol);
          const mx = a.x + Math.sin(a.h) * 0.6, mz = a.z + Math.cos(a.h) * 0.6;
          puff(mx, 1.38, mz, 0xffd27a, 0.45, 0.07, { add: true, grow: 0, vy: 0 });
          const moving = aim === P && P.moveSpeed > 4 ? 0.6 : 1;
          if (aim !== P) {
            if (Math.random() < 0.8) aim.hp -= 2.2; /* a shopfront is hard to miss */
          } else if (Math.random() < a.accuracy * moving * clamp(1.3 - d / 35, 0.25, 1)) NH.hurt(a.damage, a.faction);
        }
      }
      a.recoil = Math.max(0, (a.recoil || 0) - dt * 6);
      animatePerson(a, dt, aiming && mode === 'run' ? 'walk' : mode, { aim: aiming, recoil: a.recoil });
    }
  }

  function clearPeople() {
    for (let i = S.peds.length - 1; i >= 0; i--) removePerson(S.peds, S.peds[i]);
    for (let i = S.agents.length - 1; i >= 0; i--) removePerson(S.agents, S.agents[i]);
  }

  Object.assign(NH, {
    SPEC, PAINTS, rnd, pick, dist2, initParticles, puff, updateParticles,
    createVehicle, removeVehicle, syncVehicle, damageVehicle, repairVehicle, drive, updateVehicles,
    startAI, spawnOnEdge, manageTraffic, lanePoint,
    makePerson, removePerson, spawnPed, knockDown, scare, updatePeds, managePeds,
    spawnAgent, hurtAgent, updateAgents, canSee, clearPeople,
  });
})();
