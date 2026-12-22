// audit.mjs — static scene audit for three.js: draw-call budget, materials,
// programs, lights, shadow casters, depth precision, and coplanar surfaces that
// z-fight (invisible in a still frame, obvious as soon as the camera moves).
//
//   node scripts/audit.mjs --url "http://localhost:3000/?shot=1&q=high&ssao=0" \
//        [--maxpairs 40] [--out shots/audit.json]
//
// The coplanar pass is shared with zfight.mjs (_zfind.mjs): plane-bucketed
// triangles, per-triangle convex clipping, then a raycast to tell whether the
// overlap is actually the first thing the camera sees there (visible = high risk).
import { launchBrowser, SWIFTSHADER_ARGS } from './_pw.mjs';
import { findCoplanar } from './_zfind.mjs';
import { writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const get = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const url = get('url', 'http://localhost:3000/?shot=1&q=high&ssao=0');
const outFile = get('out', '');
const maxPairs = parseInt(get('maxpairs', '40'), 10);
const maxTris = parseInt(get('maxtris', '800'), 10);

const browser = await launchBrowser(SWIFTSHADER_ARGS);
const page = await browser.newPage({ viewport: { width: 480, height: 320 }, deviceScaleFactor: 1 });
page.on('pageerror', e => console.log('PAGE EXC:', e.message));
await page.goto(url, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.__ready === true, null, { timeout: 180000 });

const stats = await page.evaluate(() => {
  const { scene, camera, renderer } = window.__app;
  let meshes = 0, tris = 0, casters = 0, receivers = 0, transparent = 0;
  const mats = new Map(); const lights = {}; const geoSet = new Set();
  scene.traverse(o => {
    if (o.isLight) lights[o.type] = (lights[o.type] || 0) + 1;
    if (!o.isMesh) return;
    meshes++;
    const g = o.geometry;
    if (g) geoSet.add(g.uuid);
    const t = g && g.index ? g.index.count / 3 : (g && g.attributes.position ? g.attributes.position.count / 3 : 0);
    tris += t;
    if (o.castShadow) casters++;
    if (o.receiveShadow) receivers++;
    const list = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of list) {
      if (!m) continue;
      if (m.transparent) transparent++;
      if (!mats.has(m.uuid)) mats.set(m.uuid, { type: m.type, transparent: !!m.transparent, users: 0 });
      mats.get(m.uuid).users++;
    }
  });
  const groups = ['city', 'shell', 'sofa', 'table', 'tvwall', 'monitor', 'palm', 'ledge', 'decor', 'art', 'bar', 'stairs', 'ceiling', 'rug', 'pouf'];
  renderer.info.autoReset = false;
  const count = () => { renderer.info.reset(); renderer.render(scene, camera); return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; };
  const base = count();
  const perGroup = {};
  for (const g of groups) {
    const o = scene.getObjectByName(g);
    if (!o) continue;
    o.visible = false;
    const c = count();
    o.visible = true;
    perGroup[g] = { calls: base.calls - c.calls, tris: base.tris - c.tris };
  }
  renderer.info.autoReset = true;
  const sum = Object.values(perGroup).reduce((a, b) => a + b.calls, 0);
  const nearP = camera.near, farP = camera.far;
  const prec = (z) => +((z * z) / (nearP * Math.pow(2, 24)) * 1000).toFixed(3);
  return {
    meshes, triangles: Math.round(tris), materials: mats.size, geometries: geoSet.size,
    programs: renderer.info.programs.length, textures: renderer.info.memory.textures,
    lights, lightTotal: Object.values(lights).reduce((a, b) => a + b, 0),
    shadowCasters: casters, shadowReceivers: receivers, transparentMeshes: transparent,
    topMaterials: [...mats.values()].sort((a, b) => b.users - a.users).slice(0, 8).map(m => `${m.type}${m.transparent ? ' transparent' : ''} x${m.users}`),
    render: { totalCalls: base.calls, totalTris: base.tris, perGroup, otherCalls: base.calls - sum },
    depthPrecision: {
      near: nearP, far: farP, '10m_mm': prec(10), '50m_mm': prec(50), '100m_mm': prec(100), '500m_mm': prec(500),
      note: 'mm of depth resolution; surfaces closer than this at that distance can z-fight. Raise near or use logarithmicDepthBuffer.'
    }
  };
});

const cop = await page.evaluate(findCoplanar, { maxTrisPerMesh: maxTris, maxPairs });
const visible = cop.pairs.filter(p => p.visible);
const out = {
  ...stats,
  sampledTriangles: cop.sampleTris, pairTests: cop.pairTests,
  coplanarCount: cop.pairs.length, visibleCoplanarCount: visible.length,
  coplanarPairs: cop.pairs.map(p => ({
    area: +p.area.toFixed(3), visible: p.visible, at: p.at, screen: p.screen,
    a: { mesh: p.meshA.name || p.meshA.parent?.name || '?', mat: p.matA?.name || p.matA?.type },
    b: { mesh: p.meshB.name || p.meshB.parent?.name || '?', mat: p.matB?.name || p.matB?.type },
    plane: { n: p.planeN, d: p.planeD }
  }))
};

console.log(JSON.stringify(out, null, 1));
if (outFile) writeFileSync(outFile, JSON.stringify(out, null, 2));
await browser.close();
