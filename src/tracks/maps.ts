import type { MapId, MedalRank } from '../types/game';
import type { TrackControlPoint } from './splineTrack';

export interface MapDefinition {
  id: MapId;
  name: string;
  subtitle: string;
  theme: 'touge' | 'wangan' | 'ebisu' | 'dockyard';
  difficulty: 1 | 2 | 3 | 4;
  laps: number;
  medalTimesMs: {
    S: number;
    A: number;
    B: number;
  };
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  ambientColor: string;
  sunColor: string;
  controlPoints: ReadonlyArray<TrackControlPoint>;
}

/**
 * 4 distinct Japanese race tracks crafted for ZingSpeed-style drift & CWW chaining.
 * All loops are closed, smooth, non-self-intersecting, and flow along +Z at start (s = 0).
 */
export const MAP_DEFINITIONS: ReadonlyArray<MapDefinition> = [
  {
    id: 'touge',
    name: 'Đèo Akina',
    subtitle: 'Đèo núi đêm • Cua tay áo liên hoàn',
    theme: 'touge',
    difficulty: 4,
    laps: 2,
    medalTimesMs: {
      S: 62_000,
      A: 70_000,
      B: 80_000,
    },
    skyTop: '#080c1f',
    skyBottom: '#1c2448',
    fogColor: '#161d3a',
    fogNear: 120,
    fogFar: 520,
    ambientColor: '#5a6da8',
    sunColor: '#ffad5c',
    controlPoints: [
      { x: 0, y: 20, z: 0, width: 16, bank: 0 },
      { x: 0, y: 20, z: 125, width: 16, bank: 0 },
      { x: -38, y: 18, z: 235, width: 16, bank: 0.05 },
      { x: -135, y: 14, z: 270, width: 16, bank: 0.06 },
      { x: -195, y: 10, z: 195, width: 15.5, bank: 0.04 },
      { x: -135, y: 7, z: 115, width: 15.5, bank: -0.05 },
      { x: -165, y: 4, z: 20, width: 16, bank: 0.05 },
      { x: -270, y: 2, z: -20, width: 16, bank: 0.06 },
      { x: -305, y: 0, z: -120, width: 16, bank: 0.05 },
      { x: -215, y: 1, z: -205, width: 16, bank: 0.04 },
      { x: -115, y: 4, z: -155, width: 16, bank: -0.05 },
      { x: -65, y: 8, z: -245, width: 16, bank: 0.05 },
      { x: 45, y: 13, z: -265, width: 16, bank: 0.06 },
      { x: 95, y: 17, z: -175, width: 16, bank: 0.05 },
      { x: 25, y: 19.5, z: -95, width: 16, bank: -0.03 },
    ],
  },
  {
    id: 'wangan',
    name: 'Cao Tốc Wangan',
    subtitle: 'Tokyo đêm • Tốc độ cao & CWW đường dài',
    theme: 'wangan',
    difficulty: 2,
    laps: 2,
    medalTimesMs: {
      S: 68_000,
      A: 76_000,
      B: 86_000,
    },
    skyTop: '#040917',
    skyBottom: '#102042',
    fogColor: '#0c1833',
    fogNear: 160,
    fogFar: 680,
    ambientColor: '#4c75c4',
    sunColor: '#7dd3fc',
    controlPoints: [
      { x: 0, y: 6, z: 0, width: 21, bank: 0 },
      { x: 0, y: 6, z: 220, width: 21, bank: 0 },
      { x: -45, y: 9, z: 380, width: 21, bank: 0.07 },
      { x: -175, y: 14, z: 450, width: 20, bank: 0.09 },
      { x: -315, y: 16, z: 365, width: 20, bank: 0.08 },
      { x: -345, y: 12, z: 200, width: 21, bank: 0.04 },
      { x: -275, y: 7, z: 40, width: 21, bank: -0.05 },
      { x: -310, y: 6, z: -140, width: 21, bank: 0.06 },
      { x: -255, y: 8, z: -310, width: 20, bank: 0.09 },
      { x: -115, y: 10, z: -365, width: 20, bank: 0.08 },
      { x: 15, y: 8, z: -275, width: 21, bank: 0.05 },
      { x: 18, y: 6, z: -135, width: 21, bank: 0 },
    ],
  },
  {
    id: 'ebisu',
    name: 'Sân Đua Ebisu',
    subtitle: 'Hoàng hôn Nhật • S-Curve & Cua Sân Vận Động',
    theme: 'ebisu',
    difficulty: 3,
    laps: 3,
    medalTimesMs: {
      S: 66_000,
      A: 74_000,
      B: 84_000,
    },
    skyTop: '#231338',
    skyBottom: '#f2784b',
    fogColor: '#6b3b55',
    fogNear: 140,
    fogFar: 560,
    ambientColor: '#c98a7a',
    sunColor: '#ffb36b',
    controlPoints: [
      { x: 0, y: 0, z: 0, width: 17.5, bank: 0 },
      { x: 0, y: 0, z: 140, width: 17.5, bank: 0 },
      { x: -50, y: 2, z: 230, width: 18, bank: 0.07 },
      { x: -155, y: 4, z: 220, width: 18, bank: 0.08 },
      { x: -210, y: 3, z: 120, width: 17, bank: 0.04 },
      { x: -150, y: 1, z: 25, width: 17, bank: -0.06 },
      { x: -205, y: 0, z: -70, width: 17, bank: 0.06 },
      { x: -165, y: 0, z: -175, width: 17.5, bank: 0.07 },
      { x: -55, y: 1, z: -195, width: 17.5, bank: 0.06 },
      { x: 25, y: 0, z: -120, width: 17.5, bank: 0.03 },
    ],
  },
  {
    id: 'dockyard',
    name: 'Cảng Yokohama',
    subtitle: 'Bến cảng neon • Chicane Container & Cần Cẩu',
    theme: 'dockyard',
    difficulty: 3,
    laps: 3,
    medalTimesMs: {
      S: 72_000,
      A: 81_000,
      B: 92_000,
    },
    skyTop: '#04121b',
    skyBottom: '#0e3446',
    fogColor: '#0a2533',
    fogNear: 130,
    fogFar: 560,
    ambientColor: '#4da3b8',
    sunColor: '#38bdf8',
    controlPoints: [
      { x: 0, y: 0, z: 0, width: 18, bank: 0 },
      { x: 0, y: 0, z: 165, width: 18, bank: 0 },
      { x: -70, y: 0, z: 220, width: 17.5, bank: 0.03 },
      { x: -165, y: 0, z: 190, width: 17, bank: 0.02 },
      { x: -195, y: 0, z: 95, width: 17, bank: 0.03 },
      { x: -275, y: 2.5, z: 50, width: 17.5, bank: -0.03 },
      { x: -305, y: 3, z: -55, width: 18, bank: 0.05 },
      { x: -225, y: 1, z: -145, width: 18, bank: 0.05 },
      { x: -115, y: 0, z: -130, width: 17.5, bank: -0.03 },
      { x: -50, y: 0, z: -205, width: 17.5, bank: 0.04 },
      { x: 40, y: 0, z: -165, width: 18, bank: 0.05 },
      { x: 35, y: 0, z: -75, width: 18, bank: 0.02 },
    ],
  },
];

export function getMapDefinition(id: MapId): MapDefinition {
  return MAP_DEFINITIONS.find((m) => m.id === id) ?? MAP_DEFINITIONS[0];
}

export function computeMedal(mapId: MapId, totalTimeMs: number): MedalRank {
  const { S, A, B } = getMapDefinition(mapId).medalTimesMs;
  if (totalTimeMs <= S) return 'S';
  if (totalTimeMs <= A) return 'A';
  if (totalTimeMs <= B) return 'B';
  return 'C';
}
