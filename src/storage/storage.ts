import { clampTuning, createDefaultCustomization } from '../cars/carCatalog';
import type {
  CarCustomization,
  CarModelId,
  GhostFrame,
  MapId,
  MedalRank,
  TrackRecord,
} from '../types/game';

export const STORAGE_KEY = 'jdm_drift_rush_v1';

export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export interface PersistedData {
  version: 1;
  selectedMapId: MapId;
  selectedCarId: CarModelId;
  records: Partial<Record<MapId, TrackRecord>>;
  ghosts: Partial<Record<MapId, GhostFrame[]>>;
  customizations: Partial<Record<CarModelId, CarCustomization>>;
}

const VALID_MAPS: ReadonlySet<string> = new Set(['touge', 'wangan', 'ebisu', 'dockyard']);
const VALID_CARS: ReadonlySet<string> = new Set(['hachi-k', 'kuro-r', 'shiro-s', 'raiden-g']);

function createEmptyData(): PersistedData {
  return {
    version: 1,
    selectedMapId: 'touge',
    selectedCarId: 'hachi-k',
    records: {},
    ghosts: {},
    customizations: {},
  };
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export class GameStorage {
  private readonly backing: StorageLike | null;
  private cache: PersistedData;

  constructor(storage?: StorageLike) {
    this.backing = storage ?? getDefaultStorage();
    this.cache = this.load();
  }

  load(): PersistedData {
    if (!this.backing) {
      return createEmptyData();
    }
    try {
      const raw = this.backing.getItem(STORAGE_KEY);
      if (!raw) return createEmptyData();
      const parsed = JSON.parse(raw) as Partial<PersistedData> | null;
      if (!parsed || typeof parsed !== 'object') return createEmptyData();

      const base = createEmptyData();
      if (typeof parsed.selectedMapId === 'string' && VALID_MAPS.has(parsed.selectedMapId)) {
        base.selectedMapId = parsed.selectedMapId as MapId;
      }
      if (typeof parsed.selectedCarId === 'string' && VALID_CARS.has(parsed.selectedCarId)) {
        base.selectedCarId = parsed.selectedCarId as CarModelId;
      }
      if (parsed.records && typeof parsed.records === 'object') {
        for (const [k, rec] of Object.entries(parsed.records)) {
          if (
            VALID_MAPS.has(k) &&
            rec &&
            typeof rec.bestTotalTimeMs === 'number' &&
            Number.isFinite(rec.bestTotalTimeMs) &&
            typeof rec.bestLapMs === 'number' &&
            Number.isFinite(rec.bestLapMs)
          ) {
            base.records[k as MapId] = {
              bestTotalTimeMs: rec.bestTotalTimeMs,
              bestLapMs: rec.bestLapMs,
              medal: rec.medal ?? 'C',
              carId: VALID_CARS.has(rec.carId) ? rec.carId : 'hachi-k',
              recordedAt: typeof rec.recordedAt === 'string' ? rec.recordedAt : '',
            };
          }
        }
      }
      if (parsed.ghosts && typeof parsed.ghosts === 'object') {
        for (const [k, frames] of Object.entries(parsed.ghosts)) {
          if (VALID_MAPS.has(k) && Array.isArray(frames) && frames.length > 0) {
            base.ghosts[k as MapId] = frames;
          }
        }
      }
      if (parsed.customizations && typeof parsed.customizations === 'object') {
        for (const [k, custom] of Object.entries(parsed.customizations)) {
          if (VALID_CARS.has(k) && custom && typeof custom === 'object') {
            const carId = k as CarModelId;
            const def = createDefaultCustomization(carId);
            base.customizations[carId] = {
              ...def,
              ...custom,
              tuning: clampTuning(custom.tuning, def.tuning),
            };
          }
        }
      }
      this.cache = base;
      return base;
    } catch {
      const empty = createEmptyData();
      this.cache = empty;
      return empty;
    }
  }

  private persist(priorityMapId?: MapId): void {
    if (!this.backing) return;
    try {
      this.backing.setItem(STORAGE_KEY, JSON.stringify(this.cache));
      return;
    } catch {
      // QuotaExceededError or private-mode restriction: prune other maps' ghosts first, then current ghost
    }

    const otherMaps = Object.keys(this.cache.ghosts).filter((m) => m !== priorityMapId) as MapId[];
    for (const m of otherMaps) {
      delete this.cache.ghosts[m];
      try {
        this.backing.setItem(STORAGE_KEY, JSON.stringify(this.cache));
        return;
      } catch {
        // continue pruning
      }
    }

    if (priorityMapId && this.cache.ghosts[priorityMapId]) {
      delete this.cache.ghosts[priorityMapId];
      try {
        this.backing.setItem(STORAGE_KEY, JSON.stringify(this.cache));
      } catch {
        // Storage completely full/unavailable; keep in-memory cache without crashing
      }
    }
  }

  getRecord(mapId: MapId): TrackRecord | null {
    return this.cache.records[mapId] ?? null;
  }

  getAllRecords(): Partial<Record<MapId, TrackRecord>> {
    return { ...this.cache.records };
  }

  getGhost(mapId: MapId): GhostFrame[] | null {
    return this.cache.ghosts[mapId] ?? null;
  }

  getCustomization(carId: CarModelId): CarCustomization {
    const def = createDefaultCustomization(carId);
    const saved = this.cache.customizations[carId];
    if (!saved) return def;
    return {
      ...def,
      ...saved,
      tuning: clampTuning(saved.tuning, def.tuning),
    };
  }

  saveCustomization(carId: CarModelId, custom: CarCustomization): void {
    const def = createDefaultCustomization(carId);
    this.cache.customizations[carId] = {
      ...def,
      ...custom,
      tuning: clampTuning(custom.tuning, def.tuning),
    };
    this.persist();
  }

  saveSelection(mapId: MapId, carId: CarModelId): void {
    this.cache.selectedMapId = mapId;
    this.cache.selectedCarId = carId;
    this.persist();
  }

  submitRaceResult(
    mapId: MapId,
    result: {
      totalTimeMs: number;
      bestLapMs: number;
      medal: MedalRank;
      carId: CarModelId;
      ghostFrames: GhostFrame[];
    },
  ): {
    isNewTotalRecord: boolean;
    isNewBestLap: boolean;
    previousBestTotalMs: number | null;
    record: TrackRecord;
  } {
    const prev = this.cache.records[mapId] ?? null;
    const previousBestTotalMs = prev ? prev.bestTotalTimeMs : null;
    const isNewTotalRecord = !prev || result.totalTimeMs < prev.bestTotalTimeMs;
    const isNewBestLap = !prev || result.bestLapMs < prev.bestLapMs;

    const updatedRecord: TrackRecord = {
      bestTotalTimeMs: isNewTotalRecord ? result.totalTimeMs : prev!.bestTotalTimeMs,
      bestLapMs: isNewBestLap ? result.bestLapMs : prev!.bestLapMs,
      medal: isNewTotalRecord ? result.medal : prev!.medal,
      carId: isNewTotalRecord ? result.carId : prev!.carId,
      recordedAt: isNewTotalRecord ? new Date().toISOString() : prev!.recordedAt,
    };

    this.cache.records[mapId] = updatedRecord;
    if (isNewTotalRecord && result.ghostFrames.length > 0) {
      this.cache.ghosts[mapId] = result.ghostFrames;
    }

    this.persist(mapId);

    return {
      isNewTotalRecord,
      isNewBestLap,
      previousBestTotalMs,
      record: updatedRecord,
    };
  }
}
