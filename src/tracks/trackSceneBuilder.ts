import * as THREE from 'three';
import type { MapDefinition } from './maps';
import { projectToTrack, type SplineTrackData } from './splineTrack';

export interface BuiltTrackScene {
  group: THREE.Group;
  update: (timeSec: number) => void;
  dispose: () => void;
}

/**
 * Generates high-resolution road textures tailored to each world:
 * - Cyberpunk Night City: wet reflective dark asphalt + glowing amber-gold >>> lane chevrons
 * - Del Perro Pier: bright sunlit off-white concrete deck slabs
 * - GTA 5 Speedway / Ocean Stunt / JDM: realistic weathered sunlit asphalt
 */
function createAsphaltTexture(theme: MapDefinition['theme']): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const S = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  if (theme === 'pier') {
    // Sunlit bright off-white concrete boardwalk/pier deck (race4 style)
    ctx.fillStyle = '#c8ccd2';
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 14000; i++) {
      const x = (i * 137 + (i >> 4) * 53) % S;
      const y = (i * 293 + (i >> 3) * 89) % S;
      const delta = (i % 24) - 12;
      const v = Math.max(172, Math.min(228, 200 + delta));
      ctx.fillStyle = `rgb(${v},${v + 1},${v + 2})`;
      ctx.fillRect(x, y, 2, 2);
    }
    // Concrete slab expansion joints
    ctx.fillStyle = 'rgba(92, 100, 112, 0.34)';
    for (let y = 0; y < S; y += 256) {
      ctx.fillRect(0, y, S, 4);
    }
    ctx.fillRect(S / 2 - 2, 0, 4, S);

    // Subtle darkened racing tire grooves
    for (const gx of [235, 789]) {
      const g = ctx.createLinearGradient(gx - 110, 0, gx + 110, 0);
      g.addColorStop(0, 'rgba(55,62,74,0)');
      g.addColorStop(0.5, 'rgba(55,62,74,0.14)');
      g.addColorStop(1, 'rgba(55,62,74,0)');
      ctx.fillStyle = g;
      ctx.fillRect(gx - 110, 0, 220, S);
    }
    // Crisp dark charcoal / white motorsport borders
    ctx.fillStyle = '#334155';
    ctx.fillRect(28, 0, 18, S);
    ctx.fillRect(S - 46, 0, 18, S);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.fillRect(50, 0, 12, S);
    ctx.fillRect(S - 62, 0, 12, S);
  } else if (theme === 'cyberpunk') {
    // Rain-slicked wet Night City freeway asphalt (race1 style)
    ctx.fillStyle = '#1d232e';
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 15000; i++) {
      const x = (i * 137 + (i >> 4) * 53) % S;
      const y = (i * 293 + (i >> 3) * 89) % S;
      const delta = (i % 24) - 10;
      const v = Math.max(20, Math.min(72, 38 + delta));
      ctx.fillStyle = `rgb(${v},${v + 4},${v + 12})`;
      ctx.fillRect(x, y, 2, 3);
    }
    // Glossy rain sheen streaks along lane tracks
    for (const gx of [250, 774]) {
      const sheen = ctx.createLinearGradient(gx - 120, 0, gx + 120, 0);
      sheen.addColorStop(0, 'rgba(90, 145, 220, 0)');
      sheen.addColorStop(0.5, 'rgba(110, 170, 240, 0.14)');
      sheen.addColorStop(1, 'rgba(90, 145, 220, 0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(gx - 120, 0, 240, S);
    }
    // Crisp highway shoulder stripes
    ctx.fillStyle = 'rgba(226, 232, 240, 0.84)';
    ctx.fillRect(36, 0, 16, S);
    ctx.fillRect(S - 52, 0, 16, S);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.36)';
    for (let y = 0; y < S; y += 170) {
      ctx.fillRect(336, y, 8, 72);
      ctx.fillRect(680, y, 8, 72);
    }

    // Signature Cyberpunk glowing amber-gold directional chevrons (>>>) projected on wet road
    // Road UV v increases forward along +Z; canvas y=0 maps to top (v=1), so tip points toward y=0
    for (const cy of [240, 560, 880]) {
      ctx.save();
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 24;
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.92)';
      ctx.lineWidth = 22;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(S * 0.34, cy + 78);
      ctx.lineTo(S * 0.5, cy - 22);
      ctx.lineTo(S * 0.66, cy + 78);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 243, 199, 0.95)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(S * 0.36, cy + 72);
      ctx.lineTo(S * 0.5, cy - 16);
      ctx.lineTo(S * 0.64, cy + 72);
      ctx.stroke();
      ctx.restore();
    }
  } else {
    // Sunlit GTA 5 / JDM asphalt
    const baseHex =
      theme === 'speedway'
        ? '#454b56'
        : theme === 'ocean-stunt'
          ? '#404652'
          : theme === 'wangan-cyber'
            ? '#343a47'
            : '#3f444e';
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, S, S);

    for (let i = 0; i < 16000; i++) {
      const x = (i * 137 + (i >> 4) * 53) % S;
      const y = (i * 293 + (i >> 3) * 89) % S;
      const delta = (i % 26) - 12;
      const v = Math.max(40, Math.min(115, 72 + delta));
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      ctx.fillRect(x, y, 2, 2);
    }

    for (const gx of [275, 749]) {
      const groove = ctx.createLinearGradient(gx - 115, 0, gx + 115, 0);
      groove.addColorStop(0, 'rgba(20,24,30,0)');
      groove.addColorStop(0.5, 'rgba(20,24,30,0.22)');
      groove.addColorStop(1, 'rgba(20,24,30,0)');
      ctx.fillStyle = groove;
      ctx.fillRect(gx - 115, 0, 230, S);
    }

    // Crisp edge lines
    ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
    ctx.fillRect(36, 0, 18, S);
    ctx.fillRect(S - 54, 0, 18, S);

    if (theme === 'sakura') {
      ctx.fillStyle = '#f5a623';
      for (let y = 0; y < S; y += 170) {
        ctx.fillRect(S / 2 - 10, y, 20, 96);
      }
    } else if (theme === 'speedway') {
      // Realistic GTA V Los Santos double yellow centerline + multi-lane white dashes
      ctx.fillStyle = '#eab308';
      ctx.fillRect(S / 2 - 14, 0, 8, S);
      ctx.fillRect(S / 2 + 6, 0, 8, S);
      ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
      for (let y = 0; y < S; y += 160) {
        ctx.fillRect(268, y, 9, 74);
        ctx.fillRect(747, y, 9, 74);
      }
    } else if (theme === 'wangan-cyber') {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.8)';
      for (let y = 0; y < S; y += 160) {
        ctx.fillRect(344, y, 10, 76);
        ctx.fillRect(670, y, 10, 76);
      }
    } else {
      ctx.fillStyle = 'rgba(241, 245, 249, 0.42)';
      for (let y = 0; y < S; y += 180) {
        ctx.fillRect(S / 2 - 5, y, 10, 76);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function createSkyCloudTexture(
  topHex: string,
  midHex: string,
  bottomHex: string,
  isNight: boolean,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const W = 1024;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, topHex);
  grad.addColorStop(0.38, midHex);
  grad.addColorStop(0.56, bottomHex);
  grad.addColorStop(1, bottomHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  if (isNight) {
    // Atmospheric Night City misty horizon haze + subtle glowing neon city sky bounce
    const glow = ctx.createLinearGradient(0, H * 0.44, 0, H * 0.62);
    glow.addColorStop(0, 'rgba(34, 211, 238, 0)');
    glow.addColorStop(0.5, 'rgba(245, 158, 11, 0.14)');
    glow.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, H * 0.42, W, H * 0.22);

    // Subtle starry pinpoints in upper sky
    for (let i = 0; i < 140; i++) {
      const sx = (i * 239 + 41) % W;
      const sy = 14 + ((i * 97) % 150);
      ctx.fillStyle = `rgba(226, 238, 255, ${0.25 + (i % 4) * 0.15})`;
      ctx.fillRect(sx, sy, 2, 2);
    }
  }

  // Painterly atmospheric clouds
  const cloudAlpha = isNight ? 0.1 : 0.44;
  for (let i = 0; i < 42; i++) {
    const cx = (i * 197 + 63) % W;
    const cy = 115 + ((i * 83) % 135);
    const rx = 50 + (i % 5) * 28;
    const ry = 14 + (i % 4) * 7;
    const cloudGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
    cloudGrad.addColorStop(0, `rgba(255, 255, 255, ${cloudAlpha})`);
    cloudGrad.addColorStop(0.55, `rgba(255, 252, 248, ${cloudAlpha * 0.42})`);
    cloudGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fillStyle = cloudGrad;
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCheckeredTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const cell = 16;
  for (let y = 0; y < 64; y += cell) {
    for (let x = 0; x < 256; x += cell) {
      ctx.fillStyle = ((x / cell + y / cell) & 1) === 0 ? '#f8fafc' : '#181c24';
      ctx.fillRect(x, y, cell, cell);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createChevronTexture(pointRight: boolean, cyber = false): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = cyber ? '#121826' : '#1c2026';
  ctx.fillRect(0, 0, 128, 64);
  ctx.fillStyle = cyber ? '#fbbf24' : '#facc15';
  for (let k = 0; k < 2; k++) {
    const ox = k * 56 + 16;
    ctx.beginPath();
    if (pointRight) {
      ctx.moveTo(ox, 9);
      ctx.lineTo(ox + 22, 9);
      ctx.lineTo(ox + 42, 32);
      ctx.lineTo(ox + 22, 55);
      ctx.lineTo(ox, 55);
      ctx.lineTo(ox + 20, 32);
    } else {
      ctx.moveTo(ox + 42, 9);
      ctx.lineTo(ox + 20, 9);
      ctx.lineTo(ox, 32);
      ctx.lineTo(ox + 20, 55);
      ctx.lineTo(ox + 42, 55);
      ctx.lineTo(ox + 22, 32);
    }
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCurbTexture(primaryHex: string, secondaryHex = '#f5f6f8'): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = secondaryHex;
  ctx.fillRect(0, 64, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createDiagonalStripeTexture(colA: string, colB: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = colB;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = colA;
  for (let i = -128; i < 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 32, 0);
    ctx.lineTo(i + 160, 128);
    ctx.lineTo(i + 128, 128);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createCyberBillboardTexture(label: string, accent: string, sub: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#0c1222';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 236);

  // Diagonal tech bars
  ctx.fillStyle = accent;
  ctx.fillRect(28, 28, 160, 10);
  ctx.fillRect(28, 214, 456, 8);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 64px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 256, 112);

  ctx.fillStyle = accent;
  ctx.font = 'bold 28px monospace';
  ctx.fillText(sub, 256, 174);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBuildingWindowTexture(isNight: boolean): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = isNight ? '#0a0f1c' : '#73859c';
  ctx.fillRect(0, 0, 256, 512);

  if (isNight) {
    // Realistic Cyberpunk 2077 architectural tower facades: dense sleek lit horizontal office bands
    const rows = 54;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      const bandSeed = ((r * 73 + 19) ^ (r * 11)) & 255;
      if (bandSeed < 110) continue; // dark structural / unlit floor
      const cols = 16;
      const cw = 256 / cols;
      for (let c = 0; c < cols; c++) {
        const h = ((r * 37 + c * 91) ^ (r * 17)) & 255;
        if (h < 135) continue;
        if (h < 205) {
          ctx.fillStyle = 'rgba(253, 224, 150, 0.78)';
        } else if (h < 242) {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
        } else {
          ctx.fillStyle = 'rgba(244, 63, 94, 0.82)';
        }
        ctx.fillRect(c * cw + 2, r * rh + 3, cw - 4, rh - 5);
      }
    }
    // Subtle dark misty lower-base vertical gradient
    const baseFade = ctx.createLinearGradient(0, 340, 0, 512);
    baseFade.addColorStop(0, 'rgba(10, 15, 28, 0)');
    baseFade.addColorStop(1, 'rgba(10, 15, 28, 0.72)');
    ctx.fillStyle = baseFade;
    ctx.fillRect(0, 340, 256, 172);
  } else {
    const cols = 10;
    const rows = 34;
    const cw = 256 / cols;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const h = ((r * 37 + c * 91) ^ (r * 13)) & 255;
        ctx.fillStyle = h < 120 ? '#8fa8c2' : '#bfd4e8';
        ctx.fillRect(c * cw + 3, r * rh + 4, cw - 6, rh - 6);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function buildRibbonGeometry(
  track: SplineTrackData,
  latStart: (halfW: number) => number,
  latEnd: (halfW: number) => number,
  yOffsetStart: number,
  yOffsetEnd: number,
  uvRepeatLength: number,
  sectorColors?: ReadonlyArray<string>,
): THREE.BufferGeometry {
  const n = track.samples.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const colors: number[] | null = sectorColors ? [] : null;
  const tmpColor = new THREE.Color();

  for (let i = 0; i <= n; i++) {
    const s = track.samples[i % n];
    const halfW = s.width * 0.5;
    const l0 = latStart(halfW);
    const l1 = latEnd(halfW);
    const sinB = Math.sin(s.bank);

    positions.push(
      s.x + s.rx * l0,
      s.y + l0 * sinB + yOffsetStart,
      s.z + s.rz * l0,
      s.x + s.rx * l1,
      s.y + l1 * sinB + yOffsetEnd,
      s.z + s.rz * l1,
    );

    const v = ((i / n) * track.totalLength) / uvRepeatLength;
    uvs.push(0, v, 1, v);

    if (colors && sectorColors) {
      const segIdx = Math.floor(((i % n) / n) * sectorColors.length * 2) % sectorColors.length;
      tmpColor.set(sectorColors[segIdx]);
      colors.push(tmpColor.r, tmpColor.g, tmpColor.b, tmpColor.r, tmpColor.g, tmpColor.b);
    }

    if (i < n) {
      const base = i * 2;
      // Upward (+Y) counter-clockwise winding
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (colors) {
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  }
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function evalTerrainHeight(
  vx: number,
  vz: number,
  proj: ReturnType<typeof projectToTrack>,
  isMountain: boolean,
  minTrackY: number,
): number {
  const dist = Math.sqrt(proj.distSq);
  const roadClear = proj.halfWidth + 10;
  const hillWave =
    (Math.sin(vx * 0.0085) * Math.cos(vz * 0.0085) * 24 +
      Math.sin(vx * 0.019 + vz * 0.015) * 11 +
      Math.cos(vx * 0.004 - vz * 0.005) * 32) *
    (isMountain ? 1.15 : 0.45);

  if (dist <= roadClear) {
    return proj.y - 2.2;
  }
  const blend = Math.min(1, (dist - roadClear) / 75);
  const smooth = blend * blend * (3 - 2 * blend);
  const targetHill = Math.max(minTrackY - 10, proj.y - 2 + Math.max(0, hillWave) * (0.4 + smooth));
  return (proj.y - 2.2) * (1 - smooth) + targetHill * smooth;
}

function buildOrganicTerrain(
  mapDef: MapDefinition,
  track: SplineTrackData,
): THREE.BufferGeometry {
  const size = 1800;
  const segs = 72;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const cx = (track.bounds.minX + track.bounds.maxX) * 0.5;
  const cz = (track.bounds.minZ + track.bounds.maxZ) * 0.5;
  geo.translate(cx, 0, cz);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const lowColor = new THREE.Color('#4c824e');
  const highColor = new THREE.Color('#6ca368');
  const tmp = new THREE.Color();
  const minTrackY = Math.min(...track.samples.map((s) => s.y));

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    const proj = projectToTrack(track, vx, vz);
    const y = evalTerrainHeight(vx, vz, proj, mapDef.theme === 'sakura', minTrackY);

    pos.setY(i, y);
    const hT = Math.max(0, Math.min(1, (y - minTrackY) / 48));
    tmp.copy(lowColor).lerp(highColor, hT);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Checks whether a vertical column placed at (px, pz) for track sample `selfIdx`
 * stays safely clear of any OTHER road segment (critical for overpass crossings).
 */
function isClearOfOtherTrackSegments(
  track: SplineTrackData,
  selfIdx: number,
  px: number,
  pz: number,
  minClearance = 16,
): boolean {
  const n = track.samples.length;
  for (let j = 0; j < n; j += 2) {
    const circ = Math.min(Math.abs(j - selfIdx), n - Math.abs(j - selfIdx));
    if (circ < 22) continue;
    const other = track.samples[j];
    const dist = Math.hypot(px - other.x, pz - other.z);
    if (dist < other.width * 0.5 + minClearance) return false;
  }
  return true;
}

export function buildTrackScene(mapDef: MapDefinition, track: SplineTrackData): BuiltTrackScene {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const cx = (track.bounds.minX + track.bounds.maxX) * 0.5;
  const cz = (track.bounds.minZ + track.bounds.maxZ) * 0.5;
  const isCyberNight = mapDef.theme === 'cyberpunk';

  // 1. Sky Dome + Sun / Hazy Moon Disc
  const skyTex = createSkyCloudTexture(mapDef.skyTop, mapDef.skyMid, mapDef.skyBottom, isCyberNight);
  if (skyTex) textures.push(skyTex);
  const skyGeo = trackGeo(new THREE.SphereGeometry(1100, 32, 20));
  const skyMat = trackMat(
    new THREE.MeshBasicMaterial({
      ...(skyTex ? { map: skyTex } : {}),
      color: skyTex ? 0xffffff : mapDef.skyMid,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    }),
  );
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.position.set(cx, 0, cz);
  group.add(skyMesh);

  if (!isCyberNight) {
    const sunDisc = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(44, 24)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: mapDef.theme === 'wangan-cyber' ? '#ffd099' : '#fffbeb',
          fog: false,
        }),
      ),
    );
    sunDisc.position.set(
      cx + mapDef.sunPos[0] * 3.5,
      mapDef.sunPos[1] * 2.8,
      cz + mapDef.sunPos[2] * 3.5,
    );
    sunDisc.lookAt(cx, 0, cz);
    group.add(sunDisc);
  }

  // 2. Ground / Ocean / Stadium Park Base
  const isWaterMap =
    mapDef.theme === 'ocean-stunt' ||
    mapDef.theme === 'pier' ||
    mapDef.theme === 'wangan-cyber' ||
    mapDef.theme === 'cyberpunk';

  if (isWaterMap) {
    const waterColor =
      mapDef.theme === 'ocean-stunt'
        ? '#0f8fc2'
        : mapDef.theme === 'pier'
          ? '#1598c4'
          : mapDef.theme === 'cyberpunk'
            ? '#0c1629'
            : '#223e6e';
    const water = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(2800, 2800)),
      trackMat(
        new THREE.MeshPhysicalMaterial({
          color: waterColor,
          roughness: isCyberNight ? 0.14 : 0.15,
          metalness: isCyberNight ? 0.42 : 0.24,
          clearcoat: 0.9,
          clearcoatRoughness: 0.1,
        }),
      ),
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set(cx, -1.8, cz);
    group.add(water);
  } else if (mapDef.theme === 'speedway') {
    // Realistic GTA V Los Santos urban asphalt city block floor + Vinewood foothills
    const cityFloor = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(2600, 2600)),
      trackMat(new THREE.MeshLambertMaterial({ color: '#474e58' })),
    );
    cityFloor.rotation.x = -Math.PI / 2;
    cityFloor.position.set(cx, 0, cz);
    cityFloor.receiveShadow = true;
    group.add(cityFloor);
  } else {
    const terrainGeo = trackGeo(buildOrganicTerrain(mapDef, track));
    const terrainMat = trackMat(new THREE.MeshLambertMaterial({ vertexColors: true }));
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.receiveShadow = true;
    group.add(terrain);
  }

  // 3. Main Road Ribbon (FIRST ribbon mesh with (samples+1)*2 verts -> +Y upward normals!)
  const asphaltTex = createAsphaltTexture(mapDef.theme);
  if (asphaltTex) textures.push(asphaltTex);
  const roadGeo = trackGeo(buildRibbonGeometry(track, (hw) => -hw, (hw) => hw, 0, 0, 15));
  const roadMat = trackMat(
    new THREE.MeshStandardMaterial({
      ...(asphaltTex ? { map: asphaltTex } : {}),
      color: asphaltTex ? 0xffffff : '#484d57',
      roughness: isCyberNight ? 0.44 : mapDef.theme === 'pier' ? 0.68 : 0.66,
      metalness: isCyberNight ? 0.16 : 0.08,
      envMapIntensity: isCyberNight ? 0.36 : 0.85,
    }),
  );
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // Structural viaduct / stunt deck edge skirts (kept shallow on overpass maps!)
  const skirtDepth = mapDef.theme === 'sakura' ? -7.0 : -1.75;
  const deckColor =
    mapDef.theme === 'speedway'
      ? '#1d5fb8' // Bold GTA Los Santos royal-blue steel deck fascia!
      : mapDef.theme === 'pier'
        ? '#d8dde3' // Bright sunlit Del Perro concrete slab edge!
        : mapDef.theme === 'cyberpunk'
          ? '#242b38'
          : '#7d8694';
  const deckMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: deckColor,
      roughness: 0.55,
      metalness: mapDef.theme === 'speedway' || isCyberNight ? 0.4 : 0.1,
      side: THREE.DoubleSide,
    }),
  );
  const deckEdgeExt = mapDef.theme === 'ocean-stunt' ? 2.5 : 1.35;
  const leftSkirtGeo = trackGeo(
    buildRibbonGeometry(track, (hw) => -hw - deckEdgeExt, (hw) => -hw - deckEdgeExt + 0.35, skirtDepth, 0.04, 12),
  );
  const rightSkirtGeo = trackGeo(
    buildRibbonGeometry(track, (hw) => hw + deckEdgeExt - 0.35, (hw) => hw + deckEdgeExt, 0.04, skirtDepth, 12),
  );
  const underDeckGeo = trackGeo(
    buildRibbonGeometry(track, (hw) => hw + deckEdgeExt - 0.1, (hw) => -hw - deckEdgeExt + 0.1, skirtDepth, skirtDepth, 14),
  );
  group.add(
    new THREE.Mesh(leftSkirtGeo, deckMat),
    new THREE.Mesh(rightSkirtGeo, deckMat),
    new THREE.Mesh(underDeckGeo, deckMat),
  );

  // 4. Outer Multi-Color Stunt Platform Trim for Pacific Ocean Stunt (race3 signature!)
  if (mapDef.theme === 'ocean-stunt') {
    const stuntColors = ['#06b6d4', '#ef4444', '#facc15', '#22c55e'];
    const trimMat = trackMat(new THREE.MeshLambertMaterial({ vertexColors: true }));
    const leftTrimGeo = trackGeo(
      buildRibbonGeometry(track, (hw) => -hw - 2.45, (hw) => -hw - 0.92, 0.04, 0.06, 12, stuntColors),
    );
    const rightTrimGeo = trackGeo(
      buildRibbonGeometry(track, (hw) => hw + 0.92, (hw) => hw + 2.45, 0.06, 0.04, 12, stuntColors),
    );
    group.add(new THREE.Mesh(leftTrimGeo, trimMat), new THREE.Mesh(rightTrimGeo, trimMat));
  }

  // 5. Crisp Apex Rumble Curbs
  const curbPrimary =
    mapDef.theme === 'cyberpunk'
      ? '#f59e0b'
      : mapDef.theme === 'wangan-cyber'
        ? '#0ea5e9'
        : mapDef.theme === 'pier'
          ? '#0284c7'
          : '#dc2626';
  const curbSecondary = mapDef.theme === 'cyberpunk' ? '#1e293b' : '#f8fafc';
  const curbTex = createCurbTexture(curbPrimary, curbSecondary);
  if (curbTex) textures.push(curbTex);
  const curbMat = trackMat(
    new THREE.MeshLambertMaterial({
      ...(curbTex ? { map: curbTex } : {}),
      color: 0xffffff,
    }),
  );
  const leftCurbGeo = trackGeo(
    buildRibbonGeometry(track, (hw) => -hw - 0.92, (hw) => -hw + 0.08, 0.06, 0.03, 5.5),
  );
  const rightCurbGeo = trackGeo(
    buildRibbonGeometry(track, (hw) => hw - 0.08, (hw) => hw + 0.92, 0.03, 0.06, 5.5),
  );
  group.add(new THREE.Mesh(leftCurbGeo, curbMat), new THREE.Mesh(rightCurbGeo, curbMat));

  // 6. Theme-Specific Guardrails / Barriers
  let barrierMat: THREE.Material;
  if (mapDef.theme === 'speedway') {
    // Iconic red-and-white diagonally striped GTA Los Santos banked barriers (race2!)
    const stripeTex = createDiagonalStripeTexture('#dc2626', '#f8fafc');
    if (stripeTex) textures.push(stripeTex);
    barrierMat = trackMat(
      new THREE.MeshLambertMaterial({
        ...(stripeTex ? { map: stripeTex } : {}),
        color: 0xffffff,
        side: THREE.DoubleSide,
      }),
    );
  } else if (mapDef.theme === 'pier') {
    barrierMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#e2e6ec',
        roughness: 0.55,
        metalness: 0.12,
        side: THREE.DoubleSide,
      }),
    );
  } else if (mapDef.theme === 'ocean-stunt') {
    barrierMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#1e2430',
        roughness: 0.45,
        metalness: 0.45,
        side: THREE.DoubleSide,
      }),
    );
  } else if (mapDef.theme === 'cyberpunk') {
    barrierMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#323a48',
        roughness: 0.42,
        metalness: 0.65,
        side: THREE.DoubleSide,
      }),
    );
  } else {
    barrierMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#cfd6de',
        roughness: 0.42,
        metalness: 0.48,
        side: THREE.DoubleSide,
      }),
    );
  }

  const wallOffset = mapDef.theme === 'ocean-stunt' ? 2.38 : 0.96;
  const wallHeight = mapDef.theme === 'speedway' ? 1.35 : 1.05;
  const leftWallGeo = trackGeo(
    buildRibbonGeometry(track, (hw) => -hw - wallOffset, (hw) => -hw - wallOffset, 0.0, wallHeight, 7),
  );
  const rightWallGeo = trackGeo(
    buildRibbonGeometry(track, (hw) => hw + wallOffset, (hw) => hw + wallOffset, wallHeight, 0.0, 7),
  );
  group.add(new THREE.Mesh(leftWallGeo, barrierMat), new THREE.Mesh(rightWallGeo, barrierMat));

  // Accent strip along barrier top
  const railAccentColor =
    mapDef.theme === 'cyberpunk'
      ? '#f59e0b'
      : mapDef.theme === 'speedway'
        ? '#1d5fb8'
        : mapDef.theme === 'ocean-stunt'
          ? '#f8fafc'
          : mapDef.theme === 'pier'
            ? '#0284c7'
            : mapDef.theme === 'sakura'
              ? '#f472b6'
              : '#00e5ff';
  const railAccentMat = trackMat(
    new THREE.MeshBasicMaterial({ color: railAccentColor, side: THREE.DoubleSide }),
  );
  const leftAccentGeo = trackGeo(
    buildRibbonGeometry(
      track,
      (hw) => -hw - wallOffset + 0.08,
      (hw) => -hw - wallOffset + 0.08,
      wallHeight - 0.28,
      wallHeight - 0.08,
      8,
    ),
  );
  const rightAccentGeo = trackGeo(
    buildRibbonGeometry(
      track,
      (hw) => hw + wallOffset - 0.08,
      (hw) => hw + wallOffset - 0.08,
      wallHeight - 0.08,
      wallHeight - 0.28,
      8,
    ),
  );
  group.add(new THREE.Mesh(leftAccentGeo, railAccentMat), new THREE.Mesh(rightAccentGeo, railAccentMat));

  // 7. Start/Finish Gantry Arch + Checkered Strip + Sector Markers
  const s0 = track.samples[0];
  const startHeading = Math.atan2(s0.tx, s0.tz);
  const startGroup = new THREE.Group();
  startGroup.position.set(s0.x, s0.y, s0.z);
  startGroup.rotation.y = startHeading;

  const checkTex = createCheckeredTexture();
  if (checkTex) textures.push(checkTex);
  const strip = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(s0.width - 0.4, 3.4)),
    trackMat(new THREE.MeshLambertMaterial({ ...(checkTex ? { map: checkTex } : {}), color: 0xffffff })),
  );
  strip.rotation.x = -Math.PI / 2;
  strip.position.y = 0.04;
  strip.receiveShadow = true;
  startGroup.add(strip);

  const archMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isCyberNight ? '#1e2636' : '#f1f5f9',
      roughness: 0.35,
      metalness: 0.45,
    }),
  );
  const archAccentMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: isCyberNight ? '#fbbf24' : mapDef.theme === 'speedway' ? '#1d5fb8' : '#d9232e',
    }),
  );
  const colGeo = trackGeo(new THREE.CylinderGeometry(0.45, 0.56, 8.2, 12));
  const halfStartW = s0.width * 0.5 + wallOffset + 0.45;
  const pL = new THREE.Mesh(colGeo, archMat);
  pL.position.set(-halfStartW, 4.1, 0);
  const pR = new THREE.Mesh(colGeo, archMat);
  pR.position.set(halfStartW, 4.1, 0);

  const spanBar = new THREE.Mesh(
    trackGeo(new THREE.CapsuleGeometry(0.7, s0.width + wallOffset * 2 + 0.6, 6, 12)),
    archMat,
  );
  spanBar.rotation.z = Math.PI / 2;
  spanBar.position.set(0, 7.9, 0);

  const stripeBar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(s0.width + wallOffset * 2, 0.36, 1.46)),
    archAccentMat,
  );
  stripeBar.position.set(0, 7.9, 0);
  startGroup.add(pL, pR, spanBar, stripeBar);
  group.add(startGroup);

  // Sector timing arches at s = 0.33 and 0.66
  const cpMat = trackMat(
    new THREE.MeshStandardMaterial({ color: isCyberNight ? '#334155' : '#e2e8f0', roughness: 0.4 }),
  );
  const cpTopMat = trackMat(
    new THREE.MeshBasicMaterial({ color: isCyberNight ? '#00e5ff' : '#d9232e' }),
  );
  for (const frac of [0.33, 0.66]) {
    const sc = track.samples[Math.floor(track.samples.length * frac)];
    const cg = new THREE.Group();
    cg.position.set(sc.x, sc.y, sc.z);
    cg.rotation.y = Math.atan2(sc.tx, sc.tz);
    const poleGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 5.8, 8));
    const hw = sc.width * 0.5 + wallOffset + 0.25;
    const cL = new THREE.Mesh(poleGeo, cpMat);
    cL.position.set(-hw, 2.9, 0);
    const cR = new THREE.Mesh(poleGeo, cpMat);
    cR.position.set(hw, 2.9, 0);
    const bar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(hw * 2 + 0.3, 0.28, 0.3)), cpTopMat);
    bar.position.set(0, 5.7, 0);
    cg.add(cL, cR, bar);
    group.add(cg);
  }

  // 8. Outer Corner Chevrons (>>> / <<<) for High-Speed Drift Readability
  const chevRightTex = createChevronTexture(true, isCyberNight);
  const chevLeftTex = createChevronTexture(false, isCyberNight);
  if (chevRightTex) textures.push(chevRightTex);
  if (chevLeftTex) textures.push(chevLeftTex);
  const chevGeo = trackGeo(new THREE.PlaneGeometry(3.6, 1.75));
  const chevRightMat = trackMat(
    new THREE.MeshBasicMaterial({
      ...(chevRightTex ? { map: chevRightTex } : {}),
      color: 0xffffff,
      side: THREE.DoubleSide,
    }),
  );
  const chevLeftMat = trackMat(
    new THREE.MeshBasicMaterial({
      ...(chevLeftTex ? { map: chevLeftTex } : {}),
      color: 0xffffff,
      side: THREE.DoubleSide,
    }),
  );

  let distSinceChev = 999;
  const ds = track.totalLength / track.samples.length;
  for (let i = 0; i < track.samples.length; i++) {
    distSinceChev += ds;
    const s = track.samples[i];
    if (Math.abs(s.curvature) > 0.008 && distSinceChev >= 19) {
      distSinceChev = 0;
      const turningRight = s.curvature > 0;
      const side = turningRight ? -1 : 1;
      const lat = side * (s.width * 0.5 + wallOffset + 0.35);
      const sign = new THREE.Mesh(chevGeo, turningRight ? chevRightMat : chevLeftMat);
      sign.position.set(
        s.x + s.rx * lat,
        s.y + lat * Math.sin(s.bank) + 2.15,
        s.z + s.rz * lat,
      );
      sign.rotation.y = Math.atan2(-s.tx, -s.tz) + side * 0.22;
      group.add(sign);
    }
  }

  // 9. Rich World-Specific Architecture, Intersections, Flying Stunt Cars & Landmarks
  const animators: Array<(timeSec: number) => void> = [];
  addWorldScenery(group, mapDef, track, trackGeo, trackMat, textures, animators);

  return {
    group,
    update: (timeSec: number) => {
      for (const fn of animators) fn(timeSec);
    },
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}

function addPalmTrees(
  group: THREE.Group,
  positions: Array<{ x: number; y: number; z: number; scale: number; yaw: number }>,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
): void {
  if (positions.length === 0) return;
  const dummy = new THREE.Object3D();

  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.46, 12.5, 8));
  const trunkMat = trackMat(new THREE.MeshLambertMaterial({ color: '#785e46' }));
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, positions.length);

  // Lush layered drooping California palm canopy (10 arched tapered fronds per palm!)
  const frondGeo = trackGeo(new THREE.ConeGeometry(0.95, 5.2, 4));
  frondGeo.scale(1.0, 1.0, 0.24);
  frondGeo.rotateX(Math.PI * 0.5);
  const frondMat = trackMat(new THREE.MeshLambertMaterial({ color: '#3b8c3e' }));
  const fronds = new THREE.InstancedMesh(frondGeo, frondMat, positions.length * 10);

  const crownGeo = trackGeo(new THREE.IcosahedronGeometry(1.15, 1));
  const crownMat = trackMat(new THREE.MeshLambertMaterial({ color: '#2f7334' }));
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, positions.length);

  positions.forEach((p, i) => {
    dummy.position.set(p.x, p.y + 6.2 * p.scale, p.z);
    dummy.rotation.set(0.08, p.yaw, 0.05);
    dummy.scale.setScalar(p.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    const topY = p.y + 12.2 * p.scale;
    dummy.position.set(p.x, topY, p.z);
    dummy.rotation.set(0, p.yaw, 0);
    dummy.scale.set(p.scale * 1.1, p.scale * 0.7, p.scale * 1.1);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);

    for (let f = 0; f < 10; f++) {
      const upper = f < 5;
      const a = p.yaw + ((f % 5) / 5) * Math.PI * 2 + (upper ? 0 : 0.62);
      const rad = (upper ? 2.1 : 2.5) * p.scale;
      dummy.position.set(
        p.x + Math.sin(a) * rad,
        topY + (upper ? 0.35 : -0.75) * p.scale,
        p.z + Math.cos(a) * rad,
      );
      dummy.rotation.set(upper ? 0.32 : 0.68, a, 0);
      dummy.scale.setScalar(p.scale * (upper ? 0.95 : 1.1));
      dummy.updateMatrix();
      fronds.setMatrixAt(i * 10 + f, dummy.matrix);
    }
  });
  group.add(trunks, crowns, fronds);
}

function addOrganicTrees(
  group: THREE.Group,
  positions: Array<{ x: number; y: number; z: number; scale: number; colorIdx: number }>,
  foliagePalette: ReadonlyArray<string>,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
): void {
  if (positions.length === 0) return;
  const dummy = new THREE.Object3D();

  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.46, 4.4, 8));
  const trunkMat = trackMat(new THREE.MeshLambertMaterial({ color: '#5c4033' }));
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, positions.length);

  const puffGeo = trackGeo(new THREE.IcosahedronGeometry(2.6, 1));
  const buckets: Array<Array<{ x: number; y: number; z: number; scale: number }>> =
    foliagePalette.map(() => []);

  positions.forEach((p, idx) => {
    dummy.position.set(p.x, p.y + 2.1 * p.scale, p.z);
    dummy.scale.setScalar(p.scale);
    dummy.rotation.set(0, idx * 1.1, 0);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);

    buckets[p.colorIdx % foliagePalette.length].push(p);
  });
  group.add(trunks);

  foliagePalette.forEach((hex, bIdx) => {
    const items = buckets[bIdx];
    if (items.length === 0) return;
    const mat = trackMat(new THREE.MeshLambertMaterial({ color: hex }));
    const mesh = new THREE.InstancedMesh(puffGeo, mat, items.length * 2);
    items.forEach((p, idx) => {
      dummy.position.set(p.x, p.y + 5.6 * p.scale, p.z);
      dummy.scale.set(p.scale * 1.2, p.scale * 0.92, p.scale * 1.15);
      dummy.rotation.set(idx * 0.4, idx * 0.9, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx * 2, dummy.matrix);

      dummy.position.set(p.x + 1.1 * p.scale, p.y + 7.1 * p.scale, p.z - 0.7 * p.scale);
      dummy.scale.set(p.scale * 0.85, p.scale * 0.78, p.scale * 0.85);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx * 2 + 1, dummy.matrix);
    });
    group.add(mesh);
  });
}

function addToriiGate(
  group: THREE.Group,
  x: number,
  y: number,
  z: number,
  yaw: number,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  const vermilion = trackMat(new THREE.MeshStandardMaterial({ color: '#d9232e', roughness: 0.45 }));
  const darkCap = trackMat(new THREE.MeshStandardMaterial({ color: '#1e222b', roughness: 0.5 }));
  const pillarGeo = trackGeo(new THREE.CylinderGeometry(0.36, 0.44, 9.2, 10));
  const pL = new THREE.Mesh(pillarGeo, vermilion);
  pL.position.set(-4.2, 4.6, 0);
  const pR = new THREE.Mesh(pillarGeo, vermilion);
  pR.position.set(4.2, 4.6, 0);
  const nuki = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.6, 0.55, 0.55)), vermilion);
  nuki.position.set(0, 7.6, 0);
  const kasagi = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12.2, 0.75, 0.85)), vermilion);
  kasagi.position.set(0, 9.2, 0);
  const topCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12.6, 0.32, 0.95)), darkCap);
  topCap.position.set(0, 9.65, 0);
  g.add(pL, pR, nuki, kasagi, topCap);
  group.add(g);
}

function addCitySkyline(
  group: THREE.Group,
  centerX: number,
  centerZ: number,
  baseY: number,
  radiusMin: number,
  radiusSpread: number,
  count: number,
  isNight: boolean,
  arcStart: number,
  arcSpan: number,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
  textures: THREE.Texture[],
): void {
  const dummy = new THREE.Object3D();
  const rand = (seed: number) => {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };

  const winTex = createBuildingWindowTexture(isNight);
  if (winTex) textures.push(winTex);
  const bGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const bMat = trackMat(
    new THREE.MeshStandardMaterial({
      ...(winTex ? { map: winTex } : {}),
      color: isNight ? '#ffffff' : '#d5e0ec',
      emissive: isNight ? '#1b2640' : '#000000',
      emissiveIntensity: isNight ? 0.55 : 0,
      roughness: 0.48,
      metalness: 0.35,
    }),
  );

  const bMesh = new THREE.InstancedMesh(bGeo, bMat, count);
  const neonStrips: Array<{ x: number; y: number; z: number; w: number; colorIdx: number }> = [];

  for (let i = 0; i < count; i++) {
    const a = arcStart + (i / count) * arcSpan;
    const rad = radiusMin + rand(i * 13) * radiusSpread;
    const h = (isNight ? 85 : 55) + rand(i * 7) * (isNight ? 185 : 130);
    const w = 20 + rand(i * 3) * 28;
    const d = 20 + rand(i * 5) * 28;
    const px = centerX + Math.cos(a) * rad;
    const pz = centerZ + Math.sin(a) * rad;
    dummy.position.set(px, baseY + h * 0.5, pz);
    dummy.scale.set(w, h, d);
    dummy.rotation.set(0, rand(i) * 0.4, 0);
    dummy.updateMatrix();
    bMesh.setMatrixAt(i, dummy.matrix);

    if (isNight && i % 3 === 0) {
      neonStrips.push({ x: px, y: baseY + h + 2.5, z: pz, w: w * 0.85, colorIdx: i % 3 });
    }
  }
  group.add(bMesh);

  if (isNight && neonStrips.length > 0) {
    const colors = ['#00e5ff', '#f59e0b', '#ff2e93'];
    const capGeo = trackGeo(new THREE.BoxGeometry(1, 3.2, 1));
    colors.forEach((hex, ci) => {
      const items = neonStrips.filter((n) => n.colorIdx === ci);
      if (items.length === 0) return;
      const inst = new THREE.InstancedMesh(capGeo, trackMat(new THREE.MeshBasicMaterial({ color: hex })), items.length);
      items.forEach((p, idx) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.scale.set(p.w, 1, p.w);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
      });
      group.add(inst);
    });
  }
}

function addElevatedSupportPiers(
  group: THREE.Group,
  track: SplineTrackData,
  baseY: number,
  colorHex: string,
  step: number,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
): void {
  const mat = trackMat(
    new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.48, metalness: 0.35 }),
  );
  const colGeo = trackGeo(new THREE.CylinderGeometry(0.85, 1.05, 1, 8));
  const placements: Array<{ x: number; y: number; z: number; h: number }> = [];

  for (let i = 0; i < track.samples.length; i += step) {
    const s = track.samples[i];
    const h = s.y - 1.5 - baseY;
    if (h <= 1.2) continue;
    for (const side of [-1, 1]) {
      const lat = side * (s.width * 0.42);
      const px = s.x + s.rx * lat;
      const pz = s.z + s.rz * lat;
      // Never drop a support column through another roadway underneath an overpass!
      if (!isClearOfOtherTrackSegments(track, i, px, pz, 14)) continue;
      placements.push({ x: px, y: baseY + h * 0.5, z: pz, h });
    }
  }

  if (placements.length === 0) return;
  const inst = new THREE.InstancedMesh(colGeo, mat, placements.length);
  const dummy = new THREE.Object3D();
  placements.forEach((p, idx) => {
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, p.h, 1);
    dummy.updateMatrix();
    inst.setMatrixAt(idx, dummy.matrix);
  });
  group.add(inst);
}

function createCrosswalkIntersectionTexture(isNight: boolean): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const S = 512;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = isNight ? '#1f2532' : '#404652';
  ctx.fillRect(0, 0, S, S);

  // Double yellow centerlines on cross-avenue arms
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, S / 2 - 8, 128, 5);
  ctx.fillRect(0, S / 2 + 3, 128, 5);
  ctx.fillRect(S - 128, S / 2 - 8, 128, 5);
  ctx.fillRect(S - 128, S / 2 + 3, 128, 5);

  // White stop lines + zebra crosswalk bars on all 4 intersection approaches
  ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
  ctx.fillRect(128, 118, 256, 8);
  ctx.fillRect(128, S - 126, 256, 8);
  ctx.fillRect(118, 128, 8, 256);
  ctx.fillRect(S - 126, 128, 8, 256);

  for (let k = 142; k < S - 142; k += 28) {
    // Top & bottom zebra crosswalks
    ctx.fillRect(k, 76, 14, 34);
    ctx.fillRect(k, S - 110, 14, 34);
    // Left & right zebra crosswalks
    ctx.fillRect(76, k, 34, 14);
    ctx.fillRect(S - 110, k, 34, 14);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Adds realistic GTA V 4-way urban cross-street intersections (zebra crosswalks,
 * perpendicular avenues, cantilevered Los Santos traffic light gantries & street signs).
 */
function addUrbanIntersections(
  group: THREE.Group,
  track: SplineTrackData,
  fractions: ReadonlyArray<number>,
  isNight: boolean,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
  textures: THREE.Texture[],
): void {
  const interTex = createCrosswalkIntersectionTexture(isNight);
  if (interTex) textures.push(interTex);

  const boxMat = trackMat(
    new THREE.MeshStandardMaterial({
      ...(interTex ? { map: interTex } : {}),
      color: 0xffffff,
      roughness: isNight ? 0.42 : 0.68,
      metalness: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  const crossRoadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isNight ? '#1d2330' : '#3e4450',
      roughness: 0.68,
      metalness: 0.08,
    }),
  );
  const yellowLineMat = trackMat(new THREE.MeshBasicMaterial({ color: '#eab308' }));
  const sidewalkMat = trackMat(new THREE.MeshLambertMaterial({ color: isNight ? '#333b4a' : '#9aa3af' }));
  const poleMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4, metalness: 0.65 }),
  );
  const signGreenMat = trackMat(new THREE.MeshBasicMaterial({ color: '#15803d' }));
  const redLightMat = trackMat(new THREE.MeshBasicMaterial({ color: '#ef4444' }));
  const amberLightMat = trackMat(new THREE.MeshBasicMaterial({ color: '#fbbf24' }));
  const greenLightMat = trackMat(new THREE.MeshBasicMaterial({ color: '#22c55e' }));

  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 7.6, 8));
  const armGeo = trackGeo(new THREE.BoxGeometry(9.6, 0.22, 0.22));
  const headGeo = trackGeo(new THREE.BoxGeometry(0.46, 1.25, 0.36));
  const bulbGeo = trackGeo(new THREE.SphereGeometry(0.13, 8, 8));
  const signGeo = trackGeo(new THREE.BoxGeometry(2.6, 0.52, 0.08));

  for (const frac of fractions) {
    const idx = Math.floor(track.samples.length * frac) % track.samples.length;
    const s = track.samples[idx];
    // Skip steeply banked or high-overpass bridge samples
    if (Math.abs(s.bank) > 0.05 || s.y > 10.5) continue;

    const ig = new THREE.Group();
    ig.position.set(s.x, s.y, s.z);
    ig.rotation.y = Math.atan2(s.tx, s.tz);

    // Flush 4-way crosswalk intersection pad right across the roadway
    const padSize = s.width + 8.5;
    const pad = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(padSize, padSize)), boxMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.y = 0.03;
    ig.add(pad);

    // Perpendicular cross-avenues extending 140m left & right from the intersection!
    const armLen = 140;
    const armW = 16;
    for (const side of [-1, 1]) {
      const cxOff = side * (s.width * 0.5 + armLen * 0.5 + 1.2);
      const arm = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(armLen, armW)), crossRoadMat);
      arm.rotation.x = -Math.PI / 2;
      arm.position.set(cxOff, -0.02, 0);

      const yLine = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(armLen, 0.35)), yellowLineMat);
      yLine.rotation.x = -Math.PI / 2;
      yLine.position.set(cxOff, 0.01, 0);

      const walkL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(armLen, 0.25, 2.6)), sidewalkMat);
      walkL.position.set(cxOff, 0.05, armW * 0.5 + 1.3);
      const walkR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(armLen, 0.25, 2.6)), sidewalkMat);
      walkR.position.set(cxOff, 0.05, -armW * 0.5 - 1.3);
      ig.add(arm, yLine, walkL, walkR);
    }

    // Diagonal GTA V cantilevered traffic signal gantries on opposite corners
    for (const corner of [-1, 1]) {
      const gx = corner * (s.width * 0.5 + 2.1);
      const gz = corner * (padSize * 0.42);
      const tg = new THREE.Group();
      tg.position.set(gx, 0, gz);

      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.y = 3.8;
      const arm = new THREE.Mesh(armGeo, poleMat);
      arm.position.set(-corner * 4.6, 7.2, 0);
      const streetSign = new THREE.Mesh(signGeo, signGreenMat);
      streetSign.position.set(-corner * 2.5, 7.55, 0);
      tg.add(pole, arm, streetSign);

      for (const hx of [-corner * 3.8, -corner * 7.8]) {
        const head = new THREE.Mesh(headGeo, poleMat);
        head.position.set(hx, 6.65, 0);
        const bRed = new THREE.Mesh(bulbGeo, redLightMat);
        bRed.position.set(hx, 7.02, -corner * 0.18);
        const bAmb = new THREE.Mesh(bulbGeo, amberLightMat);
        bAmb.position.set(hx, 6.65, -corner * 0.18);
        const bGrn = new THREE.Mesh(bulbGeo, greenLightMat);
        bGrn.position.set(hx, 6.28, -corner * 0.18);
        tg.add(head, bRed, bAmb, bGrn);
      }
      ig.add(tg);
    }

    group.add(ig);
  }
}

/**
 * Adds GTA V Cunning Stunts launch/landing ramps & animated 3D Flying Cars soaring
 * in real parabolic arcs across intersections and from one end of the map to the other!
 */
function addFlyingStuntCars(
  group: THREE.Group,
  track: SplineTrackData,
  cx: number,
  cz: number,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
  animators: Array<(timeSec: number) => void>,
): void {
  interface FlightPath {
    startX: number;
    startY: number;
    startZ: number;
    endX: number;
    endY: number;
    endZ: number;
    arcHeight: number;
    durationSec: number;
    phase: number;
    barrelRoll: boolean;
    colorHex: string;
  }

  const carPalette = [
    '#ef4444', // Torino Red
    '#facc15', // Race Yellow
    '#06b6d4', // Ultra Cyan
    '#f97316', // Sunset Orange
    '#22c55e', // Lime Stunt
    '#f8fafc', // Pearl White
    '#ec4899', // Vice Pink
    '#3b82f6', // Cobalt GT
  ];

  const flights: FlightPath[] = [];

  // 1. 8 Intersection Cross-Jump Stunt Flights (launching off stunt ramps right across the road ahead!)
  const jumpFracs = [0.04, 0.14, 0.27, 0.39, 0.52, 0.65, 0.78, 0.90];
  const rampFrameMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#1d5fb8', roughness: 0.42, metalness: 0.4 }),
  );
  const rampDeckMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.45 }),
  );
  const rampStripeMat = trackMat(new THREE.MeshBasicMaterial({ color: '#facc15' }));
  const rampGeo = trackGeo(new THREE.BoxGeometry(7.5, 0.7, 16));
  const rampLegGeo = trackGeo(new THREE.BoxGeometry(7.2, 5.4, 1.2));

  jumpFracs.forEach((frac, idx) => {
    const s = track.samples[Math.floor(track.samples.length * frac) % track.samples.length];
    const dirSign = idx % 2 === 0 ? 1 : -1;
    const spanDist = 68 + (idx % 3) * 18;

    const startX = s.x + s.rx * dirSign * spanDist;
    const startZ = s.z + s.rz * dirSign * spanDist;
    const endX = s.x - s.rx * dirSign * spanDist;
    const endZ = s.z - s.rz * dirSign * spanDist;
    const launchY = Math.max(2, s.y + 1.5);

    // Place visible angled launch & landing stunt ramps flanking the roadway!
    const launchYaw = Math.atan2(endX - startX, endZ - startZ);
    for (const [rx, rz, ryaw, pitchSign] of [
      [startX, startZ, launchYaw, -0.38],
      [endX, endZ, launchYaw + Math.PI, -0.38],
    ] as Array<[number, number, number, number]>) {
      if (!isClearOfOtherTrackSegments(track, Math.floor(track.samples.length * frac), rx, rz, 18)) {
        continue;
      }
      const rg = new THREE.Group();
      rg.position.set(rx, launchY - 1.2, rz);
      rg.rotation.y = ryaw;
      const deck = new THREE.Mesh(rampGeo, rampDeckMat);
      deck.rotation.x = pitchSign;
      deck.position.y = 2.6;
      const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 0.74, 15.8)), rampStripeMat);
      stripe.rotation.x = pitchSign;
      stripe.position.y = 2.62;
      const leg = new THREE.Mesh(rampLegGeo, rampFrameMat);
      leg.position.set(0, 1.8, 5.2);
      rg.add(deck, stripe, leg);
      group.add(rg);
    }

    flights.push({
      startX,
      startY: launchY + 3.2,
      startZ,
      endX,
      endY: launchY + 3.2,
      endZ,
      arcHeight: 16 + (idx % 3) * 5,
      durationSec: 2.6 + (idx % 3) * 0.35,
      phase: idx * 0.29,
      barrelRoll: idx % 4 === 3,
      colorHex: carPalette[idx % carPalette.length],
    });
  });

  // 2. 6 End-to-End Skyline Mega-Jump Cars flying all the way from one end of the map to the other!
  const spanX = Math.max(260, track.bounds.maxX - track.bounds.minX);
  const spanZ = Math.max(260, track.bounds.maxZ - track.bounds.minZ);
  const endToEndSpecs: Array<[number, number, number, number, number]> = [
    [cx - spanX * 0.65, cz - spanZ * 0.45, cx + spanX * 0.65, cz + spanZ * 0.45, 42],
    [cx + spanX * 0.65, cz - spanZ * 0.35, cx - spanX * 0.65, cz + spanZ * 0.40, 46],
    [cx - spanX * 0.20, cz - spanZ * 0.68, cx + spanX * 0.25, cz + spanZ * 0.68, 38],
    [cx + spanX * 0.55, cz + spanZ * 0.55, cx - spanX * 0.55, cz - spanZ * 0.50, 44],
    [cx - spanX * 0.60, cz + spanZ * 0.15, cx + spanX * 0.60, cz - spanZ * 0.15, 36],
    [cx + spanX * 0.15, cz + spanZ * 0.65, cx - spanX * 0.25, cz - spanZ * 0.65, 40],
  ];
  endToEndSpecs.forEach(([sx, sz, ex, ez, apex], k) => {
    flights.push({
      startX: sx,
      startY: 12,
      startZ: sz,
      endX: ex,
      endY: 12,
      endZ: ez,
      arcHeight: apex,
      durationSec: 5.4 + (k % 3) * 0.6,
      phase: k * 0.19,
      barrelRoll: k % 2 === 1,
      colorHex: carPalette[(k + 2) % carPalette.length],
    });
  });

  // Shared lightweight 3D stunt supercar geometry for crisp 60fps flight
  const bodyGeo = trackGeo(new THREE.BoxGeometry(2.05, 0.58, 4.6));
  const cabinGeo = trackGeo(new THREE.BoxGeometry(1.58, 0.46, 2.2));
  const wingGeo = trackGeo(new THREE.BoxGeometry(2.0, 0.08, 0.36));
  const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.35, 0.35, 0.28, 12));
  wheelGeo.rotateZ(Math.PI / 2);
  const headGeo = trackGeo(new THREE.BoxGeometry(1.75, 0.12, 0.08));
  const tailGeo = trackGeo(new THREE.BoxGeometry(1.85, 0.14, 0.08));
  const flameGeo = trackGeo(new THREE.ConeGeometry(0.28, 3.8, 10));
  flameGeo.rotateX(-Math.PI / 2);
  flameGeo.translate(0, 0, -1.9);

  const glassMat = trackMat(new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.15, metalness: 0.6 }));
  const tireMat = trackMat(new THREE.MeshLambertMaterial({ color: '#111827' }));
  const headMat = trackMat(new THREE.MeshBasicMaterial({ color: '#e0f2fe' }));
  const tailMat = trackMat(new THREE.MeshBasicMaterial({ color: '#ef4444' }));
  const trailMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  // Spawn 2 staggered cars per flight path (= 28 live flying cars soaring across the sky!)
  const activeActors: Array<{ mesh: THREE.Group; flight: FlightPath; subOffset: number }> = [];

  for (const flight of flights) {
    const paintMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: flight.colorHex,
        roughness: 0.22,
        metalness: 0.62,
      }),
    );

    for (const subOffset of [0, 0.5]) {
      const car = new THREE.Group();
      car.rotation.order = 'YXZ';

      const body = new THREE.Mesh(bodyGeo, paintMat);
      body.position.y = 0.42;
      const cabin = new THREE.Mesh(cabinGeo, glassMat);
      cabin.position.set(0, 0.88, -0.15);
      const wing = new THREE.Mesh(wingGeo, glassMat);
      wing.position.set(0, 0.96, -2.1);

      const hl = new THREE.Mesh(headGeo, headMat);
      hl.position.set(0, 0.46, 2.31);
      const tl = new THREE.Mesh(tailGeo, tailMat);
      tl.position.set(0, 0.52, -2.31);
      const flame = new THREE.Mesh(flameGeo, trailMat);
      flame.position.set(0, 0.36, -2.32);

      car.add(body, cabin, wing, hl, tl, flame);
      for (const [wx, wz] of [
        [-0.95, 1.38],
        [0.95, 1.38],
        [-0.95, -1.35],
        [0.95, -1.35],
      ]) {
        const w = new THREE.Mesh(wheelGeo, tireMat);
        w.position.set(wx, 0.35, wz);
        car.add(w);
      }

      group.add(car);
      activeActors.push({ mesh: car, flight, subOffset });
    }
  }

  animators.push((timeSec: number) => {
    for (const actor of activeActors) {
      const f = actor.flight;
      const u = (((timeSec / f.durationSec + f.phase + actor.subOffset) % 1) + 1) % 1;
      const dx = f.endX - f.startX;
      const dz = f.endZ - f.startZ;
      const horizDist = Math.hypot(dx, dz) || 1;

      const x = f.startX + dx * u;
      const z = f.startZ + dz * u;
      const y = f.startY + (f.endY - f.startY) * u + 4 * f.arcHeight * u * (1 - u);

      // Exact tangent slope dy/du = (endY - startY) + 4 * arcHeight * (1 - 2u)
      const dyDu = f.endY - f.startY + 4 * f.arcHeight * (1 - 2 * u);
      const pitch = -Math.atan2(dyDu, horizDist);
      const yaw = Math.atan2(dx, dz);
      const roll = f.barrelRoll ? u * Math.PI * 2 : Math.sin(u * Math.PI) * 0.12;

      actor.mesh.position.set(x, y, z);
      actor.mesh.rotation.set(pitch, yaw, roll);
    }
  });
}

function addWorldScenery(
  group: THREE.Group,
  mapDef: MapDefinition,
  track: SplineTrackData,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
  textures: THREE.Texture[],
  animators: Array<(timeSec: number) => void>,
): void {
  const cx = (track.bounds.minX + track.bounds.maxX) * 0.5;
  const cz = (track.bounds.minZ + track.bounds.maxZ) * 0.5;
  const rand = (seed: number) => {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };

  if (mapDef.theme === 'cyberpunk') {
    // === NIGHT CITY EXPRESS (Cyberpunk 2077 / race1.png) ===
    addElevatedSupportPiers(group, track, -2, '#232a36', 14, trackGeo, trackMat);

    // 1. Warm Sodium Overhead Highway Light Poles (every ~14 samples)
    const poleMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#394456', roughness: 0.4, metalness: 0.7 }),
    );
    const lampMat = trackMat(new THREE.MeshBasicMaterial({ color: '#ffbb55' }));
    const poleGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.22, 9.6, 8));
    const armGeo = trackGeo(new THREE.BoxGeometry(5.6, 0.22, 0.24));
    const lampGeo = trackGeo(new THREE.BoxGeometry(2.8, 0.16, 0.52));

    for (let i = 10; i < track.samples.length; i += 14) {
      const s = track.samples[i];
      const side = (i / 14) % 2 === 0 ? 1 : -1;
      const lat = side * (s.width * 0.5 + 1.35);
      const lg = new THREE.Group();
      lg.position.set(s.x + s.rx * lat, s.y, s.z + s.rz * lat);
      lg.rotation.y = Math.atan2(s.tx, s.tz);

      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.y = 4.8;
      const arm = new THREE.Mesh(armGeo, poleMat);
      arm.position.set(-side * 2.6, 9.4, 0);
      const lamp = new THREE.Mesh(lampGeo, lampMat);
      lamp.position.set(-side * 4.4, 9.25, 0);
      lg.add(pole, arm, lamp);
      group.add(lg);
    }

    // 2. Towering Glowing Neon Cyber Billboards along highway bends
    const billboardSpecs = [
      { label: 'NIGHT CITY', accent: '#00e5ff', sub: 'SECTOR 77 · EXPRESS' },
      { label: 'KUSANAGI', accent: '#ff2e93', sub: 'HYPER-DRIFT DIVISION' },
      { label: 'CYBER 2077', accent: '#fbbf24', sub: 'N2O OVERDRIVE ZONE' },
      { label: 'ARASAKA GT', accent: '#f43f5e', sub: 'MIDNIGHT RUNWAY' },
    ];
    const boardGeo = trackGeo(new THREE.BoxGeometry(16, 8, 0.7));
    const frameMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1a202e', roughness: 0.45, metalness: 0.6 }));
    const legGeo = trackGeo(new THREE.CylinderGeometry(0.45, 0.55, 16, 8));

    for (let b = 0; b < 8; b++) {
      const idx = Math.floor(((b + 0.4) / 8) * track.samples.length);
      const s = track.samples[idx];
      const spec = billboardSpecs[b % billboardSpecs.length];
      const side = b % 2 === 0 ? 1 : -1;
      const dist = s.width * 0.5 + 15;
      const bx = s.x + s.rx * side * dist;
      const bz = s.z + s.rz * side * dist;
      if (!isClearOfOtherTrackSegments(track, idx, bx, bz, 12)) continue;

      const tex = createCyberBillboardTexture(spec.label, spec.accent, spec.sub);
      if (tex) textures.push(tex);
      const faceMat = trackMat(
        new THREE.MeshBasicMaterial({ ...(tex ? { map: tex } : {}), color: 0xffffff }),
      );
      const bg = new THREE.Group();
      bg.position.set(bx, s.y - 2, bz);
      bg.rotation.y = Math.atan2(-s.tx, -s.tz) + side * 0.45;
      const legL = new THREE.Mesh(legGeo, frameMat);
      legL.position.set(-5.2, 8, 0);
      const legR = new THREE.Mesh(legGeo, frameMat);
      legR.position.set(5.2, 8, 0);
      const board = new THREE.Mesh(boardGeo, [frameMat, frameMat, frameMat, frameMat, faceMat, faceMat]);
      board.position.set(0, 15.5, 0);
      bg.add(legL, legR, board);
      group.add(bg);
    }

    // 3. Dense Cyberpunk Megacity Neon Skyscraper Ring + Intersections + Flying Cyber-Cars!
    addUrbanIntersections(group, track, [0.06, 0.24, 0.46, 0.70, 0.88], true, trackGeo, trackMat, textures);
    addFlyingStuntCars(group, track, cx, cz, trackGeo, trackMat, animators);
    addCitySkyline(group, cx, cz, -4, 340, 290, 96, true, 0, Math.PI * 2, trackGeo, trackMat, textures);
  } else if (mapDef.theme === 'speedway') {
    // === LOS SANTOS DOWNTOWN GP (Real-Life GTA V Multi-Intersection + Flying Stunt Cars!) ===
    // 1. Royal-Blue & Concrete Freeway Viaduct Piers on elevated sections
    addElevatedSupportPiers(group, track, 0, '#1d5fb8', 10, trackGeo, trackMat);

    // 2. 7 Realistic GTA V 4-Way Urban Intersections (Zebra Crosswalks + Cantilever Traffic Signals!)
    addUrbanIntersections(
      group,
      track,
      [0.03, 0.08, 0.15, 0.34, 0.80, 0.88, 0.95],
      false,
      trackGeo,
      trackMat,
      textures,
    );

    // 3. Flying Stunt Cars Launching From One End to the Other & Across Intersections!
    addFlyingStuntCars(group, track, cx, cz, trackGeo, trackMat, animators);

    // 4. Downtown Los Santos Street-Side Glass Office Blocks & Mid-Rise Towers (right along the boulevards!)
    const winTex = createBuildingWindowTexture(false);
    if (winTex) textures.push(winTex);
    const towerMat = trackMat(
      new THREE.MeshStandardMaterial({
        ...(winTex ? { map: winTex } : {}),
        color: '#dce6f2',
        roughness: 0.42,
        metalness: 0.38,
      }),
    );
    const bGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
    const urbanBlocks: Array<{ x: number; z: number; w: number; h: number; d: number; yaw: number }> = [];
    for (let i = 0; i < track.samples.length; i += 14) {
      const s = track.samples[i];
      for (const side of [-1, 1]) {
        const dist = s.width * 0.5 + 34 + rand(i * 7 + side) * 48;
        const bx = s.x + s.rx * side * dist;
        const bz = s.z + s.rz * side * dist;
        if (!isClearOfOtherTrackSegments(track, i, bx, bz, 26)) continue;
        const check = projectToTrack(track, bx, bz);
        if (Math.sqrt(check.distSq) < check.halfWidth + 26) continue;
        urbanBlocks.push({
          x: bx,
          z: bz,
          w: 22 + rand(i * 3 + side) * 20,
          h: 36 + rand(i * 11 + side) * 95,
          d: 22 + rand(i * 5 + side) * 20,
          yaw: Math.atan2(s.tx, s.tz),
        });
      }
    }
    if (urbanBlocks.length > 0) {
      const dummy = new THREE.Object3D();
      const inst = new THREE.InstancedMesh(bGeo, towerMat, urbanBlocks.length);
      urbanBlocks.forEach((b, k) => {
        dummy.position.set(b.x, b.h * 0.5, b.z);
        dummy.scale.set(b.w, b.h, b.d);
        dummy.rotation.set(0, b.yaw, 0);
        dummy.updateMatrix();
        inst.setMatrixAt(k, dummy.matrix);
      });
      group.add(inst);
    }

    // 5. Iconic Red-and-White Striped Overhead Stunt Tunnel Arch on elevated freeway bend
    const tunnelStripeTex = createDiagonalStripeTexture('#dc2626', '#f8fafc');
    if (tunnelStripeTex) {
      tunnelStripeTex.repeat.set(6, 2);
      textures.push(tunnelStripeTex);
    }
    const tunnelMat = trackMat(
      new THREE.MeshStandardMaterial({
        ...(tunnelStripeTex ? { map: tunnelStripeTex } : {}),
        color: 0xffffff,
        roughness: 0.45,
        side: THREE.DoubleSide,
      }),
    );
    const blueRingMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#1d5fb8', roughness: 0.4, metalness: 0.4 }),
    );
    for (let i = 290; i <= 332; i += 6) {
      const s = track.samples[i % track.samples.length];
      const ag = new THREE.Group();
      ag.position.set(s.x, s.y, s.z);
      ag.rotation.y = Math.atan2(s.tx, s.tz);
      const arch = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(s.width * 0.58, s.width * 0.58, 12.5, 18, 1, true, 0, Math.PI)),
        tunnelMat,
      );
      arch.rotation.z = Math.PI / 2;
      arch.rotation.y = Math.PI / 2;
      const rib = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(s.width * 0.59, 0.38, 8, 22, Math.PI)),
        blueRingMat,
      );
      ag.add(arch, rib);
      group.add(ag);
    }

    // 3. Suspended Central Dark Jumbotron Scoreboard Cube high over infield
    const jumbo = new THREE.Group();
    jumbo.position.set(cx, 54, cz);
    const jumboFrameMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#1e242e', roughness: 0.45, metalness: 0.5 }),
    );
    const jumboScreenTex = createCyberBillboardTexture('LOS SANTOS', '#38bdf8', 'TIME ATTACK · LIVE');
    if (jumboScreenTex) textures.push(jumboScreenTex);
    const jumboScreenMat = trackMat(
      new THREE.MeshBasicMaterial({ ...(jumboScreenTex ? { map: jumboScreenTex } : {}), color: 0xffffff }),
    );
    const jumboBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(34, 15, 34)),
      [jumboScreenMat, jumboScreenMat, jumboFrameMat, jumboFrameMat, jumboScreenMat, jumboScreenMat],
    );
    const cableMat = trackMat(new THREE.MeshBasicMaterial({ color: '#475569' }));
    for (const [ox, oz] of [[-120, -120], [120, -120], [-120, 120], [120, 120]]) {
      const len = Math.hypot(ox, 28, oz);
      const cable = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.18, len, 5)), cableMat);
      cable.position.set(ox * 0.5, 14, oz * 0.5);
      cable.lookAt(cx + ox, 82, cz + oz);
      cable.rotateX(Math.PI / 2);
      jumbo.add(cable);
    }
    jumbo.add(jumboBody);
    group.add(jumbo);

    // 4. 4 Tall Yellow Lattice Crane Towers around the stadium perimeter
    const craneYellow = trackMat(new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.42, metalness: 0.35 }));
    const craneDark = trackMat(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5 }));
    const towerGeo = trackGeo(new THREE.BoxGeometry(3.6, 86, 3.6));
    const jibGeo = trackGeo(new THREE.BoxGeometry(58, 2.8, 3.2));
    const cranePositions: Array<[number, number, number]> = [
      [cx - 210, cz + 210, 0.7],
      [cx + 185, cz + 180, -0.8],
      [cx - 230, cz - 205, 2.2],
      [cx + 180, cz - 210, -2.3],
    ];
    for (const [x, z, yaw] of cranePositions) {
      const cg = new THREE.Group();
      cg.position.set(x, 0, z);
      cg.rotation.y = yaw;
      const mast = new THREE.Mesh(towerGeo, craneYellow);
      mast.position.y = 43;
      const jib = new THREE.Mesh(jibGeo, craneYellow);
      jib.position.set(14, 83, 0);
      const cab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.5, 4.5, 5.5)), craneDark);
      cab.position.set(-2, 79, 0);
      cg.add(mast, jib, cab);
      group.add(cg);
    }

    // 5. Emerald Infield Ponds + California Palm Trees
    const pondMat = trackMat(
      new THREE.MeshPhysicalMaterial({ color: '#1c96b0', roughness: 0.14, clearcoat: 0.9 }),
    );
    for (const [px, pz, rad] of [
      [cx - 55, cz + 45, 36],
      [cx + 35, cz - 85, 30],
    ]) {
      const pond = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(rad, 24)), pondMat);
      pond.rotation.x = -Math.PI / 2;
      pond.position.set(px, 0.15, pz);
      group.add(pond);
    }

    const palms: Array<{ x: number; y: number; z: number; scale: number; yaw: number }> = [];
    for (let i = 0; i < 65; i++) {
      const a = (i / 65) * Math.PI * 2;
      const rad = 40 + rand(i * 11) * 290;
      const px = cx + Math.cos(a) * rad;
      const pz = cz + Math.sin(a) * rad;
      const check = projectToTrack(track, px, pz);
      if (Math.sqrt(check.distSq) < check.halfWidth + 10) continue;
      palms.push({ x: px, y: 0, z: pz, scale: 0.9 + rand(i * 5) * 0.55, yaw: rand(i) * 6.28 });
    }
    addPalmTrees(group, palms, trackGeo, trackMat);

    // 6. Sunlit Distant Los Santos Foothills + Downtown Glass Skyline
    const hillMat = trackMat(new THREE.MeshLambertMaterial({ color: '#9c9e72' }));
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      const dist = 560 + rand(i * 17) * 180;
      const rad = 110 + rand(i * 7) * 95;
      const h = 48 + rand(i * 9) * 85;
      const hill = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(rad, h, 8)), hillMat);
      hill.position.set(cx + Math.cos(a) * dist, h * 0.45 - 2, cz + Math.sin(a) * dist);
      group.add(hill);
    }
    addCitySkyline(group, cx, cz, 0, 440, 180, 44, false, -0.5, 2.2, trackGeo, trackMat, textures);
  } else if (mapDef.theme === 'ocean-stunt') {
    // === PACIFIC OCEAN STUNT (GTA 5 / race3.png) ===
    // 1. Clean concrete ocean piers + Flying Ocean Stunt Cars!
    addElevatedSupportPiers(group, track, -4, '#cbd5e1', 12, trackGeo, trackMat);
    addFlyingStuntCars(group, track, cx, cz, trackGeo, trackMat, animators);

    // 2. Sleek Blue-White Stunt Speed Rings along key ocean straights & upper bridge
    const ringBlue = trackMat(
      new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.35, metalness: 0.35 }),
    );
    const ringCyan = trackMat(new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
    for (const frac of [0.1, 0.55, 0.72]) {
      const s = track.samples[Math.floor(track.samples.length * frac)];
      const rg = new THREE.Group();
      rg.position.set(s.x, s.y, s.z);
      rg.rotation.y = Math.atan2(s.tx, s.tz);
      const outer = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(s.width * 0.62, 0.65, 10, 26, Math.PI)),
        ringBlue,
      );
      const inner = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(s.width * 0.58, 0.16, 6, 26, Math.PI)),
        ringCyan,
      );
      rg.add(outer, inner);
      group.add(rg);
    }

    // 3. Golden Sandy California Coastline + Mountains + Distant Los Santos Skyline on +X/+Z Horizon
    const sandMat = trackMat(new THREE.MeshLambertMaterial({ color: '#e6cfa3' }));
    const beach = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(520, 1800)), sandMat);
    beach.rotation.x = -Math.PI / 2;
    beach.position.set(track.bounds.maxX + 340, -1.2, cz);
    group.add(beach);

    const mtnMat = trackMat(new THREE.MeshLambertMaterial({ color: '#86946b' }));
    for (let i = 0; i < 16; i++) {
      const mz = cz - 720 + i * 95;
      const mx = track.bounds.maxX + 490 + rand(i * 11) * 140;
      const h = 75 + rand(i * 7) * 115;
      const rad = 115 + rand(i * 5) * 90;
      const mtn = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(rad, h, 7)), mtnMat);
      mtn.position.set(mx, h * 0.45 - 2, mz);
      group.add(mtn);
    }

    // Palms lining the distant sunny golden beach
    const palms: Array<{ x: number; y: number; z: number; scale: number; yaw: number }> = [];
    for (let i = 0; i < 42; i++) {
      palms.push({
        x: track.bounds.maxX + 180 + rand(i * 3) * 140,
        y: -1.1,
        z: cz - 500 + i * 24,
        scale: 1.0 + rand(i * 7) * 0.55,
        yaw: rand(i) * 6.28,
      });
    }
    addPalmTrees(group, palms, trackGeo, trackMat);

    // Distant sunny city skyline on northeast coast
    addCitySkyline(group, cx + 220, cz + 140, -1, 360, 160, 38, false, -0.7, 1.5, trackGeo, trackMat, textures);

    // White yachts & sailboats dotting the turquoise Pacific
    const hullGeo = trackGeo(new THREE.CapsuleGeometry(1.4, 6.2, 4, 8));
    hullGeo.rotateX(Math.PI / 2);
    const sailGeo = trackGeo(new THREE.ConeGeometry(2.8, 11.5, 3));
    const whiteMat = trackMat(new THREE.MeshLambertMaterial({ color: '#ffffff' }));
    for (let i = 0; i < 10; i++) {
      const a = 2.0 + (i / 10) * 2.5;
      const rad = 320 + rand(i * 9) * 220;
      const bg = new THREE.Group();
      bg.position.set(cx + Math.cos(a) * rad, -1.3, cz + Math.sin(a) * rad);
      bg.rotation.y = i * 0.8;
      bg.add(new THREE.Mesh(hullGeo, whiteMat));
      const sail = new THREE.Mesh(sailGeo, whiteMat);
      sail.position.y = 6.2;
      bg.add(sail);
      group.add(bg);
    }
  } else if (mapDef.theme === 'pier') {
    // === DEL PERRO PIER CIRCUIT (GTA 5 / race4.png) ===
    // 1. Sunlit concrete pier pilings + Beachfront Intersections + Flying Cars!
    addElevatedSupportPiers(group, track, -4, '#cbd2da', 10, trackGeo, trackMat);
    addUrbanIntersections(group, track, [0.05, 0.38, 0.54, 0.85, 0.94], false, trackGeo, trackMat, textures);
    addFlyingStuntCars(group, track, cx, cz, trackGeo, trackMat, animators);

    // 2. Golden Sandy Beach on inland (+X) side extending right next to the boardwalk straight
    const sandMat = trackMat(new THREE.MeshLambertMaterial({ color: '#ebd3a7' }));
    const beach = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(780, 2200)), sandMat);
    beach.rotation.x = -Math.PI / 2;
    beach.position.set(420, -1.25, cz);
    group.add(beach);

    // 3. Green Palm Courtyard Platform right inside the pier hairpin plaza
    const plaza = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(48, 50, 2.2, 24)),
      trackMat(new THREE.MeshLambertMaterial({ color: '#5c9c50' })),
    );
    plaza.position.set(-165, 2.0, -55);
    group.add(plaza);

    // 4. Giant Sunlit Del Perro Ferris Wheel (prominently overlooking the beachfront start & pier!)
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(-105, 1.5, 130);
    wheelGroup.rotation.y = 0.55;
    const whiteSteel = trackMat(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35, metalness: 0.3 }));
    const redAccent = trackMat(new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.38 }));
    const goldAccent = trackMat(new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.35 }));

    const wheelRadius = 29;
    const hubY = 34;
    const rim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(wheelRadius, 0.75, 10, 36)), whiteSteel);
    rim.position.y = hubY;
    const innerRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(wheelRadius * 0.72, 0.38, 8, 36)), redAccent);
    innerRim.position.y = hubY;
    wheelGroup.add(rim, innerRim);

    // A-frame support legs
    for (const side of [-1, 1]) {
      for (const splay of [-1, 1]) {
        const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.6, 0.9, 39, 8)), whiteSteel);
        leg.position.set(splay * 8, hubY * 0.5, side * 4.2);
        leg.rotation.z = splay * 0.24;
        wheelGroup.add(leg);
      }
    }
    // 16 Radial Spokes + Colorful Gondolas
    const spokeGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.18, wheelRadius * 2, 6));
    const podGeo = trackGeo(new THREE.BoxGeometry(2.6, 2.8, 2.6));
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      if (k < 8) {
        const sp = new THREE.Mesh(spokeGeo, whiteSteel);
        sp.position.y = hubY;
        sp.rotation.z = a;
        wheelGroup.add(sp);
      }
      const pod = new THREE.Mesh(podGeo, k % 2 === 0 ? redAccent : goldAccent);
      pod.position.set(Math.cos(a) * wheelRadius, hubY + Math.sin(a) * wheelRadius, 0);
      wheelGroup.add(pod);
    }
    group.add(wheelGroup);

    // 5. Colorful Boardwalk Pavilion Tents + Palms along golden beach & inside courtyard
    const roofGeo = trackGeo(new THREE.ConeGeometry(8.5, 5.2, 6));
    const wallGeo = trackGeo(new THREE.CylinderGeometry(7.2, 7.2, 5.5, 6));
    const pavilionColors = ['#ef4444', '#0ea5e9', '#f59e0b'];
    for (let p = 0; p < 3; p++) {
      const pg = new THREE.Group();
      pg.position.set(-140 + p * 22, 3.2, -135 + p * 14);
      const wall = new THREE.Mesh(wallGeo, whiteSteel);
      wall.position.y = 2.75;
      const roof = new THREE.Mesh(roofGeo, trackMat(new THREE.MeshLambertMaterial({ color: pavilionColors[p] })));
      roof.position.y = 7.9;
      pg.add(wall, roof);
      group.add(pg);
    }

    const palms: Array<{ x: number; y: number; z: number; scale: number; yaw: number }> = [];
    // Beachfront palm boulevard on +X side
    for (let i = 0; i < 44; i++) {
      const px = 42 + rand(i * 5) * 180;
      const pz = cz - 360 + i * 17;
      const check = projectToTrack(track, px, pz);
      if (Math.sqrt(check.distSq) < check.halfWidth + 8) continue;
      palms.push({ x: px, y: -1.1, z: pz, scale: 0.95 + rand(i * 9) * 0.5, yaw: rand(i) * 6.28 });
    }
    // Palms inside green pier courtyard
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const px = -165 + Math.cos(a) * (16 + rand(i * 3) * 24);
      const pz = -55 + Math.sin(a) * (16 + rand(i * 7) * 24);
      const check = projectToTrack(track, px, pz);
      if (Math.sqrt(check.distSq) < check.halfWidth + 7) continue;
      palms.push({ x: px, y: 2.8, z: pz, scale: 0.85 + rand(i * 11) * 0.4, yaw: a });
    }
    addPalmTrees(group, palms, trackGeo, trackMat);

    // Distant coastal beachfront city hotels on +X horizon
    addCitySkyline(group, cx + 180, cz, -1, 350, 180, 32, false, -1.0, 2.0, trackGeo, trackMat, textures);
  } else if (mapDef.theme === 'sakura') {
    // === SAKURA TOUGE (Bright Spring Japanese Pass) ===
    const palette = ['#fbcfe8', '#fda4af', '#f9a8d4', '#529c5c', '#3d7d4a'];
    const minTrackY = Math.min(...track.samples.map((s) => s.y));
    const trees: Array<{ x: number; y: number; z: number; scale: number; colorIdx: number }> = [];
    for (let i = 0; i < track.samples.length; i += 3) {
      const s = track.samples[i];
      for (const side of [-1, 1]) {
        const dist = s.width * 0.5 + 6.5 + rand(i * 5 + side) * 28;
        const tx = s.x + s.rx * side * dist;
        const tz = s.z + s.rz * side * dist;
        const check = projectToTrack(track, tx, tz);
        if (Math.sqrt(check.distSq) < check.halfWidth + 4.5) continue;
        const groundY = evalTerrainHeight(tx, tz, check, true, minTrackY);
        trees.push({
          x: tx,
          y: groundY - 0.8,
          z: tz,
          scale: 0.85 + rand(i * 7 + side) * 0.9,
          colorIdx: Math.floor(rand(i * 11 + side) * palette.length),
        });
      }
    }
    addOrganicTrees(group, trees, palette, trackGeo, trackMat);

    for (const frac of [0.18, 0.56]) {
      const s = track.samples[Math.floor(track.samples.length * frac)];
      const lat = s.width * 0.5 + 8.5;
      addToriiGate(
        group,
        s.x + s.rx * lat,
        s.y - 0.5,
        s.z + s.rz * lat,
        Math.atan2(s.tx, s.tz) + Math.PI / 2,
        trackGeo,
        trackMat,
      );
    }
  } else {
    // === TOKYO BAY CYBER-SUNSET (wangan-cyber) ===
    addElevatedSupportPiers(group, track, -3, '#475569', 14, trackGeo, trackMat);

    // Cable-stayed suspension bridge towers
    const towerMat = trackMat(new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.35, metalness: 0.3 }));
    const cableMat = trackMat(new THREE.MeshBasicMaterial({ color: '#e2e8f0' }));
    const pylonGeo = trackGeo(new THREE.CylinderGeometry(1.1, 1.6, 68, 12));
    const crossGeo = trackGeo(new THREE.BoxGeometry(27, 2.2, 2.0));

    for (const frac of [0.06, 0.22]) {
      const s = track.samples[Math.floor(track.samples.length * frac)];
      const tg = new THREE.Group();
      tg.position.set(s.x, s.y - 10, s.z);
      tg.rotation.y = Math.atan2(s.tx, s.tz);
      const hw = s.width * 0.5 + 2.2;
      const pL = new THREE.Mesh(pylonGeo, towerMat);
      pL.position.set(-hw, 34, 0);
      const pR = new THREE.Mesh(pylonGeo, towerMat);
      pR.position.set(hw, 34, 0);
      const c1 = new THREE.Mesh(crossGeo, towerMat);
      c1.position.set(0, 42, 0);
      const c2 = new THREE.Mesh(crossGeo, towerMat);
      c2.position.set(0, 62, 0);
      tg.add(pL, pR, c1, c2);

      for (const side of [-1, 1]) {
        for (const dz of [-42, -28, -16, 16, 28, 42]) {
          const cableLen = Math.hypot(dz, 44);
          const cable = new THREE.Mesh(
            trackGeo(new THREE.CylinderGeometry(0.12, 0.12, cableLen, 5)),
            cableMat,
          );
          cable.position.set(side * hw, 36, dz * 0.5);
          cable.rotation.x = Math.atan2(dz, 44);
          tg.add(cable);
        }
      }
      group.add(tg);
    }

    // Glowing overhead highway gantries
    const gMat = trackMat(new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.45, metalness: 0.5 }));
    const signMat = trackMat(new THREE.MeshBasicMaterial({ color: '#06b6d4' }));
    const legGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.38, 8.4, 8));
    const beamGeo = trackGeo(new THREE.BoxGeometry(24, 0.7, 0.6));
    const signGeo = trackGeo(new THREE.BoxGeometry(7.2, 2.1, 0.2));
    for (let i = 65; i < track.samples.length; i += 75) {
      const s = track.samples[i];
      const gg = new THREE.Group();
      gg.position.set(s.x, s.y, s.z);
      gg.rotation.y = Math.atan2(s.tx, s.tz);
      const hw = s.width * 0.5 + 1.2;
      const l = new THREE.Mesh(legGeo, gMat);
      l.position.set(-hw, 4.2, 0);
      const r = new THREE.Mesh(legGeo, gMat);
      r.position.set(hw, 4.2, 0);
      const b = new THREE.Mesh(beamGeo, gMat);
      b.position.set(0, 8.1, 0);
      const sg = new THREE.Mesh(signGeo, signMat);
      sg.position.set(-3.2, 7.7, -0.45);
      gg.add(l, r, b, sg);
      group.add(gg);
    }

    addCitySkyline(group, cx, cz, -3, 430, 230, 76, true, 0, Math.PI * 2, trackGeo, trackMat, textures);
  }
}
