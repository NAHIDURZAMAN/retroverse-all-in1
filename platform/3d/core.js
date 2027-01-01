/* =========================================================
   RetroVerse 3D: a small shared engine on top of three.js
   Read platform/3d/README.md for the API.
   Everything (textures, models, sounds) is made in code.
   ========================================================= */
'use strict';

(function () {
  const THREE = window.THREE;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  /* shortest signed difference between two angles */
  const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  function rng(seed) {
    let s = seed >>> 0 || 1;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------------- procedural textures ---------------- */
  function canvasTex(w, h, draw, opts) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (!opts || !opts.linear) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  function speckle(g, w, h, r, n, a, size) {
    for (let i = 0; i < n; i++) {
      const v = r() < 0.5 ? 0 : 255;
      g.fillStyle = `rgba(${v},${v},${v},${a * r()})`;
      const s = 1 + r() * (size || 2);
      g.fillRect(r() * w, r() * h, s, s);
    }
  }

  const FACADES = {
    glass: { wall: '#31465e', frame: '#8fa6bd', glass: ['#3d6a8f', '#6fa8c9'], cols: 4, rows: 4, pad: 0.04, lit: 0.45, rough: 0.12, metal: 0.65 },
    teal: { wall: '#2c4a4a', frame: '#c3d0cc', glass: ['#1f5a5c', '#74c2b8'], cols: 3, rows: 4, pad: 0.08, lit: 0.45, rough: 0.14, metal: 0.6 },
    bronze: { wall: '#4a3a2a', frame: '#c9a878', glass: ['#4a3826', '#b58a55'], cols: 6, rows: 4, pad: 0.1, lit: 0.45, rough: 0.2, metal: 0.65 },
    dark: { wall: '#1d2430', frame: '#3b4658', glass: ['#1c2b42', '#41597c'], cols: 5, rows: 4, pad: 0.07, lit: 0.55, rough: 0.16, metal: 0.6 },
    office: { wall: '#b9b2a4', frame: '#6d675e', glass: ['#2c3f52', '#5d7d98'], cols: 4, rows: 4, pad: 0.18, lit: 0.4, rough: 0.7, metal: 0.05 },
    brick: { wall: '#8e4b39', frame: '#e4d8c6', glass: ['#26333f', '#54707f'], cols: 4, rows: 4, pad: 0.24, lit: 0.35, rough: 0.9, metal: 0, bricks: true },
    stucco: { wall: '#d8c39c', frame: '#7a5a41', glass: ['#2b3a45', '#62808c'], cols: 3, rows: 4, pad: 0.25, lit: 0.4, rough: 0.92, metal: 0, balcony: true },
    pastel: { wall: '#9fc2bd', frame: '#f3f0e8', glass: ['#2b3a45', '#6b8d9a'], cols: 3, rows: 4, pad: 0.25, lit: 0.4, rough: 0.9, metal: 0, balcony: true },
    slum: { wall: '#8d8375', frame: '#54483b', glass: ['#232a2c', '#4a5550'], cols: 4, rows: 4, pad: 0.27, lit: 0.3, rough: 0.97, metal: 0, grime: true },
    metal: { wall: '#7d8790', frame: '#4b535b', glass: ['#2a333b', '#4d5c68'], cols: 3, rows: 2, pad: 0.3, lit: 0.2, rough: 0.55, metal: 0.45, ribs: true },
    shop: { wall: '#3b3f4a', frame: '#c9ccd4', glass: ['#35506a', '#9cc4d8'], cols: 4, rows: 1, pad: 0.06, lit: 0.95, rough: 0.25, metal: 0.3 },
  };

  /* A wall texture (4 floors high) plus the matching "lit windows" map */
  function facadeTextures(style, seed) {
    const s = FACADES[style] || FACADES.office;
    const W = 256, H = 256, r = rng(seed || 7);
    const cw = W / s.cols, ch = H / s.rows;
    const lit = [];
    for (let i = 0; i < s.cols * s.rows; i++) lit.push(r() < s.lit);
    const map = canvasTex(W, H, (g) => {
      g.fillStyle = s.wall;
      g.fillRect(0, 0, W, H);
      if (s.bricks) {
        for (let y = 0; y < H; y += 8) {
          for (let x = (y / 8) % 2 ? -8 : 0; x < W; x += 16) {
            g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,200,170'},${r() * 0.18})`;
            g.fillRect(x + 1, y + 1, 14, 6);
          }
          g.fillStyle = 'rgba(230,220,200,.18)';
          g.fillRect(0, y, W, 1);
        }
      }
      if (s.ribs) for (let x = 0; x < W; x += 10) { g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x, 0, 3, H); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + 4, 0, 2, H); }
      speckle(g, W, H, r, 900, 0.14, 3);
      if (s.grime) for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(40,28,15,${r() * 0.25})`; g.fillRect(r() * W, r() * H, 3 + r() * 24, 8 + r() * 50); }
      for (let j = 0; j < s.rows; j++) {
        for (let i = 0; i < s.cols; i++) {
          const x = i * cw + cw * s.pad, y = j * ch + ch * (s.rows === 1 ? 0.16 : s.pad);
          const w = cw * (1 - 2 * s.pad), h = ch * (s.rows === 1 ? 0.84 : 1 - 2 * s.pad + 0.06);
          g.fillStyle = s.frame;
          g.fillRect(x - 3, y - 3, w + 6, h + 6);
          const gr = g.createLinearGradient(x, y, x + w * 0.4, y + h);
          gr.addColorStop(0, s.glass[1]);
          gr.addColorStop(1, s.glass[0]);
          g.fillStyle = gr;
          g.fillRect(x, y, w, h);
          g.fillStyle = 'rgba(255,255,255,.12)';
          g.beginPath();
          g.moveTo(x, y + h * 0.6);
          g.lineTo(x + w * 0.7, y);
          g.lineTo(x + w, y);
          g.lineTo(x, y + h);
          g.fill();
          g.fillStyle = s.frame;
          g.fillRect(x + w / 2 - 1, y, 2, h);
          if (r() < 0.25) { g.fillStyle = 'rgba(225,215,190,.55)'; g.fillRect(x, y, w, h * (0.2 + r() * 0.35)); }
          if (s.balcony && j > 0) { g.fillStyle = s.frame; g.fillRect(x - 6, y + h - 8, w + 12, 3); for (let k = 0; k < w + 12; k += 7) g.fillRect(x - 6 + k, y + h - 8, 2, 10); }
          if (s.grime && r() < 0.2) { g.fillStyle = '#6b5438'; g.fillRect(x, y + r() * h * 0.6, w, h * 0.3); }
        }
        if (s.rows > 1) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, j * ch + ch - 2, W, 3); }
      }
      if (s.rows === 1) { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, 0, W, H * 0.13); g.fillRect(0, H - 10, W, 10); }
    });
    const glow = canvasTex(W, H, (g) => {
      g.fillStyle = '#000';
      g.fillRect(0, 0, W, H);
      for (let j = 0; j < s.rows; j++) {
        for (let i = 0; i < s.cols; i++) {
          if (!lit[j * s.cols + i]) continue;
          const x = i * cw + cw * s.pad, y = j * ch + ch * (s.rows === 1 ? 0.16 : s.pad);
          const w = cw * (1 - 2 * s.pad), h = ch * (s.rows === 1 ? 0.84 : 1 - 2 * s.pad + 0.06);
          const warm = r() < 0.75;
          const gr = g.createLinearGradient(x, y, x, y + h);
          gr.addColorStop(0, warm ? '#ffe2a6' : '#d6ecff');
          gr.addColorStop(1, warm ? '#8a5a24' : '#4a6a92');
          g.fillStyle = gr;
          g.fillRect(x, y, w, h);
          g.fillStyle = 'rgba(0,0,0,.55)';
          g.fillRect(x + w / 2 - 1, y, 2, h);
          if (r() < 0.4) g.fillRect(x + r() * w * 0.6, y + h * 0.55, w * 0.25, h * 0.45);
        }
      }
    });
    return { map, glow, rough: s.rough, metal: s.metal, rows: s.rows };
  }

  const textures = {
    facade: facadeTextures,
    /* lanes: 2 or 4. u across the road, v along it (tile = 12 m) */
    asphalt(lanes) {
      const r = rng(11 + (lanes || 0));
      return canvasTex(256, 256, (g, w, h) => {
        g.fillStyle = '#313439';
        g.fillRect(0, 0, w, h);
        speckle(g, w, h, r, 5000, 0.12, 2);
        for (let i = 0; i < 12; i++) { g.strokeStyle = `rgba(10,10,12,${0.2 + r() * 0.2})`; g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += r() * 30 - 15; y += r() * 30 - 15; g.lineTo(x, y); } g.stroke(); }
        if (!lanes) return;
        g.fillStyle = 'rgba(0,0,0,.10)';
        for (let i = 0; i < lanes; i++) { g.fillRect((i + 0.2) * (w / lanes), 0, w / lanes * 0.18, h); g.fillRect((i + 0.62) * (w / lanes), 0, w / lanes * 0.18, h); }
        g.fillStyle = '#d9dbe0';
        g.fillRect(6, 0, 4, h);
        g.fillRect(w - 10, 0, 4, h);
        g.fillStyle = '#e8b923';
        g.fillRect(w / 2 - 5, 0, 3, h);
        g.fillRect(w / 2 + 2, 0, 3, h);
        if (lanes > 2) { g.fillStyle = '#d9dbe0'; for (const x of [w / 4, (3 * w) / 4]) g.fillRect(x - 2, 20, 4, h * 0.45); }
      });
    },
    crosswalk() {
      const r = rng(5);
      return canvasTex(256, 256, (g, w, h) => {
        g.fillStyle = '#313439';
        g.fillRect(0, 0, w, h);
        speckle(g, w, h, r, 4000, 0.12, 2);
        g.fillStyle = 'rgba(225,227,232,.85)';
        for (let x = 40; x < w - 40; x += 26) { g.fillRect(x, 6, 13, 30); g.fillRect(x, h - 36, 13, 30); g.fillRect(6, x, 30, 13); g.fillRect(w - 36, x, 30, 13); }
      });
    },
    pavement(base) {
      const r = rng(23);
      return canvasTex(256, 256, (g, w, h) => {
        g.fillStyle = base || '#9a9c9f';
        g.fillRect(0, 0, w, h);
        for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${r() * 0.1})`; g.fillRect(x, y, 32, 32); }
        speckle(g, w, h, r, 2500, 0.15, 2);
        g.fillStyle = 'rgba(0,0,0,.25)';
        for (let i = 0; i < w; i += 32) { g.fillRect(i, 0, 1, h); g.fillRect(0, i, w, 1); }
      });
    },
    ground(base, fleck, seed) {
      const r = rng(seed || 31);
      return canvasTex(256, 256, (g, w, h) => {
        g.fillStyle = base;
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 240; i++) { g.fillStyle = fleck[(r() * fleck.length) | 0]; g.globalAlpha = 0.18 + r() * 0.2; g.beginPath(); g.ellipse(r() * w, r() * h, 3 + r() * 16, 3 + r() * 12, r() * 3, 0, 7); g.fill(); }
        g.globalAlpha = 1;
        for (let i = 0; i < 3500; i++) { g.fillStyle = fleck[(r() * fleck.length) | 0]; g.fillRect(r() * w, r() * h, 1.5, 3); }
        speckle(g, w, h, r, 1200, 0.15, 2);
      });
    },
    grass() { return textures.ground('#4c6b35', ['#3b5a2a', '#62813f', '#7c8f4a', '#35502a'], 41); },
    sand() { return textures.ground('#d5bd8a', ['#c4a873', '#e4d0a2', '#b9a06f'], 43); },
    concrete() { return textures.pavement('#8b8d90'); },
    /* normal map for water */
    waterNormal() {
      const N = 128;
      return canvasTex(N, N, (g) => {
        const img = g.createImageData(N, N);
        const k = (Math.PI * 2) / N;
        const hgt = (x, y) => Math.sin(k * (3 * x + y)) * 0.5 + Math.sin(k * (-2 * x + 5 * y)) * 0.3 + Math.sin(k * (7 * x + 6 * y)) * 0.18 + Math.sin(k * (11 * x - 9 * y)) * 0.1;
        for (let y = 0; y < N; y++) {
          for (let x = 0; x < N; x++) {
            const dx = hgt(x + 1, y) - hgt(x - 1, y), dy = hgt(x, y + 1) - hgt(x, y - 1);
            const l = Math.hypot(dx * 2, dy * 2, 1), i = (y * N + x) * 4;
            img.data[i] = 128 - (dx * 2 * 127) / l;
            img.data[i + 1] = 128 - (dy * 2 * 127) / l;
            img.data[i + 2] = 128 + 127 / l;
            img.data[i + 3] = 255;
          }
        }
        g.putImageData(img, 0, 0);
      }, { linear: true });
    },
    glow(color) {
      return canvasTex(64, 64, (g) => {
        const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        gr.addColorStop(0, color || 'rgba(255,255,255,1)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, 64, 64);
      });
    },
    sign(text, bg, fg) {
      return canvasTex(512, 96, (g, w, h) => {
        g.fillStyle = bg || '#131a2e';
        g.fillRect(0, 0, w, h);
        g.strokeStyle = fg || '#5de4ff';
        g.lineWidth = 5;
        g.strokeRect(6, 6, w - 12, h - 12);
        g.fillStyle = fg || '#5de4ff';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        let size = 56;
        do { g.font = `800 ${size}px system-ui, sans-serif`; size -= 3; } while (g.measureText(text).width > w - 40 && size > 20);
        g.fillText(text, w / 2, h / 2 + 3);
      });
    },
  };

  /* ---------------- geometry helpers ---------------- */
  /* Merge geometries (position, normal, uv and optionally color) into one */
  function mergeGeometries(list) {
    let nv = 0, ni = 0;
    for (const g of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
    const hasColor = list.some((g) => g.attributes.color);
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
    const col = hasColor ? new Float32Array(nv * 3).fill(1) : null;
    const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let v = 0, i = 0;
    for (const g of list) {
      const n = g.attributes.position.count;
      pos.set(g.attributes.position.array, v * 3);
      if (g.attributes.normal) nor.set(g.attributes.normal.array, v * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, v * 2);
      if (col && g.attributes.color) col.set(g.attributes.color.array, v * 3);
      if (g.index) for (let k = 0; k < g.index.count; k++) idx[i++] = g.index.array[k] + v;
      else for (let k = 0; k < n; k++) idx[i++] = v + k;
      v += n;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    return out;
  }
  const tmpColor = new THREE.Color();
  function paint(geo, color) {
    tmpColor.set(color);
    const n = geo.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([tmpColor.r, tmpColor.g, tmpColor.b], i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return geo;
  }
  function boxGeo(w, h, d, x, y, z) { return new THREE.BoxGeometry(w, h, d).translate(x || 0, y || 0, z || 0); }

  /* Collects static geometry and builds one mesh per material per map chunk */
  class Batch {
    constructor(chunk) {
      this.chunk = chunk || 160;
      this.buckets = new Map();
    }
    bucket(mat, x, z) {
      const key = mat.uuid + ':' + Math.floor(x / this.chunk) + ':' + Math.floor(z / this.chunk);
      let b = this.buckets.get(key);
      if (!b) this.buckets.set(key, (b = { mat, pos: [], nor: [], uv: [], idx: [] }));
      return b;
    }
    /* four corners counter-clockwise seen from the front */
    quad(mat, p, n, uvs, cx, cz) {
      const b = this.bucket(mat, cx === undefined ? p[0][0] : cx, cz === undefined ? p[0][2] : cz);
      const s = b.pos.length / 3;
      for (let i = 0; i < 4; i++) {
        b.pos.push(p[i][0], p[i][1], p[i][2]);
        b.nor.push(n[0], n[1], n[2]);
        b.uv.push(uvs[i][0], uvs[i][1]);
      }
      b.idx.push(s, s + 1, s + 2, s, s + 2, s + 3);
    }
    /* flat ground rectangle; uv repeats every `tile` metres (or [u,v]) */
    ground(mat, x0, z0, x1, z1, y, tile) {
      const t = tile || 8, tu = Array.isArray(t) ? t[0] : t, tv = Array.isArray(t) ? t[1] : t;
      this.quad(mat, [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], [0, 1, 0],
        [[x0 / tu, -z1 / tv], [x1 / tu, -z1 / tv], [x1 / tu, -z0 / tv], [x0 / tu, -z0 / tv]], (x0 + x1) / 2, (z0 + z1) / 2);
    }
    /* box from its base centre. opts: {tile:[u,v], top:material, bottom:false} */
    box(mat, x, y, z, w, h, d, opts) {
      const o = opts || {}, tile = o.tile || [4, 4];
      const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, y1 = y + h;
      const u = w / tile[0], v = h / tile[1], du = d / tile[0];
      const uv = (a) => [[0, 0], [a, 0], [a, v], [0, v]];
      this.quad(mat, [[x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], uv(u), x, z);
      this.quad(mat, [[x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], uv(u), x, z);
      this.quad(mat, [[x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], uv(du), x, z);
      this.quad(mat, [[x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], uv(du), x, z);
      const top = o.top || mat;
      this.quad(top, [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], [[0, 0], [w / 6, 0], [w / 6, d / 6], [0, d / 6]], x, z);
    }
    /* any BufferGeometry already placed in world space */
    add(mat, geo, x, z) {
      const b = this.bucket(mat, x, z);
      const s = b.pos.length / 3, p = geo.attributes.position, n = geo.attributes.normal, t = geo.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        b.pos.push(p.getX(i), p.getY(i), p.getZ(i));
        b.nor.push(n.getX(i), n.getY(i), n.getZ(i));
        b.uv.push(t ? t.getX(i) : 0, t ? t.getY(i) : 0);
      }
      if (geo.index) for (let i = 0; i < geo.index.count; i++) b.idx.push(s + geo.index.getX(i));
      else for (let i = 0; i < p.count; i++) b.idx.push(s + i);
    }
    build(parent, opts) {
      const meshes = [];
      for (const b of this.buckets.values()) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
        g.setIndex(b.idx);
        g.computeBoundingSphere();
        const m = new THREE.Mesh(g, b.mat);
        m.receiveShadow = true;
        m.castShadow = !(opts && opts.noCast) && !b.mat.userData.noCast;
        m.matrixAutoUpdate = false;
        parent.add(m);
        meshes.push(m);
      }
      this.buckets.clear();
      return meshes;
    }
  }

  /* InstancedMesh from a list of {x,y,z,ry,s,color} */
  function instances(parent, geo, mat, list, opts) {
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    const d = new THREE.Object3D();
    list.forEach((it, i) => {
      d.position.set(it.x, it.y || 0, it.z);
      d.rotation.set(it.rx || 0, it.ry || 0, 0);
      d.scale.setScalar(it.s || 1);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
      if (it.color !== undefined) m.setColorAt(i, tmpColor.set(it.color));
    });
    m.castShadow = !(opts && opts.noCast);
    m.receiveShadow = true;
    m.computeBoundingSphere();
    parent.add(m);
    return m;
  }

  /* ---------------- collision: boxes and circles on the ground plane ---------------- */
  class Colliders {
    constructor(cell) {
      this.cell = cell || 24;
      this.grid = new Map();
      this.stamp = 0;
    }
    insert(s) {
      const c = this.cell;
      s.keys = [];
      for (let i = Math.floor(s.x0 / c); i <= Math.floor(s.x1 / c); i++) {
        for (let j = Math.floor(s.z0 / c); j <= Math.floor(s.z1 / c); j++) {
          const k = i + ':' + j;
          if (!this.grid.has(k)) this.grid.set(k, []);
          this.grid.get(k).push(s);
          s.keys.push(k);
        }
      }
      return s;
    }
    box(x0, z0, x1, z1, h, tag) { return this.insert({ x0, z0, x1, z1, h: h === undefined ? 100 : h, tag }); }
    circle(x, z, r, h, tag) { return this.insert({ circle: true, x, z, r, x0: x - r, z0: z - r, x1: x + r, z1: z + r, h: h === undefined ? 100 : h, tag }); }
    remove(s) {
      for (const k of s.keys) {
        const a = this.grid.get(k), i = a.indexOf(s);
        if (i >= 0) a.splice(i, 1);
      }
    }
    query(x0, z0, x1, z1) {
      const c = this.cell, out = [], stamp = ++this.stamp;
      for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) {
        for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) {
          const a = this.grid.get(i + ':' + j);
          if (a) for (const s of a) if (s.stamp !== stamp) { s.stamp = stamp; out.push(s); }
        }
      }
      return out;
    }
    /* Push a circle of radius r at pos out of everything taller than pos.y.
       Returns null, or {nx, nz} of the last surface touched. */
    pushOut(pos, r, y) {
      const feet = y === undefined ? pos.y || 0 : y;
      let hit = null;
      for (const s of this.query(pos.x - r, pos.z - r, pos.x + r, pos.z + r)) {
        if (s.h <= feet + 0.05) continue;
        if (s.circle) {
          const dx = pos.x - s.x, dz = pos.z - s.z, d = Math.hypot(dx, dz), min = r + s.r;
          if (d < min) {
            const nx = d > 1e-4 ? dx / d : 1, nz = d > 1e-4 ? dz / d : 0;
            pos.x = s.x + nx * min;
            pos.z = s.z + nz * min;
            hit = { nx, nz, shape: s };
          }
          continue;
        }
        const cx = clamp(pos.x, s.x0, s.x1), cz = clamp(pos.z, s.z0, s.z1);
        const dx = pos.x - cx, dz = pos.z - cz, d = Math.hypot(dx, dz);
        if (d >= r) continue;
        let nx, nz;
        if (d > 1e-4) {
          nx = dx / d;
          nz = dz / d;
          pos.x = cx + nx * r;
          pos.z = cz + nz * r;
        } else {
          const e = [pos.x - s.x0, s.x1 - pos.x, pos.z - s.z0, s.z1 - pos.z];
          const k = e.indexOf(Math.min(...e));
          nx = k === 0 ? -1 : k === 1 ? 1 : 0;
          nz = k === 2 ? -1 : k === 3 ? 1 : 0;
          if (nx) pos.x = nx < 0 ? s.x0 - r : s.x1 + r;
          else pos.z = nz < 0 ? s.z0 - r : s.z1 + r;
        }
        hit = { nx, nz, shape: s };
      }
      return hit;
    }
    /* distance to the first solid along a normalised 3D ray, or `max` */
    ray(o, d, max) {
      let best = max;
      const ex = o.x + d.x * max, ez = o.z + d.z * max;
      for (const s of this.query(Math.min(o.x, ex), Math.min(o.z, ez), Math.max(o.x, ex), Math.max(o.z, ez))) {
        if (s.tag === 'rail') continue; /* low railings and water edges block feet, not sight */
        let t0 = 0, t1 = best;
        const lo = [s.x0, 0, s.z0], hi = [s.x1, s.h, s.z1], or = [o.x, o.y, o.z], dr = [d.x, d.y, d.z];
        for (let a = 0; a < 3 && t0 <= t1; a++) {
          if (Math.abs(dr[a]) < 1e-8) { if (or[a] < lo[a] || or[a] > hi[a]) t0 = Infinity; continue; }
          let u = (lo[a] - or[a]) / dr[a], v = (hi[a] - or[a]) / dr[a];
          if (u > v) { const w = u; u = v; v = w; }
          t0 = Math.max(t0, u);
          t1 = Math.min(t1, v);
        }
        if (t0 <= t1 && t0 < best && t0 > 0) best = t0;
      }
      return best;
    }
  }

  /* ---------------- models ---------------- */
  let sharedMats = null;
  function mats() {
    if (sharedMats) return sharedMats;
    sharedMats = {
      vertex: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2 }),
      skinCloth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 }),
      glass: new THREE.MeshStandardMaterial({ color: 0x1b2a3a, roughness: 0.04, metalness: 0.95 }),
      head: new THREE.MeshStandardMaterial({ color: 0xfff6dd, emissive: 0xfff0c8, emissiveIntensity: 0.3, roughness: 0.2 }),
      tail: new THREE.MeshStandardMaterial({ color: 0x8a1018, emissive: 0xff1522, emissiveIntensity: 0.35, roughness: 0.3 }),
      brake: new THREE.MeshStandardMaterial({ color: 0xff2030, emissive: 0xff2030, emissiveIntensity: 2.2 }),
      beam: new THREE.MeshBasicMaterial({ map: textures.glow('rgba(255,240,200,1)'), polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -16, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
      blob: new THREE.MeshBasicMaterial({ map: textures.glow('rgba(0,0,0,.75)'), transparent: true, depthWrite: false }),
    };
    return sharedMats;
  }

  /* side profile (s = forward, y = up) extruded across the car's width */
  function profile(points, width, bevel, arches) {
    const sh = new THREE.Shape();
    sh.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) sh.lineTo(points[i][0], points[i][1]);
    if (arches) {
      const [y, r, rear, front] = arches;
      const first = points[0], last = points[points.length - 1];
      sh.lineTo(last[0], y);
      sh.lineTo(rear - r, y);
      sh.absarc(rear, y, r, Math.PI, 0, true);
      sh.lineTo(front - r, y);
      sh.absarc(front, y, r, Math.PI, 0, true);
      sh.lineTo(first[0], y);
    }
    const g = new THREE.ExtrudeGeometry(sh, { depth: width - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 6 });
    g.translate(0, 0, -(width - bevel * 2) / 2);
    g.rotateY(-Math.PI / 2);
    return g;
  }

  const CAR_TYPES = {
    sedan: { len: 4.6, w: 1.82, h: 1.48, r: 0.35, axle: 1.45,
      body: [[2.3, 0.45], [2.27, 0.72], [1.9, 0.86], [0.95, 0.98], [-1.45, 1.03], [-2.22, 0.98], [-2.3, 0.5]],
      cab: [[0.98, 0.96], [0.25, 1.44], [-0.85, 1.46], [-1.55, 1.01]], roof: [0.2, -0.9, 1.45] },
    sports: { len: 4.45, w: 1.94, h: 1.22, r: 0.37, axle: 1.42,
      body: [[2.25, 0.36], [2.15, 0.58], [0.9, 0.82], [-1.5, 0.93], [-2.2, 0.92], [-2.22, 0.45]],
      cab: [[0.75, 0.8], [-0.1, 1.2], [-0.8, 1.2], [-1.65, 0.9]], roof: [-0.15, -0.8, 1.19], spoiler: true },
    suv: { len: 4.7, w: 1.96, h: 1.88, r: 0.43, axle: 1.48,
      body: [[2.35, 0.62], [2.3, 1.05], [1.15, 1.2], [-2.3, 1.22], [-2.35, 0.65]],
      cab: [[1.18, 1.18], [0.68, 1.83], [-2.05, 1.85], [-2.3, 1.2]], roof: [0.62, -2.05, 1.85], rack: true },
    van: { len: 5, w: 2, h: 2.25, r: 0.39, axle: 1.6,
      body: [[2.5, 0.55], [2.45, 1.05], [1.8, 1.3], [1.0, 2.2], [-2.45, 2.25], [-2.5, 0.6]],
      cab: [[1.78, 1.36], [1.18, 2.05], [0.3, 2.05], [0.3, 1.36]] },
    truck: { len: 6.6, w: 2.3, h: 2.9, r: 0.5, axle: 2.2,
      body: [[3.3, 0.8], [3.28, 2.3], [3.0, 2.6], [1.7, 2.6], [1.6, 1.15], [-3.3, 1.15], [-3.3, 0.8]],
      cab: [[3.33, 1.6], [3.1, 2.4], [2.2, 2.4], [2.2, 1.6]], cargo: true },
  };
  CAR_TYPES.taxi = CAR_TYPES.sedan;
  CAR_TYPES.police = CAR_TYPES.sedan;
  const geoCache = {};

  function wheelGeo(r, wd) {
    const key = 'wheel' + r + ':' + wd;
    if (!geoCache[key]) {
      const list = [
        paint(new THREE.CylinderGeometry(r, r, wd, 18).rotateZ(Math.PI / 2), 0x0d0e10),
        paint(new THREE.CylinderGeometry(r * 0.66, r * 0.66, wd + 0.02, 14).rotateZ(Math.PI / 2), 0xc6cbd3),
        paint(new THREE.CylinderGeometry(r * 0.5, r * 0.5, wd + 0.03, 14).rotateZ(Math.PI / 2), 0x23262c),
        paint(new THREE.CylinderGeometry(r * 0.16, r * 0.16, wd + 0.06, 8).rotateZ(Math.PI / 2), 0xdfe3ea),
      ];
      for (let i = 0; i < 3; i++) list.push(paint(boxGeo(wd + 0.04, r * 1.2, r * 0.13).rotateX((i * Math.PI) / 3), 0xaab0ba));
      geoCache[key] = mergeGeometries(list);
    }
    return geoCache[key];
  }

  function carGeos(type) {
    if (geoCache[type]) return geoCache[type];
    const c = CAR_TYPES[type];
    const paintList = [profile(c.body, c.w, 0.12, [c.body[0][1] - 0.12, c.r + 0.09, -c.axle, c.axle])];
    if (c.roof) paintList.push(boxGeo(c.w * 0.8, 0.07, c.roof[0] - c.roof[1], 0, c.roof[2], (c.roof[0] + c.roof[1]) / 2));
    if (c.cargo) paintList.push(boxGeo(c.w, 1.7, 4.6, 0, 2.05, -0.9));
    if (c.spoiler) paintList.push(boxGeo(c.w * 0.86, 0.06, 0.34, 0, 1.12, -2.02), boxGeo(0.1, 0.22, 0.18, -0.6, 1.0, -2.02), boxGeo(0.1, 0.22, 0.18, 0.6, 1.0, -2.02));
    for (const s of [-1, 1]) paintList.push(boxGeo(0.22, 0.14, 0.2, s * (c.w / 2 + 0.06), c.cab[0][1] + 0.08, c.cab[0][0] - 0.12));
    const front = c.len / 2, lowY = c.body[0][1];
    const trim = [
      paint(boxGeo(c.w * 0.98, 0.2, 0.2, 0, lowY - 0.02, front - 0.08), 0x15171b),
      paint(boxGeo(c.w * 0.98, 0.2, 0.2, 0, lowY, -front + 0.08), 0x15171b),
      paint(boxGeo(c.w * 0.5, 0.16, 0.04, 0, lowY + 0.17, front + 0.005), 0x0b0c0f),
      paint(boxGeo(0.5, 0.13, 0.03, 0, lowY + 0.02, -front - 0.02), 0xe9e9df),
      paint(boxGeo(c.w * 0.9, 0.22, c.axle * 2 - c.r * 2, 0, lowY - 0.16, 0), 0x101216),
    ];
    if (c.roof) {
      const mid = (c.roof[0] + c.roof[1]) / 2;
      for (const s of [-1, 1]) trim.push(paint(boxGeo(0.05, c.roof[2] - c.cab[0][1], 0.11, s * (c.w * 0.43 + 0.005), (c.roof[2] + c.cab[0][1]) / 2, mid), 0x0e1014));
    }
    if (c.rack) for (const s of [-1, 1]) trim.push(paint(boxGeo(0.07, 0.1, 2.2, s * 0.62, c.h + 0.07, -0.7), 0x222429));
    for (const s of [-1, 1]) for (const z of [0.25, -0.75]) trim.push(paint(boxGeo(0.03, 0.05, 0.18, s * (c.w / 2 + 0.005), c.cab[0][1] - 0.14, z), 0xbfc5cd));
    const lamps = [], tails = [];
    for (const s of [-1, 1]) {
      lamps.push(boxGeo(0.42, 0.13, 0.08, s * (c.w / 2 - 0.34), lowY + 0.2, front - 0.04));
      tails.push(boxGeo(0.4, 0.13, 0.08, s * (c.w / 2 - 0.3), c.cargo ? 1.05 : lowY + 0.38, -front + 0.02));
    }
    geoCache[type] = {
      paint: mergeGeometries(paintList),
      glass: profile(c.cab, c.w * 0.86, 0.04),
      trim: mergeGeometries(trim),
      lamps: mergeGeometries(lamps),
      tails: mergeGeometries(tails),
    };
    return geoCache[type];
  }

  function mesh(geo, mat, parent, cast) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast !== false;
    m.receiveShadow = false;
    if (parent) parent.add(m);
    return m;
  }
  function blobShadow(parent, w, d) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), mats().blob);
    m.position.y = 0.05;
    m.renderOrder = 1;
    parent.add(m);
    return m;
  }

  function car(opts) {
    const o = opts || {}, type = CAR_TYPES[o.type] ? o.type : 'sedan', c = CAR_TYPES[type], M = mats();
    const geo = carGeos(type);
    const color = o.color !== undefined ? o.color : type === 'taxi' ? 0xf2b705 : type === 'police' ? 0x15233f : 0x2f6fd0;
    const paintMat = new THREE.MeshStandardMaterial({ color, roughness: 0.22, metalness: 0.62 });
    const group = new THREE.Group(), body = new THREE.Group();
    group.add(body);
    const paintMesh = mesh(geo.paint, paintMat, body);
    mesh(geo.glass, M.glass, body);
    mesh(geo.trim, M.vertex, body, false);
    mesh(geo.lamps, M.head, body, false);
    const tails = mesh(geo.tails, M.tail, body, false);
    const wheels = [], steerNodes = [];
    for (const z of [c.axle, -c.axle]) {
      for (const s of [-1, 1]) {
        const node = new THREE.Group();
        node.position.set(s * (c.w / 2 - 0.14), c.r, z);
        group.add(node);
        wheels.push(mesh(wheelGeo(c.r, 0.27), M.vertex, node));
        if (z > 0) steerNodes.push(node);
      }
    }
    blobShadow(group, c.w * 1.5, c.len * 1.25);
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(6, 11).rotateX(-Math.PI / 2), M.beam);
    beam.position.set(0, 0.09, c.len / 2 + 5);
    group.add(beam);
    let siren = null;
    if (type === 'police') {
      const red = new THREE.MeshStandardMaterial({ color: 0xff2233, emissive: 0xff1122, emissiveIntensity: 0.4 });
      const blue = new THREE.MeshStandardMaterial({ color: 0x2266ff, emissive: 0x1155ff, emissiveIntensity: 0.4 });
      mesh(boxGeo(0.55, 0.13, 0.28, -0.32, c.h + 0.07, -0.3), red, body, false);
      mesh(boxGeo(0.55, 0.13, 0.28, 0.32, c.h + 0.07, -0.3), blue, body, false);
      const white = new THREE.MeshStandardMaterial({ color: 0xe8ecf2, roughness: 0.3, metalness: 0.4 });
      for (const s of [-1, 1]) mesh(boxGeo(0.04, 0.34, 1.9, s * (c.w / 2 + 0.005), 0.78, -0.25), white, body, false);
      siren = (t, on) => {
        const a = Math.floor(t * 6) % 2;
        red.emissiveIntensity = on ? (a ? 3 : 0.1) : 0.3;
        blue.emissiveIntensity = on ? (a ? 0.1 : 3) : 0.3;
      };
    }
    if (type === 'taxi') mesh(boxGeo(0.6, 0.18, 0.24, 0, c.h + 0.08, -0.3), M.head, body, false);
    let spinAngle = 0;
    return {
      group, body, type, wheels, siren, beam,
      length: c.len, width: c.w, height: c.h, wheelRadius: c.r,
      setColor(hex) { paintMat.color.set(hex); },
      getColor() { return paintMat.color.getHex(); },
      spin(dist) { spinAngle += dist / c.r; for (const w of wheels) w.rotation.x = spinAngle; },
      steer(a) { for (const n of steerNodes) n.rotation.y = a; },
      brake(on) { tails.material = on ? M.brake : M.tail; },
      paintMesh,
      dispose() { paintMat.dispose(); },
    };
  }

  function bike(opts) {
    const o = opts || {}, M = mats();
    const paintMat = new THREE.MeshStandardMaterial({ color: o.color !== undefined ? o.color : 0xd0342c, roughness: 0.2, metalness: 0.65 });
    const group = new THREE.Group(), body = new THREE.Group();
    group.add(body);
    if (!geoCache.bike) {
      const tank = new THREE.SphereGeometry(0.24, 14, 10).scale(0.85, 0.8, 1.45).translate(0, 0.9, 0.12);
      const nose = new THREE.SphereGeometry(0.2, 12, 8).scale(0.9, 1, 1).translate(0, 0.98, 0.62);
      const tail = boxGeo(0.24, 0.14, 0.52).rotateX(0.25).translate(0, 0.93, -0.66);
      const fender = boxGeo(0.16, 0.05, 0.5, 0, 0.7, 0.78);
      geoCache.bike = {
        paint: mergeGeometries([tank, nose, tail, fender]),
        trim: mergeGeometries([
          paint(boxGeo(0.22, 0.09, 0.62, 0, 0.88, -0.32), 0x101115),
          paint(boxGeo(0.3, 0.32, 0.55, 0, 0.55, 0.02), 0x6b727d),
          paint(boxGeo(0.08, 0.08, 1.2, 0, 0.62, -0.15).rotateX(0.05), 0x2a2d33),
          paint(boxGeo(0.07, 0.85, 0.07).rotateX(-0.42).translate(-0.11, 0.7, 0.68), 0xc8cdd6),
          paint(boxGeo(0.07, 0.85, 0.07).rotateX(-0.42).translate(0.11, 0.7, 0.68), 0xc8cdd6),
          paint(boxGeo(0.78, 0.05, 0.05, 0, 1.13, 0.5), 0x15161a),
          paint(new THREE.CylinderGeometry(0.06, 0.07, 0.8, 10).rotateX(Math.PI / 2 - 0.08).translate(0.19, 0.45, -0.55), 0xb9c0cb),
        ]),
        lamp: new THREE.SphereGeometry(0.09, 10, 8).translate(0, 0.98, 0.8),
        tailL: boxGeo(0.16, 0.08, 0.05, 0, 0.93, -0.93),
      };
    }
    const paintMesh = mesh(geoCache.bike.paint, paintMat, body);
    mesh(geoCache.bike.trim, M.vertex, body);
    mesh(geoCache.bike.lamp, M.head, body, false);
    const tails = mesh(geoCache.bike.tailL, M.tail, body, false);
    const wheels = [], steerNodes = [];
    for (const z of [0.82, -0.72]) {
      const node = new THREE.Group();
      node.position.set(0, 0.34, z);
      body.add(node);
      wheels.push(mesh(wheelGeo(0.34, 0.15), M.vertex, node));
      if (z > 0) steerNodes.push(node);
    }
    blobShadow(group, 1, 2.6);
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(4, 9).rotateX(-Math.PI / 2), M.beam);
    beam.position.set(0, 0.09, 5);
    group.add(beam);
    let spinAngle = 0;
    return {
      group, body, type: 'bike', wheels, siren: null, beam, paintMesh,
      length: 2.2, width: 0.8, height: 1.2, wheelRadius: 0.34,
      setColor(hex) { paintMat.color.set(hex); },
      getColor() { return paintMat.color.getHex(); },
      spin(dist) { spinAngle += dist / 0.34; for (const w of wheels) w.rotation.x = spinAngle; },
      steer(a) { for (const n of steerNodes) n.rotation.y = a; },
      brake(on) { tails.material = on ? M.brake : M.tail; },
      dispose() { paintMat.dispose(); },
    };
  }

  function weapon(kind) {
    const list = [];
    const dark = 0x191b20, steel = 0x555c66, wood = 0x6b4226;
    if (kind === 'pistol') list.push(paint(boxGeo(0.05, 0.075, 0.26, 0, 0.02, 0.1), steel), paint(boxGeo(0.045, 0.14, 0.07, 0, -0.06, 0), dark));
    else if (kind === 'shotgun') list.push(paint(boxGeo(0.055, 0.055, 0.72, 0, 0.035, 0.32), steel), paint(boxGeo(0.065, 0.06, 0.24, 0, -0.02, 0.36), wood), paint(boxGeo(0.06, 0.1, 0.34, 0, -0.02, -0.14), wood), paint(boxGeo(0.06, 0.09, 0.22, 0, 0.02, 0.06), dark));
    else if (kind === 'rifle') list.push(paint(boxGeo(0.065, 0.11, 0.42, 0, 0.02, 0.1), dark), paint(boxGeo(0.035, 0.035, 0.34, 0, 0.04, 0.47), steel), paint(boxGeo(0.045, 0.2, 0.08, 0, -0.12, 0.17).rotateX(-0.2), dark), paint(boxGeo(0.05, 0.1, 0.24, 0, 0, -0.22), dark), paint(boxGeo(0.02, 0.05, 0.16, 0, 0.11, 0.08), steel));
    else if (kind === 'sniper') list.push(paint(boxGeo(0.06, 0.09, 0.5, 0, 0.01, 0.1), 0x2f3a2c), paint(boxGeo(0.032, 0.032, 0.62, 0, 0.035, 0.65), steel), paint(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 10).rotateX(Math.PI / 2).translate(0, 0.12, 0.1), dark), paint(boxGeo(0.055, 0.12, 0.3, 0, -0.02, -0.26), 0x2f3a2c));
    else return null;
    const m = new THREE.Mesh(mergeGeometries(list), mats().vertex);
    m.userData.muzzle = kind === 'pistol' ? 0.25 : kind === 'sniper' ? 0.96 : kind === 'shotgun' ? 0.68 : 0.65;
    m.castShadow = true;
    return m;
  }

  /* People: a jointed figure with vertex colours so one material serves all */
  const HUMAN_DEFAULT = { skin: 0xc68a63, shirt: 0x2d5da8, pants: 0x2a2f3a, shoes: 0x191a1f, hair: 0x241a14, hairStyle: 'short', hat: null, height: 1 };
  function human(opts) {
    const colors = Object.assign({}, HUMAN_DEFAULT, opts);
    const M = mats();
    const meshes = [];
    const group = new THREE.Group(), rig = new THREE.Group();
    group.add(rig);
    rig.scale.setScalar(colors.height);
    function part(parent, list) {
      let v = 0;
      const roles = list.map(([geo, role]) => {
        paint(geo, typeof role === 'number' ? role : colors[role] || 0);
        const r = [v, geo.attributes.position.count, role];
        v += geo.attributes.position.count;
        return r;
      });
      const m = mesh(mergeGeometries(list.map((l) => l[0])), M.skinCloth, parent);
      meshes.push({ m, roles });
      return m;
    }
    const node = (parent, x, y, z) => { const n = new THREE.Group(); n.position.set(x, y, z); parent.add(n); return n; };
    const limb = (r0, r1, len, seg) => new THREE.CylinderGeometry(r0, r1, len, seg || 8).translate(0, -len / 2, 0);
    const ball = (r, x, y, z, sx, sy, sz) => new THREE.SphereGeometry(r, 10, 8).scale(sx || 1, sy || 1, sz || 1).translate(x || 0, y || 0, z || 0);

    const hips = node(rig, 0, 0.94, 0);
    part(hips, [[new THREE.CylinderGeometry(0.15, 0.155, 0.19, 12).scale(1.05, 1, 0.72).translate(0, 0.02, 0), 'pants'], [new THREE.CylinderGeometry(0.157, 0.157, 0.04, 12).scale(1.05, 1, 0.73).translate(0, 0.11, 0), 0x0f0f12]]);
    const spine = node(hips, 0, 0.11, 0);
    part(spine, [
      [new THREE.CylinderGeometry(0.205, 0.15, 0.44, 14).scale(1, 1, 0.64).translate(0, 0.22, 0), 'shirt'],
      [ball(0.205, 0, 0.44, 0, 1, 0.42, 0.64), 'shirt'],
      [new THREE.CylinderGeometry(0.052, 0.058, 0.1, 8).translate(0, 0.54, 0), 'skin'],
    ]);
    const head = node(spine, 0, 0.56, 0);
    const headList = [
      [ball(0.112, 0, 0.11, 0.005, 0.92, 1.14, 1), 'skin'],
      [ball(0.024, 0, 0.09, 0.112, 0.8, 1.1, 1), 'skin'],
      [ball(0.022, -0.103, 0.11, 0, 0.5, 1, 0.8), 'skin'], [ball(0.022, 0.103, 0.11, 0, 0.5, 1, 0.8), 'skin'],
      [boxGeo(0.026, 0.014, 0.012, -0.038, 0.128, 0.108), 0x14100e], [boxGeo(0.026, 0.014, 0.012, 0.038, 0.128, 0.108), 0x14100e],
      [boxGeo(0.04, 0.008, 0.012, -0.038, 0.15, 0.108), 'hair'], [boxGeo(0.04, 0.008, 0.012, 0.038, 0.15, 0.108), 'hair'],
      [boxGeo(0.045, 0.01, 0.01, 0, 0.05, 0.106), 0x7a3f38],
    ];
    if (colors.hairStyle !== 'bald') headList.push([new THREE.SphereGeometry(0.121, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.46).scale(0.94, 1.14, 1.04).rotateX(-0.32).translate(0, 0.118, -0.006), 'hair']);
    if (colors.hairStyle === 'long') headList.push([ball(0.1, 0, 0.04, -0.07, 1.1, 1.5, 0.6), 'hair']);
    if (colors.hairStyle === 'bun') headList.push([ball(0.055, 0, 0.19, -0.1), 'hair']);
    if (colors.hat !== null && colors.hat !== undefined) headList.push([new THREE.CylinderGeometry(0.11, 0.122, 0.08, 14).translate(0, 0.215, 0), 'hat'], [boxGeo(0.16, 0.02, 0.1, 0, 0.183, 0.13), 'hat']);
    part(head, headList);

    const arms = [], legs = [];
    for (const s of [-1, 1]) {
      const sh = node(spine, s * 0.235, 0.43, 0);
      part(sh, [[ball(0.072, 0, -0.01, 0), 'shirt'], [limb(0.062, 0.048, 0.29), 'shirt']]);
      const el = node(sh, 0, -0.29, 0);
      part(el, [[ball(0.047), 'shirt'], [limb(0.046, 0.034, 0.26), 'skin'], [ball(0.042, 0, -0.3, 0, 0.75, 1.15, 0.95), 'skin']]);
      const hand = node(el, 0, -0.29, 0);
      arms.push({ sh, el, hand, side: s });
      const hp = node(hips, s * 0.092, -0.03, 0);
      part(hp, [[ball(0.085), 'pants'], [limb(0.088, 0.062, 0.43), 'pants']]);
      const kn = node(hp, 0, -0.43, 0);
      part(kn, [[ball(0.062), 'pants'], [limb(0.062, 0.047, 0.41), 'pants'], [boxGeo(0.11, 0.075, 0.25, 0, -0.44, 0.055), 'shoes'], [boxGeo(0.115, 0.022, 0.26, 0, -0.475, 0.056), 0xd8d8d8]]);
      legs.push({ hp, kn, side: s });
    }
    const shadow = blobShadow(group, 1, 1);
    let phase = 0, held = null, heldKind = null;

    function setColors(c) {
      Object.assign(colors, c);
      for (const { m, roles } of meshes) {
        const a = m.geometry.attributes.color;
        for (const [start, count, role] of roles) {
          if (typeof role === 'number') continue;
          tmpColor.set(colors[role] || 0);
          for (let i = start; i < start + count; i++) a.setXYZ(i, tmpColor.r, tmpColor.g, tmpColor.b);
        }
        a.needsUpdate = true;
      }
    }
    function hold(kind) {
      if (kind === heldKind) return;
      if (held) held.parent.remove(held);
      heldKind = kind;
      held = kind ? weapon(kind) : null;
      if (held) {
        arms[0].hand.add(held);      /* index 0 is the right hand (x < 0 when facing +z) */
        held.rotation.x = Math.PI / 2;
        held.position.set(0, -0.04, 0.02);
      }
    }

    /* state: {mode: idle|walk|run|crouch|jump|sit|ride|down|punch, speed, aim, pitch, reload (0..1), recoil} */
    function animate(dt, state) {
      const st = state || {}, mode = st.mode || 'idle', speed = st.speed || 0;
      phase += dt * (mode === 'idle' ? 1.6 : 2.2 + speed * 1.45);
      const k = 1 - Math.exp(-dt * 16);
      const set = (o, axis, v) => { o.rotation[axis] += (v - o.rotation[axis]) * k; };
      const walking = speed > 0.15 && (mode === 'walk' || mode === 'run' || mode === 'crouch');
      const s = Math.sin(phase), run = mode === 'run', crouch = mode === 'crouch';
      let hipY = 0.94, lean = 0, rigX = 0, rigY = 0;
      const amp = walking ? (run ? 0.95 : crouch ? 0.5 : 0.55) : 0;
      const L = [];
      for (const leg of legs) {
        const p = s * leg.side;
        let hx = -p * amp, kx = walking ? Math.max(0, Math.cos(phase) * leg.side) * (run ? 1.6 : 0.85) + 0.06 : 0.02;
        if (crouch) { hx -= 0.9; kx += 1.55; }
        if (mode === 'jump') { hx = leg.side > 0 ? -0.75 : -0.2; kx = leg.side > 0 ? 1.2 : 0.7; }
        if (mode === 'sit') { hx = -1.5; kx = 1.5; }
        if (mode === 'ride') { hx = -1.15; kx = 1.25; }
        L.push([leg, hx, kx]);
      }
      for (const [leg, hx, kx] of L) { set(leg.hp, 'x', hx); set(leg.kn, 'x', kx); set(leg.hp, 'z', mode === 'ride' ? leg.side * 0.18 : 0); }
      if (walking) hipY += Math.abs(Math.cos(phase)) * (run ? 0.07 : 0.03) - (run ? 0.04 : 0.015);
      if (crouch) { hipY = 0.62; lean = 0.42; }
      if (run && walking) lean = 0.2;
      if (mode === 'sit') hipY = 0.55;
      if (mode === 'ride') { hipY = 0.9; lean = 0.5; }
      if (mode === 'idle') hipY += Math.sin(phase) * 0.004;
      for (const arm of arms) {
        const right = arm.side < 0;
        let ax = s * arm.side * amp * 0.85, ex = -(walking ? (run ? 1.35 : 0.3) : 0.12), az = arm.side * 0.07, ay = 0;
        if (mode === 'jump') { ax = -0.5; az = arm.side * 0.5; }
        if (mode === 'sit') { ax = -0.8; ex = -0.7; }
        if (mode === 'ride') { ax = -1.25; ex = -0.35; }
        if (mode === 'punch' && right) { ax = -1.5; ex = -0.1; }
        if (heldKind && mode !== 'down') {
          const two = heldKind !== 'pistol';
          if (st.aim) {
            const p = st.pitch || 0;
            if (right) { ax = -1.5 - p - (st.recoil || 0) * 0.35; ex = -0.06 - (st.recoil || 0) * 0.3; az = arm.side * 0.02; }
            else { ax = -1.35 - p; ex = -0.5; ay = 0; az = -arm.side * 0.38; }
          } else if (two) {
            if (right) { ax = -0.35; ex = -1.2; }
            else { ax = -0.75; ex = -0.9; az = -arm.side * 0.4; }
          }
          if (st.reload) {
            const r = Math.sin(st.reload * Math.PI);
            if (right) { ax = -0.9; ex = -1.1; }
            else { ax = -0.55 - r * 0.6; ex = -1.6 + Math.sin(st.reload * Math.PI * 4) * 0.35; az = -arm.side * 0.35; }
          }
        }
        set(arm.sh, 'x', ax - lean * (heldKind && st.aim ? 1 : 0));
        set(arm.sh, 'z', az);
        set(arm.sh, 'y', ay);
        set(arm.el, 'x', ex);
      }
      if (mode === 'down') { rigX = -Math.PI / 2; rigY = 0.16; hipY = 0.94; }
      set(rig, 'x', rigX);
      rig.position.y += (rigY - rig.position.y) * k;
      hips.position.y += (hipY - hips.position.y) * k;
      set(spine, 'x', lean);
      set(spine, 'y', walking && !(heldKind && st.aim) ? s * (run ? 0.16 : 0.08) : 0);
      set(head, 'x', -lean * 0.6 + (mode === 'idle' ? Math.sin(phase * 0.6) * 0.03 : 0));
    }
    return { group, rig, head, arms, shadow, colors, setColors, animate, hold, get weapon() { return heldKind; } };
  }

  const models = { car, bike, human, weapon, types: CAR_TYPES };

  /* ---------------- audio (all synthesised) ---------------- */
  function createAudio(store) {
    let ctx = null, master = null, noise = null, eng = null, sir = null, rainNode = null, musicTimer = null, musicGain = null, step = 0;
    let muted = !!store.get('muted', false), musicOn = store.get('music', true);
    function init() {
      if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { ctx = new AC(); } catch (e) { return; }
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.7;
      master.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      musicGain = ctx.createGain();
      musicGain.gain.value = 0.11;
      musicGain.connect(master);
      if (musicOn) startMusic();
    }
    function env(vol, dur, dest, at) {
      const g = ctx.createGain(), t = at || ctx.currentTime;
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      g.connect(dest || master);
      return g;
    }
    function tone(freq, dur, type, vol, slide, at, dest) {
      if (!ctx) return;
      const o = ctx.createOscillator(), t = at || ctx.currentTime;
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
      o.connect(env(vol || 0.2, dur, dest, t));
      o.start(t);
      o.stop(t + dur);
    }
    function burst(dur, freq, vol, type, at, dest) {
      if (!ctx) return;
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), t = at || ctx.currentTime;
      s.buffer = noise;
      f.type = type || 'lowpass';
      f.frequency.value = freq;
      s.connect(f);
      f.connect(env(vol, dur, dest, t));
      s.start(t, Math.random());
      s.stop(t + dur);
    }
    /* original 8-bar synth loop */
    function startMusic() {
      if (!ctx || musicTimer) return;
      const roots = [45, 45, 41, 41, 48, 48, 43, 43], hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
      let next = ctx.currentTime + 0.1;
      musicTimer = setInterval(() => {
        while (next < ctx.currentTime + 0.4) {
          const bar = Math.floor(step / 8) % 8, beat = step % 8, root = roots[bar];
          if (beat === 0 || beat === 3 || beat === 6) tone(hz(root - 12), 0.45, 'triangle', 0.9, 0, next, musicGain);
          tone(hz(root + [12, 19, 24, 19, 15, 19, 27, 19][beat]), 0.22, 'sine', 0.3, 0, next, musicGain);
          if (beat % 2 === 0) burst(0.04, 7000, 0.18, 'highpass', next, musicGain);
          if (beat === 0) for (const n of [0, 3, 7]) tone(hz(root + 12 + n), 2.1, 'sine', 0.13, 0, next, musicGain);
          next += 0.29;
          step++;
        }
      }, 120);
    }
    function loop(type, freq, filterFreq) {
      const src = type === 'noise' ? ctx.createBufferSource() : ctx.createOscillator();
      if (type === 'noise') { src.buffer = noise; src.loop = true; } else { src.type = type; src.frequency.value = freq; }
      const f = ctx.createBiquadFilter(), g = ctx.createGain();
      f.type = 'lowpass';
      f.frequency.value = filterFreq;
      g.gain.value = 0;
      src.connect(f);
      f.connect(g);
      g.connect(master);
      src.start();
      return { src, f, g };
    }
    const to = (param, v) => param.setTargetAtTime(v, ctx.currentTime, 0.06);
    return {
      init,
      get muted() { return muted; },
      setMuted(m) { muted = m; store.set('muted', m); if (master) master.gain.value = m ? 0 : 0.7; },
      get musicOn() { return musicOn; },
      music(on) {
        musicOn = on;
        store.set('music', on);
        if (on) startMusic();
        else if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
      },
      tone, burst,
      engine(on, rpm, kind) {
        if (!ctx) return;
        if (!eng) eng = loop('sawtooth', 50, 300);
        const base = kind === 'bike' ? 70 : kind === 'sports' ? 58 : 42;
        to(eng.src.frequency, base + (rpm || 0) * base * 2.6);
        to(eng.f.frequency, 220 + (rpm || 0) * 900);
        to(eng.g.gain, on ? 0.07 + (rpm || 0) * 0.07 : 0);
      },
      siren(level) {
        if (!ctx) return;
        if (!sir) sir = loop('square', 700, 1600);
        if (level > 0) sir.src.frequency.setValueAtTime(Math.floor(ctx.currentTime * 2) % 2 ? 660 : 880, ctx.currentTime);
        to(sir.g.gain, level * 0.07);
      },
      rain(level) {
        if (!ctx) return;
        if (!rainNode) rainNode = loop('noise', 0, 2600);
        to(rainNode.g.gain, level * 0.16);
      },
      quiet() { for (const n of [eng, sir, rainNode]) if (n && ctx) to(n.g.gain, 0); },
      shot(kind, vol) {
        const v = (vol === undefined ? 1 : vol) * (kind === 'silenced' ? 0.25 : 1);
        if (kind === 'shotgun') { burst(0.4, 1300, 0.9 * v); tone(120, 0.25, 'square', 0.3 * v, 40); }
        else if (kind === 'sniper') { burst(0.6, 2200, 0.9 * v); tone(200, 0.35, 'sawtooth', 0.3 * v, 30); }
        else if (kind === 'rifle') { burst(0.13, 2600, 0.6 * v); tone(170, 0.09, 'square', 0.2 * v, 60); }
        else { burst(0.17, 2000, 0.6 * v); tone(240, 0.12, 'square', 0.2 * v, 70); }
      },
      reload() { burst(0.05, 3000, 0.3, 'bandpass'); if (ctx) burst(0.07, 2000, 0.4, 'bandpass', ctx.currentTime + 0.45); },
      empty() { burst(0.03, 4000, 0.25, 'highpass'); },
      step(run) { burst(0.06, run ? 900 : 600, run ? 0.16 : 0.09); },
      jump() { tone(180, 0.12, 'sine', 0.1, 320); },
      pickup() { tone(880, 0.1, 'triangle', 0.25); if (ctx) tone(1320, 0.18, 'triangle', 0.25, 0, ctx.currentTime + 0.09); },
      cash() { if (ctx) [1046, 1318, 1568].forEach((f, i) => tone(f, 0.12, 'square', 0.09, 0, ctx.currentTime + i * 0.07)); },
      hit() { burst(0.1, 500, 0.4); tone(110, 0.1, 'sine', 0.25, 60); },
      crash(v) { burst(0.35, 800, Math.min(0.9, 0.15 + (v || 0.3))); tone(90, 0.2, 'square', 0.15, 40); },
      horn() { tone(392, 0.35, 'square', 0.08); tone(494, 0.35, 'square', 0.08); },
      door() { burst(0.12, 500, 0.45); tone(140, 0.08, 'sine', 0.2, 80); },
      success() { if (ctx) [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.28, 'triangle', 0.22, 0, ctx.currentTime + i * 0.12)); },
      fail() { if (ctx) [330, 262, 196].forEach((f, i) => tone(f, 0.3, 'sawtooth', 0.12, 0, ctx.currentTime + i * 0.16)); },
    };
  }

  /* ---------------- sky, light, weather ---------------- */
  function createEnvironment(game, cfg) {
    const scene = game.scene, o = cfg || {};
    scene.fog = new THREE.Fog(0x9fb8d8, 60, o.fogFar || 620);
    const sun = new THREE.DirectionalLight(0xffffff, 3);
    sun.castShadow = true;
    sun.shadow.mapSize.set(game.touch ? 1024 : 2048, game.touch ? 1024 : 2048);
    const R = o.shadowRadius || 55;
    Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 300 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.04;
    const hemi = new THREE.HemisphereLight(0xbfd8ff, 0x5a5348, 1);
    /* a soft pool of light that follows the player after dark, like a nearby street lamp */
    const lamp = new THREE.PointLight(0xffd9a8, 0, 26, 1.4);
    scene.add(sun, sun.target, hemi, lamp);

    const skyU = { top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunColor: { value: new THREE.Color() }, moonDir: { value: new THREE.Vector3(0, -1, 0) }, night: { value: 0 }, cloud: { value: 0.3 }, time: { value: 0 } };
    const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.ShaderMaterial({
      uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform vec3 top, horizon, sunDir, sunColor, moonDir; uniform float night, cloud, time; varying vec3 d;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
        float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        void main(){
          vec3 v = normalize(d);
          vec3 col = mix(horizon, top, pow(clamp(v.y,0.0,1.0), 0.55));
          float s = max(dot(v, sunDir), 0.0);
          col += sunColor * (pow(s, 1400.0) * 4.0 + pow(s, 12.0) * 0.28);
          float m = max(dot(v, moonDir), 0.0);
          col += vec3(0.85,0.9,1.0) * smoothstep(0.99955, 0.99975, m) * night * 1.4 + vec3(0.2,0.25,0.4) * pow(m, 80.0) * night;
          if (v.y > 0.0) {
            vec2 p = v.xz / (v.y + 0.18) * 1.7 + time * 0.01;
            float c = n(p) * 0.6 + n(p * 2.7) * 0.28 + n(p * 6.3) * 0.12;
            float k = smoothstep(1.0 - cloud - 0.18, 1.0 - cloud + 0.22, c) * smoothstep(0.0, 0.14, v.y);
            col = mix(col, mix(horizon, vec3(1.0), 0.45 * (1.0 - night)) * (1.0 - night * 0.5), k * 0.85);
            vec2 sp = floor(v.xz / (v.y + 0.3) * 220.0);
            col += vec3(step(0.9965, h(sp))) * night * (1.0 - k) * smoothstep(0.05, 0.3, v.y) * 0.8;
          }
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    sky.frustumCulled = false;
    sky.renderOrder = -10;
    scene.add(sky);

    /* rain streaks around the camera */
    const DROPS = game.touch ? 700 : 1400;
    const rp = new Float32Array(DROPS * 6);
    const seeds = [];
    for (let i = 0; i < DROPS; i++) seeds.push([Math.random() * 40 - 20, Math.random() * 24, Math.random() * 40 - 20]);
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rp, 3));
    const rainMesh = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xaecbe8, transparent: true, opacity: 0.45 }));
    rainMesh.frustumCulled = false;
    rainMesh.visible = false;
    scene.add(rainMesh);

    const nightMats = [], wetMats = [];
    const env = {
      time: o.time === undefined ? 10 : o.time,       /* hours 0..24 */
      day: 1,
      dayLength: o.dayLength || 720,                  /* real seconds per game day */
      weather: 'clear',
      rainAmount: 0,
      fogAmount: 0,
      night: 0,
      sun, hemi, sky,
      setWeather(w) { this.weather = w; },
      nightMaterial(mat, intensity, dayIntensity) { nightMats.push({ mat, intensity, day: dayIntensity || 0 }); return mat; },
      wetMaterial(mat) { wetMats.push({ mat, r: mat.roughness, m: mat.metalness }); return mat; },
      clock() { const h = Math.floor(this.time), m = Math.floor((this.time % 1) * 60); return `${h < 10 ? '0' : ''}${h}:${m < 10 ? '0' : ''}${m}`; },
      tick(dt) {
        this.time += (dt * 24) / this.dayLength;
        if (this.time >= 24) { this.time -= 24; this.day++; }
        this.rainAmount = clamp(this.rainAmount + (this.weather === 'rain' ? dt / 4 : -dt / 4), 0, 1);
        this.fogAmount = clamp(this.fogAmount + (this.weather === 'fog' ? dt / 4 : -dt / 4), 0, 1);
        apply();
      },
      apply: () => apply(),
    };

    const C = (h) => new THREE.Color(h);
    const pal = { dayTop: C(0x3f7fd6), dayHor: C(0xb8d4ee), duskTop: C(0x36407a), duskHor: C(0xff9a62), nightTop: C(0x050a1c), nightHor: C(0x1b2442), grey: C(0x6f7a88) };
    const dir = new THREE.Vector3();
    function apply() {
      const a = ((env.time - 6) / 24) * Math.PI * 2;
      dir.set(Math.cos(a), Math.sin(a), 0.38).normalize();
      const up = Math.sin(a);
      const day = smooth(-0.08, 0.3, up), dusk = Math.max(0, 1 - Math.abs(up - 0.06) / 0.34);
      env.night = 1 - smooth(-0.12, 0.18, up);
      const gloom = Math.max(env.rainAmount, env.fogAmount);
      skyU.top.value.copy(pal.nightTop).lerp(pal.dayTop, day).lerp(pal.duskTop, dusk * 0.6).lerp(pal.grey, gloom * 0.75 * (1 - env.night * 0.8));
      skyU.horizon.value.copy(pal.nightHor).lerp(pal.dayHor, day).lerp(pal.duskHor, dusk * (1 - gloom)).lerp(pal.grey, gloom * 0.7 * (1 - env.night * 0.7));
      skyU.sunDir.value.copy(dir);
      skyU.moonDir.value.set(-dir.x, -dir.y, 0.3).normalize();
      skyU.sunColor.value.setHex(0xfff2d0).lerp(C(0xff8a3d), dusk).multiplyScalar(smooth(-0.1, 0.05, up) * (1 - gloom));
      skyU.night.value = env.night;
      skyU.cloud.value = 0.32 + gloom * 0.55;
      const moon = up < -0.02;
      env.lightDir = moon ? skyU.moonDir.value : dir;
      if (moon) { sun.color.setHex(0x8fa6e8); sun.intensity = 0.8 * smooth(0.02, 0.2, -up) * (1 - gloom * 0.6); }
      else { sun.color.setHex(0xfff1da).lerp(C(0xff9a55), dusk * 0.8); sun.intensity = 3.1 * smooth(-0.02, 0.25, up) * (1 - gloom * 0.75); }
      hemi.color.setHex(0x5a70b4).lerp(C(0xcfe2ff), day);
      hemi.groundColor.setHex(0x3a3448).lerp(C(0x776a58), day);
      hemi.intensity = lerp(1.6, 1.15, day) + gloom * 0.25 * day;
      scene.fog.color.copy(skyU.horizon.value);
      scene.fog.near = lerp(90, 8, env.fogAmount) - env.rainAmount * 40;
      scene.fog.far = lerp(o.fogFar || 620, 130, env.fogAmount) - env.rainAmount * 200;
      for (const n of nightMats) {
        const v = lerp(n.day, n.intensity, env.night);
        if (n.mat.isMeshBasicMaterial || n.mat.userData.fade) n.mat.opacity = v;
        else n.mat.emissiveIntensity = v;
      }
      for (const w of wetMats) {
        w.mat.roughness = lerp(w.r, 0.12, env.rainAmount);
        w.mat.metalness = lerp(w.m, 0.45, env.rainAmount);
      }
      const M = mats();
      M.beam.opacity = env.night * 0.5;
      M.head.emissiveIntensity = 0.3 + env.night * 2.2;
      M.tail.emissiveIntensity = 0.3 + env.night * 1.4;
    }

    /* reflections: a small sky panorama turned into an environment map */
    let pmrem = null, envRT = null, lastKey = null;
    const envCanvas = document.createElement('canvas');
    envCanvas.width = 64;
    envCanvas.height = 32;
    function updateReflections() {
      const key = Math.round(env.time * 2) + ':' + Math.round(env.rainAmount * 3) + ':' + Math.round(env.fogAmount * 3);
      if (key === lastKey) return;
      lastKey = key;
      const g = envCanvas.getContext('2d');
      const gr = g.createLinearGradient(0, 0, 0, 32);
      const css = (c) => '#' + c.getHexString();
      gr.addColorStop(0, css(skyU.top.value));
      gr.addColorStop(0.48, css(skyU.horizon.value));
      gr.addColorStop(0.55, env.night > 0.5 ? '#141620' : '#5b584f');
      gr.addColorStop(1, env.night > 0.5 ? '#08090e' : '#35322c');
      g.fillStyle = gr;
      g.fillRect(0, 0, 64, 32);
      for (let i = 0; i < 40; i++) {
        const x = (i * 37) % 64, y = 12 + ((i * 11) % 5);
        g.fillStyle = env.night > 0.5 ? (i % 3 ? '#ffcf7a' : '#7ad0ff') : 'rgba(40,50,70,.5)';
        g.fillRect(x, y, env.night > 0.5 ? 1 : 3, env.night > 0.5 ? 1 : 6);
      }
      const tex = new THREE.CanvasTexture(envCanvas);
      tex.mapping = THREE.EquirectangularReflectionMapping;
      tex.colorSpace = THREE.SRGBColorSpace;
      if (!pmrem) pmrem = new THREE.PMREMGenerator(game.renderer);
      const rt = pmrem.fromEquirectangular(tex);
      tex.dispose();
      scene.environment = rt.texture;
      if (envRT) envRT.dispose();
      envRT = rt;
    }

    const tmp = new THREE.Vector3();
    env.frame = function (dt) {
      const cam = game.camera.position, f = game.focus;
      updateReflections();
      sky.position.copy(cam);
      skyU.time.value += dt;
      /* shadows follow the player, snapped so they do not shimmer */
      const snap = (R * 2) / sun.shadow.mapSize.x * 4;
      tmp.set(Math.round(f.x / snap) * snap, 0, Math.round(f.z / snap) * snap);
      sun.target.position.copy(tmp);
      lamp.position.set(f.x + 1.5, 5.5, f.z + 1.5);
      lamp.intensity = env.night * 22;
      sun.position.copy(env.lightDir).multiplyScalar(120).add(tmp);
      rainMesh.visible = env.rainAmount > 0.02;
      if (rainMesh.visible) {
        const n = Math.floor(DROPS * env.rainAmount);
        for (let i = 0; i < n; i++) {
          const s = seeds[i];
          s[1] -= dt * 28;
          if (s[1] < 0) s[1] += 24;
          const x = cam.x + s[0], y = s[1], z = cam.z + s[2];
          rp.set([x, y, z, x + 0.06, y + 0.7, z + 0.02], i * 6);
        }
        rainGeo.setDrawRange(0, n * 2);
        rainGeo.attributes.position.needsUpdate = true;
      }
    };
    apply();
    return env;
  }

  /* ---------------- input ---------------- */
  function createInput(game, buttons) {
    const keys = new Set(), virt = new Set(), pressed = new Set(), touchHeld = new Set();
    const byKey = {};
    for (const b of buttons) for (const k of b.keys || []) (byKey[k] = byKey[k] || []).push(b.id);
    const stick = { x: 0, y: 0 };
    let lookX = 0, lookY = 0, zoom = 0, mouseDown = false, aimMouse = false, dragDist = 0, downAt = 0, click = false;
    const input = {
      virtualMove: null,
      get move() {
        if (this.virtualMove) return this.virtualMove;
        let x = stick.x, y = stick.y;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
        if (keys.has('KeyW') || keys.has('ArrowUp')) y += 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) y -= 1;
        const l = Math.hypot(x, y);
        return l > 1 ? { x: x / l, y: y / l } : { x, y };
      },
      down(id) {
        if (virt.has(id) || touchHeld.has(id)) return true;
        const b = buttons.find((q) => q.id === id);
        return !!b && (b.keys || []).some((k) => keys.has(k));
      },
      pressed: (id) => pressed.has(id),
      /* used by tests and by games that react to their own UI */
      press(id) { pressed.add(id); },
      hold(id, on) { if (on === false) virt.delete(id); else { if (!virt.has(id)) pressed.add(id); virt.add(id); } },
      key: (code) => keys.has(code),
      takeLook() { const r = { x: lookX, y: lookY }; lookX = lookY = 0; return r; },
      takeZoom() { const z = zoom; zoom = 0; return z; },
      takeClick() { const c = click; click = false; return c; },
      get mouseHeld() { return mouseDown && (document.pointerLockElement ? true : dragDist < 8 && performance.now() - downAt > 180); },
      get mouseAim() { return aimMouse; },
      endTick() { pressed.clear(); click = false; },
      reset() { keys.clear(); virt.clear(); pressed.clear(); touchHeld.clear(); stick.x = stick.y = 0; mouseDown = aimMouse = false; lookX = lookY = zoom = 0; input.virtualMove = null; if (game.ui) for (const b of game.ui.querySelectorAll('.e3d-btn')) b.classList.remove('on'); },
    };
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^(Space|Arrow|Tab)/.test(e.code)) e.preventDefault();
      if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) { game.togglePause(); return; }
      keys.add(e.code);
      if (!e.repeat) for (const id of byKey[e.code] || []) pressed.add(id);
    });
    window.addEventListener('keyup', (e) => keys.delete(e.code));
    window.addEventListener('blur', () => input.reset());

    input.attach = function (canvas, stickEl, btnBox) {
      const pointers = new Map();
      canvas.addEventListener('pointerdown', (e) => {
        game.audio.init();
        canvas.setPointerCapture(e.pointerId);
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (e.pointerType === 'mouse') {
          if (e.button === 2) aimMouse = true;
          else { mouseDown = true; dragDist = 0; downAt = performance.now(); if (document.pointerLockElement) click = true; }
        }
      });
      canvas.addEventListener('pointermove', (e) => {
        const p = pointers.get(e.pointerId);
        if (document.pointerLockElement === canvas) { lookX += e.movementX; lookY += e.movementY; return; }
        if (!p) return;
        const dx = e.clientX - p.x, dy = e.clientY - p.y;
        p.x = e.clientX;
        p.y = e.clientY;
        const k = e.pointerType === 'mouse' ? 1 : 1.5;
        lookX += dx * k;
        lookY += dy * k;
        dragDist += Math.abs(dx) + Math.abs(dy);
      });
      const up = (e) => {
        pointers.delete(e.pointerId);
        if (e.pointerType === 'mouse') {
          if (e.button === 2) aimMouse = false;
          else { if (mouseDown && !document.pointerLockElement && dragDist < 8 && performance.now() - downAt < 260) click = true; mouseDown = false; }
        }
      };
      canvas.addEventListener('pointerup', up);
      canvas.addEventListener('pointercancel', up);
      canvas.addEventListener('contextmenu', (e) => e.preventDefault());
      canvas.addEventListener('wheel', (e) => { zoom += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });

      let sid = null;
      const knob = stickEl.firstChild;
      const moveStick = (e) => {
        const r = stickEl.getBoundingClientRect(), max = r.width * 0.36;
        let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        const l = Math.hypot(dx, dy);
        if (l > max) { dx *= max / l; dy *= max / l; }
        knob.style.transform = `translate(${dx}px,${dy}px)`;
        stick.x = dx / max;
        stick.y = -dy / max;
      };
      stickEl.addEventListener('pointerdown', (e) => { game.audio.init(); sid = e.pointerId; stickEl.setPointerCapture(sid); moveStick(e); });
      stickEl.addEventListener('pointermove', (e) => { if (e.pointerId === sid) moveStick(e); });
      const endStick = (e) => { if (e.pointerId === sid) { sid = null; stick.x = stick.y = 0; knob.style.transform = ''; } };
      stickEl.addEventListener('pointerup', endStick);
      stickEl.addEventListener('pointercancel', endStick);

      for (const b of buttons) {
        if (b.touch === false) continue;
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'e3d-btn';
        el.textContent = b.label;
        el.dataset.id = b.id;
        const release = () => { touchHeld.delete(b.id); el.classList.remove('on'); };
        el.addEventListener('pointerdown', (e) => { e.preventDefault(); game.audio.init(); el.setPointerCapture(e.pointerId); touchHeld.add(b.id); pressed.add(b.id); el.classList.add('on'); });
        el.addEventListener('pointerup', release);
        el.addEventListener('pointercancel', release);
        el.addEventListener('lostpointercapture', release);
        btnBox.appendChild(el);
      }
    };
    /* show only these touch buttons (ids, in order from bottom-right) */
    input.show = function (ids) {
      if (!game.ui) return;
      const box = game.ui.querySelector('.e3d-btns');
      const key = ids.join();
      if (box.dataset.key === key) return;
      box.dataset.key = key;
      for (const el of box.children) {
        const i = ids.indexOf(el.dataset.id);
        el.classList.toggle('e3d-hidden', i < 0);
        el.style.order = i;
        if (i < 0) { touchHeld.delete(el.dataset.id); el.classList.remove('on'); }
      }
    };
    return input;
  }

  /* ---------------- HUD ---------------- */
  function createHud(game) {
    const ui = game.ui;
    const el = (cls, parent, tag) => { const d = document.createElement(tag || 'div'); d.className = cls; (parent || ui).appendChild(d); return d; };
    const flashEl = el('e3d-flash');
    const scope = el('e3d-scope e3d-hidden'), cross = el('e3d-cross e3d-hidden');
    const top = el('e3d-top');
    const row = el('e3d-row', top);
    const back = el('e3d-pill', row, 'a');
    back.href = game.config.backHref || '../../../index.html';
    back.textContent = '‹ Games';
    const pauseBtn = el('e3d-pill e3d-pause', row, 'button');
    pauseBtn.type = 'button';
    pauseBtn.textContent = '⏸';
    pauseBtn.setAttribute('aria-label', 'Pause');
    pauseBtn.addEventListener('click', () => game.togglePause());
    const health = el('e3d-health e3d-hidden', top), healthBar = el('', health, 'i');
    const money = el('e3d-money', top), wanted = el('e3d-wanted', top), info = el('e3d-info', top);
    const map = el('e3d-map e3d-hidden', ui, 'canvas');
    map.width = map.height = 220;
    const clock = el('e3d-clock');
    const objective = el('e3d-objective e3d-hidden'), timer = el('e3d-timer'), msg = el('e3d-msg'), prompt = el('e3d-prompt e3d-hidden'), stats = el('e3d-stats');
    let msgTime = 0, menuEl = null, menuOnClose = null;
    const cache = {};
    const text = (node, key, v) => {
      if (cache[key] === v) return;
      cache[key] = v;
      node.textContent = v || '';
      if (node === objective || node === prompt) node.classList.toggle('e3d-hidden', !v);
    };
    const hud = {
      map,
      health(v, max) { health.classList.remove('e3d-hidden'); const w = Math.round(clamp(v / (max || 100), 0, 1) * 100) + '%'; if (cache.h !== w) { cache.h = w; healthBar.style.width = w; } },
      money(v) { text(money, 'money', '$' + Math.floor(v).toLocaleString('en-US')); },
      info(v) { text(info, 'info', v); },
      wanted(n, flashing) { text(wanted, 'wanted', n > 0 ? '★'.repeat(n) + '☆'.repeat(5 - n) : ''); wanted.classList.toggle('flash', !!flashing); },
      clock(v) { text(clock, 'clock', v); },
      objective(v) { text(objective, 'objective', v); },
      get objectiveText() { return cache.objective || ''; },
      timer(v) { text(timer, 'timer', v); },
      stats(v) { text(stats, 'stats', v); },
      prompt(v) { text(prompt, 'prompt', v); },
      message(v, seconds) { msgTime = seconds || 3; msg.textContent = v; msg.style.display = ''; },
      get messageText() { return msg.textContent; },
      crosshair(mode) { if (cache.cross === mode) return; cache.cross = mode; cross.classList.toggle('e3d-hidden', mode !== 'dot'); scope.classList.toggle('e3d-hidden', mode !== 'scope'); },
      flash(color) { flashEl.style.background = color || '#f00'; flashEl.style.transition = 'none'; flashEl.style.opacity = '0.4'; void flashEl.offsetWidth; flashEl.style.transition = ''; flashEl.style.opacity = '0'; },
      tick(dt) { if (msgTime > 0) { msgTime -= dt; if (msgTime <= 0) { msg.style.display = 'none'; } } },

      /* Draw the round minimap. o: {base (canvas of the whole world), bounds:{x0,z0,size},
         x, z, heading, range (metres shown), blips:[{x,z,color,r}], route:[{x,z}]} */
      drawMinimap(o) {
        map.classList.remove('e3d-hidden');
        const g = map.getContext('2d'), N = map.width, scale = N / (o.range || 160);
        g.save();
        g.fillStyle = '#16324a';
        g.fillRect(0, 0, N, N);
        g.translate(N / 2, N / 2);
        g.rotate(o.heading + Math.PI);
        g.scale(scale, scale);
        g.translate(-o.x, -o.z);
        g.drawImage(o.base, o.bounds.x0, o.bounds.z0, o.bounds.size, o.bounds.size);
        if (o.route && o.route.length > 1) {
          g.strokeStyle = '#ffd24a';
          g.lineWidth = 3.5 / scale;
          g.lineJoin = 'round';
          g.beginPath();
          g.moveTo(o.route[0].x, o.route[0].z);
          for (const p of o.route) g.lineTo(p.x, p.z);
          g.stroke();
        }
        g.restore();
        const s = Math.sin(o.heading), c = Math.cos(o.heading), limit = N / 2 - 10;
        for (const b of o.blips || []) {
          const dx = (b.x - o.x) * scale, dz = (b.z - o.z) * scale;
          let px = -dx * c + dz * s, py = -(dx * s + dz * c);
          const d = Math.hypot(px, py);
          if (d > limit) { if (!b.edge) continue; px *= limit / d; py *= limit / d; }
          g.fillStyle = b.color;
          g.strokeStyle = '#000';
          g.lineWidth = 2;
          g.beginPath();
          g.arc(N / 2 + px, N / 2 + py, b.r || 6, 0, 7);
          g.fill();
          g.stroke();
        }
        g.fillStyle = '#fff';
        g.beginPath();
        g.moveTo(N / 2, N / 2 - 10);
        g.lineTo(N / 2 + 7, N / 2 + 8);
        g.lineTo(N / 2 - 7, N / 2 + 8);
        g.fill();
      },

      /* Modal panel; the game pauses while it is open.
         o: {title, text, canvas, items:[{label, note, disabled, keep, action()}], onClose} */
      menu(o) {
        hud.closeMenu(true);
        const scr = el('e3d-screen e3d-menu'), panel = el('e3d-panel', scr);
        el('', panel, 'h2').textContent = o.title;
        if (o.text) el('', panel, 'p').textContent = o.text;
        if (o.canvas) { o.canvas.classList.add('e3d-bigmap'); panel.appendChild(o.canvas); }
        for (const it of o.items || []) {
          const b = el('e3d-item', panel, 'button');
          b.type = 'button';
          b.disabled = !!it.disabled;
          el('', b, 'span').textContent = it.label;
          if (it.note) el('', b, 'small').textContent = it.note;
          b.addEventListener('click', () => { if (!it.keep) hud.closeMenu(); if (it.action) it.action(); });
        }
        if (o.close !== false) {
          const b = el('e3d-item primary', panel, 'button');
          b.type = 'button';
          b.textContent = 'Close';
          b.addEventListener('click', () => hud.closeMenu());
        }
        menuEl = scr;
        menuOnClose = o.onClose || null;
        game.input.reset();
        game.audio.quiet();
      },
      closeMenu(silent) {
        if (!menuEl) return;
        menuEl.remove();
        menuEl = null;
        const f = menuOnClose;
        menuOnClose = null;
        if (f && !silent) f();
      },
      get menuOpen() { return !!menuEl; },
    };
    return hud;
  }

  /* ---------------- the game shell ---------------- */
  function create(config) {
    const store = {
      prefix: 'retroverse3d:' + config.id + ':',
      get(k, d) { try { const v = localStorage.getItem(this.prefix + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
      set(k, v) { try { localStorage.setItem(this.prefix + k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
      remove(k) { try { localStorage.removeItem(this.prefix + k); } catch (e) { /* private mode */ } },
    };
    const touch = navigator.maxTouchPoints > 0 || 'ontouchstart' in window;
    const game = { config, store, touch, started: false, paused: false, time: 0, debug: {} };

    const renderer = new THREE.WebGLRenderer({ antialias: !touch || window.devicePixelRatio < 2, powerPreference: 'high-performance' });
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.className = 'e3d-canvas';
    document.body.appendChild(renderer.domElement);
    const ui = document.createElement('div');
    ui.className = 'e3d-ui' + (touch ? ' e3d-touch' : '');
    document.body.appendChild(ui);

    game.renderer = renderer;
    game.ui = ui;
    game.scene = new THREE.Scene();
    game.camera = new THREE.PerspectiveCamera(65, 1, 0.25, 1600);
    game.focus = new THREE.Vector3();
    const buttons = config.buttons || [];
    game.audio = createAudio(store);
    game.input = createInput(game, buttons);
    game.hud = createHud(game);
    const stickEl = document.createElement('div');
    stickEl.className = 'e3d-stick' + (touch ? '' : ' e3d-hidden');
    stickEl.appendChild(document.createElement('i'));
    const btnBox = document.createElement('div');
    btnBox.className = 'e3d-btns' + (touch ? '' : ' e3d-hidden');
    ui.append(stickEl, btnBox);
    game.input.attach(renderer.domElement, stickEl, btnBox);
    game.environment = createEnvironment(game, config.environment);

    /* quality: 2 = full, 1 = lower resolution, 0 = no shadows */
    let quality = store.get('quality', 'auto'), level = quality === 'auto' ? 2 : quality, slow = 0;
    function applyQuality() {
      const dpr = Math.min(window.devicePixelRatio || 1, touch ? 1.6 : 2);
      renderer.setPixelRatio(level >= 2 ? dpr : level === 1 ? Math.min(dpr, 1) : Math.min(dpr, 0.75));
      const shadows = level >= 1;
      if (game.environment.sun.castShadow !== shadows) game.environment.sun.castShadow = shadows;
      resize();
    }
    function resize() {
      const w = window.innerWidth, h = window.innerHeight;
      renderer.setSize(w, h, false);
      const cam = game.camera;
      cam.aspect = w / h;
      game.portrait = h > w;
      cam.fov = game.portrait ? 76 : 62;
      /* in portrait lift the picture so the character stays above the buttons */
      if (game.portrait && touch) cam.setViewOffset(w, h, 0, h * 0.07, w, h);
      else cam.clearViewOffset();
      /* where the camera's forward line now lands on screen (crosshair and scope) */
      ui.style.setProperty('--aim-y', game.portrait && touch ? '43%' : '50%');
      cam.updateProjectionMatrix();
    }
    window.addEventListener('resize', resize);
    game.setQuality = (q) => { quality = q; store.set('quality', q); level = q === 'auto' ? 2 : q; applyQuality(); };
    Object.defineProperty(game, 'quality', { get: () => quality });
    applyQuality();

    /* title and pause screens */
    let screen = null;
    function closeScreen() { if (screen) { screen.remove(); screen = null; } }
    function makeScreen(cls) {
      closeScreen();
      screen = document.createElement('div');
      screen.className = 'e3d-screen ' + cls;
      const panel = document.createElement('div');
      panel.className = 'e3d-panel';
      screen.appendChild(panel);
      ui.appendChild(screen);
      return panel;
    }
    function add(panel, tag, txt, cls) { const n = document.createElement(tag); if (cls) n.className = cls; if (txt) n.textContent = txt; panel.appendChild(n); return n; }
    function button(panel, label, fn, primary) {
      const b = add(panel, 'button', label, 'e3d-item' + (primary ? ' primary' : ''));
      b.type = 'button';
      b.addEventListener('click', fn);
      return b;
    }
    function helpTable(panel) {
      const rows = (config.help && config.help[touch ? 'touch' : 'keys']) || [];
      if (!rows.length) return;
      const t = add(panel, 'table');
      for (const [a, b] of rows) { const tr = add(t, 'tr'); add(tr, 'td', a); add(tr, 'td', b); }
    }
    function titleScreen() {
      const p = makeScreen('e3d-title');
      add(p, 'h1', config.title);
      if (config.subtitle) add(p, 'p', config.subtitle);
      const has = config.hasSave ? config.hasSave(game) : false;
      button(p, has ? 'Continue' : 'Start', () => game.start(), true);
      if (has) button(p, 'New game', () => { game.newGame(); });
      helpTable(p);
      const a = add(p, 'a', '‹ Games', 'e3d-item');
      a.href = config.backHref || '../../../index.html';
    }
    function pauseScreen() {
      const p = makeScreen('e3d-pausescreen');
      add(p, 'h2', 'Paused');
      button(p, 'Resume', () => game.togglePause(), true);
      const q = ['auto', 2, 1, 0], names = { auto: 'Auto', 2: 'High', 1: 'Medium', 0: 'Low' };
      const sb = button(p, 'Sound: ' + (game.audio.muted ? 'off' : 'on'), () => { game.audio.setMuted(!game.audio.muted); sb.textContent = 'Sound: ' + (game.audio.muted ? 'off' : 'on'); });
      const mb = button(p, 'Music: ' + (game.audio.musicOn ? 'on' : 'off'), () => { game.audio.music(!game.audio.musicOn); mb.textContent = 'Music: ' + (game.audio.musicOn ? 'on' : 'off'); });
      const qb = button(p, 'Graphics: ' + names[quality], () => { game.setQuality(q[(q.indexOf(quality) + 1) % q.length]); qb.textContent = 'Graphics: ' + names[quality]; });
      for (const it of (config.pauseItems ? config.pauseItems(game) : [])) button(p, it.label, () => { game.togglePause(); it.action(); });
      let sure = false;
      const rb = button(p, 'Restart (erases progress)', () => { if (sure) game.newGame(); else { sure = true; rb.textContent = 'Tap again to erase progress and restart'; } });
      helpTable(p);
      const a = add(p, 'a', '‹ Games', 'e3d-item');
      a.href = config.backHref || '../../../index.html';
    }

    game.start = function () {
      if (game.started) return;
      game.started = true;
      game.paused = false;
      closeScreen();
      game.audio.init();
      game.input.reset();
      if (config.onStart) config.onStart(game);
    };
    game.newGame = function () {
      if (config.onReset) config.onReset(game);
      game.paused = false;
      game.started = false;
      game.hud.closeMenu(true);
      game.start();
    };
    game.togglePause = function () {
      if (!game.started) return;
      if (game.hud.menuOpen) { game.hud.closeMenu(); return; }
      game.paused = !game.paused;
      game.input.reset();
      if (game.paused) { game.audio.quiet(); if (document.exitPointerLock) document.exitPointerLock(); pauseScreen(); }
      else closeScreen();
    };
    document.addEventListener('visibilitychange', () => { if (document.hidden && game.started && !game.paused) game.togglePause(); });

    function update(dt) {
      game.time += dt;
      game.environment.tick(dt);
      game.hud.tick(dt);
      if (config.update) config.update(dt, game);
      game.input.endTick();
    }
    /* advance the simulation without rendering (tests) */
    game.step = function (seconds) {
      const dt = 1 / 60;
      for (let t = 0; t < seconds - 1e-9 && game.started && !game.paused && !game.hud.menuOpen; t += dt) update(dt);
    };
    let last = 0, attract = 0;
    game.render = function (dt) {
      if (config.frame) config.frame(dt || 0, game);
      game.environment.frame(dt || 0);
      renderer.render(game.scene, game.camera);
    };
    function loop(now) {
      requestAnimationFrame(loop);
      const real = Math.min(0.25, last ? (now - last) / 1000 : 0.016);
      last = now;
      const dt = Math.min(real, 0.1);
      const running = game.started && !game.paused && !game.hud.menuOpen;
      if (running) {
        const n = Math.ceil(dt / 0.034);
        for (let i = 0; i < n; i++) update(dt / n);
        if (quality === 'auto' && level > 0) {
          slow = real > 0.034 ? slow + real : Math.max(0, slow - real);
          if (slow > 3) { level--; slow = 0; applyQuality(); }
        }
      } else if (!game.started) {
        attract += dt;
        if (config.attract) config.attract(attract, game);
      }
      game.render(running || !game.started ? dt : 0);
    }

    if (config.init) config.init(game);
    game.environment.apply();
    titleScreen();
    requestAnimationFrame(loop);

    window.GAME3D = {
      get started() { return game.started; },
      start: () => game.start(),
      step: (s) => game.step(s),
      debug: game.debug,
      game,
      selfTest: config.selfTest ? () => config.selfTest(game) : undefined,
    };
    return game;
  }

  window.E3D = { create, textures, canvasTex, mergeGeometries, paint, Batch, instances, Colliders, models, rng, clamp, lerp, smooth, angleDiff };
})();
