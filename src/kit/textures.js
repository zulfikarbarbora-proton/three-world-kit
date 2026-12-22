import * as THREE from 'three';

// ---------- helpers ----------
function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
function tex(c, repeatX = 1, repeatY = 1, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function grain(ctx, w, h, amount = 0.06, alpha = 1) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * 255 * amount;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
    d[i + 3] = d[i + 3] * alpha + 255 * (1 - alpha);
  }
  ctx.putImageData(img, 0, 0);
}

// ---------- floor: dark walnut planks ----------
export function woodTexture() {
  const w = 1024, h = 1024, c = canvas(w, h), x = c.getContext('2d');
  const r = rng(7);
  x.fillStyle = '#2a1a12'; x.fillRect(0, 0, w, h);
  const plankH = 128;
  for (let row = 0; row < h / plankH; row++) {
    const base = 30 + r() * 26;
    const tint = r();
    const off = r() * 300;
    for (let seg = -1; seg < 4; seg++) {
      const pw = 260 + r() * 220;
      const px = off + seg * pw;
      const col = `rgb(${base + 12 * tint},${base * 0.62 + 8 * tint},${base * 0.42})`;
      x.fillStyle = col;
      x.fillRect(px, row * plankH, pw - 2, plankH - 1.5);
      // grain
      x.save();
      x.beginPath(); x.rect(px, row * plankH, pw - 2, plankH - 1.5); x.clip();
      for (let g = 0; g < 16; g++) {
        const gy = row * plankH + r() * plankH;
        x.strokeStyle = `rgba(${20 + r() * 30},${10 + r() * 14},${6 + r() * 10},${0.18 + r() * 0.25})`;
        x.lineWidth = 0.6 + r() * 1.6;
        x.beginPath();
        x.moveTo(px, gy);
        for (let t = 0; t <= 1; t += 0.1) {
          x.lineTo(px + t * (pw - 2), gy + Math.sin(t * 9 + g) * 2.5 + (r() - 0.5) * 2);
        }
        x.stroke();
      }
      // sheen band
      const grad = x.createLinearGradient(px, 0, px + pw, 0);
      grad.addColorStop(0, 'rgba(255,205,160,0.03)');
      grad.addColorStop(0.5, 'rgba(255,235,205,0.07)');
      grad.addColorStop(1, 'rgba(0,0,0,0.05)');
      x.fillStyle = grad; x.fillRect(px, row * plankH, pw - 2, plankH - 1.5);
      x.restore();
    }
    // plank seams
    x.fillStyle = 'rgba(0,0,0,0.55)';
    x.fillRect(0, row * plankH + plankH - 2, w, 2);
  }
  grain(x, w, h, 0.045);
  return tex(c, 1, 1);
}

// ---------- rug: woven grey ----------
export function rugTexture() {
  const s = 512, c = canvas(s, s), x = c.getContext('2d');
  const r = rng(21);
  x.fillStyle = '#8d94a6'; x.fillRect(0, 0, s, s);
  for (let i = 0; i < 9000; i++) {
    const v = 120 + r() * 50;
    x.fillStyle = `rgba(${v},${v + 4},${v + 14},0.28)`;
    x.fillRect(r() * s, r() * s, 1 + r() * 3, 1 + r() * 2);
  }
  for (let i = 0; i < 40; i++) {
    x.strokeStyle = `rgba(60,64,76,${0.05 + r() * 0.06})`;
    x.lineWidth = 1 + r() * 2;
    x.beginPath(); x.moveTo(0, r() * s); x.lineTo(s, r() * s); x.stroke();
  }
  grain(x, s, s, 0.05);
  return tex(c, 3, 3);
}

// ---------- fabric bump ----------
export function fabricBump() {
  const s = 256, c = canvas(s, s), x = c.getContext('2d');
  const r = rng(5);
  x.fillStyle = '#808080'; x.fillRect(0, 0, s, s);
  for (let i = 0; i < 6000; i++) {
    const v = 100 + r() * 60;
    x.fillStyle = `rgb(${v},${v},${v})`;
    x.fillRect(r() * s, r() * s, 2, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 6);
  return t;
}

// ---------- posters (procedural art, no AI) ----------
export function posterMountain() {
  const w = 512, h = 720, c = canvas(w, h), x = c.getContext('2d');
  const r = rng(11);
  // sky
  const g = x.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#8f8d86'); g.addColorStop(0.45, '#6f6f6c');
  g.addColorStop(0.62, '#4a4a4b'); g.addColorStop(1, '#111112');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  // sun
  x.fillStyle = 'rgba(245,240,225,0.85)';
  x.beginPath(); x.arc(w * 0.62, h * 0.3, 42, 0, 7); x.fill();
  // ridges
  for (let layer = 0; layer < 4; layer++) {
    const baseY = h * (0.52 + layer * 0.1);
    const shade = 60 + layer * 22;
    x.fillStyle = `rgb(${shade},${shade},${shade + 2})`;
    x.beginPath(); x.moveTo(-10, baseY + 120);
    let px = -10;
    while (px < w + 10) {
      px += 18 + r() * 46;
      const py = baseY - r() * (90 - layer * 14);
      x.lineTo(px, py);
      x.lineTo(px + 22, baseY + 60 - r() * 40);
      px += 30 + r() * 40;
    }
    x.lineTo(w + 10, h + 10); x.lineTo(-10, h + 10); x.closePath(); x.fill();
  }
  // snow caps
  x.fillStyle = 'rgba(230,232,230,0.35)';
  for (let i = 0; i < 60; i++) {
    x.beginPath();
    x.ellipse(r() * w, h * 0.5 + r() * 70, 4 + r() * 16, 1 + r() * 4, 0, 0, 7);
    x.fill();
  }
  grain(x, w, h, 0.09);
  return tex(c, 1, 1);
}

export function posterOrange() {
  const w = 512, h = 720, c = canvas(w, h), x = c.getContext('2d');
  const r = rng(33);
  x.fillStyle = '#e8551c'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#c93c10';
  for (let i = 0; i < 26; i++) x.fillRect(r() * w, r() * h, 6 + r() * 70, 2 + r() * 5);
  // black typographic blocks (abstract, no real words)
  x.fillStyle = '#191311';
  x.fillRect(46, 60, 190, 42);
  x.fillRect(46, 116, 300, 20);
  x.fillRect(46, 150, 120, 20);
  x.fillRect(46, 560, 320, 14);
  x.fillRect(46, 586, 210, 14);
  x.fillRect(46, 612, 260, 14);
  x.save();
  x.translate(w * 0.6, h * 0.5); x.rotate(-0.12);
  x.fillStyle = '#20140f';
  x.font = 'bold 130px "Arial Black", Arial, sans-serif';
  x.textAlign = 'center';
  x.fillText('FREE?', 0, 0);
  x.restore();
  // halftone dots
  x.fillStyle = 'rgba(25,15,10,0.35)';
  for (let yy = 0; yy < 14; yy++) for (let xx = 0; xx < 10; xx++) {
    x.beginPath(); x.arc(60 + xx * 20, 250 + yy * 16, 2.2, 0, 7); x.fill();
  }
  grain(x, w, h, 0.07);
  return tex(c, 1, 1);
}

export function posterAbstract(seed) {
  const w = 256, h = 340, c = canvas(w, h), x = c.getContext('2d');
  const r = rng(seed * 97 + 3);
  const palettes = [
    ['#e9e3d6', '#1d1d22', '#d04a22'],
    ['#142033', '#e0d6bd', '#3f7f8c'],
    ['#efe6dd', '#2a2a2a', '#b8392f'],
    ['#1b2a26', '#e5dcc6', '#c49a4a'],
  ];
  const p = palettes[seed % palettes.length];
  x.fillStyle = p[0]; x.fillRect(0, 0, w, h);
  x.fillStyle = p[1];
  if (seed % 2 === 0) {
    x.beginPath(); x.arc(w * (0.3 + r() * 0.4), h * (0.3 + r() * 0.2), 40 + r() * 50, 0, 7); x.fill();
    x.fillRect(24, h * 0.62, w - 48, 8);
  } else {
    x.beginPath(); x.moveTo(w * 0.2, h * 0.72); x.lineTo(w * 0.5, h * 0.18);
    x.lineTo(w * 0.8, h * 0.72); x.closePath(); x.fill();
  }
  x.fillStyle = p[2];
  x.beginPath(); x.arc(w * (0.2 + r() * 0.6), h * (0.5 + r() * 0.25), 10 + r() * 20, 0, 7); x.fill();
  grain(x, w, h, 0.05);
  return tex(c, 1, 1);
}

// ---------- LED wash gradient
export function ledWashTexture() {
  const w = 256, h = 64, c = canvas(w, h), x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, 'rgba(255,47,158,0.9)');
  g.addColorStop(0.35, 'rgba(255,47,158,0.35)');
  g.addColorStop(1, 'rgba(255,47,158,0)');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- city facades ----------
export function cityFacade(palette, seed, litProb = 0.55) {
  const w = 256, h = 512, c = canvas(w, h), x = c.getContext('2d');
  const r = rng(seed * 131 + 7);
  const cols = ['#ffd9a3', '#ffe9c9', '#8fe8ff', '#ff7ad9', '#6ea8ff', '#c0c8d8', '#ffb066'];
  x.fillStyle = '#04050a'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 700; i++) {
    x.fillStyle = `rgba(${10 + r() * 10},${12 + r() * 10},${20 + r() * 14},0.35)`;
    x.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 3);
  }
  const cw = 20, ch = 11, gapX = 10, gapY = 8;
  const colsN = Math.floor(w / (cw + gapX)), rowsN = Math.floor(h / (ch + gapY));
  for (let j = 0; j < rowsN; j++) {
    const floorDark = r() < 0.2;
    for (let i = 0; i < colsN; i++) {
      const lit = !floorDark && r() < litProb;
      if (!lit) {
        x.fillStyle = `rgba(${10 + r() * 6},${12 + r() * 7},${18 + r() * 9},1)`;
      } else {
        x.globalAlpha = 0.25 + r() * 0.75;
        x.fillStyle = cols[Math.floor(r() * cols.length)];
      }
      x.fillRect(i * (cw + gapX) + gapX * 0.5, j * (ch + gapY) + gapY * 0.5, cw, ch);
      x.globalAlpha = 1;
    }
    x.fillStyle = 'rgba(0,0,0,0.8)';
    x.fillRect(0, j * (ch + gapY), w, 3);
  }
  if (seed % 3 === 0) {
    x.fillStyle = 'rgba(255,60,170,0.3)';
    x.fillRect(w * 0.43, 0, 5, h);
  }
  const t = tex(c, 1, 1);
  t.magFilter = THREE.LinearFilter;
  return t;
}

// ---------- neon signs (3D emissive planes) ----------
export function neonSign(text, colorA = '#ff3fa4', colorB = '#37e6ff', vertical = false) {
  const w = vertical ? 128 : 512, h = vertical ? 512 : 128;
  const c = canvas(w, h), x = c.getContext('2d');
  x.fillStyle = '#07070c'; x.fillRect(0, 0, w, h);
  x.textAlign = 'center'; x.textBaseline = 'middle';
  const chars = vertical ? text.split('') : [text];
  x.font = `bold ${vertical ? 92 : 74}px "Arial Black", Arial, sans-serif`;
  x.shadowBlur = 26;
  if (vertical) {
    chars.forEach((ch, i) => {
      const col = i % 2 ? colorB : colorA;
      x.shadowColor = col; x.fillStyle = col;
      x.fillText(ch, w / 2, 60 + i * (h - 80) / Math.max(1, chars.length - 1));
    });
  } else {
    x.shadowColor = colorA; x.fillStyle = colorA; x.fillText(text, w / 2, h / 2 + 4);
    x.shadowColor = colorB; x.fillStyle = colorB;
    x.globalAlpha = 0.55; x.fillText(text, w / 2 + 3, h / 2 + 7);
    x.globalAlpha = 1;
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// ---------- TV UI (procedural, faint) ----------
export function monitorScreen() {
  const w = 512, h = 320, c = canvas(w, h), x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#0b1220'); g.addColorStop(1, '#060a12');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.strokeStyle = 'rgba(120,200,255,0.25)'; x.lineWidth = 1;
  for (let i = 0; i < 8; i++) { x.beginPath(); x.moveTo(0, 40 + i * 34); x.lineTo(w, 40 + i * 34); x.stroke(); }
  x.fillStyle = 'rgba(255,70,140,0.55)';
  x.fillRect(40, 50, 180, 8); x.fillRect(40, 72, 260, 8);
  x.fillStyle = 'rgba(90,220,255,0.35)';
  for (let i = 0; i < 12; i++) x.fillRect(40 + i * 34, 150, 20, 40 + Math.random() * 80);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- light trail strip for the highway ----------
export function lightTrail() {
  const w = 1024, h = 64, c = canvas(w, h), x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, 'rgba(255,120,40,0)');
  g.addColorStop(0.15, 'rgba(255,150,60,0.9)');
  g.addColorStop(0.5, 'rgba(255,90,40,0.95)');
  g.addColorStop(0.85, 'rgba(255,180,80,0.9)');
  g.addColorStop(1, 'rgba(255,120,40,0)');
  x.fillStyle = g; x.fillRect(0, h * 0.35, w, h * 0.3);
  x.fillStyle = 'rgba(255,240,200,0.9)'; x.fillRect(0, h * 0.45, w, h * 0.1);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

// ---------- plant leaf alpha ----------
export function palmLeaf() {
  const w = 128, h = 512, c = canvas(w, h), x = c.getContext('2d');
  x.clearRect(0, 0, w, h);
  const r = rng(9);
  x.strokeStyle = '#1c3a22'; x.lineWidth = 3;
  x.beginPath(); x.moveTo(w / 2, h); x.quadraticCurveTo(w * 0.42, h * 0.5, w * 0.55, 6); x.stroke();
  for (let i = 0; i < 26; i++) {
    const t = i / 26;
    const y = h - t * (h - 20);
    const len = (1 - t) * 54 + 10;
    x.strokeStyle = `rgba(${26 + r() * 20},${70 + r() * 30},${34 + r() * 18},0.95)`;
    x.lineWidth = 2.5;
    x.beginPath(); x.moveTo(w * 0.5, y);
    x.quadraticCurveTo(w * 0.5 - len * 0.6, y - 14, w * 0.5 - len, y - 26); x.stroke();
    x.beginPath(); x.moveTo(w * 0.5, y);
    x.quadraticCurveTo(w * 0.5 + len * 0.6, y - 14, w * 0.5 + len, y - 26); x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function monsteraLeaf() {
  const s = 256, c = canvas(s, s), x = c.getContext('2d');
  x.clearRect(0, 0, s, s);
  x.fillStyle = '#1e5a2e';
  x.beginPath(); x.ellipse(s * 0.5, s * 0.52, s * 0.42, s * 0.48, 0.15, 0, 7); x.fill();
  // leaf splits
  x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 7; i++) {
    x.save(); x.translate(s * 0.5, s * 0.5); x.rotate(-0.5 + i * 0.22);
    x.fillRect(-s * 0.5, -4 + i * 2, s * 0.55, 9); x.restore();
  }
  x.beginPath(); x.ellipse(s * 0.52, s * 0.5, s * 0.1, s * 0.05, 0.3, 0, 7); x.fill();
  x.globalCompositeOperation = 'source-over';
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- bottle label / misc ----------
export function labelTexture(color) {
  const w = 128, h = 128, c = canvas(w, h), x = c.getContext('2d');
  x.fillStyle = color; x.fillRect(0, 0, w, h);
  x.fillStyle = 'rgba(255,255,255,0.75)';
  x.fillRect(16, 40, 96, 6); x.fillRect(16, 54, 70, 4); x.fillRect(16, 66, 84, 4);
  x.strokeStyle = 'rgba(255,255,255,0.5)'; x.strokeRect(10, 30, 108, 60);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- PBR maps (v0.2 lighting pass) ----------
// Procedural fabric normal map from a smooth noise height field.
export function fabricNormal() {
  const s = 256, c = canvas(s, s), x = c.getContext('2d');
  const r = rng(41);
  x.fillStyle = '#808080'; x.fillRect(0, 0, s, s);
  for (let i = 0; i < 9000; i++) {
    const v = 100 + r() * 56;
    x.fillStyle = `rgb(${v},${v},${v})`;
    x.fillRect(r() * s, r() * s, 1 + r() * 2, 1 + r() * 2);
  }
  const img = x.getImageData(0, 0, s, s);
  const out = x.createImageData(s, s);
  const H = (i, j) => img.data[(((j + s) % s) * s + ((i + s) % s)) * 4] / 255;
  const strength = 2.2;
  for (let j = 0; j < s; j++) {
    for (let i = 0; i < s; i++) {
      const dx = (H(i + 1, j) - H(i - 1, j)) * strength;
      const dy = (H(i, j + 1) - H(i, j - 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const k = (j * s + i) * 4;
      out.data[k] = ((-dx / len) * 0.5 + 0.5) * 255;
      out.data[k + 1] = ((-dy / len) * 0.5 + 0.5) * 255;
      out.data[k + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      out.data[k + 3] = 255;
    }
  }
  x.putImageData(out, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(7, 7);
  t.anisotropy = 8;
  return t;
}

// Wood roughness map: grain and plank seams vary the floor's sheen.
export function woodRoughness() {
  const s = 512, c = canvas(s, s), x = c.getContext('2d');
  const r = rng(63);
  x.fillStyle = 'rgb(150,150,150)'; x.fillRect(0, 0, s, s);
  const plankH = 64;
  for (let row = 0; row < s / plankH; row++) {
    const base = 135 + r() * 30;
    for (let i = 0; i < 9; i++) {
      x.strokeStyle = `rgba(${base + r() * 30},${base + r() * 30},${base + r() * 30},${0.35 + r() * 0.3})`;
      x.lineWidth = 1 + r() * 3;
      x.beginPath();
      const y = row * plankH + r() * plankH;
      x.moveTo(0, y);
      for (let t = 0; t <= 1; t += 0.1) x.lineTo(t * s, y + Math.sin(t * 8 + i) * 2);
      x.stroke();
    }
    x.fillStyle = 'rgba(60,60,60,0.8)';
    x.fillRect(0, row * plankH + plankH - 2, s, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 1);
  t.anisotropy = 8;
  return t;
}

// soft additive ribbon used as a cheap halo around LED strips
export function ledGlowTexture() {
  const c = canvas(64, 256), x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 64, 0);
  g.addColorStop(0, 'rgba(255,47,158,0)');
  g.addColorStop(0.35, 'rgba(255,47,158,0.55)');
  g.addColorStop(0.5, 'rgba(255,120,200,0.95)');
  g.addColorStop(0.65, 'rgba(255,47,158,0.55)');
  g.addColorStop(1, 'rgba(255,47,158,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 256);
  const t = tex(c, 1, 1);
  return t;
}
