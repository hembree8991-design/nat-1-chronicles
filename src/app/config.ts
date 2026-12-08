export const GAME_TITLE = 'Nat 1 Chronicles';
export const GAME_VERSION = '0.1.0-m1';

export const ARENA_WIDTH = 14;
export const ARENA_DEPTH = 7;
export const ARENA_MIN_X = -7;
export const ARENA_MAX_X = 7;
export const ARENA_MIN_Z = -3.5;
export const ARENA_MAX_Z = 3.5;

export interface ZoneBounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export const HERO_ZONE: ZoneBounds = {
  minX: 0.55,
  maxX: 6.3,
  minZ: -3.0,
  maxZ: 3.0,
};

export const ENEMY_ZONE: ZoneBounds = {
  minX: -6.3,
  maxX: -0.55,
  minZ: -3.0,
  maxZ: 3.0,
};

export const CAST_WINDUP_SECONDS = 0.6;
export const BOSS_TELEGRAPH_SECONDS = 1.2;
export const INSPIRATION_FREEZE_SECONDS = 0.4;
export const ROUND_DURATION_SECONDS = 6.0;
export const SUDDEN_DEATH_START_SECONDS = 75;
export const SUDDEN_DEATH_INTERVAL_SECONDS = 10;
export const UNIT_COLLISION_RADIUS = 0.52;
export const SANDBOX_INSPIRATION_MAX = 3;

export const SPEED_PRESETS = [0.5, 1, 2, 3] as const;
export type SpeedPreset = (typeof SPEED_PRESETS)[number];
