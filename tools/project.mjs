import { launchBrowser, SWIFTSHADER_ARGS } from './_pw.mjs';

const args = process.argv.slice(2);
const get = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const url = get('url', 'http://localhost:3000/?shot=1');
// "table:-1.5,0.4,-0.5;tv:3.45,1.46,-2.1" or a default penthouse set
const pointsArg = get('points',
  'table:-1.0,0.4,-0.5;tv:3.45,1.25,-0.6;chaiseTop:-1.9,0.62,0.79;' +
  'sofaBack:-2.85,0.85,-1.0;posters:-3.55,1.6,-0.5;cityHorizon:0,0,-150;' +
  'stairsTop:3.0,1.7,1.9;lamp:-3.35,1.5,0.6;pouf:0.4,0.3,0.35;monitor:0.45,0.9,-2.55');
const w = parseInt(get('w', '735'), 10);
const h = parseInt(get('h', '490'), 10);

const browser = await launchBrowser(SWIFTSHADER_ARGS);
const page = await browser.newPage({ viewport: { width: w, height: h } });
await page.goto(url, { waitUntil: 'load' });
await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
const res = await page.evaluate(({ points, w, h }) => {
  const app = window.__app;
  if (!app) return { error: 'window.__app missing' };
  const { camera, THREE } = app;
  const out = {};
  for (const spec of points.split(';')) {
    const [name, xyz] = spec.split(':');
    if (!xyz) continue;
    const v = new THREE.Vector3(...xyz.split(',').map(Number)).project(camera);
    out[name] = {
      x: Math.round((v.x * 0.5 + 0.5) * w),
      y: Math.round((-v.y * 0.5 + 0.5) * h),
      ndcZ: +v.z.toFixed(3)
    };
  }
  return { points: out, camera: app.camera.position.toArray().map(n => +n.toFixed(2)), fov: app.camera.fov };
}, { points: pointsArg, w, h });
console.log(JSON.stringify(res, null, 1));
await browser.close();
