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
          const color = diff <= 0 ? 'var(--emerald)' : 'var(--red)';
          return `<div class="mono" style="font-size:13.5px;font-weight:800;color:${color}">So với PB cũ: ${formatDeltaMs(diff)}</div>`;
        })()
      : '<div style="font-size:12.5px;color:var(--ink-soft)">Đã lưu kỷ lục cá nhân & Ghost Car cho đường đua này.</div>';

  const lapsHtml = params.lapTimesMs
    .map(
      (ms, idx) => `
        <div class="lap-row mono">
          <span style="color:var(--ink-soft)">Vòng ${idx + 1}</span>
          <strong style="color:${ms === params.bestLapMs ? 'var(--red)' : 'var(--ink)'}">
            ${formatTimeMs(ms)} ${ms === params.bestLapMs ? '· BEST' : ''}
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
            <div style="font-size:11px;font-weight:800;color:var(--red);letter-spacing:0.12em;text-transform:uppercase">${params.mapDef.jpLabel} · ${params.mapDef.name} · ${params.carName}</div>
            <h2 class="display" style="font-size:24px;font-weight:700;margin-top:3px">HOÀN THÀNH TIME ATTACK</h2>
          </div>
          <span class="medal-badge medal-${params.medal}" style="width:44px;height:44px;font-size:22px">${params.medal}</span>
        </div>

        ${params.isNewTotalRecord ? `<div><span class="new-record-badge">KỶ LỤC MỚI · ĐÃ CẬP NHẬT GHOST PB</span></div>` : ''}

        <div>
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:var(--ink-soft)">Tổng thời gian</div>
          <div class="results-big-time">${formatTimeMs(params.totalTimeMs)}</div>
          ${deltaHtml}
        </div>

        <div class="lap-list">
          ${lapsHtml}
        </div>

        <div class="modal-actions">
          <button class="btn btn-primary" id="btn-res-retry">Đua lại (Đuổi Ghost PB)</button>
          <button class="btn btn-ink" id="btn-res-garage">Về Garage độ xe</button>
          <button class="btn" id="btn-res-maps">Đổi đường đua khác</button>
        </div>
      </div>
    </div>
  `;

  container.querySelector('#btn-res-retry')?.addEventListener('click', params.onRetry);
  container.querySelector('#btn-res-garage')?.addEventListener('click', params.onGarage);
  container.querySelector('#btn-res-maps')?.addEventListener('click', params.onMapSelect);
}
