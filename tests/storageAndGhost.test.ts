import { describe, expect, it } from 'vitest';
import {
  GHOST_SAMPLE_INTERVAL_SEC,
  GhostRecorder,
  computeSplitDeltaMs,
  sampleGhostAtTime,
} from '../src/race/ghost';
import { GameStorage, STORAGE_KEY, type StorageLike } from '../src/storage/storage';
import type { GhostFrame } from '../src/types/game';

function createMemoryStorage(quotaBytes = Infinity): StorageLike & { store: Map<string, string> } {
  const store = new Map<string, string>();
  return {
    store,
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => {
      if (v.length > quotaBytes) {
        const err = new Error('QuotaExceededError');
        err.name = 'QuotaExceededError';
        throw err;
      }
      store.set(k, v);
    },
    removeItem: (k) => {
      store.delete(k);
    },
  };
}

describe('GameStorage and Ghost system', () => {
  it('saves initial record+ghost, replaces ghost only on faster total time, and preserves faster independent bestLapMs', () => {
    const mem = createMemoryStorage();
    const storage = new GameStorage(mem);

    const ghost1: GhostFrame[] = [
      { t: 0, x: 0, y: 0, z: 0, h: 0, sl: 0, p: 0 },
      { t: 1, x: 0, y: 0, z: 50, h: 0, sl: 0, p: 1 },
    ];
    const r1 = storage.submitRaceResult('sakura-touge', {
      totalTimeMs: 75_000,
      bestLapMs: 38_000,
      medal: 'B',
      carId: 'hachi-k',
      ghostFrames: ghost1,
    });
    expect(r1.isNewTotalRecord).toBe(true);
    expect(r1.isNewBestLap).toBe(true);
    expect(r1.previousBestTotalMs).toBeNull();
    expect(storage.getGhost('sakura-touge')).toHaveLength(2);

    // Slower total time, but faster single best lap -> keeps old total+ghost, updates bestLapMs
    const ghost2: GhostFrame[] = [{ t: 0, x: 9, y: 0, z: 9, h: 0, sl: 0, p: 0 }];
    const r2 = storage.submitRaceResult('sakura-touge', {
      totalTimeMs: 78_000,
      bestLapMs: 35_500,
      medal: 'B',
      carId: 'kuro-r',
      ghostFrames: ghost2,
    });
    expect(r2.isNewTotalRecord).toBe(false);
    expect(r2.isNewBestLap).toBe(true);
    expect(storage.getRecord('sakura-touge')?.bestTotalTimeMs).toBe(75_000);
    expect(storage.getRecord('sakura-touge')?.bestLapMs).toBe(35_500);
    expect(storage.getGhost('sakura-touge')).toHaveLength(2);

    // Faster total time -> updates total, medal, carId, and ghost
    const r3 = storage.submitRaceResult('sakura-touge', {
      totalTimeMs: 68_000,
      bestLapMs: 36_000,
      medal: 'A',
      carId: 'shiro-s',
      ghostFrames: ghost2,
    });
    expect(r3.isNewTotalRecord).toBe(true);
    expect(r3.previousBestTotalMs).toBe(75_000);
    expect(storage.getRecord('sakura-touge')?.bestTotalTimeMs).toBe(68_000);
    expect(storage.getRecord('sakura-touge')?.bestLapMs).toBe(35_500);
    expect(storage.getRecord('sakura-touge')?.medal).toBe('A');
    expect(storage.getGhost('sakura-touge')).toHaveLength(1);
  });

  it('handles corrupt JSON gracefully and preserves TrackRecord on QuotaExceededError', () => {
    const corruptMem = createMemoryStorage();
    corruptMem.store.set(STORAGE_KEY, '{broken-json!!!');
    const s1 = new GameStorage(corruptMem);
    expect(s1.getRecord('sakura-touge')).toBeNull();
    expect(s1.getCustomization('hachi-k').bodyColor).toBe('#f4f6f8');

    // Tight quota that rejects huge ghost array but fits record metadata
    const tightMem = createMemoryStorage(600);
    const s2 = new GameStorage(tightMem);
    const hugeGhost: GhostFrame[] = Array.from({ length: 1200 }, (_, i) => ({
      t: i * 0.05,
      x: i,
      y: 0,
      z: i * 2,
      h: 0.1,
      sl: 0.2,
      p: i / 1200,
    }));

    expect(() =>
      s2.submitRaceResult('wangan-bay', {
        totalTimeMs: 65_000,
        bestLapMs: 32_000,
        medal: 'S',
        carId: 'raiden-g',
        ghostFrames: hugeGhost,
      }),
    ).not.toThrow();

    const reloaded = new GameStorage(tightMem);
    expect(reloaded.getRecord('wangan-bay')?.bestTotalTimeMs).toBe(65_000);
    expect(reloaded.getRecord('wangan-bay')?.medal).toBe('S');
  });

  it('records 20Hz quantized GhostFrames and interpolates across ±PI wraparound', () => {
    const rec = new GhostRecorder();
    rec.sample(0, { x: 1.2345, y: 0.004, z: -2.987, heading: 3.1, slipAngle: 0.1234, progress: 0 });
    rec.sample(0.02, { x: 2, y: 0, z: 0, heading: 3.1, slipAngle: 0, progress: 0.01 }); // skipped (< 0.05s)
    rec.sample(GHOST_SAMPLE_INTERVAL_SEC, {
      x: 5.555,
      y: 1.111,
      z: 10.222,
      heading: -3.1,
      slipAngle: -0.1,
      progress: 0.1,
    });

    const frames = rec.getFrames();
    expect(frames).toHaveLength(2);
    expect(frames[0].x).toBe(1.23);

    const mid = sampleGhostAtTime(frames, 0.025);
    expect(mid).not.toBeNull();
    expect(mid!.x).toBeCloseTo((1.23 + 5.56) / 2, 1);
    // Shortest path from +3.10 to -3.10 passes through ±PI (~3.14159), NOT 0!
    expect(Math.abs(mid!.h)).toBeGreaterThan(3.0);
  });

  it('computes negative split delta when ahead of PB pace and positive when behind', () => {
    const ghost: GhostFrame[] = [
      { t: 0, x: 0, y: 0, z: 0, h: 0, sl: 0, p: 0 },
      { t: 10, x: 0, y: 0, z: 500, h: 0, sl: 0, p: 0.5 },
      { t: 20, x: 0, y: 0, z: 1000, h: 0, sl: 0, p: 1.0 },
    ];
    // Ghost reached p=0.5 at t=10s. Player reached p=0.5 at t=9.2s -> -800ms (ahead!)
    expect(computeSplitDeltaMs(ghost, 0.5, 9.2)).toBeCloseTo(-800, 0);
    // Player reached p=0.5 at t=10.6s -> +600ms (behind!)
    expect(computeSplitDeltaMs(ghost, 0.5, 10.6)).toBeCloseTo(600, 0);
    expect(computeSplitDeltaMs(null, 0.5, 9.2)).toBeNull();
  });

  it('sanitizes tampered flameColor and malformed ghost frame elements on load so runtime never crashes', () => {
    const mem = createMemoryStorage();
    mem.store.set(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        selectedMapId: 'sakura-touge',
        selectedCarId: 'hachi-k',
        customizations: {
          'hachi-k': { flameColor: 'hacked-invalid-flame', finish: 'bogus', livery: 'bogus' },
        },
        ghosts: {
          'sakura-touge': [null, 'corrupt', { t: 0, x: 1, y: 0, z: 2, h: 0, sl: 0, p: 0 }],
        },
      }),
    );
    const s = new GameStorage(mem);
    expect(s.getCustomization('hachi-k').flameColor).toBe('cyan');
    expect(s.getCustomization('hachi-k').finish).toBe('gloss');
    expect(s.getCustomization('hachi-k').livery).toBe('panda');
    const ghost = s.getGhost('sakura-touge');
    expect(ghost).toHaveLength(1);
    expect(ghost![0].t).toBe(0);
  });
});
