import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ROOM } from './room.js';
import { palmLeaf, monsteraLeaf } from './textures.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

let palmLeafMat = null, monsteraLeafMat = null;

function mesh(geo, mat, x, y, z, parent, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (cast) { m.castShadow = true; m.receiveShadow = true; }
  parent.add(m);
  return m;
}
function rounded(w, h, d, r, mat, x, y, z, parent) {
  return mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat, x, y, z, parent);
}

// ---------------------------------------------------------------- sofa (L)
export function buildSofa(scene, M) {
  const g = new THREE.Group(); g.name = 'sofa'; scene.add(g);
  const backX = -2.85, southZ = 0.95, depth = 0.9;

  // bases
  rounded(depth, 0.33, 2.8, 0.05, M.sofaDark, -2.4, 0.165, -0.85, g);
  rounded(1.75, 0.33, depth, 0.05, M.sofaDark, -1.075, 0.165, 0.5, g); // clear of the west base (no coplanar top/side faces)

  // backs
  const backA = rounded(0.3, 0.75, 2.8, 0.06, M.sofa, backX + 0.15, 0.62, -0.85, g);
  backA.rotation.z = 0.02;
  const backB = rounded(1.95, 0.34, 0.26, 0.06, M.sofa, -2.075, 0.42, southZ - 0.13, g);
  backB.rotation.x = -0.07;

  // arms
  rounded(0.3, 0.58, depth, 0.07, M.sofa, -2.55, 0.49, -2.35, g);
  rounded(0.5, 0.5, 0.3, 0.07, M.sofa, -1.05, 0.44, 0.82, g);

  // seat cushions
  const zs = [-1.95, -1.3, -0.65, 0.0];
  for (let i = 0; i < 4; i++) {
    rounded(0.84, 0.16, 0.62, 0.055, i % 2 ? M.sofaLight : M.sofa, -2.4, 0.44, zs[i] + 0.07, g);
  }
  const xs = [-2.0, -1.45, -0.9];
  for (let i = 0; i < 3; i++) {
    rounded(0.55, 0.16, 0.82, 0.055, i % 2 ? M.sofa : M.sofaLight, xs[i], i ? 0.44 : 0.444, 0.43, g);
  }
  rounded(0.80, 0.16, 0.80, 0.055, M.sofa, -2.4, 0.448, 0.43, g); // inset + 8mm up: no coplanar tops or side faces

  // cushion seams
  const seamMat = new THREE.MeshStandardMaterial({ color: 0x5a657c, roughness: 1 });
  for (let i = 1; i < 4; i++) {
    const z = zs[i] + 0.07 - 0.31;
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.012, 0.012), seamMat);
    seam.position.set(-2.4, 0.525, z); g.add(seam);
  }
  for (let i = 1; i < 2; i++) {
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.78), seamMat);
    seam.position.set(xs[i] + 0.3, 0.525, 0.43); g.add(seam);
  }

  // back cushions
  for (let i = 0; i < 4; i++) {
    const c = rounded(0.16, 0.48, 0.66, 0.06, i % 2 ? M.sofaLight : M.sofa, backX + 0.36, 0.83, zs[i] + 0.07, g);
    c.rotation.z = -0.12;
  }
  for (let i = 0; i < 2; i++) {
    const c = rounded(0.62, 0.22, 0.13, 0.05, i % 2 ? M.sofa : M.sofaLight, xs[i], 0.52, southZ - 0.34, g);
    c.rotation.x = 0.1;
  }

  // pillows
  const p1 = rounded(0.4, 0.4, 0.14, 0.06, M.orange, -2.62, 0.74, 0.18, g);
  p1.rotation.set(-0.1, 0.3, 0.12);
  const p2 = rounded(0.38, 0.38, 0.14, 0.06, M.orangeDeep, -2.58, 0.73, -1.55, g);
  p2.rotation.set(-0.12, -0.25, -0.1);
  const p3 = rounded(0.36, 0.36, 0.13, 0.06, M.orange, -1.85, 0.72, 0.6, g);
  p3.rotation.set(0.05, 0.1, 0.06);
  const bol = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.5, 16), M.sofaLight, -1.6, 0.64, 0.4, g);
  bol.rotation.z = Math.PI / 2; bol.rotation.y = 0.08;

  // folded throw on the chaise seat
  const seatThrow = rounded(0.5, 0.035, 0.4, 0.02, M.throw, -1.55, 0.545, 0.5, g);
  seatThrow.rotation.y = 0.12;
  const seatThrow2 = rounded(0.34, 0.03, 0.3, 0.02, M.throw, -1.1, 0.56, 0.62, g);
  seatThrow2.rotation.y = -0.2;

  // throw over the south back
  const throwGeo = new THREE.PlaneGeometry(1.3, 0.58, 24, 8);
  const pos = throwGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const u = (x + 0.65) / 1.3, v = (y + 0.29) / 0.58;
    pos.setZ(i, Math.sin(u * Math.PI * 4.5) * 0.032 * (1 - v) + Math.sin(v * 6 + u * 3) * 0.012);
    pos.setY(i, y + Math.sin(u * Math.PI * 3) * 0.018);
  }
  throwGeo.computeVertexNormals();
  const throw1 = new THREE.Mesh(throwGeo, M.throw);
  throw1.position.set(-2.0, 0.56, 0.79);
  throw1.rotation.x = -0.12;
  throw1.castShadow = true; g.add(throw1);
  const fold = rounded(0.46, 0.045, 0.36, 0.02, M.throw, -2.3, 0.62, 0.85, g);
  fold.rotation.z = 0.05;

  {
    const legGeos = [];
    for (const [lx, lz] of [[-2.5, -2.2], [-2.5, 0.6], [-1.2, 0.8], [-1.2, 0.2]]) {
      const gg = new THREE.CylinderGeometry(0.022, 0.022, 0.1, 8);
      gg.translate(lx, 0.05, lz);
      legGeos.push(gg);
    }
    const legs = new THREE.Mesh(mergeGeometries(legGeos, false), M.leg);
    legs.castShadow = false; legs.receiveShadow = false;
    g.add(legs);
  }
  return g;
}

// ---------------------------------------------------------------- rug
export function buildRug(scene, M) {
  const g = new THREE.Group(); g.name = 'rug'; scene.add(g);
  const w = 4.2, d = 3.2, r = 0.12;
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2 + r, -d / 2);
  shape.lineTo(w / 2 - r, -d / 2); shape.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + r);
  shape.lineTo(w / 2, d / 2 - r); shape.quadraticCurveTo(w / 2, d / 2, w / 2 - r, d / 2);
  shape.lineTo(-w / 2 + r, d / 2); shape.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - r);
  shape.lineTo(-w / 2, -d / 2 + r); shape.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + r, -d / 2);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  const rug = new THREE.Mesh(geo, M.rug);
  rug.position.set(-0.6, 0.002, 0.0);
  rug.receiveShadow = true;
  g.add(rug);
  return g;
}

// ---------------------------------------------------------------- coffee table
export function buildTable(scene, M) {
  const g = new THREE.Group(); g.name = 'table'; scene.add(g);
  const cx = -0.7, cz = 0.15, w = 1.45, d = 0.75, h = 0.36;

  const shape = new THREE.Shape();
  const rr = 0.09;
  shape.moveTo(-w / 2 + rr, -d / 2);
  shape.lineTo(w / 2 - rr, -d / 2); shape.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + rr);
  shape.lineTo(w / 2, d / 2 - rr); shape.quadraticCurveTo(w / 2, d / 2, w / 2 - rr, d / 2);
  shape.lineTo(-w / 2 + rr, d / 2); shape.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - rr);
  shape.lineTo(-w / 2, -d / 2 + rr); shape.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + rr, -d / 2);
  const topGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 });
  topGeo.rotateX(-Math.PI / 2);
  const top = new THREE.Mesh(topGeo, M.tableTop);
  top.position.set(cx, h, cz); top.castShadow = true; top.receiveShadow = true; g.add(top);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.05, d - 0.05), M.glassTop);
  glass.rotation.x = -Math.PI / 2; glass.position.set(cx, h + 0.062, cz); g.add(glass);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const leg = mesh(new THREE.BoxGeometry(0.045, h - 0.05, 0.045), M.leg, cx + sx * (w / 2 - 0.11), (h - 0.05) / 2, cz + sz * (d / 2 - 0.09), g);
    leg.rotation.z = sx * 0.05;
  }
  mesh(new THREE.BoxGeometry(w - 0.24, 0.018, d - 0.24), M.tableTop, cx, 0.11, cz, g);

  // synth
  const synth = new THREE.Group(); synth.position.set(cx - 0.24, h + 0.072, cz - 0.02); synth.rotation.y = 0.06; g.add(synth);
  rounded(0.6, 0.032, 0.22, 0.01, M.black, 0, 0.016, 0, synth);
  for (let i = 0; i < 17; i++) {
    mesh(new THREE.BoxGeometry(0.024, 0.011, 0.1), M.orange, -0.27 + i * 0.031, 0.038, 0.045, synth);
  }
  for (let i = 0; i < 4; i++) {
    mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.013, 10), M.leg, 0.2 + (i % 2) * 0.05, 0.038, -0.06 + Math.floor(i / 2) * 0.045, synth);
  }
  // magazine
  const mag = mesh(new THREE.BoxGeometry(0.24, 0.008, 0.18), new THREE.MeshStandardMaterial({ color: 0xd9cfc0, roughness: 0.9 }), cx + 0.38, h + 0.068, cz + 0.1, g);
  mag.rotation.y = -0.3;
  mesh(new THREE.BoxGeometry(0.24, 0.002, 0.055), new THREE.MeshStandardMaterial({ color: 0xb03a24, roughness: 0.9 }), cx + 0.38, h + 0.073, cz + 0.155, g).rotation.y = -0.3;
  // cup
  mesh(new THREE.CylinderGeometry(0.042, 0.035, 0.085, 16, 1, true), M.bottleClear, cx + 0.56, h + 0.105, cz - 0.12, g);
  // remote
  const rem = mesh(new THREE.BoxGeometry(0.045, 0.013, 0.15), M.black, cx + 0.14, h + 0.072, cz + 0.23, g);
  rem.rotation.y = 0.4;
  return g;
}

// ---------------------------------------------------------------- pouf
export function buildPouf(scene, M) {
  const g = new THREE.Group(); g.name = 'pouf'; scene.add(g);
  const px = 0.55, pz = 0.55;
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const r = 0.32 - 0.03 * Math.cos(t * Math.PI) - 0.015 * Math.abs(t - 0.5);
    pts.push(new THREE.Vector2(t > 0.92 ? 0.02 : Math.max(0.16, r), 0.02 + t * 0.3));
  }
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), M.pouf);
  body.position.set(px, 0, pz); body.castShadow = true; body.receiveShadow = true; g.add(body);
  return g;
}

// ---------------------------------------------------------------- TV wall
export function buildTvWall(scene, M, tvTexture) {
  const g = new THREE.Group(); g.name = 'tvwall'; scene.add(g);
  const x = ROOM.x1 - 0.06;
  const cz = 0.0;

  rounded(0.42, 0.34, 2.2, 0.02, M.console, x - 0.21, 0.4, cz, g);
  for (const z of [cz - 1.0, cz + 1.0]) {
    mesh(new THREE.BoxGeometry(0.34, 0.2, 0.04), M.leg, x - 0.21, 0.1, z, g);
  }
  // decor on console
  const statue = new THREE.Group(); statue.position.set(x - 0.28, 0.57, cz - 0.75); g.add(statue);
  mesh(new THREE.CylinderGeometry(0.032, 0.045, 0.09, 16), M.brass, 0, 0.045, 0, statue);
  const s2 = mesh(new THREE.SphereGeometry(0.045, 16, 12), M.brass, 0, 0.12, 0, statue);
  s2.scale.set(0.7, 1.2, 0.7);
  mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.16, 8), M.brass, 0, 0.2, 0, statue).rotation.z = 0.4;

  rounded(0.28, 0.15, 0.2, 0.02, M.black, x - 0.23, 0.645, cz + 0.55, g);
  mesh(new THREE.CircleGeometry(0.045, 16), M.leg, x - 0.375, 0.645, cz + 0.55, g).rotation.y = -Math.PI / 2;
  mesh(new THREE.CylinderGeometry(0.028, 0.033, 0.2, 12), M.bottleAmber, x - 0.24, 0.67, cz + 0.95, g);

  // TV
  const tv = new THREE.Group(); tv.position.set(x - 0.06, 0.98, cz); tv.rotation.y = -Math.PI / 2; g.add(tv);
  // dark backing slightly larger than the frame: separates the TV from the
  // bright wall it sits on (the ref TV reads as a dark slab with a lit screen)
  const backing = new THREE.Mesh(new THREE.PlaneGeometry(2.36, 1.21), new THREE.MeshBasicMaterial({ color: 0x05060a }));
  backing.position.z = -0.012; tv.add(backing);
  rounded(2.3, 1.15, 0.05, 0.01, M.tvFrame, 0, 0, 0, tv);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.05), new THREE.MeshBasicMaterial({ map: tvTexture, toneMapped: false, color: new THREE.Color(1.45, 1.2, 1.0) }));
  screen.position.z = 0.03; tv.add(screen);
  const glow = new THREE.PointLight(0xff5a3c, 2.0, 3.5, 2.0);
  glow.position.set(x - 0.6, 1.5, cz); g.add(glow);

  // tall speaker tower left of TV
  rounded(0.18, 1.0, 0.2, 0.02, M.black, x - 0.15, 0.52, cz - 1.3, g);
  mesh(new THREE.CircleGeometry(0.055, 16), M.leg, x - 0.25, 0.82, cz - 1.3, g).rotation.y = -Math.PI / 2;
  return g;
}

// ---------------------------------------------------------------- monitor near north window
export function buildMonitor(scene, M) {
  const g = new THREE.Group(); g.name = 'monitor'; scene.add(g);
  const base = new THREE.Group(); base.position.set(0.45, 0, -2.55); base.rotation.y = -0.42; g.add(base);
  rounded(1.05, 0.32, 0.4, 0.02, M.console, 0, 0.22, 0, base);
  rounded(0.64, 0.07, 0.08, 0.02, M.black, 0, 0.41, 0.05, base);
  rounded(1.02, 0.64, 0.035, 0.01, M.tvFrame, 0, 0.85, 0.02, base);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.54), M.monitor);
  scr.position.set(0, 0.85, 0.045); base.add(scr);
  mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.15, 8), M.leg, 0, 0.47, 0.0, base);
  mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.02, 20), M.leg, 0, 0.41, 0.0, base);
  return g;
}

// ---------------------------------------------------------------- plants
export function palm(scene, M, x, z, scale = 1, potMat = null, name = 'palm') {
  const g = new THREE.Group(); g.name = name; g.position.set(x, 0, z); g.scale.setScalar(scale); scene.add(g);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.16, 0.4, 24), potMat || M.pot);
  pot.position.y = 0.2; pot.castShadow = true; pot.receiveShadow = true; g.add(pot);
  mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.02, 24), M.soil, 0, 0.4, 0, g);
  // shared leaf material: one draw for all palms (instead of one per palm)
  palmLeafMat ||= new THREE.MeshStandardMaterial({ map: palmLeaf(), transparent: true, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.75, color: 0x9fd39a });
  const leafMat = palmLeafMat;
  for (let s = 0; s < 4; s++) {
    const a = s * Math.PI / 2 + 0.4;
    const h = 0.85 + s * 0.11;
    const stem = mesh(new THREE.CylinderGeometry(0.011, 0.016, h, 6), M.stem, Math.cos(a) * 0.09, 0.4 + h / 2, Math.sin(a) * 0.09, g);
    stem.rotation.z = Math.cos(a) * 0.16; stem.rotation.x = -Math.sin(a) * 0.16;
    for (let l = 0; l < 4; l++) {
      const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.8), leafMat);
      const la = a + l * 0.35 - 0.5;
      leaf.position.set(Math.cos(a) * 0.1 + Math.cos(la) * 0.11, 0.9 + l * 0.09 + s * 0.06, Math.sin(a) * 0.1 + Math.sin(la) * 0.11);
      leaf.rotation.set(-0.4 - l * 0.1, -la + Math.PI / 2, 0.3 + l * 0.15);
      leaf.castShadow = true;
      g.add(leaf);
    }
  }
  return g;
}

export function monstera(scene, M, x, y, z, scale = 1, name = 'monstera') {
  const g = new THREE.Group(); g.name = name; g.position.set(x, y, z); g.scale.setScalar(scale); scene.add(g);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.28, 20), M.potWhite);
  pot.position.y = 0.14; pot.castShadow = true; g.add(pot);
  mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.02, 20), M.soil, 0, 0.28, 0, g);
  monsteraLeafMat ||= new THREE.MeshStandardMaterial({ map: monsteraLeaf(), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.7, color: 0xa8d8a0 });
  const leafMat = monsteraLeafMat;
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9;
    const stem = mesh(new THREE.CylinderGeometry(0.007, 0.011, 0.4, 6), M.stem, Math.cos(a) * 0.08, 0.48, Math.sin(a) * 0.08, g);
    stem.rotation.z = Math.cos(a) * 0.5; stem.rotation.x = -Math.sin(a) * 0.5;
    const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.4), leafMat);
    leaf.position.set(Math.cos(a) * 0.3, 0.6 + (i % 3) * 0.06, Math.sin(a) * 0.3);
    leaf.rotation.set(-0.8 + (i % 3) * 0.2, -a + Math.PI / 2, 0.4);
    leaf.castShadow = true;
    g.add(leaf);
  }
  return g;
}

export function planterLedge(scene, M) {
  const g = new THREE.Group(); g.name = 'ledge'; scene.add(g);
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.62), M.console);
  shelf.position.set(ROOM.x1 - 0.2, 1.16, -1.6); shelf.castShadow = true; shelf.receiveShadow = true; g.add(shelf);
  mesh(new THREE.BoxGeometry(0.05, 0.16, 0.05), M.leg, ROOM.x1 - 0.12, 1.06, -1.6, g);
  monstera(scene, M, ROOM.x1 - 0.24, 1.18, -1.6, 0.8);
  return g;
}

export function buildDecor(scene, M) {
  const g = new THREE.Group(); g.name = 'decor'; scene.add(g);
  g.traverse(o => { o.castShadow = false; o.receiveShadow = false; });
  for (let i = 0; i < 3; i++) {
    const b = mesh(new THREE.BoxGeometry(0.17 - i * 0.01, 0.024, 0.24), new THREE.MeshStandardMaterial({
      color: [0xd8d2c6, 0xb03a24, 0x2a3a52][i], roughness: 0.9
    }), ROOM.x1 - 0.34, 0.585 + i * 0.026, -1.3, g);
    b.rotation.y = 0.1 + i * 0.03;
  }
  mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.075, 12), M.potWhite, ROOM.x1 - 0.3, 0.6, 0.1, g);
  return g;
}


// ---------------------------------------------------------------- sofa dressing (pillows/throws)
// Positioned for the sculta sofa: west run seat top ~0.52, back at x -2.87,
// chaise around z 0.1..1.4 extending east.
export function buildSofaDressing(scene, M) {
  const g = new THREE.Group(); g.name = 'sofadressing'; scene.add(g);
  const p1 = rounded(0.4, 0.4, 0.14, 0.06, M.orange, -2.62, 0.72, -1.6, g);
  p1.rotation.set(-0.1, 0.3, 0.12);
  const p2 = rounded(0.38, 0.38, 0.14, 0.06, M.orangeDeep, -2.58, 0.71, -0.5, g);
  p2.rotation.set(-0.12, -0.25, -0.1);
  const p3 = rounded(0.36, 0.36, 0.13, 0.06, M.orange, -2.5, 0.7, 0.3, g);
  p3.rotation.set(0.05, 0.1, 0.06);
  const bol = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.5, 16), M.sofaLight, -2.35, 0.66, 0.0, g);
  bol.rotation.z = Math.PI / 2; bol.rotation.y = 0.08;
  const seatThrow = rounded(0.5, 0.035, 0.4, 0.02, M.throw, -1.7, 0.56, 0.35, g);
  seatThrow.rotation.y = 0.12;
  const fold = rounded(0.46, 0.045, 0.36, 0.02, M.throw, -2.3, 0.6, -1.05, g);
  fold.rotation.z = 0.05;
  return g;
}
