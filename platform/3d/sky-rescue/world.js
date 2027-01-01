/* Sky Rescue: the Halcyon Isles - terrain, sea, city, ships and landmarks */
'use strict';

(function () {
  const THREE = window.THREE, E3D = window.E3D;
  const SR = (window.SR = window.SR || {});
  const { clamp, lerp, smooth, rng } = E3D;

  /* ---------------- height field ---------------- */
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  function noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y);
    let fx = x - i, fy = y - j;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    return lerp(lerp(hash(i, j), hash(i + 1, j), fx), lerp(hash(i, j + 1), hash(i + 1, j + 1), fx), fy);
  }
  const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.13, y * 2.13) * 0.28 + noise(x * 4.7, y * 4.7) * 0.17;

  const ISLANDS = [
    { name: 'Meridian', x: 0, z: 0, r: 540, base: 9, peak: 0, city: true },
    { name: 'Mount Varga', x: -1150, z: -900, r: 680, base: 12, peak: 235 },
    { name: 'Ember Isle', x: 1150, z: -650, r: 500, base: 16, peak: 75 },
    { name: 'Lantern Rock', x: 900, z: 850, r: 150, base: 14, peak: 12 },
    { name: 'The Cays', x: -950, z: 950, r: 300, base: 7, peak: 42 },
  ];
  /* level ground for pads and the city */
  const FLATS = [
    { x: 0, z: 0, r: 330, y: 6, blend: 110 },
    { x: -260, z: 250, r: 55, y: 6, blend: 60 },
    { x: 900, z: 850, r: 34, y: 20, blend: 45 },
    { x: -870, z: -650, r: 28, y: 48, blend: 50 },
    { x: 1010, z: -480, r: 34, y: 20, blend: 60 },
    { x: -1080, z: -830, r: 14, y: 168, blend: 30 },
    { x: -1240, z: -720, r: 16, y: 92, blend: 35 },
  ];
  function rawHeight(x, z) {
    let h = -14;
    for (const s of ISLANDS) {
      const dx = x - s.x, dz = z - s.z;
      if (Math.abs(dx) > s.r * 1.4 || Math.abs(dz) > s.r * 1.4) continue;
      const d = Math.hypot(dx, dz) / s.r + (fbm(x * 0.006, z * 0.006) - 0.5) * 0.45;
      if (d >= 1.15) continue;
      const land = smooth(1.08, 0.72, d);
      let y = -14 + land * (14 + s.base * (0.5 + fbm(x * 0.012, z * 0.012)));
      if (s.peak) {
        const m = Math.pow(clamp(1 - d / 0.92, 0, 1), 1.45);
        const ridge = 1 - Math.abs(noise(x * 0.011, z * 0.011) * 2 - 1);
        y += s.peak * m * (0.72 + ridge * 0.34 + fbm(x * 0.03, z * 0.03) * 0.16);
      }
      if (y > h) h = y;
    }
    return h;
  }
  function height(x, z) {
    let h = rawHeight(x, z);
    for (const f of FLATS) {
      const d = Math.hypot(x - f.x, z - f.z);
      if (d < f.r + f.blend) h = lerp(h, f.y, smooth(f.r + f.blend, f.r, d));
    }
    return h;
  }

  /* ---------------- world object ---------------- */
  SR.createWorld = function (game) {
    const scene = game.scene, env = game.environment;
    const low = game.touch;
    const world = { height, islands: ISLANDS, pads: {}, ships: {}, solids: new E3D.Colliders(48), extent: 2300 };
    const R = rng(77);
    const std = (o) => new THREE.MeshStandardMaterial(o);

    /* ---- terrain ---- */
    const detail = E3D.canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#d4d4d4';
      g.fillRect(0, 0, w, h);
      const r = rng(9);
      for (let i = 0; i < 2600; i++) { const v = 150 + r() * 105 | 0; g.fillStyle = `rgba(${v},${v},${v},.6)`; g.beginPath(); g.ellipse(r() * w, r() * h, 1 + r() * 5, 1 + r() * 4, r() * 3, 0, 7); g.fill(); }
    });
    const terrainMat = std({ vertexColors: true, map: detail, roughness: 0.95, metalness: 0 });
    const col = new THREE.Color(), tmp = new THREE.Color();
    function colourAt(x, y, z, slope) {
      const n = fbm(x * 0.03, z * 0.03);
      if (y < 2.6) col.set(0xcdb68a).lerp(tmp.set(0x8c7c5c), clamp(-y / 6, 0, 1));
      else {
        col.set(0x55773a).lerp(tmp.set(0x2f4d28), smooth(0.4, 0.62, n)).lerp(tmp.set(0x8a8a4c), smooth(0.6, 0.75, noise(x * 0.012, z * 0.012)) * 0.6);
        col.lerp(tmp.set(0x77706a).offsetHSL(0, 0, (n - 0.5) * 0.14), Math.max(smooth(0.55, 1.0, slope), smooth(110, 160, y + n * 30)));
        col.lerp(tmp.set(0xeef2f6), smooth(165, 188, y + n * 24) * smooth(1.9, 1.0, slope));
        if (Math.hypot(x, z) < 315) col.set(0x8d8f8c);
      }
      return col;
    }
    for (const s of ISLANDS) {
      const size = s.r * 2.7, n = Math.round(size / (low ? 11 : 8));
      const g = new THREE.PlaneGeometry(size, size, n, n).rotateX(-Math.PI / 2).translate(s.x, 0, s.z);
      const p = g.attributes.position, colors = new Float32Array(p.count * 3), uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i), y = height(x, z);
        p.setY(i, y);
        const slope = Math.hypot(height(x + 4, z) - height(x - 4, z), height(x, z + 4) - height(x, z - 4)) / 8;
        colourAt(x, y, z, slope);
        colors.set([col.r, col.g, col.b], i * 3);
        uv.setXY(i, x / 22, z / 22);
      }
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      /* drop the faces that are entirely deep under water */
      const idx = g.index.array, keep = [];
      for (let i = 0; i < idx.length; i += 3) if (Math.max(p.getY(idx[i]), p.getY(idx[i + 1]), p.getY(idx[i + 2])) > -13) keep.push(idx[i], idx[i + 1], idx[i + 2]);
      g.setIndex(keep);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, terrainMat);
      m.receiveShadow = true;
      scene.add(m);
    }

    /* ---- sea: depth map drives shallow colour and surf ---- */
    const DN = 512, DS = 5200;
    const depth = new Uint8Array(DN * DN * 4);
    for (let j = 0; j < DN; j++) {
      for (let i = 0; i < DN; i++) {
        const h = height((i / DN - 0.5) * DS, (j / DN - 0.5) * DS);
        depth.set([clamp((h + 12) / 14, 0, 1) * 255, 0, 0, 255], (j * DN + i) * 4);
      }
    }
    const depthTex = new THREE.DataTexture(depth, DN, DN);
    depthTex.magFilter = depthTex.minFilter = THREE.LinearFilter;
    depthTex.needsUpdate = true;
    const seaU = { seaTime: { value: 0 }, rough: { value: 0.35 }, waves: { value: E3D.textures.waterNormal() }, depthMap: { value: depthTex } };
    const seaMat = std({ color: 0x0c3a55, roughness: 0.16, metalness: 0.25, envMapIntensity: 1.1 });
    seaMat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, seaU);
      sh.vertexShader = 'varying vec3 seaPos;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n seaPos = (modelMatrix * vec4(position,1.0)).xyz;');
      sh.fragmentShader = 'uniform float seaTime, rough; uniform sampler2D waves, depthMap; varying vec3 seaPos;\n' + sh.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>
          float shallow = texture2D(depthMap, seaPos.xz / ${DS}.0 + 0.5).r;
          if (abs(seaPos.x) > ${DS / 2}.0 || abs(seaPos.z) > ${DS / 2}.0) shallow = 0.0;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03,0.30,0.30), smoothstep(0.05, 0.75, shallow));
          float ripple = texture2D(waves, seaPos.xz * 0.043 + seaTime * 0.02).r;
          float surf = smoothstep(0.72, 0.83, shallow) * (1.0 - smoothstep(0.9, 0.98, shallow));
          float foam = surf * smoothstep(0.35, 0.75, ripple + 0.25 * sin(shallow * 70.0 - seaTime * 2.0));
          float caps = smoothstep(0.7, 1.0, rough) * smoothstep(0.72, 0.9, texture2D(waves, seaPos.xz * 0.011 - seaTime * 0.015).g);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75,0.8,0.82), clamp(foam + caps * 0.6, 0.0, 1.0));`)
        .replace('#include <normal_fragment_maps>', `{
          vec2 a = texture2D(waves, seaPos.xz * 0.019 + vec2(seaTime * 0.021, seaTime * 0.013)).xy * 2.0 - 1.0;
          vec2 b = texture2D(waves, seaPos.zx * 0.071 - vec2(seaTime * 0.037, seaTime * 0.011)).xy * 2.0 - 1.0;
          vec2 c = texture2D(waves, seaPos.xz * 0.0043 + seaTime * 0.006).xy * 2.0 - 1.0;
          float fade = 1.0 / (1.0 + length(vViewPosition) * 0.0022);
          vec2 s = ((a * 0.6 + b * 0.35) * fade + c * 0.45) * (0.25 + rough);
          normal = normalize((viewMatrix * vec4(s.x, 1.0, s.y, 0.0)).xyz);
        }`);
    };
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), seaMat);
    scene.add(sea);

    /* ---- forests ---- */
    const treeGeo = E3D.mergeGeometries([
      E3D.paint(new THREE.CylinderGeometry(0.25, 0.4, 2.4, 5).translate(0, 1.2, 0), 0x4a3524),
      E3D.paint(new THREE.ConeGeometry(2.6, 4.2, 7).translate(0, 3.8, 0), 0x2c4a26),
      E3D.paint(new THREE.ConeGeometry(2.0, 3.6, 7).translate(0, 5.6, 0), 0x355a2c),
      E3D.paint(new THREE.ConeGeometry(1.3, 3.0, 7).translate(0, 7.3, 0), 0x3f6832),
    ]);
    const treeMat = std({ vertexColors: true, roughness: 0.9 });
    for (const s of ISLANDS) {
      const chunks = [[], [], [], []];
      const want = Math.round(s.r * s.r * (s.name === 'Ember Isle' ? 0.008 : 0.0035) * (low ? 0.55 : 1));
      for (let i = 0; i < want; i++) {
        const a = R() * Math.PI * 2, d = Math.sqrt(R()) * s.r * 1.05;
        const x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d, y = height(x, z);
        if (y < 3.5 || y > 130 || Math.hypot(x, z) < 340 || noise(x * 0.015, z * 0.015) < 0.38) continue;
        if (FLATS.some((f) => Math.hypot(x - f.x, z - f.z) < f.r + 12)) continue;
        chunks[(x > s.x ? 1 : 0) + (z > s.z ? 2 : 0)].push({ x, y: y - 0.3, z, s: 0.6 + R() * 0.65, ry: R() * 6, color: new THREE.Color().setHSL(0.25 + R() * 0.08, 0.15, 0.7 + R() * 0.3) });
      }
      for (const c of chunks) if (c.length) E3D.instances(scene, treeGeo, treeMat, c, { noCast: low });
    }

    /* ---- city ---- */
    const batch = new E3D.Batch(200);
    const styles = ['glass', 'teal', 'bronze', 'dark', 'office', 'brick', 'stucco', 'pastel'];
    const walls = styles.map((s, i) => {
      const t = E3D.textures.facade(s, 5 + i);
      const m = std({ map: t.map, emissive: 0xffffff, emissiveMap: t.glow, emissiveIntensity: 0, roughness: t.rough, metalness: t.metal });
      env.nightMaterial(m, 1.25, 0);
      return m;
    });
    const roof = std({ color: 0x4d5158, roughness: 0.9 });
    const road = std({ map: E3D.textures.asphalt(2), roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    env.wetMaterial(road);
    const park = std({ map: E3D.textures.grass(), roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const pave = std({ map: E3D.textures.pavement(), roughness: 0.9 });
    const trim = std({ color: 0x9aa0a8, roughness: 0.6, metalness: 0.4 });
    const Y = 6;
    const solid = (x, z, w, d, top) => world.solids.box(x - w / 2, z - d / 2, x + w / 2, z + d / 2, top);
    function building(x, z, w, d, h, mat) {
      batch.box(mat, x, Y, z, w, h, d, { tile: [12, 12.8], top: roof });
      batch.box(trim, x, Y + h, z - d / 2 + 0.25, w, 0.8, 0.5);
      batch.box(trim, x, Y + h, z + d / 2 - 0.25, w, 0.8, 0.5);
      batch.box(trim, x - w / 2 + 0.25, Y + h, z, 0.5, 0.8, d);
      batch.box(trim, x + w / 2 - 0.25, Y + h, z, 0.5, 0.8, d);
      solid(x, z, w, d, Y + h);
    }
    const roofStuff = (x, z, w, d, top) => {
      for (let i = 0; i < 3; i++) batch.box(trim, x + (R() - 0.5) * w * 0.6, top, z + (R() - 0.5) * d * 0.6, 2 + R() * 2, 1 + R(), 2 + R() * 2);
    };
    const STEP = 62;
    for (let i = -5; i <= 5; i++) {
      batch.ground(road, i * STEP - 31 - 5, -310, i * STEP - 31 + 5, 310, Y + 0.05, [10, 12]);
      batch.quad(road, [[-310, Y + 0.09, i * STEP - 26], [310, Y + 0.09, i * STEP - 26], [310, Y + 0.09, i * STEP - 36], [-310, Y + 0.09, i * STEP - 36]], [0, 1, 0], [[1, -31], [1, 20], [0, 20], [0, -31]], 0, i * STEP);
    }
    world.tower = { x: -62, z: -124, top: Y + 66 };
    world.hospital = { x: 124, z: -62, top: Y + 28 };
    for (let i = -5; i <= 4; i++) {
      for (let j = -5; j <= 4; j++) {
        const x = i * STEP, z = j * STEP, d = Math.hypot(x, z);
        if (d > 300 || (x === 124 && z === -62) || (x === -62 && z === -124)) continue;
        if (R() < 0.1) {
          batch.ground(park, x - 24, z - 24, x + 24, z + 24, Y + 0.12, 10);
          continue;
        }
        batch.ground(pave, x - 25, z - 25, x + 25, z + 25, Y + 0.12, 8);
        const tall = d < 170;
        for (const [ox, oz] of tall && R() < 0.6 ? [[0, 0]] : [[-12, -12], [12, -12], [-12, 12], [12, 12]]) {
          const single = !ox;
          if (!single && R() < 0.18) continue;
          const w = single ? 26 + R() * 12 : 15 + R() * 6, dd = single ? 26 + R() * 12 : 15 + R() * 6;
          const h = tall ? 26 + R() * R() * 52 * (1 - d / 300) + (single ? 12 : 0) : 7 + R() * 14;
          building(x + ox, z + oz, w, dd, h, walls[tall ? (R() * 5) | 0 : 4 + ((R() * 4) | 0)]);
          if (h > 20) roofStuff(x + ox, z + oz, w, dd, Y + h);
        }
      }
    }
    building(world.hospital.x, world.hospital.z, 40, 40, 28, walls[4]);
    building(world.tower.x, world.tower.z, 30, 30, 66, walls[3]);

    /* ---- helipads ---- */
    const padTex = (label, colour) => E3D.canvasTex(256, 256, (g) => {
      g.fillStyle = '#3a3f47';
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = '#f4f4ee';
      g.lineWidth = 10;
      g.beginPath();
      g.arc(128, 128, 100, 0, 7);
      g.stroke();
      g.strokeStyle = colour;
      g.lineWidth = 6;
      g.strokeRect(6, 6, 244, 244);
      g.fillStyle = colour;
      g.font = '900 120px system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(label, 128, 136);
    });
    const lightMat = std({ color: 0x66ff99, emissive: 0x33ff77, emissiveIntensity: 0.8 });
    env.nightMaterial(lightMat, 3.5, 0.6);
    function pad(id, name, x, z, y, r, label, colour) {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(r * 2, 0.6, r * 2), [trim, trim, std({ map: padTex(label, colour), roughness: 0.8 }), trim, trim, trim]);
      deck.position.set(x, y - 0.3, z);
      deck.receiveShadow = true;
      scene.add(deck);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const l = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 4), lightMat);
        l.position.set(x + Math.cos(a) * r * 0.93, y + 0.15, z + Math.sin(a) * r * 0.93);
        scene.add(l);
      }
      solid(x, z, r * 2, r * 2, y);
      world.pads[id] = { id, name, x, z, y, r };
    }
    pad('base', 'Kestrel Point base', -260, 250, Y + 0.6, 16, 'H', '#ffd24a');
    pad('hospital', 'St. Orla Hospital', world.hospital.x, world.hospital.z, world.hospital.top + 0.9, 13, '✚', '#ff5a5a');
    pad('varga', 'Varga mountain hut', -870, -650, 48.6, 13, 'V', '#7ad0ff');
    pad('ember', 'Ember fire station', 1010, -480, 20.6, 14, 'E', '#ff9a4a');
    pad('lantern', 'Lantern Rock light', 880, 868, 20.6, 11, 'L', '#ffd24a');

    /* base hangar, fuel tank, windsock */
    const hangarMat = std({ color: 0x8b98a6, roughness: 0.5, metalness: 0.5 });
    const hangar = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 26, 20, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2), hangarMat);
    hangar.position.set(-303, Y, 250);
    hangar.castShadow = hangar.receiveShadow = true;
    scene.add(hangar);
    solid(-303, 250, 28, 26, Y + 14);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 6, 16), std({ color: 0xe8e6df, roughness: 0.35, metalness: 0.5 }));
    tank.position.set(-262, Y + 3, 286);
    tank.castShadow = true;
    scene.add(tank);
    solid(-262, 286, 8, 8, Y + 6);
    const sock = new THREE.Group();
    sock.add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 7, 6).translate(0, 3.5, 0), trim));
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.75, 3.4, 10, 1, true).rotateX(Math.PI / 2).translate(0, 0, 1.7), std({ color: 0xff6a1a, side: THREE.DoubleSide, roughness: 0.9 }));
    cone.position.y = 6.8;
    sock.add(cone);
    sock.position.set(-236, Y, 226);
    scene.add(sock);
    world.windsock = cone;

    /* ---- lighthouse ---- */
    const lh = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(3.6 - i * 0.35 - 0.35, 3.6 - i * 0.35, 5, 16), std({ color: i % 2 ? 0xc93a32 : 0xeee9dd, roughness: 0.7 }));
      seg.position.y = 2.5 + i * 5;
      seg.castShadow = true;
      lh.add(seg);
    }
    const lampMat = std({ color: 0xfff2b0, emissive: 0xffdd66, emissiveIntensity: 1 });
    env.nightMaterial(lampMat, 6, 0.4);
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 2.4, 12), lampMat);
    lamp.position.y = 26.4;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(2.4, 2, 12), trim);
    cap.position.y = 28.6;
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xffeeaa, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    env.nightMaterial(beamMat, 0.09, 0);
    const beam = new THREE.Mesh(new THREE.ConeGeometry(16, 190, 16, 1, true).translate(0, -95, 0).rotateX(-Math.PI / 2), beamMat);
    beam.position.y = 26.4;
    lh.add(lamp, cap, beam);
    lh.position.set(916, height(916, 830), 830);
    scene.add(lh);
    solid(916, 830, 7, 7, lh.position.y + 29);
    world.lighthouseBeam = beam;

    /* mountain hut, camp tents */
    const cabin = (x, z, colour) => {
      const y = height(x, z);
      const body = new THREE.Mesh(new THREE.BoxGeometry(8, 4, 6), std({ color: 0x7a5638, roughness: 0.9 }));
      body.position.set(x, y + 2, z);
      const top = new THREE.Mesh(new THREE.ConeGeometry(6.4, 3, 4).rotateY(Math.PI / 4), std({ color: colour, roughness: 0.7 }));
      top.position.set(x, y + 5.5, z);
      body.castShadow = top.castShadow = true;
      scene.add(body, top);
      solid(x, z, 8, 6, y + 6);
    };
    cabin(-848, -662, 0x8a2f28);
    cabin(1038, -470, 0xb0402c);
    for (const [x, z, c] of [[-1232, -712, 0xe07b24], [-1250, -728, 0x2a8a8a]]) {
      const t = new THREE.Mesh(new THREE.ConeGeometry(2.4, 2.2, 4), std({ color: c, roughness: 0.8 }));
      t.position.set(x, height(x, z) + 1.1, z);
      t.castShadow = true;
      scene.add(t);
    }

    /* ---- oil platform ---- */
    const rig = { x: 250, z: 1450, y: 24 };
    const steel = std({ color: 0x70767e, roughness: 0.55, metalness: 0.7 });
    const yellow = std({ color: 0xd8a21c, roughness: 0.5, metalness: 0.4 });
    const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.CylinderGeometry(2.2, 2.8, 40, 10), yellow, rig.x + sx * 16, 2, rig.z + sz * 16);
    add(new THREE.BoxGeometry(44, 3, 44), steel, rig.x, rig.y - 1.5, rig.z);
    add(new THREE.BoxGeometry(12, 8, 10), std({ color: 0xc9ccd1, roughness: 0.6 }), rig.x - 13, rig.y + 4, rig.z - 13);
    solid(rig.x - 13, rig.z - 13, 12, 10, rig.y + 8);
    for (let i = 0; i < 9; i++) add(new THREE.BoxGeometry(5 - i * 0.4, 0.4, 5 - i * 0.4), yellow, rig.x + 15, rig.y + 2 + i * 3, rig.z - 15);
    add(new THREE.CylinderGeometry(0.4, 1.6, 30, 6), steel, rig.x + 15, rig.y + 15, rig.z - 15);
    solid(rig.x + 15, rig.z - 15, 5, 5, rig.y + 30);
    const flare = add(new THREE.CylinderGeometry(0.4, 0.4, 16, 6).rotateZ(Math.PI / 2.6), steel, rig.x + 28, rig.y + 3, rig.z + 10);
    flare.castShadow = false;
    solid(rig.x, rig.z, 44, 44, rig.y);
    pad('rig', 'Gannet platform deck', rig.x + 10, rig.z + 12, rig.y + 0.4, 10, 'G', '#7dffb0');
    world.rig = rig;

    /* ---- harbour: pier, containers, cranes ---- */
    const pier = (x, z, w, d) => { add(new THREE.BoxGeometry(w, 3, d), pave, x, 2, z); solid(x, z, w, d, 3.5); };
    pier(455, 150, 210, 18);
    pier(455, 250, 210, 18);
    const boxes = [];
    for (let i = 0; i < 70; i++) boxes.push({ x: 300 + R() * 45, y: height(320, 200) + 1.3 + (i % 3) * 2.6, z: 120 + (i % 14) * 11, color: [0xb23a2e, 0x2f5f9e, 0x3c8c52, 0xd28a24, 0xb9bec6][(R() * 5) | 0] });
    E3D.instances(scene, new THREE.BoxGeometry(12, 2.6, 2.6), std({ roughness: 0.6, metalness: 0.35 }), boxes);
    for (const b of boxes) solid(b.x, b.z, 12, 2.6, b.y + 1.3);
    for (const z of [150, 250]) {
      for (const s of [-1, 1]) add(new THREE.BoxGeometry(1.4, 34, 1.4), yellow, 400, 19, z + s * 7);
      add(new THREE.BoxGeometry(46, 2, 3), yellow, 412, 36, z);
      solid(400, z, 3, 16, 36);
    }
    batch.build(scene);

    /* ---- road traffic ---- */
    const cars = [];
    for (let i = 0; i < (low ? 10 : 18); i++) {
      const car = E3D.models.car({ type: ['sedan', 'suv', 'taxi', 'van', 'sports'][i % 5], color: i % 5 === 2 ? undefined : [0xc23b30, 0x2f6fd0, 0xe9e9ec, 0x22252b, 0x3f9a62][(R() * 5) | 0] });
      scene.add(car.group);
      cars.push({ car, line: (((R() * 9) | 0) - 4) * STEP - 31, s: R() * 600 - 300, ns: i % 2 === 0, dir: R() < 0.5 ? -1 : 1, v: 8 + R() * 6 });
    }

    /* ---- ships ---- */
    function ship(id, o) {
      const g = new THREE.Group();
      const hull = std({ color: o.hull, roughness: 0.45, metalness: 0.45 });
      const white = std({ color: 0xe9ebee, roughness: 0.4, metalness: 0.2 });
      const deckM = std({ color: o.deckColor || 0x6d6259, roughness: 0.85 });
      const L = o.len, W = o.wid, D = o.deck;
      const shape = new THREE.Shape();
      shape.moveTo(-W / 2, -L / 2);
      shape.lineTo(W / 2, -L / 2);
      shape.lineTo(W / 2, L * 0.24);
      shape.quadraticCurveTo(W * 0.4, L * 0.42, 0, L / 2);
      shape.quadraticCurveTo(-W * 0.4, L * 0.42, -W / 2, L * 0.24);
      const slab = (y0, h, mat, s) => {
        const geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 10 }).rotateX(Math.PI / 2).translate(0, y0 + h, 0);
        const m = new THREE.Mesh(geo, mat);
        m.scale.set(s, 1, s);
        m.castShadow = m.receiveShadow = true;
        g.add(m);
      };
      slab(-2, 2.6, std({ color: 0x7d2320, roughness: 0.6 }), 0.96);
      slab(0.6, D - 0.9, hull, 1);
      slab(D - 0.3, 0.3, deckM, 0.985);
      const block = (x, y, z, w, h, d, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; g.add(m); };
      const glass = std({ color: 0x16283a, roughness: 0.08, metalness: 0.9, emissive: 0xffd898, emissiveIntensity: 0 });
      env.nightMaterial(glass, 0.8, 0);
      block(0, D, -L * 0.36, W * 0.72, 4, L * 0.14, white);
      block(0, D + 4, -L * 0.36, W * 0.8, 2, L * 0.09, glass);
      block(0, D + 6, -L * 0.36, W * 0.82, 0.4, L * 0.1, white);
      block(0, D + 4, -L * 0.42, 1.6, 5, 1.6, std({ color: 0xc8372d, roughness: 0.5 }));
      for (const s of [-1, 1]) block(s * (W / 2 - 0.15), D, -L * 0.08, 0.15, 1, L * 0.56, white);
      if (o.cargo) for (let i = 0; i < 24; i++) block(-W * 0.3 + (i % 4) * W * 0.2, D + ((i / 12) | 0) * 2.4, -L * 0.18 + ((i % 12) / 4 | 0) * 12, W * 0.18, 2.3, 11, std({ color: [0xb23a2e, 0x2f5f9e, 0x3c8c52, 0xd28a24][(R() * 4) | 0], roughness: 0.6, metalness: 0.3 }));
      if (o.mast) block(0, D, L * 0.22, 0.4, 9, 0.4, white);
      const wake = new THREE.Mesh(new THREE.PlaneGeometry(W * 2.6, L * 1.9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: E3D.textures.glow('rgba(230,245,255,.9)'), transparent: true, opacity: 0.4, depthWrite: false }));
      wake.position.set(0, 0.12, -L * 0.9);
      g.add(wake);
      scene.add(g);
      const s = { id, group: g, len: L, wid: W, deck: D, x: o.x, z: o.z, h: o.h, v: o.v, list: 0, home: { x: o.x, z: o.z, h: o.h, v: o.v }, loop: o.loop || 500, run: 0, wake };
      world.ships[id] = s;
      return s;
    }
    ship('cargo', { x: 720, z: 320, h: 0.1, v: 3.2, len: 96, wid: 18, deck: 7, hull: 0x27405f, cargo: true, loop: 700 });
    ship('ferry', { x: -420, z: 620, h: 1.65, v: 4, len: 52, wid: 13, deck: 6, hull: 0xeef0f2, loop: 600 });
    ship('trawler', { x: -620, z: 180, h: 2.4, v: 1.2, len: 26, wid: 8, deck: 3, hull: 0x2f7a5a, mast: true, loop: 120 });
    ship('tanker', { x: -200, z: -820, h: -1.5, v: 2.6, len: 110, wid: 20, deck: 6, hull: 0x5a2a28, loop: 800 });
    world.setShip = (s, o) => { Object.assign(s, s.home, { run: 0, list: 0 }, o); };

    /* position on a ship's deck given local (side, along) */
    world.shipPoint = (id, side, along) => {
      const s = world.ships[id], sn = Math.sin(s.h), cs = Math.cos(s.h);
      return { x: s.x + sn * along + cs * side, z: s.z + cs * along - sn * side, y: s.deck };
    };
    /* the highest thing you can stand on at (x, z) that is not above `from` */
    world.surface = (x, z, from) => {
      const top = from === undefined ? 1e9 : from + 1.5;
      let y = Math.max(0, height(x, z)), kind = y <= 0.05 ? 'water' : 'ground';
      for (const s of world.solids.query(x, z, x, z)) {
        if (x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1 && s.h > y && s.h <= top) { y = s.h; kind = 'solid'; }
      }
      for (const id in world.ships) {
        const s = world.ships[id];
        const dx = x - s.x, dz = z - s.z;
        if (Math.abs(dx) > s.len || Math.abs(dz) > s.len || s.deck > top || s.deck <= y) continue;
        const along = dx * Math.sin(s.h) + dz * Math.cos(s.h), side = dx * Math.cos(s.h) - dz * Math.sin(s.h);
        if (Math.abs(side) < s.wid / 2 && along > -s.len / 2 && along < s.len * 0.42) { y = s.deck; kind = 'ship'; }
      }
      return { y, kind };
    };

    /* the moving parts of the world; runs in the simulation */
    world.update = (dt) => {
      for (const id in world.ships) {
        const s = world.ships[id];
        s.x += Math.sin(s.h) * s.v * dt;
        s.z += Math.cos(s.h) * s.v * dt;
        s.run += s.v * dt;
        if (s.run > s.loop) { s.h += Math.PI; s.run = -s.loop; }
        s.group.position.set(s.x, 0, s.z);
        s.group.rotation.set(0, s.h, s.list);
        s.wake.visible = s.v > 0.5;
      }
      for (const c of cars) {
        c.s += c.v * c.dir * dt;
        if (c.s > 300) c.s = -300;
        if (c.s < -300) c.s = 300;
        const lane = c.line - c.dir * 2.4 * (c.ns ? 1 : -1);
        c.car.group.position.set(c.ns ? lane : c.s, Y + 0.1, c.ns ? c.s : lane);
        c.car.group.rotation.y = c.ns ? (c.dir > 0 ? 0 : Math.PI) : (c.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
        c.car.spin(c.v * dt);
      }
    };
    world.frame = (dt, time, storm, cam) => {
      seaU.seaTime.value = time;
      seaU.rough.value = lerp(seaU.rough.value, storm ? 1.05 : 0.38, Math.min(1, dt));
      sea.position.set(cam.x, 0, cam.z);
      beam.rotation.y += dt * 0.8;
    };

    /* minimap base picture */
    const N = 512, map = document.createElement('canvas');
    map.width = map.height = N;
    const g = map.getContext('2d'), img = g.createImageData(N, N), E = world.extent;
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const x = (i / N) * E * 2 - E, z = (j / N) * E * 2 - E, h = height(x, z);
        if (h <= 0) col.set(h > -6 ? 0x2a6a82 : 0x16324a);
        else if (Math.hypot(x, z) < 310) col.set(0x8b93a0);
        else colourAt(x, h, z, 0.3);
        tmp.copy(col).convertLinearToSRGB();
        img.data.set([tmp.r * 255, tmp.g * 255, tmp.b * 255, 255], (j * N + i) * 4);
      }
    }
    g.putImageData(img, 0, 0);
    g.fillStyle = '#ccd';
    const px = (v) => ((v + E) / (E * 2)) * N;
    g.fillRect(px(rig.x - 25), px(rig.z - 25), 8, 8);
    world.map = map;
    world.bounds = { x0: -E, z0: -E, size: E * 2 };
    return world;
  };
})();
