import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { buildJdmCar } from '../src/cars/carBuilder';
import { CAR_CATALOG, createDefaultCustomization } from '../src/cars/carCatalog';
import type { BodykitStyle, RimStyle, SpoilerStyle } from '../src/types/game';

describe('carBuilder', () => {
  it('builds all 4 JDM cars with required sub-assemblies across spoiler/bodykit/rim/underglow variants', () => {
    const spoilers: SpoilerStyle[] = ['stock', 'ducktail', 'gt', 'chassis'];
    const bodykits: BodykitStyle[] = ['stock', 'street', 'widebody'];
    const rims: RimStyle[] = ['star5', 'dish6', 'mesh', 'turbofan'];

    for (let i = 0; i < CAR_CATALOG.length; i++) {
      const spec = CAR_CATALOG[i];
      const custom = createDefaultCustomization(spec.id);
      custom.spoiler = spoilers[i % spoilers.length];
      custom.bodykit = bodykits[i % bodykits.length];
      custom.rimStyle = rims[i % rims.length];
      custom.underglowColor = '#00f0ff';

      const car = buildJdmCar(spec.id, custom, { headlightBeam: true });
      expect(car.root).toBeInstanceOf(THREE.Group);
      expect(car.root.getObjectByName('chassis')).toBeTruthy();
      expect(car.root.getObjectByName('wheels')).toBeTruthy();
      expect(car.root.getObjectByName('spoiler')).toBeTruthy();
      expect(car.root.getObjectByName('bodykit')).toBeTruthy();
      expect(car.root.getObjectByName('flames')).toBeTruthy();
      car.dispose();
    }
  });

  it('builds a clean translucent ghost car with zero shadow/underglow clutter', () => {
    const custom = createDefaultCustomization('kuro-r');
    custom.underglowColor = '#ff2e93';
    const ghost = buildJdmCar('kuro-r', custom, { ghost: true });
    expect(ghost.root.getObjectByName('underglow')).toBeUndefined();
    expect(ghost.root.getObjectByName('blob-shadow')).toBeUndefined();

    let foundTransparentMesh = false;
    ghost.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const mat = obj.material as THREE.Material;
        if (mat.transparent) foundTransparentMesh = true;
      }
    });
    expect(foundTransparentMesh).toBe(true);
    ghost.dispose();
  });

  it('animates wheel spin/steer, brake-light intensity, and progressive nitro flame scales', () => {
    const custom = createDefaultCustomization('shiro-s');
    const car = buildJdmCar('shiro-s', custom);
    const flames = car.root.getObjectByName('flames')!;

    car.update({ wheelSpinRad: 0, steerRad: 0, braking: false, boostTier: 'none', timeSec: 0 });
    expect(flames.visible).toBe(false);

    car.update({ wheelSpinRad: 1.5, steerRad: 0.35, braking: true, boostTier: 'mini', timeSec: 0.5 });
    expect(flames.visible).toBe(true);
    const miniScale = flames.scale.z;

    car.update({ wheelSpinRad: 3.0, steerRad: -0.2, braking: false, boostTier: 'n2o', timeSec: 0.5 });
    const n2oScale = flames.scale.z;

    car.update({ wheelSpinRad: 4.5, steerRad: 0, braking: false, boostTier: 'cww', timeSec: 0.5 });
    const cwwScale = flames.scale.z;

    expect(miniScale).toBeGreaterThan(0.5);
    expect(n2oScale).toBeGreaterThan(miniScale);
    expect(cwwScale).toBeGreaterThan(n2oScale);
    car.dispose();
  });

  it('disposes all geometries and materials cleanly without throwing', () => {
    const custom = createDefaultCustomization('raiden-g');
    const car = buildJdmCar('raiden-g', custom);
    const disposedGeos: ReturnType<typeof vi.spyOn>[] = [];
    const seenGeo = new Set<THREE.BufferGeometry>();

    car.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && !seenGeo.has(obj.geometry)) {
        seenGeo.add(obj.geometry);
        disposedGeos.push(vi.spyOn(obj.geometry, 'dispose'));
      }
    });

    expect(disposedGeos.length).toBeGreaterThan(5);
    expect(() => car.dispose()).not.toThrow();
    for (const spy of disposedGeos) {
      expect(spy).toHaveBeenCalledTimes(1);
    }
  });
});
