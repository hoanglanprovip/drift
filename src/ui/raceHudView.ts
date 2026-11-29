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

const TACHO_ARC_LEN = 251; // semicircle r=80 circumference

export class RaceHudController {
  private container: HTMLElement | null = null;
  private toSvgPoint: ((x: number, z: number) => { sx: number; sy: number }) | null = null;
  private callbacks: RaceHudCallbacks | null = null;

  private lapEl: HTMLElement | null = null;
  private clockEl: HTMLElement | null = null;
  private deltaEl: HTMLElement | null = null;
  private countdownEl: HTMLElement | null = null;
  private mtPromptEl: HTMLElement | null = null;
  private bannerEl: HTMLElement | null = null;
  private speedEl: HTMLElement | null = null;
  private tachoArcEl: SVGPathElement | null = null;
  private driftEl: HTMLElement | null = null;
  private gearEl: HTMLElement | null = null;
  private slot1El: HTMLElement | null = null;
  private slot2El: HTMLElement | null = null;
  private n2oStatusEl: HTMLElement | null = null;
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
    const svg = buildTrackSvgPath(track, 148, 104, 10);
    this.toSvgPoint = svg.toSvgPoint;

    container.innerHTML = `
      <div class="race-hud">
        <div class="hud-top-left">
          <div class="hud-timer-strip">
            <span class="hud-lap" id="hud-lap">LAP 1/${mapDef.laps}</span>
            <span class="hud-clock mono" id="hud-clock">00:00.00</span>
            <span class="hud-delta mono hidden" id="hud-delta"></span>
          </div>
          <div class="hud-best-line mono">
            ${mapDef.jpLabel} ${mapDef.name} · PB: <strong>${bestRecord ? formatTimeMs(bestRecord.bestTotalTimeMs) : 'Chưa có'}</strong>
          </div>
        </div>

        <div class="hud-top-right">
          <div class="minimap-box">
            <svg width="148" height="104" viewBox="0 0 148 104">
              <path d="${svg.pathD}" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="5" stroke-linejoin="round" />
              <path d="${svg.pathD}" fill="none" stroke="#f8fafc" stroke-width="2" stroke-linejoin="round" />
              <circle id="minimap-ghost" r="4" fill="#38bdf8" opacity="0.85" style="display:none" />
              <circle id="minimap-player" r="4.8" fill="#d9232e" stroke="#ffffff" stroke-width="1.6" />
            </svg>
          </div>
          <div class="hud-quick-toggles">
            ${hasGhost ? `<button class="hud-pill-btn active" id="btn-hud-ghost">Ghost [G]</button>` : ''}
            <button class="hud-pill-btn" id="btn-hud-cam">Cam [C]</button>
            <button class="hud-pill-btn active" id="btn-hud-mute">SFX [M]</button>
            <button class="hud-pill-btn" id="btn-hud-pause">Menu [Esc]</button>
          </div>
        </div>

        <div class="hud-center">
          <div class="countdown-num hidden" id="hud-countdown">3</div>
          <div class="mt-prompt hidden" id="hud-mt-prompt">TIỂU PHUN · NHẤP W / E</div>
          <div class="boost-banner banner-cyan hidden" id="hud-banner"></div>
        </div>

        <div class="hud-bottom-left">
          <div><span class="kbd">Shift</span>+Rẽ: Drift tích N2O · Thả + ngược lái: Kéo mũi</div>
          <div><span class="kbd">W</span>/<span class="kbd">E</span> Tiểu Phun · <span class="kbd">Space</span> N2O · Combo: <strong>C+W+W = CWW MAX</strong></div>
          <div><span class="kbd">R</span> Chạy lại · <span class="kbd">C</span> Góc camera</div>
        </div>

        <div class="hud-bottom-right">
          <div class="telemetry-cluster">
            <div class="tacho-wrap">
              <svg class="tacho-svg" viewBox="0 0 216 96">
                <path
                  d="M 28 88 A 80 80 0 0 1 188 88"
                  fill="none"
                  stroke="rgba(255,255,255,0.14)"
                  stroke-width="9"
                  stroke-linecap="butt"
                />
                <path
                  id="hud-tacho-arc"
                  d="M 28 88 A 80 80 0 0 1 188 88"
                  fill="none"
                  stroke="#d9232e"
                  stroke-width="9"
                  stroke-linecap="butt"
                  stroke-dasharray="${TACHO_ARC_LEN}"
                  stroke-dashoffset="${TACHO_ARC_LEN}"
                />
              </svg>
              <div class="speed-readout">
                <span class="speed-num" id="hud-speed">0</span>
                <span class="speed-unit">KM/H</span>
              </div>
            </div>
            <div class="drift-angle-row mono">
              <span style="color:#94a3b8" id="hud-gear">GEAR 1</span>
              <span class="drift-angle-pill hidden" id="hud-drift">DRIFT 0°</span>
            </div>
            <div class="n2o-row">
              <div class="n2o-slot" id="hud-n2o-1">N2O 1</div>
              <div class="n2o-slot" id="hud-n2o-2">N2O 2</div>
            </div>
            <div class="n2o-status mono" id="hud-n2o-status">DRIFT TÍCH BÌNH N2O</div>
            <div class="n2o-bar-bg">
              <div class="n2o-bar-fill" id="hud-n2o-bar"></div>
            </div>
          </div>
        </div>

        <div class="modal-backdrop hidden" id="hud-pause-modal">
          <div class="modal-card">
            <div>
              <div style="font-size:11px;font-weight:800;letter-spacing:0.12em;color:var(--red)">${mapDef.jpLabel} · TIME ATTACK</div>
              <h2 class="display" style="font-size:26px;font-weight:700;margin-top:2px">TẠM DỪNG</h2>
            </div>
            <p style="color:var(--ink-soft);font-size:13px">${mapDef.name}</p>
            <div class="modal-actions">
              <button class="btn btn-primary" id="btn-pause-resume">Tiếp tục đua (Esc)</button>
              <button class="btn" id="btn-pause-restart">Đua lại từ đầu (R)</button>
              <button class="btn" id="btn-pause-garage">Về Garage độ xe</button>
              <button class="btn" id="btn-pause-maps">Chọn đường đua khác</button>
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
    this.tachoArcEl = container.querySelector('#hud-tacho-arc');
    this.driftEl = container.querySelector('#hud-drift');
    this.gearEl = container.querySelector('#hud-gear');
    this.slot1El = container.querySelector('#hud-n2o-1');
    this.slot2El = container.querySelector('#hud-n2o-2');
    this.n2oStatusEl = container.querySelector('#hud-n2o-status');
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
        this.countdownEl.textContent = t.countdownValue > 0 ? String(t.countdownValue) : 'GO';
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
            ? 'SONG PHUN x2 · NHẤP W / E'
            : 'TIỂU PHUN · NHẤP W / E';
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

    const kmh = Math.max(0, t.speedKmh);
    if (this.speedEl) {
      this.speedEl.textContent = String(kmh);
      this.speedEl.style.color =
        t.activeBoost === 'cww'
          ? '#fb7185'
          : t.activeBoost === 'cw' || t.activeBoost === 'n2o'
            ? '#38bdf8'
            : t.activeBoost === 'mini' || t.activeBoost === 'start'
              ? '#fbbf24'
              : '#ffffff';
    }

    if (this.tachoArcEl) {
      const frac = Math.min(1, kmh / 315);
      this.tachoArcEl.style.strokeDashoffset = String(TACHO_ARC_LEN * (1 - frac));
      this.tachoArcEl.setAttribute(
        'stroke',
        t.activeBoost === 'cww'
          ? '#fb7185'
          : t.activeBoost === 'cw' || t.activeBoost === 'n2o'
            ? '#38bdf8'
            : kmh > 210
              ? '#d9232e'
              : '#f8fafc',
      );
    }

    if (this.gearEl) {
      const gear = Math.min(6, Math.max(1, Math.floor(kmh / 46) + 1));
      this.gearEl.textContent = `GEAR ${gear}`;
    }

    if (this.driftEl) {
      const showDrift = t.isDrifting && t.driftAngleDeg >= 10;
      this.driftEl.classList.toggle('hidden', !showDrift);
      if (showDrift) {
        this.driftEl.textContent = `DRIFT ${t.driftAngleDeg}°`;
      }
    }

    const canFireN2o = t.nitroRemainingSec <= 0 && t.nitroCooldownSec <= 0;
    this.slot1El?.classList.toggle('ready', t.nitroTanks >= 1 && canFireN2o);
    this.slot2El?.classList.toggle('ready', t.nitroTanks >= 2 && canFireN2o);
    this.slot1El?.classList.toggle('cooldown', t.nitroTanks >= 1 && !canFireN2o);
    this.slot2El?.classList.toggle('cooldown', t.nitroTanks >= 2 && !canFireN2o);

    if (this.n2oStatusEl && this.barFillEl) {
      if (t.nitroRemainingSec > 0) {
        this.n2oStatusEl.textContent = `ĐANG PHUN · ${t.nitroRemainingSec.toFixed(1)}s`;
        this.n2oStatusEl.style.color = t.activeBoost === 'cww' ? '#fb7185' : '#38bdf8';
        this.barFillEl.style.width = `${Math.round(Math.min(1, t.nitroRemainingSec / 3.0) * 100)}%`;
        this.barFillEl.style.background =
          t.activeBoost === 'cww'
            ? 'linear-gradient(90deg, #ec4899, #f43f5e)'
            : 'linear-gradient(90deg, #06b6d4, #38bdf8)';
      } else if (t.nitroCooldownSec > 0) {
        this.n2oStatusEl.textContent = `HỒI N2O · ${t.nitroCooldownSec.toFixed(1)}s`;
        this.n2oStatusEl.style.color = '#fbbf24';
        this.barFillEl.style.width = `${Math.round(Math.min(1, t.nitroCooldownSec / 1.25) * 100)}%`;
        this.barFillEl.style.background = 'linear-gradient(90deg, #d97706, #fbbf24)';
      } else if (t.nitroTanks >= 1) {
        this.n2oStatusEl.textContent = 'SẴN SÀNG · NHẤN SPACE 1 LẦN';
        this.n2oStatusEl.style.color = '#4ade80';
        this.barFillEl.style.width = `${Math.round(Math.max(0, Math.min(1, t.nitroCharge)) * 100)}%`;
        this.barFillEl.style.background = 'linear-gradient(90deg, #f59e0b, #d9232e)';
      } else {
        this.n2oStatusEl.textContent = `SẠC N2O · ${Math.round(t.nitroCharge * 100)}%`;
        this.n2oStatusEl.style.color = '#94a3b8';
        this.barFillEl.style.width = `${Math.round(Math.max(0, Math.min(1, t.nitroCharge)) * 100)}%`;
        this.barFillEl.style.background = 'linear-gradient(90deg, #f59e0b, #d9232e)';
      }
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
      this.muteBtnEl.textContent = t.muted ? 'Tắt tiếng [M]' : 'SFX [M]';
    }
    if (this.camBtnEl) {
      this.camBtnEl.textContent = t.cameraMode === 'close' ? 'Cam Gần [C]' : 'Cam Chuẩn [C]';
    }

    const speedLineIntensity =
      t.activeBoost === 'cww'
        ? 0.85
        : t.activeBoost === 'cw'
          ? 0.62
          : t.activeBoost === 'n2o'
            ? 0.45
            : t.activeBoost === 'start' || t.activeBoost === 'mini'
              ? 0.22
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
    this.lapEl = null;
    this.clockEl = null;
    this.deltaEl = null;
    this.countdownEl = null;
    this.mtPromptEl = null;
    this.bannerEl = null;
    this.speedEl = null;
    this.tachoArcEl = null;
    this.driftEl = null;
    this.gearEl = null;
    this.slot1El = null;
    this.slot2El = null;
    this.n2oStatusEl = null;
    this.barFillEl = null;
    this.playerDotEl = null;
    this.ghostDotEl = null;
    this.ghostBtnEl = null;
    this.muteBtnEl = null;
    this.camBtnEl = null;
    this.pauseModalEl = null;
  }
}
