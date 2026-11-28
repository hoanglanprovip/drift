import { describe, expect, it, vi } from 'vitest';
import { createDefaultCustomization } from '../src/cars/carCatalog';
import { getMapDefinition } from '../src/tracks/maps';
import { renderGarageView } from '../src/ui/garageView';

/**
 * Minimal fake DOM element for testing that slider/color input handlers update readouts
 * in place without triggering a full innerHTML re-render (which breaks pointer drag capture).
 */
describe('garageView slider/color live-drag stability', () => {
  it('signals rerenderUi=false on range/color input events and rebuildCar=false on tuning slider inputs', () => {
    const listeners = new Map<string, Array<(e: { target: { value: string } }) => void>>();
    const makeEl = (id: string) => ({
      id,
      value: '0',
      textContent: '',
      dataset: {} as Record<string, string>,
      scrollTop: 0,
      addEventListener: (ev: string, fn: (e: { target: { value: string } }) => void) => {
        const key = `${id}:${ev}`;
        listeners.set(key, [...(listeners.get(key) ?? []), fn]);
      },
    });

    const elements = new Map<string, ReturnType<typeof makeEl>>();
    for (const id of [
      '#slider-ride',
      '#slider-camber',
      '#val-ride',
      '#val-camber',
      '#input-body-color',
      '#tune-sens',
      '#tune-snap',
      '#tune-tight',
      '#val-tune-sens',
      '#val-tune-snap',
      '#val-tune-tight',
    ]) {
      elements.set(id, makeEl(id));
    }

    const fakeContainer = {
      innerHTML: '',
      querySelector: (sel: string) => elements.get(sel) ?? null,
      querySelectorAll: () => [],
    } as unknown as HTMLElement;

    const onChange = vi.fn();

    // 1. Visual tab: ride height slider & color picker must update with rerenderUi: false, rebuildCar: true
    renderGarageView(fakeContainer, {
      mapDef: getMapDefinition('night-city'),
      selectedCarId: 'valkyrie-x',
      customization: createDefaultCustomization('valkyrie-x'),
      activeTab: 'visual',
      onTabChange: vi.fn(),
      onSelectCar: vi.fn(),
      onChangeCustomization: onChange,
      onResetCustomization: vi.fn(),
      onBackToMaps: vi.fn(),
      onStartRace: vi.fn(),
    });

    listeners.get('#slider-ride:input')?.forEach((fn) => fn({ target: { value: '0.08' } }));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ rideHeight: 0.08 }),
      { rebuildCar: true, rerenderUi: false },
    );

    listeners.get('#input-body-color:input')?.forEach((fn) => fn({ target: { value: '#00ff88' } }));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ bodyColor: '#00ff88' }),
      { rebuildCar: true, rerenderUi: false },
    );

    // 2. Tuning tab: handling sliders must update with rebuildCar: false, rerenderUi: false
    renderGarageView(fakeContainer, {
      mapDef: getMapDefinition('night-city'),
      selectedCarId: 'valkyrie-x',
      customization: createDefaultCustomization('valkyrie-x'),
      activeTab: 'tuning',
      onTabChange: vi.fn(),
      onSelectCar: vi.fn(),
      onChangeCustomization: onChange,
      onResetCustomization: vi.fn(),
      onBackToMaps: vi.fn(),
      onStartRace: vi.fn(),
    });

    listeners.get('#tune-sens:input')?.forEach((fn) => fn({ target: { value: '0.8' } }));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        tuning: expect.objectContaining({ driftSensitivity: 0.8 }),
      }),
      { rebuildCar: false, rerenderUi: false },
    );
  });
});
