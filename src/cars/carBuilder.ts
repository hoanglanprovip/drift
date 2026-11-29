import * as THREE from 'three';
import { FLAME_COLORS, getCarSpec } from './carCatalog';
import { getLoadedCarTemplate } from './glbCarLoader';
import { createLiveryTexture, createRadialGlowTexture } from './liveryCanvas';
import type {
  BoostDisplayTier,
  CarCustomization,
  CarModelId,
  RimStyle,
} from '../types/game';

export interface CarVisualUpdate {
  wheelSpinRad: number;
  steerRad: number;
  braking: boolean;
  boostTier: BoostDisplayTier;
  timeSec: number;
}

export interface BuiltJdmCar {
  root: THREE.Group;
  update: (state: CarVisualUpdate) => void;
  dispose: () => void;
}

interface BodyStation {
  z: number;
  halfWidth: number;
  sillY: number;
  beltY: number;
  deckY: number;
  cabinHalfW: number;
  roofY: number;
  crease: number; // 0 = muscular curved GT, 1 = razor-creased exotic wedge
}

interface RealisticCarBlueprint {
  stations: ReadonlyArray<BodyStation>;
  cabinStartZ: number;
  cabinEndZ: number;
  wheelbaseZFront: number;
  wheelbaseZRear: number;
  wheelTrackX: number;
  spoilerZ: number;
  spoilerY: number;
  taillightY: number;
  headlightY: number;
  carbonRoofDefault: boolean;
  redPinstripeAero: boolean;
  tireLettering: boolean;
  caliperColor: string;
  sideScoops: boolean;
  fenderLouvers: boolean;
  rearLouvers: boolean;
  headlightStyle: 'y-blade' | 'swept-track' | 'dual-halo' | 'cyber-visor';
  taillightStyle: 'y-blade' | 'quad-round' | 'gt-blade' | 'cyber-bar';
}

const BLUEPRINTS: Record<CarModelId, RealisticCarBlueprint> = {
  // Inspired by modelcar1.jpg: ultra-low wide mid-engine wedge supercar with Y-LEDs & huge side scoops
  'valkyrie-x': {
    stations: [
      { z: -2.28, halfWidth: 0.88, sillY: 0.2, beltY: 0.66, deckY: 0.78, cabinHalfW: 0, roofY: 0.78, crease: 0.95 },
      { z: -2.02, halfWidth: 1.02, sillY: 0.16, beltY: 0.8, deckY: 0.86, cabinHalfW: 0, roofY: 0.86, crease: 0.95 },
      { z: -1.42, halfWidth: 1.04, sillY: 0.15, beltY: 0.82, deckY: 0.88, cabinHalfW: 0.56, roofY: 0.98, crease: 0.95 },
      { z: -0.78, halfWidth: 1.0, sillY: 0.14, beltY: 0.78, deckY: 0.84, cabinHalfW: 0.6, roofY: 1.13, crease: 0.95 },
      { z: -0.05, halfWidth: 0.96, sillY: 0.14, beltY: 0.75, deckY: 0.81, cabinHalfW: 0.59, roofY: 1.12, crease: 0.95 },
      { z: 0.58, halfWidth: 0.98, sillY: 0.14, beltY: 0.75, deckY: 0.78, cabinHalfW: 0.55, roofY: 0.96, crease: 0.95 },
      { z: 1.18, halfWidth: 1.0, sillY: 0.15, beltY: 0.79, deckY: 0.75, cabinHalfW: 0, roofY: 0.75, crease: 0.95 },
      { z: 1.72, halfWidth: 0.95, sillY: 0.15, beltY: 0.71, deckY: 0.65, cabinHalfW: 0, roofY: 0.65, crease: 0.95 },
      { z: 2.15, halfWidth: 0.84, sillY: 0.16, beltY: 0.51, deckY: 0.48, cabinHalfW: 0, roofY: 0.48, crease: 0.95 },
      { z: 2.34, halfWidth: 0.68, sillY: 0.18, beltY: 0.37, deckY: 0.37, cabinHalfW: 0, roofY: 0.37, crease: 0.95 },
    ],
    cabinStartZ: -1.55,
    cabinEndZ: 1.08,
    wheelbaseZFront: 1.38,
    wheelbaseZRear: -1.34,
    wheelTrackX: 0.91,
    spoilerZ: -2.06,
    spoilerY: 0.86,
    taillightY: 0.68,
    headlightY: 0.47,
    carbonRoofDefault: false,
    redPinstripeAero: false,
    tireLettering: true,
    caliperColor: '#d97706',
    sideScoops: true,
    fenderLouvers: false,
    rearLouvers: false,
    headlightStyle: 'y-blade',
    taillightStyle: 'y-blade',
  },
  // Inspired by modelcar2.jpg: muscular Japanese track coupe (carbon roof, red-pinstripe aero, fender vents, yellow calipers)
  'raiden-r': {
    stations: [
      { z: -2.26, halfWidth: 0.84, sillY: 0.22, beltY: 0.74, deckY: 0.86, cabinHalfW: 0, roofY: 0.86, crease: 0.55 },
      { z: -2.02, halfWidth: 0.96, sillY: 0.18, beltY: 0.85, deckY: 0.92, cabinHalfW: 0, roofY: 0.92, crease: 0.55 },
      { z: -1.45, halfWidth: 0.98, sillY: 0.17, beltY: 0.87, deckY: 0.92, cabinHalfW: 0.64, roofY: 1.03, crease: 0.55 },
      { z: -0.82, halfWidth: 0.96, sillY: 0.17, beltY: 0.86, deckY: 0.9, cabinHalfW: 0.64, roofY: 1.27, crease: 0.55 },
      { z: -0.1, halfWidth: 0.94, sillY: 0.17, beltY: 0.84, deckY: 0.89, cabinHalfW: 0.63, roofY: 1.28, crease: 0.55 },
      { z: 0.48, halfWidth: 0.95, sillY: 0.17, beltY: 0.83, deckY: 0.88, cabinHalfW: 0.61, roofY: 1.18, crease: 0.55 },
      { z: 1.02, halfWidth: 0.97, sillY: 0.17, beltY: 0.83, deckY: 0.87, cabinHalfW: 0, roofY: 0.87, crease: 0.55 },
      { z: 1.62, halfWidth: 0.96, sillY: 0.18, beltY: 0.76, deckY: 0.8, cabinHalfW: 0, roofY: 0.8, crease: 0.55 },
      { z: 2.12, halfWidth: 0.88, sillY: 0.19, beltY: 0.62, deckY: 0.66, cabinHalfW: 0, roofY: 0.66, crease: 0.55 },
      { z: 2.3, halfWidth: 0.74, sillY: 0.21, beltY: 0.48, deckY: 0.52, cabinHalfW: 0, roofY: 0.52, crease: 0.55 },
    ],
    cabinStartZ: -1.5,
    cabinEndZ: 1.02,
    wheelbaseZFront: 1.4,
    wheelbaseZRear: -1.34,
    wheelTrackX: 0.88,
    spoilerZ: -2.08,
    spoilerY: 0.91,
    taillightY: 0.71,
    headlightY: 0.64,
    carbonRoofDefault: true,
    redPinstripeAero: true,
    tireLettering: false,
    caliperColor: '#facc15',
    sideScoops: false,
    fenderLouvers: true,
    rearLouvers: false,
    headlightStyle: 'swept-track',
    taillightStyle: 'quad-round',
  },
  // Inspired by modelcar4.png: long-hood metallic blue performance GT coupe (twin power domes, bold lower intakes, dual-halo LEDs)
  'aegis-gt': {
    stations: [
      { z: -2.3, halfWidth: 0.82, sillY: 0.22, beltY: 0.7, deckY: 0.82, cabinHalfW: 0, roofY: 0.82, crease: 0.35 },
      { z: -2.02, halfWidth: 0.96, sillY: 0.18, beltY: 0.82, deckY: 0.89, cabinHalfW: 0, roofY: 0.89, crease: 0.35 },
      { z: -1.42, halfWidth: 0.99, sillY: 0.17, beltY: 0.85, deckY: 0.9, cabinHalfW: 0.62, roofY: 1.01, crease: 0.35 },
      { z: -0.78, halfWidth: 0.96, sillY: 0.17, beltY: 0.84, deckY: 0.88, cabinHalfW: 0.62, roofY: 1.24, crease: 0.35 },
      { z: -0.05, halfWidth: 0.94, sillY: 0.17, beltY: 0.82, deckY: 0.86, cabinHalfW: 0.61, roofY: 1.24, crease: 0.35 },
      { z: 0.45, halfWidth: 0.96, sillY: 0.17, beltY: 0.81, deckY: 0.85, cabinHalfW: 0.58, roofY: 1.14, crease: 0.35 },
      { z: 0.96, halfWidth: 0.98, sillY: 0.17, beltY: 0.81, deckY: 0.85, cabinHalfW: 0, roofY: 0.85, crease: 0.35 },
      { z: 1.62, halfWidth: 0.97, sillY: 0.18, beltY: 0.74, deckY: 0.79, cabinHalfW: 0, roofY: 0.79, crease: 0.35 },
      { z: 2.15, halfWidth: 0.88, sillY: 0.19, beltY: 0.58, deckY: 0.63, cabinHalfW: 0, roofY: 0.63, crease: 0.35 },
      { z: 2.34, halfWidth: 0.72, sillY: 0.21, beltY: 0.45, deckY: 0.49, cabinHalfW: 0, roofY: 0.49, crease: 0.35 },
    ],
    cabinStartZ: -1.52,
    cabinEndZ: 0.96,
    wheelbaseZFront: 1.42,
    wheelbaseZRear: -1.36,
    wheelTrackX: 0.89,
    spoilerZ: -2.1,
    spoilerY: 0.88,
    taillightY: 0.68,
    headlightY: 0.58,
    carbonRoofDefault: false,
    redPinstripeAero: false,
    tireLettering: false,
    caliperColor: '#2563eb',
    sideScoops: false,
    fenderLouvers: true,
    rearLouvers: false,
    headlightStyle: 'dual-halo',
    taillightStyle: 'gt-blade',
  },
  // Inspired by race1.png Cyberpunk 2077 street wedge: razor-flat stealth silhouette, cyan LED slits & twin red front laser accents
  'kusanagi-77': {
    stations: [
      { z: -2.26, halfWidth: 0.88, sillY: 0.19, beltY: 0.68, deckY: 0.8, cabinHalfW: 0, roofY: 0.8, crease: 0.9 },
      { z: -2.0, halfWidth: 1.0, sillY: 0.16, beltY: 0.79, deckY: 0.86, cabinHalfW: 0, roofY: 0.86, crease: 0.9 },
      { z: -1.4, halfWidth: 1.02, sillY: 0.15, beltY: 0.81, deckY: 0.86, cabinHalfW: 0.6, roofY: 0.98, crease: 0.9 },
      { z: -0.75, halfWidth: 0.99, sillY: 0.15, beltY: 0.79, deckY: 0.84, cabinHalfW: 0.6, roofY: 1.15, crease: 0.9 },
      { z: 0.0, halfWidth: 0.97, sillY: 0.15, beltY: 0.77, deckY: 0.82, cabinHalfW: 0.59, roofY: 1.15, crease: 0.9 },
      { z: 0.56, halfWidth: 0.98, sillY: 0.15, beltY: 0.75, deckY: 0.8, cabinHalfW: 0.57, roofY: 1.0, crease: 0.9 },
      { z: 1.12, halfWidth: 0.99, sillY: 0.15, beltY: 0.79, deckY: 0.77, cabinHalfW: 0, roofY: 0.77, crease: 0.9 },
      { z: 1.7, halfWidth: 0.96, sillY: 0.16, beltY: 0.72, deckY: 0.69, cabinHalfW: 0, roofY: 0.69, crease: 0.9 },
      { z: 2.14, halfWidth: 0.88, sillY: 0.17, beltY: 0.55, deckY: 0.55, cabinHalfW: 0, roofY: 0.55, crease: 0.9 },
      { z: 2.3, halfWidth: 0.76, sillY: 0.18, beltY: 0.42, deckY: 0.43, cabinHalfW: 0, roofY: 0.43, crease: 0.9 },
    ],
    cabinStartZ: -1.56,
    cabinEndZ: 1.08,
    wheelbaseZFront: 1.36,
    wheelbaseZRear: -1.32,
    wheelTrackX: 0.9,
    spoilerZ: -2.06,
    spoilerY: 0.85,
    taillightY: 0.68,
    headlightY: 0.51,
    carbonRoofDefault: false,
    redPinstripeAero: false,
    tireLettering: false,
    caliperColor: '#ef4444',
    sideScoops: true,
    fenderLouvers: false,
    rearLouvers: true,
    headlightStyle: 'cyber-visor',
    taillightStyle: 'cyber-bar',
  },
};

function catmull1D(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function interpolateStations(stations: ReadonlyArray<BodyStation>, subdivisions = 8): BodyStation[] {
  const n = stations.length;
  const result: BodyStation[] = [];
  for (let i = 0; i < n - 1; i++) {
    const s0 = stations[Math.max(0, i - 1)];
    const s1 = stations[i];
    const s2 = stations[i + 1];
    const s3 = stations[Math.min(n - 1, i + 2)];
    for (let k = 0; k < subdivisions; k++) {
      const t = k / subdivisions;
      result.push({
        z: catmull1D(s0.z, s1.z, s2.z, s3.z, t),
        halfWidth: Math.max(0.4, catmull1D(s0.halfWidth, s1.halfWidth, s2.halfWidth, s3.halfWidth, t)),
        sillY: catmull1D(s0.sillY, s1.sillY, s2.sillY, s3.sillY, t),
        beltY: catmull1D(s0.beltY, s1.beltY, s2.beltY, s3.beltY, t),
        deckY: catmull1D(s0.deckY, s1.deckY, s2.deckY, s3.deckY, t),
        cabinHalfW: Math.max(0, catmull1D(s0.cabinHalfW, s1.cabinHalfW, s2.cabinHalfW, s3.cabinHalfW, t)),
        roofY: catmull1D(s0.roofY, s1.roofY, s2.roofY, s3.roofY, t),
        crease: Math.max(0, Math.min(1, catmull1D(s0.crease, s1.crease, s2.crease, s3.crease, t))),
      });
    }
  }
  result.push({ ...stations[n - 1] });
  return result;
}

function buildLoftedLowerBody(
  bp: RealisticCarBlueprint,
  widebody: boolean,
): THREE.BufferGeometry {
  const rings = interpolateStations(bp.stations, 4);
  const minZ = rings[0].z;
  const maxZ = rings[rings.length - 1].z;
  const spanZ = Math.max(0.1, maxZ - minZ);
  let maxAbsX = 0.01;

  const ptsPerRing = 15;
  const ringVerts: Array<Array<[number, number, number]>> = [];

  for (const st of rings) {
    // High-clearance sculpted circular wheel-arch cutouts (clears 0.345m radius tires even at max lowered stance!)
    const dFront = Math.abs(st.z - bp.wheelbaseZFront);
    const dRear = Math.abs(st.z - bp.wheelbaseZRear);
    const wheelR = 0.445;
    let archLift = 0;
    let fenderFlare = 0;

    if (dFront < wheelR) {
      const f = Math.sqrt(Math.max(0, 1 - (dFront / wheelR) ** 2));
      archLift = Math.max(archLift, f * 0.62);
      fenderFlare = Math.max(fenderFlare, f * (widebody ? 0.085 : 0.032));
    }
    if (dRear < wheelR) {
      const f = Math.sqrt(Math.max(0, 1 - (dRear / wheelR) ** 2));
      archLift = Math.max(archLift, f * 0.62);
      fenderFlare = Math.max(fenderFlare, f * (widebody ? 0.1 : 0.042));
    }

    const w = st.halfWidth + fenderFlare;
    if (w > maxAbsX) maxAbsX = w;

    // Arch lifts rocker lip well above tire top (~0.74m) while keeping door sill low & planted
    const sill = Math.min(st.beltY - 0.025, st.sillY + archLift * 1.02);
    const midY = sill + (st.beltY - sill) * 0.46;
    const shoulderY = st.beltY;
    const crownY = st.deckY;
    const sharp = st.crease;

    // Dramatic lower-door sculpted waist tuck-in on sharp supercars (like modelcar1.jpg)
    const waistFactor = sharp > 0.7 && archLift < 0.05 ? 0.93 : 0.99;

    const rightSide: Array<[number, number]> = [
      [-w * 0.74, Math.min(st.sillY, sill)],
      [-w * 0.91, sill],
      [-w * waistFactor, midY],
      [-w * (1.0 + 0.02 * sharp), shoulderY - 0.03],
      [-w * (0.93 - 0.04 * (1 - sharp)), shoulderY + 0.015],
      [-w * 0.64, crownY - 0.012],
      [-w * 0.28, crownY + (sharp > 0.7 ? -0.018 : 0.012)], // recessed hood channel on Valkyrie-X, power dome on GT!
      [0, crownY + (sharp > 0.7 ? -0.008 : 0.018)],
    ];

    const fullRing: Array<[number, number, number]> = [];
    for (let j = 0; j < rightSide.length; j++) {
      fullRing.push([rightSide[j][0], rightSide[j][1], st.z]);
    }
    for (let j = rightSide.length - 2; j >= 0; j--) {
      fullRing.push([-rightSide[j][0], rightSide[j][1], st.z]);
    }
    ringVerts.push(fullRing);
  }

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < ringVerts.length; i++) {
    const ring = ringVerts[i];
    for (let j = 0; j < ptsPerRing; j++) {
      const [px, py, pz] = ring[j];
      positions.push(px, py, pz);
      const u = (maxAbsX - px) / (maxAbsX * 2);
      const v = 1 - (maxZ - pz) / spanZ;
      uvs.push(Math.max(0, Math.min(1, u)), Math.max(0, Math.min(1, v)));
    }
  }

  for (let i = 0; i < ringVerts.length - 1; i++) {
    for (let j = 0; j < ptsPerRing - 1; j++) {
      const a = i * ptsPerRing + j;
      const b = a + 1;
      const c = (i + 1) * ptsPerRing + j;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
    const r0 = i * ptsPerRing;
    const l0 = i * ptsPerRing + (ptsPerRing - 1);
    const r1 = (i + 1) * ptsPerRing;
    const l1 = (i + 1) * ptsPerRing + (ptsPerRing - 1);
    indices.push(r0, l0, r1, l0, l1, r1);
  }

  // Rear fascia cap
  const rearRing = ringVerts[0];
  const rearCenterIdx = positions.length / 3;
  const rearMidY = (rearRing[1][1] + rearRing[7][1]) * 0.5;
  positions.push(0, rearMidY, minZ - 0.03);
  uvs.push(0.5, 0);
  for (let j = 0; j < ptsPerRing - 1; j++) {
    indices.push(rearCenterIdx, j, j + 1);
  }
  indices.push(rearCenterIdx, ptsPerRing - 1, 0);

  // Sharp angular front nose cap
  const frontStart = (ringVerts.length - 1) * ptsPerRing;
  const frontRing = ringVerts[ringVerts.length - 1];
  const frontCenterIdx = positions.length / 3;
  const frontMidY = (frontRing[1][1] + frontRing[7][1]) * 0.52;
  positions.push(0, frontMidY, maxZ + 0.045);
  uvs.push(0.5, 1);
  for (let j = 0; j < ptsPerRing - 1; j++) {
    indices.push(frontCenterIdx, frontStart + j + 1, frontStart + j);
  }
  indices.push(frontCenterIdx, frontStart, frontStart + ptsPerRing - 1);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildLoftedCabin(bp: RealisticCarBlueprint): {
  glassGeo: THREE.BufferGeometry;
  roofGeo: THREE.BufferGeometry;
} {
  const cabinRings = interpolateStations(bp.stations, 4).filter(
    (s) => s.z >= bp.cabinStartZ - 0.04 && s.z <= bp.cabinEndZ + 0.04,
  );
  const first = cabinRings[0];
  const last = cabinRings[cabinRings.length - 1];
  const pts = 9;

  const gPos: number[] = [];
  const gIdx: number[] = [];
  const rPos: number[] = [];
  const rUvs: number[] = [];
  const rIdx: number[] = [];

  const minZ = bp.stations[0].z;
  const maxZ = bp.stations[bp.stations.length - 1].z;

  cabinRings.forEach((st, i) => {
    const tFromStart = Math.max(0, Math.min(1, (st.z - first.z) / Math.max(0.05, last.z - first.z)));
    const endFade = Math.sin(tFromStart * Math.PI);
    const baseW = st.halfWidth * 0.8;
    const topW = Math.max(
      0.3,
      (st.cabinHalfW > 0.1 ? st.cabinHalfW : baseW * 0.72) * (0.76 + 0.24 * Math.pow(endFade, 0.35)),
    );
    const baseY = st.beltY - 0.015;
    const topY = Math.max(baseY + 0.02, st.roofY);

    const ring: Array<[number, number]> = [
      [-baseW, baseY],
      [-baseW * 0.93, baseY + (topY - baseY) * 0.38],
      [-topW * 1.07, baseY + (topY - baseY) * 0.75],
      [-topW * 0.88, topY - 0.02],
      [0, topY + 0.015],
      [topW * 0.88, topY - 0.02],
      [topW * 1.07, baseY + (topY - baseY) * 0.75],
      [baseW * 0.93, baseY + (topY - baseY) * 0.38],
      [baseW, baseY],
    ];

    for (const [rx, ry] of ring) gPos.push(rx, ry, st.z);

    if (i < cabinRings.length - 1) {
      for (let j = 0; j < pts - 1; j++) {
        const a = i * pts + j;
        const b = a + 1;
        const c = (i + 1) * pts + j;
        const d = c + 1;
        gIdx.push(a, c, b, b, c, d);
      }
    }

    if (st.roofY > st.beltY + 0.22) {
      const rw = topW * 0.88;
      const ry = topY + 0.008;
      const roofRow: Array<[number, number]> = [
        [-rw, ry - 0.022],
        [-rw * 0.5, ry + 0.004],
        [0, ry + 0.018],
        [rw * 0.5, ry + 0.004],
        [rw, ry - 0.022],
      ];
      const v = 1 - (maxZ - st.z) / Math.max(0.1, maxZ - minZ);
      for (const [x, y] of roofRow) {
        rPos.push(x, y, st.z);
        rUvs.push((1.0 - x) / 2.0, Math.max(0, Math.min(1, v)));
      }
    }
  });

  const roofRows = rPos.length / (3 * 5);
  for (let i = 0; i < roofRows - 1; i++) {
    for (let j = 0; j < 4; j++) {
      const a = i * 5 + j;
      const b = a + 1;
      const c = (i + 1) * 5 + j;
      const d = c + 1;
      rIdx.push(a, c, b, b, c, d);
    }
  }

  const glassGeo = new THREE.BufferGeometry();
  glassGeo.setAttribute('position', new THREE.Float32BufferAttribute(gPos, 3));
  glassGeo.setIndex(gIdx);
  glassGeo.computeVertexNormals();

  const roofGeo = new THREE.BufferGeometry();
  roofGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
  roofGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rUvs, 2));
  roofGeo.setIndex(rIdx);
  roofGeo.computeVertexNormals();

  return { glassGeo, roofGeo };
}

/** Low-profile 20-inch supercar tire via LatheGeometry. */
function createLowProfileTireGeometry(radius: number, width: number): THREE.BufferGeometry {
  const hw = width * 0.5;
  const innerR = radius * 0.74;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(innerR, -hw * 0.94),
    new THREE.Vector2(radius * 0.9, -hw),
    new THREE.Vector2(radius * 0.985, -hw * 0.86),
    new THREE.Vector2(radius, -hw * 0.45),
    new THREE.Vector2(radius, hw * 0.45),
    new THREE.Vector2(radius * 0.985, hw * 0.86),
    new THREE.Vector2(radius * 0.9, hw),
    new THREE.Vector2(innerR, hw * 0.94),
    new THREE.Vector2(innerR, -hw * 0.94),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.rotateZ(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createDeepRimBarrelGeometry(radius: number, width: number): THREE.BufferGeometry {
  const hw = width * 0.48;
  const outer = radius * 0.75;
  const inner = radius * 0.64;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(outer, -hw),
    new THREE.Vector2(outer + 0.008, hw * 0.88),
    new THREE.Vector2(outer - 0.015, hw),
    new THREE.Vector2(inner, hw * 0.3),
    new THREE.Vector2(inner, -hw * 0.8),
  ];
  const geo = new THREE.LatheGeometry(pts, 24);
  geo.rotateZ(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createAirfoilWingGeometry(span: number, chord: number, thickness: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(chord * 0.5, 0);
  shape.quadraticCurveTo(chord * 0.1, thickness, -chord * 0.5, thickness * 0.22);
  shape.quadraticCurveTo(0, -thickness * 0.2, chord * 0.5, 0);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: span,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -span * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function buildForgedRimSpokes(
  rimStyle: RimStyle,
  rimMat: THREE.Material,
  chromeMat: THREE.Material,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
): THREE.Group {
  const g = new THREE.Group();
  const hubGeo = trackGeo(new THREE.CylinderGeometry(0.062, 0.068, 0.055, 16));
  hubGeo.rotateZ(Math.PI / 2);
  g.add(new THREE.Mesh(hubGeo, rimMat));

  const lugGeo = trackGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.045, 8));
  lugGeo.rotateZ(Math.PI / 2);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const lug = new THREE.Mesh(lugGeo, chromeMat);
    lug.position.set(0.018, Math.cos(a) * 0.036, Math.sin(a) * 0.036);
    g.add(lug);
  }

  if (rimStyle === 'star5') {
    // Sleek split-5-spoke forged GT wheel (like modelcar4.png)
    const spokeGeo = trackGeo(new THREE.BoxGeometry(0.022, 0.25, 0.024));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      for (const s of [-0.14, 0.14]) {
        const sp = new THREE.Mesh(spokeGeo, rimMat);
        sp.position.set(0, Math.cos(a + s) * 0.135, Math.sin(a + s) * 0.135);
        sp.rotation.x = a + s * 0.5;
        g.add(sp);
      }
    }
  } else if (rimStyle === 'dish6') {
    const spokeGeo = trackGeo(new THREE.BoxGeometry(0.026, 0.25, 0.052));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const sp = new THREE.Mesh(spokeGeo, rimMat);
      sp.position.set(-0.01, Math.cos(a) * 0.132, Math.sin(a) * 0.132);
      sp.rotation.x = a;
      g.add(sp);
    }
  } else if (rimStyle === 'mesh') {
    // Intricate Y-spoke forged track/hypercar rim (like modelcar1.jpg & modelcar2.jpg!)
    const spokeGeo = trackGeo(new THREE.BoxGeometry(0.022, 0.25, 0.016));
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const sp = new THREE.Mesh(spokeGeo, rimMat);
      sp.position.set(0, Math.cos(a) * 0.135, Math.sin(a) * 0.135);
      sp.rotation.x = a + (i % 2 === 0 ? 0.22 : -0.22);
      g.add(sp);
    }
  } else {
    const discGeo = trackGeo(new THREE.CylinderGeometry(0.255, 0.255, 0.024, 24));
    discGeo.rotateZ(Math.PI / 2);
    g.add(new THREE.Mesh(discGeo, rimMat));
    const finGeo = trackGeo(new THREE.BoxGeometry(0.028, 0.22, 0.018));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const fin = new THREE.Mesh(finGeo, chromeMat);
      fin.position.set(0.01, Math.cos(a) * 0.13, Math.sin(a) * 0.13);
      fin.rotation.x = a + 0.36;
      g.add(fin);
    }
  }
  return g;
}

function buildGlbCar(
  carId: CarModelId,
  template: THREE.Group,
  custom: CarCustomization,
  options?: { ghost?: boolean; headlightBeam?: boolean },
): BuiltJdmCar {
  const isGhost = options?.ghost ?? false;
  const spec = getCarSpec(carId);
  const root = new THREE.Group();
  root.name = `jdm-car-${carId}`;

  const ownedGeometries: THREE.BufferGeometry[] = [];
  const ownedMaterials: THREE.Material[] = [];
  const ownedTextures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMaterials.push(m);
    return m;
  };

  const roughness = custom.finish === 'matte' ? 0.56 : custom.finish === 'metallic' ? 0.16 : 0.1;
  const metalness = custom.finish === 'metallic' ? 0.72 : custom.finish === 'matte' ? 0.16 : 0.25;
  const clearcoat = custom.finish === 'matte' ? 0.14 : 1.0;

  const ghostMat = isGhost
    ? trackMat(new THREE.MeshBasicMaterial({ color: '#22d3ee', transparent: true, opacity: 0.3, depthWrite: false }))
    : null;

  const paintPrimaryMat = isGhost
    ? ghostMat!
    : trackMat(
        new THREE.MeshPhysicalMaterial({
          color: custom.bodyColor,
          roughness,
          metalness,
          clearcoat,
          clearcoatRoughness: 0.05,
          envMapIntensity: 1.6,
          side: THREE.DoubleSide,
        }),
      );
  const paintSecondaryMat = isGhost
    ? ghostMat!
    : trackMat(
        new THREE.MeshPhysicalMaterial({
          color: '#141822',
          roughness: 0.24,
          metalness: 0.48,
          clearcoat: 0.85,
          clearcoatRoughness: 0.1,
          envMapIntensity: 1.4,
          side: THREE.DoubleSide,
        }),
      );
  const glassMat = isGhost
    ? ghostMat!
    : trackMat(
        new THREE.MeshPhysicalMaterial({
          color: '#0a101b',
          roughness: 0.05,
          metalness: 0.18,
          clearcoat: 1.0,
          clearcoatRoughness: 0.03,
          transparent: true,
          opacity: 0.84,
          envMapIntensity: 1.9,
          side: THREE.DoubleSide,
        }),
      );
  const rimMat = isGhost
    ? ghostMat!
    : trackMat(
        new THREE.MeshStandardMaterial({
          color: custom.rimColor,
          roughness: 0.2,
          metalness: 0.88,
          envMapIntensity: 1.5,
          side: THREE.DoubleSide,
        }),
      );
  const tireMat = isGhost
    ? ghostMat!
    : trackMat(new THREE.MeshStandardMaterial({ color: '#17191f', roughness: 0.88, metalness: 0.04, side: THREE.DoubleSide }));
  const chromeMat = isGhost
    ? ghostMat!
    : trackMat(new THREE.MeshStandardMaterial({ color: '#dde3ec', roughness: 0.12, metalness: 0.94, envMapIntensity: 1.65, side: THREE.DoubleSide }));
  const trimMat = isGhost
    ? ghostMat!
    : trackMat(new THREE.MeshStandardMaterial({ color: '#14171f', roughness: 0.5, metalness: 0.28, side: THREE.DoubleSide }));
  const caliperMat = isGhost
    ? ghostMat!
    : trackMat(new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.24, metalness: 0.45, side: THREE.DoubleSide }));
  const accentRedMat = isGhost
    ? ghostMat!
    : trackMat(
        new THREE.MeshStandardMaterial({
          color: '#e11d48',
          emissive: '#9f1239',
          emissiveIntensity: 0.38,
          roughness: 0.22,
          metalness: 0.35,
          side: THREE.DoubleSide,
        }),
      );
  const headlightMat = isGhost
    ? ghostMat!
    : trackMat(
        new THREE.MeshStandardMaterial({
          color: '#ffffff',
          emissive: '#dbeafe',
          emissiveIntensity: 2.5,
          roughness: 0.06,
          side: THREE.DoubleSide,
        }),
      );
  const taillightMat = isGhost
    ? ghostMat!
    : trackMat(
        new THREE.MeshStandardMaterial({
          color: '#ef4444',
          emissive: '#dc2626',
          emissiveIntensity: 2.1,
          roughness: 0.12,
          side: THREE.DoubleSide,
        }),
      );

  const slotMaterials: Record<string, THREE.Material> = {
    paint_primary: paintPrimaryMat,
    paint_secondary: paintSecondaryMat,
    accent_red: accentRedMat,
    glass: glassMat,
    headlight: headlightMat,
    taillight: taillightMat,
    tire: tireMat,
    rim_accent: rimMat,
    rim_metal: chromeMat,
    caliper: caliperMat,
    chrome: chromeMat,
    trim_dark: trimMat,
  };

  const cloned = template.clone(true);
  cloned.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = !isGhost;
      obj.receiveShadow = !isGhost;
      const origMat = obj.material;
      if (Array.isArray(origMat)) {
        obj.material = origMat.map((m) => slotMaterials[m.name] ?? trimMat);
      } else if (origMat) {
        obj.material = slotMaterials[origMat.name] ?? trimMat;
      }
    }
  });

  const bodyDrop = -Math.max(0, Math.min(0.06, custom.rideHeight * 0.6));
  const chassis = new THREE.Group();
  chassis.name = 'chassis';
  chassis.position.y = bodyDrop;
  root.add(chassis);

  const wheelsGroup = new THREE.Group();
  wheelsGroup.name = 'wheels';
  root.add(wheelsGroup);

  const steerPivots: THREE.Group[] = [];
  const spinPivots: THREE.Group[] = [];
  const camberRad = (Math.max(0, Math.min(10, custom.camberDeg)) * Math.PI) / 180;

  // Move GLB children into animated chassis vs wheel steer/camber/spin pivots
  const wheelNodeMeta: Record<string, { front: boolean; side: 1 | -1 }> = {
    wheel_fl: { front: true, side: 1 },
    wheel_fr: { front: true, side: -1 },
    wheel_rl: { front: false, side: 1 },
    wheel_rr: { front: false, side: -1 },
  };

  for (const child of [...cloned.children]) {
    const meta = wheelNodeMeta[child.name];
    if (meta) {
      const steerPivot = new THREE.Group();
      steerPivot.position.copy(child.position);
      wheelsGroup.add(steerPivot);
      if (meta.front) steerPivots.push(steerPivot);

      const camberPivot = new THREE.Group();
      camberPivot.rotation.z = meta.side * camberRad;
      steerPivot.add(camberPivot);

      const spinPivot = new THREE.Group();
      camberPivot.add(spinPivot);
      spinPivots.push(spinPivot);

      child.position.set(0, 0, 0);
      spinPivot.add(child);
    } else {
      chassis.add(child);
    }
  }

  // Nitro exhaust flames positioned cleanly at rear quad diffuser
  const flamesGroup = new THREE.Group();
  flamesGroup.name = 'flames';
  flamesGroup.position.set(0, 0.28, -2.35);
  flamesGroup.visible = false;
  chassis.add(flamesGroup);

  const flamePalette = FLAME_COLORS[custom.flameColor] ?? FLAME_COLORS.cyan;
  const outerFlameMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: flamePalette.outer,
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const innerFlameMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: flamePalette.inner,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const outerConeGeo = trackGeo(new THREE.ConeGeometry(0.088, 1.0, 14));
  outerConeGeo.rotateX(-Math.PI / 2);
  outerConeGeo.translate(0, 0, -0.5);
  const innerConeGeo = trackGeo(new THREE.ConeGeometry(0.048, 0.68, 10));
  innerConeGeo.rotateX(-Math.PI / 2);
  innerConeGeo.translate(0, 0, -0.34);
  for (const ex of [-0.36, 0.36]) {
    const oc = new THREE.Mesh(outerConeGeo, outerFlameMat);
    oc.position.set(ex, 0, 0);
    const ic = new THREE.Mesh(innerConeGeo, innerFlameMat);
    ic.position.set(ex, 0, 0);
    flamesGroup.add(oc, ic);
  }

  // Night headlight beam, soft contact shadow & optional underglow
  if (options?.headlightBeam && !isGhost) {
    const beamTex = createRadialGlowTexture('rgba(235, 246, 255, 0.3)', 'rgba(235, 246, 255, 0)');
    if (beamTex) ownedTextures.push(beamTex);
    const beamMat = trackMat(
      new THREE.MeshBasicMaterial({
        ...(beamTex ? { map: beamTex } : {}),
        color: '#e0f2fe',
        transparent: true,
        opacity: beamTex ? 0.6 : 0.14,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const beam = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.8, 10.5)), beamMat);
    beam.rotation.x = -Math.PI / 2;
    beam.position.set(0, 0.06 - bodyDrop, 7.3);
    chassis.add(beam);
  }

  if (!isGhost) {
    const shadowTex = createRadialGlowTexture('rgba(8, 10, 16, 0.65)', 'rgba(8, 10, 16, 0)');
    if (shadowTex) ownedTextures.push(shadowTex);
    const shadowMat = trackMat(
      new THREE.MeshBasicMaterial({
        ...(shadowTex ? { map: shadowTex } : {}),
        color: '#000000',
        transparent: true,
        opacity: shadowTex ? 0.88 : 0.45,
        depthWrite: false,
      }),
    );
    const shadow = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(2.85, spec.dimensions.length + 0.85)),
      shadowMat,
    );
    shadow.name = 'blob-shadow';
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.025;
    root.add(shadow);

    if (custom.underglowColor) {
      const glowColor = new THREE.Color(custom.underglowColor);
      const r = Math.round(glowColor.r * 255);
      const g = Math.round(glowColor.g * 255);
      const b = Math.round(glowColor.b * 255);
      const glowTex = createRadialGlowTexture(
        `rgba(${r}, ${g}, ${b}, 0.8)`,
        `rgba(${r}, ${g}, ${b}, 0)`,
      );
      if (glowTex) ownedTextures.push(glowTex);
      const glowMat = trackMat(
        new THREE.MeshBasicMaterial({
          ...(glowTex ? { map: glowTex } : {}),
          color: custom.underglowColor,
          transparent: true,
          opacity: glowTex ? 0.82 : 0.4,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      const underglow = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(3.25, spec.dimensions.length + 1.15)),
        glowMat,
      );
      underglow.name = 'underglow';
      underglow.rotation.x = -Math.PI / 2;
      underglow.position.y = 0.04;
      root.add(underglow);
    }
  }

  const baseFlameColor = new THREE.Color(flamePalette.outer);
  const cwwFlameColor = new THREE.Color('#ff2efb');

  const update = (state: CarVisualUpdate): void => {
    for (const sp of steerPivots) sp.rotation.y = state.steerRad;
    for (const wp of spinPivots) wp.rotation.x = state.wheelSpinRad;
    if (!isGhost && taillightMat instanceof THREE.MeshStandardMaterial) {
      taillightMat.emissiveIntensity = state.braking ? 3.8 : 1.9;
    }
    if (state.boostTier === 'none') {
      flamesGroup.visible = false;
    } else {
      flamesGroup.visible = true;
      const pulse = 0.9 + Math.sin(state.timeSec * 48) * 0.14;
      let lengthScale = 0.95;
      let widthScale = 0.9;
      if (state.boostTier === 'start') {
        lengthScale = 1.25;
        widthScale = 1.05;
      } else if (state.boostTier === 'n2o') {
        lengthScale = 1.75;
        widthScale = 1.2;
      } else if (state.boostTier === 'cw') {
        lengthScale = 2.2;
        widthScale = 1.32;
      } else if (state.boostTier === 'cww') {
        lengthScale = 2.85;
        widthScale = 1.5;
      }
      flamesGroup.scale.set(widthScale, widthScale, lengthScale * pulse);
      outerFlameMat.color.copy(state.boostTier === 'cww' ? cwwFlameColor : baseFlameColor);
    }
  };

  const dispose = (): void => {
    for (const g of ownedGeometries) g.dispose();
    for (const m of ownedMaterials) m.dispose();
    for (const t of ownedTextures) t.dispose();
  };

  return { root, update, dispose };
}

export function buildJdmCar(
  carId: CarModelId,
  custom: CarCustomization,
  options?: { ghost?: boolean; headlightBeam?: boolean },
): BuiltJdmCar {
  const glbTemplate = getLoadedCarTemplate(carId);
  if (glbTemplate) {
    return buildGlbCar(carId, glbTemplate, custom, options);
  }
  const isGhost = options?.ghost ?? false;
  const spec = getCarSpec(carId);
  const bp = BLUEPRINTS[carId];

  const root = new THREE.Group();
  root.name = `jdm-car-${carId}`;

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

  let bodyMat: THREE.Material;
  let bodySolidMat: THREE.Material;
  let glassMat: THREE.Material;
  let trimMat: THREE.Material;
  let carbonMat: THREE.Material;
  let redStripeMat: THREE.Material;
  let rimMat: THREE.Material;
  let tireMat: THREE.Material;
  let headlightMat: THREE.Material;
  let drlMat: THREE.Material;
  let cyanLedMat: THREE.Material;
  let taillightMat: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
  let chromeMat: THREE.Material;
  let interiorMat: THREE.Material;

  if (isGhost) {
    bodyMat = trackMat(
      new THREE.MeshBasicMaterial({ color: '#22d3ee', transparent: true, opacity: 0.3, depthWrite: false }),
    );
    bodySolidMat = bodyMat;
    glassMat = trackMat(
      new THREE.MeshBasicMaterial({ color: '#cffafe', transparent: true, opacity: 0.2, depthWrite: false }),
    );
    trimMat = bodyMat;
    carbonMat = bodyMat;
    redStripeMat = glassMat;
    rimMat = glassMat;
    tireMat = glassMat;
    headlightMat = trackMat(new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.55 }));
    drlMat = headlightMat;
    cyanLedMat = headlightMat;
    taillightMat = trackMat(new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.6 }));
    chromeMat = glassMat;
    interiorMat = glassMat;
  } else {
    const liveryTex = createLiveryTexture(custom.bodyColor, custom.livery, spec.numberPlate);
    textures.push(liveryTex);
    const roughness = custom.finish === 'matte' ? 0.58 : custom.finish === 'metallic' ? 0.17 : 0.12;
    const metalness = custom.finish === 'metallic' ? 0.72 : custom.finish === 'matte' ? 0.16 : 0.26;
    const clearcoat = custom.finish === 'matte' ? 0.14 : 1.0;

    bodyMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        map: liveryTex,
        color: 0xffffff,
        roughness,
        metalness,
        clearcoat,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.55,
      }),
    );
    bodySolidMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: custom.bodyColor,
        roughness,
        metalness,
        clearcoat,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.55,
      }),
    );
    glassMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#0a101b',
        roughness: 0.05,
        metalness: 0.18,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        transparent: true,
        opacity: 0.82,
        envMapIntensity: 1.9,
      }),
    );
    trimMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#14171e', roughness: 0.42, metalness: 0.35 }),
    );
    carbonMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#191d24',
        roughness: 0.28,
        metalness: 0.42,
        clearcoat: 0.75,
        clearcoatRoughness: 0.14,
      }),
    );
    redStripeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#e11d48',
        emissive: '#b91c1c',
        emissiveIntensity: 0.45,
        roughness: 0.25,
      }),
    );
    rimMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: custom.rimColor,
        roughness: 0.2,
        metalness: 0.88,
        envMapIntensity: 1.5,
      }),
    );
    tireMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#1a1c22', roughness: 0.86, metalness: 0.04 }),
    );
    headlightMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#f8fafc',
        emissive: '#e0f2fe',
        emissiveIntensity: 2.0,
        roughness: 0.08,
      }),
    );
    drlMat = trackMat(
      new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    );
    cyanLedMat = trackMat(
      new THREE.MeshBasicMaterial({ color: '#8ff6ff' }),
    );
    taillightMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#ef4444',
        emissive: '#dc2626',
        emissiveIntensity: 1.75,
        roughness: 0.14,
      }),
    );
    chromeMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.12, metalness: 0.95, envMapIntensity: 1.7 }),
    );
    interiorMat = trackMat(new THREE.MeshLambertMaterial({ color: '#14171f' }));
  }

  const bodyDrop = -Math.max(0, Math.min(0.08, custom.rideHeight * 0.8));
  const chassis = new THREE.Group();
  chassis.name = 'chassis';
  chassis.position.y = bodyDrop;
  root.add(chassis);

  // 1. Sculpted Wide Low Supercar/GT Lower Body + Tinted Cabin + Roof
  const lowerGeo = trackGeo(buildLoftedLowerBody(bp, custom.bodykit === 'widebody'));
  const lowerMesh = new THREE.Mesh(lowerGeo, bodyMat);
  lowerMesh.name = 'lower-body';
  lowerMesh.castShadow = !isGhost;
  lowerMesh.receiveShadow = !isGhost;
  chassis.add(lowerMesh);

  const { glassGeo, roofGeo } = buildLoftedCabin(bp);
  trackGeo(glassGeo);
  trackGeo(roofGeo);
  const cabinMesh = new THREE.Mesh(glassGeo, glassMat);
  cabinMesh.castShadow = !isGhost;
  const roofMat = bp.carbonRoofDefault && custom.livery === 'solid' && !isGhost ? carbonMat : bodyMat;
  const roofMesh = new THREE.Mesh(roofGeo, roofMat);
  roofMesh.castShadow = !isGhost;
  chassis.add(cabinMesh, roofMesh);

  // Recessed interior seats + steering wheel (comfortably below low supercar roof)
  if (!isGhost) {
    const seatGeo = trackGeo(new THREE.CapsuleGeometry(0.13, 0.2, 6, 10));
    for (const sx of [-0.32, 0.32]) {
      const seat = new THREE.Mesh(seatGeo, interiorMat);
      seat.position.set(sx, 0.67, -0.22);
      seat.rotation.x = -0.22;
      seat.scale.set(1.1, 0.8, 0.7);
      chassis.add(seat);
    }
    const dash = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 1.05, 10)), interiorMat);
    dash.rotation.z = Math.PI / 2;
    dash.position.set(0, 0.69, 0.48);
    chassis.add(dash);
  }

  // Sculpted dark recessed wheelhouse inner liners (tucked safely inside wheel hubs)
  const wellGeo = trackGeo(new THREE.CylinderGeometry(0.36, 0.36, 0.22, 16, 1, false, 0, Math.PI));
  wellGeo.rotateZ(Math.PI / 2);
  wellGeo.rotateX(-Math.PI / 2);
  for (const wz of [bp.wheelbaseZFront, bp.wheelbaseZRear]) {
    for (const side of [-1, 1]) {
      const liner = new THREE.Mesh(wellGeo, trimMat);
      liner.position.set(side * (bp.wheelTrackX - 0.18), 0.37 - bodyDrop, wz);
      chassis.add(liner);
    }
  }

  // Carbon aerodynamic teardrop side mirrors
  const mirrorHousingGeo = trackGeo(new THREE.SphereGeometry(0.075, 12, 8));
  mirrorHousingGeo.scale(1.3, 0.62, 1.15);
  const stalkGeo = trackGeo(new THREE.CylinderGeometry(0.014, 0.02, 0.11, 8));
  const midSt = bp.stations[5];
  for (const s of [-1, 1]) {
    const mirror = new THREE.Mesh(mirrorHousingGeo, bp.redPinstripeAero ? carbonMat : bodySolidMat);
    mirror.position.set(s * (midSt.halfWidth + 0.065), midSt.beltY + 0.09, 0.54);
    const stalk = new THREE.Mesh(stalkGeo, trimMat);
    stalk.position.set(s * (midSt.halfWidth - 0.01), midSt.beltY + 0.05, 0.54);
    stalk.rotation.z = s * -0.58;
    chassis.add(mirror, stalk);
  }

  // Helper to sample exact lofted deck/belt height & slope along Z so vents and headlights sit 100% flush
  const interpRings = interpolateStations(bp.stations, 4);
  const sampleSurfaceAtZ = (z: number) => {
    for (let i = 0; i < interpRings.length - 1; i++) {
      const a = interpRings[i];
      const b = interpRings[i + 1];
      if (z >= a.z && z <= b.z) {
        const t = (z - a.z) / Math.max(1e-4, b.z - a.z);
        const dz = b.z - a.z;
        return {
          halfWidth: a.halfWidth + (b.halfWidth - a.halfWidth) * t,
          beltY: a.beltY + (b.beltY - a.beltY) * t,
          deckY: a.deckY + (b.deckY - a.deckY) * t,
          // Positive rotation.x pitches +Z downward along descending hood
          deckPitch: -Math.atan2(b.deckY - a.deckY, dz),
          beltPitch: -Math.atan2(b.beltY - a.beltY, dz),
        };
      }
    }
    const last = interpRings[interpRings.length - 1];
    return { halfWidth: last.halfWidth, beltY: last.beltY, deckY: last.deckY, deckPitch: 0.25, beltPitch: 0.25 };
  };

  // Signature flush architectural aero details per archetype
  const frontSt = bp.stations[bp.stations.length - 1];
  const rearSt = bp.stations[0];
  const frontNoseZ = frontSt.z + 0.045;
  const rearTailZ = rearSt.z - 0.03;

  if (bp.sideScoops) {
    // Sleek sculpted triangular mid-engine carbon intake blades tucked flush into waist (modelcar1.jpg!)
    const scoopShape = new THREE.Shape();
    scoopShape.moveTo(0.42, -0.06);
    scoopShape.lineTo(-0.34, 0.17);
    scoopShape.lineTo(-0.34, -0.15);
    scoopShape.closePath();
    const scoopGeo = trackGeo(
      new THREE.ExtrudeGeometry(scoopShape, { depth: 0.032, bevelEnabled: false }),
    );
    scoopGeo.rotateY(Math.PI / 2);
    const finGeo = trackGeo(new THREE.BoxGeometry(0.038, 0.26, 0.04));
    for (const s of [-1, 1]) {
      const st = sampleSurfaceAtZ(-0.52);
      const scoop = new THREE.Mesh(scoopGeo, trimMat);
      scoop.position.set(s * (st.halfWidth - 0.055), 0.49, -0.52);
      scoop.rotation.y = s * -0.04;
      const fin = new THREE.Mesh(finGeo, bodySolidMat);
      fin.position.set(s * (st.halfWidth - 0.015), 0.5, -0.82);
      fin.rotation.x = 0.24;
      chassis.add(scoop, fin);
    }
    // Flush contoured carbon hood aero duct (hugging exact hood slope!)
    const ductSurf = sampleSurfaceAtZ(1.66);
    const hoodDuct = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.014, 0.34)), carbonMat);
    hoodDuct.position.set(0, ductSurf.deckY - 0.004, 1.66);
    hoodDuct.rotation.x = ductSurf.deckPitch;
    chassis.add(hoodDuct);
  }

  if (bp.fenderLouvers) {
    // Paper-thin flush carbon fender gills & twin NACA hood ducts hugging exact body curvature
    const gillSurf = sampleSurfaceAtZ(1.22);
    const gillGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.01, 0.045));
    for (const s of [-1, 1]) {
      for (let g = 0; g < 3; g++) {
        const gz = 1.12 + g * 0.085;
        const gs = sampleSurfaceAtZ(gz);
        const fv = new THREE.Mesh(gillGeo, carbonMat);
        fv.position.set(s * (gs.halfWidth - 0.16), gs.beltY + 0.012, gz);
        fv.rotation.x = gs.beltPitch;
        fv.rotation.z = s * -0.14;
        chassis.add(fv);
      }
    }
    const nacaSurf = sampleSurfaceAtZ(1.48);
    const nacaGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.01, 0.24));
    for (const s of [-1, 1]) {
      const nd = new THREE.Mesh(nacaGeo, carbonMat);
      nd.position.set(s * 0.31, nacaSurf.deckY + 0.013, 1.48);
      nd.rotation.x = nacaSurf.deckPitch;
      chassis.add(nd);
    }
    void gillSurf;
  }

  if (bp.rearLouvers) {
    // Cyberpunk slatted louvers over rear fastback window (race1.png!)
    const slatGeo = trackGeo(new THREE.BoxGeometry(0.96, 0.022, 0.11));
    for (let k = 0; k < 5; k++) {
      const slat = new THREE.Mesh(slatGeo, carbonMat);
      slat.position.set(0, 1.07 - k * 0.052, -0.92 - k * 0.18);
      slat.rotation.x = -0.22;
      chassis.add(slat);
    }
  }

  // Deep matte-black front honeycomb bumper intake + flanking side air curtains (no bright chrome slab!)
  const grilleDarkMat = isGhost
    ? glassMat
    : trackMat(new THREE.MeshStandardMaterial({ color: '#090b0f', roughness: 0.82, metalness: 0.1 }));
  const grilleW = frontSt.halfWidth * (bp.headlightStyle === 'dual-halo' ? 1.52 : 1.38);
  const grilleH = bp.headlightStyle === 'y-blade' ? 0.13 : 0.2;
  const grille = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(grilleW, grilleH, 0.06)), grilleDarkMat);
  grille.position.set(0, 0.26 + grilleH * 0.2, frontSt.z + 0.012);
  chassis.add(grille);

  // Thin satin aero slat across center intake
  const slatBar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(grilleW * 0.92, 0.018, 0.07)),
    carbonMat,
  );
  slatBar.position.set(0, 0.26 + grilleH * 0.2, frontSt.z + 0.02);
  chassis.add(slatBar);

  // 2. Flush Contoured Signature Front Headlights (`name = 'headlights'`)
  const headlightsGroup = new THREE.Group();
  headlightsGroup.name = 'headlights';
  chassis.add(headlightsGroup);

  const hlZ = frontSt.z - 0.12;
  const hlSurf = sampleSurfaceAtZ(hlZ);
  const hlX = hlSurf.halfWidth * 0.72;
  const hlLensY = hlSurf.beltY - 0.01;

  if (bp.headlightStyle === 'y-blade') {
    // Sleek flush dark recessed pocket + bright ice-blue Y-shaped LED DRLs (modelcar1.jpg!)
    const lensGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.024, 0.36));
    const barGeo = trackGeo(new THREE.CapsuleGeometry(0.013, 0.24, 4, 8));
    const branchGeo = trackGeo(new THREE.CapsuleGeometry(0.011, 0.15, 4, 8));
    for (const s of [-1, 1]) {
      const lens = new THREE.Mesh(lensGeo, grilleDarkMat);
      lens.position.set(s * hlX, hlLensY, hlZ);
      lens.rotation.x = hlSurf.beltPitch;
      lens.rotation.y = s * -0.26;
      lens.rotation.z = s * -0.12;

      const horiz = new THREE.Mesh(barGeo, cyanLedMat);
      horiz.rotation.z = Math.PI / 2;
      horiz.rotation.y = s * -0.22;
      horiz.position.set(s * (hlX - 0.02), hlLensY - 0.035, frontSt.z + 0.025);

      const upperY = new THREE.Mesh(branchGeo, cyanLedMat);
      upperY.rotation.z = s * 0.65;
      upperY.rotation.x = hlSurf.beltPitch;
      upperY.position.set(s * (hlX + 0.04), hlLensY + 0.025, hlZ + 0.02);

      const lowerY = new THREE.Mesh(branchGeo, cyanLedMat);
      lowerY.rotation.z = s * -0.52;
      lowerY.rotation.x = hlSurf.beltPitch;
      lowerY.position.set(s * (hlX + 0.05), hlLensY - 0.045, hlZ + 0.09);

      headlightsGroup.add(lens, horiz, upperY, lowerY);
    }
  } else if (bp.headlightStyle === 'cyber-visor') {
    // Slanted cyberpunk neon-cyan visor slits + twin crimson bumper laser strips (race1.png!)
    const slitGeo = trackGeo(new THREE.CapsuleGeometry(0.016, 0.34, 4, 8));
    const laserGeo = trackGeo(new THREE.CapsuleGeometry(0.011, 0.24, 4, 8));
    const pocketGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.028, 0.14));
    for (const s of [-1, 1]) {
      const pocket = new THREE.Mesh(pocketGeo, grilleDarkMat);
      pocket.position.set(s * hlX, hlLensY - 0.03, frontSt.z - 0.03);
      pocket.rotation.x = hlSurf.beltPitch * 0.7;
      pocket.rotation.y = s * -0.22;

      const slit = new THREE.Mesh(slitGeo, cyanLedMat);
      slit.rotation.z = Math.PI / 2 + s * 0.18;
      slit.rotation.y = s * -0.22;
      slit.position.set(s * hlX, hlLensY - 0.03, frontSt.z + 0.032);

      const laser = new THREE.Mesh(laserGeo, redStripeMat);
      laser.rotation.z = s * 0.42;
      laser.position.set(s * 0.32, 0.31, frontSt.z + 0.045);
      headlightsGroup.add(pocket, slit, laser);
    }
  } else if (bp.headlightStyle === 'dual-halo') {
    // Sleek flush dual-U glowing white LED headlight rings (modelcar4.png!)
    const bezelGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.075, 0.09));
    const haloGeo = trackGeo(new THREE.TorusGeometry(0.036, 0.009, 8, 16, Math.PI * 1.35));
    const browGeo = trackGeo(new THREE.CapsuleGeometry(0.01, 0.3, 4, 8));
    for (const s of [-1, 1]) {
      const bezel = new THREE.Mesh(bezelGeo, grilleDarkMat);
      bezel.position.set(s * hlX, hlLensY - 0.07, frontSt.z - 0.02);
      bezel.rotation.y = s * -0.26;
      const h1 = new THREE.Mesh(haloGeo, drlMat);
      h1.rotation.z = Math.PI;
      h1.rotation.y = s * -0.24;
      h1.position.set(s * (hlX + 0.05), hlLensY - 0.07, frontSt.z + 0.028);
      const h2 = new THREE.Mesh(haloGeo, drlMat);
      h2.rotation.z = Math.PI;
      h2.rotation.y = s * -0.24;
      h2.position.set(s * (hlX - 0.05), hlLensY - 0.07, frontSt.z + 0.04);
      const brow = new THREE.Mesh(browGeo, drlMat);
      brow.rotation.z = Math.PI / 2;
      brow.rotation.y = s * -0.24;
      brow.position.set(s * hlX, hlLensY - 0.03, frontSt.z + 0.03);
      headlightsGroup.add(bezel, h1, h2, brow);
    }
  } else {
    // Flush swept-back track LED headlamps + horizontal bumper DRL blades (modelcar2.jpg!)
    const bezelGeo = trackGeo(new THREE.BoxGeometry(0.34, 0.032, 0.28));
    const drlGeo = trackGeo(new THREE.CapsuleGeometry(0.014, 0.28, 4, 8));
    const fogGeo = trackGeo(new THREE.CapsuleGeometry(0.011, 0.22, 4, 8));
    for (const s of [-1, 1]) {
      const bezel = new THREE.Mesh(bezelGeo, grilleDarkMat);
      bezel.position.set(s * hlX, hlLensY - 0.025, hlZ + 0.02);
      bezel.rotation.x = hlSurf.beltPitch;
      bezel.rotation.y = s * -0.24;
      bezel.rotation.z = s * -0.1;

      const drl = new THREE.Mesh(drlGeo, headlightMat);
      drl.rotation.z = Math.PI / 2 + s * 0.14;
      drl.rotation.y = s * -0.24;
      drl.position.set(s * hlX, hlLensY - 0.04, frontSt.z + 0.028);

      const fog = new THREE.Mesh(fogGeo, drlMat);
      fog.rotation.z = Math.PI / 2;
      fog.position.set(s * (hlX + 0.03), 0.32, frontSt.z + 0.034);
      headlightsGroup.add(bezel, drl, fog);
    }
  }

  if (options?.headlightBeam && !isGhost) {
    const beamTex = createRadialGlowTexture('rgba(235, 246, 255, 0.3)', 'rgba(235, 246, 255, 0)');
    if (beamTex) textures.push(beamTex);
    const beamMat = trackMat(
      new THREE.MeshBasicMaterial({
        ...(beamTex ? { map: beamTex } : {}),
        color: '#e0f2fe',
        transparent: true,
        opacity: beamTex ? 0.6 : 0.14,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const beam = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.8, 10.5)), beamMat);
    beam.rotation.x = -Math.PI / 2;
    beam.position.set(0, 0.06 - bodyDrop, frontNoseZ + 5.0);
    chassis.add(beam);
  }

  // 3. Sculpted High-Impact Rear Taillights (`name = 'taillights'`)
  const rearGarnish = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(rearSt.halfWidth * 1.72, 0.18, 0.06)),
    trimMat,
  );
  rearGarnish.position.set(0, bp.taillightY, rearTailZ - 0.006);
  chassis.add(rearGarnish);

  const taillightsGroup = new THREE.Group();
  taillightsGroup.name = 'taillights';
  chassis.add(taillightsGroup);

  if (bp.taillightStyle === 'quad-round') {
    const ringGeo = trackGeo(new THREE.TorusGeometry(0.072, 0.02, 10, 20));
    const coreGeo = trackGeo(new THREE.CylinderGeometry(0.034, 0.034, 0.025, 12));
    coreGeo.rotateX(Math.PI / 2);
    for (const xOff of [-0.6, -0.4, 0.4, 0.6]) {
      const ring = new THREE.Mesh(ringGeo, taillightMat);
      ring.position.set(xOff, bp.taillightY, rearTailZ - 0.032);
      const core = new THREE.Mesh(coreGeo, taillightMat);
      core.position.set(xOff, bp.taillightY, rearTailZ - 0.024);
      taillightsGroup.add(ring, core);
    }
  } else if (bp.taillightStyle === 'y-blade') {
    // Exotic horizontal Y-shaped rear tail optics matching front Y-DRLs!
    const stemGeo = trackGeo(new THREE.CapsuleGeometry(0.018, 0.34, 4, 8));
    const forkGeo = trackGeo(new THREE.CapsuleGeometry(0.016, 0.16, 4, 8));
    for (const s of [-1, 1]) {
      const stem = new THREE.Mesh(stemGeo, taillightMat);
      stem.rotation.z = Math.PI / 2;
      stem.position.set(s * 0.44, bp.taillightY, rearTailZ - 0.036);
      const f1 = new THREE.Mesh(forkGeo, taillightMat);
      f1.rotation.z = s * 0.85;
      f1.position.set(s * 0.64, bp.taillightY + 0.04, rearTailZ - 0.036);
      const f2 = new THREE.Mesh(forkGeo, taillightMat);
      f2.rotation.z = s * -0.85;
      f2.position.set(s * 0.64, bp.taillightY - 0.04, rearTailZ - 0.036);
      taillightsGroup.add(stem, f1, f2);
    }
  } else if (bp.taillightStyle === 'cyber-bar') {
    const bar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(rearSt.halfWidth * 1.66, 0.055, 0.04)),
      taillightMat,
    );
    bar.position.set(0, bp.taillightY, rearTailZ - 0.034);
    taillightsGroup.add(bar);
  } else {
    // Sleek twin L-blade GT rear tail optics
    const bladeGeo = trackGeo(new THREE.CapsuleGeometry(0.032, 0.44, 6, 10));
    for (const s of [-1, 1]) {
      const b = new THREE.Mesh(bladeGeo, taillightMat);
      b.rotation.z = Math.PI / 2 + s * -0.06;
      b.position.set(s * 0.5, bp.taillightY, rearTailZ - 0.034);
      taillightsGroup.add(b);
    }
  }

  const plate = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.38, 0.14, 0.022)),
    isGhost ? glassMat : trackMat(new THREE.MeshStandardMaterial({ color: '#1e222b', roughness: 0.3 })),
  );
  plate.name = 'rear-plate';
  plate.position.set(0, 0.43, rearTailZ - 0.025);
  chassis.add(plate);

  // 4. Quad Brushed Exhausts + Dynamic Nitro Flames
  const exhaustXs = [-0.52, -0.36, 0.36, 0.52];
  const pipeGeo = trackGeo(new THREE.CylinderGeometry(0.048, 0.052, 0.2, 14, 1, true));
  pipeGeo.rotateX(Math.PI / 2);
  const pipeRimGeo = trackGeo(new THREE.TorusGeometry(0.048, 0.008, 8, 14));
  for (const ex of exhaustXs) {
    const pipe = new THREE.Mesh(pipeGeo, chromeMat);
    pipe.position.set(ex, 0.25, rearTailZ - 0.03);
    const rim = new THREE.Mesh(pipeRimGeo, chromeMat);
    rim.position.set(ex, 0.25, rearTailZ - 0.13);
    chassis.add(pipe, rim);
  }

  const flamesGroup = new THREE.Group();
  flamesGroup.name = 'flames';
  flamesGroup.position.set(0, 0.25, rearTailZ - 0.14);
  flamesGroup.visible = false;
  chassis.add(flamesGroup);

  const flamePalette = FLAME_COLORS[custom.flameColor] ?? FLAME_COLORS.cyan;
  const outerFlameMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: flamePalette.outer,
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const innerFlameMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: flamePalette.inner,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const outerConeGeo = trackGeo(new THREE.ConeGeometry(0.088, 1.0, 14));
  outerConeGeo.rotateX(-Math.PI / 2);
  outerConeGeo.translate(0, 0, -0.5);
  const innerConeGeo = trackGeo(new THREE.ConeGeometry(0.048, 0.68, 10));
  innerConeGeo.rotateX(-Math.PI / 2);
  innerConeGeo.translate(0, 0, -0.34);

  for (const ex of [-0.44, 0.44]) {
    const oc = new THREE.Mesh(outerConeGeo, outerFlameMat);
    oc.position.set(ex, 0, 0);
    const ic = new THREE.Mesh(innerConeGeo, innerFlameMat);
    ic.position.set(ex, 0, 0);
    flamesGroup.add(oc, ic);
  }

  // 5. Sculpted Curved Airfoil Spoilers (`name = 'spoiler'`)
  const spoilerGroup = new THREE.Group();
  spoilerGroup.name = 'spoiler';
  chassis.add(spoilerGroup);

  const trunkW = bp.stations[1].halfWidth * 1.92;
  if (custom.spoiler === 'stock') {
    const lip = new THREE.Mesh(trackGeo(createAirfoilWingGeometry(trunkW * 0.86, 0.14, 0.028)), carbonMat);
    lip.position.set(0, bp.spoilerY + 0.015, bp.spoilerZ);
    spoilerGroup.add(lip);
  } else if (custom.spoiler === 'ducktail') {
    const duck = new THREE.Mesh(trackGeo(createAirfoilWingGeometry(trunkW * 0.94, 0.24, 0.05)), bodySolidMat);
    duck.position.set(0, bp.spoilerY + 0.045, bp.spoilerZ - 0.04);
    duck.rotation.x = 0.4;
    spoilerGroup.add(duck);
  } else if (custom.spoiler === 'gt') {
    const wingW = trunkW * 1.02;
    const strutGeo = trackGeo(new THREE.BoxGeometry(0.03, 0.26, 0.16));
    for (const s of [-1, 1]) {
      const strut = new THREE.Mesh(strutGeo, carbonMat);
      strut.position.set(s * 0.48, bp.spoilerY + 0.13, bp.spoilerZ);
      strut.rotation.x = -0.14;
      spoilerGroup.add(strut);
    }
    const blade = new THREE.Mesh(trackGeo(createAirfoilWingGeometry(wingW, 0.28, 0.045)), carbonMat);
    blade.position.set(0, bp.spoilerY + 0.26, bp.spoilerZ - 0.05);
    blade.rotation.x = 0.1;
    spoilerGroup.add(blade);
    const endGeo = trackGeo(new THREE.BoxGeometry(0.024, 0.16, 0.34));
    for (const s of [-1, 1]) {
      const end = new THREE.Mesh(endGeo, carbonMat);
      end.position.set(s * (wingW * 0.5), bp.spoilerY + 0.27, bp.spoilerZ - 0.05);
      spoilerGroup.add(end);
    }
  } else {
    // Tall exotic swan-neck SV GT wing (modelcar1.jpg!)
    const wingW = trunkW * 1.1;
    const strutGeo = trackGeo(new THREE.BoxGeometry(0.036, 0.42, 0.2));
    for (const s of [-1, 1]) {
      const strut = new THREE.Mesh(strutGeo, carbonMat);
      strut.position.set(s * 0.44, bp.spoilerY + 0.21, bp.spoilerZ - 0.05);
      strut.rotation.x = -0.22;
      spoilerGroup.add(strut);
    }
    const mainBlade = new THREE.Mesh(trackGeo(createAirfoilWingGeometry(wingW, 0.32, 0.048)), carbonMat);
    mainBlade.position.set(0, bp.spoilerY + 0.41, bp.spoilerZ - 0.11);
    mainBlade.rotation.x = 0.12;
    const endGeo = trackGeo(new THREE.BoxGeometry(0.03, 0.25, 0.42));
    for (const s of [-1, 1]) {
      const end = new THREE.Mesh(endGeo, carbonMat);
      end.position.set(s * (wingW * 0.5), bp.spoilerY + 0.42, bp.spoilerZ - 0.12);
      spoilerGroup.add(end);
    }
    spoilerGroup.add(mainBlade);
  }

  // 6. Carbon Aero Splitter, Side Skirts & Diffuser + Optional Crimson Track Pinstripes (`name = 'bodykit'`)
  const bodykitGroup = new THREE.Group();
  bodykitGroup.name = 'bodykit';
  chassis.add(bodykitGroup);

  if (custom.bodykit !== 'stock') {
    const isWide = custom.bodykit === 'widebody';
    const splitter = new THREE.Mesh(
      trackGeo(
        new THREE.CylinderGeometry(
          frontSt.halfWidth + (isWide ? 0.14 : 0.08),
          frontSt.halfWidth + (isWide ? 0.16 : 0.1),
          0.038,
          24,
          1,
          false,
          -Math.PI * 0.5,
          Math.PI,
        ),
      ),
      carbonMat,
    );
    splitter.scale.set(1, 1, 0.44);
    splitter.position.set(0, 0.175, frontSt.z - 0.18);
    bodykitGroup.add(splitter);

    // Signature crimson track-edition lower pinstripe (modelcar2.jpg!)
    if (bp.redPinstripeAero && !isGhost) {
      const frontPin = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(frontSt.halfWidth + (isWide ? 0.15 : 0.09), 0.012, 6, 24, Math.PI)),
        redStripeMat,
      );
      frontPin.rotation.x = Math.PI / 2;
      frontPin.scale.set(1, 0.44, 1);
      frontPin.position.set(0, 0.175, frontSt.z - 0.18);
      bodykitGroup.add(frontPin);
    }

    const skirtGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.065, 2.08));
    for (const s of [-1, 1]) {
      const skirt = new THREE.Mesh(skirtGeo, carbonMat);
      skirt.position.set(s * (bp.stations[4].halfWidth + (isWide ? 0.04 : 0.01)), 0.165, 0.02);
      bodykitGroup.add(skirt);
      if (bp.redPinstripeAero && !isGhost) {
        const sidePin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.018, 0.018, 2.08)), redStripeMat);
        sidePin.position.set(s * (bp.stations[4].halfWidth + (isWide ? 0.082 : 0.052)), 0.145, 0.02);
        bodykitGroup.add(sidePin);
      }
    }

    const diffBase = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(rearSt.halfWidth * 1.84, 0.14, 0.24)),
      carbonMat,
    );
    diffBase.position.set(0, 0.21, rearTailZ + 0.06);
    bodykitGroup.add(diffBase);

    const finGeo = trackGeo(new THREE.BoxGeometry(0.026, 0.13, 0.26));
    for (const fx of [-0.46, -0.18, 0.18, 0.46]) {
      const fin = new THREE.Mesh(finGeo, carbonMat);
      fin.position.set(fx, 0.19, rearTailZ + 0.01);
      bodykitGroup.add(fin);
    }

    if (isWide) {
      const canardGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.024, 0.28));
      for (const s of [-1, 1]) {
        const c1 = new THREE.Mesh(canardGeo, carbonMat);
        c1.position.set(s * (frontSt.halfWidth + 0.09), 0.27, frontSt.z - 0.2);
        c1.rotation.z = s * 0.22;
        c1.rotation.y = s * -0.24;
        bodykitGroup.add(c1);
      }
    }
  }

  // 7. 4 Large Low-Profile 20" Forged Wheels (with colored calipers + optional white tire lettering!)
  const wheelsGroup = new THREE.Group();
  wheelsGroup.name = 'wheels';
  root.add(wheelsGroup);

  const wheelRadius = 0.345;
  const wheelWidth = custom.bodykit === 'widebody' ? 0.31 : 0.275;
  const trackBonus = custom.bodykit === 'widebody' ? 0.05 : 0.01;
  const camberRad = (Math.max(0, Math.min(10, custom.camberDeg)) * Math.PI) / 180;

  const tireGeo = trackGeo(createLowProfileTireGeometry(wheelRadius, wheelWidth));
  const barrelGeo = trackGeo(createDeepRimBarrelGeometry(wheelRadius, wheelWidth));
  const discGeo = trackGeo(new THREE.CylinderGeometry(0.21, 0.21, 0.032, 20));
  discGeo.rotateZ(Math.PI / 2);
  const caliperGeo = trackGeo(new THREE.CapsuleGeometry(0.04, 0.085, 4, 8));
  const caliperMat = isGhost
    ? glassMat
    : trackMat(new THREE.MeshStandardMaterial({ color: bp.caliperColor, roughness: 0.25, metalness: 0.45 }));

  const letterArcGeo = trackGeo(new THREE.RingGeometry(wheelRadius * 0.81, wheelRadius * 0.87, 16, 1, 0, Math.PI * 0.32));
  letterArcGeo.rotateY(Math.PI / 2);
  const letterMat = trackMat(new THREE.MeshBasicMaterial({ color: '#f8fafc', side: THREE.DoubleSide }));

  const steerPivots: THREE.Group[] = [];
  const spinPivots: THREE.Group[] = [];

  const wheelConfigs = [
    { side: 1, z: bp.wheelbaseZFront, front: true },
    { side: -1, z: bp.wheelbaseZFront, front: true },
    { side: 1, z: bp.wheelbaseZRear, front: false },
    { side: -1, z: bp.wheelbaseZRear, front: false },
  ];

  for (const wc of wheelConfigs) {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wc.side * (bp.wheelTrackX + trackBonus), wheelRadius, wc.z);
    wheelsGroup.add(steerPivot);
    if (wc.front) steerPivots.push(steerPivot);

    const camberPivot = new THREE.Group();
    camberPivot.rotation.z = wc.side * camberRad;
    steerPivot.add(camberPivot);

    const caliper = new THREE.Mesh(caliperGeo, caliperMat);
    caliper.position.set(-wc.side * 0.04, 0.04, wc.front ? -0.13 : 0.13);
    camberPivot.add(caliper);

    const spinPivot = new THREE.Group();
    camberPivot.add(spinPivot);
    spinPivots.push(spinPivot);

    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = !isGhost;
    const barrel = new THREE.Mesh(barrelGeo, rimMat);
    const disc = new THREE.Mesh(discGeo, chromeMat);
    const spokes = buildForgedRimSpokes(custom.rimStyle, rimMat, chromeMat, trackGeo);
    spokes.position.x = wc.side * (wheelWidth * 0.36);
    spinPivot.add(tire, barrel, disc, spokes);

    if (bp.tireLettering && !isGhost) {
      for (const ang of [0, Math.PI]) {
        const arc = new THREE.Mesh(letterArcGeo, letterMat);
        arc.position.x = wc.side * (wheelWidth * 0.495);
        arc.rotation.x = ang;
        spinPivot.add(arc);
      }
    }
  }

  // 8. Soft Contact Shadow & Optional Underglow
  if (!isGhost) {
    const shadowTex = createRadialGlowTexture('rgba(8, 10, 16, 0.65)', 'rgba(8, 10, 16, 0)');
    if (shadowTex) textures.push(shadowTex);
    const shadowMat = trackMat(
      new THREE.MeshBasicMaterial({
        ...(shadowTex ? { map: shadowTex } : {}),
        color: '#000000',
        transparent: true,
        opacity: shadowTex ? 0.88 : 0.45,
        depthWrite: false,
      }),
    );
    const shadow = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(bp.wheelTrackX * 2 + 1.0, spec.dimensions.length + 0.85)),
      shadowMat,
    );
    shadow.name = 'blob-shadow';
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.025;
    root.add(shadow);

    if (custom.underglowColor) {
      const glowColor = new THREE.Color(custom.underglowColor);
      const r = Math.round(glowColor.r * 255);
      const g = Math.round(glowColor.g * 255);
      const b = Math.round(glowColor.b * 255);
      const glowTex = createRadialGlowTexture(
        `rgba(${r}, ${g}, ${b}, 0.8)`,
        `rgba(${r}, ${g}, ${b}, 0)`,
      );
      if (glowTex) textures.push(glowTex);
      const glowMat = trackMat(
        new THREE.MeshBasicMaterial({
          ...(glowTex ? { map: glowTex } : {}),
          color: custom.underglowColor,
          transparent: true,
          opacity: glowTex ? 0.82 : 0.4,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      const underglow = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(bp.wheelTrackX * 2 + 1.45, spec.dimensions.length + 1.15)),
        glowMat,
      );
      underglow.name = 'underglow';
      underglow.rotation.x = -Math.PI / 2;
      underglow.position.y = 0.04;
      root.add(underglow);
    }
  }

  const baseFlameColor = new THREE.Color(flamePalette.outer);
  const cwwFlameColor = new THREE.Color('#ff2efb');

  const update = (state: CarVisualUpdate): void => {
    for (const sp of steerPivots) sp.rotation.y = state.steerRad;
    for (const wp of spinPivots) wp.rotation.x = state.wheelSpinRad;

    if (!isGhost && taillightMat instanceof THREE.MeshStandardMaterial) {
      taillightMat.emissiveIntensity = state.braking ? 3.8 : 1.75;
    }

    if (state.boostTier === 'none') {
      flamesGroup.visible = false;
    } else {
      flamesGroup.visible = true;
      const pulse = 0.9 + Math.sin(state.timeSec * 48) * 0.14;
      let lengthScale = 0.95;
      let widthScale = 0.9;
      if (state.boostTier === 'start') {
        lengthScale = 1.25;
        widthScale = 1.05;
      } else if (state.boostTier === 'n2o') {
        lengthScale = 1.75;
        widthScale = 1.2;
      } else if (state.boostTier === 'cw') {
        lengthScale = 2.2;
        widthScale = 1.32;
      } else if (state.boostTier === 'cww') {
        lengthScale = 2.85;
        widthScale = 1.5;
      }
      flamesGroup.scale.set(widthScale, widthScale, lengthScale * pulse);
      outerFlameMat.color.copy(state.boostTier === 'cww' ? cwwFlameColor : baseFlameColor);
    }
  };

  const dispose = (): void => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    for (const t of textures) t.dispose();
  };

  return { root, update, dispose };
}
