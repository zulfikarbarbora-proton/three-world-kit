import * as THREE from 'three';
// truthful version label (the HUD used to hardcode r170)
document.getElementById('threever')?.replaceChildren(document.createTextNode('r' + THREE.REVISION));
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  createMaterials, buildShell, buildCeiling, buildStairs, buildWallArt, buildBar, ROOM,
  buildSofa, buildRug, buildTable, buildPouf, buildTvWall, buildMonitor, palm, planterLedge, buildDecor,
  buildSky, buildMountains, buildCity, buildAtmosphere, createTVScene, createPost,
  installEnvironment, bakeRoomEnvironment, createLighting, createQualityDirector, cacheStaticShadows, batchGroups, loadSculptedAsset, sofaMaterialRouter, buildSofaDressing
} from '../kit/index.js';

const q = new URLSearchParams(location.search);
const SHOT = q.get('shot') === '1';
const DPR = parseFloat(q.get('dpr') || '0') || Math.min(devicePixelRatio, 1.5);
const NO_POST = q.get('post') === '0';
const HIDE = (q.get('hide') || '').split(',').filter(Boolean);
const LOW = q.get('q') === 'low' || (!SHOT && q.get('q') !== 'high' && (matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4));
const SSAO = !LOW && q.get('ssao') !== '0';
// Motion-aware quality: cheap while moving, full-quality still frame when settled.
const SETTLE = q.get('settle') !== '0';
const MOTION_DPR = parseFloat(q.get('mdpr') || '0.75');
const STILL_DPR = parseFloat(q.get('sdpr') || '0') || Math.min(devicePixelRatio || 1, 2);
const SETTLE_MS = parseInt(q.get('settlems') || '220', 10);
if (SHOT) document.body.classList.add('shot');

// ---------------------------------------------------------------- renderer
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setPixelRatio(SHOT ? DPR : Math.min(devicePixelRatio, LOW ? 1.0 : 1.6));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.91;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = !LOW;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05070d);

const camera = new THREE.PerspectiveCamera(parseFloat(q.get('fov') || '74'), innerWidth / innerHeight, 0.05, 900);
const camPos = new THREE.Vector3(-0.35, 1.5, 2.0);
const tgt = new THREE.Vector3(0.5, 0.0, -2.3);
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
const SCULPTED = q.get('sofa') !== 'procedural';
// higher-fidelity sofa from sculta (CSG); falls back to the procedural one if the GLB fails.
// Exposed as a promise so screenshot mode can wait for it before rendering.
window.__sofaReady = (async () => {
  if (SCULPTED) {
    const root = await loadSculptedAsset('/sofa.glb', scene, M, {
      position: [-2.4, 0, -0.85], rotY: 'cyclic',
      materials: sofaMaterialRouter(M)
    });
    if (root) { buildSofaDressing(scene, M); return 'sculpted'; }
  }
  buildSofa(scene, M);
  return 'procedural';
})();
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

// baked GI approximation: the fully lit room becomes the IBL (magenta LED, cyan
// city and warm lamp bleed into every PBR surface and the glossy floor). Must run
// after lights + materials + geometry exist, otherwise you bake an unlit room.
const BAKE = q.get('bake') !== '0';
if (BAKE) {
  const baked = bakeRoomEnvironment(renderer, scene, {
    position: [0, 1.35, 0.25], resolution: 128, far: 500,
    intensity: parseFloat(q.get('bakeint') || '1.5')
  });
  window.__bakedEnv = baked;
}

// batch static meshes: one draw per material+shadow flags inside each group
const BATCH = q.get('batch') !== '0';
if (BATCH) {
  const r = batchGroups(scene, ['shell', 'ceiling', 'stairs', 'art', 'bar', 'sofa', 'rug', 'table', 'pouf', 'tvwall', 'monitor', 'ledge', 'decor', 'palm', 'monstera']);
  console.log('[batch] meshes removed', r.removed, 'batches', r.merged);
}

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
const post = NO_POST ? null : createPost(renderer, scene, camera, {
  barrel: parseFloat(q.get('barrel') || '0.24'),
  ssao: SSAO,
  ssaoScale: SHOT ? 1 : parseFloat(q.get('ssaoscale') || '0.5'),
  ao: q.get('ao') || 'ssao',
  aoRadius: parseFloat(q.get('aoradius') || '8'),
  aoMax: parseFloat(q.get('aomax') || '0.35'),
  aoStrength: parseFloat(q.get('aostrength') || '1'),
  bloom: q.get('bloom') !== '0'
});
if (post) {
  if (post.bloom) {
    post.bloom.strength = parseFloat(q.get('bloom') || '0.42');
    post.bloom.threshold = 0.98;
  }
}

// static scene: render the shadow maps once instead of every frame
cacheStaticShadows(renderer);

// ---------------------------------------------------------------- resize
function resize() {
  const w = innerWidth, h = innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (quality) quality.resize(w, h);
  else {
    renderer.setPixelRatio(SHOT ? DPR : Math.min(devicePixelRatio, LOW ? 1.0 : 1.6));
    renderer.setSize(w, h);
    if (post) post.composer.setSize(w, h);
  }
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
let quality = null;
if (SHOT || !SETTLE) {
  // screenshot mode / classic continuous loop (waits for the async sofa first)
  let n = 0;
  const tick = () => {
    if (!SHOT) controls.update();
    render();
    if (++n < (SHOT ? 4 : Infinity)) requestAnimationFrame(tick);
    if (SHOT && n === 4) {
      window.__ready = true;
      document.getElementById('loader')?.remove();
    }
  };
  window.__sofaReady.then(() => { n = 0; tick(); });
  if (!SHOT) requestAnimationFrame(() => {
    window.__ready = true;
    document.getElementById('loader')?.classList.add('done');
  });
} else {
  // motion-aware: cheap while moving, full-quality still frame when settled
  quality = createQualityDirector({
    renderer, scene, camera, post, controls,
    enabled: true, motionDpr: MOTION_DPR, stillDpr: STILL_DPR, settleMs: SETTLE_MS,
    onState: (s) => { document.body.dataset.quality = s; }
  });
  requestAnimationFrame(() => {
    window.__ready = true;
    document.getElementById('loader')?.classList.add('done');
  });
  window.__sofaReady.then(() => quality && quality.invalidate());
}

// debug handle
window.__app = { scene, camera, renderer, controls, M, render, post, THREE, quality };
