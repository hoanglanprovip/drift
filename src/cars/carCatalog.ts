import type {
  CarCustomization,
  CarModelId,
  CarSpec,
  FlameColorId,
  HandlingTuning,
} from '../types/game';

export const JDM_PAINT_PRESETS: ReadonlyArray<{ name: string; hex: string }> = [
  { name: 'Bạc Titan SV', hex: '#d7dce3' },
  { name: 'Trắng Ngọc Trai', hex: '#f4f6f8' },
  { name: 'Xanh Cobalt GT', hex: '#1448b8' },
  { name: 'Đen Carbon Đêm', hex: '#191d24' },
  { name: 'Đỏ Đua Crimson', hex: '#d9232e' },
  { name: 'Vàng Cyber', hex: '#f5c518' },
  { name: 'Xám Nardo', hex: '#525b68' },
  { name: 'Cam Hoàng Hôn', hex: '#f97316' },
  { name: 'Tím Midnight', hex: '#6d28d9' },
  { name: 'Xanh Ngọc Biển', hex: '#0d9488' },
  { name: 'Hồng Neon Tokyo', hex: '#ec4899' },
  { name: 'Xanh Lục Đường Đua', hex: '#15803d' },
];

export const UNDERGLOW_PRESETS: ReadonlyArray<{ name: string; hex: string | null }> = [
  { name: 'Tắt', hex: null },
  { name: 'Xanh Băng', hex: '#00e5ff' },
  { name: 'Hồng Cyber', hex: '#ff2e93' },
  { name: 'Vàng Hổ Phách', hex: '#fbbf24' },
  { name: 'Đỏ Laser', hex: '#ef4444' },
  { name: 'Tím Plasma', hex: '#a855f7' },
  { name: 'Lục Neon', hex: '#22c55e' },
  { name: 'Trắng Lạnh', hex: '#e2e8f0' },
];

export const FLAME_COLORS: Record<FlameColorId, { name: string; outer: string; inner: string }> = {
  cyan: { name: 'Xanh Băng', outer: '#00d4ff', inner: '#e0fbff' },
  violet: { name: 'Tím Plasma', outer: '#a855f7', inner: '#f3e8ff' },
  sakura: { name: 'Hồng Cyber', outer: '#ff3b9a', inner: '#ffe4f1' },
  gold: { name: 'Vàng Rực', outer: '#ff9e00', inner: '#fff7cc' },
  emerald: { name: 'Lục Quá Tải', outer: '#10b981', inner: '#d1fae5' },
};

export const CAR_CATALOG: ReadonlyArray<CarSpec> = [
  {
    id: 'valkyrie-x',
    name: 'Valkyrie-SV V12',
    subtitle: 'Siêu xe V12 3D CAD • Capo Carbon, chỉ đỏ & đèn Y-LED',
    archetype: 'Cắt Góc Siêu Nhạy',
    numberPlate: '01',
    dimensions: { length: 4.64, width: 2.04, height: 1.13, wheelbase: 2.72 },
    defaultCustomization: {
      bodyColor: '#d7dce3',
      finish: 'metallic',
      livery: 'solid',
      spoiler: 'chassis',
      bodykit: 'widebody',
      rimStyle: 'mesh',
      rimColor: '#161920',
      rideHeight: 0.03,
      camberDeg: 2,
      underglowColor: '#00e5ff',
      flameColor: 'cyan',
      tuning: {
        driftSensitivity: 0.35,
        counterSteerSnap: 0.3,
        driftTightness: 0.3,
      },
    },
  },
  {
    id: 'raiden-r',
    name: 'Hyperion-W16',
    subtitle: 'Hypercar W16 High-Poly • 560k lưới mịn & đổi sơn trực tiếp',
    archetype: 'Đầm Tốc Độ Cao',
    numberPlate: '35',
    dimensions: { length: 4.62, width: 1.94, height: 1.28, wheelbase: 2.74 },
    defaultCustomization: {
      bodyColor: '#f4f6f8',
      finish: 'gloss',
      livery: 'solid',
      spoiler: 'gt',
      bodykit: 'street',
      rimStyle: 'mesh',
      rimColor: '#1b1f26',
      rideHeight: 0.03,
      camberDeg: 2,
      underglowColor: null,
      flameColor: 'gold',
      tuning: {
        driftSensitivity: 0.15,
        counterSteerSnap: 0.4,
        driftTightness: 0.1,
      },
    },
  },
  {
    id: 'aegis-gt',
    name: 'Aegis-M8 GT',
    subtitle: 'Grand Tourer Coupe • Lưới gió lớn & LED kép',
    archetype: 'Kéo Góc Rộng Mượt',
    numberPlate: '87',
    dimensions: { length: 4.68, width: 1.96, height: 1.25, wheelbase: 2.78 },
    defaultCustomization: {
      bodyColor: '#1448b8',
      finish: 'metallic',
      livery: 'solid',
      spoiler: 'ducktail',
      bodykit: 'street',
      rimStyle: 'star5',
      rimColor: '#181b22',
      rideHeight: 0.03,
      camberDeg: 2,
      underglowColor: null,
      flameColor: 'cyan',
      tuning: {
        driftSensitivity: 0.25,
        counterSteerSnap: 0.1,
        driftTightness: -0.2,
      },
    },
  },
  {
    id: 'kusanagi-77',
    name: 'Kusanagi-77 Cyber',
    subtitle: 'Cyberpunk Street Wedge • Đèn xếch & Laser đỏ',
    archetype: 'Linh Hoạt Đường Phố',
    numberPlate: '77',
    dimensions: { length: 4.58, width: 2.0, height: 1.15, wheelbase: 2.68 },
    defaultCustomization: {
      bodyColor: '#191d24',
      finish: 'matte',
      livery: 'solid',
      spoiler: 'ducktail',
      bodykit: 'widebody',
      rimStyle: 'turbofan',
      rimColor: '#2c3442',
      rideHeight: 0.04,
      camberDeg: 3,
      underglowColor: '#00e5ff',
      flameColor: 'sakura',
      tuning: {
        driftSensitivity: 0.4,
        counterSteerSnap: 0.2,
        driftTightness: 0.25,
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
