import * as THREE from 'three';
import type { LiveryStyle } from '../types/game';

/**
 * Generates a high-resolution 1024x1024 automotive paint & livery texture
 * mapped smoothly over the lofted JDM car body.
 * UV convention: u = 0 (car left +X) -> 1 (car right -X), v = 0 (tail) -> 1 (nose).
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

  const S = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return new THREE.CanvasTexture(canvas);
  }

  ctx.fillStyle = bodyColor;
  ctx.fillRect(0, 0, S, S);

  // Subtle automotive panel-line seam accents (hood shutline & door creases)
  const c = new THREE.Color(bodyColor);
  const lum = 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
  const contrastDark = lum > 0.48 ? '#15181e' : '#f4f4f0';
  const racingRed = '#d9232e';

  ctx.strokeStyle = lum > 0.35 ? 'rgba(12,15,20,0.16)' : 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 3;
  // Hood shutlines
  ctx.beginPath();
  ctx.moveTo(255, 110);
  ctx.lineTo(240, 390);
  ctx.moveTo(769, 110);
  ctx.lineTo(784, 390);
  ctx.stroke();

  if (livery === 'stripes') {
    ctx.fillStyle = contrastDark;
    ctx.fillRect(436, 0, 62, S);
    ctx.fillRect(526, 0, 62, S);
    ctx.fillStyle = racingRed;
    ctx.fillRect(416, 0, 10, S);
    ctx.fillRect(598, 0, 10, S);
  } else if (livery === 'panda') {
    // Classic Japanese two-tone lower beltline + carbon hood insert
    ctx.fillStyle = '#181b21';
    ctx.fillRect(0, 0, 148, S);
    ctx.fillRect(S - 148, 0, 148, S);
    // Carbon hood panel
    ctx.fillRect(245, 75, 534, 305);
    // Crisp lower trim accent stripe
    ctx.fillStyle = '#333842';
    ctx.fillRect(148, 0, 14, S);
    ctx.fillRect(S - 162, 0, 14, S);
    ctx.fillStyle = racingRed;
    ctx.fillRect(162, 0, 8, S);
    ctx.fillRect(S - 170, 0, 8, S);
  } else if (livery === 'kanjo') {
    // Authentic Japanese club-racer diagonal speed band & racing number door/hood plate
    ctx.fillStyle = contrastDark;
    ctx.beginPath();
    ctx.moveTo(0, 740);
    ctx.lineTo(S, 480);
    ctx.lineTo(S, 575);
    ctx.lineTo(0, 835);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = racingRed;
    ctx.beginPath();
    ctx.moveTo(0, 848);
    ctx.lineTo(S, 588);
    ctx.lineTo(S, 628);
    ctx.lineTo(0, 888);
    ctx.closePath();
    ctx.fill();

    // Motorsport hood number plate
    ctx.fillStyle = '#fafaf8';
    ctx.fillRect(408, 148, 208, 152);
    ctx.strokeStyle = '#15181e';
    ctx.lineWidth = 10;
    ctx.strokeRect(408, 148, 208, 152);
    ctx.fillStyle = '#15181e';
    ctx.font = '800 104px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(numberPlate, 512, 228);
  } else if (livery === 'sunset') {
    // Sleek warm motorsport gradient sweep across rear haunches
    const grad = ctx.createLinearGradient(0, 260, 0, S);
    grad.addColorStop(0, bodyColor);
    grad.addColorStop(0.42, bodyColor);
    grad.addColorStop(0.76, '#ea580c');
    grad.addColorStop(1, '#b91c1c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 260, S, S - 260);

    ctx.fillStyle = 'rgba(20, 22, 28, 0.85)';
    for (let k = 0; k < 2; k++) {
      const y0 = 590 + k * 76;
      ctx.beginPath();
      ctx.moveTo(0, y0 + 52);
      ctx.lineTo(512, y0);
      ctx.lineTo(S, y0 + 52);
      ctx.lineTo(S, y0 + 76);
      ctx.lineTo(512, y0 + 24);
      ctx.lineTo(0, y0 + 76);
      ctx.closePath();
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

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

  const grad = ctx.createRadialGradient(64, 64, 12, 64, 64, 62);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(0.5, innerRgba);
  grad.addColorStop(1, outerRgba);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}
