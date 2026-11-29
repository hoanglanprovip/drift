import {
  CAR_CATALOG,
  FLAME_COLORS,
  JDM_PAINT_PRESETS,
  UNDERGLOW_PRESETS,
} from '../cars/carCatalog';
import type { MapDefinition } from '../tracks/maps';
import type {
  BodykitStyle,
  CarCustomization,
  CarModelId,
  FlameColorId,
  LiveryStyle,
  PaintFinish,
  RimStyle,
  SpoilerStyle,
} from '../types/game';

export interface CustomizationChangeMeta {
  rebuildCar: boolean;
  rerenderUi: boolean;
}

export interface GarageViewParams {
  mapDef: MapDefinition;
  selectedCarId: CarModelId;
  customization: CarCustomization;
  activeTab: 'visual' | 'tuning';
  quadGridMode?: boolean;
  onToggleQuadGrid?: () => void;
  onTabChange: (tab: 'visual' | 'tuning') => void;
  onSelectCar: (id: CarModelId) => void;
  onChangeCustomization: (next: CarCustomization, meta: CustomizationChangeMeta) => void;
  onResetCustomization: () => void;
  onBackToMaps: () => void;
  onStartRace: () => void;
}

const FINISH_OPTIONS: Array<{ id: PaintFinish; label: string }> = [
  { id: 'gloss', label: 'Bóng Gương' },
  { id: 'metallic', label: 'Ánh Kim' },
  { id: 'matte', label: 'Sơn Nhám' },
];

const LIVERY_OPTIONS: Array<{ id: LiveryStyle; label: string }> = [
  { id: 'solid', label: 'Trơn' },
  { id: 'stripes', label: 'Sọc Đua' },
  { id: 'panda', label: 'Panda 2 Màu' },
  { id: 'kanjo', label: 'Kanjo Số Đua' },
  { id: 'sunset', label: 'Hoàng Hôn' },
];

const SPOILER_OPTIONS: Array<{ id: SpoilerStyle; label: string }> = [
  { id: 'stock', label: 'Zin' },
  { id: 'ducktail', label: 'Ducktail' },
  { id: 'gt', label: 'Cánh GT' },
  { id: 'chassis', label: 'Cánh Đua Lớn' },
];

const BODYKIT_OPTIONS: Array<{ id: BodykitStyle; label: string }> = [
  { id: 'stock', label: 'Zin' },
  { id: 'street', label: 'Aero Phố' },
  { id: 'widebody', label: 'Widebody' },
];

const RIM_OPTIONS: Array<{ id: RimStyle; label: string }> = [
  { id: 'star5', label: '5 Chấu' },
  { id: 'dish6', label: '6 Chấu Sâu' },
  { id: 'mesh', label: 'Lưới Mesh' },
  { id: 'turbofan', label: 'Turbofan' },
];

const RIM_COLOR_PRESETS = ['#e2e8f0', '#1e222b', '#d4af37', '#b45309', '#475569', '#d9232e'];

export function renderGarageView(container: HTMLElement, params: GarageViewParams): void {
  const { customization: c, activeTab } = params;
  const scrollPrev = container.querySelector<HTMLElement>('.garage-body')?.scrollTop ?? 0;

  const carCards = CAR_CATALOG.map(
    (car, idx) => `
      <div class="car-card ${car.id === params.selectedCarId ? 'active' : ''}" data-car-id="${car.id}">
        <div class="car-card-name">
          <span>0${idx + 1} ${car.name}</span>
          <span class="car-tag">#${car.numberPlate}</span>
        </div>
        <div class="car-card-sub">${car.subtitle}</div>
        <div class="car-card-trait">${car.archetype}</div>
      </div>
    `,
  ).join('');

  const visualHtml = `
    <div>
      <div class="custom-group-title">
        <span>Màu sơn thân xe</span>
        <input type="color" id="input-body-color" value="${c.bodyColor}" title="Chọn màu tùy ý" style="width:26px;height:18px;border:1px solid rgba(0,0,0,0.2);border-radius:3px;background:none;cursor:pointer" />
      </div>
      <div class="swatch-grid">
        ${JDM_PAINT_PRESETS.map(
          (p) =>
            `<button class="swatch ${c.bodyColor.toLowerCase() === p.hex.toLowerCase() ? 'active' : ''}" style="background:${p.hex}" title="${p.name}" data-paint="${p.hex}"></button>`,
        ).join('')}
      </div>
    </div>

    <div>
      <div class="custom-group-title"><span>Chất liệu sơn</span></div>
      <div class="pill-row">
        ${FINISH_OPTIONS.map(
          (o) => `<button class="pill ${c.finish === o.id ? 'active' : ''}" data-finish="${o.id}">${o.label}</button>`,
        ).join('')}
      </div>
    </div>

    <div>
      <div class="custom-group-title"><span>Tem xe (Livery)</span></div>
      <div class="pill-row">
        ${LIVERY_OPTIONS.map(
          (o) => `<button class="pill ${c.livery === o.id ? 'active' : ''}" data-livery="${o.id}">${o.label}</button>`,
        ).join('')}
      </div>
    </div>

    <div>
      <div class="custom-group-title"><span>Cánh gió sau (Spoiler)</span></div>
      <div class="pill-row">
        ${SPOILER_OPTIONS.map(
          (o) => `<button class="pill ${c.spoiler === o.id ? 'active' : ''}" data-spoiler="${o.id}">${o.label}</button>`,
        ).join('')}
      </div>
    </div>

    <div>
      <div class="custom-group-title"><span>Bộ Bodykit</span></div>
      <div class="pill-row">
        ${BODYKIT_OPTIONS.map(
          (o) => `<button class="pill ${c.bodykit === o.id ? 'active' : ''}" data-bodykit="${o.id}">${o.label}</button>`,
        ).join('')}
      </div>
    </div>

    <div>
      <div class="custom-group-title"><span>Kiểu Mâm & Màu Mâm</span></div>
      <div class="pill-row" style="margin-bottom:8px">
        ${RIM_OPTIONS.map(
          (o) => `<button class="pill ${c.rimStyle === o.id ? 'active' : ''}" data-rim="${o.id}">${o.label}</button>`,
        ).join('')}
      </div>
      <div class="swatch-grid">
        ${RIM_COLOR_PRESETS.map(
          (hex) =>
            `<button class="swatch ${c.rimColor.toLowerCase() === hex.toLowerCase() ? 'active' : ''}" style="background:${hex}" data-rim-color="${hex}"></button>`,
        ).join('')}
      </div>
    </div>

    <div class="slider-row">
      <div class="custom-group-title"><span>Hạ gầm (Stance)</span><span class="mono" id="val-ride">${Math.round(c.rideHeight * 1000)} mm</span></div>
      <input type="range" id="slider-ride" min="0" max="0.10" step="0.01" value="${c.rideHeight}" />
    </div>

    <div class="slider-row">
      <div class="custom-group-title"><span>Góc nghiêng bánh (Camber)</span><span class="mono" id="val-camber">-${c.camberDeg}°</span></div>
      <input type="range" id="slider-camber" min="0" max="10" step="1" value="${c.camberDeg}" />
    </div>

    <div>
      <div class="custom-group-title"><span>Đèn gầm (Underglow)</span></div>
      <div class="swatch-grid" style="grid-template-columns:repeat(8,1fr)">
        ${UNDERGLOW_PRESETS.map((u) => {
          const isActive = (u.hex ?? '') === (c.underglowColor ?? '');
          return `<button class="swatch ${u.hex ? '' : 'swatch-off'} ${isActive ? 'active' : ''}" style="${u.hex ? `background:${u.hex}` : ''}" title="${u.name}" data-underglow="${u.hex ?? ''}"></button>`;
        }).join('')}
      </div>
    </div>

    <div>
      <div class="custom-group-title"><span>Màu lửa pô N2O</span></div>
      <div class="pill-row">
        ${(Object.keys(FLAME_COLORS) as FlameColorId[])
          .map(
            (fid) =>
              `<button class="pill ${c.flameColor === fid ? 'active' : ''}" data-flame="${fid}">${FLAME_COLORS[fid].name}</button>`,
          )
          .join('')}
      </div>
    </div>
  `;

  const fmtPct = (v: number) => `${v >= 0 ? '+' : ''}${Math.round(v * 100)}%`;

  const tuningHtml = `
    <div class="tuning-note">
      <strong>Cân bằng Time Attack:</strong> Tất cả xe giữ chung trần tốc độ (<strong>216 / 279 / 310 km/h CWW</strong>) để kỷ lục công bằng tuyệt đối. Ba thông số bên dưới tinh chỉnh cảm giác vào cua và kéo mũi theo tay lái của bạn.
    </div>

    <div class="slider-row">
      <div class="custom-group-title">
        <span>Độ nhạy vào Drift</span>
        <span class="mono" id="val-tune-sens" style="color:var(--red)">${fmtPct(c.tuning.driftSensitivity)}</span>
      </div>
      <input type="range" id="tune-sens" min="-1" max="1" step="0.05" value="${c.tuning.driftSensitivity}" />
      <div class="slider-scale-labels"><span>Êm tuyến tính</span><span>Vẩy đuôi gắt</span></div>
    </div>

    <div class="slider-row">
      <div class="custom-group-title">
        <span>Lực kéo mũi thoát cua</span>
        <span class="mono" id="val-tune-snap" style="color:var(--red)">${fmtPct(c.tuning.counterSteerSnap)}</span>
      </div>
      <input type="range" id="tune-snap" min="-1" max="1" step="0.05" value="${c.tuning.counterSteerSnap}" />
      <div class="slider-scale-labels"><span>Trả mượt dài</span><span>Giật thẳng nhanh</span></div>
    </div>

    <div class="slider-row">
      <div class="custom-group-title">
        <span>Độ gắt góc cua Drift</span>
        <span class="mono" id="val-tune-tight" style="color:var(--red)">${fmtPct(c.tuning.driftTightness)}</span>
      </div>
      <input type="range" id="tune-tight" min="-1" max="1" step="0.05" value="${c.tuning.driftTightness}" />
      <div class="slider-scale-labels"><span>Cua rộng giữ tốc</span><span>Cắt sát đỉnh cua</span></div>
    </div>
  `;

  const isQuad = params.quadGridMode ?? false;

  container.innerHTML = `
    <div class="garage-shell">
      <div class="garage-topbar">
        <button class="btn btn-sm" id="btn-back-maps">← Đổi đường đua</button>
        <div class="garage-route-pill">
          <span style="color:var(--red);font-weight:800">${params.mapDef.jpLabel}</span>
          <strong>${params.mapDef.name}</strong>
          <span>${params.mapDef.cornerCount} cua · ${params.mapDef.laps} vòng</span>
        </div>
        <button class="btn btn-sm ${isQuad ? 'btn-primary' : ''}" id="btn-toggle-quad-grid">
          ${isQuad ? 'LƯỚI 4 GÓC CAD: BẬT' : 'XEM LƯỚI 4 GÓC CAD'}
        </button>
      </div>

      <div class="garage-car-list">
        <div class="garage-section-kicker">Showroom Siêu Xe & JDM</div>
        ${carCards}
      </div>

      ${
        isQuad
          ? `
        <div class="cad-quad-overlay">
          <div class="cad-cell"><span class="cad-tag">FRONT · MẶT TRƯỚC</span></div>
          <div class="cad-cell"><span class="cad-tag">SIDE · MẶT BÊN</span></div>
          <div class="cad-cell"><span class="cad-tag">REAR · MẶT SAU</span></div>
          <div class="cad-cell"><span class="cad-tag">PERSPECTIVE · XOAY 3D</span></div>
        </div>
      `
          : ''
      }

      <div class="garage-orbit-hint">
        ${isQuad ? 'Lưới CAD 4 Góc Cạnh (Front / Side / Rear / 3D) · Kéo góc dưới phải để xoay 3D' : 'Giữ chuột kéo giữa màn hình để xoay 360° ngắm xe'}
      </div>

      <div class="garage-panel">
        <div class="garage-tabs">
          <button class="garage-tab ${activeTab === 'visual' ? 'active' : ''}" data-tab="visual">Ngoại thất</button>
          <button class="garage-tab ${activeTab === 'tuning' ? 'active' : ''}" data-tab="tuning">Setup Lái</button>
        </div>
        <div class="garage-body">${activeTab === 'visual' ? visualHtml : tuningHtml}</div>
        <div class="garage-actions">
          <button class="btn btn-sm" id="btn-reset-car" title="Khôi phục mặc định của xe này">Mặc định</button>
          <button class="btn btn-primary" id="btn-start-race" style="flex:1">XUẤT PHÁT</button>
        </div>
      </div>
    </div>
  `;

  const bodyEl = container.querySelector<HTMLElement>('.garage-body');
  if (bodyEl) bodyEl.scrollTop = scrollPrev;

  // Mutable live copy keeps multi-slider drags in sync without tearing down active DOM <input> nodes
  let current: CarCustomization = { ...c, tuning: { ...c.tuning } };
  const update = (
    patch: Partial<CarCustomization>,
    meta: CustomizationChangeMeta = { rebuildCar: true, rerenderUi: true },
  ) => {
    current = {
      ...current,
      ...patch,
      tuning: { ...current.tuning, ...(patch.tuning ?? {}) },
    };
    params.onChangeCustomization(
      { ...current, tuning: { ...current.tuning } },
      meta,
    );
  };

  container.querySelector('#btn-back-maps')?.addEventListener('click', params.onBackToMaps);
  container.querySelector('#btn-toggle-quad-grid')?.addEventListener('click', () => params.onToggleQuadGrid?.());
  container.querySelector('#btn-reset-car')?.addEventListener('click', params.onResetCustomization);
  container.querySelector('#btn-start-race')?.addEventListener('click', params.onStartRace);

  container.querySelectorAll<HTMLElement>('.car-card').forEach((el) => {
    el.addEventListener('click', () => params.onSelectCar(el.dataset.carId as CarModelId));
  });

  container.querySelectorAll<HTMLElement>('.garage-tab').forEach((el) => {
    el.addEventListener('click', () =>
      params.onTabChange(el.dataset.tab as 'visual' | 'tuning'),
    );
  });

  container.querySelectorAll<HTMLElement>('[data-paint]').forEach((el) => {
    el.addEventListener('click', () => update({ bodyColor: el.dataset.paint! }));
  });
  container.querySelector<HTMLInputElement>('#input-body-color')?.addEventListener('input', (e) => {
    update(
      { bodyColor: (e.target as HTMLInputElement).value },
      { rebuildCar: true, rerenderUi: false },
    );
  });
  container.querySelectorAll<HTMLElement>('[data-finish]').forEach((el) => {
    el.addEventListener('click', () => update({ finish: el.dataset.finish as PaintFinish }));
  });
  container.querySelectorAll<HTMLElement>('[data-livery]').forEach((el) => {
    el.addEventListener('click', () => update({ livery: el.dataset.livery as LiveryStyle }));
  });
  container.querySelectorAll<HTMLElement>('[data-spoiler]').forEach((el) => {
    el.addEventListener('click', () => update({ spoiler: el.dataset.spoiler as SpoilerStyle }));
  });
  container.querySelectorAll<HTMLElement>('[data-bodykit]').forEach((el) => {
    el.addEventListener('click', () => update({ bodykit: el.dataset.bodykit as BodykitStyle }));
  });
  container.querySelectorAll<HTMLElement>('[data-rim]').forEach((el) => {
    el.addEventListener('click', () => update({ rimStyle: el.dataset.rim as RimStyle }));
  });
  container.querySelectorAll<HTMLElement>('[data-rim-color]').forEach((el) => {
    el.addEventListener('click', () => update({ rimColor: el.dataset.rimColor! }));
  });
  container.querySelectorAll<HTMLElement>('[data-underglow]').forEach((el) => {
    el.addEventListener('click', () =>
      update({ underglowColor: el.dataset.underglow ? el.dataset.underglow : null }),
    );
  });
  container.querySelectorAll<HTMLElement>('[data-flame]').forEach((el) => {
    el.addEventListener('click', () => update({ flameColor: el.dataset.flame as FlameColorId }));
  });

  container.querySelector<HTMLInputElement>('#slider-ride')?.addEventListener('input', (e) => {
    const val = parseFloat((e.target as HTMLInputElement).value);
    const lbl = container.querySelector('#val-ride');
    if (lbl) lbl.textContent = `${Math.round(val * 1000)} mm`;
    update({ rideHeight: val }, { rebuildCar: true, rerenderUi: false });
  });
  container.querySelector<HTMLInputElement>('#slider-camber')?.addEventListener('input', (e) => {
    const val = parseInt((e.target as HTMLInputElement).value, 10);
    const lbl = container.querySelector('#val-camber');
    if (lbl) lbl.textContent = `-${val}°`;
    update({ camberDeg: val }, { rebuildCar: true, rerenderUi: false });
  });

  container.querySelector<HTMLInputElement>('#tune-sens')?.addEventListener('input', (e) => {
    const val = parseFloat((e.target as HTMLInputElement).value);
    const lbl = container.querySelector('#val-tune-sens');
    if (lbl) lbl.textContent = fmtPct(val);
    update(
      { tuning: { ...current.tuning, driftSensitivity: val } },
      { rebuildCar: false, rerenderUi: false },
    );
  });
  container.querySelector<HTMLInputElement>('#tune-snap')?.addEventListener('input', (e) => {
    const val = parseFloat((e.target as HTMLInputElement).value);
    const lbl = container.querySelector('#val-tune-snap');
    if (lbl) lbl.textContent = fmtPct(val);
    update(
      { tuning: { ...current.tuning, counterSteerSnap: val } },
      { rebuildCar: false, rerenderUi: false },
    );
  });
  container.querySelector<HTMLInputElement>('#tune-tight')?.addEventListener('input', (e) => {
    const val = parseFloat((e.target as HTMLInputElement).value);
    const lbl = container.querySelector('#val-tune-tight');
    if (lbl) lbl.textContent = fmtPct(val);
    update(
      { tuning: { ...current.tuning, driftTightness: val } },
      { rebuildCar: false, rerenderUi: false },
    );
  });
}
