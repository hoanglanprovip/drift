import type { MapId, MedalRank } from '../types/game';
import type { TrackControlPoint } from './splineTrack';

export type MapTheme =
  | 'sakura'
  | 'autumn'
  | 'coastal'
  | 'circuit'
  | 'bayshore'
  | 'harbor';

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
 * 6 rich, bright, sunlit Japanese racing maps — each with 10 to 13 varied corners
 * (switchbacks, flowing esses, double-apex sweepers, and technical chicanes).
 * All control loops are smooth, closed, non-self-intersecting, and launch along +Z at s=0.
 */
export const MAP_DEFINITIONS: ReadonlyArray<MapDefinition> = [
  {
    id: 'sakura-touge',
    name: 'Đèo Anh Đào',
    jpLabel: '桜峠',
    subtitle: 'Xuân sáng • 12 cua tay áo & S-curve rừng hoa anh đào',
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
    id: 'hakone-autumn',
    name: 'Đèo Lá Đỏ Hakone',
    jpLabel: '箱根紅葉',
    subtitle: 'Thu nắng vàng • 13 cua liên hoàn & đổ đèo gắt',
    theme: 'autumn',
    difficulty: 4,
    cornerCount: 13,
    laps: 2,
    medalTimesMs: { S: 57_000, A: 65_000, B: 76_000 },
    skyTop: '#3e78be',
    skyMid: '#9bc0e0',
    skyBottom: '#f7d5ad',
    sunPos: [-190, 145, 160],
    fogColor: '#ead3bc',
    fogNear: 200,
    fogFar: 780,
    hemiSkyColor: '#ffe9cf',
    hemiGroundColor: '#6d503a',
    sunColor: '#ffdca8',
    sunIntensity: 2.2,
    nightLights: false,
    controlPoints: [
      { x: 0, y: 26, z: 0, width: 16, bank: 0 },
      { x: 0, y: 26, z: 115, width: 16, bank: 0 },
      { x: -65, y: 24, z: 195, width: 16, bank: 0.06 },
      { x: -15, y: 21, z: 295, width: 16, bank: -0.06 },
      { x: -110, y: 18, z: 365, width: 16, bank: 0.07 },
      { x: -210, y: 14, z: 300, width: 16, bank: 0.06 },
      { x: -175, y: 11, z: 195, width: 16, bank: -0.05 },
      { x: -280, y: 8, z: 155, width: 16, bank: 0.06 },
      { x: -360, y: 5, z: 65, width: 16, bank: 0.06 },
      { x: -285, y: 3, z: -25, width: 16, bank: -0.06 },
      { x: -375, y: 1, z: -120, width: 16, bank: 0.06 },
      { x: -315, y: 0, z: -230, width: 16, bank: 0.07 },
      { x: -195, y: 4, z: -235, width: 16, bank: -0.05 },
      { x: -145, y: 9, z: -325, width: 16, bank: 0.06 },
      { x: -25, y: 15, z: -345, width: 16, bank: 0.07 },
      { x: 75, y: 20, z: -265, width: 16, bank: 0.06 },
      { x: 15, y: 23, z: -170, width: 16, bank: -0.05 },
      { x: 65, y: 25, z: -85, width: 16, bank: 0.04 },
    ],
  },
  {
    id: 'shonan-coast',
    name: 'Đường Biển Shonan',
    jpLabel: '湘南海岸',
    subtitle: 'Biển xanh nắng gắt • 10 cua tốc độ cao ven vịnh',
    theme: 'coastal',
    difficulty: 2,
    cornerCount: 10,
    laps: 2,
    medalTimesMs: { S: 53_000, A: 61_000, B: 70_000 },
    skyTop: '#2b82de',
    skyMid: '#7bc3f5',
    skyBottom: '#dff5ff',
    sunPos: [180, 230, -110],
    fogColor: '#d0ebfa',
    fogNear: 240,
    fogFar: 920,
    hemiSkyColor: '#d8f1ff',
    hemiGroundColor: '#4c7a7c',
    sunColor: '#fffaf0',
    sunIntensity: 2.25,
    nightLights: false,
    controlPoints: [
      { x: 0, y: 3, z: 0, width: 18.5, bank: 0 },
      { x: 0, y: 3, z: 165, width: 18.5, bank: 0 },
      { x: -55, y: 5, z: 295, width: 18.5, bank: 0.06 },
      { x: -175, y: 10, z: 345, width: 18, bank: 0.07 },
      { x: -285, y: 13, z: 270, width: 18, bank: 0.06 },
      { x: -260, y: 10, z: 145, width: 18, bank: -0.05 },
      { x: -355, y: 7, z: 50, width: 18, bank: 0.06 },
      { x: -370, y: 4, z: -80, width: 18.5, bank: 0.07 },
      { x: -275, y: 3, z: -180, width: 18.5, bank: 0.05 },
      { x: -165, y: 3, z: -155, width: 18, bank: -0.05 },
      { x: -105, y: 3, z: -265, width: 18.5, bank: 0.06 },
      { x: 25, y: 3, z: -275, width: 18.5, bank: 0.07 },
      { x: 75, y: 3, z: -160, width: 18.5, bank: 0.05 },
      { x: 20, y: 3, z: -75, width: 18.5, bank: -0.03 },
    ],
  },
  {
    id: 'suzuka-gp',
    name: 'Trường Đua Suzuka GP',
    jpLabel: '鈴鹿サーキット',
    subtitle: 'Trường đua ban ngày • 12 cua GP, chuỗi S-Curve & 130R',
    theme: 'circuit',
    difficulty: 3,
    cornerCount: 12,
    laps: 2,
    medalTimesMs: { S: 49_000, A: 56_000, B: 65_000 },
    skyTop: '#3e84d6',
    skyMid: '#8ec0f0',
    skyBottom: '#e5f0fb',
    sunPos: [150, 240, 140],
    fogColor: '#dbe9f7',
    fogNear: 230,
    fogFar: 900,
    hemiSkyColor: '#e2f0ff',
    hemiGroundColor: '#4c7344',
    sunColor: '#fff9ed',
    sunIntensity: 2.15,
    nightLights: false,
    controlPoints: [
      { x: 0, y: 0, z: 0, width: 18, bank: 0 },
      { x: 0, y: 0, z: 180, width: 18, bank: 0 },
      { x: -55, y: 1, z: 275, width: 18, bank: 0.06 },
      { x: -155, y: 2, z: 265, width: 17.5, bank: 0.06 },
      { x: -135, y: 2, z: 160, width: 17.5, bank: -0.06 },
      { x: -225, y: 3, z: 100, width: 17.5, bank: 0.06 },
      { x: -205, y: 3, z: -5, width: 17.5, bank: -0.06 },
      { x: -315, y: 4, z: -45, width: 18, bank: 0.07 },
      { x: -375, y: 3, z: -150, width: 18, bank: 0.07 },
      { x: -285, y: 1, z: -245, width: 18, bank: 0.06 },
      { x: -175, y: 0, z: -195, width: 17.5, bank: -0.05 },
      { x: -95, y: 0, z: -285, width: 18, bank: 0.06 },
      { x: 35, y: 0, z: -275, width: 18, bank: 0.07 },
      { x: 65, y: 0, z: -165, width: 18, bank: 0.05 },
      { x: 15, y: 0, z: -90, width: 18, bank: -0.03 },
    ],
  },
  {
    id: 'wangan-bay',
    name: 'Cao Tốc Vịnh Tokyo',
    jpLabel: '東京湾岸',
    subtitle: 'Hoàng hôn sáng rực • 10 cua cao tốc & cầu dây văng',
    theme: 'bayshore',
    difficulty: 2,
    cornerCount: 10,
    laps: 2,
    medalTimesMs: { S: 62_000, A: 71_000, B: 82_000 },
    skyTop: '#2c559c',
    skyMid: '#7d8ec2',
    skyBottom: '#f7b68a',
    sunPos: [-220, 110, -180],
    fogColor: '#d9ad9c',
    fogNear: 240,
    fogFar: 940,
    hemiSkyColor: '#ffdcc4',
    hemiGroundColor: '#48597a',
    sunColor: '#ffc88c',
    sunIntensity: 2.15,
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
  {
    id: 'yokohama-port',
    name: 'Bến Cảng Yokohama',
    jpLabel: '横浜埠頭',
    subtitle: 'Chiều nắng cảng biển • 11 cua kỹ thuật & chicane container',
    theme: 'harbor',
    difficulty: 3,
    cornerCount: 11,
    laps: 3,
    medalTimesMs: { S: 62_000, A: 71_000, B: 82_000 },
    skyTop: '#4786cc',
    skyMid: '#91bfe6',
    skyBottom: '#e5eff7',
    sunPos: [170, 195, -90],
    fogColor: '#d4e4f2',
    fogNear: 210,
    fogFar: 840,
    hemiSkyColor: '#dcedff',
    hemiGroundColor: '#566b78',
    sunColor: '#fff5e4',
    sunIntensity: 2.1,
    nightLights: false,
    controlPoints: [
      { x: 0, y: 0, z: 0, width: 17.5, bank: 0 },
      { x: 0, y: 0, z: 155, width: 17.5, bank: 0 },
      { x: -85, y: 0, z: 210, width: 17, bank: 0.04 },
      { x: -185, y: 0, z: 185, width: 17, bank: 0.03 },
      { x: -165, y: 0, z: 85, width: 17, bank: -0.04 },
      { x: -265, y: 2, z: 45, width: 17.5, bank: 0.04 },
      { x: -345, y: 3, z: -45, width: 17.5, bank: 0.05 },
      { x: -285, y: 1, z: -155, width: 17.5, bank: 0.05 },
      { x: -170, y: 0, z: -135, width: 17, bank: -0.04 },
      { x: -125, y: 0, z: -245, width: 17.5, bank: 0.05 },
      { x: -10, y: 0, z: -255, width: 17.5, bank: 0.05 },
      { x: 65, y: 0, z: -165, width: 17.5, bank: 0.05 },
      { x: 25, y: 0, z: -80, width: 17.5, bank: -0.02 },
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
