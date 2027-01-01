/* Sky Rescue: the "Kestrel 7" rescue helicopter, built from lofted sections */
'use strict';

(function () {
  const THREE = window.THREE, E3D = window.E3D;
  const SR = (window.SR = window.SR || {});

  /* sections: [z, halfWidth, yBottom, yTop], nose first. Returns body and glass */
  function loft(sections, colourOf, isGlass) {
    const N = 40, pos = [], col = [], uv = [], body = [], glass = [];
    const c = new THREE.Color();
    sections.forEach(([z, w, y0, y1], i) => {
      for (let k = 0; k <= N; k++) {
        const a = (k / N) * Math.PI * 2, s = Math.sin(a), co = Math.cos(a);
        const x = w * Math.sign(s) * Math.pow(Math.abs(s), 0.72);
        const y = (y0 + y1) / 2 + ((y1 - y0) / 2) * Math.sign(co) * Math.pow(Math.abs(co), 0.72);
        pos.push(x, y, z);
        uv.push(k / N, i / sections.length);
        c.set(colourOf(z, y, x));
        col.push(c.r, c.g, c.b);
      }
    });
    for (let i = 0; i < sections.length - 1; i++) {
      for (let k = 0; k < N; k++) {
        const a = i * (N + 1) + k, b = a + N + 1;
        const y = (pos[a * 3 + 1] + pos[(b + 1) * 3 + 1]) / 2, z = (pos[a * 3 + 2] + pos[(b + 1) * 3 + 2]) / 2, x = (pos[a * 3] + pos[(b + 1) * 3]) / 2;
        (isGlass && isGlass(z, y, x) ? glass : body).push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
    const full = new THREE.BufferGeometry();
    full.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    full.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    full.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    full.setIndex(body.concat(glass));
    full.computeVertexNormals();
    const part = (list) => { const g = full.clone(); g.setIndex(list); return g; };
    return { body: part(body), glass: glass.length ? part(glass) : null };
  }

  /* a tube between two points */
  function strut(a, b, r, mat) {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), d = vb.clone().sub(va);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 8), mat);
    m.position.copy(va).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    m.castShadow = true;
    return m;
  }

  SR.PAINTS = [
    { name: 'Rescue red', main: 0xc4271f, accent: 0xf2f2ee, price: 0 },
    { name: 'Coast amber', main: 0xe8a317, accent: 0x1c2530, price: 600 },
    { name: 'Deep navy', main: 0x18335e, accent: 0xf5c542, price: 900 },
    { name: 'Glacier white', main: 0xe9edf2, accent: 0x1f8f8a, price: 900 },
  ];

  SR.createHeli = function (paint) {
    const group = new THREE.Group(), tilt = new THREE.Group(), outer = new THREE.Group(), cockpit = new THREE.Group();
    group.add(tilt);
    tilt.add(outer, cockpit);
    const std = (o) => new THREE.MeshStandardMaterial(o);
    const skin = std({ vertexColors: true, roughness: 0.24, metalness: 0.45 });
    const glass = std({ color: 0x12283a, roughness: 0.03, metalness: 0.95, transparent: true, opacity: 0.82 });
    const dark = std({ color: 0x1a1c21, roughness: 0.55, metalness: 0.5 });
    const alloy = std({ color: 0xaab2bc, roughness: 0.3, metalness: 0.85 });
    const blade = std({ color: 0x24272d, roughness: 0.4, metalness: 0.4 });
    const tip = std({ color: 0xf2c531, roughness: 0.4, metalness: 0.3 });
    const put = (parent, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
    const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

    let shells = [];
    function buildShell(p) {
      for (const m of shells) { outer.remove(m); m.geometry.dispose(); }
      const main = p.main, acc = p.accent;
      const colour = (z, y) => (y < 0.95 ? acc : y < 1.2 && z > -2 ? 0x15171c : z < -4.4 && z > -5.1 ? acc : main);
      const cab = loft([
        [3.9, 0.03, 1.25, 1.33], [3.75, 0.32, 1.0, 1.6], [3.4, 0.68, 0.82, 1.98], [2.9, 0.96, 0.72, 2.34], [2.3, 1.1, 0.68, 2.62],
        [1.6, 1.16, 0.66, 2.74], [0.6, 1.18, 0.66, 2.78], [-0.4, 1.16, 0.68, 2.78], [-1.2, 1.0, 0.8, 2.68], [-1.9, 0.62, 1.15, 2.42],
        [-2.6, 0.36, 1.45, 2.2], [-4.0, 0.26, 1.65, 2.17], [-5.8, 0.18, 1.82, 2.18], [-6.6, 0.12, 1.92, 2.2], [-6.75, 0.02, 2.02, 2.1],
      ], colour, (z, y, x) => (z > 1.55 && y > 1.55 && Math.abs(x) > 0.06 && y < 2.62) || (z > 2.9 && y > 1.5 && Math.abs(x) > 0.06) || (z > -0.7 && z < 1.3 && y > 1.6 && y < 2.35 && Math.abs(x) > 0.9));
      const cowl = loft([[1.15, 0.05, 2.72, 2.82], [0.9, 0.55, 2.66, 3.22], [0.1, 0.68, 2.66, 3.34], [-1.1, 0.6, 2.55, 3.24], [-2.1, 0.32, 2.3, 2.86], [-2.6, 0.05, 2.2, 2.4]], () => main);
      shells = [put(outer, cab.body, skin), put(outer, cab.glass, glass), put(outer, cowl.body, skin)];
      trimMat.color.set(acc);
      finMat.color.set(main);
    }
    const trimMat = std({ color: 0xffffff, roughness: 0.3, metalness: 0.4 });
    const finMat = std({ color: 0xc4271f, roughness: 0.24, metalness: 0.45 });

    /* engine intakes and exhausts */
    for (const s of [-1, 1]) {
      put(outer, new THREE.CylinderGeometry(0.22, 0.22, 0.12, 14).rotateX(Math.PI / 2), dark, s * 0.38, 3.0, 0.92);
      put(outer, new THREE.TorusGeometry(0.22, 0.04, 8, 16), alloy, s * 0.38, 3.0, 0.98);
      put(outer, new THREE.CylinderGeometry(0.17, 0.2, 0.7, 12, 1, true).rotateX(Math.PI / 2 - 0.12), dark, s * 0.4, 2.98, -1.95);
      /* door frames and handles */
      for (const z of [1.38, 0.28, -0.82]) put(outer, box(0.03, 1.5, 0.05), dark, s * 1.185, 1.72, z);
      put(outer, box(0.04, 0.06, 0.22), alloy, s * 1.2, 1.45, 0.45);
      put(outer, box(0.03, 0.06, 2.2), dark, s * 1.2, 2.47, 0.25);
      /* step and stabiliser with end plate */
      put(outer, box(1.15, 0.06, 0.5), finMat, s * 0.74, 2.02, -4.9);
      put(outer, box(0.06, 0.55, 0.55), trimMat, s * 1.32, 2.05, -4.9);
      /* skids */
      const pts = [[s * 1.12, 0.07, -1.7], [s * 1.12, 0.07, 1.9], [s * 1.12, 0.22, 2.35], [s * 1.12, 0.44, 2.55]];
      for (let i = 0; i < 3; i++) outer.add(strut(pts[i], pts[i + 1], 0.07, dark));
      for (const z of [-1.0, 1.25]) {
        outer.add(strut([s * 1.12, 0.09, z], [s * 0.86, 0.55, z], 0.06, dark));
        outer.add(strut([s * 0.86, 0.55, z], [s * 0.35, 0.82, z], 0.06, dark));
      }
    }
    /* tail fin */
    const fin = new THREE.Shape();
    fin.moveTo(-5.7, 2.05); fin.lineTo(-6.55, 3.85); fin.lineTo(-7.1, 3.9); fin.lineTo(-6.85, 2.15); fin.lineTo(-6.55, 1.25); fin.lineTo(-6.15, 1.3); fin.lineTo(-6.05, 1.95);
    put(outer, new THREE.ExtrudeGeometry(fin, { depth: 0.1, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 }).rotateY(-Math.PI / 2).translate(0.05, 0, 0), finMat);
    /* nose pitot, belly antenna, camera ball, winch arm */
    outer.add(strut([0.25, 1.05, 3.6], [0.25, 1.05, 4.15], 0.02, alloy));
    outer.add(strut([0, 0.7, -0.9], [0, 0.35, -1.25], 0.015, dark));
    put(outer, new THREE.SphereGeometry(0.19, 14, 10), dark, 0, 0.66, 2.75);
    outer.add(strut([-1.05, 2.45, 0.6], [-1.65, 2.72, 0.6], 0.07, alloy));
    outer.add(strut([-1.05, 2.0, 0.6], [-1.65, 2.72, 0.6], 0.045, alloy));
    put(outer, new THREE.CylinderGeometry(0.16, 0.16, 0.34, 12).rotateX(Math.PI / 2), trimMat, -1.65, 2.72, 0.6);

    /* ---- main rotor ---- */
    const rotor = new THREE.Group();
    rotor.position.set(0, 3.66, 0);
    tilt.add(rotor);
    outer.add(strut([0, 3.2, 0], [0, 3.7, 0], 0.11, alloy));
    put(rotor, new THREE.CylinderGeometry(0.28, 0.32, 0.16, 16), dark);
    put(rotor, new THREE.SphereGeometry(0.17, 12, 8), alloy, 0, 0.1, 0);
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group();
      arm.rotation.y = (i * Math.PI) / 2;
      rotor.add(arm);
      put(arm, box(0.8, 0.07, 0.14), alloy, 0.6, 0, 0);
      const b = new THREE.Group();
      b.rotation.z = -0.018;
      b.rotation.x = 0.06;
      arm.add(b);
      put(b, box(4.5, 0.04, 0.36), blade, 3.2, 0, 0);
      put(b, box(0.5, 0.042, 0.36), tip, 5.7, 0, 0);
    }
    const discTex = E3D.canvasTex(256, 256, (g) => {
      g.translate(128, 128);
      for (let i = 0; i < 4; i++) {
        for (let k = 0; k < 14; k++) {
          g.fillStyle = `rgba(30,34,40,${0.2 * (1 - k / 14)})`;
          g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 124, (i * Math.PI) / 2 + k * 0.05, (i * Math.PI) / 2 + (k + 1) * 0.05); g.fill();
        }
      }
      g.strokeStyle = 'rgba(242,197,49,.45)';
      g.lineWidth = 7;
      g.beginPath(); g.arc(0, 0, 117, 0, 7); g.stroke();
    });
    const discMat = new THREE.MeshBasicMaterial({ map: discTex, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(6, 40).rotateX(-Math.PI / 2), discMat);
    disc.position.y = 3.68;
    tilt.add(disc);

    /* ---- tail rotor ---- */
    const tail = new THREE.Group();
    tail.position.set(0.22, 2.35, -6.55);
    tilt.add(tail);
    put(tail, new THREE.CylinderGeometry(0.09, 0.09, 0.2, 10).rotateZ(Math.PI / 2), alloy);
    for (let i = 0; i < 2; i++) put(tail, box(0.04, 1.9, 0.14).rotateX((i * Math.PI) / 2), blade);

    /* ---- navigation lights and searchlight ---- */
    const lamp = (colour, x, y, z, r) => {
      const m = std({ color: colour, emissive: colour, emissiveIntensity: 1.5 });
      put(tilt, new THREE.SphereGeometry(r || 0.07, 8, 6), m, x, y, z);
      return m;
    };
    lamp(0xff2030, 1.34, 2.38, -4.9);
    lamp(0x20ff60, -1.34, 2.38, -4.9);
    const strobe = lamp(0xffffff, 0, 3.98, -6.9, 0.09);
    const beacon = lamp(0xff3020, 0, 0.62, -0.4, 0.1);
    const spot = new THREE.SpotLight(0xeaf4ff, 0, 160, 0.3, 0.5, 0.9);
    spot.position.set(0, 0.6, 2.6);
    spot.target.position.set(0, -30, 20);
    tilt.add(spot, spot.target);
    const shaftMat = new THREE.MeshBasicMaterial({ color: 0xcfe6ff, transparent: true, opacity: 0.055, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const shaft = new THREE.Mesh(new THREE.ConeGeometry(9, 36, 20, 1, true).translate(0, -18, 0), shaftMat);
    shaft.position.copy(spot.position);
    shaft.rotation.x = -Math.atan2(20, 30);
    shaft.visible = false;
    tilt.add(shaft);

    /* ---- cockpit interior (pilot seat on the right side, x < 0) ---- */
    const panelCanvas = document.createElement('canvas');
    panelCanvas.width = 512;
    panelCanvas.height = 160;
    const panelTex = new THREE.CanvasTexture(panelCanvas);
    panelTex.colorSpace = THREE.SRGBColorSpace;
    const inner = std({ color: 0x17191d, roughness: 0.8 });
    const screen = new THREE.MeshBasicMaterial({ map: panelTex, toneMapped: false });
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 0.42), screen);
    panel.position.set(-0.28, 1.5, 2.545);
    panel.rotation.set(0.25, Math.PI, 0, 'YXZ');
    cockpit.add(panel);
    put(cockpit, box(2.0, 0.5, 0.3), inner, 0, 1.38, 2.75);
    put(cockpit, box(2.05, 0.07, 0.55), inner, 0, 1.76, 2.75);
    put(cockpit, box(0.34, 0.5, 1.2), inner, 0, 0.98, 2.0);
    put(cockpit, box(2.1, 0.08, 2.6), inner, 0, 0.72, 1.6);
    for (const s of [-1, 1]) {
      cockpit.add(strut([s * 0.98, 1.7, 2.9], [s * 0.82, 2.72, 1.75], 0.028, inner));
      cockpit.add(strut([s * 1.1, 1.3, 1.4], [s * 1.08, 2.72, 1.35], 0.04, inner));
      put(cockpit, box(0.1, 0.55, 2.2), inner, s * 1.12, 1.05, 1.6);
    }
    cockpit.add(strut([0, 1.75, 2.98], [0, 2.75, 1.8], 0.018, inner));
    cockpit.add(strut([-0.85, 2.73, 1.75], [0.85, 2.73, 1.75], 0.05, inner));
    put(cockpit, box(0.7, 0.07, 0.8), inner, 0, 2.76, 1.4);
    cockpit.add(strut([-0.45, 0.75, 2.05], [-0.45, 1.25, 1.95], 0.025, alloy));
    put(cockpit, new THREE.SphereGeometry(0.05, 10, 8), dark, -0.45, 1.27, 1.945);
    for (const x of [-0.6, -0.3]) put(cockpit, box(0.17, 0.16, 0.62), std({ color: 0x2c3a2c, roughness: 0.9 }), x, 1.0, 1.72);
    cockpit.visible = false;
    /* pilot seen through the glass */
    const pilot = E3D.models.human({ shirt: 0xd8641c, pants: 0x2a2f3a, hat: 0xeeeeee });
    pilot.group.remove(pilot.shadow);
    pilot.group.position.set(-0.45, 0.62, 1.75);
    pilot.animate(1, { mode: 'sit', speed: 0 });
    outer.add(pilot.group);

    buildShell(paint);
    let angle = 0;
    return {
      group, tilt, outer, cockpit, spot, disc, rotor,
      /* narrow screens get a narrower instrument panel */
      fitPanel(portrait) { panel.scale.x = portrait ? 0.62 : 1; panel.position.x = portrait ? -0.42 : -0.28; },
      setPaint: buildShell,
      setCockpit(on) { outer.visible = !on; cockpit.visible = on; },
      light(on) { spot.intensity = on ? 260 : 0; shaft.visible = on; },
      /* rpm 0..1 */
      animate(dt, rpm, time) {
        angle += dt * rpm * 31;
        rotor.rotation.y = angle;
        tail.rotation.x = angle * 1.7;
        discMat.opacity = E3D.smooth(0.35, 1, rpm) * 0.85;
        disc.visible = rotor.visible;
        disc.rotation.y = angle * 0.13;
        strobe.emissiveIntensity = time % 1.1 < 0.08 ? 9 : 0.1;
        beacon.emissiveIntensity = time % 1.3 < 0.18 ? 6 : 0.15;
      },
      /* o: {alt, speed, fuel, pitch, roll, heading, vs} */
      panel(o) {
        const g = panelCanvas.getContext('2d');
        g.fillStyle = '#0a0c10';
        g.fillRect(0, 0, 512, 160);
        g.save();
        g.beginPath(); g.rect(186, 8, 140, 144); g.clip();
        g.translate(256, 80); g.rotate(-o.roll);
        const p = o.pitch * 120;
        g.fillStyle = '#2d6fb8'; g.fillRect(-150, -200 + p, 300, 200);
        g.fillStyle = '#7a532c'; g.fillRect(-150, p, 300, 200);
        g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(-150, p); g.lineTo(150, p); g.stroke();
        g.restore();
        g.strokeStyle = '#ffd24a'; g.lineWidth = 4; g.beginPath(); g.moveTo(222, 80); g.lineTo(244, 80); g.lineTo(256, 90); g.lineTo(268, 80); g.lineTo(290, 80); g.stroke();
        g.textAlign = 'center';
        const dial = (x, y, label, value) => {
          g.strokeStyle = '#3f4b5c'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 34, 0, 7); g.stroke();
          g.fillStyle = '#8fa2bb'; g.font = '600 12px system-ui'; g.fillText(label, x, y - 12);
          g.fillStyle = '#8dffb0'; g.font = '800 22px system-ui'; g.fillText(value, x, y + 12);
        };
        dial(50, 42, 'ALT m', Math.round(o.alt));
        dial(136, 42, 'km/h', Math.round(o.speed * 3.6));
        dial(376, 42, 'HDG', Math.round((((-o.heading * 180) / Math.PI) % 360 + 540) % 360));
        dial(462, 42, 'V/S', o.vs.toFixed(1));
        dial(50, 118, 'FUEL %', Math.round(o.fuel));
        dial(136, 118, 'HULL %', Math.round(o.hull));
        dial(376, 118, 'RPM %', Math.round(o.rpm * 100));
        dial(462, 118, 'LOAD', o.load);
        panelTex.needsUpdate = true;
      },
    };
  };
})();
