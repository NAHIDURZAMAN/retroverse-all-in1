/* Midnight Circuit: the tracks. Closed splines with walls, and everything beside them. */
'use strict';

(function () {
  const THREE = window.THREE, E3D = window.E3D;
  const MC = (window.MC = window.MC || {});

  /* radii: distance of each control point from the middle, evenly spaced round the compass */
  MC.TRACKS = [
    { id: 'wharf', name: 'Lantern Wharf', kind: 'city', rain: false, laps: 2, half: 9.5, seed: 11, sx: 1.25, sz: 0.9, dir: 1,
      radii: [230, 235, 210, 160, 215, 240, 235, 205, 230, 225], prize: 5000, ai: { top: 47, acc: 13, turn: 1.5, skill: 0.88 },
      blurb: 'Dry docks, warm lamps, wide bends.' },
    { id: 'glass', name: 'Glasshouse Mile', kind: 'city', rain: true, laps: 2, half: 9, seed: 23, sx: 1.15, sz: 1.05, dir: -1,
      radii: [250, 240, 170, 210, 260, 200, 155, 220, 245, 180, 215, 250], prize: 7000, ai: { top: 51, acc: 14.5, turn: 1.57, skill: 0.89 },
      blurb: 'Downtown in the rain. Mind the grip.' },
    { id: 'salt', name: 'Saltwind Coast', kind: 'coast', rain: false, laps: 2, half: 10, seed: 37, sx: 1.5, sz: 0.85, dir: 1,
      radii: [260, 300, 250, 215, 260, 305, 280, 230, 205, 265, 295, 240], prize: 10000, ai: { top: 55, acc: 16, turn: 1.65, skill: 0.9 },
      blurb: 'Moonlit sea road, long and fast.' },
    { id: 'break', name: 'Breakwater Storm', kind: 'coast', rain: true, laps: 2, half: 9, seed: 53, sx: 1.3, sz: 1.0, dir: -1,
      radii: [270, 215, 255, 285, 190, 235, 275, 220, 180, 250, 280, 225, 190], prize: 13000, ai: { top: 58, acc: 17, turn: 1.72, skill: 0.91 },
      blurb: 'Storm on the sea wall. Tight and wet.' },
    { id: 'crown', name: 'Crown Heights Final', kind: 'city', rain: false, laps: 3, half: 9, seed: 71, sx: 1.2, sz: 1.1, dir: 1,
      radii: [280, 230, 180, 250, 290, 225, 190, 260, 240, 170, 235, 285, 210, 240], prize: 24000, ai: { top: 63, acc: 19.5, turn: 1.76, skill: 0.92 },
      blurb: 'Three laps for the midnight crown.' },
  ];

  /* the centre line: evenly spaced points with direction, right-hand normal and curvature */
  function centreLine(def) {
    const n = def.radii.length;
    const ctrl = def.radii.map((r, i) => { const a = (def.dir * i * Math.PI * 2) / n; return new THREE.Vector3(Math.cos(a) * r * def.sx, 0, Math.sin(a) * r * def.sz); });
    const curve = new THREE.CatmullRomCurve3(ctrl, true, 'centripetal');
    curve.arcLengthDivisions = 2000;
    const length = curve.getLength(), N = Math.round(length / 3);
    const pts = curve.getSpacedPoints(N).slice(0, N);
    const samples = pts.map((p, i) => {
      const a = pts[(i + N - 1) % N], b = pts[(i + 1) % N];
      const l = Math.hypot(b.x - a.x, b.z - a.z), tx = (b.x - a.x) / l, tz = (b.z - a.z) / l;
      return { x: p.x, z: p.z, tx, tz, nx: -tz, nz: tx, h: Math.atan2(tx, tz), k: 0 };
    });
    const ds = length / N;
    const raw = samples.map((s, i) => E3D.angleDiff(samples[(i + 1) % N].h, s.h) / ds);
    for (let i = 0; i < N; i++) { let v = 0; for (let j = -3; j <= 3; j++) v += raw[(i + j + N) % N]; samples[i].k = v / 7; }
    return { samples, N, ds, length, half: def.half };
  }

  let M = null;
  function materials(env) {
    if (M) return M;
    const std = (o) => new THREE.MeshStandardMaterial(o);
    const add = (color, opacity, map) => new THREE.MeshBasicMaterial({ color, map, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
    const road = std({ map: E3D.textures.asphalt(4), roughness: 0.78, metalness: 0.08, envMapIntensity: 1.3 });
    env.wetMaterial(road);
    const walk = std({ map: E3D.textures.pavement('#73767c'), roughness: 0.9 });
    env.wetMaterial(walk);
    const glowTex = E3D.textures.glow('rgba(255,255,255,1)');
    const kerbTex = E3D.canvasTex(64, 64, (g) => { g.fillStyle = '#b3202c'; g.fillRect(0, 0, 32, 64); g.fillStyle = '#e8e8e8'; g.fillRect(32, 0, 32, 64); });
    const wallTex = E3D.canvasTex(256, 64, (g, w, h) => {
      g.fillStyle = '#80848d'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.15})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
      g.fillStyle = '#22252c'; g.fillRect(0, h * 0.62, w, h * 0.38);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, 3, h);
    });
    const checker = E3D.canvasTex(128, 32, (g) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#15161a' : '#ededed'; g.fillRect(i * 16, j * 16, 16, 16); } });
    const facade = ['glass', 'dark', 'teal', 'office', 'brick', 'stucco', 'bronze', 'pastel'].map((s, i) => {
      const t = E3D.textures.facade(s, 100 + i * 7);
      return std({ map: t.map, emissiveMap: t.glow, emissive: 0xffffff, emissiveIntensity: 1.25, roughness: t.rough, metalness: t.metal });
    });
    const water = E3D.textures.waterNormal();
    water.repeat.set(90, 90);
    M = {
      road, walk, facade,
      kerb: std({ map: kerbTex, roughness: 0.7 }),
      wall: std({ map: wallTex, roughness: 0.75 }),
      rail: std({ color: 0xaeb6c4, roughness: 0.3, metalness: 0.85 }),
      strip: new THREE.MeshBasicMaterial({ color: 0x35e0ff }),
      strip2: new THREE.MeshBasicMaterial({ color: 0xff3fb4 }),
      checker: std({ map: checker, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }),
      roofs: std({ color: 0x15171d, roughness: 0.9 }),
      ground: std({ map: E3D.textures.pavement('#33363d'), roughness: 0.95 }),
      grass: std({ map: E3D.textures.ground('#1f2e1c', ['#182515', '#2a3a20', '#33422a'], 9), roughness: 1 }),
      rock: std({ color: 0x3a3a40, roughness: 1, flatShading: true }),
      sea: std({ color: 0x06182c, roughness: 0.08, metalness: 0.7, normalMap: water, normalScale: new THREE.Vector2(0.7, 0.7), envMapIntensity: 1.8 }),
      pole: std({ color: 0x2a2d34, roughness: 0.5, metalness: 0.7 }),
      trunk: std({ color: 0x4a3626, roughness: 1 }),
      leaf: std({ color: 0x1d4a2a, roughness: 0.9, side: THREE.DoubleSide }),
      bulbWarm: new THREE.MeshBasicMaterial({ color: 0xffdfae }),
      bulbCool: new THREE.MeshBasicMaterial({ color: 0xcfe6ff }),
      poolWarm: add(0xffb867, 0.34, glowTex),
      poolCool: add(0x86bfff, 0.34, glowTex),
      streakWarm: add(0xffb45a, 0.5, glowTex),
      streakPink: add(0xff48b8, 0.5, glowTex),
      streakCyan: add(0x3fd8ff, 0.5, glowTex),
      halo: new THREE.SpriteMaterial({ map: glowTex, color: 0xffc47a, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }),
      water,
    };
    return M;
  }

  const SIGNS = [['NOVA NOODLES', '#ff48b8'], ['ORBITAL TYRES', '#ffd24a'], ['LUMEN HOTEL', '#3fd8ff'], ['PIPPIN’S DINER', '#ff7a4a'], ['KITE & CO', '#7cff9b'], ['MIDNIGHT CIRCUIT', '#c08bff'], ['QUASAR FUEL', '#ffe066'], ['MARLIN PIER', '#5de4ff']];
  let signMats = null;

  /* Build one track into a new group. */
  MC.buildTrack = function (def, env) {
    const m = materials(env), T = centreLine(def), { samples, N, ds, half } = T;
    const group = new THREE.Group(), r = E3D.rng(def.seed), coast = def.kind === 'coast';
    const B = new E3D.Batch(220);
    const P = (i, off, y) => { const s = samples[((i % N) + N) % N]; return [s.x + s.nx * off, y, s.z + s.nz * off]; };
    /* flat band between offsets a < b */
    const band = (mat, a, b, y, uTile, vTile, from, to) => {
      for (let i = from || 0; i < (to === undefined ? N : to); i++) {
        const v0 = (i * ds) / vTile, v1 = ((i + 1) * ds) / vTile;
        B.quad(mat, [P(i, a, y), P(i, b, y), P(i + 1, b, y), P(i + 1, a, y)], [0, 1, 0], [[0, v0], [uTile, v0], [uTile, v1], [0, v1]]);
      }
    };
    /* upright band at offset `off`, facing the road */
    const wall = (mat, off, y0, y1, tile) => {
      for (let i = 0; i < N; i++) {
        const s = samples[i % N], side = off > 0 ? -1 : 1, u0 = (i * ds) / tile, u1 = ((i + 1) * ds) / tile;
        const a = off > 0 ? i + 1 : i, b = off > 0 ? i : i + 1, ua = off > 0 ? u1 : u0, ub = off > 0 ? u0 : u1;
        B.quad(mat, [P(a, off, y0), P(b, off, y0), P(b, off, y1), P(a, off, y1)], [s.nx * side, 0, s.nz * side], [[ua, 0], [ub, 0], [ub, 1], [ua, 1]]);
      }
    };
    band(m.road, -half, half, 0.02, 1, 14);
    for (const s of [-1, 1]) {
      const e = half * s;
      band(m.walk, Math.min(e, e + s * 3.5), Math.max(e, e + s * 3.5), 0.01, 1, 3.5);
      wall(m.wall, s * (half + 0.15), 0, 0.95, 6);
      wall(m.wall, s * (half + 0.55), -2.6, 0.95, 6);
      band(m.rail, Math.min(e + s * 0.15, e + s * 0.55), Math.max(e + s * 0.15, e + s * 0.55), 0.95, 1, 6);
      wall(s > 0 ? m.strip : m.strip2, s * (half + 0.13), 0.66, 0.73, 6);
    }
    /* kerbs on the inside of bends */
    for (let i = 0; i < N; i++) {
      const k = samples[i].k;
      if (Math.abs(k) < 0.008) continue;
      const a = k > 0 ? -half : half - 1.1;
      band(m.kerb, a, a + 1.1, 0.045, 1, 3, i, i + 1);
    }
    /* start line and gantry */
    const s0 = samples[0];
    band(m.checker, -half, half, 0.05, 2, 3, 0, 1);
    for (const s of [-1, 1]) {
      const p = P(0, s * (half + 1.3), 0);
      B.box(m.pole, p[0], 0, p[2], 0.6, 7.5, 0.6);
    }
    const gantry = new THREE.Mesh(new THREE.BoxGeometry(half * 2 + 3.2, 1.6, 0.4), m.pole);
    gantry.position.set(s0.x, 7.4, s0.z);
    gantry.rotation.y = s0.h;
    group.add(gantry);
    if (!signMats) signMats = SIGNS.map(([t, c]) => new THREE.MeshBasicMaterial({ map: E3D.textures.sign(t, '#0b0d18', c) }));
    const board = (mat, x, y, z, ry, w, h) => {
      const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      o.position.set(x, y, z);
      o.rotation.y = ry;
      group.add(o);
    };
    board(signMats[5], s0.x - s0.tx * 0.23, 7.4, s0.z - s0.tz * 0.23, s0.h + Math.PI, 12, 1.4);

    /* is a circle of radius `rad` clear of every part of the road? */
    const clear = (x, z, rad) => {
      const min = (half + 4.5 + rad) ** 2;
      for (let i = 0; i < N; i += 2) { const s = samples[i]; if ((s.x - x) ** 2 + (s.z - z) ** 2 < min) return false; }
      return true;
    };
    const lamps = [], pools = [[], []], streaks = [[], [], []];
    /* street lamps with pools of light; long reflections on wet roads */
    for (let i = 0, j = 0; i < N; i += 11, j++) {
      const side = j % 2 ? 1 : -1, s = samples[i];
      const base = P(i, side * (half + 2), 0), head = P(i, side * (half - 0.4), 7.2), pool = P(i, side * (half * 0.45), 0.08);
      B.box(m.pole, base[0], 0, base[2], 0.24, 7.3, 0.24);
      const arm = new THREE.BoxGeometry(2.6, 0.14, 0.14).rotateY(s.h).translate((base[0] + head[0]) / 2, 7.28, (base[2] + head[2]) / 2);
      B.add(m.pole, arm, base[0], base[2]);
      B.add(coast ? m.bulbCool : m.bulbWarm, new THREE.BoxGeometry(0.75, 0.18, 0.4).rotateY(s.h).translate(head[0], 7.18, head[2]), head[0], head[2]);
      lamps.push(head);
      pools[coast ? 1 : 0].push({ x: pool[0], y: pool[1], z: pool[2], ry: s.h });
      if (def.rain) streaks[j % 3].push({ x: pool[0], y: 0.09, z: pool[2], ry: s.h });
    }
    const flat = (w, d) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
    E3D.instances(group, flat(15, 22), m.poolWarm, pools[0], { noCast: true });
    if (pools[1].length) E3D.instances(group, flat(15, 22), m.poolCool, pools[1], { noCast: true });
    if (def.rain) [m.streakWarm, m.streakPink, m.streakCyan].forEach((mat, k) => { if (streaks[k].length) E3D.instances(group, flat(1.6, 17), mat, streaks[k], { noCast: true }); });
    for (const h of lamps) { const sp = new THREE.Sprite(m.halo); sp.position.set(h[0], 7.1, h[2]); sp.scale.setScalar(3.2); group.add(sp); }

    /* advertising boards */
    for (let i = 20, j = 0; i < N; i += 47, j++) {
      const side = j % 2 ? -1 : 1, s = samples[i], p = P(i, side * (half + 3), 0);
      const face = Math.atan2(-s.nx * side - s.tx * 0.8, -s.nz * side - s.tz * 0.8);
      board(signMats[j % signMats.length], p[0], 3.4, p[2], face, 7, 1.4);
      B.box(m.pole, p[0], 0, p[2], 0.2, 2.7, 0.2);
    }

    const tower = (x, z, w, h, d, mat) => {
      B.box(mat, x, 0, z, w, h, d, { tile: [12, 12.8], top: m.roofs });
      if (h > 30 && r() < 0.6) B.box(mat, x, h, z, w * 0.65, h * 0.18, d * 0.65, { tile: [12, 12.8], top: m.roofs });
      if (h > 45) B.box(m.pole, x, h * 1.18, z, 0.3, 9, 0.3);
      if (h > 25 && r() < 0.35) B.box(r() < 0.5 ? m.strip : m.strip2, x, h - 0.5, z, w + 0.3, 0.25, d + 0.3);
    };
    let sea = null;
    if (!coast) {
      B.ground(m.ground, -640, -560, 640, 560, -0.05, 12);
      for (let i = 0; i < N; i += 6) {
        for (const side of [-1, 1]) {
          for (let row = 0; row < 2; row++) {
            const w = 11 + r() * 10, d = 11 + r() * 10;
            const p = P(i + Math.floor(r() * 4), side * (half + 14 + row * 26 + r() * 6), 0);
            const rad = Math.hypot(w, d) / 2;
            if (!clear(p[0], p[2], rad) || (row && r() < 0.4)) continue;
            tower(p[0], p[2], w, 10 + r() * (row ? 62 : 30), d, m.facade[Math.floor(r() * m.facade.length)]);
          }
        }
      }
    } else {
      /* land on the inner side of the road, open sea outside */
      const shape = new THREE.Shape();
      const inner = def.dir > 0 ? half + 3 : -(half + 3);
      for (let i = 0; i < N; i += 3) { const p = P(i, inner, 0); if (i) shape.lineTo(p[0], -p[2]); else shape.moveTo(p[0], -p[2]); }
      const land = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), m.grass);
      const uv = land.geometry.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 14, uv.getY(i) / 14);
      land.position.y = -0.06;
      land.receiveShadow = true;
      group.add(land);
      sea = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), m.sea);
      sea.position.y = -2.4;
      group.add(sea);
      const palms = [], rocks = [];
      for (let i = 0; i < N; i += 5) {
        const inward = Math.sign(inner);
        const p = P(i, inward * (half + 5.5 + r() * 4), 0);
        if (r() < 0.65 && clear(p[0], p[2], 0)) palms.push({ x: p[0], z: p[2], ry: r() * 7, s: 0.8 + r() * 0.5 });
        const q = P(i + 2, -inward * (half + 2 + r() * 5), 0);
        rocks.push({ x: q[0], y: -2.1, z: q[2], ry: r() * 7, s: 0.6 + r() * 1.4 });
        if (r() < 0.4) {
          const w = 9 + r() * 8, h = 6 + r() * 12, v = P(i, inward * (half + 20 + r() * 38), 0);
          if (clear(v[0], v[2], w * 0.72)) tower(v[0], v[2], w, h, w, m.facade[r() < 0.5 ? 5 : 7]);
        }
        if (r() < 0.16) {
          const d = 70 + r() * 60, v = P(i, inward * d, 0);
          if (clear(v[0], v[2], 22)) B.add(m.rock, new THREE.ConeGeometry(18 + r() * 24, 16 + r() * 34, 7).translate(v[0], 7, v[2]), v[0], v[2]);
        }
      }
      const trunk = new THREE.CylinderGeometry(0.16, 0.3, 6, 7).translate(0, 3, 0);
      const fronds = [];
      for (let i = 0; i < 7; i++) fronds.push(new THREE.ConeGeometry(0.55, 3.4, 4).scale(1, 1, 0.12).rotateZ(-Math.PI / 2 - 0.35).translate(1.5, 5.8, 0).rotateY((i * Math.PI * 2) / 7));
      E3D.instances(group, trunk, m.trunk, palms, { noCast: true });
      E3D.instances(group, E3D.mergeGeometries(fronds), m.leaf, palms, { noCast: true });
      E3D.instances(group, new THREE.DodecahedronGeometry(1.5), m.rock, rocks, { noCast: true });
      /* lighthouse and a moored yacht with lights */
      const far = P(Math.floor(N * 0.3), -Math.sign(inner) * 60, 0);
      B.add(m.rail, new THREE.CylinderGeometry(2.2, 3.6, 28, 12).translate(far[0], 11, far[2]), far[0], far[2]);
      B.add(m.bulbWarm, new THREE.CylinderGeometry(2, 2, 3, 12).translate(far[0], 26.5, far[2]), far[0], far[2]);
      B.add(m.rock, new THREE.CylinderGeometry(7, 10, 4, 8).translate(far[0], -2, far[2]), far[0], far[2]);
      const beacon = new THREE.Sprite(m.halo);
      beacon.position.set(far[0], 26.5, far[2]);
      beacon.scale.setScalar(26);
      group.add(beacon);
      for (const f of [0.08, 0.55, 0.8]) {
        const y = P(Math.floor(N * f), -Math.sign(inner) * (38 + r() * 30), 0);
        B.box(m.rail, y[0], -2.4, y[2], 5, 2, 14);
        B.box(m.facade[0], y[0], -0.4, y[2], 3.6, 2, 7);
      }
    }
    /* distant skyline */
    for (let i = 0; i < (coast ? 34 : 90); i++) {
      const a = coast ? 4 + r() * 1.5 : r() * Math.PI * 2, d = 520 + r() * 130;
      const x = Math.cos(a) * d, z = Math.sin(a) * d * 0.9;
      if (clear(x, z, 30)) tower(x, z, 18 + r() * 24, 30 + r() * 110, 18 + r() * 24, m.facade[Math.floor(r() * 4)]);
    }
    B.build(group, { noCast: true });

    /* minimap picture */
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const s of samples) { x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x); z0 = Math.min(z0, s.z); z1 = Math.max(z1, s.z); }
    const size = Math.max(x1 - x0, z1 - z0) + 60, bx = (x0 + x1 - size) / 2, bz = (z0 + z1 - size) / 2;
    const base = document.createElement('canvas');
    base.width = base.height = 512;
    const g = base.getContext('2d');
    g.fillStyle = coast ? '#0d2238' : '#121620';
    g.fillRect(0, 0, 512, 512);
    const k = 512 / size;
    g.beginPath();
    samples.forEach((s, i) => g[i ? 'lineTo' : 'moveTo']((s.x - bx) * k, (s.z - bz) * k));
    g.closePath();
    g.lineJoin = 'round';
    g.strokeStyle = '#8fa2c4';
    g.lineWidth = half * 2.6 * k;
    g.stroke();
    g.strokeStyle = '#2c3446';
    g.lineWidth = half * 1.8 * k;
    g.stroke();
    g.fillStyle = '#fff';
    g.fillRect((s0.x - bx) * k - 5, (s0.z - bz) * k - 5, 10, 10);

    return Object.assign(T, {
      def, group, map: { base, bounds: { x0: bx, z0: bz, size } }, water: sea ? m.water : null,
      dispose() {
        group.traverse((o) => { if (o.geometry && !o.isSprite) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); });
      },
    });
  };
})();
