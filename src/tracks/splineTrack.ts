import type { TrackProjection, TrackSample } from '../types/game';

export interface TrackControlPoint {
  x: number;
  y: number;
  z: number;
  width: number;
  bank: number;
}

export interface SplineTrackData {
  samples: TrackSample[];
  totalLength: number;
  bounds: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
  };
}

export interface LapTrackerState {
  currentLap: number;
  totalLaps: number;
  passedCp1: boolean;
  passedCp2: boolean;
  lastS: number;
  lapStartTimeMs: number;
  lapTimesMs: number[];
  finished: boolean;
}

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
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

interface RawPoint {
  x: number;
  y: number;
  z: number;
  width: number;
  bank: number;
  cumLen: number;
}

function evalClosedSpline(
  pts: ReadonlyArray<TrackControlPoint>,
  u: number,
): Omit<RawPoint, 'cumLen'> {
  const n = pts.length;
  const scaled = (((u % 1) + 1) % 1) * n;
  const i1 = Math.floor(scaled) % n;
  const t = scaled - Math.floor(scaled);
  const i0 = (i1 - 1 + n) % n;
  const i2 = (i1 + 1) % n;
  const i3 = (i1 + 2) % n;

  const p0 = pts[i0];
  const p1 = pts[i1];
  const p2 = pts[i2];
  const p3 = pts[i3];

  return {
    x: catmullRom(p0.x, p1.x, p2.x, p3.x, t),
    y: catmullRom(p0.y, p1.y, p2.y, p3.y, t),
    z: catmullRom(p0.z, p1.z, p2.z, p3.z, t),
    width: catmullRom(p0.width, p1.width, p2.width, p3.width, t),
    bank: catmullRom(p0.bank, p1.bank, p2.bank, p3.bank, t),
  };
}

export function buildTrackSpline(
  controlPoints: ReadonlyArray<TrackControlPoint>,
  sampleCount = 600,
): SplineTrackData {
  // High-resolution pass for uniform arc-length reparameterization
  const denseSteps = Math.max(sampleCount * 4, 2400);
  const raw: RawPoint[] = [];
  let totalLength = 0;

  for (let i = 0; i <= denseSteps; i++) {
    const p = evalClosedSpline(controlPoints, i / denseSteps);
    if (i > 0) {
      const prev = raw[i - 1];
      totalLength += Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z);
    }
    raw.push({ ...p, cumLen: totalLength });
  }

  // Uniform arc-length resampling
  const uniformPts: Array<Omit<RawPoint, 'cumLen'>> = [];
  let cursor = 0;
  for (let i = 0; i < sampleCount; i++) {
    const targetLen = (i / sampleCount) * totalLength;
    while (cursor < denseSteps - 1 && raw[cursor + 1].cumLen < targetLen) {
      cursor++;
    }
    const a = raw[cursor];
    const b = raw[cursor + 1];
    const segLen = Math.max(1e-6, b.cumLen - a.cumLen);
    const alpha = Math.max(0, Math.min(1, (targetLen - a.cumLen) / segLen));
    uniformPts.push({
      x: a.x + (b.x - a.x) * alpha,
      y: a.y + (b.y - a.y) * alpha,
      z: a.z + (b.z - a.z) * alpha,
      width: a.width + (b.width - a.width) * alpha,
      bank: a.bank + (b.bank - a.bank) * alpha,
    });
  }

  const ds = totalLength / sampleCount;
  const samples: TrackSample[] = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i < sampleCount; i++) {
    const prev = uniformPts[(i - 1 + sampleCount) % sampleCount];
    const curr = uniformPts[i];
    const next = uniformPts[(i + 1) % sampleCount];

    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const dz = next.z - prev.z;
    const tLen = Math.hypot(dx, dy, dz) || 1;
    const tx = dx / tLen;
    const ty = dy / tLen;
    const tz = dz / tLen;

    // Horizontal right = T_horiz x Up(0,1,0) = (-tz, 0, tx) normalized
    const hLen = Math.hypot(tx, tz) || 1;
    const rx = -tz / hLen;
    const rz = tx / hLen;
    const ry = Math.sin(curr.bank);

    // Banked road surface normal = Up x ... cleanly orthogonal to tangent & right
    const nx = ty * rz - tz * ry;
    const ny = tz * rx - tx * rz;
    const nz = tx * ry - ty * rx;
    const nLen = Math.hypot(nx, ny, nz) || 1;
    // Ensure upward-facing normal (+Y)
    const nSign = ny < 0 ? -1 : 1;

    // Signed horizontal curvature: positive = turning right (toward +right), negative = turning left
    const prev2 = uniformPts[(i - 3 + sampleCount) % sampleCount];
    const next2 = uniformPts[(i + 3) % sampleCount];
    const t1x = curr.x - prev2.x;
    const t1z = curr.z - prev2.z;
    const t1Len = Math.hypot(t1x, t1z) || 1;
    const t2x = next2.x - curr.x;
    const t2z = next2.z - curr.z;
    const t2Len = Math.hypot(t2x, t2z) || 1;
    const dtx = t2x / t2Len - t1x / t1Len;
    const dtz = t2z / t2Len - t1z / t1Len;
    const curvature = (dtx * rx + dtz * rz) / (3 * ds);

    minX = Math.min(minX, curr.x - curr.width);
    maxX = Math.max(maxX, curr.x + curr.width);
    minZ = Math.min(minZ, curr.z - curr.width);
    maxZ = Math.max(maxZ, curr.z + curr.width);

    samples.push({
      x: curr.x,
      y: curr.y,
      z: curr.z,
      tx,
      ty,
      tz,
      rx,
      ry,
      rz,
      nx: (nx / nLen) * nSign,
      ny: (ny / nLen) * nSign,
      nz: (nz / nLen) * nSign,
      width: curr.width,
      bank: curr.bank,
      curvature,
      s: i / sampleCount,
    });
  }

  return {
    samples,
    totalLength,
    bounds: { minX, maxX, minZ, maxZ },
  };
}

function projectOnSample(sample: TrackSample, index: number, x: number, z: number): TrackProjection {
  const dx = x - sample.x;
  const dz = z - sample.z;
  const lateralOffset = dx * sample.rx + dz * sample.rz;
  const hLen = Math.hypot(sample.tx, sample.tz) || 1;
  return {
    index,
    s: sample.s,
    x: sample.x,
    y: sample.y,
    z: sample.z,
    tx: sample.tx / hLen,
    tz: sample.tz / hLen,
    rx: sample.rx,
    rz: sample.rz,
    lateralOffset,
    halfWidth: sample.width * 0.5,
    bank: sample.bank,
    distSq: dx * dx + dz * dz,
  };
}

export function projectToTrack(
  track: SplineTrackData,
  x: number,
  z: number,
  hintIndex?: number,
): TrackProjection {
  const samples = track.samples;
  const n = samples.length;

  let bestIdx = 0;
  let bestDistSq = Infinity;

  // Local ±25 window lookup first
  if (hintIndex !== undefined && Number.isFinite(hintIndex)) {
    const base = ((Math.floor(hintIndex) % n) + n) % n;
    const window = 25;
    for (let offset = -window; offset <= window; offset++) {
      const idx = (base + offset + n) % n;
      const s = samples[idx];
      const dx = x - s.x;
      const dz = z - s.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = idx;
      }
    }
  }

  // Global fallback if hint was absent or stale (farther than 2.2x track width)
  const localWidth = samples[bestIdx].width;
  if (hintIndex === undefined || bestDistSq > localWidth * localWidth * 4.5) {
    bestDistSq = Infinity;
    for (let i = 0; i < n; i++) {
      const s = samples[i];
      const dx = x - s.x;
      const dz = z - s.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = i;
      }
    }
  }

  // Sub-sample refinement between bestIdx and closer neighbor
  const curr = samples[bestIdx];
  const nextIdx = (bestIdx + 1) % n;
  const prevIdx = (bestIdx - 1 + n) % n;
  const next = samples[nextIdx];
  const prev = samples[prevIdx];

  const dx = x - curr.x;
  const dz = z - curr.z;
  const hLen = Math.hypot(curr.tx, curr.tz) || 1;
  const txh = curr.tx / hLen;
  const tzh = curr.tz / hLen;
  const along = dx * txh + dz * tzh;
  const segLen = track.totalLength / n;
  const frac = Math.max(-0.5, Math.min(0.5, along / Math.max(1e-4, segLen)));

  if (Math.abs(frac) < 1e-4) {
    return projectOnSample(curr, bestIdx, x, z);
  }

  const other = frac > 0 ? next : prev;
  const alpha = Math.abs(frac);
  const interp: TrackSample = {
    x: curr.x + (other.x - curr.x) * alpha,
    y: curr.y + (other.y - curr.y) * alpha,
    z: curr.z + (other.z - curr.z) * alpha,
    tx: curr.tx + (other.tx - curr.tx) * alpha,
    ty: curr.ty + (other.ty - curr.ty) * alpha,
    tz: curr.tz + (other.tz - curr.tz) * alpha,
    rx: curr.rx + (other.rx - curr.rx) * alpha,
    ry: curr.ry + (other.ry - curr.ry) * alpha,
    rz: curr.rz + (other.rz - curr.rz) * alpha,
    nx: curr.nx + (other.nx - curr.nx) * alpha,
    ny: curr.ny + (other.ny - curr.ny) * alpha,
    nz: curr.nz + (other.nz - curr.nz) * alpha,
    width: curr.width + (other.width - curr.width) * alpha,
    bank: curr.bank + (other.bank - curr.bank) * alpha,
    curvature: curr.curvature + (other.curvature - curr.curvature) * alpha,
    s: (((bestIdx + frac) % n) + n) / n % 1,
  };
  const rLen = Math.hypot(interp.rx, interp.rz) || 1;
  interp.rx /= rLen;
  interp.rz /= rLen;

  return projectOnSample(interp, bestIdx, x, z);
}

export function createLapTracker(totalLaps: number): LapTrackerState {
  return {
    currentLap: 1,
    totalLaps: Math.max(1, totalLaps),
    passedCp1: false,
    passedCp2: false,
    lastS: 0,
    lapStartTimeMs: 0,
    lapTimesMs: [],
    finished: false,
  };
}

export function updateLapTracker(
  tracker: LapTrackerState,
  s: number,
  raceTimeMs: number,
): { lapCompleted: boolean; completedLapMs: number | null; raceFinished: boolean } {
  if (tracker.finished) {
    return { lapCompleted: false, completedLapMs: null, raceFinished: true };
  }

  const prevS = tracker.lastS;

  // Ordered checkpoint gates prevent reverse-lap or shortcut cheating
  if (!tracker.passedCp1 && s >= 0.28 && s <= 0.45 && prevS <= 0.5) {
    tracker.passedCp1 = true;
  } else if (tracker.passedCp1 && !tracker.passedCp2 && s >= 0.6 && s <= 0.78) {
    tracker.passedCp2 = true;
  }

  let lapCompleted = false;
  let completedLapMs: number | null = null;
  let raceFinished = false;

  // Forward crossing from high-s (>0.85) to low-s (<0.15) with both checkpoints cleared
  if (tracker.passedCp1 && tracker.passedCp2 && prevS > 0.85 && s < 0.15) {
    lapCompleted = true;
    completedLapMs = Math.max(1, Math.round(raceTimeMs - tracker.lapStartTimeMs));
    tracker.lapTimesMs.push(completedLapMs);
    tracker.lapStartTimeMs = raceTimeMs;
    tracker.passedCp1 = false;
    tracker.passedCp2 = false;

    if (tracker.currentLap >= tracker.totalLaps) {
      tracker.finished = true;
      raceFinished = true;
    } else {
      tracker.currentLap += 1;
    }
  }

  tracker.lastS = s;
  return { lapCompleted, completedLapMs, raceFinished };
}

export function buildTrackSvgPath(
  track: SplineTrackData,
  width = 160,
  height = 120,
  padding = 12,
): { pathD: string; toSvgPoint: (x: number, z: number) => { sx: number; sy: number } } {
  const { minX, maxX, minZ, maxZ } = track.bounds;
  const spanX = Math.max(1, maxX - minX);
  const spanZ = Math.max(1, maxZ - minZ);
  const innerW = Math.max(1, width - padding * 2);
  const innerH = Math.max(1, height - padding * 2);
  const scale = Math.min(innerW / spanX, innerH / spanZ);
  const offsetX = padding + (innerW - spanX * scale) * 0.5;
  const offsetY = padding + (innerH - spanZ * scale) * 0.5;

  const toSvgPoint = (x: number, z: number) => ({
    sx: Number((offsetX + (maxX - x) * scale).toFixed(1)),
    sy: Number((offsetY + (maxZ - z) * scale).toFixed(1)),
  });

  const step = Math.max(1, Math.floor(track.samples.length / 100));
  const parts: string[] = [];
  for (let i = 0; i < track.samples.length; i += step) {
    const s = track.samples[i];
    const { sx, sy } = toSvgPoint(s.x, s.z);
    parts.push(`${parts.length === 0 ? 'M' : 'L'} ${sx} ${sy}`);
  }
  parts.push('Z');

  return {
    pathD: parts.join(' '),
    toSvgPoint,
  };
}
