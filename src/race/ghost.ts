import { wrapAngle } from '../physics/driftPhysics';
import type { GhostFrame } from '../types/game';

export const GHOST_SAMPLE_INTERVAL_SEC = 0.05;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

export class GhostRecorder {
  private frames: GhostFrame[] = [];
  private lastSampleTime = -Infinity;

  reset(): void {
    this.frames = [];
    this.lastSampleTime = -Infinity;
  }

  sample(
    raceTimeSec: number,
    state: {
      x: number;
      y: number;
      z: number;
      heading: number;
      slipAngle: number;
      progress: number;
    },
    force = false,
  ): void {
    if (!force && raceTimeSec - this.lastSampleTime < GHOST_SAMPLE_INTERVAL_SEC - 1e-6) {
      return;
    }
    this.lastSampleTime = raceTimeSec;
    this.frames.push({
      t: round2(raceTimeSec),
      x: round2(state.x),
      y: round2(state.y),
      z: round2(state.z),
      h: round3(wrapAngle(state.heading)),
      sl: round3(state.slipAngle),
      p: round3(state.progress),
    });
  }

  getFrames(): GhostFrame[] {
    return this.frames.slice();
  }
}

export function sampleGhostAtTime(
  frames: ReadonlyArray<GhostFrame>,
  timeSec: number,
): GhostFrame | null {
  if (frames.length === 0) return null;
  if (timeSec <= frames[0].t) return { ...frames[0] };
  const last = frames[frames.length - 1];
  if (timeSec >= last.t) return { ...last };

  // Binary search for bracketing frames [lo, lo + 1]
  let lo = 0;
  let hi = frames.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (frames[mid].t <= timeSec) lo = mid;
    else hi = mid;
  }

  const a = frames[lo];
  const b = frames[hi];
  const span = Math.max(1e-6, b.t - a.t);
  const alpha = Math.max(0, Math.min(1, (timeSec - a.t) / span));

  const dh = wrapAngle(b.h - a.h);
  const dsl = wrapAngle(b.sl - a.sl);

  return {
    t: timeSec,
    x: a.x + (b.x - a.x) * alpha,
    y: a.y + (b.y - a.y) * alpha,
    z: a.z + (b.z - a.z) * alpha,
    h: wrapAngle(a.h + dh * alpha),
    sl: a.sl + dsl * alpha,
    p: a.p + (b.p - a.p) * alpha,
  };
}

export function computeSplitDeltaMs(
  ghostFrames: ReadonlyArray<GhostFrame> | null,
  currentProgress: number,
  currentRaceTimeSec: number,
): number | null {
  if (!ghostFrames || ghostFrames.length < 2 || currentProgress <= 0.01) {
    return null;
  }
  const first = ghostFrames[0];
  const last = ghostFrames[ghostFrames.length - 1];
  if (currentProgress <= first.p) return null;

  if (currentProgress >= last.p) {
    return Math.round((currentRaceTimeSec - last.t) * 1000);
  }

  // Binary search by monotonically increasing progress `p`
  let lo = 0;
  let hi = ghostFrames.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (ghostFrames[mid].p <= currentProgress) lo = mid;
    else hi = mid;
  }

  const a = ghostFrames[lo];
  const b = ghostFrames[hi];
  const dp = Math.max(1e-6, b.p - a.p);
  const alpha = Math.max(0, Math.min(1, (currentProgress - a.p) / dp));
  const ghostTimeAtProgress = a.t + (b.t - a.t) * alpha;

  return Math.round((currentRaceTimeSec - ghostTimeAtProgress) * 1000);
}
