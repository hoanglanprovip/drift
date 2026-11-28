import { MAP_DEFINITIONS, getMapDefinition } from '../tracks/maps';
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
  const activeDef = getMapDefinition(params.selectedMapId);
  const activeTrack = params.tracks[activeDef.id];
  const activeRec = params.records[activeDef.id];

  const tilesHtml = MAP_DEFINITIONS.map((mapDef) => {
    const selected = mapDef.id === params.selectedMapId;
    const rec = params.records[mapDef.id];
    const svg = buildTrackSvgPath(params.tracks[mapDef.id], 136, 56, 7);

    return `
      <div class="map-tile ${selected ? 'selected' : ''}" data-map-id="${mapDef.id}">
        <div class="map-tile-head">
          <span class="map-tile-jp">${mapDef.jpLabel}</span>
          <div class="map-tile-title">${mapDef.name}</div>
        </div>
        <div class="map-tile-svg">
          <svg width="136" height="56" viewBox="0 0 136 56">
            <path d="${svg.pathD}" fill="none" stroke="rgba(17,19,24,0.14)" stroke-width="5" stroke-linejoin="round" />
            <path d="${svg.pathD}" fill="none" stroke="${selected ? '#d9232e' : '#1e293b'}" stroke-width="2.4" stroke-linejoin="round" />
          </svg>
        </div>
        <div class="map-tile-foot mono">
          <span>${mapDef.cornerCount} cua • ${mapDef.laps}V</span>
          ${rec ? `<span class="medal-badge medal-${rec.medal}" style="height:20px;min-width:20px;font-size:11px">${rec.medal}</span>` : `<span>${(params.tracks[mapDef.id].totalLength / 1000).toFixed(1)}km</span>`}
        </div>
      </div>
    `;
  }).join('');

  container.innerHTML = `
    <div class="map-stage">
      <div class="map-topbar">
        <div class="brand-lockup">
          <div class="brand-mark"></div>
          <div>
            <div class="brand-title">JDM DRIFT RUSH</div>
            <div class="brand-sub">GTA 5 × Cyberpunk 2077 × JDM · 6 Đường Đua Thực Cảnh · Vật Lý Drift ZingSpeed</div>
          </div>
        </div>

        <div class="hero-map-dossier">
          <div class="dossier-head">
            <div>
              <div class="dossier-jp">${activeDef.jpLabel} · CHỌN ĐƯỜNG ĐUA</div>
              <div class="dossier-name">${activeDef.name}</div>
            </div>
            ${activeRec ? `<span class="medal-badge medal-${activeRec.medal}">${activeRec.medal}</span>` : ''}
          </div>
          <div class="dossier-sub">${activeDef.subtitle}</div>

          <div class="dossier-specs mono">
            <div class="spec-cell">
              <span class="spec-label">Chiều dài</span>
              <span class="spec-val">${(activeTrack.totalLength / 1000).toFixed(2)} km</span>
            </div>
            <div class="spec-cell">
              <span class="spec-label">Số góc cua</span>
              <span class="spec-val">${activeDef.cornerCount} cua</span>
            </div>
            <div class="spec-cell">
              <span class="spec-label">Kỷ lục PB</span>
              <span class="spec-val" style="color:${activeRec ? 'var(--red)' : 'var(--ink-soft)'}">
                ${activeRec ? formatTimeMs(activeRec.bestTotalTimeMs) : 'Chưa có'}
              </span>
            </div>
          </div>

          <div class="dossier-medals mono">
            <div class="dossier-medal-cell"><strong>S</strong><span>${formatTimeMs(activeDef.medalTimesMs.S)}</span></div>
            <div class="dossier-medal-cell"><strong>A</strong><span>${formatTimeMs(activeDef.medalTimesMs.A)}</span></div>
            <div class="dossier-medal-cell"><strong>B</strong><span>${formatTimeMs(activeDef.medalTimesMs.B)}</span></div>
          </div>

          <button class="btn btn-primary" id="btn-go-garage" style="width:100%">
            VÀO GARAGE CHỌN & ĐỘ XE
          </button>
        </div>
      </div>

      <div class="map-bottom-dock">
        <div class="map-strip">${tilesHtml}</div>
        <div class="map-bottom-bar">
          <div class="controls-legend-light">
            <span><span class="kbd">WASD</span>/<span class="kbd">↑←↓→</span> Lái</span>
            <span><span class="kbd">Shift</span> Drift tích N2O</span>
            <span><span class="kbd">W</span>/<span class="kbd">E</span> Tiểu Phun</span>
            <span><span class="kbd">Space</span> N2O (CW / CWW)</span>
            <span><span class="kbd">R</span> Chạy lại</span>
          </div>
          <button class="btn btn-ink" id="btn-go-garage-bottom">TIẾP TỤC GARAGE →</button>
        </div>
      </div>
    </div>
  `;

  container.querySelectorAll<HTMLElement>('.map-tile').forEach((tile) => {
    const id = tile.dataset.mapId as MapId;
    tile.addEventListener('click', () => params.onSelectMap(id));
    tile.addEventListener('dblclick', () => params.onContinueToGarage(id));
  });

  container.querySelector('#btn-go-garage')?.addEventListener('click', () => {
    params.onContinueToGarage(params.selectedMapId);
  });
  container.querySelector('#btn-go-garage-bottom')?.addEventListener('click', () => {
    params.onContinueToGarage(params.selectedMapId);
  });
}
