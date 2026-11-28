import { describe, expect, it, vi } from 'vitest';
import type { SoundEngine } from '../src/audio/soundEngine';
import { createDefaultCustomization } from '../src/cars/carCatalog';
import {
  RaceSessionController,
  simulateAutonomousRun,
} from '../src/race/raceSession';
import { MAP_DEFINITIONS, getMapDefinition } from '../src/tracks/maps';
import { buildTrackSpline } from '../src/tracks/splineTrack';
import type { InputState } from '../src/types/game';

const IDLE_INPUT: InputState = {
  throttle: false,
  throttlePressed: false,
  brake: false,
  steer: 0,
  drift: false,
  nitroPressed: false,
  miniTurboPressed: false,
};

const GAS_INPUT: InputState = {
  ...IDLE_INPUT,
  throttle: true,
};

describe('raceSession and empirical map calibration', () => {
  it('clamps tab-switch dt spikes (2.5s) to <= 0.05s and resets cleanly on restart', () => {
    const mapDef = getMapDefinition('ls-speedway');
    const track = buildTrackSpline(mapDef.controlPoints, 600);
    const custom = createDefaultCustomization('valkyrie-x');

    const session = new RaceSessionController({
      mapDef,
      track,
      carId: 'valkyrie-x',
      customization: custom,
      pbGhostFrames: null,
      headless: true,
    });

    // Advance past 2.7s countdown in normal 0.05s frames
    for (let i = 0; i < 60; i++) {
      session.stepFrame(0.05, IDLE_INPUT);
    }
    expect(session.getTelemetry().phase).toBe('racing');

    // Accelerate briefly then inject a massive 2.5s tab-switch dt spike
    for (let i = 0; i < 30; i++) {
      session.stepFrame(0.05, GAS_INPUT);
    }
    const timeBeforeSpike = session.getTelemetry().raceTimeMs;
    session.stepFrame(2.5, GAS_INPUT);
    const timeAfterSpike = session.getTelemetry().raceTimeMs;

    // Clamped dt <= 0.05s => race time advanced by at most 55ms (3 fixed 1/60s steps)
    expect(timeAfterSpike - timeBeforeSpike).toBeLessThanOrEqual(55);
    expect(Number.isFinite(session.getPhysicsState().x)).toBe(true);

    // Dirty boost/nitro state then restart -> everything resets cleanly
    session.getPhysicsState().nitroTanks = 2;
    session.getPhysicsState().nitroCharge = 0.85;
    session.restart();

    const afterReset = session.getTelemetry();
    expect(afterReset.phase).toBe('countdown');
    expect(afterReset.raceTimeMs).toBe(0);
    expect(afterReset.currentLap).toBe(1);
    expect(afterReset.nitroTanks).toBe(0);
    expect(afterReset.nitroCharge).toBe(0);
    expect(session.getRecordedGhostFrames()).toHaveLength(0);

    session.dispose();
  });

  it('completes all 6 Japanese maps cleanly in autonomous drift+boost runs with calibrated S/A/B medal targets', () => {
    for (const mapDef of MAP_DEFINITIONS) {
      const sim = simulateAutonomousRun(mapDef.id);
      expect(sim.lapTimesMs).toHaveLength(mapDef.laps);
      expect(sim.maxKmh, `${mapDef.id} should trigger boost above 250 km/h`).toBeGreaterThan(250);

      // Medal thresholds should be realistically calibrated around an autonomous clean drift run:
      // S requires beating a solid bot run by mastering CWW; A is near/above decent drift pace; B is forgiving
      expect(mapDef.medalTimesMs.S).toBeLessThan(mapDef.medalTimesMs.A);
      expect(mapDef.medalTimesMs.A).toBeLessThan(mapDef.medalTimesMs.B);
      expect(
        sim.totalTimeMs,
        `${mapDef.id} simulated run (${sim.totalTimeMs}ms) should be realistically within [0.75*S, 1.15*B] (S=${mapDef.medalTimesMs.S}, B=${mapDef.medalTimesMs.B})`,
      ).toBeGreaterThan(mapDef.medalTimesMs.S * 0.75);
      expect(
        sim.totalTimeMs,
        `${mapDef.id} simulated run (${sim.totalTimeMs}ms) should comfortably beat B medal (${mapDef.medalTimesMs.B}ms)`,
      ).toBeLessThanOrEqual(mapDef.medalTimesMs.B);
    }
  });

  it('starts countdown at 3 (never 4), silences audio on restart, aligns car bank roll with road, and prevents bogus reverse-start split deltas', () => {
    const mapDef = getMapDefinition('wangan-cyber');
    const track = buildTrackSpline(mapDef.controlPoints, 600);
    const custom = createDefaultCustomization('kusanagi-77');
    const stopDriving = vi.fn();
    const fakeSound = {
      stopDriving,
      playCountdownBeep: vi.fn(),
      playLapChime: vi.fn(),
      updateDriving: vi.fn(),
      isMuted: () => false,
    } as unknown as SoundEngine;

    const fakeGhost = [
      { t: 0, x: 0, y: 6, z: 0, h: 0, sl: 0, p: 0 },
      { t: 30, x: 0, y: 6, z: 0, h: 0, sl: 0, p: 1.0 },
    ];

    const session = new RaceSessionController({
      mapDef,
      track,
      carId: 'kusanagi-77',
      customization: custom,
      pbGhostFrames: fakeGhost,
      sound: fakeSound,
      headless: false,
    });

    // Countdown must start at 3, NEVER 4!
    expect(session.getTelemetry().countdownValue).toBe(3);

    // Advance past countdown into racing
    for (let i = 0; i < 60; i++) {
      session.stepFrame(0.05, IDLE_INPUT);
    }
    expect(session.getTelemetry().phase).toBe('racing');

    // Reverse slightly behind the start line (wraps spline s to ~0.995): splitDeltaMs must NOT show fake -28s ahead!
    for (let i = 0; i < 30; i++) {
      session.stepFrame(0.05, { ...IDLE_INPUT, brake: true });
    }
    const revDelta = session.getTelemetry().splitDeltaMs;
    expect(revDelta === null || revDelta >= -500).toBe(true);

    // Banked car mesh roll must match road banking (positive bank lifts right -X => negative Three.js rotation.z)
    const st = session.getPhysicsState();
    st.trackBank = 0.09;
    st.slipAngle = 0;
    session.stepFrame(0.016, IDLE_INPUT);
    const carRoot = session.scene!.getObjectByName('jdm-car-kusanagi-77')!;
    expect(carRoot.rotation.z).toBeLessThan(0);

    // Restarting mid-race MUST silence driving audio
    stopDriving.mockClear();
    session.restart();
    expect(stopDriving).toHaveBeenCalled();
    expect(session.getTelemetry().countdownValue).toBe(3);

    session.dispose();
  });
});
