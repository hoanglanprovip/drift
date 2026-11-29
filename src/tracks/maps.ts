import type { MapId, MedalRank } from '../types/game';
import type { TrackControlPoint } from './splineTrack';

export type MapTheme =
  | 'cyberpunk'
  | 'speedway'
  | 'ocean-stunt'
  | 'pier'
  | 'sakura'
  | 'wangan-cyber';

export interface MapDefinition {
  id: MapId;
  name: string;
  jpLabel: string;
  subtitle: string;
  theme: MapTheme;
  difficulty: 1 | 2 | 3 | 4;
  cornerCount: number;
  laps: number;
  medalTimesMs: {
    S: number;
    A: number;
    B: number;
  };
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  sunPos: [number, number, number];
  fogColor: string;
  fogNear: number;
  fogFar: number;
  hemiSkyColor: string;
  hemiGroundColor: string;
  sunColor: string;
  sunIntensity: number;
  nightLights: boolean;
  controlPoints: ReadonlyArray<TrackControlPoint>;
}

/**
 * 6 rich multi-corner tracks inspired by Cyberpunk 2077 (Night City) & GTA 5
 * (Los Santos Speedway, Pacific Ocean Stunt, Del Perro Pier) plus 2 JDM drift classics.
 * All loops are smooth, closed, launch along +Z at s=0, and keep >= 10m vertical
 * clearance on any overpass bridge crossing.
 */
export const MAP_DEFINITIONS: ReadonlyArray<MapDefinition> = [
  {
    id: 'night-city',
    name: 'Night City Express',
    jpLabel: 'NIGHT CITY · 2077',
    subtitle: 'Cyberpunk đêm mưa • 11 cua cao tốc ướt, mũi tên vàng hologram & tháp neon',
    theme: 'cyberpunk',
    difficulty: 3,
    cornerCount: 11,
    laps: 2,
    medalTimesMs: { S: 56_000, A: 64_000, B: 76_000 },
    skyTop: '#070b17',
    skyMid: '#131d36',
    skyBottom: '#232b45',
    sunPos: [-180, 150, 140],
    fogColor: '#12192b',
    fogNear: 170,
    fogFar: 740,
    hemiSkyColor: '#7cb5ff',
    hemiGroundColor: '#3a2c26',
    sunColor: '#9bc4ff',
    sunIntensity: 1.55,
    nightLights: true,
    controlPoints: [
      { x: 0, y: 8, z: 0, width: 19.5, bank: 0 },
      { x: 0, y: 9, z: 185, width: 19.5, bank: 0 },
      { x: -55, y: 12, z: 325, width: 19.5, bank: 0.06 },
      { x: -180, y: 14, z: 375, width: 19, bank: 0.07 },
      { x: -295, y: 12, z: 295, width: 19, bank: 0.06 },
      { x: -275, y: 9, z: 160, width: 19, bank: -0.05 },
      { x: -385, y: 8, z: 65, width: 19, bank: 0.06 },
      { x: -410, y: 7, z: -75, width: 19.5, bank: 0.07 },
      { x: -315, y: 9, z: -195, width: 19, bank: 0.05 },
      { x: -195, y: 11, z: -165, width: 19, bank: -0.05 },
      { x: -145, y: 12, z: -295, width: 19.5, bank: 0.07 },
      { x: -10, y: 10, z: -315, width: 19.5, bank: 0.07 },
      { x: 75, y: 9, z: -205, width: 19.5, bank: 0.05 },
      { x: 20, y: 8, z: -105, width: 19.5, bank: -0.03 },
    ],
  },
  {
    id: 'ls-speedway',
    name: 'Los Santos Downtown GP',
    jpLabel: 'LOS SANTOS · GTA V',
    subtitle: 'Đại lộ GTA V thực tế • 14 cua, nhiều ngã tư đèn giao thông, cầu vượt & xe bay qua bầu trời',
    theme: 'speedway',
    difficulty: 3,
    cornerCount: 14,
    laps: 2,
    medalTimesMs: { S: 62_000, A: 72_000, B: 86_000 },
    skyTop: '#1f6ec9',
    skyMid: '#72baf0',
    skyBottom: '#e6f3ff',
    sunPos: [175, 225, 110],
    fogColor: '#d4e8f8',
    fogNear: 260,
    fogFar: 980,
    hemiSkyColor: '#dff1ff',
    hemiGroundColor: '#505862',
    sunColor: '#fff8ea',
    sunIntensity: 2.35,
    nightLights: false,
    controlPoints: [
      { x: 0, y: 6, z: 0, width: 19, bank: 0 },
      { x: 0, y: 6, z: 165, width: 19, bank: 0 },
      { x: -65, y: 6, z: 275, width: 19, bank: 0.05 },
      { x: -185, y: 7, z: 290, width: 18.5, bank: 0.06 },
      { x: -275, y: 9, z: 205, width: 18.5, bank: 0.06 },
      { x: -225, y: 8, z: 105, width: 18.5, bank: -0.05 },
      { x: -320, y: 7, z: 25, width: 18.5, bank: 0.06 },
      { x: -365, y: 9, z: -95, width: 19, bank: 0.07 },
      { x: -275, y: 15, z: -185, width: 19, bank: 0.07 },
      { x: -165, y: 19, z: -95, width: 19, bank: -0.04 },
      { x: -105, y: 19, z: 55, width: 19, bank: 0.02 },
      { x: 0, y: 19, z: 85, width: 19, bank: 0 },
      { x: 115, y: 18, z: 85, width: 19, bank: 0.06 },
      { x: 185, y: 14, z: -20, width: 19, bank: 0.07 },
      { x: 145, y: 9, z: -145, width: 19, bank: 0.06 },
      { x: 45, y: 6, z: -225, width: 19, bank: 0.06 },
      { x: -45, y: 6, z: -195, width: 19, bank: -0.04 },
      { x: -12, y: 6, z: -95, width: 19, bank: 0 },
    ],
  },
  {
    id: 'ocean-stunt',
    name: 'Pacific Ocean Stunt',
    jpLabel: 'PACIFIC STUNT · GTA',
    subtitle: 'Đường stunt trên đại dương • 11 cua viền đa sắc & cầu vượt 2 tầng xuyên biển',
    theme: 'ocean-stunt',
    difficulty: 2,
    cornerCount: 11,
    laps: 2,
    medalTimesMs: { S: 60_000, A: 69_000, B: 82_000 },
    skyTop: '#1d72d6',
    skyMid: '#68bef7',
    skyBottom: '#dcf4ff',
    sunPos: [195, 240, -130],
    fogColor: '#cbe9fa',
    fogNear: 280,
    fogFar: 1020,
    hemiSkyColor: '#d9f3ff',
    hemiGroundColor: '#257c9c',
    sunColor: '#fffaf0',
    sunIntensity: 2.35,
    nightLights: false,
    controlPoints: [
      { x: 0, y: 6, z: 0, width: 19, bank: 0 },
      { x: 0, y: 6, z: 155, width: 19, bank: 0 },
      { x: -55, y: 6, z: 265, width: 19, bank: 0.07 },
      { x: -175, y: 6, z: 285, width: 19, bank: 0.08 },
      { x: -255, y: 6, z: 195, width: 19, bank: 0.07 },
      { x: -215, y: 6, z: 95, width: 19, bank: -0.04 },
      { x: -165, y: 5, z: 10, width: 19, bank: 0 },
      { x: -125, y: 6, z: -95, width: 19, bank: 0.04 },
      { x: -195, y: 9, z: -205, width: 19, bank: 0.07 },
      { x: -320, y: 14, z: -200, width: 19, bank: 0.08 },
      { x: -360, y: 19, z: -75, width: 19, bank: 0.08 },
      { x: -275, y: 19, z: 25, width: 19, bank: 0.03 },
      { x: -165, y: 19, z: 30, width: 19, bank: 0 },
      { x: -45, y: 19, z: 75, width: 19, bank: 0 },
      { x: 65, y: 18, z: 65, width: 19, bank: 0.05 },
      { x: 125, y: 13, z: -40, width: 19, bank: 0.07 },
      { x: 95, y: 8, z: -165, width: 19, bank: 0.07 },
      { x: 15, y: 6, z: -215, width: 19, bank: 0.07 },
      { x: -10, y: 6, z: -105, width: 19, bank: -0.02 },
    ],
  },
  {
    id: 'pier-circuit',
    name: 'Del Perro Pier',
    jpLabel: 'DEL PERRO · GTA',
    subtitle: 'Bến cảng bê tông nắng gắt • 13 cua gắt, vòng đu quay khổng lồ & bãi biển cọ',
    theme: 'pier',
    difficulty: 4,
    cornerCount: 13,
    laps: 2,
    medalTimesMs: { S: 56_000, A: 64_000, B: 76_000 },
    skyTop: '#2a7fd9',
    skyMid: '#7bc4f4',
    skyBottom: '#e5f5ff',
    sunPos: [165, 220, 145],
    fogColor: '#d7eefc',
    fogNear: 250,
    fogFar: 940,
    hemiSkyColor: '#e4f4ff',
    hemiGroundColor: '#8d9678',
    sunColor: '#fff9eb',
    sunIntensity: 2.3,
    nightLights: false,
    controlPoints: [
      { x: 0, y: 5, z: 0, width: 17.5, bank: 0 },
      { x: 0, y: 5, z: 145, width: 17.5, bank: 0 },
      { x: -55, y: 7, z: 230, width: 17.5, bank: 0.05 },
      { x: -155, y: 10, z: 245, width: 17.5, bank: 0.06 },
      { x: -215, y: 11, z: 160, width: 17, bank: 0.05 },
      { x: -140, y: 9, z: 90, width: 17, bank: -0.05 },
      { x: -225, y: 6, z: 25, width: 17, bank: 0.05 },
      { x: -325, y: 5, z: 45, width: 17.5, bank: 0.06 },
      { x: -370, y: 5, z: -55, width: 17.5, bank: 0.06 },
      { x: -275, y: 6, z: -120, width: 17, bank: -0.05 },
      { x: -310, y: 8, z: -225, width: 17.5, bank: 0.06 },
      { x: -200, y: 9, z: -285, width: 17.5, bank: 0.06 },
      { x: -115, y: 7, z: -200, width: 17, bank: -0.05 },
      { x: -55, y: 5, z: -285, width: 17.5, bank: 0.06 },
      { x: 55, y: 5, z: -265, width: 17.5, bank: 0.06 },
      { x: 80, y: 5, z: -155, width: 17.5, bank: 0.05 },
      { x: 20, y: 5, z: -85, width: 17.5, bank: -0.03 },
    ],
  },
  {
    id: 'sakura-touge',
    name: 'Đèo Anh Đào',
    jpLabel: '桜峠 · JDM',
    subtitle: 'Xuân sáng Nhật Bản • 12 cua tay áo & S-curve rừng hoa anh đào',
    theme: 'sakura',
    difficulty: 3,
    cornerCount: 12,
    laps: 2,
    medalTimesMs: { S: 54_000, A: 62_000, B: 72_000 },
    skyTop: '#4c94df',
    skyMid: '#9acbf2',
    skyBottom: '#f2e8ef',
    sunPos: [160, 210, 120],
    fogColor: '#dce8f5',
    fogNear: 210,
    fogFar: 820,
    hemiSkyColor: '#d9ecff',
    hemiGroundColor: '#5c7858',
    sunColor: '#fff6e8',
    sunIntensity: 2.1,
    nightLights: false,
    controlPoints: [
      { x: 0, y: 24, z: 0, width: 16.5, bank: 0 },
      { x: 0, y: 24, z: 120, width: 16.5, bank: 0 },
      { x: -45, y: 22, z: 225, width: 16.5, bank: 0.05 },
      { x: -140, y: 19, z: 275, width: 16, bank: 0.06 },
      { x: -215, y: 16, z: 205, width: 16, bank: 0.05 },
      { x: -150, y: 13, z: 125, width: 16, bank: -0.05 },
      { x: -235, y: 10, z: 55, width: 16, bank: 0.05 },
      { x: -340, y: 7, z: 85, width: 16, bank: 0.06 },
      { x: -395, y: 4, z: -15, width: 16.5, bank: 0.06 },
      { x: -305, y: 2, z: -95, width: 16, bank: -0.05 },
      { x: -340, y: 0, z: -205, width: 16.5, bank: 0.06 },
      { x: -235, y: 2, z: -285, width: 16.5, bank: 0.06 },
      { x: -135, y: 6, z: -215, width: 16, bank: -0.05 },
      { x: -75, y: 11, z: -305, width: 16.5, bank: 0.06 },
      { x: 45, y: 16, z: -310, width: 16.5, bank: 0.06 },
      { x: 105, y: 20, z: -210, width: 16.5, bank: 0.05 },
      { x: 35, y: 23, z: -115, width: 16.5, bank: -0.04 },
    ],
  },
  {
    id: 'wangan-cyber',
    name: 'Tokyo Bay Cyber',
    jpLabel: '東京湾岸 · CYBER',
    subtitle: 'Hoàng hôn tím rực • 10 cua cao tốc cầu dây văng & đường chân trời neon',
    theme: 'wangan-cyber',
    difficulty: 2,
    cornerCount: 10,
    laps: 2,
    medalTimesMs: { S: 62_000, A: 71_000, B: 82_000 },
    skyTop: '#1f2b66',
    skyMid: '#6a4d94',
    skyBottom: '#f2956e',
    sunPos: [-220, 110, -180],
    fogColor: '#765e85',
    fogNear: 230,
    fogFar: 940,
    hemiSkyColor: '#ffd4c4',
    hemiGroundColor: '#303b66',
    sunColor: '#ffba82',
    sunIntensity: 2.05,
    nightLights: true,
    controlPoints: [
      { x: 0, y: 8, z: 0, width: 20.5, bank: 0 },
      { x: 0, y: 12, z: 210, width: 20.5, bank: 0 },
      { x: -50, y: 16, z: 365, width: 20, bank: 0.07 },
      { x: -185, y: 18, z: 425, width: 20, bank: 0.08 },
      { x: -315, y: 15, z: 345, width: 20, bank: 0.07 },
      { x: -305, y: 11, z: 195, width: 20, bank: -0.06 },
      { x: -405, y: 9, z: 75, width: 20, bank: 0.07 },
      { x: -415, y: 8, z: -85, width: 20, bank: 0.07 },
      { x: -310, y: 9, z: -200, width: 20, bank: 0.05 },
      { x: -235, y: 11, z: -325, width: 20, bank: 0.08 },
      { x: -95, y: 12, z: -365, width: 20, bank: 0.07 },
      { x: 30, y: 10, z: -270, width: 20.5, bank: 0.05 },
      { x: 25, y: 8, z: -130, width: 20.5, bank: 0 },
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
