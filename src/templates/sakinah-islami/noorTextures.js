import * as THREE from 'three';

export const NOOR_PALETTE = Object.freeze({
  ivoryCream: '#F8F5ED',
  softSage: '#C8D8CE',
  pastelMint: '#DDE9E1',
  champagneGold: '#CDB88C',
  softBeige: '#EDE3D3',
  blushPink: '#EBD7D2',
  mutedEmerald: '#48695D',
  pearlWhite: '#FFFCF5',
  warmBronze: '#9E8860',
  skyTop: '#DDE9E1',
  skyMid: '#EFECE3',
  skyHorizon: '#F8F3E8',
});

function createCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function finalizeTexture(canvas, { repeatX = 1, repeatY = 1, isColor = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (repeatX > 1 || repeatY > 1) tex.repeat.set(repeatX, repeatY);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Veined Ivory & Pearl Marble floor texture with soft champagne-gold architectural border inlay.
 */
export function createMarbleFloorTexture() {
  const size = 512;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = NOOR_PALETTE.ivoryCream;
  ctx.fillRect(0, 0, size, size);

  // Warm soft stone clouding
  for (let i = 0; i < 18; i += 1) {
    const x = ((i * 137) % size);
    const y = ((i * 211) % size);
    const r = 90 + (i % 4) * 45;
    const grad = ctx.createRadialGradient(x, y, 8, x, y, r);
    grad.addColorStop(0, i % 2 === 0 ? 'rgba(237, 227, 211, 0.34)' : 'rgba(221, 233, 225, 0.16)');
    grad.addColorStop(1, 'rgba(248, 245, 237, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  // Delicate organic marble veining
  ctx.lineCap = 'round';
  for (let v = 0; v < 14; v += 1) {
    ctx.beginPath();
    let x = (v * 67) % size;
    let y = (v * 31) % size;
    ctx.moveTo(x, y);
    for (let step = 0; step < 6; step += 1) {
      x += 34 + Math.sin(v * 2.1 + step) * 28;
      y += 28 + Math.cos(v * 1.4 + step * 0.9) * 22;
      ctx.quadraticCurveTo(x - 14, y - 8, x, y);
    }
    ctx.strokeStyle = v % 3 === 0 ? 'rgba(205, 184, 140, 0.22)' : 'rgba(175, 168, 152, 0.16)';
    ctx.lineWidth = v % 3 === 0 ? 1.5 : 1.0;
    ctx.stroke();
  }

  // Refined tile seam + subtle champagne gold diamond inlay at intersections
  ctx.strokeStyle = 'rgba(205, 184, 140, 0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, size - 2, size - 2);
  ctx.strokeStyle = 'rgba(205, 184, 140, 0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(14, 14, size - 28, size - 28);

  return finalizeTexture(canvas, { repeatX: 12, repeatY: 16, isColor: true });
}

/**
 * Pastel Islamic geometric wall stucco texture (soft Ottoman/Moroccan lattice relief).
 * Supports Ivory, Sage, and Blush room variants.
 */
export function createIslamicWallTexture({
  baseColor = NOOR_PALETTE.ivoryCream,
  lineColor = 'rgba(205, 184, 140, 0.26)',
  accentTint = 'rgba(200, 216, 206, 0.14)',
  repeatX = 4,
  repeatY = 2,
} = {}) {
  const size = 512;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  // Gentle plaster warmth gradient
  const plaster = ctx.createLinearGradient(0, 0, 0, size);
  plaster.addColorStop(0, 'rgba(255, 252, 245, 0.35)');
  plaster.addColorStop(0.55, accentTint);
  plaster.addColorStop(1, 'rgba(237, 227, 211, 0.28)');
  ctx.fillStyle = plaster;
  ctx.fillRect(0, 0, size, size);

  // Repeating refined Moroccan ogee + arched medallion lattice (no stars!)
  const cell = 128;
  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 1.5;

  for (let gx = 0; gx < size; gx += cell) {
    for (let gy = 0; gy < size; gy += cell) {
      const cx = gx + cell * 0.5;
      const cy = gy + cell * 0.5;

      // Pointed Moroccan ogee outline
      ctx.beginPath();
      ctx.moveTo(cx, gy + 8);
      ctx.bezierCurveTo(cx + 22, gy + 26, gx + cell - 10, cy - 22, gx + cell - 10, cy);
      ctx.bezierCurveTo(gx + cell - 10, cy + 22, cx + 22, gy + cell - 26, cx, gy + cell - 8);
      ctx.bezierCurveTo(cx - 22, gy + cell - 26, gx + 10, cy + 22, gx + 10, cy);
      ctx.bezierCurveTo(gx + 10, cy - 22, cx - 22, gy + 26, cx, gy + 8);
      ctx.stroke();

      // Inner delicate concentric petal curve
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.stroke();

      // Subtle corner arch curves
      ctx.beginPath();
      ctx.arc(gx, gy, 16, 0, Math.PI * 0.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(gx + cell, gy, 16, Math.PI * 0.5, Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(gx, gy + cell, 16, Math.PI * 1.5, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(gx + cell, gy + cell, 16, Math.PI, Math.PI * 1.5);
      ctx.stroke();
    }
  }

  return finalizeTexture(canvas, { repeatX, repeatY, isColor: true });
}

/**
 * Pastel-sage carved double Mosque Door panel texture with Islamic pointed-arch relief,
 * delicate geometric lattice, and brushed champagne-gold molding.
 */
export function createMosqueDoorTextures(side = 'left') {
  const w = 512;
  const h = 1024;
  const diffuse = createCanvas(w, h);
  const ctx = diffuse.getContext('2d');

  // Soft pastel sage lacquered cedar base
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#D2E0D6');
  bg.addColorStop(0.5, '#C4D6CA');
  bg.addColorStop(1, '#B4C8BC');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Fine vertical wood grain wash
  ctx.strokeStyle = 'rgba(72, 105, 93, 0.05)';
  ctx.lineWidth = 2;
  for (let x = 8; x < w; x += 14) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + Math.sin(x * 0.07) * 3, h);
    ctx.stroke();
  }

  // Outer carved frame
  ctx.strokeStyle = '#9CB2A4';
  ctx.lineWidth = 26;
  ctx.strokeRect(18, 18, w - 36, h - 36);

  // Brushed champagne-gold fine border
  ctx.strokeStyle = NOOR_PALETTE.champagneGold;
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 36, w - 72, h - 72);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(205, 184, 140, 0.65)';
  ctx.strokeRect(48, 48, w - 96, h - 96);

  // Upper recessed Islamic pointed-arch panel
  const drawPointedArchPanel = (x, y, pw, ph) => {
    ctx.save();
    ctx.beginPath();
    const archTop = y;
    const springY = y + ph * 0.28;
    const midX = x + pw * 0.5;
    ctx.moveTo(x, y + ph);
    ctx.lineTo(x, springY);
    ctx.quadraticCurveTo(x, archTop + ph * 0.08, midX, archTop);
    ctx.quadraticCurveTo(x + pw, archTop + ph * 0.08, x + pw, springY);
    ctx.lineTo(x + pw, y + ph);
    ctx.closePath();

    const panelGrad = ctx.createLinearGradient(x, y, x + pw, y + ph);
    panelGrad.addColorStop(0, '#DCE8E0');
    panelGrad.addColorStop(0.55, '#C8D8CE');
    panelGrad.addColorStop(1, '#B8CBBF');
    ctx.fillStyle = panelGrad;
    ctx.fill();

    ctx.clip();
    // Delicate Islamic ogee & arched geometric carving inside door panel
    ctx.strokeStyle = 'rgba(205, 184, 140, 0.42)';
    ctx.lineWidth = 1.8;
    const step = 64;
    for (let gx = x - step; gx < x + pw + step; gx += step) {
      for (let gy = y - step; gy < y + ph + step; gy += step) {
        const cx = gx + step * 0.5;
        const cy = gy + step * 0.5;
        ctx.beginPath();
        ctx.moveTo(cx, gy + 5);
        ctx.quadraticCurveTo(gx + step - 6, cy, cx, gy + step - 5);
        ctx.quadraticCurveTo(gx + 6, cy, cx, gy + 5);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(cx, cy, 10, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Champagne gold outer arch molding
    ctx.beginPath();
    ctx.moveTo(x, y + ph);
    ctx.lineTo(x, springY);
    ctx.quadraticCurveTo(x, archTop + ph * 0.08, midX, archTop);
    ctx.quadraticCurveTo(x + pw, archTop + ph * 0.08, x + pw, springY);
    ctx.lineTo(x + pw, y + ph);
    ctx.closePath();
    ctx.strokeStyle = NOOR_PALETTE.champagneGold;
    ctx.lineWidth = 3.5;
    ctx.stroke();
  };

  drawPointedArchPanel(78, 92, w - 156, 470);

  // Middle carved medallion band
  ctx.fillStyle = 'rgba(248, 245, 237, 0.35)';
  ctx.fillRect(78, 596, w - 156, 78);
  ctx.strokeStyle = NOOR_PALETTE.champagneGold;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(78, 596, w - 156, 78);

  // Ornate arch crest in center band
  const bandCx = w * 0.5;
  const bandCy = 635;
  ctx.beginPath();
  ctx.ellipse(bandCx, bandCy, 56, 22, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(205, 184, 140, 0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Lower recessed coffer panel
  ctx.fillStyle = '#BDD0C4';
  ctx.fillRect(78, 708, w - 156, 226);
  ctx.strokeStyle = NOOR_PALETTE.champagneGold;
  ctx.lineWidth = 3;
  ctx.strokeRect(78, 708, w - 156, 226);
  ctx.strokeStyle = 'rgba(248, 245, 237, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(94, 724, w - 188, 194);

  // Inner door edge brass meeting strip
  const seamX = side === 'left' ? w - 8 : 0;
  ctx.fillStyle = NOOR_PALETTE.champagneGold;
  ctx.fillRect(seamX, 0, 8, h);

  // Matching soft bump texture from the carved geometry
  const bump = createCanvas(w, h);
  const bctx = bump.getContext('2d');
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);
  bctx.drawImage(diffuse, 0, 0);

  return {
    map: finalizeTexture(diffuse, { isColor: true }),
    bumpMap: finalizeTexture(bump, { isColor: false }),
  };
}

/**
 * Ottoman ribbed dome ceiling texture with soft pastel mint, ivory ribs, and champagne-gold medallion.
 */
export function createDomeTexture() {
  const size = 512;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');

  const cx = size * 0.5;
  const cy = size * 0.5;
  const grad = ctx.createRadialGradient(cx, cy, 18, cx, cy, size * 0.5);
  grad.addColorStop(0, '#FFFCF5');
  grad.addColorStop(0.28, '#F4EFE4');
  grad.addColorStop(0.68, '#DDE9E1');
  grad.addColorStop(1, '#C8D8CE');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Radial Ottoman dome ribs
  const ribs = 16;
  for (let i = 0; i < ribs; i += 1) {
    const a = (i / ribs) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 32, cy + Math.sin(a) * 32);
    ctx.lineTo(cx + Math.cos(a) * (size * 0.5), cy + Math.sin(a) * (size * 0.5));
    ctx.strokeStyle = 'rgba(205, 184, 140, 0.45)';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }

  // Concentric geometric rings
  [44, 96, 165, 226].forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = idx % 2 === 0 ? 'rgba(205, 184, 140, 0.65)' : 'rgba(72, 105, 93, 0.24)';
    ctx.lineWidth = idx === 0 ? 3 : 2;
    ctx.stroke();
  });

  return finalizeTexture(canvas, { isColor: true });
}

/**
 * Pastel morning sky dome gradient texture for the open Grand Mosque Courtyard.
 */
export function createCourtyardSkyTexture() {
  const w = 512;
  const h = 256;
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#97C1CF');
  grad.addColorStop(0.37, '#AAD1D7');
  grad.addColorStop(0.51, '#FFF1D8');
  grad.addColorStop(0.84, '#F8F2E7');
  grad.addColorStop(1, '#EDE3D3');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Soft morning sun halo
  const sunGrad = ctx.createRadialGradient(w * 0.273, h * 0.424, 1, w * 0.273, h * 0.424, 29);
  sunGrad.addColorStop(0, 'rgba(255, 252, 245, 0.92)');
  sunGrad.addColorStop(0.42, 'rgba(248, 236, 212, 0.45)');
  sunGrad.addColorStop(1, 'rgba(248, 245, 237, 0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, w, h);

  // Wispy pastel clouds
  for (let i = 0; i < 8; i += 1) {
    const cx = 50 + i * 62;
    const cy = 62 + (i % 3) * 26;
    const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, 58);
    cg.addColorStop(0, 'rgba(255, 252, 245, 0.48)');
    cg.addColorStop(1, 'rgba(255, 252, 245, 0)');
    ctx.fillStyle = cg;
    ctx.fillRect(cx - 64, cy - 34, 128, 68);
  }

  return finalizeTexture(canvas, { isColor: true });
}

/**
 * Generates an Islamic pointed-arch portrait CanvasTexture with:
 * - Graceful pastel monogram crest if image is absent/failed
 * - Automatic center-cover cropping for BOTH portrait & landscape customer photos
 * - Subtle pearl & champagne-gold inner arch border baked cleanly inside the frame
 */
export function drawArchPortraitCanvas(canvas, {
  image = null,
  monogram = 'N & S',
  subtitle = 'Walimatul ’Ursy',
  tint = '#DDE9E1',
} = {}) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // Base parchment fill
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, NOOR_PALETTE.pearlWhite);
  bg.addColorStop(0.55, NOOR_PALETTE.ivoryCream);
  bg.addColorStop(1, tint);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const pad = 26;
  const archW = w - pad * 2;
  const archH = h - pad * 2;
  const springY = pad + archH * 0.34;
  const midX = w * 0.5;

  const traceArch = (inset = 0) => {
    const x0 = pad + inset;
    const y0 = pad + inset;
    const aw = archW - inset * 2;
    const ah = archH - inset * 2;
    const sy = y0 + ah * 0.34;
    ctx.beginPath();
    ctx.moveTo(x0, y0 + ah);
    ctx.lineTo(x0, sy);
    ctx.quadraticCurveTo(x0, y0 + ah * 0.08, midX, y0);
    ctx.quadraticCurveTo(x0 + aw, y0 + ah * 0.08, x0 + aw, sy);
    ctx.lineTo(x0 + aw, y0 + ah);
    ctx.closePath();
  };

  // Clip photo or fallback monogram inside the Islamic pointed arch
  ctx.save();
  traceArch(12);
  ctx.clip();

  if (image && image.naturalWidth > 0 && image.naturalHeight > 0) {
    const iw = image.naturalWidth;
    const ih = image.naturalHeight;
    const targetX = pad + 12;
    const targetY = pad + 12;
    const targetW = archW - 24;
    const targetH = archH - 24;

    // Cover-fit preserving natural aspect ratio for both portrait & landscape images
    const imgRatio = iw / ih;
    const boxRatio = targetW / targetH;
    let sx = 0;
    let sy = 0;
    let sw = iw;
    let sh = ih;
    if (imgRatio > boxRatio) {
      sw = ih * boxRatio;
      sx = (iw - sw) * 0.5;
    } else {
      sh = iw / boxRatio;
      // Bias slightly upward on tall portrait photos so faces are centered naturally
      sy = (ih - sh) * 0.22;
    }
    ctx.drawImage(image, sx, sy, sw, sh, targetX, targetY, targetW, targetH);

    // Subtle warm pearl edge vignette for architectural integration
    const vig = ctx.createRadialGradient(midX, h * 0.48, targetW * 0.34, midX, h * 0.5, targetH * 0.62);
    vig.addColorStop(0, 'rgba(248, 245, 237, 0)');
    vig.addColorStop(1, 'rgba(72, 105, 93, 0.14)');
    ctx.fillStyle = vig;
    ctx.fillRect(targetX, targetY, targetW, targetH);
  } else {
    // Graceful architectural calligraphy crest when customer hasn't uploaded photo
    const crestBg = ctx.createLinearGradient(0, pad, 0, h - pad);
    crestBg.addColorStop(0, '#FFFCF5');
    crestBg.addColorStop(0.5, tint);
    crestBg.addColorStop(1, '#F2ECE0');
    ctx.fillStyle = crestBg;
    ctx.fillRect(pad, pad, archW, archH);

    // Delicate concentric ornamental arch lines inside crest
    ctx.strokeStyle = 'rgba(205, 184, 140, 0.55)';
    ctx.lineWidth = 2;
    traceArch(34);
    ctx.stroke();

    // Soft botanical olive sprigs flanking monogram
    ctx.strokeStyle = 'rgba(72, 105, 93, 0.38)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(midX, h * 0.5, 118, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(midX, h * 0.5, 118, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    ctx.fillStyle = NOOR_PALETTE.mutedEmerald;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'italic 600 84px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(monogram, midX, h * 0.48);

    ctx.fillStyle = NOOR_PALETTE.warmBronze;
    ctx.font = '600 22px "Josefin Sans", sans-serif';
    ctx.fillText(subtitle.toUpperCase(), midX, h * 0.62);
  }
  ctx.restore();

  // Outer champagne-gold arch fillet
  traceArch(6);
  ctx.strokeStyle = NOOR_PALETTE.champagneGold;
  ctx.lineWidth = 5;
  ctx.stroke();

  traceArch(14);
  ctx.strokeStyle = 'rgba(255, 252, 245, 0.88)';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Top finial teardrop accent
  ctx.fillStyle = NOOR_PALETTE.champagneGold;
  ctx.beginPath();
  ctx.arc(midX, springY - archH * 0.34 - 4, 6, 0, Math.PI * 2);
  ctx.fill();
}

export function createDynamicPortraitTexture(options) {
  const canvas = createCanvas(640, 860);
  drawArchPortraitCanvas(canvas, options);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;

  let disposed = false;
  let pending;
  let previous;
  function cancelPending() {
    if (!pending) return;
    pending.onload = pending.onerror = null;
    pending.removeAttribute('src');
    pending = null;
  }

  const update = (nextOpts = {}) => {
    if (disposed) return;
    const { url, monogram, subtitle, tint } = nextOpts;
    if (previous && previous.url === url && previous.monogram === monogram && previous.tint === tint) return;
    previous = nextOpts;
    cancelPending();
    // Draw immediate fallback crest so frame is never blank while loading
    drawArchPortraitCanvas(canvas, { image: null, monogram, subtitle, tint });
    texture.needsUpdate = true;

    if (!url) return;
    const img = pending = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => {
      if (disposed) return;
      drawArchPortraitCanvas(canvas, { image: img, monogram, subtitle, tint });
      texture.needsUpdate = true;
    };
    img.onerror = () => {
      if (disposed) return;
      drawArchPortraitCanvas(canvas, { image: null, monogram, subtitle, tint });
      texture.needsUpdate = true;
    };
    img.src = url;
  };

  update(options);

  return {
    texture,
    update,
    dispose() {
      disposed = true;
      cancelPending();
      texture.dispose();
    },
  };
}

/**
 * Loads one of Noor Sakinah's hand-painted watercolor floral WebP assets as a crisp
 * alpha-tested 3D botanical plane texture for foreground & mid-ground floral designer depth.
 */
export function loadWatercolorFloralTexture(path, onLoaded) {
  const loader = new THREE.TextureLoader();
  const tex = loader.load(path, (loaded) => {
    loaded.colorSpace = THREE.SRGBColorSpace;
    loaded.anisotropy = 4;
    loaded.needsUpdate = true;
    onLoaded?.(loaded);
  });
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
