import type {
  CarCustomization,
  CarModelId,
  CarSpec,
  FlameColorId,
  HandlingTuning,
} from '../types/game';

export const JDM_PAINT_PRESETS: ReadonlyArray<{ name: string; hex: string }> = [
  { name: 'Trắng Ngọc Trai', hex: '#f4f6f8' },
  { name: 'Xanh Bayside', hex: '#1d63dc' },
  { name: 'Vàng Đèo Đêm', hex: '#f5c518' },
  { name: 'Đỏ Đua Nhật', hex: '#d92638' },
  { name: 'Xám Gunmetal', hex: '#4a5568' },
  { name: 'Đen Bóng Đêm', hex: '#161a22' },
  { name: 'Cam Hoàng Hôn', hex: '#f97316' },
  { name: 'Hồng Sakura', hex: '#f472b6' },
  { name: 'Tím Midnight', hex: '#6d28d9' },
  { name: 'Xanh Ngọc Cảng', hex: '#14b8a6' },
  { name: 'Xanh Rêu Rừng', hex: '#15803d' },
  { name: 'Bạc Titan', hex: '#cbd5e1' },
];

export const UNDERGLOW_PRESETS: ReadonlyArray<{ name: string; hex: string | null }> = [
  { name: 'Tắt', hex: null },
  { name: 'Xanh Neon', hex: '#00f0ff' },
  { name: 'Hồng Tokyo', hex: '#ff2e93' },
  { name: 'Tím Plasma', hex: '#a855f7' },
  { name: 'Vàng Hổ Phách', hex: '#fbbf24' },
  { name: 'Đỏ Crimson', hex: '#ef4444' },
  { name: 'Lục Cyber', hex: '#22c55e' },
  { name: 'Trắng Băng', hex: '#e2e8f0' },
];

export const FLAME_COLORS: Record<FlameColorId, { name: string; outer: string; inner: string }> = {
  cyan: { name: 'Xanh Cổ Điển', outer: '#00d4ff', inner: '#e0fbff' },
  violet: { name: 'Tím Plasma', outer: '#a855f7', inner: '#f3e8ff' },
  sakura: { name: 'Hồng Sakura', outer: '#ff3b9a', inner: '#ffe4f1' },
  gold: { name: 'Vàng Rực', outer: '#ff9e00', inner: '#fff7cc' },
  emerald: { name: 'Lục Quá Tải', outer: '#10b981', inner: '#d1fae5' },
};

export const CAR_CATALOG: ReadonlyArray<CarSpec> = [
  {
    id: 'hachi-k',
    name: 'Hachi-K 860',
    subtitle: 'Hatchback 80s Đèn Mắt Ếch',
    archetype: 'Linh Hoạt Đèo Núi',
    numberPlate: '86',
    dimensions: { length: 4.18, width: 1.72, height: 1.24, wheelbase: 2.48 },
    defaultCustomization: {
      bodyColor: '#f4f6f8',
      finish: 'gloss',
      livery: 'panda',
      spoiler: 'ducktail',
      bodykit: 'street',
      rimStyle: 'dish6',
      rimColor: '#1f2937',
      rideHeight: 0.04,
      camberDeg: 3,
      underglowColor: null,
      flameColor: 'cyan',
      tuning: {
        driftSensitivity: 0.35,
        counterSteerSnap: 0.3,
        driftTightness: 0.25,
      },
    },
  },
  {
    id: 'kuro-r',
    name: 'Kuro-R 7X',
    subtitle: 'Coupe 90s Đuôi Mượt',
    archetype: 'Cắt Góc Sắc Bén',
    numberPlate: '77',
    dimensions: { length: 4.3, width: 1.8, height: 1.18, wheelbase: 2.52 },
    defaultCustomization: {
      bodyColor: '#f5c518',
      finish: 'metallic',
      livery: 'solid',
      spoiler: 'gt',
      bodykit: 'street',
      rimStyle: 'star5',
      rimColor: '#d4af37',
      rideHeight: 0.05,
      camberDeg: 4,
      underglowColor: '#fbbf24',
      flameColor: 'gold',
      tuning: {
        driftSensitivity: 0.2,
        counterSteerSnap: 0.15,
        driftTightness: 0.45,
      },
    },
  },
  {
    id: 'shiro-s',
    name: 'Shiro-S 150',
    subtitle: 'Coupe Widebody Drift',
    archetype: 'Kéo Góc Rộng',
    numberPlate: '15',
    dimensions: { length: 4.38, width: 1.82, height: 1.21, wheelbase: 2.58 },
    defaultCustomization: {
      bodyColor: '#d92638',
      finish: 'metallic',
      livery: 'kanjo',
      spoiler: 'chassis',
      bodykit: 'widebody',
      rimStyle: 'mesh',
      rimColor: '#e2e8f0',
      rideHeight: 0.07,
      camberDeg: 6,
      underglowColor: '#ff2e93',
      flameColor: 'sakura',
      tuning: {
        driftSensitivity: 0.4,
        counterSteerSnap: -0.1,
        driftTightness: -0.2,
      },
    },
  },
  {
    id: 'raiden-g',
    name: 'Raiden-G 340',
    subtitle: 'Sport Coupe Đường Phố',
    archetype: 'Đầm Tốc Độ Cao',
    numberPlate: '34',
    dimensions: { length: 4.52, width: 1.84, height: 1.28, wheelbase: 2.66 },
    defaultCustomization: {
      bodyColor: '#1d63dc',
      finish: 'metallic',
      livery: 'stripes',
      spoiler: 'gt',
      bodykit: 'widebody',
      rimStyle: 'dish6',
      rimColor: '#cbd5e1',
      rideHeight: 0.05,
      camberDeg: 3,
      underglowColor: '#00f0ff',
      flameColor: 'cyan',
      tuning: {
        driftSensitivity: -0.15,
        counterSteerSnap: 0.4,
        driftTightness: -0.3,
      },
    },
  },
];

export function getCarSpec(id: CarModelId): CarSpec {
  const found = CAR_CATALOG.find((c) => c.id === id);
  return found ?? CAR_CATALOG[0];
}

export function createDefaultCustomization(id: CarModelId): CarCustomization {
  const def = getCarSpec(id).defaultCustomization;
  return {
    ...def,
    tuning: { ...def.tuning },
  };
}

function clampUnit(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return Math.max(-1, Math.min(1, fallback));
  }
  return Math.max(-1, Math.min(1, value));
}

export function clampTuning(
  tuning: Partial<HandlingTuning> | undefined,
  fallback: HandlingTuning,
): HandlingTuning {
  return {
    driftSensitivity: clampUnit(tuning?.driftSensitivity, fallback.driftSensitivity),
    counterSteerSnap: clampUnit(tuning?.counterSteerSnap, fallback.counterSteerSnap),
    driftTightness: clampUnit(tuning?.driftTightness, fallback.driftTightness),
  };
}
