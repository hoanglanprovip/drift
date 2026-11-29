import type {
  BoostDisplayTier,
  CarPhysicsState,
  HandlingTuning,
  InputState,
  TrackProjection,
} from '../types/game';

export const FIXED_DT = 1 / 60;
export const CAR_HALF_WIDTH = 0.95;

export const SPEED_CAPS = {
  base: 60.0,
  startBoost: 71.0,
  miniTurbo: 70.5,
  n2o: 77.5,
  cw: 82.0,
  cww: 86.0,
} as const;

export const BOOST_DURATIONS = {
  startBoost: 1.1,
  miniTurbo: 0.68,
  n2o: 3.0,
  cwwBonus: 0.25,
  n2oUpgradeWindow: 0.55,
  cwExtendWindow: 0.65,
  recentMtGrace: 0.5,
  n2oCooldown: 1.25,
  n2oSpamPenalty: 0.45,
} as const;

export interface PhysicsEvents {
  wallHitSeverity: 'none' | 'graze' | 'medium' | 'hard';
  wallHitPoint: { x: number; z: number } | null;
  triggeredBoost: BoostDisplayTier;
  driftJustExited: boolean;
  nitroBlockedByCooldown: boolean;
}

const DEG_TO_RAD = Math.PI / 180;
const MIN_DRIFT_ENTRY_SPEED = 22.0;
const MIN_DRIFT_HOLD_SPEED = 14.0;
const MIN_MT_DURATION = 0.42;
const DOUBLE_MT_DURATION = 1.05;
const MIN_MT_PEAK_SLIP = 17 * DEG_TO_RAD;
const MAX_SLIP_RAD = 48 * DEG_TO_RAD;
const EXIT_SETTLE_SLIP = 3 * DEG_TO_RAD;
const MT_WINDOW_SEC = 0.85;
const MT_SECOND_WINDOW_SEC = 0.65;
const MT_LOCKOUT_SEC = 0.15;
const START_BOOST_WINDOW_SEC = 0.35;

export function wrapAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function moveToward(current: number, target: number, maxDelta: number): number {
  if (Math.abs(target - current) <= maxDelta) return target;
  return current + Math.sign(target - current) * maxDelta;
}

export function createInitialPhysicsState(spawn: {
  x: number;
  y: number;
  z: number;
  heading: number;
  splineIndex?: number;
}): CarPhysicsState {
  const h = wrapAngle(spawn.heading);
  return {
    x: spawn.x,
    y: spawn.y,
    z: spawn.z,
    vy: 0,
    heading: h,
    moveAngle: h,
    slipAngle: 0,
    speed: 0,
    driftState: 'GRIP',
    driftDir: 0,
    driftDuration: 0,
    peakSlipAngle: 0,
    driftClean: true,
    counterSteerTimer: 0,
    driftLockUntilRelease: false,
    nitroCharge: 0,
    nitroTanks: 0,
    nitroRemaining: 0,
    nitroCooldown: 0,
    nitroTier: 'NONE',
    nitroUpgradeWindow: 0,
    miniTurboCharges: 0,
    miniTurboWindow: 0,
    miniTurboLockout: 0,
    miniTurboRemaining: 0,
    recentMiniTurboTimer: 0,
    startBoostRemaining: 0,
    splineIndex: spawn.splineIndex ?? 0,
    lateralOffset: 0,
    trackBank: 0,
    wheelSpinRad: 0,
    steerVisualRad: 0,
    braking: false,
  };
}

export function tryTriggerStartBoost(state: CarPhysicsState, timeSinceGoSec: number): boolean {
  if (timeSinceGoSec < 0 || timeSinceGoSec > START_BOOST_WINDOW_SEC) {
    return false;
  }
  if (state.startBoostRemaining > 0) {
    return false;
  }
  state.startBoostRemaining = BOOST_DURATIONS.startBoost;
  return true;
}

export function getActiveBoostTier(state: CarPhysicsState): BoostDisplayTier {
  if (state.nitroRemaining > 0) {
    if (state.nitroTier === 'CWW') return 'cww';
    if (state.nitroTier === 'CW') return 'cw';
    if (state.nitroTier === 'N2O') return 'n2o';
  }
  if (state.startBoostRemaining > 0) return 'start';
  if (state.miniTurboRemaining > 0) return 'mini';
  return 'none';
}

export function getActiveSpeedCap(state: CarPhysicsState): number {
  let cap: number = SPEED_CAPS.base;
  if (state.startBoostRemaining > 0) {
    cap = Math.max(cap, SPEED_CAPS.startBoost);
  }
  if (state.miniTurboRemaining > 0) {
    cap = Math.max(cap, SPEED_CAPS.miniTurbo);
  }
  if (state.nitroRemaining > 0) {
    if (state.nitroTier === 'N2O') cap = Math.max(cap, SPEED_CAPS.n2o);
    else if (state.nitroTier === 'CW') cap = Math.max(cap, SPEED_CAPS.cw);
    else if (state.nitroTier === 'CWW') cap = Math.max(cap, SPEED_CAPS.cww);
  }
  return cap;
}

function getBoostAccelMultiplier(state: CarPhysicsState): number {
  let mult = 1.0;
  if (state.miniTurboRemaining > 0) mult = Math.max(mult, 1.7);
  if (state.startBoostRemaining > 0) mult = Math.max(mult, 1.75);
  if (state.nitroRemaining > 0) {
    if (state.nitroTier === 'N2O') mult = Math.max(mult, 1.95);
    else if (state.nitroTier === 'CW') mult = Math.max(mult, 2.15);
    else if (state.nitroTier === 'CWW') mult = Math.max(mult, 2.35);
  }
  return mult;
}

function finishDrift(state: CarPhysicsState, events: PhysicsEvents): void {
  state.driftState = 'EXIT_RECOVERY';
  events.driftJustExited = true;
  if (
    state.driftClean &&
    state.driftDuration >= MIN_MT_DURATION &&
    state.peakSlipAngle >= MIN_MT_PEAK_SLIP
  ) {
    state.miniTurboCharges = state.driftDuration >= DOUBLE_MT_DURATION ? 2 : 1;
    state.miniTurboWindow = MT_WINDOW_SEC;
    state.miniTurboLockout = 0;
  }
  state.driftDuration = 0;
  state.peakSlipAngle = 0;
  state.counterSteerTimer = 0;
}

export function stepCarPhysics(
  state: CarPhysicsState,
  input: InputState,
  tuning: HandlingTuning,
  projectFn: (x: number, z: number, hintIdx: number) => TrackProjection,
  dt = FIXED_DT,
): PhysicsEvents {
  const events: PhysicsEvents = {
    wallHitSeverity: 'none',
    wallHitPoint: null,
    triggeredBoost: 'none',
    driftJustExited: false,
    nitroBlockedByCooldown: false,
  };

  const driftSensFactor = 1 + clamp(tuning.driftSensitivity, -1, 1) * 0.18;
  const counterSnapFactor = 1 + clamp(tuning.counterSteerSnap, -1, 1) * 0.2;
  const tightFactor = 1 + clamp(tuning.driftTightness, -1, 1) * 0.15;

  // 1. Tick active boost & prompt timers
  state.startBoostRemaining = Math.max(0, state.startBoostRemaining - dt);
  state.miniTurboRemaining = Math.max(0, state.miniTurboRemaining - dt);
  state.recentMiniTurboTimer = Math.max(0, state.recentMiniTurboTimer - dt);
  state.miniTurboLockout = Math.max(0, state.miniTurboLockout - dt);

  if (state.miniTurboWindow > 0) {
    state.miniTurboWindow = Math.max(0, state.miniTurboWindow - dt);
    if (state.miniTurboWindow === 0) {
      state.miniTurboCharges = 0;
    }
  }

  if (state.nitroRemaining > 0) {
    state.nitroRemaining = Math.max(0, state.nitroRemaining - dt);
    state.nitroUpgradeWindow = Math.max(0, state.nitroUpgradeWindow - dt);
    if (state.nitroRemaining === 0) {
      state.nitroTier = 'NONE';
      state.nitroUpgradeWindow = 0;
      state.nitroCooldown = Math.max(state.nitroCooldown, BOOST_DURATIONS.n2oCooldown);
    }
  } else {
    state.nitroTier = 'NONE';
    state.nitroUpgradeWindow = 0;
    state.nitroCooldown = Math.max(0, state.nitroCooldown - dt);
  }

  // 2. Layered N2O + Mini-Turbo + CW / CWW activation with anti-spam Space cooldown
  if (input.nitroPressed) {
    if (state.nitroTanks >= 1 && state.nitroRemaining <= 0 && state.nitroCooldown <= 0) {
      state.nitroTanks -= 1;
      state.nitroRemaining = BOOST_DURATIONS.n2o;
      if (state.recentMiniTurboTimer > 0) {
        state.nitroTier = 'CW';
        state.nitroUpgradeWindow = BOOST_DURATIONS.cwExtendWindow;
        events.triggeredBoost = 'cw';
      } else {
        state.nitroTier = 'N2O';
        state.nitroUpgradeWindow = BOOST_DURATIONS.n2oUpgradeWindow;
        events.triggeredBoost = 'n2o';
      }
    } else {
      // Anti-spam lockout: mashing Space while active, on cooldown, or empty resets a 0.45s lockout
      const hadActiveOrCooldown = state.nitroRemaining > 0 || state.nitroCooldown > 0;
      state.nitroCooldown = Math.max(state.nitroCooldown, BOOST_DURATIONS.n2oSpamPenalty);
      if (hadActiveOrCooldown && state.nitroTanks >= 1) {
        events.nitroBlockedByCooldown = true;
      }
    }
  }

  const mtTriggerPressed = input.throttlePressed || input.miniTurboPressed;
  if (
    mtTriggerPressed &&
    state.miniTurboCharges > 0 &&
    state.miniTurboWindow > 0 &&
    state.miniTurboLockout <= 0
  ) {
    state.miniTurboCharges -= 1;
    state.miniTurboRemaining = BOOST_DURATIONS.miniTurbo;
    state.recentMiniTurboTimer = BOOST_DURATIONS.recentMtGrace;

    if (state.miniTurboCharges > 0) {
      state.miniTurboLockout = MT_LOCKOUT_SEC;
      state.miniTurboWindow = MT_SECOND_WINDOW_SEC + MT_LOCKOUT_SEC;
    } else {
      state.miniTurboWindow = 0;
    }

    if (state.nitroRemaining > 0 && state.nitroUpgradeWindow > 0 && state.nitroTier === 'N2O') {
      state.nitroTier = 'CW';
      state.nitroUpgradeWindow = BOOST_DURATIONS.cwExtendWindow;
      events.triggeredBoost = 'cw';
    } else if (
      state.nitroRemaining > 0 &&
      state.nitroUpgradeWindow > 0 &&
      state.nitroTier === 'CW'
    ) {
      state.nitroTier = 'CWW';
      state.nitroRemaining = Math.min(
        BOOST_DURATIONS.n2o,
        state.nitroRemaining + BOOST_DURATIONS.cwwBonus,
      );
      state.nitroUpgradeWindow = 0;
      events.triggeredBoost = 'cww';
    } else if (events.triggeredBoost === 'none') {
      events.triggeredBoost = 'mini';
    }
  }

  // 3. Drift state transitions & steering kinematics
  const steer = input.steer;
  if (!input.drift) {
    state.driftLockUntilRelease = false;
  }

  if (state.driftState !== 'DRIFTING') {
    if (
      input.drift &&
      !state.driftLockUntilRelease &&
      steer !== 0 &&
      state.speed >= MIN_DRIFT_ENTRY_SPEED
    ) {
      state.driftState = 'DRIFTING';
      state.driftDir = steer;
      state.driftDuration = 0;
      state.peakSlipAngle = 0;
      state.driftClean = true;
      state.counterSteerTimer = 0;
      // Snappy ZingSpeed entry kick
      const kick = -steer * 0.24 * driftSensFactor;
      if (Math.sign(state.slipAngle) !== Math.sign(kick)) {
        state.slipAngle = kick;
      } else {
        state.slipAngle = clamp(state.slipAngle + kick * 0.5, -MAX_SLIP_RAD, MAX_SLIP_RAD);
      }
    }
  }

  if (state.driftState === 'DRIFTING') {
    state.driftDuration += dt;
    const isCounterSteer = steer === -state.driftDir;
    const isSteerInto = steer === state.driftDir;

    if (isCounterSteer) {
      state.counterSteerTimer += dt;
    } else {
      state.counterSteerTimer = Math.max(0, state.counterSteerTimer - dt * 2);
    }

    // Desired slip angle magnitude in ZingSpeed sweet spot (26-48 deg)
    let targetSlipMag: number;
    if (isSteerInto) {
      targetSlipMag = Math.min(MAX_SLIP_RAD, 0.72 * (0.92 + 0.1 * tightFactor));
    } else if (isCounterSteer) {
      targetSlipMag = 0.34;
    } else {
      targetSlipMag = 0.56;
    }

    const targetSlip = -state.driftDir * targetSlipMag;
    const slipRate = (isCounterSteer ? 7.5 : 10.5) * driftSensFactor;
    state.slipAngle = moveToward(state.slipAngle, targetSlip, slipRate * dt);
    state.peakSlipAngle = Math.max(state.peakSlipAngle, Math.abs(state.slipAngle));

    // Carve arc smoothly toward driftDir
    let driftTurnRate: number;
    if (isSteerInto) {
      driftTurnRate = 1.78 * tightFactor;
    } else if (isCounterSteer) {
      driftTurnRate = 0.55;
    } else {
      driftTurnRate = 1.22 * tightFactor;
    }
    const speedTurnScale = clamp(state.speed / 45, 0.45, 1.15);
    state.moveAngle = wrapAngle(state.moveAngle - state.driftDir * driftTurnRate * speedTurnScale * dt);
    state.heading = wrapAngle(state.moveAngle + state.slipAngle);

    // Charge N2O proportional to slip angle and speed
    const chargeRate =
      clamp(Math.abs(state.slipAngle) / 0.65, 0.35, 1.35) *
      clamp(state.speed / 55, 0.35, 1.35) *
      0.54;
    state.nitroCharge += chargeRate * dt;
    while (state.nitroCharge >= 1.0 && state.nitroTanks < 2) {
      state.nitroTanks += 1;
      state.nitroCharge -= 1.0;
    }
    if (state.nitroTanks >= 2 && state.nitroCharge > 1.0) {
      state.nitroCharge = 1.0;
    }

    // Exit drift condition
    if (!input.drift || state.counterSteerTimer >= 0.14 || state.speed < MIN_DRIFT_HOLD_SPEED) {
      if (input.drift && state.counterSteerTimer >= 0.14) {
        state.driftLockUntilRelease = true;
      }
      finishDrift(state, events);
    }
  } else {
    // GRIP or EXIT_RECOVERY
    const speedFactor = clamp(Math.abs(state.speed) / 20, 0.25, 1.0);
    const highSpeedTighten = clamp(1.05 - Math.abs(state.speed) / 170, 0.62, 1.0);
    const gripTurnRate = 1.55 * speedFactor * highSpeedTighten;
    const reverseSign = state.speed < -0.5 ? -1 : 1;

    if (steer !== 0 && Math.abs(state.speed) > 0.3) {
      state.moveAngle = wrapAngle(state.moveAngle - steer * reverseSign * gripTurnRate * dt);
    }

    if (state.driftState === 'EXIT_RECOVERY') {
      const counterBoost = steer !== 0 && steer === -state.driftDir ? 5.5 : 0;
      const recoveryRate = (9.5 + counterBoost) * counterSnapFactor;
      state.slipAngle = moveToward(state.slipAngle, 0, recoveryRate * dt);
      if (Math.abs(state.slipAngle) < EXIT_SETTLE_SLIP) {
        state.slipAngle = 0;
        state.driftState = 'GRIP';
        state.driftDir = 0;
      }
    } else {
      state.slipAngle = moveToward(state.slipAngle, 0, 12.0 * dt);
    }

    state.heading = wrapAngle(state.moveAngle + state.slipAngle);
  }

  // 4. Longitudinal acceleration, drift retention & braking
  const activeCap = getActiveSpeedCap(state);
  const boostMult = getBoostAccelMultiplier(state);
  const isBoosted = boostMult > 1.0;
  let effectiveCap = activeCap;

  if (state.driftState === 'DRIFTING') {
    const slipNorm = clamp(Math.abs(state.slipAngle) / MAX_SLIP_RAD, 0, 1);
    const tightnessDrag = clamp(tuning.driftTightness, -1, 1) * 0.012;
    effectiveCap = activeCap * (0.945 - 0.03 * slipNorm - tightnessDrag);
  } else if (steer !== 0 && state.speed > 35 && !isBoosted) {
    // Mild grip-turn scrub so drifting sharp corners beats gripping
    effectiveCap = activeCap * 0.965;
  }

  state.braking = false;
  if (input.brake) {
    state.braking = true;
    if (state.speed > 1.0) {
      state.speed = Math.max(0, state.speed - 38.0 * dt);
    } else {
      state.speed = Math.max(-18.0, state.speed - 16.0 * dt);
    }
  } else if (input.throttle || isBoosted) {
    if (state.speed < effectiveCap) {
      const lowSpeedPunch = state.speed < 25 ? 1.25 : 1.0;
      const accel = 24.5 * boostMult * lowSpeedPunch;
      state.speed = Math.min(effectiveCap, state.speed + accel * dt);
    } else if (state.speed > effectiveCap) {
      // Smooth carry-over decay after boost expires or on drift entry
      const decay = state.driftState === 'DRIFTING' ? 9.0 : 14.0;
      state.speed = Math.max(effectiveCap, state.speed - decay * dt);
    }
  } else {
    // Natural coasting drag
    state.speed = moveToward(state.speed, 0, 11.5 * dt);
  }

  // 5. Integrate horizontal position & project onto track spline
  const vx = Math.sin(state.moveAngle) * state.speed;
  const vz = Math.cos(state.moveAngle) * state.speed;
  const nextX = state.x + vx * dt;
  const nextZ = state.z + vz * dt;

  const proj = projectFn(nextX, nextZ, state.splineIndex);
  state.splineIndex = proj.index;
  state.trackBank = proj.bank;

  const maxLateral = Math.max(1.0, proj.halfWidth - CAR_HALF_WIDTH);
  if (Math.abs(proj.lateralOffset) > maxLateral) {
    const side = Math.sign(proj.lateralOffset);
    const clampedLat = side * maxLateral;
    state.x = proj.x + proj.rx * clampedLat;
    state.z = proj.z + proj.rz * clampedLat;
    state.lateralOffset = clampedLat;

    // Align smoothly along track tangent in the car's general travel direction
    const forwardTangentAngle = Math.atan2(proj.tx, proj.tz);
    const diffForward = wrapAngle(state.moveAngle - forwardTangentAngle);
    const facingForward = Math.abs(diffForward) <= Math.PI / 2;
    const tangentAngle = facingForward
      ? forwardTangentAngle
      : wrapAngle(forwardTangentAngle + Math.PI);
    const impactAngle = Math.abs(wrapAngle(state.moveAngle - tangentAngle));

    // Orient inward rebound away from the barrier regardless of forward/reverse or 180-deg heading
    const movingForward = state.speed >= 0;
    const inwardSign = facingForward === movingForward ? side : -side;
    const inwardNudge = inwardSign * 0.065; // ~3.7 deg gentle separation off barrier
    state.moveAngle = wrapAngle(tangentAngle + inwardNudge);
    state.slipAngle *= 0.35;
    state.heading = wrapAngle(state.moveAngle + state.slipAngle);

    events.wallHitPoint = { x: state.x, z: state.z };

    if (impactAngle > 40 * DEG_TO_RAD) {
      events.wallHitSeverity = 'hard';
      state.speed *= 0.62;
      state.driftClean = false;
      state.nitroCharge = 0; // Stored full tanks NEVER lost
      if (state.driftState === 'DRIFTING') {
        state.driftState = 'EXIT_RECOVERY';
        state.driftDuration = 0;
        state.peakSlipAngle = 0;
      }
    } else if (impactAngle >= 18 * DEG_TO_RAD) {
      events.wallHitSeverity = 'medium';
      state.speed *= 0.78;
      state.driftClean = false;
      state.nitroCharge *= 0.65;
    } else {
      events.wallHitSeverity = 'graze';
      state.speed *= 0.94;
    }
  } else {
    state.x = nextX;
    state.z = nextZ;
    state.lateralOffset = proj.lateralOffset;
  }

  // 6. Track surface vertical tracking with mild crest gravity
  const groundY = proj.y + state.lateralOffset * Math.sin(proj.bank);
  if (state.y > groundY + 0.05) {
    state.vy -= 26.0 * dt;
    state.y += state.vy * dt;
    if (state.y <= groundY) {
      state.y = groundY;
      state.vy = 0;
    }
  } else {
    state.y = groundY;
    state.vy = 0;
  }

  // 7. Wheel & visual steering state
  state.wheelSpinRad = (state.wheelSpinRad + (state.speed / 0.33) * dt) % (Math.PI * 2);
  const targetSteerVisual =
    state.driftState === 'DRIFTING'
      ? clamp(-state.slipAngle * 0.55 - steer * 0.25, -0.52, 0.52)
      : -steer * 0.38;
  state.steerVisualRad = moveToward(state.steerVisualRad, targetSteerVisual, 5.5 * dt);

  return events;
}
