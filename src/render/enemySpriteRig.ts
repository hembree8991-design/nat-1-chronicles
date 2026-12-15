import * as THREE from 'three';
import type { VisualKind } from '../sim/types.ts';
import { getSpriteSet, type Pose } from './spriteFactory.ts';
import { renderSpriteCellToCanvas } from './spriteSheetLoader.ts';
import {
  ensureEnemySheetLoaded,
  getEnemySheetDefById,
  getLoadedEnemyManifest,
  getLoadedEnemySheetImage,
  resolveEnemySheetId,
  type EnemyClipDef,
} from './enemySpriteLoader.ts';

export const ENEMY_SHEET_CELL_W = 352;
export const ENEMY_SHEET_CELL_H = 256;
export const ENEMY_SHEET_ANCHOR_X = 176;
export const ENEMY_SHEET_ANCHOR_Y = 240;
export const BASE_ENEMY_WORLD_H = 11.2;

export interface RenderEnemyClipOptions {
  mirror: boolean;
  mode: 'loop' | 'once';
  fpsOverride?: number;
}

export class EnemySpriteRig {
  public readonly mesh: THREE.Mesh;
  public readonly material: THREE.MeshStandardMaterial;
  public readonly depthMaterial: THREE.MeshDepthMaterial;
  public standingHeight: number;

  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly texture: THREE.CanvasTexture;

  private readonly visualKind: VisualKind;
  private readonly sheetId: string | null;
  private lastFrameKey = '';
  private disposed = false;

  constructor(visualKind: VisualKind, scaleMul = 1.0) {
    this.visualKind = visualKind;
    this.sheetId = resolveEnemySheetId(visualKind);
    const def = this.sheetId ? getEnemySheetDefById(this.sheetId) : null;
    this.standingHeight = def?.standingHeight ?? 9.2 * scaleMul;

    this.canvas = document.createElement('canvas');
    this.canvas.width = ENEMY_SHEET_CELL_W;
    this.canvas.height = ENEMY_SHEET_CELL_H;
    this.ctx = this.canvas.getContext('2d')!;

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.generateMipmaps = false;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.minFilter = THREE.LinearFilter;

    const worldH = BASE_ENEMY_WORLD_H * scaleMul;
    const worldW = worldH * (ENEMY_SHEET_CELL_W / ENEMY_SHEET_CELL_H);
    const geo = new THREE.PlaneGeometry(worldW, worldH);
    geo.translate(0, worldH * (ENEMY_SHEET_ANCHOR_Y / ENEMY_SHEET_CELL_H - 0.5) + 0.08, 0);

    this.material = new THREE.MeshStandardMaterial({
      map: this.texture,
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

    this.drawFallback('idle', false);
    if (this.sheetId) {
      void ensureEnemySheetLoaded(this.sheetId);
    }
  }

  public getClip(clipId: string): EnemyClipDef | null {
    if (!this.sheetId) return null;
    const def = getEnemySheetDefById(this.sheetId);
    if (!def) return null;
    return def.clips.find((c) => c.id === clipId) ?? def.clips[0] ?? null;
  }

  public renderClip(clipId: string, elapsed: number, opts: RenderEnemyClipOptions): boolean {
    if (this.disposed || !this.sheetId) return false;

    const manifest = getLoadedEnemyManifest();
    const sheet = getEnemySheetDefById(this.sheetId);
    const img = getLoadedEnemySheetImage(this.sheetId);

    if (!manifest || !sheet || !img) {
      this.drawFallback(clipId, opts.mirror);
      return false;
    }

    if (sheet.standingHeight) {
      this.standingHeight = sheet.standingHeight;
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

    const frameKey = `${sheet.id}|${clip.row}|${col}|${opts.mirror ? 1 : 0}`;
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
      this.texture.needsUpdate = true;
    }
    return true;
  }

  private drawFallback(clipId: string, mirror: boolean): void {
    let pose: Pose = 'idle0';
    if (clipId === 'attack') pose = 'attack';
    else if (clipId === 'cast') pose = 'cast';
    else if (clipId === 'death') pose = 'downed';

    const fbKey = `efb|${this.visualKind}|${pose}|${mirror ? 1 : 0}`;
    if (fbKey === this.lastFrameKey) return;
    this.lastFrameKey = fbKey;

    const set = getSpriteSet(this.visualKind);
    const tex = set.frames[mirror ? 'left' : 'right'][pose];
    const src = tex.image as HTMLCanvasElement | undefined;
    if (!src) return;

    this.ctx.clearRect(0, 0, ENEMY_SHEET_CELL_W, ENEMY_SHEET_CELL_H);
    this.ctx.save();
    this.ctx.imageSmoothingEnabled = false;
    const drawSize = 210;
    this.ctx.drawImage(
      src,
      Math.round(ENEMY_SHEET_ANCHOR_X - drawSize * 0.5),
      ENEMY_SHEET_ANCHOR_Y - drawSize,
      drawSize,
      drawSize,
    );
    this.ctx.restore();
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
