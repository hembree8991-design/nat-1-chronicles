import { PATRON_PROFILES } from '../data/blessings.ts';
import {
  DEFAULT_DIFFICULTY,
  isDifficultyId,
  type DifficultyId,
} from '../sim/difficulty.ts';
import type { RunState } from '../sim/economy.ts';

export interface Settings {
  audio: {
    master: number;
    sfx: number;
    music: number;
    ambient: number;
    muted: boolean;
  };
  display: {
    uiScale: number;
    screenShake: boolean;
    damageFlash: boolean;
  };
  gameplay: {
    difficulty: DifficultyId;
    defaultSpeed: number;
    autoPause: {
      heroDowned: boolean;
      bossPhase2: boolean;
      nat1: boolean;
      heroWindup: boolean;
    };
    floatingNumbers: boolean;
    exactRolls: boolean;
    autoLevelUp: boolean;
    seenHints: string[];
  };
}

export type SavedRunScreen =
  | 'ACT_MAP'
  | 'CAMPFIRE'
  | 'EVENT'
  | 'BLESSING_SELECT'
  | 'RECRUITMENT'
  | 'STAGING';

export interface SavedRunPayload {
  version: 2;
  savedAt: number;
  screen: SavedRunScreen;
  params?: Record<string, unknown>;
  run: RunState;
}

export interface RunSaveSummary {
  savedAt: number;
  act: 1 | 2 | 3;
  gold: number;
  partyCount: number;
  patronName: string;
  mode: string;
}

export interface BestiaryEntry {
  seen: boolean;
  kills: number;
  name?: string;
}

export interface MetaProfile {
  version: 1;
  renown: number;
  unlocks: string[];
  bestiary: Record<string, BestiaryEntry>;
  highestEndlessWave?: number;
  endlessUnlocked?: boolean;
  customClassNames?: Record<string, string>;
}

const KEYS = {
  settings: 'nat1.settings.v1',
  run: 'nat1.run.v2',
  meta: 'nat1.meta.v1',
};

export function createDefaultSettings(): Settings {
  return {
    audio: {
      master: 0.8,
      sfx: 0.8,
      music: 0.5,
      ambient: 0.5,
      muted: false,
    },
    display: {
      uiScale: 1.0,
      screenShake: true,
      damageFlash: true,
    },
    gameplay: {
      difficulty: DEFAULT_DIFFICULTY,
      defaultSpeed: 1,
      autoPause: {
        heroDowned: false,
        bossPhase2: true,
        nat1: false,
        heroWindup: false,
      },
      floatingNumbers: true,
      exactRolls: true,
      autoLevelUp: false,
      seenHints: [],
    },
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export class SaveManager {
  public loadSettings(): Settings {
    const def = createDefaultSettings();
    try {
      const raw = localStorage.getItem(KEYS.settings);
      if (!raw) return def;
      const parsed = JSON.parse(raw) as Partial<Settings>;
      const difficulty = isDifficultyId(parsed.gameplay?.difficulty)
        ? parsed.gameplay!.difficulty
        : def.gameplay.difficulty;
      const merged: Settings = {
        audio: { ...def.audio, ...(parsed.audio ?? {}) },
        display: {
          uiScale: clamp(Number(parsed.display?.uiScale ?? def.display.uiScale), 0.8, 1.4),
          screenShake: parsed.display?.screenShake ?? def.display.screenShake,
          damageFlash: parsed.display?.damageFlash ?? def.display.damageFlash,
        },
        gameplay: {
          ...def.gameplay,
          ...(parsed.gameplay ?? {}),
          difficulty,
          autoPause: {
            ...def.gameplay.autoPause,
            ...(parsed.gameplay?.autoPause ?? {}),
          },
          seenHints: Array.isArray(parsed.gameplay?.seenHints)
            ? parsed.gameplay!.seenHints
            : [...def.gameplay.seenHints],
        },
      };
      return merged;
    } catch {
      return def;
    }
  }

  public saveSettings(s: Settings): void {
    try {
      const clamped: Settings = {
        ...s,
        display: {
          ...s.display,
          uiScale: clamp(s.display.uiScale, 0.8, 1.4),
        },
      };
      localStorage.setItem(KEYS.settings, JSON.stringify(clamped));
    } catch {
      // ignore quota/private mode errors
    }
  }

  public saveRun(payload: SavedRunPayload): boolean {
    try {
      localStorage.setItem(KEYS.run, JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  public loadRun(): SavedRunPayload | null {
    try {
      const raw = localStorage.getItem(KEYS.run);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<SavedRunPayload>;
      if (
        !parsed ||
        parsed.version !== 2 ||
        !parsed.run ||
        !Array.isArray(parsed.run.activeParty) ||
        parsed.run.activeParty.length === 0
      ) {
        return null;
      }
      if (!Array.isArray(parsed.run.bench)) parsed.run.bench = [];
      if (!Array.isArray(parsed.run.partyPack)) parsed.run.partyPack = [];
      if (!Array.isArray(parsed.run.consumableBelt)) parsed.run.consumableBelt = [null, null, null, null];
      if (!Array.isArray(parsed.run.blessings)) parsed.run.blessings = [];
      if (!Array.isArray(parsed.run.seenEventIds)) parsed.run.seenEventIds = [];
      if (!Array.isArray(parsed.run.pinnedContracts)) parsed.run.pinnedContracts = [];
      if (typeof parsed.run.divineCharges !== 'number') {
        parsed.run.divineCharges = parsed.run.selectedPatronId ? 1 : 0;
      }
      if (typeof parsed.run.divineMaxChargesPerAct !== 'number') {
        parsed.run.divineMaxChargesPerAct = 1;
      }
      return parsed as SavedRunPayload;
    } catch {
      return null;
    }
  }

  public hasRunSave(): boolean {
    return this.loadRun() !== null;
  }

  public getRunSaveSummary(): RunSaveSummary | null {
    const saved = this.loadRun();
    if (!saved) return null;
    const patronName =
      (saved.run.selectedPatronId ? PATRON_PROFILES[saved.run.selectedPatronId]?.name : undefined) ??
      'Divinely Blessed';
    return {
      savedAt: saved.savedAt,
      act: saved.run.act,
      gold: saved.run.gold,
      partyCount: saved.run.activeParty.length + saved.run.bench.length,
      patronName,
      mode:
        saved.run.mode === 'endless'
          ? `Endless Wave ${saved.run.endless?.wave ?? 1}`
          : `Act ${saved.run.act}`,
    };
  }

  public clearRunSave(): void {
    try {
      localStorage.removeItem(KEYS.run);
    } catch {
      // ignore
    }
  }

  public loadMeta(): MetaProfile {
    const def: MetaProfile = {
      version: 1,
      renown: 0,
      unlocks: ['fighter', 'cleric', 'rogue', 'wizard'],
      bestiary: {},
    };
    try {
      const raw = localStorage.getItem(KEYS.meta);
      if (!raw) return def;
      const parsed = JSON.parse(raw) as Partial<MetaProfile>;
      return {
        version: 1,
        renown: Number(parsed.renown ?? 0),
        unlocks: Array.isArray(parsed.unlocks) ? parsed.unlocks : def.unlocks,
        bestiary: parsed.bestiary && typeof parsed.bestiary === 'object' ? parsed.bestiary : {},
        highestEndlessWave: Number(parsed.highestEndlessWave ?? 0),
        endlessUnlocked: Boolean(parsed.endlessUnlocked),
        customClassNames:
          parsed.customClassNames && typeof parsed.customClassNames === 'object'
            ? { ...parsed.customClassNames }
            : {},
      };
    } catch {
      return def;
    }
  }

  public saveMeta(meta: MetaProfile): void {
    try {
      localStorage.setItem(KEYS.meta, JSON.stringify(meta));
    } catch {
      // ignore
    }
  }
}
