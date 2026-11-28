import * as THREE from 'three';
import { FLAME_COLORS, getCarSpec } from './carCatalog';
import { createLiveryTexture, createRadialGlowTexture } from './liveryCanvas';
import type {
  BoostDisplayTier,
  CarCustomization,
  CarModelId,
  RimStyle,
} from '../types/game';

export interface CarVisualUpdate {
  wheelSpinRad: number;
  steerRad: number;
  braking: boolean;
  boostTier: BoostDisplayTier;
  timeSec: number;
}

export interface BuiltJdmCar {
  root: THREE.Group;
  update: (state: CarVisualUpdate) => void;
  dispose: () => void;
}

interface SilhouetteConfig {
  lowerProfile: ReadonlyArray<[number, number]>; // [z, y] from rear (-z) to front (+z)
  cabinProfile: ReadonlyArray<[number, number]>; // [z, y] upper greenhouse
  width: number;
  cabinWidthRatio: number;
  wheelbaseZFront: number;
  wheelbaseZRear: number;
  wheelTrackX: number;
  spoilerZ: number;
  spoilerY: number;
  taillightStyle: 'quad-box' | 'smoked-bar' | 'sharp-split' | 'quad-round';
  headlightStyle: 'popup' | 'curved' | 'swept' | 'boxy-twin';
  exhaustStyle: 'single-right' | 'twin-dual' | 'angled-cannon' | 'quad-sport';
}

const CAR_SILHOUETTES: Record<CarModelId, SilhouetteConfig> = {
  // 1980s compact FR angular hatchback (crisp wedge hood + angled liftback)
  'hachi-k': {
    lowerProfile: [
      [-2.04, 0.26],
      [-2.08, 0.72],
      [-1.78, 0.84],
      [-0.95, 0.86],
      [0.65, 0.84],
      [1.82, 0.72],
      [2.08, 0.56],
      [2.04, 0.24],
    ],
    cabinProfile: [
      [-1.74, 0.82],
      [-0.86, 1.24],
      [0.24, 1.24],
      [0.84, 0.82],
    ],
    width: 1.72,
    cabinWidthRatio: 0.81,
    wheelbaseZFront: 1.26,
    wheelbaseZRear: -1.24,
    wheelTrackX: 0.82,
    spoilerZ: -1.94,
    spoilerY: 0.84,
    taillightStyle: 'quad-box',
    headlightStyle: 'popup',
    exhaustStyle: 'single-right',
  },
  // 1990s sleek low curved rotary-era coupe
  'kuro-r': {
    lowerProfile: [
      [-2.12, 0.25],
      [-2.14, 0.68],
      [-1.82, 0.83],
      [-0.85, 0.84],
      [0.72, 0.81],
      [1.88, 0.65],
      [2.16, 0.48],
      [2.1, 0.22],
    ],
    cabinProfile: [
      [-1.56, 0.8],
      [-0.78, 1.18],
      [0.14, 1.19],
      [0.88, 0.79],
    ],
    width: 1.82,
    cabinWidthRatio: 0.75,
    wheelbaseZFront: 1.3,
    wheelbaseZRear: -1.26,
    wheelTrackX: 0.86,
    spoilerZ: -1.98,
    spoilerY: 0.83,
    taillightStyle: 'smoked-bar',
    headlightStyle: 'curved',
    exhaustStyle: 'twin-dual',
  },
  // Late-90s aggressive drift competition coupe
  'shiro-s': {
    lowerProfile: [
      [-2.15, 0.24],
      [-2.18, 0.72],
      [-1.86, 0.86],
      [-0.95, 0.86],
      [0.72, 0.84],
      [1.92, 0.69],
      [2.2, 0.5],
      [2.12, 0.22],
    ],
    cabinProfile: [
      [-1.46, 0.83],
      [-0.76, 1.21],
      [0.2, 1.21],
      [0.92, 0.81],
    ],
    width: 1.84,
    cabinWidthRatio: 0.77,
    wheelbaseZFront: 1.34,
    wheelbaseZRear: -1.28,
    wheelTrackX: 0.87,
    spoilerZ: -2.02,
    spoilerY: 0.86,
    taillightStyle: 'sharp-split',
    headlightStyle: 'swept',
    exhaustStyle: 'angled-cannon',
  },
  // Iconic muscular 90s/00s boxy street sport coupe-sedan
  'raiden-g': {
    lowerProfile: [
      [-2.22, 0.26],
      [-2.24, 0.78],
      [-1.95, 0.89],
      [-1.08, 0.9],
      [0.75, 0.89],
      [1.98, 0.79],
      [2.24, 0.6],
      [2.18, 0.24],
    ],
    cabinProfile: [
      [-1.42, 0.88],
      [-0.84, 1.29],
      [0.28, 1.29],
      [0.94, 0.87],
    ],
    width: 1.86,
    cabinWidthRatio: 0.8,
    wheelbaseZFront: 1.38,
    wheelbaseZRear: -1.32,
    wheelTrackX: 0.88,
    spoilerZ: -2.08,
    spoilerY: 0.89,
    taillightStyle: 'quad-round',
    headlightStyle: 'boxy-twin',
    exhaustStyle: 'quad-sport',
  },
};

function createExtrudedProfile(
  profile: ReadonlyArray<[number, number]>,
  width: number,
  bevelSize: number,
  bevelThickness: number,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  profile.forEach(([z, y], idx) => {
    if (idx === 0) shape.moveTo(z, y);
    else shape.lineTo(z, y);
  });
  shape.closePath();

  const innerDepth = Math.max(0.1, width - bevelThickness * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize,
    bevelThickness,
  });

  // Center extrusion depth then rotateY(-PI/2) so shape X -> +Z (front), shape Y -> +Y (up), extrusion -> X (width)
  geo.translate(0, 0, -innerDepth * 0.5);
  geo.rotateY(-Math.PI / 2);

  // Normalize top-down planar UVs so liveries (stripes, panda, kanjo, sunset) map cleanly across width (u) & length (v)
  geo.computeBoundingBox();
  const box = geo.boundingBox!;
  const pos = geo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  const spanX = Math.max(0.01, box.max.x - box.min.x);
  const spanZ = Math.max(0.01, box.max.z - box.min.z);
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const pz = pos.getZ(i);
    // Map car left (+max.x) -> u = 0, car right (-min.x) -> u = 1 so hood numbers read left-to-right
    uvs[i * 2] = (box.max.x - px) / spanX;
    // v = 0 at nose (+max.z), v = 1 at tail (-min.z) matching canvas y top-to-bottom
    uvs[i * 2 + 1] = 1 - (box.max.z - pz) / spanZ;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

function buildRimSpokes(
  rimStyle: RimStyle,
  rimMat: THREE.Material,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
): THREE.Group {
  const g = new THREE.Group();
  const hubGeo = trackGeo(new THREE.CylinderGeometry(0.065, 0.065, 0.08, 10));
  hubGeo.rotateZ(Math.PI / 2);
  g.add(new THREE.Mesh(hubGeo, rimMat));

  if (rimStyle === 'star5') {
    const spokeGeo = trackGeo(new THREE.BoxGeometry(0.04, 0.21, 0.055));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const sp = new THREE.Mesh(spokeGeo, rimMat);
      sp.position.set(0, Math.cos(a) * 0.11, Math.sin(a) * 0.11);
      sp.rotation.x = a;
      g.add(sp);
    }
  } else if (rimStyle === 'dish6') {
    const spokeGeo = trackGeo(new THREE.BoxGeometry(0.045, 0.22, 0.068));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const sp = new THREE.Mesh(spokeGeo, rimMat);
      sp.position.set(0, Math.cos(a) * 0.11, Math.sin(a) * 0.11);
      sp.rotation.x = a;
      g.add(sp);
    }
  } else if (rimStyle === 'mesh') {
    const spokeGeo = trackGeo(new THREE.BoxGeometry(0.035, 0.22, 0.026));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const sp = new THREE.Mesh(spokeGeo, rimMat);
      sp.position.set(0, Math.cos(a) * 0.11, Math.sin(a) * 0.11);
      sp.rotation.x = a + (i % 2 === 0 ? 0.25 : -0.25);
      g.add(sp);
    }
  } else {
    // Aero turbofan dish
    const discGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.032, 16));
    discGeo.rotateZ(Math.PI / 2);
    g.add(new THREE.Mesh(discGeo, rimMat));
    const finGeo = trackGeo(new THREE.BoxGeometry(0.045, 0.19, 0.022));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const fin = new THREE.Mesh(finGeo, rimMat);
      fin.position.set(0.012, Math.cos(a) * 0.11, Math.sin(a) * 0.11);
      fin.rotation.x = a + 0.35;
      g.add(fin);
    }
  }
  return g;
}

export function buildJdmCar(
  carId: CarModelId,
  custom: CarCustomization,
  options?: { ghost?: boolean; headlightBeam?: boolean },
): BuiltJdmCar {
  const isGhost = options?.ghost ?? false;
  const spec = getCarSpec(carId);
  const sil = CAR_SILHOUETTES[carId];

  const root = new THREE.Group();
  root.name = `jdm-car-${carId}`;

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Materials
  let bodyMat: THREE.Material;
  let glassMat: THREE.Material;
  let trimMat: THREE.Material;
  let rimMat: THREE.Material;
  let tireMat: THREE.Material;
  let headlightMat: THREE.Material;
  let taillightMat: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
  let chromeMat: THREE.Material;

  if (isGhost) {
    bodyMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#00f0ff',
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
      }),
    );
    glassMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#a5f3fc',
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      }),
    );
    trimMat = bodyMat;
    rimMat = glassMat;
    tireMat = glassMat;
    headlightMat = trackMat(
      new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.55 }),
    );
    taillightMat = trackMat(
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.6 }),
    );
    chromeMat = glassMat;
  } else {
    const liveryTex = createLiveryTexture(custom.bodyColor, custom.livery, spec.numberPlate);
    textures.push(liveryTex);
    const roughness = custom.finish === 'matte' ? 0.72 : custom.finish === 'metallic' ? 0.22 : 0.3;
    const metalness = custom.finish === 'metallic' ? 0.65 : custom.finish === 'matte' ? 0.12 : 0.25;

    bodyMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: liveryTex,
        color: 0xffffff,
        roughness,
        metalness,
      }),
    );
    glassMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#0b1322',
        roughness: 0.12,
        metalness: 0.85,
      }),
    );
    trimMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#141820',
        roughness: 0.58,
        metalness: 0.25,
      }),
    );
    rimMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: custom.rimColor,
        roughness: 0.28,
        metalness: 0.78,
      }),
    );
    tireMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#17191f',
        roughness: 0.88,
        metalness: 0.05,
      }),
    );
    headlightMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#f0f9ff',
        emissive: '#bae6fd',
        emissiveIntensity: 1.5,
        roughness: 0.15,
      }),
    );
    taillightMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#ef4444',
        emissive: '#dc2626',
        emissiveIntensity: 1.35,
        roughness: 0.2,
      }),
    );
    chromeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#cbd5e1',
        roughness: 0.2,
        metalness: 0.9,
      }),
    );
  }

  // Lowered stance shifts chassis assembly downward smoothly while wheels remain grounded on y = 0
  const bodyDrop = -Math.max(0, Math.min(0.11, custom.rideHeight));
  const chassis = new THREE.Group();
  chassis.name = 'chassis';
  chassis.position.y = bodyDrop;
  root.add(chassis);

  // 1. Sculpted Main Body + Cabin Greenhouse
  const lowerGeo = trackGeo(createExtrudedProfile(sil.lowerProfile, sil.width, 0.06, 0.08));
  const lowerMesh = new THREE.Mesh(lowerGeo, bodyMat);
  lowerMesh.name = 'lower-body';
  chassis.add(lowerMesh);

  const cabinWidth = sil.width * sil.cabinWidthRatio;
  const cabinGeo = trackGeo(createExtrudedProfile(sil.cabinProfile, cabinWidth, 0.04, 0.05));
  const cabinMesh = new THREE.Mesh(cabinGeo, glassMat);
  chassis.add(cabinMesh);

  // Roof paint cap over cabin top (leaves crisp windshield, side & rear windows visible!)
  const roofW = cabinWidth * 0.92;
  const roofL = Math.abs(sil.cabinProfile[2][0] - sil.cabinProfile[1][0]) * 0.95;
  const roofZ = (sil.cabinProfile[1][0] + sil.cabinProfile[2][0]) * 0.5;
  const roofY = Math.max(sil.cabinProfile[1][1], sil.cabinProfile[2][1]) + 0.02;
  const roofCap = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(roofW, 0.055, roofL)),
    bodyMat,
  );
  roofCap.position.set(0, roofY, roofZ);
  chassis.add(roofCap);

  // Side mirrors
  const mirrorGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.08, 0.12));
  const mirrorL = new THREE.Mesh(mirrorGeo, bodyMat);
  mirrorL.position.set(sil.width * 0.5 + 0.03, 0.92, 0.58);
  const mirrorR = new THREE.Mesh(mirrorGeo, bodyMat);
  mirrorR.position.set(-sil.width * 0.5 - 0.03, 0.92, 0.58);
  chassis.add(mirrorL, mirrorR);

  // Hood vent / scoop accent (sits proudly above the +0.06m beveled hood line)
  const hoodY = sil.lowerProfile[4][1] + 0.068;
  const hoodVent = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.56, 0.04, 0.42)),
    trimMat,
  );
  hoodVent.position.set(0, hoodY, 1.12);
  hoodVent.rotation.x = 0.08;
  chassis.add(hoodVent);

  // Front grille & silver intercooler core (offset past +0.06m ExtrudeGeometry bevel)
  const frontZ = sil.lowerProfile[sil.lowerProfile.length - 2][0];
  const rearZ = sil.lowerProfile[1][0];
  const intake = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(sil.width * 0.56, 0.2, 0.14)),
    trimMat,
  );
  intake.position.set(0, 0.36, frontZ + 0.02);
  chassis.add(intake);

  const intercooler = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(sil.width * 0.44, 0.15, 0.06)),
    chromeMat,
  );
  intercooler.position.set(0, 0.36, frontZ + 0.08);
  chassis.add(intercooler);

  // 2. Signature Front Headlights (per JDM model, proud of beveled nose)
  const headlightsGroup = new THREE.Group();
  headlightsGroup.name = 'headlights';
  chassis.add(headlightsGroup);

  const hlX = sil.width * 0.33;
  if (sil.headlightStyle === 'popup') {
    // Classic 80s angled pop-up lamp housings + glowing front bumper fog/park lenses
    const podGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.15, 0.26));
    const lensGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.11, 0.06));
    for (const s of [-1, 1]) {
      const pod = new THREE.Mesh(podGeo, trimMat);
      pod.position.set(s * hlX, 0.78, frontZ - 0.14);
      const lens = new THREE.Mesh(lensGeo, headlightMat);
      lens.position.set(s * hlX, 0.78, frontZ + 0.01);
      const bumperLamp = new THREE.Mesh(lensGeo, headlightMat);
      bumperLamp.scale.set(0.85, 0.65, 1);
      bumperLamp.position.set(s * hlX, 0.56, frontZ + 0.065);
      headlightsGroup.add(pod, lens, bumperLamp);
    }
  } else if (sil.headlightStyle === 'swept') {
    const lensGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.11, 0.22));
    for (const s of [-1, 1]) {
      const lens = new THREE.Mesh(lensGeo, headlightMat);
      lens.position.set(s * hlX, 0.62, frontZ - 0.02);
      lens.rotation.y = s * -0.22;
      lens.rotation.z = s * 0.1;
      headlightsGroup.add(lens);
    }
  } else {
    const lensGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.13, 0.1));
    for (const s of [-1, 1]) {
      const lens = new THREE.Mesh(lensGeo, headlightMat);
      lens.position.set(s * hlX, 0.62, frontZ + 0.055);
      headlightsGroup.add(lens);
    }
  }

  // Optional forward ground light cones for night maps
  if (options?.headlightBeam && !isGhost) {
    const beamTex = createRadialGlowTexture('rgba(215, 242, 255, 0.32)', 'rgba(215, 242, 255, 0)');
    if (beamTex) textures.push(beamTex);
    const beamMat = trackMat(
      new THREE.MeshBasicMaterial({
        ...(beamTex ? { map: beamTex } : {}),
        color: '#e0f2fe',
        transparent: true,
        opacity: beamTex ? 0.65 : 0.14,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const beamGeo = trackGeo(new THREE.PlaneGeometry(3.4, 9.5));
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.rotation.x = -Math.PI / 2;
    beam.position.set(0, 0.07 - bodyDrop, frontZ + 4.8);
    chassis.add(beam);
  }

  // 3. Signature JDM Taillights (strictly proud of rear -0.06m beveled bumper!)
  const rearGarnish = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(sil.width * 0.84, 0.18, 0.06)),
    trimMat,
  );
  rearGarnish.position.set(0, 0.66, rearZ - 0.055);
  chassis.add(rearGarnish);

  const taillightsGroup = new THREE.Group();
  taillightsGroup.name = 'taillights';
  chassis.add(taillightsGroup);

  if (sil.taillightStyle === 'quad-round') {
    // Iconic 4 glowing round crimson tail lamps
    const ringGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 14));
    ringGeo.rotateX(Math.PI / 2);
    for (const xOff of [-0.62, -0.4, 0.4, 0.62]) {
      const lamp = new THREE.Mesh(ringGeo, taillightMat);
      lamp.position.set(xOff, 0.66, rearZ - 0.086);
      taillightsGroup.add(lamp);
    }
  } else if (sil.taillightStyle === 'smoked-bar') {
    // Full-width sleek 90s rotary LED taillight bar
    const bar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(sil.width * 0.78, 0.11, 0.055)),
      taillightMat,
    );
    bar.position.set(0, 0.66, rearZ - 0.086);
    taillightsGroup.add(bar);
  } else if (sil.taillightStyle === 'sharp-split') {
    const lampGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.13, 0.055));
    for (const s of [-1, 1]) {
      const lamp = new THREE.Mesh(lampGeo, taillightMat);
      lamp.position.set(s * 0.56, 0.67, rearZ - 0.086);
      lamp.rotation.z = s * -0.08;
      taillightsGroup.add(lamp);
    }
  } else {
    // Classic 80s blocky quad-block taillights
    const blockGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.13, 0.055));
    for (const xOff of [-0.62, -0.34, 0.34, 0.62]) {
      const lamp = new THREE.Mesh(blockGeo, taillightMat);
      lamp.position.set(xOff, 0.66, rearZ - 0.086);
      taillightsGroup.add(lamp);
    }
  }

  // Rear Japanese license plate box (proud of rear bumper)
  const plate = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.36, 0.17, 0.04)),
    isGhost
      ? glassMat
      : trackMat(new THREE.MeshBasicMaterial({ color: '#f8fafc' })),
  );
  plate.name = 'rear-plate';
  plate.position.set(0, 0.44, rearZ - 0.082);
  chassis.add(plate);

  // 4. Exhaust Pipes + Twin Dynamic Nitro Flames
  const exhaustXs =
    sil.exhaustStyle === 'single-right'
      ? [-0.46, 0.46] // twin subtle tips so dual N2O flames stay balanced symmetrically
      : sil.exhaustStyle === 'quad-sport'
        ? [-0.54, 0.54]
        : [-0.48, 0.48];
  const tipGeo = trackGeo(new THREE.CylinderGeometry(0.062, 0.068, 0.24, 10));
  tipGeo.rotateX(Math.PI / 2);
  for (const ex of exhaustXs) {
    const tip = new THREE.Mesh(tipGeo, chromeMat);
    tip.position.set(ex, 0.28, rearZ - 0.05);
    if (sil.exhaustStyle === 'angled-cannon') {
      tip.rotation.y = ex > 0 ? 0.18 : -0.18;
      tip.rotation.x = -0.08;
    }
    chassis.add(tip);
  }

  const flamesGroup = new THREE.Group();
  flamesGroup.name = 'flames';
  flamesGroup.position.set(0, 0.28, rearZ - 0.14);
  flamesGroup.visible = false;
  chassis.add(flamesGroup);

  const flamePalette = FLAME_COLORS[custom.flameColor] ?? FLAME_COLORS.cyan;
  const outerFlameMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: flamePalette.outer,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const innerFlameMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: flamePalette.inner,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const outerConeGeo = trackGeo(new THREE.ConeGeometry(0.11, 1.0, 10));
  outerConeGeo.rotateX(-Math.PI / 2);
  outerConeGeo.translate(0, 0, -0.5);
  const innerConeGeo = trackGeo(new THREE.ConeGeometry(0.058, 0.7, 8));
  innerConeGeo.rotateX(-Math.PI / 2);
  innerConeGeo.translate(0, 0, -0.35);

  for (const ex of exhaustXs) {
    const outerCone = new THREE.Mesh(outerConeGeo, outerFlameMat);
    outerCone.position.set(ex, 0, 0);
    const innerCone = new THREE.Mesh(innerConeGeo, innerFlameMat);
    innerCone.position.set(ex, 0, 0);
    flamesGroup.add(outerCone, innerCone);
  }

  // 5. Modular Spoiler (`name = 'spoiler'`)
  const spoilerGroup = new THREE.Group();
  spoilerGroup.name = 'spoiler';
  chassis.add(spoilerGroup);

  if (custom.spoiler === 'stock') {
    const lip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(sil.width * 0.82, 0.05, 0.14)),
      bodyMat,
    );
    lip.position.set(0, sil.spoilerY + 0.02, sil.spoilerZ);
    spoilerGroup.add(lip);
  } else if (custom.spoiler === 'ducktail') {
    const duck = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(sil.width * 0.88, 0.14, 0.24)),
      bodyMat,
    );
    duck.position.set(0, sil.spoilerY + 0.06, sil.spoilerZ - 0.05);
    duck.rotation.x = 0.45;
    spoilerGroup.add(duck);
  } else if (custom.spoiler === 'gt') {
    const wingW = sil.width * 0.96;
    const strutGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.28, 0.18));
    for (const s of [-1, 1]) {
      const strut = new THREE.Mesh(strutGeo, trimMat);
      strut.position.set(s * 0.46, sil.spoilerY + 0.14, sil.spoilerZ);
      spoilerGroup.add(strut);
    }
    const blade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(wingW, 0.05, 0.28)), trimMat);
    blade.position.set(0, sil.spoilerY + 0.28, sil.spoilerZ - 0.04);
    blade.rotation.x = 0.12;
    spoilerGroup.add(blade);

    const endGeo = trackGeo(new THREE.BoxGeometry(0.04, 0.16, 0.34));
    for (const s of [-1, 1]) {
      const end = new THREE.Mesh(endGeo, bodyMat);
      end.position.set(s * (wingW * 0.5), sil.spoilerY + 0.29, sil.spoilerZ - 0.04);
      spoilerGroup.add(end);
    }
  } else {
    // Big Time-Attack Chassis GT Wing
    const wingW = sil.width * 1.12;
    const strutGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.48, 0.22));
    for (const s of [-1, 1]) {
      const strut = new THREE.Mesh(strutGeo, trimMat);
      strut.position.set(s * 0.52, sil.spoilerY + 0.24, sil.spoilerZ - 0.06);
      strut.rotation.x = -0.14;
      spoilerGroup.add(strut);
    }
    const mainBlade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(wingW, 0.055, 0.34)), trimMat);
    mainBlade.position.set(0, sil.spoilerY + 0.48, sil.spoilerZ - 0.11);
    mainBlade.rotation.x = 0.16;
    const flap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(wingW * 0.98, 0.035, 0.14)), bodyMat);
    flap.position.set(0, sil.spoilerY + 0.54, sil.spoilerZ - 0.22);
    flap.rotation.x = 0.3;
    spoilerGroup.add(mainBlade, flap);

    const endGeo = trackGeo(new THREE.BoxGeometry(0.045, 0.26, 0.44));
    for (const s of [-1, 1]) {
      const end = new THREE.Mesh(endGeo, trimMat);
      end.position.set(s * (wingW * 0.5), sil.spoilerY + 0.49, sil.spoilerZ - 0.12);
      spoilerGroup.add(end);
    }
  }

  // 6. Modular Bodykit (`name = 'bodykit'`)
  const bodykitGroup = new THREE.Group();
  bodykitGroup.name = 'bodykit';
  chassis.add(bodykitGroup);

  if (custom.bodykit === 'stock') {
    const rearValance = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(sil.width * 0.88, 0.11, 0.14)),
      trimMat,
    );
    rearValance.position.set(0, 0.26, rearZ + 0.04);
    bodykitGroup.add(rearValance);
  } else {
    const isWide = custom.bodykit === 'widebody';
    const extraW = isWide ? 0.18 : 0.05;

    // Front chin splitter + aero canards
    const splitter = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(sil.width + extraW, 0.055, isWide ? 0.42 : 0.26)),
      trimMat,
    );
    splitter.position.set(0, 0.22, frontZ - 0.02);
    bodykitGroup.add(splitter);

    // Side skirts
    const skirtGeo = trackGeo(new THREE.BoxGeometry(isWide ? 0.14 : 0.07, 0.11, 2.25));
    for (const s of [-1, 1]) {
      const skirt = new THREE.Mesh(skirtGeo, trimMat);
      skirt.position.set(s * (sil.width * 0.5 + (isWide ? 0.07 : 0.02)), 0.24, 0);
      bodykitGroup.add(skirt);
    }

    // Rear racing diffuser with vertical fins
    const diffuser = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(sil.width + extraW * 0.5, 0.14, 0.24)),
      trimMat,
    );
    diffuser.position.set(0, 0.24, rearZ + 0.02);
    bodykitGroup.add(diffuser);

    const finGeo = trackGeo(new THREE.BoxGeometry(0.035, 0.14, 0.28));
    for (const fx of [-0.45, -0.15, 0.15, 0.45]) {
      const fin = new THREE.Mesh(finGeo, trimMat);
      fin.position.set(fx, 0.22, rearZ - 0.03);
      bodykitGroup.add(fin);
    }

    // Widebody bolted overfender flares around all 4 wheel arches
    if (isWide) {
      const flareGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.36, 0.96));
      for (const zPos of [sil.wheelbaseZFront, sil.wheelbaseZRear]) {
        for (const s of [-1, 1]) {
          const flare = new THREE.Mesh(flareGeo, bodyMat);
          flare.position.set(s * (sil.width * 0.5 + 0.04), 0.46, zPos);
          bodykitGroup.add(flare);
        }
      }
      // Front bumper corner dive-plane canards
      const canardGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.04, 0.24));
      for (const s of [-1, 1]) {
        const c1 = new THREE.Mesh(canardGeo, trimMat);
        c1.position.set(s * (sil.width * 0.5 + 0.05), 0.34, frontZ - 0.18);
        c1.rotation.z = s * 0.22;
        bodykitGroup.add(c1);
      }
    }
  }

  // 7. 4 Independent Wheel Assemblies (Steer + Camber + Spin + Brake Discs/Calipers)
  const wheelsGroup = new THREE.Group();
  wheelsGroup.name = 'wheels';
  root.add(wheelsGroup);

  const wheelRadius = 0.33;
  const wheelWidth = custom.bodykit === 'widebody' ? 0.3 : 0.25;
  const trackBonus = custom.bodykit === 'widebody' ? 0.07 : 0;
  const camberRad = (Math.max(0, Math.min(10, custom.camberDeg)) * Math.PI) / 180;

  const tireGeo = trackGeo(new THREE.CylinderGeometry(wheelRadius, wheelRadius, wheelWidth, 18));
  tireGeo.rotateZ(Math.PI / 2);
  const barrelGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.24, wheelWidth + 0.015, 16));
  barrelGeo.rotateZ(Math.PI / 2);
  const discGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 14));
  discGeo.rotateZ(Math.PI / 2);
  const caliperGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.11, 0.08));
  const caliperMat = isGhost
    ? glassMat
    : trackMat(new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.35, metalness: 0.4 }));

  const steerPivots: THREE.Group[] = [];
  const spinPivots: THREE.Group[] = [];

  const wheelConfigs = [
    { side: 1, z: sil.wheelbaseZFront, front: true },
    { side: -1, z: sil.wheelbaseZFront, front: true },
    { side: 1, z: sil.wheelbaseZRear, front: false },
    { side: -1, z: sil.wheelbaseZRear, front: false },
  ];

  for (const wc of wheelConfigs) {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wc.side * (sil.wheelTrackX + trackBonus), wheelRadius, wc.z);
    wheelsGroup.add(steerPivot);
    if (wc.front) steerPivots.push(steerPivot);

    // Negative camber tilts top of wheel inward toward car center
    const camberPivot = new THREE.Group();
    camberPivot.rotation.z = wc.side * camberRad;
    steerPivot.add(camberPivot);

    // Brake caliper stays non-spinning inside wheel
    const caliper = new THREE.Mesh(caliperGeo, caliperMat);
    caliper.position.set(-wc.side * 0.04, 0.03, wc.front ? -0.11 : 0.11);
    camberPivot.add(caliper);

    const spinPivot = new THREE.Group();
    camberPivot.add(spinPivot);
    spinPivots.push(spinPivot);

    const tire = new THREE.Mesh(tireGeo, tireMat);
    const barrel = new THREE.Mesh(barrelGeo, rimMat);
    const disc = new THREE.Mesh(discGeo, chromeMat);
    const spokes = buildRimSpokes(custom.rimStyle, rimMat, trackGeo);
    spokes.position.x = wc.side * (wheelWidth * 0.46);
    spinPivot.add(tire, barrel, disc, spokes);
  }

  // 8. Ground Blob Shadow & Optional Neon Underglow (omitted on Ghost Car!)
  if (!isGhost) {
    const shadowTex = createRadialGlowTexture('rgba(0, 0, 0, 0.72)', 'rgba(0, 0, 0, 0)');
    if (shadowTex) textures.push(shadowTex);
    const shadowMat = trackMat(
      new THREE.MeshBasicMaterial({
        ...(shadowTex ? { map: shadowTex } : {}),
        color: '#000000',
        transparent: true,
        opacity: shadowTex ? 0.85 : 0.45,
        depthWrite: false,
      }),
    );
    const shadow = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(sil.width + 0.9, spec.dimensions.length + 0.8)),
      shadowMat,
    );
    shadow.name = 'blob-shadow';
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    root.add(shadow);

    if (custom.underglowColor) {
      const glowColor = new THREE.Color(custom.underglowColor);
      const r = Math.round(glowColor.r * 255);
      const g = Math.round(glowColor.g * 255);
      const b = Math.round(glowColor.b * 255);
      const glowTex = createRadialGlowTexture(
        `rgba(${r}, ${g}, ${b}, 0.85)`,
        `rgba(${r}, ${g}, ${b}, 0)`,
      );
      if (glowTex) textures.push(glowTex);
      const glowMat = trackMat(
        new THREE.MeshBasicMaterial({
          ...(glowTex ? { map: glowTex } : {}),
          color: custom.underglowColor,
          transparent: true,
          opacity: glowTex ? 0.9 : 0.45,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      const underglow = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(sil.width + 1.4, spec.dimensions.length + 1.1)),
        glowMat,
      );
      underglow.name = 'underglow';
      underglow.rotation.x = -Math.PI / 2;
      underglow.position.y = 0.045;
      root.add(underglow);
    }
  }

  const baseFlameColor = new THREE.Color(flamePalette.outer);
  const cwwFlameColor = new THREE.Color('#ff2efb');

  const update = (state: CarVisualUpdate): void => {
    for (const sp of steerPivots) {
      sp.rotation.y = state.steerRad;
    }
    for (const wp of spinPivots) {
      wp.rotation.x = state.wheelSpinRad;
    }

    if (!isGhost && taillightMat instanceof THREE.MeshStandardMaterial) {
      taillightMat.emissiveIntensity = state.braking ? 3.2 : 1.35;
    }

    if (state.boostTier === 'none') {
      flamesGroup.visible = false;
    } else {
      flamesGroup.visible = true;
      const pulse = 0.9 + Math.sin(state.timeSec * 48) * 0.14;
      let lengthScale = 0.95;
      let widthScale = 0.9;
      if (state.boostTier === 'start') {
        lengthScale = 1.25;
        widthScale = 1.05;
      } else if (state.boostTier === 'n2o') {
        lengthScale = 1.75;
        widthScale = 1.2;
      } else if (state.boostTier === 'cw') {
        lengthScale = 2.2;
        widthScale = 1.32;
      } else if (state.boostTier === 'cww') {
        lengthScale = 2.85;
        widthScale = 1.5;
      }
      flamesGroup.scale.set(widthScale, widthScale, lengthScale * pulse);
      outerFlameMat.color.copy(state.boostTier === 'cww' ? cwwFlameColor : baseFlameColor);
    }
  };

  const dispose = (): void => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    for (const t of textures) t.dispose();
  };

  return { root, update, dispose };
}
