#!/usr/bin/env python3
"""Isolate which material/group is responsible for a bright/dark region.

The app must expose `?hideMat=<name>` (hides meshes with that material) and/or
`?hide=<groupName>`. For each candidate it renders with that layer hidden,
samples a probe region, and ranks the changes vs the baseline.

Example:
  python3 tools/isolate.py --url "http://localhost:3000/?shot=1" \
      --materials glass,wall,ceiling,frame --probe 40,40,184,163 --out shots/iso
"""
import argparse, os, subprocess, tempfile
import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('--url', default='http://localhost:3000/?shot=1')
ap.add_argument('--materials', default='glass,balconyGlass,wall,ceiling,frame,floor,rug,sofa')
ap.add_argument('--groups', default='', help='comma-separated ?hide= group names')
ap.add_argument('--probe', default='', help='x,y,w,h region in the screenshot (default: full)')
ap.add_argument('--out', default='shots/isolate')
ap.add_argument('--w', type=int, default=735)
ap.add_argument('--h', type=int, default=490)
a = ap.parse_args()
os.makedirs(a.out, exist_ok=True)
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def render(url, path):
    subprocess.run(['node', os.path.join(root, 'tools', 'shoot.mjs'),
                    '--url', url, '--out', path, '--w', str(a.w), '--h', str(a.h)],
                   check=True, cwd=root, stdout=subprocess.DEVNULL)

def mean_rgb(path):
    im = Image.open(path).convert('RGB').resize((a.w, a.h), Image.LANCZOS)
    if a.probe:
        x, y, w, h = [int(v) for v in a.probe.split(',')]
        im = im.crop((x, y, x + w, y + h))
    arr = np.asarray(im).astype(np.float32) / 255.0
    return arr.reshape(-1, 3).mean(0)

base = os.path.join(a.out, 'baseline.png')
render(a.url, base)
b = mean_rgb(base)
print(f'baseline {np.round(b,3).tolist()}')

cands = [('mat', m) for m in a.materials.split(',') if m] + [('grp', g) for g in a.groups.split(',') if g]
rows = []
for kind, name in cands:
    sep = '&' if '?' in a.url else '?'
    if kind == 'mat':
        url = f'{a.url}{sep}hideMat={name}'
    else:
        url = f'{a.url}{sep}hide={name}'
    path = os.path.join(a.out, f'{kind}_{name}.png')
    try:
        render(url, path)
        m = mean_rgb(path)
        d = float(np.abs(m - b).mean())
        rows.append((d, kind, name, m, path))
        print(f'{kind}:{name:<14} {np.round(m,3).tolist()}  delta {d:.4f}')
    except Exception as e:
        print(f'{kind}:{name} FAILED: {e}')

rows.sort(reverse=True)
print('\nRanked by effect on the probe:')
for d, kind, name, m, path in rows:
    print(f'  {d:.4f}  {kind}:{name:<14} {np.round(m,3).tolist()}')
if rows:
    print(f'\nMost responsible: {rows[0][1]}:{rows[0][2]} ({rows[0][4]})')
