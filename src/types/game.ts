export type CarModelId = 'valkyrie-x' | 'raiden-r' | 'aegis-gt' | 'kusanagi-77';
export type MapId =
  | 'night-city'
  | 'ls-speedway'
  | 'ocean-stunt'
  | 'pier-circuit'
  | 'sakura-touge'
  | 'wangan-cyber';
export type PaintFinish = 'gloss' | 'metallic' | 'matte';
export type LiveryStyle = 'solid' | 'stripes' | 'panda' | 'kanjo' | 'sunset';
export type SpoilerStyle = 'stock' | 'ducktail' | 'gt' | 'chassis';
export type BodykitStyle = 'stock' | 'street' | 'widebody';
export type RimStyle = 'star5' | 'dish6' | 'mesh' | 'turbofan';
export type FlameColorId = 'cyan' | 'violet' | 'sakura' | 'gold' | 'emerald';
export type MedalRank = 'S' | 'A' | 'B' | 'C';
export type DriftState = 'GRIP' | 'DRIFTING' | 'EXIT_RECOVERY';
export type NitroTier = 'NONE' | 'N2O' | 'CW' | 'CWW';
export type BoostDisplayTier = 'none' | 'start' | 'mini' | 'n2o' | 'cw' | 'cww';

export interface HandlingTuning {
  driftSensitivity: number;
  counterSteerSnap: number;
  driftTightness: number;
}

export interface CarCustomization {
  bodyColor: string;
  finish: PaintFinish;
  livery: LiveryStyle;
  spoiler: SpoilerStyle;
  bodykit: BodykitStyle;
  rimStyle: RimStyle;
  rimColor: string;
  rideHeight: number;
  camberDeg: number;
  underglowColor: string | null;
  flameColor: FlameColorId;
  tuning: HandlingTuning;
}

export interface CarSpec {
  id: CarModelId;
  name: string;
  subtitle: string;
  archetype: string;
  numberPlate: string;
  dimensions: {
    length: number;
    width: number;
    height: number;
    wheelbase: number;
  };
  defaultCustomization: CarCustomization;
}

export interface InputState {
  throttle: boolean;
  throttlePressed: boolean;
  brake: boolean;
  steer: -1 | 0 | 1;
  drift: boolean;
  nitroPressed: boolean;
  miniTurboPressed: boolean;
}

export interface CarPhysicsState {
  x: number;
  y: number;
  z: number;
  vy: number;
  heading: number;
  moveAngle: number;
  slipAngle: number;
  speed: number;
  driftState: DriftState;
  driftDir: -1 | 0 | 1;
  driftDuration: number;
  peakSlipAngle: number;
  driftClean: boolean;
  counterSteerTimer: number;
  driftLockUntilRelease: boolean;
  nitroCharge: number;
  nitroTanks: number;
  nitroRemaining: number;
  nitroCooldown: number;
  nitroTier: NitroTier;
  nitroUpgradeWindow: number;
  miniTurboCharges: number;
  miniTurboWindow: number;
  miniTurboLockout: number;
  miniTurboRemaining: number;
  recentMiniTurboTimer: number;
  startBoostRemaining: number;
  splineIndex: number;
  lateralOffset: number;
  trackBank: number;
  wheelSpinRad: number;
  steerVisualRad: number;
  braking: boolean;
}

export interface TrackSample {
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
  rx: number;
  ry: number;
  rz: number;
  nx: number;
  ny: number;
  nz: number;
  width: number;
  bank: number;
  curvature: number;
  s: number;
}

export interface TrackProjection {
  index: number;
  s: number;
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
  rx: number;
  rz: number;
  lateralOffset: number;
  halfWidth: number;
  bank: number;
  distSq: number;
}

export interface GhostFrame {
  t: number;
  x: number;
  y: number;
  z: number;
  h: number;
  sl: number;
  p: number;
}

export interface TrackRecord {
  bestTotalTimeMs: number;
  bestLapMs: number;
  medal: MedalRank;
  carId: CarModelId;
  recordedAt: string;
}

export interface RaceTelemetry {
  phase: 'countdown' | 'racing' | 'finished';
  countdownValue: number;
  raceTimeMs: number;
  currentLap: number;
  totalLaps: number;
  speedKmh: number;
  driftAngleDeg: number;
  isDrifting: boolean;
  nitroTanks: number;
  nitroCharge: number;
  nitroRemainingSec: number;
  nitroCooldownSec: number;
  activeBoost: BoostDisplayTier;
  miniTurboReady: boolean;
  miniTurboCharges: number;
  splitDeltaMs: number | null;
  bannerText: string | null;
  bannerTone: 'cyan' | 'amber' | 'magenta' | 'green';
  playerPos: { x: number; z: number };
  ghostPos: { x: number; z: number } | null;
  ghostEnabled: boolean;
  muted: boolean;
  cameraMode: 'chase' | 'close';
}
