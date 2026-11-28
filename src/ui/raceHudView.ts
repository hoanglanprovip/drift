import type { MapDefinition } from '../tracks/maps';
import { buildTrackSvgPath, type SplineTrackData } from '../tracks/splineTrack';
import type { RaceTelemetry, TrackRecord } from '../types/game';
import { formatDeltaMs, formatTimeMs } from './format';

export interface RaceHudCallbacks {
  onResume: () => void;
  onRestart: () => void;
  onGarage: () => void;
  onMapSelect: () => void;
  onToggleGhost: () => void;
  onToggleMute: () => void;
  onToggleCamera: () => void;
  onPauseClick: () => void;
}

export class RaceHudController {
  private container: HTMLElement | null = null;
  private toSvgPoint: ((x: number, z: number) => { sx: number; sy: number }) | null = null;
  private callbacks: RaceHudCallbacks | null = null;

  // Cached DOM refs for zero-GC per-frame updates
  private lapEl: HTMLElement | null = null;
  private clockEl: HTMLElement | null = null;
  private deltaEl: HTMLElement | null = null;
  private countdownEl: HTMLElement | null = null;
  private mtPromptEl: HTMLElement | null = null;
  private bannerEl: HTMLElement | null = null;
  private speedEl: HTMLElement | null = null;
  private driftEl: HTMLElement | null = null;
  private slot1El: HTMLElement | null = null;
  private slot2El: HTMLElement | null = null;
  private barFillEl: HTMLElement | null = null;
  private playerDotEl: SVGCircleElement | null = null;
  private ghostDotEl: SVGCircleElement | null = null;
  private ghostBtnEl: HTMLElement | null = null;
  private muteBtnEl: HTMLElement | null = null;
  private camBtnEl: HTMLElement | null = null;
  private pauseModalEl: HTMLElement | null = null;

  setCallbacks(cbs: RaceHudCallbacks): void {
    this.callbacks = cbs;
  }

  mount(
    container: HTMLElement,
    mapDef: MapDefinition,
    track: SplineTrackData,
    bestRecord: TrackRecord | null,
    hasGhost: boolean,
  ): void {
    this.container = container;
    const svg = buildTrackSvgPath(track, 148, 108, 10);
    this.toSvgPoint = svg.toSvgPoint;

    container.innerHTML = `
      <div class="race-hud">
        <div class="hud-top-left">
          <div class="hud-timer-card">
            <span class="hud-lap" id="hud-lap">LAP 1/${mapDef.laps}</span>
            <span class="hud-clock mono" id="hud-clock">00:00.00</span>
            <span class="hud-delta mono hidden" id="hud-delta"></span>
          </div>
          <div class="hud-best-line mono">
            ${mapDef.name} • Kỷ lục PB: <strong>${bestRecord ? formatTimeMs(bestRecord.bestTotalTimeMs) : 'Chưa có'}</strong>
          </div>
        </div>

        <div class="hud-top-right">
          <div class="minimap-box">
            <svg width="148" height="108" viewBox="0 0 148 108">
              <path d="${svg.pathD}" fill="none" stroke="rgba(148,163,184,0.35)" stroke-width="5" stroke-linejoin="round" />
              <path d="${svg.pathD}" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linejoin="round" />
              <circle id="minimap-ghost" r="4.2" fill="#00f0ff" opacity="0.7" style="display:none" />
              <circle id="minimap-player" r="5" fill="#ff2e63" stroke="#fff" stroke-width="1.5" />
            </svg>
          </div>
          <div class="hud-quick-toggles">
            ${hasGhost ? `<button class="hud-pill-btn active" id="btn-hud-ghost">Ghost [G]</button>` : ''}
            <button class="hud-pill-btn" id="btn-hud-cam">Cam [C]</button>
            <button class="hud-pill-btn active" id="btn-hud-mute">Âm thanh [M]</button>
            <button class="hud-pill-btn" id="btn-hud-pause">Tạm dừng [Esc]</button>
          </div>
        </div>

        <div class="hud-center">
          <div class="countdown-num mono hidden" id="hud-countdown">3</div>
          <div class="mt-prompt hidden" id="hud-mt-prompt">⚡ TIỂU PHUN [Nhấp W / E]</div>
          <div class="boost-banner banner-cyan hidden" id="hud-banner"></div>
        </div>

        <div class="hud-bottom-left">
          <div><span class="kbd">Shift</span>+Rẽ: Drift tích N2O • Thả + ngược lái: Kéo mũi</div>
          <div><span class="kbd">W</span>/<span class="kbd">E</span> Tiểu Phun • <span class="kbd">Space</span> N2O • Combo: <strong style="color:#f9a8d4">C+W+W = CWW MAX</strong></div>
          <div><span class="kbd">R</span> Chạy lại nhanh • <span class="kbd">C</span> Góc camera</div>
        </div>

        <div class="hud-bottom-right">
          <div class="speed-panel">
            <div class="speed-top">
              <div>
                <span class="speed-num mono" id="hud-speed">0</span>
                <span class="speed-unit">KM/H</span>
              </div>
              <span class="drift-angle-pill mono hidden" id="hud-drift">DRIFT 0°</span>
            </div>
            <div class="n2o-row">
              <div class="n2o-slot" id="hud-n2o-1">N2O 1</div>
              <div class="n2o-slot" id="hud-n2o-2">N2O 2</div>
            </div>
            <div class="n2o-bar-bg">
              <div class="n2o-bar-fill" id="hud-n2o-bar"></div>
            </div>
          </div>
        </div>

        <div class="modal-backdrop hidden" id="hud-pause-modal">
          <div class="modal-card">
            <h2 style="font-size:24px;font-weight:900;letter-spacing:0.05em">TẠM DỪNG</h2>
            <p style="color:var(--text-dim);font-size:13px">${mapDef.name} — Time Attack</p>
            <div class="modal-actions">
              <button class="btn btn-primary" id="btn-pause-resume">Tiếp tục đua (Esc)</button>
              <button class="btn" id="btn-pause-restart">Đua lại từ đầu (R)</button>
              <button class="btn" id="btn-pause-garage">Về Garage độ xe</button>
              <button class="btn" id="btn-pause-maps">Chọn Map khác</button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.lapEl = container.querySelector('#hud-lap');
    this.clockEl = container.querySelector('#hud-clock');
    this.deltaEl = container.querySelector('#hud-delta');
    this.countdownEl = container.querySelector('#hud-countdown');
    this.mtPromptEl = container.querySelector('#hud-mt-prompt');
    this.bannerEl = container.querySelector('#hud-banner');
    this.speedEl = container.querySelector('#hud-speed');
    this.driftEl = container.querySelector('#hud-drift');
    this.slot1El = container.querySelector('#hud-n2o-1');
    this.slot2El = container.querySelector('#hud-n2o-2');
    this.barFillEl = container.querySelector('#hud-n2o-bar');
    this.playerDotEl = container.querySelector('#minimap-player');
    this.ghostDotEl = container.querySelector('#minimap-ghost');
    this.ghostBtnEl = container.querySelector('#btn-hud-ghost');
    this.muteBtnEl = container.querySelector('#btn-hud-mute');
    this.camBtnEl = container.querySelector('#btn-hud-cam');
    this.pauseModalEl = container.querySelector('#hud-pause-modal');

    container.querySelector('#btn-hud-ghost')?.addEventListener('click', () => this.callbacks?.onToggleGhost());
    container.querySelector('#btn-hud-cam')?.addEventListener('click', () => this.callbacks?.onToggleCamera());
    container.querySelector('#btn-hud-mute')?.addEventListener('click', () => this.callbacks?.onToggleMute());
    container.querySelector('#btn-hud-pause')?.addEventListener('click', () => this.callbacks?.onPauseClick());
    container.querySelector('#btn-pause-resume')?.addEventListener('click', () => this.callbacks?.onResume());
    container.querySelector('#btn-pause-restart')?.addEventListener('click', () => this.callbacks?.onRestart());
    container.querySelector('#btn-pause-garage')?.addEventListener('click', () => this.callbacks?.onGarage());
    container.querySelector('#btn-pause-maps')?.addEventListener('click', () => this.callbacks?.onMapSelect());
  }

  setPaused(paused: boolean): void {
    this.pauseModalEl?.classList.toggle('hidden', !paused);
  }

  update(t: RaceTelemetry): void {
    if (this.lapEl) this.lapEl.textContent = `LAP ${t.currentLap}/${t.totalLaps}`;
    if (this.clockEl) this.clockEl.textContent = formatTimeMs(t.raceTimeMs);

    if (this.deltaEl) {
      if (t.splitDeltaMs === null) {
        this.deltaEl.classList.add('hidden');
      } else {
        this.deltaEl.classList.remove('hidden', 'ahead', 'behind');
        this.deltaEl.classList.add(t.splitDeltaMs <= 0 ? 'ahead' : 'behind');
        this.deltaEl.textContent = formatDeltaMs(t.splitDeltaMs);
      }
    }

    if (this.countdownEl) {
      if (t.phase === 'countdown') {
        this.countdownEl.classList.remove('hidden', 'countdown-go');
        this.countdownEl.textContent = t.countdownValue > 0 ? String(t.countdownValue) : 'GO!';
        if (t.countdownValue <= 0) this.countdownEl.classList.add('countdown-go');
      } else {
        this.countdownEl.classList.add('hidden');
      }
    }

    if (this.mtPromptEl) {
      this.mtPromptEl.classList.toggle('hidden', !t.miniTurboReady);
      if (t.miniTurboReady) {
        this.mtPromptEl.textContent =
          t.miniTurboCharges >= 2
            ? '⚡ SONG PHUN x2 [Nhấp W / E]'
            : '⚡ TIỂU PHUN [Nhấp W / E]';
      }
    }

    if (this.bannerEl) {
      if (t.bannerText) {
        this.bannerEl.className = `boost-banner banner-${t.bannerTone}`;
        this.bannerEl.textContent = t.bannerText;
      } else {
        this.bannerEl.classList.add('hidden');
      }
    }

    if (this.speedEl) {
      this.speedEl.textContent = String(Math.max(0, t.speedKmh));
      this.speedEl.style.color =
        t.activeBoost === 'cww'
          ? '#f9a8d4'
          : t.activeBoost === 'cw' || t.activeBoost === 'n2o'
            ? '#00e5ff'
            : t.activeBoost === 'mini' || t.activeBoost === 'start'
              ? '#fde047'
              : '#f8fafc';
    }

    if (this.driftEl) {
      const showDrift = t.isDrifting && t.driftAngleDeg >= 10;
      this.driftEl.classList.toggle('hidden', !showDrift);
      if (showDrift) {
        this.driftEl.textContent = `DRIFT ${t.driftAngleDeg}°`;
      }
    }

    this.slot1El?.classList.toggle('ready', t.nitroTanks >= 1);
    this.slot2El?.classList.toggle('ready', t.nitroTanks >= 2);
    if (this.barFillEl) {
      this.barFillEl.style.width = `${Math.round(Math.max(0, Math.min(1, t.nitroCharge)) * 100)}%`;
    }

    if (this.toSvgPoint && this.playerDotEl) {
      const p = this.toSvgPoint(t.playerPos.x, t.playerPos.z);
      this.playerDotEl.setAttribute('cx', String(p.sx));
      this.playerDotEl.setAttribute('cy', String(p.sy));
    }

    if (this.toSvgPoint && this.ghostDotEl) {
      if (t.ghostPos && t.ghostEnabled) {
        const gp = this.toSvgPoint(t.ghostPos.x, t.ghostPos.z);
        this.ghostDotEl.setAttribute('cx', String(gp.sx));
        this.ghostDotEl.setAttribute('cy', String(gp.sy));
        this.ghostDotEl.style.display = '';
      } else {
        this.ghostDotEl.style.display = 'none';
      }
    }

    this.ghostBtnEl?.classList.toggle('active', t.ghostEnabled);
    if (this.muteBtnEl) {
      this.muteBtnEl.classList.toggle('active', !t.muted);
      this.muteBtnEl.textContent = t.muted ? 'Đã tắt tiếng [M]' : 'Âm thanh [M]';
    }
    if (this.camBtnEl) {
      this.camBtnEl.textContent = t.cameraMode === 'close' ? 'Cam Gần [C]' : 'Cam Chuẩn [C]';
    }

    // Drive speed-lines vignette smoothly during high-tier boosts
    const speedLineIntensity =
      t.activeBoost === 'cww'
        ? 0.95
        : t.activeBoost === 'cw'
          ? 0.72
          : t.activeBoost === 'n2o'
            ? 0.55
            : t.activeBoost === 'start' || t.activeBoost === 'mini'
              ? 0.28
              : 0;
    document.documentElement.style.setProperty('--speed-lines', String(speedLineIntensity));
  }

  unmount(): void {
    document.documentElement.style.setProperty('--speed-lines', '0');
    if (this.container) {
      this.container.innerHTML = '';
      this.container = null;
    }
    this.toSvgPoint = null;
  }
}
