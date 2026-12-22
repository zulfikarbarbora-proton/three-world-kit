import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// batchGroup — merge a group's static meshes into one mesh per material+shadow
// flags. This is the second biggest draw-call win after merging the city:
// furniture/room props are dozens of small meshes sharing a handful of materials.
//
// What it preserves
// - the group itself (so `?hide=<group>` and debug names still work)
// - the material (so `?hideMat=<material>` still works)
// - castShadow/receiveShadow (batch key includes them)
// - UVs and vertex positions, with world transforms baked into the geometry
//
// What it skips
// - meshes with children, skinned/morph geometry
// - transparent materials and renderOrder>0 (they rely on sort order)
// - single-geometry buckets (nothing to gain, keeps object identity)
//
//   const { removed, merged } = batchGroup(scene.getObjectByName('sofa'));
export function batchGroup(group, { skip = null } = {}) {
  if (!group) return { removed: 0, merged: 0 };
  group.updateWorldMatrix(true, true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const buckets = new Map();
  const victims = [];

  group.traverse(o => {
    if (!o.isMesh || o.children.length || !o.visible) return;
    if (o.isSkinnedMesh || o.geometry?.morphAttributes?.position) return;
    if (Array.isArray(o.material)) return;
    const mat = o.material;
    if (!mat || o.renderOrder > 0) return;
    // depth-write cutouts (alphaTest foliage) merge fine; blending-only surfaces
    // (glass, additive glow) rely on sort order, so leave them alone
    if (mat.transparent && mat.depthWrite === false) return;
    if (skip && skip(o)) return;
    if (mat.isShaderMaterial && mat.uniforms?.tDiffuse) return; // post material
    const key = `${mat.uuid}|${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}`;
    let b = buckets.get(key);
    if (!b) buckets.set(key, b = { mat, cast: o.castShadow, receive: o.receiveShadow, geos: [] });
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    // normalise attributes so every geometry can merge
    const keep = {};
    for (const name of ['position', 'normal', 'uv']) {
      if (g.attributes[name]) keep[name] = g.attributes[name];
    }
    if (!keep.normal) g.computeVertexNormals(), keep.normal = g.attributes.normal;
    if (!keep.uv) {
      const n = g.attributes.position.count;
      keep.uv = new THREE.BufferAttribute(new Float32Array(n * 2), 2);
    }
    const out = new THREE.BufferGeometry();
    for (const [name, attr] of Object.entries(keep)) out.setAttribute(name, attr);
    out.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    b.geos.push(out);
    o.userData.__batchKey = key;
    victims.push(o);
  });

  let removed = 0, merged = 0;
  const mergedKeys = new Set();
  for (const [key, b] of buckets) {
    if (b.geos.length < 2) { b.geos.forEach(g => g.dispose()); continue; }
    const geo = mergeGeometries(b.geos, false);
    if (!geo) { b.geos.forEach(g => g.dispose()); continue; }
    b.geos.forEach(g => g.dispose());
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, b.mat);
    mesh.castShadow = b.cast;
    mesh.receiveShadow = b.receive;
    mesh.name = 'batched';
    group.add(mesh);
    mergedKeys.add(key);
    merged++;
  }
  for (const o of victims) {
    if (mergedKeys.has(o.userData.__batchKey) && o.parent) { o.parent.remove(o); removed++; }
    delete o.userData.__batchKey;
  }
  return { removed, merged };
}

export function batchGroups(scene, names, opts) {
  let removed = 0, merged = 0;
  for (const n of names) {
    const g = scene.getObjectByName(n);
    if (!g) continue;
    const r = batchGroup(g, opts);
    removed += r.removed; merged += r.merged;
  }
  return { removed, merged };
}
