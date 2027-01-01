/* Night Shield: materials, the world builder (walls, props, collision,
   navigation) and the five mission maps. Everything is made in code. */
'use strict';

(function () {
  const THREE = window.THREE, E3D = window.E3D;
  const NS = (window.NS = {});
  const { rng, clamp } = E3D;

  /* ---------------- materials (made once, shared by all missions) ---------------- */
  let MAT = null;
  /* a normal map from the brightness of a colour texture, for surface relief */
  function normalFrom(tex, strength) {
    const src = tex.image, W = src.width, H = src.height;
    const d = src.getContext('2d').getImageData(0, 0, W, H).data;
    const t = E3D.canvasTex(W, H, (g) => {
      const img = g.createImageData(W, H);
      const lum = (x, y) => { const i = (((y + H) % H) * W + ((x + W) % W)) * 4; return (d[i] + d[i + 1] + d[i + 2]) / 765; };
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const dx = (lum(x + 1, y) - lum(x - 1, y)) * strength, dy = (lum(x, y + 1) - lum(x, y - 1)) * strength;
        const l = Math.hypot(dx, dy, 1), i = (y * W + x) * 4;
        img.data[i] = 128 - (dx / l) * 127;
        img.data[i + 1] = 128 + (dy / l) * 127;
        img.data[i + 2] = 128 + 127 / l;
        img.data[i + 3] = 255;
      }
      g.putImageData(img, 0, 0);
    }, { linear: true });
    return t;
  }
  function noisy(base, fleck, n, seed, draw) {
    const r = rng(seed);
    return E3D.canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < n; i++) {
        g.fillStyle = fleck[(r() * fleck.length) | 0];
        g.globalAlpha = 0.1 + r() * 0.3;
        g.fillRect(r() * w, r() * h, 1 + r() * 4, 1 + r() * 4);
      }
      g.globalAlpha = 1;
      if (draw) draw(g, w, h, r);
    });
  }
  function std(map, rough, metal, relief, extra) {
    const p = Object.assign({ map, roughness: rough, metalness: metal || 0 }, extra);
    if (relief) p.normalMap = normalFrom(map, relief);
    return new THREE.MeshStandardMaterial(p);
  }
  function materials() {
    if (MAT) return MAT;
    const planks = (base, dark) => noisy(base, ['#000', '#fff', dark], 1500, 5, (g, w, h, r) => {
      for (let y = 0; y < h; y += 32) {
        g.fillStyle = 'rgba(0,0,0,.45)';
        g.fillRect(0, y, w, 2);
        g.fillRect((r() * w) | 0, y, 2, 32);
        for (let k = 0; k < 12; k++) { g.fillStyle = `rgba(60,30,10,${r() * 0.25})`; g.fillRect(r() * w, y + r() * 30, 30 + r() * 60, 1); }
      }
    });
    const crate = noisy('#8a6436', ['#5f421f', '#a87d48', '#3e2a12'], 2500, 9, (g, w, h) => {
      g.strokeStyle = '#4a3116';
      g.lineWidth = 22;
      g.strokeRect(11, 11, w - 22, h - 22);
      g.lineWidth = 16;
      g.beginPath();
      g.moveTo(20, 20);
      g.lineTo(w - 20, h - 20);
      g.stroke();
      g.fillStyle = '#cdd2d6';
      for (const [x, y] of [[11, 11], [w - 14, 11], [11, h - 14], [w - 14, h - 14]]) g.fillRect(x, y, 5, 5);
    });
    const ribs = noisy('#d8d8d8', ['#777', '#fff', '#8a5a30'], 900, 12, (g, w, h) => {
      for (let x = 0; x < w; x += 24) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, 0, 8, h); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(x + 10, 0, 5, h); }
      g.fillStyle = 'rgba(0,0,0,.4)';
      g.fillRect(0, 0, w, 8);
      g.fillRect(0, h - 10, w, 10);
    });
    const plaster = noisy('#cbbfa8', ['#9f9480', '#e4dccb', '#877c69'], 5000, 14, (g, w, h, r) => {
      for (let i = 0; i < 10; i++) { g.fillStyle = `rgba(80,60,40,${r() * 0.15})`; g.fillRect(r() * w, h * 0.5 + r() * h * 0.5, 10 + r() * 40, 10 + r() * 60); }
    });
    const panel = noisy('#c4ccd2', ['#99a2aa', '#eef2f5'], 2000, 17, (g, w, h) => {
      g.fillStyle = 'rgba(40,50,60,.45)';
      for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 3, h);
      g.fillRect(0, h * 0.62, w, 10);
      g.fillStyle = '#c2702c';
      g.fillRect(0, h * 0.62 + 2, w, 5);
    });
    const snow = noisy('#e9eef5', ['#c9d4e4', '#fff', '#b7c4d8'], 5000, 21);
    const floor = E3D.textures.concrete();
    const glowMat = (c) => new THREE.MeshBasicMaterial({ color: c });
    const plain = (color, rough, metal) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal || 0 });
    const facade = (style, seed) => {
      const f = E3D.textures.facade(style, seed);
      return new THREE.MeshStandardMaterial({ map: f.map, emissiveMap: f.glow, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: f.rough, metalness: f.metal });
    };
    MAT = {
      concrete: std(floor, 0.85, 0.05, 3),
      brick: std(noisy('#87493a', ['#5c2f25', '#a86450', '#3b221c'], 2500, 3, (g, w, h, r) => {
        for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? -16 : 0; x < w; x += 32) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,190,150'},${r() * 0.2})`; g.fillRect(x + 2, y + 2, 28, 12); g.fillStyle = 'rgba(215,205,190,.55)'; g.fillRect(x, y, 2, 16); }
        g.fillStyle = 'rgba(215,205,190,.55)';
        for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 2);
      }), 0.92, 0, 4),
      plaster: std(plaster, 0.93, 0, 2),
      panel: std(panel, 0.55, 0.35, 3),
      wood: std(planks('#7a5632', '#4c321a'), 0.75, 0, 3),
      crate: std(crate, 0.8, 0, 4),
      red: std(ribs, 0.55, 0.45, 5, { color: 0xa8402f }),
      blue: std(ribs, 0.55, 0.45, 5, { color: 0x2f5f94 }),
      green: std(ribs, 0.55, 0.45, 5, { color: 0x3d7a58 }),
      yellow: std(ribs, 0.55, 0.45, 5, { color: 0xc99a2a }),
      rust: std(ribs, 0.7, 0.5, 5, { color: 0x6d5a52 }),
      asphalt: std(E3D.textures.asphalt(0), 0.9, 0, 2),
      dirt: std(E3D.textures.ground('#8a7152', ['#6f5a3f', '#a38a66', '#7d6a4d'], 51), 0.98, 0, 3),
      grass: std(E3D.textures.grass(), 0.98, 0, 2),
      snow: std(snow, 0.62, 0, 2),
      tile: std(E3D.textures.pavement('#b7b2a8'), 0.6, 0.05, 3),
      roofdeck: std(E3D.textures.pavement('#5b5f66'), 0.75, 0.1, 3),
      roofred: std(planks('#8f3f30', '#5c241a'), 0.8, 0, 3),
      ceiling: std(floor, 0.9, 0, 0, { color: 0x8c929a }),
      metal: plain(0x737b85, 0.38, 0.8),
      dark: plain(0x22262c, 0.55, 0.4),
      cloth: plain(0x3d5a74, 0.95),
      white: plain(0xdfe4e8, 0.5, 0.1),
      foliage: plain(0x2f5230, 0.95),
      pine: plain(0x2b4a3c, 0.9),
      trunk: plain(0x4d3624, 0.95),
      barrel: plain(0x2d6e77, 0.45, 0.55),
      lampGlow: glowMat(0xfff0cc),
      red1: glowMat(0xff3b30),
      cyan: glowMat(0x5de4ff),
      tower: [facade('dark', 3), facade('glass', 5), facade('office', 8)],
    };
    MAT.waterN = E3D.textures.waterNormal();
    MAT.waterN.repeat.set(24, 24);
    MAT.water = new THREE.MeshStandardMaterial({ color: 0x123447, roughness: 0.08, metalness: 0.85, normalMap: MAT.waterN });
    return MAT;
  }

  /* ---------------- the world of one mission ---------------- */
  const CELL = 0.5, RADIUS = 0.36;
  class World {
    constructor(scene, half) {
      this.half = half;
      this.group = new THREE.Group();
      scene.add(this.group);
      this.batch = new E3D.Batch(48);
      this.boxes = [];
      this.lamps = [];
      this.M = materials();
      this.N = Math.ceil((half * 2) / CELL);
      this.map = []; /* rectangles for the minimap */
    }
    solid(x0, y0, z0, x1, y1, z1, tag) { this.boxes.push({ x0, y0, z0, x1, y1, z1, tag }); }
    /* a visible box that also stops people and bullets */
    block(mat, x, z, w, h, d, o) {
      const y = (o && o.y) || 0;
      this.batch.box(mat, x, y, z, w, h, d, { tile: (o && o.tile) || [3, 3], top: o && o.top });
      if (!(o && o.ghost)) {
        this.solid(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, o && o.tag);
        if (y < 1 && h > 0.5) this.map.push([x - w / 2, z - d / 2, w, d, h > 2 ? '#c9d2de' : '#7d8798']);
      }
    }
    deco(mat, x, y, z, w, h, d, tile) { this.batch.box(mat, x, y, z, w, h, d, { tile: tile || [3, 3] }); }
    floor(mat, x0, z0, x1, z1, y, tile) { this.batch.ground(mat, x0, z0, x1, z1, y || 0, tile || 4); }
    geo(mat, geo, x, z) { this.batch.add(mat, geo, x, z); }
    crate(x, z, s, h) { this.block(this.M.crate, x, z, s || 1.1, h || s || 1.1, s || 1.1, { tile: [s || 1.1, h || s || 1.1] }); }
    barrel(x, z) {
      this.geo(this.M.barrel, new THREE.CylinderGeometry(0.38, 0.38, 1.05, 14).translate(x, 0.52, z), x, z);
      for (const y of [0.25, 0.8]) this.geo(this.M.dark, new THREE.CylinderGeometry(0.395, 0.395, 0.05, 14).translate(x, y, z), x, z);
      this.solid(x - 0.36, 0, z - 0.36, x + 0.36, 1.05, z + 0.36);
    }
    /* container: 6 x 2.6 x 2.5, along x or z */
    container(x, z, mat, alongZ, y) {
      const w = alongZ ? 2.5 : 6, d = alongZ ? 6 : 2.5;
      this.block(mat, x, z, w, 2.6, d, { tile: [3, 2.6], y: y || 0, top: mat });
    }
    /* axis-aligned wall from (x0,z0) to (x1,z1) with doors and windows given as [offset, width] */
    wall(x0, z0, x1, z1, o) {
      const h = o.h || 3.2, t = o.t || 0.3, mat = o.mat || this.M.plaster;
      const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
      const len = alongX ? x1 - x0 : z1 - z0;
      const gaps = [...(o.doors || []).map((g) => [g[0], g[1], 'door']), ...(o.windows || []).map((g) => [g[0], g[1], 'window'])].sort((a, b) => a[0] - b[0]);
      const piece = (a, b, y0, y1, m) => {
        if (b - a < 0.05) return;
        const c = (a + b) / 2;
        this.block(m || mat, alongX ? x0 + c : x0, alongX ? z0 : z0 + c, alongX ? b - a : t, y1 - y0, alongX ? t : b - a, { y: y0 });
      };
      let at = 0;
      for (const [pos, w, kind] of gaps) {
        piece(at, pos - w / 2, 0, h);
        if (kind === 'window') {
          piece(pos - w / 2, pos + w / 2, 0, 1.05);
          piece(pos - w / 2, pos + w / 2, 2.25, h);
          const c = pos, cx = alongX ? x0 + c : x0, cz = alongX ? z0 : z0 + c;
          this.deco(this.M.dark, cx, 1.05, cz, alongX ? w : t + 0.08, 0.07, alongX ? t + 0.08 : w);
        } else {
          piece(pos - w / 2, pos + w / 2, Math.min(2.4, h - 0.2), h);
          for (const s of [-1, 1]) { const c = pos + (s * w) / 2; this.deco(this.M.dark, alongX ? x0 + c : x0, 0, alongX ? z0 : z0 + c, alongX ? 0.1 : t + 0.1, Math.min(2.4, h - 0.2), alongX ? t + 0.1 : 0.1); }
        }
        at = pos + w / 2;
      }
      piece(at, len, 0, h);
    }
    /* a walk-in building. doors / windows: {n: [[offset,width]], s, w, e}; offsets from the west or north end */
    building(x0, z0, x1, z1, o) {
      const h = o.h || 3.2, mat = o.mat || this.M.plaster;
      const side = (k) => ({ h, mat, doors: (o.doors || {})[k], windows: (o.windows || {})[k] });
      this.wall(x0, z0, x1, z0, side('n'));
      this.wall(x0, z1, x1, z1, side('s'));
      this.wall(x0, z0 + 0.15, x0, z1 - 0.15, side('w'));
      this.wall(x1, z0 + 0.15, x1, z1 - 0.15, side('e'));
      this.floor(o.floor || this.M.wood, x0, z0, x1, z1, 0.03, 3);
      if (o.roof !== false) {
        this.block(o.roofMat || this.M.concrete, (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0 + 0.6, 0.25, z1 - z0 + 0.6, { y: h, ghost: true, top: o.roofTop });
        this.solid(x0, h, z0, x1, h + 0.25, z1, 'roof');
        /* the ceiling seen from inside */
        this.batch.quad(this.M.ceiling, [[x0, h - 0.005, z0], [x1, h - 0.005, z0], [x1, h - 0.005, z1], [x0, h - 0.005, z1]], [0, -1, 0],
          [[0, 0], [(x1 - x0) / 4, 0], [(x1 - x0) / 4, (z1 - z0) / 4], [0, (z1 - z0) / 4]]);
        const nx = Math.max(1, Math.round((x1 - x0) / 9)), nz = Math.max(1, Math.round((z1 - z0) / 9));
        for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
          const x = x0 + ((i + 0.5) * (x1 - x0)) / nx, z = z0 + ((j + 0.5) * (z1 - z0)) / nz;
          this.deco(this.M.lampGlow, x, h - 0.06, z, 1.1, 0.05, 0.3);
          this.lamps.push([x, h - 0.5, z]);
        }
      }
    }
    table(x, z, w, d) {
      this.deco(this.M.wood, x, 0.85, z, w || 1.6, 0.09, d || 0.9);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.deco(this.M.dark, x + sx * ((w || 1.6) / 2 - 0.08), 0, z + sz * ((d || 0.9) / 2 - 0.08), 0.08, 0.85, 0.08);
      this.solid(x - (w || 1.6) / 2, 0, z - (d || 0.9) / 2, x + (w || 1.6) / 2, 0.94, z + (d || 0.9) / 2);
    }
    bed(x, z) {
      this.block(this.M.wood, x, z, 1, 0.45, 2);
      this.deco(this.M.cloth, x, 0.45, z, 0.94, 0.14, 1.9);
      this.deco(this.M.white, x, 0.59, z - 0.7, 0.7, 0.1, 0.35);
    }
    shelf(x, z, len, alongZ) {
      const w = alongZ ? 0.9 : len, d = alongZ ? len : 0.9;
      for (let y = 0.15; y < 2.7; y += 0.85) {
        this.deco(this.M.metal, x, y, z, w, 0.06, d);
        const r = rng(Math.round(x * 31 + z * 17 + y * 13) + 99);
        for (let k = -len / 2 + 0.5; k < len / 2 - 0.3; k += 0.85) {
          if (r() < 0.22 && y > 1) continue;
          const s = 0.55 + r() * 0.2;
          this.deco(this.M.crate, alongZ ? x : x + k, y + 0.06, alongZ ? z + k : z, s, s * 0.9, s, [s, s]);
        }
      }
      for (const a of [-1, 1]) this.deco(this.M.dark, alongZ ? x : x + (a * len) / 2, 0, alongZ ? z + (a * len) / 2 : z, 0.1, 2.9, 0.1);
      this.solid(x - w / 2, 0, z - d / 2, x + w / 2, 2.6, z + d / 2);
      this.map.push([x - w / 2, z - d / 2, w, d, '#a9b4c4']);
    }
    lampPost(x, z) {
      this.geo(this.M.dark, new THREE.CylinderGeometry(0.07, 0.1, 5, 8).translate(x, 2.5, z), x, z);
      this.deco(this.M.lampGlow, x, 4.95, z, 0.5, 0.16, 0.25);
      this.solid(x - 0.1, 0, z - 0.1, x + 0.1, 5, z + 0.1);
      this.lamps.push([x, 4.5, z]);
    }
    car(x, z, type, color, h) {
      const c = E3D.models.car({ type, color });
      c.group.position.set(x, 0, z);
      c.group.rotation.y = h || 0;
      this.group.add(c.group);
      const s = Math.abs(Math.sin(h || 0)) > 0.7, w = s ? c.length : c.width, d = s ? c.width : c.length;
      this.solid(x - w / 2, 0, z - d / 2, x + w / 2, type === 'sedan' || type === 'sports' ? 1.15 : 1.75, z + d / 2);
      this.map.push([x - w / 2, z - d / 2, w, d, '#6fa8ff']);
    }
    tree(x, z, pine, snowy) {
      const r = rng(Math.round(x * 7 + z * 11) + 500), h = 2 + r() * 1.5;
      this.geo(this.M.trunk, new THREE.CylinderGeometry(0.14, 0.22, h, 7).translate(x, h / 2, z), x, z);
      if (pine) for (let i = 0; i < 4; i++) {
        this.geo(this.M.pine, new THREE.ConeGeometry(1.5 - i * 0.28, 1.5, 9).translate(x, h * 0.7 + i * 0.75, z), x, z);
        if (snowy) this.geo(this.M.snow, new THREE.ConeGeometry((1.5 - i * 0.28) * 0.55, 0.6, 9).translate(x, h * 0.7 + i * 0.75 + 0.5, z), x, z);
      } else for (let i = 0; i < 5; i++) this.geo(this.M.foliage, new THREE.IcosahedronGeometry(0.7 + r() * 0.5, 1).translate(x + r() * 1.4 - 0.7, h + r() * 1.1, z + r() * 1.4 - 0.7), x, z);
      this.solid(x - 0.22, 0, z - 0.22, x + 0.22, h, z + 0.22);
    }
    sandbags(x, z, len, alongZ) { this.block(this.M.dirt, x, z, alongZ ? 0.6 : len, 1.1, alongZ ? len : 0.6, { tile: [0.9, 0.35] }); }

    finish() {
      this.batch.build(this.group);
      this.buildNav();
    }
    dispose() {
      this.group.parent.remove(this.group);
      this.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    }

    /* ---- collision ---- */
    /* highest surface under (x,z) that can be stood on from height y */
    floorAt(x, z, y) {
      let f = 0;
      for (const b of this.boxes) if (b.y1 <= y + 0.35 && b.y1 > f && b.tag !== 'rail' && x > b.x0 - 0.2 && x < b.x1 + 0.2 && z > b.z0 - 0.2 && z < b.z1 + 0.2) f = b.y1;
      return f;
    }
    pushOut(p, r, feet) {
      let hit = null;
      for (const b of this.boxes) {
        if (b.y1 <= feet + 0.35 || b.y0 >= feet + 1.5) continue;
        const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
        if (d >= r) continue;
        if (d > 1e-4) { p.x = cx + (dx / d) * r; p.z = cz + (dz / d) * r; }
        else {
          const e = [p.x - b.x0, b.x1 - p.x, p.z - b.z0, b.z1 - p.z], k = e.indexOf(Math.min(...e));
          if (k === 0) p.x = b.x0 - r; else if (k === 1) p.x = b.x1 + r; else if (k === 2) p.z = b.z0 - r; else p.z = b.z1 + r;
        }
        hit = b;
      }
      const m = this.half - 0.5;
      p.x = clamp(p.x, -m, m);
      p.z = clamp(p.z, -m, m);
      return hit;
    }
    /* distance along a unit direction to the first solid, or max */
    ray(ox, oy, oz, dx, dy, dz, max) {
      let best = max;
      const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9);
      for (const b of this.boxes) {
        if (b.tag === 'rail') continue;
        let a = (b.x0 - ox) * ix, c = (b.x1 - ox) * ix, t0 = a < c ? a : c, t1 = a < c ? c : a;
        a = (b.z0 - oz) * iz; c = (b.z1 - oz) * iz;
        t0 = Math.max(t0, a < c ? a : c); t1 = Math.min(t1, a < c ? c : a);
        if (t0 > t1 || t0 >= best) continue;
        a = (b.y0 - oy) * iy; c = (b.y1 - oy) * iy;
        t0 = Math.max(t0, a < c ? a : c); t1 = Math.min(t1, a < c ? c : a);
        if (t0 <= t1 && t1 > 0 && t0 < best) best = Math.max(0, t0);
      }
      if (dy < 0) best = Math.min(best, oy * -iy);
      return best;
    }
    /* clear line between two points */
    sees(ax, ay, az, bx, by, bz) {
      const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz);
      return l < 0.01 || this.ray(ax, ay, az, dx / l, dy / l, dz / l, l) >= l - 0.02;
    }

    /* ---- navigation: a grid over the map ---- */
    buildNav() {
      const N = this.N, H = this.half, grid = (this.grid = new Uint8Array(N * N));
      for (const b of this.boxes) {
        if (b.y0 >= 1.4 || b.y1 <= 0.35) continue;
        const i0 = Math.max(0, Math.floor((b.x0 - RADIUS + H) / CELL)), i1 = Math.min(N - 1, Math.floor((b.x1 + RADIUS + H) / CELL));
        const j0 = Math.max(0, Math.floor((b.z0 - RADIUS + H) / CELL)), j1 = Math.min(N - 1, Math.floor((b.z1 + RADIUS + H) / CELL));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const x = (i + 0.5) * CELL - H, z = (j + 0.5) * CELL - H;
          if (Math.hypot(x - clamp(x, b.x0, b.x1), z - clamp(z, b.z0, b.z1)) < RADIUS) grid[j * N + i] = 1;
        }
      }
      for (let i = 0; i < N; i++) grid[i] = grid[(N - 1) * N + i] = grid[i * N] = grid[i * N + N - 1] = 1;
      /* places to hide: free cells touching something at least waist high */
      this.cover = [];
      for (let j = 2; j < N - 2; j += 2) for (let i = 2; i < N - 2; i += 2) {
        if (grid[j * N + i]) continue;
        const x = (i + 0.5) * CELL - H, z = (j + 0.5) * CELL - H;
        if (this.boxes.some((b) => b.y0 < 0.4 && b.y1 >= 0.9 && b.tag !== 'rail' && Math.hypot(x - clamp(x, b.x0, b.x1), z - clamp(z, b.z0, b.z1)) < 0.75)) this.cover.push({ x, z });
      }
    }
    cellOf(x, z) {
      const N = this.N, H = this.half;
      return clamp(Math.floor((z + H) / CELL), 0, N - 1) * N + clamp(Math.floor((x + H) / CELL), 0, N - 1);
    }
    pos(c) { return { x: ((c % this.N) + 0.5) * CELL - this.half, z: (Math.floor(c / this.N) + 0.5) * CELL - this.half }; }
    /* nearest free cell to a point */
    freeCell(x, z) {
      const c = this.cellOf(x, z), N = this.N;
      if (!this.grid[c]) return c;
      for (let r = 1; r < 10; r++) {
        let best = -1, bd = 1e9;
        for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
          const k = c + dj * N + di;
          if (k < 0 || k >= N * N || this.grid[k]) continue;
          const p = this.pos(k), d = Math.hypot(p.x - x, p.z - z);
          if (d < bd) { bd = d; best = k; }
        }
        if (best >= 0) return best;
      }
      return c;
    }
    walkable(ax, az, bx, bz) {
      const l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / (CELL * 0.5));
      for (let i = 1; i <= n; i++) if (this.grid[this.cellOf(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)]) return false;
      return true;
    }
    /* A* path as a list of points, or null */
    path(ax, az, bx, bz) {
      const N = this.N, grid = this.grid, start = this.freeCell(ax, az), goal = this.freeCell(bx, bz);
      if (!this.g) { this.g = new Float32Array(N * N); this.from = new Int32Array(N * N); this.seen = new Int32Array(N * N); this.done = new Int32Array(N * N); this.stamp = 0; }
      const { g, from, seen, done } = this, stamp = ++this.stamp;
      const heap = [], gx = goal % N, gz = Math.floor(goal / N);
      const h = (c) => { const dx = Math.abs((c % N) - gx), dz = Math.abs(Math.floor(c / N) - gz); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
      const push = (f, c) => {
        let i = heap.length;
        heap.push(null);
        while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= f) break; heap[i] = heap[p]; i = p; }
        heap[i] = [f, c];
      };
      const pop = () => {
        const top = heap[0], last = heap.pop();
        if (heap.length) {
          let i = 0;
          for (;;) {
            let k = i * 2 + 1;
            if (k >= heap.length) break;
            if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++;
            if (heap[k][0] >= last[0]) break;
            heap[i] = heap[k];
            i = k;
          }
          heap[i] = last;
        }
        return top[1];
      };
      g[start] = 0; seen[start] = stamp; from[start] = -1;
      push(h(start), start);
      while (heap.length) {
        const c = pop();
        if (done[c] === stamp) continue;
        done[c] = stamp;
        if (c === goal) break;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const k = c + dj * N + di;
          if (k < 0 || k >= N * N || grid[k] || done[k] === stamp) continue;
          if (di && dj && (grid[c + di] || grid[c + dj * N])) continue;
          const cost = g[c] + (di && dj ? 1.414 : 1);
          if (seen[k] !== stamp || cost < g[k]) { g[k] = cost; seen[k] = stamp; from[k] = c; push(cost + h(k), k); }
        }
      }
      if (done[goal] !== stamp) return null;
      const cells = [];
      for (let c = goal; c >= 0; c = from[c]) cells.push(this.pos(c));
      cells.reverse();
      /* straighten */
      const out = [];
      let a = cells[0];
      for (let i = 2; i < cells.length; i++) if (!this.walkable(a.x, a.z, cells[i].x, cells[i].z)) { a = cells[i - 1]; out.push(a); }
      out.push(cells[cells.length - 1]);
      return out;
    }
    /* picture for the minimap */
    picture(ground) {
      const c = document.createElement('canvas');
      c.width = c.height = 512;
      const g = c.getContext('2d'), k = 512 / (this.half * 2);
      g.fillStyle = ground;
      g.fillRect(0, 0, 512, 512);
      for (const [x, z, w, d, col] of this.map) { g.fillStyle = col; g.fillRect((x + this.half) * k, (z + this.half) * k, Math.max(2, w * k), Math.max(2, d * k)); }
      return c;
    }
  }
  NS.World = World;

  /* ---------------- missions ----------------
     +x east, +z south. The squad enters at the south and heads north.
     enemies: [x, z, patrol points...] */
  NS.MISSIONS = [
    {
      id: 'cold-storage', name: 'Cold Storage', place: 'Marrow Street warehouse', half: 30,
      brief: 'The Ashen Circle is holding a night clerk in the back office. Bring them out to the van.',
      time: 22.5, weather: 'clear', ground: '#2d333c', par: 180, reward: 'shotgun',
      spawn: [0, 26], exit: [0, 25],
      hostages: [{ x: 13, z: -18, name: 'Ines' }], devices: [],
      enemies: [
        [-8, 2, [-8, -4], [-8, 8]], [8, -6, [8, -10], [8, 6]], [-2, -12, [-14, -12], [2, -12]],
        [13, -13], [-16, 14, [-16, 14], [-4, 18]],
      ],
      build(W) {
        const M = W.M;
        W.floor(M.asphalt, -30, -30, 30, 30, 0, 8);
        W.building(-20, -22, 20, 12, { h: 5, mat: M.brick, floor: M.concrete, roofMat: M.rust,
          doors: { s: [[10, 3], [30, 3]], w: [[20, 2]], e: [[17, 2]] }, windows: { s: [[4, 2], [20, 3], [36, 2]], n: [[8, 2], [20, 2]] } });
        for (const x of [-14, -4, 4]) { W.shelf(x, -3, 9, true); W.shelf(x, -15, 5, true); }
        /* back office */
        W.wall(8, -22, 8, -14, { mat: M.plaster, windows: [[4, 2]] });
        W.wall(8, -14, 20, -14, { mat: M.plaster, doors: [[3, 2]], windows: [[8, 2.5]] });
        W.table(17, -19, 2, 1);
        for (const [x, z, s] of [[-9, 6, 1.2], [-1, 2, 1.1], [0, 2, 1.1], [11, 3, 1.4], [15, -6, 1.2], [-17, -18, 1.3], [1, -19, 1.1], [13, 7, 1.1], [-2, -8, 1.2]]) W.crate(x, z, s);
        W.crate(11.2, -2, 1.1, 2.2);
        W.container(-23, 2, M.blue, true); W.container(23, -6, M.red, true);
        for (const [x, z] of [[-6, 17], [6, 18], [7, 17.4], [-22, 22], [18, 16], [24, 8]]) W.barrel(x, z);
        W.crate(-10, 19, 1.3); W.crate(11, 21, 1.1);
        W.car(-5, 25, 'van', 0x1d2633, Math.PI / 2);
        W.car(15, 24, 'truck', 0x8a8f96, Math.PI / 2);
        for (const [x, z] of [[-14, 16], [14, 16], [-24, -18], [24, -20]]) W.lampPost(x, z);
        for (const s of [-1, 1]) { W.wall(s * 29, -29, s * 29, 29, { h: 2.6, mat: M.brick }); }
        W.wall(-29, -29, 29, -29, { h: 2.6, mat: M.brick });
      },
    },
    {
      id: 'tide-line', name: 'Tide Line', place: 'Grey Wharf harbour', half: 36,
      brief: 'Two signal jammers on the wharf are blinding the coast radio. Disarm both, then return to the gate.',
      time: 18.4, weather: 'clear', ground: '#39434b', par: 240, reward: 'sniper',
      spawn: [-24, 30], exit: [-24, 30],
      hostages: [], devices: [{ x: 20, z: -18, name: 'Jammer A' }, { x: -20, z: -20, name: 'Jammer B' }],
      enemies: [
        [-6, 14, [-18, 14], [6, 14]], [14, 2, [14, 14], [14, -6]], [-12, -4, [-12, 6], [-12, -12]],
        [22, -14], [-18, -17, [-24, -17], [-8, -17]], [2, -14, [2, -22], [2, -2]], [26, 12],
      ],
      build(W) {
        const M = W.M;
        W.floor(M.concrete, -36, -27, 36, 36, 0, 6);
        /* the quay edge and the sea */
        W.deco(M.dark, 0, -1.2, -27.2, 72, 1.25, 0.6);
        W.solid(-36, 0, -36, 36, 1.0, -27, 'rail');
        for (let x = -34; x <= 34; x += 4) { W.geo(M.dark, new THREE.CylinderGeometry(0.22, 0.28, 0.6, 10).translate(x, 0.3, -26.4), x, -26.4); W.solid(x - 0.25, 0, -26.65, x + 0.25, 0.6, -26.15); }
        const sea = new THREE.Mesh(new THREE.PlaneGeometry(600, 300).rotateX(-Math.PI / 2), M.water);
        sea.position.set(0, -0.9, -177);
        W.group.add(sea);
        /* a freighter alongside */
        W.deco(M.rust, 2, -0.8, -34, 34, 3.4, 7, [4, 3.4]);
        W.deco(M.white, 14, 2.6, -34, 6, 4, 5);
        W.deco(M.red, 14, 6.6, -34, 2, 2.4, 2);
        /* gantry crane */
        for (const x of [-30, -14]) for (const z of [-24, -10]) { W.block(M.yellow, x, z, 0.8, 14, 0.8); }
        W.deco(M.yellow, -22, 13.5, -24, 17, 0.8, 0.8); W.deco(M.yellow, -22, 13.5, -10, 17, 0.8, 0.8);
        W.deco(M.yellow, -22, 14.2, -20, 1, 0.8, 22); W.deco(M.red, -22, 10, -20, 6, 2.5, 2.5);
        for (const [x, z, m, az] of [[-8, 8, 'red', false], [4, 8, 'blue', false], [-18, 2, 'green', true], [8, -4, 'yellow', true], [-6, -6, 'rust', false], [22, -6, 'red', false], [26, -22, 'blue', true], [14, -20, 'green', false], [-28, 12, 'blue', true], [-4, 24, 'rust', false], [10, 22, 'red', false]]) W.container(x, z, M[m], az);
        W.container(-8, 8, M.blue, false, 2.6); W.container(8, -4, M.red, true, 2.6); W.container(26, -22, M.yellow, true, 2.6);
        /* harbour office */
        W.building(18, 6, 32, 18, { mat: M.panel, floor: M.tile, doors: { w: [[6, 2.2]], s: [[10, 2]] }, windows: { w: [[2.4, 2], [10, 2]], n: [[3, 2], [10, 2]], s: [[3.5, 2.5]] } });
        W.table(27, 10, 2.4, 1); W.table(23, 15, 1.6, 0.9); W.crate(30, 16, 1.2);
        for (const [x, z] of [[-22, 20], [-2, 2], [18, -12], [-14, -18], [6, -20], [16, 28]]) { W.crate(x, z, 1.2); W.barrel(x + 1.3, z); }
        W.sandbags(-2, -12, 4); W.sandbags(20, -12, 3); W.sandbags(-17, -14, 3);
        W.car(2, 30, 'truck', 0x44566b, 0); W.car(-31, 24, 'suv', 0x22282f, 0);
        for (const [x, z] of [[-26, -2], [2, 16], [30, -14], [-6, -24], [12, 10]]) W.lampPost(x, z);
        for (const s of [-1, 1]) W.wall(s * 35, -26, s * 35, 35, { h: 2.2, mat: M.panel });
        W.wall(-35, 35, 35, 35, { h: 2.2, mat: M.panel });
      },
    },
    {
      id: 'lantern-village', name: 'Lantern Village', place: 'Orchard hamlet of Pell', half: 34,
      brief: 'Two villagers are locked in houses on either side of the square. Lead both to the south road.',
      time: 10.5, weather: 'clear', ground: '#4d6a39', par: 270, reward: null,
      spawn: [0, 30], exit: [0, 29],
      hostages: [{ x: -21, z: -12, name: 'Tomas' }, { x: 20, z: -20, name: 'Wren' }], devices: [],
      enemies: [
        [-2, 2, [-10, 2], [10, 2]], [3, -10, [3, -22], [3, -6]], [-18, 6, [-26, 8], [-12, 8]],
        [-18, -11], [17, -18], [22, 2, [14, 2], [28, 2]], [-3, -24, [-16, -20], [8, -26]],
      ],
      build(W) {
        const M = W.M;
        W.floor(M.grass, -34, -34, 34, 34, 0, 6);
        W.floor(M.dirt, -3, -30, 3, 34, 0.02, 5);
        W.floor(M.dirt, -30, -3, 30, 3, 0.03, 5);
        const house = (x0, z0, x1, z1, mat, doors, windows) => {
          W.building(x0, z0, x1, z1, { mat, doors, windows, roofMat: M.roofred });
          const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
          for (let i = 0; i < 4; i++) W.deco(M.roofred, cx, 3.45 + i * 0.38, cz, w + 0.8, 0.4, (d + 0.8) * (1 - i * 0.24), [2, 1]);
          W.deco(M.brick, x0 + 1.4, 3.4, z0 + 1.4, 0.8, 2.4, 0.8);
        };
        house(-27, -16, -16, -7, M.plaster, { e: [[4.5, 2]], s: [[3, 1.8]] }, { s: [[8, 2]], n: [[5.5, 2]], w: [[4.5, 2]] });
        house(14, -25, 25, -15, M.brick, { w: [[5, 2]], s: [[8, 1.8]] }, { s: [[3, 2]], e: [[5, 2]], n: [[5.5, 2]] });
        house(9, 8, 19, 17, M.plaster, { w: [[4.5, 2]], n: [[7, 1.8]] }, { n: [[3, 2]], s: [[5, 2.5]] });
        house(-22, 12, -11, 21, M.brick, { e: [[4.5, 2]], n: [[8, 1.8]] }, { n: [[3, 2]], s: [[5, 2.5]], w: [[4.5, 2]] });
        house(-14, -30, -6, -23, M.plaster, { s: [[4, 2]] }, { e: [[3.5, 2]] });
        W.bed(-25.5, -13); W.table(-19, -9.5); W.bed(23, -23); W.table(17, -22);
        W.table(15, 13); W.bed(17.5, 15); W.table(-17, 17); W.bed(-20.5, 14);
        /* well */
        W.geo(M.brick, new THREE.CylinderGeometry(1.3, 1.4, 1, 16).translate(6.5, 0.5, -6.5), 6.5, -6.5);
        W.solid(5.3, 0, -7.7, 7.7, 1, -5.3);
        for (const x of [5.4, 7.6]) W.deco(M.wood, x, 1, -6.5, 0.15, 1.6, 0.15);
        W.deco(M.roofred, 6.5, 2.6, -6.5, 3, 0.2, 2);
        /* market stalls */
        for (const [x, z] of [[-9, -6], [-9, 6.5], [9, -14], [-7, -15]]) {
          W.table(x, z, 2.6, 1);
          for (const s of [-1, 1]) W.deco(M.wood, x + s * 1.35, 0, z - 0.7, 0.1, 2.4, 0.1);
          W.deco(M.cloth, x, 2.35, z - 0.2, 3, 0.08, 1.8);
          W.crate(x + 1.9, z, 0.8);
        }
        for (const [x, z, l, a] of [[-8, 14, 7, false], [8, -2, 4, false], [-30, -2, 5, true], [12, -8, 6, true], [-12, -18, 5, false], [24, -8, 6, false], [6, 20, 5, true]]) W.block(M.brick, x, z, a ? 0.4 : l, 1.1, a ? l : 0.4);
        const r = rng(44);
        for (let i = 0; i < 46; i++) {
          const a = r() * Math.PI * 2, d = 27 + r() * 6, x = Math.cos(a) * d, z = Math.sin(a) * d;
          if (Math.abs(x) > 6 || z < 0) W.tree(x, z, r() < 0.3);
        }
        for (const [x, z] of [[-26, 24], [24, 24], [28, -28], [-28, -26], [22, 12], [-6, -2]]) W.tree(x, z);
        W.car(-6, 27, 'van', 0x2b3a2e, 0); W.car(25, -3.5, 'suv', 0x6a2f24, Math.PI / 2);
        for (const [x, z] of [[-4, 4], [4, -18], [-4, 22]]) W.lampPost(x, z);
        for (const s of [-1, 1]) { W.wall(s * 33, -33, s * 33, 33, { h: 1.6, mat: M.wood }); W.wall(-33, s * 33, 33, s * 33, { h: 1.6, mat: M.wood }); }
      },
    },
    {
      id: 'white-silence', name: 'White Silence', place: 'Hollin polar station', half: 34,
      brief: 'A charge is set on the station generator. Disarm it before the timer ends, free the researcher and reach the snowcat.',
      time: 14, weather: 'snow', ground: '#9fb0c4', par: 210, reward: null, fuse: 420,
      spawn: [2, 30], exit: [2, 29],
      hostages: [{ x: 18, z: -6, name: 'Dr. Okafor' }], devices: [{ x: -18, z: -20, name: 'Generator charge', wires: true }],
      enemies: [
        [0, 6, [-10, 6], [10, 6]], [-14, -8, [-14, 2], [-14, -12]], [9, -12, [9, -20], [9, 2]],
        [-20, -21], [20, -3], [-4, -22, [-8, -24], [8, -24]], [24, 14, [24, 22], [24, 4]], [-22, 14],
      ],
      build(W) {
        const M = W.M;
        W.floor(M.snow, -34, -34, 34, 34, 0, 7);
        const hut = (x0, z0, x1, z1, doors, windows) => {
          W.building(x0, z0, x1, z1, { mat: M.panel, floor: M.tile, roofMat: M.white, roofTop: M.snow, doors, windows });
          W.deco(M.red, (x0 + x1) / 2, 3.46, (z0 + z1) / 2, (x1 - x0) * 0.5, 0.25, 0.8);
        };
        hut(-26, -26, -12, -14, { s: [[9, 2.4]], e: [[8, 2]] }, { s: [[3.5, 2]], w: [[6, 2]] });
        hut(11, -12, 24, 0, { w: [[5, 2.2]], s: [[9, 2]] }, { w: [[10, 1.8]], s: [[3, 2.5]], n: [[6, 3]] });
        hut(-10, -12, 4, -3, { s: [[3, 2.2]], n: [[10, 2.2]] }, { s: [[9, 3]], w: [[4.5, 2]], e: [[4.5, 2]] });
        hut(-26, 8, -16, 20, { e: [[6, 2.2]] }, { e: [[2.4, 1.8]], s: [[5, 2]] });
        W.block(M.yellow, -21, -23, 3, 1.8, 1.6); W.shelf(-14, -22, 5, true);
        W.table(-4, -8, 3, 1.2); W.table(16, -9, 2, 1); W.bed(22.5, -9); W.bed(22.5, -2.5);
        W.shelf(-24.5, 15, 6, true); W.table(-20, 11);
        /* mast and fuel tanks */
        for (const s of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) W.block(M.metal, 20 + s[0], -24 + s[1], 0.18, 16, 0.18);
        for (let y = 2; y < 16; y += 2.4) W.deco(M.metal, 20, y, -24, 2.3, 0.12, 2.3);
        W.deco(M.red1, 20, 16.2, -24, 0.3, 0.3, 0.3);
        for (const [x, z] of [[-2, -20], [4, -20]]) {
          W.geo(M.white, new THREE.CylinderGeometry(1.4, 1.4, 4.5, 18).rotateZ(Math.PI / 2).translate(x, 1.7, z), x, z);
          W.solid(x - 2.25, 0, z - 1.4, x + 2.25, 3.1, z + 1.4);
          for (const s of [-1.5, 1.5]) W.deco(M.dark, x + s, 0, z, 0.3, 0.8, 2.2);
        }
        for (const [x, z] of [[-6, 12], [8, 10], [14, 6], [-12, 20], [12, 20], [-2, 2], [28, -14], [-30, -4], [6, -28]]) W.crate(x, z, 1.3);
        for (const [x, z] of [[-5, 12], [9, 10], [-30, -2]]) W.barrel(x + 0.5, z);
        for (const [x, z, l, a] of [[0, 16, 6, false], [-8, 2, 3, true], [10, -18, 3, true], [20, 10, 5, false], [-18, 2, 5, false]]) W.block(M.snow, x, z, a ? 0.9 : l, 1.05, a ? l : 0.9);
        W.car(8, 29, 'truck', 0xc4551f, Math.PI / 2); W.car(-18, 28, 'suv', 0xc4551f, Math.PI / 2);
        const r = rng(71);
        for (let i = 0; i < 40; i++) { const a = r() * Math.PI * 2, d = 29 + r() * 4, x = clamp(Math.cos(a) * d * 1.2, -32, 32), z = clamp(Math.sin(a) * d * 1.2, -32, 32); if (Math.abs(x) > 24 || z < -28) W.tree(x, z, true, true); }
        for (const [x, z] of [[-9, 24], [13, 24], [6, -2]]) W.lampPost(x, z);
        for (const s of [-1, 1]) { W.wall(s * 33, -33, s * 33, 33, { h: 1.4, mat: M.snow }); W.wall(-33, s * 33, 33, s * 33, { h: 1.4, mat: M.snow }); }
      },
    },
    {
      id: 'skyline-vigil', name: 'Skyline Vigil', place: 'Roof of the Castellan Tower', half: 30,
      brief: 'The last cell is on the tower roof. Free the engineer, shut down the uplink relay and wait at the helipad.',
      time: 23.4, weather: 'rain', ground: '#2b323d', par: 240, reward: null,
      spawn: [-18, 24], exit: [16, -18],
      hostages: [{ x: -17, z: -17, name: 'Sol' }], devices: [{ x: 18, z: 12, name: 'Uplink relay', wires: true }],
      enemies: [
        [-6, 10, [-14, 8], [6, 8]], [6, -4, [6, -14], [6, 10]], [-14, -6, [-22, -4], [-4, -4]],
        [-18, -18], [16, 7], [18, -16, [10, -20], [22, -12]], [-2, -20, [-8, -20], [4, -20]], [22, 22, [10, 22], [24, 22]],
      ],
      build(W) {
        const M = W.M;
        W.floor(M.roofdeck, -30, -30, 30, 30, 0, 4);
        for (const s of [-1, 1]) { W.wall(s * 29.5, -29.5, s * 29.5, 29.5, { h: 1.1, t: 0.6, mat: M.concrete }); W.wall(-29.5, s * 29.5, 29.5, s * 29.5, { h: 1.1, t: 0.6, mat: M.concrete }); }
        /* the tower itself and the city around it */
        W.deco(M.tower[0], 0, -60, 0, 60.4, 59.9, 60.4, [12, 12.8]);
        const r = rng(91);
        for (let i = 0; i < 70; i++) {
          const a = r() * Math.PI * 2, d = 60 + r() * 150, w = 12 + r() * 18, h = 20 + r() * (d > 110 ? 85 : 45);
          W.deco(M.tower[(r() * 3) | 0], Math.cos(a) * d, -60, Math.sin(a) * d, w, h, w, [12, 12.8]);
        }
        W.deco(M.dark, 0, -60.5, 0, 500, 0.4, 500, [40, 40]);
        /* penthouse and machine room */
        W.building(-24, -24, -10, -12, { mat: M.panel, floor: M.tile, doors: { s: [[10, 2.2]], e: [[6, 2.2]] }, windows: { s: [[4, 3]], e: [[2, 2]] } });
        W.table(-21, -20, 2, 1); W.shelf(-12, -21, 4, true);
        W.building(12, 8, 24, 18, { mat: M.brick, floor: M.concrete, doors: { w: [[5, 2.2]], n: [[9, 2]] }, windows: { n: [[3, 2.5]], w: [[1.6, 1.6]] } });
        W.block(M.dark, 22, 16, 2, 2, 1.4); W.deco(M.cyan, 22, 1.3, 15.28, 1.2, 0.2, 0.05);
        for (const [x, z] of [[-18, 6], [-12, 16], [0, 14], [-2, -12], [0, -12], [12, -2], [22, -2], [-24, 2], [2, 22]]) {
          W.block(M.metal, x, z, 2.2, 1.15, 1.6);
          W.deco(M.dark, x, 1.15, z, 1.5, 0.08, 1.1);
        }
        for (const [x, z] of [[-6, -2], [14, -6], [-16, -2]]) { W.block(M.panel, x, z, 2.6, 2.6, 2.6); }
        W.block(M.concrete, 0, 2, 7, 1.05, 0.6); W.block(M.concrete, 12, -12, 0.6, 1.05, 5); W.block(M.concrete, -6, 20, 0.6, 1.05, 4);
        for (const [x, z] of [[-26, -26], [26, 26], [-26, 12]]) { W.block(M.rust, x, z, 2.4, 3, 2.4); W.deco(M.red1, x, 4.8, z, 0.2, 0.2, 0.2); W.deco(M.metal, x, 3, z, 0.1, 1.8, 0.1); }
        /* helipad */
        W.geo(M.dark, new THREE.CylinderGeometry(7, 7, 0.08, 32).translate(16, 0.04, -18), 16, -18);
        for (const s of [-1.6, 1.6]) W.deco(M.white, 16 + s, 0.08, -18, 0.6, 0.03, 5);
        W.deco(M.white, 16, 0.08, -18, 3.2, 0.03, 0.6);
        for (let i = 0; i < 12; i++) W.deco(M.cyan, 16 + Math.cos(i / 12 * 6.283) * 6.7, 0.08, -18 + Math.sin(i / 12 * 6.283) * 6.7, 0.25, 0.1, 0.25);
        for (const [x, z] of [[-4, 27], [27, -4], [-27, -6], [8, -26], [6, 12]]) W.lampPost(x, z);
      },
    },
  ];
})();
