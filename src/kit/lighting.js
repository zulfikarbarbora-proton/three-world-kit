import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';

// The full light rig used by the penthouse demo. Values are tuned for the
// reference match (see docs/PLAYBOOK.md). Returns named lights for tweaking.
export function createLighting(scene, { low = false } = {}) {
  RectAreaLightUniformsLib.init();
  const L = {};

  L.amb = new THREE.AmbientLight(0x2f6a8a, 0.35);
  scene.add(L.amb);
  L.hemi = new THREE.HemisphereLight(0x4a8aa8, 0x0a060c, 0.35);
  scene.add(L.hemi);

  L.dir = new THREE.DirectionalLight(0xa8ccff, 0.35);
  L.dir.position.set(-12, 16, -20);
  L.dir.castShadow = false;
  L.dir.shadow.mapSize.set(1024, 1024);
  L.dir.shadow.camera.left = -8; L.dir.shadow.camera.right = 8;
  L.dir.shadow.camera.top = 8; L.dir.shadow.camera.bottom = -8;
  L.dir.shadow.camera.near = 1; L.dir.shadow.camera.far = 50;
  L.dir.shadow.bias = -0.0008;
  L.dir.shadow.radius = 3;
  scene.add(L.dir);

  // a soft window spot with shadows for contact/depth
  L.windowSpot = new THREE.SpotLight(0x9fd8ff, 5, 9, 0.9, 0.7, 1.4);
  L.windowSpot.position.set(1.6, 2.4, -3.1);
  L.windowSpot.target.position.set(-0.4, 0.4, 0.4);
  L.windowSpot.castShadow = !low;
  L.windowSpot.shadow.mapSize.set(1024, 1024);
  L.windowSpot.shadow.bias = -0.001;
  scene.add(L.windowSpot); scene.add(L.windowSpot.target);

  // cool window fills (area lights in the openings)
  L.rectW = new THREE.RectAreaLight(0x5fb8ff, 3.0, 4.2, 2.4);
  L.rectW.position.set(-3.55, 1.6, -1.0);
  L.rectW.lookAt(0, 1.0, -1.0);
  scene.add(L.rectW);
  L.rectN = new THREE.RectAreaLight(0x8fd0ff, 3.5, 6.6, 2.4);
  L.rectN.position.set(0, 1.6, -3.2);
  L.rectN.lookAt(0, 1.0, 1.2);
  scene.add(L.rectN);

  // magenta LED cove accents
  L.magenta = new THREE.PointLight(0xff2f9e, 0.35, 7, 1.8);
  L.magenta.position.set(-3.5, 2.7, -0.8);
  scene.add(L.magenta);
  L.magenta2 = new THREE.PointLight(0xff2f9e, 0.15, 7, 1.8);
  L.magenta2.position.set(0.4, 2.7, -3.0);
  scene.add(L.magenta2);
  L.ledWash = new THREE.RectAreaLight(0xff2f9e, 0.22, 6.4, 0.35);
  L.ledWash.position.set(-3.5, 2.86, 0);
  L.ledWash.lookAt(0, 2.0, 0);
  scene.add(L.ledWash);

  // warm sofa key with soft shadows
  L.sofaKey = new THREE.SpotLight(0xffb080, 4.6, 5.5, 1.2, 0.85, 1.5);
  L.sofaKey.position.set(-3.3, 1.7, 0.1);
  L.sofaKey.target.position.set(-1.2, 0.5, 0.4);
  L.sofaKey.castShadow = !low;
  L.sofaKey.shadow.mapSize.set(1024, 1024);
  L.sofaKey.shadow.bias = -0.001;
  scene.add(L.sofaKey); scene.add(L.sofaKey.target);

  // warm lamp / interior fills
  L.warm = new THREE.PointLight(0xffa860, 2.0, 4.5, 1.8);
  L.warm.position.set(-3.3, 1.5, -0.5);
  scene.add(L.warm);

  // city bounce + local pools
  L.fill = new THREE.PointLight(0x66aaff, 2.0, 12, 2.0);
  L.fill.position.set(0, 1.1, -1.2);
  scene.add(L.fill);
  L.fillCool = new THREE.PointLight(0x9fc4ff, 0.3, 8, 1.9); L.fillCool.position.set(0.2, 1.5, 1.1); scene.add(L.fillCool);
  L.fillWarm = new THREE.PointLight(0xffb877, 0.5, 6, 1.9); L.fillWarm.position.set(-2.8, 1.0, 1.3); scene.add(L.fillWarm);
  L.fillWarm2 = new THREE.PointLight(0xffb070, 0.5, 5, 1.9); L.fillWarm2.position.set(2.7, 1.0, -0.2); scene.add(L.fillWarm2);
  L.sofaWarm = new THREE.PointLight(0xffb070, 0.8, 4.0, 2.0); L.sofaWarm.position.set(-2.2, 0.8, 0.3); scene.add(L.sofaWarm);
  L.warmWindow = new THREE.RectAreaLight(0xffa070, 1.2, 2.5, 1.6);
  L.warmWindow.position.set(-3.2, 1.1, 0.0);
  L.warmWindow.lookAt(-1.4, 0.6, 0.4);
  scene.add(L.warmWindow);
  L.tableCool = new THREE.PointLight(0x9fc4ff, 0.9, 3.5, 2.0); L.tableCool.position.set(-0.5, 0.8, 0.2); scene.add(L.tableCool);
  L.windowCool = new THREE.PointLight(0x8fd8ff, 0.6, 6.0, 2.0); L.windowCool.position.set(0.4, 1.6, -1.6); scene.add(L.windowCool);
  L.tvFloorWarm = new THREE.PointLight(0xffb070, 0.6, 4.0, 2.0); L.tvFloorWarm.position.set(3.0, 0.6, 1.2); scene.add(L.tvFloorWarm);
  L.chaiseWarm2 = new THREE.PointLight(0xffa060, 0.5, 3.5, 2.0); L.chaiseWarm2.position.set(-1.8, 0.8, 0.6); scene.add(L.chaiseWarm2);
  L.tvWarm = new THREE.PointLight(0xff7a3a, 0.3, 3.5, 2.0); L.tvWarm.position.set(3.2, 1.0, -0.5); scene.add(L.tvWarm);
  L.ceilingPink = new THREE.PointLight(0xff2f9e, 0.22, 4.0, 2.0); L.ceilingPink.position.set(-2.8, 2.65, -0.8); scene.add(L.ceilingPink);
  L.stairWarm = new THREE.PointLight(0xffb070, 0.4, 3.0, 2.0); L.stairWarm.position.set(3.0, 0.8, 1.2); scene.add(L.stairWarm);
  L.chaiseCool = new THREE.PointLight(0x9fc4ff, 0.35, 3.5, 2.0); L.chaiseCool.position.set(-1.5, 0.7, 0.8); scene.add(L.chaiseCool);
  L.chaiseWarm3 = new THREE.PointLight(0xffa060, 0.3, 3.0, 2.0); L.chaiseWarm3.position.set(-2.4, 0.6, 0.9); scene.add(L.chaiseWarm3);
  L.tableWarm = new THREE.PointLight(0xffb070, 0.3, 3.0, 2.0); L.tableWarm.position.set(0.1, 0.5, 0.7); scene.add(L.tableWarm);
  L.chaiseWarm = new THREE.PointLight(0xffb070, 0.7, 4.0, 2.0); L.chaiseWarm.position.set(-1.0, 0.8, 1.0); scene.add(L.chaiseWarm);

  // warm spill from the TV
  L.tvSpill = new THREE.RectAreaLight(0xff7a3a, 0.15, 2.0, 1.0);
  L.tvSpill.position.set(3.25, 1.45, -2.1);
  L.tvSpill.lookAt(0, 1.1, -2.1);
  scene.add(L.tvSpill);

  L.floorFill = new THREE.PointLight(0x6f9fe8, 1.0, 7, 2.0);
  L.floorFill.position.set(0.2, 0.9, 1.4);
  scene.add(L.floorFill);
  L.consoleLight = new THREE.PointLight(0xffb070, 0.9, 4.2, 2.0); L.consoleLight.position.set(2.5, 0.8, 0.8); scene.add(L.consoleLight);
  L.stairLight = new THREE.PointLight(0x9fc4ff, 1.0, 4.2, 2.0); L.stairLight.position.set(2.9, 1.2, 1.5);
  L.floorWarm = new THREE.PointLight(0xffb070, 0.3, 4.0, 2.0); L.floorWarm.position.set(2.9, 0.5, 1.5);
  scene.add(L.floorWarm); scene.add(L.stairLight);

  return L;
}
