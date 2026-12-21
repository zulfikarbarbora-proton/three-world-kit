#!/usr/bin/env python3
"""Pixel-level diff between a reference and a render.

Prints RGB at named points and/or a regular grid. Use it to localise
"which layer is too bright/dark" before changing lights or materials.

Examples:
  python3 tools/pixel-diff.py --ref ref.jpg --shot shots/v49.png --grid 6x4
  python3 tools/pixel-diff.py --ref ref.jpg --shot shots/v49.png --points "40,40;360,300;680,300" --out shots/pixels.json
"""
import argparse, json
import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('--ref', required=True)
ap.add_argument('--shot', required=True)
ap.add_argument('--grid', default='4x3', help='COLSxROWS sampled on a regular grid')
ap.add_argument('--points', default='', help='semicolon-separated x,y points in reference pixels')
ap.add_argument('--out', default='')
a = ap.parse_args()

ref = Image.open(a.ref).convert('RGB')
shot = Image.open(a.shot).convert('RGB').resize(ref.size, Image.LANCZOS)
W, H = ref.size

cols, rows = [int(x) for x in a.grid.lower().split('x')]
pts = []
for j in range(rows):
    for i in range(cols):
        pts.append((f'grid{i},{j}', int((i + 0.5) * W / cols), int((j + 0.5) * H / rows)))
for spec in [s for s in a.points.split(';') if s.strip()]:
    x, y = [int(v) for v in spec.split(',')]
    pts.append((f'pt{x},{y}', x, y))

out = []
print(f'{"name":>10}  {"xy":>10}  {"ref RGB":<16} {"shot RGB":<16}  delta')
for name, x, y in pts:
    r, s = ref.getpixel((x, y)), shot.getpixel((x, y))
    d = round(float(np.abs(np.array(r) - np.array(s)).mean() / 255.0), 3)
    out.append({'name': name, 'x': x, 'y': y, 'ref': list(r), 'shot': list(s), 'd': d})
    print(f'{name:>10}  {str((x,y)):>10}  {str(r):<16} {str(s):<16}  {d:.3f}')

if a.out:
    with open(a.out, 'w') as f:
        json.dump(out, f, indent=1)
    print('wrote', a.out)
