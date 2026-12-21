import { launchBrowser, SWIFTSHADER_ARGS } from './_pw.mjs';
const args = process.argv.slice(2);
const get = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const url = get('url', 'http://localhost:3001/?ssao=0');
const browser = await launchBrowser(SWIFTSHADER_ARGS);
const page = await browser.newPage({ viewport: { width: 480, height: 320 }, deviceScaleFactor: 1 });
await page.goto(url, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
const res = await page.evaluate(() => {
  const { scene, camera, renderer } = window.__app;
  const names = ['city','shell','sofa','table','tvwall','monitor','palm','ledge','decor','art','bar','stairs','ceiling','rug','pouf'];
  const out = {};
  renderer.info.autoReset = false;
  const countCalls = () => { renderer.info.reset(); renderer.render(scene, camera); return { c: renderer.info.render.calls, t: renderer.info.render.triangles }; };
  out.total = countCalls();
  for (const n of names) {
    const o = scene.getObjectByName(n);
    if (!o) { out[n] = null; continue; }
    o.visible = false;
    out[n] = countCalls();
    o.visible = true;
  }
  out.meshes = 0; scene.traverse(o => { if (o.isMesh) out.meshes++; });
  return out;
});
console.log(JSON.stringify(res, null, 1));
await browser.close();
