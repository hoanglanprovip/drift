# JDM Drift Rush — Design Specification

## 1. Intent & Core Experience

**JDM Drift Rush** is a 3D browser-based arcade drift racing game inspired by **ZingSpeed**'s signature high-speed drift-and-boost feel, styled around Japanese street and circuit drift culture.

Players enter the game, pick one of **4 Japanese-themed maps**, choose and customize one of **4 original JDM-inspired 3D cars** in a live 3D garage, and run **Time Attack** races to beat medal benchmarks and their own **Personal Best (PB)** records while racing alongside a translucent **Ghost Car** of their fastest run.

Graphics are intentionally kept clean, crisp, and lightweight (moderate stylization, no heavy shaders or real-time shadow maps) so the game sustains a locked 60 FPS on ordinary laptops while putting maximum craftsmanship into:
1. **ZingSpeed-feel drift & boost logic** (snappy drift entry, controlled high-speed slide, counter-steer snap, timed Mini-Turbo / Double Mini-Turbo, 2-slot N2O tanks, and CWW combo chaining).
2. **Track flow & corner readability** (elevation, banking, apex curbs, outer turn chevrons, varied curve radii across 4 distinct maps).
3. **Distinct, attractive procedural 3D JDM car models** with modular customization.
4. **Rewarding Time Attack loop** with split deltas, medals, and PB Ghost replay.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- **Authentic ZingSpeed arcade drift physics** in pure fixed-timestep TypeScript (`60 Hz`), completely deterministic and unit-tested.
- **4 original JDM-inspired 3D cars** built procedurally in Three.js with unmistakable Japanese sports silhouettes (no real automaker trademarks, logos, or exact copyrighted models).
- **4 distinct Japanese maps** generated from 3D closed Catmull-Rom splines with unique themes, track layouts, elevation profiles, and scenery.
- **Live 3D Garage customization** covering both **visuals** (color, finish, livery, spoiler, bodykit, rims, stance/camber, underglow, nitro flame color) and **fair, zero-sum handling setup** (drift sensitivity, counter-steer snap, drift arc tightness — never boosting max speed or nitro power so records stay fair).
- **Time Attack & Ghost system** persisted in `localStorage`: Best Total Time, Best Lap, S/A/B/C Medals, live split delta (`±0.00s`), and translucent Ghost Car replay of the player's PB on each map.
- **Procedural Web Audio** (engine rev/gear shifts, tire screech, Mini-Turbo pop, N2O/CWW roar, wall sparks, countdown/lap chimes) with mute toggle.

### Non-Goals
- Online multiplayer, backend servers, or global leaderboards.
- AI opponents, item battles, or car-to-car collision physics.
- Photorealistic PBR textures, dynamic weather, car destruction/flipping, or external `.glb`/audio CDN dependencies.
- Mobile touch controls (desktop keyboard primary).

### Anti-Goals (Failure Conditions)
- **Sluggish or spin-out-prone sim physics** where tapping drift kills momentum or spins the car backward.
- **Wall snags or out-of-bounds bugs** where hitting a guardrail stops the car dead or lets the player escape the track.
- **Boxy primitive cars** ("two stacked cubes") — every car must read immediately as a sleek Japanese tuner car from rear-chase and garage orbit views.
- **Flat, unreadable tracks** — sharp hairpins must be telegraphed ahead of time with glowing corner chevrons and red/white apex curbs.
- **Unfair customization** — visual or tuning choices must not create a "pay/config-to-win" top-speed gap that invalidates Time Attack records.

---

## 3. Constraints & Technical Approach

### Chosen Approach (Approved by User)
**Approach 1: Vite + TypeScript + Three.js + Custom Kinematic/Arcade Spline-Track Drift Physics + Procedural 3D Models & Scenery.**

| Approach Considered | Tradeoffs | Verdict |
|---|---|---|
| **1. Vite + TS + Three.js + Custom ZingSpeed Physics + Procedural 3D** | Exact ZingSpeed drift/CWW/wall-slide feel; tiny runtime dependency (`three` only); modular realtime car customization; 60 FPS on modest hardware; pure-TS physics fully unit-testable. Tradeoff: no realistic rollovers/ragdoll crashes (desirable for Time Attack). | **Selected** |
| 2. Vite + Three.js + Rapier/Cannon-es + External GLB models | Realistic suspension/collisions, but notoriously hard to tune for snappy ZingSpeed drift & wall-slide forgiveness; heavy bundle; brittle external GLB loading and inconsistent modular bodykits. | Rejected |
| 3. Single-file zero-build HTML + CDN Three.js | Zero setup, but unmaintainable at 4 maps + 4 modular cars + garage + ghost + physics tests, and breaks offline / on flaky CDNs. | Rejected |

### Tech Stack & Project Location
- **Path**: `C:\Users\hoang\.gemini\antigravity\scratch\jdm-drift-rush`
- **Runtime dependency**: `three` (zero UI framework bloat — clean HTML/CSS overlays driven directly by TypeScript modules).
- **Dev dependencies**: `vite`, `typescript`, `@types/three`, `vitest`.
- **Node/npm note**: Windows environment runs `node v24.22.3`; invoke `npm.cmd` in PowerShell scripts if execution policy blocks `npm.ps1`.

---

## 4. Gameplay Loop & User Flow

```text
[Map Select]  --->  [3D Garage & Customizer]  --->  [Time Attack Race]  --->  [Results & Record]
 (4 maps, PB,        (4 JDM cars, 3D orbit,         (3-2-1-GO!, HUD,         (New PB badge,
  medals,            visuals + balanced              Ghost Car, splits,       lap breakdown,
  minimap)           handling sliders)               R=retry, Esc=menu)       Retry / Garage / Maps)
```

1. **Map Select Screen**: Displays the 4 Japanese tracks as sleek cards with a 2D track-layout SVG preview, difficulty rating, lap count, target Medal times (`S / A / B / C`), and the player's current **Best Time** & **Best Lap** (or `Chưa có kỷ lục`). Selecting a map shows a live 3D preview backdrop or moves smoothly into the Garage.
2. **3D Garage & Customizer**:
   - Center viewport renders the chosen JDM car on a stylized Japanese garage turntable with smooth drag-to-orbit + auto-rotate, neon rim accent lighting, and floor reflection grid.
   - Left panel switches between the **4 JDM Car Models** (displaying archetype badge & balanced base flavor).
   - Right panel has 2 tabs:
     - **Ngoại hình (Visuals)**: Body color (12 JDM presets + custom hex picker), Paint finish (`Bóng / Ánh kim / Nhám`), Livery (`Trơn / Sọc Đua / Panda 2 Màu / Sọc Hông Kanjo / Họa Tiết Mặt Trời`), Spoiler (`Zin / Ducktail / Cánh GT / Cánh Đua Lớn`), Bodykit (`Zin / Lip Thể Thao / Widebody`), Rims (`5 Chấu / 6 Chấu Deep-Dish / Lưới Mesh / Turbofan`) + Rim color, Stance (`Độ thấp gầm` + `Góc nghiêng bánh Camber`), Underglow (`Tắt` + 7 màu), Exhaust N2O Flame color (`Xanh Cổ Điển / Tím Plasma / Hồng Sakura / Vàng / Lục`).
     - **Setup Lái (Balanced Tuning)**: 3 feel sliders (`Độ nhạy vào Drift`, `Lực kéo mũi thoát cua`, `Độ gắt góc Drift`) with a Reset-to-Default button.
   - Clicking **BẮT ĐẦU ĐUA (RACE)** launches directly into the selected map.
3. **Time Attack Race**:
   - `3 - 2 - 1 - GO!` countdown with **Start Boost (Phun Xuất Phát)** timing window on `GO!`.
   - Fixed number of laps (`2` laps on long tracks, `3` laps on circuit tracks), verified via sequential track-progress checkpoints so reverse-crossing the finish line cannot cheat a lap.
   - Translucent cyan **PB Ghost Car** spawns alongside the player if a saved PB exists for the current map (toggleable on/off in HUD or `G` key).
   - Quick shortcuts: `R` instant restart, `C` switch camera (`Chase Standard` / `Chase Close`), `G` toggle Ghost, `M` mute audio, `Esc` pause menu (Resume / Restart / Garage / Map Select).
4. **Results Screen**:
   - Shows Total Time, Best Lap, every lap split, Medal earned (`S / A / B / C`), delta vs previous PB, `KỶ LỤC MỚI! (NEW RECORD)` celebration banner if beaten, and buttons for **Đua lại (Phá kỷ lục)**, **Về Garage độ xe**, and **Đổi Map**.

---

## 5. ZingSpeed Drift Physics Specification (`src/physics/driftPhysics.ts`)

The physics module MUST be **pure TypeScript with zero Three.js imports** so it runs identically in browser and `vitest` unit tests at a fixed step `FIXED_DT = 1 / 60`.

### 5.1 Controls
| Action | Primary Keys | Alternate Keys |
|---|---|---|
| Accelerate / Gas & Mini-Turbo tap | `W` | `ArrowUp` |
| Brake / Reverse | `S` | `ArrowDown` |
| Steer Left / Right | `A` / `D` | `ArrowLeft` / `ArrowRight` |
| Drift | `Shift` (Left or Right) | — |
| Big Nitro (N2O) | `Space` | `Control` / `N` |
| Dedicated Mini-Turbo (optional convenience) | `E` | `X` |
| Restart / Camera / Ghost / Mute / Pause | `R` / `C` / `G` / `M` / `Esc` | — |

### 5.2 Speed Tiers & Boost Hierarchy *(Updated with exact ZingSpeed CW / CWW / WCW lifecycle — builder call)*
Physics computes internal speed in `m/s`; HUD displays arcade speed `kmh = Math.round(speed * 3.6)`.

| Boost State | Target Top Speed | Acceleration Multiplier | Duration | Visual / Audio Cue |
|---|---|---|---|---|
| **Base Cruise (No Boost)** | `60.0 m/s` (`216 km/h`) | `1.0x` | — | Standard engine hum |
| **Start Boost (Phun Xuất Phát)** | `71.0 m/s` (`256 km/h`) | `1.75x` | `1.10 s` | Cyan burst flame + `PERFECT START!` |
| **Mini-Turbo (Tiểu Phun — `W`)** | `70.5 m/s` (`254 km/h`) | `1.70x` | `0.68 s` | Orange/custom short jet + pop sound |
| **Big Nitro (Đại Phun N2O — `C`)** | `77.5 m/s` (`279 km/h`) | `1.95x` | `3.00 s` | Twin long flames + FOV zoom + roar |
| **CW Boost (`C+W` or `W+C`)** | `82.0 m/s` (`295 km/h`) | `2.15x` | Remaining N2O timer (up to `3.00 s`) | Bright twin flames + `CW BOOST!` |
| **CWW / WCW MAX (`C+W+W` or `W+C+W`)** | `86.0 m/s` (`310 km/h`) | `2.35x` | Remaining N2O timer (`+0.25 s` bonus, capped at `3.00 s`) | Twin plasma overdrive flames + speed lines + `CWW MAX!` banner |

*(Deceleration back to current cap is smooth and gradual — `~14 m/s²` — so boost momentum carries meaningfully after expiry rather than hitting an invisible wall.)*

#### Exact Layered Boost State Machine (No Exploits, Authentic ZingSpeed)
Instead of a single conflicting timer, boost state tracks two clean fields:
- `nitroRemaining` (`0..3.00s`) and `nitroTier`: `'NONE' | 'N2O' | 'CW' | 'CWW'`, plus `nitroTankId` and `nitroUpgradeWindow` (`0.55s` from N2O ignition).
- `miniTurboRemaining` (`0..0.68s`) and `recentMiniTurboTimer` (`0.50s` grace timer set whenever a Mini-Turbo fires).

Exact rules:
1. **Activating Big Nitro (`Space`)**:
   - Allowed when `nitroTanks >= 1` **and** `nitroRemaining <= 0.50s` (prevents accidental double-tap tank waste while allowing smooth end-of-tank chaining).
   - Consumes 1 tank, sets `nitroRemaining = 3.00s`, `nitroUpgradeWindow = 0.55s`.
   - If `recentMiniTurboTimer > 0` (player just fired Mini-Turbo -> **`W + C`**), immediately starts at `nitroTier = 'CW'` (and opens upgrade to `'CWW'` if a 2nd Mini-Turbo fires within `0.65s`). Otherwise starts at `nitroTier = 'N2O'`.
2. **Activating Mini-Turbo (`W`/`↑` rising-edge tap or `E`/`X`)**:
   - Consumes 1 `miniTurboCharge` and starts `miniTurboRemaining = 0.68s`, `recentMiniTurboTimer = 0.50s`.
   - **Combo Upgrade (per-tank, strictly bounded by `nitroUpgradeWindow` — cannot extend expired N2O!)**:
     - If `nitroRemaining > 0 && nitroUpgradeWindow > 0 && nitroTier === 'N2O'` -> upgrades `nitroTier = 'CW'` (extending `nitroUpgradeWindow` to `0.65s` so the 2nd Mini-Turbo can complete `CWW`), keeping `nitroRemaining` intact (never shortening and never resetting an old tank!).
     - If `nitroRemaining > 0 && nitroUpgradeWindow > 0 && nitroTier === 'CW'` -> upgrades `nitroTier = 'CWW'` (`+0.25s` reward clamped to `<= 3.00s`) and closes `nitroUpgradeWindow = 0` (one-shot peak per tank; subsequent drifts cannot infinitely chain `CWW` on one tank).
   - Active speed cap at any tick is `max(baseCruise, startBoostCap, miniTurboCap, nitroTierCap)`.

### 5.3 Drift State Machine
Car kinematic state tracks:
- `x, y, z`: world position (`y` follows track spline surface; airborne smoothly drops under gravity on ramp crests).
- `heading`: visual car nose yaw (radians).
- `moveAngle`: velocity travel direction (radians).
- `slipAngle = wrapAngle(heading - moveAngle)`: physical & visual drift angle.
- `speed`: scalar forward/reverse speed (`m/s`).
- `driftState`: `'GRIP' | 'DRIFTING' | 'EXIT_RECOVERY'`.
- `driftDir`: `-1` (left) | `0` | `+1` (right).
- `driftDuration`, `peakSlipAngle`, `driftClean` (false if hard wall hit occurred during current drift).

**Transitions & Feel**:
1. **GRIP Steering**: Crisp high-speed grip steering (`turnRate` scaled smoothly with speed, subtle speed scrub on sharp non-drift turns so drifting hairpins is genuinely faster than gripping!).
2. **Enter Drift (`GRIP -> DRIFTING`)**: Triggered when holding `Shift` + non-zero steer while `speed >= 22 m/s` (~80 km/h).
   - Locks `driftDir = steerSign`.
   - Applies an immediate crisp yaw kick so `slipAngle` ramps into `26°–44°` within `~0.16s` (modulated by `Drift Sensitivity` slider).
3. **Hold Drift (`DRIFTING`)**:
   - Steering **into** `driftDir` increases turn rate (`moveAngle` carves tightly) and deepens `slipAngle` up to `48°` (modulated by `Drift Tightness`).
   - Neutral steer holds a steady `~30°` sweeping slide.
   - Steering **opposite** to `driftDir` widens the arc and reduces `slipAngle`; holding strong opposite steer for `>= 0.14s` or releasing `Shift` transitions cleanly to `EXIT_RECOVERY`.
   - Speed retention during drift is arcade-generous (`~91–95%` of current tier speed, gentle drag proportional to `|slipAngle|`), never bogging down.
   - **Nitro Charging**: `chargeRate = clamp(|slipAngle| / 0.65, 0.35, 1.35) * (speed / 55) * 0.54` per second (`~1.85s` of good drift fills `1.0` full tank).
   - When `nitroCharge >= 1.0`: if `nitroTanks < 2`, `nitroTanks += 1` and `nitroCharge -= 1.0`; if already `2`, cap `nitroCharge` at `1.0` (ready to instantly replenish once one tank is used).
4. **Exit Drift & Counter-Steer Snap (`DRIFTING -> EXIT_RECOVERY -> GRIP`)**:
   - When leaving `DRIFTING`, `heading` snaps smoothly toward `moveAngle` at a brisk recovery rate (boosted by counter-steering and `Counter-Steer Snap` slider) — giving the authentic ZingSpeed "kéo mũi" straightening feel.
   - **Mini-Turbo Grant**: If `driftClean && driftDuration >= 0.42s && peakSlipAngle >= 17°`:
     - Grants `1` Mini-Turbo charge (`miniTurboCharges = 1`), or **`2` charges (Double Mini-Turbo / Song Phun)** if `driftDuration >= 1.05s`!
     - Opens a `0.85s` trigger window (`miniTurboWindow = 0.85`).
   - Returning `|slipAngle| < 3°` settles back into `GRIP`.
5. **Triggering Mini-Turbo & CW / CWW**:
   - Triggered inside `miniTurboWindow > 0` by either:
     - **Classic ZingSpeed rhythm**: rising-edge tap of `W` or `ArrowUp` (player briefly lifts & taps throttle), **OR**
     - **Convenience tap**: rising-edge tap of `E` or `X` (no need to release `W`).
   - Consumes `1` Mini-Turbo charge; if a second charge remains (from a Double Mini-Turbo drift `>= 1.05s`), refreshes `miniTurboWindow = 0.65s` after a `0.15s` lockout so the player can tap a crisp 1–2 beat!
   - Combo upgrade follows the exact layered state machine in Section 5.2: **1 MT + N2O = `CW BOOST` (`295 km/h`)**, **2 MT + N2O (`C+W+W` or `W+C+W`) = `CWW MAX` (`310 km/h`)**, both running cleanly on the active tank's remaining timer without shortening N2O or allowing infinite extension.
6. **Wall Collision & Forgiveness**:
   - At each physics tick, project `(x, z)` onto the active track spline to get closest spline point, forward tangent `T`, lateral offset `d`, and half-width `W/2`.
   - If `|d| > W/2 - carHalfWidth`:
     - Clamp `(x, z)` cleanly back to `±(W/2 - carHalfWidth)`.
     - Compute `impactAngle` between `moveAngle` and tangent `T`.
     - Slide `moveAngle` and `heading` back parallel to the barrier (slight inward rebound `~4°`) so the car **glides smoothly along the wall** and can NEVER snag or exit bounds.
     - Speed penalty: gentle graze (`< 18°`) loses `6%` speed; medium hit (`18°–40°`) loses `22%` speed + marks `driftClean = false` + loses `35%` of current partial `nitroCharge`; hard slam (`> 40°`) loses `38%` speed + cancels drift & partial `nitroCharge` (stored full tanks are NEVER lost).
     - Emits wall-spark event for VFX & audio.
7. **Balanced Handling Tuning & Per-Car Default Presets *(Builder call for fairness + personality)***:
   - All 4 cars share the **exact same achievable physics envelope** (`[-1.0, +1.0]` on all 3 sliders) and **identical base top speed, boost caps, boost durations, and nitro charge ceiling** — zero hidden baked-in stat advantage so any favorite JDM chassis can compete equally for Time Attack records.
   - To give each car distinct out-of-the-box JDM character, each chassis comes with its own **signature default slider preset** (restored by `Reset to Default`):
     - `hachi-k` (**Hachi-K 860** — Touge Agile): `driftSensitivity: +0.35`, `counterSteerSnap: +0.30`, `driftTightness: +0.25`
     - `kuro-r` (**Kuro-R 7X** — Apex Razor): `driftSensitivity: +0.20`, `counterSteerSnap: +0.15`, `driftTightness: +0.45`
     - `shiro-s` (**Shiro-S 150** — Wide Angle): `driftSensitivity: +0.40`, `counterSteerSnap: -0.10`, `driftTightness: -0.20`
     - `raiden-g` (**Raiden-G 340** — High-Speed Stable): `driftSensitivity: -0.15`, `counterSteerSnap: +0.40`, `driftTightness: -0.30`
   - Sliders (`-1.0` to `+1.0`) trade off feel characteristics only:
     - `driftSensitivity`: faster yaw kick-in vs calmer linear initiation (`±18%`).
     - `counterSteerSnap`: faster nose-straightening exit vs smoother gradual exit (`±20%`).
     - `driftTightness`: tighter inner-corner carving with slightly higher slip drag vs wider faster sweeping arc (`±15%`).

---

## 6. Original JDM Car Lineup & Procedural 3D Builder (`src/cars/`)

All 4 cars are **original designs inspired by iconic Japanese street & drift archetypes**, with distinct chassis proportions, lighting signatures, and clean multi-part Three.js geometry (no trademarked brands/badges/names).

| ID | Original Name | JDM Silhouette Inspiration | Signature Visual Details |
|---|---|---|---|
| `hachi-k` | **Hachi-K 860** | 1980s compact FR boxy hatchback | Sharp angular hood, pop-up style recessed twin lamps, two-tone panda-ready lower trim, angled liftback hatch, boxy quad taillights |
| `kuro-r` | **Kuro-R 7X** | 1990s curved rotary-era coupe | Low sculpted curved hood, sleek teardrop cabin, double-bubble roof contour, wide rear haunches, full-width dark smoked taillight bar |
| `shiro-s` | **Shiro-S 150** | Late-90s JDM drift competition coupe | Aggressive swept-back sharp headlights, low wide splitter bumper, sculpted side skirts, muscular fenders, twin slanted angled cannons exhaust |
| `raiden-g` | **Raiden-G 340** | Iconic 90s/00s boxy street sport coupe-sedan | Muscular long hood with vent bulge, aggressive twin-intake front grille, chiseled fender flares, signature quad glowing round red taillights |

### Procedural Car Assembly Details (`carBuilder.ts`)
Each car `THREE.Group` is constructed from clean procedural geometry (~400–700 triangles total per car — razor-sharp & super fast):
- **Sculpted multi-profile chassis**: Side silhouette via `THREE.ExtrudeGeometry` with beveled edges + separate hood scoop/vent, front splitter/bumper intake, rear diffuser, and slightly inset tinted cabin glass with A/B/C pillars.
- **Lighting**: Emissive headlights (cool white/xenon) + forward ground light-cone sprite on night maps; emissive brake/taillights that brighten dynamically when braking or drifting; optional ground neon underglow quad with soft radial canvas texture.
- **Wheels (4 independent rigs)**: Front steering pivots + spinning rims + brake rotor & colored caliper visible behind spokes + tire tread cylinder; supports real-time **Ride Height** (`0` to `-0.12m`) and **Camber Angle** (`0°` to `10°` stance tilt!).
- **Modular Swappable Parts**:
  - **4 Spoilers**: None/Stock lip, Ducktail lip, Street GT Wing (mid-height carbon uprights), Big Time-Attack Chassis Wing (tall swan-neck uprights + endplates).
  - **3 Bodykits**: Stock clean, Street Aero (front lip + side skirts + rear valances), Widebody (bolted overfenders + deeper splitter + aggressive quad-fin diffuser).
  - **4 Rim Designs**: 5-Spoke Star, 6-Spoke Deep-Dish, Multi-Spoke Mesh, Aero Turbofan.
  - **5 Livery Canvas Textures**: Generated dynamically onto a 512×512 HTML canvas texture mapped cleanly onto the chassis (Solid, Twin Center Racing Stripes, Classic Two-Tone Panda Lower Trim, Side Kanjo Speed Stripe + Japanese katakana-style geometric number plate `86`/`77`/`15`/`34`, Rising Sun-free Geometric Sunset Chevron).
- **Dynamic Exhaust Flames**: Twin glowing nested cones (inner white-hot core + outer colored flame) that pulse & stretch proportionally during Start Boost, Mini-Turbo, N2O, and CWW!

---

## 7. Tracks & 4 Japanese Maps (`src/tracks/`)

### Spline Track Engine (`splineTrack.ts`)
- Each track is defined by an ordered loop of 3D control points `{ x, y, z, width, bank }` interpolated via a closed `CatmullRomCurve3` sampled into `N = 600` uniform-arc-length frames `{ pos, tangent, right, normal, width, bank, curvature, s }`.
- **Generated Track Meshes**:
  - Continuous road ribbon with procedural canvas asphalt texture (subtle noise grain, crisp center dashed yellow/white lines, edge solid white lines).
  - Red & white alternating apex rumble curbs along both edges (brighter/wider on high-curvature apexes).
  - Metallic guardrails / concrete Jersey barriers along both track borders with dark reflective posts.
  - **Auto-placed Corner Chevrons**: Wherever `|curvature|` exceeds threshold, glowing black-and-yellow `>>>` / `<<<` chevron signs are placed cleanly along the outside barrier facing incoming traffic so corners are effortlessly readable at 300 km/h.
  - Start/Finish illuminated Japanese gantry arch + checkered tarmac strip + subtle glowing sector arches at 33% and 66% progress (which also act as anti-cheat lap checkpoints!).
- **Fast Spatial Lookup**:
  - Precomputed coarse grid / local-index window search around the car's last known spline index `lastIdx` (`±25` samples, with global fallback if far) gives O(1) exact lateral offset `d`, surface height `y`, track bank angle, and normalized lap progress `s ∈ [0, 1)`.
  - **Anti-Cheat Lap Counter**: A lap increments ONLY when crossing `s` from `> 0.85` to `< 0.15` AFTER having passed checkpoints at `s ≈ 0.33` and `s ≈ 0.66` in forward order.

### The 4 Maps (`maps.ts`)

| Map ID | Name | Setting & Palette | Layout Character | Laps | Target Medals (S / A / B) |
|---|---|---|---|---|---|
| `touge` | **Đèo Akina (Touge Pass)** | Deep indigo twilight mountain pass, misty valleys, warm amber street lamps | Flowing downhill/uphill elevation, 5 consecutive tight switchback hairpins + rapid S-links — pure ZingSpeed drift-chain heaven | 2 | `1:18` / `1:26` / `1:36` *(calibrated during build)* |
| `wangan` | **Cao Tốc Wangan (Tokyo Night)** | Midnight bayshore highway, deep navy sky, cyan/magenta Tokyo tower skyline | Wide high-speed 3-lane expressway, massive sweeping curves, twin long straights built for sustained **CWW** top-speed runs, overhead highway gantries | 2 | Calibrated to actual driven par |
| `ebisu` | **Sân Đua Ebisu (Drift Circuit)** | Warm Japanese golden-hour sunset, orange-violet horizon | Technical competition circuit: wide sweeping stadium turn, linked figure-S drift chicane, tight inner hairpin, pit building, grandstands & stacked tire barriers | 3 | Calibrated to actual driven par |
| `dockyard` | **Cảng Yokohama (Neon Harbor)** | Moody dark teal night harbor, wet-look reflective road sheen, sodium floodlights | Mix of fast dockside straights, 90° container-yard chicanes, wide crane-plaza hairpin, towering red/white gantry cranes & colorful shipping containers | 3 | Calibrated to actual driven par |

*(Builder note: Medal target times for each map MUST be calibrated empirically against simulated/actual lap lengths at average CWW/drift speeds during implementation so `S` medal requires strong clean CWW chains, `A` requires solid drifting, `B` is achievable on a decent clean run, and `C` is awarded for finishing.)*

---

## 8. Ghost Car, Persistence & HUD (`src/race/`, `src/storage/`, `src/ui/`)

### Ghost System (`ghost.ts`)
- During a race, records `{ t, x, y, z, h, sl }` (`time`, position, `heading`, `slipAngle`) at `20 Hz` (every `0.05s`, quantized to 2 decimals to stay compact: ~15–25 KB per full 90s run, easily fitting inside `localStorage` across all 4 maps!).
- On finishing a run that beats the map's saved `bestTotalTimeMs`, saves the record + ghost frames to `localStorage` under `jdm_drift_rush_v1`.
- When racing a map with a saved ghost, builds a lightweight translucent cyan ghost version of the recorded car model and smoothly interpolates position/heading/slip angle at `currentRaceTime` (with proper shortest-angle wrap).

### HUD Layout (Minimal, High-Contrast Arcade Readability)
```text
+-------------------------------------------------------------------+
| LAP 1/2   00:34.82   [-0.45s vs PB]              [MAP MINIMAP]    |
| BEST: 01:19.40                                     (car + ghost)  |
|                                                                   |
|                    [  ⚡ TIỂU PHUN [W/E]  ]                        |
|                    [   ★ CWW MAX BOOST!  ]                        |
|                                                                   |
| [Controls Hint]                          [  284 KM/H  ]           |
| [Shift] Drift  [Space] N2O               [N2O 1][N2O 2]           |
| [W/E] Tiểu Phun  [R] Lại                 [====82%=====]           |
+-------------------------------------------------------------------+
```

### Audio Engine (`soundEngine.ts`)
- Pure Web Audio API (initialized cleanly on first user gesture, gracefully muted if audio unavailable):
  - Engine oscillator pair (sawtooth + triangle through lowpass filter) whose pitch tracks speed & simulated 6-speed gear shifts, plus higher harmonic sheen during N2O/CWW.
  - Filtered noise tire screech modulated smoothly by `|slipAngle|` during drift.
  - Punchy low-pass whoosh + turbine whine on Mini-Turbo / N2O / CWW ignition.
  - Metallic crunch/spark burst on wall scrape; crisp arcade beeps on `3-2-1-GO!` and lap completion.

---

## 9. Left to the Builder

The following implementation details are intentionally left to the builder's engineering judgment:
- Exact spline control-point coordinates, scenery object counts, and exact medal threshold calibration per map (must verify tracks are non-self-intersecting, smooth, and fun to drift).
- Exact Three.js vertex coordinates for the 4 procedural JDM car body profiles (must achieve sleek, distinct silhouettes with zero z-fighting or floating wheels).
- Exact HUD CSS styling, typography, and subtle UI animations (must remain unobtrusive over the 3D viewport and legible in Vietnamese).
- Pooled particle counts for skidmarks/smoke/sparks to keep 60 FPS smooth.

---

## 10. Verification Criteria

Before the project is considered complete:
1. **Automated Unit Tests (`npm.cmd test`)**:
   - Drift state machine: entry speed threshold, slip-angle build & cap, counter-steer recovery, Mini-Turbo window & Double Mini-Turbo grant, N2O charge accumulation & 2-tank cap, **CWW & WCW** upgrade to peak tier, Start Boost timing window, wall-clamp & hard-hit penalty, and handling-tuning fairness invariant (identical max speed across all slider combinations).
   - Spline track math: closest-point projection accuracy, checkpoint ordering anti-cheat, lap completion detection, and zero self-intersections across all 4 maps.
   - Storage & Ghost: record update rules, invalid JSON fallback, and ghost frame interpolation across angle wraparound (`±π`).
2. **Production Build (`npm.cmd run build`)**: Zero TypeScript errors, clean Vite production bundle.
3. **Live Browser Verification**:
   - Verify Map Select, all 4 JDM cars + all customization categories in 3D Garage, launching a race on multiple maps, drifting + Mini-Turbo + N2O + CWW VFX/HUD behavior, completing a race / saving a record, and confirming zero console/runtime errors.
