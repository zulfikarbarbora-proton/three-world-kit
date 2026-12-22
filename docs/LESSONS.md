# Technical Lessons

Patterns and pitfalls from building the neon penthouse demo. These are the things that are not obvious from the three.js docs.

## Scene & materials
- **Soft goods:** `RoundedBoxGeometry` for sofa/cushions/pouf; `LatheGeometry` for the pouf profile (close the top with a near-zero radius or it reads as a bowl); `ExtrudeGeometry` from a rounded-rect `Shape` for rug/table tops; a displaced `PlaneGeometry` for throw blankets.
- **Fabric:** `MeshPhysicalMaterial` with sheen 0.15–0.25, sheenColor cool grey, roughness ~0.97, a fabric bump map. Higher sheen + point lights inside cushions = white blobs.
- **Glass:** transparent `MeshPhysicalMaterial`, opacity ~0.05, envMapIntensity ~0.4, clearcoat ~0.3, `depthWrite: false`, `renderOrder` after the city. High env/opacity turns windows into pale mirrors and hides the city.
- **Environment:** PMREM from a hand-built scene (dark background + coloured emissive panels) gives coloured reflections without shipping an HDR. `scene.environmentIntensity` 0.4–0.7.
- **Canvas textures:** wood, rug, posters, city facades, neon signs, leaves. Use `SRGBColorSpace` for colour maps; `LinearSRGBColorSpace` for render-target textures.

## Lighting
- **Avoid a flat ambient.** Low ambient (0.1–0.3) + window RectAreaLights (cyan) + magenta LED points + a warm shadow-casting lamp spot + warm TV spill. Local pools and falloff read as a photo; uniform blue flood reads as a 3D demo.
- **Bloom haze:** bright LED strips + low bloom threshold white out the whole ceiling. Keep bloom strength 0.3–0.45, threshold ≥0.9, and dim the LED materials. Diagnose by hiding the ceiling material — if the white persists, it's bloom, not the ceiling.
- **Ceiling:** dark material (near 0x0e0c14) + a broad additive magenta wash; avoid visible downlights and blown ceilings.
- **Warm/cool balance:** red mean is driven by lamp/TV/warm fills; green/blue by city/rect/ambient. Adjust the specific channel, not global exposure.

## Camera & lens
- Vertical FOV controls the ceiling band: narrower vertical FOV (e.g. 74° instead of 82°) + a high camera thins the ceiling. The band is set by the far ceiling edge relative to the view centre, not the ceiling material.
- Ultra-wide photos need barrel distortion (`uv' = centre + p*(1 - k*r²)`, k 0.12–0.18). Barrel changes exposure — re-measure metrics.
- Use `tools/project.mjs` to project named points before blaming the camera.

## City
- Layer: distant light-field planes (canvas dots, additive) → far silhouette ring → mid towers with emissive facade textures → near towers with larger windows → a close dark tower framing a window.
- Facade texture: dark base, larger windows (e.g. 20×11 px with gaps), random lit/unlit floors, a few dark/bright bands; clone per building and vary repeat/offset. Emissive intensity 2.5–5 + bloom.
- Add neon: horizontal bands, vertical edge strips, rooftop crowns, antennas with red lights, billboard planes with canvas neon text, orange highway light-trail ribbons, warm/cool haze planes, `FogExp2`.
- Sky: shader gradient dark navy → magenta horizon → warm glow; mountains as a jagged ring.
- Dark foreground towers can block the city and make it too dark — remove them if the windows lose their cyan.

## Pure-3D screens
- Render a mini scene (sky shader + sun + silhouettes + water) to a `WebGLRenderTarget` and map it on the TV; `target.texture.colorSpace = LinearSRGBColorSpace`. Tint/warm the screen material; keep it as a focal light (add a warm RectAreaLight spill).

## Post
- `EffectComposer`: RenderPass → `UnrealBloomPass` → custom `ShaderPass` (barrel, chromatic aberration, contrast/saturation, split-tone lift/tint, vignette, grain) → `OutputPass`. ACES tone mapping, exposure 0.9–1.1.
- Keep the grade subtle; the scene lighting should do the work.

## Performance & deploy
- 1 MB JS / ~303 KB gzip; many lights are the main cost. Cap DPR (1.5–1.6), limit shadow-casting lights to 1–2, keep the city emissive-only.
- Static build needs no runtime deps; ship `dist/` with a zero-dep static server. See `docs/DEPLOY.md`.

## Per-asset iteration (v50–v54)
- **TV:** the mini-scene sun was a white blob (large radius × additive glow). Fix: a small orange sun, lower silhouettes, brighter sky/water, warm screen material. Place the TV with `project.mjs` + per-asset `crop.py` (it was too far left/high).
- **Sofa:** blue cast from cool fills; warm locally (lamp/rect) rather than changing the material. Per-asset crops are the right unit of work.
- **Camera:** fov 74 cropped the posters/stairs; fov 80 + barrel 0.22 keeps the side assets but thickens the ceiling. Check both with `project.mjs`.
- **Warm/cool:** red mean +0.045 from warm lights; reduce one variable at a time.

## Lighting/material pass (v0.2.0)
- **SSAO + unsharp mask** add contact depth and crispness; the cost is high in software — iterate at dpr 1 / 480×320 and render final at 2×.
- **Procedural PBR maps:** fabric normal from a noise height field, wood roughness from grain/planks; floor clearcoat 0.5; env 0.7. Small maps, big realism gain.
- **Shadows:** a cyan window SpotLight with shadows + a warm sofa key; area lights don't cast shadows. A too-strong cyan window spot washes the sofa blue — reduce it and warm locally.
- **WebGPU:** considered, not switched in v0.2.0. The flat look was missing AO/IBL/normal maps/shadows, not the API. `WebGPURenderer`+TSL would allow custom lighting but requires porting the composer and has narrower support. Keep WebGL; revisit as a branch.

## Performance pass (v0.3.0)
- **Draw calls are the hot path**, not triangles: the city was ~300 meshes (buildings + neon bars + patches); merging per facade palette (`BufferGeometryUtils.mergeGeometries`) with per-building UV scaling baked into the geometry cut it to ~30 meshes. Per-frame calls 830 → 557, tris 106k → 64k.
- **Shadow passes multiply draws**: every shadow-casting light renders all castShadow meshes. City meshes never need shadows; the directional shadow was negligible — only two spotlights cast shadows now.
- **SSAO doubles/triples scene passes**: gate it (`?ssao=0`) and ship a quality tier (`?q=low`: no SSAO, no shadows, DPR 1) with auto-detect for coarse pointers / ≤4 cores.
- **Measure with `tools/perf.mjs`** (headless): FPS + calls/tris/programs/textures. Careful: with `info.autoReset=false` you must `reset()` per frame or you read accumulated totals.
- **First-frame cost** is dominated by shader compile (~13 s in software; far less on GPUs). 48–50 programs is normal for a scene this size; fewer materials = fewer programs.
- **WebGPU** remains a future branch; the API switch is not the bottleneck.

## Iteration pitfalls
- **Oscillation:** after any lighting change, compare region means; if it overshoots, revert to the last metrics-good state and change one variable.
- **Image budget:** ~20 reads per round; use metrics/pixel sampling for routine tuning.
- **VLM limits:** a text VLM can miss bloom at low res and hallucinate "no bloom"; verify with pixels.
- **Sub-agents can't see images:** keep visual judgment on the main thread.


## Real-time architecture + z-fighting (v0.4.0)
- **Post is the hot path, not geometry**: scene ~6 ms vs composer ~125 ms (SwiftShader, 480×320). Skip SSAO/bloom while moving; settle to one full frame when still; stop rendering when idle.
- **Render-on-demand** is the biggest win for static scenes: no rAF loop at all when nothing changes. Restart it on `controls` change/resize.
- **Static shadow caching** (`shadowMap.autoUpdate=false`) removes the shadow pass from every frame at zero visual cost — the maps are still sampled.
- **Program recompiles are the hidden cost**: changing light counts or `shadowMap.enabled` recompiles every material program. Keep lights/shadows constant across quality tiers; toggle passes only.
- **Headless auto-low trap**: `hardwareConcurrency ≤ 4` made every screenshot low quality (no SSAO/shadows) — force high quality in shot mode.
- **Headless FPS is a lie**: rAF is ~1 fps and compositing dominates in SwiftShader; measure synchronous render loops, not rAF FPS.
- **Coplanar pairs**: 25 found by static analysis (sofa 0.30 m², ceiling soffit corners 0.10 m², poster 0.03 m², stairs, LED, frames); after geometry fixes 9 remain, 0 visible from the camera (hide/diff validated). Fix with insets/offsets of 1–4 mm, never with `polygonOffset`.
- **Blind flicker detection (sub-pixel jitter + diff) does not work**: a pan moves every pixel and textured surfaces change everywhere. Use geometry + visibility instead.


## Static batching + AO scale (v0.5.0)
- **Batch the props**: after the city merge, the sofa/table/art/bar/palms were still ~130 draws; `batchGroup` per material+shadow flags cut the whole scene to 120 calls. Biggest remaining cost is now the city (23) and transparent surfaces (glass/bottles), which must keep their sort order.
- **Per-call materials kill batching**: leaf materials created inside `palm()` made every leaf its own draw; one shared material per species fixed it (35 → 5).
- **Verify with a control**: SwiftShader renders are non-deterministic (~1.8 mean abs between identical shots). Always diff against a control render, or you will chase phantom "batching artifacts".
- **AO resolution scale** (`ssaoScale 0.35–0.5`) is a cheap ~40% composer win; keep 1.0 for final stills.
- **Camera changes can make a city look worse without touching it**: a lower/level camera sees a thinner city band and more sky. Diagnose framing before re-tuning materials — that was the real cause of the "city got worse" regression.
- **Fine-grid facades backfire**: mullion + slab lines on the facade texture turned dense lit windows into a flat panel at distance (moiré). Bright, sparse-ish windows + emissive bloom + foreground silhouettes + a horizon glow band read as a city.


## Baked GI, AO control, lighting audit (v0.6.0)
- **Baked room env is the single biggest lighting win**: p5 (crushed blacks) went 0.09 → 0.11 = reference; colour bleed appears on every material. Bake after lights/materials/geometry.
- **AO was effectively off**: SSAO 2 mm/8 cm range is invisible; widen to 0.35 m. Verify with an on/off diff (7.8% of pixels changed) rather than by eye.
- **Global metrics lie locally**: mean RGB 0.249/0.283/0.454 looked "fine" while the region table showed the window city at 0.13 green vs the reference 0.48 and the sofa/floor 0.45 green vs 0.14. Fix per-region, not per-image.
- **Framing beats materials**: eye-level 1.5 m with a ~20° downward pitch thinned the ceiling band and put the sofa in the foreground — MAE improved more than any material change.
- **SwiftShader per-shot noise**: p50 varies ±0.03 between identical renders. Never micro-tune on a single shot; use region means and control diffs.
- **Tall towers can be invisible**: at a downward pitch, towers taller than ~18° above the horizon fall outside the frame; size skyline layers to the visible band.


## sculta pipeline + TV wall (v0.7.0)
- **CSG furniture is cheap and watertight**: a 10-cushion L-sofa with bevels exports a 68 KB GLB in ~15 ms; `renderPng` gives an instant studio preview so you validate the shape *before* loading it into the scene.
- **Keep kit materials on imported geometry** — the GLB's baked PBR factors bypass the baked-GI/AO look; re-skin by part name.
- **(x,y,z) → (y,z,x)** is the mapping for sculta Z-up → three Y-up with the back facing -X; it is a rotation (det +1), not a mirror — if your L-sofa's chaise ends up on the wrong side, you picked the mirror, and no Y-rotation will fix it.
- **Material arrays render nothing** on non-grouped geometry: assign a single material unless the geometry has groups.
- **Gate screenshot rendering on async assets** or furniture randomly vanishes between shots.
- **TV wall**: a bright wall behind a screen kills the TV read — darken the wall, dim its LED wash, and make the screen content a *city* (lit windows + water streak), not a sky gradient.
