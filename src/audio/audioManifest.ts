import { DISCOVERED_AUDIO_FILES, type DiscoveredAudioFile } from 'virtual:audio-manifest';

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
  | 'boss'
  | 'loot'
  | 'equip'
  | 'event'
  | 'npc'
  | 'campfire';

/** Canonical logical music channel names */
export type MusicChannelId =
  | 'music:title'
  | 'music:map'
  | 'music:combat'
  | 'music:boss'
  | 'music:camp_town'
  | 'music:event'
  | 'music:npc';

/** Backwards-compatible shorthand aliases + canonical music channel IDs */
export type MusicTrackId =
  | MusicChannelId
  | 'title'
  | 'map'
  | 'combat'
  | 'boss'
  | 'camp_town'
  | 'campfire'
  | 'tavern'
  | 'waystation'
  | 'event'
  | 'npc'
  | 'none';

export type LogicalAudioChannel =
  | MusicChannelId
  | `sfx:${SfxId}`
  | 'ambient:fire';

export interface DiscoveredAudioResolution {
  relPath: string;
  url: string;
  normalizedStem: string;
  channel: LogicalAudioChannel | 'unmatched';
  reason: 'explicit-path' | 'explicit-name' | 'filename-heuristic' | 'folder-heuristic' | 'none';
}

export interface ResolvedAudioRouting {
  music: Record<MusicChannelId, string[]>;
  sfx: Record<SfxId, string[]>;
  ambientFire: string[];
  resolutions: DiscoveredAudioResolution[];
  totalFiles: number;
}

/**
 * Explicit override / pinning map checked BEFORE all keyword or folder heuristics.
 * Keys may be EITHER:
 *   1. Exact relative path under `public/assets/audio/` (case-insensitive, forward slashes), e.g.:
 *      'world/sound effects/map_theme.wav': 'music:map'
 *      'music/title theme/first_light_particles.wav': 'music:title'
 *   2. Exact normalized filename stem (ignoring extension, spaces/hyphens/underscores unified), e.g.:
 *      'map theme': 'music:map'
 *      'battle theme': 'music:combat'
 */
export const EXPLICIT_AUDIO_ROUTES: Record<string, LogicalAudioChannel> = {
  // Title music
  'music/title theme/first_light_particles.wav': 'music:title',
  'first light particles': 'music:title',
  'title theme': 'music:title',
  'main title': 'music:title',
  'main menu theme': 'music:title',

  // Map / overworld music (wins even if placed inside "world/sound effects/" or "misc/")
  'map theme': 'music:map',
  'world map': 'music:map',
  'act map': 'music:map',
  'act 1 map': 'music:map',
  'overworld': 'music:map',
  'overworld theme': 'music:map',
  'exploration': 'music:map',
  'exploration theme': 'music:map',

  // Combat & Boss music
  'battle theme': 'music:combat',
  'battle music': 'music:combat',
  'combat theme': 'music:combat',
  'combat music': 'music:combat',
  'fight theme': 'music:combat',
  'fight music': 'music:combat',
  'encounter music': 'music:combat',
  'encounter theme': 'music:combat',
  'boss theme': 'music:boss',
  'boss music': 'music:boss',
  'boss battle': 'music:boss',
  'boss fight': 'music:boss',

  // Campfire / Town Waystation / Tavern music
  'camp theme': 'music:camp_town',
  'campfire theme': 'music:camp_town',
  'town theme': 'music:camp_town',
  'tavern theme': 'music:camp_town',
  'waystation theme': 'music:camp_town',
  'outpost theme': 'music:camp_town',
  'camp town': 'music:camp_town',

  // Event & Patron / NPC music
  'event theme': 'music:event',
  'event music': 'music:event',
  'altar theme': 'music:npc',
  'blessing theme': 'music:npc',
  'patron theme': 'music:npc',
  'god theme': 'music:npc',
};

/** Normalize filenames or folder segments into lowercase space-separated words. */
export function normalizeAudioName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/[_\-./\\]+/g, ' ')
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Normalize a relative path under public/assets/audio/ for exact override lookups. */
export function normalizeAudioRelPath(relPath: string): string {
  return relPath.replace(/\\/g, '/').replace(/^\/+/, '').toLowerCase().trim();
}

/** Map shorthand track IDs onto canonical music channels. */
export function toMusicChannel(track: MusicTrackId): MusicChannelId | null {
  switch (track) {
    case 'none':
      return null;
    case 'title':
    case 'music:title':
      return 'music:title';
    case 'map':
    case 'music:map':
      return 'music:map';
    case 'combat':
    case 'music:combat':
      return 'music:combat';
    case 'boss':
    case 'music:boss':
      return 'music:boss';
    case 'camp_town':
    case 'campfire':
    case 'tavern':
    case 'waystation':
    case 'music:camp_town':
      return 'music:camp_town';
    case 'event':
    case 'music:event':
      return 'music:event';
    case 'npc':
    case 'music:npc':
      return 'music:npc';
    default:
      return null;
  }
}

function hasAnyPhrase(text: string, phrases: string[]): boolean {
  for (const p of phrases) {
    if (text === p || text.includes(p)) return true;
  }
  return false;
}

function hasAnyWord(words: Set<string>, targets: string[]): boolean {
  for (const t of targets) {
    if (words.has(t)) return true;
  }
  return false;
}

const MUSIC_STRONG_WORDS = [
  'theme',
  'music',
  'bgm',
  'ost',
  'loop',
  'track',
  'song',
  'overture',
  'prelude',
  'suite',
  'ballad',
  'lullaby',
  'hymn',
  'ambience',
  'particles',
];

/** Comprehensive SFX token guard so short/generic words in SFX never hijack music channels. */
const SFX_GUARD_WORDS = [
  'sfx',
  'fx',
  'hit',
  'slash',
  'swing',
  'stab',
  'strike',
  'cleave',
  'impact',
  'punch',
  'sword',
  'axe',
  'dagger',
  'mace',
  'spear',
  'bow',
  'arrow',
  'shield',
  'armor',
  'weapon',
  'click',
  'hover',
  'blip',
  'beep',
  'tap',
  'tick',
  'button',
  'confirm',
  'cancel',
  'coin',
  'coins',
  'gold',
  'chest',
  'loot',
  'pickup',
  'drop',
  'equip',
  'unequip',
  'dice',
  'die',
  'd20',
  'roll',
  'reroll',
  'miss',
  'whoosh',
  'woosh',
  'whiff',
  'dodge',
  'parry',
  'block',
  'clank',
  'heal',
  'cure',
  'potion',
  'cast',
  'fireball',
  'bolt',
  'crit',
  'critical',
  'fumble',
  'fail',
  'nat1',
  'nat20',
  'shatter',
  'break',
  'crack',
  'smash',
  'roar',
  'growl',
  'grunt',
  'stomp',
  'slam',
  'horn',
  'step',
  'footstep',
  'door',
  'page',
  'scroll',
  'paper',
  'open',
  'close',
  'chime',
  'bell',
  'fanfare',
  'crackle',
  'whisper',
  'voice',
  'greet',
];

interface MusicRule {
  channel: MusicChannelId;
  /** High-priority explicit normalized filename phrases (always win over folder). */
  filenameStrong: string[];
  /** Secondary filename cues (only win when paired with music indicator or non-SFX context). */
  filenameWords: string[];
  /** Folder hints (used ONLY when filename does not look like SFX). */
  folderHints: string[];
}

const MUSIC_RULES: MusicRule[] = [
  {
    channel: 'music:map',
    filenameStrong: [
      'map theme',
      'world map',
      'act map',
      'overworld',
      'exploration',
      'travel theme',
      'road theme',
      'journey theme',
      'borderlands',
      'map music',
    ],
    filenameWords: ['map', 'overworld', 'exploration', 'journey', 'travel', 'atlas'],
    folderHints: ['world', 'map'],
  },
  {
    channel: 'music:boss',
    filenameStrong: [
      'boss theme',
      'boss music',
      'boss battle',
      'boss fight',
      'war chief',
      'final battle',
      'final boss',
    ],
    filenameWords: ['boss'],
    folderHints: ['boss'],
  },
  {
    channel: 'music:combat',
    filenameStrong: [
      'battle theme',
      'battle music',
      'combat theme',
      'combat music',
      'fight theme',
      'fight music',
      'encounter music',
      'encounter theme',
      'skirmish theme',
      'war drums',
    ],
    filenameWords: ['battle', 'combat', 'fight', 'skirmish', 'encounter', 'clash'],
    folderHints: ['combat', 'battle'],
  },
  {
    channel: 'music:title',
    filenameStrong: [
      'title theme',
      'title music',
      'main title',
      'main menu',
      'menu theme',
      'first light',
      'overture',
    ],
    filenameWords: ['title', 'intro', 'opening'],
    folderHints: ['title menu', 'title theme', 'title', 'main menu'],
  },
  {
    channel: 'music:camp_town',
    filenameStrong: [
      'camp theme',
      'campfire theme',
      'camp music',
      'rest theme',
      'town theme',
      'town music',
      'tavern theme',
      'tavern music',
      'waystation',
      'outpost theme',
      'village theme',
      'inn theme',
      'hearth theme',
      'safe haven',
    ],
    filenameWords: ['campfire', 'camp', 'tavern', 'town', 'waystation', 'outpost', 'village', 'inn', 'hearth', 'lute', 'bard'],
    folderHints: ['camp', 'campfire', 'tavern', 'town', 'waystation', 'outpost'],
  },
  {
    channel: 'music:event',
    filenameStrong: ['event theme', 'event music', 'mystery theme', 'chronicle theme', 'shrine theme'],
    filenameWords: ['event', 'mystery', 'ruins', 'chronicle'],
    folderHints: ['event', 'events'],
  },
  {
    channel: 'music:npc',
    filenameStrong: ['god theme', 'blessing theme', 'altar theme', 'patron theme', 'npc theme', 'sanctuary theme'],
    filenameWords: ['god', 'patron', 'deity', 'blessing', 'altar', 'sanctuary', 'divine', 'visitation'],
    folderHints: ['npc', 'altar', 'blessing'],
  },
];

interface SfxRule {
  id: SfxId;
  filenameStrong: string[];
  filenameWords: string[];
  folderHints: string[];
}

const SFX_RULES: SfxRule[] = [
  {
    id: 'sword',
    filenameStrong: ['sword hit', 'blade hit', 'weapon hit', 'melee hit', 'sword slash', 'axe hit', 'dagger hit'],
    filenameWords: ['sword', 'slash', 'blade', 'strike', 'hit', 'stab', 'cleave', 'impact', 'weapon', 'attack', 'punch', 'arrow', 'bow', 'axe', 'mace', 'spear', 'dagger'],
    folderHints: ['combat'],
  },
  {
    id: 'miss',
    filenameStrong: ['swing miss', 'attack miss', 'whiff', 'dodge'],
    filenameWords: ['miss', 'whoosh', 'woosh', 'whiff', 'dodge', 'parry', 'block', 'clank'],
    folderHints: ['combat'],
  },
  {
    id: 'spell',
    filenameStrong: ['spell cast', 'magic cast', 'arcane cast', 'fireball'],
    filenameWords: ['spell', 'magic', 'cast', 'fireball', 'arcane', 'bolt', 'lightning', 'blast', 'flame', 'wand'],
    folderHints: ['combat'],
  },
  {
    id: 'heal',
    filenameStrong: ['heal spell', 'cure wounds', 'potion drink', 'restored'],
    filenameWords: ['heal', 'cure', 'mend', 'potion', 'restore', 'holy', 'radiant'],
    folderHints: ['combat', 'inventory'],
  },
  {
    id: 'nat20',
    filenameStrong: ['nat 20', 'nat20', 'critical hit', 'level up', 'victory fanfare'],
    filenameWords: ['crit', 'critical', 'nat20', 'triumph', 'fanfare', 'success', 'levelup'],
    folderHints: ['combat', 'event', 'misc'],
  },
  {
    id: 'nat1',
    filenameStrong: ['nat 1', 'nat1', 'critical miss', 'fumble'],
    filenameWords: ['fumble', 'nat1', 'fail', 'error', 'blunder', 'curse', 'doom'],
    folderHints: ['combat', 'event', 'misc'],
  },
  {
    id: 'shatter',
    filenameStrong: ['concentration break', 'glass break', 'shield break'],
    filenameWords: ['shatter', 'break', 'crack', 'smash', 'glass'],
    folderHints: ['combat'],
  },
  {
    id: 'boss',
    filenameStrong: ['boss roar', 'war cry', 'war horn', 'dragon roar', 'telegraph'],
    filenameWords: ['roar', 'horn', 'growl', 'stomp', 'warhorn', 'slam', 'thunder'],
    folderHints: ['combat'],
  },
  {
    id: 'dice',
    filenameStrong: ['dice roll', 'd20 roll', 'reroll'],
    filenameWords: ['dice', 'die', 'd20', 'roll', 'reroll', 'clatter'],
    folderHints: ['misc', 'interface'],
  },
  {
    id: 'blip',
    filenameStrong: ['ui hover', 'menu hover', 'button hover', 'tab switch', 'page turn'],
    filenameWords: ['blip', 'hover', 'tick', 'cursor', 'select', 'tab', 'page', 'scroll', 'paper', 'click', 'tap'],
    folderHints: ['interface'],
  },
  {
    id: 'confirm',
    filenameStrong: ['ui confirm', 'menu confirm', 'button click', 'wax seal', 'stamp'],
    filenameWords: ['confirm', 'accept', 'ok', 'submit', 'seal', 'stamp', 'embark', 'button'],
    folderHints: ['interface'],
  },
  {
    id: 'equip',
    filenameStrong: ['equip item', 'armor equip', 'weapon equip', 'unequip', 'pack'],
    filenameWords: ['equip', 'unequip', 'armor', 'leather', 'cloth', 'bag', 'pack', 'inventory', 'sheath', 'unsheath'],
    folderHints: ['inventory'],
  },
  {
    id: 'loot',
    filenameStrong: ['gold coin', 'coin drop', 'chest open', 'loot pickup', 'treasure'],
    filenameWords: ['gold', 'coin', 'coins', 'loot', 'treasure', 'chest', 'pickup', 'buy', 'sell', 'shop'],
    folderHints: ['inventory', 'misc'],
  },
  {
    id: 'event',
    filenameStrong: ['event cue', 'mystery chime', 'journal open', 'quest'],
    filenameWords: ['journal', 'quest', 'omen', 'whisper', 'bell', 'chime'],
    folderHints: ['event'],
  },
  {
    id: 'npc',
    filenameStrong: ['npc greet', 'patron voice', 'altar chime', 'shrine'],
    filenameWords: ['npc', 'voice', 'greet', 'merchant', 'innkeeper', 'bartender', 'chant'],
    folderHints: ['npc'],
  },
  {
    id: 'campfire',
    filenameStrong: ['campfire crackle', 'fire crackle', 'rest chime'],
    filenameWords: ['fire', 'crackle', 'flame', 'ember'],
    folderHints: ['world'],
  },
];

function lookupExplicitOverride(
  file: DiscoveredAudioFile,
  overrides: Record<string, LogicalAudioChannel>,
): { channel: LogicalAudioChannel; reason: 'explicit-path' | 'explicit-name' } | null {
  const normRel = normalizeAudioRelPath(file.relPath);
  const normRelNoExt = normRel.replace(/\.[a-z0-9]+$/i, '');
  const normStem = normalizeAudioName(file.stem);

  for (const [rawKey, channel] of Object.entries(overrides)) {
    const keyPath = normalizeAudioRelPath(rawKey);
    if (keyPath === normRel || keyPath === normRelNoExt) {
      return { channel, reason: 'explicit-path' };
    }
  }
  for (const [rawKey, channel] of Object.entries(overrides)) {
    // Only treat keys without '/' as filename-stem overrides
    if (rawKey.includes('/') || rawKey.includes('\\')) continue;
    if (normalizeAudioName(rawKey) === normStem) {
      return { channel, reason: 'explicit-name' };
    }
  }
  return null;
}

function scoreMusicMatch(
  file: DiscoveredAudioFile,
  rule: MusicRule,
): { score: number; viaFolderOnly: boolean } {
  const normName = normalizeAudioName(file.stem);
  const nameWords = new Set(normName.split(' ').filter(Boolean));
  const normPath = normalizeAudioName(file.folders.join(' '));
  const pathWords = new Set(normPath.split(' ').filter(Boolean));

  const hasMusicCueWord = hasAnyWord(nameWords, MUSIC_STRONG_WORDS);
  const hasSfxGuardWord = hasAnyWord(nameWords, SFX_GUARD_WORDS);
  const inMusicFolder =
    pathWords.has('music') ||
    normPath.includes('title theme') ||
    normPath.includes('title menu');
  const inSfxFolder = normPath.includes('sound effects') || pathWords.has('sfx');

  // 1. Primary: Strong explicit music phrase in filename (wins even inside "world/sound effects/")
  if (hasAnyPhrase(normName, rule.filenameStrong)) {
    if (hasSfxGuardWord && !hasMusicCueWord) {
      // e.g. "overworld_footstep.wav" shouldn't beat SFX guard unless it says theme/music/loop
      return { score: 0, viaFolderOnly: false };
    }
    let score = 150;
    if (hasMusicCueWord) score += 25;
    if (hasAnyPhrase(normPath, rule.folderHints)) score += 15;
    return { score, viaFolderOnly: false };
  }

  // Never let an SFX-looking filename hijack music via weak keywords or folder names
  if (hasSfxGuardWord && !hasMusicCueWord) {
    return { score: 0, viaFolderOnly: false };
  }

  // 2. Secondary filename word match (requires music cue word OR music folder OR non-SFX folder)
  if (hasAnyWord(nameWords, rule.filenameWords)) {
    if (hasMusicCueWord) {
      return { score: 115 + (hasAnyPhrase(normPath, rule.folderHints) ? 15 : 0), viaFolderOnly: false };
    }
    if (!inSfxFolder && (inMusicFolder || hasAnyPhrase(normPath, rule.folderHints))) {
      return { score: 85, viaFolderOnly: false };
    }
    // Single bare word like "battle.mp3" or "map.ogg" with no SFX words & outside SFX folder
    if (!inSfxFolder && nameWords.size <= 2) {
      return { score: 75, viaFolderOnly: false };
    }
  }

  // 3. Tertiary: Folder hint ONLY when track is clearly music (e.g. "first_light_particles.wav" in "music/title theme/")
  const folderMatches = hasAnyPhrase(normPath, rule.folderHints);
  if (folderMatches && !inSfxFolder) {
    if (inMusicFolder || hasMusicCueWord) {
      return { score: 60, viaFolderOnly: true };
    }
  }

  return { score: 0, viaFolderOnly: false };
}

function scoreSfxMatch(
  file: DiscoveredAudioFile,
  rule: SfxRule,
): { score: number; viaFolderOnly: boolean } {
  const normName = normalizeAudioName(file.stem);
  const nameWords = new Set(normName.split(' ').filter(Boolean));
  const normPath = normalizeAudioName(file.folders.join(' '));
  const pathWords = new Set(normPath.split(' ').filter(Boolean));

  // Do not route clear music loops to one-shot SFX
  if (
    hasAnyWord(nameWords, ['theme', 'bgm', 'ost', 'music', 'overture', 'song']) ||
    pathWords.has('music')
  ) {
    return { score: 0, viaFolderOnly: false };
  }

  let score = 0;
  let viaFolderOnly = false;
  if (hasAnyPhrase(normName, rule.filenameStrong)) {
    score += 110;
  } else if (hasAnyWord(nameWords, rule.filenameWords)) {
    score += 75;
  }

  if (hasAnyPhrase(normPath, rule.folderHints)) {
    if (score > 0) {
      score += 18;
    } else {
      score += 28;
      viaFolderOnly = true;
    }
  }

  return { score, viaFolderOnly };
}

export function buildAudioRouting(
  files: DiscoveredAudioFile[] = DISCOVERED_AUDIO_FILES,
  overrides: Record<string, LogicalAudioChannel> = EXPLICIT_AUDIO_ROUTES,
): ResolvedAudioRouting {
  const music: Record<MusicChannelId, string[]> = {
    'music:title': [],
    'music:map': [],
    'music:combat': [],
    'music:boss': [],
    'music:camp_town': [],
    'music:event': [],
    'music:npc': [],
  };
  const sfx: Record<SfxId, string[]> = {
    dice: [],
    sword: [],
    miss: [],
    spell: [],
    nat20: [],
    nat1: [],
    heal: [],
    shatter: [],
    blip: [],
    confirm: [],
    boss: [],
    loot: [],
    equip: [],
    event: [],
    npc: [],
    campfire: [],
  };
  const ambientFire: string[] = [];
  const resolutions: DiscoveredAudioResolution[] = [];

  for (const file of files) {
    const normStem = normalizeAudioName(file.stem);

    // STEP 1: Check EXPLICIT_AUDIO_ROUTES first (exact path OR exact normalized filename)
    const explicit = lookupExplicitOverride(file, overrides);
    if (explicit) {
      const ch = explicit.channel;
      if (ch === 'ambient:fire') {
        ambientFire.push(file.url);
      } else if (ch.startsWith('music:')) {
        // Explicit pins go to the FRONT of the channel list so they always win
        music[ch as MusicChannelId].unshift(file.url);
      } else if (ch.startsWith('sfx:')) {
        const sfxId = ch.slice(4) as SfxId;
        if (sfx[sfxId]) sfx[sfxId].unshift(file.url);
      }
      resolutions.push({
        relPath: file.relPath,
        url: file.url,
        normalizedStem: normStem,
        channel: ch,
        reason: explicit.reason,
      });
      continue;
    }

    // STEP 2: Ambient fire loop detection
    if (
      (normStem.includes('fire') || normStem.includes('campfire') || normStem.includes('hearth')) &&
      (normStem.includes('ambient') || normStem.includes('loop') || normStem.includes('crackle'))
    ) {
      ambientFire.push(file.url);
      resolutions.push({
        relPath: file.relPath,
        url: file.url,
        normalizedStem: normStem,
        channel: 'ambient:fire',
        reason: 'filename-heuristic',
      });
      continue;
    }

    // STEP 3: Smarter music heuristic matching (map & battle cues prioritized, SFX guarded)
    let bestMusic: MusicChannelId | null = null;
    let bestMusicScore = 54;
    let bestMusicFolderOnly = false;
    for (const rule of MUSIC_RULES) {
      const res = scoreMusicMatch(file, rule);
      if (res.score > bestMusicScore) {
        bestMusicScore = res.score;
        bestMusic = rule.channel;
        bestMusicFolderOnly = res.viaFolderOnly;
      }
    }
    if (bestMusic) {
      music[bestMusic].push(file.url);
      resolutions.push({
        relPath: file.relPath,
        url: file.url,
        normalizedStem: normStem,
        channel: bestMusic,
        reason: bestMusicFolderOnly ? 'folder-heuristic' : 'filename-heuristic',
      });
      continue;
    }

    // STEP 4: SFX heuristic matching
    let bestSfx: SfxId | null = null;
    let bestSfxScore = 24;
    let bestSfxFolderOnly = false;
    for (const rule of SFX_RULES) {
      const res = scoreSfxMatch(file, rule);
      if (res.score > bestSfxScore) {
        bestSfxScore = res.score;
        bestSfx = rule.id;
        bestSfxFolderOnly = res.viaFolderOnly;
      }
    }
    if (bestSfx) {
      sfx[bestSfx].push(file.url);
      resolutions.push({
        relPath: file.relPath,
        url: file.url,
        normalizedStem: normStem,
        channel: `sfx:${bestSfx}`,
        reason: bestSfxFolderOnly ? 'folder-heuristic' : 'filename-heuristic',
      });
      continue;
    }

    resolutions.push({
      relPath: file.relPath,
      url: file.url,
      normalizedStem: normStem,
      channel: 'unmatched',
      reason: 'none',
    });
  }

  // Dedicated Boss falls back to Combat music when no dedicated boss track exists
  if (music['music:boss'].length === 0 && music['music:combat'].length > 0) {
    music['music:boss'].push(...music['music:combat']);
  }
  // Camp/Town falls back to Map music only if no dedicated camp/town track exists
  if (music['music:camp_town'].length === 0 && music['music:map'].length > 0) {
    music['music:camp_town'].push(...music['music:map']);
  }
  // Event falls back to Map music if no dedicated event track exists
  if (music['music:event'].length === 0 && music['music:map'].length > 0) {
    music['music:event'].push(...music['music:map']);
  }
  // NPC/Altar falls back to Event or Camp/Town if no dedicated NPC track exists
  if (music['music:npc'].length === 0) {
    music['music:npc'].push(...music['music:event'], ...music['music:camp_town']);
  }

  return {
    music,
    sfx,
    ambientFire,
    resolutions,
    totalFiles: files.length,
  };
}
