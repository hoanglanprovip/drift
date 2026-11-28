import * as THREE from 'three';
import type { LiveryStyle } from '../types/game';

/**
 * Generates a crisp 512x512 planar top-down livery texture for JDM car bodies.
 * UV convention on car chassis: u = across width (0 = left, 1 = right), v = rear-to-front (0 = tail, 1 = nose).
 * Falls back cleanly to a 1x1 DataTexture when running in headless Node/Vitest environments.
 */
export function createLiveryTexture(
  bodyColor: string,
  livery: LiveryStyle,
  numberPlate: string,
): THREE.Texture {
  if (typeof document === 'undefined') {
    const color = new THREE.Color(bodyColor);
    const data = new Uint8Array([
      Math.round(color.r * 255),
      Math.round(color.g * 255),
      Math.round(color.b * 255),
      255,
    ]);
    const tex = new THREE.DataTexture(data, 1, 1);
    tex.needsUpdate = true;
    return tex;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return new THREE.CanvasTexture(canvas);
  }

  // Base body paint
  ctx.fillStyle = bodyColor;
  ctx.fillRect(0, 0, 512, 512);

  // Determine contrasting stripe accent based on body brightness
  const c = new THREE.Color(bodyColor);
  const lum = 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
  const contrastDark = lum > 0.52 ? '#111827' : '#f8fafc';
  const accentCrimson = '#e11d48';

  if (livery === 'stripes') {
    // Classic twin center racing stripes + thin outer pinstripes
    ctx.fillStyle = contrastDark;
    ctx.fillRect(216, 0, 32, 512);
    ctx.fillRect(264, 0, 32, 512);
    ctx.fillStyle = accentCrimson;
    ctx.fillRect(204, 0, 6, 512);
    ctx.fillRect(302, 0, 6, 512);
  } else if (livery === 'panda') {
    // Iconic 80s Japanese panda two-tone hood & dark beltline accents
    ctx.fillStyle = '#111827';
    // Dark lower side belt bands along outer UV edges
    ctx.fillRect(0, 0, 62, 512);
    ctx.fillRect(450, 0, 62, 512);
    // Sleek dark carbon hood insert on front portion
    ctx.fillRect(108, 30, 296, 168);
    // Crisp pinstripe separator
    ctx.fillStyle = accentCrimson;
    ctx.fillRect(62, 0, 6, 512);
    ctx.fillRect(444, 0, 6, 512);
  } else if (livery === 'kanjo') {
    // Japanese street-circuit diagonal speed slashes + bold racing number roundel on hood
    ctx.fillStyle = contrastDark;
    ctx.beginPath();
    ctx.moveTo(0, 420);
    ctx.lineTo(512, 260);
    ctx.lineTo(512, 315);
    ctx.lineTo(0, 475);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = accentCrimson;
    ctx.beginPath();
    ctx.moveTo(0, 480);
    ctx.lineTo(512, 320);
    ctx.lineTo(512, 344);
    ctx.lineTo(0, 504);
    ctx.closePath();
    ctx.fill();

    // Hood number box
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(198, 72, 116, 84);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 6;
    ctx.strokeRect(198, 72, 116, 84);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(numberPlate, 256, 116);
  } else if (livery === 'sunset') {
    // Geometric Japanese midnight-sunset chevron bands (original stylized graphic)
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, bodyColor);
    grad.addColorStop(0.55, bodyColor);
    grad.addColorStop(0.78, '#f97316');
    grad.addColorStop(1, '#e11d48');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    ctx.fillStyle = '#111827';
    for (let k = 0; k < 3; k++) {
      const y0 = 265 + k * 42;
      ctx.beginPath();
      ctx.moveTo(0, y0 + 26);
      ctx.lineTo(256, y0);
      ctx.lineTo(512, y0 + 26);
      ctx.lineTo(512, y0 + 40);
      ctx.lineTo(256, y0 + 14);
      ctx.lineTo(0, y0 + 40);
      ctx.closePath();
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a soft radial glow texture for ground underglow & blob shadows.
 */
export function createRadialGlowTexture(
  innerRgba: string,
  outerRgba: string,
): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 62);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(0.55, innerRgba);
  grad.addColorStop(1, outerRgba);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}
