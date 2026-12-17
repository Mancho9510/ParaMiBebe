'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { PNG } = require('pngjs');

const SRC_DIR = path.join(process.cwd(), 'public', 'illustrations');
const DEST_DIR = path.join(SRC_DIR, 'girl');

function rgbToHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h *= 60;
  }
  return [h, s, l];
}

function hue2rgb(p, q, t) {
  if (t < 0) t += 1;
  if (t > 1) t -= 1;
  if (t < 1 / 6) return p + (q - p) * 6 * t;
  if (t < 1 / 2) return q;
  if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
  return p;
}

function hslToRgb(h, s, l) {
  const hNorm = (((h % 360) + 360) % 360) / 360;
  let r;
  let g;
  let b;
  if (s === 0) {
    r = g = b = l;
  } else {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, hNorm + 1 / 3);
    g = hue2rgb(p, q, hNorm);
    b = hue2rgb(p, q, hNorm - 1 / 3);
  }
  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

function recolorBlueToBlush(buffer) {
  const png = PNG.sync.read(buffer);
  const { data } = png;

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 8) continue;

    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    const [h, s, l] = rgbToHsl(r, g, b);

    // Transformar únicamente tonos celestes / azules manteniendo blancos, madera, piel y dorado intactos
    if (h >= 172 && h <= 258 && s >= 0.075) {
      // Mapeo suave de celeste (205°) hacia rosa acuarela (340°)
      const offset = (h - 205) * 0.25;
      const targetHue = 340 + offset;
      const targetSat = Math.min(0.78, s * 1.06);
      const targetLight = l;
      const [nr, ng, nb] = hslToRgb(targetHue, targetSat, targetLight);
      data[i] = nr;
      data[i + 1] = ng;
      data[i + 2] = nb;
    } else if (h >= 165 && h < 172 && s >= 0.12) {
      // Transición suave turquesa -> lavanda/blush
      const [nr, ng, nb] = hslToRgb(330, s * 0.9, l);
      data[i] = nr;
      data[i + 1] = ng;
      data[i + 2] = nb;
    }
  }

  return PNG.sync.write(png);
}

function processDir(srcDir, destDir) {
  fs.mkdirSync(destDir, { recursive: true });
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  let count = 0;

  for (const entry of entries) {
    if (entry.name === 'girl') continue;
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);

    if (entry.isDirectory()) {
      count += processDir(srcPath, destPath);
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.png')) {
      const inputBuf = fs.readFileSync(srcPath);
      const outBuf = recolorBlueToBlush(inputBuf);
      fs.writeFileSync(destPath, outBuf);
      count += 1;
      console.log(`Generated: ${path.relative(process.cwd(), destPath)}`);
    }
  }
  return count;
}

const total = processDir(SRC_DIR, DEST_DIR);
console.log(`Done. Generated ${total} girl-theme PNG illustrations.`);
