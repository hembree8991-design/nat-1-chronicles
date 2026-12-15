export type SpellVfxPlacement =
  | 'target_center'
  | 'target_grounded'
  | 'beam_span'
  | 'aoe_grounded'
  | 'aoe_center'
  | 'aoe_ground_flat'
  | 'projectile_impact'
  | 'phased';

export interface SpellVfxPhase {
  frames: number[];
  duration?: number;
  fps?: number;
  speed?: number;
  minDuration?: number;
  maxDuration?: number;
  tStart: number;
  tEnd: number;
  yStartOffset?: number;
  yEndOffset?: number;
  arcHeight?: number;
  scaleStart?: number;
  scaleEnd?: number;
  orient?: 'none' | 'flip_x' | 'aim' | 'beam';
  pulseAmp?: number;
  bobAmp?: number;
  groundAnchor?: boolean;
  impactRing?: boolean;
  fadeOut?: boolean;
}

export interface SpellVfxDef {
  id: string;
  name: string;
  sourceFolder: string;
  imageUrl: string;
  frameCount: number;
  totalRawFrames: number;
  cellWidth: number;
  cellHeight: number;
  defaultFps: number;
  placement: SpellVfxPlacement;
  worldScale: number;
  groundAnchor: boolean;
  flatOnGround: boolean;
  tintColor: string;
  note: string;
  flipTowardsTarget?: boolean;
  phases?: SpellVfxPhase[];
}

export interface SpellVfxManifest {
  version: number;
  cellWidth: number;
  cellHeight: number;
  spells: SpellVfxDef[];
}

const SPELL_VFX_MANIFEST_URL = './assets/sprites/spells/spell_vfx.json';

/** Spell ids that reuse another spell's VFX strip (mirrors scripts/sliceSpellVfx.py). */
export const SPELL_VFX_ALIASES: Readonly<Record<string, string>> = {
  shaman_sacred_flame: 'sacred_flame',
  shaman_bless: 'bless',
  shaman_healing_word: 'healing_word',
};

export function resolveSpellVfxId(spellId: string): string {
  return SPELL_VFX_ALIASES[spellId] ?? spellId;
}

let manifestPromise: Promise<SpellVfxManifest> | null = null;
let loadedManifest: SpellVfxManifest | null = null;
const spellDefsById = new Map<string, SpellVfxDef>();
const imagePromiseCache = new Map<string, Promise<HTMLImageElement>>();
const loadedImagesById = new Map<string, HTMLImageElement>();
const spellLoadPromises = new Map<string, Promise<HTMLImageElement | null>>();

export function loadSpellVfxManifest(): Promise<SpellVfxManifest> {
  if (!manifestPromise) {
    manifestPromise = fetch(SPELL_VFX_MANIFEST_URL).then(async (res) => {
      if (!res.ok) {
        manifestPromise = null;
        throw new Error(`Failed to load spell VFX manifest (${res.status} ${res.statusText})`);
      }
      const manifest = (await res.json()) as SpellVfxManifest;
      loadedManifest = manifest;
      spellDefsById.clear();
      for (const s of manifest.spells) {
        spellDefsById.set(s.id, s);
      }
      return manifest;
    });
  }
  return manifestPromise;
}

export function getLoadedSpellVfxManifest(): SpellVfxManifest | null {
  return loadedManifest;
}

export function getSpellVfxDef(spellId: string): SpellVfxDef | null {
  return spellDefsById.get(resolveSpellVfxId(spellId)) ?? null;
}

export function getLoadedSpellVfxImage(spellId: string): HTMLImageElement | null {
  return loadedImagesById.get(resolveSpellVfxId(spellId)) ?? null;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  const cached = imagePromiseCache.get(url);
  if (cached) return cached;

  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => {
      imagePromiseCache.delete(url);
      reject(new Error(`Failed to load spell VFX image: ${url}`));
    };
    img.src = url;
  });

  imagePromiseCache.set(url, promise);
  return promise;
}

export function ensureSpellVfxLoaded(spellId: string): Promise<HTMLImageElement | null> {
  const canonicalId = resolveSpellVfxId(spellId);
  const ready = loadedImagesById.get(canonicalId);
  if (ready) return Promise.resolve(ready);

  const pending = spellLoadPromises.get(canonicalId);
  if (pending) return pending;

  const promise = loadSpellVfxManifest()
    .then(async (manifest) => {
      const def = spellDefsById.get(canonicalId) ?? manifest.spells.find((s) => s.id === canonicalId);
      if (!def) return null;
      const img = await loadImage(def.imageUrl);
      loadedImagesById.set(canonicalId, img);
      return img;
    })
    .catch(() => {
      spellLoadPromises.delete(canonicalId);
      return null;
    });

  spellLoadPromises.set(canonicalId, promise);
  return promise;
}

export function preloadSpellVfxForIds(spellIds: Iterable<string>): void {
  const unique = new Set<string>();
  for (const sid of spellIds) {
    if (sid) unique.add(resolveSpellVfxId(sid));
  }
  if (unique.size === 0) return;

  void loadSpellVfxManifest()
    .then(() => {
      for (const sid of unique) {
        if (spellDefsById.has(sid)) {
          void ensureSpellVfxLoaded(sid);
        }
      }
    })
    .catch(() => {
      // Non-fatal
    });
}
