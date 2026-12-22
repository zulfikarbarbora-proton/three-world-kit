// zfight.mjs — z-fighting validation for three.js scenes.
//
// Static coplanar geometry is invisible in a still frame but flickers as soon as
// the camera moves. This tool finds coplanar pairs geometrically (shared finder
// with audit.mjs) and then *proves* visibility: it renders the scene, hides one
// mesh of the pair, renders again, and measures the change in the overlap's screen
// region. A large change means the two surfaces really are fighting for the same
// pixels in this view.
//
//   node scripts/zfight.mjs --url "http://localhost:3000/?shot=1&q=high&post=0" \
//        [--cam -1.0,1.2,1.8] [--tgt -2.4,0.5,0.0] [--out shots/zfight]
//
// Note: the earlier "sub-pixel jitter and diff" approach was abandoned -- a pan
// moves every pixel, textured surfaces change, and the signal is swamped. Hiding
// one mesh isolates the pair exactly.
import { launchBrowser, SWIFTSHADER_ARGS } from './_pw.mjs';
import { findCoplanar } from './_zfind.mjs';
import { writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const get = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const cam = get('cam', ''), tgt = get('tgt', '');
let url = get('url', 'http://localhost:3000/?shot=1&q=high&post=0');
if (cam) url += `&cam=${cam}`;
if (tgt) url += `&tgt=${tgt}`;
const outPrefix = get('out', '');
const w = parseInt(get('w', '735'), 10), h = parseInt(get('h', '490'), 10);
const radius = parseInt(get('radius', '16'), 10);

const browser = await launchBrowser(SWIFTSHADER_ARGS);
const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
page.on('pageerror', e => console.log('PAGE EXC:', e.message));
await page.goto(url, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.__ready === true, null, { timeout: 180000 });

await page.evaluate(`window.__findCoplanar = (${findCoplanar.toString()});`);
const res = await page.evaluate(async ({ maxPairs, radius }) => {
  const { renderer, scene, camera } = window.__app;
  const found = window.__findCoplanar({ maxPairs });
  // only pairs the camera can actually see are worth validating
  const pairs = found.pairs.filter(p => p.visible);
  const skipped = found.pairs.length - pairs.length;
  const gl = renderer.getContext();
  const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;

  const shot = () => {
    renderer.render(scene, camera);
    const buf = new Uint8Array(W * H * 4);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    return buf;
  };
  const diffRegion = (a, b, sx, sy, rad) => {
    let max = 0, changed = 0;
    for (let y = Math.max(0, sy - rad); y < Math.min(H, sy + rad); y++) {
      for (let x = Math.max(0, sx - rad); x < Math.min(W, sx + rad); x++) {
        const i = (y * W + x) * 4;
        const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) / 255;
        if (d > max) max = d;
        if (d > 0.12) changed++;
      }
    }
    return { max: +max.toFixed(3), changed };
  };

  const results = [];
  const base = shot();
  for (const p of pairs) {
    // merged meshes (e.g. a whole city palette) cannot be hidden without
    // changing unrelated pixels -- the hide test is inconclusive for them
    const tri = (m) => (m.geometry?.index ? m.geometry.index.count : m.geometry?.attributes.position.count) / 3;
    if (tri(p.meshA) > 1200 || tri(p.meshB) > 1200) {
      results.push({ area: p.area, at: p.at, screen: 'merged', a: p.meshA.name || p.meshA.parent?.name || '?', b: p.meshB.name || p.meshB.parent?.name || '?', maxDiff: 0, changedPixels: 0, confirmed: false, note: 'merged mesh: hide test inconclusive' });
      continue;
    }
    const v = new (window.__app.THREE.Vector3)(p.at[0], p.at[1], p.at[2]);
    const ndc = v.clone().project(camera);
    if (ndc.z > 1 || Math.abs(ndc.x) > 1 || Math.abs(ndc.y) > 1) {
      results.push({ area: p.area, at: p.at, screen: 'offscreen', a: p.meshA.name || p.meshA.parent?.name || '?', b: p.meshB.name || p.meshB.parent?.name || '?', maxDiff: 0, changedPixels: 0, confirmed: false });
      continue;
    }
    const sx = Math.round((ndc.x * 0.5 + 0.5) * W);
    const sy = Math.round((ndc.y * 0.5 + 0.5) * H);
    const wasVisible = p.meshB.visible;
    p.meshB.visible = false;
    const hidden = shot();
    p.meshB.visible = wasVisible;
    const d = diffRegion(base, hidden, sx, sy, radius);
    results.push({
      area: p.area, at: p.at, screen: [sx, sy],
      a: p.meshA.name || p.meshA.parent?.name || '?',
      b: p.meshB.name || p.meshB.parent?.name || '?',
      maxDiff: d.max, changedPixels: d.changed,
      confirmed: d.max > 0.15 && d.changed > 20
    });
  }
  results.sort((x, y) => (y.confirmed - x.confirmed) || (y.maxDiff - x.maxDiff));
  return { pairs: pairs.length, skipped, results };
}, { maxPairs: parseInt(get('maxpairs', '20'), 10), radius });

const confirmed = res.results.filter(r => r.confirmed);
console.log(JSON.stringify({
  pairsChecked: res.pairs, confirmed: confirmed.length,
  confirmedList: confirmed.map(r => ({ area: r.area, at: r.at, screen: r.screen, a: r.a, b: r.b, maxDiff: r.maxDiff, changed: r.changedPixels })),
  all: res.results
}, null, 1));
if (outPrefix) writeFileSync(outPrefix + '.json', JSON.stringify({ ...res, confirmed }, null, 2));
await browser.close();
