# Changelog

All notable changes to this project are documented here. The format is based on Keep a Changelog, and this project adheres to Semantic Versioning.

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
