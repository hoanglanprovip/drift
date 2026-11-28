import * as THREE from 'three';
import { FLAME_COLORS, getCarSpec } from './carCatalog';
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

/**
 * A longitudinal cross-section station along Z (-rear to +front) used to loft
 * a smooth, curved, real-life-proportioned sports car body (zero boxy Lego blocks).
 */
interface BodyStation {
  z: number;
  halfWidth: number;      // max outer fender half-width at this Z
  sillY: number;          // bottom rocker edge height
  beltY: number;          // shoulder / fender crease height
  deckY: number;          // hood / trunk / cabin base height at centerline
  cabinHalfW: number;     // roof/greenhouse half-width (0 if outside cabin)
  roofY: number;          // roof centerline height (same as deckY if outside cabin)
  roundness: number;      // shoulder curvature softness (0.4..1.0)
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
  taillightStyle: 'quad-box' | 'smoked-bar' | 'sharp-split' | 'quad-round';
  headlightStyle: 'popup' | 'curved' | 'swept' | 'boxy-twin';
  exhaustStyle: 'single-right' | 'twin-dual' | 'angled-cannon' | 'quad-sport';
}

const BLUEPRINTS: Record<CarModelId, RealisticCarBlueprint> = {
  // 1980s compact FR angular hatchback (sleek sloped nose, sculpted fastback hatch, crisp beltline)
  'hachi-k': {
    stations: [
      { z: -2.06, halfWidth: 0.72, sillY: 0.25, beltY: 0.64, deckY: 0.74, cabinHalfW: 0, roofY: 0.74, roundness: 0.6 },
      { z: -1.94, halfWidth: 0.84, sillY: 0.22, beltY: 0.76, deckY: 0.84, cabinHalfW: 0, roofY: 0.84, roundness: 0.72 },
      { z: -1.55, halfWidth: 0.88, sillY: 0.21, beltY: 0.81, deckY: 0.86, cabinHalfW: 0.63, roofY: 0.99, roundness: 0.78 },
      { z: -1.05, halfWidth: 0.87, sillY: 0.2, beltY: 0.81, deckY: 0.85, cabinHalfW: 0.61, roofY: 1.24, roundness: 0.78 },
      { z: -0.35, halfWidth: 0.85, sillY: 0.2, beltY: 0.8, deckY: 0.84, cabinHalfW: 0.6, roofY: 1.25, roundness: 0.78 },
      { z: 0.28, halfWidth: 0.85, sillY: 0.2, beltY: 0.79, deckY: 0.83, cabinHalfW: 0.59, roofY: 1.21, roundness: 0.78 },
      { z: 0.82, halfWidth: 0.87, sillY: 0.2, beltY: 0.78, deckY: 0.83, cabinHalfW: 0, roofY: 0.83, roundness: 0.8 },
      { z: 1.38, halfWidth: 0.87, sillY: 0.21, beltY: 0.73, deckY: 0.79, cabinHalfW: 0, roofY: 0.79, roundness: 0.82 },
      { z: 1.88, halfWidth: 0.81, sillY: 0.22, beltY: 0.61, deckY: 0.66, cabinHalfW: 0, roofY: 0.66, roundness: 0.82 },
      { z: 2.08, halfWidth: 0.66, sillY: 0.25, beltY: 0.48, deckY: 0.52, cabinHalfW: 0, roofY: 0.52, roundness: 0.75 },
    ],
    cabinStartZ: -1.68,
    cabinEndZ: 0.82,
    wheelbaseZFront: 1.26,
    wheelbaseZRear: -1.24,
    wheelTrackX: 0.81,
    spoilerZ: -1.9,
    spoilerY: 0.84,
    taillightY: 0.63,
    headlightY: 0.59,
    taillightStyle: 'quad-box',
    headlightStyle: 'popup',
    exhaustStyle: 'single-right',
  },
  // 1990s ultra-curvy rotary-era coupe (organic Coke-bottle waist, teardrop bubble canopy, sculpted haunches)
  'kuro-r': {
    stations: [
      { z: -2.14, halfWidth: 0.71, sillY: 0.24, beltY: 0.6, deckY: 0.7, cabinHalfW: 0, roofY: 0.7, roundness: 0.96 },
      { z: -1.96, halfWidth: 0.89, sillY: 0.21, beltY: 0.75, deckY: 0.82, cabinHalfW: 0, roofY: 0.82, roundness: 0.96 },
      { z: -1.42, halfWidth: 0.94, sillY: 0.2, beltY: 0.81, deckY: 0.85, cabinHalfW: 0.59, roofY: 0.97, roundness: 0.96 },
      { z: -0.82, halfWidth: 0.91, sillY: 0.19, beltY: 0.79, deckY: 0.83, cabinHalfW: 0.58, roofY: 1.19, roundness: 0.96 },
      { z: -0.18, halfWidth: 0.87, sillY: 0.19, beltY: 0.77, deckY: 0.81, cabinHalfW: 0.57, roofY: 1.19, roundness: 0.96 },
      { z: 0.34, halfWidth: 0.88, sillY: 0.19, beltY: 0.76, deckY: 0.8, cabinHalfW: 0.56, roofY: 1.12, roundness: 0.96 },
      { z: 0.88, halfWidth: 0.92, sillY: 0.2, beltY: 0.75, deckY: 0.8, cabinHalfW: 0, roofY: 0.8, roundness: 0.96 },
      { z: 1.46, halfWidth: 0.91, sillY: 0.2, beltY: 0.68, deckY: 0.75, cabinHalfW: 0, roofY: 0.75, roundness: 0.96 },
      { z: 1.96, halfWidth: 0.8, sillY: 0.21, beltY: 0.54, deckY: 0.6, cabinHalfW: 0, roofY: 0.6, roundness: 0.96 },
      { z: 2.18, halfWidth: 0.61, sillY: 0.24, beltY: 0.42, deckY: 0.46, cabinHalfW: 0, roofY: 0.46, roundness: 0.95 },
    ],
    cabinStartZ: -1.52,
    cabinEndZ: 0.88,
    wheelbaseZFront: 1.3,
    wheelbaseZRear: -1.26,
    wheelTrackX: 0.85,
    spoilerZ: -1.94,
    spoilerY: 0.82,
    taillightY: 0.62,
    headlightY: 0.55,
    taillightStyle: 'smoked-bar',
    headlightStyle: 'curved',
    exhaustStyle: 'twin-dual',
  },
  // Late-90s sleek competition drift coupe (sharp sculpted fenders, sinuous waist, low aggressive snout)
  'shiro-s': {
    stations: [
      { z: -2.18, halfWidth: 0.74, sillY: 0.24, beltY: 0.64, deckY: 0.75, cabinHalfW: 0, roofY: 0.75, roundness: 0.88 },
      { z: -1.98, halfWidth: 0.9, sillY: 0.2, beltY: 0.78, deckY: 0.85, cabinHalfW: 0, roofY: 0.85, roundness: 0.88 },
      { z: -1.45, halfWidth: 0.94, sillY: 0.19, beltY: 0.82, deckY: 0.86, cabinHalfW: 0.61, roofY: 0.96, roundness: 0.88 },
      { z: -0.82, halfWidth: 0.91, sillY: 0.19, beltY: 0.81, deckY: 0.85, cabinHalfW: 0.6, roofY: 1.21, roundness: 0.88 },
      { z: -0.15, halfWidth: 0.88, sillY: 0.19, beltY: 0.79, deckY: 0.83, cabinHalfW: 0.59, roofY: 1.22, roundness: 0.88 },
      { z: 0.38, halfWidth: 0.89, sillY: 0.19, beltY: 0.78, deckY: 0.82, cabinHalfW: 0.58, roofY: 1.15, roundness: 0.88 },
      { z: 0.92, halfWidth: 0.92, sillY: 0.19, beltY: 0.77, deckY: 0.82, cabinHalfW: 0, roofY: 0.82, roundness: 0.88 },
      { z: 1.5, halfWidth: 0.92, sillY: 0.2, beltY: 0.71, deckY: 0.77, cabinHalfW: 0, roofY: 0.77, roundness: 0.88 },
      { z: 2.0, halfWidth: 0.82, sillY: 0.21, beltY: 0.57, deckY: 0.62, cabinHalfW: 0, roofY: 0.62, roundness: 0.88 },
      { z: 2.22, halfWidth: 0.65, sillY: 0.23, beltY: 0.44, deckY: 0.48, cabinHalfW: 0, roofY: 0.48, roundness: 0.86 },
    ],
    cabinStartZ: -1.45,
    cabinEndZ: 0.92,
    wheelbaseZFront: 1.34,
    wheelbaseZRear: -1.28,
    wheelTrackX: 0.86,
    spoilerZ: -1.98,
    spoilerY: 0.85,
    taillightY: 0.64,
    headlightY: 0.58,
    taillightStyle: 'sharp-split',
    headlightStyle: 'swept',
    exhaustStyle: 'angled-cannon',
  },
  // Iconic muscular 90s/00s GT coupe-sedan (chiseled curved fenders, long sculpted power hood, quad ring tail)
  'raiden-g': {
    stations: [
      { z: -2.24, halfWidth: 0.78, sillY: 0.25, beltY: 0.7, deckY: 0.82, cabinHalfW: 0, roofY: 0.82, roundness: 0.78 },
      { z: -2.04, halfWidth: 0.92, sillY: 0.21, beltY: 0.82, deckY: 0.89, cabinHalfW: 0, roofY: 0.89, roundness: 0.8 },
      { z: -1.48, halfWidth: 0.95, sillY: 0.2, beltY: 0.85, deckY: 0.9, cabinHalfW: 0.64, roofY: 0.98, roundness: 0.8 },
      { z: -0.88, halfWidth: 0.93, sillY: 0.2, beltY: 0.84, deckY: 0.89, cabinHalfW: 0.63, roofY: 1.27, roundness: 0.8 },
      { z: -0.18, halfWidth: 0.91, sillY: 0.2, beltY: 0.83, deckY: 0.88, cabinHalfW: 0.62, roofY: 1.28, roundness: 0.8 },
      { z: 0.42, halfWidth: 0.91, sillY: 0.2, beltY: 0.82, deckY: 0.87, cabinHalfW: 0.61, roofY: 1.21, roundness: 0.8 },
      { z: 0.96, halfWidth: 0.94, sillY: 0.2, beltY: 0.82, deckY: 0.87, cabinHalfW: 0, roofY: 0.87, roundness: 0.82 },
      { z: 1.56, halfWidth: 0.94, sillY: 0.21, beltY: 0.77, deckY: 0.83, cabinHalfW: 0, roofY: 0.83, roundness: 0.82 },
      { z: 2.06, halfWidth: 0.86, sillY: 0.22, beltY: 0.66, deckY: 0.71, cabinHalfW: 0, roofY: 0.71, roundness: 0.8 },
      { z: 2.26, halfWidth: 0.71, sillY: 0.24, beltY: 0.54, deckY: 0.58, cabinHalfW: 0, roofY: 0.58, roundness: 0.76 },
    ],
    cabinStartZ: -1.42,
    cabinEndZ: 0.96,
    wheelbaseZFront: 1.38,
    wheelbaseZRear: -1.32,
    wheelTrackX: 0.88,
    spoilerZ: -2.06,
    spoilerY: 0.89,
    taillightY: 0.66,
    headlightY: 0.64,
    taillightStyle: 'quad-round',
    headlightStyle: 'boxy-twin',
    exhaustStyle: 'quad-sport',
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

function interpolateStations(stations: ReadonlyArray<BodyStation>, subdivisions = 4): BodyStation[] {
  const n = stations.length;
  const result: BodyStation[] = [];
  for (let i = 0; i < n - 1; i++) {
    const s0 = stations[Math.max(0, i - 1)];
    const s1 = stations[i];
    const s2 = stations[i + 1];
    const s3 = stations[Math.min(n - 1, i + 2)];
    const steps = i === n - 2 ? subdivisions : subdivisions;
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      result.push({
        z: catmull1D(s0.z, s1.z, s2.z, s3.z, t),
        halfWidth: Math.max(0.35, catmull1D(s0.halfWidth, s1.halfWidth, s2.halfWidth, s3.halfWidth, t)),
        sillY: catmull1D(s0.sillY, s1.sillY, s2.sillY, s3.sillY, t),
        beltY: catmull1D(s0.beltY, s1.beltY, s2.beltY, s3.beltY, t),
        deckY: catmull1D(s0.deckY, s1.deckY, s2.deckY, s3.deckY, t),
        cabinHalfW: Math.max(0, catmull1D(s0.cabinHalfW, s1.cabinHalfW, s2.cabinHalfW, s3.cabinHalfW, t)),
        roofY: catmull1D(s0.roofY, s1.roofY, s2.roofY, s3.roofY, t),
        roundness: Math.max(0.4, Math.min(1, catmull1D(s0.roundness, s1.roundness, s2.roundness, s3.roundness, t))),
      });
    }
  }
  result.push({ ...stations[n - 1] });
  return result;
}

/**
 * Generates a smooth, continuously curved 3D lofted lower car body with sculpted
 * circular wheel-arch cutouts, subtle fender haunches, crowned hood/trunk, and closed nose/tail caps.
 */
function buildLoftedLowerBody(
  bp: RealisticCarBlueprint,
  widebody: boolean,
): THREE.BufferGeometry {
  const rings = interpolateStations(bp.stations, 4);
  const minZ = rings[0].z;
  const maxZ = rings[rings.length - 1].z;
  const spanZ = Math.max(0.1, maxZ - minZ);
  let maxAbsX = 0.01;

  // Build smooth 13-point closed half-to-full cross-section per ring (right sill -> top -> left sill)
  // Ordered from RIGHT (-X) around TOP (+Y) to LEFT (+X) so outward normals point cleanly out!
  const ptsPerRing = 15;
  const ringVerts: Array<Array<[number, number, number]>> = [];

  for (const st of rings) {
    // Check proximity to front or rear wheel arches to sculpt arched fender cutouts + muscular flare
    const dFront = Math.abs(st.z - bp.wheelbaseZFront);
    const dRear = Math.abs(st.z - bp.wheelbaseZRear);
    const wheelR = 0.43;
    let archLift = 0;
    let fenderFlare = 0;

    if (dFront < wheelR) {
      const f = Math.sqrt(Math.max(0, 1 - (dFront / wheelR) ** 2));
      archLift = Math.max(archLift, f * 0.42);
      fenderFlare = Math.max(fenderFlare, f * (widebody ? 0.11 : 0.038));
    }
    if (dRear < wheelR) {
      const f = Math.sqrt(Math.max(0, 1 - (dRear / wheelR) ** 2));
      archLift = Math.max(archLift, f * 0.43);
      fenderFlare = Math.max(fenderFlare, f * (widebody ? 0.13 : 0.048));
    }

    const w = st.halfWidth + fenderFlare;
    if (w > maxAbsX) maxAbsX = w;
    const sill = st.sillY + archLift * 0.72;
    const midY = sill + (st.beltY - sill) * 0.48;
    const shoulderY = st.beltY;
    const crownY = st.deckY;
    const r = st.roundness;

    // 8 points from center bottom-right up to spine center, then mirrored to left
    const rightSide: Array<[number, number]> = [
      [-w * 0.78, Math.min(st.sillY, sill)],                  // 0: underbody right edge
      [-w * 0.92, sill],                                      // 1: rocker tuck-in / arch edge
      [-w * (0.98 + 0.03 * r), midY],                         // 2: sculpted lower door / fender swell
      [-w * (0.98 - 0.02 * r), shoulderY - 0.05],             // 3: upper fender bulge
      [-w * (0.87 - 0.04 * r), shoulderY + 0.02],             // 4: curved shoulder crease
      [-w * 0.62, crownY - 0.02],                             // 5: outer hood / trunk crown
      [-w * 0.28, crownY + 0.005],                            // 6: inner hood / trunk bulge
      [0, crownY + 0.015],                                    // 7: centerline spine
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
      // Planar top-down UV: left (+maxAbsX) -> u = 0, right (-maxAbsX) -> u = 1 so hood numbers read left-to-right!
      const u = (maxAbsX - px) / (maxAbsX * 2);
      const v = 1 - (maxZ - pz) / spanZ;
      uvs.push(Math.max(0, Math.min(1, u)), Math.max(0, Math.min(1, v)));
    }
  }

  // Loft outer skin quads (outward normals)
  for (let i = 0; i < ringVerts.length - 1; i++) {
    for (let j = 0; j < ptsPerRing - 1; j++) {
      const a = i * ptsPerRing + j;
      const b = a + 1;
      const c = (i + 1) * ptsPerRing + j;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
    // Underbody closure strip between right underbody edge (0) and left underbody edge (ptsPerRing - 1)
    const r0 = i * ptsPerRing;
    const l0 = i * ptsPerRing + (ptsPerRing - 1);
    const r1 = (i + 1) * ptsPerRing;
    const l1 = (i + 1) * ptsPerRing + (ptsPerRing - 1);
    indices.push(r0, l0, r1, l0, l1, r1);
  }

  // Smooth curved rear bumper cap (fan to center at minZ - 0.03)
  const rearRing = ringVerts[0];
  const rearCenterIdx = positions.length / 3;
  const rearMidY = (rearRing[1][1] + rearRing[7][1]) * 0.5;
  positions.push(0, rearMidY, minZ - 0.035);
  uvs.push(0.5, 0);
  for (let j = 0; j < ptsPerRing - 1; j++) {
    indices.push(rearCenterIdx, j, j + 1);
  }
  indices.push(rearCenterIdx, ptsPerRing - 1, 0);

  // Smooth curved front bumper nose cap (fan to center at maxZ + 0.035)
  const frontStart = (ringVerts.length - 1) * ptsPerRing;
  const frontRing = ringVerts[ringVerts.length - 1];
  const frontCenterIdx = positions.length / 3;
  const frontMidY = (frontRing[1][1] + frontRing[7][1]) * 0.5;
  positions.push(0, frontMidY, maxZ + 0.038);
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

/**
 * Generates a sleek, smoothly curved automotive cabin greenhouse (windshield, curved side glass,
 * fastback rear glass) plus a separate crowned painted roof cap on top.
 */
function buildLoftedCabin(bp: RealisticCarBlueprint): {
  glassGeo: THREE.BufferGeometry;
  roofGeo: THREE.BufferGeometry;
} {
  const cabinRings = interpolateStations(bp.stations, 4).filter(
    (s) => s.z >= bp.cabinStartZ - 0.04 && s.z <= bp.cabinEndZ + 0.04,
  );

  // Ensure smooth taper to 0 height at windshield base & rear deck base
  const first = cabinRings[0];
  const last = cabinRings[cabinRings.length - 1];
  const pts = 9; // right base -> right pillar -> roof center -> left pillar -> left base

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
    const baseW = st.halfWidth * 0.84;
    const topW = Math.max(0.28, (st.cabinHalfW > 0.1 ? st.cabinHalfW : baseW * 0.72) * (0.76 + 0.24 * Math.pow(endFade, 0.35)));
    const baseY = st.beltY - 0.01;
    const topY = Math.max(baseY + 0.02, st.roofY);

    const ring: Array<[number, number]> = [
      [-baseW, baseY],
      [-baseW * 0.94, baseY + (topY - baseY) * 0.36],
      [-topW * 1.08, baseY + (topY - baseY) * 0.74],
      [-topW * 0.88, topY - 0.025],
      [0, topY + 0.018],
      [topW * 0.88, topY - 0.025],
      [topW * 1.08, baseY + (topY - baseY) * 0.74],
      [baseW * 0.94, baseY + (topY - baseY) * 0.36],
      [baseW, baseY],
    ];

    for (const [rx, ry] of ring) {
      gPos.push(rx, ry, st.z);
    }

    if (i < cabinRings.length - 1) {
      for (let j = 0; j < pts - 1; j++) {
        const a = i * pts + j;
        const b = a + 1;
        const c = (i + 1) * pts + j;
        const d = c + 1;
        gIdx.push(a, c, b, b, c, d);
      }
    }

    // Crowned painted roof panel spanning the upper flat section of the cabin
    if (st.roofY > st.beltY + 0.28) {
      const rw = topW * 0.84;
      const ry = topY + 0.008;
      const roofRow: Array<[number, number]> = [
        [-rw, ry - 0.026],
        [-rw * 0.5, ry + 0.004],
        [0, ry + 0.02],
        [rw * 0.5, ry + 0.004],
        [rw, ry - 0.026],
      ];
      const v = 1 - (maxZ - st.z) / Math.max(0.1, maxZ - minZ);
      for (const [x, y] of roofRow) {
        rPos.push(x, y, st.z);
        rUvs.push((0.92 - x) / 1.84, Math.max(0, Math.min(1, v)));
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

/**
 * Curved realistic tire profile via LatheGeometry (rounded sidewall & tread shoulder).
 */
function createRealisticTireGeometry(radius: number, width: number): THREE.BufferGeometry {
  const hw = width * 0.5;
  const innerR = radius * 0.68;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(innerR, -hw * 0.92),
    new THREE.Vector2(radius * 0.86, -hw),
    new THREE.Vector2(radius * 0.985, -hw * 0.84),
    new THREE.Vector2(radius, -hw * 0.45),
    new THREE.Vector2(radius, hw * 0.45),
    new THREE.Vector2(radius * 0.985, hw * 0.84),
    new THREE.Vector2(radius * 0.86, hw),
    new THREE.Vector2(innerR, hw * 0.92),
    new THREE.Vector2(innerR, -hw * 0.92),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.rotateZ(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Concave deep-dish alloy rim lip via LatheGeometry.
 */
function createConcaveBarrelGeometry(width: number): THREE.BufferGeometry {
  const hw = width * 0.48;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.228, -hw),
    new THREE.Vector2(0.236, hw * 0.82),
    new THREE.Vector2(0.215, hw),
    new THREE.Vector2(0.185, hw * 0.35),
    new THREE.Vector2(0.185, -hw * 0.8),
  ];
  const geo = new THREE.LatheGeometry(pts, 24);
  geo.rotateZ(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Swept curved GT airfoil wing cross-section (not a flat box plank!).
 */
function createAirfoilWingGeometry(span: number, chord: number, thickness: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(chord * 0.5, 0);
  shape.quadraticCurveTo(chord * 0.1, thickness, -chord * 0.5, thickness * 0.25);
  shape.quadraticCurveTo(0, -thickness * 0.2, chord * 0.5, 0);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: span,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -span * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function buildRimSpokes(
  rimStyle: RimStyle,
  rimMat: THREE.Material,
  chromeMat: THREE.Material,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
): THREE.Group {
  const g = new THREE.Group();
  const hubGeo = trackGeo(new THREE.CylinderGeometry(0.062, 0.068, 0.06, 16));
  hubGeo.rotateZ(Math.PI / 2);
  g.add(new THREE.Mesh(hubGeo, rimMat));

  // Center cap + 5 lug nuts
  const lugGeo = trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.05, 8));
  lugGeo.rotateZ(Math.PI / 2);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const lug = new THREE.Mesh(lugGeo, chromeMat);
    lug.position.set(0.018, Math.cos(a) * 0.036, Math.sin(a) * 0.036);
    g.add(lug);
  }

  if (rimStyle === 'star5') {
    const spokeGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.034, 0.2, 8));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const sp = new THREE.Mesh(spokeGeo, rimMat);
      sp.position.set(0, Math.cos(a) * 0.115, Math.sin(a) * 0.115);
      sp.rotation.x = a;
      g.add(sp);
    }
  } else if (rimStyle === 'dish6') {
    const spokeGeo = trackGeo(new THREE.BoxGeometry(0.028, 0.21, 0.056));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const sp = new THREE.Mesh(spokeGeo, rimMat);
      sp.position.set(-0.01, Math.cos(a) * 0.112, Math.sin(a) * 0.112);
      sp.rotation.x = a;
      g.add(sp);
    }
  } else if (rimStyle === 'mesh') {
    const spokeGeo = trackGeo(new THREE.CylinderGeometry(0.01, 0.012, 0.21, 6));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const sp = new THREE.Mesh(spokeGeo, rimMat);
      sp.position.set(0, Math.cos(a) * 0.11, Math.sin(a) * 0.11);
      sp.rotation.x = a + (i % 2 === 0 ? 0.26 : -0.26);
      g.add(sp);
    }
  } else {
    // Aero turbofan dish
    const discGeo = trackGeo(new THREE.CylinderGeometry(0.215, 0.215, 0.026, 24));
    discGeo.rotateZ(Math.PI / 2);
    g.add(new THREE.Mesh(discGeo, rimMat));
    const finGeo = trackGeo(new THREE.BoxGeometry(0.03, 0.18, 0.018));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const fin = new THREE.Mesh(finGeo, chromeMat);
      fin.position.set(0.01, Math.cos(a) * 0.11, Math.sin(a) * 0.11);
      fin.rotation.x = a + 0.38;
      g.add(fin);
    }
  }
  return g;
}

export function buildJdmCar(
  carId: CarModelId,
  custom: CarCustomization,
  options?: { ghost?: boolean; headlightBeam?: boolean },
): BuiltJdmCar {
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

  // Materials (Physical Clearcoat Car Paint + Reflective Automotive Glass)
  let bodyMat: THREE.Material;
  let bodySolidMat: THREE.Material;
  let glassMat: THREE.Material;
  let trimMat: THREE.Material;
  let carbonMat: THREE.Material;
  let rimMat: THREE.Material;
  let tireMat: THREE.Material;
  let headlightMat: THREE.Material;
  let drlMat: THREE.Material;
  let taillightMat: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
  let chromeMat: THREE.Material;
  let interiorMat: THREE.Material;

  if (isGhost) {
    bodyMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#22d3ee',
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
      }),
    );
    bodySolidMat = bodyMat;
    glassMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#cffafe',
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
      }),
    );
    trimMat = bodyMat;
    carbonMat = bodyMat;
    rimMat = glassMat;
    tireMat = glassMat;
    headlightMat = trackMat(
      new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.55 }),
    );
    drlMat = headlightMat;
    taillightMat = trackMat(
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.6 }),
    );
    chromeMat = glassMat;
    interiorMat = glassMat;
  } else {
    const liveryTex = createLiveryTexture(custom.bodyColor, custom.livery, spec.numberPlate);
    textures.push(liveryTex);
    const roughness = custom.finish === 'matte' ? 0.62 : custom.finish === 'metallic' ? 0.2 : 0.14;
    const metalness = custom.finish === 'metallic' ? 0.68 : custom.finish === 'matte' ? 0.14 : 0.24;
    const clearcoat = custom.finish === 'matte' ? 0.12 : 1.0;

    bodyMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        map: liveryTex,
        color: 0xffffff,
        roughness,
        metalness,
        clearcoat,
        clearcoatRoughness: 0.06,
        envMapIntensity: 1.35,
      }),
    );
    bodySolidMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: custom.bodyColor,
        roughness,
        metalness,
        clearcoat,
        clearcoatRoughness: 0.06,
        envMapIntensity: 1.35,
      }),
    );
    glassMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#0e1726',
        roughness: 0.06,
        metalness: 0.15,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        transparent: true,
        opacity: 0.78,
        envMapIntensity: 1.7,
      }),
    );
    trimMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#1b1f27',
        roughness: 0.45,
        metalness: 0.28,
      }),
    );
    carbonMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#181b20',
        roughness: 0.32,
        metalness: 0.35,
        clearcoat: 0.65,
        clearcoatRoughness: 0.18,
      }),
    );
    rimMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: custom.rimColor,
        roughness: 0.22,
        metalness: 0.85,
        envMapIntensity: 1.4,
      }),
    );
    tireMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#1e2026',
        roughness: 0.86,
        metalness: 0.04,
      }),
    );
    headlightMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#f8fafc',
        emissive: '#e0f2fe',
        emissiveIntensity: 1.6,
        roughness: 0.08,
        metalness: 0.4,
      }),
    );
    drlMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: '#ffffff',
        emissiveIntensity: 2.0,
        roughness: 0.1,
      }),
    );
    taillightMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#e11d48',
        emissive: '#dc2626',
        emissiveIntensity: 1.45,
        roughness: 0.16,
      }),
    );
    chromeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#e2e8f0',
        roughness: 0.14,
        metalness: 0.94,
        envMapIntensity: 1.6,
      }),
    );
    interiorMat = trackMat(
      new THREE.MeshLambertMaterial({ color: '#171921' }),
    );
  }

  const bodyDrop = -Math.max(0, Math.min(0.11, custom.rideHeight));
  const chassis = new THREE.Group();
  chassis.name = 'chassis';
  chassis.position.y = bodyDrop;
  root.add(chassis);

  // 1. Sculpted Lofted Curved Lower Body + Greenhouse Canopy + Painted Roof Cap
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
  const roofMesh = new THREE.Mesh(roofGeo, bodyMat);
  roofMesh.castShadow = !isGhost;
  chassis.add(cabinMesh, roofMesh);

  // Sculpted interior silhouette (sits cleanly below all 4 rooflines, zero roof poke!)
  if (!isGhost) {
    const seatGeo = trackGeo(new THREE.CapsuleGeometry(0.14, 0.24, 6, 10));
    for (const sx of [-0.32, 0.32]) {
      const seat = new THREE.Mesh(seatGeo, interiorMat);
      seat.position.set(sx, 0.72, -0.22);
      seat.rotation.x = -0.2;
      seat.scale.set(1.1, 0.85, 0.72);
      chassis.add(seat);
    }
    const dash = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.12, 0.16, 1.06, 10)),
      interiorMat,
    );
    dash.rotation.z = Math.PI / 2;
    dash.position.set(0, 0.74, 0.42);
    const wheelRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.12, 0.017, 8, 16)),
      interiorMat,
    );
    wheelRing.position.set(-0.32, 0.82, 0.22); // JDM Right-Hand Drive!
    wheelRing.rotation.x = -0.3;
    chassis.add(dash, wheelRing);
  }

  // Dark wheelhouse inner backing tucked cleanly inside the fenders (never clips through tire or fender!)
  const wellGeo = trackGeo(new THREE.CylinderGeometry(0.34, 0.34, 0.2, 16, 1, false, 0, Math.PI));
  wellGeo.rotateZ(Math.PI / 2);
  wellGeo.rotateX(-Math.PI / 2);
  for (const wz of [bp.wheelbaseZFront, bp.wheelbaseZRear]) {
    for (const side of [-1, 1]) {
      const liner = new THREE.Mesh(wellGeo, trimMat);
      liner.position.set(side * (bp.wheelTrackX - 0.16), 0.34 - bodyDrop, wz);
      chassis.add(liner);
    }
  }

  // Aerodynamic teardrop side mirrors in solid body paint (no racing stripes on mirrors)
  const mirrorHousingGeo = trackGeo(new THREE.SphereGeometry(0.08, 12, 8));
  mirrorHousingGeo.scale(1.22, 0.7, 1.12);
  const stalkGeo = trackGeo(new THREE.CylinderGeometry(0.016, 0.022, 0.11, 8));
  const midSt = bp.stations[5];
  for (const s of [-1, 1]) {
    const mirror = new THREE.Mesh(mirrorHousingGeo, bodySolidMat);
    mirror.position.set(s * (midSt.halfWidth + 0.055), midSt.beltY + 0.11, 0.56);
    const stalk = new THREE.Mesh(stalkGeo, trimMat);
    stalk.position.set(s * (midSt.halfWidth - 0.01), midSt.beltY + 0.06, 0.56);
    stalk.rotation.z = s * -0.55;
    chassis.add(mirror, stalk);
  }

  // Front grille opening & curved silver intercooler
  const frontSt = bp.stations[bp.stations.length - 1];
  const rearSt = bp.stations[0];
  const frontNoseZ = frontSt.z + 0.038;
  const rearTailZ = rearSt.z - 0.035;

  const intake = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.11, 0.11, frontSt.halfWidth * 1.18, 12)),
    trimMat,
  );
  intake.rotation.z = Math.PI / 2;
  intake.position.set(0, 0.34, frontSt.z - 0.02);
  chassis.add(intake);

  const intercooler = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(frontSt.halfWidth * 0.96, 0.13, 0.05)),
    chromeMat,
  );
  intercooler.position.set(0, 0.34, frontSt.z + 0.015);
  chassis.add(intercooler);

  // 2. Realistic Recessed Projector Headlights & LED DRLs
  const headlightsGroup = new THREE.Group();
  headlightsGroup.name = 'headlights';
  chassis.add(headlightsGroup);

  const hlX = frontSt.halfWidth * 0.72;
  const projectorGeo = trackGeo(new THREE.SphereGeometry(0.052, 12, 10));
  const housingGeo = trackGeo(new THREE.SphereGeometry(0.115, 14, 10));
  housingGeo.scale(1.38, 0.5, 0.8);

  for (const s of [-1, 1]) {
    const pod = new THREE.Mesh(housingGeo, trimMat);
    pod.position.set(s * hlX, bp.headlightY, frontSt.z - 0.085);
    pod.rotation.y = s * -0.28;
    const projOuter = new THREE.Mesh(projectorGeo, headlightMat);
    projOuter.position.set(s * (hlX + 0.03), bp.headlightY, frontSt.z - 0.01);
    const projInner = new THREE.Mesh(projectorGeo, headlightMat);
    projInner.scale.setScalar(0.8);
    projInner.position.set(s * (hlX - 0.075), bp.headlightY - 0.005, frontSt.z + 0.015);
    const drl = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.013, 0.2, 4, 8)),
      drlMat,
    );
    drl.rotation.z = Math.PI / 2 + s * 0.1;
    drl.rotation.y = s * -0.26;
    drl.position.set(s * hlX, bp.headlightY - 0.038, frontSt.z + 0.025);
    headlightsGroup.add(pod, projOuter, projInner, drl);
  }

  // Optional soft headlight ground illumination (subtler in bright daylight)
  if (options?.headlightBeam && !isGhost) {
    const beamTex = createRadialGlowTexture('rgba(235, 246, 255, 0.28)', 'rgba(235, 246, 255, 0)');
    if (beamTex) textures.push(beamTex);
    const beamMat = trackMat(
      new THREE.MeshBasicMaterial({
        ...(beamTex ? { map: beamTex } : {}),
        color: '#e0f2fe',
        transparent: true,
        opacity: beamTex ? 0.55 : 0.12,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const beam = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.4, 9.2)), beamMat);
    beam.rotation.x = -Math.PI / 2;
    beam.position.set(0, 0.06 - bodyDrop, frontNoseZ + 4.5);
    chassis.add(beam);
  }

  // 3. Sculpted 3D Optical Taillights (strictly proud of curved tail bumper!)
  const rearGarnish = new THREE.Mesh(
    trackGeo(new THREE.CapsuleGeometry(0.082, rearSt.halfWidth * 1.48, 6, 12)),
    trimMat,
  );
  rearGarnish.rotation.z = Math.PI / 2;
  rearGarnish.scale.set(1, 1, 0.45);
  rearGarnish.position.set(0, bp.taillightY, rearTailZ - 0.005);
  chassis.add(rearGarnish);

  const taillightsGroup = new THREE.Group();
  taillightsGroup.name = 'taillights';
  chassis.add(taillightsGroup);

  if (bp.taillightStyle === 'quad-round') {
    // Iconic 4 glowing 3D optical LED ring tubes
    const ringGeo = trackGeo(new THREE.TorusGeometry(0.068, 0.019, 10, 20));
    const coreGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.025, 12));
    coreGeo.rotateX(Math.PI / 2);
    for (const xOff of [-0.56, -0.37, 0.37, 0.56]) {
      const ring = new THREE.Mesh(ringGeo, taillightMat);
      ring.position.set(xOff, bp.taillightY, rearTailZ - 0.028);
      const core = new THREE.Mesh(coreGeo, taillightMat);
      core.position.set(xOff, bp.taillightY, rearTailZ - 0.022);
      taillightsGroup.add(ring, core);
    }
  } else if (bp.taillightStyle === 'smoked-bar') {
    // Full-width sculpted curved optical LED light-blade
    const blade = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.036, rearSt.halfWidth * 1.45, 6, 12)),
      taillightMat,
    );
    blade.rotation.z = Math.PI / 2;
    blade.position.set(0, bp.taillightY, rearTailZ - 0.028);
    taillightsGroup.add(blade);
  } else if (bp.taillightStyle === 'sharp-split') {
    const clusterGeo = trackGeo(new THREE.CapsuleGeometry(0.046, 0.36, 6, 10));
    for (const s of [-1, 1]) {
      const lamp = new THREE.Mesh(clusterGeo, taillightMat);
      lamp.rotation.z = Math.PI / 2 + s * -0.09;
      lamp.rotation.y = s * 0.16;
      lamp.position.set(s * 0.46, bp.taillightY, rearTailZ - 0.025);
      taillightsGroup.add(lamp);
    }
  } else {
    const segGeo = trackGeo(new THREE.CapsuleGeometry(0.045, 0.16, 4, 8));
    for (const xOff of [-0.54, -0.32, 0.32, 0.54]) {
      const lamp = new THREE.Mesh(segGeo, taillightMat);
      lamp.rotation.z = Math.PI / 2;
      lamp.position.set(xOff, bp.taillightY, rearTailZ - 0.028);
      taillightsGroup.add(lamp);
    }
  }

  // Rear Japanese license plate cleanly mounted on rear bumper recess
  const plate = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.35, 0.16, 0.022)),
    isGhost ? glassMat : trackMat(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 })),
  );
  plate.name = 'rear-plate';
  plate.position.set(0, 0.43, rearTailZ - 0.022);
  chassis.add(plate);

  // 4. Brushed Titanium Tubular Exhausts + Dynamic Nitro Flames
  const exhaustXs = [-0.46, 0.46];
  const pipeGeo = trackGeo(new THREE.CylinderGeometry(0.058, 0.064, 0.22, 16, 1, true));
  pipeGeo.rotateX(Math.PI / 2);
  const pipeRimGeo = trackGeo(new THREE.TorusGeometry(0.058, 0.009, 8, 16));
  for (const ex of exhaustXs) {
    const pipe = new THREE.Mesh(pipeGeo, chromeMat);
    pipe.position.set(ex, 0.27, rearTailZ - 0.04);
    const rim = new THREE.Mesh(pipeRimGeo, chromeMat);
    rim.position.set(ex, 0.27, rearTailZ - 0.145);
    if (bp.exhaustStyle === 'angled-cannon') {
      pipe.rotation.y = ex > 0 ? 0.15 : -0.15;
    }
    chassis.add(pipe, rim);
  }

  const flamesGroup = new THREE.Group();
  flamesGroup.name = 'flames';
  flamesGroup.position.set(0, 0.27, rearTailZ - 0.15);
  flamesGroup.visible = false;
  chassis.add(flamesGroup);

  const flamePalette = FLAME_COLORS[custom.flameColor] ?? FLAME_COLORS.cyan;
  const outerFlameMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: flamePalette.outer,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const innerFlameMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: flamePalette.inner,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const outerConeGeo = trackGeo(new THREE.ConeGeometry(0.095, 1.0, 14));
  outerConeGeo.rotateX(-Math.PI / 2);
  outerConeGeo.translate(0, 0, -0.5);
  const innerConeGeo = trackGeo(new THREE.ConeGeometry(0.05, 0.68, 10));
  innerConeGeo.rotateX(-Math.PI / 2);
  innerConeGeo.translate(0, 0, -0.34);

  for (const ex of exhaustXs) {
    const oc = new THREE.Mesh(outerConeGeo, outerFlameMat);
    oc.position.set(ex, 0, 0);
    const ic = new THREE.Mesh(innerConeGeo, innerFlameMat);
    ic.position.set(ex, 0, 0);
    flamesGroup.add(oc, ic);
  }

  // 5. Aerodynamic Sculpted Curved Spoilers (`name = 'spoiler'`)
  const spoilerGroup = new THREE.Group();
  spoilerGroup.name = 'spoiler';
  chassis.add(spoilerGroup);

  const trunkW = bp.stations[1].halfWidth * 1.85;
  if (custom.spoiler === 'stock') {
    const lip = new THREE.Mesh(
      trackGeo(createAirfoilWingGeometry(trunkW * 0.86, 0.14, 0.03)),
      bodyMat,
    );
    lip.position.set(0, bp.spoilerY + 0.015, bp.spoilerZ);
    spoilerGroup.add(lip);
  } else if (custom.spoiler === 'ducktail') {
    const duck = new THREE.Mesh(
      trackGeo(createAirfoilWingGeometry(trunkW * 0.95, 0.24, 0.055)),
      bodyMat,
    );
    duck.position.set(0, bp.spoilerY + 0.05, bp.spoilerZ - 0.04);
    duck.rotation.x = 0.42;
    spoilerGroup.add(duck);
  } else if (custom.spoiler === 'gt') {
    const wingW = trunkW * 1.06;
    const strutGeo = trackGeo(new THREE.BoxGeometry(0.032, 0.27, 0.16));
    for (const s of [-1, 1]) {
      const strut = new THREE.Mesh(strutGeo, carbonMat);
      strut.position.set(s * 0.44, bp.spoilerY + 0.13, bp.spoilerZ);
      strut.rotation.x = -0.14;
      spoilerGroup.add(strut);
    }
    const blade = new THREE.Mesh(
      trackGeo(createAirfoilWingGeometry(wingW, 0.28, 0.045)),
      carbonMat,
    );
    blade.position.set(0, bp.spoilerY + 0.26, bp.spoilerZ - 0.05);
    blade.rotation.x = 0.1;
    spoilerGroup.add(blade);

    const endGeo = trackGeo(new THREE.BoxGeometry(0.025, 0.16, 0.34));
    for (const s of [-1, 1]) {
      const end = new THREE.Mesh(endGeo, bodyMat);
      end.position.set(s * (wingW * 0.5), bp.spoilerY + 0.27, bp.spoilerZ - 0.05);
      spoilerGroup.add(end);
    }
  } else {
    // Big Time-Attack Swan-Neck GT Wing
    const wingW = trunkW * 1.18;
    const strutGeo = trackGeo(new THREE.BoxGeometry(0.036, 0.45, 0.18));
    for (const s of [-1, 1]) {
      const strut = new THREE.Mesh(strutGeo, carbonMat);
      strut.position.set(s * 0.5, bp.spoilerY + 0.22, bp.spoilerZ - 0.06);
      strut.rotation.x = -0.18;
      spoilerGroup.add(strut);
    }
    const mainBlade = new THREE.Mesh(
      trackGeo(createAirfoilWingGeometry(wingW, 0.32, 0.05)),
      carbonMat,
    );
    mainBlade.position.set(0, bp.spoilerY + 0.44, bp.spoilerZ - 0.12);
    mainBlade.rotation.x = 0.14;
    const upperFlap = new THREE.Mesh(
      trackGeo(createAirfoilWingGeometry(wingW * 0.97, 0.13, 0.028)),
      bodyMat,
    );
    upperFlap.position.set(0, bp.spoilerY + 0.5, bp.spoilerZ - 0.22);
    upperFlap.rotation.x = 0.28;
    spoilerGroup.add(mainBlade, upperFlap);

    const endGeo = trackGeo(new THREE.BoxGeometry(0.028, 0.25, 0.42));
    for (const s of [-1, 1]) {
      const end = new THREE.Mesh(endGeo, carbonMat);
      end.position.set(s * (wingW * 0.5), bp.spoilerY + 0.45, bp.spoilerZ - 0.13);
      spoilerGroup.add(end);
    }
  }

  // 6. Sculpted Curved Aero Bodykit (`name = 'bodykit'`)
  const bodykitGroup = new THREE.Group();
  bodykitGroup.name = 'bodykit';
  chassis.add(bodykitGroup);

  if (custom.bodykit !== 'stock') {
    const isWide = custom.bodykit === 'widebody';
    // Curved front carbon chin splitter mounted flush beneath the curved bumper nose
    const splitter = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(frontSt.halfWidth + (isWide ? 0.18 : 0.11), frontSt.halfWidth + (isWide ? 0.2 : 0.12), 0.055, 20, 1, false, -Math.PI * 0.5, Math.PI)),
      carbonMat,
    );
    splitter.scale.set(1, 1, 0.52);
    splitter.position.set(0, 0.225, frontSt.z - 0.16);
    bodykitGroup.add(splitter);

    // Sleek aero side skirts
    const skirtGeo = trackGeo(new THREE.CapsuleGeometry(0.042, 2.05, 4, 8));
    skirtGeo.rotateX(Math.PI / 2);
    for (const s of [-1, 1]) {
      const skirt = new THREE.Mesh(skirtGeo, carbonMat);
      skirt.position.set(s * (bp.stations[4].halfWidth + (isWide ? 0.08 : 0.02)), 0.21, 0.02);
      bodykitGroup.add(skirt);
    }

    // Rear curved racing diffuser
    const diffBase = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(rearSt.halfWidth * 1.8, 0.12, 0.22)),
      carbonMat,
    );
    diffBase.position.set(0, 0.23, rearTailZ + 0.06);
    bodykitGroup.add(diffBase);

    const finGeo = trackGeo(new THREE.BoxGeometry(0.024, 0.11, 0.24));
    for (const fx of [-0.36, -0.12, 0.12, 0.36]) {
      const fin = new THREE.Mesh(finGeo, carbonMat);
      fin.position.set(fx, 0.21, rearTailZ + 0.02);
      bodykitGroup.add(fin);
    }

    // Curved solid-painted widebody fender arch flares with generous clearance for lowered camber stance
    if (isWide) {
      const archGeo = trackGeo(new THREE.TorusGeometry(0.435, 0.052, 8, 22, Math.PI));
      archGeo.rotateY(Math.PI / 2);
      for (const wz of [bp.wheelbaseZFront, bp.wheelbaseZRear]) {
        for (const s of [-1, 1]) {
          const arch = new THREE.Mesh(archGeo, bodySolidMat);
          arch.position.set(s * (bp.wheelTrackX + 0.16), 0.39 - bodyDrop, wz);
          bodykitGroup.add(arch);
        }
      }
    }
  }

  // 7. 4 Realistic Curved Wheels (LatheGeometry tires + deep-dish barrels + rotors + calipers)
  const wheelsGroup = new THREE.Group();
  wheelsGroup.name = 'wheels';
  root.add(wheelsGroup);

  const wheelRadius = 0.335;
  const wheelWidth = custom.bodykit === 'widebody' ? 0.3 : 0.255;
  const trackBonus = custom.bodykit === 'widebody' ? 0.08 : 0.01;
  const camberRad = (Math.max(0, Math.min(10, custom.camberDeg)) * Math.PI) / 180;

  const tireGeo = trackGeo(createRealisticTireGeometry(wheelRadius, wheelWidth));
  const barrelGeo = trackGeo(createConcaveBarrelGeometry(wheelWidth));
  const discGeo = trackGeo(new THREE.CylinderGeometry(0.175, 0.175, 0.032, 20));
  discGeo.rotateZ(Math.PI / 2);
  const caliperGeo = trackGeo(new THREE.CapsuleGeometry(0.035, 0.07, 4, 8));
  const caliperMat = isGhost
    ? glassMat
    : trackMat(new THREE.MeshStandardMaterial({ color: '#d9232e', roughness: 0.28, metalness: 0.45 }));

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
    caliper.position.set(-wc.side * 0.04, 0.03, wc.front ? -0.11 : 0.11);
    camberPivot.add(caliper);

    const spinPivot = new THREE.Group();
    camberPivot.add(spinPivot);
    spinPivots.push(spinPivot);

    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = !isGhost;
    const barrel = new THREE.Mesh(barrelGeo, rimMat);
    const disc = new THREE.Mesh(discGeo, chromeMat);
    const spokes = buildRimSpokes(custom.rimStyle, rimMat, chromeMat, trackGeo);
    spokes.position.x = wc.side * (wheelWidth * 0.36);
    spinPivot.add(tire, barrel, disc, spokes);
  }

  // 8. Soft Contact Shadow & Optional Underglow (omitted on Ghost Car)
  if (!isGhost) {
    const shadowTex = createRadialGlowTexture('rgba(10, 14, 22, 0.58)', 'rgba(10, 14, 22, 0)');
    if (shadowTex) textures.push(shadowTex);
    const shadowMat = trackMat(
      new THREE.MeshBasicMaterial({
        ...(shadowTex ? { map: shadowTex } : {}),
        color: '#000000',
        transparent: true,
        opacity: shadowTex ? 0.85 : 0.4,
        depthWrite: false,
      }),
    );
    const shadow = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(bp.wheelTrackX * 2 + 0.95, spec.dimensions.length + 0.75)),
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
        `rgba(${r}, ${g}, ${b}, 0.72)`,
        `rgba(${r}, ${g}, ${b}, 0)`,
      );
      if (glowTex) textures.push(glowTex);
      const glowMat = trackMat(
        new THREE.MeshBasicMaterial({
          ...(glowTex ? { map: glowTex } : {}),
          color: custom.underglowColor,
          transparent: true,
          opacity: glowTex ? 0.75 : 0.38,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      const underglow = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(bp.wheelTrackX * 2 + 1.35, spec.dimensions.length + 1.05)),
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
    for (const sp of steerPivots) {
      sp.rotation.y = state.steerRad;
    }
    for (const wp of spinPivots) {
      wp.rotation.x = state.wheelSpinRad;
    }

    if (!isGhost && taillightMat instanceof THREE.MeshStandardMaterial) {
      taillightMat.emissiveIntensity = state.braking ? 3.4 : 1.45;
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
