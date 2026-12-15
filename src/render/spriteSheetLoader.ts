import type { VisualKind, WeaponVisualKind } from '../sim/types.ts';

export interface SpriteClipPreset {
  id: string;
  label: string;
  frames: number[];
  fps: number;
}

export interface SpriteClipDef {
  id: string;
  label: string;
  row: number;
  allFrames: number[];
  recommendedFrames: number[];
  defaultFps: number;
  loop: 'loop' | 'once';
  note: string;
  presets: SpriteClipPreset[];
}

export interface FrameMetrics {
  width: number;
  height: number;
  feetSpan: number;
}

export type HeroSheetVariant = 'melee' | 'ranged';

export interface SpriteSheetDef {
  id: string;
  classId: string;
  variant: HeroSheetVariant;
  variantLabel: string;
  label: string;
  sourceFile: string;
  imageUrl: string;
  portraitUrl: string;
  referenceHeight: number;
  displayScale: number;
  clips: SpriteClipDef[];
  frameMetrics: FrameMetrics[][];
}

export interface ClassDefaultSheets {
  default: string;
  melee: string;
  ranged: string;
}

export interface SpriteSheetManifest {
  version: number;
  cellWidth: number;
  cellHeight: number;
  cols: number;
  rows: number;
  anchorX: number;
  anchorY: number;
  classDefaults: Record<string, ClassDefaultSheets>;
  sheets: SpriteSheetDef[];
}

export interface FrameNudge {
  dx: number;
  dy: number;
}

export interface RenderCellOptions {
  mirror?: boolean;
  dx?: number;
  dy?: number;
  clear?: boolean;
  alpha?: number;
}

const MANIFEST_URL = './assets/sprites/heroes/hero_sheets.json';
const PORTRAIT_BASE_URL = './assets/sprites/heroes';

export const HERO_SHEET_VISUAL_KINDS = new Set<VisualKind>([
  'barbarian',
  'bard',
  'cleric',
  'druid',
  'fighter',
  'monk',
  'paladin',
  'ranger',
  'rogue',
  'sorcerer',
  'warlock',
  'wizard',
]);

export const HERO_CLASS_SHEET_MAP: Record<string, ClassDefaultSheets> = {
  artificer: { default: 'artificer_hammer', melee: 'artificer_hammer', ranged: 'artificer_crossbow' },
  barbarian: { default: 'barbarian_melee', melee: 'barbarian_melee', ranged: 'barbarian_ranged' },
  bard: { default: 'bard_melee', melee: 'bard_melee', ranged: 'bard_ranged' },
  cleric: { default: 'cleric_melee', melee: 'cleric_melee', ranged: 'cleric_ranged' },
  druid: { default: 'druid_melee', melee: 'druid_melee', ranged: 'druid_ranged' },
  fighter: { default: 'fighter_melee', melee: 'fighter_melee', ranged: 'fighter_ranged' },
  monk: { default: 'monk_melee', melee: 'monk_melee', ranged: 'monk_ranged' },
  paladin: { default: 'paladin_melee', melee: 'paladin_melee', ranged: 'paladin_ranged' },
  ranger: { default: 'ranger_ranged', melee: 'ranger_melee', ranged: 'ranger_ranged' },
  rogue: { default: 'rogue_melee', melee: 'rogue_melee', ranged: 'rogue_ranged' },
  sorcerer: { default: 'sorcerer_staff', melee: 'sorcerer_sword', ranged: 'sorcerer_staff' },
  warlock: { default: 'warlock_blade', melee: 'warlock_blade', ranged: 'warlock_crossbow' },
  wizard: { default: 'wizard_staff', melee: 'wizard_staff', ranged: 'wizard_crossbow' },
};

let manifestPromise: Promise<SpriteSheetManifest> | null = null;
let loadedManifest: SpriteSheetManifest | null = null;
const sheetDefsById = new Map<string, SpriteSheetDef>();
const imagePromiseCache = new Map<string, Promise<HTMLImageElement>>();
const loadedImagesById = new Map<string, HTMLImageElement>();
const sheetLoadPromises = new Map<string, Promise<HTMLImageElement | null>>();

export function hasHeroSpriteSheet(visualKind: VisualKind): boolean {
  return HERO_SHEET_VISUAL_KINDS.has(visualKind);
}

export function resolveHeroSheetId(
  visualKind: VisualKind,
  weaponVisual: WeaponVisualKind = 'default',
  shieldEquipped?: boolean,
): string | null {
  if (!hasHeroSpriteSheet(visualKind)) return null;

  switch (visualKind) {
    case 'ranger': {
      if (
        weaponVisual === 'sword' ||
        weaponVisual === 'dual' ||
        weaponVisual === 'heavy' ||
        weaponVisual === 'polearm' ||
        weaponVisual === 'staff'
      ) {
        return 'ranger_melee';
      }
      return 'ranger_ranged';
    }
    case 'barbarian': {
      if (
        weaponVisual === 'bow' ||
        weaponVisual === 'crossbow' ||
        weaponVisual === 'polearm' ||
        (shieldEquipped === true && weaponVisual !== 'heavy')
      ) {
        return 'barbarian_ranged';
      }
      return 'barbarian_melee';
    }
    case 'sorcerer': {
      if (
        weaponVisual === 'sword' ||
        weaponVisual === 'dual' ||
        weaponVisual === 'heavy' ||
        weaponVisual === 'polearm'
      ) {
        return 'sorcerer_sword';
      }
      return 'sorcerer_staff';
    }
    case 'warlock': {
      if (weaponVisual === 'crossbow' || weaponVisual === 'bow') {
        return 'warlock_crossbow';
      }
      return 'warlock_blade';
    }
    case 'wizard': {
      if (weaponVisual === 'crossbow' || weaponVisual === 'bow') {
        return 'wizard_crossbow';
      }
      return 'wizard_staff';
    }
    case 'bard':
    case 'cleric':
    case 'druid':
    case 'fighter':
    case 'monk':
    case 'paladin':
    case 'rogue': {
      if (weaponVisual === 'bow' || weaponVisual === 'crossbow') {
        return `${visualKind}_ranged`;
      }
      return `${visualKind}_melee`;
    }
    default:
      return null;
  }
}

export function getHeroPortraitAssetUrl(
  visualKind: VisualKind,
  weaponVisual: WeaponVisualKind = 'default',
  shieldEquipped?: boolean,
): string | null {
  const sheetId = resolveHeroSheetId(visualKind, weaponVisual, shieldEquipped);
  return sheetId ? `${PORTRAIT_BASE_URL}/${sheetId}_portrait.png` : null;
}

export function loadHeroSpriteManifest(): Promise<SpriteSheetManifest> {
  if (!manifestPromise) {
    manifestPromise = fetch(MANIFEST_URL).then(async (res) => {
      if (!res.ok) {
        manifestPromise = null;
        throw new Error(`Failed to load sprite manifest (${res.status} ${res.statusText})`);
      }
      const manifest = (await res.json()) as SpriteSheetManifest;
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

export function loadArtificerManifest(): Promise<SpriteSheetManifest> {
  return loadHeroSpriteManifest();
}

export function getLoadedHeroManifest(): SpriteSheetManifest | null {
  return loadedManifest;
}

export function getSheetDefById(sheetId: string): SpriteSheetDef | null {
  return sheetDefsById.get(sheetId) ?? null;
}

export function getLoadedSheetImage(sheetId: string): HTMLImageElement | null {
  return loadedImagesById.get(sheetId) ?? null;
}

export function loadSpriteSheetImage(url: string): Promise<HTMLImageElement> {
  const cached = imagePromiseCache.get(url);
  if (cached) return cached;

  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => {
      imagePromiseCache.delete(url);
      reject(new Error(`Failed to load sprite sheet image: ${url}`));
    };
    img.src = url;
  });

  imagePromiseCache.set(url, promise);
  return promise;
}

export function ensureHeroSheetLoaded(sheetId: string): Promise<HTMLImageElement | null> {
  const ready = loadedImagesById.get(sheetId);
  if (ready) return Promise.resolve(ready);

  const pending = sheetLoadPromises.get(sheetId);
  if (pending) return pending;

  const promise = loadHeroSpriteManifest()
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

export function preloadHeroSheetsForVisualKinds(
  entries: Array<{ visualKind: VisualKind; weaponVisual?: WeaponVisualKind; shieldEquipped?: boolean }>,
): void {
  const ids = new Set<string>();
  for (const entry of entries) {
    const id = resolveHeroSheetId(entry.visualKind, entry.weaponVisual, entry.shieldEquipped);
    if (id) ids.add(id);
  }
  for (const id of ids) {
    void ensureHeroSheetLoaded(id);
  }
}

export function renderSpriteCellToCanvas(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cellW: number,
  cellH: number,
  row: number,
  col: number,
  opts: RenderCellOptions = {},
): void {
  const destW = ctx.canvas.width;
  const destH = ctx.canvas.height;
  const mirror = Boolean(opts.mirror);
  const dx = opts.dx ?? 0;
  const dy = opts.dy ?? 0;
  const clear = opts.clear !== false;
  const alpha = opts.alpha ?? 1;

  if (clear) {
    ctx.clearRect(0, 0, destW, destH);
  }

  const sx = col * cellW;
  const sy = row * cellH;
  const scaleX = destW / cellW;
  const scaleY = destH / cellH;

  ctx.save();
  ctx.globalAlpha = alpha;
  if (mirror) {
    // Flip around horizontal center (anchorX = cellW / 2), keeping local dx intuitive & symmetric
    ctx.translate(destW, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(
    img,
    sx,
    sy,
    cellW,
    cellH,
    dx * scaleX,
    dy * scaleY,
    destW,
    destH,
  );
  ctx.restore();
}
