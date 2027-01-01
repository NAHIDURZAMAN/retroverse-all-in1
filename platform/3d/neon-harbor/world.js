/* Neon Harbor: the city of Port Calder (map, buildings, roads, props) */
'use strict';

(function () {
  const THREE = window.THREE;
  const E3D = window.E3D;
  const NH = (window.NH = window.NH || {});

  const RIVER = { x0: 165, x1: 275 };
  const BOUNDS = { x0: -480, x1: 480, z0: -480, z1: 362 };
  const BRIDGES = [-260, 30, 210];

  /* axis 'x' = runs east-west at z = c; axis 'z' = runs north-south at x = c */
  const ROADS = [];
  const road = (axis, c, from, to, w) => ROADS.push({ axis, c, from, to, w: w || 13 });
  road('x', -260, -460, 470, 18);
  road('x', 30, -360, 430);
  road('x', 210, -360, 430);
  for (const z of [-150, -60, 120, 300]) { road('x', z, -360, 90); road('x', z, 340, 430); }
  for (const x of [-360, -270, -180, -90, 0, 90, 340, 430]) road('z', x, -260, 300);
  road('x', -400, -270, 90, 10);
  road('z', -270, -400, -260, 10);
  road('z', -90, -400, -260, 10);
  road('z', 90, -400, -260, 10);

  /* ---------------- road graph ---------------- */
  function buildGraph() {
    const nodes = [], index = new Map();
    const node = (x, z) => {
      const k = x + ',' + z;
      if (!index.has(k)) { index.set(k, nodes.length); nodes.push({ id: nodes.length, x, z, links: [], axes: new Set() }); }
      return nodes[index.get(k)];
    };
    for (const r of ROADS) {
      const cuts = [r.from, r.to];
      for (const o of ROADS) if (o.axis !== r.axis && o.c >= r.from && o.c <= r.to && r.c >= o.from && r.c <= o.to) cuts.push(o.c);
      const list = [...new Set(cuts)].sort((a, b) => a - b);
      for (let i = 0; i + 1 < list.length; i++) {
        const a = r.axis === 'x' ? node(list[i], r.c) : node(r.c, list[i]);
        const b = r.axis === 'x' ? node(list[i + 1], r.c) : node(r.c, list[i + 1]);
        a.links.push(b.id);
        b.links.push(a.id);
        a.axes.add(r.axis);
        b.axes.add(r.axis);
      }
    }
    return nodes;
  }

  function astar(nodes, a, b) {
    if (a === b) return [a];
    const dist = (p, q) => Math.hypot(nodes[p].x - nodes[q].x, nodes[p].z - nodes[q].z);
    const open = [a], g = new Map([[a, 0]]), f = new Map([[a, dist(a, b)]]), from = new Map();
    while (open.length) {
      let bi = 0;
      for (let i = 1; i < open.length; i++) if (f.get(open[i]) < f.get(open[bi])) bi = i;
      const cur = open.splice(bi, 1)[0];
      if (cur === b) {
        const path = [b];
        while (from.has(path[0])) path.unshift(from.get(path[0]));
        return path;
      }
      for (const n of nodes[cur].links) {
        const ng = g.get(cur) + dist(cur, n);
        if (!g.has(n) || ng < g.get(n)) {
          g.set(n, ng);
          f.set(n, ng + dist(n, b));
          from.set(n, cur);
          if (!open.includes(n)) open.push(n);
        }
      }
    }
    return [a];
  }
  function nearestNode(nodes, x, z) {
    let best = 0, bd = Infinity;
    for (const n of nodes) {
      const d = (n.x - x) ** 2 + (n.z - z) ** 2;
      if (d < bd) { bd = d; best = n.id; }
    }
    return best;
  }

  /* sidewalk graph: the corners around every junction */
  function buildWalks(graph) {
    const nodes = [], index = new Map();
    const node = (x, z) => {
      const k = x + ',' + z;
      if (!index.has(k)) { index.set(k, nodes.length); nodes.push({ id: nodes.length, x, z, links: [] }); }
      return index.get(k);
    };
    const link = (a, b) => { if (a !== b && !nodes[a].links.includes(b)) { nodes[a].links.push(b); nodes[b].links.push(a); } };
    const widthAt = (axis, c) => { const r = ROADS.find((q) => q.axis === axis && q.c === c); return r ? r.w : 13; };
    for (const n of graph) {
      if (n.x > RIVER.x0 - 12 && n.x < RIVER.x1 + 12) continue;
      const ox = widthAt('z', n.x) / 2 + 2, oz = widthAt('x', n.z) / 2 + 2;
      const c = [node(n.x - ox, n.z - oz), node(n.x + ox, n.z - oz), node(n.x + ox, n.z + oz), node(n.x - ox, n.z + oz)];
      for (let i = 0; i < 4; i++) link(c[i], c[(i + 1) % 4]);
    }
    for (const n of graph) {
      for (const id of n.links) {
        const m = graph[id];
        if (id < n.id) continue;
        const horiz = m.z === n.z;
        const ox = widthAt('z', horiz ? n.x : n.x) / 2 + 2, oz = widthAt('x', n.z) / 2 + 2;
        const ox2 = widthAt('z', m.x) / 2 + 2, oz2 = widthAt('x', m.z) / 2 + 2;
        const [a, b] = horiz ? (n.x < m.x ? [n, m] : [m, n]) : (n.z < m.z ? [n, m] : [m, n]);
        for (const s of [-1, 1]) {
          const p = horiz ? index.get((a.x + (a === n ? ox : ox2)) + ',' + (a.z + s * (a === n ? oz : oz2))) : index.get((a.x + s * (a === n ? ox : ox2)) + ',' + (a.z + (a === n ? oz : oz2)));
          const q = horiz ? index.get((b.x - (b === n ? ox : ox2)) + ',' + (b.z + s * (b === n ? oz : oz2))) : index.get((b.x + s * (b === n ? ox : ox2)) + ',' + (b.z - (b === n ? oz : oz2)));
          if (p !== undefined && q !== undefined) link(p, q);
        }
      }
    }
    return nodes;
  }

  /* ---------------- places the player can use ---------------- */
  /* x,z = the marker on the pavement in front of the door */
  const PLACES = {
    noodle: { name: "Auntie Vee's Noodles", icon: '#ff8a3d', x: 45, z: 219 },
    garage: { name: "Pell's Garage", icon: '#5de4ff', x: -135, z: -247 },
    petrol: { name: 'Volta Fuel', icon: '#ffe14a', x: -45, z: -228 },
    hospital: { name: "St. Alba's Hospital", icon: '#ff4d5e', x: 45, z: -247 },
    guns: { name: 'Ironside Outfitters', icon: '#b98bff', x: -135, z: 129 },
    mall: { name: 'Calder Galleria', icon: '#ff6ad5', x: -45, z: 129 },
    diner: { name: 'Bluebird Diner', icon: '#ffb347', x: -225, z: -51 },
    home: { name: 'Your flat', icon: '#7dff8a', x: -45, z: 219 },
    police: { name: 'Calder Police', icon: '#4d7cff', x: -225, z: 39 },
    taxi: { name: 'Cab rank', icon: '#f2b705', x: -81, z: -20 },
    courier: { name: 'Courier depot', icon: '#c7a26b', x: -9, z: 165 },
    lighthouse: { name: 'Gull Point lighthouse', icon: '#ffffff', x: 436, z: 322 },
    tower: { name: 'Tidewater Tower', icon: '#4ad9c0', x: -45, z: -69 },
    yard: { name: 'Dockside yard', icon: '#9aa4b2', x: 308, z: 75 },
    barn: { name: 'Old barn', icon: '#b5651d', x: -200, z: -415 },
  };

  const TOKENS = [
    [-462, -262], [-200, -438], [120, -370], [458, -445], [455, 342], [-330, 345], [120, 345], [144, -105],
    [-135, -105], [-315, 255], [42, 262], [296, -105], [385, 255], [-45, 75], [220, 36],
  ];

  function build(game) {
    const scene = game.scene, env = game.environment;
    const rand = E3D.rng(20240607);
    const col = new E3D.Colliders(24);
    const batch = new E3D.Batch(170);
    const T = E3D.textures;
    const world = { col, ROADS, BOUNDS, RIVER, PLACES, TOKENS, astar, nearestNode };
    const std = (o) => new THREE.MeshStandardMaterial(o);
    const tex = (map, o) => std(Object.assign({ map, roughness: 0.9, metalness: 0 }, o));
    const flat = (color, o) => std(Object.assign({ color, roughness: 0.85, metalness: 0.05 }, o));
    const offset = (m, f) => { m.polygonOffset = true; m.polygonOffsetFactor = f; m.polygonOffsetUnits = f * 2; return m; };

    const M = {
      grass: tex(T.grass()),
      sand: tex(T.sand()),
      pave: offset(tex(T.pavement()), -1),
      dirt: offset(tex(T.ground('#7a6248', ['#66513a', '#8d7556', '#5a4a38'], 61)), -1),
      concrete: offset(tex(T.pavement('#7f8186')), -1),
      road4: env.wetMaterial(offset(tex(T.asphalt(4), { roughness: 0.82 }), -3)),
      road2: env.wetMaterial(offset(tex(T.asphalt(2), { roughness: 0.82 }), -3)),
      cross: env.wetMaterial(offset(tex(T.crosswalk(), { roughness: 0.82 }), -4)),
      curb: flat(0xb9bcc0),
      roof: tex(T.ground('#44464c', ['#35373c', '#55575d', '#2e3035'], 71)),
      tin: flat(0x7a5a48, { roughness: 0.6, metalness: 0.4 }),
      tin2: flat(0x5d6b70, { roughness: 0.5, metalness: 0.5 }),
      tile: flat(0x8c3b2e, { roughness: 0.75 }),
      tile2: flat(0x394b63, { roughness: 0.7 }),
      steel: flat(0xaab2bd, { roughness: 0.35, metalness: 0.8 }),
      darksteel: flat(0x2c3138, { roughness: 0.5, metalness: 0.6 }),
      white: flat(0xe9e6df),
      red: flat(0xc0392b),
      wood: flat(0x6e4a2c),
      quay: tex(T.pavement('#6d6a66')),
      hedge: flat(0x2f5a30),
      awnR: flat(0xd3413c), awnB: flat(0x2f7fb8), awnG: flat(0x3d8f5a), awnY: flat(0xe0a72d),
      contR: flat(0xa93d2b, { roughness: 0.6, metalness: 0.4 }), contB: flat(0x2c5f8a, { roughness: 0.6, metalness: 0.4 }), contG: flat(0x4f7a4a, { roughness: 0.6, metalness: 0.4 }), contY: flat(0xc28b2c, { roughness: 0.6, metalness: 0.4 }),
      neon1: env.nightMaterial(flat(0x0a0a12, { emissive: 0xff2d9a }), 2.6, 0.5),
      neon2: env.nightMaterial(flat(0x0a0a12, { emissive: 0x22d3ff }), 2.6, 0.5),
      neon3: env.nightMaterial(flat(0x0a0a12, { emissive: 0xffb020 }), 2.4, 0.5),
    };
    const facades = {};
    function facade(style, variant) {
      const key = style + (variant || 0);
      if (!facades[key]) {
        const f = T.facade(style, 100 + (variant || 0) * 17 + style.length);
        const m = std({ map: f.map, emissiveMap: f.glow, emissive: 0xffffff, emissiveIntensity: 0, roughness: f.rough, metalness: f.metal });
        env.nightMaterial(m, style === 'shop' ? 1.25 : 1.05, style === 'shop' ? 0.12 : 0);
        facades[key] = { m, tile: style === 'shop' ? [12, 4] : [12, 12.8] };
      }
      return facades[key];
    }
    const signs = {};
    function sign(text, x, y, z, ry, w, bg, fg) {
      if (!signs[text]) {
        const map = T.sign(text, bg, fg);
        signs[text] = env.nightMaterial(std({ map, emissiveMap: map, emissive: 0xffffff, roughness: 0.6 }), 1.4, 0.15);
      }
      const h = (w * 96) / 512;
      const g = new THREE.PlaneGeometry(w, h).rotateY(ry).translate(x, y, z);
      batch.add(signs[text], g, x, z);
    }

    /* ---- generic pieces ---- */
    function solid(x, z, w, d, h) { col.box(x - w / 2, z - d / 2, x + w / 2, z + d / 2, h); }
    const footprints = [];
    function building(x, z, w, d, h, style, variant, opts) {
      const o = opts || {};
      const f = facade(style, variant);
      let base = 0;
      if (o.shop && h > 7) {
        const s = facade('shop', variant);
        batch.box(s.m, x, 0, z, w + 0.2, 4, d + 0.2, { tile: s.tile, top: M.concrete });
        base = 4;
        const aw = [M.awnR, M.awnB, M.awnG, M.awnY][(rand() * 4) | 0];
        batch.box(aw, x, 3.3, z + d / 2 + 0.6, Math.min(w * 0.7, 10), 0.18, 1.2);
        batch.box(aw, x, 3.3, z - d / 2 - 0.6, Math.min(w * 0.7, 10), 0.18, 1.2);
      }
      batch.box(f.m, x, base, z, w, h - base, d, { tile: f.tile, top: o.roof || M.roof });
      batch.box(M.concrete, x, h, z, w + 0.4, 0.35, d + 0.4, { top: o.roof || M.roof });
      if (o.tiers) {
        let tw = w, td = d, ty = h + 0.35;
        for (let i = 0; i < o.tiers; i++) {
          tw *= 0.72;
          td *= 0.72;
          const th = 8 + rand() * 16;
          batch.box(f.m, x, ty, z, tw, th, td, { tile: f.tile, top: M.roof });
          batch.box(M.steel, x, ty + th, z, tw + 0.3, 0.3, td + 0.3);
          ty += th + 0.3;
        }
        batch.box(M.darksteel, x, ty, z, 0.35, 8 + rand() * 8, 0.35);
        batch.box(i2neon(), x, ty + 8, z, 0.6, 0.6, 0.6);
      } else if (w > 7) {
        for (let i = 0; i < 3; i++) batch.box(M.steel, x + (rand() - 0.5) * (w - 3), h + 0.35, z + (rand() - 0.5) * (d - 3), 1.2 + rand() * 1.6, 0.6 + rand(), 1.2 + rand() * 1.4);
        if (rand() < 0.3) { batch.box(M.darksteel, x - w / 4, h + 0.35, z - d / 4, 0.2, 2, 0.2); batch.add(M.wood, new THREE.CylinderGeometry(1.3, 1.3, 2.2, 10).translate(x - w / 4, h + 3.3, z - d / 4), x, z); }
      }
      solid(x, z, w, d, h);
      footprints.push([x - w / 2, z - d / 2, w, d, h]);
    }
    const i2neon = () => [M.neon1, M.neon2, M.neon3][(rand() * 3) | 0];
    function gableRoof(x, z, w, d, y, rise, mat) {
      const sh = new THREE.Shape();
      sh.moveTo(-w / 2 - 0.4, 0);
      sh.lineTo(0, rise);
      sh.lineTo(w / 2 + 0.4, 0);
      sh.lineTo(-w / 2 - 0.4, 0);
      const g = new THREE.ExtrudeGeometry(sh, { depth: d + 0.6, bevelEnabled: false }).translate(x, y, z - d / 2 - 0.3);
      batch.add(mat, g, x, z);
    }
    function house(x, z, w, d) {
      const style = rand() < 0.5 ? 'stucco' : rand() < 0.5 ? 'brick' : 'pastel';
      const f = facade(style, (rand() * 2) | 0);
      const h = rand() < 0.5 ? 3.2 : 6.4;
      batch.box(f.m, x, 0, z, w, h, d, { tile: f.tile, top: M.roof });
      gableRoof(x, z, w, d, h, 2.4, rand() < 0.6 ? M.tile : M.tile2);
      batch.box(M.wood, x, 0, z + d / 2 + 0.05, 1.3, 2.3, 0.12);
      batch.box(M.tile, x + w / 4, h + 0.8, z, 0.7, 2.2, 0.7);
      solid(x, z, w, d, h + 1);
      footprints.push([x - w / 2, z - d / 2, w, d, h]);
    }

    const trees = [], palms = [], bushes = [], lamps = [], benches = [], bins = [];
    const tree = (x, z, s) => { trees.push({ x, z, s: s || 0.8 + rand() * 0.6, ry: rand() * 6 }); col.circle(x, z, 0.35, 6); };
    const palm = (x, z) => { palms.push({ x, z, s: 0.85 + rand() * 0.4, ry: rand() * 6 }); col.circle(x, z, 0.3, 8); };

    /* ---- ground, river and sea ---- */
    const ground = (m, x0, z0, x1, z1, y, t) => batch.ground(m, x0, z0, x1, z1, y || 0, t || 9);
    for (let x = -600; x < 600; x += 150) {
      for (let z = -600; z < 320; z += 155) {
        const z1 = Math.min(z + 155, 320);
        const a0 = x, a1 = x + 150;
        if (a1 <= RIVER.x0 || a0 >= RIVER.x1) ground(M.grass, a0, z, a1, z1);
        else {
          if (a0 < RIVER.x0) ground(M.grass, a0, z, RIVER.x0, z1);
          if (a1 > RIVER.x1) ground(M.grass, RIVER.x1, z, a1, z1);
        }
      }
      const s0 = x, s1 = x + 150;
      if (s0 < RIVER.x0) ground(M.sand, s0, 320, Math.min(s1, RIVER.x0), 364, 0, 7);
      if (s1 > RIVER.x1) ground(M.sand, Math.max(s0, RIVER.x1), 320, s1, 364, 0, 7);
    }
    /* quay walls and the beach slope */
    for (let z = -600; z < 362; z += 74) {
      const d = Math.min(74, 362 - z);
      batch.box(M.quay, RIVER.x0 - 0.5, -4, z + d / 2, 1, 4.02, d, { tile: [6, 4] });
      batch.box(M.quay, RIVER.x1 + 0.5, -4, z + d / 2, 1, 4.02, d, { tile: [6, 4] });
    }
    for (let x = -600; x < 600; x += 100) {
      if (x + 100 > RIVER.x0 && x < RIVER.x1) continue;
      batch.quad(M.sand, [[x, -3.5, 378], [x + 100, -3.5, 378], [x + 100, 0, 364], [x, 0, 364]], [0, 0.97, 0.24], [[0, 0], [14, 0], [14, 2], [0, 2]]);
    }
    const waterNormal = T.waterNormal();
    waterNormal.repeat.set(90, 90);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2),
      std({ color: 0x1d5f7a, roughness: 0.08, metalness: 0.72, normalMap: waterNormal, normalScale: new THREE.Vector2(0.55, 0.55), envMapIntensity: 1.25 }));
    water.position.y = -2.2;
    scene.add(water);
    world.water = waterNormal;

    /* edges of the world and water */
    const rail = (x0, z0, x1, z1) => col.box(x0, z0, x1, z1, 3, 'rail');
    rail(BOUNDS.x0 - 10, BOUNDS.z0, BOUNDS.x0, BOUNDS.z1);
    rail(BOUNDS.x1, BOUNDS.z0, BOUNDS.x1 + 10, BOUNDS.z1);
    rail(BOUNDS.x0, BOUNDS.z0 - 10, BOUNDS.x1, BOUNDS.z0);
    rail(BOUNDS.x0, BOUNDS.z1, BOUNDS.x1, BOUNDS.z1 + 10);
    let prev = BOUNDS.z0;
    for (const bz of [...BRIDGES, BOUNDS.z1 + 9]) {
      const w = bz === -260 ? 9.5 : 8.5;
      const end = Math.min(bz - w, BOUNDS.z1);
      for (const x of [RIVER.x0 - 0.4, RIVER.x1 + 0.4]) rail(x - 0.4, prev, x + 0.4, end);
      for (let z = prev + 1.5; z < end; z += 3) for (const x of [RIVER.x0 - 0.6, RIVER.x1 + 0.6]) batch.box(M.darksteel, x, 0, z, 0.12, 1.1, 0.12);
      for (const x of [RIVER.x0 - 0.6, RIVER.x1 + 0.6]) batch.box(M.steel, x, 1.05, (prev + end) / 2, 0.14, 0.1, end - prev);
      prev = bz + w;
    }

    /* ---- bridges ---- */
    for (const bz of BRIDGES) {
      const half = bz === -260 ? 9.5 : 8.5, len = RIVER.x1 - RIVER.x0, mid = (RIVER.x0 + RIVER.x1) / 2;
      batch.box(M.concrete, mid, -1.1, bz, len, 1.1, half * 2 + 0.6, { tile: [8, 4] });
      for (const s of [-1, 1]) {
        rail(RIVER.x0 - 0.5, bz + s * half - 0.3, RIVER.x1 + 0.5, bz + s * half + 0.3);
        for (let x = RIVER.x0; x <= RIVER.x1; x += 2.75) batch.box(M.darksteel, x, 0, bz + s * half, 0.14, 1.1, 0.14);
        batch.box(M.steel, mid, 1.05, bz + s * half, len, 0.14, 0.18);
      }
      for (const x of [mid - 30, mid + 30]) batch.box(M.quay, x, -5, bz, 4, 4, half * 2 - 2, { tile: [6, 4] });
      if (bz !== 210) {
        const tall = bz === -260 ? 38 : 26, mat = bz === -260 ? M.white : M.red;
        for (const x of [mid - 30, mid + 30]) {
          for (const s of [-1, 1]) { batch.box(mat, x, -3, bz + s * (half + 0.9), 1.6, tall + 3, 1.6); col.circle(x, bz + s * (half + 0.9), 1, tall); }
          batch.box(mat, x, tall - 2, bz, 1.2, 1.4, half * 2 + 2);
          batch.box(i2neon(), x, tall + 0.1, bz, 1, 0.5, 1);
        }
        for (const s of [-1, 1]) {
          for (let i = -5; i <= 5; i++) {
            const x = mid + i * 9.6;
            const near = Math.abs(x - (mid - 30)) < Math.abs(x - (mid + 30)) ? mid - 30 : mid + 30;
            const t = Math.min(1, Math.abs(x - near) / 30);
            const h = tall - 2 - t * (tall - 5);
            batch.box(M.darksteel, x, 0, bz + s * (half + 0.9), 0.12, h, 0.12);
          }
          for (let i = 0; i < 24; i++) {
            const x0 = RIVER.x0 + (i * len) / 24, x1 = RIVER.x0 + ((i + 1) * len) / 24;
            const hAt = (x) => { const near = x < mid ? mid - 30 : mid + 30; return tall - 2 - Math.min(1, Math.abs(x - near) / 28) ** 0.8 * (tall - 6); };
            const a = new THREE.Vector3(x0, hAt(x0), bz + s * (half + 0.9)), b = new THREE.Vector3(x1, hAt(x1), bz + s * (half + 0.9));
            const g = new THREE.BoxGeometry(a.distanceTo(b) + 0.1, 0.25, 0.25).rotateZ(Math.atan2(b.y - a.y, b.x - a.x)).translate((a.x + b.x) / 2, (a.y + b.y) / 2, a.z);
            batch.add(mat, g, a.x, a.z);
          }
        }
      }
    }

    /* ---- roads ---- */
    const graph = buildGraph();
    world.graph = graph;
    world.walks = buildWalks(graph);
    const widthAt = (axis, c) => { const r = ROADS.find((q) => q.axis === axis && q.c === c); return r ? r.w : 13; };
    for (const n of graph) {
      for (const id of n.links) {
        if (id < n.id) continue;
        let a = n, b = graph[id];
        const horiz = a.z === b.z;
        if ((horiz && b.x < a.x) || (!horiz && b.z < a.z)) [a, b] = [b, a];
        const w = widthAt(horiz ? 'x' : 'z', horiz ? a.z : a.x);
        const m = w >= 12 ? M.road4 : M.road2;
        const c0 = widthAt(horiz ? 'z' : 'x', horiz ? a.x : a.z) / 2, c1 = widthAt(horiz ? 'z' : 'x', horiz ? b.x : b.z) / 2;
        const from = (horiz ? a.x : a.z) + c0, to = (horiz ? b.x : b.z) - c1;
        for (let s = from; s < to - 0.01; s += 48) {
          const e = Math.min(s + 48, to), v0 = s / 12, v1 = e / 12;
          if (horiz) batch.quad(m, [[s, 0.04, a.z + w / 2], [e, 0.04, a.z + w / 2], [e, 0.04, a.z - w / 2], [s, 0.04, a.z - w / 2]], [0, 1, 0], [[0, v0], [0, v1], [1, v1], [1, v0]], (s + e) / 2, a.z);
          else batch.quad(m, [[a.x - w / 2, 0.04, e], [a.x + w / 2, 0.04, e], [a.x + w / 2, 0.04, s], [a.x - w / 2, 0.04, s]], [0, 1, 0], [[0, v1], [1, v1], [1, v0], [0, v0]], a.x, (s + e) / 2);
          /* pavements beside the road */
          const inCity = horiz ? a.z > -270 && a.z < 320 : (s + e) / 2 > -262;
          const pm = inCity ? M.pave : M.dirt, p = inCity ? 4 : 2;
          const over = horiz && e > RIVER.x0 && s < RIVER.x1;
          if (over) continue;
          for (const side of [-1, 1]) {
            const o0 = side * (w / 2), o1 = side * (w / 2 + p), lo = Math.min(o0, o1), hi = Math.max(o0, o1);
            if (horiz) batch.ground(pm, s, a.z + lo, e, a.z + hi, 0.025, 4);
            else batch.ground(pm, a.x + lo, s, a.x + hi, e, 0.025, 4);
            const ci = side * (w / 2 + 0.15);
            if (inCity) {
              if (horiz) batch.ground(M.curb, s, a.z + ci - 0.15, e, a.z + ci + 0.15, 0.06, 2);
              else batch.ground(M.curb, a.x + ci - 0.15, s, a.x + ci + 0.15, e, 0.06, 2);
            }
          }
        }
        /* street lamps */
        for (let s = from + 14, k = 0; s < to - 8; s += 32, k++) {
          const side = k % 2 ? 1 : -1, off = side * (w / 2 + 0.9);
          const x = horiz ? s : a.x + off, z = horiz ? a.z + off : s;
          if (x > RIVER.x0 - 2 && x < RIVER.x1 + 2) continue;
          lamps.push({ x, z, ry: horiz ? (side > 0 ? Math.PI : 0) : (side > 0 ? -Math.PI / 2 : Math.PI / 2) });
          col.circle(x, z, 0.18, 6);
        }
      }
      const wx = widthAt('z', n.x), wz = widthAt('x', n.z);
      const zebra = n.axes.size > 1 && n.x > -370 && n.z > -200 && n.z < 310;
      batch.quad(zebra ? M.cross : M.road2, [[n.x - wx / 2, 0.05, n.z + wz / 2], [n.x + wx / 2, 0.05, n.z + wz / 2], [n.x + wx / 2, 0.05, n.z - wz / 2], [n.x - wx / 2, 0.05, n.z - wz / 2]], [0, 1, 0],
        zebra ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0.1, 0.1], [0.4, 0.1], [0.4, 0.4], [0.1, 0.4]]);
      for (const side of [-1, 1]) {
        if (n.axes.has('x') && n.axes.size < 2) break;
        if (n.z > -270 && n.z < 320 && (n.x < RIVER.x0 - 10 || n.x > RIVER.x1 + 10)) batch.ground(M.pave, n.x + side * wx / 2 + (side < 0 ? -4 : 0), n.z - wz / 2 - 4, n.x + side * wx / 2 + (side < 0 ? 0 : 4), n.z - wz / 2, 0.026, 4);
        batch.ground(M.pave, n.x + side * wx / 2 + (side < 0 ? -4 : 0), n.z + wz / 2, n.x + side * wx / 2 + (side < 0 ? 0 : 4), n.z + wz / 2 + 4, 0.027, 4);
      }
    }

    /* ---- city blocks ---- */
    const inner = (x0, x1, z0, z1) => ({ x0: x0 + 11, x1: x1 - 11, z0: z0 + (z0 === -260 ? 14 : 11), z1: z1 - (z1 === -260 ? 14 : 11), cx: (x0 + x1) / 2, cz: (z0 + z1) / 2 });
    const xs = [-360, -270, -180, -90, 0, 90], zs = [-260, -150, -60, 30, 120, 210, 300];
    const special = {
      '2,0': 'garage', '3,0': 'petrol', '4,0': 'hospital', '1,2': 'diner', '1,3': 'police', '2,4': 'guns', '3,4': 'mall',
      '3,2': 'park', '3,1': 'tower', '4,5': 'noodle', '3,5': 'home',
    };
    for (let i = 0; i < xs.length - 1; i++) {
      for (let j = 0; j < zs.length - 1; j++) {
        const b = inner(xs[i], xs[i + 1], zs[j], zs[j + 1]);
        const kind = special[i + ',' + j] || (i <= 1 ? (i === 0 ? 'houses' : 'apartments') : (i >= 4 && j >= 4) || (j === 5 && i === 2) ? 'slum' : j >= 4 ? 'apartments' : 'downtown');
        makeBlock(kind, b);
      }
    }

    function paveBlock(b, mat) { batch.ground(mat || M.pave, b.x0 - 2, b.z0 - 2, b.x1 + 2, b.z1 + 2, 0.02, 4); }
    function makeBlock(kind, b) {
      const W = b.x1 - b.x0, D = b.z1 - b.z0;
      if (kind === 'downtown') {
        paveBlock(b);
        const cells = rand() < 0.3 ? [[0.5, 0.5, 0.82, 0.82]] : [[0.25, 0.25, 0.42, 0.42], [0.75, 0.25, 0.42, 0.42], [0.25, 0.75, 0.42, 0.42], [0.75, 0.75, 0.42, 0.42]];
        for (const [u, v, su, sv] of cells) {
          const big = su > 0.5;
          const h = 22 + rand() * rand() * 62 + (big ? 16 : 0);
          const style = ['glass', 'dark', 'office', 'teal', 'bronze', 'brick', 'office', 'glass'][(rand() * 8) | 0];
          building(b.x0 + u * W, b.z0 + v * D, W * su - 1, D * sv - 1, h, style, (rand() * 2) | 0, { shop: true, tiers: h > 52 ? (rand() < 0.5 ? 2 : 1) : 0 });
          if (rand() < 0.5) batch.box(i2neon(), b.x0 + u * W - (W * su) / 2 + 0.6, 6, b.z0 + v * D + (D * sv) / 2, 0.35, 7 + rand() * 7, 0.35);
        }
        for (let x = b.x0 + 4; x < b.x1; x += 17) { tree(x, b.z1 + 1, 0.55); tree(x, b.z0 - 1, 0.55); }
      } else if (kind === 'apartments') {
        paveBlock(b);
        for (const [u, v] of [[0.22, 0.24], [0.78, 0.24], [0.22, 0.76], [0.78, 0.76]]) {
          const style = ['brick', 'stucco', 'pastel', 'office'][(rand() * 4) | 0];
          building(b.x0 + u * W, b.z0 + v * D, W * 0.38, D * 0.38, 10 + ((rand() * 5) | 0) * 3.2, style, (rand() * 2) | 0, { shop: rand() < 0.35 });
        }
        for (let k = 0; k < 8; k++) tree(b.cx + (rand() - 0.5) * 8, b.z0 + (k / 7) * D, 0.6 + rand() * 0.3);
        benches.push({ x: b.cx - 5, z: b.cz, ry: Math.PI / 2 }, { x: b.cx + 5, z: b.cz, ry: -Math.PI / 2 });
      } else if (kind === 'houses') {
        for (const v of [0.2, 0.5, 0.8]) {
          for (const u of [0.25, 0.75]) {
            const x = b.x0 + u * W, z = b.z0 + v * D;
            house(x, z, 11 + rand() * 4, 9 + rand() * 2);
            batch.box(M.hedge, x, 0, z + 11, 16, 0.9, 0.7);
            solid(x, z + 11, 16, 0.7, 0.9);
            if (rand() < 0.7) tree(x + 10, z + (rand() - 0.5) * 6);
            batch.ground(M.concrete, x - 1.4, z + 4, x + 1.4, z + 10, 0.02, 4);
          }
        }
      } else if (kind === 'slum') {
        paveBlock(b, M.dirt);
        for (let x = b.x0 + 4; x < b.x1 - 2; x += 10.5) {
          for (let z = b.z0 + 4; z < b.z1 - 2; z += 11) {
            if (rand() < 0.16) { batch.box(M.wood, x, 0, z, 1.2, 1, 1.2); solid(x, z, 1.2, 1.2, 1); continue; }
            const w = 6 + rand() * 2.5, d = 6 + rand() * 3, h = 2.9 + ((rand() * 3) | 0) * 2.6;
            const f = facade('slum', (rand() * 2) | 0);
            batch.box(f.m, x, 0, z, w, h, d, { tile: f.tile, top: M.tin });
            batch.box(rand() < 0.5 ? M.tin : M.tin2, x, h, z, w + 1, 0.16, d + 1.1);
            if (rand() < 0.35) batch.box(i2neon(), x, 2.5, z + d / 2 + 0.1, 2.2, 0.45, 0.12);
            if (rand() < 0.4) batch.box(M.contB, x + w / 4, h + 0.16, z, 1.6, 1.3, 1.6);
            solid(x, z, w, d, h);
            footprints.push([x - w / 2, z - d / 2, w, d, h]);
          }
        }
      } else if (kind === 'park') {
        batch.ground(M.pave, b.cx - 2.5, b.z0 - 2, b.cx + 2.5, b.z1 + 2, 0.02, 4);
        batch.ground(M.pave, b.x0 - 2, b.cz - 2.5, b.x1 + 2, b.cz + 2.5, 0.022, 4);
        batch.add(M.quay, new THREE.CylinderGeometry(7, 7.4, 0.9, 24, 1, true).translate(b.cx, 0.45, b.cz), b.cx, b.cz);
        batch.add(M.neon2, new THREE.CylinderGeometry(6.8, 6.8, 0.1, 24).translate(b.cx, 0.5, b.cz), b.cx, b.cz);
        batch.add(M.white, new THREE.CylinderGeometry(0.5, 1.1, 3.4, 10).translate(b.cx, 1.7, b.cz), b.cx, b.cz);
        batch.add(M.white, new THREE.SphereGeometry(0.9, 14, 10).translate(b.cx, 4, b.cz), b.cx, b.cz);
        col.circle(b.cx, b.cz, 7.4, 0.95);
        for (let k = 0; k < 26; k++) {
          const x = b.x0 + rand() * W, z = b.z0 + rand() * D;
          if (Math.abs(x - b.cx) > 9 && Math.abs(z - b.cz) > 9) tree(x, z);
          else if (rand() < 0.5 && Math.hypot(x - b.cx, z - b.cz) > 10) bushes.push({ x: x + 4, z: z + 4, s: 0.6 + rand() * 0.6 });
        }
        for (const s of [-1, 1]) benches.push({ x: b.cx + s * 11, z: b.cz - 3.4, ry: 0 }, { x: b.cx + s * 11, z: b.cz + 3.4, ry: Math.PI });
      } else if (kind === 'tower') {
        paveBlock(b, M.concrete);
        building(b.cx, b.cz - 6, 30, 26, 96, 'dark', 1, { tiers: 2 });
        batch.box(M.neon2, b.cx, 5, b.cz + 7.1, 18, 0.4, 0.2);
        sign('TIDEWATER GROUP', b.cx, 7.5, b.cz + 7.2, 0, 20, '#081418', '#4ad9c0');
        batch.box(M.darksteel, b.cx, 0, b.cz + 7.1, 6, 4, 0.2);
        for (const s of [-1, 1]) for (let k = 0; k < 3; k++) palm(b.cx + s * (14 + k * 6), b.z1 - 3);
      } else if (kind === 'garage') {
        paveBlock(b, M.concrete);
        building(b.cx, b.z0 + 22, 46, 24, 8, 'metal', 0, {});
        for (const dx of [-14, 0, 14]) batch.box(M.darksteel, b.cx + dx, 0, b.z0 + 9.9, 9, 5.2, 0.3);
        batch.box(M.darksteel, b.cx, 0, b.z0 + 34.1, 9, 5.2, 0.3);
        /* the street front faces the highway on the north side */
        for (const dx of [-14, 0, 14]) batch.box(M.neon3, b.cx + dx, 5.5, b.z0 + 9.7, 9, 0.25, 0.25);
        sign("PELL'S GARAGE", b.cx, 7, b.z0 + 9.6, Math.PI, 18, '#14202b', '#5de4ff');
        sign("PELL'S GARAGE", b.cx, 7, b.z0 + 34.3, 0, 18, '#14202b', '#5de4ff');
        for (let k = 0; k < 4; k++) batch.box(k % 2 ? M.contR : M.contB, b.x1 - 5, 0, b.z1 - 8 - k * 3, 2.4, 1.2, 2.4);
        solid(b.x1 - 5, b.z1 - 12.5, 2.4, 11.4, 1.2);
      } else if (kind === 'petrol') {
        paveBlock(b, M.concrete);
        building(b.cx, b.z1 - 12, 26, 14, 4.6, 'shop', 1, {});
        batch.box(M.white, b.cx, 5.6, b.z0 + 22, 30, 0.8, 16);
        batch.box(M.neon3, b.cx, 5.75, b.z0 + 22, 30.3, 0.3, 16.3);
        for (const dx of [-11, 11]) { batch.box(M.steel, b.cx + dx, 0, b.z0 + 22, 0.5, 5.6, 0.5); col.circle(b.cx + dx, b.z0 + 22, 0.35, 5.6); }
        for (const dx of [-6, 6]) { batch.box(M.red, b.cx + dx, 0, b.z0 + 22, 0.9, 1.7, 0.6); batch.box(M.neon2, b.cx + dx, 1.3, b.z0 + 22, 0.92, 0.25, 0.62); solid(b.cx + dx, b.z0 + 22, 0.9, 0.6, 1.7); }
        sign('VOLTA FUEL', b.cx, 5.95, b.z0 + 13.8, Math.PI, 12, '#1a1a10', '#ffe14a');
        sign('VOLTA FUEL', b.cx, 5.95, b.z0 + 30.2, 0, 12, '#1a1a10', '#ffe14a');
      } else if (kind === 'hospital') {
        paveBlock(b);
        building(b.cx, b.cz, 50, 40, 22, 'office', 1, { roof: M.concrete });
        for (const s of [-1, 1]) { batch.box(M.red, b.cx, 17, b.cz + s * 20.15, 1.8, 6, 0.2); batch.box(M.red, b.cx, 19.1, b.cz + s * 20.2, 6, 1.8, 0.2); }
        batch.box(M.white, b.cx, 4, b.z0 + 12, 16, 0.5, 6);
        sign("ST. ALBA'S HOSPITAL", b.cx, 5.4, b.z0 + 8.8, Math.PI, 16, '#ffffff', '#c22233');
        sign('EMERGENCY', b.cx, 5.4, b.z1 - 8.8, 0, 9, '#c22233', '#ffffff');
      } else if (kind === 'diner') {
        paveBlock(b);
        building(b.cx, b.z0 + 14, 30, 14, 5.4, 'shop', 0, {});
        batch.box(M.neon1, b.cx, 5.6, b.z0 + 6.9, 31, 0.25, 0.25);
        sign('BLUEBIRD DINER', b.cx, 7, b.z0 + 7, Math.PI, 14, '#12203c', '#8fd0ff');
        for (const [u, v] of [[0.25, 0.75], [0.75, 0.75]]) building(b.x0 + u * W, b.z0 + v * D, W * 0.4, D * 0.36, 13, 'brick', 1, { shop: true });
      } else if (kind === 'police') {
        paveBlock(b, M.concrete);
        building(b.cx, b.z0 + 19, 44, 22, 14, 'office', 0, { roof: M.concrete });
        batch.box(M.neon2, b.cx, 4.4, b.z0 + 7.9, 12, 0.3, 0.25);
        sign('CALDER POLICE', b.cx, 5.6, b.z0 + 7.85, Math.PI, 14, '#0c1c44', '#cfe0ff');
        for (let k = 0; k < 5; k++) batch.box(M.darksteel, b.x0 + 6 + k * 11, 0, b.z1 - 2, 8, 1.2, 0.3);
      } else if (kind === 'guns') {
        paveBlock(b);
        building(b.cx, b.z0 + 14, 28, 14, 6, 'brick', 0, {});
        batch.box(M.darksteel, b.cx, 0, b.z0 + 6.95, 5, 3.2, 0.15);
        sign('IRONSIDE OUTFITTERS', b.cx, 4.4, b.z0 + 6.85, Math.PI, 14, '#1a1426', '#c9a6ff');
        for (const [u, v] of [[0.22, 0.72], [0.78, 0.72]]) building(b.x0 + u * W, b.z0 + v * D, W * 0.38, D * 0.4, 16, 'stucco', 0, { shop: true });
      } else if (kind === 'mall') {
        paveBlock(b);
        building(b.cx, b.cz + 4, W - 6, D - 18, 13, 'glass', 1, { roof: M.concrete });
        const s = facade('shop', 1);
        batch.box(s.m, b.cx, 0, b.z0 + 9.9, 40, 4.4, 1, { tile: s.tile });
        solid(b.cx, b.z0 + 9.9, 40, 1, 4.4);
        batch.box(M.neon1, b.cx, 4.7, b.z0 + 9.3, 40, 0.3, 0.3);
        sign('CALDER GALLERIA', b.cx, 9, b.z0 + 12.9 - 0.2, Math.PI, 24, '#24081c', '#ff9be0');
        batch.add(M.neon2, new THREE.TorusGeometry(5, 0.25, 8, 24, Math.PI).translate(b.cx, 4.9, b.z0 + 9.4), b.cx, b.z0);
        for (let k = -2; k <= 2; k++) if (k) palm(b.cx + k * 12, b.z0 + 3);
      } else if (kind === 'noodle') {
        paveBlock(b, M.dirt);
        building(b.cx, b.z0 + 17, 16, 12, 7, 'slum', 1, { roof: M.tin });
        batch.box(M.awnR, b.cx, 2.9, b.z0 + 9.8, 14, 0.18, 2.6);
        batch.box(M.wood, b.cx - 5, 0, b.z0 + 9.3, 4, 1.05, 0.8);
        solid(b.cx - 5, b.z0 + 9.3, 4, 0.8, 1.05);
        for (let k = -3; k <= 3; k++) batch.box(M.neon3, b.cx + k * 2, 2.55, b.z0 + 8.7, 0.45, 0.55, 0.45);
        sign("AUNTIE VEE'S NOODLES", b.cx, 4.3, b.z0 + 10.8, Math.PI, 13, '#2a0e06', '#ffb26b');
        for (const [dx, dz] of [[-24, 8], [24, 6], [-24, 40], [-8, 46], [10, 44], [26, 34]]) {
          const h = 3 + ((rand() * 3) | 0) * 2.5;
          building(b.cx + dx, b.z0 + 6 + dz, 9, 9, h, 'slum', (rand() * 2) | 0, { roof: M.tin });
        }
      } else if (kind === 'home') {
        paveBlock(b, M.dirt);
        building(b.cx, b.z0 + 18, 18, 14, 13, 'brick', 1, {});
        batch.box(M.darksteel, b.cx, 0, b.z0 + 10.9, 2.2, 3, 0.15);
        batch.box(M.neon2, b.cx, 3.2, b.z0 + 10.8, 3, 0.2, 0.2);
        sign('LANTERN ROW FLATS', b.cx, 4.4, b.z0 + 10.8, Math.PI, 10, '#131a2e', '#7dff8a');
        for (const [dx, dz] of [[-24, 10], [24, 10], [-22, 42], [0, 44], [22, 42]]) building(b.cx + dx, b.z0 + dz + 4, 11, 10, 3 + ((rand() * 3) | 0) * 2.6, 'slum', 0, { roof: M.tin });
      }
      if (kind !== 'park' && kind !== 'houses') {
        for (let k = 0; k < 3; k++) {
          const x = b.x0 + rand() * W, z = rand() < 0.5 ? b.z0 - 1.6 : b.z1 + 1.6;
          bins.push({ x, z, ry: rand() });
          col.circle(x, z, 0.35, 1);
        }
      }
    }

    /* riverfront promenade */
    for (let z = -240; z < 300; z += 22) {
      if (BRIDGES.some((bz) => Math.abs(z - bz) < 16)) continue;
      palm(150, z);
      benches.push({ x: 158, z: z + 8, ry: Math.PI / 2 });
      if (rand() < 0.4) building(118, z, 18, 14, 9 + rand() * 14, rand() < 0.5 ? 'pastel' : 'glass', 0, { shop: true });
    }
    batch.ground(M.pave, 140, -248, 164, 318, 0.015, 4);

    /* western woods and fields */
    for (let k = 0; k < 130; k++) {
      const x = -475 + rand() * 98, z = -240 + rand() * 550;
      if (Math.hypot(x + 462, z + 262) > 8) tree(x, z, 0.9 + rand());
    }

    /* northern countryside */
    for (let k = 0; k < 260; k++) {
      const x = -470 + rand() * 630, z = -478 + rand() * 200;
      const nearRoad = ROADS.some((r) => (r.axis === 'x' ? Math.abs(z - r.c) < r.w / 2 + 5 && x > r.from - 5 && x < r.to + 5 : Math.abs(x - r.c) < r.w / 2 + 5 && z > r.from - 5 && z < r.to + 5));
      if (nearRoad || (Math.abs(x + 200) < 26 && Math.abs(z + 432) < 26)) continue;
      if (rand() < 0.8) tree(x, z, 0.8 + rand() * 1.1);
      else bushes.push({ x, z, s: 0.8 + rand() });
    }
    const crops = flat(0xb99b3f);
    for (let x = -255; x < -105; x += 4) batch.box(crops, x, 0, -330, 1.4, 0.7, 90);
    for (let x = -75; x < 75; x += 4) batch.box(M.hedge, x, 0, -330, 1.4, 0.55, 90);
    batch.box(M.red, -200, 0, -436, 18, 7, 12);
    gableRoof(-200, -436, 18, 12, 7, 4.5, M.tin2);
    batch.box(M.wood, -200, 0, -429.9, 5, 4.6, 0.2);
    solid(-200, -436, 18, 12, 8);
    footprints.push([-209, -442, 18, 12, 7]);
    batch.add(M.steel, new THREE.CylinderGeometry(3, 3, 13, 14).translate(-183, 6.5, -436), -183, -436);
    batch.add(M.tin2, new THREE.SphereGeometry(3, 14, 8, 0, 7, 0, Math.PI / 2).translate(-183, 13, -436), -183, -436);
    col.circle(-183, -436, 3, 14);
    for (let k = 0; k < 4; k++) house(150 - k * 34, -452 + (k % 2) * 8, 10, 8);
    for (let k = 0; k < 6; k++) { house(455, -440 + k * 34, 10, 9); tree(470, -420 + k * 34); }

    /* wind turbines */
    world.turbines = [];
    for (const [x, z] of [[320, -400], [375, -430], [425, -370]]) {
      batch.add(M.white, new THREE.CylinderGeometry(0.6, 1.3, 30, 10).translate(x, 15, z), x, z);
      col.circle(x, z, 1.3, 30);
      const rotor = new THREE.Group();
      const g = E3D.mergeGeometries([0, 1, 2].map((i) => new THREE.BoxGeometry(0.9, 13, 0.2).translate(0, 6.5, 0).rotateZ((i * Math.PI * 2) / 3)));
      rotor.add(new THREE.Mesh(g, M.white));
      rotor.position.set(x, 30, z + 1.2);
      scene.add(rotor);
      world.turbines.push(rotor);
    }

    /* industrial east bank */
    const chimneys = [];
    for (const x0 of [275, 340, 430]) {
      for (let j = 0; j < zs.length - 1; j++) {
        const z0 = zs[j], z1 = zs[j + 1], cz = (z0 + z1) / 2;
        if (x0 === 275) {
          batch.ground(M.concrete, 276, z0 + 8, 330, z1 - 8, 0.018, 6);
          const conts = [M.contR, M.contB, M.contG, M.contY];
          for (let k = 0; k < 10; k++) {
            const x = 283 + (k % 2) * 13, z = z0 + 20 + ((k / 2) | 0) * 12;
            if (z > z1 - 16 || (Math.abs(z - 75) < 20 && x > 290) || Math.hypot(x - 296, z + 105) < 7) continue;
            const stack = 1 + ((rand() * 3) | 0);
            for (let n = 0; n < stack; n++) batch.box(conts[(rand() * 4) | 0], x, n * 2.6, z, 9, 2.55, 3);
            solid(x, z, 9, 3, stack * 2.6);
            footprints.push([x - 4.5, z - 1.5, 9, 3, stack * 2.6]);
          }
          if (j === 1 || j === 4) {
            const x = 281;
            for (const dz of [-9, 9]) { batch.box(M.awnY, x, 0, cz + dz, 1.2, 24, 1.2); col.circle(x, cz + dz, 0.8, 24); }
            batch.box(M.awnY, x - 8, 24, cz, 42, 1.2, 1.6);
            batch.box(M.darksteel, x - 22, 14, cz, 0.15, 10, 0.15);
            batch.box(M.contR, x - 22, 11.4, cz, 6, 2.55, 3);
          }
        } else if (x0 === 340) {
          batch.ground(M.concrete, 351, z0 + 11, 419, z1 - 11, 0.018, 6);
          if (z0 === 210) { building(385, cz - 14, 52, 22, 10, 'metal', 1, {}); continue; }
          if (j % 2 === 0) {
            building(385, cz, 58, z1 - z0 - 34, 11 + rand() * 4, 'metal', (rand() * 2) | 0, { roof: M.tin2 });
          } else {
            building(372, cz, 30, z1 - z0 - 40, 9, 'brick', 1, { roof: M.tin });
            for (const dz of [-16, 14]) {
              batch.add(M.steel, new THREE.CylinderGeometry(9, 9, 12, 18).translate(404, 6, cz + dz), 404, cz);
              batch.add(M.darksteel, new THREE.CylinderGeometry(9.2, 9.2, 0.5, 18).translate(404, 12.2, cz + dz), 404, cz);
              col.circle(404, cz + dz, 9, 12);
              footprints.push([395, cz + dz - 9, 18, 18, 12]);
            }
            batch.add(M.red, new THREE.CylinderGeometry(1.2, 1.8, 34, 12).translate(353, 17, cz - 22), 353, cz);
            batch.add(M.white, new THREE.CylinderGeometry(1.25, 1.3, 3, 12).translate(353, 31, cz - 22), 353, cz);
            col.circle(353, cz - 22, 1.8, 34);
            chimneys.push({ x: 353, y: 35, z: cz - 22 });
          }
        } else {
          for (let k = 0; k < 8; k++) tree(446 + rand() * 30, z0 + 14 + rand() * (z1 - z0 - 28), 0.9 + rand() * 0.8);
        }
      }
    }
    world.chimneys = chimneys;

    /* beach */
    for (let x = -460; x < 470; x += 17) {
      if (x > RIVER.x0 - 8 && x < RIVER.x1 + 8) continue;
      if (rand() < 0.6) palm(x, 318 + rand() * 8);
      if (rand() < 0.3 && Math.abs(x - 436) > 20) {
        const z = 340 + rand() * 12;
        batch.box(M.wood, x, 0, z, 0.12, 2.2, 0.12);
        batch.add([M.awnR, M.awnB, M.awnY][(rand() * 3) | 0], new THREE.ConeGeometry(1.8, 0.7, 10).translate(x, 2.4, z), x, z);
        batch.box(M.white, x + 1.6, 0, z, 0.8, 0.25, 2);
      }
    }
    /* lighthouse */
    batch.add(M.white, new THREE.CylinderGeometry(2.6, 3.6, 22, 16).translate(446, 11, 340), 446, 340);
    for (const y of [6, 15]) batch.add(M.red, new THREE.CylinderGeometry(3.45 - y * 0.042, 3.55 - y * 0.042, 3, 16).translate(446, y, 340), 446, 340);
    batch.add(M.neon3, new THREE.CylinderGeometry(2, 2, 2.4, 12).translate(446, 23.2, 340), 446, 340);
    batch.add(M.red, new THREE.ConeGeometry(2.8, 2.2, 14).translate(446, 25.5, 340), 446, 340);
    col.circle(446, 340, 3.6, 26);

    batch.build(scene);

    /* ---- instanced props ---- */
    const leafGeo = E3D.mergeGeometries([
      new THREE.IcosahedronGeometry(1.7, 1).translate(0, 4.1, 0),
      new THREE.IcosahedronGeometry(1.25, 1).translate(1.1, 3.4, 0.3),
      new THREE.IcosahedronGeometry(1.2, 1).translate(-0.9, 3.5, -0.6),
      new THREE.IcosahedronGeometry(1.05, 1).translate(0.1, 5.3, -0.2),
    ]);
    const trunkGeo = new THREE.CylinderGeometry(0.17, 0.3, 3.4, 7).translate(0, 1.7, 0);
    const leafMat = flat(0xffffff, { roughness: 0.95 });
    const greens = [0x3f6b2c, 0x4f7a30, 0x355c2b, 0x5d8438, 0x6b7f2e];
    for (const t of trees) t.color = greens[(rand() * greens.length) | 0];
    E3D.instances(scene, trunkGeo, M.wood, trees.map((t) => ({ x: t.x, z: t.z, s: t.s })));
    E3D.instances(scene, leafGeo, leafMat, trees);
    E3D.instances(scene, new THREE.IcosahedronGeometry(1, 1).scale(1, 0.7, 1).translate(0, 0.5, 0), leafMat, bushes.map((b) => Object.assign({ color: greens[(rand() * 5) | 0] }, b)), { noCast: true });
    const frondList = [];
    for (let i = 0; i < 7; i++) frondList.push(new THREE.ConeGeometry(0.55, 3.4, 4).scale(1, 1, 0.18).rotateX(Math.PI / 2 + 0.38).translate(0, -0.3, 1.6).rotateY((i * Math.PI * 2) / 7).translate(0, 6.6, 0));
    E3D.instances(scene, E3D.mergeGeometries(frondList), flat(0x4c7f35, { side: THREE.DoubleSide }), palms);
    E3D.instances(scene, new THREE.CylinderGeometry(0.15, 0.27, 6.6, 7).translate(0, 3.3, 0), flat(0x8a6a48), palms);

    const poleGeo = E3D.mergeGeometries([new THREE.CylinderGeometry(0.08, 0.14, 6, 6).translate(0, 3, 0), new THREE.BoxGeometry(0.1, 0.1, 1.4).translate(0, 5.95, 0.65)]);
    E3D.instances(scene, poleGeo, M.darksteel, lamps);
    const bulbMat = env.nightMaterial(flat(0xdfe3ea, { emissive: 0xffdfa0 }), 3.5, 0);
    E3D.instances(scene, new THREE.BoxGeometry(0.3, 0.12, 0.6).translate(0, 5.88, 1.25), bulbMat, lamps, { noCast: true });
    const poolMat = env.nightMaterial(offset(new THREE.MeshBasicMaterial({ map: T.glow('rgba(255,205,130,1)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), -8), 0.75, 0);
    E3D.instances(scene, new THREE.PlaneGeometry(13, 13).rotateX(-Math.PI / 2).translate(0, 0.085, 1.6), poolMat, lamps, { noCast: true });
    const haloMat = env.nightMaterial(new THREE.PointsMaterial({ map: T.glow('rgba(255,220,160,1)'), size: 3.2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 1, 0);
    haloMat.userData.fade = true; /* fade with opacity like the light pools */
    const halo = new Float32Array(lamps.length * 3);
    lamps.forEach((l, i) => halo.set([l.x + Math.sin(l.ry) * 1.25, 5.85, l.z + Math.cos(l.ry) * 1.25], i * 3));
    const haloGeo = new THREE.BufferGeometry();
    haloGeo.setAttribute('position', new THREE.BufferAttribute(halo, 3));
    scene.add(new THREE.Points(haloGeo, haloMat));

    const benchGeo = E3D.mergeGeometries([new THREE.BoxGeometry(2, 0.1, 0.55).translate(0, 0.45, 0), new THREE.BoxGeometry(2, 0.5, 0.08).translate(0, 0.8, -0.27), new THREE.BoxGeometry(0.1, 0.45, 0.5).translate(-0.85, 0.22, 0), new THREE.BoxGeometry(0.1, 0.45, 0.5).translate(0.85, 0.22, 0)]);
    E3D.instances(scene, benchGeo, M.wood, benches);
    E3D.instances(scene, new THREE.CylinderGeometry(0.32, 0.28, 0.95, 10).translate(0, 0.48, 0), flat(0x2e5540, { metalness: 0.4 }), bins);
    for (const b of benches) col.circle(b.x, b.z, 0.6, 0.8);

    /* traffic lights at the city junctions */
    const lampX = flat(0x111111, { emissive: 0x00ff66, emissiveIntensity: 2.4 }), lampZ = flat(0x111111, { emissive: 0xff2020, emissiveIntensity: 2.4 });
    const lightPoles = [], headX = [], headZ = [];
    for (const n of graph) {
      n.lights = n.axes.size > 1 && n.links.length >= 3 && n.x >= -270 && n.x <= 90 && n.z >= -150 && n.z <= 210;
      if (!n.lights) continue;
      for (const [sx, sz] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) {
        const x = n.x + sx * 7.3, z = n.z + sz * 7.3;
        lightPoles.push({ x, z });
        col.circle(x, z, 0.14, 4);
        if (sx === sz) headX.push({ x, z }); else headZ.push({ x, z });
      }
    }
    E3D.instances(scene, new THREE.CylinderGeometry(0.09, 0.11, 4, 6).translate(0, 2, 0), M.darksteel, lightPoles);
    const headGeo = new THREE.BoxGeometry(0.34, 0.34, 0.34).translate(0, 4.1, 0);
    E3D.instances(scene, headGeo, lampX, headX, { noCast: true });
    E3D.instances(scene, headGeo, lampZ, headZ, { noCast: true });
    world.lightPhase = -1;
    /* 'x' is green for 9 s, then 'z'; the last 2 s of each phase are amber */
    world.signal = function (t) {
      const c = t % 18, axis = c < 9 ? 'x' : 'z', amber = c % 9 > 7;
      return { axis, amber };
    };
    world.updateSignals = function (t) {
      const s = world.signal(t), phase = s.axis + s.amber;
      if (phase === world.lightPhase) return;
      world.lightPhase = phase;
      const on = s.amber ? 0xffaa00 : 0x00ff66;
      lampX.emissive.setHex(s.axis === 'x' ? on : 0xff2020);
      lampZ.emissive.setHex(s.axis === 'z' ? on : 0xff2020);
    };

    /* ---- map picture ---- */
    const size = 960, map = document.createElement('canvas');
    map.width = map.height = 1024;
    const g = map.getContext('2d'), k = 1024 / size;
    const rx = (x) => (x + 480) * k, rz = (z) => (z + 480) * k;
    const fill = (c, x0, z0, x1, z1) => { g.fillStyle = c; g.fillRect(rx(x0), rz(z0), (x1 - x0) * k, (z1 - z0) * k); };
    fill('#2f4a34', -480, -480, 480, 480);
    fill('#3b4252', -370, -260, 165, 312);
    fill('#44424a', 275, -260, 440, 312);
    fill('#cdb784', -480, 320, 480, 364);
    fill('#1b5b7c', RIVER.x0, -480, RIVER.x1, 480);
    fill('#1b5b7c', -480, 364, 480, 480);
    fill('#3f6b3a', -79, -49, -11, 19);
    for (const [x, z, w, d, h] of footprints) fill(h > 30 ? '#8fa0bd' : '#707a90', x, z, x + w, z + d);
    g.lineCap = 'butt';
    for (const r of ROADS) {
      const h = r.w / 2 + 0.5;
      if (r.axis === 'x') fill(r.w > 14 ? '#f1d9a0' : '#d9dde6', r.from, r.c - h, r.to, r.c + h);
      else fill('#d9dde6', r.c - h, r.from, r.c + h, r.to);
    }
    for (const p of Object.values(PLACES)) { g.fillStyle = p.icon; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.arc(rx(p.x), rz(p.z), 7, 0, 7); g.fill(); g.stroke(); }
    world.mapImage = map;
    world.footprints = footprints.length;

    world.roadY = 0;
    return world;
  }

  NH.World = { build, PLACES, TOKENS, ROADS, BOUNDS, RIVER, astar, nearestNode };
})();
