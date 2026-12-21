import { launchBrowser, SWIFTSHADER_ARGS } from './_pw.mjs';

const args = process.argv.slice(2);
const get = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const fast = args.includes('--fast');
const url = get('url', 'http://localhost:3000/');
const secs = parseFloat(get('secs', '6'));
const w = parseInt(get('w', fast ? '480' : '735'), 10);
const h = parseInt(get('h', fast ? '320' : '490'), 10);
const dpr = parseFloat(get('dpr', fast ? '1' : '2'));

const browser = await launchBrowser(SWIFTSHADER_ARGS);
const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
page.on('console', m => { if (m.type() === 'error') console.log('PAGE ERR:', m.text()); });
page.on('pageerror', e => console.log('PAGE EXC:', e.message));
const t0 = Date.now();
await page.goto(url, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
const readyMs = Date.now() - t0;

const stats = await page.evaluate(async (secs) => {
  const renderer = window.__app.renderer;
  renderer.info.autoReset = false;
  let frames = 0, calls = 0, tris = 0;
  const t0 = performance.now();
  await new Promise(res => {
    const tick = () => {
      calls += renderer.info.render.calls;
      tris += renderer.info.render.triangles;
      renderer.info.reset();
      frames++;
      if (performance.now() - t0 < secs * 1000) requestAnimationFrame(tick); else res();
    };
    requestAnimationFrame(tick);
  });
  renderer.info.autoReset = true;
  const mem = renderer.info.memory;
  return {
    frames, fps: +(frames / secs).toFixed(1),
    avgCalls: Math.round(calls / frames), avgTris: Math.round(tris / frames),
    programs: renderer.info.programs.length,
    geometries: mem.geometries, textures: mem.textures
  };
}, secs);

console.log(JSON.stringify({
  url, w, h, dpr, readyMs, ...stats,
  note: 'SwiftShader (software) FPS is CPU-bound; use avgCalls/avgTris/programs as the optimisation signal.'
}, null, 1));
await browser.close();
