import { MAP_DEFINITIONS } from '../tracks/maps';
import { buildTrackSvgPath, type SplineTrackData } from '../tracks/splineTrack';
import type { MapId, TrackRecord } from '../types/game';
import { formatTimeMs } from './format';

export interface MapSelectParams {
  selectedMapId: MapId;
  tracks: Record<MapId, SplineTrackData>;
  records: Partial<Record<MapId, TrackRecord>>;
  onSelectMap: (id: MapId) => void;
  onContinueToGarage: (id: MapId) => void;
}

export function renderMapSelectView(container: HTMLElement, params: MapSelectParams): void {
  const cardsHtml = MAP_DEFINITIONS.map((mapDef) => {
    const selected = mapDef.id === params.selectedMapId;
    const rec = params.records[mapDef.id];
    const svg = buildTrackSvgPath(params.tracks[mapDef.id], 180, 112, 12);
    const stars = '★'.repeat(mapDef.difficulty) + '☆'.repeat(4 - mapDef.difficulty);
    const strokeColor =
      mapDef.theme === 'touge'
        ? '#f59e0b'
        : mapDef.theme === 'wangan'
          ? '#00e5ff'
          : mapDef.theme === 'ebisu'
            ? '#fb7185'
            : '#2dd4bf';

    return `
      <div class="map-card ${selected ? 'selected' : ''}" data-map-id="${mapDef.id}">
        <div class="map-card-top">
          <div>
            <div class="map-name">${mapDef.name}</div>
            <div class="map-subtitle">${mapDef.subtitle}</div>
          </div>
          ${rec ? `<span class="medal-badge medal-${rec.medal}">${rec.medal}</span>` : ''}
        </div>

        <div class="map-svg-wrap">
          <svg width="180" height="112" viewBox="0 0 180 112">
            <path d="${svg.pathD}" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="8" stroke-linejoin="round" />
            <path d="${svg.pathD}" fill="none" stroke="${strokeColor}" stroke-width="3.2" stroke-linejoin="round" />
          </svg>
        </div>

        <div class="map-meta">
          <span>${mapDef.laps} Vòng • ${(params.tracks[mapDef.id].totalLength / 1000).toFixed(2)} km/vòng</span>
          <span style="color:#fbbf24">${stars}</span>
        </div>

        <div class="medal-row mono">
          <div class="medal-chip"><strong style="color:#fde047">S</strong> ${formatTimeMs(mapDef.medalTimesMs.S)}</div>
          <div class="medal-chip"><strong style="color:#38bdf8">A</strong> ${formatTimeMs(mapDef.medalTimesMs.A)}</div>
          <div class="medal-chip"><strong style="color:#4ade80">B</strong> ${formatTimeMs(mapDef.medalTimesMs.B)}</div>
        </div>

        <div class="record-box">
          <span style="color:var(--text-dim)">Kỷ lục cá nhân</span>
          <span class="mono" style="font-weight:800;color:${rec ? 'var(--cyan)' : 'var(--text-dim)'}">
            ${rec ? formatTimeMs(rec.bestTotalTimeMs) : 'Chưa có'}
          </span>
        </div>
      </div>
    `;
  }).join('');

  container.innerHTML = `
    <div class="map-screen">
      <div class="brand-header">
        <div>
          <div class="brand-title">JDM DRIFT RUSH</div>
          <div class="brand-sub">Chọn đường đua Nhật Bản → Độ xe JDM trong Garage 3D → Phá kỷ lục Time Attack chuẩn nhịp ZingSpeed</div>
        </div>
        <button class="btn btn-primary" id="btn-go-garage">CHỌN XE & ĐỘ XE →</button>
      </div>

      <div class="map-grid">${cardsHtml}</div>

      <div class="map-footer">
        <div class="controls-summary">
          <span><span class="kbd">W A S D</span> / <span class="kbd">↑ ← ↓ →</span> Lái</span>
          <span><span class="kbd">Shift</span> Drift & Tích N2O</span>
          <span><span class="kbd">W</span> / <span class="kbd">E</span> Tiểu Phun</span>
          <span><span class="kbd">Space</span> Đại Phun N2O (CW / CWW)</span>
          <span><span class="kbd">R</span> Đua lại</span>
        </div>
        <button class="btn btn-accent" id="btn-go-garage-bottom">VÀO GARAGE ĐỘ XE →</button>
      </div>
    </div>
  `;

  container.querySelectorAll<HTMLElement>('.map-card').forEach((card) => {
    const id = card.dataset.mapId as MapId;
    card.addEventListener('click', () => params.onSelectMap(id));
    card.addEventListener('dblclick', () => params.onContinueToGarage(id));
  });

  container.querySelector('#btn-go-garage')?.addEventListener('click', () => {
    params.onContinueToGarage(params.selectedMapId);
  });
  container.querySelector('#btn-go-garage-bottom')?.addEventListener('click', () => {
    params.onContinueToGarage(params.selectedMapId);
  });
}
