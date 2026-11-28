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
