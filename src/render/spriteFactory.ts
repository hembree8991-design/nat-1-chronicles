import * as THREE from 'three';
import type { VisualKind } from '../sim/types.ts';

export type SpriteKind = VisualKind | 'spiritual_weapon';
export type Pose = 'idle0' | 'idle1' | 'attack' | 'cast' | 'downed';

export interface SpriteSet {
  w: number;
  h: number;
  frames: Record<'right' | 'left', Record<Pose, THREE.CanvasTexture>>;
  portrait: HTMLCanvasElement;
}

class PixelGrid {
  public readonly grid: (string | null)[];

  constructor(public readonly w: number, public readonly h: number) {
    this.grid = new Array<string | null>(w * h).fill(null);
  }

  public px(x: number, y: number, color: string): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= this.w || iy < 0 || iy >= this.h) return;
    this.grid[iy * this.w + ix] = color;
  }

  public rect(x: number, y: number, rw: number, rh: number, color: string): void {
    for (let dy = 0; dy < rh; dy++) {
      for (let dx = 0; dx < rw; dx++) {
        this.px(x + dx, y + dy, color);
      }
    }
  }

  public toCanvas(outlineColor = '#140e0a'): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = this.w;
    canvas.height = this.h;
    const ctx = canvas.getContext('2d')!;

    // 1px dark outline pass on transparent pixels adjacent to opaque ones
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.grid[y * this.w + x] !== null) continue;
        const hasNeighbor =
          (x > 0 && this.grid[y * this.w + (x - 1)] !== null) ||
          (x < this.w - 1 && this.grid[y * this.w + (x + 1)] !== null) ||
          (y > 0 && this.grid[(y - 1) * this.w + x] !== null) ||
          (y < this.h - 1 && this.grid[(y + 1) * this.w + x] !== null);
        if (hasNeighbor) {
          ctx.fillStyle = outlineColor;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }

    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const c = this.grid[y * this.w + x];
        if (c) {
          ctx.fillStyle = c;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    return canvas;
  }
}

function paintSprite(kind: SpriteKind, p: PixelGrid, pose: Pose): void {
  const drop = pose === 'idle1' ? 1 : 0;
  const lunge = pose === 'attack' ? 1 : 0;
  const cast = pose === 'cast';

  const skinHero = '#f1c29b';
  const steel = '#b2c4d9';
  const darkSteel = '#5a6b82';
  const gold = '#f5c542';
  const wood = '#7c4d25';
  const boot = '#3b2616';

  switch (kind) {
    case 'fighter': {
      // Legs/Boots
      p.rect(8, 19, 3, 4, boot);
      p.rect(13, 19, 3, 4, boot);
      // Armor Torso & Blue Tabard
      p.rect(7 + lunge, 11 + drop, 10, 8, steel);
      p.rect(10 + lunge, 12 + drop, 4, 7, '#2563eb');
      p.rect(11 + lunge, 14 + drop, 2, 2, gold);
      // Visored Helm
      p.rect(8 + lunge, 4 + drop, 8, 7, steel);
      p.rect(10 + lunge, 3 + drop, 4, 1, '#dc2626'); // plume
      p.rect(10 + lunge, 7 + drop, 5, 2, '#1e293b'); // visor
      // Big Shield (left)
      p.rect(4 + lunge, 11 + drop, 4, 7, '#1d4ed8');
      p.rect(5 + lunge, 13 + drop, 2, 3, gold);
      // Sword (right)
      if (pose === 'attack') {
        p.rect(16, 13, 7, 2, '#e2e8f0');
        p.rect(15, 12, 1, 4, gold);
      } else if (cast) {
        p.rect(16, 5, 2, 8, '#e2e8f0');
        p.rect(15, 11, 4, 1, gold);
      } else {
        p.rect(17, 7 + drop, 2, 9, '#e2e8f0');
        p.rect(16, 14 + drop, 4, 1, gold);
      }
      break;
    }

    case 'cleric': {
      // White/Gold Robe
      p.rect(7 + lunge, 12 + drop, 10, 11, '#eef3ff');
      p.rect(10 + lunge, 12 + drop, 4, 10, gold);
      p.rect(8 + lunge, 21, 8, 2, '#94a3b8');
      // Head & Golden Halo
      p.rect(9 + lunge, 5 + drop, 6, 6, skinHero);
      p.rect(10 + lunge, 7 + drop, 1, 1, '#1e293b');
      p.rect(13 + lunge, 7 + drop, 1, 1, '#1e293b');
      p.rect(8 + lunge, 3 + drop, 8, 1, gold);
      // Holy Staff
      const sx = pose === 'attack' ? 18 : 17;
      p.rect(sx, (cast ? 4 : 7) + drop, 2, 14, wood);
      p.rect(sx - 1, (cast ? 2 : 5) + drop, 4, 3, '#ffe47a');
      if (cast) {
        p.rect(5, 8, 2, 2, '#ffe47a');
        p.rect(17, 2, 3, 2, '#ffffff');
      }
      break;
    }

    case 'rogue': {
      // Boots & dark legs
      p.rect(8, 19, 3, 4, '#1c1917');
      p.rect(13, 19, 3, 4, '#1c1917');
      // Dark Green Cloak & Tunic
      p.rect(7 + lunge, 11 + drop, 9, 8, '#1b4332');
      p.rect(9 + lunge, 12 + drop, 5, 6, '#2d6a4f');
      // Hooded Head
      p.rect(8 + lunge, 4 + drop, 8, 7, '#1b4332');
      p.rect(10 + lunge, 7 + drop, 5, 3, skinHero);
      p.px(13 + lunge, 8 + drop, '#111827');
      // Twin Daggers
      if (pose === 'attack') {
        p.rect(16, 12, 6, 2, '#cbd5e1');
        p.rect(15, 15, 5, 1, '#94a3b8');
      } else {
        p.rect(16 + lunge, 14 + drop, 4, 1, '#cbd5e1');
        p.rect(4 + lunge, 14 + drop, 3, 1, '#cbd5e1');
      }
      if (cast) {
        p.rect(6, 7, 2, 2, '#86efac');
        p.rect(17, 7, 2, 2, '#86efac');
      }
      break;
    }

    case 'wizard': {
      // Purple Robe
      p.rect(7 + lunge, 12 + drop, 10, 11, '#5b21b6');
      p.rect(10 + lunge, 13 + drop, 4, 9, '#7c3aed');
      p.rect(8 + lunge, 16 + drop, 8, 1, gold);
      // Head & Beard
      p.rect(9 + lunge, 7 + drop, 6, 5, skinHero);
      p.rect(10 + lunge, 10 + drop, 4, 3, '#e2e8f0');
      // Tall Pointed Hat
      p.rect(5 + lunge, 6 + drop, 14, 2, '#4c1d95');
      p.rect(8 + lunge, 3 + drop, 8, 3, '#4c1d95');
      p.rect(10 + lunge, 1 + drop, 4, 2, '#6d28d9');
      // Cyan Orb Staff
      const sx = pose === 'attack' ? 18 : 17;
      p.rect(sx, (cast ? 4 : 7) + drop, 1, 14, wood);
      p.rect(sx - 1, (cast ? 2 : 5) + drop, 3, 3, '#38bdf8');
      if (cast) {
        p.rect(5, 8, 2, 2, '#7dd3fc');
        p.rect(sx - 1, 2, 3, 3, '#bae6fd');
      }
      break;
    }

    case 'goblin_bruiser': {
      const gob = '#5a9e38';
      p.rect(8, 19, 3, 4, boot);
      p.rect(13, 19, 3, 4, boot);
      p.rect(8 + lunge, 12 + drop, 8, 7, '#6b4423');
      p.rect(8 + lunge, 6 + drop, 8, 6, gob);
      p.rect(5 + lunge, 8 + drop, 3, 2, gob); // left ear
      p.rect(16 + lunge, 8 + drop, 3, 2, gob); // right ear
      p.px(13 + lunge, 8 + drop, '#fde047');
      // Club
      p.rect(16 + lunge, (pose === 'attack' ? 12 : 9) + drop, 5, 3, wood);
      break;
    }

    case 'goblin_archer': {
      const gob = '#62a83e';
      p.rect(8, 19, 3, 4, boot);
      p.rect(13, 19, 3, 4, boot);
      p.rect(8 + lunge, 12 + drop, 8, 7, '#3f5232');
      p.rect(8 + lunge, 6 + drop, 8, 6, gob);
      p.rect(5 + lunge, 8 + drop, 3, 2, gob);
      p.rect(16 + lunge, 8 + drop, 3, 2, gob);
      p.px(13 + lunge, 8 + drop, '#fde047');
      // Bow arc
      p.rect(16 + lunge, 9 + drop, 2, 8, wood);
      p.px(15 + lunge, 10 + drop, wood);
      p.px(15 + lunge, 15 + drop, wood);
      p.rect(14 + lunge, 13 + drop, 5, 1, '#e2e8f0');
      break;
    }

    case 'goblin_shaman': {
      const gob = '#4e8a30';
      p.rect(8 + lunge, 12 + drop, 8, 11, '#4a254f');
      p.rect(8 + lunge, 6 + drop, 8, 6, gob);
      p.rect(5 + lunge, 8 + drop, 3, 2, gob);
      p.rect(16 + lunge, 8 + drop, 3, 2, gob);
      // Feather crown
      p.rect(9 + lunge, 3 + drop, 2, 3, '#ef4444');
      p.rect(13 + lunge, 3 + drop, 2, 3, '#fbbf24');
      // Green skull staff
      p.rect(17, (cast ? 4 : 8) + drop, 1, 13, wood);
      p.rect(16, (cast ? 2 : 6) + drop, 3, 3, '#4ade80');
      break;
    }

    case 'hobgoblin_captain': {
      const skin = '#c2410c';
      p.rect(11, 25, 4, 6, boot);
      p.rect(17, 25, 4, 6, boot);
      // Heavy Plate
      p.rect(10 + lunge, 14 + drop, 12, 11, darkSteel);
      p.rect(12 + lunge, 15 + drop, 8, 5, '#7f1d1d');
      // Helmet + Crimson Plume
      p.rect(11 + lunge, 6 + drop, 10, 8, skin);
      p.rect(10 + lunge, 5 + drop, 12, 4, darkSteel);
      p.rect(12 + lunge, 2 + drop, 6, 3, '#dc2626');
      // Round Shield
      p.rect(6 + lunge, 15 + drop, 5, 8, '#334155');
      p.rect(7 + lunge, 17 + drop, 3, 4, gold);
      // Long Spear
      if (pose === 'attack') {
        p.rect(18, 17, 13, 2, wood);
        p.rect(28, 16, 4, 4, '#e2e8f0');
      } else {
        p.rect(22, 9 + drop, 2, 18, wood);
        p.rect(21, 5 + drop, 4, 4, '#e2e8f0');
      }
      break;
    }

    case 'bugbear_warchief': {
      const fur = '#6e472b';
      const armor = '#3b2b20';
      // Hulking 40x40 frame
      p.rect(12, 31, 6, 8, boot);
      p.rect(22, 31, 6, 8, boot);
      p.rect(9 + lunge, 16 + drop, 22, 16, armor);
      p.rect(11 + lunge, 18 + drop, 18, 6, '#7f1d1d');
      p.rect(12 + lunge, 7 + drop, 16, 10, fur);
      // Horned Helm
      p.rect(11 + lunge, 6 + drop, 18, 5, darkSteel);
      p.rect(7 + lunge, 3 + drop, 4, 5, '#e5e7eb');
      p.rect(29 + lunge, 3 + drop, 4, 5, '#e5e7eb');
      p.rect(20 + lunge, 12 + drop, 3, 2, '#ef4444');
      // Spiked Morningstar
      const mx = pose === 'attack' ? 32 : 30;
      p.rect(mx, (cast ? 8 : 14) + drop, 3, 16, wood);
      p.rect(mx - 2, (cast ? 3 : 8) + drop, 7, 7, steel);
      break;
    }

    case 'dire_wolf': {
      const fur = '#4b5563';
      const dark = '#1f2937';
      // Quadruped 32x32
      p.rect(7, 24, 3, 6, dark);
      p.rect(11, 24, 3, 6, dark);
      p.rect(19, 24, 3, 6, dark);
      p.rect(23, 24, 3, 6, dark);
      p.rect(7 + lunge, 16 + drop, 18, 8, fur);
      p.rect(3 + lunge, 15 + drop, 5, 3, dark); // tail
      // Head & Snout
      p.rect(21 + lunge, 11 + drop, 7, 7, fur);
      p.rect(26 + lunge, 14 + drop, 5, 4, dark);
      p.rect(22 + lunge, 8 + drop, 2, 3, dark); // ear
      p.px(26 + lunge, 13 + drop, '#ef4444'); // eye
      break;
    }

    case 'spiritual_weapon': {
      // 16x16 floating gold mace
      p.rect(7, 8, 2, 6, gold);
      p.rect(4, 3, 8, 5, '#ffe47a');
      p.rect(6, 2, 4, 7, '#ffffff');
      break;
    }
  }
}

function mirrorCanvas(src: HTMLCanvasElement): HTMLCanvasElement {
  const dst = document.createElement('canvas');
  dst.width = src.width;
  dst.height = src.height;
  const ctx = dst.getContext('2d')!;
  ctx.translate(src.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(src, 0, 0);
  return dst;
}

function makeDownedCanvas(idleCanvas: HTMLCanvasElement): HTMLCanvasElement {
  const dst = document.createElement('canvas');
  dst.width = idleCanvas.width;
  dst.height = idleCanvas.height;
  const ctx = dst.getContext('2d')!;
  ctx.translate(dst.width * 0.5, dst.height - dst.width * 0.28);
  ctx.rotate(-Math.PI / 2);
  ctx.drawImage(idleCanvas, -idleCanvas.width * 0.5, -idleCanvas.height * 0.5);
  return dst;
}

function makeTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makePortrait(idleCanvas: HTMLCanvasElement): HTMLCanvasElement {
  const portrait = document.createElement('canvas');
  portrait.width = 32;
  portrait.height = 32;
  const ctx = portrait.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const s = idleCanvas.width;
  ctx.drawImage(idleCanvas, 2, 1, s - 4, Math.floor(s * 0.72), 0, 0, 32, 32);
  return portrait;
}

const cache = new Map<SpriteKind, SpriteSet>();

export function getSpriteSet(kind: SpriteKind): SpriteSet {
  const existing = cache.get(kind);
  if (existing) return existing;

  let w = 24;
  let h = 24;
  if (kind === 'hobgoblin_captain' || kind === 'dire_wolf') {
    w = 32;
    h = 32;
  } else if (kind === 'bugbear_warchief') {
    w = 40;
    h = 40;
  } else if (kind === 'spiritual_weapon') {
    w = 16;
    h = 16;
  }

  const poses: Pose[] = ['idle0', 'idle1', 'attack', 'cast'];
  const rightCanvases = {} as Record<Pose, HTMLCanvasElement>;

  for (const pose of poses) {
    const grid = new PixelGrid(w, h);
    paintSprite(kind, grid, pose);
    rightCanvases[pose] = grid.toCanvas();
  }
  rightCanvases.downed = makeDownedCanvas(rightCanvases.idle0);

  const right = {} as Record<Pose, THREE.CanvasTexture>;
  const left = {} as Record<Pose, THREE.CanvasTexture>;

  for (const pose of ['idle0', 'idle1', 'attack', 'cast', 'downed'] as Pose[]) {
    right[pose] = makeTexture(rightCanvases[pose]);
    left[pose] = makeTexture(mirrorCanvas(rightCanvases[pose]));
  }

  const set: SpriteSet = {
    w,
    h,
    frames: { right, left },
    portrait: makePortrait(rightCanvases.idle0),
  };
  cache.set(kind, set);
  return set;
}
