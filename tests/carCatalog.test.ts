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
  it('defines all 4 original supercar/GT/cyber models with exact default tuning presets', () => {
    expect(CAR_CATALOG.map((c) => c.id)).toEqual([
      'valkyrie-x',
      'raiden-r',
      'aegis-gt',
      'kusanagi-77',
    ]);
    expect(getCarSpec('valkyrie-x').defaultCustomization.tuning).toEqual({
      driftSensitivity: 0.35,
      counterSteerSnap: 0.3,
      driftTightness: 0.3,
    });
    expect(getCarSpec('raiden-r').defaultCustomization.tuning).toEqual({
      driftSensitivity: 0.15,
      counterSteerSnap: 0.4,
      driftTightness: 0.1,
    });
    expect(getCarSpec('aegis-gt').defaultCustomization.tuning).toEqual({
      driftSensitivity: 0.25,
      counterSteerSnap: 0.1,
      driftTightness: -0.2,
    });
    expect(getCarSpec('kusanagi-77').defaultCustomization.tuning).toEqual({
      driftSensitivity: 0.4,
      counterSteerSnap: 0.2,
      driftTightness: 0.25,
    });
  });

  it('provides 12 paint presets, 8 underglow presets (off + 7), deep-cloned defaults, and clamps tuning to [-1, 1]', () => {
    expect(JDM_PAINT_PRESETS).toHaveLength(12);
    expect(UNDERGLOW_PRESETS).toHaveLength(8);
    expect(UNDERGLOW_PRESETS[0].hex).toBeNull();

    const a = createDefaultCustomization('valkyrie-x');
    a.tuning.driftSensitivity = -1;
    expect(createDefaultCustomization('valkyrie-x').tuning.driftSensitivity).toBe(0.35);

    expect(
      clampTuning(
        { driftSensitivity: 5, counterSteerSnap: -3, driftTightness: Number.NaN },
        { driftSensitivity: 0, counterSteerSnap: 0, driftTightness: 0.25 },
      ),
    ).toEqual({ driftSensitivity: 1, counterSteerSnap: -1, driftTightness: 0.25 });
  });
});
