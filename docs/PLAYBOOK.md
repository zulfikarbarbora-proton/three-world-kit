# Reference-Match Playbook

How to take a reference photograph and converge a procedural three.js scene on it, with the least wasted effort. Distilled from a 49-iteration interior match.

## 0. Principles
- **Native vision on the main thread.** Every visual critique is done by reading the compare sheet yourself. Sub-agents generally cannot see images; don't delegate visual judgment. Use a VLM (e.g. `z-ai vision`) only as a secondary text critic.
- **One structural change at a time.** Re-render and re-measure after each change. If a change overshoots, revert to the last metrics-good state and change one variable.
- **Metrics + pixels + eyes.** Metrics catch global exposure; pixel sampling localises; native vision judges realism.
- **Budget image reads.** ~20 per round. Use metrics/pixel sampling for routine tuning; spend reads on structural changes and final checks.

## 1. Blocking & camera (highest leverage)
- Build the room shell + major masses + camera before detail.
- Use `tools/project.mjs` to project named points (table, TV, sofa, posters) and sanity-check placement.
- Vertical FOV controls the ceiling band: a narrower vertical FOV + high camera thins the ceiling. The band is set by the far ceiling edge relative to the view centre, not the ceiling material.
- Match the lens: ultra-wide photos need barrel distortion (`uv' = centre + p*(1 - k*r²)`, k 0.12–0.18). Barrel changes exposure — re-measure.

## 2. Tonal match before detail
- Target mean RGB within ~0.02–0.03 and p50 luminance within ~0.05 of the reference.
- Use `tools/compare.py` metrics and the 4×3 region table. Region `d > 0.15` = local problem.
- Warm/cool balance: red is driven by warm lamps/TV/fills; green/blue by city/rect/ambient. Adjust the specific channel, not global exposure.

## 3. Localise errors
- `tools/pixel-diff.py --points ...` at fixed points; print ref vs shot RGB.
- `tools/isolate.py` renders `?hideMat=<name>` per material and ranks which one changes a probe region. This found the "pale ceiling" (bloom haze, not the ceiling material) and the "pale windows" (glass env reflection).
- Use `?hide=<group>` for whole groups.

## 4. Per-asset iteration
- Whole-scene iteration stalls. Crop one asset at a time with `tools/crop.py` (`--box x,y,w,h` in reference pixels) and iterate: sofa → TV → city → ceiling → rug → stairs.
- For each asset: compare crop, list 2–3 concrete fixes (geometry, material, local light), apply, re-crop. Keep the global metrics as a guardrail.

## 5. Lighting lessons
- **Local pools, not flat ambient.** Uniform blue ambient reads as a 3D demo. Use low ambient (0.1–0.3) + window RectAreaLights + a shadow-casting lamp spot + warm TV spill.
- **Bloom haze:** bright LED strips + low bloom threshold white out the ceiling. Keep bloom strength 0.3–0.45 and threshold ≥0.9; dim the LED materials. Diagnose by hiding the ceiling material.
- **Glass as a pale mirror:** high env/opacity washes out the city. Use opacity ~0.05, env ~0.4, clearcoat ~0.3.
- **Ceiling:** dark material + broad magenta LED wash; avoid visible downlights/blown ceiling.
- **Sofa sheen** causes white blobs; keep sheen 0.15–0.25, roughness ~0.97, no point lights inside cushions.
- **City must bloom** (emissive 2.5–5 + bloom) or the room looks flat no matter the interior lights.

## 6. Vision orchestration
- Main thread: read `compare_sheet.jpg` (side + blend + diff) each iteration; crop per asset when needed.
- VLM: use for a text critique when you want a second opinion or to save reads; verify its claims with pixels (it can miss bloom at low res).
- Sub-agents: use for self-contained code edits or tooling, not visual judgment.

## 7. Fast iteration
- `shoot.mjs --fast` (480×320, dpr 1) or `FAST=1 ab.sh` for composition/colour checks; full-res for final. Per-asset crops + `isolate.py` localise issues.
- SSAO/AA is expensive in software (SwiftShader); use dpr 1 while iterating, 1.5–2 on real GPUs.

## 8. Verify & ship
- Screenshot the public URL after deploy and re-run `compare.py`; the deployed render must match local.
- Keep the final compare sheet + metrics in `docs/` for the record.
- Commit/push every micro step; never force push; retry WAF-blocked remotes.


## 9. Real-time architecture: fast while moving, settle when still
Post-processing is usually an order of magnitude more expensive than the scene itself: in this demo the scene renders in ~6 ms while SSAO + bloom costs ~125 ms (software). So do not run the full pipeline continuously:
- **Motion tier:** while the camera moves, skip SSAO/bloom (set `pass.enabled = false`), lower DPR (0.6–0.8) and keep the cheap grade pass so colours do not pop on settle.
- **Settle:** after ~200–250 ms without camera change, render **one** full-quality frame at full/still DPR and stop the rAF loop. Static scenes need no continuous rendering (battery, thermals).
- **Static shadows:** `renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true` renders shadow maps once; every frame still samples them. Call `dirty()` only when lights/objects move.
- **Never change light counts or `shadowMap.enabled` between tiers** — that recompiles every material program (seconds, even on a GPU). Toggling pass `.enabled` is recompile-free.
- **Shot mode must force high quality**: headless reports ≤4 cores, so auto-low silently disabled SSAO/shadows in every screenshot. `?q=high` for stills.
- **Measuring:** headless rAF is ~1 fps and the compositor dominates, so FPS is meaningless in SwiftShader; measure with synchronous render loops (`tools/passcost.mjs`) and use draw calls/triangles as the GPU-relevant signal.
- Expose the director (`window.__app.quality`) and URL switches (`?settle=0`, `?mdpr=`, `?sdpr=`, `?settlems=`) so tooling can force either state.

## 10. Z-fighting: find it before the user does
Coplanar polygons look fine in a still frame and shimmer as soon as the camera moves. Static analysis finds them without a human:
- `tools/audit.mjs` buckets world-space triangles by plane (normal sign preserved — opposite-facing coplanar surfaces cannot fight), clips triangle pairs in the plane, then raycasts to tell whether the overlap is actually the first thing the camera sees.
- `tools/zfight.mjs` proves visibility: render, hide one mesh of the pair, render again, diff the overlap region. Merged meshes make the hide test inconclusive, so skip them.
- Fix with geometry, not `polygonOffset`: inset overlapping boxes, shorten a soffit so corners do not meet, raise a cushion 4 mm, stagger picture frames by <1 mm, use exact `run` for stair steps. Typical culprits: sofa bases/cushion tops, ceiling soffit corners, posters on frame faces, stair side faces, LED strips, frame fronts.
- Depth precision: with near 0.05 and far 900 a 24-bit buffer resolves ~12 mm at 100 m — distant facades need more separation than near-field geometry. Raise near, or use `logarithmicDepthBuffer` for very large scenes.


## 11. Static batching (second biggest draw-call win)
- After merging the city, furniture/room props still cost dozens of draws each: `batchGroup()` merges a group's static meshes per material + shadow flags (geometry baked in group space), preserving `?hide=<group>` and `?hideMat=`. Demo: 252 → 120 calls, 343 → 203 meshes.
- Merge only what is safe: skip children, skinned/morph, `renderOrder>0`, and blending-only materials (`transparent && depthWrite===false` — glass, additive glow rely on sort order). Alpha-test cutouts (foliage) merge fine.
- Share materials when you can: per-call materials (a leaf material per plant) prevent batching; one shared material turned 35 palm draws into 5.
- **Prove neutrality with a control diff**: two identical renders in SwiftShader already differ (~1.8 mean abs, AA/bloom noise). Compare batched-vs-unbatched against unbatched-vs-unbatched, not against zero.
- Batching does not reduce shader compile time (materials are unchanged); it reduces per-frame draw calls and CPU overhead.

## 12. Measuring before cutting lights
- The 37-light rig (26 point lights) measured only ~10% of the scene pass in this scene, so it was kept. Measure with a sustained synchronous render loop (lights on vs key rig only) before consolidating: fewer lights recompiles every material program and can change the tuned look for a small win.
- If a scene really has 100+ lights, consolidate into emissive geometry + a few key lights, and pre-warm both variants (`renderer.compileAsync`) so the tier switch does not stall.


## 13. GI for a static scene: bake the room environment
- Real GI is not available in WebGL; the cheapest convincing approximation for a static interior is a **baked room environment**: `CubeCamera` at the room's centre → `PMREMGenerator.fromCubemap` → `scene.environment`. Every PBR surface then picks up the room's own colours (magenta LED, cyan city, warm lamp) and the glossy floor reflects the room instead of a studio env.
- **Order matters**: bake after lights, materials and geometry exist. Baking before the lights captures an unlit room and everything goes dark.
- Tune `scene.environmentIntensity` (1.25–1.8 typical); combine with a modest ambient/hemisphere for base brightness, because a night room's occluded IBL is dark.
- **AO**: SSAO defaults (min 0.002 / max 0.08) only darken tight contacts. For room-scale contact shadows use `maxDistance ≈ 0.35`, `minDistance ≈ 0.001`; GTAO (`GTAOPass`) is the higher-quality option. Prove AO is doing something with an on/off diff (report % pixels changed) — do not trust the eye at low res.
- **Region table beats the mean**: mean RGB hides opposite errors. The 4×3 region table pinpointed "city through the window too dark and cyan-deficient" while "sofa/floor too bright and blue" — different fixes, both invisible in the global mean.
- **Camera framing math**: the visible ceiling band is set by height/pitch/fov — the top of frame hits the ceiling at `h / tan(topAngle)`. For a thin band like the reference: eye-level 1.5 m, target at floor level ~4 m ahead (pitch ~19–24° down), fov 74. This one change was worth more than any material tweak.
- **City layers must be sized to the visible band**: at a downward pitch only towers whose tops land within ~0–18° above the horizon are seen; a "very tall wall" above that band is invisible. Add a mid-tall layer (tops 105–160 m at 95–155 m distance).


## 14. Higher-fidelity meshes via sculta (CSG, no AI images)
- [sculta](https://github.com/wrong-nebula/sculta) is a ~1.7 MB pure-Rust CSG engine with a declarative pipe language and ~15 ms eval; `npm i sculta-3d` gives `evalPipe`/`exportMesh`/`renderPng` (WASM). It replaces headless Blender for agents and exports `.glb` (Y-up, metres).
- Pipeline: write the model as a `.sculpta` script (bevelled boxes, `move()`, list comprehensions for cushion arrays, `mat()` per part) → `npx -y sculta-3d eval --strict --scene --out public/sofa.glb --render preview.png --view iso < model.sculpta` → load with `loadSculptedAsset()` and **re-skin with kit materials** (the GLB's baked PBR factors would bypass the tuned GI/AO pipeline).
- Gotchas learned: `at=` is a *primitive* kwarg — placement of a derived part is `| move(x,y,z)`; `--scene` is required for multi-part export; GLB geometry renders nothing if you assign a material **array** to a non-grouped mesh; sculta is Z-up and glTF is Y-up — the demo uses the cyclic map (x,y,z)→(y,z,x) via a quaternion.
- **Async assets vs screenshots**: shot mode renders 4 frames then stops — gate the render on the load promise (`window.__sofaReady`) or the asset appears in some shots and not others (a heisenbug that looks like "randomly missing furniture").
- Keep a procedural fallback: `loadSculptedAsset` resolves `null` on failure; build the fallback mesh then.
