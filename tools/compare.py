#!/usr/bin/env python3
"""A/B compare: side-by-side, 50% blend, diff, and region colour metrics.

Usage:
  python3 tools/compare.py --ref reference.jpg --shot render.png --out shots --label v12
Outputs: compare_side.jpg, compare_blend.jpg, compare_sheet.jpg, metrics.json
"""
import argparse, json, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageChops

FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
FONT_S = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'

def label(img, text, sub=''):
    img = img.copy()
    d = ImageDraw.Draw(img)
    try:
        f = ImageFont.truetype(FONT, 18)
        fs = ImageFont.truetype(FONT_S, 13)
    except Exception:
        f = fs = ImageFont.load_default()
    d.rectangle([0, 0, 260, 46], fill=(0, 0, 0))
    d.text((10, 8), text, fill=(255, 255, 255), font=f)
    if sub:
        d.text((10, 28), sub, fill=(190, 190, 200), font=fs)
    return img

def edges(a):
    g = a.mean(2)
    gx = np.zeros_like(g); gy = np.zeros_like(g)
    gx[:, 1:-1] = g[:, 2:] - g[:, :-2]
    gy[1:-1, :] = g[2:, :] - g[:-2, :]
    return np.hypot(gx, gy)

ap = argparse.ArgumentParser()
ap.add_argument('--ref', required=True)
ap.add_argument('--shot', required=True)
ap.add_argument('--out', default='shots')
ap.add_argument('--label', default='render')
a = ap.parse_args()
os.makedirs(a.out, exist_ok=True)

ref = Image.open(a.ref).convert('RGB')
shot = Image.open(a.shot).convert('RGB').resize(ref.size, Image.LANCZOS)
W, H = ref.size

side = Image.new('RGB', (W * 2 + 8, H), (10, 10, 14))
side.paste(label(ref, 'REFERENCE', os.path.basename(a.ref)), (0, 0))
side.paste(label(shot, a.label.upper(), 'three.js'), (W + 8, 0))
side.save(os.path.join(a.out, 'compare_side.jpg'), quality=88)

blend = Image.blend(ref, shot, 0.5)
blend.save(os.path.join(a.out, 'compare_blend.jpg'), quality=88)

diff = ImageChops.difference(ref, shot)
diff = Image.eval(diff, lambda v: min(255, int(v * 2.2)))

sheet = Image.new('RGB', (W * 2 + 8, H * 2 + 8), (10, 10, 14))
sheet.paste(label(ref, 'REFERENCE', os.path.basename(a.ref)), (0, 0))
sheet.paste(label(shot, a.label.upper(), 'three.js'), (W + 8, 0))
sheet.paste(label(blend, '50% BLEND', 'alignment check'), (0, H + 8))
sheet.paste(label(diff, 'DIFF x2.2', 'colour/geometry mismatch'), (W + 8, H + 8))
sheet.save(os.path.join(a.out, 'compare_sheet.jpg'), quality=86)

ra = np.asarray(ref).astype(np.float32) / 255.0
sa = np.asarray(shot).astype(np.float32) / 255.0
m = {}
m['mean_ref'] = np.round(ra.reshape(-1, 3).mean(0), 3).tolist()
m['mean_shot'] = np.round(sa.reshape(-1, 3).mean(0), 3).tolist()
m['mae'] = round(float(np.abs(ra - sa).mean()), 4)
m['lum_ref'] = np.round(np.percentile(ra.mean(2), [5, 50, 95]), 3).tolist()
m['lum_shot'] = np.round(np.percentile(sa.mean(2), [5, 50, 95]), 3).tolist()
regions = []
for j in range(3):
    for i in range(4):
        y0, y1 = int(H * j / 3), int(H * (j + 1) / 3)
        x0, x1 = int(W * i / 4), int(W * (i + 1) / 4)
        rr = ra[y0:y1, x0:x1].reshape(-1, 3).mean(0)
        ss = sa[y0:y1, x0:x1].reshape(-1, 3).mean(0)
        regions.append({'cell': f'{i},{j}', 'ref': np.round(rr, 3).tolist(),
                        'shot': np.round(ss, 3).tolist(), 'd': round(float(np.abs(rr - ss).mean()), 3)})
m['regions'] = regions
er, es = edges(ra), edges(sa)
m['edge_corr'] = round(float(np.corrcoef(er.ravel(), es.ravel())[0, 1]), 3)
with open(os.path.join(a.out, 'metrics.json'), 'w') as f:
    json.dump(m, f, indent=1)

print(f"mean ref {m['mean_ref']}  shot {m['mean_shot']}  MAE {m['mae']}")
print(f"lum p5/p50/p95 ref {m['lum_ref']}  shot {m['lum_shot']}  edge_corr {m['edge_corr']}")
print('region (col,row)  ref RGB            shot RGB           delta')
for r in regions:
    print(f"  {r['cell']:>5}  {str(r['ref']):<18} {str(r['shot']):<18} {r['d']:.3f}")
print('wrote', os.path.join(a.out, 'compare_sheet.jpg'))
