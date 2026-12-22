import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { neonSign, lightTrail } from './textures.js';

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// ---------------------------------------------------------------- sky
export function buildSky(scene) {
  const geo = new THREE.SphereGeometry(620, 48, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x020308) },
      midColor: { value: new THREE.Color(0x070c1e) },
      horizonColor: { value: new THREE.Color(0x120614) },
      glowColor: { value: new THREE.Color(0xff5a22) },
      glowDir: { value: new THREE.Vector3(-0.72, 0.04, -0.55).normalize() }
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 topColor, midColor, horizonColor, glowColor, glowDir;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, -0.2, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(-0.02, 0.22, h));
        col = mix(col, topColor, smoothstep(0.18, 0.75, h));
        float g = pow(max(dot(normalize(vDir), glowDir), 0.0), 6.0);
        col += glowColor * g * 0.18 * smoothstep(0.3, -0.05, h);
        float horizonBand = exp(-pow((h - 0.015) * 26.0, 2.0));
        col += vec3(0.20, 0.04, 0.16) * horizonBand * 0.55;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const sky = new THREE.Mesh(geo, mat);
  sky.name = 'sky';
  scene.add(sky);
  return sky;
}

// ---------------------------------------------------------------- mountains
export function buildMountains(scene, M) {
  const r = rng(77);
  const segments = 180;
  const positions = [];
  const ridge = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const h = 18 + Math.abs(Math.sin(a * 3.1)) * 34 + Math.abs(Math.sin(a * 7.7 + 1.2)) * 18 + r() * 10;
    ridge.push([Math.cos(a) * 470, h, Math.sin(a) * 470]);
  }
  for (let i = 0; i < segments; i++) {
    const p0 = ridge[i], p1 = ridge[i + 1];
    positions.push(p0[0], -120, p0[2], p1[0], -120, p1[2], p1[0], p1[1], p1[2]);
    positions.push(p0[0], -120, p0[2], p1[0], p1[1], p1[2], p0[0], p0[1], p0[2]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, M.mountains);
  mesh.name = 'mountains';
  scene.add(mesh);
  return mesh;
}

// ---------------------------------------------------------------- distant light field
function distantCityTexture() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 256);
  const r = rng(1234);
  for (let i = 0; i < 5200; i++) {
    const warm = r() > 0.45;
    const a = 0.12 + r() * 0.55;
    x.fillStyle = warm ? `rgba(255,${170 + r() * 60},${90 + r() * 60},${a})` : `rgba(${80 + r() * 60},${180 + r() * 60},255,${a})`;
    const s = r() > 0.92 ? 2.4 : 1;
    x.fillRect(r() * 1024, 40 + Math.pow(r(), 1.7) * 210, s, s);
  }
  for (let i = 0; i < 26; i++) {
    x.fillStyle = `rgba(${r() > 0.5 ? '255,40,150' : '40,220,255'},${0.08 + r() * 0.1})`;
    x.fillRect(r() * 1024, 80 + r() * 120, 10 + r() * 50, 4 + r() * 16);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

// ---------------------------------------------------------------- helpers
function paintGeo(geo, color) {
  const count = geo.attributes.position.count;
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) { arr[i * 3] = color.r; arr[i * 3 + 1] = color.g; arr[i * 3 + 2] = color.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

// ---------------------------------------------------------------- city
export function buildCity(scene, M) {
  const r = rng(4242);
  const city = new THREE.Group(); city.name = 'city'; scene.add(city);
  const BASE = -108;
  const palettes = M.cityFacades;

  // geometry buckets: one merged mesh per facade palette (few draw calls)
  const buckets = palettes.map(() => []);
  const dimBuckets = palettes.map(() => []);
  const darkGeos = [];        // antenna poles / rooftops
  const emissiveGeos = [];    // neon bars, bands, edges, beacon lights (vertex colours)
  const glowGeos = [];        // additive street glow patches

  const makeBuilding = (dist, angle, width, depth, height, matIdx, opts = {}) => {
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    const rot = opts.rot ?? r() * Math.PI;
    const geo = new THREE.BoxGeometry(width, height, depth);
    const rw = Math.max(1, Math.round(width / 4.5)), rh = Math.max(1, Math.round(height / 12));
    const ox = r(), oy = r();
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * rw + ox, uv.getY(i) * rh + oy);
    geo.rotateY(rot);
    geo.translate(x, BASE + height / 2, z);
    if (opts.dim) dimBuckets[matIdx % palettes.length].push(geo);
    else buckets[matIdx % palettes.length].push(geo);

    const emissiveBox = (w, h, d, ex, ey, ez, col, ry = 0) => {
      const g = new THREE.BoxGeometry(w, h, d);
      paintGeo(g, new THREE.Color(col).multiplyScalar(2.2));
      g.rotateY(ry); g.translate(ex, ey, ez);
      emissiveGeos.push(g);
    };
    if (opts.crown && r() > 0.25) {
      const cw = width * (0.5 + r() * 0.5);
      emissiveBox(cw, 0.55, 0.55, x, BASE + height + 0.3, z, r() > 0.5 ? 0xff2f9e : 0x35d8ff, rot);
    }
    if (opts.band && r() > 0.45) {
      const col = r() > 0.5 ? 0xff2f9e : 0x2fd8ff;
      emissiveBox(width + 0.35, 0.45, depth + 0.35, x, BASE + height * (0.55 + r() * 0.3), z, col, rot);
    }
    if (opts.edge && r() > 0.55) {
      emissiveBox(0.3, height * 0.85, 0.3, x + width * 0.5, BASE + height * 0.45, z, r() > 0.5 ? 0xff3fa4 : 0x37e6ff, rot);
    }
    if (opts.antenna && r() > 0.6) {
      const h = 6 + r() * 16;
      const ant = new THREE.CylinderGeometry(0.12, 0.12, h, 5);
      ant.translate(x, BASE + height + h / 2, z);
      darkGeos.push(ant);
      const light = new THREE.SphereGeometry(0.5, 6, 5);
      paintGeo(light, new THREE.Color(0xff2020).multiplyScalar(3));
      light.translate(x, BASE + height + h, z);
      emissiveGeos.push(light);
    }
  };

  // near ring: a handful of large towers around, with gaps
  const nearAngles = [1.16 * Math.PI, 1.36 * Math.PI, 1.58 * Math.PI, 1.8 * Math.PI, 0.2 * Math.PI];
  for (let i = 0; i < nearAngles.length; i++) {
    const dist = 72 + r() * 50;
    const h = 58 + r() * 62;
    makeBuilding(dist, nearAngles[i] + r() * 0.08, 13 + r() * 12, 13 + r() * 11, h, i, { crown: true, band: i % 2 === 0, edge: i % 3 === 0, antenna: i % 4 === 0 });
  }
  // close cluster: tall towers that fill the window band above the horizon (parallax)
  const closeAngles = [0.95, 1.08, 1.22, 1.36, 1.5, 1.64, 1.78, 1.92].map(a => a * Math.PI);
  for (let i = 0; i < closeAngles.length; i++) {
    const dist = 72 + r() * 34;
    const h = 100 + r() * 65;
    makeBuilding(dist, closeAngles[i] + r() * 0.05, 9 + r() * 9, 8 + r() * 7, h, i % palettes.length,
      { crown: i % 3 === 0, band: i % 4 === 0, edge: i % 5 === 0, antenna: i % 6 === 0, dim: i % 4 === 1 });
  }

  // mid-tall layer: tops land inside the visible band (0-18 deg above the horizon),
  // which is what actually fills the window at a downward camera pitch
  const midAngles = [0.9, 0.96, 1.02, 1.08, 1.14, 1.2, 1.26, 1.32, 1.38, 1.44, 1.5, 1.56, 1.62, 1.68, 1.74, 1.8, 1.86, 1.92, 1.98, 0.84].map(a => a * Math.PI);
  for (let i = 0; i < midAngles.length; i++) {
    const dist = 95 + r() * 60;
    const h = 105 + r() * 55;
    makeBuilding(dist, midAngles[i] + r() * 0.04, 12 + r() * 10, 11 + r() * 9, h, i % palettes.length,
      { crown: i % 4 === 0, band: i % 5 === 0, edge: i % 6 === 0, dim: i % 3 === 1 });
  }

  // skyline wall: very tall far towers so the city fills the window to the top
  // (otherwise a dark sky band sits above the skyline, unlike the reference)
  const tallAngles = [0.95, 1.06, 1.17, 1.28, 1.39, 1.5, 1.61, 1.72, 1.83, 1.94].map(a => a * Math.PI);
  for (let i = 0; i < tallAngles.length; i++) {
    const dist = 130 + r() * 70;
    const h = 170 + r() * 90;
    makeBuilding(dist, tallAngles[i] + r() * 0.04, 16 + r() * 14, 14 + r() * 12, h, i % palettes.length,
      { crown: i % 2 === 0, band: i % 3 === 0, antenna: i % 4 === 0, dim: i % 3 === 1 });
  }

  // hero towers rising above the horizon, directly in the view
  makeBuilding(120, Math.PI * 1.24, 22, 20, 142, 2, { crown: true, band: true, edge: true, antenna: true });
  makeBuilding(150, Math.PI * 1.46, 20, 18, 166, 4, { crown: true, band: true, edge: true, antenna: true });
  makeBuilding(140, Math.PI * 0.93, 18, 16, 118, 1, { crown: true, band: true });
  makeBuilding(105, Math.PI * 1.72, 17, 15, 108, 3, { crown: true, edge: true });
  makeBuilding(85, Math.PI * 1.30, 26, 20, 138, 1, { crown: true, band: true, edge: true, antenna: true });
  makeBuilding(105, Math.PI * 1.10, 22, 18, 120, 3, { crown: true, band: true, edge: true });
  makeBuilding(72, Math.PI * 1.55, 18, 16, 96, 4, { crown: true, band: true, antenna: true });
  makeBuilding(64, Math.PI * 1.42, 20, 17, 104, 2, { crown: true, band: true, edge: true, antenna: true });
  makeBuilding(90, Math.PI * 1.12, 20, 16, 126, 1, { crown: true, band: true, edge: true, antenna: true });

  // mid ring
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + r() * 0.4;
    makeBuilding(170 + r() * 90, a, 12 + r() * 14, 12 + r() * 12, 50 + r() * 90, i + 3, { crown: r() > 0.4, band: r() > 0.6, antenna: r() > 0.7 });
  }
  // far ring
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2 + r() * 0.5;
    makeBuilding(280 + r() * 110, a, 14 + r() * 18, 14 + r() * 16, 40 + r() * 100, i + 1, { crown: r() > 0.7 });
  }

  // merge buildings per palette -> one mesh each
  for (let i = 0; i < palettes.length; i++) {
    if (buckets[i].length) {
      const g = mergeGeometries(buckets[i], false);
      const mat = new THREE.MeshStandardMaterial({
        map: palettes[i], emissiveMap: palettes[i], emissive: 0xffffff,
        emissiveIntensity: 5.4, color: 0xc0d0e0, roughness: 0.8, metalness: 0.1
      });
      const m = new THREE.Mesh(g, mat);
      m.castShadow = false; m.receiveShadow = false;
      city.add(m);
    }
    if (dimBuckets[i].length) {
      const g = mergeGeometries(dimBuckets[i], false);
      const mat = new THREE.MeshStandardMaterial({
        map: palettes[i], emissiveMap: palettes[i], emissive: 0xffffff,
        emissiveIntensity: 0.9, color: 0x6a7488, roughness: 0.85, metalness: 0.1
      });
      const m = new THREE.Mesh(g, mat);
      m.castShadow = false; m.receiveShadow = false;
      city.add(m);
    }
  }
  // ---- dark foreground silhouettes: near towers with no emissive, so the bright
  // city behind them reads as depth instead of a flat wall of dots
  const silGeos = [];
  const sil = [[1.02, 30, 9, 42], [1.18, 24, 6, 30], [1.34, 36, 11, 56], [1.52, 28, 7, 36], [1.70, 33, 8, 48], [1.88, 26, 6, 32]];
  for (const [a, dist, w, h] of sil) {
    const g = new THREE.BoxGeometry(w, h, w * 0.85);
    g.rotateY(a * Math.PI + r() * 0.4);
    g.translate(Math.cos(a * Math.PI) * dist, BASE + h / 2, Math.sin(a * Math.PI) * dist);
    silGeos.push(g);
  }
  if (silGeos.length) {
    const g = mergeGeometries(silGeos, false);
    const m = new THREE.Mesh(g, M.cityDark);
    m.castShadow = false; m.receiveShadow = false;
    city.add(m);
  }

  if (darkGeos.length) {
    const g = mergeGeometries(darkGeos, false);
    const m = new THREE.Mesh(g, M.cityDark);
    city.add(m);
  }
  if (emissiveGeos.length) {
    const g = mergeGeometries(emissiveGeos, false);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true }));
    city.add(m);
  }

  // ---- distant light fields (two planes, north and west)
  const farTex = distantCityTexture();
  const farMat = new THREE.MeshBasicMaterial({ map: farTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.85, fog: false });
  const farN = new THREE.Mesh(new THREE.PlaneGeometry(520, 100), farMat);
  farN.position.set(-60, -34, -300); city.add(farN);
  const farW = new THREE.Mesh(new THREE.PlaneGeometry(420, 90), farMat);
  farW.rotation.y = Math.PI / 2; farW.position.set(-280, -38, -40); city.add(farW);

  // ---- horizon glow band: the light-pollution haze that makes the city read blue
  const glowTex = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 128, 0, 0);
    g.addColorStop(0, 'rgba(130,175,255,0.9)');
    g.addColorStop(0.22, 'rgba(80,120,230,0.38)');
    g.addColorStop(1, 'rgba(20,30,90,0)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const glowMat = new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const glowN = new THREE.Mesh(new THREE.PlaneGeometry(680, 150), glowMat);
  glowN.position.set(-50, -22, -250); city.add(glowN);
  const glowW = new THREE.Mesh(new THREE.PlaneGeometry(520, 130), glowMat);
  glowW.rotation.y = Math.PI / 2; glowW.position.set(-250, -22, -30); city.add(glowW);

  // ---- neon signs
  const signs = [
    ['NEO', 62, Math.PI * 1.24, 10, 5.4, '#ff3fa4', '#37e6ff'],
    ['24H', 48, Math.PI * 1.06, 7, 3.8, '#37e6ff', '#ff3fa4'],
    ['OASIS', 84, Math.PI * 1.5, 10, 5.0, '#ff2f9e', '#ffb020'],
    ['HOTEL', 70, Math.PI * 1.76, 8, 4.4, '#ff6a2a', '#37e6ff'],
    ['ZEN', 42, Math.PI * 0.96, 5.5, 3.4, '#37e6ff', '#ff2f9e'],
    ['CYBER', 95, Math.PI * 1.34, 12, 6.0, '#ff3fa4', '#37e6ff'],
    ['24H', 56, Math.PI * 0.88, 5, 3.0, '#ffb020', '#37e6ff'],
  ];
  for (const [text, dist, angle, w, h, ca, cb] of signs) {
    const tex = neonSign(text, ca, cb, false);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, side: THREE.DoubleSide }));
    const x = Math.cos(angle) * dist, z = Math.sin(angle) * dist;
    m.position.set(x, BASE + 26 + r() * 34, z);
    m.lookAt(0, m.position.y, 0);
    city.add(m);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.3, h * 1.55), new THREE.MeshBasicMaterial({ color: new THREE.Color(ca).multiplyScalar(0.22), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    back.position.copy(m.position); back.lookAt(0, m.position.y, 0); back.position.addScaledVector(m.position.clone().normalize(), -0.1);
    city.add(back);
  }

  // ---- highway light trails (west, below the window line)
  const trailTex = lightTrail();
  trailTex.repeat.set(3, 1);
  const trailMat = new THREE.MeshBasicMaterial({ map: trailTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.95 });
  for (let k = 0; k < 2; k++) {
    const radius = 105 + k * 9;
    const geo = new THREE.RingGeometry(radius, radius + 3.6, 72, 1, Math.PI * 0.98, Math.PI * 0.82);
    const t = new THREE.Mesh(geo, trailMat);
    t.rotation.x = -Math.PI / 2;
    t.position.y = -38 + k * 1.4;
    city.add(t);
  }
  const road = new THREE.Mesh(new THREE.PlaneGeometry(150, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff9a4a).multiplyScalar(0.5), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
  road.rotation.x = -Math.PI / 2; road.rotation.z = 0.42; road.position.set(-85, -37, -15); city.add(road);
  for (let i = 0; i < 60; i++) {
    const t = i / 60;
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.5, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(i % 3 ? 0xff6a2a : 0xd8f0ff).multiplyScalar(2.2), toneMapped: false }));
    dot.rotation.x = -Math.PI / 2;
    dot.position.set(-150 + t * 130, -36.6 + Math.sin(t * 2) * 2, -50 + t * 70);
    city.add(dot);
  }

  // ---- street glow patches merged into one additive mesh
  for (let i = 0; i < 14; i++) {
    const a = r() * Math.PI * 2;
    const d = 30 + r() * 120;
    const p = new THREE.CircleGeometry(1.2 + r() * 2.4, 12);
    paintGeo(p, new THREE.Color(r() > 0.6 ? 0xff8a3a : 0x66ccff).multiplyScalar(1.5));
    p.rotateX(-Math.PI / 2);
    p.translate(Math.cos(a) * d, BASE + 0.4, Math.sin(a) * d);
    glowGeos.push(p);
  }
  if (glowGeos.length) {
    const g = mergeGeometries(glowGeos, false);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
    city.add(m);
  }

  return city;
}

// ---------------------------------------------------------------- fog / haze
export function buildAtmosphere(scene) {
  scene.fog = new THREE.FogExp2(0x0a1224, 0.0036);
  const hazeMat = new THREE.MeshBasicMaterial({ color: 0x1a1030, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, fog: false });
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(400, 90), hazeMat);
    p.position.set(-120 + i * 60, -40 + i * 8, -160 - i * 20);
    p.lookAt(0, 0, 0);
    scene.add(p);
  }
}
