import * as THREE from 'three';
import type { SoundEngine } from '../audio/soundEngine';
import { buildJdmCar, type BuiltJdmCar } from '../cars/carBuilder';
import { createDefaultCustomization } from '../cars/carCatalog';
import {
  FIXED_DT,
  createInitialPhysicsState,
  getActiveBoostTier,
  stepCarPhysics,
  tryTriggerStartBoost,
  wrapAngle,
  type PhysicsEvents,
} from '../physics/driftPhysics';
import { getMapDefinition, type MapDefinition } from '../tracks/maps';
import {
  buildTrackSpline,
  createLapTracker,
  projectToTrack,
  updateLapTracker,
  type LapTrackerState,
  type SplineTrackData,
} from '../tracks/splineTrack';
import { buildTrackScene, type BuiltTrackScene } from '../tracks/trackSceneBuilder';
import type {
  CarCustomization,
  CarModelId,
  CarPhysicsState,
  GhostFrame,
  InputState,
  MapId,
  RaceTelemetry,
} from '../types/game';
import { ChaseCameraRig, type CameraMode } from './cameraRig';
import { GhostRecorder, computeSplitDeltaMs, sampleGhostAtTime } from './ghost';
import { RaceVfxManager } from './vfx';

export interface RaceFinishResult {
  totalTimeMs: number;
  bestLapMs: number;
  lapTimesMs: number[];
  ghostFrames: GhostFrame[];
}

export interface RaceSessionOptions {
  mapDef: MapDefinition;
  track: SplineTrackData;
  carId: CarModelId;
  customization: CarCustomization;
  pbGhostFrames: GhostFrame[] | null;
  pbCarId?: CarModelId;
  sound?: SoundEngine;
  headless?: boolean;
  onFinish?: (result: RaceFinishResult) => void;
}

const COUNTDOWN_TOTAL_SEC = 2.55;
const MAX_RAW_DT_SEC = 0.05;

export class RaceSessionController {
  private readonly mapDef: MapDefinition;
  private readonly track: SplineTrackData;
  private readonly customization: CarCustomization;
  private readonly pbGhostFrames: GhostFrame[] | null;
  private readonly sound?: SoundEngine;
  private readonly onFinish?: (result: RaceFinishResult) => void;
  private readonly headless: boolean;

  readonly scene: THREE.Scene | null = null;
  private trackScene: BuiltTrackScene | null = null;
  private playerCar: BuiltJdmCar | null = null;
  private ghostCar: BuiltJdmCar | null = null;
  private vfx: RaceVfxManager | null = null;
  private readonly cameraRig = new ChaseCameraRig();
  private readonly ghostRecorder = new GhostRecorder();

  private physicsState!: CarPhysicsState;
  private lapTracker!: LapTrackerState;

  private phase: 'countdown' | 'racing' | 'finished' = 'countdown';
  private paused = false;
  private ghostEnabled = true;
  private countdownTimer = COUNTDOWN_TOTAL_SEC;
  private lastCountdownInt = 4;
  private raceTimeSec = 0;
  private accumulator = 0;
  private visualTimeSec = 0;
  private startBoostTried = false;

  private bannerText: string | null = null;
  private bannerTone: 'cyan' | 'amber' | 'magenta' | 'green' = 'cyan';
  private bannerTimer = 0;
  private lastGhostPos: { x: number; z: number } | null = null;

  constructor(opts: RaceSessionOptions) {
    this.mapDef = opts.mapDef;
    this.track = opts.track;
    this.customization = opts.customization;
    this.pbGhostFrames = opts.pbGhostFrames;
    this.sound = opts.sound;
    this.onFinish = opts.onFinish;
    this.headless = opts.headless ?? false;

    if (!this.headless) {
      this.scene = new THREE.Scene();
      this.scene.fog = new THREE.Fog(opts.mapDef.fogColor, opts.mapDef.fogNear, opts.mapDef.fogFar);

      const hemi = new THREE.HemisphereLight(opts.mapDef.ambientColor, '#0d1322', 1.15);
      const sun = new THREE.DirectionalLight(opts.mapDef.sunColor, 1.35);
      sun.position.set(120, 180, 90);
      this.scene.add(hemi, sun);

      this.trackScene = buildTrackScene(opts.mapDef, opts.track);
      this.scene.add(this.trackScene.group);

      this.playerCar = buildJdmCar(opts.carId, opts.customization, {
        headlightBeam: opts.mapDef.theme !== 'ebisu',
      });
      this.playerCar.root.rotation.order = 'YXZ';
      this.scene.add(this.playerCar.root);

      if (opts.pbGhostFrames && opts.pbGhostFrames.length > 1) {
        const gCarId = opts.pbCarId ?? opts.carId;
        this.ghostCar = buildJdmCar(gCarId, createDefaultCustomization(gCarId), { ghost: true });
        this.ghostCar.root.rotation.order = 'YXZ';
        this.scene.add(this.ghostCar.root);
      }

      this.vfx = new RaceVfxManager(this.scene);
    }

    this.restart();
  }

  private getSpawnPoint(): { x: number; y: number; z: number; heading: number; splineIndex: number } {
    const s0 = this.track.samples[0];
    return {
      x: s0.x,
      y: s0.y,
      z: s0.z,
      heading: Math.atan2(s0.tx, s0.tz),
      splineIndex: 0,
    };
  }

  restart(): void {
    this.sound?.stopDriving();
    const spawn = this.getSpawnPoint();
    this.physicsState = createInitialPhysicsState(spawn);
    this.lapTracker = createLapTracker(this.mapDef.laps);
    this.ghostRecorder.reset();
    this.vfx?.reset();
    this.cameraRig.reset(this.physicsState);

    this.phase = 'countdown';
    this.paused = false;
    this.countdownTimer = COUNTDOWN_TOTAL_SEC;
    this.lastCountdownInt = 4;
    this.raceTimeSec = 0;
    this.accumulator = 0;
    this.startBoostTried = false;
    this.bannerText = null;
    this.bannerTimer = 0;
    this.lastGhostPos = null;

    this.syncCarMeshes(0);
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.sound?.stopDriving();
    }
  }

  isPaused(): boolean {
    return this.paused;
  }

  togglePause(): boolean {
    this.setPaused(!this.paused);
    return this.paused;
  }

  toggleCamera(): CameraMode {
    return this.cameraRig.toggleMode();
  }

  toggleGhost(): boolean {
    this.ghostEnabled = !this.ghostEnabled;
    if (this.ghostCar) {
      this.ghostCar.root.visible = this.ghostEnabled && this.phase === 'racing';
    }
    return this.ghostEnabled;
  }

  getPhysicsState(): CarPhysicsState {
    return this.physicsState;
  }

  getRecordedGhostFrames(): GhostFrame[] {
    return this.ghostRecorder.getFrames();
  }

  private showBanner(text: string, tone: 'cyan' | 'amber' | 'magenta' | 'green', dur = 1.15): void {
    this.bannerText = text;
    this.bannerTone = tone;
    this.bannerTimer = dur;
  }

  stepFrame(rawDtSec: number, input: InputState, camera?: THREE.PerspectiveCamera): void {
    if (this.paused) return;

    const clampedDt = Math.max(0, Math.min(rawDtSec, MAX_RAW_DT_SEC));
    this.visualTimeSec += clampedDt;

    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - clampedDt);
      if (this.bannerTimer === 0) this.bannerText = null;
    }

    if (this.phase === 'countdown') {
      this.countdownTimer -= clampedDt;
      const countInt = Math.ceil(this.countdownTimer / 0.85);
      if (countInt !== this.lastCountdownInt && countInt >= 1 && countInt <= 3) {
        this.lastCountdownInt = countInt;
        this.sound?.playCountdownBeep(false);
      }

      if (this.countdownTimer <= 0) {
        this.phase = 'racing';
        this.countdownTimer = 0;
        this.sound?.playCountdownBeep(true);
        this.showBanner('XUẤT PHÁT! [Nhấp W để Phun]', 'green', 0.9);
      }

      this.syncCarMeshes(clampedDt);
      if (camera) this.cameraRig.update(camera, this.physicsState, clampedDt);
      return;
    }

    if (this.phase === 'finished') {
      this.sound?.stopDriving();
      // Gently coast after crossing finish line
      this.physicsState.speed = Math.max(0, this.physicsState.speed - 25 * clampedDt);
      this.syncCarMeshes(clampedDt);
      if (camera) this.cameraRig.update(camera, this.physicsState, clampedDt);
      return;
    }

    // Active racing fixed-timestep accumulator
    this.accumulator += clampedDt;
    let firstSubstep = true;
    const projectFn = (x: number, z: number, hintIdx: number) =>
      projectToTrack(this.track, x, z, hintIdx);

    let lastEvents: PhysicsEvents = {
      wallHitSeverity: 'none',
      wallHitPoint: null,
      triggeredBoost: 'none',
      driftJustExited: false,
    };

    while (this.accumulator >= FIXED_DT - 1e-9 && this.phase === 'racing') {
      this.accumulator -= FIXED_DT;
      this.raceTimeSec += FIXED_DT;

      const stepInput: InputState = firstSubstep
        ? input
        : {
            ...input,
            throttlePressed: false,
            nitroPressed: false,
            miniTurboPressed: false,
          };
      firstSubstep = false;

      // ZingSpeed Start Boost check within first 0.35s after GO!
      if (
        !this.startBoostTried &&
        this.raceTimeSec <= 0.35 &&
        (stepInput.throttlePressed || stepInput.miniTurboPressed)
      ) {
        this.startBoostTried = true;
        if (tryTriggerStartBoost(this.physicsState, this.raceTimeSec)) {
          this.showBanner('★ PERFECT START!', 'cyan', 1.1);
          lastEvents.triggeredBoost = 'start';
        }
      }

      const ev = stepCarPhysics(
        this.physicsState,
        stepInput,
        this.customization.tuning,
        projectFn,
        FIXED_DT,
      );

      if (ev.triggeredBoost !== 'none') {
        lastEvents.triggeredBoost = ev.triggeredBoost;
        if (ev.triggeredBoost === 'cww') this.showBanner('★ CWW MAX BOOST!', 'magenta', 1.45);
        else if (ev.triggeredBoost === 'cw') this.showBanner('⚡ CW BOOST!', 'cyan', 1.2);
        else if (ev.triggeredBoost === 'n2o') this.showBanner('🔥 ĐẠI PHUN N2O!', 'cyan', 1.1);
        else if (ev.triggeredBoost === 'mini') this.showBanner('⚡ TIỂU PHUN!', 'amber', 0.75);
      }
      if (ev.wallHitSeverity !== 'none') {
        lastEvents.wallHitSeverity = ev.wallHitSeverity;
        lastEvents.wallHitPoint = ev.wallHitPoint;
      }

      // Track progress & anti-cheat lap detection
      const s = this.track.samples[this.physicsState.splineIndex].s;
      const raceTimeMs = Math.round(this.raceTimeSec * 1000);
      const lapRes = updateLapTracker(this.lapTracker, s, raceTimeMs);

      const safeS = !this.lapTracker.passedCp1 && s > 0.85 ? 0 : s;
      const totalProgress = this.lapTracker.lapTimesMs.length + safeS;
      this.ghostRecorder.sample(
        this.raceTimeSec,
        {
          x: this.physicsState.x,
          y: this.physicsState.y,
          z: this.physicsState.z,
          heading: this.physicsState.heading,
          slipAngle: this.physicsState.slipAngle,
          progress: totalProgress,
        },
        lapRes.raceFinished,
      );

      if (lapRes.raceFinished) {
        this.phase = 'finished';
        this.sound?.playLapChime(true);
        const totalTimeMs = raceTimeMs;
        const bestLapMs = Math.min(...this.lapTracker.lapTimesMs);
        this.onFinish?.({
          totalTimeMs,
          bestLapMs,
          lapTimesMs: this.lapTracker.lapTimesMs.slice(),
          ghostFrames: this.ghostRecorder.getFrames(),
        });
        break;
      } else if (lapRes.lapCompleted) {
        this.sound?.playLapChime(false);
        const isFinal = this.lapTracker.currentLap === this.lapTracker.totalLaps;
        this.showBanner(
          isFinal
            ? '🏁 VÒNG CUỐI (FINAL LAP)!'
            : `VÒNG ${this.lapTracker.currentLap}/${this.lapTracker.totalLaps}`,
          isFinal ? 'magenta' : 'green',
          1.4,
        );
      }
    }

    this.vfx?.update(this.physicsState, lastEvents, clampedDt);
    this.sound?.updateDriving(this.physicsState, lastEvents, this.phase === 'racing');
    this.syncCarMeshes(clampedDt);
    if (camera) this.cameraRig.update(camera, this.physicsState, clampedDt);
  }

  private syncCarMeshes(dt: number): void {
    void dt;
    const st = this.physicsState;
    const sample = this.track.samples[st.splineIndex];

    if (this.playerCar) {
      this.playerCar.root.position.set(st.x, st.y, st.z);
      this.playerCar.root.rotation.y = st.heading;
      this.playerCar.root.rotation.x = -Math.asin(Math.max(-0.35, Math.min(0.35, sample.ty)));
      this.playerCar.root.rotation.z =
        -st.trackBank + Math.max(-0.09, Math.min(0.09, st.slipAngle * 0.11));

      this.playerCar.update({
        wheelSpinRad: st.wheelSpinRad,
        steerRad: st.steerVisualRad,
        braking: st.braking || st.driftState === 'DRIFTING',
        boostTier: getActiveBoostTier(st),
        timeSec: this.visualTimeSec,
      });
    }

    if (this.pbGhostFrames && this.pbGhostFrames.length > 1 && this.phase === 'racing') {
      const gf = sampleGhostAtTime(this.pbGhostFrames, this.raceTimeSec);
      if (gf) {
        this.lastGhostPos = { x: gf.x, z: gf.z };
        if (this.ghostCar) {
          this.ghostCar.root.visible = this.ghostEnabled;
          this.ghostCar.root.position.set(gf.x, gf.y, gf.z);
          this.ghostCar.root.rotation.y = gf.h;
          this.ghostCar.update({
            wheelSpinRad: this.visualTimeSec * 30,
            steerRad: 0,
            braking: false,
            boostTier: 'none',
            timeSec: this.visualTimeSec,
          });
        }
      }
    } else if (this.ghostCar) {
      this.ghostCar.root.visible = false;
    }
  }

  getTelemetry(): RaceTelemetry {
    const st = this.physicsState;
    const s = this.track.samples[st.splineIndex].s;
    const safeS = !this.lapTracker.passedCp1 && s > 0.85 ? 0 : s;
    const totalProgress = this.lapTracker.lapTimesMs.length + safeS;
    const splitDeltaMs =
      this.phase === 'racing'
        ? computeSplitDeltaMs(this.pbGhostFrames, totalProgress, this.raceTimeSec)
        : null;

    return {
      phase: this.phase,
      countdownValue: Math.min(3, Math.max(0, Math.ceil(this.countdownTimer / 0.85))),
      raceTimeMs: Math.round(this.raceTimeSec * 1000),
      currentLap: this.lapTracker.currentLap,
      totalLaps: this.lapTracker.totalLaps,
      speedKmh: Math.round(Math.max(0, st.speed) * 3.6),
      driftAngleDeg: Math.round((Math.abs(st.slipAngle) * 180) / Math.PI),
      isDrifting: st.driftState === 'DRIFTING',
      nitroTanks: st.nitroTanks,
      nitroCharge: st.nitroCharge,
      activeBoost: getActiveBoostTier(st),
      miniTurboReady: st.miniTurboCharges > 0 && st.miniTurboWindow > 0,
      miniTurboCharges: st.miniTurboCharges,
      splitDeltaMs,
      bannerText: this.bannerText,
      bannerTone: this.bannerTone,
      playerPos: { x: st.x, z: st.z },
      ghostPos: this.lastGhostPos,
      ghostEnabled: this.ghostEnabled,
      muted: this.sound?.isMuted() ?? false,
      cameraMode: this.cameraRig.getMode(),
    };
  }

  dispose(): void {
    this.sound?.stopDriving();
    this.vfx?.dispose();
    this.playerCar?.dispose();
    this.ghostCar?.dispose();
    this.trackScene?.dispose();
  }
}

/**
 * Pure-TS autonomous drift+boost bot runner used by unit tests to prove all 4 maps
 * are cleanly drivable and verify empirical S/A/B medal calibration.
 */
export function simulateAutonomousRun(mapId: MapId): {
  totalTimeMs: number;
  lapTimesMs: number[];
  maxKmh: number;
} {
  const mapDef = getMapDefinition(mapId);
  const track = buildTrackSpline(mapDef.controlPoints, 600);
  const tuning = createDefaultCustomization('hachi-k').tuning;
  const s0 = track.samples[0];
  const state = createInitialPhysicsState({
    x: s0.x,
    y: s0.y,
    z: s0.z,
    heading: Math.atan2(s0.tx, s0.tz),
    splineIndex: 0,
  });
  const tracker = createLapTracker(mapDef.laps);
  const projectFn = (x: number, z: number, hintIdx: number) => projectToTrack(track, x, z, hintIdx);

  let raceTimeSec = 0;
  let maxKmh = 0;
  const maxSteps = 60 * 180; // 3-minute safety ceiling
  const n = track.samples.length;

  tryTriggerStartBoost(state, 0.05);

  for (let step = 0; step < maxSteps; step++) {
    raceTimeSec += FIXED_DT;

    // Look ahead 14 samples along spline for smooth apex carving
    const lookIdx = (state.splineIndex + 14) % n;
    const look = track.samples[lookIdx];
    const desiredAngle = Math.atan2(look.x - state.x, look.z - state.z);
    const angleErr = wrapAngle(desiredAngle - state.moveAngle);

    let steer: -1 | 0 | 1 = 0;
    if (angleErr > 0.07) steer = -1; // Left (+angle)
    else if (angleErr < -0.07) steer = 1; // Right (-angle)

    const sharpCorner = Math.abs(angleErr) > 0.16 || Math.abs(look.curvature) > 0.006;
    const drift = sharpCorner && steer !== 0 && state.speed >= 26;

    const mtReady =
      state.miniTurboCharges > 0 && state.miniTurboWindow > 0 && state.miniTurboLockout <= 0;
    const onStraight = Math.abs(angleErr) < 0.22;
    const fireNitro =
      state.nitroTanks >= 1 &&
      state.nitroRemaining <= 0.5 &&
      (onStraight || mtReady);

    stepCarPhysics(
      state,
      {
        throttle: true,
        throttlePressed: mtReady,
        brake: false,
        steer,
        drift,
        nitroPressed: fireNitro,
        miniTurboPressed: mtReady,
      },
      tuning,
      projectFn,
      FIXED_DT,
    );

    const kmh = state.speed * 3.6;
    if (kmh > maxKmh) maxKmh = kmh;

    const s = track.samples[state.splineIndex].s;
    const lapRes = updateLapTracker(tracker, s, Math.round(raceTimeSec * 1000));
    if (lapRes.raceFinished) {
      return {
        totalTimeMs: Math.round(raceTimeSec * 1000),
        lapTimesMs: tracker.lapTimesMs,
        maxKmh,
      };
    }
  }

  return {
    totalTimeMs: Math.round(raceTimeSec * 1000),
    lapTimesMs: tracker.lapTimesMs,
    maxKmh,
  };
}
