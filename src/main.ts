import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SoundEngine } from './audio/soundEngine';
import { buildJdmCar, type BuiltJdmCar } from './cars/carBuilder';
import { createDefaultCustomization, getCarSpec } from './cars/carCatalog';
import { preloadExternalCarModels } from './cars/glbCarLoader';
import { GarageOrbitRig } from './race/cameraRig';
import { RaceSessionController, type RaceFinishResult } from './race/raceSession';
import { GameStorage } from './storage/storage';
import './styles/main.css';
import { MAP_DEFINITIONS, computeMedal, getMapDefinition } from './tracks/maps';
import { buildTrackSpline, type SplineTrackData } from './tracks/splineTrack';
import { buildTrackScene, type BuiltTrackScene } from './tracks/trackSceneBuilder';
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
  private readonly envMap: THREE.Texture;
  private readonly storage = new GameStorage();
  private readonly sound = new SoundEngine();
  private readonly garageOrbit = new GarageOrbitRig();
  private readonly raceHud = new RaceHudController();

  private readonly tracks: Record<MapId, SplineTrackData>;

  // Bright Japanese Architectural Daylight Showroom Garage
  private readonly garageScene = new THREE.Scene();
  private readonly orthoCamera = new THREE.OrthographicCamera(-3, 3, 2, -2, 0.1, 40);
  private garageGridHelper: THREE.GridHelper | null = null;
  private garageTurntableMeshes: THREE.Object3D[] = [];
  private garageCar: BuiltJdmCar | null = null;
  private garageTime = 0;
  private garageQuadGrid = true;

  // Live 3D Aerial Showcase Backdrop for Map Select
  private readonly previewScene = new THREE.Scene();
  private previewTrackScene: BuiltTrackScene | null = null;
  private previewMapId: MapId | null = null;
  private previewLights: THREE.Object3D[] = [];
  private previewFlyTime = 0;

  private raceSession: RaceSessionController | null = null;
  private screen: AppScreen = 'map-select';
  private selectedMapId: MapId;
  private selectedCarId: CarModelId;
  private garageTab: 'visual' | 'tuning' = 'visual';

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
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;

    // Generate soft studio PBR reflection environment (gives realistic clearcoat highlights on cars!)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envMap = pmrem.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.2, 1400);

    this.tracks = {} as Record<MapId, SplineTrackData>;
    for (const def of MAP_DEFINITIONS) {
      this.tracks[def.id] = buildTrackSpline(def.controlPoints, 600);
    }

    const persisted = this.storage.load();
    this.selectedMapId = persisted.selectedMapId;
    this.selectedCarId = persisted.selectedCarId;

    this.buildDaylightStudioGarage();
    this.setupEvents();
    preloadExternalCarModels((loadedId) => {
      if (this.screen === 'garage' && this.selectedCarId === loadedId) {
        this.rebuildGarageCar();
      }
    });

    this.showMapSelect();
    requestAnimationFrame(this.tick);
  }

  private buildDaylightStudioGarage(): void {
    // Sleek neutral automotive photo studio (inspired by modern supercar studio lighting)
    this.garageScene.background = new THREE.Color('#474d59');
    this.garageScene.fog = new THREE.Fog('#474d59', 16, 48);
    this.garageScene.environment = this.envMap;

    const hemi = new THREE.HemisphereLight('#f8fafc', '#2c313b', 1.45);
    const keySun = new THREE.DirectionalLight('#fffaf2', 2.3);
    keySun.position.set(7, 13, 8);
    keySun.castShadow = true;
    keySun.shadow.mapSize.set(1024, 1024);
    keySun.shadow.camera.near = 2;
    keySun.shadow.camera.far = 30;
    const d = 6;
    keySun.shadow.camera.left = -d;
    keySun.shadow.camera.right = d;
    keySun.shadow.camera.top = d;
    keySun.shadow.camera.bottom = -d;
    keySun.shadow.bias = -0.0005;

    const fillLight = new THREE.DirectionalLight('#cfe4ff', 1.15);
    fillLight.position.set(-8, 6, -6);
    const rimLight = new THREE.DirectionalLight('#ffffff', 0.85);
    rimLight.position.set(0, 7, -10);
    this.garageScene.add(hemi, keySun, fillLight, rimLight);

    // Smooth matte-satin automotive studio floor (no harsh white hotspot reflection)
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(38, 64),
      new THREE.MeshPhysicalMaterial({
        color: '#343944',
        roughness: 0.36,
        metalness: 0.16,
        clearcoat: 0.32,
        clearcoatRoughness: 0.38,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.garageScene.add(floor);

    // Subtle brushed dark-titanium showroom turntable platform
    const turntable = new THREE.Mesh(
      new THREE.CylinderGeometry(3.48, 3.55, 0.06, 64),
      new THREE.MeshPhysicalMaterial({
        color: '#3d4350',
        roughness: 0.34,
        metalness: 0.2,
        clearcoat: 0.36,
        clearcoatRoughness: 0.34,
      }),
    );
    turntable.position.y = -0.03;
    turntable.receiveShadow = true;
    this.garageScene.add(turntable);

    const seamRing = new THREE.Mesh(
      new THREE.RingGeometry(3.46, 3.52, 64),
      new THREE.MeshBasicMaterial({ color: '#d9232e', side: THREE.DoubleSide }),
    );
    seamRing.rotation.x = -Math.PI / 2;
    seamRing.position.y = 0.004;
    this.garageScene.add(seamRing);
    this.garageTurntableMeshes.push(turntable, seamRing);

    // Calibrated metric 3D CAD reference grid for 4-edge orthographic blueprint inspection
    const cadGrid = new THREE.GridHelper(12, 24, 0xd9232e, 0x677082);
    cadGrid.position.y = 0.006;
    this.garageScene.add(cadGrid);
    this.garageGridHelper = cadGrid;

    // Overhead softbox studio light panels
    const panelGeo = new THREE.PlaneGeometry(5.8, 1.15);
    const panelMat = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide });
    for (const z of [-2.2, 0, 2.2]) {
      const panel = new THREE.Mesh(panelGeo, panelMat);
      panel.rotation.x = Math.PI / 2;
      panel.position.set(0, 5.2, z);
      this.garageScene.add(panel);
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

  private ensureMapPreview(mapId: MapId): void {
    if (this.previewMapId === mapId && this.previewTrackScene) return;

    if (this.previewTrackScene) {
      this.previewScene.remove(this.previewTrackScene.group);
      this.previewTrackScene.dispose();
      this.previewTrackScene = null;
    }
    for (const l of this.previewLights) {
      this.previewScene.remove(l);
    }
    this.previewLights = [];

    const mapDef = getMapDefinition(mapId);
    this.previewScene.environment = this.envMap;
    this.previewScene.fog = new THREE.Fog(mapDef.fogColor, mapDef.fogNear, mapDef.fogFar);

    const hemi = new THREE.HemisphereLight(mapDef.hemiSkyColor, mapDef.hemiGroundColor, 1.15);
    const sun = new THREE.DirectionalLight(mapDef.sunColor, mapDef.sunIntensity);
    sun.position.set(mapDef.sunPos[0], mapDef.sunPos[1], mapDef.sunPos[2]);
    this.previewScene.add(hemi, sun);
    this.previewLights.push(hemi, sun);

    this.previewTrackScene = buildTrackScene(mapDef, this.tracks[mapId]);
    this.previewScene.add(this.previewTrackScene.group);
    this.previewMapId = mapId;
    this.previewFlyTime = 0;
  }

  private disposeMapPreview(): void {
    if (this.previewTrackScene) {
      this.previewScene.remove(this.previewTrackScene.group);
      this.previewTrackScene.dispose();
      this.previewTrackScene = null;
      this.previewMapId = null;
    }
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
    this.ensureMapPreview(this.selectedMapId);

    renderMapSelectView(this.uiRoot, {
      selectedMapId: this.selectedMapId,
      tracks: this.tracks,
      records: this.storage.getAllRecords(),
      onSelectMap: (id) => {
        this.selectedMapId = id;
        this.storage.saveSelection(this.selectedMapId, this.selectedCarId);
        this.ensureMapPreview(id);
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
    this.disposeMapPreview();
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
      quadGridMode: this.garageQuadGrid,
      onToggleQuadGrid: () => {
        this.garageQuadGrid = !this.garageQuadGrid;
        this.paintGarageUi();
      },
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
    this.disposeMapPreview();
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
      envMap: this.envMap,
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
      const input =
        this.screen === 'race'
          ? this.consumeInputState()
          : {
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
    } else if (this.screen === 'map-select' && this.previewTrackScene) {
      // Smooth low-altitude cinematic flyover glide along the selected 3D Japanese map!
      const dt = Math.min(rawDt, 0.05);
      this.previewFlyTime += dt;
      this.previewTrackScene.update(this.previewFlyTime);
      const track = this.tracks[this.selectedMapId];
      const n = track.samples.length;
      const idx = Math.floor((this.previewFlyTime * 9) % n);
      const lookIdx = (idx + 24) % n;
      const s = track.samples[idx];
      const look = track.samples[lookIdx];
      if (Math.abs(this.camera.fov - 54) > 0.1) {
        this.camera.fov = 54;
        this.camera.updateProjectionMatrix();
      }
      this.camera.position.set(s.x - s.rx * 10, s.y + 16, s.z - s.rz * 10);
      this.camera.lookAt(look.x, look.y + 3, look.z);
      this.renderer.render(this.previewScene, this.camera);
    } else {
      const dt = Math.min(rawDt, 0.05);
      this.garageTime += dt;
      this.garageOrbit.update(this.camera, dt);
      if (this.garageCar) {
        this.garageCar.update({
          wheelSpinRad: 0,
          steerRad: this.garageQuadGrid ? 0 : Math.sin(this.garageTime * 0.7) * 0.22,
          braking: false,
          boostTier: 'none',
          timeSec: this.garageTime,
        });
      }
      this.renderGarageShowroom();
    }

    requestAnimationFrame(this.tick);
  };

  private renderGarageShowroom(): void {
    const W = window.innerWidth;
    const H = window.innerHeight;
    if (this.garageGridHelper) this.garageGridHelper.visible = this.garageQuadGrid;
    for (const m of this.garageTurntableMeshes) m.visible = !this.garageQuadGrid;

    if (!this.garageQuadGrid) {
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, W, H);
      this.camera.aspect = W / Math.max(1, H);
      this.camera.updateProjectionMatrix();
      this.renderer.render(this.garageScene, this.camera);
      return;
    }

    // 1. Clear full studio canvas with neutral CAD backdrop
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, W, H);
    this.renderer.setClearColor(0x252932, 1);
    this.renderer.clear();

    // 2. Match exact center grid cell (.cad-quad-overlay) between left (268px) & right (332px) UI columns
    const overlayEl = this.uiRoot.querySelector<HTMLElement>('.cad-quad-overlay');
    const rect = overlayEl?.getBoundingClientRect();
    const stageLeft = rect ? Math.round(rect.left) : 308;
    const stageTop = rect ? Math.round(rect.top) : 72;
    const stageW = rect ? Math.max(240, Math.round(rect.width)) : Math.max(240, W - 680);
    const stageH = rect ? Math.max(200, Math.round(rect.height)) : Math.max(200, H - 140);

    const halfW = Math.floor(stageW / 2);
    const halfH = Math.floor(stageH / 2);
    // WebGL viewport Y is measured from bottom of canvas
    const bottomRowY = H - (stageTop + stageH);
    const topRowY = bottomRowY + halfH;

    this.renderer.setScissorTest(true);

    const renderOrthoQuadrant = (
      vx: number,
      vy: number,
      vw: number,
      vh: number,
      camPos: [number, number, number],
      lookY: number,
      spanWidth: number,
    ) => {
      const aspect = vw / Math.max(1, vh);
      const halfSpanW = spanWidth * 0.5;
      const halfSpanH = halfSpanW / aspect;
      this.orthoCamera.left = -halfSpanW;
      this.orthoCamera.right = halfSpanW;
      this.orthoCamera.top = halfSpanH;
      this.orthoCamera.bottom = -halfSpanH;
      this.orthoCamera.updateProjectionMatrix();
      this.orthoCamera.position.set(camPos[0], camPos[1], camPos[2]);
      this.orthoCamera.lookAt(0, lookY, 0);

      this.renderer.setViewport(vx, vy, vw, vh);
      this.renderer.setScissor(vx, vy, vw, vh);
      this.renderer.render(this.garageScene, this.orthoCamera);
    };

    // Top-Left: FRONT edge (+Z looking toward 0)
    renderOrthoQuadrant(stageLeft, topRowY, halfW, halfH, [0, 0.62, 8.5], 0.58, 3.05);
    // Top-Right: SIDE edge (+X looking toward 0 -> nose points left like reference blueprint!)
    renderOrthoQuadrant(stageLeft + halfW, topRowY, stageW - halfW, halfH, [8.5, 0.62, 0], 0.58, 5.45);
    // Bottom-Left: REAR edge (-Z looking toward 0)
    renderOrthoQuadrant(stageLeft, bottomRowY, halfW, halfH, [0, 0.62, -8.5], 0.58, 3.05);

    // Bottom-Right: Interactive 3D Perspective Orbit
    const pW = stageW - halfW;
    const pH = stageH - halfH;
    this.camera.aspect = pW / Math.max(1, pH);
    this.camera.updateProjectionMatrix();
    this.renderer.setViewport(stageLeft + halfW, bottomRowY, pW, pH);
    this.renderer.setScissor(stageLeft + halfW, bottomRowY, pW, pH);
    this.renderer.render(this.garageScene, this.camera);

    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, W, H);
    this.camera.aspect = W / Math.max(1, H);
    this.camera.updateProjectionMatrix();
  }
}

new JdmDriftRushApp();
