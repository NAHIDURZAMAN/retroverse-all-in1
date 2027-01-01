/* Dust Frontier: terrain, river, town, ranch, camp and vegetation */
'use strict';

(function () {
  const THREE = window.THREE, E3D = window.E3D;
  const DF = (window.DF = window.DF || {});
  const { clamp, lerp, smooth, rng, paint, mergeGeometries } = E3D;

  const SIZE = 960, HALF = SIZE / 2, LIMIT = 425;
  const BRIDGE = { z: 0, x0: 38, x1: 82, half: 4, y: 0.25 };
  const DAM_Z = -300;
  const riverX = (z) => 60 + 40 * Math.sin(z / 130);

  /* [x, z, radius, height] */
  const MESAS = [[290, -270, 38, 42], [325, 90, 55, 55], [-325, -30, 40, 36], [150, 270, 34, 30], [-60, -330, 30, 28], [210, -30, 18, 22]];
  /* level ground for settlements: [x, z, radius] */
  const FLATS = [[-50, 0, 82], [-225, 135, 50], [-95, 125, 22], [245, -170, 32], [-232, -215, 20]];
  const ROADS = [
    [[-380, 0], [-130, 0], [40, 0], [82, 0], [150, -40], [200, -130], [245, -165]],
    [[-130, 0], [-175, 60], [-215, 118]],
    [[-95, 10], [-95, 115]],
    [[-100, -10], [-150, -110], [-215, -205]],
    [[10, -10], [15, -130], [0, -240], [20, -300]],
    [[82, 0], [140, 90], [140, 200], [165, 245]],
  ];

  const PLACES = {
    camp: { name: 'Your camp', x: -95, z: 122 },
    ranch: { name: 'Juniper Ranch', x: -214, z: 128 },
    store: { name: "Pettibone's General Store", x: -62, z: -9 },
    gunsmith: { name: 'Gunsmith', x: -38, z: -9 },
    sheriff: { name: "Sheriff's office", x: -38, z: 9 },
    saloon: { name: 'The Brass Lantern saloon', x: -66, z: 9 },
    stable: { name: 'Livery stable', x: -12, z: 9 },
    hunting: { name: 'Pinewood hunting grounds', x: -232, z: -215 },
    redtooth: { name: 'Red Tooth camp', x: 245, z: -170 },
    dam: { name: 'Pryce dam', x: 22, z: -292 },
  };

  /* value noise */
  const R = rng(77), lattice = new Float32Array(64 * 64);
  for (let i = 0; i < lattice.length; i++) lattice[i] = R();
  function noise(x, z) {
    const xi = Math.floor(x), zi = Math.floor(z), fx = smooth(0, 1, x - xi), fz = smooth(0, 1, z - zi);
    const at = (i, j) => lattice[((i & 63) + 64 * (j & 63))];
    return lerp(lerp(at(xi, zi), at(xi + 1, zi), fx), lerp(at(xi, zi + 1), at(xi + 1, zi + 1), fx), fz);
  }

  function rawHeight(x, z) {
    let h = (noise(x / 90, z / 90) - 0.5) * 14 + (noise(x / 28 + 9, z / 28) - 0.5) * 2.4;
    const edge = Math.max(Math.abs(x), Math.abs(z));
    h += smooth(350, 470, edge) * (28 + noise(x / 60, z / 60 + 5) * 55);
    for (const f of FLATS) h *= smooth(f[2], f[2] + 45, Math.hypot(x - f[0], z - f[1]));
    const dr = Math.abs(x - riverX(z));
    h *= smooth(16, 55, dr);
    h = lerp(h, -2.3, smooth(21, 8, dr));
    for (const m of MESAS) {
      const d = Math.hypot(x - m[0], z - m[1]) + (noise(x / 9, z / 9) - 0.5) * 8;
      h += m[3] * (smooth(m[2] + 6, m[2], d) * 0.88 + smooth(m[2] + 24, m[2] + 4, d) * 0.12);
    }
    return h;
  }

  /* the height field is sampled once; the mesh and the walking surface agree */
  const STEP = 4, N = SIZE / STEP + 1;
  const heights = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) heights[j * N + i] = rawHeight(-HALF + i * STEP, -HALF + j * STEP);
  function terrain(x, z) {
    const u = clamp((x + HALF) / STEP, 0, N - 1.001), v = clamp((z + HALF) / STEP, 0, N - 1.001);
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * N + i;
    return lerp(lerp(heights[k], heights[k + 1], a), lerp(heights[k + N], heights[k + N + 1], a), b);
  }
  const onBridge = (x, z) => x > BRIDGE.x0 && x < BRIDGE.x1 && Math.abs(z - BRIDGE.z) < BRIDGE.half;
  const ground = (x, z) => (onBridge(x, z) ? Math.max(BRIDGE.y, terrain(x, z)) : terrain(x, z));

  function distSeg(px, pz, ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az, t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    return Math.hypot(px - ax - dx * t, pz - az - dz * t);
  }
  function roadDist(x, z) {
    let best = 1e9;
    for (const r of ROADS) for (let i = 1; i < r.length; i++) best = Math.min(best, distSeg(x, z, r[i - 1][0], r[i - 1][1], r[i][0], r[i][1]));
    return best;
  }

  const col3 = new THREE.Color(), tmp = new THREE.Color();
  function groundColour(x, z, h, slope) {
    const n = noise(x / 40 + 3, z / 40 + 7), n2 = noise(x / 7, z / 7);
    col3.setHex(0xb9975f).lerp(tmp.setHex(0x8a8a46), smooth(0.38, 0.68, n));
    if (x < -130 && z < -110) col3.lerp(tmp.setHex(0x55683a), smooth(0, 60, Math.min(-130 - x, -110 - z)));
    const dr = Math.abs(x - riverX(z));
    col3.lerp(tmp.setHex(0x5f7a3c), smooth(38, 22, dr));
    col3.lerp(tmp.setHex(0x8d7b5c), smooth(19, 12, dr));
    const road = roadDist(x, z);
    if (road < 6) col3.lerp(tmp.setHex(0x9c7650), smooth(5.5, 2.5, road));
    if (Math.hypot((x + 50) / 1.4, z) < 55) col3.lerp(tmp.setHex(0xa8825a), 0.7);
    if (slope > 0.55 || h > 16) {
      const band = Math.floor((h + n2 * 3) / 4) % 3;
      col3.lerp(tmp.setHex(band === 0 ? 0xa8512f : band === 1 ? 0xc0703f : 0x8c4430), Math.max(smooth(0.5, 1.1, slope), smooth(14, 22, h)));
    }
    return col3.multiplyScalar(0.9 + n2 * 0.2);
  }

  function buildTerrain(scene) {
    const g = new THREE.PlaneGeometry(SIZE, SIZE, N - 1, N - 1).rotateX(-Math.PI / 2);
    const p = g.attributes.position, colors = new Float32Array(p.count * 3), uv = g.attributes.uv;
    for (let k = 0; k < p.count; k++) p.setY(k, heights[k]);
    g.computeVertexNormals();
    const nor = g.attributes.normal;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), z = p.getZ(k), ny = nor.getY(k);
      const c = groundColour(x, z, heights[k], Math.sqrt(1 - ny * ny) / ny);
      colors.set([c.r, c.g, c.b], k * 3);
      uv.setXY(k, x / 7, z / 7);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const detail = E3D.textures.ground('#e8e2d6', ['#c9c0ae', '#ffffff', '#b3a994', '#efe9dc'], 91);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: detail, roughness: 0.96, metalness: 0 });
    const mesh = new THREE.Mesh(g, mat);
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  function ribbon(z0, z1, mat) {
    const pos = [], uv = [], idx = [], n = Math.ceil((z1 - z0) / 8);
    for (let i = 0; i <= n; i++) {
      const z = z0 + ((z1 - z0) * i) / n, x = riverX(z);
      pos.push(x - 24, 0, z, x + 24, 0, z);
      uv.push(0, z / 14, 3.4, z / 14);
      if (i < n) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return new THREE.Mesh(g, mat);
  }

  function planks(base, seed, vertical) {
    const r = rng(seed);
    return E3D.canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 16; i++) {
        g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,230,200'},${r() * 0.18})`;
        if (vertical) g.fillRect(i * 16, 0, 15, h); else g.fillRect(0, i * 16, w, 15);
        g.fillStyle = 'rgba(0,0,0,.45)';
        if (vertical) g.fillRect(i * 16 + 15, 0, 1.5, h); else g.fillRect(0, i * 16 + 15, w, 1.5);
        for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(40,20,5,.28)'; const a = r() * 256, b = i * 16 + r() * 13; if (vertical) g.fillRect(b, a, 1, 8 + r() * 30); else g.fillRect(a, b, 8 + r() * 30, 1); }
      }
    });
  }

  function build(game) {
    const scene = game.scene, col = new E3D.Colliders(20), batch = new E3D.Batch(120), env = game.environment;
    buildTerrain(scene);

    const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.9, metalness: 0 }, o));
    const wood = ['#9a6b43', '#7d5636', '#b08a62', '#8f4f3c', '#6f7d6a', '#c2a57b'].map((c, i) => std({ map: planks(c, 100 + i, i % 2 === 0) }));
    const roofMat = std({ map: planks('#4d3b30', 140, false) });
    const dark = std({ color: 0x3a2a1e });
    const trim = std({ color: 0xd9c9a4 });
    const stone = std({ map: E3D.textures.pavement('#8d857a') });
    const glass = env.nightMaterial(std({ color: 0x1c2630, roughness: 0.1, metalness: 0.7, emissive: 0xffb860 }), 1.5, 0);
    const lantern = env.nightMaterial(std({ color: 0xffe0a0, emissive: 0xffa030 }), 3, 0.15);
    env.wetMaterial(roofMat);

    /* a box standing on the ground that also blocks */
    const solid = (mat, x, z, w, h, d, y, tag) => {
      const base = y === undefined ? terrain(x, z) : y;
      batch.box(mat, x, base, z, w, h, d, { tile: [3, 3] });
      col.box(x - w / 2, z - d / 2, x + w / 2, z + d / 2, base + h, tag);
    };
    const deco = (mat, x, y, z, w, h, d) => batch.box(mat, x, y, z, w, h, d, { tile: [3, 3] });

    /* western building with a false front; dir = +1 faces +z, -1 faces -z */
    function building(x, z, w, d, h, dir, mat, name) {
      const y = terrain(x, z), front = z + (dir * d) / 2;
      solid(mat, x, z, w, h, d, y);
      deco(roofMat, x, y + h, z - dir * 0.2, w + 0.5, 0.25, d + 0.2);
      deco(mat, x, y + h, front - dir * 0.15, w, 1.5, 0.3);
      deco(trim, x, y + h + 1.5, front - dir * 0.15, w + 0.3, 0.18, 0.5);
      deco(dark, x, y, front + dir * 0.03, 1.4, 2.3, 0.12);
      deco(trim, x, y + 2.3, front + dir * 0.05, 1.7, 0.14, 0.14);
      for (let floor = 0; floor < (h > 5 ? 2 : 1); floor++) {
        for (const s of [-1, 1]) {
          const wx = x + s * (w / 2 - 1.5), wy = y + 1 + floor * 3.1;
          deco(trim, wx, wy - 0.12, front + dir * 0.03, 1.5, 1.5, 0.1);
          deco(glass, wx, wy, front + dir * 0.08, 1.24, 1.26, 0.06);
          deco(trim, wx, wy, front + dir * 0.12, 0.07, 1.26, 0.04);
        }
      }
      /* porch */
      deco(wood[1], x, y, front + dir * 1.1, w, 0.12, 2.2);
      deco(roofMat, x, y + 2.75, front + dir * 1.15, w + 0.2, 0.14, 2.4);
      for (const s of [-1, -0.34, 0.34, 1]) {
        const px = x + s * (w / 2 - 0.15), pz = front + dir * 2.15;
        deco(wood[1], px, y, pz, 0.18, 2.75, 0.18);
        col.circle(px, pz, 0.14, y + 2.75, 'rail');
      }
      deco(lantern, x + 1.1, y + 2.2, front + dir * 0.2, 0.18, 0.28, 0.18);
      if (name) {
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(w - 0.6, 6.5), 1.15), std({ map: E3D.textures.sign(name, '#3a2417', '#f2dfae') }));
        sign.position.set(x, y + h + 0.75, front + dir * 0.03);
        sign.rotation.y = dir > 0 ? 0 : Math.PI;
        scene.add(sign);
      }
    }
    /* main street: north row faces +z, south row faces -z */
    building(-86, -18, 11, 9, 4.2, 1, wood[2], 'HOTEL MERIDA');
    building(-62, -17, 11, 10, 4, 1, wood[0], "PETTIBONE'S STORE");
    building(-38, -16.5, 9, 9, 3.8, 1, wood[4], 'GUNSMITH');
    building(-14, -17, 10, 9, 6, 1, wood[5], 'VALLEY BANK');
    building(-66, 18, 14, 11, 6.4, -1, wood[3], 'THE BRASS LANTERN');
    building(-38, 17, 10, 9, 3.8, -1, wood[1], 'SHERIFF');
    building(-12, 18, 12, 11, 4.4, -1, wood[0], 'LIVERY STABLE');
    building(-90, 17, 9, 9, 3.6, -1, wood[5], 'BARBER & BATHS');
    for (const [x, z, k] of [[-112, -24, 2], [-108, 26, 4], [12, -26, 0], [-75, -40, 3], [-40, -42, 5], [-60, 44, 2]]) building(x, z, 8, 7, 3.4, z < 0 ? 1 : -1, wood[k]);

    /* chapel */
    solid(trim, 10, 30, 8, 5, 12);
    deco(roofMat, 10, 5, 30, 8.6, 0.4, 12.6);
    deco(trim, 10, 5.4, 25.5, 2.4, 4, 2.4);
    deco(roofMat, 10, 9.4, 25.5, 3, 0.4, 3);
    deco(dark, 10, 9.8, 25.5, 0.16, 1.6, 0.16);
    deco(dark, 10, 10.7, 25.5, 0.8, 0.16, 0.16);

    /* water tower */
    for (const sx of [-1.6, 1.6]) for (const sz of [-1.6, 1.6]) solid(dark, -100 + sx, -44 + sz, 0.35, 7, 0.35);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 3.6, 16), wood[1]);
    tank.position.set(-100, terrain(-100, -44) + 8.8, -44);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(3.3, 1.5, 16), roofMat);
    cap.position.set(-100, terrain(-100, -44) + 11.3, -44);
    tank.castShadow = cap.castShadow = true;
    scene.add(tank, cap);

    /* hitching rails, troughs, barrels and crates along the street */
    for (const x of [-74, -50, -26, -2]) {
      for (const z of [-9.4, 9.4]) {
        deco(dark, x, terrain(x, z) + 0.9, z, 3, 0.12, 0.12);
        for (const s of [-1.4, 1.4]) deco(dark, x + s, terrain(x, z), z, 0.14, 1, 0.14);
        col.box(x - 1.5, z - 0.1, x + 1.5, z + 0.1, terrain(x, z) + 1, 'rail');
      }
    }
    const barrels = [];
    const rb = rng(8);
    for (const [x, z] of [[-79, -12], [-55, -11.6], [-31, -12], [-57, 12], [-45, 11.8], [-3, 12], [-20, -11.8]]) {
      for (let i = 0; i < 2; i++) {
        const bx = x + rb() * 1.6, bz = z + rb() * 0.6;
        barrels.push({ x: bx, y: terrain(bx, bz) + 0.5, z: bz });
        col.circle(bx, bz, 0.4, terrain(bx, bz) + 1);
      }
    }
    E3D.instances(scene, new THREE.CylinderGeometry(0.4, 0.36, 1, 10), wood[3], barrels);

    /* fences */
    const posts = [], rails = [];
    function fence(ax, az, bx, bz) {
      const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / 2.5)), ry = Math.atan2(bx - ax, bz - az);
      for (let i = 0; i <= n; i++) { const x = lerp(ax, bx, i / n), z = lerp(az, bz, i / n); posts.push({ x, y: terrain(x, z) + 0.65, z }); }
      for (let i = 0; i < n; i++) {
        const x = lerp(ax, bx, (i + 0.5) / n), z = lerp(az, bz, (i + 0.5) / n);
        for (const y of [0.6, 1.05]) rails.push({ x, y: terrain(x, z) + y, z, ry });
        col.circle(lerp(ax, bx, (i + 0.25) / n), lerp(az, bz, (i + 0.25) / n), 0.45, terrain(x, z) + 1.15, 'rail');
        col.circle(lerp(ax, bx, (i + 0.75) / n), lerp(az, bz, (i + 0.75) / n), 0.45, terrain(x, z) + 1.15, 'rail');
      }
    }
    /* ranch: house, barn, corral (open to the east) and windmill */
    building(-238, 116, 12, 9, 4.2, 1, wood[2], 'JUNIPER RANCH');
    solid(wood[3], -258, 146, 11, 5.5, 14);
    deco(roofMat, -258, 5.5, 146, 12, 0.4, 15);
    deco(trim, -252.4, 0, 146, 0.15, 3.8, 4.4);
    deco(dark, -252.35, 0, 146, 0.15, 3.5, 4);
    const CORRAL = { x0: -222, x1: -198, z0: 146, z1: 172 };
    fence(CORRAL.x0, CORRAL.z0, CORRAL.x1, CORRAL.z0);
    fence(CORRAL.x0, CORRAL.z0, CORRAL.x0, CORRAL.z1);
    fence(CORRAL.x0, CORRAL.z1, CORRAL.x1, CORRAL.z1);
    fence(CORRAL.x1, CORRAL.z0, CORRAL.x1, CORRAL.z0 + 7);
    fence(CORRAL.x1, CORRAL.z1 - 7, CORRAL.x1, CORRAL.z1);
    fence(-270, 105, -270, 185);
    fence(-270, 185, -225, 185);
    solid(dark, -205, 108, 0.5, 7, 0.5);
    const mill = new THREE.Group();
    for (let i = 0; i < 10; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.8, 0.05).translate(0, 1.2, 0), trim); b.rotation.z = (i / 10) * Math.PI * 2; mill.add(b); }
    mill.position.set(-205, 7.2, 108.5);
    scene.add(mill);

    /* your camp: tent, logs, fire; and a practice fence */
    function tent(x, z, ry, colour) {
      const g = new THREE.CylinderGeometry(1.7, 1.7, 3, 3, 1).rotateX(Math.PI / 2).rotateZ(Math.PI);
      const m = new THREE.Mesh(g, std({ color: colour }));
      m.position.set(x, terrain(x, z) + 0.85, z);
      m.rotation.y = ry;
      m.castShadow = true;
      const flap = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-0.6, -0.85), new THREE.Vector2(0.6, -0.85), new THREE.Vector2(0, 0.75)])), dark);
      flap.position.z = 1.51;
      m.add(flap);
      scene.add(m);
      col.circle(x, z, 1.5, terrain(x, z) + 2);
    }
    const fires = [];
    const fireLight = new THREE.PointLight(0xff8a30, 6, 18, 1.5);
    function campfire(x, z) {
      const y = terrain(x, z);
      for (let i = 0; i < 8; i++) deco(stone, x + Math.cos(i * 0.785) * 0.6, y, z + Math.sin(i * 0.785) * 0.6, 0.3, 0.2, 0.3);
      deco(dark, x, y + 0.05, z, 0.9, 0.14, 0.14);
      deco(dark, x, y + 0.1, z, 0.14, 0.14, 0.9);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.85, 7), new THREE.MeshBasicMaterial({ color: 0xffa62b, transparent: true, opacity: 0.9 }));
      flame.position.set(x, y + 0.55, z);
      scene.add(flame);
      fires.push(flame);
      if (fires.length === 1) { fireLight.position.set(x, y + 1, z); scene.add(fireLight); }
      col.circle(x, z, 0.65, y + 0.5, 'rail');
    }
    tent(-101, 127, 0.5, 0xcdbb92);
    campfire(-95, 126);
    deco(wood[1], -92.5, terrain(-92, 126), 126, 0.5, 0.45, 2.4);
    fence(-88, 108, -76, 108);

    /* Red Tooth bandit camp */
    tent(237, -178, 0.9, 0x6d3a2e);
    tent(256, -180, -0.7, 0x55483a);
    tent(258, -158, 2.2, 0x6d3a2e);
    campfire(247, -170);
    for (const [x, z] of [[236, -164], [250, -185], [262, -170], [232, -172]]) solid(wood[3], x, z, 1.4, 1.1, 1.4);

    /* dam across the river */
    const dx = riverX(DAM_Z);
    const damGroup = new THREE.Group();
    for (let i = -4; i <= 4; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(4.6, 5.4, 3), wood[1]);
      b.position.set(dx + i * 4.6, 0.3, DAM_Z);
      b.castShadow = true;
      damGroup.add(b);
    }
    scene.add(damGroup);
    const damShape = col.box(dx - 21, DAM_Z - 1.6, dx + 21, DAM_Z + 1.6, 3);

    /* bridge */
    const mid = (BRIDGE.x0 + BRIDGE.x1) / 2, len = BRIDGE.x1 - BRIDGE.x0;
    deco(wood[1], mid, BRIDGE.y - 0.35, 0, len, 0.35, BRIDGE.half * 2);
    for (const s of [-1, 1]) {
      const z = s * (BRIDGE.half + 0.1);
      deco(dark, mid, BRIDGE.y + 1, z, len, 0.14, 0.14);
      for (let x = BRIDGE.x0; x <= BRIDGE.x1; x += 4.4) deco(dark, x, -2.4, z, 0.25, 2.4 + BRIDGE.y + 1.1, 0.25);
      col.box(BRIDGE.x0 + 3, z - 0.15, BRIDGE.x1 - 3, z + 0.15, BRIDGE.y + 1.2, 'rail');
    }
    batch.build(scene);
    E3D.instances(scene, new THREE.BoxGeometry(0.16, 1.3, 0.16), dark, posts);
    E3D.instances(scene, new THREE.BoxGeometry(0.08, 0.12, 2.5), wood[2], rails);

    /* water */
    const wn = E3D.textures.waterNormal();
    const water = new THREE.MeshStandardMaterial({ color: 0x2f6a72, roughness: 0.08, metalness: 0.55, normalMap: wn, normalScale: new THREE.Vector2(0.6, 0.6), transparent: true, opacity: 0.86 });
    const upper = ribbon(-HALF + 20, DAM_Z, water), lower = ribbon(DAM_Z, HALF - 20, water);
    upper.position.y = -0.35;
    lower.position.y = -1.75;
    scene.add(upper, lower);

    /* vegetation and rocks */
    const pines = [], trunks = [], cotton = [], cacti = [], rocks = [], tufts = [], sage = [];
    const r = rng(1234);
    const free = (x, z, pad) => {
      if (Math.abs(x - riverX(z)) < 20 || roadDist(x, z) < 5 + pad) return false;
      for (const f of FLATS) if (Math.hypot(x - f[0], z - f[1]) < f[2] * 0.95) return false;
      for (const m of MESAS) { const d = Math.hypot(x - m[0], z - m[1]); if (d > m[2] - 8 && d < m[2] + 12) return false; }
      return true;
    };
    const plant = (list, n, area, extra) => {
      for (let i = 0, made = 0; made < n && i < n * 20; i++) {
        const x = area[0] + r() * (area[2] - area[0]), z = area[1] + r() * (area[3] - area[1]);
        if (!free(x, z, 1)) continue;
        made++;
        const s = 0.7 + r() * 0.7, it = { x, y: terrain(x, z), z, ry: r() * 6.3, s };
        list.push(it);
        if (extra) extra(it);
      }
    };
    const trunk = (it) => { trunks.push(it); col.circle(it.x, it.z, 0.3 * it.s, it.y + 5, 'rail'); };
    plant(pines, 460, [-400, -400, -140, -120], trunk);
    plant(pines, 130, [-400, 190, 300, 400], trunk);
    plant(pines, 90, [90, -400, 400, 400], trunk);
    for (let z = -390; z < 390; z += 17) {
      for (const s of [-1, 1]) {
        const x = riverX(z) + s * (21 + r() * 12), zz = z + r() * 10;
        if (roadDist(x, zz) < 7 || r() < 0.25) continue;
        const it = { x, y: terrain(x, zz), z: zz, ry: r() * 6.3, s: 0.8 + r() * 0.5 };
        cotton.push(it);
        trunk(it);
      }
    }
    plant(cacti, 120, [80, -340, 400, 340], (it) => col.circle(it.x, it.z, 0.35 * it.s, it.y + 3));
    plant(rocks, 230, [-400, -400, 400, 400], (it) => { if (it.s > 0.95) col.circle(it.x, it.z, 0.85 * it.s, it.y + 1.1 * it.s); });
    plant(sage, 520, [-400, -400, 400, 400]);
    plant(tufts, game.touch ? 1500 : 3200, [-330, -260, 200, 260]);
    const vm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    const pineGeo = mergeGeometries([0, 1, 2, 3].map((i) => paint(new THREE.ConeGeometry(1.9 - i * 0.38, 2.2, 9).translate(0, 2.4 + i * 1.15, 0), i % 2 ? 0x35532e : 0x2a4426)));
    const leafGeo = mergeGeometries([[0, 4.4, 0, 2.1], [1.4, 3.8, 0.4, 1.4], [-1.3, 3.9, -0.5, 1.5], [0.2, 5.6, 0.3, 1.3]].map((a, i) => paint(new THREE.IcosahedronGeometry(a[3], 1).scale(1, 0.75, 1).translate(a[0], a[1], a[2]), i % 2 ? 0x7c8f3a : 0x68803a)));
    const cactusGeo = mergeGeometries([
      new THREE.CylinderGeometry(0.25, 0.28, 3, 8).translate(0, 1.5, 0), new THREE.SphereGeometry(0.25, 8, 6).translate(0, 3, 0),
      new THREE.CylinderGeometry(0.15, 0.15, 0.8, 7).rotateZ(Math.PI / 2).translate(0.45, 1.4, 0), new THREE.CylinderGeometry(0.16, 0.16, 1.1, 7).translate(0.8, 1.9, 0),
      new THREE.CylinderGeometry(0.14, 0.14, 0.7, 7).rotateZ(Math.PI / 2).translate(-0.4, 1.9, 0), new THREE.CylinderGeometry(0.15, 0.15, 0.8, 7).translate(-0.7, 2.25, 0),
    ].map((g) => paint(g, 0x4e7a45)));
    E3D.instances(scene, pineGeo, vm, pines);
    E3D.instances(scene, leafGeo, vm, cotton);
    E3D.instances(scene, new THREE.CylinderGeometry(0.2, 0.32, 3.6, 7).translate(0, 1.8, 0), dark, trunks);
    E3D.instances(scene, cactusGeo, vm, cacti);
    E3D.instances(scene, new THREE.DodecahedronGeometry(1, 0).scale(1.1, 0.7, 0.9).translate(0, 0.35, 0), new THREE.MeshStandardMaterial({ color: 0x9a7d66, roughness: 1, flatShading: true }), rocks);
    E3D.instances(scene, new THREE.IcosahedronGeometry(0.5, 0).scale(1, 0.65, 1).translate(0, 0.2, 0), new THREE.MeshStandardMaterial({ color: 0x8c9468, roughness: 1, flatShading: true }), sage, { noCast: true });
    const blade = mergeGeometries([-0.25, 0, 0.25].map((a, i) => paint(new THREE.ConeGeometry(0.05, 0.55, 3).translate(0, 0.25, 0).rotateZ(a).rotateY(i * 2), i === 1 ? 0xc9b568 : 0x9c9a4e)));
    E3D.instances(scene, blade, vm, tufts, { noCast: true });

    /* minimap picture */
    const mapImage = document.createElement('canvas');
    mapImage.width = mapImage.height = 480;
    const g = mapImage.getContext('2d'), img = g.createImageData(480, 480);
    for (let j = 0; j < 480; j++) {
      for (let i = 0; i < 480; i++) {
        const x = -HALF + i * 2, z = -HALF + j * 2, h = terrain(x, z);
        const c = groundColour(x, z, h, Math.abs(terrain(x + 3, z) - h) / 3 + Math.abs(terrain(x, z + 3) - h) / 3);
        if (h < -0.9 && Math.abs(x - riverX(z)) < 22) c.setHex(0x3f8290);
        c.convertLinearToSRGB();
        img.data.set([c.r * 255, c.g * 255, c.b * 255, 255], (j * 480 + i) * 4);
      }
    }
    g.putImageData(img, 0, 0);
    g.setTransform(0.5, 0, 0, 0.5, 240, 240);
    g.fillStyle = '#4a3323';
    for (const list of col.grid.values()) for (const s of list) if (!s.circle && s.tag !== 'rail' && s.x1 - s.x0 > 3) g.fillRect(s.x0, s.z0, s.x1 - s.x0, s.z1 - s.z0);
    g.fillStyle = '#e8d2a0';
    g.fillRect(BRIDGE.x0, -4, BRIDGE.x1 - BRIDGE.x0, 8);

    let blown = false;
    return {
      col, mapImage, CORRAL, campfires: fires,
      blowDam(done) {
        blown = done;
        damGroup.visible = !done;
        col.remove(damShape);
        if (!done) col.insert(damShape);
        lower.position.y = done ? -0.85 : -1.75;
        upper.position.y = done ? -0.85 : -0.35;
      },
      get damBlown() { return blown; },
      animate(t, dt) {
        wn.offset.y = (t * 0.06) % 1;
        wn.offset.x = Math.sin(t * 0.2) * 0.05;
        mill.rotation.z += dt * 0.8;
        fireLight.intensity = (3 + env.night * 22) * (1 + Math.sin(t * 11) * 0.12);
        fires.forEach((f, i) => { f.scale.set(1 + Math.sin(t * 13 + i) * 0.12, 1 + Math.sin(t * 9 + i * 3) * 0.22, 1); f.rotation.y = t * 2; });
      },
    };
  }

  Object.assign(DF, { build, terrain, ground, riverX, roadDist, onBridge, PLACES, LIMIT, DAM_Z, BRIDGE });
})();
