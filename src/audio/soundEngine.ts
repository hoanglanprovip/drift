import { getActiveBoostTier } from '../physics/driftPhysics';
import type { PhysicsEvents } from '../physics/driftPhysics';
import type { CarPhysicsState } from '../types/game';

/**
 * Procedural Web Audio API sound synthesizer (zero external audio files).
 * Gracefully degrades to silent no-op if AudioContext is unavailable or muted.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private screechGain: GainNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private initialized = false;

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.34, this.ctx.currentTime, 0.03);
    }
  }

  unlock(): void {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (!this.initialized) {
        this.setupGraph();
      }
    } catch {
      // Ignore audio block in restricted environments
    }
  }

  private setupGraph(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.34;
    this.masterGain.connect(ctx.destination);

    // Dual-oscillator JDM engine voice
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 340;
    this.engineFilter.Q.value = 2.2;

    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;

    this.engineOsc1 = ctx.createOscillator();
    this.engineOsc1.type = 'sawtooth';
    this.engineOsc1.frequency.value = 65;

    this.engineOsc2 = ctx.createOscillator();
    this.engineOsc2.type = 'triangle';
    this.engineOsc2.frequency.value = 130;

    this.engineOsc1.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);

    this.engineOsc1.start();
    this.engineOsc2.start();

    // Shared white noise buffer for tire screech, nitro whoosh & wall sparks
    const bufferSize = ctx.sampleRate * 2;
    this.noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this.noiseBuffer;
    noiseSrc.loop = true;

    this.screechFilter = ctx.createBiquadFilter();
    this.screechFilter.type = 'bandpass';
    this.screechFilter.frequency.value = 1450;
    this.screechFilter.Q.value = 6.5;

    this.screechGain = ctx.createGain();
    this.screechGain.gain.value = 0;

    noiseSrc.connect(this.screechFilter);
    this.screechFilter.connect(this.screechGain);
    this.screechGain.connect(this.masterGain);
    noiseSrc.start();

    this.initialized = true;
  }

  updateDriving(state: CarPhysicsState, events: PhysicsEvents, active: boolean): void {
    if (!this.ctx || !this.initialized || !this.engineOsc1 || !this.engineOsc2 || !this.engineGain || !this.engineFilter || !this.screechGain || !this.screechFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!active || this.muted) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.screechGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    const kmh = Math.abs(state.speed) * 3.6;
    const boost = getActiveBoostTier(state);

    // Simulated 6-speed gearbox sawtooth RPM curve
    const gearSpan = 48;
    const gear = Math.min(5, Math.floor(kmh / gearSpan));
    const rpmFrac = Math.min(1, (kmh - gear * gearSpan) / gearSpan);
    const boostPitch =
      boost === 'cww' ? 1.32 : boost === 'cw' ? 1.22 : boost === 'n2o' ? 1.14 : boost === 'none' ? 1.0 : 1.08;
    const baseFreq = (68 + gear * 15 + rpmFrac * 92) * boostPitch;

    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.035);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.995, now, 0.035);
    this.engineFilter.frequency.setTargetAtTime(
      280 + rpmFrac * 720 + (boost !== 'none' ? 650 : 0),
      now,
      0.04,
    );
    this.engineGain.gain.setTargetAtTime(0.16 + Math.min(0.16, (kmh / 240) * 0.16), now, 0.05);

    // Tire screech proportional to drift slip angle
    const slipAbs = Math.abs(state.slipAngle);
    const sliding = (state.driftState === 'DRIFTING' || slipAbs > 0.16) && kmh > 65;
    const screechVol = sliding ? Math.min(0.24, (slipAbs / 0.8) * 0.24) : 0;
    this.screechGain.gain.setTargetAtTime(screechVol, now, 0.04);
    this.screechFilter.frequency.setTargetAtTime(1250 + slipAbs * 700, now, 0.05);

    // One-shot sound triggers
    if (events.triggeredBoost !== 'none') {
      this.playBoostBurst(events.triggeredBoost);
    }
    if (events.wallHitSeverity !== 'none') {
      this.playWallScrape(events.wallHitSeverity);
    }
  }

  private playBoostBurst(tier: string): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const startFreq = tier === 'cww' ? 1100 : tier === 'cw' ? 900 : tier === 'n2o' ? 750 : 580;
    filter.frequency.setValueAtTime(startFreq, now);
    filter.frequency.exponentialRampToValueAtTime(startFreq * 2.4, now + 0.35);
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    const dur = tier === 'cww' || tier === 'cw' || tier === 'n2o' ? 0.55 : 0.28;
    gain.gain.setValueAtTime(0.42, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + dur + 0.02);

    // Crisp harmonic chime on CW / CWW
    if (tier === 'cw' || tier === 'cww') {
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(tier === 'cww' ? 660 : 520, now);
      osc.frequency.exponentialRampToValueAtTime(tier === 'cww' ? 1320 : 880, now + 0.22);
      og.gain.setValueAtTime(0.22, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(og);
      og.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.26);
    }
  }

  private playWallScrape(severity: 'graze' | 'medium' | 'hard'): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 900;
    const gain = ctx.createGain();
    const vol = severity === 'hard' ? 0.45 : severity === 'medium' ? 0.28 : 0.14;
    const dur = severity === 'hard' ? 0.26 : 0.14;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  playCountdownBeep(isGo: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = isGo ? 987.77 : 493.88;
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isGo ? 0.32 : 0.16));
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + (isGo ? 0.34 : 0.18));
  }

  playLapChime(isFinal: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const notes = isFinal ? [587.33, 783.99, 1174.66] : [587.33, 880];
    const now = this.ctx.currentTime;
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const t = now + i * 0.085;
      gain.gain.setValueAtTime(0.24, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }

  playNewRecordFanfare(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const now = this.ctx.currentTime;
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const t = now + i * 0.095;
      gain.gain.setValueAtTime(0.26, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.4);
    });
  }

  stopDriving(): void {
    if (!this.ctx || !this.engineGain || !this.screechGain) return;
    const now = this.ctx.currentTime;
    this.engineGain.gain.setTargetAtTime(0, now, 0.05);
    this.screechGain.gain.setTargetAtTime(0, now, 0.05);
  }

  dispose(): void {
    this.stopDriving();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }
}
