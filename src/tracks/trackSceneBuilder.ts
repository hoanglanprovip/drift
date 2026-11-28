import * as THREE from 'three';
import type { MapDefinition } from './maps';
import { projectToTrack, type SplineTrackData } from './splineTrack';

export interface BuiltTrackScene {
  group: THREE.Group;
  dispose: () => void;
}

/**
 * Generates a realistic 1024x1024 sunlit weathered asphalt texture (natural medium slate,
 * subtle mineral grain, darkened tire racing grooves, crisp road paint).
 */
function createAsphaltTexture(theme: MapDefinition['theme']): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const S = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Natural realistic sunlit asphalt grey (never pitch black!)
  const baseHex =
    theme === 'harbor' ? '#4d535c' : theme === 'circuit' ? '#454a54' : '#3f444e';
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, S, S);

  // Fine stone aggregate grain
  for (let i = 0; i < 16000; i++) {
    const x = (i * 137 + (i >> 4) * 53) % S;
    const y = (i * 293 + (i >> 3) * 89) % S;
    const delta = (i % 26) - 12;
    const v = Math.max(40, Math.min(115, 72 + delta));
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle rubbered-in racing grooves
  const grooveGradL = ctx.createLinearGradient(160, 0, 390, 0);
  grooveGradL.addColorStop(0, 'rgba(20,24,30,0)');
  grooveGradL.addColorStop(0.5, 'rgba(20,24,30,0.22)');
  grooveGradL.addColorStop(1, 'rgba(20,24,30,0)');
  ctx.fillStyle = grooveGradL;
  ctx.fillRect(160, 0, 230, S);

  const grooveGradR = ctx.createLinearGradient(634, 0, 864, 0);
  grooveGradR.addColorStop(0, 'rgba(20,24,30,0)');
  grooveGradR.addColorStop(0.5, 'rgba(20,24,30,0.22)');
  grooveGradR.addColorStop(1, 'rgba(20,24,30,0)');
  ctx.fillStyle = grooveGradR;
  ctx.fillRect(634, 0, 230, S);

  // Bright weathered edge white lines
  ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
  ctx.fillRect(36, 0, 18, S);
  ctx.fillRect(S - 54, 0, 18, S);

  // Center lane markings tailored to Japanese roads
  if (theme === 'sakura' || theme === 'autumn') {
    // Classic Japanese mountain pass amber dashed center line
    ctx.fillStyle = '#f5a623';
    for (let y = 0; y < S; y += 170) {
      ctx.fillRect(S / 2 - 10, y, 20, 96);
    }
  } else if (theme === 'bayshore' || theme === 'coastal') {
    // Multi-lane Japanese coastal/bayshore highway white dashes
    ctx.fillStyle = 'rgba(248, 250, 252, 0.82)';
    for (let y = 0; y < S; y += 160) {
      ctx.fillRect(344, y, 10, 76);
      ctx.fillRect(670, y, 10, 76);
    }
  } else {
    // Clean subtle motorsport center reference line
    ctx.fillStyle = 'rgba(241, 245, 249, 0.35)';
    for (let y = 0; y < S; y += 180) {
      ctx.fillRect(S / 2 - 5, y, 10, 72);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates a bright, atmospheric daylight sky-dome canvas with soft painted cumulus clouds.
 */
function createSkyCloudTexture(
  topHex: string,
  midHex: string,
  bottomHex: string,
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

  // Soft painterly cumulus clouds across mid-sky band
  for (let i = 0; i < 42; i++) {
    const cx = ((i * 197 + 63) % W);
    const cy = 115 + ((i * 83) % 135);
    const rx = 50 + (i % 5) * 28;
    const ry = 14 + (i % 4) * 7;
    const cloudGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
    cloudGrad.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
    cloudGrad.addColorStop(0.55, 'rgba(255, 252, 248, 0.18)');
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

function createChevronTexture(pointRight: boolean): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#1c2026';
  ctx.fillRect(0, 0, 128, 64);
  ctx.fillStyle = '#facc15';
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

function createCurbTexture(primaryHex: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#f5f6f8';
  ctx.fillRect(0, 64, 64, 64);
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
): THREE.BufferGeometry {
  const n = track.samples.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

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

    if (i < n) {
      const base = i * 2;
      // Upward (+Y) counter-clockwise winding
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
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

/**
 * Builds undulating organic 3D mountain/hill terrain surrounding the track,
 * smoothly sculpted beneath the road ribbon so terrain never pokes through asphalt.
 */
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
  const lowColor = new THREE.Color(
    mapDef.theme === 'autumn'
      ? '#6b7042'
      : mapDef.theme === 'coastal'
        ? '#5b9e63'
        : mapDef.theme === 'circuit'
          ? '#4f8f47'
          : '#4c824e',
  );
  const highColor = new THREE.Color(
    mapDef.theme === 'autumn'
      ? '#b35c2c'
      : mapDef.theme === 'sakura'
        ? '#6ca368'
        : '#3d6945',
  );
  const tmp = new THREE.Color();
  const isMountain = mapDef.theme === 'sakura' || mapDef.theme === 'autumn';
  const minTrackY = Math.min(...track.samples.map((s) => s.y));

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    const proj = projectToTrack(track, vx, vz);
    const y = evalTerrainHeight(vx, vz, proj, isMountain, minTrackY);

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

  // 1. Bright Painterly Sky Dome with Clouds + Glowing Sun Disc
  const skyTex = createSkyCloudTexture(mapDef.skyTop, mapDef.skyMid, mapDef.skyBottom);
  if (skyTex) textures.push(skyTex);
  const skyGeo = trackGeo(new THREE.SphereGeometry(1050, 32, 20));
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
  const cx = (track.bounds.minX + track.bounds.maxX) * 0.5;
  const cz = (track.bounds.minZ + track.bounds.maxZ) * 0.5;
  skyMesh.position.set(cx, 0, cz);
  group.add(skyMesh);

  // Soft sunlit disc in sky
  const sunDisc = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(42, 24)),
    trackMat(new THREE.MeshBasicMaterial({ color: '#fffbeb', fog: false })),
  );
  sunDisc.position.set(
    cx + mapDef.sunPos[0] * 3.5,
    mapDef.sunPos[1] * 2.8,
    cz + mapDef.sunPos[2] * 3.5,
  );
  sunDisc.lookAt(cx, 0, cz);
  group.add(sunDisc);

  // 2. Organic Terrain OR Shimmering Sunlit Ocean/Bay Water
  const isWaterMap =
    mapDef.theme === 'coastal' || mapDef.theme === 'bayshore' || mapDef.theme === 'harbor';

  if (isWaterMap) {
    const waterColor =
      mapDef.theme === 'coastal'
        ? '#1d86b8'
        : mapDef.theme === 'bayshore'
          ? '#264d7a'
          : '#256c8f';
    const water = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(2600, 2600)),
      trackMat(
        new THREE.MeshPhysicalMaterial({
          color: waterColor,
          roughness: 0.16,
          metalness: 0.25,
          clearcoat: 0.85,
          clearcoatRoughness: 0.12,
        }),
      ),
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set(cx, mapDef.theme === 'bayshore' ? -1.5 : -2.2, cz);
    group.add(water);

    if (mapDef.theme === 'coastal') {
      // Lush coastal green bluff hills rising on inland side
      const bluffGeo = trackGeo(buildOrganicTerrain(mapDef, track));
      const bluffMat = trackMat(new THREE.MeshLambertMaterial({ vertexColors: true }));
      const bluff = new THREE.Mesh(bluffGeo, bluffMat);
      bluff.position.y = -4.5;
      group.add(bluff);
    }
  } else {
    const terrainGeo = trackGeo(buildOrganicTerrain(mapDef, track));
    const terrainMat = trackMat(
      new THREE.MeshLambertMaterial({
        vertexColors: true,
      }),
    );
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.receiveShadow = true;
    group.add(terrain);
  }

  // 3. Main Sunlit Asphalt Road Ribbon (receives soft shadows!)
  const asphaltTex = createAsphaltTexture(mapDef.theme);
  if (asphaltTex) textures.push(asphaltTex);
  const roadGeo = trackGeo(buildRibbonGeometry(track, (hw) => -hw, (hw) => hw, 0, 0, 14));
  const roadMat = trackMat(
    new THREE.MeshStandardMaterial({
      ...(asphaltTex ? { map: asphaltTex } : {}),
      color: asphaltTex ? 0xffffff : '#484d57',
      roughness: 0.72,
      metalness: 0.06,
    }),
  );
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // Concrete / Stone road deck foundation walls (clean viaduct/embankment skirts)
  const deckMat = trackMat(new THREE.MeshLambertMaterial({ color: '#8a919c' }));
  const leftSkirtGeo = trackGeo(
    buildRibbonGeometry(track, (hw) => -hw - 1.5, (hw) => -hw - 1.0, -7.5, 0.04, 12),
  );
  const rightSkirtGeo = trackGeo(
    buildRibbonGeometry(track, (hw) => hw + 1.0, (hw) => hw + 1.5, 0.04, -7.5, 12),
  );
  group.add(new THREE.Mesh(leftSkirtGeo, deckMat), new THREE.Mesh(rightSkirtGeo, deckMat));

  // 4. Crisp Alternating Apex Rumble Curbs
  const curbPrimary =
    mapDef.theme === 'harbor' ? '#eab308' : mapDef.theme === 'bayshore' ? '#0284c7' : '#d9232e';
  const curbTex = createCurbTexture(curbPrimary);
  if (curbTex) textures.push(curbTex);
  const curbMat = trackMat(
    new THREE.MeshLambertMaterial({
      ...(curbTex ? { map: curbTex } : {}),
      color: 0xffffff,
    }),
  );
  const leftCurbGeo = trackGeo(
    buildRibbonGeometry(track, (hw) => -hw - 0.9, (hw) => -hw + 0.08, 0.05, 0.03, 5.5),
  );
  const rightCurbGeo = trackGeo(
    buildRibbonGeometry(track, (hw) => hw - 0.08, (hw) => hw + 0.9, 0.03, 0.05, 5.5),
  );
  group.add(new THREE.Mesh(leftCurbGeo, curbMat), new THREE.Mesh(rightCurbGeo, curbMat));

  // 5. Realistic Galvanized Steel / Concrete Guardrails with Clean Motorsport Accent Line
  const barrierMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#cfd6de',
      roughness: 0.42,
      metalness: 0.48,
      side: THREE.DoubleSide,
    }),
  );
  const railAccentColor =
    mapDef.theme === 'sakura'
      ? '#f472b6'
      : mapDef.theme === 'autumn'
        ? '#ea580c'
        : mapDef.theme === 'coastal'
          ? '#0ea5e9'
          : mapDef.theme === 'circuit'
            ? '#d9232e'
            : mapDef.theme === 'bayshore'
              ? '#f59e0b'
              : '#eab308';
  const railAccentMat = trackMat(
    new THREE.MeshLambertMaterial({ color: railAccentColor, side: THREE.DoubleSide }),
  );

  const leftWallGeo = trackGeo(
    buildRibbonGeometry(track, (hw) => -hw - 0.95, (hw) => -hw - 0.95, 0.0, 1.05, 8),
  );
  const rightWallGeo = trackGeo(
    buildRibbonGeometry(track, (hw) => hw + 0.95, (hw) => hw + 0.95, 1.05, 0.0, 8),
  );
  const leftAccentGeo = trackGeo(
    buildRibbonGeometry(track, (hw) => -hw - 0.87, (hw) => -hw - 0.87, 0.72, 0.92, 8),
  );
  const rightAccentGeo = trackGeo(
    buildRibbonGeometry(track, (hw) => hw + 0.87, (hw) => hw + 0.87, 0.92, 0.72, 8),
  );
  group.add(
    new THREE.Mesh(leftWallGeo, barrierMat),
    new THREE.Mesh(rightWallGeo, barrierMat),
    new THREE.Mesh(leftAccentGeo, railAccentMat),
    new THREE.Mesh(rightAccentGeo, railAccentMat),
  );

  // 6. Architectural Start/Finish Gantry Arch + Checkered Strip + Sector Markers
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
    new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.35, metalness: 0.4 }),
  );
  const archRedMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#d9232e', roughness: 0.35, metalness: 0.2 }),
  );
  const colGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.52, 7.8, 12));
  const halfStartW = s0.width * 0.5 + 1.25;
  const pL = new THREE.Mesh(colGeo, archMat);
  pL.position.set(-halfStartW, 3.9, 0);
  const pR = new THREE.Mesh(colGeo, archMat);
  pR.position.set(halfStartW, 3.9, 0);

  const spanBar = new THREE.Mesh(
    trackGeo(new THREE.CapsuleGeometry(0.68, s0.width + 2.4, 6, 12)),
    archMat,
  );
  spanBar.rotation.z = Math.PI / 2;
  spanBar.position.set(0, 7.6, 0);

  const stripeBar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(s0.width + 1.4, 0.35, 1.42)),
    archRedMat,
  );
  stripeBar.position.set(0, 7.6, 0);
  startGroup.add(pL, pR, spanBar, stripeBar);
  group.add(startGroup);

  // Clean minimalist sector timing arches at s = 0.33 and 0.66
  const cpMat = trackMat(new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.4 }));
  const cpTopMat = trackMat(new THREE.MeshBasicMaterial({ color: '#d9232e' }));
  for (const frac of [0.33, 0.66]) {
    const sc = track.samples[Math.floor(track.samples.length * frac)];
    const cg = new THREE.Group();
    cg.position.set(sc.x, sc.y, sc.z);
    cg.rotation.y = Math.atan2(sc.tx, sc.tz);
    const poleGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 5.4, 8));
    const hw = sc.width * 0.5 + 1.1;
    const cL = new THREE.Mesh(poleGeo, cpMat);
    cL.position.set(-hw, 2.7, 0);
    const cR = new THREE.Mesh(poleGeo, cpMat);
    cR.position.set(hw, 2.7, 0);
    const bar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sc.width + 2.4, 0.26, 0.28)), cpTopMat);
    bar.position.set(0, 5.3, 0);
    cg.add(cL, cR, bar);
    group.add(cg);
  }

  // 7. Crisp Yellow Outer Corner Chevrons (>>> / <<<) for High-Speed Readability
  const chevRightTex = createChevronTexture(true);
  const chevLeftTex = createChevronTexture(false);
  if (chevRightTex) textures.push(chevRightTex);
  if (chevLeftTex) textures.push(chevLeftTex);
  const chevGeo = trackGeo(new THREE.PlaneGeometry(3.4, 1.65));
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
    if (Math.abs(s.curvature) > 0.0085 && distSinceChev >= 19) {
      distSinceChev = 0;
      const turningRight = s.curvature > 0;
      const side = turningRight ? -1 : 1;
      const lat = side * (s.width * 0.5 + 1.28);
      const sign = new THREE.Mesh(chevGeo, turningRight ? chevRightMat : chevLeftMat);
      sign.position.set(
        s.x + s.rx * lat,
        s.y + lat * Math.sin(s.bank) + 2.0,
        s.z + s.rz * lat,
      );
      sign.rotation.y = Math.atan2(-s.tx, -s.tz) + side * 0.22;
      group.add(sign);
    }
  }

  // 8. Rich Biome-Specific Organic Scenery & Landmarks
  addRichBiomeScenery(group, mapDef, track, trackGeo, trackMat);

  return {
    group,
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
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

  // Layered soft organic rounded puff canopy (ZERO sharp cones!)
  const puffGeo = trackGeo(new THREE.IcosahedronGeometry(2.6, 1));
  const buckets: Array<Array<{ x: number; y: number; z: number; scale: number }>> =
    foliagePalette.map(() => []);

  positions.forEach((p, idx) => {
    dummy.position.set(p.x, p.y + 2.1 * p.scale, p.z);
    dummy.scale.setScalar(p.scale);
    dummy.rotation.set(0, idx * 1.1, 0);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);

    const bucket = buckets[p.colorIdx % foliagePalette.length];
    bucket.push(p);
  });
  group.add(trunks);

  foliagePalette.forEach((hex, bIdx) => {
    const items = buckets[bIdx];
    if (items.length === 0) return;
    const mat = trackMat(new THREE.MeshLambertMaterial({ color: hex }));
    // Two slightly offset rounded puffs per tree for natural organic volume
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

function addRichBiomeScenery(
  group: THREE.Group,
  mapDef: MapDefinition,
  track: SplineTrackData,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
): void {
  const dummy = new THREE.Object3D();
  const rand = (seed: number) => {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };

  if (mapDef.theme === 'sakura' || mapDef.theme === 'autumn') {
    const palette =
      mapDef.theme === 'sakura'
        ? ['#fbcfe8', '#fda4af', '#f9a8d4', '#529c5c', '#3d7d4a']
        : ['#dc2626', '#ea580c', '#eab308', '#b45309', '#3f6a40'];
    const minTrackY = Math.min(...track.samples.map((s) => s.y));

    const trees: Array<{ x: number; y: number; z: number; scale: number; colorIdx: number }> = [];
    for (let i = 0; i < track.samples.length; i += 3) {
      const s = track.samples[i];
      for (const side of [-1, 1]) {
        const dist = s.width * 0.5 + 6.5 + rand(i * 5 + side) * 28;
        const tx = s.x + s.rx * side * dist;
        const tz = s.z + s.rz * side * dist;
        // Skip if too close to another segment of the winding mountain road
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

    // Traditional vermilion Torii shrine gates overlooking scenic mountain hairpins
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
  } else if (mapDef.theme === 'coastal') {
    // Sunlit green coastal pines + white lighthouse + distant sailboats on turquoise bay
    const trees: Array<{ x: number; y: number; z: number; scale: number; colorIdx: number }> = [];
    for (let i = 0; i < track.samples.length; i += 5) {
      const s = track.samples[i];
      const dist = s.width * 0.5 + 7 + rand(i * 3) * 26;
      const tx = s.x - s.rx * dist; // inland side
      const tz = s.z - s.rz * dist;
      const check = projectToTrack(track, tx, tz);
      if (Math.sqrt(check.distSq) < check.halfWidth + 5) continue;
      trees.push({
        x: tx,
        y: check.y - 1.5,
        z: tz,
        scale: 0.9 + rand(i * 7) * 0.8,
        colorIdx: i % 3,
      });
    }
    addOrganicTrees(group, trees, ['#3b8c52', '#52a362', '#2d7548'], trackGeo, trackMat);

    // Iconic white coastal lighthouse on headland
    const lh = new THREE.Group();
    lh.position.set(-190, -1, 120);
    const whiteMat = trackMat(new THREE.MeshLambertMaterial({ color: '#f8fafc' }));
    const redMat = trackMat(new THREE.MeshLambertMaterial({ color: '#d9232e' }));
    const body = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.6, 4.4, 28, 16)), whiteMat);
    body.position.y = 14;
    const band = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.0, 3.3, 4.5, 16)), redMat);
    band.position.y = 20;
    const roof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(3.2, 4.5, 16)), redMat);
    roof.position.y = 30.2;
    lh.add(body, band, roof);
    group.add(lh);

    // White sailboats gliding across the sunlit sea
    const hullGeo = trackGeo(new THREE.CapsuleGeometry(1.1, 4.5, 4, 8));
    hullGeo.rotateX(Math.PI / 2);
    const sailGeo = trackGeo(new THREE.ConeGeometry(2.2, 9.5, 3));
    const hullMat = trackMat(new THREE.MeshLambertMaterial({ color: '#e2e8f0' }));
    const sailMat = trackMat(new THREE.MeshLambertMaterial({ color: '#ffffff' }));
    const boats: Array<[number, number]> = [
      [150, 90],
      [195, -90],
      [110, 260],
      [-50, 460],
      [-460, 170],
      [-440, -210],
    ];
    boats.forEach(([bx, bz], idx) => {
      const bg = new THREE.Group();
      bg.position.set(bx, -1.8, bz);
      bg.rotation.y = idx * 0.9;
      const hull = new THREE.Mesh(hullGeo, hullMat);
      const sail = new THREE.Mesh(sailGeo, sailMat);
      sail.position.y = 5.4;
      bg.add(hull, sail);
      group.add(bg);
    });
  } else if (mapDef.theme === 'circuit') {
    // Grand Prix circuit: sleek white curved canopy grandstands, pit garages, overhead bridge, park trees
    const s0 = track.samples[0];
    const yaw = Math.atan2(s0.tx, s0.tz);

    // Pit complex & curved modern grandstand roof
    const stand = new THREE.Group();
    stand.position.set(s0.x + s0.rx * 24, s0.y, s0.z + 65);
    stand.rotation.y = yaw;
    const concreteMat = trackMat(new THREE.MeshLambertMaterial({ color: '#cbd5e1' }));
    const roofMat = trackMat(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 }));
    const redStripe = trackMat(new THREE.MeshLambertMaterial({ color: '#d9232e' }));

    for (let r = 0; r < 5; r++) {
      const tier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, 1.2, 110)), concreteMat);
      tier.position.set(-r * 2.2, 0.8 + r * 1.2, 0);
      stand.add(tier);
    }
    const canopy = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(8.5, 8.5, 112, 16, 1, true, 0, Math.PI * 0.45)), roofMat);
    canopy.rotation.x = Math.PI / 2;
    canopy.rotation.z = -Math.PI * 0.2;
    canopy.position.set(-6, 7.5, 0);
    const fascia = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 0.8, 112)), redStripe);
    fascia.position.set(0.8, 12.6, 0);
    stand.add(canopy, fascia);
    group.add(stand);

    // Iconic Japanese motorsport curved arch bridge spanning back straight (s = 0.52)
    const sb = track.samples[Math.floor(track.samples.length * 0.52)];
    const bridge = new THREE.Group();
    bridge.position.set(sb.x, sb.y, sb.z);
    bridge.rotation.y = Math.atan2(sb.tx, sb.tz);
    const archGeo = trackGeo(new THREE.TorusGeometry(sb.width * 0.58, 1.6, 12, 28, Math.PI));
    const arch = new THREE.Mesh(archGeo, trackMat(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5 })));
    const archStripe = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(sb.width * 0.58, 1.66, 8, 28, Math.PI)),
      trackMat(new THREE.MeshBasicMaterial({ color: '#facc15', wireframe: true })),
    );
    bridge.add(arch, archStripe);
    group.add(bridge);

    // Parkland trees around outer circuit perimeter
    const trees: Array<{ x: number; y: number; z: number; scale: number; colorIdx: number }> = [];
    for (let i = 0; i < track.samples.length; i += 6) {
      const s = track.samples[i];
      for (const side of [-1, 1]) {
        const dist = s.width * 0.5 + 14 + rand(i * 4 + side) * 30;
        const tx = s.x + s.rx * side * dist;
        const tz = s.z + s.rz * side * dist;
        const check = projectToTrack(track, tx, tz);
        if (Math.sqrt(check.distSq) < check.halfWidth + 11) continue;
        trees.push({ x: tx, y: check.y - 0.5, z: tz, scale: 0.9 + rand(i + side) * 0.7, colorIdx: i % 3 });
      }
    }
    addOrganicTrees(group, trees, ['#4a9148', '#5fa654', '#38753c'], trackGeo, trackMat);
  } else if (mapDef.theme === 'bayshore') {
    // Soaring white cable-stayed suspension bridge towers + golden-lit Tokyo skyline + green gantries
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

      // Stay cables fanning down to bridge deck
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

    // Green Japanese expressway overhead gantries
    const gMat = trackMat(new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.45, metalness: 0.5 }));
    const signMat = trackMat(new THREE.MeshLambertMaterial({ color: '#059669' }));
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

    // Distant warm sunset-lit Tokyo skyline silhouettes
    const bGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
    const bMat = trackMat(new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.55, metalness: 0.35 }));
    const count = 80;
    const bMesh = new THREE.InstancedMesh(bGeo, bMat, count);
    const centerX = (track.bounds.minX + track.bounds.maxX) * 0.5;
    const centerZ = (track.bounds.minZ + track.bounds.maxZ) * 0.5;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const rad = 430 + rand(i * 13) * 230;
      const h = 48 + rand(i * 7) * 145;
      dummy.position.set(centerX + Math.cos(a) * rad, h * 0.5 - 3, centerZ + Math.sin(a) * rad);
      dummy.scale.set(20 + rand(i * 3) * 28, h, 20 + rand(i * 5) * 28);
      dummy.rotation.set(0, rand(i) * 0.4, 0);
      dummy.updateMatrix();
      bMesh.setMatrixAt(i, dummy.matrix);
    }
    group.add(bMesh);
  } else {
    // Daylight Yokohama Harbor: maritime containers + realistic steel gantry cranes + concrete apron
    const apron = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(540, 560)),
      trackMat(new THREE.MeshLambertMaterial({ color: '#8f98a3' })),
    );
    apron.rotation.x = -Math.PI / 2;
    apron.position.set((track.bounds.minX + track.bounds.maxX) * 0.5, -0.45, (track.bounds.minZ + track.bounds.maxZ) * 0.5);
    group.add(apron);

    const contGeo = trackGeo(new THREE.BoxGeometry(3.2, 3.0, 9.6));
    const palette = ['#c2410c', '#1d4ed8', '#15803d', '#ca8a04', '#be123c'];
    const buckets: Array<Array<{ x: number; y: number; z: number; yaw: number }>> = palette.map(() => []);

    for (let i = 10; i < track.samples.length; i += 9) {
      const s = track.samples[i];
      const yaw = Math.atan2(s.tx, s.tz);
      for (const side of [-1, 1]) {
        if (rand(i * 5 + side) < 0.35) continue;
        const dist = s.width * 0.5 + 6.5 + rand(i * 9 + side) * 14;
        const cxP = s.x + s.rx * side * dist;
        const czP = s.z + s.rz * side * dist;
        const check = projectToTrack(track, cxP, czP);
        if (Math.sqrt(check.distSq) < check.halfWidth + 5) continue;
        const stacks = rand(i * 13 + side) > 0.48 ? 2 : 1;
        for (let lv = 0; lv < stacks; lv++) {
          const ci = Math.floor(rand(i * 17 + side * 3 + lv) * palette.length);
          buckets[ci].push({ x: cxP, y: 1.05 + lv * 3.05, z: czP, yaw: yaw + (rand(i + lv) - 0.5) * 0.2 });
        }
      }
    }

    palette.forEach((hex, idx) => {
      const items = buckets[idx];
      if (items.length === 0) return;
      const inst = new THREE.InstancedMesh(contGeo, trackMat(new THREE.MeshLambertMaterial({ color: hex })), items.length);
      items.forEach((p, k) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.scale.setScalar(1);
        dummy.rotation.set(0, p.yaw, 0);
        dummy.updateMatrix();
        inst.setMatrixAt(k, dummy.matrix);
      });
      group.add(inst);
    });

    const craneRed = trackMat(new THREE.MeshLambertMaterial({ color: '#d9232e' }));
    const craneWhite = trackMat(new THREE.MeshLambertMaterial({ color: '#f1f5f9' }));
    const legGeo = trackGeo(new THREE.CylinderGeometry(0.95, 1.15, 42, 8));
    const boomGeo = trackGeo(new THREE.BoxGeometry(56, 2.8, 3.0));
    const cranes: Array<[number, number]> = [
      [-120, 290],
      [-405, -20],
      [-145, -310],
      [115, 85],
    ];
    cranes.forEach(([x, z], idx) => {
      const cg = new THREE.Group();
      cg.position.set(x, -0.5, z);
      cg.rotation.y = idx * 0.75 + 0.35;
      for (const lx of [-7, 7]) {
        for (const lz of [-7, 7]) {
          const l = new THREE.Mesh(legGeo, craneRed);
          l.position.set(lx, 21, lz);
          cg.add(l);
        }
      }
      const boom = new THREE.Mesh(boomGeo, craneWhite);
      boom.position.set(9, 39, 0);
      cg.add(boom);
      group.add(cg);
    });
  }
}
