import * as THREE from 'three';

export type SpriteFrame = 'idle1' | 'idle2' | 'attack' | 'cast' | 'hurt' | 'downed';

export const ALL_SPRITE_FRAMES: readonly SpriteFrame[] = [
  'idle1',
  'idle2',
  'attack',
  'cast',
  'hurt',
  'downed',
];

export interface UnitSpriteHandle {
  spriteKey: string;
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  textures: Record<SpriteFrame, THREE.CanvasTexture>;
  currentFrame: SpriteFrame;
  worldSize: number;
  baseY: number;
  dispose: () => void;
}

type Palette = Record<string, string>;

interface SpriteBlueprint {
  size: 24 | 36;
  worldSize: number;
  palette: Palette;
  /** Base 24x24 or 36x36 idle1 sprite facing RIGHT (+X). '.' is transparent. */
  idle1: string[];
  /** Optional custom frame overrides; otherwise derived cleanly from idle1 + role props. */
  weaponType: 'sword_shield' | 'mace' | 'daggers' | 'staff_orb' | 'cleaver' | 'bow' | 'skull_staff' | 'fangs' | 'maul';
  castColor: string;
  outlineColor?: string;
}

const OUTLINE_DEFAULT = '#120e1a';

const SPRITE_ALIASES: Record<string, string> = {
  fighter: 'fighter',
  cleric: 'cleric',
  rogue: 'rogue',
  wizard: 'wizard',
  goblin_bruiser: 'goblin_bruiser',
  goblin: 'goblin_bruiser',
  hobgoblin_captain: 'hobgoblin_captain',
  hobgoblin: 'hobgoblin_captain',
  goblin_archer: 'goblin_archer',
  archer: 'goblin_archer',
  goblin_shaman: 'goblin_shaman',
  shaman: 'goblin_shaman',
  dire_wolf: 'dire_wolf',
  wolf: 'dire_wolf',
  bugbear_chief: 'bugbear_chief',
  bugbear_warchief: 'bugbear_chief',
  bugbear_war_chief: 'bugbear_chief',
  bugbear: 'bugbear_chief',
};

const BLUEPRINTS: Record<string, SpriteBlueprint> = {
  fighter: {
    size: 24,
    worldSize: 1.5,
    weaponType: 'sword_shield',
    castColor: '#f59e0b',
    palette: {
      P: '#c81d25', // crimson plume
      p: '#8f1118', // dark crimson
      H: '#e2e8f0', // steel highlight
      S: '#94a3b8', // steel plate
      s: '#475569', // dark steel
      F: '#f4c7a1', // skin
      E: '#1e293b', // eyes
      G: '#eab308', // gold trim
      B: '#7c2d12', // leather/boots
      W: '#f8fafc', // blade edge
      C: '#dc2626', // shield red
    },
    // 24x24 facing right
    idle1: [
      '.......PPp..............',
      '......PPPPp.............',
      '.......pHHH.............',
      '.......HSSSH............',
      '......HSSFFSH...........',
      '......HSSFEFH...........',
      '.......sSSSSH...........',
      '......HGGGGGGH..........',
      '.....HSSSSSSSSSH........',
      '....HSSGGSSGGSSSH.......',
      '....SSSGSSSSSGSSSW......',
      '...CCSSGSSSSSGSSWW......',
      '...CCCHSSSSSSHSSWW......',
      '..CCGGHSSSSSSHSSW.......',
      '..CCGGsGGGGGGsBBW.......',
      '..CCGGsBBBBBBs.G........',
      '...CCCsBB..BBs..........',
      '...CC.sBB..BBs..........',
      '......BBB..BBB..........',
      '......ss....ss..........',
      '.....BBBB..BBBB.........',
      '........................',
      '........................',
      '........................',
    ],
  },

  cleric: {
    size: 24,
    worldSize: 1.5,
    weaponType: 'mace',
    castColor: '#fde047',
    palette: {
      G: '#facc15', // gold
      g: '#ca8a04', // dark gold
      I: '#fefce8', // ivory highlight
      R: '#e2d9c0', // ivory robe
      r: '#b4a582', // robe shadow
      F: '#f5cba7', // skin
      E: '#1e293b', // eyes
      H: '#92400e', // hair/handle
      M: '#cbd5e1', // mace head
      m: '#64748b', // mace dark
      C: '#38bdf8', // holy gem
    },
    idle1: [
      '.......gGGg.............',
      '......GIIIIG............',
      '......GFFFFG............',
      '......HFEFHH............',
      '......HFFFFH............',
      '.......rGGr.............',
      '.....gGIIIIGg...........',
      '....GIIIGGIIIG..........',
      '....RIIIGGIIIR...MM.....',
      '...RRRIIGGIIIRR.mMMm....',
      '...RRRrGGGGgRRR.mCMm....',
      '...RRRrIIIIRRR...mm.....',
      '...RRRIIIIIIIr...H......',
      '...RRrIIIIIIIr...H......',
      '...rrRIIIIIIIr..HH......',
      '....rRIIIGIIIR..........',
      '....rRIIIGIIIR..........',
      '....rRRRGGGrrr..........',
      '....rRRRRRRRRr..........',
      '.....rRRRRRRr...........',
      '.....HH....HH...........',
      '........................',
      '........................',
      '........................',
    ],
  },

  rogue: {
    size: 24,
    worldSize: 1.45,
    weaponType: 'daggers',
    castColor: '#34d399',
    palette: {
      C: '#065f46', // emerald cloak
      c: '#064e3b', // dark emerald
      E: '#10b981', // bright emerald trim
      D: '#334155', // charcoal armor
      d: '#1e293b', // dark charcoal
      F: '#e8be9e', // skin
      Y: '#facc15', // eyes/buckle
      L: '#78350f', // leather
      W: '#e2e8f0', // dagger steel
      w: '#94a3b8', // dagger dark
    },
    idle1: [
      '.......cCCCc............',
      '......CCCCCCC...........',
      '.....CCccddccC..........',
      '.....CcddFFddc..........',
      '.....CcddFYFdc..........',
      '......cddFFFd...........',
      '.....cCEEEEEEC..........',
      '....CCDDDDDDDDCC........',
      '...CCDDDDYYDDDDCC.......',
      '..CC.DDDDLLDDDD.CW......',
      '..C..DLLLLLLLLD.WWw.....',
      '.....DDDYYYYDDD..w......',
      '....WDDDDDDDDDD.........',
      '...wWWcDDDDDDc..........',
      '....w.cDD..DDc..........',
      '......cDD..DDc..........',
      '......LLL..LLL..........',
      '......dd....dd..........',
      '.....dLL....LLd.........',
      '.....dd......dd.........',
      '........................',
      '........................',
      '........................',
      '........................',
    ],
  },

  wizard: {
    size: 24,
    worldSize: 1.5,
    weaponType: 'staff_orb',
    castColor: '#38bdf8',
    palette: {
      B: '#1e3a8a', // midnight blue
      b: '#172554', // deep navy
      S: '#3b82f6', // star trim
      G: '#facc15', // gold band/stars
      F: '#f3cfb6', // skin
      W: '#e2e8f0', // beard
      E: '#1e293b', // eyes
      H: '#78350f', // staff wood
      O: '#67e8f9', // orb glow
      o: '#0284c7', // orb rim
    },
    idle1: [
      '.........BB.............',
      '........BBBB............',
      '.......BBGBBB...........',
      '......BBBBBBBB..........',
      '.....bGGGGGGGGb.........',
      '...bbBBBBBBBBBBbb.......',
      '......bFFFFFFb....oOo...',
      '......bFEFFEFb...OOOOO..',
      '.......WWWWWW....oOoOo..',
      '.....bBWWWWWWBb....H....',
      '....BBBBWWWWBBBB...H....',
      '...BBBSGGGGGGSBBB..H....',
      '...BBBBBGGGGGBBBBB.H....',
      '...BBBBBBBBBBBBBB..H....',
      '...bbBBBBBBBBBBbb..H....',
      '....bBBBBBBBBBBb...H....',
      '....bBBBGSSGBBBb...H....',
      '....bBBBBBBBBBBb...H....',
      '.....bBBBBBBBBb....H....',
      '.....bbBB..BBbb.........',
      '......bL....Lb..........',
      '........................',
      '........................',
      '........................',
    ],
  },

  goblin_bruiser: {
    size: 24,
    worldSize: 1.38,
    weaponType: 'cleaver',
    castColor: '#a3e635',
    palette: {
      G: '#65a30d', // goblin green
      g: '#3f6212', // dark green
      R: '#ef4444', // red eyes
      L: '#78350f', // leather
      l: '#451a03', // dark leather
      B: '#d6d3d1', // bone/teeth
      W: '#cbd5e1', // cleaver steel
      w: '#64748b', // cleaver edge
    },
    idle1: [
      '........................',
      '........................',
      '....g......g............',
      '....GgGGGGgG............',
      '.....GGGGGGg............',
      '....gGRGGGRGg...........',
      '.....GGBBGGg............',
      '......gGGg..............',
      '.....LLLLLLL............',
      '....GLLLLLLLG....WW.....',
      '...GGLLlBBllGG..WWWW....',
      '...G.LLLLLLL.G..WWwW....',
      '.....lLLLLLl....Www.....',
      '.....GGlllGG....L.......',
      '.....GG...GG....L.......',
      '.....gG...Gg............',
      '.....LL...LL............',
      '....gGG...GGg...........',
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
    ],
  },

  hobgoblin_captain: {
    size: 24,
    worldSize: 1.55,
    weaponType: 'sword_shield',
    castColor: '#f97316',
    palette: {
      O: '#c2410c', // orange-red skin
      o: '#7c2d12', // dark skin
      I: '#94a3b8', // iron armor
      i: '#475569', // dark iron
      H: '#e2e8f0', // steel highlight
      C: '#dc2626', // red crest
      Y: '#facc15', // eyes/trim
      B: '#292524', // boots
      W: '#f1f5f9', // sword
    },
    idle1: [
      '.......CCc..............',
      '......CCCCc.............',
      '......iIIIi.............',
      '.....iOOOOOi............',
      '.....iOYOYOi............',
      '......oOOOo.............',
      '.....iYYYYYi............',
      '....HIIIIIIIH...........',
      '...HIIYYIYYIIH....W.....',
      '..CCIIIiiiIIIIC..WW.....',
      '..CCiIIIIIIIIIi..WW.....',
      '..CCiIIYYYYIIIi..WW.....',
      '..CCiIIIIIIIIi...WW.....',
      '...CiIIIIIIIIi...Y......',
      '....iIIIiiIIIi...B......',
      '.....III..III...........',
      '.....iII..IIi...........',
      '.....BBB..BBB...........',
      '....BBBB..BBBB..........',
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
    ],
  },

  goblin_archer: {
    size: 24,
    worldSize: 1.38,
    weaponType: 'bow',
    castColor: '#84cc16',
    palette: {
      G: '#65a30d', // green skin
      g: '#3f6212', // dark green
      H: '#365314', // hood/cloak
      h: '#1a2e05', // dark hood
      Y: '#facc15', // eyes
      L: '#713f12', // bow/quiver
      S: '#e2e8f0', // bowstring/arrow
      F: '#ef4444', // fletching
    },
    idle1: [
      '........................',
      '......hHHHHh............',
      '.....HHHHHHHH...........',
      '....hHGGGGGGHh..........',
      '.....hGYGGYGh...........',
      '......gGGGGg............',
      '....FLhHHHHh............',
      '...FFLHHHHHH.....LL.....',
      '....LLHHHHHHH...L..S....',
      '.....HHHHHHHH..L...S....',
      '.....hHHLLHHh..LSSSSS>..',
      '......hHHHHh...L...S....',
      '......gG..Gg....L..S....',
      '......gG..Gg.....LL.....',
      '......LL..LL............',
      '.....gG....Gg...........',
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
    ],
  },

  goblin_shaman: {
    size: 24,
    worldSize: 1.42,
    weaponType: 'skull_staff',
    castColor: '#c084fc',
    palette: {
      G: '#4d7c0f', // green skin
      g: '#365314', // dark green
      W: '#f5f5f4', // bone/skull
      w: '#a8a29e', // bone shadow
      P: '#7e22ce', // purple robe
      p: '#581c87', // dark purple
      O: '#d8b4fe', // orb glow
      Y: '#fde047', // eyes
      H: '#78350f', // staff
      F: '#ef4444', // feather
    },
    idle1: [
      '.....F....F.............',
      '....FFW..WFF............',
      '.....WWWWWW.............',
      '.....gGGGGg......wWw....',
      '....gGYGGYGg....W.W.W...',
      '.....gGGGGg......wWw....',
      '.....pPPPPp.......O.....',
      '....PPPPPPPP.....OOO....',
      '...pPPWWWWPPp.....H.....',
      '...PPpWWWWpPP.....H.....',
      '...PPpPPPPpPP.....H.....',
      '...pPPPPPPPPp.....H.....',
      '....pPPPPPPp......H.....',
      '....pPPppPPp......H.....',
      '.....pP..Pp.......H.....',
      '.....gG..Gg.......H.....',
      '....gG....Gg............',
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
    ],
  },

  dire_wolf: {
    size: 24,
    worldSize: 1.5,
    weaponType: 'fangs',
    castColor: '#f87171',
    palette: {
      F: '#64748b', // slate fur
      f: '#334155', // dark fur
      L: '#94a3b8', // silver highlight
      W: '#f8fafc', // fangs/claws
      E: '#f59e0b', // amber eye
      R: '#dc2626', // mouth
    },
    idle1: [
      '........................',
      '........................',
      '........................',
      '........................',
      '..............f.f.......',
      '.............fFFFf......',
      '............fFFEFLL.....',
      '....f......fFFFFFLLL....',
      '...fFf...ffFFFFFFRW.....',
      '..fFFffffFFFFFFFRW......',
      '..fLLLLFFFFFFFFf........',
      '...fFFFFFFFFFFFf........',
      '...fFFFFFFFFFFFf........',
      '....fFFf...fFFf.........',
      '....fFf.....fFf.........',
      '....fFf.....fFf.........',
      '....WW......WW..........',
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
    ],
  },

  bugbear_chief: {
    size: 36,
    worldSize: 2.25,
    weaponType: 'maul',
    castColor: '#ef4444',
    palette: {
      B: '#92400e', // russet fur
      b: '#451a03', // dark fur
      T: '#d97706', // tawny fur highlight
      I: '#94a3b8', // iron armor/spikes
      i: '#475569', // dark iron
      W: '#f8fafc', // horns/fangs/steel
      R: '#dc2626', // war paint / crimson
      Y: '#facc15', // eyes / gold trim
      H: '#78350f', // maul haft
      M: '#64748b', // maul head
    },
    idle1: [
      '....................................',
      '..........W............W............',
      '..........WW..........WW............',
      '...........WW.bbbbbb.WW.............',
      '............bBBBBBBBBb..............',
      '...........bBTTBBBBTTBb.............',
      '...........bBYBBBBBBYBb.............',
      '...........bBRBWWWWBRBb.............',
      '......WW....bBBBBBBBBb....WW........',
      '.....WIIW..iIYYYYYYYYIi..WIIW.......',
      '....WIIIIiiIIBBBBBBBBIIiiIIIIW......',
      '...WIIIIIiiIIRRRRRRRRIIiiIIIIIW.....',
      '...iIIIIIBBBBBBBBBBBBBBBBIIIIIi.....',
      '...iIIIBBBBBTTBBBBBBTTBBBBBRIIi.....',
      '....iIIBBBBBBBBBBBBBBBBBBBBBBi.MMM..',
      '.....BBBBBBBBYYYYYYYYBBBBBBBB.MIMMM.',
      '.....BBBBBBBBIIIIIIIIBBBBBBBB.WMMMW.',
      '.....bBBBBBBBIIIIIIIIBBBBBBBb.MIMMM.',
      '.....bBBBBBBBBBBBBBBBBBBBBBBb..MMM..',
      '......bBBBBBBBBBBBBBBBBBBBBb....H...',
      '......bBBBBBbbb....bbbBBBBBb....H...',
      '......bBBBBb..........bBBBBb....H...',
      '......iIIIIi..........iIIIIi....H...',
      '......iIIIIi..........iIIIIi....H...',
      '......bBBBBb..........bBBBBb....H...',
      '......bBBBBb..........bBBBBb....H...',
      '......iiiii............iiiii........',
      '.....WWWWWW............WWWWWW.......',
      '....................................',
      '....................................',
      '....................................',
      '....................................',
      '....................................',
      '....................................',
      '....................................',
      '....................................',
    ],
  },
};

function resolveKey(spriteKey: string): string {
  const lower = spriteKey.toLowerCase().trim();
  return SPRITE_ALIASES[lower] ?? (BLUEPRINTS[lower] ? lower : 'fighter');
}

/** Shifts non-empty pixels in a grid by (dx, dy). */
function shiftGrid(rows: string[], dx: number, dy: number): string[] {
  const h = rows.length;
  const w = rows[0]?.length ?? h;
  const out: string[][] = Array.from({ length: h }, () => Array(w).fill('.'));
  for (let y = 0; y < h; y++) {
    const row = rows[y] ?? '';
    for (let x = 0; x < w; x++) {
      const ch = row[x] ?? '.';
      if (ch === '.') continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
        out[ny]![nx] = ch;
      }
    }
  }
  return out.map((r) => r.join(''));
}

/** Creates a downed pose by compressing and laying the sprite along the bottom rows. */
function makeDownedGrid(rows: string[]): string[] {
  const h = rows.length;
  const w = rows[0]?.length ?? h;
  const out: string[][] = Array.from({ length: h }, () => Array(w).fill('.'));
  const targetStartY = h - Math.max(7, Math.floor(h * 0.34));
  for (let y = 0; y < h; y++) {
    const row = rows[y] ?? '';
    for (let x = 0; x < w; x++) {
      const ch = row[x] ?? '.';
      if (ch === '.') continue;
      // Rotate 90 degrees so character lies horizontally near the bottom
      const nx = Math.min(w - 2, Math.max(1, Math.floor((y / h) * (w - 4)) + 2));
      const ny = Math.min(h - 2, Math.max(targetStartY, targetStartY + Math.floor((x / w) * 6)));
      out[ny]![nx] = ch;
    }
  }
  return out.map((r) => r.join(''));
}

/** Adds an attack slash / lunge overlay and forward lean. */
function makeAttackGrid(rows: string[], bp: SpriteBlueprint): string[] {
  const shifted = shiftGrid(rows, bp.size === 36 ? 3 : 2, 0);
  const h = shifted.length;
  const w = shifted[0]?.length ?? h;
  const out = shifted.map((r) => r.split(''));

  // Draw crisp pixel motion arc on the right edge
  const arcChar = bp.weaponType === 'staff_orb' || bp.weaponType === 'skull_staff' ? 'O' : 'W';
  const midY = Math.floor(h * 0.45);
  const arcX = w - (bp.size === 36 ? 4 : 3);
  for (let dy = -3; dy <= 3; dy++) {
    const y = midY + dy;
    const x = arcX - Math.floor(Math.abs(dy) * 0.5);
    if (y >= 0 && y < h && x >= 0 && x < w && out[y]![x] === '.') {
      out[y]![x] = arcChar;
    }
  }
  return out.map((r) => r.join(''));
}

/** Adds a cast aura & slight hover lift. */
function makeCastGrid(rows: string[], bp: SpriteBlueprint): string[] {
  const shifted = shiftGrid(rows, 0, -1);
  const h = shifted.length;
  const w = shifted[0]?.length ?? h;
  const out = shifted.map((r) => r.split(''));
  const sparkles: Array<[number, number]> =
    bp.size === 36
      ? [
          [6, 5],
          [29, 5],
          [4, 14],
          [31, 13],
          [18, 2],
        ]
      : [
          [3, 4],
          [20, 4],
          [2, 11],
          [21, 10],
          [12, 1],
        ];
  for (const [sx, sy] of sparkles) {
    if (sy >= 0 && sy < h && sx >= 0 && sx < w && out[sy]![sx] === '.') {
      out[sy]![sx] = '*';
    }
  }
  return out.map((r) => r.join(''));
}

/** Aligns bottom non-empty pixel row consistently near the bottom edge so feet touch ground. */
function alignFeetToBottom(rows: string[], targetBottomRow: number): string[] {
  let maxY = -1;
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y] ?? '';
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== '.') {
        maxY = y;
        break;
      }
    }
  }
  if (maxY < 0) return rows;
  const dy = targetBottomRow - maxY;
  return dy === 0 ? rows : shiftGrid(rows, 0, dy);
}

function getFrameGrid(bp: SpriteBlueprint, frame: SpriteFrame): string[] {
  const bottomRow = bp.size - 2; // leave 1px bottom margin for outline
  const base = alignFeetToBottom(bp.idle1, bottomRow);
  switch (frame) {
    case 'idle1':
      return base;
    case 'idle2':
      return shiftGrid(base, 0, 1);
    case 'attack':
      return makeAttackGrid(base, bp);
    case 'cast':
      return makeCastGrid(base, bp);
    case 'hurt':
      return shiftGrid(base, bp.size === 36 ? -2 : -1, -1);
    case 'downed':
      return makeDownedGrid(base);
  }
}

function drawGridToCanvas(
  grid: string[],
  bp: SpriteBlueprint,
  frame: SpriteFrame
): HTMLCanvasElement {
  const size = bp.size;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.clearRect(0, 0, size, size);
  const outline = bp.outlineColor ?? OUTLINE_DEFAULT;

  // Pass 1: 1-pixel dark silhouette outline (4-neighborhood)
  ctx.fillStyle = outline;
  for (let y = 0; y < size; y++) {
    const row = grid[y] ?? '';
    for (let x = 0; x < size; x++) {
      if ((row[x] ?? '.') !== '.') continue;
      const hasNeighbor =
        (grid[y - 1]?.[x] ?? '.') !== '.' ||
        (grid[y + 1]?.[x] ?? '.') !== '.' ||
        (grid[y]?.[x - 1] ?? '.') !== '.' ||
        (grid[y]?.[x + 1] ?? '.') !== '.';
      if (hasNeighbor) {
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  // Pass 2: colored body pixels
  for (let y = 0; y < size; y++) {
    const row = grid[y] ?? '';
    for (let x = 0; x < size; x++) {
      const ch = row[x] ?? '.';
      if (ch === '.') continue;
      if (ch === '*') {
        ctx.fillStyle = bp.castColor;
      } else {
        ctx.fillStyle = bp.palette[ch] ?? '#f8fafc';
      }
      ctx.fillRect(x, y, 1, 1);
    }
  }

  // Hurt tint overlay
  if (frame === 'hurt') {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(255, 90, 90, 0.45)';
    ctx.fillRect(0, 0, size, size);
    ctx.globalCompositeOperation = 'source-over';
  }

  return canvas;
}

function createPixelTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const sharedFrameCanvases = new Map<string, Record<SpriteFrame, HTMLCanvasElement>>();
const portraitCache = new Map<string, string>();

function getOrBuildFrameCanvases(resolvedKey: string): Record<SpriteFrame, HTMLCanvasElement> {
  const cached = sharedFrameCanvases.get(resolvedKey);
  if (cached) return cached;

  const bp = BLUEPRINTS[resolvedKey] ?? BLUEPRINTS.fighter!;
  const frames = {} as Record<SpriteFrame, HTMLCanvasElement>;
  for (const frame of ALL_SPRITE_FRAMES) {
    const grid = getFrameGrid(bp, frame);
    frames[frame] = drawGridToCanvas(grid, bp, frame);
  }
  sharedFrameCanvases.set(resolvedKey, frames);
  return frames;
}

export function createUnitSprite(spriteKey: string): UnitSpriteHandle {
  const resolved = resolveKey(spriteKey);
  const bp = BLUEPRINTS[resolved] ?? BLUEPRINTS.fighter!;
  const canvases = getOrBuildFrameCanvases(resolved);

  const textures = {} as Record<SpriteFrame, THREE.CanvasTexture>;
  for (const frame of ALL_SPRITE_FRAMES) {
    textures[frame] = createPixelTexture(canvases[frame]);
  }

  const geometry = new THREE.PlaneGeometry(bp.worldSize, bp.worldSize);
  const material = new THREE.MeshStandardMaterial({
    map: textures.idle1,
    alphaTest: 0.5,
    side: THREE.DoubleSide,
    roughness: 0.85,
    metalness: 0.05,
  });

  const mesh = new THREE.Mesh(geometry, material);
  const baseY = bp.worldSize * 0.5;
  mesh.position.set(0, baseY, 0);
  mesh.castShadow = true;
  mesh.receiveShadow = false;

  return {
    spriteKey: resolved,
    mesh,
    textures,
    currentFrame: 'idle1',
    worldSize: bp.worldSize,
    baseY,
    dispose: () => {
      geometry.dispose();
      material.dispose();
      for (const frame of ALL_SPRITE_FRAMES) {
        textures[frame].dispose();
      }
    },
  };
}

export function setSpriteFrame(
  handle: UnitSpriteHandle,
  frame: SpriteFrame,
  facing: 1 | -1
): void {
  if (handle.currentFrame !== frame) {
    handle.currentFrame = frame;
    handle.mesh.material.map = handle.textures[frame];
    handle.mesh.material.needsUpdate = true;
  }
  handle.mesh.scale.x = facing;
}

/**
 * Returns a cached crisp pixel-scaled data URL for UI HUD / Inspector portraits.
 */
export function getPortraitDataUrl(spriteKey: string): string {
  const resolved = resolveKey(spriteKey);
  const existing = portraitCache.get(resolved);
  if (existing) return existing;

  const canvases = getOrBuildFrameCanvases(resolved);
  const source = canvases.idle1;
  const outSize = 72;
  const out = document.createElement('canvas');
  out.width = outSize;
  out.height = outSize;
  const ctx = out.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = false;
    // Slight zoom into upper-body/head for clean RPG portrait framing
    const s = source.width;
    const crop = Math.floor(s * 0.82);
    const sx = Math.floor((s - crop) * 0.45);
    const sy = 0;
    ctx.drawImage(source, sx, sy, crop, crop, 2, 2, outSize - 4, outSize - 4);
  }
  const url = out.toDataURL('image/png');
  portraitCache.set(resolved, url);
  return url;
}
