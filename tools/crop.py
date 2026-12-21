#!/usr/bin/env python3
"""Per-asset crop comparison: reference vs render, plus blend and diff.

Iterate on one asset at a time (sofa, TV, city, ceiling...) instead of the
whole frame. Boxes are in reference-image pixels.

Example:
  python3 tools/crop.py --ref ref.jpg --shot shots/v49.png \
      --box 0,250,470,240 --box 560,150,175,200 --label sofa_tv --out shots/crops
"""
import argparse, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageChops

FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
FONT_S = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'

def label(img, text, sub=''):
    img = img.copy()
    d = ImageDraw.Draw(img)
    try:
        f = ImageFont.truetype(FONT, 16)
        fs = ImageFont.truetype(FONT_S, 12)
    except Exception:
        f = fs = ImageFont.load_default()
    d.rectangle([0, 0, 220, 40], fill=(0, 0, 0))
    d.text((8, 6), text, fill=(255, 255, 255), font=f)
    if sub:
        d.text((8, 24), sub, fill=(190, 190, 200), font=fs)
    return img

ap = argparse.ArgumentParser()
ap.add_argument('--ref', required=True)
ap.add_argument('--shot', required=True)
ap.add_argument('--box', action='append', required=True, help='x,y,w,h in reference pixels (repeatable)')
ap.add_argument('--out', default='shots/crops')
ap.add_argument('--label', default='asset')
ap.add_argument('--scale', type=int, default=2)
a = ap.parse_args()
os.makedirs(a.out, exist_ok=True)

ref = Image.open(a.ref).convert('RGB')
shot = Image.open(a.shot).convert('RGB').resize(ref.size, Image.LANCZOS)

for i, spec in enumerate(a.box):
    x, y, w, h = [int(v) for v in spec.split(',')]
    rc = ref.crop((x, y, x + w, y + h))
    sc = shot.crop((x, y, x + w, y + h))
    rc = rc.resize((w * a.scale, h * a.scale), Image.LANCZOS)
    sc = sc.resize((w * a.scale, h * a.scale), Image.LANCZOS)
    blend = Image.blend(rc, sc, 0.5)
    diff = ImageChops.difference(rc, sc)
    diff = Image.eval(diff, lambda v: min(255, int(v * 2.2)))
    W, H = rc.size
    sheet = Image.new('RGB', (W * 2 + 8, H * 2 + 8), (10, 10, 14))
    sheet.paste(label(rc, f'REF {x},{y},{w},{h}'), (0, 0))
    sheet.paste(label(sc, f'{a.label.upper()} {i}'), (W + 8, 0))
    sheet.paste(label(blend, '50% BLEND'), (0, H + 8))
    sheet.paste(label(diff, 'DIFF x2.2'), (W + 8, H + 8))
    name = os.path.join(a.out, f'{a.label}_{i}_{x}_{y}.jpg')
    sheet.save(name, quality=88)
    ra = np.asarray(rc).astype(np.float32) / 255.0
    sa = np.asarray(sc).astype(np.float32) / 255.0
    print(f'{name}  ref {np.round(ra.reshape(-1,3).mean(0),3).tolist()}  shot {np.round(sa.reshape(-1,3).mean(0),3).tolist()}  d {float(np.abs(ra-sa).mean()):.3f}')
