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

export interface SpriteSheetDef {
  id: string;
  label: string;
  sourceFile: string;
  imageUrl: string;
  portraitUrl: string;
  referenceHeight: number;
  displayScale: number;
  clips: SpriteClipDef[];
  frameMetrics: FrameMetrics[][];
}

export interface SpriteSheetManifest {
  version: number;
  cellWidth: number;
  cellHeight: number;
  cols: number;
  rows: number;
  anchorX: number;
  anchorY: number;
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

const MANIFEST_URL = './assets/sprites/artificer/artificer_sheets.json';

let manifestPromise: Promise<SpriteSheetManifest> | null = null;
const imageCache = new Map<string, Promise<HTMLImageElement>>();

export function loadArtificerManifest(): Promise<SpriteSheetManifest> {
  if (!manifestPromise) {
    manifestPromise = fetch(MANIFEST_URL).then(async (res) => {
      if (!res.ok) {
        manifestPromise = null;
        throw new Error(`Failed to load sprite manifest (${res.status} ${res.statusText})`);
      }
      return (await res.json()) as SpriteSheetManifest;
    });
  }
  return manifestPromise;
}

export function loadSpriteSheetImage(url: string): Promise<HTMLImageElement> {
  const cached = imageCache.get(url);
  if (cached) return cached;

  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => {
      imageCache.delete(url);
      reject(new Error(`Failed to load sprite sheet image: ${url}`));
    };
    img.src = url;
  });

  imageCache.set(url, promise);
  return promise;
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
