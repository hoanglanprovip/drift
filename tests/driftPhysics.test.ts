import { describe, expect, it } from 'vitest';
import {
  FIXED_DT,
  SPEED_CAPS,
  createInitialPhysicsState,
  getActiveSpeedCap,
  stepCarPhysics,
  tryTriggerStartBoost,
  wrapAngle,
} from '../src/physics/driftPhysics';
import type { CarPhysicsState, HandlingTuning, InputState, TrackProjection } from '../src/types/game';

const NEUTRAL_TUNING: HandlingTuning = {
  driftSensitivity: 0,
  counterSteerSnap: 0,
  driftTightness: 0,
};

function makeInput(overrides: Partial<InputState> = {}): InputState {
  return {
    throttle: true,
    throttlePressed: false,
    brake: false,
    steer: 0,
    drift: false,
    nitroPressed: false,
    miniTurboPressed: false,
    ...overrides,
  };
}

/** Infinite straight track heading along +Z (x=0 centerline, width=16m, right = -X). */
function straightTrackProject(halfWidth = 8) {
  return (x: number, z: number): TrackProjection => ({
    index: 0,
    s: 0,
    x: 0,
    y: 0,
    z,
    tx: 0,
    tz: 1,
    rx: -1,
    rz: 0,
    lateralOffset: -x,
    halfWidth,
    bank: 0,
    distSq: x * x,
  });
}

/** Wide open arena projection so drift arcs never touch walls during pure drift tests. */
const openArenaProject = straightTrackProject(500);

function stepMany(
  state: CarPhysicsState,
  steps: number,
  inputFn: (i: number) => InputState,
  tuning = NEUTRAL_TUNING,
  projectFn = openArenaProject,
) {
  let lastEvents = stepCarPhysics(state, inputFn(0), tuning, projectFn, FIXED_DT);
  for (let i = 1; i < steps; i++) {
    lastEvents = stepCarPhysics(state, inputFn(i), tuning, projectFn, FIXED_DT);
  }
  return lastEvents;
}

describe('driftPhysics', () => {
  it('accelerates cleanly to base cruise cap (60.0 m/s) regardless of handling slider extremes', () => {
    const configs: HandlingTuning[] = [
      { driftSensitivity: -1, counterSteerSnap: -1, driftTightness: -1 },
      { driftSensitivity: 0, counterSteerSnap: 0, driftTightness: 0 },
      { driftSensitivity: 1, counterSteerSnap: 1, driftTightness: 1 },
    ];

    const finalSpeeds = configs.map((tuning) => {
      const state = createInitialPhysicsState({ x: 0, y: 0, z: 0, heading: 0 });
      stepMany(state, 360, () => makeInput({ throttle: true }), tuning);
      return state.speed;
    });

    for (const s of finalSpeeds) {
      expect(s).toBeGreaterThan(59.4);
      expect(s).toBeLessThanOrEqual(SPEED_CAPS.base + 0.01);
    }
    expect(Math.abs(finalSpeeds[0] - finalSpeeds[2])).toBeLessThan(0.05);
  });

  it('requires speed >= 22 m/s to enter drift and stays finite/NaN-free when reversing', () => {
    const state = createInitialPhysicsState({ x: 0, y: 0, z: 0, heading: 0 });
    state.speed = 15;
    stepMany(state, 20, () => makeInput({ throttle: false, steer: 1, drift: true }));
    expect(state.driftState).toBe('GRIP');

    stepMany(state, 90, () => makeInput({ throttle: false, brake: true, steer: -1, drift: true }));
    expect(Number.isFinite(state.x)).toBe(true);
    expect(Number.isFinite(state.z)).toBe(true);
    expect(Number.isFinite(state.speed)).toBe(true);
    expect(state.speed).toBeLessThan(0);
    expect(state.driftState).toBe('GRIP');
  });

  it('builds controlled slipAngle (26-48 deg), retains >= 88% cruise momentum, and caps N2O at 2 stored tanks + 1.0 partial charge', () => {
    const state = createInitialPhysicsState({ x: 0, y: 0, z: 0, heading: 0 });
    state.speed = SPEED_CAPS.base;

    stepMany(state, 40, () => makeInput({ throttle: true, steer: 1, drift: true }));
    expect(state.driftState).toBe('DRIFTING');
    const slipDeg = Math.abs((state.slipAngle * 180) / Math.PI);
    expect(slipDeg).toBeGreaterThanOrEqual(24);
    expect(slipDeg).toBeLessThanOrEqual(50);
    expect(state.speed).toBeGreaterThanOrEqual(SPEED_CAPS.base * 0.88);

    // Hold drift long enough to over-fill 2 tanks + partial charge
    stepMany(state, 420, () => makeInput({ throttle: true, steer: 1, drift: true }));
    expect(state.nitroTanks).toBe(2);
    expect(state.nitroCharge).toBeLessThanOrEqual(1.0);
    expect(state.nitroCharge).toBeGreaterThan(0.95);
  });

  it('grants 1 Mini-Turbo for short clean drift (0.55s) and Double Mini-Turbo (2 charges with 0.15s lockout) for long drift (>= 1.05s)', () => {
    // Short drift: ~0.55s (33 steps)
    const shortState = createInitialPhysicsState({ x: 0, y: 0, z: 0, heading: 0 });
    shortState.speed = 55;
    stepMany(shortState, 34, () => makeInput({ throttle: true, steer: -1, drift: true }));
    const exitShort = stepCarPhysics(
      shortState,
      makeInput({ throttle: true, steer: 0, drift: false }),
      NEUTRAL_TUNING,
      openArenaProject,
    );
    expect(exitShort.driftJustExited).toBe(true);
    expect(shortState.miniTurboCharges).toBe(1);
    expect(shortState.miniTurboWindow).toBeGreaterThan(0.8);

    // Long drift: ~1.15s (70 steps)
    const longState = createInitialPhysicsState({ x: 0, y: 0, z: 0, heading: 0 });
    longState.speed = 55;
    stepMany(longState, 70, () => makeInput({ throttle: true, steer: 1, drift: true }));
    stepCarPhysics(
      longState,
      makeInput({ throttle: true, steer: 0, drift: false }),
      NEUTRAL_TUNING,
      openArenaProject,
    );
    expect(longState.miniTurboCharges).toBe(2);

    // Fire 1st MT -> leaves 1 charge with 0.15s lockout
    const mt1 = stepCarPhysics(
      longState,
      makeInput({ throttle: true, throttlePressed: true }),
      NEUTRAL_TUNING,
      openArenaProject,
    );
    expect(mt1.triggeredBoost).toBe('mini');
    expect(longState.miniTurboCharges).toBe(1);
    expect(longState.miniTurboLockout).toBeGreaterThan(0.1);

    // Immediate next frame tap is blocked by lockout
    const blocked = stepCarPhysics(
      longState,
      makeInput({ throttle: true, throttlePressed: true }),
      NEUTRAL_TUNING,
      openArenaProject,
    );
    expect(blocked.triggeredBoost).toBe('none');
    expect(longState.miniTurboCharges).toBe(1);

    // After 0.16s (10 steps), 2nd MT fires cleanly
    stepMany(longState, 10, () => makeInput({ throttle: true }));
    const mt2 = stepCarPhysics(
      longState,
      makeInput({ throttle: true, miniTurboPressed: true }),
      NEUTRAL_TUNING,
      openArenaProject,
    );
    expect(mt2.triggeredBoost).toBe('mini');
    expect(longState.miniTurboCharges).toBe(0);
  });

  it('does NOT auto-fire Mini-Turbo while W stays continuously held; fires on rising-edge W or E/X', () => {
    const state = createInitialPhysicsState({ x: 0, y: 0, z: 0, heading: 0 });
    state.speed = 55;
    stepMany(state, 36, () => makeInput({ throttle: true, steer: 1, drift: true }));
    // Release drift while keeping throttle continuously held (throttlePressed: false)
    stepMany(state, 10, () => makeInput({ throttle: true, throttlePressed: false, drift: false }));
    expect(state.miniTurboRemaining).toBe(0);
    expect(state.miniTurboCharges).toBe(1);

    // Rising-edge W tap fires Mini-Turbo and boosts cap to 70.5 m/s
    const ev = stepCarPhysics(
      state,
      makeInput({ throttle: true, throttlePressed: true }),
      NEUTRAL_TUNING,
      openArenaProject,
    );
    expect(ev.triggeredBoost).toBe('mini');
    expect(getActiveSpeedCap(state)).toBeCloseTo(SPEED_CAPS.miniTurbo, 2);
  });

  it('prevents Space-bar spamming via full-burn + 1.25s cooldown and extends 0.45s lockout on premature mashing', () => {
    const state = createInitialPhysicsState({ x: 0, y: 0, z: 0, heading: 0 });
    state.speed = 58;
    state.nitroTanks = 2;

    const first = stepCarPhysics(
      state,
      makeInput({ nitroPressed: true }),
      NEUTRAL_TUNING,
      openArenaProject,
    );
    expect(first.triggeredBoost).toBe('n2o');
    expect(state.nitroTanks).toBe(1);
    expect(state.nitroRemaining).toBeGreaterThan(2.95);
    expect(getActiveSpeedCap(state)).toBeCloseTo(SPEED_CAPS.n2o, 2);

    // Mashing Space mid-burn must NOT consume tank 2 and flags nitroBlockedByCooldown
    const midBurnSpam = stepCarPhysics(
      state,
      makeInput({ nitroPressed: true }),
      NEUTRAL_TUNING,
      openArenaProject,
    );
    expect(midBurnSpam.triggeredBoost).toBe('none');
    expect(midBurnSpam.nitroBlockedByCooldown).toBe(true);
    expect(state.nitroTanks).toBe(1);

    // Let full 3.0s burn finish (180 steps) -> enters 1.25s post-burn cooldown
    stepMany(state, 180, () => makeInput({ throttle: true }));
    expect(state.nitroRemaining).toBe(0);
    expect(state.nitroCooldown).toBeGreaterThan(1.1);

    // Spamming Space near end of cooldown (after 1.0s = 60 steps, ~0.25s left) resets lockout to >= 0.45s!
    stepMany(state, 60, () => makeInput({ throttle: true }));
    const cooldownSpam = stepCarPhysics(
      state,
      makeInput({ nitroPressed: true }),
      NEUTRAL_TUNING,
      openArenaProject,
    );
    expect(cooldownSpam.triggeredBoost).toBe('none');
    expect(cooldownSpam.nitroBlockedByCooldown).toBe(true);
    expect(state.nitroCooldown).toBeGreaterThanOrEqual(0.44);

    // Pause mashing for 0.50s (30 steps) so cooldown reaches 0, then single Space press cleanly fires tank 2!
    stepMany(state, 30, () => makeInput({ throttle: true }));
    expect(state.nitroCooldown).toBe(0);
    const cleanSecond = stepCarPhysics(
      state,
      makeInput({ nitroPressed: true }),
      NEUTRAL_TUNING,
      openArenaProject,
    );
    expect(cleanSecond.triggeredBoost).toBe('n2o');
    expect(state.nitroTanks).toBe(0);
    expect(state.nitroRemaining).toBeGreaterThan(2.95);
  });

  it('executes exact CW (82 m/s) and CWW/WCW (86 m/s) combos without shortening N2O or allowing late-tank extension exploits', () => {
    // Path 1: C -> W -> W (classic CWW)
    const cww = createInitialPhysicsState({ x: 0, y: 0, z: 0, heading: 0 });
    cww.speed = 60;
    cww.nitroTanks = 1;
    cww.miniTurboCharges = 2;
    cww.miniTurboWindow = 0.85;

    stepCarPhysics(cww, makeInput({ nitroPressed: true }), NEUTRAL_TUNING, openArenaProject);
    expect(cww.nitroTier).toBe('N2O');

    const cwEv = stepCarPhysics(
      cww,
      makeInput({ throttlePressed: true }),
      NEUTRAL_TUNING,
      openArenaProject,
    );
    expect(cwEv.triggeredBoost).toBe('cw');
    expect(cww.nitroTier).toBe('CW');
    expect(getActiveSpeedCap(cww)).toBeCloseTo(SPEED_CAPS.cw, 2);
    expect(cww.nitroRemaining).toBeGreaterThan(2.9);

    // Wait out 0.15s MT lockout then fire 2nd MT -> CWW MAX!
    stepMany(cww, 10, () => makeInput({ throttle: true }));
    const cwwEv = stepCarPhysics(
      cww,
      makeInput({ throttlePressed: true }),
      NEUTRAL_TUNING,
      openArenaProject,
    );
    expect(cwwEv.triggeredBoost).toBe('cww');
    expect(cww.nitroTier).toBe('CWW');
    expect(getActiveSpeedCap(cww)).toBeCloseTo(SPEED_CAPS.cww, 2);
    expect(cww.nitroRemaining).toBeLessThanOrEqual(3.0);

    // Path 2: W -> C -> W (classic WCW)
    const wcw = createInitialPhysicsState({ x: 0, y: 0, z: 0, heading: 0 });
    wcw.speed = 60;
    wcw.nitroTanks = 1;
    wcw.miniTurboCharges = 2;
    wcw.miniTurboWindow = 0.85;

    stepCarPhysics(wcw, makeInput({ throttlePressed: true }), NEUTRAL_TUNING, openArenaProject);
    const wcEv = stepCarPhysics(
      wcw,
      makeInput({ nitroPressed: true }),
      NEUTRAL_TUNING,
      openArenaProject,
    );
    expect(wcEv.triggeredBoost).toBe('cw');
    expect(wcw.nitroTier).toBe('CW');

    stepMany(wcw, 10, () => makeInput({ throttle: true }));
    const wcwEv = stepCarPhysics(
      wcw,
      makeInput({ throttlePressed: true }),
      NEUTRAL_TUNING,
      openArenaProject,
    );
    expect(wcwEv.triggeredBoost).toBe('cww');
    expect(wcw.nitroTier).toBe('CWW');

    // Anti-exploit: late MT at t = 2.6s of N2O must NOT upgrade or extend expiring N2O into CWW
    const late = createInitialPhysicsState({ x: 0, y: 0, z: 0, heading: 0 });
    late.speed = 60;
    late.nitroTanks = 1;
    stepCarPhysics(late, makeInput({ nitroPressed: true }), NEUTRAL_TUNING, openArenaProject);
    stepMany(late, 150, () => makeInput({ throttle: true })); // 2.5s elapsed -> 0.5s left, upgrade window long expired
    late.miniTurboCharges = 1;
    late.miniTurboWindow = 0.85;
    const lateEv = stepCarPhysics(
      late,
      makeInput({ throttlePressed: true }),
      NEUTRAL_TUNING,
      openArenaProject,
    );
    expect(lateEv.triggeredBoost).toBe('mini');
    expect(late.nitroTier).toBe('N2O');
    expect(late.nitroRemaining).toBeLessThan(0.6);
  });

  it('triggers Start Boost only inside 0.35s GO window', () => {
    const lateState = createInitialPhysicsState({ x: 0, y: 0, z: 0, heading: 0 });
    expect(tryTriggerStartBoost(lateState, 0.4)).toBe(false);
    expect(lateState.startBoostRemaining).toBe(0);

    const goodState = createInitialPhysicsState({ x: 0, y: 0, z: 0, heading: 0 });
    expect(tryTriggerStartBoost(goodState, 0.18)).toBe(true);
    expect(goodState.startBoostRemaining).toBeCloseTo(1.1, 2);
    expect(getActiveSpeedCap(goodState)).toBeCloseTo(SPEED_CAPS.startBoost, 2);
  });

  it('clamps wall hits inside track halfWidth, drops speed & partial charge on hard slam, and preserves full stored N2O tanks', () => {
    const state = createInitialPhysicsState({ x: -7.2, y: 0, z: 0, heading: -0.9 });
    state.moveAngle = -0.9; // angled sharply (~51 deg) into right guardrail (x = -8)
    state.speed = 55;
    state.driftState = 'DRIFTING';
    state.driftDir = 1;
    state.driftClean = true;
    state.nitroTanks = 2;
    state.nitroCharge = 0.7;

    const events = stepCarPhysics(
      state,
      makeInput({ throttle: true, steer: 1, drift: true }),
      NEUTRAL_TUNING,
      straightTrackProject(8),
    );

    expect(events.wallHitSeverity).toBe('hard');
    expect(Math.abs(state.lateralOffset)).toBeLessThanOrEqual(8 - 0.95 + 0.01);
    expect(state.speed).toBeLessThan(40);
    expect(state.driftClean).toBe(false);
    expect(state.nitroCharge).toBe(0);
    expect(state.nitroTanks).toBe(2); // Stored full tanks NEVER lost!
    expect(Math.abs(wrapAngle(state.moveAngle))).toBeLessThan(0.25); // Sliding parallel to wall
  });

  it('does NOT immediately re-enter an opposite drift when counter-steer timer exits while Shift stays held', () => {
    const state = createInitialPhysicsState({ x: 0, y: 0, z: 0, heading: 0 });
    state.speed = 55;
    // Establish right drift (driftDir = +1)
    stepMany(state, 35, () => makeInput({ throttle: true, steer: 1, drift: true }));
    expect(state.driftState).toBe('DRIFTING');
    expect(state.driftDir).toBe(1);

    // Hold strong counter-steer (steer = -1) while keeping Shift held for 0.25s (15 steps)
    stepMany(state, 15, () => makeInput({ throttle: true, steer: -1, drift: true }));
    // Must exit cleanly into EXIT_RECOVERY / GRIP and NOT flip into a left (-1) drift until Shift is released
    expect(state.driftState).not.toBe('DRIFTING');

    // Releasing Shift and re-pressing Shift + steer=-1 cleanly starts a new left drift
    stepCarPhysics(state, makeInput({ throttle: true, steer: -1, drift: false }), NEUTRAL_TUNING, openArenaProject);
    stepCarPhysics(state, makeInput({ throttle: true, steer: -1, drift: true }), NEUTRAL_TUNING, openArenaProject);
    expect(state.driftState).toBe('DRIFTING');
    expect(state.driftDir).toBe(-1);
  });

  it('nudges wall rebounds AWAY from the barrier even when facing 180 deg opposite spline tangent or reversing', () => {
    // Facing 180 deg opposite (+Z track, car facing -Z = Math.PI) near right wall (x = -7.5, lat = +7.5)
    const opp = createInitialPhysicsState({ x: -7.5, y: 0, z: 0, heading: Math.PI + 0.35 });
    opp.moveAngle = wrapAngle(Math.PI + 0.35); // angled into x = -8 wall (sin(PI+0.35) < 0)
    opp.speed = 30;
    stepCarPhysics(opp, makeInput({ throttle: true }), NEUTRAL_TUNING, straightTrackProject(8));
    // Rebound velocity vx = sin(moveAngle) * speed must point toward centerline (+X > 0), NOT deeper into -X wall!
    expect(Math.sin(opp.moveAngle) * opp.speed).toBeGreaterThan(0);

    // Reversing (speed < 0) into right wall (x = -7.5, heading = +0.35 so backward moves toward -X)
    const rev = createInitialPhysicsState({ x: -7.5, y: 0, z: 0, heading: 0.35 });
    rev.moveAngle = 0.35;
    rev.speed = -12; // vx = sin(0.35)*(-12) < 0 -> pushes into x = -8 wall
    stepCarPhysics(rev, makeInput({ throttle: false, brake: true }), NEUTRAL_TUNING, straightTrackProject(8));
    // Rebound velocity vx = sin(moveAngle) * speed must move toward centerline (+X > 0), NOT back into -X wall!
    expect(Math.sin(rev.moveAngle) * rev.speed).toBeGreaterThan(0);
  });
});
