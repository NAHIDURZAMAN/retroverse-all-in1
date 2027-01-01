/* Midnight Circuit: an original night street racing game. */
'use strict';

(function () {
  const THREE = window.THREE, E3D = window.E3D, MC = window.MC;
  const { clamp, angleDiff } = E3D;

  const CARS = [
    { id: 'kestrel', name: 'Kestrel S', shape: 'coupe', price: 0, top: 50, acc: 14, turn: 1.56, grip: 7, armour: 1, tier: 0 },
    { id: 'vandal', name: 'Vandal 8', shape: 'muscle', price: 9000, top: 56, acc: 17, turn: 1.55, grip: 6.4, armour: 1.4, tier: 1 },
    { id: 'halcyon', name: 'Halcyon GT', shape: 'gt', price: 22000, top: 61, acc: 18.5, turn: 1.74, grip: 8, armour: 1.15, tier: 2 },
    { id: 'wraith', name: 'Wraith RX', shape: 'hyper', price: 45000, top: 68, acc: 22, turn: 1.86, grip: 9, armour: 1.25, tier: 3 },
  ];
  const UPGRADES = [
    { id: 'eng', name: 'Engine', what: 'top speed and pull' },
    { id: 'tyr', name: 'Tyres', what: 'grip and turning' },
    { id: 'nit', name: 'Nitro tank', what: 'longer boost' },
    { id: 'arm', name: 'Armour', what: 'less damage' },
  ];
  const UP_COST = [2000, 4000, 7000];
  const PAINTS = [['Flare red', 0xd1182b], ['Ice white', 0xdfe6ee], ['Deep blue', 0x1546c8], ['Volt yellow', 0xf0b90b], ['Graphite', 0x2b2f38], ['Jade', 0x0f9d76], ['Violet', 0x6a2bd0]];
  const RIVALS = [
    { name: 'Vex Marlow', color: 0xf0b90b, shape: 'gt', glow: 0xffaa00, k: 1.035, lane: 0.2 },
    { name: 'Juno Adeyemi', color: 0x0fb58a, shape: 'coupe', glow: 0x00ffaa, k: 1.015, lane: -0.25 },
    { name: 'Silas Brandt', color: 0xdfe6ee, shape: 'muscle', glow: 0, k: 1.0, lane: 0.05 },
    { name: 'Mika Sorrel', color: 0x8a2be2, shape: 'hyper', glow: 0xb040ff, k: 0.98, lane: -0.05 },
    { name: 'Dante Quill', color: 0x1e63ff, shape: 'coupe', glow: 0x2277ff, k: 0.96, lane: 0.3 },
  ];
  const ORDINAL = ['1st', '2nd', '3rd', '4th', '5th', '6th'];
  const SHARE = [1, 0.6, 0.4, 0.2, 0.1, 0.05];

  const S = (MC.state = { save: null, mode: 'hub', track: null, racers: [], player: null, cam: 0, camH: 0, time: 0, count: 0, autopilot: false, shake: 0, finishT: 0 });
  let game, fx;

  /* ---------------- career save ---------------- */
  const freshCar = () => ({ eng: 0, tyr: 0, nit: 0, arm: 0, hp: 100, paint: 0 });
  const freshSave = () => ({ money: 0, car: 'kestrel', cars: { kestrel: freshCar() }, unlocked: 1, best: {}, champion: false });
  function loadSave() {
    const s = Object.assign(freshSave(), game.store.get('save', null) || {});
    if (!s.cars[s.car]) { s.car = 'kestrel'; s.cars.kestrel = s.cars.kestrel || freshCar(); }
    return s;
  }
  const persist = () => game.store.set('save', S.save);

  function stats(id, own) {
    const c = CARS.find((q) => q.id === id);
    return { top: c.top * (1 + own.eng * 0.04), acc: c.acc * (1 + own.eng * 0.07), turn: c.turn * (1 + own.tyr * 0.045), grip: c.grip * (1 + own.tyr * 0.09), tank: 1 + own.nit * 0.3, armour: c.armour * (1 + own.arm * 0.22) };
  }

  /* ---------------- racers ---------------- */
  function clearRacers() {
    for (const c of S.racers) { game.scene.remove(c.model.group); c.model.dispose(); }
    S.racers = [];
    S.player = null;
  }
  function makeRacer(name, shape, color, glow, st) {
    const model = MC.buildCar(shape, color, glow);
    game.scene.add(model.group);
    return { name, model, st, x: 0, z: 0, h: 0, vx: 0, vz: 0, speed: 0, side: 0, steer: 0, idx: 0, lap: -1, progress: 0, nitro: 0.6, hp: 100, boosting: false, drifting: false, finished: 0, stuck: 0, ghost: 0, lane: 0, profile: null, isPlayer: false, driftScore: 0, drift: 0 };
  }

  function loadTrack(i) {
    if (!S.track || S.track.index !== i) {
      if (S.track) { game.scene.remove(S.track.group); S.track.dispose(); }
      S.track = MC.buildTrack(MC.TRACKS[i], game.environment);
      S.track.index = i;
      game.scene.add(S.track.group);
    }
    const rain = S.track.def.rain;
    const env = game.environment;
    env.setWeather(rain ? 'rain' : 'clear');
    env.rainAmount = rain ? 1 : 0;
    env.time = S.track.def.kind === 'coast' ? 22.2 : 23.4;
    env.apply();
    fx.clear();
  }

  /* the fastest sensible speed at every point of the track for a given car */
  function speedProfile(st, skill) {
    const T = S.track, N = T.N, v = new Float32Array(N);
    const wet = T.def.rain ? 0.82 : 1;
    const turn = st.turn * skill * wet;
    for (let i = 0; i < N; i++) v[i] = Math.min(st.top * 1.25, turn / (Math.abs(T.samples[i].k) + (0.35 * turn) / st.top));
    const brake = 20 * wet;
    for (let pass = 0; pass < 2; pass++) for (let i = N - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[(i + 1) % N] ** 2 + 2 * brake * T.ds));
    return v;
  }

  function place(c, idx, off) {
    const T = S.track, s = T.samples[((idx % T.N) + T.N) % T.N];
    c.x = s.x + s.nx * off;
    c.z = s.z + s.nz * off;
    c.h = s.h;
    c.vx = c.vz = c.speed = c.side = c.steer = 0;
    c.idx = ((idx % T.N) + T.N) % T.N;
  }

  function setupGrid(i) {
    loadTrack(i);
    clearRacers();
    const def = S.track.def, own = S.save.cars[S.save.car], car = CARS.find((c) => c.id === S.save.car);
    const me = makeRacer('You', car.shape, PAINTS[own.paint][1], 0x28d8ff, stats(car.id, own));
    me.isPlayer = true;
    me.hp = own.hp;
    me.profile = speedProfile(me.st, 0.93);
    me.skill = 0.93;
    const rivals = RIVALS.map((r) => {
      const a = def.ai;
      const c = makeRacer(r.name, r.shape, r.color, r.glow, { top: a.top * r.k, acc: a.acc * r.k, turn: a.turn * (0.985 + (r.k - 1) * 0.5), grip: 8, tank: 1, armour: 1.2 });
      c.lane = r.lane;
      c.skill = a.skill + (r.k - 1) * 0.6;
      c.profile = speedProfile(c.st, c.skill);
      return c;
    });
    /* two by two behind the line, the player at the back */
    S.racers = [...rivals, me];
    S.player = me;
    S.racers.forEach((c, k) => {
      const row = Math.floor(k / 2), back = 4 + row * 3 + (k % 2) * 1;
      place(c, -back, (k % 2 ? 1 : -1) * S.track.half * 0.42);
      c.progress = -back;
      c.model.wear(c.hp);
      pose(c, 0);
    });
    S.camH = me.h;
  }

  function startRace(i) {
    game.hud.closeMenu(true);
    setupGrid(i);
    S.mode = 'count';
    S.count = 3.4;
    S.time = 0;
    S.lastBeep = 4;
    S.finishT = 0;
    game.hud.message(S.track.def.name + (S.track.def.rain ? '\nWet road: brake early' : ''), 2);
  }

  /* ---------------- driving ---------------- */
  function aiControls(c, dt) {
    const T = S.track, N = T.N, v = Math.max(0, c.speed);
    const look = 7 + v * 0.3, n = Math.round(look / T.ds);
    const ahead = T.samples[(c.idx + n) % N], far = T.samples[(c.idx + n + 8) % N];
    let off = clamp(-far.k * 190, -0.5, 0.5) * T.half + c.lane * T.half * 0.6;
    /* go round whoever is just in front */
    for (const o of S.racers) {
      if (o === c) continue;
      const gap = o.progress - c.progress;
      if (gap > 0 && gap * T.ds < 16) {
        const s = T.samples[o.idx], d = (o.x - s.x) * s.nx + (o.z - s.z) * s.nz;
        if (Math.abs(d - off) < 2.8) off = d + (d > 0 ? -3.4 : 3.4);
      }
    }
    off = clamp(off, -T.half + 2.2, T.half - 2.2);
    const tx = ahead.x + ahead.nx * off, tz = ahead.z + ahead.nz * off;
    const dist = Math.hypot(tx - c.x, tz - c.z) || 1;
    const diff = angleDiff(Math.atan2(tx - c.x, tz - c.z), c.h);
    const want = (2 * Math.max(v, 8) * Math.sin(diff)) / dist;
    const steer = clamp(-want / yawLimit(c, Math.max(v, 8)), -1, 1);
    let vt = c.profile[(c.idx + Math.round((v * 0.18) / T.ds)) % N];
    /* a gentle catch-up so the pack stays together */
    if (!c.isPlayer && S.player) vt *= clamp(1 + (S.player.progress - c.progress) * T.ds * 0.0006, 0.93, 1.1);
    const straight = c.profile[(c.idx + 20) % N] > c.st.top * 1.02;
    return { steer, throttle: v < vt ? 1 : 0, brake: v > vt + 1.5 ? 1 : 0, drift: false, nitro: straight && c.nitro > (c.boosting ? 0.05 : 0.45) && Math.abs(diff) < 0.1 };
  }

  function playerControls() {
    const m = game.input.move, down = (id) => game.input.down(id);
    const brake = down('brake') || m.y < -0.35 ? 1 : 0;
    /* touch screens accelerate by themselves: the thumbs only steer and brake */
    const throttle = brake ? 0 : game.touch || m.y > 0.2 ? 1 : 0;
    return { steer: Math.abs(m.x) < 0.08 ? 0 : m.x, throttle, brake, drift: down('drift'), nitro: down('nitro') };
  }

  function yawLimit(c, v) {
    return c.st.turn * (S.track.def.rain ? 0.93 : 1) * (1 - 0.35 * clamp(v / c.st.top, 0, 1));
  }

  function drive(c, inp, dt) {
    const rain = S.track.def.rain;
    let fx0 = Math.sin(c.h), fz0 = Math.cos(c.h);
    let vF = c.vx * fx0 + c.vz * fz0;
    c.boosting = inp.nitro && c.nitro > 0.01 && vF > 2;
    const worn = 0.78 + 0.22 * (c.hp / 100);
    const top = c.st.top * worn * (c.boosting ? 1.22 : 1);
    const pull = c.st.acc * worn;
    if (inp.throttle && vF > -1) vF += pull * Math.max(0, 1 - (vF / top) ** 2) * inp.throttle * dt;
    if (c.boosting) { vF += 13 * Math.max(0, 1 - (vF / top) ** 2) * dt; c.nitro = Math.max(0, c.nitro - (dt * 0.34) / c.st.tank); }
    if (inp.brake) vF = vF > 0.5 ? Math.max(0, vF - (rain ? 22 : 30) * dt) : Math.max(-9, vF - 8 * dt);
    vF -= vF * (inp.throttle ? 0.03 : 0.25) * dt;
    if (vF > top) vF = Math.max(top, vF - 12 * dt);

    c.steer += (inp.steer - c.steer) * (1 - Math.exp(-dt * 11));
    c.drifting = inp.drift && vF > 13 && Math.abs(c.steer) > 0.2;
    const yaw = c.steer * yawLimit(c, Math.abs(vF)) * clamp(vF / 9, -1, 1) * (c.drifting ? 1.4 : 1);
    /* the world velocity keeps going while the nose turns: that is the slide */
    const wx = fx0 * vF - fz0 * c.side, wz = fz0 * vF + fx0 * c.side;
    c.h -= yaw * dt;
    fx0 = Math.sin(c.h);
    fz0 = Math.cos(c.h);
    vF = wx * fx0 + wz * fz0;
    let side = -wx * fz0 + wz * fx0;
    const grip = (c.drifting ? 1.7 : inp.drift ? 3 : c.st.grip) * (rain ? 0.7 : 1);
    const kept = side * Math.exp(-grip * dt);
    if (!c.drifting && vF > 0) vF = Math.sqrt(vF * vF + (side * side - kept * kept) * 0.75);
    side = kept;
    c.speed = vF;
    c.side = side;
    c.vx = fx0 * vF - fz0 * side;
    c.vz = fz0 * vF + fx0 * side;
    c.x += c.vx * dt;
    c.z += c.vz * dt;

    if (c.drifting && Math.abs(side) > 2) {
      c.nitro = Math.min(1, c.nitro + dt * 0.24);
      c.drift += Math.abs(side) * vF * dt * 0.35;
    } else if (c.drift > 0) {
      if (c.isPlayer && c.drift > 40) { const pts = Math.round(c.drift); c.driftScore += pts; game.hud.message('DRIFT +' + pts, 1); }
      c.drift = 0;
    }
    c.nitro = Math.min(1, c.nitro + dt * 0.025);
    c.braking = inp.brake > 0;
  }

  function damage(c, impact) {
    if (impact < 4) return;
    c.hp = Math.max(0, c.hp - ((impact - 4) * 0.9) / c.st.armour);
    c.model.wear(c.hp);
    if (c.isPlayer) { game.audio.crash(clamp(impact / 30, 0.1, 0.9)); S.shake = Math.min(1, impact / 20); }
  }

  /* find the nearest part of the track, keep the car between the walls, count laps */
  function track(c) {
    const T = S.track, N = T.N;
    let best = c.idx, bd = 1e18;
    for (let j = -8; j <= 10; j++) {
      const i = (c.idx + j + N) % N, s = T.samples[i], d = (s.x - c.x) ** 2 + (s.z - c.z) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    let delta = best - c.idx;
    if (delta > N / 2) delta -= N;
    if (delta < -N / 2) delta += N;
    if (c.idx + delta >= N) c.lap++;
    if (c.idx + delta < 0) c.lap--;
    c.idx = best;
    const s = T.samples[best];
    const d = (c.x - s.x) * s.nx + (c.z - s.z) * s.nz, limit = T.half - 1.15;
    if (Math.abs(d) > limit) {
      const dir = Math.sign(d);
      c.x -= s.nx * (d - dir * limit);
      c.z -= s.nz * (d - dir * limit);
      const into = (c.vx * s.nx + c.vz * s.nz) * dir;
      if (into > 0) {
        c.vx -= s.nx * dir * into * 1.25;
        c.vz -= s.nz * dir * into * 1.25;
        const keep = 1 - clamp(into / 60, 0, 0.35);
        c.vx *= keep;
        c.vz *= keep;
        damage(c, into);
        if (into > 2) fx.sparks(c.x + s.nx * dir * 1.1, c.z + s.nz * dir * 1.1);
        /* the wall straightens the nose */
        const along = c.vx * s.tx + c.vz * s.tz >= 0 ? s.h : s.h + Math.PI;
        c.h += angleDiff(along, c.h) * 0.12;
        c.speed = c.vx * Math.sin(c.h) + c.vz * Math.cos(c.h);
        c.side = -c.vx * Math.cos(c.h) + c.vz * Math.sin(c.h);
      }
    }
    c.progress = c.lap * N + best;
  }

  function collide() {
    const R = S.racers;
    for (let a = 0; a < R.length; a++) {
      for (let b = a + 1; b < R.length; b++) {
        const p = R[a], q = R[b];
        if (p.ghost > 0 || q.ghost > 0 || (p.x - q.x) ** 2 + (p.z - q.z) ** 2 > 36) continue;
        let hit = null;
        for (const i of [-1.25, 1.25]) {
          for (const j of [-1.25, 1.25]) {
            const dx = q.x + Math.sin(q.h) * j - p.x - Math.sin(p.h) * i, dz = q.z + Math.cos(q.h) * j - p.z - Math.cos(p.h) * i;
            const d = Math.hypot(dx, dz);
            if (d < 2 && d > 0.01 && (!hit || d < hit.d)) hit = { d, nx: dx / d, nz: dz / d };
          }
        }
        if (!hit) continue;
        const push = (2 - hit.d) / 2;
        p.x -= hit.nx * push; p.z -= hit.nz * push;
        q.x += hit.nx * push; q.z += hit.nz * push;
        const rel = (p.vx - q.vx) * hit.nx + (p.vz - q.vz) * hit.nz;
        if (rel <= 0) continue;
        for (const [c, sign] of [[p, -1], [q, 1]]) {
          c.vx += sign * hit.nx * rel * 0.6;
          c.vz += sign * hit.nz * rel * 0.6;
          c.speed = c.vx * Math.sin(c.h) + c.vz * Math.cos(c.h);
          c.side = -c.vx * Math.cos(c.h) + c.vz * Math.sin(c.h);
          damage(c, rel * 0.8);
        }
      }
    }
  }

  function recover(c) {
    const T = S.track;
    place(c, c.idx, 0);
    c.speed = 8;
    c.vx = T.samples[c.idx].tx * 8;
    c.vz = T.samples[c.idx].tz * 8;
    c.ghost = 2;
    c.stuck = 0;
  }

  function pose(c, dt) {
    const m = c.model;
    m.group.position.set(c.x, 0.02, c.z);
    m.group.rotation.y = c.h;
    m.body.rotation.z = clamp(-c.steer * c.speed * 0.0016 - c.side * 0.004, -0.07, 0.07);
    m.spin(c.speed * dt);
    m.steer(-c.steer * 0.42);
    m.brake(!!c.braking);
    m.nitro(c.boosting, game.time);
    m.group.visible = !(c.ghost > 0 && Math.floor(c.ghost * 10) % 2);
  }

  /* ---------------- smoke, sparks, skid marks ---------------- */
  function createFx() {
    const glow = E3D.textures.glow('rgba(255,255,255,1)');
    const parts = [];
    for (let i = 0; i < 90; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, opacity: 0, depthWrite: false }));
      s.visible = false;
      game.scene.add(s);
      parts.push({ s, life: 0, max: 1, vx: 0, vy: 0, vz: 0, grow: 0, alpha: 0 });
    }
    const SKIDS = 600;
    const skid = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.28, 1.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x050505, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10 }), SKIDS);
    skid.frustumCulled = false;
    skid.count = 0;
    game.scene.add(skid);
    const d = new THREE.Object3D();
    let pi = 0, si = 0;
    function emit(x, y, z, color, size, life, grow, alpha, vx, vy, vz, additive) {
      const p = parts[(pi = (pi + 1) % parts.length)];
      p.s.position.set(x, y, z);
      p.s.scale.setScalar(size);
      p.s.material.color.setHex(color);
      p.s.material.blending = additive ? THREE.AdditiveBlending : THREE.NormalBlending;
      Object.assign(p, { life, max: life, grow, alpha, vx, vy, vz });
      p.s.visible = true;
    }
    return {
      emit,
      sparks(x, z) { for (let i = 0; i < 3; i++) emit(x, 0.5, z, 0xffb040, 0.28, 0.25 + Math.random() * 0.2, 0, 1, (Math.random() - 0.5) * 8, Math.random() * 4, (Math.random() - 0.5) * 8, true); },
      skid(x, z, h, len) {
        d.position.set(x, 0.065, z);
        d.rotation.set(0, h, 0);
        d.scale.set(1, 1, len);
        d.updateMatrix();
        skid.setMatrixAt(si, d.matrix);
        si = (si + 1) % SKIDS;
        skid.count = Math.max(skid.count, si || SKIDS);
        skid.instanceMatrix.needsUpdate = true;
      },
      update(dt) {
        for (const p of parts) {
          if (p.life <= 0) continue;
          p.life -= dt;
          p.s.position.x += p.vx * dt;
          p.s.position.y += p.vy * dt;
          p.s.position.z += p.vz * dt;
          p.s.scale.addScalar(p.grow * dt);
          p.s.material.opacity = p.alpha * clamp(p.life / p.max, 0, 1);
          if (p.life <= 0) p.s.visible = false;
        }
      },
      clear() { skid.count = 0; si = 0; for (const p of parts) { p.life = 0; p.s.visible = false; } },
    };
  }

  function effects(c) {
    const fwd = [Math.sin(c.h), Math.cos(c.h)], right = [-fwd[1], fwd[0]];
    const rx = c.x - fwd[0] * 1.5, rz = c.z - fwd[1] * 1.5;
    const sliding = c.drifting || Math.abs(c.side) > 8;
    const wet = S.track.def.rain;
    if (sliding) for (const s of [-0.82, 0.82]) fx.skid(rx + right[0] * s, rz + right[1] * s, Math.atan2(c.vx, c.vz), Math.max(0.4, Math.abs(c.speed) / 60));
    if ((sliding && Math.random() < 0.5) || (wet && c.speed > 25 && Math.random() < 0.35)) {
      fx.emit(rx + (Math.random() - 0.5) * 1.6, 0.4, rz, wet ? 0x9fb4cc : 0xc8ccd4, 0.9, 0.7, 3.5, wet ? 0.16 : 0.3, 0, 0.8, 0);
    }
    if (c.hp < 55 && Math.random() < (60 - c.hp) / 120) fx.emit(c.x + fwd[0] * 1.5, 1, c.z + fwd[1] * 1.5, c.hp < 25 ? 0x222226 : 0x6a6a70, 0.6, 1.1, 2, 0.5, 0, 1.8, 0);
  }

  /* ---------------- camera ---------------- */
  function camera(dt) {
    const c = S.player, cam = game.camera;
    if (!c) return;
    const velH = Math.hypot(c.vx, c.vz) > 6 && c.speed > 0 ? Math.atan2(c.vx, c.vz) : c.h;
    const target = c.h + angleDiff(velH, c.h) * 0.45;
    S.camH += angleDiff(target, S.camH) * (1 - Math.exp(-dt * 6));
    const speed = clamp(Math.abs(c.speed) / 70, 0, 1);
    const baseFov = game.portrait ? 74 : 60;
    const fov = baseFov + speed * 9 + (c.boosting ? 8 : 0);
    const next = cam.fov + (fov - cam.fov) * (1 - Math.exp(-dt * 5));
    if (Math.abs(next - cam.fov) > 0.01) { cam.fov = next; cam.updateProjectionMatrix(); }
    S.shake = Math.max(0, S.shake - dt * 2.5);
    const jitter = S.shake * 0.25 + (c.boosting ? 0.035 : 0);
    const jx = (Math.random() - 0.5) * jitter, jy = (Math.random() - 0.5) * jitter;
    const fx0 = Math.sin(S.camH), fz0 = Math.cos(S.camH);
    if (S.mode === 'done') {
      S.finishT += dt;
      const a = c.h + Math.PI * 0.75 + S.finishT * 0.3;
      cam.position.set(c.x + Math.sin(a) * 7, 2.4, c.z + Math.cos(a) * 7);
      cam.lookAt(c.x, 0.8, c.z);
    } else if (S.mode === 'count' && S.count > 1.2) {
      const t = clamp((S.count - 1.2) / 2.2, 0, 1), a = c.h + Math.PI + t * 2.6;
      cam.position.set(c.x + Math.sin(a) * 7.5, 2.2 + t, c.z + Math.cos(a) * 7.5);
      cam.lookAt(c.x, 0.9, c.z);
    } else if (S.cam === 2) {
      cam.position.set(c.x + Math.sin(c.h) * 0.35 + jx, 1.32 + jy, c.z + Math.cos(c.h) * 0.35);
      cam.lookAt(c.x + Math.sin(c.h) * 20, 1.0, c.z + Math.cos(c.h) * 20);
    } else {
      const dist = (S.cam === 1 ? 11 : 6.6) + (game.portrait ? 1.4 : 0) + speed * 0.8;
      cam.position.set(c.x - fx0 * dist + jx, (S.cam === 1 ? 4.6 : 2.5) + (game.portrait ? 0.7 : 0) + jy, c.z - fz0 * dist);
      cam.lookAt(c.x + fx0 * 6, 0.9, c.z + fz0 * 6);
    }
    if (S.player) S.player.model.group.visible = S.player.model.group.visible && !(S.cam === 2 && S.mode === 'race');
    game.focus.set(c.x, 0, c.z);
  }

  /* ---------------- race ---------------- */
  function standings() {
    return S.racers.slice().sort((a, b) => (a.finished && b.finished ? a.finished - b.finished : a.finished ? -1 : b.finished ? 1 : b.progress - a.progress));
  }
  const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;

  function finishRace() {
    const me = S.player, def = S.track.def, i = S.track.index;
    const order = standings(), pos = order.indexOf(me);
    S.mode = 'done';
    const prize = Math.round(def.prize * SHARE[pos]);
    const bonus = Math.min(1500, Math.round(me.driftScore * 0.5));
    S.save.money += prize + bonus;
    S.save.cars[S.save.car].hp = Math.round(me.hp);
    const best = S.save.best[def.id];
    if (!best || pos + 1 < best.pos || (pos + 1 === best.pos && me.finished < best.time)) S.save.best[def.id] = { pos: pos + 1, time: +me.finished.toFixed(2) };
    let news = '';
    if (pos < 3) {
      if (i + 1 < MC.TRACKS.length && S.save.unlocked < i + 2) { S.save.unlocked = i + 2; news = '\nNew track open: ' + MC.TRACKS[i + 1].name; }
      if (i === MC.TRACKS.length - 1 && pos === 0 && !S.save.champion) { S.save.champion = true; news = '\nYou wear the Midnight Crown. Champion of Port Vesper!'; }
    } else news = '\nFinish in the top 3 to move on. Upgrades help.';
    persist();
    game.audio.engine(false, 0, 'sports');
    if (pos < 3) game.audio.success(); else game.audio.fail();
    S.result = { pos: pos + 1, prize, bonus, time: me.finished };
    const table = order.map((c, k) => `${ORDINAL[k]}  ${c.name}${c.finished ? '  ' + fmt(c.finished) : ''}`).join('\n');
    game.hud.message(ORDINAL[pos] + ' place!', 2.5);
    game.hud.menu({
      title: pos === 0 ? '🏆 You win!' : ORDINAL[pos] + ' place',
      text: `${table}\n\nPrize $${prize.toLocaleString('en-US')}${bonus ? '  ·  Drift bonus $' + bonus : ''}${news}`,
      close: false,
      items: [
        { label: 'Back to the garage', action: openHub },
        { label: 'Race this track again', action: () => startRace(i) },
      ],
    });
  }

  /* ---------------- garage and menus ---------------- */
  const money = (v) => '$' + v.toLocaleString('en-US');
  function openHub() {
    const save = S.save;
    S.mode = 'hub';
    const next = Math.min(save.unlocked, MC.TRACKS.length) - 1;
    setupGrid(next);
    camera(1);
    const car = CARS.find((c) => c.id === save.car), own = save.cars[save.car];
    const fix = Math.ceil((100 - own.hp) * (8 + car.tier * 6));
    game.hud.menu({
      title: save.champion ? '👑 Garage — Champion' : 'Garage',
      text: `${money(save.money)}  ·  ${car.name}  ·  condition ${Math.round(own.hp)}%`,
      close: false,
      items: [
        ...MC.TRACKS.map((t, i) => {
          const b = save.best[t.id];
          return { label: `${i < save.unlocked ? '🏁' : '🔒'} ${t.name}${t.rain ? ' 🌧' : ''}`, note: i >= save.unlocked ? 'locked' : b ? `best ${ORDINAL[b.pos - 1]}` : money(t.prize), disabled: i >= save.unlocked, action: () => startRace(i) };
        }),
        { label: 'Cars', note: car.name, action: openCars },
        { label: 'Upgrades', action: openUpgrades },
        { label: 'Paint', note: PAINTS[own.paint][0], action: () => { own.paint = (own.paint + 1) % PAINTS.length; persist(); openHub(); } },
        { label: 'Repair', note: own.hp >= 100 ? 'perfect' : money(Math.min(fix, save.money)), disabled: own.hp >= 100, action: () => { save.money -= Math.min(fix, save.money); own.hp = 100; persist(); game.audio.cash(); openHub(); } },
        { label: 'Options · sound · all games', action: () => game.togglePause() },
      ],
    });
  }
  function openCars() {
    const save = S.save;
    game.hud.menu({
      title: 'Cars', text: `${money(save.money)} in the bank`, close: false,
      items: [
        ...CARS.map((c) => {
          const own = save.cars[c.id], st = stats(c.id, own || freshCar());
          return {
            label: `${c.name} — ${Math.round(st.top * 3.6)} km/h, grip ${st.grip.toFixed(1)}`,
            note: save.car === c.id ? 'driving' : own ? 'select' : money(c.price),
            disabled: !own && save.money < c.price,
            action: () => {
              if (!own) { save.money -= c.price; save.cars[c.id] = freshCar(); save.cars[c.id].paint = c.tier; game.audio.cash(); }
              save.car = c.id;
              persist();
              openHub();
            },
          };
        }),
        { label: '‹ Back', action: openHub },
      ],
    });
  }
  function openUpgrades() {
    const save = S.save, own = save.cars[save.car], car = CARS.find((c) => c.id === save.car);
    game.hud.menu({
      title: 'Upgrades — ' + car.name, text: `${money(save.money)} in the bank`, close: false,
      items: [
        ...UPGRADES.map((u) => {
          const level = own[u.id], cost = level < 3 ? Math.round(UP_COST[level] * (1 + car.tier * 0.4)) : 0;
          return {
            label: `${u.name} ${'●'.repeat(level)}${'○'.repeat(3 - level)} — ${u.what}`, note: level >= 3 ? 'max' : money(cost), disabled: level >= 3 || save.money < cost,
            action: () => { save.money -= cost; own[u.id]++; persist(); game.audio.cash(); openUpgrades(); },
          };
        }),
        { label: '‹ Back', action: openHub },
      ],
    });
  }

  /* ---------------- the loop ---------------- */
  function update(dt) {
    const input = game.input, me = S.player;
    /* a menu closed with Esc leads back to the garage */
    if (S.mode === 'hub' || (S.mode === 'done' && !game.hud.menuOpen)) { openHub(); return; }
    if (!me) return;
    if (S.mode === 'count') {
      S.count -= dt;
      const n = Math.ceil(S.count - 0.4);
      if (n < S.lastBeep && n >= 1 && n <= 3) { S.lastBeep = n; game.hud.message(String(n), 0.8); game.audio.tone(440, 0.18, 'square', 0.15); }
      if (S.count <= 0.4) { S.mode = 'race'; game.hud.message('GO!', 0.9); game.audio.tone(880, 0.4, 'square', 0.2); }
    }
    if (input.pressed('cam')) S.cam = (S.cam + 1) % 3;
    if (S.mode === 'race' || S.mode === 'done') {
      if (S.mode === 'race') S.time += dt;
      if (input.pressed('reset') && S.mode === 'race' && me.ghost <= 0) recover(me);
      for (const c of S.racers) {
        c.ghost = Math.max(0, c.ghost - dt);
        let inp;
        if (c.finished || S.mode === 'done') inp = { steer: aiControls(c, dt).steer, throttle: 0, brake: c.speed > 16 ? 1 : 0, drift: false, nitro: false };
        else if (c.isPlayer && !S.autopilot) inp = playerControls();
        else inp = aiControls(c, dt);
        if ((c.finished || S.mode === 'done') && c.speed < 15) inp.throttle = 1;
        drive(c, inp, dt);
        track(c);
        if (!c.finished && c.lap >= S.track.def.laps && S.mode === 'race') c.finished = S.time;
        const heading = Math.cos(angleDiff(c.h, S.track.samples[c.idx].h));
        if (!c.finished && (Math.abs(c.speed) < 3 || heading < -0.2)) c.stuck += dt;
        else c.stuck = 0;
        if (c.stuck > (c.isPlayer && !S.autopilot ? 6 : 2.5)) recover(c);
      }
      collide();
      if (S.mode === 'race' && me.finished) finishRace();
    }
    for (const c of S.racers) { pose(c, dt); if (S.mode === 'race') effects(c); }
    fx.update(dt);
    if (S.track.water) { S.track.water.offset.x += dt * 0.006; S.track.water.offset.y += dt * 0.009; }
    camera(dt);
    hud(dt);
  }

  function hud(dt) {
    const h = game.hud, me = S.player, def = S.track.def;
    if (S.mode === 'done') { h.timer(null); h.stats(null); h.info(null); h.prompt(null); game.audio.engine(false, 0, 'sports'); return; }
    const pos = standings().indexOf(me) + 1;
    h.money(S.save.money);
    h.health(me.hp, 100);
    h.info(`POS ${pos}/${S.racers.length}\nLAP ${clamp(me.lap + 1, 1, def.laps)}/${def.laps}`);
    h.timer(S.mode === 'count' ? null : fmt(S.time));
    const bars = Math.round(me.nitro * 8);
    h.stats(`${Math.round(Math.abs(me.speed) * 3.6)} km/h\nN₂O ${'▮'.repeat(bars)}${'▯'.repeat(8 - bars)}`);
    h.prompt(S.mode === 'race' && Math.cos(angleDiff(me.h, S.track.samples[me.idx].h)) < -0.3 ? 'Wrong way — turn round or RESET' : null);
    /* engine note rises through six gears */
    const gear = clamp((Math.abs(me.speed) / me.st.top) * 6, 0, 6);
    const rpm = S.mode === 'count' ? (game.input.move.y > 0.2 ? 0.7 : 0.15) : gear < 1 ? gear * 0.8 : 0.35 + (gear % 1) * 0.55;
    game.audio.engine(true, rpm, 'sports');
    game.audio.rain(game.environment.rainAmount);
    S.screech = (S.screech || 0) - dt;
    if (me.drifting && S.screech <= 0) { game.audio.burst(0.16, 2400 + Math.random() * 600, 0.13, 'bandpass'); S.screech = 0.11; }
    if (me.boosting && !S.wasBoost) game.audio.burst(0.6, 900, 0.4);
    S.wasBoost = me.boosting;
  }

  function frame() {
    const me = S.player;
    if (!game.started || !me) return;
    if (S.mode === 'count' || S.mode === 'race') {
      game.hud.drawMinimap({
        base: S.track.map.base, bounds: S.track.map.bounds, x: me.x, z: me.z, heading: me.h, range: 320,
        blips: S.racers.filter((c) => c !== me).map((c) => ({ x: c.x, z: c.z, color: '#ff5a6a', r: 6, edge: true })),
      });
    } else game.hud.map.classList.add('e3d-hidden');
  }

  E3D.create({
    id: 'midnight-circuit',
    title: 'Midnight Circuit',
    subtitle: 'Five street races through the night city of Port Vesper. Win money, build your car, take the crown.',
    environment: { time: 23.4, dayLength: 1e9, fogFar: 760, shadowRadius: 35 },
    buttons: [
      { id: 'nitro', label: 'NITRO', keys: ['ShiftLeft', 'ShiftRight', 'KeyN'] },
      { id: 'drift', label: 'DRIFT', keys: ['Space'] },
      { id: 'brake', label: 'BRAKE', keys: [] },
      { id: 'cam', label: 'CAM', keys: ['KeyC'] },
      { id: 'reset', label: 'RESET', keys: ['KeyR'] },
    ],
    help: {
      keys: [['W / ↑', 'Accelerate'], ['S / ↓', 'Brake, reverse'], ['A D / ← →', 'Steer'], ['Space + steer', 'Drift (fills nitro)'], ['Shift', 'Nitro'], ['C / R', 'Camera / back on track']],
      touch: [['Auto', 'The car accelerates itself'], ['Left stick', 'Steer; pull down to brake'], ['DRIFT + steer', 'Slide and fill nitro'], ['NITRO', 'Hold for a boost']],
    },
    init(g) {
      game = g;
      g.renderer.toneMappingExposure = 1.15;
      fx = createFx();
      S.save = loadSave();
      setupGrid(Math.min(S.save.unlocked, MC.TRACKS.length) - 1);
    },
    hasSave: (g) => !!g.store.get('save', null),
    onReset(g) { g.store.remove('save'); },
    onStart() {
      S.save = loadSave();
      S.autopilot = false;
      S.cam = 0;
      openHub();
    },
    update,
    frame,
    attract(t, g) {
      const c = S.player;
      const a = c.h + Math.PI + Math.sin(t * 0.18) * 2.4;
      g.camera.position.set(c.x + Math.sin(a) * 8.5, 2.2, c.z + Math.cos(a) * 8.5);
      g.camera.lookAt(c.x, 1.1, c.z);
      g.focus.set(c.x, 0, c.z);
    },
    pauseItems: () => (S.mode === 'race' || S.mode === 'count'
      ? [{ label: 'Restart race', action: () => startRace(S.track.index) }, { label: 'Quit to garage', action: openHub }]
      : []),
    selfTest: (g) => MC.selfTest(g, { startRace, openHub, RIVALS, reload: () => { S.save = loadSave(); openHub(); } }),
  });
})();
