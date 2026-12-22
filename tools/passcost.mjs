// passcost.mjs — measures where frame time goes: direct render vs each post pass,
// shadow pass, and light count. Software (SwiftShader) FPS is a proxy for shader cost;
// use it to rank costs, not as an absolute GPU number.
//
//   node scripts/passcost.mjs --url "http://localhost:3000/?shot=1&dpr=1" [--frames 6]
import { launchBrowser, SWIFTSHADER_ARGS } from './_pw.mjs';

const args = process.argv.slice(2);
const get = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const url = get('url', 'http://localhost:3000/?shot=1&dpr=1');
const frames = parseInt(get('frames', '6'), 10);
const w = parseInt(get('w', '480'), 10);
const h = parseInt(get('h', '320'), 10);
const dpr = parseFloat(get('dpr', '1'));

const browser = await launchBrowser(SWIFTSHADER_ARGS);
const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
page.on('pageerror', e => console.log('PAGE EXC:', e.message));
await page.goto(url, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.__ready === true, null, { timeout: 180000 });

const out = await page.evaluate(async (frames) => {
  const { renderer, scene, camera } = window.__app;
  const post = window.__app.post;
  const gl = renderer.getContext();
  const time = (fn) => {
    fn(); fn();                       // warm-up: compile + cache, then measure
    gl.finish();
    const t0 = performance.now();
    for (let i = 0; i < frames; i++) { fn(); }
    gl.finish();
    return +((performance.now() - t0) / frames).toFixed(1);
  };
  const calls = (fn) => { renderer.info.reset(); fn(); return renderer.info.render.calls; };
  const res = { frames };

  res.direct = { ms: time(() => renderer.render(scene, camera)), calls: calls(() => renderer.render(scene, camera)) };

  // shadows on/off (autoUpdate false keeps shadow maps, skips the shadow render pass)
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.render(scene, camera); // render once to populate the shadow maps
  res.shadowAutoUpdateOff = { ms: time(() => renderer.render(scene, camera)), calls: calls(() => renderer.render(scene, camera)) };
  renderer.shadowMap.autoUpdate = true;
  renderer.shadowMap.needsUpdate = false;

  if (post) {
    const { composer, ssao, bloom, grade, output } = post;
    const full = () => composer.render();
    res.composerFull = { ms: time(full), calls: calls(full) };

    if (ssao) {
      ssao.enabled = false;
      res.noSSAO = { ms: time(full), calls: calls(full) };
      ssao.enabled = true;
    }
    if (bloom) {
      bloom.enabled = false;
      res.noBloom = { ms: time(full), calls: calls(full) };
      bloom.enabled = true;
    }
    if (grade) {
      grade.enabled = false;
      res.noGrade = { ms: time(full), calls: calls(full) };
      grade.enabled = true;
    }
    if (ssao && bloom) {
      ssao.enabled = false; bloom.enabled = false;
      res.noSSAOnoBloom = { ms: time(full), calls: calls(full) };
      ssao.enabled = true; bloom.enabled = true;
    }
  }

  // light cost: hide every light except ambient+hemi (recompiles once)
  const lights = [];
  scene.traverse(o => { if (o.isLight) lights.push(o); });
  res.lights = lights.length;
  const keep = lights.filter(l => l.isAmbientLight || l.isHemisphereLight);
  for (const l of lights) if (!keep.includes(l)) l.visible = false;
  renderer.render(scene, camera); // compile the reduced-light program
  res.lightsMinimal = { ms: time(() => renderer.render(scene, camera)), calls: calls(() => renderer.render(scene, camera)) };
  for (const l of lights) l.visible = true;

  // mesh/material stats
  let meshes = 0, mats = new Set(), progs = renderer.info.programs.length, casters = 0;
  scene.traverse(o => {
    if (o.isMesh) { meshes++; if (Array.isArray(o.material)) o.material.forEach(m => mats.add(m.uuid)); else mats.add(o.material.uuid); if (o.castShadow) casters++; }
  });
  res.meshes = meshes; res.materials = mats.size; res.shadowCasters = casters;
  return res;
}, frames);

console.log(JSON.stringify({ url, w, h, dpr, ...out }, null, 1));
await browser.close();
