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
  plague_howl: 'stinking_cloud',
  dark_bolt: 'eldritch_blast',
  cult_blight: 'blight',
  cult_command: 'command',
  hellfire_bolt: 'eldritch_blast',
  abyssal_blight: 'hunger_of_hadar',
  skull_fire_ray: 'fire_bolt',
  skull_fireball: 'fireball',
  lantern_ember: 'scorching_ray',
  lantern_flare: 'flame_strike',
  cinder_dust: 'faerie_fire',
  wax_bolt: 'fire_bolt',
  psychic_croak: 'synaptic_static',
  caustic_spray: 'acid_arrow',
  necrotic_bolt: 'chill_touch',
  dread_wave: 'circle_of_death',
  hellfire_cleave: 'flame_strike',
  sovereign_bolt: 'eldritch_blast',
  necromancer_bolt: 'chill_touch',
  plague_vermin_swarm: 'stinking_cloud',
  rat_king_plague_orb: 'acid_arrow',
  rat_king_sweep: 'blade_barrier',
  pharaoh_khopesh: 'mummy_khopesh_slash',
  chill_touch_bolt: 'chill_touch',
  rift_bolt: 'eldritch_blast',
  cinder_bolt: 'fire_bolt',
  lantern_blaze: 'flame_strike',
  skull_orbit_flare: 'fireball',
  tallow_cinder_lash: 'scorching_ray',
  umbral_moth_dust: 'hunger_of_hadar',
  caustic_bile_spray: 'caustic_brew',
  corrosive_spit: 'acid_arrow',
  bone_shell_slam: 'shatter',
  rival_warlock_eldritch: 'eldritch_blast',
  soul_harvest_nova: 'circle_of_death',
  grave_cleave: 'circle_of_death',
  abyssal_cataclysm: 'flame_strike',
  meteor_rupture: 'fireball',
  awaken_dynasty: 'mummy_tomb_burst',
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
