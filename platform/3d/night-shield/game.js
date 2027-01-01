/* Night Shield: player, weapons, enemy AI, objectives, menus and the loop */
'use strict';

(function () {
  const THREE = window.THREE, E3D = window.E3D, NS = window.NS;
  const { clamp, angleDiff, lerp } = E3D;

  const WEAPONS = {
    pistol: { name: 'Vesper P7', type: 'Pistol', mag: 12, spare: 60, dmg: 55, rate: 0.24, spread: 0.012, recoil: 0.022, reload: 1.3, pellets: 1, range: 70, zoom: 1.25, noise: 11, sound: 'silenced', sight: 0.083 },
    rifle: { name: 'Harrier C4', type: 'Assault rifle', mag: 30, spare: 150, dmg: 36, rate: 0.105, auto: true, spread: 0.022, recoil: 0.013, reload: 2, pellets: 1, range: 130, zoom: 1.6, noise: 42, sound: 'rifle', sight: 0.13 },
    shotgun: { name: 'Bulwark 8', type: 'Shotgun', mag: 6, spare: 36, dmg: 22, rate: 0.8, spread: 0.06, recoil: 0.07, reload: 2.4, pellets: 8, range: 32, zoom: 1.2, noise: 45, sound: 'shotgun', sight: 0.083, unlock: 'cold-storage' },
    sniper: { name: 'Farsight M2', type: 'Sniper rifle', mag: 5, spare: 25, dmg: 160, rate: 1.2, spread: 0.035, recoil: 0.09, reload: 2.8, pellets: 1, range: 320, zoom: 4.5, noise: 55, sound: 'sniper', sight: 0.13, unlock: 'tide-line' },
  };
  const ORDER = ['pistol', 'rifle', 'shotgun', 'sniper'];
  const MODS = {
    quiet: { name: 'Suppressor', note: 'Gunfire carries less far', stars: 2 },
    grip: { name: 'Stabiliser grip', note: '40% less recoil', stars: 4 },
    mag: { name: 'Extended magazine', note: 'Half as many rounds again', stars: 6 },
    optic: { name: 'Holo sight', note: 'Tighter, closer aim down sights', stars: 8 },
  };
  const UNIFORMS = [['Slate', 0x34465a, 0x222933], ['Forest', 0x3c5138, 0x263024], ['Sand', 0x8a7450, 0x4d4433], ['Arctic', 0xc9d2dc, 0x77828f]];

  let game = null, input = null;
  const P = { x: 0, y: 0, z: 0, vy: 0, yaw: Math.PI, pitch: 0, rpitch: 0, crouch: false, peek: false, health: 100, camMode: 'first', current: 'pistol', ammo: {}, reload: 0, cool: 0, combat: 0, hurt: 9, eye: 1.65, speed: 0, ads: 0, kick: 0, bob: 0, god: false };
  const S = { W: null, def: null, index: 0, enemies: [], hostages: [], devices: [], state: 'idle', time: 0, damage: 0, fuse: 0, exitT: 0, result: null, shots: 0 };
  let fig = null, view = null, viewModels = {}, lights = [], flashLight, muzzleSprite, snow, base, minimap = null;
  const tracers = [], puffs = [];
  let hitEl, dirEl, barEl, hitT = 0, dirT = 0, dirA = 0, lampT = 0, edge = {}, wasTrigger = false, stepT = 0, lockAt = -1e9;

  /* ---------------- saved progress ---------------- */
  const freshSave = () => ({ stars: {}, mods: {}, uniform: 0, weapon: 'pistol', cam: 'first' });
  let saved = freshSave();
  const loadSave = () => { saved = Object.assign(freshSave(), game.store.get('save', {})); P.camMode = saved.cam; };
  const persist = () => game.store.set('save', saved);
  const totalStars = () => Object.values(saved.stars).reduce((a, b) => a + b, 0);
  const unlockedMission = (i) => i === 0 || !!saved.stars[NS.MISSIONS[i - 1].id];
  const unlockedWeapon = (id) => !WEAPONS[id].unlock || !!saved.stars[WEAPONS[id].unlock];
  const hasMod = (k) => !!saved.mods[k] && totalStars() >= MODS[k].stars;
  const magSize = (id) => Math.round(WEAPONS[id].mag * (hasMod('mag') ? 1.5 : 1));
  const starText = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);

  /* ---------------- mission loading ---------------- */
  function figure(opts, x, z) {
    const m = E3D.models.human(opts);
    m.group.position.set(x, 0, z);
    S.W.group.add(m.group);
    return m;
  }
  function loadMission(i) {
    if (S.W) S.W.dispose();
    const def = NS.MISSIONS[i];
    const W = (S.W = new NS.World(game.scene, def.half));
    S.def = def;
    S.index = i;
    def.build(W);
    for (const d of def.devices) W.solid(d.x - 0.4, 0, d.z - 0.3, d.x + 0.4, 0.95, d.z + 0.3);
    W.finish();

    S.enemies = def.enemies.map((e, k) => {
      const [x, z, ...patrol] = e;
      const m = figure({ shirt: 0x2b2e33, pants: 0x1c1e22, shoes: 0x111216, hat: 0x7c1f24, skin: [0xc68a63, 0x8d5a3b, 0xe0b08a][k % 3], hair: 0x17110d }, x, z);
      m.hold(k % 3 ? 'rifle' : 'pistol');
      const h = patrol.length ? Math.atan2(patrol[0][0] - x, patrol[0][1] - z) : Math.atan2(def.spawn[0] - x, def.spawn[1] - z) + (k % 2 ? 0.9 : -0.9);
      return { id: k, x, z, h, hp: 100, fig: m, state: 'patrol', aware: 0, patrol, pi: 0, wait: 0, path: null, pk: 0, phase: 'duck', phaseT: 0, shots: 0, shotT: 0, cycles: 0, lost: 0, last: { x, z }, flank: k % 3 === 1, think: (k % 6) / 60, sees: false, crouch: false, react: 0, recoil: 0, home: { x, z, h } };
    });
    S.hostages = def.hostages.map((d, k) => {
      const m = figure({ shirt: k ? 0x2fa39a : 0xe08a2f, pants: 0x3a4660, hairStyle: k ? 'long' : 'short', hair: 0x4a2c18 }, d.x, d.z);
      W.deco(W.M.wood, d.x, 0, d.z - 0.08, 0.5, 0.45, 0.45);
      return { x: d.x, z: d.z, h: 0, name: d.name, fig: m, free: false, path: null, pk: 0, repath: 0, progress: 0 };
    });
    S.devices = def.devices.map((d) => {
      const g = new THREE.Group();
      g.position.set(d.x, 0, d.z);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.9, 0.6).translate(0, 0.45, 0), W.M.dark);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.4).translate(0, 0.93, 0), W.M.metal);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8).translate(0.22, 1.02, 0), W.M.red1.clone());
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.9, 6).translate(-0.26, 1.35, 0), W.M.metal);
      body.castShadow = true;
      g.add(body, lid, lamp, rod);
      W.group.add(g);
      const order = [0, 1, 2].sort(() => Math.random() - 0.5);
      return { x: d.x, z: d.z, name: d.name, wires: !!d.wires, safe: order[0], decoy: order.slice(1), lamp, done: false, progress: 0 };
    });
    W.batch.build(W.group); /* the chairs */

    /* the way out: a glowing ring */
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 3, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x4dffa6, transparent: true, opacity: 0.5, depthWrite: false }));
    ring.position.set(def.exit[0], 0.14, def.exit[1]);
    W.group.add(ring);

    fig = E3D.models.human({ shirt: UNIFORMS[saved.uniform][1], pants: UNIFORMS[saved.uniform][2], shoes: 0x15161a, hat: UNIFORMS[saved.uniform][2] });
    W.group.add(fig.group);

    Object.assign(P, { x: def.spawn[0], y: 0, z: def.spawn[1], vy: 0, yaw: Math.PI, pitch: -0.04, rpitch: 0, crouch: false, peek: false, health: 100, reload: 0, cool: 0, combat: 0, hurt: 9, eye: 1.65, ads: 0, aimToggle: false, runToggle: false, speed: 0 });
    P.ammo = {};
    for (const id of ORDER) P.ammo[id] = { mag: magSize(id), res: WEAPONS[id].spare };
    P.current = unlockedWeapon(saved.weapon) ? saved.weapon : 'pistol';
    Object.assign(S, { time: 0, damage: 0, fuse: def.fuse || 0, exitT: 0, result: null });
    S.state = 'play';

    const env = game.environment;
    env.time = def.time;
    env.setWeather(def.weather === 'rain' ? 'rain' : 'clear');
    env.rainAmount = def.weather === 'rain' ? 1 : 0;
    env.fogAmount = 0;
    env.apply();
    game.renderer.toneMappingExposure = def.time > 19 || def.time < 6 ? 1.4 : def.weather === 'snow' ? 0.85 : 1;
    snow.visible = def.weather === 'snow';
    minimap = W.picture(def.ground);
    for (const t of tracers) { t.life = 0; t.line.visible = false; }
    for (const q of puffs) { q.life = 0; q.s.visible = false; }
    place(0);
  }

  /* ---------------- effects ---------------- */
  function tracer(ax, ay, az, bx, by, bz) {
    const t = tracers.find((q) => q.life <= 0);
    if (!t) return;
    const p = t.line.geometry.attributes.position;
    p.setXYZ(0, ax, ay, az);
    p.setXYZ(1, bx, by, bz);
    p.needsUpdate = true;
    t.line.visible = true;
    t.life = 0.05;
  }
  function puff(x, y, z, color, size) {
    const q = puffs.find((v) => v.life <= 0);
    if (!q) return;
    q.s.position.set(x, y, z);
    q.s.material.color.set(color);
    q.size = size;
    q.life = q.max = 0.35;
    q.s.visible = true;
  }

  /* ---------------- shooting ---------------- */
  const dirOf = (yaw, pitch, out) => out.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  const tmpD = new THREE.Vector3(), tmpO = new THREE.Vector3();
  function aimAt(x, y, z) {
    for (let i = 0; i < 2; i++) { /* the third-person camera moves with the aim, so settle twice */
      const c = game.camera.position;
      P.yaw = Math.atan2(x - c.x, z - c.z);
      P.pitch = Math.atan2(y - c.y, Math.hypot(x - c.x, z - c.z));
      P.rpitch = 0;
      place(0);
    }
  }
  function rayPerson(o, d, e, height) {
    const ox = o.x - e.x, oz = o.z - e.z;
    const a = d.x * d.x + d.z * d.z, b = 2 * (ox * d.x + oz * d.z), c = ox * ox + oz * oz - 0.17;
    const disc = b * b - 4 * a * c;
    if (disc < 0 || a < 1e-6) return null;
    const t = (-b - Math.sqrt(disc)) / (2 * a), y = o.y + d.y * t;
    return t > 0 && y >= 0 && y <= height ? t : null;
  }
  const heightOf = (e) => (e.crouch ? 1.25 : 1.85);
  /* touch only: bend a shot a little toward an enemy already near the crosshair */
  function aimAssist(o, d) {
    if (!game.touch) return;
    let best = null, ba = 0.075;
    for (const e of S.enemies) {
      if (e.state === 'down') continue;
      const v = new THREE.Vector3(e.x - o.x, (e.crouch ? 0.85 : 1.25) - o.y, e.z - o.z), l = v.length();
      v.divideScalar(l);
      const a = v.angleTo(d);
      if (a < ba && S.W.ray(o.x, o.y, o.z, v.x, v.y, v.z, l) >= l - 0.1) { ba = a; best = v; }
    }
    if (best) d.lerp(best, 0.8).normalize();
  }
  function startReload() {
    const a = P.ammo[P.current];
    if (P.reload > 0 || a.mag >= magSize(P.current) || a.res <= 0) return;
    P.reload = WEAPONS[P.current].reload;
    game.audio.reload();
  }
  function fire() {
    const id = P.current, def = WEAPONS[id], a = P.ammo[id];
    if (P.reload > 0 || P.cool > 0) return false;
    if (a.mag <= 0) { P.cool = 0.3; game.audio.empty(); startReload(); return false; }
    a.mag--;
    S.shots++;
    P.cool = def.rate;
    P.combat = 1;
    const quiet = def.sound === 'silenced' || hasMod('quiet');
    game.audio.shot(quiet ? 'silenced' : def.sound, quiet && def.sound !== 'silenced' ? 1.6 : 1);
    const d = dirOf(P.yaw, P.pitch + P.rpitch, tmpD), cam = game.camera.position;
    const along = Math.max(0, (P.x - cam.x) * d.x + (P.y + P.eye - cam.y) * d.y + (P.z - cam.z) * d.z);
    const o = tmpO.set(cam.x + d.x * along, cam.y + d.y * along, cam.z + d.z * along);
    aimAssist(o, d);
    let spread = def.spread * (P.ads > 0.7 ? (id === 'sniper' ? 0.02 : hasMod('optic') ? 0.18 : 0.35) : 1) * (P.speed > 4 ? 1.8 : 1) * (P.crouch ? 0.7 : 1);
    const mx = P.x + Math.sin(P.yaw) * 0.7 - Math.cos(P.yaw) * 0.18, mz = P.z + Math.cos(P.yaw) * 0.7 + Math.sin(P.yaw) * 0.18, my = P.y + P.eye - 0.18;
    for (let k = 0; k < def.pellets; k++) {
      const v = d.clone();
      v.x += (Math.random() - 0.5) * spread * 2;
      v.y += (Math.random() - 0.5) * spread * 2;
      v.z += (Math.random() - 0.5) * spread * 2;
      v.normalize();
      let t = S.W.ray(o.x, o.y, o.z, v.x, v.y, v.z, def.range), hit = null;
      for (const e of S.enemies) {
        if (e.state === 'down') continue;
        const q = rayPerson(o, v, e, heightOf(e));
        if (q !== null && q < t) { t = q; hit = e; }
      }
      const hx = o.x + v.x * t, hy = o.y + v.y * t, hz = o.z + v.z * t;
      tracer(mx, my, mz, hx, hy, hz);
      if (hit) damageEnemy(hit, def.dmg * (hy > heightOf(hit) - 0.32 ? 2 : 1), hx, hy, hz);
      else if (t < def.range) puff(hx - v.x * 0.05, hy - v.y * 0.05, hz - v.z * 0.05, 0xc9bda8, 0.5);
    }
    const r = def.recoil * (hasMod('grip') ? 0.6 : 1) * (P.crouch ? 0.75 : 1);
    P.rpitch += r;
    P.pitch += r * 0.15;
    P.yaw += (Math.random() - 0.5) * r * 0.7;
    P.kick = Math.min(1.4, P.kick + (id === 'rifle' ? 0.5 : 1));
    muzzleSprite.position.set(mx, my, mz);
    muzzleSprite.material.opacity = quiet ? 0.25 : 1;
    muzzleSprite.material.rotation = Math.random() * 7;
    flashLight.position.set(mx, my, mz);
    flashLight.intensity = quiet ? 3 : 18;
    noise(P.x, P.z, def.noise * (hasMod('quiet') ? 0.35 : 1));
    return true;
  }
  function damageEnemy(e, dmg, x, y, z) {
    e.hp -= dmg;
    puff(x, y, z, 0x7fe8ff, 0.45); /* stun rounds: a blue spark, never blood */
    hitT = 0.15;
    game.audio.tone(1400, 0.05, 'square', 0.08);
    if (e.hp <= 0) {
      e.state = 'down';
      e.crouch = false;
      e.path = null;
      e.loot = true;
      return;
    }
    e.last = { x: P.x, z: P.z };
    if (e.state !== 'combat') engage(e);
  }

  /* ---------------- enemy AI ---------------- */
  function noise(x, z, radius) {
    for (const e of S.enemies) {
      if (e.state === 'down' || e.state === 'combat') continue;
      const d = Math.hypot(e.x - x, e.z - z);
      if (d > radius) continue;
      e.last = { x, z };
      e.aware = Math.max(e.aware, 0.55);
      e.state = 'investigate';
      e.wait = 0;
      e.path = S.W.path(e.x, e.z, x, z);
      e.pk = 0;
    }
  }
  function engage(e) {
    e.state = 'combat';
    e.aware = 1;
    e.lost = 0;
    e.react = 0.5 + Math.random() * 0.3;
    e.cycles = 0;
    reposition(e);
    /* shout to the others nearby */
    for (const o of S.enemies) {
      if (o === e || o.state === 'down' || o.state === 'combat' || Math.hypot(o.x - e.x, o.z - e.z) > 14) continue;
      o.last = { x: e.last.x, z: e.last.z };
      o.state = 'combat';
      o.aware = 1;
      o.lost = 0;
      o.react = 1.1;
      o.cycles = 0;
      reposition(o);
    }
  }
  /* pick somewhere to fight from: hidden when ducked, able to see when standing; flankers go round the side */
  function reposition(e) {
    const W = S.W, T = e.last;
    const myBearing = Math.atan2(e.x - T.x, e.z - T.z);
    const cand = [];
    for (const c of W.cover) {
      const move = Math.hypot(c.x - e.x, c.z - e.z), range = Math.hypot(c.x - T.x, c.z - T.z);
      if (move > (e.flank ? 20 : 12) || range < 4 || range > 24) continue;
      let score = -move * 0.35 - Math.abs(range - 10) * 0.3 + Math.random();
      if (e.flank) score += 7 - Math.abs(Math.abs(angleDiff(Math.atan2(c.x - T.x, c.z - T.z), myBearing)) - 1.5) * 5;
      if (S.enemies.some((o) => o !== e && o.goal && o.state === 'combat' && Math.hypot(o.goal.x - c.x, o.goal.z - c.z) < 2)) score -= 8;
      cand.push([score, c]);
    }
    cand.sort((a, b) => b[0] - a[0]);
    let best = null, bs = -1e9;
    for (const [score, c] of cand.slice(0, 24)) {
      const hidden = !W.sees(T.x, 1.5, T.z, c.x, 0.85, c.z), peek = W.sees(T.x, 1.5, T.z, c.x, 1.65, c.z);
      const s = score + (hidden ? 9 : 0) + (peek ? 6 : 0);
      if (s > bs) { bs = s; best = { x: c.x, z: c.z, hidden, peek }; }
    }
    e.goal = best;
    e.path = best ? W.path(e.x, e.z, best.x, best.z) : null;
    e.pk = 0;
    e.phase = e.path ? 'move' : 'peek';
    e.phaseT = 0;
    e.crouch = false;
  }
  function follow(a, speed, dt) {
    if (!a.path) return false;
    const p = a.path[a.pk];
    const dx = p.x - a.x, dz = p.z - a.z, d = Math.hypot(dx, dz), step = speed * dt;
    if (d <= Math.max(step, 0.12)) {
      a.x = p.x;
      a.z = p.z;
      if (++a.pk >= a.path.length) { a.path = null; return false; }
      return true;
    }
    a.x += (dx / d) * step;
    a.z += (dz / d) * step;
    a.h += angleDiff(Math.atan2(dx, dz), a.h) * Math.min(1, dt * 10);
    return true;
  }
  function visibility(e) {
    const def = S.def, range = def.weather === 'snow' ? 24 : def.time > 19 || def.time < 6 ? 24 : 32;
    const dx = P.x - e.x, dz = P.z - e.z, d = Math.hypot(dx, dz);
    if (d > (e.state === 'combat' ? range * 1.4 : range)) return 0;
    const bearing = Math.abs(angleDiff(Math.atan2(dx, dz), e.h));
    if (e.state !== 'combat' && bearing > 1.05 && d > 1.6) return 0;
    const ey = e.crouch && e.phase === 'duck' ? 1.05 : 1.6;
    const head = P.y + (P.crouch && !P.peek ? 1.1 : 1.68), chest = P.y + (P.crouch && !P.peek ? 0.75 : 1.2);
    if (!S.W.sees(e.x, ey, e.z, P.x, head, P.z) && !S.W.sees(e.x, ey, e.z, P.x, chest, P.z)) return 0;
    let rate = (1.7 - (d / range) * 1.4) * (P.crouch && !P.peek ? 0.45 : 1) * (P.speed > 4 ? 1.6 : P.speed < 0.2 ? 0.7 : 1);
    if (d < 4) rate = 3.5;
    return rate;
  }
  function enemyShot(e) {
    const W = S.W, ey = e.crouch ? 1.05 : 1.5;
    const d = Math.hypot(P.x - e.x, P.z - e.z);
    const low = P.crouch && !P.peek;
    let ty = P.y + (low ? 0.75 : 1.25);
    let clear = W.sees(e.x, ey, e.z, P.x, ty, P.z);
    if (!clear) { ty = P.y + (low ? 1.08 : 1.65); clear = W.sees(e.x, ey, e.z, P.x, ty, P.z); }
    const chance = clear ? clamp(0.6 - d / 55, 0.08, 0.5) * (P.speed > 3 ? 0.55 : 1) * (low ? 0.7 : 1) : 0;
    const hit = Math.random() < chance;
    const tx = P.x + (hit ? 0 : (Math.random() - 0.5) * 1.6), tz = P.z + (hit ? 0 : (Math.random() - 0.5) * 1.6);
    const dx = tx - e.x, dy = ty - ey, dz = tz - e.z, l = Math.hypot(dx, dy, dz) || 1;
    const t = Math.min(l, W.ray(e.x, ey, e.z, dx / l, dy / l, dz / l, l));
    tracer(e.x + Math.sin(e.h) * 0.6, ey - 0.1, e.z + Math.cos(e.h) * 0.6, e.x + (dx / l) * t, ey + (dy / l) * t, e.z + (dz / l) * t);
    if (t < l - 0.3) puff(e.x + (dx / l) * t, ey + (dy / l) * t, e.z + (dz / l) * t, 0xc9bda8, 0.4);
    puff(e.x + Math.sin(e.h) * 0.65, ey - 0.08, e.z + Math.cos(e.h) * 0.65, 0xffc060, 0.35);
    game.audio.shot('pistol', clamp(1 - d / 45, 0.1, 0.7));
    e.recoil = 1;
    if (hit) hurt(6 + Math.random() * 4, e.x, e.z);
  }
  function hurt(n, x, z) {
    dirT = 1;
    dirA = angleDiff(P.yaw, Math.atan2(x - P.x, z - P.z));
    if (P.god) return;
    P.health -= n;
    S.damage += n;
    P.hurt = 0;
    game.audio.hit();
    game.hud.flash('#a51818');
    if (P.health <= 0) { P.health = 0; fail('You were overwhelmed. The team pulled you out.'); }
  }
  function updateEnemy(e, dt) {
    const m = e.fig;
    let moving = 0;
    if (e.state === 'down') {
      if (e.loot && Math.hypot(P.x - e.x, P.z - e.z) < 1.6) {
        e.loot = false;
        for (const id of ORDER) P.ammo[id].res = Math.min(WEAPONS[id].spare * 2, P.ammo[id].res + Math.ceil(WEAPONS[id].mag / 2));
        game.audio.pickup();
        game.hud.message('Picked up ammunition', 1.5);
      }
    } else {
      e.think -= dt;
      if (e.think <= 0) {
        e.think += 0.1;
        const rate = visibility(e);
        e.sees = rate > 0;
        if (e.sees) {
          e.aware = Math.min(1, e.aware + rate * 0.1);
          if (e.state === 'combat' || e.aware >= 0.5) { e.last = { x: P.x, z: P.z }; }
          if (e.aware >= 1 && e.state !== 'combat') engage(e);
        } else if (e.state === 'patrol') e.aware = Math.max(0, e.aware - 0.03);
      }
      if (e.state === 'patrol') {
        if (e.sees && e.aware > 0.3) e.h += angleDiff(Math.atan2(P.x - e.x, P.z - e.z), e.h) * Math.min(1, dt * 3);
        else if (e.wait > 0) e.wait -= dt;
        else if (e.patrol.length) {
          if (!e.path) { const [x, z] = e.patrol[e.pi]; e.pi = (e.pi + 1) % e.patrol.length; e.path = S.W.path(e.x, e.z, x, z); e.pk = 0; }
          if (follow(e, 1.35, dt)) moving = 1.35;
          else e.wait = 1.8;
        } else e.h = e.home.h + Math.sin(S.time * 0.5 + e.id * 2) * 0.9;
      } else if (e.state === 'investigate' || e.state === 'search') {
        if (follow(e, e.state === 'search' ? 2.6 : 1.9, dt)) moving = 2;
        else {
          e.wait += dt;
          e.h += dt * 1.6;
          if (e.wait > 5) { e.state = 'patrol'; e.aware = 0.25; e.wait = 0; e.path = null; }
        }
      } else {
        e.lost = e.sees ? 0 : e.lost + dt;
        e.phaseT += dt;
        const face = () => { e.h += angleDiff(Math.atan2(e.last.x - e.x, e.last.z - e.z), e.h) * Math.min(1, dt * 9); };
        if (e.lost > 8) {
          e.state = 'search';
          e.crouch = false;
          e.wait = 0;
          e.path = S.W.path(e.x, e.z, e.last.x, e.last.z);
          e.pk = 0;
        } else if (e.phase === 'move') {
          if (follow(e, 3.6, dt)) moving = 3.6;
          else { e.phase = 'duck'; e.phaseT = 0; e.duckFor = 0.6 + Math.random() * 1.1; }
        } else if (e.phase === 'duck') {
          face();
          e.crouch = !!(e.goal && e.goal.hidden);
          if (e.phaseT > (e.duckFor || 0.8)) { e.phase = 'peek'; e.phaseT = 0; e.shots = 2 + ((Math.random() * 3) | 0); e.shotT = 0.35 + Math.random() * 0.25; }
        } else {
          face();
          e.crouch = false;
          e.react -= dt;
          if (e.sees && e.react <= 0) {
            e.shotT -= dt;
            if (e.shotT <= 0) {
              enemyShot(e);
              e.shotT = 0.22;
              if (--e.shots <= 0) {
                e.cycles++;
                if (e.cycles >= 2) { e.cycles = 0; reposition(e); }
                else { e.phase = 'duck'; e.phaseT = 0; e.duckFor = 0.8 + Math.random() * 1.2; }
              }
            }
          } else if (!e.sees && e.phaseT > 1.6) {
            reposition(e);
            /* nowhere useful to hide: close in on where the player was */
            if (!e.goal || (!e.goal.peek && e.lost > 2)) { e.goal = null; e.path = S.W.path(e.x, e.z, e.last.x, e.last.z); e.pk = 0; e.phase = e.path ? 'move' : 'peek'; }
          }
        }
      }
    }
    e.recoil = Math.max(0, e.recoil - dt * 6);
    m.group.position.set(e.x, 0, e.z);
    m.group.rotation.y = e.h;
    const mode = e.state === 'down' ? 'down' : e.crouch ? 'crouch' : moving > 3 ? 'run' : moving > 0 ? 'walk' : 'idle';
    m.animate(dt, { mode, speed: moving, aim: e.state === 'combat' && e.phase === 'peek', recoil: e.recoil });
  }

  /* ---------------- hostages, devices, objectives ---------------- */
  function updateHostage(h, dt) {
    let speed = 0;
    if (h.free) {
      const d = Math.hypot(P.x - h.x, P.z - h.z);
      h.repath -= dt;
      if (d > 2.4 && h.repath <= 0) { h.repath = 0.6; h.path = S.W.path(h.x, h.z, P.x, P.z); h.pk = 0; }
      if (d > 1.8 && follow(h, d > 5 ? 5.4 : 3.2, dt)) speed = d > 5 ? 5.4 : 3.2;
    }
    h.fig.group.position.set(h.x, 0, h.z);
    h.fig.group.rotation.y = h.h;
    h.fig.animate(dt, { mode: !h.free ? 'sit' : speed > 4 ? 'run' : P.crouch ? 'crouch' : speed ? 'walk' : 'idle', speed });
  }
  function useTarget() {
    for (const h of S.hostages) if (!h.free && Math.hypot(P.x - h.x, P.z - h.z) < 2.1) return { item: h, need: 1.4, label: 'Free ' + h.name };
    for (const d of S.devices) if (!d.done && Math.hypot(P.x - d.x, P.z - d.z) < 2.1) return { item: d, need: 3, label: 'Disarm ' + d.name, device: true };
    return null;
  }
  const WIRES = ['Red', 'Blue', 'Yellow'];
  function wireMenu(d) {
    if (document.exitPointerLock) document.exitPointerLock();
    game.hud.menu({
      title: d.name,
      text: `The casing is open. The service note reads: "Never cut ${WIRES[d.decoy[0]]}. Never cut ${WIRES[d.decoy[1]]}." Which wire is safe?`,
      items: WIRES.map((w, i) => ({
        label: `Cut the ${w} wire`,
        action: () => {
          if (i === d.safe) finishDevice(d);
          else { S.fuse = S.fuse ? Math.max(5, S.fuse - 30) : 0; S.damage += 10; game.audio.fail(); game.hud.message('Wrong wire! The casing locks for a moment.', 3); d.progress = 0; }
        },
      })),
    });
  }
  function finishDevice(d) {
    d.done = true;
    d.lamp.material.color.set(0x3dff8a);
    game.audio.success();
    game.hud.message(d.name + ' disarmed', 3);
  }
  const ready = () => S.hostages.every((h) => h.free) && S.devices.every((d) => d.done);
  function objectiveText() {
    const parts = [];
    const h = S.hostages.filter((q) => !q.free), d = S.devices.filter((q) => !q.done);
    if (h.length) parts.push(h.length === 1 ? 'Find and free ' + h[0].name : `Free the hostages (${S.hostages.length - h.length}/${S.hostages.length})`);
    if (d.length) parts.push(d.length === 1 ? 'Disarm the ' + d[0].name.toLowerCase() : `Disarm the devices (${S.devices.length - d.length}/${S.devices.length})`);
    if (!parts.length) parts.push(S.hostages.length ? 'Bring everyone to the green ring' : 'Get to the green ring');
    return parts.join(' · ');
  }
  function nextGoal() {
    const t = S.hostages.find((h) => !h.free) || S.devices.find((d) => !d.done);
    return t ? { x: t.x, z: t.z, color: '#ffd24a' } : { x: S.def.exit[0], z: S.def.exit[1], color: '#4dffa6' };
  }
  function checkExit(dt) {
    const [x, z] = S.def.exit;
    const there = ready() && Math.hypot(P.x - x, P.z - z) < 3.2 && S.hostages.every((h) => Math.hypot(h.x - x, h.z - z) < 7);
    S.exitT = there ? S.exitT + dt : 0;
    if (S.exitT > 2.5) win();
    return there;
  }

  /* ---------------- results ---------------- */
  function win() {
    S.state = 'over';
    const def = S.def, calm = S.damage <= 45, quick = S.time <= def.par;
    const stars = 1 + (calm ? 1 : 0) + (quick ? 1 : 0);
    const before = ORDER.filter(unlockedWeapon).length;
    saved.stars[def.id] = Math.max(stars, saved.stars[def.id] || 0);
    persist();
    S.result = { won: true, stars };
    game.audio.success();
    if (document.exitPointerLock) document.exitPointerLock();
    const gun = ORDER.filter(unlockedWeapon).length > before ? ` New weapon: ${WEAPONS[def.reward].name}.` : '';
    const last = S.index === NS.MISSIONS.length - 1;
    const items = [];
    if (!last) items.push({ label: 'Next mission', action: () => briefing(S.index + 1) });
    items.push({ label: 'Replay for more stars', action: () => deploy(S.index) }, { label: 'Mission board', action: board });
    game.hud.menu({
      title: `Mission complete ${starText(stars)}`,
      text: `${def.name}. ★ Completed. ${calm ? '★' : '☆'} Little damage taken (${Math.round(S.damage)} of 45). ${quick ? '★' : '☆'} Time ${mmss(S.time)} (par ${mmss(def.par)}).${gun}${last ? ' The Ashen Circle is finished. Well done, Shield.' : ''}`,
      items, close: false,
    });
  }
  function fail(why) {
    if (S.state !== 'play') return;
    S.state = 'over';
    S.result = { won: false };
    game.audio.fail();
    if (document.exitPointerLock) document.exitPointerLock();
    game.hud.menu({ title: 'Mission failed', text: why, items: [{ label: 'Try again', action: () => deploy(S.index) }, { label: 'Mission board', action: board }], close: false });
  }

  /* ---------------- menus ---------------- */
  function board() {
    if (document.exitPointerLock) document.exitPointerLock();
    const items = NS.MISSIONS.map((d, i) => ({
      label: `${i + 1}. ${d.name}  ${unlockedMission(i) ? starText(saved.stars[d.id] || 0) : '🔒'}`,
      note: unlockedMission(i) ? d.place : 'Finish the mission before this one',
      disabled: !unlockedMission(i),
      action: () => briefing(i),
    }));
    items.push({ label: 'Loadout', note: `${totalStars()} of 15 stars earned`, action: () => loadout(board) });
    /* the panel covers the top bar, so offer the way out here too */
    items.push({ label: '‹ Back to Games', keep: true, action: () => { window.location.href = game.config.backHref || '../../../index.html'; } });
    game.hud.menu({ title: 'Night Shield · Missions', text: 'The Ashen Circle has struck five sites. Rescue teams use stun rounds only.', items, close: false, onClose: () => {} });
  }
  function briefing(i) {
    const d = NS.MISSIONS[i];
    game.hud.menu({
      title: d.name,
      text: `${d.place}. ${d.brief} Stars: finish · take little damage · beat ${mmss(d.par)}.`,
      items: [{ label: 'Deploy', action: () => deploy(i) }, { label: 'Loadout', action: () => loadout(() => briefing(i)) }, { label: 'Back', action: board }],
      close: false,
    });
  }
  function loadout(back) {
    const items = ORDER.map((id) => ({
      label: `${saved.weapon === id ? '● ' : '○ '}${WEAPONS[id].name}`,
      note: unlockedWeapon(id) ? WEAPONS[id].type + ' · start with this one' : 'Locked: finish ' + NS.MISSIONS.find((m) => m.id === WEAPONS[id].unlock).name,
      disabled: !unlockedWeapon(id),
      action: () => { saved.weapon = id; persist(); if (S.state === 'play') select(id); loadout(back); },
    }));
    for (const k of Object.keys(MODS)) {
      const m = MODS[k], ok = totalStars() >= m.stars;
      items.push({ label: `${m.name}: ${hasMod(k) ? 'fitted' : ok ? 'off' : '🔒 ' + m.stars + '★'}`, note: m.note, disabled: !ok, action: () => { saved.mods[k] = !saved.mods[k]; persist(); loadout(back); } });
    }
    items.push({ label: 'Uniform: ' + UNIFORMS[saved.uniform][0], note: 'Tap to change (seen in third person)', action: () => {
      saved.uniform = (saved.uniform + 1) % UNIFORMS.length;
      persist();
      if (fig) fig.setColors({ shirt: UNIFORMS[saved.uniform][1], pants: UNIFORMS[saved.uniform][2], hat: UNIFORMS[saved.uniform][2] });
      loadout(back);
    } });
    items.push({ label: 'Done', action: back });
    game.hud.menu({ title: 'Loadout', text: 'Weapons, attachments and uniform.', items, close: false });
  }
  function deploy(i) {
    loadMission(i);
    game.hud.message(`${NS.MISSIONS[i].name}. Move quietly: crouch to stay unseen.`, 4);
  }

  /* ---------------- the player ---------------- */
  function select(id) {
    if (id === P.current || !unlockedWeapon(id)) return;
    P.current = id;
    P.reload = 0;
    P.cool = 0.35;
    game.audio.tone(500, 0.05, 'square', 0.08);
  }
  const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  function updatePlayer(dt) {
    const W = S.W;
    const look = input.takeLook();
    const sens = 0.0028 / (P.ads > 0.5 ? 0.4 + WEAPONS[P.current].zoom * 0.6 : 1);
    let friction = 1;
    if (game.touch) { /* mild aim assist: the view slows over an enemy */
      const d = dirOf(P.yaw, P.pitch, tmpD), c = game.camera.position;
      for (const e of S.enemies) if (e.state !== 'down') {
        const v = new THREE.Vector3(e.x - c.x, 1.2 - c.y, e.z - c.z);
        if (v.angleTo(d) < 0.08 && W.sees(c.x, c.y, c.z, e.x, e.crouch ? 1 : 1.4, e.z)) friction = 0.55;
      }
    }
    P.yaw -= look.x * sens * friction;
    P.pitch = clamp(P.pitch - look.y * sens * friction, -1.2, 1.1);
    input.takeZoom();

    if (input.pressed('cam')) { P.camMode = P.camMode === 'first' ? 'third' : 'first'; saved.cam = P.camMode; persist(); }
    if (input.pressed('crouch')) P.crouch = !P.crouch;
    if (game.touch && input.pressed('aim')) P.aimToggle = !P.aimToggle;
    if (game.touch && input.pressed('run')) P.runToggle = !P.runToggle;

    const mv = input.move, moving = Math.hypot(mv.x, mv.y);
    if (moving < 0.1) P.runToggle = false;
    const run = (input.down('run') || P.runToggle) && mv.y > 0.2;
    if (run) { P.crouch = false; P.aimToggle = false; }
    const aim = !run && P.reload <= 0 && (P.aimToggle || input.down('aim') || input.mouseAim);
    P.ads = clamp(P.ads + (aim ? dt : -dt) * 6, 0, 1);

    const sp = aim ? 2 : P.crouch ? 1.9 : run ? 6.2 : 3.6;
    const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw);
    const ox = P.x, oz = P.z;
    P.x += (fx * mv.y - fz * mv.x) * sp * dt;
    P.z += (fz * mv.y + fx * mv.x) * sp * dt;
    W.pushOut(P, 0.33, P.y);
    W.pushOut(P, 0.33, P.y);
    P.speed = Math.hypot(P.x - ox, P.z - oz) / dt;

    if (input.pressed('jump') && P.y <= W.floorAt(P.x, P.z, P.y) + 0.01) { P.vy = 4.8; P.crouch = false; game.audio.jump(); }
    P.vy -= 13 * dt;
    P.y += P.vy * dt;
    const floor = W.floorAt(P.x, P.z, P.y - P.vy * dt);
    if (P.y <= floor) { P.y = floor; P.vy = 0; }

    stepT -= dt * P.speed;
    P.bob += P.speed * dt * 2.1;
    if (stepT <= 0 && P.speed > 1 && P.y <= floor) {
      stepT = 1.7;
      game.audio.step(run);
      if (!P.crouch) noise(P.x, P.z, run ? 10 : 3.5);
    }

    /* weapons */
    P.cool = Math.max(0, P.cool - dt);
    P.combat = Math.max(0, P.combat - dt);
    if (P.reload > 0) {
      P.reload -= dt;
      if (P.reload <= 0) {
        const a = P.ammo[P.current], n = Math.min(magSize(P.current) - a.mag, a.res);
        a.mag += n;
        a.res -= n;
      }
    }
    if (input.pressed('reload')) startReload();
    if (input.pressed('swap')) {
      const list = ORDER.filter(unlockedWeapon);
      select(list[(list.indexOf(P.current) + 1) % list.length]);
    }
    ORDER.forEach((id, i) => { const on = input.key('Digit' + (i + 1)); if (on && !edge[id]) select(id); edge[id] = on; });
    const locking = performance.now() - lockAt < 350; /* the click that captures the mouse is not a shot */
    const click = input.takeClick() && !locking;
    const held = input.down('fire') || (input.mouseHeld && !locking);
    const trigger = held || click || input.pressed('fire');
    const def = WEAPONS[P.current];
    if (def.auto ? trigger : click || input.pressed('fire') || (held && !wasTrigger)) fire();
    wasTrigger = held;
    P.rpitch *= Math.exp(-dt * 7);
    P.kick = Math.max(0, P.kick - dt * 7);
    P.peek = P.crouch && (P.ads > 0.4 || P.combat > 0);

    /* healing once out of trouble */
    P.hurt += dt;
    if (P.hurt > 5 && P.health < 100) P.health = Math.min(100, P.health + dt * 7);

    /* interacting */
    const t = useTarget();
    let bar = 0;
    if (t) {
      const q = t.item;
      if (input.down('use')) {
        q.progress = (q.progress || 0) + dt;
        bar = q.progress / t.need;
        if (q.progress >= t.need) {
          q.progress = 0;
          if (!t.device) { q.free = true; game.audio.success(); game.hud.message(q.name + ' is free and will follow you.', 3); }
          else if (q.wires) wireMenu(q);
          else finishDevice(q);
        }
      } else q.progress = 0;
    }
    for (const q of [...S.hostages, ...S.devices]) if (!t || q !== t.item) q.progress = 0;
    barEl.style.display = bar > 0 ? 'block' : 'none';
    barEl.firstChild.style.width = Math.min(100, Math.round(bar * 100)) + '%';
    return t;
  }

  /* ---------------- camera and view model ---------------- */
  function place(dt) {
    const W = S.W, cam = game.camera;
    const want = P.peek ? 1.58 : P.crouch ? 1.08 : 1.66;
    P.eye = dt ? lerp(P.eye, want, 1 - Math.exp(-dt * 12)) : want;
    const d = dirOf(P.yaw, P.pitch + P.rpitch, tmpD);
    const scoped = P.current === 'sniper' && P.ads > 0.8;
    const first = P.camMode === 'first' || scoped;
    let x = P.x, y = P.y + P.eye, z = P.z;
    if (first) y += P.speed > 0.5 && P.ads < 0.5 ? Math.sin(P.bob * 1.9) * 0.025 : 0;
    else {
      const side = 0.55, back = lerp(2.9, 1.5, P.ads);
      const sx = -Math.cos(P.yaw), sz = Math.sin(P.yaw);
      const s = Math.max(0, Math.min(side, W.ray(x, y, z, sx, 0, sz, side + 0.2) - 0.2));
      x += sx * s;
      z += sz * s;
      y += 0.12;
      const bx = -d.x, by = -d.y, bz = -d.z;
      const t = Math.max(0.15, Math.min(back, W.ray(x, y, z, bx, by, bz, back + 0.25) - 0.22));
      x += bx * t; y += by * t; z += bz * t;
    }
    cam.position.set(x, y, z);
    cam.lookAt(x + d.x, y + d.y, z + d.z);
    const zoom = lerp(1, WEAPONS[P.current].zoom * (hasMod('optic') && P.current !== 'sniper' ? 1.2 : 1), P.ads);
    const fov = (2 * Math.atan(Math.tan(((game.portrait ? 76 : 62) * Math.PI) / 360) / zoom) * 180) / Math.PI;
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();

    fig.group.visible = !first;
    fig.group.position.set(P.x, P.y, P.z);
    fig.group.rotation.y = P.yaw;
    fig.hold(P.current);
    const air = P.y > W.floorAt(P.x, P.z, P.y) + 0.05;
    fig.animate(dt || 0.016, { mode: air ? 'jump' : P.crouch && !P.peek ? 'crouch' : P.speed > 4.5 ? 'run' : P.speed > 0.3 ? 'walk' : 'idle', speed: P.speed, aim: P.ads > 0.3 || P.combat > 0, pitch: P.pitch, reload: P.reload > 0 ? 1 - P.reload / WEAPONS[P.current].reload : 0, recoil: P.kick });

    /* the gun in the player's hands */
    view.visible = first && !scoped;
    for (const id of ORDER) viewModels[id].group.visible = id === P.current;
    const vm = viewModels[P.current], def = WEAPONS[P.current];
    const hipX = game.portrait ? 0.055 : 0.13;
    const swing = (1 - P.ads) * (P.speed > 0.4 ? 0.006 : 0.001);
    const rl = P.reload > 0 ? Math.sin(clamp(1 - P.reload / def.reload, 0, 1) * Math.PI) : 0;
    view.position.set(lerp(hipX, 0, P.ads) + Math.cos(P.bob) * swing, lerp(-0.125, -def.sight * 0.5, P.ads) + Math.abs(Math.sin(P.bob)) * swing - rl * 0.06 - (P.speed > 4.5 ? 0.04 : 0), lerp(-0.27, -0.31, P.ads) + P.kick * 0.035);
    view.rotation.set(P.kick * 0.12 - rl * 0.5, (1 - P.ads) * 0.05 + (P.speed > 4.5 ? 0.5 : 0), rl * 0.5);
    vm.mag.position.y = -rl * 0.22;
    return scoped;
  }
  function buildViewModel(id) {
    const group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.55 });
    const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    const paint = (g, c) => E3D.paint(g, c);
    const box = (w, h, d, x, y, z, c) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
    const tube = (r, len, x, y, z, c) => paint(new THREE.CylinderGeometry(r, r, len, 14).rotateX(Math.PI / 2).translate(x, y, z), c);
    const dark = 0x202329, steel = 0x666e79, tan = 0x6b5640;
    /* the gun points along -z; `sight` is the height of the line of sight */
    const body = [], magParts = [];
    if (id === 'pistol') {
      body.push(box(0.044, 0.05, 0.25, 0, 0.032, -0.05, steel), box(0.04, 0.03, 0.2, 0, -0.004, -0.04, dark), box(0.04, 0.13, 0.065, 0, -0.07, 0.04, dark), tube(0.022, 0.13, 0, 0.032, -0.24, dark));
      body.push(box(0.008, 0.022, 0.012, 0, 0.068, -0.16, dark), box(0.01, 0.022, 0.012, -0.016, 0.068, 0.065, dark), box(0.01, 0.022, 0.012, 0.016, 0.068, 0.065, dark));
      magParts.push(box(0.032, 0.05, 0.05, 0, -0.14, 0.045, steel));
    } else if (id === 'shotgun') {
      body.push(tube(0.024, 0.62, 0, 0.045, -0.36, steel), tube(0.022, 0.5, 0, -0.005, -0.3, dark), box(0.062, 0.062, 0.19, 0, 0.008, -0.36, tan), box(0.055, 0.1, 0.26, 0, 0.012, 0.05, dark), box(0.05, 0.09, 0.22, 0, -0.035, 0.24, tan));
      body.push(box(0.008, 0.02, 0.01, 0, 0.078, -0.65, 0xe8d070), box(0.012, 0.018, 0.02, -0.018, 0.072, 0.08, dark), box(0.012, 0.018, 0.02, 0.018, 0.072, 0.08, dark));
      magParts.push(tube(0.017, 0.07, 0, -0.06, -0.06, 0xb23b30));
    } else {
      const long = id === 'sniper';
      body.push(box(0.058, 0.085, 0.4, 0, 0.022, -0.06, long ? 0x3a4634 : dark), tube(0.017, long ? 0.62 : 0.34, 0, 0.038, long ? -0.56 : -0.42, steel), box(0.05, 0.055, 0.2, 0, 0.02, -0.33, long ? 0x3a4634 : tan), box(0.046, 0.1, 0.23, 0, -0.005, 0.24, dark), box(0.036, 0.1, 0.045, 0, -0.07, 0.08, dark));
      if (long) body.push(tube(0.032, 0.28, 0, 0.115, -0.05, dark), box(0.02, 0.04, 0.03, 0, 0.075, -0.05, dark));
      else { /* a small open red-dot sight */
        body.push(box(0.008, 0.06, 0.012, -0.027, 0.128, -0.06, dark), box(0.008, 0.06, 0.012, 0.027, 0.128, -0.06, dark), box(0.062, 0.008, 0.012, 0, 0.16, -0.06, dark), box(0.062, 0.035, 0.05, 0, 0.08, -0.05, dark), box(0.006, 0.05, 0.006, 0, 0.09, -0.48, dark));
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0035, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3322 }));
        dot.position.set(0, 0.13, -0.06);
        group.add(dot);
      }
      magParts.push(paint(new THREE.BoxGeometry(0.04, 0.17, 0.07).rotateX(0.25).translate(0, -0.1, -0.08), long ? steel : dark));
    }
    const hand = [
      paint(new THREE.SphereGeometry(0.038, 10, 8).scale(1, 1.15, 1.2).translate(0.005, -0.065, id === 'pistol' ? 0.045 : 0.09), 0x252a30),
      paint(new THREE.CylinderGeometry(0.038, 0.055, 0.34, 10).rotateX(1.25).translate(0.06, -0.14, 0.22), 0x34465a),
      paint(new THREE.SphereGeometry(0.036, 10, 8).scale(1.1, 0.9, 1.25).translate(-0.012, id === 'pistol' ? -0.085 : -0.035, id === 'pistol' ? 0.03 : -0.3), 0x252a30),
      paint(new THREE.CylinderGeometry(0.036, 0.052, 0.36, 10).rotateX(1.15).rotateY(-0.55).translate(-0.1, -0.13, id === 'pistol' ? 0.19 : -0.11), 0x34465a),
    ];
    const mag = new THREE.Mesh(E3D.mergeGeometries(magParts), mat);
    group.add(new THREE.Mesh(E3D.mergeGeometries(body), mat), mag, new THREE.Mesh(E3D.mergeGeometries(hand), skin));
    group.scale.setScalar(0.5);
    return { group, mag };
  }

  /* ---------------- HUD ---------------- */
  function hud(target, scoped) {
    const H = game.hud, def = WEAPONS[P.current], a = P.ammo[P.current];
    H.health(P.health, 100);
    H.stats(`${def.name}  ${P.reload > 0 ? 'reloading' : a.mag + ' / ' + a.res}`);
    H.objective(objectiveText());
    const left = S.def.fuse && S.devices.some((d) => !d.done);
    H.timer(left ? '⏱ ' + mmss(S.fuse) : mmss(S.time));
    const aware = S.enemies.reduce((m, e) => (e.state === 'down' ? m : Math.max(m, e.state === 'combat' ? 2 : e.aware)), 0);
    const W = S.W, cx = P.x + Math.sin(P.yaw) * 0.75, cz = P.z + Math.cos(P.yaw) * 0.75;
    const cover = P.crouch && W.boxes.some((b) => b.y0 < 0.4 && b.y1 >= 0.9 && b.tag !== 'rail' && cx > b.x0 - 0.2 && cx < b.x1 + 0.2 && cz > b.z0 - 0.2 && cz < b.z1 + 0.2);
    const seen = aware >= 2 ? '⚠ SPOTTED' : aware > 0.05 ? '👁 ' + '▮'.repeat(Math.ceil(aware * 5)) + '▯'.repeat(5 - Math.ceil(aware * 5)) : 'Unseen';
    H.info(`${cover ? 'In cover' : P.crouch ? 'Crouched' : 'Standing'} · ${seen}`);
    const key = game.touch ? 'Hold USE' : 'Hold E';
    H.prompt(target ? `${key}: ${target.label}` : S.exitT > 0 ? `Extracting… ${Math.ceil(2.5 - S.exitT)}` : null);
    H.crosshair(scoped ? 'scope' : P.ads > 0.6 && P.camMode === 'first' ? null : 'dot');
    const ids = ['fire', 'aim', 'crouch', 'reload', 'swap'];
    if (target) ids.splice(2, 0, 'use');
    ids.push('jump', 'run', 'cam');
    input.show(ids);
    const blips = [Object.assign({ edge: true, r: 8 }, nextGoal())];
    for (const e of S.enemies) if (e.state === 'combat' || (e.state !== 'down' && e.sees && e.aware > 0.5)) blips.push({ x: e.x, z: e.z, color: '#ff4d4d' });
    for (const h of S.hostages) if (h.free) blips.push({ x: h.x, z: h.z, color: '#5de4ff' });
    H.drawMinimap({ base: minimap, bounds: { x0: -S.def.half, z0: -S.def.half, size: S.def.half * 2 }, x: P.x, z: P.z, heading: P.yaw, range: 44, blips });
  }

  /* ---------------- the loop ---------------- */
  function update(dt) {
    /* a result panel dismissed with Esc leads back to the board */
    if (S.state === 'over') board();
    if (S.state !== 'play') return;
    S.time += dt;
    const target = updatePlayer(dt);
    if (S.state !== 'play') return;
    const scoped = place(dt);
    for (const e of S.enemies) { updateEnemy(e, dt); if (S.state !== 'play') return; }
    for (const h of S.hostages) updateHostage(h, dt);
    for (const d of S.devices) d.lamp.visible = d.done || Math.sin(S.time * (S.def.fuse ? 12 : 5)) > -0.2;
    if (S.def.fuse && S.devices.some((d) => !d.done)) {
      const before = S.fuse;
      S.fuse -= dt;
      if (Math.ceil(S.fuse) !== Math.ceil(before) && S.fuse < 20) game.audio.tone(900, 0.08, 'square', 0.1);
      if (S.fuse <= 0) { fail('The charge shorted out the generator before you reached it. The station had to be abandoned.'); return; }
    }
    checkExit(dt);
    if (S.state !== 'play') return;

    for (const t of tracers) if (t.life > 0 && (t.life -= dt) <= 0) t.line.visible = false;
    for (const q of puffs) if (q.life > 0) {
      q.life -= dt;
      q.s.scale.setScalar(q.size * (1.3 - q.life / q.max));
      q.s.material.opacity = Math.max(0, q.life / q.max);
      if (q.life <= 0) q.s.visible = false;
    }
    muzzleSprite.material.opacity = Math.max(0, muzzleSprite.material.opacity - dt * 20);
    flashLight.intensity = Math.max(0, flashLight.intensity - dt * 260);

    /* the nearest lamps give real light */
    lampT -= dt;
    if (lampT <= 0) {
      lampT = 0.5;
      const night = game.environment.night;
      const near = S.W.lamps.slice().sort((a, b) => Math.hypot(a[0] - P.x, a[2] - P.z) - Math.hypot(b[0] - P.x, b[2] - P.z));
      lights.forEach((l, i) => {
        const p = near[i];
        l.intensity = p ? (p[1] < 4 ? 7 : 10 + night * 12) : 0;
        if (p) l.position.set(p[0], p[1], p[2]);
      });
    }

    const env = game.environment;
    const roofed = S.W.boxes.some((b) => b.tag === 'roof' && P.x > b.x0 && P.x < b.x1 && P.z > b.z0 && P.z < b.z1);
    if (S.def.weather === 'rain') { env.rainAmount = roofed ? 0 : 1; game.audio.rain(roofed ? 0.35 : 0.8); }
    else game.audio.rain(0);
    env.time = S.def.time;
    env.apply();
    const fog = game.scene.fog;
    if (S.def.weather === 'snow') { fog.color.set(0xb7c4d4); fog.near = 6; fog.far = 85; }
    else if (S.def.weather === 'rain') { fog.near = 40; fog.far = 330; }
    if (snow.visible) {
      const a = snow.geometry.attributes.position, roofs = S.W.boxes.filter((b) => b.tag === 'roof');
      for (let i = 0; i < a.count; i++) {
        base[i * 3 + 1] -= dt * (1.2 + (i % 5) * 0.25);
        if (base[i * 3 + 1] < 0) base[i * 3 + 1] += 14;
        const x = P.x + ((((base[i * 3] - P.x + S.time * 1.4) % 40) + 60) % 40) - 20;
        const z = P.z + ((((base[i * 3 + 2] - P.z) % 40) + 60) % 40) - 20;
        let y = base[i * 3 + 1];
        if (roofs.some((b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && y < b.y1)) y = -5;
        a.setXYZ(i, x, y, z);
      }
      a.needsUpdate = true;
    }

    hitT = Math.max(0, hitT - dt);
    dirT = Math.max(0, dirT - dt * 1.4);
    hitEl.style.opacity = hitT > 0 ? '1' : '0';
    dirEl.style.opacity = dirT.toFixed(2);
    dirEl.style.transform = `rotate(${-dirA}rad)`;
    game.focus.set(P.x, 0, P.z);
    hud(target, scoped);
  }

  /* ---------------- set-up ---------------- */
  function init(g) {
    game = g;
    input = g.input;
    loadSave();
    for (let i = 0; i < 24; i++) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffe3a0, transparent: true, opacity: 0.7 }));
      line.frustumCulled = false;
      line.visible = false;
      g.scene.add(line);
      tracers.push({ line, life: 0 });
    }
    const glow = E3D.textures.glow('rgba(255,255,255,1)');
    const sprite = (additive) => new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
    for (let i = 0; i < 30; i++) { const s = sprite(false); s.visible = false; g.scene.add(s); puffs.push({ s, life: 0, max: 1, size: 1 }); }
    muzzleSprite = sprite(true);
    muzzleSprite.material.color.set(0xffc66a);
    muzzleSprite.material.opacity = 0;
    muzzleSprite.scale.setScalar(0.5);
    flashLight = new THREE.PointLight(0xffb45a, 0, 14, 1.6);
    g.scene.add(muzzleSprite, flashLight);
    for (let i = 0; i < 6; i++) { const l = new THREE.PointLight(0xffdcae, 0, 15, 1.4); g.scene.add(l); lights.push(l); }

    view = new THREE.Group();
    for (const id of ORDER) { viewModels[id] = buildViewModel(id); view.add(viewModels[id].group); }
    /* the view model hangs from a holder that follows the camera */
    const holder = new THREE.Group();
    holder.add(view);
    g.scene.add(holder);
    g.viewHolder = holder;
    g.camera.near = 0.05;
    g.camera.updateProjectionMatrix();

    const N = 1300;
    base = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) base.set([Math.random() * 40, Math.random() * 14, Math.random() * 40], i * 3);
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    snow = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.07, map: glow, transparent: true, depthWrite: false }));
    snow.frustumCulled = false;
    snow.visible = false;
    g.scene.add(snow);

    const div = (cls, inner) => { const d = document.createElement('div'); d.className = cls; if (inner) d.innerHTML = inner; g.ui.appendChild(d); return d; };
    hitEl = div('ns-hit', '✕');
    dirEl = div('ns-dir', '<i></i>');
    barEl = div('ns-bar', '<i></i>');
    g.renderer.domElement.addEventListener('mousedown', () => {
      const c = g.renderer.domElement;
      if (!g.touch && g.started && !g.paused && !g.hud.menuOpen && !document.pointerLockElement && c.requestPointerLock) {
        lockAt = performance.now();
        const p = c.requestPointerLock();
        if (p && p.catch) p.catch(() => {});
      }
    });
    /* Esc only releases the mouse, so pause when that happens */
    document.addEventListener('pointerlockchange', () => {
      if (!document.pointerLockElement && g.started && !g.paused && !g.hud.menuOpen && S.state === 'play') g.togglePause();
    });
    loadMission(2); /* the daylight village behind the title */
    S.state = 'idle';
  }

  const api = {
    P, S, WEAPONS, ORDER, MODS,
    load: loadMission, deploy, board, briefing, aimAt, noise, hurt, reposition, totalStars, unlockedWeapon,
    get saved() { return saved; },
    reloadSave() { loadSave(); },
    view: () => view,
  };

  E3D.create({
    id: 'night-shield',
    title: 'Night Shield',
    subtitle: 'Lead a rescue team against the Ashen Circle. Five sites, stun rounds, nobody left behind.',
    buttons: [
      { id: 'fire', label: 'FIRE' },
      { id: 'aim', label: 'AIM', keys: ['KeyF'] },
      { id: 'use', label: 'USE', keys: ['KeyE'] },
      { id: 'crouch', label: 'CROUCH', keys: ['KeyC'] },
      { id: 'reload', label: 'RELOAD', keys: ['KeyR'] },
      { id: 'swap', label: 'SWAP', keys: ['KeyQ'] },
      { id: 'jump', label: 'JUMP', keys: ['Space'] },
      { id: 'run', label: 'RUN', keys: ['ShiftLeft', 'ShiftRight'] },
      { id: 'cam', label: 'VIEW', keys: ['KeyV'] },
    ],
    environment: { time: 22.5, dayLength: 1e9, fogFar: 380, shadowRadius: 45 },
    help: {
      keys: [['W A S D', 'Move (Shift to run)'], ['Mouse', 'Look (click to capture)'], ['Left / right button', 'Fire / aim down sights'], ['R, Q, 1–4', 'Reload, change weapon'], ['C, Space', 'Crouch, jump'], ['E (hold)', 'Free hostages, disarm'], ['V', 'First / third person']],
      touch: [['Left stick', 'Move'], ['Drag', 'Look'], ['FIRE / AIM', 'Shoot, sights (mild aim help)'], ['CROUCH', 'Hide behind cover'], ['USE (hold)', 'Free hostages, disarm']],
    },
    init,
    hasSave: () => !!game.store.get('save', null),
    onStart() { loadSave(); loadMission(Math.max(0, NS.MISSIONS.findIndex((m) => !saved.stars[m.id]))); board(); },
    onReset() { game.store.remove('save'); saved = freshSave(); },
    update,
    frame() {
      const h = game.viewHolder;
      h.position.copy(game.camera.position);
      h.quaternion.copy(game.camera.quaternion);
      h.visible = game.started;
    },
    attract(t) {
      const a = t * 0.08;
      game.camera.position.set(Math.sin(a) * 34, 15, Math.cos(a) * 34);
      game.camera.lookAt(0, 1, -4);
      game.focus.set(0, 0, 0);
      fig.group.visible = true;
    },
    pauseItems: () => [
      { label: 'Mission board', action: board },
      { label: 'Restart mission', action: () => deploy(S.index) },
      { label: 'Loadout', action: () => loadout(() => {}) },
    ],
    selfTest: (g) => NS.selfTest(g, api),
  });
  window.GAME3D.debug.api = api;
})();
