import {
  buildAudioRouting,
  EXPLICIT_AUDIO_ROUTES,
  toMusicChannel,
  type DiscoveredAudioResolution,
  type LogicalAudioChannel,
  type MusicChannelId,
  type MusicTrackId,
  type ResolvedAudioRouting,
  type SfxId,
} from './audioManifest.ts';

export { EXPLICIT_AUDIO_ROUTES };
export type { DiscoveredAudioResolution, LogicalAudioChannel, MusicChannelId, MusicTrackId, SfxId };
export type AudioChannel = 'master' | 'sfx' | 'music' | 'ambient';

export interface MusicState {
  track: MusicTrackId;
  channel: MusicChannelId | null;
  playing: boolean;
  src: string | null;
}

export interface IAudioManager {
  play(id: SfxId, opts?: { volume?: number; pitchJitter?: boolean }): void;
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
    return { track: 'none', channel: null, playing: false, src: null };
  }
}

/** Combat & impact cues automatically receive +/-8% pitch variation on repeated plays. */
const PITCH_VARIATION_SFX = new Set<SfxId>(['sword', 'miss', 'spell', 'boss', 'dice', 'shatter']);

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
  private sfxRoundRobin = new Map<SfxId, number>();
  private decodedBuffers = new Map<string, AudioBuffer | null>();
  private loadingBuffers = new Set<string>();

  private ambientTimer: number | null = null;
  private ambientSource: AudioBufferSourceNode | null = null;
  private ambientEl: HTMLAudioElement | null = null;
  private desiredAmbient: 'fire' | 'none' = 'none';
  private noiseBuffer: AudioBuffer | null = null;

  private routing: ResolvedAudioRouting;
  private musicTrack: MusicTrackId = 'none';
  private activeChannel: MusicChannelId | null = null;
  private musicEl: HTMLAudioElement | null = null;
  private currentMusicUrl: string | null = null;
  private pendingMusicPlay = false;
  private fadeTimer: number | null = null;
  private transitionSeq = 0;

  constructor(customOverrides?: Record<string, LogicalAudioChannel>) {
    this.routing = buildAudioRouting(undefined, customOverrides ?? EXPLICIT_AUDIO_ROUTES);
    this.logDiscoveredRouting();
  }

  /** Emit a concise console summary of every discovered file under public/assets/audio/ and its resolved channel. */
  private logDiscoveredRouting(): void {
    const rows = this.routing.resolutions.map(
      (r) => `  • ${r.relPath} -> ${r.channel} (${r.reason})`,
    );
    const activeChannels = (Object.keys(this.routing.music) as MusicChannelId[])
      .map((ch) => `  • ${ch}: ${this.routing.music[ch][0] ?? '(procedural / silent)'}`)
      .join('\n');
    console.info(
      `[AudioManager] Discovered ${this.routing.totalFiles} file(s) under public/assets/audio/:\n` +
        (rows.length > 0 ? rows.join('\n') : '  (none found)') +
        `\n[AudioManager] Active music channels:\n${activeChannels}`,
    );
  }

  public getRoutingSummary(): ResolvedAudioRouting {
    return this.routing;
  }

  private resolveMusicUrl(channel: MusicChannelId | null): string | null {
    if (!channel) return null;
    const list = this.routing.music[channel];
    return list && list.length > 0 ? list[0] : null;
  }

  private targetMusicVolume(): number {
    return this.muted ? 0 : Math.max(0, Math.min(1, this.volumes.master * this.volumes.music));
  }

  private targetAmbientElVolume(): number {
    return this.muted ? 0 : Math.max(0, Math.min(1, this.volumes.master * this.volumes.ambient * 0.65));
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
      this.preloadDiscoveredSfx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (this.pendingMusicPlay && this.musicEl && this.currentMusicUrl) {
      this.pendingMusicPlay = false;
      this.tryPlayMusicElement();
    }
  }

  private preloadDiscoveredSfx(): void {
    for (const urls of Object.values(this.routing.sfx)) {
      for (const url of urls) {
        void this.ensureBufferLoaded(url);
      }
    }
  }

  private async ensureBufferLoaded(url: string): Promise<AudioBuffer | null> {
    if (this.decodedBuffers.has(url)) {
      return this.decodedBuffers.get(url) ?? null;
    }
    if (!this.ctx || this.loadingBuffers.has(url)) return null;
    this.loadingBuffers.add(url);
    try {
      const res = await fetch(url);
      if (!res.ok) {
        this.decodedBuffers.set(url, null);
        return null;
      }
      const arr = await res.arrayBuffer();
      const buf = await this.ctx.decodeAudioData(arr);
      this.decodedBuffers.set(url, buf);
      return buf;
    } catch {
      this.decodedBuffers.set(url, null);
      return null;
    } finally {
      this.loadingBuffers.delete(url);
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
    if (this.musicEl && this.fadeTimer === null) {
      this.musicEl.volume = this.targetMusicVolume();
    }
    if (this.ambientEl) {
      this.ambientEl.volume = this.targetAmbientElVolume();
    }
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.musicGain || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volumes.master, now, 0.02);
    this.sfxGain.gain.setTargetAtTime(this.volumes.sfx, now, 0.02);
    this.musicGain.gain.setTargetAtTime(this.volumes.music, now, 0.02);
    this.ambientGain.gain.setTargetAtTime(this.volumes.ambient, now, 0.02);
  }

  private clearFade(): void {
    if (this.fadeTimer !== null) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
  }

  public playMusic(track: MusicTrackId): void {
    const channel = toMusicChannel(track);
    const nextUrl = this.resolveMusicUrl(channel);

    // Already playing this exact URL cleanly (and not mid-fade-out) -> keep playing seamlessly
    if (
      nextUrl &&
      this.currentMusicUrl === nextUrl &&
      this.musicEl &&
      !this.musicEl.paused &&
      this.fadeTimer === null
    ) {
      this.musicTrack = track;
      this.activeChannel = channel;
      this.musicEl.volume = this.targetMusicVolume();
      return;
    }

    const seq = ++this.transitionSeq;
    this.musicTrack = track;
    this.activeChannel = channel;
    this.clearFade();

    // Stop cleanly when no file is bound to this channel (never leave a stale track playing!)
    if (!nextUrl) {
      this.pendingMusicPlay = false;
      this.currentMusicUrl = null;
      if (this.musicEl) {
        this.musicEl.pause();
        this.musicEl.currentTime = 0;
        this.musicEl.volume = 0;
      }
      return;
    }

    if (!this.musicEl) {
      this.musicEl = new Audio();
      this.musicEl.loop = true;
      this.musicEl.preload = 'auto';
    }

    const startNext = () => {
      if (seq !== this.transitionSeq || !this.musicEl) return;
      this.currentMusicUrl = nextUrl;
      this.musicEl.src = nextUrl;
      this.musicEl.setAttribute('data-track', channel ?? 'none');
      this.musicEl.currentTime = 0;
      this.musicEl.volume = 0;
      this.tryPlayMusicElement();

      // Smooth 240ms fade-in
      let step = 0;
      const steps = 8;
      this.fadeTimer = window.setInterval(() => {
        if (seq !== this.transitionSeq || !this.musicEl) {
          this.clearFade();
          return;
        }
        step++;
        this.musicEl.volume = this.targetMusicVolume() * Math.min(1, step / steps);
        if (step >= steps) {
          this.clearFade();
          this.musicEl.volume = this.targetMusicVolume();
        }
      }, 30);
    };

    if (!this.musicEl.paused && this.musicEl.volume > 0.02) {
      const el = this.musicEl;
      const startVol = el.volume;
      let step = 0;
      const steps = 6;
      this.fadeTimer = window.setInterval(() => {
        if (seq !== this.transitionSeq) {
          this.clearFade();
          return;
        }
        step++;
        el.volume = Math.max(0, startVol * (1 - step / steps));
        if (step >= steps) {
          this.clearFade();
          el.pause();
          startNext();
        }
      }, 24);
    } else {
      startNext();
    }
  }

  private tryPlayMusicElement(): void {
    if (!this.musicEl) return;
    const p = this.musicEl.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        // Browser autoplay blocked before user gesture; silently retry in unlock()
        this.pendingMusicPlay = true;
      });
    }
  }

  public getMusicState(): MusicState {
    const playing = Boolean(this.musicEl && !this.musicEl.paused && this.currentMusicUrl);
    return {
      track: this.musicTrack,
      channel: this.activeChannel,
      playing,
      src: this.currentMusicUrl,
    };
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
    if (kind === 'fire') {
      if (this.routing.ambientFire.length > 0) {
        if (!this.ambientEl) {
          this.ambientEl = new Audio();
          this.ambientEl.loop = true;
          this.ambientEl.preload = 'auto';
        }
        this.ambientEl.src = this.routing.ambientFire[0];
        this.ambientEl.volume = this.targetAmbientElVolume();
        const p = this.ambientEl.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            if (this.ctx) this.beginFireLoop();
          });
        }
        return;
      }
      if (this.ctx) {
        this.beginFireLoop();
      }
    }
  }

  private stopAmbientNodes(): void {
    if (this.ambientEl) {
      this.ambientEl.pause();
      this.ambientEl.currentTime = 0;
    }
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

  private pitchFactor(id: SfxId, explicit?: boolean): number {
    const jitter = explicit ?? PITCH_VARIATION_SFX.has(id);
    if (!jitter) return 1;
    // +/- 8% pitch variation (0.92 .. 1.08)
    return 0.92 + Math.random() * 0.16;
  }

  public play(id: SfxId, opts?: { volume?: number; pitchJitter?: boolean }): void {
    const nowMs = performance.now();
    const prev = this.lastPlayed.get(id) ?? 0;
    if (nowMs - prev < 55) return;
    this.lastPlayed.set(id, nowMs);

    if (!this.ctx || !this.sfxGain || this.muted || this.ctx.state !== 'running') return;
    const vol = opts?.volume ?? 1;
    const pitch = this.pitchFactor(id, opts?.pitchJitter);

    // 1. Try discovered audio file(s) first
    const urls = this.routing.sfx[id];
    if (urls && urls.length > 0) {
      const idx = (this.sfxRoundRobin.get(id) ?? 0) % urls.length;
      this.sfxRoundRobin.set(id, idx + 1);
      const url = urls[idx];
      const buf = this.decodedBuffers.get(url);
      if (buf) {
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.playbackRate.value = pitch;
        const g = this.ctx.createGain();
        g.gain.value = Math.max(0, Math.min(1.5, vol));
        src.connect(g);
        g.connect(this.sfxGain);
        src.start();
        return;
      }
      void this.ensureBufferLoaded(url);
    }

    // 2. Procedural Web Audio API fallback (with +/-8% pitch variation on repeated weapon/combat hits)
    const t = this.ctx.currentTime;
    switch (id) {
      case 'blip':
        this.playTone(t, 880 * pitch, 880 * pitch, 0.05, 'square', 0.07 * vol);
        break;
      case 'confirm':
        this.playTone(t, 660, 660, 0.06, 'square', 0.08 * vol);
        this.playTone(t + 0.06, 990, 990, 0.09, 'square', 0.08 * vol);
        break;
      case 'dice': {
        for (let i = 0; i < 6; i++) {
          this.playNoiseTick(t + i * 0.058, 0.03, (950 + i * 160) * pitch, 0.14 * vol, this.sfxGain);
        }
        break;
      }
      case 'sword':
        this.playNoiseTick(t, 0.08, 1200 * pitch, 0.2 * vol, this.sfxGain);
        this.playTone(t, 120 * pitch, 65 * pitch, 0.11, 'square', 0.16 * vol);
        break;
      case 'miss':
        this.playNoiseTick(t, 0.12, 600 * pitch, 0.12 * vol, this.sfxGain);
        break;
      case 'spell': {
        const notes = [440, 554, 659, 880];
        notes.forEach((f, i) =>
          this.playTone(t + i * 0.045, f * pitch, f * 1.03 * pitch, 0.1, 'triangle', 0.12 * vol),
        );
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
          this.playNoiseTick(t + i * 0.035, 0.045, (3200 - i * 480) * pitch, 0.18 * vol, this.sfxGain);
        }
        break;
      }
      case 'boss':
        this.playTone(t, 140 * pitch, 55 * pitch, 0.42, 'sawtooth', 0.22 * vol);
        this.playNoiseTick(t, 0.25, 420 * pitch, 0.22 * vol, this.sfxGain);
        break;
      case 'equip':
        this.playNoiseTick(t, 0.06, 1400 * pitch, 0.14 * vol, this.sfxGain);
        this.playTone(t + 0.02, 420, 560, 0.09, 'triangle', 0.09 * vol);
        break;
      case 'loot':
        this.playTone(t, 987.77, 1318.5, 0.08, 'triangle', 0.11 * vol);
        this.playTone(t + 0.07, 1318.5, 1760, 0.14, 'triangle', 0.12 * vol);
        break;
      case 'event':
        this.playTone(t, 392, 523.25, 0.22, 'sine', 0.11 * vol);
        this.playTone(t + 0.12, 587.33, 783.99, 0.28, 'triangle', 0.09 * vol);
        break;
      case 'npc':
        this.playTone(t, 330, 440, 0.18, 'sine', 0.1 * vol);
        this.playTone(t + 0.08, 493.88, 659.25, 0.26, 'triangle', 0.09 * vol);
        break;
      case 'campfire':
        this.playNoiseTick(t, 0.12, 900, 0.1 * vol, this.sfxGain);
        this.playTone(t, 261.63, 392, 0.3, 'sine', 0.09 * vol);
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
