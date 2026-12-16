import type { VisualKind } from '../sim/types.ts';
import { loadSpriteSheetImage } from './spriteSheetLoader.ts';

export interface EnemyClipDef {
  id: string;
  label: string;
  row: number;
  allFrames: number[];
  recommendedFrames: number[];
  defaultFps: number;
  loop: 'loop' | 'once';
}

export interface EnemySheetDef {
  id: string;
  visualKind: VisualKind;
  name: string;
  sourceFolder: string;
  imageUrl: string;
  portraitUrl: string;
  cols: number;
  rows: number;
  displayScale: number;
  standingHeight?: number;
  clips: EnemyClipDef[];
}

export interface EnemySheetManifest {
  version: number;
  cellWidth: number;
  cellHeight: number;
  cols: number;
  rows: number;
  anchorX: number;
  anchorY: number;
  sheets: EnemySheetDef[];
}

const ENEMY_MANIFEST_URL = './assets/sprites/enemies/enemy_sheets.json';
const ENEMY_PORTRAIT_BASE_URL = './assets/sprites/enemies';

export const ENEMY_SHEET_VISUAL_KINDS: ReadonlySet<VisualKind> = new Set<VisualKind>([
  'goblin_archer',
  'cultist_mage',
  'undead_knight',
  'gargoyle_sentinel',
  'mire_troll',
  'crystal_toad',
  'bone_heron',
  'blood_worm_swarm',
  'hellfire_lantern',
  'flameskull',
  'boss_dreadlord',
  'tomb_crab',
  'blight_beetle',
  'candle_moth',
  'boss_mummy_lord',
  'mummy_guard',
  'boss_rat_king',
  'sewer_rat',
  'boss_stone_dragon',
  'plague_mosquito',
  'sand_scorpion',
  'reef_crab',
  'anubis_guardian',
  'shade_claw',
  'boss_necromancer',
  'risen_skeleton',
  'boss_forge_giant',
  'gatling_construct',
  'boss_chronophage',
]);

let manifestPromise: Promise<EnemySheetManifest> | null = null;
let loadedManifest: EnemySheetManifest | null = null;
const sheetDefsById = new Map<string, EnemySheetDef>();
const loadedImagesById = new Map<string, HTMLImageElement>();
const sheetLoadPromises = new Map<string, Promise<HTMLImageElement | null>>();

export function hasEnemySpriteSheet(visualKind: VisualKind): boolean {
  return ENEMY_SHEET_VISUAL_KINDS.has(visualKind);
}

export function resolveEnemySheetId(visualKind: VisualKind): string | null {
  return ENEMY_SHEET_VISUAL_KINDS.has(visualKind) ? visualKind : null;
}

export function getEnemyPortraitAssetUrl(visualKind: VisualKind): string | null {
  const sheetId = resolveEnemySheetId(visualKind);
  return sheetId ? `${ENEMY_PORTRAIT_BASE_URL}/${sheetId}_portrait.png` : null;
}

export function loadEnemySheetManifest(): Promise<EnemySheetManifest> {
  if (!manifestPromise) {
    manifestPromise = fetch(ENEMY_MANIFEST_URL).then(async (res) => {
      if (!res.ok) {
        manifestPromise = null;
        throw new Error(`Failed to load enemy sprite manifest (${res.status} ${res.statusText})`);
      }
      const manifest = (await res.json()) as EnemySheetManifest;
      loadedManifest = manifest;
      sheetDefsById.clear();
      for (const s of manifest.sheets) {
        sheetDefsById.set(s.id, s);
      }
      return manifest;
    });
  }
  return manifestPromise;
}

export function getLoadedEnemyManifest(): EnemySheetManifest | null {
  return loadedManifest;
}

export function getEnemySheetDefById(sheetId: string): EnemySheetDef | null {
  return sheetDefsById.get(sheetId) ?? null;
}

export function getLoadedEnemySheetImage(sheetId: string): HTMLImageElement | null {
  return loadedImagesById.get(sheetId) ?? null;
}

export function ensureEnemySheetLoaded(sheetId: string): Promise<HTMLImageElement | null> {
  const ready = loadedImagesById.get(sheetId);
  if (ready) return Promise.resolve(ready);

  const pending = sheetLoadPromises.get(sheetId);
  if (pending) return pending;

  const promise = loadEnemySheetManifest()
    .then(async (manifest) => {
      const def = sheetDefsById.get(sheetId) ?? manifest.sheets.find((s) => s.id === sheetId);
      if (!def) return null;
      const img = await loadSpriteSheetImage(def.imageUrl);
      loadedImagesById.set(sheetId, img);
      return img;
    })
    .catch(() => {
      sheetLoadPromises.delete(sheetId);
      return null;
    });

  sheetLoadPromises.set(sheetId, promise);
  return promise;
}

export function preloadEnemySheetsForVisualKinds(kinds: Iterable<VisualKind>): void {
  const ids = new Set<string>();
  for (const kind of kinds) {
    const id = resolveEnemySheetId(kind);
    if (id) ids.add(id);
  }
  for (const id of ids) {
    void ensureEnemySheetLoaded(id);
  }
}
