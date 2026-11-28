import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MAP_DEFINITIONS, computeMedal, getMapDefinition } from '../src/tracks/maps';
import {
  buildTrackSpline,
  buildTrackSvgPath,
  createLapTracker,
  projectToTrack,
  updateLapTracker,
} from '../src/tracks/splineTrack';
import { buildTrackScene } from '../src/tracks/trackSceneBuilder';

describe('splineTrack and maps', () => {
  it('builds smooth 600-sample closed splines with >= 1400m length, >= 10 corners, and zero invalid self-intersections for all 6 maps', () => {
    expect(MAP_DEFINITIONS.map((m) => m.id)).toEqual([
      'night-city',
      'ls-speedway',
      'ocean-stunt',
      'pier-circuit',
      'sakura-touge',
      'wangan-cyber',
    ]);

    for (const mapDef of MAP_DEFINITIONS) {
      expect(mapDef.cornerCount).toBeGreaterThanOrEqual(10);
      const track = buildTrackSpline(mapDef.controlPoints, 600);
      expect(track.samples).toHaveLength(600);
      expect(track.totalLength).toBeGreaterThanOrEqual(1400);

      for (const s of track.samples) {
        expect(Number.isFinite(s.x)).toBe(true);
        expect(Number.isFinite(s.y)).toBe(true);
        expect(Number.isFinite(s.z)).toBe(true);
        expect(Number.isFinite(s.tx)).toBe(true);
        expect(Number.isFinite(s.nx)).toBe(true);
        expect(Number.isFinite(s.curvature)).toBe(true);
      }

      // Check non-adjacent sample clearance (no road self-intersection unless bridge clearance >= 8m)
      const n = track.samples.length;
      const minGap = 28;
      for (let i = 0; i < n; i += 2) {
        const a = track.samples[i];
        for (let j = i + minGap; j < n; j += 2) {
          const circularDist = Math.min(j - i, n - (j - i));
          if (circularDist < minGap) continue;
          const b = track.samples[j];
          const dx = a.x - b.x;
          const dz = a.z - b.z;
          const horizDist = Math.hypot(dx, dz);
          const minAllowed = (a.width + b.width) * 0.55;
          const vertClearance = Math.abs(a.y - b.y);
          if (horizDist <= minAllowed) {
            expect(
              vertClearance,
              `${mapDef.id} self-intersection between sample ${i} and ${j} (horiz=${horizDist.toFixed(1)}, vert=${vertClearance.toFixed(1)})`,
            ).toBeGreaterThanOrEqual(8);
          }
        }
      }

      const svg = buildTrackSvgPath(track, 160, 120, 10);
      expect(svg.pathD.startsWith('M ')).toBe(true);
      expect(svg.pathD.endsWith('Z')).toBe(true);
    }
  });

  it('projects centerline and left/right edge points accurately even with a stale hintIndex', () => {
    const mapDef = getMapDefinition('ls-speedway');
    const track = buildTrackSpline(mapDef.controlPoints, 600);
    const s300 = track.samples[300];

    const centerProj = projectToTrack(track, s300.x, s300.z, 0);
    expect(Math.abs(centerProj.lateralOffset)).toBeLessThan(0.25);
    expect(Math.abs(centerProj.index - 300)).toBeLessThanOrEqual(2);

    const offsetDist = 4.5;
    const rightProj = projectToTrack(
      track,
      s300.x + s300.rx * offsetDist,
      s300.z + s300.rz * offsetDist,
      10,
    );
    expect(rightProj.lateralOffset).toBeCloseTo(offsetDist, 0);

    const leftProj = projectToTrack(
      track,
      s300.x - s300.rx * offsetDist,
      s300.z - s300.rz * offsetDist,
      590,
    );
    expect(leftProj.lateralOffset).toBeCloseTo(-offsetDist, 0);
  });

  it('prevents reverse-crossing or skipped-checkpoint lap cheats and finishes cleanly after totalLaps', () => {
    const tracker = createLapTracker(2);

    // Reverse crossing: 0.02 -> 0.98 -> 0.02 without checkpoints must NOT count
    expect(updateLapTracker(tracker, 0.02, 1000).lapCompleted).toBe(false);
    expect(updateLapTracker(tracker, 0.98, 2000).lapCompleted).toBe(false);
    expect(updateLapTracker(tracker, 0.02, 3000).lapCompleted).toBe(false);
    expect(tracker.currentLap).toBe(1);

    // Passing CP2 before CP1 must NOT arm lap completion
    updateLapTracker(tracker, 0.7, 4000);
    updateLapTracker(tracker, 0.95, 5000);
    expect(updateLapTracker(tracker, 0.03, 6000).lapCompleted).toBe(false);
    expect(tracker.currentLap).toBe(1);

    // Proper Lap 1 forward progression: CP1 (0.35) -> CP2 (0.70) -> finish (0.94 -> 0.03)
    updateLapTracker(tracker, 0.35, 15000);
    updateLapTracker(tracker, 0.7, 30000);
    updateLapTracker(tracker, 0.94, 42000);
    const lap1 = updateLapTracker(tracker, 0.03, 45000);
    expect(lap1.lapCompleted).toBe(true);
    expect(lap1.completedLapMs).toBe(45000);
    expect(lap1.raceFinished).toBe(false);
    expect(tracker.currentLap).toBe(2);

    // Proper Lap 2 forward progression -> raceFinished!
    updateLapTracker(tracker, 0.36, 58000);
    updateLapTracker(tracker, 0.72, 72000);
    updateLapTracker(tracker, 0.95, 84000);
    const lap2 = updateLapTracker(tracker, 0.02, 87500);
    expect(lap2.lapCompleted).toBe(true);
    expect(lap2.completedLapMs).toBe(42500);
    expect(lap2.raceFinished).toBe(true);
    expect(tracker.finished).toBe(true);
    expect(tracker.lapTimesMs).toEqual([45000, 42500]);
  });

  it('awards S / A / B / C medals accurately against sorted map thresholds', () => {
    for (const mapDef of MAP_DEFINITIONS) {
      const { S, A, B } = mapDef.medalTimesMs;
      expect(S).toBeLessThan(A);
      expect(A).toBeLessThan(B);
      expect(computeMedal(mapDef.id, S - 500)).toBe('S');
      expect(computeMedal(mapDef.id, S)).toBe('S');
      expect(computeMedal(mapDef.id, A - 100)).toBe('A');
      expect(computeMedal(mapDef.id, B - 100)).toBe('B');
      expect(computeMedal(mapDef.id, B + 5000)).toBe('C');
    }
  });

  it('builds road and curb ribbon meshes with upward (+Y) face normals so asphalt and curbs render visibly from above', () => {
    for (const mapDef of MAP_DEFINITIONS) {
      const track = buildTrackSpline(mapDef.controlPoints, 600);
      const built = buildTrackScene(mapDef, track);

      // First road ribbon mesh (after sky sphere & ground plane) must have upward (+Y) normals
      const roadMesh = built.group.children.find(
        (c): c is THREE.Mesh =>
          c instanceof THREE.Mesh &&
          c.geometry instanceof THREE.BufferGeometry &&
          c.geometry.attributes.position.count === (track.samples.length + 1) * 2,
      );
      expect(roadMesh, `${mapDef.id} missing roadMesh`).toBeTruthy();
      const normAttr = roadMesh!.geometry.attributes.normal;
      let avgNy = 0;
      for (let i = 0; i < normAttr.count; i++) {
        avgNy += normAttr.getY(i);
      }
      avgNy /= normAttr.count;
      expect(avgNy, `${mapDef.id} road normals inverted`).toBeGreaterThan(0.8);
      built.dispose();
    }
  });
});
