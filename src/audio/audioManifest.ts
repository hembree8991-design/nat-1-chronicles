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

export type MusicTrackId =
  | 'title'
  | 'map'
  | 'tavern'
  | 'campfire'
  | 'waystation'
  | 'combat'
  | 'boss'
  | 'event'
  | 'npc'
  | 'none';

export interface ResolvedAudioRouting {
  music: Record<Exclude<MusicTrackId, 'none'>, string[]>;
  sfx: Record<SfxId, string[]>;
  ambientFire: string[];
  totalFiles: number;
}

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

interface MusicRule {
  track: Exclude<MusicTrackId, 'none'>;
  /** High-priority normalized filename phrases/keywords (checked FIRST regardless of folder). */
  filenameStrong: string[];
  filenameWords: string[];
  /** Secondary folder context hints used when filename is generic (e.g., "first_light_particles.wav"). */
  folderHints: string[];
}

const MUSIC_RULES: MusicRule[] = [
  {
    track: 'title',
    filenameStrong: ['title theme', 'main title', 'main menu', 'menu theme', 'first light', 'overture'],
    filenameWords: ['title', 'intro', 'opening'],
    folderHints: ['title menu', 'title theme', 'title', 'main menu'],
  },
  {
    track: 'map',
    filenameStrong: ['map theme', 'world map', 'overworld', 'act map', 'travel theme', 'road theme', 'borderlands'],
    filenameWords: ['map', 'overworld', 'journey', 'travel', 'atlas'],
    folderHints: ['world', 'map'],
  },
  {
    track: 'boss',
    filenameStrong: ['boss theme', 'boss battle', 'boss fight', 'war chief', 'final battle'],
    filenameWords: ['boss'],
    folderHints: ['boss'],
  },
  {
    track: 'combat',
    filenameStrong: ['combat theme', 'battle theme', 'fight theme', 'skirmish', 'encounter theme', 'war drums'],
    filenameWords: ['combat', 'battle', 'fight', 'skirmish', 'clash'],
    folderHints: ['combat', 'battle'],
  },
  {
    track: 'campfire',
    filenameStrong: ['campfire theme', 'camp theme', 'rest theme', 'hearth theme', 'lullaby', 'night camp'],
    filenameWords: ['campfire', 'camp', 'rest', 'hearth'],
    folderHints: ['campfire', 'camp'],
  },
  {
    track: 'tavern',
    filenameStrong: ['tavern theme', 'inn theme', 'pub theme', 'mead hall', 'draft theme'],
    filenameWords: ['tavern', 'inn', 'bard', 'lute'],
    folderHints: ['tavern', 'inn'],
  },
  {
    track: 'waystation',
    filenameStrong: ['town theme', 'waystation', 'outpost theme', 'village theme', 'shop theme', 'merchant theme'],
    filenameWords: ['town', 'village', 'outpost', 'waystation', 'guild', 'market', 'shop'],
    folderHints: ['town', 'waystation', 'outpost', 'shop'],
  },
  {
    track: 'event',
    filenameStrong: ['event theme', 'mystery theme', 'chronicle', 'encounter music'],
    filenameWords: ['event', 'mystery', 'shrine', 'ruins'],
    folderHints: ['event', 'events'],
  },
  {
    track: 'npc',
    filenameStrong: ['god theme', 'blessing theme', 'altar theme', 'patron theme', 'deity', 'npc theme', 'sanctuary'],
    filenameWords: ['god', 'patron', 'deity', 'blessing', 'altar', 'sanctuary', 'divine', 'visitation'],
    folderHints: ['npc', 'altar', 'blessing'],
  },
];

const MUSIC_INDICATOR_WORDS = ['theme', 'music', 'bgm', 'loop', 'track', 'song', 'ost', 'ambience', 'ambient', 'suite', 'prelude', 'overture', 'particles'];
const SFX_INDICATOR_WORDS = ['sfx', 'hit', 'slash', 'swing', 'click', 'hover', 'blip', 'beep', 'coin', 'dice', 'roll', 'miss', 'whoosh', 'heal', 'cast', 'fireball', 'crit', 'fumble', 'equip', 'drop', 'shatter', 'roar', 'grunt', 'step', 'footstep', 'door', 'page', 'scroll', 'button', 'confirm', 'cancel', 'pickup', 'open', 'close', 'chime', 'bell', 'fanfare', 'victory', 'defeat'];

interface SfxRule {
  id: SfxId;
  filenameStrong: string[];
  filenameWords: string[];
  folderHints: string[];
}

const SFX_RULES: SfxRule[] = [
  {
    id: 'sword',
    filenameStrong: ['sword hit', 'blade hit', 'weapon hit', 'melee hit', 'sword slash', 'axe hit', 'dagger'],
    filenameWords: ['sword', 'slash', 'blade', 'strike', 'hit', 'stab', 'cleave', 'impact', 'weapon', 'attack', 'punch', 'arrow', 'bow'],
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
    filenameStrong: ['spell cast', 'magic cast', 'arcane', 'fireball'],
    filenameWords: ['spell', 'magic', 'cast', 'fireball', 'arcane', 'bolt', 'lightning', 'blast', 'flame', 'wand'],
    folderHints: ['combat'],
  },
  {
    id: 'heal',
    filenameStrong: ['heal spell', 'cure wounds', 'potion drink', 'restored'],
    filenameWords: ['heal', 'cure', 'mend', 'potion', 'restore', 'blessing', 'holy', 'radiant', 'chime'],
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
    filenameStrong: ['nat 1', 'nat1', 'critical miss', 'fumble', 'fail'],
    filenameWords: ['fumble', 'nat1', 'fail', 'error', 'blunder', 'curse', 'doom', 'wrong'],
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
    filenameStrong: ['boss roar', 'war cry', 'horn', 'dragon roar', 'telegraph'],
    filenameWords: ['roar', 'boss', 'horn', 'growl', 'stomp', 'warhorn', 'slam', 'thunder'],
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
    filenameWords: ['confirm', 'accept', 'ok', 'submit', 'seal', 'stamp', 'embark', 'start', 'button'],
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
    filenameWords: ['gold', 'coin', 'coins', 'loot', 'treasure', 'chest', 'pickup', 'buy', 'sell', 'shop', 'purge'],
    folderHints: ['inventory', 'misc'],
  },
  {
    id: 'event',
    filenameStrong: ['event cue', 'mystery chime', 'journal open', 'quest'],
    filenameWords: ['event', 'journal', 'quest', 'mystery', 'omen', 'whisper', 'bell'],
    folderHints: ['event'],
  },
  {
    id: 'npc',
    filenameStrong: ['npc greet', 'patron voice', 'altar chime', 'shrine'],
    filenameWords: ['npc', 'voice', 'greet', 'merchant', 'innkeeper', 'bartender', 'altar', 'shrine', 'deity', 'god', 'chant'],
    folderHints: ['npc'],
  },
  {
    id: 'campfire',
    filenameStrong: ['campfire crackle', 'fire crackle', 'rest chime'],
    filenameWords: ['campfire', 'hearth', 'fire', 'crackle', 'flame', 'ember'],
    folderHints: ['world'],
  },
];

function scoreMusicMatch(file: DiscoveredAudioFile, rule: MusicRule): number {
  const normName = normalizeAudioName(file.stem);
  const nameWords = new Set(normName.split(' ').filter(Boolean));
  const normPath = normalizeAudioName(file.folders.join(' '));
  const pathWords = new Set(normPath.split(' ').filter(Boolean));

  // If filename strongly signals a short SFX (e.g. "sword_hit.wav") and does NOT say "theme"/"music"/"loop", skip for music.
  const looksMusicByName = hasAnyWord(nameWords, MUSIC_INDICATOR_WORDS);
  const looksSfxByName = hasAnyWord(nameWords, SFX_INDICATOR_WORDS);
  const inMusicFolder = pathWords.has('music') || normPath.includes('title theme') || normPath.includes('title menu');
  const inSfxFolder = normPath.includes('sound effects') || pathWords.has('sfx');

  let score = 0;
  // 1. Primary: Normalized filename match (overrides misplaced folders!)
  if (hasAnyPhrase(normName, rule.filenameStrong)) {
    score += 120;
  } else if (hasAnyWord(nameWords, rule.filenameWords)) {
    score += 75;
  }

  // Boost when filename explicitly marks it as a theme/music loop
  if (looksMusicByName && score > 0) {
    score += 30;
  }

  // 2. Secondary: Folder context hints (never overrides a conflicting strong filename)
  const folderMatches = hasAnyPhrase(normPath, rule.folderHints);
  if (folderMatches) {
    if (score > 0) {
      score += 20;
    } else if ((inMusicFolder || looksMusicByName) && !looksSfxByName && !inSfxFolder) {
      score += 55;
    } else if (rule.track === 'title' && (normPath.includes('title menu') || normPath.includes('title theme')) && !looksSfxByName) {
      // Any non-SFX track placed in title menu / title theme folder is treated as title music
      score += 65;
    }
  }

  // Penalize clear SFX filenames unless they explicitly contain a music indicator (like "map_theme" inside "world/sound effects/")
  if (looksSfxByName && !looksMusicByName && score < 120) {
    score -= 90;
  }
  // Note: If filename matched strongly (e.g. "map_theme" in "world/sound effects/"), score >= 120, so folder name does NOT disqualify it!

  return score;
}

function scoreSfxMatch(file: DiscoveredAudioFile, rule: SfxRule): number {
  const normName = normalizeAudioName(file.stem);
  const nameWords = new Set(normName.split(' ').filter(Boolean));
  const normPath = normalizeAudioName(file.folders.join(' '));
  const pathWords = new Set(normPath.split(' ').filter(Boolean));

  // Do not route clear music loops to one-shot SFX
  if (hasAnyWord(nameWords, ['theme', 'bgm', 'ost', 'music', 'overture']) || pathWords.has('music')) {
    return 0;
  }

  let score = 0;
  // 1. Primary: Normalized filename match
  if (hasAnyPhrase(normName, rule.filenameStrong)) {
    score += 110;
  } else if (hasAnyWord(nameWords, rule.filenameWords)) {
    score += 75;
  }

  // 2. Secondary: Folder hint
  if (hasAnyPhrase(normPath, rule.folderHints)) {
    score += score > 0 ? 18 : 28;
  }

  return score;
}

export function buildAudioRouting(files: DiscoveredAudioFile[] = DISCOVERED_AUDIO_FILES): ResolvedAudioRouting {
  const music: Record<Exclude<MusicTrackId, 'none'>, string[]> = {
    title: [],
    map: [],
    tavern: [],
    campfire: [],
    waystation: [],
    combat: [],
    boss: [],
    event: [],
    npc: [],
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

  for (const file of files) {
    const normName = normalizeAudioName(file.stem);
    if (
      (normName.includes('fire') || normName.includes('campfire') || normName.includes('hearth')) &&
      (normName.includes('ambient') || normName.includes('loop') || normName.includes('crackle'))
    ) {
      ambientFire.push(file.url);
    }

    // Pick best matching music track (if any clears threshold)
    let bestTrack: Exclude<MusicTrackId, 'none'> | null = null;
    let bestMusicScore = 49;
    for (const rule of MUSIC_RULES) {
      const sc = scoreMusicMatch(file, rule);
      if (sc > bestMusicScore) {
        bestMusicScore = sc;
        bestTrack = rule.track;
      }
    }
    if (bestTrack) {
      music[bestTrack].push(file.url);
      continue;
    }

    // Otherwise route to best matching SFX category (filename-first, folder secondary)
    let bestSfx: SfxId | null = null;
    let bestSfxScore = 24;
    for (const rule of SFX_RULES) {
      const sc = scoreSfxMatch(file, rule);
      if (sc > bestSfxScore) {
        bestSfxScore = sc;
        bestSfx = rule.id;
      }
    }
    if (bestSfx) {
      sfx[bestSfx].push(file.url);
    }
  }

  // Graceful cross-track fallbacks for related world/town/campfire/event music when specific tracks are not supplied
  if (music.campfire.length === 0) {
    music.campfire.push(...music.tavern, ...music.waystation);
  }
  if (music.waystation.length === 0) {
    music.waystation.push(...music.tavern, ...music.campfire);
  }
  if (music.tavern.length === 0) {
    music.tavern.push(...music.waystation, ...music.campfire);
  }
  if (music.boss.length === 0) {
    music.boss.push(...music.combat);
  }
  if (music.event.length === 0) {
    music.event.push(...music.map);
  }
  if (music.npc.length === 0) {
    music.npc.push(...music.event, ...music.tavern);
  }

  return {
    music,
    sfx,
    ambientFire,
    totalFiles: files.length,
  };
}
