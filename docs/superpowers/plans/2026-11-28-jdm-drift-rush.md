# JDM Drift Rush — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build **JDM Drift Rush**, a 60 FPS 3D browser drift racing game with authentic ZingSpeed-feel arcade drift/CW/CWW physics, 4 original procedural 3D JDM cars with live Garage customization, 4 distinct Japanese spline maps, Time Attack records, PB Ghost replay, and procedural Web Audio.

**Architecture:** Clean modular TypeScript + Three.js application bundled by Vite with zero UI framework or heavy physics-engine overhead. Pure-TS fixed-timestep (`60 Hz`) ZingSpeed drift physics and Catmull-Rom 3D spline track projection are completely decoupled from Three.js rendering so core gameplay math is deterministic and unit-tested in Vitest; Three.js procedural builders construct sculpted modular JDM cars, themed Japanese tracks, pooled VFX, and dynamic cameras driven by a single renderer state machine.

**Architecture Diagram:**

```mermaid
graph TD
    subgraph "App Shell & UI"
        MAIN[src/main.ts<br/>Renderer & Screen FSM] --> UI_MAP[ui/mapSelectView.ts]
        MAIN --> UI_GAR[ui/garageView.ts]
        MAIN --> UI_HUD[ui/raceHudView.ts]
        MAIN --> UI_RES[ui/resultsView.ts]
        MAIN --> STORE[storage/storage.ts<br/>Records, Ghosts, Custom]
    end

    subgraph "Pure-TS Simulation (Zero Three.js)"
        PHYS[physics/driftPhysics.ts<br/>ZingSpeed Drift / CW / CWW]
        SPLINE[tracks/splineTrack.ts<br/>Catmull-Rom, Projection, Laps]
        MAPS[tracks/maps.ts<br/>4 Japanese Map Definitions]
        GHOST[race/ghost.ts<br/>20Hz Record & Replay]
        CATALOG[cars/carCatalog.ts<br/>4 Original JDM Presets]
    end

    subgraph "3D Scene, VFX & Audio"
        CAR3D[cars/carBuilder.ts + liveryCanvas.ts]
        TRACK3D[tracks/trackSceneBuilder.ts]
        CAM[race/cameraRig.ts]
        VFX[race/vfx.ts<br/>Skids, Smoke, Sparks]
        SFX[audio/soundEngine.ts<br/>Procedural Web Audio]
    end

    MAIN --> SESSION[race/raceSession.ts]
    SESSION --> PHYS
    SESSION --> SPLINE
    SESSION --> GHOST
    SESSION --> CAR3D
    SESSION --> TRACK3D
    SESSION --> CAM
    SESSION --> VFX
    SESSION --> SFX
    MAPS --> SPLINE
    CATALOG --> CAR3D
    STORE --> GHOST
```

**Tech Stack:** TypeScript, Vite, Three.js (`three` — sole runtime dependency), Vitest (`@types/three`, `vite`, `typescript`, `vitest` dev dependencies), Web Audio API, HTML5 Canvas, `localStorage`.

**Spec:** [2026-11-28-jdm-drift-rush-design.md](file:///C:/Users/hoang/.gemini/antigravity/scratch/jdm-drift-rush/docs/superpowers/specs/2026-11-28-jdm-drift-rush-design.md)

---

## Global Constraints

- **Project root:** `C:\Users\hoang\.gemini\antigravity\scratch\jdm-drift-rush`.
- **Runtime dependency limit:** `three` ONLY in `dependencies` (zero UI framework, zero external rigid-body physics engine, zero external model/audio CDNs).
- **Windows CLI compatibility:** PowerShell execution policy blocks `npm.ps1` on this host — run `npm.cmd` / `npx.cmd` in terminal commands.
- **Original JDM IP only:** Use invented original JDM car names (`Hachi-K 860`, `Kuro-R 7X`, `Shiro-S 150`, `Raiden-G 340`) and original livery graphics; zero real automaker logos, badges, or trademarked model names.
- **Pure-TS simulation boundary:** `src/physics/driftPhysics.ts`, `src/tracks/splineTrack.ts`, `src/tracks/maps.ts`, `src/cars/carCatalog.ts`, `src/storage/storage.ts`, and `src/race/ghost.ts` MUST have zero imports from `three` so they execute cleanly in Node/Vitest.
- **Fairness invariant:** All 4 cars and all handling-slider combinations MUST share identical base cruise top speed (`60.0 m/s`), boost speed caps (`71.0`, `70.5`, `77.5`, `82.0`, `86.0 m/s`), boost durations, and N2O charge ceiling.
- **60 FPS moderate graphics budget:** No real-time cascaded shadow maps (`renderer.shadowMap.enabled = false`; use ground blob shadows), pooled VFX objects (zero per-frame mesh allocation in race loop), and proper Three.js `.dispose()` on scene/car rebuilds.
- **UI language:** Vietnamese primary labels with crisp motorsport acronyms (`N2O`, `CW`, `CWW`, `PB`, `KM/H`, `LAP`).

## Review Focus

1. **Browser tab-switch / lag `dt` spike (`dt > 0.5s`)**: Fixed-timestep accumulator clamps raw frame delta to `<= 0.05s` so the car never teleports past guardrails or skips checkpoints (pinned in Task 8).
2. **Continuous held `W` vs rising-edge `W`/`E` Mini-Turbo + accidental `Space` double-tap**: Holding `W` continuously must NOT auto-fire Mini-Turbo; releasing and tapping `W`/`ArrowUp` (or tapping `E`/`X`) must fire it; double-tapping `Space` while `nitroRemaining > 0.50s` must NOT waste the 2nd N2O tank (pinned in Task 2).
3. **Reversing across start/finish line or facing 180° opposite spline tangent**: Anti-cheat checkpoints (`0.33`, `0.66`) prevent reverse-lap increments and spline projection stays finite and accurate regardless of heading (pinned in Task 3).
4. **Corrupt JSON or `QuotaExceededError` in `localStorage`**: Storage layer never throws; corrupt payloads fall back cleanly to defaults, and quota overflow falls back to persisting record metadata without ghost data rather than discarding the player's PB (pinned in Task 4).
5. **Repeated Garage part switches & repeated `R` race restarts**: Rebuilding cars or restarting races disposes previous GPU geometries/materials/textures and resets every transient boost/drift/checkpoint/ghost timer to clean initial state (pinned in Tasks 5 & 8).

---

### Task 1: Project Scaffolding, Core Types & Original JDM Car Catalog

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `.gitignore`, `index.html`
- Create: `src/types/game.ts`
- Create: `src/cars/carCatalog.ts`
- Test: `tests/carCatalog.test.ts`

**Interfaces:**
- Consumes: none (foundation task).
- Produces:
  - `src/types/game.ts`:
    - `CarModelId = 'hachi-k' | 'kuro-r' | 'shiro-s' | 'raiden-g'`
    - `MapId = 'touge' | 'wangan' | 'ebisu' | 'dockyard'`
    - `PaintFinish = 'gloss' | 'metallic' | 'matte'`
    - `LiveryStyle = 'solid' | 'stripes' | 'panda' | 'kanjo' | 'sunset'`
    - `SpoilerStyle = 'stock' | 'ducktail' | 'gt' | 'chassis'`
    - `BodykitStyle = 'stock' | 'street' | 'widebody'`
    - `RimStyle = 'star5' | 'dish6' | 'mesh' | 'turbofan'`
    - `FlameColorId = 'cyan' | 'violet' | 'sakura' | 'gold' | 'emerald'`
    - `MedalRank = 'S' | 'A' | 'B' | 'C'`
    - `HandlingTuning`: `{ driftSensitivity: number; counterSteerSnap: number; driftTightness: number }` (each clamped to `[-1, 1]`)
    - `CarCustomization`: `{ bodyColor: string; finish: PaintFinish; livery: LiveryStyle; spoiler: SpoilerStyle; bodykit: BodykitStyle; rimStyle: RimStyle; rimColor: string; rideHeight: number; camberDeg: number; underglowColor: string | null; flameColor: FlameColorId; tuning: HandlingTuning }`
    - `CarSpec`: `{ id: CarModelId; name: string; subtitle: string; archetype: string; numberPlate: string; dimensions: { length: number; width: number; height: number; wheelbase: number }; defaultCustomization: CarCustomization }`
    - `InputState`: `{ throttle: boolean; throttlePressed: boolean; brake: boolean; steer: -1 | 0 | 1; drift: boolean; nitroPressed: boolean; miniTurboPressed: boolean }`
    - `DriftState = 'GRIP' | 'DRIFTING' | 'EXIT_RECOVERY'`
    - `NitroTier = 'NONE' | 'N2O' | 'CW' | 'CWW'`
    - `CarPhysicsState`: `{ x: number; y: number; z: number; vy: number; heading: number; moveAngle: number; slipAngle: number; speed: number; driftState: DriftState; driftDir: -1 | 0 | 1; driftDuration: number; peakSlipAngle: number; driftClean: boolean; counterSteerTimer: number; nitroCharge: number; nitroTanks: number; nitroRemaining: number; nitroTier: NitroTier; nitroUpgradeWindow: number; miniTurboCharges: number; miniTurboWindow: number; miniTurboLockout: number; miniTurboRemaining: number; recentMiniTurboTimer: number; startBoostRemaining: number; splineIndex: number; lateralOffset: number; trackBank: number; wheelSpinRad: number; steerVisualRad: number; braking: boolean }`
    - `TrackSample`: `{ x: number; y: number; z: number; tx: number; ty: number; tz: number; rx: number; ry: number; rz: number; nx: number; ny: number; nz: number; width: number; bank: number; curvature: number; s: number }`
    - `TrackProjection`: `{ index: number; s: number; x: number; y: number; z: number; tx: number; tz: number; rx: number; rz: number; lateralOffset: number; halfWidth: number; bank: number; distSq: number }`
    - `GhostFrame`: `{ t: number; x: number; y: number; z: number; h: number; sl: number; p: number }`
    - `TrackRecord`: `{ bestTotalTimeMs: number; bestLapMs: number; medal: MedalRank; carId: CarModelId; recordedAt: string }`
    - `RaceTelemetry`: `{ phase: 'countdown' | 'racing' | 'finished'; countdownValue: number; raceTimeMs: number; currentLap: number; totalLaps: number; speedKmh: number; driftAngleDeg: number; isDrifting: boolean; nitroTanks: number; nitroCharge: number; activeBoost: 'none' | 'start' | 'mini' | 'n2o' | 'cw' | 'cww'; miniTurboReady: boolean; miniTurboCharges: number; splitDeltaMs: number | null; bannerText: string | null; bannerTone: 'cyan' | 'amber' | 'magenta' | 'green'; playerPos: { x: number; z: number }; ghostPos: { x: number; z: number } | null; ghostEnabled: boolean; muted: boolean; cameraMode: 'chase' | 'close' }`
  - `src/cars/carCatalog.ts`:
    - `JDM_PAINT_PRESETS: ReadonlyArray<{ name: string; hex: string }>` (12 curated JDM colors)
    - `UNDERGLOW_PRESETS: ReadonlyArray<{ name: string; hex: string | null }>` (Off + 7 neon colors)
    - `FLAME_COLORS: Record<FlameColorId, { name: string; outer: string; inner: string }>`
    - `CAR_CATALOG: ReadonlyArray<CarSpec>` (4 cars with exact default tuning presets from Spec §5.3.7)
    - `getCarSpec(id: CarModelId): CarSpec`
    - `createDefaultCustomization(id: CarModelId): CarCustomization` (returns deep clone)
    - `clampTuning(tuning: Partial<HandlingTuning>, fallback: HandlingTuning): HandlingTuning`

- [ ] **Step 1: Initialize project files & install dependencies**

Create `package.json` (`"type": "module"`, scripts `dev`, `build`, `preview`, `test: "vitest run"`), `tsconfig.json` (`strict: true`, `target: "ES2022"`, `moduleResolution: "Bundler"`), `vite.config.ts`, `.gitignore` (`node_modules`, `dist`), and minimal `index.html` mounting `<canvas id="game-canvas"></canvas>` and `<div id="ui-root"></div>` with `<script type="module" src="/src/main.ts"></script>`. Initialize git repo (`git init`) and install `three` + devDependencies (`vite`, `typescript`, `@types/three`, `vitest`) via `npm.cmd install`.

- [ ] **Step 2: Write the failing catalog test**

In `tests/carCatalog.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import {
  CAR_CATALOG,
  JDM_PAINT_PRESETS,
  UNDERGLOW_PRESETS,
  clampTuning,
  createDefaultCustomization,
  getCarSpec,
} from '../src/cars/carCatalog';

describe('carCatalog', () => {
  it('defines all 4 original JDM cars with exact spec default tuning presets', () => {
    expect(CAR_CATALOG.map((c) => c.id)).toEqual(['hachi-k', 'kuro-r', 'shiro-s', 'raiden-g']);
    expect(getCarSpec('hachi-k').defaultCustomization.tuning).toEqual({
      driftSensitivity: 0.35,
      counterSteerSnap: 0.3,
      driftTightness: 0.25,
    });
    expect(getCarSpec('kuro-r').defaultCustomization.tuning).toEqual({
      driftSensitivity: 0.2,
      counterSteerSnap: 0.15,
      driftTightness: 0.45,
    });
    expect(getCarSpec('shiro-s').defaultCustomization.tuning).toEqual({
      driftSensitivity: 0.4,
      counterSteerSnap: -0.1,
      driftTightness: -0.2,
    });
    expect(getCarSpec('raiden-g').defaultCustomization.tuning).toEqual({
      driftSensitivity: -0.15,
      counterSteerSnap: 0.4,
      driftTightness: -0.3,
    });
  });

  it('provides 12 paint presets, 8 underglow presets (off + 7), deep-cloned defaults, and clamps tuning to [-1, 1]', () => {
    expect(JDM_PAINT_PRESETS).toHaveLength(12);
    expect(UNDERGLOW_PRESETS).toHaveLength(8);
    expect(UNDERGLOW_PRESETS[0].hex).toBeNull();

    const a = createDefaultCustomization('hachi-k');
    a.tuning.driftSensitivity = -1;
    expect(createDefaultCustomization('hachi-k').tuning.driftSensitivity).toBe(0.35);

    expect(
      clampTuning(
        { driftSensitivity: 5, counterSteerSnap: -3, driftTightness: Number.NaN },
        { driftSensitivity: 0, counterSteerSnap: 0, driftTightness: 0.25 },
      ),
    ).toEqual({ driftSensitivity: 1, counterSteerSnap: -1, driftTightness: 0.25 });
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npm.cmd test -- tests/carCatalog.test.ts`
Expected: FAIL because `src/cars/carCatalog.ts` does not exist yet.

- [ ] **Step 4: Implement `src/types/game.ts` and `src/cars/carCatalog.ts`**

Define all shared interfaces in `src/types/game.ts` and the 4 original JDM car specs + color/underglow/flame presets in `src/cars/carCatalog.ts` matching Spec §§4–6 verbatim.

- [ ] **Step 5: Run test & typecheck to verify pass**

Run: `npm.cmd test -- tests/carCatalog.test.ts && npx.cmd tsc --noEmit`
Expected: PASS (all tests green, 0 TypeScript errors).

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json tsconfig.json vite.config.ts .gitignore index.html src/types/game.ts src/cars/carCatalog.ts tests/carCatalog.test.ts docs/superpowers/
git commit -m "feat: scaffold Vite+TS+Three project, core types, and 4 original JDM car presets"
```

---

### Task 2: ZingSpeed Drift Physics Engine (Pure TS)

**Files:**
- Create: `src/physics/driftPhysics.ts`
- Test: `tests/driftPhysics.test.ts`

**Interfaces:**
- Consumes: `CarPhysicsState`, `HandlingTuning`, `InputState`, `TrackProjection`, `DriftState`, `NitroTier` from `src/types/game.ts`.
- Produces:
  - `FIXED_DT = 1 / 60`
  - `SPEED_CAPS`: `{ base: 60.0, startBoost: 71.0, miniTurbo: 70.5, n2o: 77.5, cw: 82.0, cww: 86.0 }`
  - `BOOST_DURATIONS`: `{ startBoost: 1.1, miniTurbo: 0.68, n2o: 3.0, cwwBonus: 0.25, n2oUpgradeWindow: 0.55, cwExtendWindow: 0.65, recentMtGrace: 0.5, n2oChainThreshold: 0.5 }`
  - `PhysicsEvents`: `{ wallHitSeverity: 'none' | 'graze' | 'medium' | 'hard'; wallHitPoint: { x: number; z: number } | null; triggeredBoost: 'none' | 'start' | 'mini' | 'n2o' | 'cw' | 'cww'; driftJustExited: boolean }`
  - `createInitialPhysicsState(spawn: { x: number; y: number; z: number; heading: number }): CarPhysicsState`
  - `tryTriggerStartBoost(state: CarPhysicsState, timeSinceGoSec: number): boolean`
  - `stepCarPhysics(state: CarPhysicsState, input: InputState, tuning: HandlingTuning, projectFn: (x: number, z: number, hintIdx: number) => TrackProjection, dt?: number): PhysicsEvents`
  - `getActiveSpeedCap(state: CarPhysicsState): number`
  - `wrapAngle(rad: number): number`

- [ ] **Step 1: Write the failing physics test suite**

In `tests/driftPhysics.test.ts`, assert every core ZingSpeed mechanic + Review Focus #2:
- `accelerates cleanly to base cruise cap (60.0 m/s) regardless of handling slider extremes` (fairness invariant across `(-1,-1,-1)`, `(0,0,0)`, `(+1,+1,+1)`).
- `requires speed >= 22 m/s to enter drift; holding Shift at low speed stays GRIP and produces no NaN when reversing`.
- `entering drift with Shift+Steer builds controlled slipAngle (26°–48°), charges N2O up to 2 stored tanks + 1.0 partial cap, and keeps >= 88% cruise momentum`.
- `short clean drift (0.55s) grants 1 Mini-Turbo charge; long clean drift (>= 1.05s) grants Double Mini-Turbo (2 charges with 0.15s lockout)`.
- `holding W continuously does NOT auto-fire Mini-Turbo; rising-edge throttlePressed or miniTurboPressed fires it and boosts toward 70.5 m/s`.
- `N2O (Space) activates 77.5 m/s for 3.0s; double-tapping Space while nitroRemaining > 0.50s is locked out and does NOT burn tank 2; pressing Space at <= 0.50s chains tank 2`.
- `CW (1 MT + N2O) upgrades to 82.0 m/s without shortening N2O; CWW (C -> W -> W) and WCW (W -> C -> W) upgrade to 86.0 m/s capped at <= 3.00s total; late MT after nitroUpgradeWindow expires cannot extend an expiring N2O tank into CWW`.
- `Start Boost fires inside 0.35s GO window (71.0 m/s for 1.10s) and ignores taps after 0.35s`.
- `wall collision clamps lateral offset strictly inside halfWidth - carHalfWidth, glides along tangent, drops speed & invalidates driftClean on hard impact, and NEVER deletes stored full N2O tanks`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm.cmd test -- tests/driftPhysics.test.ts`
Expected: FAIL with module not found.

- [ ] **Step 3: Implement `src/physics/driftPhysics.ts`**

Implement the pure-TS kinematic drift model and layered boost state machine matching Spec §5.1–§5.3 exactly:
- Smooth acceleration toward `getActiveSpeedCap(state)` using active boost acceleration multiplier (`1.0x` base, `1.75x` start, `1.70x` MT, `1.95x` N2O, `2.15x` CW, `2.35x` CWW) and gentle decay (`14 m/s²`) when speed exceeds cap after boost ends.
- Drift entry/hold/counter-steer exit with `driftSensitivity (±18%)`, `counterSteerSnap (±20%)`, `driftTightness (±15%)` modulating feel only (tighter inner carving trades slightly more corner slip drag vs wider sweeping arc, zero change to speed caps or N2O ceiling).
- Exact layered `nitroRemaining` / `nitroTier` / `nitroUpgradeWindow` + `miniTurboRemaining` / `recentMiniTurboTimer` + `miniTurboCharges` / `miniTurboLockout` state transitions.
- Tangential wall-slide clamping using `projectFn(nextX, nextZ, state.splineIndex)` with graze (`<18°`, 6% loss), medium (`18°–40°`, 22% loss + `driftClean=false` + 35% partial charge drop), and hard (`>40°`, 38% loss + cancel drift & partial charge; full `nitroTanks` untouched).

- [ ] **Step 4: Run tests to verify pass**

Run: `npm.cmd test -- tests/driftPhysics.test.ts && npx.cmd tsc --noEmit`
Expected: PASS (all physics & fairness assertions green).

- [ ] **Step 5: Commit**

```bash
git add src/physics/driftPhysics.ts tests/driftPhysics.test.ts
git commit -m "feat: implement pure-TS ZingSpeed drift physics with CW/CWW boost machine"
```

---

### Task 3: Spline Track Engine, 4 Japanese Maps & 3D Track Scene Builder

**Files:**
- Create: `src/tracks/splineTrack.ts`
- Create: `src/tracks/maps.ts`
- Create: `src/tracks/trackSceneBuilder.ts`
- Test: `tests/splineTrack.test.ts`

**Interfaces:**
- Consumes: `MapId`, `MedalRank`, `TrackSample`, `TrackProjection` from `src/types/game.ts`.
- Produces:
  - `src/tracks/splineTrack.ts`:
    - `TrackControlPoint`: `{ x: number; y: number; z: number; width: number; bank: number }`
    - `SplineTrackData`: `{ samples: TrackSample[]; totalLength: number; bounds: { minX: number; maxX: number; minZ: number; maxZ: number } }`
    - `buildTrackSpline(controlPoints: ReadonlyArray<TrackControlPoint>, sampleCount?: number): SplineTrackData` (default `sampleCount = 600`, uniform arc-length reparameterized closed Catmull-Rom spline)
    - `projectToTrack(track: SplineTrackData, x: number, z: number, hintIndex?: number): TrackProjection` (local `±25` sample window with global fallback)
    - `LapTrackerState`: `{ currentLap: number; totalLaps: number; passedCp1: boolean; passedCp2: boolean; lastS: number; lapStartTimeMs: number; lapTimesMs: number[]; finished: boolean }`
    - `createLapTracker(totalLaps: number): LapTrackerState`
    - `updateLapTracker(tracker: LapTrackerState, s: number, raceTimeMs: number): { lapCompleted: boolean; completedLapMs: number | null; raceFinished: boolean }`
    - `buildTrackSvgPath(track: SplineTrackData, width?: number, height?: number, padding?: number): { pathD: string; toSvgPoint: (x: number, z: number) => { sx: number; sy: number } }`
  - `src/tracks/maps.ts`:
    - `MapDefinition`: `{ id: MapId; name: string; subtitle: string; theme: 'touge' | 'wangan' | 'ebisu' | 'dockyard'; difficulty: 1 | 2 | 3 | 4; laps: number; medalTimesMs: { S: number; A: number; B: number }; skyTop: string; skyBottom: string; fogColor: string; fogNear: number; fogFar: number; ambientColor: string; sunColor: string; controlPoints: ReadonlyArray<TrackControlPoint> }`
    - `MAP_DEFINITIONS: ReadonlyArray<MapDefinition>` (`touge`, `wangan`, `ebisu`, `dockyard`)
    - `getMapDefinition(id: MapId): MapDefinition`
    - `computeMedal(mapId: MapId, totalTimeMs: number): MedalRank`
  - `src/tracks/trackSceneBuilder.ts`:
    - `BuiltTrackScene`: `{ group: THREE.Group; dispose: () => void }`
    - `buildTrackScene(mapDef: MapDefinition, track: SplineTrackData): BuiltTrackScene`

- [ ] **Step 1: Write the failing track & map tests**

In `tests/splineTrack.test.ts`, assert:
- `buildTrackSpline` builds smooth closed loops with `600` samples, finite normals/tangents, positive track lengths (`>= 900m` per lap), and **zero self-intersections** (non-adjacent road segments keep horizontal center-to-center distance `> (widthA + widthB) * 0.55` unless vertical elevation clearance `|yA - yB| >= 8m`) across all 4 maps (`touge`, `wangan`, `ebisu`, `dockyard`).
- `projectToTrack` returns near-zero lateral offset on track center points, accurate signed offset on left/right edges, and works even when `hintIndex` is stale or `0`.
- **Review Focus #3 (Anti-cheat & reverse crossing)**: `updateLapTracker` does NOT increment lap when crossing backward (`0.02 -> 0.98`) or toggling forward/backward around start (`0.98 -> 0.02` without hitting `0.33` and `0.66`), and accurately increments lap & finishes race after completing `totalLaps` forward laps with checkpoints in order (`0.33` then `0.66`).
- `computeMedal` awards `S / A / B / C` accurately against each map's sorted thresholds (`S < A < B`).

- [ ] **Step 2: Run test to verify it fails**

Run: `npm.cmd test -- tests/splineTrack.test.ts`
Expected: FAIL with module not found.

- [ ] **Step 3: Implement `splineTrack.ts`, `maps.ts`, and `trackSceneBuilder.ts`**

1. `src/tracks/splineTrack.ts`: Pure-TS closed Catmull-Rom 3D curve interpolation, arc-length resampling to `600` uniform samples, curvature computation `|dTangent/ds|`, local+global closest-point projection, ordered checkpoint lap tracker, and SVG path converter.
2. `src/tracks/maps.ts`: Craft 4 distinct, exhilarating, non-self-intersecting Japanese track layouts:
   - `touge` (**Đèo Akina** — 2 laps, mountain switchbacks & elevation flow, twilight indigo + amber lamps).
   - `wangan` (**Cao Tốc Wangan** — 2 laps, wide high-speed sweepers + twin CWW straights, Tokyo midnight navy + cyan/magenta towers).
   - `ebisu` (**Sân Đua Ebisu** — 3 laps, linked S-curves + stadium sweeper + hairpin, golden-hour sunset).
   - `dockyard` (**Cảng Yokohama** — 3 laps, container chicanes + fast harbor straights + crane plaza hairpin, dark teal night harbor).
3. `src/tracks/trackSceneBuilder.ts`: Procedural Three.js track ribbon (asphalt canvas texture with dashed center & edge lines), alternating red/white apex rumble curbs, guardrails/concrete barriers, glowing outer corner chevrons (`>>>`/`<<<`) wherever `|curvature|` exceeds corner threshold, illuminated Start/Finish Japanese arch + checkered line + subtle sector arches at `s=0.33` & `0.66`, ground terrain skirt, sky dome gradient, and distinct lightweight themed scenery for each of the 4 maps (all tracked for clean `dispose()`).

- [ ] **Step 4: Run tests & typecheck to verify pass**

Run: `npm.cmd test -- tests/splineTrack.test.ts && npx.cmd tsc --noEmit`
Expected: PASS (all 4 maps verified non-self-intersecting, projection accurate, anti-cheat laps verified).

- [ ] **Step 5: Commit**

```bash
git add src/tracks/splineTrack.ts src/tracks/maps.ts src/tracks/trackSceneBuilder.ts tests/splineTrack.test.ts
git commit -m "feat: add spline track math, 4 Japanese maps, anti-cheat lap tracker, and 3D scenery builder"
```

---

### Task 4: Persistence Storage & Ghost Car Recorder / Player

**Files:**
- Create: `src/storage/storage.ts`
- Create: `src/race/ghost.ts`
- Test: `tests/storageAndGhost.test.ts`

**Interfaces:**
- Consumes: `CarCustomization`, `CarModelId`, `GhostFrame`, `MapId`, `MedalRank`, `TrackRecord` from `src/types/game.ts`; `createDefaultCustomization`, `clampTuning` from `src/cars/carCatalog.ts`.
- Produces:
  - `src/storage/storage.ts`:
    - `STORAGE_KEY = 'jdm_drift_rush_v1'`
    - `StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>`
    - `PersistedData`: `{ version: 1; selectedMapId: MapId; selectedCarId: CarModelId; records: Partial<Record<MapId, TrackRecord>>; ghosts: Partial<Record<MapId, GhostFrame[]>>; customizations: Partial<Record<CarModelId, CarCustomization>> }`
    - `GameStorage` class (takes optional `StorageLike` for unit testing, defaults to `window.localStorage`):
      - `load(): PersistedData`
      - `getRecord(mapId: MapId): TrackRecord | null`
      - `getGhost(mapId: MapId): GhostFrame[] | null`
      - `getCustomization(carId: CarModelId): CarCustomization`
      - `saveCustomization(carId: CarModelId, custom: CarCustomization): void`
      - `saveSelection(mapId: MapId, carId: CarModelId): void`
      - `submitRaceResult(mapId: MapId, result: { totalTimeMs: number; bestLapMs: number; medal: MedalRank; carId: CarModelId; ghostFrames: GhostFrame[] }): { isNewTotalRecord: boolean; isNewBestLap: boolean; previousBestTotalMs: number | null; record: TrackRecord }`
  - `src/race/ghost.ts`:
    - `GHOST_SAMPLE_INTERVAL_SEC = 0.05` (`20 Hz`)
    - `GhostRecorder`: `reset()`, `sample(raceTimeSec: number, state: { x: number; y: number; z: number; heading: number; slipAngle: number; progress: number }, force?: boolean)`, `getFrames(): GhostFrame[]`
    - `sampleGhostAtTime(frames: ReadonlyArray<GhostFrame>, timeSec: number): GhostFrame | null` (binary search + linear lerp + shortest-angle interpolation across `±π`)
    - `computeSplitDeltaMs(ghostFrames: ReadonlyArray<GhostFrame> | null, currentProgress: number, currentRaceTimeSec: number): number | null` (interpolates ghost's time at player's total progress `lapIndex + s` to compute live `±ms` delta vs PB!)

- [ ] **Step 1: Write the failing storage & ghost tests**

In `tests/storageAndGhost.test.ts`, assert:
- `submitRaceResult` saves first record + ghost, updates `bestTotalTimeMs` & replaces ghost only when beaten, preserves an independently faster `bestLapMs` even when total time wasn't beaten.
- **Review Focus #4 (Corrupt JSON & `QuotaExceededError`)**: Corrupt JSON in `StorageLike` falls back cleanly to empty defaults without throwing; when `setItem` throws `QuotaExceededError` on ghost-heavy payload, `GameStorage` retries without the new ghost (or pruning oldest ghosts) so the player's `TrackRecord` is ALWAYS preserved.
- `GhostRecorder` quantizes values to 2 decimals at `20 Hz` intervals.
- `sampleGhostAtTime` interpolates smoothly mid-interval AND correctly takes the shortest angular path across `±π` (e.g., `+3.10 rad` to `-3.10 rad` interpolates through `±π`, NOT `0`).
- `computeSplitDeltaMs` returns negative delta when player is ahead of PB pace and positive when behind.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm.cmd test -- tests/storageAndGhost.test.ts`
Expected: FAIL with module not found.

- [ ] **Step 3: Implement `src/storage/storage.ts` and `src/race/ghost.ts`**

Implement resilient persistence with schema validation, quota fallback, `20 Hz` quantized Ghost recording, shortest-angle Ghost interpolation, and progress-based live split delta calculation.

- [ ] **Step 4: Run tests to verify pass**

Run: `npm.cmd test -- tests/storageAndGhost.test.ts && npx.cmd tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/storage/storage.ts src/race/ghost.ts tests/storageAndGhost.test.ts
git commit -m "feat: add resilient localStorage records, ghost recorder/interpolator, and PB split delta"
```

---

### Task 5: Procedural 3D JDM Car Builder & Live Customization Rig

**Files:**
- Create: `src/cars/liveryCanvas.ts`
- Create: `src/cars/carBuilder.ts`
- Test: `tests/carBuilder.test.ts`

**Interfaces:**
- Consumes: `CarCustomization`, `CarModelId`, `CarSpec`, `LiveryStyle`, `NitroTier` from `src/types/game.ts`; `FLAME_COLORS`, `getCarSpec` from `src/cars/carCatalog.ts`.
- Produces:
  - `src/cars/liveryCanvas.ts`:
    - `createLiveryTexture(bodyColor: string, livery: LiveryStyle, numberPlate: string): THREE.CanvasTexture` (512×512 canvas with crisp original JDM styling: `solid`, `stripes`, `panda`, `kanjo`, `sunset`; safe headless fallback if no DOM canvas)
  - `src/cars/carBuilder.ts`:
    - `CarVisualUpdate`: `{ wheelSpinRad: number; steerRad: number; braking: boolean; boostTier: 'none' | 'start' | 'mini' | 'n2o' | 'cw' | 'cww'; timeSec: number }`
    - `BuiltJdmCar`: `{ root: THREE.Group; update: (state: CarVisualUpdate) => void; dispose: () => void }`
    - `buildJdmCar(carId: CarModelId, custom: CarCustomization, options?: { ghost?: boolean; headlightBeam?: boolean }): BuiltJdmCar`

- [ ] **Step 1: Write the failing car builder tests**

In `tests/carBuilder.test.ts`, assert:
- `buildJdmCar` builds a valid `THREE.Group` with distinct named sub-assemblies (`chassis`, `wheels`, `spoiler`, `bodykit`, `flames`) for all 4 JDM models (`hachi-k`, `kuro-r`, `shiro-s`, `raiden-g`) and across all spoiler/bodykit/rim/underglow combinations without throwing.
- `ghost: true` builds a translucent ghost car mesh with zero opaque underglow/shadow clutter.
- `update()` rotates wheel spin/steer pivots, toggles brake-light emissive boost, and scales twin nitro flame cones (`0` when `'none'`, progressively larger for `'mini'`, `'n2o'`, `'cw'`, `'cww'`).
- **Review Focus #5 (GPU resource cleanup)**: Calling `dispose()` cleanly invokes `.dispose()` on all created geometries, materials, and textures without error.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm.cmd test -- tests/carBuilder.test.ts`
Expected: FAIL with module not found.

- [ ] **Step 3: Implement `src/cars/liveryCanvas.ts` and `src/cars/carBuilder.ts`**

Craft genuinely handsome, sculpted procedural 3D JDM cars (~450–750 triangles each, zero boxy "two-cube" look):
- Side-profile `THREE.ExtrudeGeometry` with bevels tailored to each of the 4 silhouettes (`hachi-k` crisp 80s hatchback liftback + pop-up headlight housings; `kuro-r` sleek low curved coupe + full-width smoked rear bar; `shiro-s` aggressive swept-nose drift coupe + twin slanted cannon exhausts; `raiden-g` chiseled 90s boxy sport silhouette + iconic quad glowing round red taillights).
- Slightly inset dark glossy greenhouse windows with pillars, hood scoop/vent, front intake grille, rear diffuser, metallic exhaust tips, headlight beams (optional on night maps), and ground blob shadow.
- 4 independent wheel assemblies (front steer pivot + camber tilt + spinning tire + 4 distinct procedural rim geometries: `star5`, `dish6`, `mesh`, `turbofan` + brake disc & red/gold caliper inside).
- Live swappable spoilers (`stock`, `ducktail`, `gt`, `chassis`), bodykits (`stock`, `street`, `widebody` with flared overfenders + splitter + quad-fin diffuser), ride height drop, camber angle (`0°–10°`), radial canvas underglow quad, and twin nested nitro exhaust flame cones tinted by `custom.flameColor` (shifting to bright plasma overdrive during `CWW`).

- [ ] **Step 4: Run tests & typecheck to verify pass**

Run: `npm.cmd test -- tests/carBuilder.test.ts && npx.cmd tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/cars/liveryCanvas.ts src/cars/carBuilder.ts tests/carBuilder.test.ts
git commit -m "feat: build procedural 3D JDM car models with modular bodykits, spoilers, rims, stance, and livery"
```

---

### Task 6: Dynamic Camera Rig, Pooled Race VFX & Procedural Web Audio

**Files:**
- Create: `src/race/cameraRig.ts`
- Create: `src/race/vfx.ts`
- Create: `src/audio/soundEngine.ts`

**Interfaces:**
- Consumes: `CarPhysicsState`, `FlameColorId` from `src/types/game.ts`; `PhysicsEvents` from `src/physics/driftPhysics.ts`.
- Produces:
  - `src/race/cameraRig.ts`:
    - `CameraMode = 'chase' | 'close'`
    - `ChaseCameraRig` class: `reset(state: CarPhysicsState)`, `toggleMode(): CameraMode`, `update(camera: THREE.PerspectiveCamera, state: CarPhysicsState, dt: number)` (smooth follow spring, drift lateral apex look-ahead, FOV `62° -> 78°` on N2O/CWW, subtle shake at `> 260 km/h`)
    - `GarageOrbitRig` class: `attach(domElement: HTMLElement)`, `detach()`, `update(camera: THREE.PerspectiveCamera, dt: number)` (smooth horizontal drag orbit + gentle idle rotation around turntable center)
  - `src/race/vfx.ts`:
    - `RaceVfxManager` class: `constructor(scene: THREE.Scene)`, `update(state: CarPhysicsState, events: PhysicsEvents, dt: number)`, `reset()`, `dispose()`
    - Pooled twin rear-tire skidmark quads laid smoothly on road surface during drift (`|slipAngle| > 10°`), pooled billowy tire-smoke puffs rising from rear tires, pooled bright orange metallic wall-scrape sparks on wall hits — fixed ring buffers with zero per-frame allocations.
  - `src/audio/soundEngine.ts`:
    - `SoundEngine` class: `unlock()`, `setMuted(muted: boolean)`, `isMuted(): boolean`, `updateDriving(state: CarPhysicsState, events: PhysicsEvents, active: boolean)`, `playCountdownBeep(isGo: boolean)`, `playLapChime(isFinal: boolean)`, `playNewRecordFanfare()`, `stopDriving()`, `dispose()`

- [ ] **Step 1: Implement `src/race/cameraRig.ts`**

Build `ChaseCameraRig` (ZingSpeed-feel responsive chase camera showing the rear drifting angle and corner apex clearly, with dynamic FOV surge on N2O/CW/CWW) and `GarageOrbitRig` (pointer drag orbit + smooth damping + auto-rotate).

- [ ] **Step 2: Implement `src/race/vfx.ts`**

Build `RaceVfxManager` using fixed ring-buffered `THREE.InstancedMesh` / pre-allocated geometry pools for skidmarks (max 360 twin marks), tire smoke puffs (max 90 instances), and wall sparks (max 60 instances), with full `reset()` and `dispose()`.

- [ ] **Step 3: Implement `src/audio/soundEngine.ts`**

Build Web Audio API synthesizer with sawtooth+triangle dual-oscillator JDM engine (6-speed simulated gear-ratio sawtooth pitch curve + boost turbine harmonic), bandpass-filtered noise tire screech proportional to `|slipAngle|`, punchy boost ignition whooshes (`mini`, `n2o`, `cw`, `cww`), wall-scrape crunch, and crisp countdown/lap chimes. Must degrade cleanly to silent no-op if `AudioContext` is absent or blocked.

- [ ] **Step 4: Verify TypeScript compilation**

Run: `npx.cmd tsc --noEmit`
Expected: PASS (0 errors).

- [ ] **Step 5: Commit**

```bash
git add src/race/cameraRig.ts src/race/vfx.ts src/audio/soundEngine.ts
git commit -m "feat: add chase/garage camera rigs, pooled drift VFX, and procedural Web Audio synth"
```

---

### Task 7: Arcade UI Views (Map Select, 3D Garage Customizer, Race HUD & Results)

**Files:**
- Create: `src/styles/main.css`
- Create: `src/ui/format.ts`
- Create: `src/ui/mapSelectView.ts`
- Create: `src/ui/garageView.ts`
- Create: `src/ui/raceHudView.ts`
- Create: `src/ui/resultsView.ts`

**Interfaces:**
- Consumes: `CarCustomization`, `CarModelId`, `MapId`, `MedalRank`, `RaceTelemetry`, `TrackRecord` from `src/types/game.ts`; `CAR_CATALOG`, `FLAME_COLORS`, `JDM_PAINT_PRESETS`, `UNDERGLOW_PRESETS` from `src/cars/carCatalog.ts`; `MAP_DEFINITIONS`, `MapDefinition` from `src/tracks/maps.ts`; `buildTrackSvgPath`, `SplineTrackData` from `src/tracks/splineTrack.ts`.
- Produces:
  - `src/ui/format.ts`: `formatTimeMs(ms: number): string` (`MM:SS.cc`), `formatDeltaMs(ms: number): string` (`-0.42s` / `+1.15s`)
  - `src/ui/mapSelectView.ts`: `renderMapSelectView(container: HTMLElement, params: { selectedMapId: MapId; tracks: Record<MapId, SplineTrackData>; records: Partial<Record<MapId, TrackRecord>>; onSelectMap: (id: MapId) => void; onContinueToGarage: (id: MapId) => void }): void`
  - `src/ui/garageView.ts`: `renderGarageView(container: HTMLElement, params: { mapDef: MapDefinition; selectedCarId: CarModelId; customization: CarCustomization; onSelectCar: (id: CarModelId) => void; onChangeCustomization: (next: CarCustomization) => void; onResetCustomization: () => void; onBackToMaps: () => void; onStartRace: () => void }): void`
  - `src/ui/raceHudView.ts`: `RaceHudController` (`mount(container, mapDef, track, bestRecord, hasGhost)`, `update(telemetry: RaceTelemetry)`, `setPaused(paused: boolean)`, `setCallbacks(cbs)`, `unmount()`)
  - `src/ui/resultsView.ts`: `renderResultsView(container: HTMLElement, params: { mapDef: MapDefinition; carName: string; totalTimeMs: number; bestLapMs: number; lapTimesMs: number[]; medal: MedalRank; isNewTotalRecord: boolean; previousBestTotalMs: number | null; onRetry: () => void; onGarage: () => void; onMapSelect: () => void }): void`

- [ ] **Step 1: Implement `src/styles/main.css` and `src/ui/format.ts`**

Craft a sharp, readable Japanese midnight-arcade theme (dark translucent glass HUD cards, crisp cyan/crimson/amber accents, monospace tabular numerals for timers/kmh, unobtrusive layout leaving the center 3D viewport unobstructed, radial speed-line vignette triggered via CSS custom property `--speed-lines` during N2O/CWW).

- [ ] **Step 2: Implement `mapSelectView.ts`, `garageView.ts`, `raceHudView.ts`, and `resultsView.ts`**

- `mapSelectView`: 4 Japanese map cards with SVG track layout preview, difficulty stars, lap count, S/A/B target times, current PB & Medal badge, and primary `CHỌN XE & ĐỘ XE` action.
- `garageView`: Left vertical JDM car selector (4 cars + archetype badge); transparent center for live 3D drag-to-orbit turntable; right customizer panel with 2 tabs (`Ngoại hình` covering color presets + hex picker, finish, livery, spoiler, bodykit, rims + rim color, ride height, camber, underglow, N2O flame color; `Setup Lái` covering the 3 balanced handling sliders + Reset button) and bold `BẮT ĐẦU ĐUA` CTA.
- `raceHudView`: Zero-GC DOM updates per frame (cached element refs): Lap `1/2`, live timer, live PB split delta (`-0.42s` green / `+0.18s` red), SVG minimap with live player & ghost dots, `3-2-1-GO!` countdown overlay, pulsing `⚡ TIỂU PHUN [W / E]` prompt, `CW BOOST!` / `★ CWW MAX!` / `PERFECT START!` banners, digital speedometer (`km/h`), drift angle arc/readout, 2 N2O tank slots + fill gauge, Ghost/Audio toggle badges, compact keyboard hint bar, and `Esc` pause menu.
- `resultsView`: Medal showcase (`S/A/B/C`), `KỶ LỤC MỚI!` animated badge when beaten, lap-by-lap breakdown, delta vs old PB, and Retry / Garage / Change Map actions.

- [ ] **Step 3: Verify TypeScript compilation**

Run: `npx.cmd tsc --noEmit`
Expected: PASS (0 errors).

- [ ] **Step 4: Commit**

```bash
git add src/styles/main.css src/ui/format.ts src/ui/mapSelectView.ts src/ui/garageView.ts src/ui/raceHudView.ts src/ui/resultsView.ts
git commit -m "feat: implement Map Select, 3D Garage Customizer, Race HUD, and Results UI views"
```

---

### Task 8: Race Session Orchestrator, Main App Shell, Medal Calibration & Full Verification

**Files:**
- Create: `src/race/raceSession.ts`
- Create: `src/main.ts`
- Modify: `src/tracks/maps.ts` (if empirical simulation shows any map's S/A/B medal par times need fine calibration)
- Test: `tests/raceSession.test.ts`

**Interfaces:**
- Consumes: All modules from Tasks 1–7.
- Produces:
  - `src/race/raceSession.ts`:
    - `RaceSessionController`: pure-steppable race coordinator + 3D scene driver (`start()`, `restart()`, `stepFrame(rawDtSec: number, input: InputState)`, `togglePause()`, `toggleCamera()`, `toggleGhost()`, `dispose()`)
    - `simulateAutonomousRun(mapId: MapId): { totalTimeMs: number; lapTimesMs: number[]; maxKmh: number }` (lightweight pure-TS test helper using `driftPhysics` + `splineTrack` to verify every map is cleanly drivable and medal par times are accurately calibrated!)
  - `src/main.ts`:
    - Unified `THREE.WebGLRenderer` (`antialias: true`, `shadowMap.enabled = false`, DPR capped `<= 2`), screen FSM (`map-select` | `garage` | `race` | `results`), Garage 3D turntable scene (grid floor, neon rim lights, instant live car rebuild with clean disposal on every customizer edit), keyboard listener with accurate rising-edge latches (`throttlePressed`, `nitroPressed`, `miniTurboPressed`, `R`, `C`, `G`, `M`, `Esc`).

- [ ] **Step 1: Write the failing `tests/raceSession.test.ts`**

Assert:
- **Review Focus #1 (`dt` clamp)**: Passing a `2.5s` tab-switch frame delta advances physics by at most `0.05s` (`3` fixed `1/60s` steps), keeping car inside track bounds without teleporting.
- **Review Focus #5 (clean restart)**: Restarting resets race clock to `0`, laps to `1`, checkpoints cleared, N2O tanks/charge to `0`, ghost recorder cleared, and spawn position exact.
- **Empirical Map Drivability & Medal Calibration**: Running `simulateAutonomousRun(mapId)` across all 4 maps (`touge`, `wangan`, `ebisu`, `dockyard`) completes all laps cleanly without getting stuck, achieves `maxKmh > 250`, and verifies `medalTimesMs.S < medalTimesMs.A < medalTimesMs.B` are realistically calibrated around the simulated pace.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm.cmd test -- tests/raceSession.test.ts`
Expected: FAIL because `src/race/raceSession.ts` does not exist yet.

- [ ] **Step 3: Implement `src/race/raceSession.ts` and `src/main.ts` (and calibrate map medals if needed)**

Wire the entire application seamlessly:
- `RaceSessionController` runs fixed-timestep `1/60s` physics with `Math.min(rawDtSec, 0.05)` clamp, countdown `3-2-1-GO!` (`2.7s` total) + Start Boost check, Ghost Car sampling & rendering, VFX updates, Chase Camera updates, Web Audio updates, and finishes cleanly by invoking `GameStorage.submitRaceResult(...)` and transitioning to the Results screen.
- `main.ts` manages the single canvas/renderer, Garage turntable scene (stylized Japanese garage backdrop with subtle neon strip lights, reflective floor grid, smooth orbit rig, and instant car mesh swap with `.dispose()`), and all keyboard bindings (`WASD` / `Arrows`, `Shift`, `Space`/`Ctrl`, `E`/`X`, `R`, `C`, `G`, `M`, `Esc`).

- [ ] **Step 4: Run full automated test suite & production build**

Run: `npm.cmd test && npm.cmd run build`
Expected: ALL unit tests pass (Tasks 1–5 & 8) and Vite builds cleanly to `dist/` with zero TypeScript or bundler errors.

- [ ] **Step 5: Live Browser Verification (End-to-End Visual & Gameplay Check)**

Start Vite dev server (`npm.cmd run dev -- --port 5173`), inspect via browser testing across:
1. Map Select screen (all 4 maps visible with SVG previews & targets, zero layout overlap).
2. 3D Garage (switch all 4 JDM cars, customize paint/livery/spoiler/bodykit/rims/camber/underglow/tuning — confirm live 3D car updates cleanly & looks sharp).
3. Launch Race on multiple maps (verify countdown, Start Boost, driving, `Shift` drifting with skidmarks/smoke, Mini-Turbo prompt & activation, N2O + CWW boost flames/FOV/HUD, `R` instant restart, `Esc` pause, completing laps / recording PB & verifying Ghost Car appears on replay, zero console/page errors).

- [ ] **Step 6: Final Commit**

```bash
git add src/race/raceSession.ts src/main.ts src/tracks/maps.ts tests/raceSession.test.ts
git commit -m "feat: wire complete JDM Drift Rush race loop, 3D garage, calibrated maps, and verification tests"
```
