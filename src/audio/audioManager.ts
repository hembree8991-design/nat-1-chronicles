import type { ActionCategory, SettingsState } from '../sim/types';

export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private settings: SettingsState;

  constructor(settings: SettingsState) {
    this.settings = { ...settings };
  }

  applySettings(settings: SettingsState): void {
    this.settings = { ...settings };
    if (!this.ctx || !this.masterGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const master = settings.muted ? 0 : settings.masterVolume;
    this.masterGain.gain.setTargetAtTime(master, now, 0.015);
    this.sfxGain.gain.setTargetAtTime(settings.sfxVolume, now, 0.015);
  }

  private ensureContext(): AudioContext | null {
    if (this.settings.muted || this.settings.masterVolume <= 0 || this.settings.sfxVolume <= 0) {
      return null;
    }
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applySettings(this.settings);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freqStart), t0);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + duration);
    }

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  private noiseBurst(duration: number, filterFreq: number, volume: number, delay = 0): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    const t0 = ctx.currentTime + delay;
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(t0);
  }

  playUiClick(): void {
    this.tone(660, 880, 0.055, 'square', 0.08);
  }

  playDiceRoll(): void {
    const clicks = [420, 540, 480, 620, 510];
    clicks.forEach((f, idx) => {
      this.tone(f, f * 0.85, 0.04, 'triangle', 0.11, idx * 0.045);
    });
  }

  playHit(isCrit = false): void {
    if (isCrit) {
      this.playCrit();
      return;
    }
    this.noiseBurst(0.09, 900, 0.22);
    this.tone(180, 75, 0.11, 'triangle', 0.18);
  }

  playCrit(): void {
    this.noiseBurst(0.14, 1500, 0.26);
    this.tone(240, 90, 0.14, 'sawtooth', 0.16);
    this.tone(523.25, 523.25, 0.1, 'square', 0.12, 0.03);
    this.tone(783.99, 1046.5, 0.2, 'square', 0.14, 0.08);
  }

  playNatOne(): void {
    this.tone(310, 220, 0.14, 'sawtooth', 0.14, 0);
    this.tone(210, 115, 0.28, 'sawtooth', 0.15, 0.12);
  }

  playCastWindup(): void {
    this.tone(392, 523.25, 0.12, 'sine', 0.09, 0);
    this.tone(523.25, 659.25, 0.15, 'triangle', 0.08, 0.07);
  }

  playSpell(category: ActionCategory = 'offense'): void {
    if (category === 'heal') {
      this.playHeal();
      return;
    }
    if (category === 'buff') {
      this.tone(440, 660, 0.16, 'triangle', 0.11, 0);
      this.tone(660, 880, 0.18, 'sine', 0.11, 0.07);
      return;
    }
    if (category === 'control') {
      this.tone(320, 180, 0.22, 'sine', 0.12, 0);
      this.tone(480, 240, 0.22, 'triangle', 0.09, 0.05);
      return;
    }
    this.noiseBurst(0.18, 1200, 0.2);
    this.tone(460, 140, 0.22, 'sawtooth', 0.12);
  }

  playHeal(): void {
    this.tone(523.25, 523.25, 0.14, 'sine', 0.11, 0);
    this.tone(659.25, 659.25, 0.14, 'sine', 0.11, 0.06);
    this.tone(783.99, 1046.5, 0.22, 'triangle', 0.11, 0.12);
  }

  playConcentrationBreak(): void {
    this.noiseBurst(0.16, 2600, 0.2);
    this.tone(920, 340, 0.16, 'square', 0.11, 0);
    this.tone(640, 190, 0.2, 'sawtooth', 0.1, 0.06);
  }

  playBossRoar(): void {
    this.noiseBurst(0.35, 360, 0.24);
    this.tone(130, 58, 0.42, 'sawtooth', 0.18, 0);
    this.tone(95, 48, 0.42, 'square', 0.11, 0.04);
  }

  playInspirationVeto(): void {
    this.tone(587.33, 880, 0.14, 'triangle', 0.14, 0);
    this.tone(880, 1174.66, 0.24, 'sine', 0.15, 0.08);
  }

  playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.tone(n, n, idx === 3 ? 0.34 : 0.12, 'square', 0.11, idx * 0.1);
    });
  }

  playDefeat(): void {
    const notes = [349.23, 311.13, 277.18, 220];
    notes.forEach((n, idx) => {
      this.tone(n, n * 0.96, idx === 3 ? 0.38 : 0.16, 'triangle', 0.13, idx * 0.14);
    });
  }
}
