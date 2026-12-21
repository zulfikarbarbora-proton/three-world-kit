# Neon Penthouse Demo

The root app of the kit is this demo. It is a fully procedural three.js interior
(no AI images, no photo textures) built to match a reference photograph of a
neon night penthouse.

## Run
```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # dist/
```
A prebuilt copy is in `examples/penthouse/dist/` (serve it with any static server).

## Contents
- Room shell with two glass walls, black mullions, balcony, LED coves, floating stairs.
- L-sofa + low chaise, cushions/pillows/throw, rug, coffee table with a synth,
  red pouf, TV console + a pure-3D sunset screen, monitor, bar with bottles,
  posters, floor lamp, palms/monstera, planter ledge.
- Layered procedural night city: emissive facades, neon signs, crowns/bands,
  highway light trails, distant light fields, haze, mountains.
- ACES + UnrealBloom + a custom barrel-lens/CA/grade pass; PMREM environment;
  cyan window fills, magenta LED accents, warm lamp/TV pools.

## Reference match
The demo was iterated with the kit's A/B tools. Final tonal match vs the
reference: mean RGB 0.286/0.315/0.466 vs 0.262/0.293/0.443, MAE 0.274,
p50 0.341 vs 0.333. It is a stylized procedural interpretation, not a
pixel-exact copy; see `docs/LESSONS.md` for the remaining gaps.

The reference photo is not included in this repository.
