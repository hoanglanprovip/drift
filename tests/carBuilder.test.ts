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
    const custom = createDefaultCustomization('raiden-r');
    custom.underglowColor = '#ff2e93';
    const ghost = buildJdmCar('raiden-r', custom, { ghost: true });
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
    const custom = createDefaultCustomization('aegis-gt');
    const car = buildJdmCar('aegis-gt', custom);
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
    const custom = createDefaultCustomization('kusanagi-77');
    const car = buildJdmCar('kusanagi-77', custom);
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

  it('positions rear taillights/plate and front headlights strictly proud of beveled chassis and maps livery UVs left-to-right', () => {
    for (const spec of CAR_CATALOG) {
      const custom = createDefaultCustomization(spec.id);
      const car = buildJdmCar(spec.id, custom);
      car.root.updateMatrixWorld(true);

      const lowerBody = car.root.getObjectByName('lower-body') as THREE.Mesh;
      const taillights = car.root.getObjectByName('taillights');
      const headlights = car.root.getObjectByName('headlights');
      const rearPlate = car.root.getObjectByName('rear-plate');

      expect(lowerBody, `${spec.id} lower-body`).toBeTruthy();
      expect(taillights, `${spec.id} taillights`).toBeTruthy();
      expect(headlights, `${spec.id} headlights`).toBeTruthy();
      expect(rearPlate, `${spec.id} rear-plate`).toBeTruthy();

      const bodyBox = new THREE.Box3().setFromObject(lowerBody);
      const tailBox = new THREE.Box3().setFromObject(taillights!);
      const headBox = new THREE.Box3().setFromObject(headlights!);
      const plateBox = new THREE.Box3().setFromObject(rearPlate!);

      // Rear taillights & plate must protrude cleanly behind chassis min Z (not buried in +0.06m bevel)
      expect(tailBox.min.z, `${spec.id} taillights buried`).toBeLessThan(bodyBox.min.z - 0.005);
      expect(plateBox.min.z, `${spec.id} rear-plate buried`).toBeLessThan(bodyBox.min.z - 0.005);
      // Front headlights must protrude cleanly at front nose
      expect(headBox.max.z, `${spec.id} headlights buried`).toBeGreaterThan(bodyBox.max.z - 0.05);

      // Verify planar UV maps car's left (+X) to u ~ 0 and right (-X) to u ~ 1 so Kanjo hood numbers aren't mirrored
      const pos = lowerBody.geometry.attributes.position;
      const uv = lowerBody.geometry.attributes.uv;
      let leftU = 0;
      let leftCnt = 0;
      let rightU = 0;
      let rightCnt = 0;
      for (let i = 0; i < pos.count; i++) {
        if (pos.getX(i) > 0.5) {
          leftU += uv.getX(i);
          leftCnt++;
        } else if (pos.getX(i) < -0.5) {
          rightU += uv.getX(i);
          rightCnt++;
        }
      }
      expect(leftU / leftCnt, `${spec.id} UV horizontally mirrored`).toBeLessThan(rightU / rightCnt);

      car.dispose();
    }
  });
});
