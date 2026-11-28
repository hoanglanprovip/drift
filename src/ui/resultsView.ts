import type { MapDefinition } from '../tracks/maps';
import type { MedalRank } from '../types/game';
import { formatDeltaMs, formatTimeMs } from './format';

export interface ResultsViewParams {
  mapDef: MapDefinition;
  carName: string;
  totalTimeMs: number;
  bestLapMs: number;
  lapTimesMs: number[];
  medal: MedalRank;
  isNewTotalRecord: boolean;
  previousBestTotalMs: number | null;
  onRetry: () => void;
  onGarage: () => void;
  onMapSelect: () => void;
}

export function renderResultsView(container: HTMLElement, params: ResultsViewParams): void {
  const deltaHtml =
    params.previousBestTotalMs !== null
      ? (() => {
          const diff = params.totalTimeMs - params.previousBestTotalMs;
          const color = diff <= 0 ? '#4ade80' : '#f87171';
          return `<div class="mono" style="font-size:14px;font-weight:800;color:${color}">So với PB cũ: ${formatDeltaMs(diff)}</div>`;
        })()
      : '<div style="font-size:13px;color:var(--text-dim)">Kỷ lục đầu tiên đã được lưu kèm Ghost Car!</div>';

  const lapsHtml = params.lapTimesMs
    .map(
      (ms, idx) => `
        <div class="lap-row mono">
          <span style="color:var(--text-dim)">Vòng ${idx + 1}</span>
          <strong style="color:${ms === params.bestLapMs ? 'var(--cyan)' : '#f8fafc'}">
            ${formatTimeMs(ms)} ${ms === params.bestLapMs ? '★ Best' : ''}
          </strong>
        </div>
      `,
    )
    .join('');

  container.innerHTML = `
    <div class="modal-backdrop">
      <div class="modal-card">
        <div class="results-header">
          <div>
            <div style="font-size:12px;color:var(--text-dim);letter-spacing:0.06em;text-transform:uppercase">${params.mapDef.name} • ${params.carName}</div>
            <h2 style="font-size:24px;font-weight:900;margin-top:2px">HOÀN THÀNH ĐƯỜNG ĐUA</h2>
          </div>
          <span class="medal-badge medal-${params.medal}" style="width:46px;height:46px;font-size:24px">${params.medal}</span>
        </div>

        ${params.isNewTotalRecord ? `<div><span class="new-record-badge">★ KỶ LỤC MỚI! ĐÃ LƯU GHOST PB</span></div>` : ''}

        <div>
          <div style="font-size:12px;color:var(--text-dim)">Tổng thời gian</div>
          <div class="results-big-time mono">${formatTimeMs(params.totalTimeMs)}</div>
          ${deltaHtml}
        </div>

        <div class="lap-list">
          ${lapsHtml}
        </div>

        <div class="modal-actions">
          <button class="btn btn-accent" id="btn-res-retry">Đua lại (Đuổi Ghost PB)</button>
          <button class="btn btn-primary" id="btn-res-garage">Về Garage chỉnh xe</button>
          <button class="btn" id="btn-res-maps">Đổi Map khác</button>
        </div>
      </div>
    </div>
  `;

  container.querySelector('#btn-res-retry')?.addEventListener('click', params.onRetry);
  container.querySelector('#btn-res-garage')?.addEventListener('click', params.onGarage);
  container.querySelector('#btn-res-maps')?.addEventListener('click', params.onMapSelect);
}
