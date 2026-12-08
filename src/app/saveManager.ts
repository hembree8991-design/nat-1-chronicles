import type { EncounterId, SaveData, SettingsState } from '../sim/types';

const STORAGE_KEY = 'nat1_chronicles_save_v1';
const SAVE_VERSION = 1;

export function getDefaultSettings(): SettingsState {
  return {
    masterVolume: 0.75,
    sfxVolume: 0.85,
    musicVolume: 0.45,
    ambientVolume: 0.45,
    muted: false,
    uiScale: 1,
    screenShake: true,
    damageFlash: true,
    defaultSpeed: 1,
    autoPauseOnDowned: true,
    autoPauseOnBossPhase2: true,
    autoPauseOnNat1: false,
    showFloatingNumbers: true,
    showDiceMath: true,
    showRangeRings: true,
    showIntentTethers: true,
    hintDismissed: false,
  };
}

function clampScale(v: unknown): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : 1;
  return Math.min(1.4, Math.max(0.8, Math.round(n * 20) / 20));
}

function clampVolume(v: unknown, fallback: number): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  return Math.min(1, Math.max(0, n));
}

function sanitizeSpeed(v: unknown): 0.5 | 1 | 2 | 3 {
  if (v === 0.5 || v === 1 || v === 2 || v === 3) return v;
  return 1;
}

function sanitizeEncounter(v: unknown): EncounterId {
  return v === 'bugbear_miniboss' ? 'bugbear_miniboss' : 'goblin_warband';
}

export class SaveManager {
  private data: SaveData;

  constructor() {
    this.data = this.load();
  }

  private load(): SaveData {
    const defaults = getDefaultSettings();
    const fallback: SaveData = {
      version: SAVE_VERSION,
      settings: defaults,
      lastEncounterId: 'goblin_warband',
    };

    try {
      if (typeof window === 'undefined' || !window.localStorage) {
        return fallback;
      }
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw) as Partial<SaveData> | null;
      if (!parsed || typeof parsed !== 'object') return fallback;

      const s: Partial<SettingsState> = parsed.settings ?? {};
      return {
        version: SAVE_VERSION,
        lastEncounterId: sanitizeEncounter(parsed.lastEncounterId),
        settings: {
          masterVolume: clampVolume(s.masterVolume, defaults.masterVolume),
          sfxVolume: clampVolume(s.sfxVolume, defaults.sfxVolume),
          musicVolume: clampVolume(s.musicVolume, defaults.musicVolume),
          ambientVolume: clampVolume(s.ambientVolume, defaults.ambientVolume),
          muted: Boolean(s.muted),
          uiScale: clampScale(s.uiScale),
          screenShake: s.screenShake ?? defaults.screenShake,
          damageFlash: s.damageFlash ?? defaults.damageFlash,
          defaultSpeed: sanitizeSpeed(s.defaultSpeed),
          autoPauseOnDowned: s.autoPauseOnDowned ?? defaults.autoPauseOnDowned,
          autoPauseOnBossPhase2: s.autoPauseOnBossPhase2 ?? defaults.autoPauseOnBossPhase2,
          autoPauseOnNat1: s.autoPauseOnNat1 ?? defaults.autoPauseOnNat1,
          showFloatingNumbers: s.showFloatingNumbers ?? defaults.showFloatingNumbers,
          showDiceMath: s.showDiceMath ?? defaults.showDiceMath,
          showRangeRings: s.showRangeRings ?? defaults.showRangeRings,
          showIntentTethers: s.showIntentTethers ?? defaults.showIntentTethers,
          hintDismissed: s.hintDismissed ?? defaults.hintDismissed,
        },
      };
    } catch {
      return fallback;
    }
  }

  private persist(): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
      }
    } catch {
      // Ignore quota / private-browsing storage failures gracefully
    }
  }

  getData(): SaveData {
    return {
      version: this.data.version,
      lastEncounterId: this.data.lastEncounterId,
      settings: { ...this.data.settings },
    };
  }

  getSettings(): SettingsState {
    return { ...this.data.settings };
  }

  updateSettings(patch: Partial<SettingsState>): SettingsState {
    const next: SettingsState = {
      ...this.data.settings,
      ...patch,
    };
    next.uiScale = clampScale(next.uiScale);
    next.masterVolume = clampVolume(next.masterVolume, 0.75);
    next.sfxVolume = clampVolume(next.sfxVolume, 0.85);
    next.musicVolume = clampVolume(next.musicVolume, 0.45);
    next.ambientVolume = clampVolume(next.ambientVolume, 0.45);
    next.defaultSpeed = sanitizeSpeed(next.defaultSpeed);
    this.data = { ...this.data, settings: next };
    this.persist();
    return { ...next };
  }

  getLastEncounterId(): EncounterId {
    return this.data.lastEncounterId;
  }

  setLastEncounterId(encounterId: EncounterId): void {
    this.data = {
      ...this.data,
      lastEncounterId: sanitizeEncounter(encounterId),
    };
    this.persist();
  }

  hasRunSave(): boolean {
    // Roguelike run persistence arrives in Milestone 2.
    return false;
  }
}
