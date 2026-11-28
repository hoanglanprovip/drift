import * as THREE from 'three';
import { SoundEngine } from './audio/soundEngine';
import { buildJdmCar, type BuiltJdmCar } from './cars/carBuilder';
import { createDefaultCustomization, getCarSpec } from './cars/carCatalog';
import { GarageOrbitRig } from './race/cameraRig';
import { RaceSessionController, type RaceFinishResult } from './race/raceSession';
import { GameStorage } from './storage/storage';
import './styles/main.css';
import { MAP_DEFINITIONS, computeMedal, getMapDefinition } from './tracks/maps';
import { buildTrackSpline, type SplineTrackData } from './tracks/splineTrack';
import type { CarCustomization, CarModelId, InputState, MapId } from './types/game';
import { renderGarageView } from './ui/garageView';
import { renderMapSelectView } from './ui/mapSelectView';
import { RaceHudController } from './ui/raceHudView';
import { renderResultsView } from './ui/resultsView';

type AppScreen = 'map-select' | 'garage' | 'race' | 'results';

class JdmDriftRushApp {
  private readonly canvas: HTMLCanvasElement;
  private readonly uiRoot: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly storage = new GameStorage();
  private readonly sound = new SoundEngine();
  private readonly garageOrbit = new GarageOrbitRig();
  private readonly raceHud = new RaceHudController();

  private readonly tracks: Record<MapId, SplineTrackData>;

  // Stylized 3D Garage Scene (also doubles as atmospheric backdrop on Map Select)
  private readonly garageScene = new THREE.Scene();
  private garageCar: BuiltJdmCar | null = null;
  private garageTurntableRing: THREE.Mesh | null = null;
  private garageTime = 0;

  private raceSession: RaceSessionController | null = null;
  private screen: AppScreen = 'map-select';
  private selectedMapId: MapId;
  private selectedCarId: CarModelId;
  private garageTab: 'visual' | 'tuning' = 'visual';

  // Keyboard state & rising-edge latches
  private readonly heldKeys = new Set<string>();
  private throttlePressedLatch = false;
  private nitroPressedLatch = false;
  private miniTurboPressedLatch = false;

  private lastFrameMs = performance.now();

  constructor() {
    this.canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    this.uiRoot = document.getElementById('ui-root') as HTMLElement;

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.shadowMap.enabled = false;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;

    this.camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.2, 1200);

    // Pre-build all 4 spline tracks once for fast Map Select SVG previews & instant race launch
    this.tracks = {} as Record<MapId, SplineTrackData>;
    for (const def of MAP_DEFINITIONS) {
      this.tracks[def.id] = buildTrackSpline(def.controlPoints, 600);
    }

    const persisted = this.storage.load();
    this.selectedMapId = persisted.selectedMapId;
    this.selectedCarId = persisted.selectedCarId;

    this.buildGarageEnvironment();
    this.rebuildGarageCar();
    this.setupEvents();

    this.showMapSelect();
    requestAnimationFrame(this.tick);
  }

  private buildGarageEnvironment(): void {
    this.garageScene.background = new THREE.Color('#070b16');
    this.garageScene.fog = new THREE.Fog('#070b16', 14, 42);

    const hemi = new THREE.HemisphereLight('#8cb8ff', '#141926', 1.15);
    const keyLight = new THREE.DirectionalLight('#ffffff', 1.55);
    keyLight.position.set(6, 10, 7);
    const rimCyan = new THREE.PointLight('#00e5ff', 38, 22);
    rimCyan.position.set(-5.5, 3.2, -5.5);
    const rimCrimson = new THREE.PointLight('#ff2e63', 28, 20);
    rimCrimson.position.set(5.5, 2.8, -4.5);
    this.garageScene.add(hemi, keyLight, rimCyan, rimCrimson);

    // Garage floor & subtle neon grid
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(28, 48),
      new THREE.MeshStandardMaterial({
        color: '#0d1323',
        roughness: 0.35,
        metalness: 0.45,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    this.garageScene.add(floor);

    const grid = new THREE.GridHelper(32, 32, '#1e3a5f', '#132038');
    grid.position.y = 0.01;
    this.garageScene.add(grid);

    // Turntable pedestal & glowing outer neon ring
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(3.45, 3.65, 0.14, 48),
      new THREE.MeshStandardMaterial({ color: '#141c2f', roughness: 0.28, metalness: 0.6 }),
    );
    pedestal.position.y = -0.07;
    this.garageScene.add(pedestal);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(3.38, 3.54, 64),
      new THREE.MeshBasicMaterial({ color: '#00e5ff', side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.015;
    this.garageTurntableRing = ring;
    this.garageScene.add(ring);

    // Overhead Japanese garage light bars
    const barGeo = new THREE.BoxGeometry(5.5, 0.1, 0.22);
    const barMat = new THREE.MeshBasicMaterial({ color: '#e0f2fe' });
    for (const z of [-2.4, 0, 2.4]) {
      const bar = new THREE.Mesh(barGeo, barMat);
      bar.position.set(0, 4.8, z);
      this.garageScene.add(bar);
    }
  }

  private rebuildGarageCar(): void {
    if (this.garageCar) {
      this.garageScene.remove(this.garageCar.root);
      this.garageCar.dispose();
      this.garageCar = null;
    }
    const custom = this.storage.getCustomization(this.selectedCarId);
    this.garageCar = buildJdmCar(this.selectedCarId, custom, { headlightBeam: false });
    this.garageScene.add(this.garageCar.root);
  }

  private setupEvents(): void {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    const unlockOnce = () => this.sound.unlock();
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('keydown', unlockOnce, { passive: true });

    window.addEventListener('keydown', (e) => {
      if (
        this.screen === 'race' &&
        ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)
      ) {
        e.preventDefault();
      }

      if (!e.repeat) {
        if (e.code === 'KeyW' || e.code === 'ArrowUp') {
          this.throttlePressedLatch = true;
        }
        if (e.code === 'Space' || e.code === 'ControlLeft' || e.code === 'ControlRight' || e.code === 'KeyN') {
          this.nitroPressedLatch = true;
        }
        if (e.code === 'KeyE' || e.code === 'KeyX') {
          this.miniTurboPressedLatch = true;
        }

        if (this.screen === 'race' && this.raceSession) {
          if (e.code === 'Escape') {
            const paused = this.raceSession.togglePause();
            this.raceHud.setPaused(paused);
          } else if (e.code === 'KeyR') {
            this.raceSession.restart();
            this.raceHud.setPaused(false);
          } else if (e.code === 'KeyC') {
            this.raceSession.toggleCamera();
          } else if (e.code === 'KeyG') {
            this.raceSession.toggleGhost();
          } else if (e.code === 'KeyM') {
            this.sound.setMuted(!this.sound.isMuted());
          }
        }
      }

      this.heldKeys.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.heldKeys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.heldKeys.clear();
    });
  }

  private disposeActiveRace(): void {
    if (this.raceSession) {
      this.raceSession.dispose();
      this.raceSession = null;
    }
    this.raceHud.unmount();
  }

  private showMapSelect(): void {
    this.disposeActiveRace();
    this.garageOrbit.detach();
    this.screen = 'map-select';
    this.rebuildGarageCar();

    renderMapSelectView(this.uiRoot, {
      selectedMapId: this.selectedMapId,
      tracks: this.tracks,
      records: this.storage.getAllRecords(),
      onSelectMap: (id) => {
        this.selectedMapId = id;
        this.storage.saveSelection(this.selectedMapId, this.selectedCarId);
        this.showMapSelect();
      },
      onContinueToGarage: (id) => {
        this.selectedMapId = id;
        this.storage.saveSelection(this.selectedMapId, this.selectedCarId);
        this.showGarage();
      },
    });
  }

  private showGarage(): void {
    this.disposeActiveRace();
    this.screen = 'garage';
    this.garageOrbit.attach(this.canvas);
    this.rebuildGarageCar();
    this.paintGarageUi();
  }

  private paintGarageUi(): void {
    const mapDef = getMapDefinition(this.selectedMapId);
    const custom = this.storage.getCustomization(this.selectedCarId);

    renderGarageView(this.uiRoot, {
      mapDef,
      selectedCarId: this.selectedCarId,
      customization: custom,
      activeTab: this.garageTab,
      onTabChange: (tab) => {
        this.garageTab = tab;
        this.paintGarageUi();
      },
      onSelectCar: (carId) => {
        this.selectedCarId = carId;
        this.storage.saveSelection(this.selectedMapId, this.selectedCarId);
        this.rebuildGarageCar();
        this.paintGarageUi();
      },
      onChangeCustomization: (next: CarCustomization, meta) => {
        this.storage.saveCustomization(this.selectedCarId, next);
        if (meta.rebuildCar) this.rebuildGarageCar();
        if (meta.rerenderUi) this.paintGarageUi();
      },
      onResetCustomization: () => {
        const def = createDefaultCustomization(this.selectedCarId);
        this.storage.saveCustomization(this.selectedCarId, def);
        this.rebuildGarageCar();
        this.paintGarageUi();
      },
      onBackToMaps: () => this.showMapSelect(),
      onStartRace: () => this.startRace(),
    });
  }

  private startRace(): void {
    this.disposeActiveRace();
    this.garageOrbit.detach();
    this.screen = 'race';
    this.heldKeys.clear();
    this.throttlePressedLatch = false;
    this.nitroPressedLatch = false;
    this.miniTurboPressedLatch = false;

    const mapDef = getMapDefinition(this.selectedMapId);
    const track = this.tracks[this.selectedMapId];
    const custom = this.storage.getCustomization(this.selectedCarId);
    const prevRecord = this.storage.getRecord(this.selectedMapId);
    const pbGhost = this.storage.getGhost(this.selectedMapId);

    this.raceSession = new RaceSessionController({
      mapDef,
      track,
      carId: this.selectedCarId,
      customization: custom,
      pbGhostFrames: pbGhost,
      pbCarId: prevRecord?.carId,
      sound: this.sound,
      onFinish: (res) => this.handleRaceFinish(res),
    });

    this.raceHud.setCallbacks({
      onResume: () => {
        this.raceSession?.setPaused(false);
        this.raceHud.setPaused(false);
      },
      onRestart: () => {
        this.raceSession?.restart();
        this.raceHud.setPaused(false);
      },
      onGarage: () => this.showGarage(),
      onMapSelect: () => this.showMapSelect(),
      onToggleGhost: () => {
        this.raceSession?.toggleGhost();
      },
      onToggleMute: () => {
        this.sound.setMuted(!this.sound.isMuted());
      },
      onToggleCamera: () => {
        this.raceSession?.toggleCamera();
      },
      onPauseClick: () => {
        if (!this.raceSession) return;
        const paused = this.raceSession.togglePause();
        this.raceHud.setPaused(paused);
      },
    });

    this.raceHud.mount(
      this.uiRoot,
      mapDef,
      track,
      prevRecord,
      Boolean(pbGhost && pbGhost.length > 1),
    );
  }

  private handleRaceFinish(result: RaceFinishResult): void {
    this.screen = 'results';
    const mapDef = getMapDefinition(this.selectedMapId);
    const medal = computeMedal(this.selectedMapId, result.totalTimeMs);
    const saved = this.storage.submitRaceResult(this.selectedMapId, {
      totalTimeMs: result.totalTimeMs,
      bestLapMs: result.bestLapMs,
      medal,
      carId: this.selectedCarId,
      ghostFrames: result.ghostFrames,
    });

    if (saved.isNewTotalRecord) {
      this.sound.playNewRecordFanfare();
    }

    this.raceHud.unmount();
    renderResultsView(this.uiRoot, {
      mapDef,
      carName: getCarSpec(this.selectedCarId).name,
      totalTimeMs: result.totalTimeMs,
      bestLapMs: result.bestLapMs,
      lapTimesMs: result.lapTimesMs,
      medal,
      isNewTotalRecord: saved.isNewTotalRecord,
      previousBestTotalMs: saved.previousBestTotalMs,
      onRetry: () => this.startRace(),
      onGarage: () => this.showGarage(),
      onMapSelect: () => this.showMapSelect(),
    });
  }

  private consumeInputState(): InputState {
    const left = this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft');
    const right = this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight');
    const steer: -1 | 0 | 1 = left && !right ? -1 : right && !left ? 1 : 0;

    const input: InputState = {
      throttle: this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp'),
      throttlePressed: this.throttlePressedLatch,
      brake: this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown'),
      steer,
      drift: this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight'),
      nitroPressed: this.nitroPressedLatch,
      miniTurboPressed: this.miniTurboPressedLatch,
    };

    this.throttlePressedLatch = false;
    this.nitroPressedLatch = false;
    this.miniTurboPressedLatch = false;
    return input;
  }

  private readonly tick = (nowMs: number): void => {
    const rawDt = Math.max(0, (nowMs - this.lastFrameMs) / 1000);
    this.lastFrameMs = nowMs;

    if ((this.screen === 'race' || this.screen === 'results') && this.raceSession?.scene) {
      const input = this.screen === 'race' ? this.consumeInputState() : {
        throttle: false,
        throttlePressed: false,
        brake: false,
        steer: 0 as const,
        drift: false,
        nitroPressed: false,
        miniTurboPressed: false,
      };
      this.raceSession.stepFrame(rawDt, input, this.camera);
      if (this.screen === 'race') {
        this.raceHud.update(this.raceSession.getTelemetry());
      }
      this.renderer.render(this.raceSession.scene, this.camera);
    } else {
      const dt = Math.min(rawDt, 0.05);
      this.garageTime += dt;
      this.garageOrbit.update(this.camera, dt);
      if (this.garageCar) {
        this.garageCar.update({
          wheelSpinRad: 0,
          steerRad: Math.sin(this.garageTime * 0.7) * 0.22,
          braking: false,
          boostTier: 'none',
          timeSec: this.garageTime,
        });
      }
      if (this.garageTurntableRing) {
        this.garageTurntableRing.rotation.z = this.garageTime * 0.2;
      }
      this.renderer.render(this.garageScene, this.camera);
    }

    requestAnimationFrame(this.tick);
  };
}

new JdmDriftRushApp();
