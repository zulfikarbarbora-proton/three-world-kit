# Three World Kit

A reusable **Three.js procedural 3D world/interior builder kit** with a full **A/B reference-matching toolchain** and a **neon penthouse demo** — no AI images, no photo textures, everything generated in the browser.

![Neon Penthouse demo](docs/demo.jpg)

## What it is
- **Real-time architecture (v0.4.0):** motion-aware quality director (cheap while moving, one full-quality still frame on settle, no rendering when idle), static shadow caching, and a z-fighting audit/validation toolchain.
- **Static batching (v0.5.0):** merge a group's static meshes per material+shadow flags (demo 252 → 120 calls) and scale SSAO resolution (~40% cheaper AO) — both without touching the look.
- **sculta CSG pipeline (v0.7.0):** higher-fidelity furniture from a declarative CSG script (watertight GLB in ~15 ms), re-skinned with the kit's PBR materials and a procedural fallback.
- **Lighting/material pass (v0.2.0):** SSAO + unsharp mask, PBR fabric normal / wood roughness maps, clearcoat floor, shadow-casting window + sofa lights, richer PMREM env, TV halation, city depth.
- **Procedural scene modules** for rooms, furniture, cities, materials, lighting, post-processing and a pure-3D TV screen.
- **A/B tooling** to screenshot a WebGL scene headlessly, compare it with a reference photo, sample pixels/regions, isolate materials, crop per-asset views and get metrics.
- **A worked demo** (`src/demo`) that recreates a neon night penthouse from a reference photo: sofa/chaise, coffee table, TV wall, bar, posters, plants, stairs, LED coves and a layered night city.

## Quick start
```bash
git clone https://github.com/zulfikarbarbora-proton/three-world-kit.git
cd three-world-kit
npm install
npm run dev          # http://localhost:3000
npm run build        # production build in dist/
```
The demo is the root app (`index.html` → `src/demo/main.js`). The reusable modules live in `src/kit/`.

## Structure
```
src/kit/        reusable modules
  textures.js     canvas textures: wood, rug, posters, city facades, neon, leaves
  materials.js    shared PBR materials (fabric sheen, glass, metals, LED)
  room.js         room shell, windows/mullions, balcony, ceiling, stairs, art, bar
  furniture.js    sofa, rug, table, pouf, TV wall, monitor, plants, decor
  city.js         sky, mountains, procedural towers, neon signs, highway trails
  post.js         EffectComposer + bloom + barrel/CA/grade shader
  tvscene.js      pure-3D sunset scene rendered to a WebGLRenderTarget
  env.js          PMREM environment from a hand-built light scene
  lighting.js     the demo light rig (tuned, named lights)
  quality.js      motion-aware quality director + static shadow caching
  batch.js        static mesh batching per material + shadow flags
  sculpted.js     sculta GLB loader + PBR re-skinning (sofaMaterialRouter)
  index.js        re-exports
src/demo/       the penthouse demo app
tools/          A/B, diagnosis, performance and z-fighting tools (see below)
docs/           playbook, lessons, deploy, demo image
examples/penthouse/  built demo + notes
```

## A/B toolchain
| Tool | What it does |
|---|---|
| `tools/shoot.mjs` | Headless Chromium (SwiftShader) screenshot at 735×490, 2× DPR; waits for `window.__ready` |
| `tools/compare.py` | Side-by-side, 50% blend, diff sheet + mean RGB, MAE, p5/p50/p95, 4×3 region table, edge correlation |
| `tools/pixel-diff.py` | RGB at a grid or named points (ref vs render) — localise bright/dark layers |
| `tools/isolate.py` | Renders `?hideMat=<name>` / `?hide=<group>` per candidate and ranks which layer changes a probe region |
| `tools/crop.py` | Per-asset crops: reference vs render + blend + diff (iterate one asset at a time) |
| `tools/project.mjs` | Screen-space projection of named scene points (camera placement sanity) |
| `tools/ab.sh` | One-shot shoot + compare: `URL=... TAG=v12 REF=ref.jpg bash tools/ab.sh`; `FAST=1` for 480×320/dpr1 |
| `tools/critique.sh` | Optional VLM text critique (secondary to native vision) |
| `tools/perf.mjs` | Headless FPS + draw calls/triangles/programs/textures probe |

```bash
# example loop
URL="http://localhost:3000/?shot=1" TAG=v50 REF=reference.jpg bash tools/ab.sh
python3 tools/pixel-diff.py --ref reference.jpg --shot shots/v50.png --points "40,40;360,300;680,300"
python3 tools/isolate.py --url "http://localhost:3000/?shot=1" --materials glass,wall,ceiling --probe 40,40,184,163
python3 tools/crop.py --ref reference.jpg --shot shots/v50.png --box 0,250,470,240 --label sofa
```

The app must expose `window.__ready` after rendering and support `?shot=1` (stop the loop), `?dpr=`, `?cam=x,y,z`, `?tgt=x,y,z`, `?fov=`, and the diagnostic `?hideMat=`/`?hide=` hooks (the demo does all of this).

## Reference-match playbook (short)
1. **Blocking/camera first** — room shell + camera + FOV + lens; get composition before materials.
2. **Tonal match** — mean RGB within ~0.02–0.03 and p50 within ~0.05 before detail.
3. **Localise** — pixel sampling + material isolation; fix the layer, not global exposure.
4. **Per-asset** — crop each asset (sofa, TV, city, ceiling…) and iterate one at a time.
5. **Lighting** — local pools + falloff, not flat ambient; keep bloom threshold high; glass nearly invisible.
6. **Vision** — native vision on the main thread for every critique; VLM text critique only as a secondary check; don't delegate visual judgment to agents that can't see images.

Full details: [docs/PLAYBOOK.md](docs/PLAYBOOK.md) · [docs/LESSONS.md](docs/LESSONS.md) · [docs/DEPLOY.md](docs/DEPLOY.md).

## Demo result
The penthouse demo was iterated with this toolchain (v01–v62). Latest tonal match vs the reference: mean RGB 0.301/0.283/0.420 vs 0.262/0.293/0.443, MAE 0.273, p50 0.319. v0.2.0 added a lighting/material pass (SSAO, PBR normal/roughness maps, shadows, city haze); v0.3.0 a performance pass (city merged ~300→30 draws, 557 draw calls/frame, quality tier, `perf.mjs`). It is a stylized procedural interpretation, not a pixel-exact copy; remaining gaps are in `docs/LESSONS.md`.

## Deploy
Static build, no runtime deps. See [docs/DEPLOY.md](docs/DEPLOY.md) for the ZCode Sites recipe (dist + static-server + start.sh).

## Versioning
`v0.3.0` is the latest release (perf pass); `v0.2.0` lighting/material; `v0.1.0` first. See [CHANGELOG.md](CHANGELOG.md).

## License
MIT — see [LICENSE](LICENSE).


## Performance & quality of service (v0.4.0)
```js
import { createQualityDirector, cacheStaticShadows } from './kit/quality.js';
const quality = createQualityDirector({ renderer, scene, camera, post, controls, motionDpr: 0.75, settleMs: 220 });
cacheStaticShadows(renderer);   // shadow maps render once for a static scene
```
The director renders a cheap pass while the camera moves (SSAO/bloom off, lower DPR) and settles to one full-quality frame when it stops, then stops the loop entirely. Lights and shadow settings stay constant across tiers so no material program recompiles. URL switches: `?settle=0`, `?mdpr=`, `?sdpr=`, `?settlems=`.

## Z-fighting audit
```bash
npm run audit   -- --url "http://localhost:3000/?shot=1&q=high&ssao=0"   # coplanar pairs, visibility, budgets
npm run zfight  -- --url "http://localhost:3000/?shot=1&q=high&post=0" --cam -1.0,1.2,1.8 --tgt -2.4,0.5,0.0
npm run passcost -- --url "http://localhost:3000/?shot=1&q=high"
```
`audit.mjs` finds coplanar triangle pairs geometrically and marks which are visible from the camera; `zfight.mjs` proves a pair is really fighting by hiding one mesh and diffing the overlap. Fix with geometry (insets, 1–4 mm offsets, exact stair runs), not `polygonOffset`.


## Static batching (v0.5.0)
```js
import { batchGroups } from './src/kit/batch.js';
const { removed, merged } = batchGroups(scene, ['sofa', 'table', 'art', 'bar', 'shell', 'ceiling', 'stairs', 'palm']);
```
Merges static meshes into one draw per material + shadow flags; keeps groups and materials intact for `?hide=` / `?hideMat=` debugging. Blending-only surfaces (glass, additive glow) and `renderOrder>0` are left alone; alpha-test foliage merges.

## AO resolution scale
```js
createPost(renderer, scene, camera, { ssaoScale: 0.5 })   // ?ssaoscale=0.35..1
```


## sculta CSG assets (v0.7.0)
```bash
npm run sofa          # rebuild public/sofa.glb from assets/sculpted/sofa.sculta (studio render included)
```
```js
import { loadSculptedAsset, sofaMaterialRouter } from './src/kit/sculpted.js';
const root = await loadSculptedAsset('/sofa.glb', scene, M, {
  position: [-2.4, 0, -0.85], rotY: 'cyclic', materials: sofaMaterialRouter(M)
});
if (!root) buildSofa(scene, M); // procedural fallback
```
`?sofa=procedural` switches the demo back to the primitive-built sofa.
