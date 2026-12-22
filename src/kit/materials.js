import * as THREE from 'three';
import { woodTexture, rugTexture, fabricBump, cityFacade, posterMountain, posterOrange, posterAbstract, monitorScreen, fabricNormal, woodRoughness } from './textures.js';

export function createMaterials() {
  const wood = woodTexture();
  const rug = rugTexture();
  const fabric = fabricBump();
  const fabricN = fabricNormal();
  const woodRough = woodRoughness();

  const M = {};

  M.floor = new THREE.MeshPhysicalMaterial({
    map: wood, color: 0xd0b098, roughness: 0.5, roughnessMap: woodRough, metalness: 0.12, envMapIntensity: 2.0, clearcoat: 0.7, clearcoatRoughness: 0.25
  });

  M.ceiling = new THREE.MeshStandardMaterial({ color: 0x423d4d, roughness: 0.95, metalness: 0.0, envMapIntensity: 0.18 });
  M.wall = new THREE.MeshStandardMaterial({ color: 0x8a8292, roughness: 0.92, metalness: 0.0, envMapIntensity: 0.3 });
  M.wallDark = new THREE.MeshStandardMaterial({ color: 0x5c5763, roughness: 0.94, metalness: 0.0, envMapIntensity: 0.22 });
  M.wallWarm = new THREE.MeshStandardMaterial({ color: 0x8a7e78, roughness: 0.94 });
  M.frame = new THREE.MeshStandardMaterial({ color: 0x2b3038, roughness: 0.45, metalness: 0.4, envMapIntensity: 0.9 });
  M.glass = new THREE.MeshPhysicalMaterial({
    color: 0x9fd8ff, roughness: 0.04, metalness: 0.0, transparent: true, opacity: 0.05,
    envMapIntensity: 0.9, side: THREE.DoubleSide, depthWrite: false,
    clearcoat: 0.3, clearcoatRoughness: 0.2
  });
  M.balconyGlass = new THREE.MeshPhysicalMaterial({
    color: 0x8fc8e8, roughness: 0.08, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.4
  });
  M.rug = new THREE.MeshStandardMaterial({ map: rug, color: 0xa4aab6, roughness: 0.98, metalness: 0, normalMap: fabricN, normalScale: new THREE.Vector2(0.18, 0.18), bumpMap: rug, bumpScale: 0.015 });

  M.sofa = new THREE.MeshPhysicalMaterial({ color: 0x47526a, roughness: 0.98, metalness: 0.0, bumpMap: fabric, bumpScale: 0.035, normalMap: fabricN, normalScale: new THREE.Vector2(0.55, 0.55), envMapIntensity: 0.3, sheen: 0.16, sheenColor: new THREE.Color(0x9fb0d0), sheenRoughness: 0.9 });
  M.sofaDark = new THREE.MeshStandardMaterial({ color: 0x505a74, roughness: 0.95, bumpMap: fabric, bumpScale: 0.012 });
  M.sofaLight = new THREE.MeshPhysicalMaterial({ color: 0x6e7890, roughness: 0.99, bumpMap: fabric, bumpScale: 0.045, normalMap: fabricN, normalScale: new THREE.Vector2(0.5, 0.5), envMapIntensity: 0.25, sheen: 0.1, sheenColor: new THREE.Color(0xa8b8d8), sheenRoughness: 0.9 });
  M.throw = new THREE.MeshStandardMaterial({ color: 0x8a95ab, roughness: 1.0, bumpMap: fabric, bumpScale: 0.02, side: THREE.DoubleSide });
  M.orange = new THREE.MeshStandardMaterial({ color: 0xcf4a22, roughness: 0.82, bumpMap: fabric, bumpScale: 0.01 });
  M.orangeDeep = new THREE.MeshStandardMaterial({ color: 0xa8321a, roughness: 0.8 });
  M.pouf = new THREE.MeshStandardMaterial({ color: 0xb5372a, roughness: 0.62, metalness: 0.05, envMapIntensity: 0.5 });

  M.tableTop = new THREE.MeshPhysicalMaterial({ color: 0x101318, roughness: 0.28, metalness: 0.6, envMapIntensity: 1.2, clearcoat: 0.7, clearcoatRoughness: 0.2 });
  M.leg = new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.35, metalness: 0.7 });
  M.glassTop = new THREE.MeshPhysicalMaterial({ color: 0x223a4a, roughness: 0.16, metalness: 0.1, transparent: true, opacity: 0.2, envMapIntensity: 1.4, side: THREE.DoubleSide, depthWrite: false });

  M.console = new THREE.MeshStandardMaterial({ color: 0x2c1d16, roughness: 0.45, metalness: 0.15, envMapIntensity: 0.6 });
  M.stairWood = new THREE.MeshStandardMaterial({ color: 0x7a5236, roughness: 0.55, metalness: 0.05, envMapIntensity: 0.6 });
  M.tvFrame = new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.3, metalness: 0.6 });
  M.black = new THREE.MeshStandardMaterial({ color: 0x0b0b0e, roughness: 0.5, metalness: 0.2 });
  M.brass = new THREE.MeshStandardMaterial({ color: 0xb08a4f, roughness: 0.28, metalness: 0.95, envMapIntensity: 1.2 });
  M.steel = new THREE.MeshStandardMaterial({ color: 0x9aa0aa, roughness: 0.3, metalness: 0.9, envMapIntensity: 1.0 });

  M.pot = new THREE.MeshStandardMaterial({ color: 0x3a2f28, roughness: 0.85 });
  M.potWhite = new THREE.MeshStandardMaterial({ color: 0xd8d2c6, roughness: 0.8 });
  M.soil = new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 1 });
  M.leaf = new THREE.MeshStandardMaterial({ color: 0x2c6b38, roughness: 0.8, side: THREE.DoubleSide });
  M.stem = new THREE.MeshStandardMaterial({ color: 0x24402a, roughness: 0.9 });

  M.bottleGreen = new THREE.MeshPhysicalMaterial({ color: 0x1c5a30, roughness: 0.12, transparent: true, opacity: 0.6, envMapIntensity: 1.5 });
  M.bottleAmber = new THREE.MeshPhysicalMaterial({ color: 0x7a3a10, roughness: 0.12, transparent: true, opacity: 0.6, envMapIntensity: 1.5 });
  M.bottleClear = new THREE.MeshPhysicalMaterial({ color: 0xcfd8dd, roughness: 0.08, transparent: true, opacity: 0.35, envMapIntensity: 1.6 });

  M.ledPink = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2f9e).multiplyScalar(1.7) });
  M.ledWarm = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb066).multiplyScalar(2.2) });
  M.downlight = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd9a8).multiplyScalar(1.3) });
  M.screen = new THREE.MeshBasicMaterial({ color: 0x05070a });
  M.monitor = new THREE.MeshBasicMaterial({ map: monitorScreen() });

  M.posterMountain = new THREE.MeshStandardMaterial({ map: posterMountain(), roughness: 0.85 });
  M.posterOrange = new THREE.MeshStandardMaterial({ map: posterOrange(), roughness: 0.85 });
  M.posters = [0, 1, 2, 3].map(i => new THREE.MeshStandardMaterial({ map: posterAbstract(i), roughness: 0.85 }));

  M.cityFacades = [
    cityFacade('warm', 1, 0.5),
    cityFacade('cool', 2, 0.45),
    cityFacade('pink', 3, 0.6),
    cityFacade('mixed', 4, 0.52),
    cityFacade('dim', 5, 0.35),
  ];
  M.cityDark = new THREE.MeshStandardMaterial({ color: 0x05060a, roughness: 0.9, metalness: 0.1 });
  M.mountains = new THREE.MeshBasicMaterial({ color: 0x05060c, fog: true });

  return M;
}
