import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  createMaterials, buildShell, buildCeiling, buildStairs, buildWallArt, buildBar, ROOM,
  buildSofa, buildRug, buildTable, buildPouf, buildTvWall, buildMonitor, palm, planterLedge, buildDecor,
  buildSky, buildMountains, buildCity, buildAtmosphere, createTVScene, createPost,
  installEnvironment, createLighting
} from '../kit/index.js';

const q = new URLSearchParams(location.search);
const SHOT = q.get('shot') === '1';
const DPR = parseFloat(q.get('dpr') || '0') || Math.min(devicePixelRatio, 1.5);
const NO_POST = q.get('post') === '0';
const HIDE = (q.get('hide') || '').split(',').filter(Boolean);
const LOW = q.get('q') === 'low' || (q.get('q') !== 'high' && (matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4));
const SSAO = !LOW && q.get('ssao') !== '0';
if (SHOT) document.body.classList.add('shot');

// ---------------------------------------------------------------- renderer
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setPixelRatio(SHOT ? DPR : Math.min(devicePixelRatio, LOW ? 1.0 : 1.6));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = !LOW;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05070d);

const camera = new THREE.PerspectiveCamera(parseFloat(q.get('fov') || '80'), innerWidth / innerHeight, 0.05, 900);
const camPos = new THREE.Vector3(-1.2, 2.0, 2.75);
const tgt = new THREE.Vector3(0.25, 0.45, -2.0);
if (q.get('cam')) camPos.fromArray(q.get('cam').split(',').map(Number));
if (q.get('tgt')) tgt.fromArray(q.get('tgt').split(',').map(Number));
camera.position.copy(camPos);
camera.lookAt(tgt);

// ---------------------------------------------------------------- environment (reflections)
installEnvironment(renderer, scene, { intensity: 0.7 });

// ---------------------------------------------------------------- lights
createLighting(scene, { low: LOW });

// ---------------------------------------------------------------- build
const M = createMaterials();
const lights = [];
buildSky(scene);
buildMountains(scene, M);
buildCity(scene, M);
buildAtmosphere(scene);
buildShell(scene, M);
buildCeiling(scene, M, lights);
buildStairs(scene, M);
buildWallArt(scene, M, lights);
buildBar(scene, M);
buildSofa(scene, M);
buildRug(scene, M);
buildTable(scene, M);
buildPouf(scene, M);
const tv = createTVScene(renderer);
buildTvWall(scene, M, tv.texture);
buildMonitor(scene, M);
palm(scene, M, -1.35, -2.9, 1.05);
palm(scene, M, -3.25, 0.75, 0.65, M.potWhite);
planterLedge(scene, M);
buildDecor(scene, M);

// hide materials for debugging
const HM = (q.get('hideMat') || '').split(',').filter(Boolean);
for (const name of HM) {
  const mat = M[name];
  if (mat) scene.traverse(o => { if (o.isMesh && o.material === mat) o.visible = false; });
}

// hide groups for debugging
for (const name of HIDE) {
  const g = scene.getObjectByName(name);
  if (g) g.visible = false;
}

// ---------------------------------------------------------------- controls
const controls = new OrbitControls(camera, canvas);
controls.target.copy(tgt);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.enablePan = false;
controls.minDistance = 1.8;
controls.maxDistance = 12;
controls.minPolarAngle = 0.35;
controls.maxPolarAngle = 1.48;
controls.enabled = !SHOT;
{
  const off = new THREE.Vector3().subVectors(camera.position, controls.target);
  const sph = new THREE.Spherical().setFromVector3(off);
  controls.minAzimuthAngle = sph.theta - 0.75;
  controls.maxAzimuthAngle = sph.theta + 0.75;
}
controls.update();

// ---------------------------------------------------------------- post
const post = NO_POST ? null : createPost(renderer, scene, camera, { barrel: parseFloat(q.get('barrel') || '0.24') });
if (post) {
  post.bloom.strength = parseFloat(q.get('bloom') || '0.45');
  post.bloom.threshold = 1.0;
}

// ---------------------------------------------------------------- resize
function resize() {
  const w = innerWidth, h = innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(SHOT ? DPR : Math.min(devicePixelRatio, LOW ? 1.0 : 1.6));
  renderer.setSize(w, h);
  if (post) post.composer.setSize(w, h);
}
addEventListener('resize', resize);

// ---------------------------------------------------------------- loop
let frames = 0;
function render() {
  if (post) post.composer.render(); else renderer.render(scene, camera);
  frames++;
  if (SHOT && frames === 3) {
    window.__ready = true;
    document.getElementById('loader')?.remove();
  }
}
function loop() {
  if (!SHOT) controls.update();
  render();
  requestAnimationFrame(loop);
}
if (SHOT) {
  // render a few frames so shaders/bloom settle, then stop
  let n = 0;
  const tick = () => {
    render();
    if (++n < 4) requestAnimationFrame(tick);
    else {
      window.__ready = true;
      document.getElementById('loader')?.remove();
    }
  };
  tick();
} else {
  loop();
  requestAnimationFrame(() => {
    window.__ready = true;
    document.getElementById('loader')?.classList.add('done');
  });
}

// debug handle
window.__app = { scene, camera, renderer, controls, M, render, post, THREE };
