import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { CarModelId } from '../types/game';

const EXTERNAL_MODEL_URLS: Partial<Record<CarModelId, string>> = {
  'valkyrie-x': './models/valkyrie_v12.glb',
  'raiden-r': './models/hypercar.glb',
};

const templateCache = new Map<CarModelId, THREE.Group>();
let preloadStarted = false;

export function getLoadedCarTemplate(carId: CarModelId): THREE.Group | null {
  return templateCache.get(carId) ?? null;
}

export function preloadExternalCarModels(onModelLoaded?: (carId: CarModelId) => void): void {
  if (preloadStarted || typeof window === 'undefined') return;
  preloadStarted = true;

  const loader = new GLTFLoader();
  for (const [id, url] of Object.entries(EXTERNAL_MODEL_URLS) as Array<[CarModelId, string]>) {
    loader.load(
      url,
      (gltf) => {
        gltf.scene.updateMatrixWorld(true);
        templateCache.set(id, gltf.scene);
        onModelLoaded?.(id);
      },
      undefined,
      (err) => {
        console.warn(`[glbCarLoader] Failed to load ${url}, using procedural fallback:`, err);
      },
    );
  }
}
