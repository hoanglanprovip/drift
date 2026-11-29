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

const VALID_MAPS: ReadonlySet<string> = new Set([
  'night-city',
  'ls-speedway',
  'ocean-stunt',
  'pier-circuit',
  'sakura-touge',
  'wangan-cyber',
]);
const VALID_CARS: ReadonlySet<string> = new Set(['valkyrie-x', 'raiden-r', 'aegis-gt', 'kusanagi-77']);
const VALID_FINISHES: ReadonlySet<string> = new Set(['gloss', 'metallic', 'matte']);
const VALID_LIVERIES: ReadonlySet<string> = new Set(['solid', 'stripes', 'panda', 'kanjo', 'sunset']);
const VALID_SPOILERS: ReadonlySet<string> = new Set(['stock', 'ducktail', 'gt', 'chassis']);
const VALID_BODYKITS: ReadonlySet<string> = new Set(['stock', 'street', 'widebody']);
const VALID_RIMS: ReadonlySet<string> = new Set(['star5', 'dish6', 'mesh', 'turbofan']);
const VALID_FLAMES: ReadonlySet<string> = new Set(['cyan', 'violet', 'sakura', 'gold', 'emerald']);

function isValidGhostFrame(raw: unknown): raw is GhostFrame {
  if (!raw || typeof raw !== 'object') return false;
  const f = raw as Record<string, unknown>;
  return (
    typeof f.t === 'number' &&
    Number.isFinite(f.t) &&
    typeof f.x === 'number' &&
    Number.isFinite(f.x) &&
    typeof f.y === 'number' &&
    Number.isFinite(f.y) &&
    typeof f.z === 'number' &&
    Number.isFinite(f.z) &&
    typeof f.h === 'number' &&
    Number.isFinite(f.h) &&
    typeof f.sl === 'number' &&
    Number.isFinite(f.sl) &&
    typeof f.p === 'number' &&
    Number.isFinite(f.p)
  );
}

function sanitizeCustomization(
  carId: CarModelId,
  raw: Partial<CarCustomization> | undefined,
): CarCustomization {
  const def = createDefaultCustomization(carId);
  if (!raw || typeof raw !== 'object') return def;
  return {
    bodyColor: typeof raw.bodyColor === 'string' && raw.bodyColor.length > 0 ? raw.bodyColor : def.bodyColor,
    finish: typeof raw.finish === 'string' && VALID_FINISHES.has(raw.finish) ? raw.finish : def.finish,
    livery: typeof raw.livery === 'string' && VALID_LIVERIES.has(raw.livery) ? raw.livery : def.livery,
    spoiler: typeof raw.spoiler === 'string' && VALID_SPOILERS.has(raw.spoiler) ? raw.spoiler : def.spoiler,
    bodykit: typeof raw.bodykit === 'string' && VALID_BODYKITS.has(raw.bodykit) ? raw.bodykit : def.bodykit,
    rimStyle: typeof raw.rimStyle === 'string' && VALID_RIMS.has(raw.rimStyle) ? raw.rimStyle : def.rimStyle,
    rimColor: typeof raw.rimColor === 'string' && raw.rimColor.length > 0 ? raw.rimColor : def.rimColor,
    rideHeight:
      typeof raw.rideHeight === 'number' && Number.isFinite(raw.rideHeight)
        ? Math.max(0, Math.min(0.11, raw.rideHeight))
        : def.rideHeight,
    camberDeg:
      typeof raw.camberDeg === 'number' && Number.isFinite(raw.camberDeg)
        ? Math.max(0, Math.min(10, raw.camberDeg))
        : def.camberDeg,
    underglowColor:
      raw.underglowColor === null || typeof raw.underglowColor === 'string'
        ? raw.underglowColor
        : def.underglowColor,
    flameColor:
      typeof raw.flameColor === 'string' && VALID_FLAMES.has(raw.flameColor)
        ? raw.flameColor
        : def.flameColor,
    tuning: clampTuning(raw.tuning, def.tuning),
  };
}

function createEmptyData(): PersistedData {
  return {
    version: 1,
    selectedMapId: 'ls-speedway',
    selectedCarId: 'valkyrie-x',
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
              carId: VALID_CARS.has(rec.carId) ? rec.carId : 'valkyrie-x',
              recordedAt: typeof rec.recordedAt === 'string' ? rec.recordedAt : '',
            };
          }
        }
      }
      if (parsed.ghosts && typeof parsed.ghosts === 'object') {
        for (const [k, frames] of Object.entries(parsed.ghosts)) {
          if (VALID_MAPS.has(k) && Array.isArray(frames)) {
            const cleanFrames = frames.filter(isValidGhostFrame);
            if (cleanFrames.length > 0) {
              base.ghosts[k as MapId] = cleanFrames;
            }
          }
        }
      }
      if (parsed.customizations && typeof parsed.customizations === 'object') {
        for (const [k, custom] of Object.entries(parsed.customizations)) {
          if (VALID_CARS.has(k) && custom && typeof custom === 'object') {
            const carId = k as CarModelId;
            base.customizations[carId] = sanitizeCustomization(carId, custom);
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
