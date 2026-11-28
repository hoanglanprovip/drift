import * as THREE from 'three';
import type { MapDefinition } from './maps';
import type { SplineTrackData } from './splineTrack';

export interface BuiltTrackScene {
  group: THREE.Group;
  dispose: () => void;
}

function createAsphaltTexture(theme: MapDefinition['theme']): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Base asphalt tone per theme
  const baseTone =
    theme === 'ebisu' ? '#25262e' : theme === 'dockyard' ? '#19232c' : '#1b1d24';
  ctx.fillStyle = baseTone;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle grain & tire-track polish lanes
  for (let i = 0; i < 4200; i++) {
    const x = (i * 73) % 512;
    const y = (i * 197 + Math.floor(i / 7) * 31) % 512;
    const v = 22 + (i % 24);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Darker worn racing wheel tracks
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(108, 0, 62, 512);
  ctx.fillRect(342, 0, 62, 512);

  // Crisp edge white lines
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(22, 0, 10, 512);
  ctx.fillRect(480, 0, 10, 512);

  // Center line (amber dashed on Touge, double cyan/white highway dashes on Wangan, subtle center guide elsewhere)
  if (theme === 'touge') {
    ctx.fillStyle = '#f59e0b';
    for (let y = 0; y < 512; y += 96) {
      ctx.fillRect(250, y, 12, 56);
    }
  } else if (theme === 'wangan') {
    ctx.fillStyle = '#cbd5e1';
    for (let y = 0; y < 512; y += 84) {
      ctx.fillRect(168, y, 6, 42);
      ctx.fillRect(338, y, 6, 42);
    }
  } else {
    ctx.fillStyle = 'rgba(226, 232, 240, 0.35)';
    for (let y = 0; y < 512; y += 96) {
      ctx.fillRect(253, y, 6, 44);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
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
      ctx.fillStyle = ((x / cell + y / cell) & 1) === 0 ? '#f8fafc' : '#0f172a';
      ctx.fillRect(x, y, cell, cell);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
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

  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, 128, 64);
  ctx.fillStyle = '#facc15';
  for (let k = 0; k < 2; k++) {
    const ox = k * 56 + 16;
    ctx.beginPath();
    if (pointRight) {
      ctx.moveTo(ox, 8);
      ctx.lineTo(ox + 22, 8);
      ctx.lineTo(ox + 42, 32);
      ctx.lineTo(ox + 22, 56);
      ctx.lineTo(ox, 56);
      ctx.lineTo(ox + 20, 32);
    } else {
      ctx.moveTo(ox + 42, 8);
      ctx.lineTo(ox + 20, 8);
      ctx.lineTo(ox, 32);
      ctx.lineTo(ox + 20, 56);
      ctx.lineTo(ox + 42, 56);
      ctx.lineTo(ox + 22, 32);
    }
    ctx.closePath();
    ctx.fill();
  }

  return new THREE.CanvasTexture(canvas);
}

function createCurbTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 64, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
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
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const s = track.samples[i % n];
    const halfW = s.width * 0.5;
    const l0 = latStart(halfW);
    const l1 = latEnd(halfW);
    const sinB = Math.sin(s.bank);

    const x0 = s.x + s.rx * l0;
    const y0 = s.y + l0 * sinB + yOffsetStart;
    const z0 = s.z + s.rz * l0;

    const x1 = s.x + s.rx * l1;
    const y1 = s.y + l1 * sinB + yOffsetEnd;
    const z1 = s.z + s.rz * l1;

    positions.push(x0, y0, z0, x1, y1, z1);
    normals.push(s.nx, s.ny, s.nz, s.nx, s.ny, s.nz);
    const v = ((i / n) * track.totalLength) / uvRepeatLength;
    uvs.push(0, v, 1, v);

    if (i < n) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createSkyDome(topHex: string, bottomHex: string): { mesh: THREE.Mesh; geo: THREE.BufferGeometry; mat: THREE.Material } {
  const geo = new THREE.SphereGeometry(900, 24, 16);
  const pos = geo.attributes.position;
  const top = new THREE.Color(topHex);
  const bottom = new THREE.Color(bottomHex);
  const colors = new Float32Array(pos.count * 3);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = Math.max(0, Math.min(1, (y + 120) / 720));
    tmp.copy(bottom).lerp(top, Math.pow(t, 0.7));
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  return { mesh: new THREE.Mesh(geo, mat), geo, mat };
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

  // 1. Sky dome + Ground horizon plane
  const sky = createSkyDome(mapDef.skyTop, mapDef.skyBottom);
  trackGeo(sky.geo);
  trackMat(sky.mat);
  group.add(sky.mesh);

  const minY = Math.min(...track.samples.map((s) => s.y));
  const groundColor =
    mapDef.theme === 'touge'
      ? '#0d1a1a'
      : mapDef.theme === 'wangan'
        ? '#061124'
        : mapDef.theme === 'ebisu'
          ? '#2c2224'
          : '#06202e';
  const groundGeo = trackGeo(new THREE.PlaneGeometry(2400, 2400));
  const groundMat = trackMat(
    new THREE.MeshLambertMaterial({
      color: groundColor,
    }),
  );
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = mapDef.theme === 'wangan' ? -2.0 : minY - 1.2;
  group.add(ground);

  // 2. Main asphalt road surface
  const asphaltTex = createAsphaltTexture(mapDef.theme);
  if (asphaltTex) textures.push(asphaltTex);
  const roadGeo = trackGeo(buildRibbonGeometry(track, (hw) => -hw, (hw) => hw, 0, 0, 14));
  const roadMat = trackMat(
    new THREE.MeshStandardMaterial({
      ...(asphaltTex ? { map: asphaltTex } : {}),
      color: asphaltTex ? 0xffffff : 0x22252d,
      roughness: mapDef.theme === 'dockyard' ? 0.42 : 0.78,
      metalness: mapDef.theme === 'dockyard' ? 0.22 : 0.08,
    }),
  );
  group.add(new THREE.Mesh(roadGeo, roadMat));

  // Road under-deck skirt for elevated tracks (Touge / Wangan)
  const skirtMat = trackMat(new THREE.MeshLambertMaterial({ color: '#1e2430' }));
  const leftSkirtGeo = trackGeo(
    buildRibbonGeometry(track, (hw) => -hw - 1.4, (hw) => -hw - 1.0, -5.5, 0.05, 10),
  );
  const rightSkirtGeo = trackGeo(
    buildRibbonGeometry(track, (hw) => hw + 1.0, (hw) => hw + 1.4, 0.05, -5.5, 10),
  );
  group.add(new THREE.Mesh(leftSkirtGeo, skirtMat), new THREE.Mesh(rightSkirtGeo, skirtMat));

  // 3. Red & white apex rumble curbs
  const curbTex = createCurbTexture();
  if (curbTex) textures.push(curbTex);
  const curbMat = trackMat(
    new THREE.MeshLambertMaterial({
      ...(curbTex ? { map: curbTex } : {}),
      color: 0xffffff,
    }),
  );
  const leftCurbGeo = trackGeo(
    buildRibbonGeometry(track, (hw) => -hw - 0.85, (hw) => -hw + 0.08, 0.04, 0.03, 5.5),
  );
  const rightCurbGeo = trackGeo(
    buildRibbonGeometry(track, (hw) => hw - 0.08, (hw) => hw + 0.85, 0.03, 0.04, 5.5),
  );
  group.add(new THREE.Mesh(leftCurbGeo, curbMat), new THREE.Mesh(rightCurbGeo, curbMat));

  // 4. Guardrails / Barriers + Glowing Accent Strip
  const barrierColor =
    mapDef.theme === 'touge'
      ? '#64748b'
      : mapDef.theme === 'wangan'
        ? '#334155'
        : mapDef.theme === 'ebisu'
          ? '#94a3b8'
          : '#475569';
  const accentColor =
    mapDef.theme === 'touge'
      ? '#f59e0b'
      : mapDef.theme === 'wangan'
        ? '#00e5ff'
        : mapDef.theme === 'ebisu'
          ? '#ef4444'
          : '#facc15';
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: barrierColor,
      roughness: 0.55,
      metalness: 0.35,
      side: THREE.DoubleSide,
    }),
  );
  const railAccentMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: accentColor,
      side: THREE.DoubleSide,
    }),
  );

  const leftWallGeo = trackGeo(
    buildRibbonGeometry(track, (hw) => -hw - 0.9, (hw) => -hw - 0.9, 0.0, 1.15, 8),
  );
  const rightWallGeo = trackGeo(
    buildRibbonGeometry(track, (hw) => hw + 0.9, (hw) => hw + 0.9, 1.15, 0.0, 8),
  );
  const leftRailGeo = trackGeo(
    buildRibbonGeometry(track, (hw) => -hw - 0.82, (hw) => -hw - 0.82, 0.82, 1.02, 8),
  );
  const rightRailGeo = trackGeo(
    buildRibbonGeometry(track, (hw) => hw + 0.82, (hw) => hw + 0.82, 1.02, 0.82, 8),
  );
  group.add(
    new THREE.Mesh(leftWallGeo, wallMat),
    new THREE.Mesh(rightWallGeo, wallMat),
    new THREE.Mesh(leftRailGeo, railAccentMat),
    new THREE.Mesh(rightRailGeo, railAccentMat),
  );

  // 5. Start / Finish Japanese Gantry Arch + Checkered Strip + Sector Arches
  const s0 = track.samples[0];
  const startHeading = Math.atan2(s0.tx, s0.tz);
  const startGroup = new THREE.Group();
  startGroup.position.set(s0.x, s0.y, s0.z);
  startGroup.rotation.y = startHeading;

  const checkTex = createCheckeredTexture();
  if (checkTex) textures.push(checkTex);
  const stripGeo = trackGeo(new THREE.PlaneGeometry(s0.width - 0.6, 3.2));
  const stripMat = trackMat(
    new THREE.MeshBasicMaterial({ ...(checkTex ? { map: checkTex } : {}), color: 0xffffff }),
  );
  const strip = new THREE.Mesh(stripGeo, stripMat);
  strip.rotation.x = -Math.PI / 2;
  strip.position.y = 0.05;
  startGroup.add(strip);

  const pillarGeo = trackGeo(new THREE.BoxGeometry(0.9, 7.6, 0.9));
  const pillarMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.6 }),
  );
  const halfStartW = s0.width * 0.5 + 1.1;
  const leftPillar = new THREE.Mesh(pillarGeo, pillarMat);
  leftPillar.position.set(-halfStartW, 3.8, 0);
  const rightPillar = new THREE.Mesh(pillarGeo, pillarMat);
  rightPillar.position.set(halfStartW, 3.8, 0);

  const beamGeo = trackGeo(new THREE.BoxGeometry(s0.width + 3.2, 1.65, 1.15));
  const beamMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.35, metalness: 0.5 }),
  );
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.position.set(0, 7.1, 0);

  const neonStripGeo = trackGeo(new THREE.BoxGeometry(s0.width + 2.4, 0.28, 1.24));
  const neonStripMat = trackMat(new THREE.MeshBasicMaterial({ color: '#00f0ff' }));
  const neonStrip = new THREE.Mesh(neonStripGeo, neonStripMat);
  neonStrip.position.set(0, 6.42, 0);

  const redStripMat = trackMat(new THREE.MeshBasicMaterial({ color: '#ff2e63' }));
  const redStrip = new THREE.Mesh(neonStripGeo, redStripMat);
  redStrip.position.set(0, 7.75, 0);

  startGroup.add(leftPillar, rightPillar, beam, neonStrip, redStrip);
  group.add(startGroup);

  // Subtle sector checkpoint gate frames at s = 0.33 & 0.66
  const cpMat = trackMat(new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.65 }));
  for (const frac of [0.33, 0.66]) {
    const sc = track.samples[Math.floor(track.samples.length * frac)];
    const cpGroup = new THREE.Group();
    cpGroup.position.set(sc.x, sc.y, sc.z);
    cpGroup.rotation.y = Math.atan2(sc.tx, sc.tz);
    const cpPoleGeo = trackGeo(new THREE.BoxGeometry(0.35, 5.2, 0.35));
    const hw = sc.width * 0.5 + 1.05;
    const pL = new THREE.Mesh(cpPoleGeo, cpMat);
    pL.position.set(-hw, 2.6, 0);
    const pR = new THREE.Mesh(cpPoleGeo, cpMat);
    pR.position.set(hw, 2.6, 0);
    const topBarGeo = trackGeo(new THREE.BoxGeometry(sc.width + 2.2, 0.24, 0.24));
    const topBar = new THREE.Mesh(topBarGeo, cpMat);
    topBar.position.set(0, 5.1, 0);
    cpGroup.add(pL, pR, topBar);
    group.add(cpGroup);
  }

  // 6. Auto-placed Outer Corner Chevrons (>>> / <<<) on sharp turns
  const chevRightTex = createChevronTexture(true);
  const chevLeftTex = createChevronTexture(false);
  if (chevRightTex) textures.push(chevRightTex);
  if (chevLeftTex) textures.push(chevLeftTex);
  const chevGeo = trackGeo(new THREE.PlaneGeometry(3.6, 1.8));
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
    if (Math.abs(s.curvature) > 0.0075 && distSinceChev >= 17) {
      distSinceChev = 0;
      const turningRight = s.curvature > 0;
      // Outside of a right turn is LEFT (-right), outside of left turn is RIGHT (+right)
      const side = turningRight ? -1 : 1;
      const lat = side * (s.width * 0.5 + 1.25);
      const sign = new THREE.Mesh(chevGeo, turningRight ? chevRightMat : chevLeftMat);
      sign.position.set(
        s.x + s.rx * lat,
        s.y + lat * Math.sin(s.bank) + 2.1,
        s.z + s.rz * lat,
      );
      // Face incoming driver along -tangent, tilted slightly inward
      const incomingYaw = Math.atan2(-s.tx, -s.tz) + side * 0.25;
      sign.rotation.y = incomingYaw;
      group.add(sign);
    }
  }

  // 7. Theme-specific lightweight Japanese Scenery (InstancedMeshes for crisp 60 FPS)
  addMapScenery(group, mapDef, track, trackGeo, trackMat);

  return {
    group,
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}

function addMapScenery(
  group: THREE.Group,
  mapDef: MapDefinition,
  track: SplineTrackData,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
): void {
  const dummy = new THREE.Object3D();

  // Helper: deterministic pseudo-random
  const rand = (seed: number) => {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };

  if (mapDef.theme === 'touge') {
    // Cedar pine trees + warm sodium street lamps + dark cliff slabs
    const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.5, 4.5, 6));
    const coneGeo = trackGeo(new THREE.ConeGeometry(2.6, 11, 7));
    const trunkMat = trackMat(new THREE.MeshLambertMaterial({ color: '#3b281c' }));
    const foliageMat = trackMat(new THREE.MeshLambertMaterial({ color: '#12312a' }));

    const treePositions: Array<{ x: number; y: number; z: number; scale: number }> = [];
    for (let i = 0; i < track.samples.length; i += 4) {
      const s = track.samples[i];
      for (const side of [-1, 1]) {
        const dist = s.width * 0.5 + 7 + rand(i * 3 + side) * 26;
        treePositions.push({
          x: s.x + s.rx * side * dist,
          y: s.y - 1.5 + (side < 0 ? 1.5 : -2.5),
          z: s.z + s.rz * side * dist,
          scale: 0.8 + rand(i * 7 + side) * 0.9,
        });
      }
    }

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
    const cones = new THREE.InstancedMesh(coneGeo, foliageMat, treePositions.length);
    treePositions.forEach((p, idx) => {
      dummy.position.set(p.x, p.y + 2.2 * p.scale, p.z);
      dummy.scale.setScalar(p.scale);
      dummy.rotation.set(0, idx * 0.9, 0);
      dummy.updateMatrix();
      trunks.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(p.x, p.y + 8.5 * p.scale, p.z);
      dummy.updateMatrix();
      cones.setMatrixAt(idx, dummy.matrix);
    });
    group.add(trunks, cones);

    // Amber street lamps lining mountain pass
    addRoadsideLamps(group, track, 14, '#ffaa44', trackGeo, trackMat);
  } else if (mapDef.theme === 'wangan') {
    // Tokyo midnight glowing skyscraper skyline + highway gantries + cyan lamps
    addRoadsideLamps(group, track, 15, '#7dd3fc', trackGeo, trackMat);

    // Overhead expressway steel gantries every 60 samples
    const gantryMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5, metalness: 0.6 }),
    );
    const signMat = trackMat(new THREE.MeshBasicMaterial({ color: '#059669' }));
    const signBorderMat = trackMat(new THREE.MeshBasicMaterial({ color: '#e2e8f0' }));
    const legGeo = trackGeo(new THREE.BoxGeometry(0.65, 8.2, 0.65));
    const spanGeo = trackGeo(new THREE.BoxGeometry(24, 0.85, 0.65));
    const signGeo = trackGeo(new THREE.BoxGeometry(6.8, 2.2, 0.25));
    const signFrameGeo = trackGeo(new THREE.BoxGeometry(7.1, 2.45, 0.18));

    for (let i = 45; i < track.samples.length; i += 60) {
      const s = track.samples[i];
      const g = new THREE.Group();
      g.position.set(s.x, s.y, s.z);
      g.rotation.y = Math.atan2(s.tx, s.tz);
      const hw = s.width * 0.5 + 1.2;
      const l = new THREE.Mesh(legGeo, gantryMat);
      l.position.set(-hw, 4.1, 0);
      const r = new THREE.Mesh(legGeo, gantryMat);
      r.position.set(hw, 4.1, 0);
      const span = new THREE.Mesh(spanGeo, gantryMat);
      span.position.set(0, 7.9, 0);
      const signFrame = new THREE.Mesh(signFrameGeo, signBorderMat);
      signFrame.position.set(-3.5, 7.5, -0.42);
      const sign = new THREE.Mesh(signGeo, signMat);
      sign.position.set(-3.5, 7.5, -0.5);
      g.add(l, r, span, signFrame, sign);
      group.add(g);
    }

    // Distant Tokyo skyline buildings around the highway loop
    const bGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
    const bMat = trackMat(new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.7 }));
    const winMat = trackMat(new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
    const pinkWinMat = trackMat(new THREE.MeshBasicMaterial({ color: '#f43f5e' }));

    const buildings = 90;
    const bMesh = new THREE.InstancedMesh(bGeo, bMat, buildings);
    const beaconMesh = new THREE.InstancedMesh(bGeo, winMat, buildings);
    const accentMesh = new THREE.InstancedMesh(bGeo, pinkWinMat, 30);

    for (let i = 0; i < buildings; i++) {
      const angle = (i / buildings) * Math.PI * 2;
      const radius = 360 + rand(i * 11) * 240;
      const bx = -160 + Math.cos(angle) * radius;
      const bz = 40 + Math.sin(angle) * radius;
      const w = 18 + rand(i * 5) * 30;
      const d = 18 + rand(i * 7) * 30;
      const h = 45 + rand(i * 13) * 145;

      dummy.position.set(bx, h * 0.5 - 4, bz);
      dummy.scale.set(w, h, d);
      dummy.rotation.set(0, rand(i * 17) * 0.5, 0);
      dummy.updateMatrix();
      bMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(bx, h - 5, bz);
      dummy.scale.set(w * 0.85, 1.8, d * 0.85);
      dummy.updateMatrix();
      beaconMesh.setMatrixAt(i, dummy.matrix);

      if (i < 30) {
        dummy.position.set(bx, h * 0.6, bz);
        dummy.scale.set(w * 1.03, 1.4, d * 1.03);
        dummy.updateMatrix();
        accentMesh.setMatrixAt(i, dummy.matrix);
      }
    }
    group.add(bMesh, beaconMesh, accentMesh);

    // Stylized red/white Tokyo lattice tower landmark in distance
    const towerGroup = new THREE.Group();
    towerGroup.position.set(-165, -2, 80);
    const towerRedMat = trackMat(new THREE.MeshBasicMaterial({ color: '#f97316' }));
    const towerWhiteMat = trackMat(new THREE.MeshBasicMaterial({ color: '#f8fafc' }));
    const lowerT = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(22, 110, 4)), towerRedMat);
    lowerT.position.y = 55;
    const midDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16, 8, 16)), towerWhiteMat);
    midDeck.position.y = 78;
    const upperT = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(8, 85, 4)), towerRedMat);
    upperT.position.y = 148;
    towerGroup.add(lowerT, midDeck, upperT);
    group.add(towerGroup);
  } else if (mapDef.theme === 'ebisu') {
    // Sunset golden-hour circuit: grandstands, pit garages, stacked tire barriers, floodlight poles
    const s0 = track.samples[0];
    const startYaw = Math.atan2(s0.tx, s0.tz);

    // Pit garage building & grandstand beside start straight
    const pitGroup = new THREE.Group();
    pitGroup.position.set(s0.x + s0.rx * -22, s0.y, s0.z + 55);
    pitGroup.rotation.y = startYaw;
    const pitBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(12, 6.5, 90)),
      trackMat(new THREE.MeshLambertMaterial({ color: '#2b2d38' })),
    );
    pitBody.position.y = 3.25;
    const pitStripe = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(12.3, 1.0, 90.2)),
      trackMat(new THREE.MeshBasicMaterial({ color: '#ef4444' })),
    );
    pitStripe.position.y = 5.6;
    pitGroup.add(pitBody, pitStripe);
    group.add(pitGroup);

    // Grandstand on opposite side
    const standGroup = new THREE.Group();
    standGroup.position.set(s0.x + s0.rx * 25, s0.y, s0.z + 55);
    standGroup.rotation.y = startYaw;
    const standMat = trackMat(new THREE.MeshLambertMaterial({ color: '#3b3347' }));
    for (let row = 0; row < 4; row++) {
      const tier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 1.3, 80)), standMat);
      tier.position.set(-row * 2.5, 0.8 + row * 1.4, 0);
      standGroup.add(tier);
    }
    group.add(standGroup);

    // Tire stacks lining high-curvature corners
    const tireGeo = trackGeo(new THREE.CylinderGeometry(0.85, 0.85, 1.1, 10));
    const tireRedMat = trackMat(new THREE.MeshLambertMaterial({ color: '#dc2626' }));
    const tireWhiteMat = trackMat(new THREE.MeshLambertMaterial({ color: '#f1f5f9' }));
    const redCoords: Array<[number, number, number]> = [];
    const whiteCoords: Array<[number, number, number]> = [];
    for (let i = 0; i < track.samples.length; i += 4) {
      const s = track.samples[i];
      if (Math.abs(s.curvature) > 0.009) {
        const side = s.curvature > 0 ? -1 : 1;
        const lat = side * (s.width * 0.5 + 2.4);
        const target = (i / 4) % 2 === 0 ? redCoords : whiteCoords;
        target.push([s.x + s.rx * lat, s.y + 0.55, s.z + s.rz * lat]);
      }
    }
    if (redCoords.length > 0) {
      const m = new THREE.InstancedMesh(tireGeo, tireRedMat, redCoords.length);
      redCoords.forEach(([x, y, z], idx) => {
        dummy.position.set(x, y, z);
        dummy.scale.setScalar(1);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        m.setMatrixAt(idx, dummy.matrix);
      });
      group.add(m);
    }
    if (whiteCoords.length > 0) {
      const m = new THREE.InstancedMesh(tireGeo, tireWhiteMat, whiteCoords.length);
      whiteCoords.forEach(([x, y, z], idx) => {
        dummy.position.set(x, y, z);
        dummy.scale.setScalar(1);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        m.setMatrixAt(idx, dummy.matrix);
      });
      group.add(m);
    }

    // Sunset glow sun disc on horizon
    const sun = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(65, 24)),
      trackMat(new THREE.MeshBasicMaterial({ color: '#ffb36b', fog: false })),
    );
    sun.position.set(-480, 95, 380);
    sun.lookAt(0, 0, 0);
    group.add(sun);

    addRoadsideLamps(group, track, 22, '#ffd199', trackGeo, trackMat);
  } else {
    // Dockyard: colorful shipping container stacks + towering harbor gantry cranes + floodlights
    const contGeo = trackGeo(new THREE.BoxGeometry(3.2, 3.0, 9.5));
    const palette = ['#dc2626', '#2563eb', '#ea580c', '#0d9488', '#eab308'];
    const buckets: Array<Array<{ x: number; y: number; z: number; yaw: number }>> = palette.map(
      () => [],
    );

    for (let i = 10; i < track.samples.length; i += 10) {
      const s = track.samples[i];
      const yaw = Math.atan2(s.tx, s.tz);
      for (const side of [-1, 1]) {
        if (rand(i * 5 + side) < 0.35) continue;
        const dist = s.width * 0.5 + 5.8 + rand(i * 9 + side) * 14;
        const stacks = rand(i * 13 + side) > 0.5 ? 2 : 1;
        for (let lv = 0; lv < stacks; lv++) {
          const colorIdx = Math.floor(rand(i * 17 + side * 3 + lv) * palette.length);
          buckets[colorIdx].push({
            x: s.x + s.rx * side * dist,
            y: s.y + 1.5 + lv * 3.05,
            z: s.z + s.rz * side * dist,
            yaw: yaw + (rand(i + lv) - 0.5) * 0.25,
          });
        }
      }
    }

    palette.forEach((hex, idx) => {
      const items = buckets[idx];
      if (items.length === 0) return;
      const mat = trackMat(new THREE.MeshLambertMaterial({ color: hex }));
      const inst = new THREE.InstancedMesh(contGeo, mat, items.length);
      items.forEach((p, k) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.scale.setScalar(1);
        dummy.rotation.set(0, p.yaw, 0);
        dummy.updateMatrix();
        inst.setMatrixAt(k, dummy.matrix);
      });
      group.add(inst);
    });

    // Towering red/white harbor gantry cranes
    const craneRedMat = trackMat(new THREE.MeshLambertMaterial({ color: '#e11d48' }));
    const craneWhiteMat = trackMat(new THREE.MeshLambertMaterial({ color: '#e2e8f0' }));
    const craneLegGeo = trackGeo(new THREE.BoxGeometry(2.2, 42, 2.2));
    const craneBoomGeo = trackGeo(new THREE.BoxGeometry(54, 3.2, 3.4));
    const craneLocations: Array<[number, number, number]> = [
      [-120, -2, 265],
      [-355, -2, 20],
      [-150, -2, -235],
      [95, -2, 95],
    ];
    craneLocations.forEach(([cx, cy, cz], idx) => {
      const cg = new THREE.Group();
      cg.position.set(cx, cy, cz);
      cg.rotation.y = idx * 0.8 + 0.3;
      const l1 = new THREE.Mesh(craneLegGeo, craneRedMat);
      l1.position.set(-7, 21, -7);
      const l2 = new THREE.Mesh(craneLegGeo, craneRedMat);
      l2.position.set(7, 21, -7);
      const l3 = new THREE.Mesh(craneLegGeo, craneRedMat);
      l3.position.set(-7, 21, 7);
      const l4 = new THREE.Mesh(craneLegGeo, craneRedMat);
      l4.position.set(7, 21, 7);
      const boom = new THREE.Mesh(craneBoomGeo, craneWhiteMat);
      boom.position.set(8, 39, 0);
      cg.add(l1, l2, l3, l4, boom);
      group.add(cg);
    });

    addRoadsideLamps(group, track, 16, '#38bdf8', trackGeo, trackMat);
  }
}

function addRoadsideLamps(
  group: THREE.Group,
  track: SplineTrackData,
  stride: number,
  bulbHex: string,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
): void {
  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.2, 8.2, 5));
  const armGeo = trackGeo(new THREE.BoxGeometry(2.6, 0.16, 0.16));
  const bulbGeo = trackGeo(new THREE.BoxGeometry(0.95, 0.28, 0.48));
  const poleMat = trackMat(new THREE.MeshLambertMaterial({ color: '#334155' }));
  const bulbMat = trackMat(new THREE.MeshBasicMaterial({ color: bulbHex }));

  const items: Array<{ x: number; y: number; z: number; yaw: number; side: number }> = [];
  for (let i = 0; i < track.samples.length; i += stride) {
    const s = track.samples[i];
    const side = (Math.floor(i / stride) % 2 === 0 ? 1 : -1);
    const lat = side * (s.width * 0.5 + 1.5);
    items.push({
      x: s.x + s.rx * lat,
      y: s.y + lat * Math.sin(s.bank),
      z: s.z + s.rz * lat,
      yaw: Math.atan2(s.tx, s.tz),
      side,
    });
  }

  const poles = new THREE.InstancedMesh(poleGeo, poleMat, items.length);
  const arms = new THREE.InstancedMesh(armGeo, poleMat, items.length);
  const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, items.length);
  const dummy = new THREE.Object3D();

  items.forEach((p, idx) => {
    dummy.position.set(p.x, p.y + 4.1, p.z);
    dummy.rotation.set(0, p.yaw, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    poles.setMatrixAt(idx, dummy.matrix);

    const inward = -p.side;
    const cosY = Math.cos(p.yaw);
    const sinY = Math.sin(p.yaw);
    // Local right for rotation.y = yaw is (-cosY, 0, sinY); inward is -p.side along right
    const armOffX = -cosY * inward * 1.2;
    const armOffZ = sinY * inward * 1.2;

    dummy.position.set(p.x + armOffX, p.y + 8.15, p.z + armOffZ);
    dummy.updateMatrix();
    arms.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(p.x + armOffX * 1.8, p.y + 7.98, p.z + armOffZ * 1.8);
    dummy.updateMatrix();
    bulbs.setMatrixAt(idx, dummy.matrix);
  });

  group.add(poles, arms, bulbs);
}
