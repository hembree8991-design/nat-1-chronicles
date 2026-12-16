import * as THREE from 'three';
import type { VisualKind, WeaponVisualKind } from '../sim/types.ts';
import { getSpriteSet, type Pose } from './spriteFactory.ts';
import {
  ensureHeroSheetLoaded,
  getLoadedHeroManifest,
  getLoadedSheetImage,
  getSheetDefById,
  renderSpriteCellToCanvas,
  resolveHeroSheetId,
  type SpriteClipDef,
} from './spriteSheetLoader.ts';

export const HERO_SHEET_CELL_W = 352;
export const HERO_SHEET_CELL_H = 256;
export const HERO_SHEET_ANCHOR_X = 176;
export const HERO_SHEET_ANCHOR_Y = 240;
export const BASE_HERO_WORLD_H = 11.2;

export interface RenderHeroClipOptions {
  mirror: boolean;
  mode: 'loop' | 'once';
  fpsOverride?: number;
}

export class HeroSpriteRig {
  public readonly mesh: THREE.Mesh;
  public readonly material: THREE.MeshStandardMaterial;
  public readonly depthMaterial: THREE.MeshDepthMaterial;
  public readonly standingHeight: number;

  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly texture: THREE.CanvasTexture;

  private readonly visualKind: VisualKind;
  private weaponVisual: WeaponVisualKind;
  private shieldEquipped: boolean | undefined;
  private readonly evilTint: boolean;
  private sheetId: string | null;
  private lastFrameKey = '';
  private disposed = false;

  constructor(
    visualKind: VisualKind,
    weaponVisual: WeaponVisualKind = 'default',
    shieldEquipped?: boolean,
    scaleMul = 1.0,
    evilTint = false,
  ) {
    this.visualKind = visualKind;
    this.weaponVisual = weaponVisual;
    this.shieldEquipped = shieldEquipped;
    this.evilTint = evilTint;
    this.sheetId = resolveHeroSheetId(visualKind, weaponVisual, shieldEquipped);
    this.standingHeight = 9.0 * scaleMul;

    this.canvas = document.createElement('canvas');
    this.canvas.width = HERO_SHEET_CELL_W;
    this.canvas.height = HERO_SHEET_CELL_H;
    this.ctx = this.canvas.getContext('2d')!;

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.generateMipmaps = false;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.minFilter = THREE.LinearFilter;

    const worldH = BASE_HERO_WORLD_H * scaleMul;
    const worldW = worldH * (HERO_SHEET_CELL_W / HERO_SHEET_CELL_H);
    const geo = new THREE.PlaneGeometry(worldW, worldH);
    geo.translate(0, worldH * (HERO_SHEET_ANCHOR_Y / HERO_SHEET_CELL_H - 0.5) + 0.08, 0);

    this.material = new THREE.MeshStandardMaterial({
      map: this.texture,
      color: evilTint ? 0xb484a2 : 0xffffff,
      alphaTest: 0.45,
      roughness: 0.92,
      metalness: 0,
      side: THREE.DoubleSide,
    });

    this.depthMaterial = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: this.texture,
      alphaTest: 0.45,
    });

    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = false;
    this.mesh.customDepthMaterial = this.depthMaterial;

    this.drawFallback('idle', true);
    if (this.sheetId) {
      void ensureHeroSheetLoaded(this.sheetId);
    }
  }

  private applyEvilShadingWash(): void {
    if (!this.evilTint) return;
    this.ctx.save();
    this.ctx.globalCompositeOperation = 'source-atop';
    const grad = this.ctx.createLinearGradient(0, 0, 0, HERO_SHEET_CELL_H);
    grad.addColorStop(0, 'rgba(90, 10, 42, 0.34)');
    grad.addColorStop(1, 'rgba(38, 6, 26, 0.44)');
    this.ctx.fillStyle = grad;
    this.ctx.fillRect(0, 0, HERO_SHEET_CELL_W, HERO_SHEET_CELL_H);
    this.ctx.restore();
  }

  public setLoadout(weaponVisual: WeaponVisualKind, shieldEquipped?: boolean): void {
    const nextId = resolveHeroSheetId(this.visualKind, weaponVisual, shieldEquipped);
    const sameSheet = nextId === this.sheetId;
    this.weaponVisual = weaponVisual;
    this.shieldEquipped = shieldEquipped;
    if (sameSheet) return;

    this.sheetId = nextId;
    this.lastFrameKey = '';
    if (this.sheetId) {
      void ensureHeroSheetLoaded(this.sheetId);
      const def = getSheetDefById(this.sheetId);
      if (def) {
        this.mesh.scale.setScalar(def.displayScale);
      }
    }
  }

  public getClip(clipId: string): SpriteClipDef | null {
    if (!this.sheetId) return null;
    const def = getSheetDefById(this.sheetId);
    if (!def) return null;
    return def.clips.find((c) => c.id === clipId) ?? def.clips[0] ?? null;
  }

  public renderClip(clipId: string, elapsed: number, opts: RenderHeroClipOptions): boolean {
    if (this.disposed || !this.sheetId) return false;

    const manifest = getLoadedHeroManifest();
    const sheet = getSheetDefById(this.sheetId);
    const img = getLoadedSheetImage(this.sheetId);

    if (!manifest || !sheet || !img) {
      this.drawFallback(clipId, opts.mirror);
      return false;
    }

    this.mesh.scale.setScalar(sheet.displayScale);

    const clip =
      sheet.clips.find((c) => c.id === clipId) ??
      sheet.clips.find((c) => c.id === 'idle') ??
      sheet.clips[0];
    if (!clip) return false;

    const frames = clip.recommendedFrames.length > 0 ? clip.recommendedFrames : clip.allFrames;
    if (frames.length === 0) return false;

    const fps = Math.max(1, opts.fpsOverride ?? clip.defaultFps);
    const rawStep = Math.floor(Math.max(0, elapsed) * fps);
    const frameIdx =
      opts.mode === 'once' ? Math.min(frames.length - 1, rawStep) : rawStep % frames.length;
    const col = frames[frameIdx] ?? 0;

    const frameKey = `${sheet.id}|${clip.row}|${col}|${opts.mirror ? 1 : 0}|${this.evilTint ? 1 : 0}`;
    if (frameKey !== this.lastFrameKey) {
      this.lastFrameKey = frameKey;
      renderSpriteCellToCanvas(
        this.ctx,
        img,
        manifest.cellWidth,
        manifest.cellHeight,
        clip.row,
        col,
        { mirror: opts.mirror },
      );
      this.applyEvilShadingWash();
      this.texture.needsUpdate = true;
    }
    return true;
  }

  private drawFallback(clipId: string, mirror: boolean): void {
    let pose: Pose = 'idle0';
    if (clipId === 'attack') pose = 'attack';
    else if (clipId === 'cast') pose = 'cast';
    else if (clipId === 'death') pose = 'downed';

    const fbKey = `fb|${this.visualKind}|${this.weaponVisual}|${this.shieldEquipped ? 1 : 0}|${pose}|${mirror ? 1 : 0}|${this.evilTint ? 1 : 0}`;
    if (fbKey === this.lastFrameKey) return;
    this.lastFrameKey = fbKey;

    const set = getSpriteSet(this.visualKind, this.weaponVisual, this.shieldEquipped);
    const tex = set.frames[mirror ? 'left' : 'right'][pose];
    const src = tex.image as HTMLCanvasElement | undefined;
    if (!src) return;

    this.ctx.clearRect(0, 0, HERO_SHEET_CELL_W, HERO_SHEET_CELL_H);
    this.ctx.save();
    this.ctx.imageSmoothingEnabled = false;
    const drawSize = 210;
    this.ctx.drawImage(
      src,
      Math.round(HERO_SHEET_ANCHOR_X - drawSize * 0.5),
      HERO_SHEET_ANCHOR_Y - drawSize,
      drawSize,
      drawSize,
    );
    this.ctx.restore();
    this.applyEvilShadingWash();
    this.texture.needsUpdate = true;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.depthMaterial.dispose();
    this.texture.dispose();
  }
}
