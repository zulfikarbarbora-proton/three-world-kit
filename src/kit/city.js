import * as THREE from 'three';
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
      topColor: { value: new THREE.Color(0x010205) },
      midColor: { value: new THREE.Color(0x050818) },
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
  // a few big neon smears
  for (let i = 0; i < 26; i++) {
    x.fillStyle = `rgba(${r() > 0.5 ? '255,40,150' : '40,220,255'},${0.08 + r() * 0.1})`;
    x.fillRect(r() * 1024, 80 + r() * 120, 10 + r() * 50, 4 + r() * 16);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

// ---------------------------------------------------------------- city
export function buildCity(scene, M) {
  const r = rng(4242);
  const city = new THREE.Group(); city.name = 'city'; scene.add(city);
  const BASE = -108;
  const palettes = M.cityFacades;

  const makeBuilding = (dist, angle, width, depth, height, matIdx, opts = {}) => {
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    const geo = new THREE.BoxGeometry(width, height, depth);
    const src = palettes[matIdx % palettes.length];
    const map = src.clone();
    map.needsUpdate = true;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(Math.max(1, Math.round(width / 18)), Math.max(1, Math.round(height / 38)));
    map.offset.set(r(), r());
    const mat = new THREE.MeshStandardMaterial({
      map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: (opts.dim ? 1.0 : 4.6) + r() * 1.6,
      color: 0xb8c0d4, roughness: 0.8, metalness: 0.1
    });
    const b = new THREE.Mesh(geo, mat);
    b.position.set(x, BASE + height / 2, z);
    b.rotation.y = opts.rot ?? r() * Math.PI;
    city.add(b);

    // crown light bar
    if (opts.crown && r() > 0.25) {
      const cw = width * (0.5 + r() * 0.5);
      const col = r() > 0.5 ? 0xff2f9e : 0x35d8ff;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.55, 0.55), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(2.6) }));
      bar.position.set(x, BASE + height + 0.3, z);
      bar.rotation.y = b.rotation.y;
      city.add(bar);
    }
    // horizontal neon band
    if (opts.band && r() > 0.45) {
      const col = r() > 0.5 ? 0xff2f9e : 0x2fd8ff;
      const band = new THREE.Mesh(new THREE.BoxGeometry(width + 0.35, 0.45, depth + 0.35), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(2.0) }));
      band.position.set(x, BASE + height * (0.55 + r() * 0.3), z);
      band.rotation.y = b.rotation.y;
      city.add(band);
    }
    // vertical neon edge
    if (opts.edge && r() > 0.55) {
      const col = r() > 0.5 ? 0xff3fa4 : 0x37e6ff;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.3, height * 0.85, 0.3), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(2.2) }));
      strip.position.set(x + width * 0.5, BASE + height * 0.45, z);
      city.add(strip);
    }
    // antenna
    if (opts.antenna && r() > 0.6) {
      const h = 6 + r() * 16;
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, h, 5), M.cityDark);
      ant.position.set(x, BASE + height + h / 2, z);
      city.add(ant);
      const light = new THREE.Mesh(new THREE.SphereGeometry(0.5, 6, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2020).multiplyScalar(3) }));
      light.position.set(x, BASE + height + h, z);
      city.add(light);
    }
    return b;
  };

  // near ring: a handful of large towers around, with gaps
  const nearAngles = [1.16 * Math.PI, 1.36 * Math.PI, 1.58 * Math.PI, 1.8 * Math.PI, 0.2 * Math.PI];
  for (let i = 0; i < nearAngles.length; i++) {
    const dist = 72 + r() * 50;
    const h = 58 + r() * 62;
    makeBuilding(dist, nearAngles[i] + r() * 0.08, 13 + r() * 12, 13 + r() * 11, h, i, { crown: true, band: i % 2 === 0, edge: i % 3 === 0, antenna: i % 4 === 0 });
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
  makeBuilding(78, Math.PI * 1.26, 24, 18, 132, 2, { crown: true, band: true, edge: true, antenna: true });
  makeBuilding(38, Math.PI * 1.55, 22, 18, 74, 5, { dim: true, antenna: true });

  makeBuilding(56, Math.PI * 1.72, 16, 14, 88, 4, { crown: true, band: true });
  makeBuilding(90, Math.PI * 1.12, 20, 16, 126, 1, { crown: true, band: true, edge: true, antenna: true });
  // dark foreground tower to block the bright city at the top-right

  // mid ring
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + r() * 0.4;
    makeBuilding(140 + r() * 90, a, 12 + r() * 14, 12 + r() * 12, 50 + r() * 90, i + 3, { crown: r() > 0.4, band: r() > 0.6, antenna: r() > 0.7 });
  }
  // far ring
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2 + r() * 0.5;
    makeBuilding(280 + r() * 110, a, 14 + r() * 18, 14 + r() * 16, 40 + r() * 100, i + 1, { crown: r() > 0.7 });
  }

  // ---- close dark tower outside the west window (frames the view)
  makeBuilding(24, Math.PI * 1.03, 16, 14, 58, 5, { crown: true, edge: true, antenna: true, dim: true });
  makeBuilding(30, Math.PI * 1.22, 13, 12, 44, 0, { crown: true });
  const closeSign = new THREE.Mesh(new THREE.PlaneGeometry(6, 12), new THREE.MeshBasicMaterial({ map: neonSign('NEO', '#ff2f9e', '#37e6ff', true), toneMapped: false, side: THREE.DoubleSide }));
  closeSign.position.set(-24, -20, 3);
  closeSign.lookAt(0, -20, 0);
  city.add(closeSign);

  // ---- orange highway glow in the lower windows
  const hwy = new THREE.Mesh(new THREE.PlaneGeometry(120, 26), new THREE.MeshBasicMaterial({ color: 0xff6a20, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  hwy.position.set(-42, -26, -6); hwy.rotation.y = 0.5; city.add(hwy);
  const hwy2 = new THREE.Mesh(new THREE.PlaneGeometry(140, 30), new THREE.MeshBasicMaterial({ color: 0xff7a3a, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  hwy2.position.set(10, -30, -60); city.add(hwy2);

  // ---- dark foreground silhouette at the north window
  makeBuilding(26, Math.PI * 1.5, 30, 20, 38, 5, { dim: true, antenna: true });

  // ---- distant light fields (two planes, north and west)
  const farTex = distantCityTexture();
  const farMat = new THREE.MeshBasicMaterial({ map: farTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.3, fog: false });
  const farN = new THREE.Mesh(new THREE.PlaneGeometry(520, 100), farMat);
  farN.position.set(-60, -55, -300); city.add(farN);
  const farW = new THREE.Mesh(new THREE.PlaneGeometry(420, 90), farMat);
  farW.rotation.y = Math.PI / 2; farW.position.set(-280, -60, -40); city.add(farW);

  // ---- neon signs
  const signs = [
    ['SAKURA', 58, Math.PI * 1.18, 11, 5.6, '#ff2f9e', '#ff8a3a'],
    ['PACHINKO', 47, Math.PI * 1.30, 12, 6.0, '#ff2f9e', '#37e6ff'],
    ['RAMEN', 44, Math.PI * 1.02, 7, 3.8, '#ff5a2a', '#37e6ff'],
    ['HOTEL', 78, Math.PI * 1.62, 9, 4.6, '#ff2f9e', '#37e6ff'],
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
  const arc = new THREE.Group(); city.add(arc);
  for (let k = 0; k < 2; k++) {
    const radius = 105 + k * 9;
    const geo = new THREE.RingGeometry(radius, radius + 3.6, 72, 1, Math.PI * 0.98, Math.PI * 0.82);
    const t = new THREE.Mesh(geo, trailMat);
    t.rotation.x = -Math.PI / 2;
    t.position.y = -38 + k * 1.4;
    arc.add(t);
  }
  // straight elevated road with white car lights
  const road = new THREE.Mesh(new THREE.PlaneGeometry(150, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff9a4a).multiplyScalar(0.5), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
  road.rotation.x = -Math.PI / 2; road.rotation.z = 0.42; road.position.set(-85, -37, -15); arc.add(road);
  for (let i = 0; i < 90; i++) {
    const t = i / 90;
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.5, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(i % 3 ? 0xff6a2a : 0xd8f0ff).multiplyScalar(2.2), toneMapped: false }));
    dot.rotation.x = -Math.PI / 2;
    dot.position.set(-150 + t * 130, -36.6 + Math.sin(t * 2) * 2, -50 + t * 70);
    arc.add(dot);
  }

  return city;
}

// ---------------------------------------------------------------- fog / haze
export function buildAtmosphere(scene) {
  scene.fog = new THREE.FogExp2(0x0a1224, 0.0046);
  const hazeMat = new THREE.MeshBasicMaterial({ color: 0x1a1030, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, fog: false });
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(400, 90), hazeMat);
    p.position.set(-120 + i * 60, -40 + i * 8, -160 - i * 20);
    p.lookAt(0, 0, 0);
    scene.add(p);
  }
}
