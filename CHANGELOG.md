# Changelog

All notable changes to this project are documented here. The format is based on Keep a Changelog, and this project adheres to Semantic Versioning.

## [0.7.0] - 2026-12-22 — sculta CSG asset pipeline + TV wall rework
### Added
- **sculta integration** (`src/kit/sculpted.js`): `loadSculptedAsset(url, scene, M, opts)` drops a [sculta](https://github.com/wrong-nebula/sculta) GLB into the scene and re-skins it with the kit's PBR materials (sculta bakes plain PBR factors; the kit's lighting pipeline is tuned around its own materials). Includes a material router (`sofaMaterialRouter`) and a `rotY: 'cyclic'` mode for sculta's Z-up → three.js mapping ((x,y,z) → (y,z,x)).
- **`assets/sculpted/sofa.sculta`** — the CSG L-sofa source (bevelled boxes, 10 cushions, legs; watertight, ~68 KB GLB) + studio render. Rebuild with `npm run sofa`. The demo loads it by default and **falls back to the procedural sofa** if the GLB fails; screenshot mode waits for the async load before rendering (`window.__sofaReady`).
- Pillows/throws re-dressed for the sculpted sofa (`buildSofaDressing`).
### Changed
- **TV wall**: screen 2.8×1.42 → 2.3×1.15 with a trimmed dark backing; tvscene camera tilted down so the screen reads as an orange **city** (more lit windows, brighter water streak) instead of a flat sunset stripe; TV wall material darkened (`M.wallDark`) with a fainter LED wash so the screen stands out.
- HUD now shows the real `THREE.REVISION` instead of a hardcoded "r170".
- Fabric darkened further (sofa 0x47526a, env 0.3) for the sculta geometry; exposure 0.91; green lift raised. Metrics v105: MAE 0.227, p50 0.307, p5 0.103, p95 0.584 (ref 0.574).
### Notes
- sculta is procedural CSG (no AI images) — consistent with the pure-3D constraint. Its ~15 ms eval + GLB export makes it a good Blender-free mesh source for agents; load only the geometry and keep kit materials so the GI/AO pipeline keeps working.

## [0.6.0] - 2026-12-22 — baked GI, AO quality control, lighting audit
### Added
- **`bakeRoomEnvironment()`** (`src/kit/env.js`) — captures the *fully lit room* with a CubeCamera, PMREMs it and uses it as `scene.environment`: the cheapest real GI for a static scene. Magenta LED / cyan city / warm lamp bleed into every PBR surface and the glossy floor, and it lifts crushed blacks (demo p5 0.11 = reference 0.11). Must run after lights + materials + geometry exist. `?bake=0`, `?bakeint=`.
- **AO quality control**: `?ao=ssao|gtao|none`, `?aomax=`, `?aoradius=`, `?aostrength=`. SSAO's default 2 mm / 8 cm range darkens almost nothing — room-scale AO needs `maxDistance ≈ 0.35`. GTAO (`GTAOPass`) available for higher quality.
- **LED glow ribbons** (`ledGlowTexture`) — additive halo planes around LED strips: a thick glow without raising global bloom (which would blow the room's highlights).
### Changed
- **Camera**: eye-level 1.5 m with a downward pitch and fov 74 (thin ceiling band, sofa in the foreground, rug filling the bottom) — MAE 0.233 → 0.232 with p50 matching the reference; the framing was a bigger lever than any material.
- **City**: mid-tall layer sized to the *visible band* (tops 0–18° above the horizon); a "tall wall" above the band is invisible at a downward pitch.
- **PBR**: darker sofa fabric with visible normal/bump and lower env intensity (0.6), floor clearcoat 0.7 + env 2.0 for room reflections, bigger TV with a dark backing.
### Measured
- AO on/off diff: 7.8% of pixels change >8 (SSAO wide); the old tight range was visually negligible.
- Baked GI: p5 0.11 (matches reference), MAE 0.233 → 0.232 with the camera.
- **Per-shot metric noise in SwiftShader is ±0.03 on p50** — never micro-tune on single shots.

## [0.5.0] - 2026-12-22 — static batching + AO resolution scaling
### Added
- **`src/kit/batch.js`** — `batchGroup(group)` / `batchGroups(scene, names)`: merges a group's static meshes into one mesh per material + shadow flags, baking world transforms into the geometry and preserving the group and material (so `?hide=` and `?hideMat=` still work). Skips meshes with children, skinned/morph geometry, blending-only materials (glass, additive glow) and `renderOrder>0`; alpha-test cutouts (foliage) do merge. **Draw calls 252 → 120 (−52%), meshes 343 → 203** on the demo.
- **SSAO resolution scaling** (`createPost({ ssaoScale })`, `?ssaoscale=`): renders AO at a fraction of the frame and upscales — ~40% cheaper composer at 0.35. Interactive default 0.5, still frames 1.0.
### Changed
- City: reverted the fine-grid facade experiment (20×11 px windows, emissive 4.6, haze 0.16) and added tall close towers, dark foreground silhouettes and a horizon light-pollution glow band — depth instead of a flat wall of dots.
- TV screen brighter with more silhouette structure; less wall spill; warmer sofa key and rug.
### Measured
- Light rig (37 lights, 26 point): only ~10% of the scene pass → kept (consolidating would recompile every program for a small win).
- Batch visual neutrality verified with a control diff: two identical unbatched renders differ by 1.8 mean abs (SwiftShader AA/bloom noise), batched vs unbatched 2.6 — batching is neutral within render noise.

## [0.4.0] - 2026-12-22 — real-time architecture + z-fighting audit
### Added
- **`src/kit/quality.js`** — `createQualityDirector`: renders the cheapest pass while the camera moves (no SSAO/bloom, lower DPR, grade kept so the image does not pop) and settles to **one full-quality still frame** after ~220 ms idle, then stops rendering entirely (render-on-demand for static scenes). `?settle=0` restores the old continuous loop; `?mdpr=`, `?sdpr=`, `?settlems=` tune it.
- **`cacheStaticShadows(renderer)`** — shadow maps render once for a static scene (`shadowMap.autoUpdate=false`), removing the shadow pass from every frame while keeping shadow sampling.
- **`tools/audit.mjs`** — scene audit: draw calls/triangles per group, materials/programs/lights/shadow casters, depth precision at distance, and **coplanar (z-fighting) pairs with raycast visibility**.
- **`tools/zfight.mjs`** — validates coplanar pairs by hiding one mesh and diffing the overlap region: proves which pairs are visibly fighting in a given view.
- **`tools/_zfind.mjs`** — shared in-page coplanar finder (plane bucketing, per-triangle convex clipping, facing-aware).
- **`tools/passcost.mjs`** — measures per-pass frame cost (direct render vs SSAO/bloom/grade, shadow auto-update, light-count cost) in one run.
### Changed
- Shot mode now forces high quality (headless `hardwareConcurrency ≤ 4` was silently disabling SSAO/shadows in every screenshot).
- `?ssao=0` and `?bloom=0` are wired into `createPost`; `?post=0` still renders direct.
- Camera lowered (1.38 m) and re-aimed; ceiling/sofa darkened; city facades denser with mullions and floor slabs; TV spill reduced. Metrics v70: mean RGB 0.240/0.278/0.455 vs ref 0.262/0.293/0.443, MAE 0.240.
### Fixed
- **Z-fighting**: sofa base/cushion tops, ceiling soffit corners, poster plane vs frame face, stair side faces, LED strip faces, picture-frame fronts. 25 coplanar pairs → 9, visible-from-camera pairs → 0 (validated by `zfight.mjs`).

## [0.3.0] - 2026-12-21 — performance pass
### Added
- `tools/perf.mjs`: headless FPS + draw calls/triangles/programs/textures probe (software renderer; use call counts as the optimisation signal).
- Quality tier: `?q=low` disables SSAO + shadows and caps DPR at 1.0; auto-low on coarse pointers / ≤4 cores.
- `?ssao=0` gate for the SSAO pass.
### Changed
- **City merged into a handful of meshes** (buildings per facade palette via `mergeGeometries`, emissive bars/bands/edges with vertex colours, antenna poles, street glow patches): ~300 draws → ~30.
- City meshes no longer cast/receive shadows; directional light shadow disabled (2 shadow-casting lights remain).
- Window/sofa shadow lights retuned; TV screen brightness balanced.
### Performance
- Per-frame draw calls **830 → 557**, triangles **106k → 64k**, first frame **14.7 s → 13.0 s** (software renderer; call counts are the GPU-relevant signal).
- `tools/perf.mjs` bug fixed (accumulated totals → per-frame).

## [0.2.0] - 2026-12-21 — lighting & material pass
### Added
- **SSAO** (`SSAOPass`) + unsharp mask in post; **PBR maps**: procedural fabric normal (from a noise height field) and wood roughness; floor clearcoat 0.5; richer PMREM environment (0.7).
- Shadow-casting cyan window spot + warm sofa key; area lights still don't cast shadows.
- City depth: dark foreground silhouette, light-pollution haze band, more bloom.
- TV halation glow; brighter screen.
- Tools: `shoot.mjs --fast` (480×320, dpr 1) and `FAST=1` in `ab.sh`; Playwright launch fallback (local → global → env).
### Changed
- Camera lowered to 2.0 m with barrel 0.24; plush sofa cushions + warmer fill; TV larger/lower.
- Metrics v60: mean RGB 0.304/0.295/0.436 vs ref 0.262/0.293/0.443, MAE 0.273, p50 0.319.
### Notes
- **WebGPU** evaluated but not switched: the flat look came from missing AO/IBL/normal maps/shadows, not the API. A WebGPURenderer+TSL branch is a future option; WebGL kept for compatibility.

## [0.1.1] - 2026-12-21 — per-asset pass
### Improved
- TV: pure-3D sunset screen redesigned (removed the white sun blob), larger/lower TV (2.5 m, y 0.9), brighter screen; TV region delta improved from 0.161 to 0.082.
- Sofa: taller back/cushions, warmer fill, neutral grey rug; per-asset crop workflow used.
- Camera: fov 74→80 with stronger barrel (0.22) to keep the side assets in frame.
- Stairs moved into the right edge; TV/plant ledge repositioned.
- Tools: Playwright launch fallback (local → global → env), compact region table in `compare.py`, docs/demo refreshed.
### Metrics
- v54: mean RGB 0.307/0.303/0.436 vs ref 0.262/0.293/0.443, MAE 0.268, p50 0.327.

## [0.1.0] - 2026-12-21 — first release
### Added
- Procedural scene modules in `src/kit/`: textures, materials, room shell, furniture, city, post-processing, TV render-target scene, PMREM environment, light rig, index re-exports.
- Neon penthouse demo (`src/demo`) — pure procedural, no AI images: L-sofa/chaise, coffee table with synth, red pouf, rug, TV wall with a pure-3D sunset screen, monitor, bar, posters, floor lamp, plants, floating stairs, LED coves, layered night city with neon signs and highway light trails.
- A/B toolchain in `tools/`: headless screenshot (`shoot.mjs`), compare sheet + metrics (`compare.py`), pixel diff (`pixel-diff.py`), material isolation (`isolate.py`), per-asset crops (`crop.py`), projection helper (`project.mjs`), one-shot `ab.sh`, optional VLM critique (`critique.sh`).
- Docs: `README.md`, `docs/PLAYBOOK.md` (reference-match workflow), `docs/LESSONS.md` (technical lessons), `docs/DEPLOY.md` (static/ZCode Sites).
- Demo result: 49 iterations; mean RGB 0.286/0.315/0.466 vs reference 0.262/0.293/0.443, MAE 0.274, p50 0.341 vs 0.333.

### Notes
- The reference photograph is **not** included (copyright); supply your own for A/B.
- Requires a WebGL2-capable browser. Playwright is optional for the headless tools.
