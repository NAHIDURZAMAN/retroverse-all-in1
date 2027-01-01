/* Midnight Circuit: the cars. Lofted bodies built in code; all names and shapes are original. */
'use strict';

(function () {
  const THREE = window.THREE, E3D = window.E3D;
  const MC = (window.MC = window.MC || {});

  /* body: [z, halfWidth, beltY, topY] rear to front. cab: [z, halfBase, baseY, roofY, halfRoof] */
  const SHAPES = {
    coupe: { r: 0.36, axle: 1.36,
      body: [[-2.15, 0.82, 0.86, 0.9], [-1.75, 0.93, 0.92, 0.98], [-0.9, 0.93, 0.86, 0.94], [0.5, 0.9, 0.83, 0.92], [1.5, 0.92, 0.72, 0.8], [2.2, 0.72, 0.55, 0.6]],
      cab: [[-1.55, 0.74, 0.92, 0.95, 0.66], [-0.75, 0.76, 0.9, 1.34, 0.55], [0.1, 0.77, 0.88, 1.36, 0.56], [1.05, 0.76, 0.85, 0.88, 0.7]] },
    muscle: { r: 0.39, axle: 1.48,
      body: [[-2.4, 0.9, 0.98, 1.02], [-2.0, 0.98, 1.02, 1.06], [-0.9, 0.97, 0.94, 1.0], [0.4, 0.95, 0.92, 1.0], [1.8, 0.98, 0.86, 0.96], [2.42, 0.9, 0.78, 0.8]],
      cab: [[-1.7, 0.78, 1.0, 1.04, 0.7], [-1.0, 0.8, 0.98, 1.44, 0.62], [0.05, 0.8, 0.97, 1.45, 0.62], [0.7, 0.8, 0.95, 0.98, 0.74]] },
    gt: { r: 0.38, axle: 1.43,
      body: [[-2.25, 0.86, 0.9, 0.94], [-1.6, 1.0, 0.96, 1.0], [-0.6, 0.9, 0.82, 0.9], [0.7, 0.9, 0.78, 0.86], [1.6, 0.98, 0.72, 0.76], [2.35, 0.75, 0.46, 0.5]],
      cab: [[-1.8, 0.62, 0.96, 0.99, 0.5], [-0.7, 0.74, 0.88, 1.24, 0.5], [0.15, 0.76, 0.84, 1.23, 0.52], [1.2, 0.74, 0.78, 0.82, 0.66]] },
    hyper: { r: 0.38, axle: 1.45,
      body: [[-2.2, 0.98, 0.82, 0.84], [-1.5, 1.06, 0.9, 0.94], [-0.4, 0.92, 0.72, 0.84], [0.8, 0.94, 0.66, 0.74], [1.55, 1.04, 0.68, 0.66], [2.35, 0.86, 0.34, 0.36]],
      cab: [[-1.75, 0.5, 0.88, 0.94, 0.3], [-0.55, 0.7, 0.8, 1.13, 0.4], [0.35, 0.72, 0.74, 1.12, 0.42], [1.5, 0.68, 0.68, 0.72, 0.6]] },
  };

  function at(table, z, k) {
    if (z <= table[0][0]) return table[0][k];
    for (let i = 1; i < table.length; i++) {
      if (z <= table[i][0]) { const a = table[i - 1], b = table[i]; return E3D.lerp(a[k], b[k], (z - a[0]) / (b[0] - a[0])); }
    }
    return table[table.length - 1][k];
  }

  /* join cross-section rings; each band keeps its own vertices so panel edges stay crisp */
  function loft(rings, caps) {
    const pos = [], idx = [], n = rings[0].length;
    for (let k = 0; k < n; k++) {
      const s = pos.length / 3;
      for (const r of rings) pos.push(...r[k], ...r[(k + 1) % n]);
      for (let j = 0; j < rings.length - 1; j++) {
        const a = s + j * 2, b = a + 1, d = a + 2, c = a + 3;
        idx.push(a, b, c, a, c, d);
      }
    }
    if (caps) {
      for (const [ring, front] of [[rings[rings.length - 1], true], [rings[0], false]]) {
        const s = pos.length / 3;
        let cy = 0;
        for (const p of ring) { pos.push(...p); cy += p[1] / n; }
        pos.push(0, cy, ring[0][2]);
        for (let k = 0; k < n; k++) {
          if (front) idx.push(s + n, s + k, s + ((k + 1) % n));
          else idx.push(s + n, s + ((k + 1) % n), s + k);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
    return g;
  }

  const cache = {};
  function geos(shape) {
    if (cache[shape]) return cache[shape];
    const S = SHAPES[shape], B = S.body, z0 = B[0][0], z1 = B[B.length - 1][0], r = S.r;
    const zs = new Set(B.map((b) => b[0]));
    for (const a of [-S.axle, S.axle]) for (const d of [-r - 0.16, -r - 0.02, -r * 0.7, 0, r * 0.7, r + 0.02, r + 0.16]) zs.add(+(a + d).toFixed(3));
    const rings = [...zs].filter((z) => z >= z0 && z <= z1).sort((a, b) => a - b).map((z) => {
      const w = at(B, z, 1), belt = at(B, z, 2), top = at(B, z, 3);
      let yb = 0.26;
      for (const a of [-S.axle, S.axle]) { const d = Math.abs(z - a); if (d < r + 0.08) yb = Math.max(yb, r + Math.sqrt(Math.max(0, (r + 0.09) * (r + 0.09) - d * d))); }
      yb = Math.min(yb, belt - 0.08);
      const half = [[w * 0.82, yb - 0.02], [w * 0.98, yb + 0.06], [w, (yb + belt) / 2 + 0.06], [w * 0.95, belt - 0.02], [w * 0.74, Math.max(belt, top) - 0.01], [w * 0.34, top + 0.02]];
      const ring = [[0, yb - 0.02, z]];
      for (const p of half) ring.push([p[0], p[1], z]);
      ring.push([0, top + 0.03, z]);
      for (let i = half.length - 1; i >= 0; i--) ring.push([-half[i][0], half[i][1], z]);
      return ring;
    });
    const C = S.cab;
    const glass = loft(C.map((c) => [[c[1], c[2], c[0]], [c[4], c[3], c[0]], [0, c[3] + 0.035, c[0]], [-c[4], c[3], c[0]], [-c[1], c[2], c[0]]]), true);
    const roof = loft([C[1], C[2]].map((c) => [[c[4] + 0.015, c[3] - 0.01, c[0]], [c[4] * 0.6, c[3] + 0.04, c[0]], [0, c[3] + 0.055, c[0]], [-c[4] * 0.6, c[3] + 0.04, c[0]], [-c[4] - 0.015, c[3] - 0.01, c[0]]]), false);
    const paint = [loft(rings, true), roof];
    const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    const wf = at(B, z1, 1), wr = at(B, z0, 1), yf = at(B, z1, 2), yr = at(B, z0, 2);
    for (const s of [-1, 1]) {
      paint.push(box(0.2, 0.11, 0.17, s * (C[3][1] + 0.18), C[3][2] + 0.12, C[3][0] - 0.28));
      /* roof pillars */
      for (const [a, b] of [[C[0], C[1]], [C[2], C[3]]]) {
        const ax = s * a[4], bx = s * b[4], dy = b[3] - a[3], dz = b[0] - a[0];
        paint.push(new THREE.BoxGeometry(0.06, 0.05, Math.hypot(dy, dz)).rotateX(-Math.atan2(dy, dz)).translate((ax + bx) / 2, (a[3] + b[3]) / 2, (a[0] + b[0]) / 2));
      }
    }
    const dark = [
      E3D.paint(box(wf * 1.7, 0.16, 0.12, 0, 0.34, z1 - 0.02), 0x0a0b0d),
      E3D.paint(box(wf * 2.05, 0.04, 0.35, 0, 0.23, z1 - 0.14), 0x050506),
      E3D.paint(box(wf * 0.9, 0.12, 0.05, 0, yf - 0.16, z1 + 0.005), 0x08090b),
      E3D.paint(box(wr * 1.7, 0.22, 0.1, 0, 0.42, z0 + 0.01), 0x0a0b0d),
      E3D.paint(box(0.5, 0.13, 0.03, 0, yr - 0.24, z0 - 0.05), 0xe8e8df),
      E3D.paint(box(1.4, 0.24, S.axle * 2 - r * 2.4, 0, 0.3, 0), 0x0c0d10),
    ];
    for (const s of [-1, 1]) {
      dark.push(E3D.paint(new THREE.CylinderGeometry(0.075, 0.075, 0.16, 10).rotateX(Math.PI / 2).translate(s * 0.52, 0.36, z0 - 0.04), 0x9aa1ab));
      dark.push(E3D.paint(box(0.07, 0.09, S.axle * 2 - r * 2.3, s * 0.93, 0.27, 0), 0x101114));
    }
    if (shape === 'hyper' || shape === 'gt') {
      paint.push(box(wr * 2, 0.04, 0.32, 0, yr + 0.22, z0 + 0.2));
      for (const s of [-1, 1]) dark.push(E3D.paint(box(0.05, 0.24, 0.14, s * 0.55, yr + 0.1, z0 + 0.22), 0x0c0d10));
    } else paint.push(box(wr * 1.75, 0.07, 0.18, 0, yr + 0.06, z0 + 0.1));
    if (shape === 'muscle') paint.push(box(0.6, 0.11, 0.9, 0, at(B, 1.2, 3) + 0.03, 1.2));
    const lamps = [], tails = [];
    for (const s of [-1, 1]) lamps.push(box(wf * 0.46, 0.08, 0.09, s * wf * 0.62, yf - 0.03, z1 - 0.015));
    if (shape === 'gt' || shape === 'hyper') tails.push(box(wr * 1.8, 0.055, 0.06, 0, yr - 0.08, z0 - 0.015));
    else for (const s of [-1, 1]) tails.push(box(wr * 0.6, 0.12, 0.06, s * wr * 0.6, yr - 0.1, z0 - 0.015));
    const plain = (list) => { for (const g of list) if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(g.attributes.position.count * 2, 2)); return E3D.mergeGeometries(list); };
    cache[shape] = { paint: plain(paint), glass, dark: E3D.mergeGeometries(dark), lamps: plain(lamps), tails: plain(tails), len: z1 - z0, z0, z1 };
    return cache[shape];
  }

  function wheelGeo(r) {
    const key = 'w' + r;
    if (cache[key]) return cache[key];
    const P = E3D.paint, side = (g) => g.rotateZ(Math.PI / 2);
    const prof = [[r * 0.68, -0.15], [r * 0.9, -0.16], [r, -0.1], [r, 0.1], [r * 0.9, 0.16], [r * 0.68, 0.15]].map((p) => new THREE.Vector2(p[0], p[1]));
    const list = [
      P(side(new THREE.LatheGeometry(prof, 22)), 0x0b0c0e),
      P(side(new THREE.CylinderGeometry(r * 0.69, r * 0.69, 0.22, 22, 1, true)), 0xc9ced8),
      P(side(new THREE.CylinderGeometry(r * 0.45, r * 0.45, 0.18, 18)), 0x2b2e35),
      P(side(new THREE.CylinderGeometry(r * 0.16, r * 0.16, 0.31, 10)), 0xdde2ea),
    ];
    for (let i = 0; i < 5; i++) for (const x of [-0.125, 0.125]) list.push(P(new THREE.BoxGeometry(0.035, r * 0.62, r * 0.13).translate(x, r * 0.38, 0).rotateX((i * Math.PI * 2) / 5), 0xb7bdc8));
    cache[key] = E3D.mergeGeometries(list);
    return cache[key];
  }

  let mats = null;
  function shared() {
    if (mats) return mats;
    const glow = E3D.textures.glow('rgba(255,255,255,1)');
    mats = {
      glass: new THREE.MeshPhysicalMaterial({ color: 0x0a1420, roughness: 0.06, metalness: 0.9, clearcoat: 1, envMapIntensity: 2.2 }),
      dark: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.5 }),
      lamp: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdfefff, emissiveIntensity: 3 }),
      tail: new THREE.MeshStandardMaterial({ color: 0x6a0810, emissive: 0xff1020, emissiveIntensity: 1.4 }),
      brake: new THREE.MeshStandardMaterial({ color: 0xff2030, emissive: 0xff2030, emissiveIntensity: 4 }),
      beam: new THREE.MeshBasicMaterial({ map: glow, color: 0xfff0d0, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12 }),
      blob: new THREE.MeshBasicMaterial({ map: glow, color: 0x000000, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }),
      flame: new THREE.MeshBasicMaterial({ color: 0x66bbff, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }),
      glowTex: glow,
    };
    return mats;
  }

  /* A car model facing +z. */
  MC.buildCar = function (shape, color, underglow) {
    const M = shared(), G = geos(shape), S = SHAPES[shape];
    const paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.28, metalness: 0.65, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.8 });
    const group = new THREE.Group(), body = new THREE.Group();
    group.add(body);
    const add = (g, m, parent, cast) => { const o = new THREE.Mesh(g, m); o.castShadow = !!cast; (parent || body).add(o); return o; };
    add(G.paint, paint, body, true);
    add(G.glass, M.glass);
    add(G.dark, M.dark);
    add(G.lamps, M.lamp);
    const tails = add(G.tails, M.tail);
    const wheels = [], front = [];
    for (const z of [S.axle, -S.axle]) {
      for (const s of [-1, 1]) {
        const n = new THREE.Group();
        n.position.set(s * 0.82, S.r, z);
        group.add(n);
        wheels.push(add(wheelGeo(S.r), M.dark, n, true));
        if (z > 0) front.push(n);
      }
    }
    const flat = (w, d, m, y, z) => { const o = add(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), m, group); o.position.set(0, y, z); o.renderOrder = 2; return o; };
    flat(2.9, G.len * 1.3, M.blob, 0.04, 0);
    flat(8, 15, M.beam, 0.07, G.z1 + 6);
    let under = null;
    if (underglow) under = flat(4.2, G.len * 1.35, new THREE.MeshBasicMaterial({ map: M.glowTex, color: underglow, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -14 }), 0.06, 0);
    const flames = [];
    for (const s of [-1, 1]) {
      const f = add(new THREE.ConeGeometry(0.11, 1.1, 10, 1, true).rotateX(-Math.PI / 2).translate(s * 0.52, 0.36, G.z0 - 0.62), M.flame, body);
      f.visible = false;
      flames.push(f);
    }
    let spin = 0;
    return {
      group, body, shape, length: G.len, rear: G.z0,
      setColor(c) { paint.color.set(c); },
      spin(d) { spin += d / S.r; for (const w of wheels) w.rotation.x = spin; },
      steer(a) { for (const n of front) n.rotation.y = a; },
      brake(on) { tails.material = on ? M.brake : M.tail; },
      nitro(on, t) { for (const f of flames) { f.visible = on; if (on) f.scale.set(1, 1, 0.85 + Math.sin(t * 60) * 0.15); } },
      wear(health) { const k = 1 - health / 100; paint.roughness = 0.28 + k * 0.55; paint.clearcoat = 1 - k; },
      dispose() { paint.dispose(); if (under) under.material.dispose(); },
    };
  };
})();
