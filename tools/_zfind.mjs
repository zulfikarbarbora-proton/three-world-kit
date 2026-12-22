// _zfind.mjs — in-page coplanar-surface finder shared by audit.mjs and zfight.mjs.
// The exported function is evaluated inside the page (it must not close over any
// module scope); it returns coplanar triangle-pair candidates from the live scene.
//
// Plane bucketing preserves the normal sign: opposite-facing coplanar surfaces
// cannot z-fight (only one is front-facing at a time), so they are not paired.
export function findCoplanar({ maxTrisPerMesh = 800, maxPairs = 60, sampleStep = 1 } = {}) {
  const { scene, camera, THREE } = window.__app;
  scene.updateMatrixWorld(true);

  const buckets = new Map();
  const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3();
  const nrm = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  let sampleTris = 0;

  scene.traverse(o => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    const mat = o.material;
    if (mat && mat.depthWrite === false && mat.transparent) return;
    const pos = o.geometry.attributes.position;
    const idx = o.geometry.index;
    const triCount = idx ? idx.count / 3 : pos.count / 3;
    if (!triCount) return;
    const step = Math.max(sampleStep, Math.floor(triCount / maxTrisPerMesh));
    for (let t = 0; t < triCount; t += step) {
      const i0 = idx ? idx.getX(t * 3) : t * 3;
      const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      vA.fromBufferAttribute(pos, i0).applyMatrix4(o.matrixWorld);
      vB.fromBufferAttribute(pos, i1).applyMatrix4(o.matrixWorld);
      vC.fromBufferAttribute(pos, i2).applyMatrix4(o.matrixWorld);
      e1.subVectors(vB, vA); e2.subVectors(vC, vA);
      nrm.copy(e1).cross(e2);
      const len = nrm.length();
      if (len < 1e-9) continue;
      nrm.multiplyScalar(1 / len);
      const d = -nrm.dot(vA);
      sampleTris++;
      const key = `${nrm.x.toFixed(3)},${nrm.y.toFixed(3)},${nrm.z.toFixed(3)}|${d.toFixed(3)}`;
      let b = buckets.get(key);
      if (!b) {
        const u = new THREE.Vector3(Math.abs(nrm.y) < 0.9 ? 0 : 1, Math.abs(nrm.y) < 0.9 ? 1 : 0, 0).cross(nrm).normalize();
        const v = new THREE.Vector3().crossVectors(nrm, u);
        b = { n: nrm.clone(), d, u, v, tris: [] };
        buckets.set(key, b);
      }
      b.tris.push({
        mesh: o, mat, len,
        p: [[vA.dot(b.u), vA.dot(b.v)], [vB.dot(b.u), vB.dot(b.v)], [vC.dot(b.u), vC.dot(b.v)]]
      });
    }
  });

  // Sutherland-Hodgman convex clip in 2D, returns overlap area
  function clipArea(subject, clip) {
    const area2 = (poly) => {
      let s = 0;
      for (let i = 0; i < poly.length; i++) { const [x1, y1] = poly[i], [x2, y2] = poly[(i + 1) % poly.length]; s += x1 * y2 - x2 * y1; }
      return Math.abs(s) / 2;
    };
    const inside = (p, a, b) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) >= 0;
    const inter = (p, q, a, b) => {
      const den = (p[0] - q[0]) * (a[1] - b[1]) - (p[1] - q[1]) * (a[0] - b[0]);
      if (Math.abs(den) < 1e-12) return [q[0], q[1]];
      const t = ((p[0] - a[0]) * (a[1] - b[1]) - (p[1] - a[1]) * (a[0] - b[0])) / den;
      return [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])];
    };
    let outPoly = subject;
    for (let i = 0; i < clip.length; i++) {
      const a = clip[i], b = clip[(i + 1) % clip.length];
      const input = outPoly; outPoly = [];
      if (!input.length) break;
      for (let j = 0; j < input.length; j++) {
        const cur = input[j], prev = input[(j + input.length - 1) % input.length];
        const ci = inside(cur, a, b), pi = inside(prev, a, b);
        if (ci) { if (!pi) outPoly.push(inter(prev, cur, a, b)); outPoly.push(cur); }
        else if (pi) outPoly.push(inter(prev, cur, a, b));
      }
    }
    return outPoly.length >= 3 ? area2(outPoly) : 0;
  }

  const found = new Map();
  let tests = 0;
  for (const b of buckets.values()) {
    if (b.tris.length < 2) continue;
    const cell = 0.6;
    const grid = new Map();
    for (let i = 0; i < b.tris.length; i++) {
      const t = b.tris[i];
      let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
      for (const [uu, vv] of t.p) { if (uu < minU) minU = uu; if (uu > maxU) maxU = uu; if (vv < minV) minV = vv; if (vv > maxV) maxV = vv; }
      t.box = [minU, maxU, minV, maxV];
      for (let gx = Math.floor(minU / cell); gx <= Math.floor(maxU / cell); gx++)
        for (let gy = Math.floor(minV / cell); gy <= Math.floor(maxV / cell); gy++) {
          const k = gx + ',' + gy;
          let arr = grid.get(k); if (!arr) grid.set(k, arr = []);
          arr.push(i);
        }
    }
    for (const arr of grid.values()) {
      if (arr.length > 1500) continue;
      for (let i = 0; i < arr.length; i++) {
        for (let j = i + 1; j < arr.length; j++) {
          const A = b.tris[arr[i]], B = b.tris[arr[j]];
          if (A.mesh === B.mesh) continue;
          tests++;
          const ba = A.box, bb = B.box;
          if (ba[1] < bb[0] || bb[1] < ba[0] || ba[3] < bb[2] || bb[3] < ba[2]) continue;
          const ov = clipArea(A.p, B.p);
          if (ov < 0.003) continue;
          const key2 = A.mesh.uuid < B.mesh.uuid ? A.mesh.uuid + '|' + B.mesh.uuid : B.mesh.uuid + '|' + A.mesh.uuid;
          const prev = found.get(key2);
          if (!prev || ov > prev.area) {
            const p0 = b.n.clone().multiplyScalar(-b.d);
            const at = p0.clone().addScaledVector(b.u, A.p[0][0]).addScaledVector(b.v, A.p[0][1]);
            found.set(key2, {
              area: ov, meshA: A.mesh, meshB: B.mesh, matA: A.mat, matB: B.mat,
              planeN: b.n.toArray().map(v => +v.toFixed(2)), planeNVec: b.n.clone(), planeD: +b.d.toFixed(3),
              at: at.toArray().map(v => +v.toFixed(3)), pt: A.p[0], u: b.u, v: b.v, n: b.n, d: b.d
            });
          }
        }
      }
    }
  }

  // visibility: is the overlap point actually the first thing the camera sees there?
  const raycaster = new THREE.Raycaster();
  const pairs = [...found.values()].sort((x, y) => y.area - x.area).slice(0, maxPairs);
  for (const p of pairs) {
    const target = new THREE.Vector3(...p.at);
    const dir = target.clone().sub(camera.position);
    const dist = dir.length();
    raycaster.set(camera.position, dir.normalize());
    raycaster.near = 0; raycaster.far = dist + 0.05;
    // occlusion by anything else in the scene, and the hit must be on the SAME
    // plane (an edge hit on a perpendicular face does not count)
    const allHits = raycaster.intersectObject(scene, true);
    const first = allHits[0];
    let vis = false;
    if (first && (first.object === p.meshA || first.object === p.meshB)) {
      const wn = first.face.normal.clone().transformDirection(first.object.matrixWorld);
      vis = (wn.dot(p.planeNVec) > 0.9) && (wn.dot(dir) < 0) && first.point.distanceTo(target) < 0.08;
    }
    p.visible = vis;
    p.screen = target.clone().project(camera).toArray().map(v => +v.toFixed(3));
    delete p.u; delete p.v; delete p.n; delete p.pt; delete p.planeNVec;
  }
  return { sampleTris, pairTests: tests, pairs };
}
