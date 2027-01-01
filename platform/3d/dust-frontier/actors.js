/* Dust Frontier: horse, deer and cattle models, and western dress for people */
'use strict';

(function () {
  const THREE = window.THREE, E3D = window.E3D;
  const DF = window.DF;
  const { paint, mergeGeometries, lerp } = E3D;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });

  const KINDS = {
    horse: { coat: 0x7a4326, mane: 0x1c110b, leg: 1.1, len: 1.5, girth: 0.37, neck: 0.85, head: 0.52, saddle: true },
    deer: { coat: 0xa87449, mane: 0x6e4a30, leg: 0.8, len: 0.95, girth: 0.23, neck: 0.55, head: 0.3, antlers: true },
    cow: { coat: 0xe6dccb, mane: 0x4a2f22, leg: 0.7, len: 1.45, girth: 0.46, neck: 0.4, head: 0.46, horns: true, patches: true },
  };

  const ball = (r, x, y, z, sx, sy, sz, c) => paint(new THREE.SphereGeometry(r, 12, 9).scale(sx, sy, sz).translate(x, y, z), c);
  const box = (w, h, d, x, y, z, c, rx) => paint(new THREE.BoxGeometry(w, h, d).rotateX(rx || 0).translate(x, y, z), c);
  const tube = (r0, r1, len, c) => paint(new THREE.CylinderGeometry(r0, r1, len, 8).translate(0, -len / 2, 0), c);

  /* faces +z, origin on the ground */
  function animal(kind, coatColour) {
    const k = KINDS[kind], coat = coatColour === undefined ? k.coat : coatColour;
    const dark = new THREE.Color(coat).multiplyScalar(0.72).getHex();
    const group = new THREE.Group(), rig = new THREE.Group();
    group.add(rig);
    const add = (parent, list) => { const m = new THREE.Mesh(mergeGeometries(list), mat); m.castShadow = true; parent.add(m); return m; };
    const node = (parent, x, y, z) => { const n = new THREE.Group(); n.position.set(x, y, z); parent.add(n); return n; };
    const G = k.girth, L = k.len;
    const body = node(rig, 0, k.leg + G * 0.6, 0);
    const trunk = [
      ball(G, 0, 0, L * 0.27, 0.95, 1.05, 1.15, coat),
      ball(G, 0, 0.02, -L * 0.28, 1, 1.05, 1.15, coat),
      paint(new THREE.CylinderGeometry(G * 0.92, G * 0.94, L * 0.55, 12).rotateX(Math.PI / 2), coat),
    ];
    if (k.patches) trunk.push(ball(G * 0.6, G * 0.5, 0.05, 0.1, 0.9, 1, 1.4, k.mane), ball(G * 0.5, -G * 0.6, 0.1, -0.35, 0.9, 1, 1.2, k.mane));
    if (k.saddle) {
      trunk.push(box(G * 1.9, 0.05, 0.62, 0, G * 1.01, 0.04, 0x8a2f25), box(0.46, 0.09, 0.52, 0, G * 1.08, 0.04, 0x4a2a16), box(0.4, 0.16, 0.08, 0, G * 1.18, -0.22, 0x4a2a16), box(0.1, 0.2, 0.08, 0, G * 1.18, 0.28, 0x3a2010));
      for (const s of [-1, 1]) trunk.push(box(0.04, 0.6, 0.06, s * G * 0.98, G * 0.35, 0.08, 0x3a2010), box(0.08, 0.06, 0.18, s * G * 1.02, 0.03, 0.08, 0x9a9a9a), box(0.14, 0.34, 0.4, s * G * 1.05, G * 0.5, -0.4, 0x5a3418));
    }
    add(body, trunk);
    const neck = node(body, 0, G * 0.35, L * 0.42);
    const nl = k.neck;
    add(neck, [
      paint(new THREE.CylinderGeometry(G * 0.34, G * 0.62, nl, 10).translate(0, nl / 2, 0), coat),
      box(0.05, nl, 0.1, 0, nl * 0.52, -G * 0.5, k.mane, 0.14),
    ]);
    const head = node(neck, 0, nl, 0);
    const hl = k.head;
    const headList = [
      ball(hl * 0.27, 0, 0.02, 0.02, 0.85, 1, 1, coat),
      paint(new THREE.CylinderGeometry(hl * 0.15, hl * 0.25, hl * 0.75, 9).rotateX(Math.PI / 2).translate(0, -0.01, hl * 0.4), coat),
      ball(hl * 0.16, 0, -0.01, hl * 0.76, 1, 1, 0.8, dark),
    ];
    for (const s of [-1, 1]) {
      headList.push(paint(new THREE.ConeGeometry(hl * 0.08, hl * 0.3, 6).rotateZ(-s * 0.3).translate(s * hl * 0.17, hl * 0.32, -0.04), dark));
      headList.push(ball(hl * 0.05, s * hl * 0.22, hl * 0.06, hl * 0.17, 1, 1, 1, 0x0c0806));
      if (k.horns) headList.push(paint(new THREE.ConeGeometry(0.04, 0.34, 6).rotateZ(-s * 1.15).translate(s * 0.22, 0.14, 0), 0xe8dcb8));
      if (k.antlers) {
        headList.push(box(0.035, 0.46, 0.035, s * 0.12, 0.31, -0.06, 0xd9c49a), box(0.03, 0.24, 0.03, s * 0.12, 0.4, 0.05, 0xd9c49a, 0.8), box(0.03, 0.2, 0.03, s * 0.12, 0.52, -0.13, 0xd9c49a, -0.7));
      }
    }
    if (k.saddle) headList.push(box(0.05, 0.24, 0.12, 0, hl * 0.3, 0.02, k.mane), box(hl * 0.48, 0.035, 0.04, 0, -0.01, hl * 0.48, 0x3a2010));
    add(head, headList);
    const tail = node(body, 0, G * 0.4, -L * 0.55);
    add(tail, [kind === 'deer' ? ball(0.09, 0, 0, -0.06, 1, 1.4, 0.8, 0xf4eee2) : tube(0.07, kind === 'cow' ? 0.03 : 0.16, kind === 'cow' ? 0.8 : 0.9, kind === 'cow' ? dark : k.mane)]);
    const legs = [];
    const half = k.leg * 0.5;
    for (const z of [L * 0.34, -L * 0.36]) {
      for (const s of [-1, 1]) {
        const hip = node(body, s * G * 0.55, -G * 0.35, z);
        add(hip, [tube(G * 0.33, G * 0.19, half + 0.08, coat)]);
        const knee = node(hip, 0, -half, 0);
        add(knee, [tube(G * 0.19, G * 0.13, half * 0.95, dark), ball(G * 0.19, 0, 0, 0, 1, 1, 1, coat), box(G * 0.34, 0.1, G * 0.4, 0, -(k.leg * 0.5 + G * 0.6 - G * 0.35) + 0.05, 0.02, 0x17110d)]);
        legs.push({ hip, knee, front: z > 0, side: s });
      }
    }
    /* the hips sit lower than the body centre: make the hooves touch the ground */
    const drop = body.position.y - G * 0.35 - k.leg;
    body.position.y -= drop;
    const baseY = body.position.y;
    neck.rotation.x = 0.65;
    head.rotation.x = -0.3;
    let phase = 0, graze = 0, fall = 0;

    function animate(dt, speed, state) {
      const st = state || {};
      fall = lerp(fall, st.down ? 1 : 0, 1 - Math.exp(-dt * 5));
      rig.rotation.z = fall * Math.PI / 2;
      rig.position.set(fall * baseY, fall * G, 0);
      const gallop = speed > 7, moving = speed > 0.2 && !st.down;
      phase += dt * (gallop ? 8 + speed * 0.35 : 2 + speed * 1.7);
      const t = 1 - Math.exp(-dt * 14);
      legs.forEach((leg, i) => {
        let off;
        if (gallop) off = (leg.front ? Math.PI : 0) + leg.side * 0.35;
        else if (speed > 3.5) off = (i === 0 || i === 3 ? 0 : Math.PI);
        else off = [0, Math.PI, Math.PI * 1.5, Math.PI * 0.5][i];
        const amp = moving ? (gallop ? 0.85 : speed > 3.5 ? 0.6 : 0.38) : 0;
        let hx = -Math.sin(phase + off) * amp;
        let kx = moving ? Math.max(0, Math.cos(phase + off)) * (gallop ? 1.5 : 0.9) : 0;
        if (st.jump) { hx = leg.front ? -1.1 : 0.7; kx = leg.front ? 1.8 : 0.4; }
        if (!leg.front) kx = -kx * 0.6;
        leg.hip.rotation.x += (hx - leg.hip.rotation.x) * t;
        leg.knee.rotation.x += (kx - leg.knee.rotation.x) * t;
      });
      body.position.y = baseY + (moving ? Math.abs(Math.sin(phase)) * (gallop ? 0.14 : 0.04) : 0);
      body.rotation.x = moving && gallop ? Math.sin(phase + 0.8) * 0.07 : 0;
      graze = lerp(graze, st.graze && !moving ? 1 : 0, 1 - Math.exp(-dt * 3));
      neck.rotation.x = 0.65 + graze * 1.45 + (moving ? Math.sin(phase * (gallop ? 1 : 2)) * 0.08 + (gallop ? 0.35 : 0) : 0);
      head.rotation.x = -0.3 + graze * 0.25;
      tail.rotation.x = 0.35 + (moving ? Math.min(1.1, speed * 0.08) : 0);
      tail.rotation.z = Math.sin(phase * 0.5) * 0.14;
    }
    animate(1, 0);
    return { group, kind, animate, seat: baseY + G * 1.12 };
  }

  /* wide-brimmed hat, vest and neckerchief over the engine's figure */
  function westerner(opts) {
    const o = opts || {};
    const h = E3D.models.human(Object.assign({ shoes: 0x3a2416 }, o, { hat: null }));
    const list = [];
    if (o.hat !== null && o.hat !== undefined) {
      list.push(paint(new THREE.CylinderGeometry(0.24, 0.24, 0.018, 18).scale(1, 1, 1.08).translate(0, 0.208, 0), o.hat));
      list.push(paint(new THREE.CylinderGeometry(0.095, 0.122, 0.13, 14).translate(0, 0.275, 0), o.hat));
      list.push(paint(new THREE.CylinderGeometry(0.124, 0.124, 0.03, 14).translate(0, 0.23, 0), 0x2a1a10));
    }
    if (o.mask !== undefined) list.push(paint(new THREE.BoxGeometry(0.17, 0.085, 0.03).translate(0, 0.055, 0.112), o.mask));
    if (o.beard !== undefined) list.push(paint(new THREE.SphereGeometry(0.075, 10, 8).scale(1.1, 1.2, 0.6).translate(0, 0.02, 0.08), o.beard));
    if (list.length) { const m = new THREE.Mesh(mergeGeometries(list), mat); m.castShadow = true; h.head.add(m); }
    return h;
  }

  Object.assign(DF, { animal, westerner });
})();
