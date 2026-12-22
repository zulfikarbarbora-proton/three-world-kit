import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { posterMountain, posterOrange, neonSign, ledWashTexture, ledGlowTexture } from './textures.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const ROOM = { x0: -3.6, x1: 3.6, z0: -3.3, z1: 3.3, h: 3.0 };

function box(w, h, d, mat, x, y, z, parent) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m);
  return m;
}
function rounded(w, h, d, r, mat, x, y, z, parent) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m);
  return m;
}

// ---------------------------------------------------------------- shell
export function buildShell(scene, M) {
  const R = ROOM;
  const g = new THREE.Group(); g.name = 'shell'; scene.add(g);

  // floor
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(R.x1 - R.x0, R.z1 - R.z0), M.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  g.add(floor);

  // ceiling
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(R.x1 - R.x0, R.z1 - R.z0), M.ceiling);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, R.h, 0);
  ceil.receiveShadow = true;
  g.add(ceil);

  // east wall (TV) and south wall (behind camera)
  box(0.16, R.h, R.z1 - R.z0, M.wallDark, R.x1 + 0.08, R.h / 2, 0, g); // TV wall stays dark so the screen reads
  box(R.x1 - R.x0, R.h, 0.16, M.wallWarm, 0, R.h / 2, R.z1 + 0.08, g);

  // west wall: pier between two window panes
  box(0.16, R.h, 1.4, M.wall, R.x0 - 0.08, R.h / 2, -1.2, g);

  // exterior fascia below the glass
  const f1 = box(0.1, 2.2, R.z1 - R.z0, M.cityDark, R.x0 - 0.06, -1.1, 0, g); f1.castShadow = false;
  const f2 = box(R.x1 - R.x0, 2.2, 0.1, M.cityDark, 0, -1.1, R.z0 - 0.06, g); f2.castShadow = false;

  // ---- glass walls (west + north); frames merged into one mesh
  const frameGeos = [];
  const fbox = (w, h, d, x, y, z) => {
    const gg = new THREE.BoxGeometry(w, h, d);
    gg.translate(x, y, z);
    frameGeos.push(gg);
  };
  const panesZ = [[R.z0, -1.9], [-0.5, R.z1]];
  for (const [za, zb] of panesZ) {
    const len = zb - za;
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(len, R.h - 0.1), M.glass);
    glass.rotation.y = Math.PI / 2;
    glass.position.set(R.x0, R.h / 2, (za + zb) / 2);
    glass.renderOrder = 2;
    g.add(glass);
    for (const z of [za, zb]) fbox(0.11, R.h, 0.12, R.x0 + 0.02, R.h / 2, z);
    fbox(0.09, 0.14, len, R.x0 + 0.02, R.h - 0.07, (za + zb) / 2);
    fbox(0.09, 0.07, len, R.x0 + 0.02, 2.3, (za + zb) / 2);
    fbox(0.1, 0.09, len, R.x0 + 0.02, 0.045, (za + zb) / 2);
  }
  // extra mullions in the wide south pane
  fbox(0.075, R.h, 0.07, R.x0 + 0.02, R.h / 2, 1.75);
  fbox(0.075, R.h, 0.07, R.x0 + 0.02, R.h / 2, -3.0);
  fbox(0.075, R.h, 0.07, R.x0 + 0.02, R.h / 2, 0.8);

  // ---- north glass wall
  const nz = R.z0;
  const nLen = R.x1 - R.x0;
  const glassN = new THREE.Mesh(new THREE.PlaneGeometry(nLen, R.h - 0.1), M.glass);
  glassN.position.set(0, R.h / 2, nz);
  glassN.renderOrder = 2;
  g.add(glassN);
  for (const x of [R.x0, -2.4, -1.2, 0, 1.2, 2.4, R.x1]) fbox(0.095, R.h, 0.09, x, R.h / 2, nz + 0.02);
  fbox(nLen, 0.14, 0.09, 0, R.h - 0.07, nz + 0.02);
  fbox(nLen, 0.07, 0.09, 0, 2.3, nz + 0.02);
  fbox(nLen, 0.09, 0.1, 0, 0.045, nz + 0.02);
  {
    const gg = mergeGeometries(frameGeos, false);
    const mm = new THREE.Mesh(gg, M.frame);
    mm.castShadow = false; mm.receiveShadow = false;
    g.add(mm);
  }

  // structural corner columns between window banks
  box(0.2, R.h, 0.2, M.frame, R.x0 + 0.02, R.h / 2, R.z0 + 0.02, g);
  box(0.2, R.h, 0.2, M.frame, R.x1 - 0.02, R.h / 2, R.z0 + 0.02, g);

  // ---- balcony
  const balc = new THREE.Group(); g.add(balc);
  box(1.3, 0.12, 6.4, M.cityDark, R.x0 - 0.65, -0.06, 0, balc);
  box(7.0, 0.12, 1.15, M.cityDark, 0, -0.06, R.z0 - 0.58, balc);
  const balW = new THREE.Mesh(new THREE.PlaneGeometry(6.3, 0.95), M.balconyGlass);
  balW.rotation.y = Math.PI / 2; balW.position.set(R.x0 - 1.27, 0.5, 0); balc.add(balW);
  const balN = new THREE.Mesh(new THREE.PlaneGeometry(6.9, 0.95), M.balconyGlass);
  balN.position.set(0, 0.5, R.z0 - 1.13); balc.add(balN);
  const railW = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 6.3, 8), M.steel);
  railW.rotation.x = Math.PI / 2; railW.position.set(R.x0 - 1.27, 0.99, 0); balc.add(railW);
  const railN = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 6.9, 8), M.steel);
  railN.rotation.z = Math.PI / 2; railN.position.set(0, 0.99, R.z0 - 1.13); balc.add(railN);

  return g;
}

// ---------------------------------------------------------------- ceiling
export function buildCeiling(scene, M) {
  const R = ROOM;
  const g = new THREE.Group(); g.name = 'ceiling'; scene.add(g);

  box(0.45, 0.12, 6.4, M.ceiling, R.x0 + 0.225, R.h - 0.06, 0, g);
  box(6.9, 0.12, 0.45, M.ceiling, 0, R.h - 0.058, R.z0 + 0.225, g); // 2mm up: soffit bottoms no longer coplanar at the corner
  box(0.45, 0.12, 6.4, M.ceiling, R.x1 - 0.225, R.h - 0.06, 0, g);

  const led = (w, h, d, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M.ledPink);
    m.position.set(x, y, z); g.add(m); return m;
  };
  // additive glow ribbons around the LED strips: a thick halo without raising
  // global bloom (which would blow the whole room's highlights)
  const glowTex = ledGlowTexture();
  const glowMat = new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const glowStrip = (w, h, d, x, y, z, ry = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glowMat);
    m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m;
  };
  led(0.07, 0.045, 6.3, R.x0 + 0.11, R.h - 0.13, 0);
  led(6.8, 0.045, 0.07, 0, R.h - 0.13, R.z0 + 0.11);
  led(0.07, 0.045, 6.2, R.x1 - 0.11, R.h - 0.13, 0);
  glowStrip(0.9, 6.3, 0, R.x0 + 0.5, R.h - 0.15, 0, Math.PI / 2);
  glowStrip(6.8, 0.9, 0, 0, R.h - 0.15, R.z0 + 0.5, 0);
  glowStrip(0.9, 6.2, 0, R.x1 - 0.5, R.h - 0.15, 0, Math.PI / 2);

  const warm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 1.4), M.ledWarm);
  warm.position.set(R.x0 + 0.115, R.h - 0.155, -1.0); g.add(warm); // offset from the pink LED: no coplanar side faces

  // soft magenta wash from the LED coves onto the ceiling
  const washTex = ledWashTexture();
  const washMat = new THREE.MeshBasicMaterial({ map: washTex, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const washW = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 6.3), washMat);
  washW.rotation.x = Math.PI / 2; washW.rotation.z = Math.PI / 2; washW.position.set(R.x0 + 0.55, R.h - 0.03, 0); g.add(washW);
  const washN = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 0.9), washMat);
  washN.rotation.x = Math.PI / 2; washN.position.set(0, R.h - 0.03, R.z0 + 0.55); g.add(washN);
  const washE = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 6.2), washMat);
  washE.rotation.x = Math.PI / 2; washE.rotation.z = -Math.PI / 2; washE.position.set(R.x1 - 0.55, R.h - 0.03, 0); g.add(washE);
  // the TV wall keeps only a faint wash: a bright wall behind the screen kills the TV read
  washE.material = washMat.clone(); washE.material.opacity = 0.12;
  return g;
}

// ---------------------------------------------------------------- stairs (SE corner, rising toward the camera)
export function buildStairs(scene, M) {
  const g = new THREE.Group(); g.name = 'stairs'; scene.add(g);
  const x0 = 2.98, x1 = 3.56, w = x1 - x0;
  const steps = 9, rise = 0.19, run = 0.2;
  for (let i = 0; i < steps; i++) {
    const h = rise * (i + 1);
    const z = 1.3 + run * i + run / 2;
    box(w, h, run, M.wall, (x0 + x1) / 2, h / 2, z, g); // exact run: adjacent step side faces do not overlap
    box(w + 0.02, 0.04, run + 0.03, M.stairWood, (x0 + x1) / 2, h + 0.02, z, g);
  }
  // steel handrail with posts
  const L = Math.hypot(run * steps, rise * steps);
  const ang = Math.atan2(rise * steps, run * steps);
  const midZ = 1.3 + run * steps / 2;
  const midY = rise * steps / 2 + 0.55;
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, L, 8), M.steel);
  rail.rotation.x = Math.PI / 2 - ang;
  rail.position.set(x0, midY + 0.48, midZ);
  g.add(rail);
  for (let i = 0; i < 5; i++) {
    const z = 0.6 + i * 0.48;
    const h = rise * (i * 2 + 1);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.9, 6), M.steel);
    p.position.set(x0, h + 0.45, z);
    g.add(p);
  }
  // warm step light
  const sl = new THREE.PointLight(0xffb070, 1.4, 3.5, 2.0);
  sl.position.set(3.0, 1.2, 1.2); g.add(sl);
  return g;
}

// ---------------------------------------------------------------- art + floor lamp
export function buildWallArt(scene, M, lights) {
  const R = ROOM;
  const g = new THREE.Group(); g.name = 'art'; scene.add(g);
  const px = R.x0 + 0.02;

  box(0.05, 1.0, 0.74, M.frame, px + 0.01, 1.95, -1.5, g);
  const m1 = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.9), M.posterMountain);
  m1.rotation.y = Math.PI / 2; m1.position.set(px + 0.04, 1.95, -1.5); g.add(m1);

  box(0.05, 0.86, 0.6, M.frame, px + 0.01, 1.3, -0.75, g);
  const m2 = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.76), M.posterOrange);
  m2.rotation.y = Math.PI / 2; m2.position.set(px + 0.04, 1.3, -0.75); g.add(m2);

  // extra art on the west pier
  box(0.04, 0.5, 0.4, M.frame, px + 0.01, 0.78, -0.6, g);
  const m3 = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.42), M.posters[1]);
  m3.rotation.y = Math.PI / 2; m3.position.set(px + 0.045, 0.78, -0.6); g.add(m3); // 10mm in front of the frame face

  // small frames on the east wall, left of the TV
  const small = [[-2.95, 2.15, 0.17, 0.24, 0], [-2.8, 1.89, 0.17, 0.24, 1], [-2.65, 1.63, 0.17, 0.24, 2], [-2.5, 1.37, 0.2, 0.28, 3], [-2.35, 2.1, 0.2, 0.28, 1], [-2.2, 1.84, 0.2, 0.28, 2]];
  // stagger each frame by <1mm so overlapping frame boxes never share a plane
  small.forEach(([z, y, w, h, idx], i) => {
    const off = i * 0.0008;
    box(0.03, h + 0.04, w + 0.04, M.frame, R.x1 - 0.02 - off, y, z, g);
    const art = new THREE.Mesh(new THREE.PlaneGeometry(w, h), M.posters[idx]);
    art.rotation.y = -Math.PI / 2; art.position.set(R.x1 - 0.045 - off, y, z); g.add(art);
  });

  // floor lamp in front of the pier
  const lampX = -3.35, lampZ = 0.6;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.02, 24), M.leg);
  base.position.set(lampX, 0.01, lampZ); g.add(base);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 1.45, 8), M.leg);
  pole.position.set(lampX, 0.73, lampZ); g.add(pole);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.22, 24, 1, true), new THREE.MeshStandardMaterial({
    color: 0xffd9b0, roughness: 0.9, side: THREE.DoubleSide, emissive: 0xff9a4d, emissiveIntensity: 0.35
  }));
  shade.position.set(lampX, 1.5, lampZ); g.add(shade);
  const bulb = new THREE.PointLight(0xffa95e, 0.3, 3.5, 1.9);
  bulb.position.set(lampX, 1.46, lampZ); g.add(bulb);
  if (lights) lights.push(bulb);
  const spot = new THREE.SpotLight(0xffb070, 2.4, 5.5, 1.25, 0.8, 1.35);
  spot.position.set(lampX + 0.04, 1.48, lampZ);
  spot.target.position.set(R.x0, 1.45, -0.6);
  spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0015;
  g.add(spot); g.add(spot.target);
  if (lights) lights.push(spot);
  return g;
}

// ---------------------------------------------------------------- bar console + bottles (behind the sofa)
export function buildBar(scene, M) {
  const R = ROOM;
  const g = new THREE.Group(); g.name = 'bar'; scene.add(g);
  const x = R.x0 + 0.26;
  rounded(0.34, 0.5, 1.5, 0.03, M.console, x, 0.25, -2.2, g);
  box(0.36, 0.03, 1.55, M.tableTop, x, 0.515, -2.2, g);
  box(0.28, 0.02, 1.15, M.leg, x, 0.13, -2.3, g);

  const bottleMat = [M.bottleGreen, M.bottleAmber, M.bottleClear, M.bottleGreen, M.bottleAmber];
  for (let i = 0; i < 6; i++) {
    const z = -2.8 + i * 0.2;
    const h = 0.24 + (i % 3) * 0.05;
    const b = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, h, 16), bottleMat[i % bottleMat.length]);
    body.position.y = h / 2; b.add(body);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.017, 0.09, 10), bottleMat[i % bottleMat.length]);
    neck.position.y = h + 0.045; b.add(neck);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.02, 10), M.brass);
    cap.position.y = h + 0.1; b.add(cap);
    b.position.set(x + 0.01, 0.53, z); g.add(b);
  }
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.012, 24), M.brass);
  tray.position.set(x, 0.53, -1.9); g.add(tray);
  for (let i = 0; i < 2; i++) {
    const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.08, 12, 1, true), M.bottleClear);
    gl.position.set(x + (i ? 0.06 : -0.05), 0.58, -1.9 + (i ? 0.04 : -0.03)); g.add(gl);
  }
  return g;
}
