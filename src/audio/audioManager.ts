export type SfxId =
  | 'dice'
  | 'sword'
  | 'miss'
  | 'spell'
  | 'nat20'
  | 'nat1'
  | 'heal'
  | 'shatter'
  | 'blip'
  | 'confirm'
  | 'boss';

export type AudioChannel = 'master' | 'sfx' | 'music' | 'ambient';
export type MusicTrackId = 'title' | 'tavern' | 'combat' | 'waystation' | 'none';

const MUSIC_TRACK_URLS: Record<MusicTrackId, string | null> = {
  title: encodeURI('./assets/audio/music/title theme/first_light_particles.wav'),
  tavern: null,
  combat: null,
  waystation: null,
  none: null,
};

export interface MusicState {
  track: MusicTrackId;
  playing: boolean;
  src: string | null;
}

export interface IAudioManager {
  play(id: SfxId, opts?: { volume?: number }): void;
  setVolume(channel: AudioChannel, v: number): void;
  setMuted(muted: boolean): void;
  unlock(): void;
  startAmbient(kind: 'fire' | 'none'): void;
  playMusic(track: MusicTrackId): void;
  getMusicState(): MusicState;
}

export class NullAudioManager implements IAudioManager {
  play(): void {}
  setVolume(): void {}
  setMuted(): void {}
  unlock(): void {}
  startAmbient(): void {}
  playMusic(): void {}
  getMusicState(): MusicState {
    return { track: 'none', playing: false, src: null };
  }
}

export class WebAudioManager implements IAudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;

  private volumes: Record<AudioChannel, number> = {
    master: 0.8,
    sfx: 0.8,
    music: 0.5,
    ambient: 0.5,
  };
  private muted = false;
  private lastPlayed = new Map<SfxId, number>();
  private ambientTimer: number | null = null;
  private ambientSource: AudioBufferSourceNode | null = null;
  private desiredAmbient: 'fire' | 'none' = 'none';
  private noiseBuffer: AudioBuffer | null = null;
  private musicTrack: MusicTrackId = 'none';
  private musicEl: HTMLAudioElement | null = null;
  private pendingMusicPlay = false;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.ambientGain = this.ctx.createGain();

      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.ambientGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.applyGains();
      this.noiseBuffer = this.buildNoiseBuffer(this.ctx);
      if (this.desiredAmbient === 'fire') {
        this.beginFireLoop();
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (this.pendingMusicPlay && this.musicEl && MUSIC_TRACK_URLS[this.musicTrack]) {
      this.pendingMusicPlay = false;
      this.tryPlayMusicElement();
    }
  }

  public setVolume(channel: AudioChannel, v: number): void {
    this.volumes[channel] = Math.max(0, Math.min(1, v));
    this.applyGains();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyGains();
  }

  private applyGains(): void {
    if (this.musicEl) {
      this.musicEl.volume = this.muted ? 0 : this.volumes.master * this.volumes.music;
    }
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.musicGain || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volumes.master, now, 0.02);
    this.sfxGain.gain.setTargetAtTime(this.volumes.sfx, now, 0.02);
    this.musicGain.gain.setTargetAtTime(this.volumes.music, now, 0.02);
    this.ambientGain.gain.setTargetAtTime(this.volumes.ambient, now, 0.02);
  }

  public playMusic(track: MusicTrackId): void {
    const url = MUSIC_TRACK_URLS[track];
    if (this.musicTrack === track && this.musicEl && !this.musicEl.paused) {
      return;
    }
    this.musicTrack = track;
    if (!url) {
      this.pendingMusicPlay = false;
      if (this.musicEl) {
        this.musicEl.pause();
        this.musicEl.currentTime = 0;
      }
      return;
    }
    if (!this.musicEl) {
      this.musicEl = new Audio();
      this.musicEl.loop = true;
      this.musicEl.preload = 'auto';
    }
    if (this.musicEl.getAttribute('data-track') !== track) {
      this.musicEl.src = url;
      this.musicEl.setAttribute('data-track', track);
      this.musicEl.currentTime = 0;
    }
    this.musicEl.volume = this.muted ? 0 : this.volumes.master * this.volumes.music;
    this.tryPlayMusicElement();
  }

  private tryPlayMusicElement(): void {
    if (!this.musicEl) return;
    const p = this.musicEl.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        // Browser autoplay blocked before user gesture; retry in unlock()
        this.pendingMusicPlay = true;
      });
    }
  }

  public getMusicState(): MusicState {
    const src = MUSIC_TRACK_URLS[this.musicTrack];
    const playing = Boolean(this.musicEl && !this.musicEl.paused && src);
    return { track: this.musicTrack, playing, src };
  }

  private buildNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  public startAmbient(kind: 'fire' | 'none'): void {
    this.desiredAmbient = kind;
    this.stopAmbientNodes();
    if (kind === 'fire' && this.ctx) {
      this.beginFireLoop();
    }
  }

  private stopAmbientNodes(): void {
    if (this.ambientSource) {
      try {
        this.ambientSource.stop();
      } catch {
        // ignore
      }
      this.ambientSource.disconnect();
      this.ambientSource = null;
    }
    if (this.ambientTimer !== null) {
      window.clearInterval(this.ambientTimer);
      this.ambientTimer = null;
    }
  }

  private beginFireLoop(): void {
    if (!this.ctx || !this.ambientGain || !this.noiseBuffer) return;
    this.stopAmbientNodes();

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 340;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.08;

    src.connect(lp);
    lp.connect(gain);
    gain.connect(this.ambientGain);
    src.start();
    this.ambientSource = src;

    this.ambientTimer = window.setInterval(() => {
      if (!this.ctx || !this.ambientGain || !this.noiseBuffer || this.muted || this.ctx.state !== 'running') {
        return;
      }
      if (Math.random() < 0.55) {
        this.playNoiseTick(this.ctx.currentTime, 0.025, 1800 + Math.random() * 1600, 0.06, this.ambientGain);
      }
    }, 260);
  }

  public play(id: SfxId, opts?: { volume?: number }): void {
    const nowMs = performance.now();
    const prev = this.lastPlayed.get(id) ?? 0;
    if (nowMs - prev < 60) return;
    this.lastPlayed.set(id, nowMs);

    if (!this.ctx || !this.sfxGain || this.muted || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const vol = opts?.volume ?? 1;

    switch (id) {
      case 'blip':
        this.playTone(t, 880, 880, 0.05, 'square', 0.07 * vol);
        break;
      case 'confirm':
        this.playTone(t, 660, 660, 0.06, 'square', 0.08 * vol);
        this.playTone(t + 0.06, 990, 990, 0.09, 'square', 0.08 * vol);
        break;
      case 'dice': {
        for (let i = 0; i < 6; i++) {
          this.playNoiseTick(t + i * 0.058, 0.03, 950 + i * 160, 0.14 * vol, this.sfxGain);
        }
        break;
      }
      case 'sword':
        this.playNoiseTick(t, 0.08, 1200, 0.2 * vol, this.sfxGain);
        this.playTone(t, 120, 65, 0.11, 'square', 0.16 * vol);
        break;
      case 'miss':
        this.playNoiseTick(t, 0.12, 600, 0.12 * vol, this.sfxGain);
        break;
      case 'spell': {
        const notes = [440, 554, 659, 880];
        notes.forEach((f, i) => this.playTone(t + i * 0.045, f, f * 1.03, 0.1, 'triangle', 0.12 * vol));
        break;
      }
      case 'nat20': {
        this.playTone(t, 110, 85, 0.25, 'sine', 0.25 * vol);
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          this.playTone(t + i * 0.03, f, f, 0.35, 'triangle', 0.14 * vol);
        });
        break;
      }
      case 'nat1':
        this.playTone(t, 320, 150, 0.22, 'square', 0.14 * vol);
        this.playTone(t + 0.16, 130, 80, 0.2, 'sawtooth', 0.14 * vol);
        break;
      case 'heal':
        this.playTone(t, 523, 880, 0.28, 'sine', 0.14 * vol);
        this.playTone(t + 0.06, 659, 1046, 0.25, 'triangle', 0.1 * vol);
        break;
      case 'shatter': {
        for (let i = 0; i < 5; i++) {
          this.playNoiseTick(t + i * 0.035, 0.045, 3200 - i * 480, 0.18 * vol, this.sfxGain);
        }
        break;
      }
      case 'boss':
        this.playTone(t, 140, 55, 0.42, 'sawtooth', 0.22 * vol);
        this.playNoiseTick(t, 0.25, 420, 0.22 * vol, this.sfxGain);
        break;
    }
  }

  private playTone(
    start: number,
    freqStart: number,
    freqEnd: number,
    dur: number,
    type: OscillatorType,
    peakGain: number,
  ): void {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, start);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), start + dur);
    }
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peakGain, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  private playNoiseTick(
    start: number,
    dur: number,
    freq: number,
    peakGain: number,
    dest: AudioNode,
  ): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(peakGain, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start(start);
    src.stop(start + dur + 0.02);
  }
}
