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
