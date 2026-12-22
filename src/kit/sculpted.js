import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// loadSculptedAsset — drop a sculta-exported GLB into the scene and re-skin it with
// the kit's PBR materials (sculta bakes plain PBR factors; our lighting pipeline is
// tuned around the kit materials, so we keep those and take only the geometry).
//
//   const sofa = await loadSculptedAsset('/sofa.glb', scene, M, {
//     position: [-1.05, 0, -0.85], rotY: Math.PI / 2,
//     materials: (name) => name.startsWith('bcush') ? M.sofaLight : M.sofa
//   });
//
// Returns the root group, or null if the asset fails to load (caller keeps the
// procedural fallback).
export function loadSculptedAsset(url, scene, M, { position = [0, 0, 0], rotY = 0, scale = 1, materials = null, shadows = true } = {}) {
  return new Promise((resolve) => {
    const loader = new GLTFLoader();
    loader.load(url, (gltf) => {
      const root = gltf.scene;
      if (rotY === 'cyclic') {
        // sculta Z-up (x,y,z) -> three (y,z,x): a 120 deg rotation about (1,1,1)
        root.quaternion.setFromRotationMatrix(new THREE.Matrix4().set(
          0, 1, 0, 0,
          0, 0, 1, 0,
          1, 0, 0, 0,
          0, 0, 0, 1
        ));
      } else {
        root.rotation.y = rotY;
      }
      root.scale.setScalar(scale);
      root.position.set(position[0], position[1], position[2]);
      root.traverse(o => {
        if (!o.isMesh) return;
        if (materials) {
          const m = materials(o.name);
          if (m) o.material = m;
        }
        if (shadows) { o.castShadow = true; o.receiveShadow = true; }
      });
      scene.add(root);
      resolve(root);
    }, undefined, () => resolve(null));
  });
}

// Material router for the sculta L-sofa (part names come from the .sculpta script).
export function sofaMaterialRouter(M) {
  return (name) => {
    const n = (name || '').toLowerCase();
    if (n.includes('leg')) return M.leg;
    if (n.startsWith('bcush') || n.startsWith('cbcush')) return M.sofaLight;
    if (n.includes('base') || n.includes('back')) return M.sofaDark;
    return M.sofa;
  };
}
