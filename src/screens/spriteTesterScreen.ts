import * as THREE from 'three';
import type { Router, Screen } from '../app/router.ts';
import type { ScreenId } from '../app/stateMachine.ts';
import type { IAudioManager } from '../audio/audioManager.ts';
import { SPELLS } from '../data/spells.ts';
import {
  ALL_ARENA_THEMES,
  type ArenaThemeId,
} from '../render/dioramas/arenaDiorama.ts';
import type { SceneManager } from '../render/sceneManager.ts';
import {
  ensureSpellVfxLoaded,
  loadSpellVfxManifest,
  type SpellVfxDef,
  type SpellVfxManifest,
} from '../render/spellVfxLoader.ts';
import { getSpriteSet } from '../render/spriteFactory.ts';
import {
  ensureHeroSheetLoaded,
  loadHeroSpriteManifest,
  renderSpriteCellToCanvas,
  type FrameNudge,
  type SpriteClipDef,
  type SpriteClipPreset,
  type SpriteSheetDef,
  type SpriteSheetManifest,
} from '../render/spriteSheetLoader.ts';
import { VfxManager } from '../render/vfxManager.ts';
import { applyPaperSurface } from '../ui/paperTheme.ts';
import type { ToastUI } from '../ui/toast.ts';

type TesterMode = 'heroes' | 'spells';
type LoopMode = 'loop' | 'pingpong' | 'once';
type PreviewBgMode = 'checker' | 'dark' | 'parchment';

interface ClipTrimState {
  order: number[];
  enabled: number[];
  fps: number;
  nudges: Record<number, FrameNudge>;
}

interface PersistedTesterState {
  version: 2;
  activeSheetId?: string;
  activeClipId?: string;
  arenaTheme?: ArenaThemeId;
  worldScale?: number;
  smoothFilter?: boolean;
  showRefFighter?: boolean;
  compareBoth?: boolean;
  clips?: Record<string, Record<string, ClipTrimState>>;
}

interface OneShotState {
  clipId: string;
  activeIdx: number;
  acc: number;
  holdAtEnd: boolean;
}

interface Rig3D {
  group: THREE.Group;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  material: THREE.MeshStandardMaterial;
  depthMaterial: THREE.MeshDepthMaterial;
  mesh: THREE.Mesh;
  ring: THREE.Mesh;
  lastKey: string;
}

const STORAGE_KEY = 'nat1.spriteTester.v2';
const BASE_WORLD_SIZE = 8.6;
const PATROL_MIN_X = -18;
const PATROL_MAX_X = 14;
const WALK_SPEED = 12;

const ARENA_THEME_LABELS: Record<ArenaThemeId, string> = {
  act1_classic: 'Act 1 · Classic Courtyard',
  act1_stone_hard: 'Act 1 · Stone Ruin',
  act1_lava_boss: 'Act 1 · Lava Forge Boss',
  act2_jungle_easy: 'Act 2 · Jungle Glade',
  act2_magic_hard: 'Act 2 · Arcane Sanctum',
  act2_ice_boss: 'Act 2 · Glacial Cavern Boss',
  act3_poison_easy: 'Act 3 · Blight Mire',
  act3_magic_hard: 'Act 3 · Astral Rift',
  act3_balls_boss: 'Act 3 · Hellfire Throne Boss',
};

function formatClassLabel(classId: string): string {
  return classId ? classId.charAt(0).toUpperCase() + classId.slice(1) : '';
}

export class SpriteTesterScreen implements Screen {
  private root: HTMLElement | null = null;
  private manifest: SpriteSheetManifest | null = null;
  private sheetImages = new Map<string, HTMLImageElement>();
  private clipConfigs: Record<string, Record<string, ClipTrimState>> = {};

  private activeSheetId = 'fighter_melee';
  private activeClipId = 'walk';
  private arenaTheme: ArenaThemeId = 'act1_stone_hard';
  private loadSeq = 0;

  private playing = true;
  private mirror = false;
  private loopMode: LoopMode = 'loop';
  private onionSkin = false;
  private showGuides = true;
  private previewBg: PreviewBgMode = 'checker';

  private playPos = 0;
  private pingDir: 1 | -1 = 1;
  private playAcc = 0;
  private prevActiveCol: number | null = null;

  private walkPatrol = false;
  private patrolDir: 1 | -1 = 1;
  private walkTarget: { x: number; z: number } | null = null;
  private walkAnimPos = 0;
  private walkAnimAcc = 0;
  private oneShot: OneShotState | null = null;
  private holdIdle3D = false;

  private showRefFighter = true;
  private compareBoth = false;
  private worldScale = 1.0;
  private smoothFilter = true;

  private primaryRig: Rig3D | null = null;
  private primaryPos = { x: -2, z: 0 };
  private compareRig: Rig3D | null = null;
  private refFighterGroup: THREE.Group | null = null;

  // Cached DOM references
  private classSelectEl: HTMLSelectElement | null = null;
  private variantSwitchEl: HTMLElement | null = null;
  private sheetBtns: Map<string, HTMLButtonElement> = new Map();
  private clipGridEl: HTMLElement | null = null;
  private clipBtns: Map<string, HTMLButtonElement> = new Map();
  private quickRowEl: HTMLElement | null = null;
  private previewCanvas: HTMLCanvasElement | null = null;
  private previewCtx: CanvasRenderingContext2D | null = null;
  private previewStageBox: HTMLElement | null = null;
  private playBtn: HTMLButtonElement | null = null;
  private flipBtn: HTMLButtonElement | null = null;
  private loopBtn: HTMLButtonElement | null = null;
  private onionBtn: HTMLButtonElement | null = null;
  private guidesBtn: HTMLButtonElement | null = null;
  private bgBtn: HTMLButtonElement | null = null;
  private fpsSlider: HTMLInputElement | null = null;
  private fpsReadout: HTMLElement | null = null;
  private frameReadout: HTMLElement | null = null;

  private patrolBtn: HTMLButtonElement | null = null;
  private refBtn: HTMLButtonElement | null = null;
  private compareBtn: HTMLButtonElement | null = null;
  private filterBtn: HTMLButtonElement | null = null;
  private scaleSlider: HTMLInputElement | null = null;
  private scaleReadout: HTMLElement | null = null;
  private statusLineEl: HTMLElement | null = null;

  private noteEl: HTMLElement | null = null;
  private presetsRowEl: HTMLElement | null = null;
  private frameStripEl: HTMLElement | null = null;
  private frameCardEls: Map<number, HTMLElement> = new Map();
  private lightboxModal: HTMLElement | null = null;
  private lightboxShowGrid = true;
  private jsonFallbackModal: HTMLElement | null = null;

  // Spells (Cantrips + L1) VFX mode state & DOM refs
  private mode: TesterMode = 'heroes';
  private spellManifest: SpellVfxManifest | null = null;
  private spellImages = new Map<string, HTMLImageElement>();
  private activeSpellId = 'chromatic_orb';
  private spellPlayPos = 0;
  private spellPlayAcc = 0;
  private spellPlaying = true;
  private spellFpsOverride: number | null = null;
  private spellVfxMgr: VfxManager | null = null;
  private spellTargetPos = new THREE.Vector3(-12, 2.2, 2);

  private modeHeroesBtn: HTMLButtonElement | null = null;
  private modeSpellsBtn: HTMLButtonElement | null = null;
  private heroTopGrpEl: HTMLElement | null = null;
  private spellTopGrpEl: HTMLElement | null = null;
  private heroPaneEl: HTMLElement | null = null;
  private spellPaneEl: HTMLElement | null = null;
  private arenaHintEl: HTMLElement | null = null;
  private spellSelectEl: HTMLSelectElement | null = null;
  private spellNoteEl: HTMLElement | null = null;
  private spellStageBox: HTMLElement | null = null;
  private spellPreviewCanvas: HTMLCanvasElement | null = null;
  private spellPreviewCtx: CanvasRenderingContext2D | null = null;
  private spellFrameReadout: HTMLElement | null = null;
  private spellPlayBtn: HTMLButtonElement | null = null;
  private spellBgBtn: HTMLButtonElement | null = null;
  private spellFpsSlider: HTMLInputElement | null = null;
  private spellFpsReadout: HTMLElement | null = null;
  private spellStripEl: HTMLElement | null = null;
  private spellFrameCardEls: Map<number, HTMLElement> = new Map();

  private pointerDownHandler: ((e: PointerEvent) => void) | null = null;
  private disposed = false;

  constructor(
    private readonly uiRoot: HTMLElement,
    private readonly router: Router,
    private readonly sceneManager: SceneManager,
    private readonly audio: IAudioManager,
    private readonly toast: ToastUI,
  ) {}

  public enter(_id: ScreenId): void {
    this.disposed = false;
    this.loadPersistedState();
    this.audio.startAmbient('none');
    this.audio.playMusic('none');

    this.sceneManager.setDiorama('arena', this.arenaTheme);
    this.sceneManager.setStagingVisual(false);

    this.buildLoadingShell();
    this.attachFloorClickHandler();

    void this.initAssets();
  }

  public exit(): void {
    this.disposed = true;
    this.loadSeq += 1;
    this.detachFloorClickHandler();
    this.dispose3DRigs();
    this.spellVfxMgr?.clearAll();
    this.spellVfxMgr = null;
    this.mode = 'heroes';
    this.hideLightbox();
    this.jsonFallbackModal?.remove();
    this.jsonFallbackModal = null;
    this.root?.remove();
    this.root = null;
    this.modeHeroesBtn = null;
    this.modeSpellsBtn = null;
    this.heroTopGrpEl = null;
    this.spellTopGrpEl = null;
    this.heroPaneEl = null;
    this.spellPaneEl = null;
    this.arenaHintEl = null;
    this.classSelectEl = null;
    this.variantSwitchEl = null;
    this.clipGridEl = null;
    this.quickRowEl = null;
    this.sheetBtns.clear();
    this.clipBtns.clear();
    this.frameCardEls.clear();
    this.previewCanvas = null;
    this.previewCtx = null;
    this.previewStageBox = null;
    this.spellSelectEl = null;
    this.spellNoteEl = null;
    this.spellStageBox = null;
    this.spellPreviewCanvas = null;
    this.spellPreviewCtx = null;
    this.spellFrameReadout = null;
    this.spellPlayBtn = null;
    this.spellBgBtn = null;
    this.spellFpsSlider = null;
    this.spellFpsReadout = null;
    this.spellStripEl = null;
    this.spellFrameCardEls.clear();
  }

  public update(realDt: number): void {
    if (!this.manifest || !this.root) return;
    const dt = Math.min(0.1, realDt);

    if (this.mode === 'spells') {
      this.updateSpellMode(dt);
      return;
    }

    const sheet = this.getActiveSheet();
    const img = this.sheetImages.get(sheet.id);
    if (!img) return;

    // 1. Advance 2D inspector playback
    const clip = this.getActiveClip(sheet);
    const activeFrames = this.getActiveFrames(sheet.id, clip);
    if (this.playing && activeFrames.length > 0) {
      const cfg = this.getClipConfig(sheet.id, clip);
      const stepSec = 1 / Math.max(1, cfg.fps);
      this.playAcc += dt;
      while (this.playAcc >= stepSec) {
        this.playAcc -= stepSec;
        this.advancePlayPos(activeFrames.length);
      }
    }

    // 2. Advance 3D rig movement & animation
    this.update3DMovement(sheet, dt);
    this.render2DPreview(sheet, img, clip);
    this.render3DRigs(sheet, img, clip, dt);
    this.syncActiveFrameHighlight();
  }

  public onKey(e: KeyboardEvent): boolean {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')
    ) {
      return false;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      if (this.jsonFallbackModal) {
        this.jsonFallbackModal.remove();
        this.jsonFallbackModal = null;
        return true;
      }
      if (this.lightboxModal) {
        this.hideLightbox();
        return true;
      }
      this.audio.play('blip');
      this.router.goTo('MAIN_MENU');
      return true;
    }

    if (this.mode === 'spells') {
      if (e.code === 'Space') {
        e.preventDefault();
        this.castSpellOn3DArena();
        return true;
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        const def = this.getActiveSpellDef();
        if (!def) return true;
        const delta = e.key === 'ArrowLeft' ? -1 : 1;
        const count = Math.max(1, def.frameCount);
        this.spellPlaying = false;
        this.spellPlayPos = (this.spellPlayPos + delta + count) % count;
        if (this.spellPlayBtn) {
          this.spellPlayBtn.textContent = 'Play';
          this.spellPlayBtn.classList.add('active');
        }
        this.syncSpellTransport(def);
        return true;
      }
      return false;
    }

    if (e.code === 'Space') {
      e.preventDefault();
      this.togglePlay();
      return true;
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      this.stepFrame(-1);
      return true;
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      this.stepFrame(1);
      return true;
    }
    const k = e.key.toLowerCase();
    if (k === 'f') {
      e.preventDefault();
      this.toggleMirror();
      return true;
    }
    if (k === 'o') {
      e.preventDefault();
      this.toggleOnionSkin();
      return true;
    }
    if (k === 'p') {
      e.preventDefault();
      this.toggleWalkPatrol();
      return true;
    }
    return false;
  }

  private async ensureClassSheetsLoaded(classId: string): Promise<void> {
    if (!this.manifest) return;
    const classSheets = this.manifest.sheets.filter((s) => s.classId === classId);
    const results = await Promise.all(
      classSheets.map(async (s) => {
        const existing = this.sheetImages.get(s.id);
        if (existing) return [s.id, existing] as const;
        const img = await ensureHeroSheetLoaded(s.id);
        return [s.id, img] as const;
      }),
    );
    if (this.disposed) return;
    for (const [id, img] of results) {
      if (img) this.sheetImages.set(id, img);
    }
  }

  private async initAssets(): Promise<void> {
    const seq = ++this.loadSeq;
    try {
      const manifest = await loadHeroSpriteManifest();
      if (this.disposed || seq !== this.loadSeq) return;

      this.manifest = manifest;
      this.sheetImages.clear();
      this.ensureDefaultClipConfigs(manifest);

      if (!manifest.sheets.some((s) => s.id === this.activeSheetId)) {
        this.activeSheetId =
          manifest.sheets.find((s) => s.id === 'fighter_melee')?.id ?? manifest.sheets[0].id;
      }
      const sheet = this.getActiveSheet();
      if (!sheet.clips.some((c) => c.id === this.activeClipId)) {
        this.activeClipId = sheet.clips[0].id;
      }

      await this.ensureClassSheetsLoaded(sheet.classId);
      if (this.disposed || seq !== this.loadSeq) return;
      if (!this.sheetImages.has(sheet.id)) {
        throw new Error(`Failed to load sprite sheet image for ${sheet.label}`);
      }

      this.root?.remove();
      this.root = null;
      this.buildUI();
      this.rebuild3DRigs();
      this.refreshInspector();
    } catch (err) {
      if (this.disposed) return;
      const msg = err instanceof Error ? err.message : String(err);
      if (this.root) {
        this.root.innerHTML = '';
        const errCard = document.createElement('div');
        errCard.className = 'parchment st-loading-card';
        applyPaperSurface(errCard);
        errCard.innerHTML = `
          <h2 class="title-font" style="margin:0 0 8px;">Failed to load Hero Sprite Sheets</h2>
          <p style="margin:0 0 12px;">${msg}</p>
        `;
        const back = document.createElement('button');
        back.type = 'button';
        back.className = 'retro-btn parchment-btn';
        back.textContent = '← Main Menu';
        back.addEventListener('click', () => this.router.goTo('MAIN_MENU'));
        errCard.appendChild(back);
        this.root.appendChild(errCard);
      }
    }
  }

  private buildLoadingShell(): void {
    this.root?.remove();
    const root = document.createElement('div');
    root.className = 'sprite-tester-screen';
    const card = document.createElement('div');
    card.className = 'parchment st-loading-card';
    applyPaperSurface(card);
    card.textContent = 'Loading hero sprite sheets...';
    root.appendChild(card);
    this.uiRoot.appendChild(root);
    this.root = root;
  }

  private loadPersistedState(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as PersistedTesterState;
      if (parsed.version !== 2) return;
      if (parsed.activeSheetId) this.activeSheetId = parsed.activeSheetId;
      if (parsed.activeClipId) this.activeClipId = parsed.activeClipId;
      if (parsed.arenaTheme && ALL_ARENA_THEMES.includes(parsed.arenaTheme)) {
        this.arenaTheme = parsed.arenaTheme;
      }
      if (typeof parsed.worldScale === 'number') {
        this.worldScale = Math.min(1.6, Math.max(0.6, parsed.worldScale));
      }
      if (typeof parsed.smoothFilter === 'boolean') this.smoothFilter = parsed.smoothFilter;
      if (typeof parsed.showRefFighter === 'boolean') this.showRefFighter = parsed.showRefFighter;
      if (typeof parsed.compareBoth === 'boolean') this.compareBoth = parsed.compareBoth;
      if (parsed.clips && typeof parsed.clips === 'object') {
        this.clipConfigs = parsed.clips;
      }
    } catch {
      // Ignore corrupt local state
    }
  }

  private savePersistedState(): void {
    try {
      const payload: PersistedTesterState = {
        version: 2,
        activeSheetId: this.activeSheetId,
        activeClipId: this.activeClipId,
        arenaTheme: this.arenaTheme,
        worldScale: this.worldScale,
        smoothFilter: this.smoothFilter,
        showRefFighter: this.showRefFighter,
        compareBoth: this.compareBoth,
        clips: this.clipConfigs,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }

  private ensureDefaultClipConfigs(manifest: SpriteSheetManifest): void {
    for (const sheet of manifest.sheets) {
      if (!this.clipConfigs[sheet.id]) {
        this.clipConfigs[sheet.id] = {};
      }
      for (const clip of sheet.clips) {
        const existing = this.clipConfigs[sheet.id][clip.id];
        if (!existing || !Array.isArray(existing.order) || !Array.isArray(existing.enabled)) {
          this.clipConfigs[sheet.id][clip.id] = this.makeDefaultClipConfig(clip);
        } else {
          // Sanitize against valid columns
          const valid = new Set(clip.allFrames);
          const order = existing.order.filter((c) => valid.has(c));
          for (const c of clip.allFrames) {
            if (!order.includes(c)) order.push(c);
          }
          const enabled = existing.enabled.filter((c) => valid.has(c));
          if (enabled.length === 0) enabled.push(order[0]);
          const fps =
            typeof existing.fps === 'number'
              ? Math.min(24, Math.max(1, Math.round(existing.fps)))
              : clip.defaultFps;
          const nudges: Record<number, FrameNudge> = {};
          for (const c of clip.allFrames) {
            const n = existing.nudges?.[c];
            if (n && (n.dx !== 0 || n.dy !== 0)) {
              nudges[c] = {
                dx: Math.min(20, Math.max(-20, Math.round(n.dx || 0))),
                dy: Math.min(20, Math.max(-20, Math.round(n.dy || 0))),
              };
            }
          }
          this.clipConfigs[sheet.id][clip.id] = { order, enabled, fps, nudges };
        }
      }
    }
  }

  private makeDefaultClipConfig(clip: SpriteClipDef): ClipTrimState {
    const startFrames =
      clip.recommendedFrames.length > 0 ? clip.recommendedFrames : clip.allFrames;
    return {
      order: [...clip.allFrames],
      enabled: [...startFrames],
      fps: clip.defaultFps,
      nudges: {},
    };
  }

  private getActiveSheet(): SpriteSheetDef {
    const sheets = this.manifest!.sheets;
    return sheets.find((s) => s.id === this.activeSheetId) ?? sheets[0];
  }

  private getOtherSheet(): SpriteSheetDef | null {
    const active = this.getActiveSheet();
    const sheets = this.manifest!.sheets;
    return sheets.find((s) => s.classId === active.classId && s.id !== active.id) ?? null;
  }

  private getActiveClip(sheet: SpriteSheetDef): SpriteClipDef {
    return sheet.clips.find((c) => c.id === this.activeClipId) ?? sheet.clips[0];
  }

  private getClipConfig(sheetId: string, clip: SpriteClipDef): ClipTrimState {
    if (!this.clipConfigs[sheetId]) this.clipConfigs[sheetId] = {};
    if (!this.clipConfigs[sheetId][clip.id]) {
      this.clipConfigs[sheetId][clip.id] = this.makeDefaultClipConfig(clip);
    }
    return this.clipConfigs[sheetId][clip.id];
  }

  private getActiveFrames(sheetId: string, clip: SpriteClipDef): number[] {
    const cfg = this.getClipConfig(sheetId, clip);
    const enabledSet = new Set(cfg.enabled);
    const ordered = cfg.order.filter((col) => enabledSet.has(col));
    return ordered.length > 0 ? ordered : [cfg.order[0] ?? clip.allFrames[0] ?? 0];
  }

  private getFrameNudge(cfg: ClipTrimState, col: number): FrameNudge {
    return cfg.nudges[col] ?? { dx: 0, dy: 0 };
  }

  private buildUI(): void {
    const manifest = this.manifest!;
    const root = document.createElement('div');
    root.className = 'sprite-tester-screen';

    // === Top Bar ===
    const topBar = document.createElement('header');
    topBar.className = 'parchment st-topbar';
    applyPaperSurface(topBar);

    const leftGrp = document.createElement('div');
    leftGrp.className = 'st-topbar-grp';

    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'retro-btn parchment-btn';
    backBtn.textContent = '← Main Menu';
    backBtn.addEventListener('click', () => {
      this.audio.play('blip');
      this.router.goTo('MAIN_MENU');
    });

    const titleSpan = document.createElement('span');
    titleSpan.className = 'st-topbar-title title-font';
    titleSpan.textContent = 'Sprite & Spell VFX Tester';

    const modeTabs = document.createElement('div');
    modeTabs.className = 'st-mode-tabs';
    this.modeHeroesBtn = this.makeBtn('Heroes', () => {
      this.audio.play('blip');
      void this.setMode('heroes');
    });
    this.modeHeroesBtn.classList.add('active');
    this.modeSpellsBtn = this.makeBtn('Spells (50)', () => {
      this.audio.play('blip');
      void this.setMode('spells');
    });
    modeTabs.append(this.modeHeroesBtn, this.modeSpellsBtn);

    leftGrp.append(backBtn, titleSpan, modeTabs);

    const heroTopGrp = document.createElement('div');
    heroTopGrp.className = 'st-topbar-grp';
    this.heroTopGrpEl = heroTopGrp;

    const classSelect = document.createElement('select');
    classSelect.className = 'retro-select st-arena-select';
    classSelect.title = 'Select Hero Class';
    const seenClasses: string[] = [];
    for (const s of manifest.sheets) {
      if (!seenClasses.includes(s.classId)) seenClasses.push(s.classId);
    }
    const activeSheet = this.getActiveSheet();
    for (const cid of seenClasses) {
      const opt = document.createElement('option');
      opt.value = cid;
      opt.textContent = formatClassLabel(cid);
      opt.selected = cid === activeSheet.classId;
      classSelect.appendChild(opt);
    }
    classSelect.addEventListener('change', () => {
      this.audio.play('blip');
      void this.selectClass(classSelect.value);
    });
    this.classSelectEl = classSelect;

    const variantSwitch = document.createElement('div');
    variantSwitch.className = 'st-topbar-grp';
    this.variantSwitchEl = variantSwitch;
    this.rebuildVariantButtons();

    const fullSheetBtn = document.createElement('button');
    fullSheetBtn.type = 'button';
    fullSheetBtn.className = 'retro-btn';
    fullSheetBtn.textContent = 'Full 8×9 Sheet';
    fullSheetBtn.addEventListener('click', () => {
      this.audio.play('blip');
      this.showLightbox();
    });

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'retro-btn primary';
    copyBtn.textContent = 'Copy Trimmed JSON';
    copyBtn.addEventListener('click', () => {
      this.audio.play('confirm');
      void this.copyTrimmedJson();
    });

    const resetAllBtn = document.createElement('button');
    resetAllBtn.type = 'button';
    resetAllBtn.className = 'retro-btn';
    resetAllBtn.textContent = 'Reset All';
    resetAllBtn.addEventListener('click', () => {
      this.audio.play('blip');
      this.resetAllSheets();
    });

    heroTopGrp.append(classSelect, variantSwitch, fullSheetBtn, copyBtn, resetAllBtn);

    const spellTopGrp = document.createElement('div');
    spellTopGrp.className = 'st-topbar-grp hidden';
    this.spellTopGrpEl = spellTopGrp;

    const spellSelect = document.createElement('select');
    spellSelect.className = 'retro-select st-arena-select';
    spellSelect.title = 'Select Cantrip / Level 1 Spell VFX';
    spellSelect.addEventListener('change', () => {
      this.audio.play('blip');
      void this.selectSpell(spellSelect.value);
    });
    this.spellSelectEl = spellSelect;

    const castArenaBtn = document.createElement('button');
    castArenaBtn.type = 'button';
    castArenaBtn.className = 'retro-btn primary';
    castArenaBtn.textContent = 'Cast on 3D Arena';
    castArenaBtn.addEventListener('click', () => {
      this.audio.play('confirm');
      this.castSpellOn3DArena();
    });

    const copySpellBtn = document.createElement('button');
    copySpellBtn.type = 'button';
    copySpellBtn.className = 'retro-btn';
    copySpellBtn.textContent = 'Copy Spell Map JSON';
    copySpellBtn.addEventListener('click', () => {
      this.audio.play('confirm');
      void this.copySpellMapJson();
    });

    spellTopGrp.append(spellSelect, castArenaBtn, copySpellBtn);

    const rightGrp = document.createElement('div');
    rightGrp.className = 'st-topbar-grp';

    const arenaSelect = document.createElement('select');
    arenaSelect.className = 'retro-select st-arena-select';
    arenaSelect.title = 'Select 3D Arena Backdrop';
    for (const theme of ALL_ARENA_THEMES) {
      const opt = document.createElement('option');
      opt.value = theme;
      opt.textContent = ARENA_THEME_LABELS[theme] ?? theme;
      opt.selected = theme === this.arenaTheme;
      arenaSelect.appendChild(opt);
    }
    arenaSelect.addEventListener('change', () => {
      this.arenaTheme = arenaSelect.value as ArenaThemeId;
      this.sceneManager.setArenaTheme(this.arenaTheme);
      this.savePersistedState();
    });

    rightGrp.append(arenaSelect);
    topBar.append(leftGrp, heroTopGrp, spellTopGrp, rightGrp);
    root.appendChild(topBar);

    // === Arena Click Hint Pill (bottom-left over 3D view) ===
    const arenaHint = document.createElement('div');
    arenaHint.className = 'parchment st-arena-hint';
    applyPaperSurface(arenaHint);
    arenaHint.textContent =
      'Click anywhere on the 3D arena floor to walk there · Keys: [Space] Play · [◀/▶] Step · [F] Flip · [O] Onion · [P] Patrol · [Esc] Exit';
    root.appendChild(arenaHint);
    this.arenaHintEl = arenaHint;

    // === Right-Side Inspector Drawer ===
    const drawer = document.createElement('aside');
    drawer.className = 'parchment st-inspector';
    applyPaperSurface(drawer);

    const heroPane = document.createElement('div');
    heroPane.className = 'st-inspector-pane';
    this.heroPaneEl = heroPane;

    // 1. Clip Selector
    const clipSec = document.createElement('section');
    clipSec.className = 'st-section';
    const clipHead = document.createElement('div');
    clipHead.className = 'st-sec-head';
    clipHead.textContent = '1. Animation Clip (Rows 0–8)';
    const clipGrid = document.createElement('div');
    clipGrid.className = 'st-clip-grid';
    this.clipGridEl = clipGrid;
    this.rebuildClipButtons();
    clipSec.append(clipHead, clipGrid);
    heroPane.appendChild(clipSec);

    // 2. 2D Close-Up Stage & Transport
    const stageSec = document.createElement('section');
    stageSec.className = 'st-section';
    const stageHead = document.createElement('div');
    stageHead.className = 'st-sec-head';
    const stageTitle = document.createElement('span');
    stageTitle.textContent = '2. 2D Close-Up Stage';
    this.frameReadout = document.createElement('span');
    this.frameReadout.className = 'st-frame-readout';
    stageHead.append(stageTitle, this.frameReadout);

    const stageRow = document.createElement('div');
    stageRow.className = 'st-stage-row';

    const stageBox = document.createElement('div');
    stageBox.className = `st-preview-box bg-${this.previewBg}`;
    stageBox.dataset.noPaperBg = '1';
    const previewCanvas = document.createElement('canvas');
    previewCanvas.width = 275;
    previewCanvas.height = 200;
    previewCanvas.className = 'st-preview-canvas';
    previewCanvas.dataset.noPaperBg = '1';
    stageBox.appendChild(previewCanvas);
    this.previewStageBox = stageBox;
    this.previewCanvas = previewCanvas;
    this.previewCtx = previewCanvas.getContext('2d');

    const transportCol = document.createElement('div');
    transportCol.className = 'st-transport-col';

    const trRow1 = document.createElement('div');
    trRow1.className = 'st-btn-row';
    this.playBtn = this.makeBtn('Pause', () => this.togglePlay());
    const prevBtn = this.makeBtn('◀', () => this.stepFrame(-1), 'Previous frame');
    const nextBtn = this.makeBtn('▶', () => this.stepFrame(1), 'Next frame');
    trRow1.append(this.playBtn, prevBtn, nextBtn);

    const trRow2 = document.createElement('div');
    trRow2.className = 'st-btn-row';
    this.flipBtn = this.makeBtn('Flip: R', () => this.toggleMirror());
    this.loopBtn = this.makeBtn('Loop', () => this.cycleLoopMode());
    trRow2.append(this.flipBtn, this.loopBtn);

    const trRow3 = document.createElement('div');
    trRow3.className = 'st-btn-row';
    this.onionBtn = this.makeBtn('Onion: OFF', () => this.toggleOnionSkin());
    this.guidesBtn = this.makeBtn('Guides: ON', () => this.toggleGuides());
    this.bgBtn = this.makeBtn('BG: Check', () => this.cyclePreviewBg());
    trRow3.append(this.onionBtn, this.guidesBtn, this.bgBtn);

    const fpsRow = document.createElement('div');
    fpsRow.className = 'st-slider-row';
    const fpsLbl = document.createElement('label');
    fpsLbl.textContent = 'FPS:';
    this.fpsSlider = document.createElement('input');
    this.fpsSlider.type = 'range';
    this.fpsSlider.min = '1';
    this.fpsSlider.max = '24';
    this.fpsSlider.step = '1';
    this.fpsSlider.addEventListener('input', () => {
      const sheet = this.getActiveSheet();
      const clip = this.getActiveClip(sheet);
      const cfg = this.getClipConfig(sheet.id, clip);
      cfg.fps = Number(this.fpsSlider!.value);
      this.syncTransportControls(clip, cfg);
      this.savePersistedState();
    });
    this.fpsReadout = document.createElement('span');
    this.fpsReadout.className = 'st-slider-val';
    fpsRow.append(fpsLbl, this.fpsSlider, this.fpsReadout);

    transportCol.append(trRow1, trRow2, trRow3, fpsRow);
    stageRow.append(stageBox, transportCol);
    stageSec.append(stageHead, stageRow);
    heroPane.appendChild(stageSec);

    // 3. 3D Arena Controls Strip
    const arenaSec = document.createElement('section');
    arenaSec.className = 'st-section';
    const arenaHead = document.createElement('div');
    arenaHead.className = 'st-sec-head';
    const arenaTitle = document.createElement('span');
    arenaTitle.textContent = '3. Live 3D Arena Controls';
    this.statusLineEl = document.createElement('span');
    this.statusLineEl.className = 'st-frame-readout';
    arenaHead.append(arenaTitle, this.statusLineEl);

    const arenaRow1 = document.createElement('div');
    arenaRow1.className = 'st-btn-row st-wrap-row';
    this.patrolBtn = this.makeBtn('Walk Patrol (P): OFF', () => this.toggleWalkPatrol());
    this.refBtn = this.makeBtn('Ref Fighter: ON', () => this.toggleRefFighter());
    this.compareBtn = this.makeBtn('Compare Both: OFF', () => this.toggleCompareBoth());
    this.filterBtn = this.makeBtn('Filter: Smooth', () => this.toggleFilterMode());
    arenaRow1.append(this.patrolBtn, this.refBtn, this.compareBtn, this.filterBtn);

    const scaleRow = document.createElement('div');
    scaleRow.className = 'st-slider-row';
    const scaleLbl = document.createElement('label');
    scaleLbl.textContent = '3D Scale:';
    this.scaleSlider = document.createElement('input');
    this.scaleSlider.type = 'range';
    this.scaleSlider.min = '0.6';
    this.scaleSlider.max = '1.6';
    this.scaleSlider.step = '0.05';
    this.scaleSlider.value = String(this.worldScale);
    this.scaleSlider.addEventListener('input', () => {
      this.worldScale = Number(this.scaleSlider!.value);
      this.apply3DScale();
      this.sync3DControls();
      this.savePersistedState();
    });
    this.scaleReadout = document.createElement('span');
    this.scaleReadout.className = 'st-slider-val';
    scaleRow.append(scaleLbl, this.scaleSlider, this.scaleReadout);

    const quickHead = document.createElement('div');
    quickHead.className = 'st-sub-label';
    quickHead.textContent = 'Quick One-Shot 3D Triggers:';
    const quickRow = document.createElement('div');
    quickRow.className = 'st-btn-row st-wrap-row';
    this.quickRowEl = quickRow;
    this.rebuildQuickTriggers();

    arenaSec.append(arenaHead, arenaRow1, scaleRow, quickHead, quickRow);
    heroPane.appendChild(arenaSec);

    // 4. QA Note Banner
    this.noteEl = document.createElement('div');
    this.noteEl.className = 'st-qa-note';
    heroPane.appendChild(this.noteEl);

    // 5. Trim Presets Row
    const presetSec = document.createElement('section');
    presetSec.className = 'st-section';
    const presetHead = document.createElement('div');
    presetHead.className = 'st-sec-head';
    presetHead.textContent = '4. Trim Presets';
    this.presetsRowEl = document.createElement('div');
    this.presetsRowEl.className = 'st-btn-row st-wrap-row';
    presetSec.append(presetHead, this.presetsRowEl);
    heroPane.appendChild(presetSec);

    // 6. Interactive Frame Strip & Trimmer
    const stripSec = document.createElement('section');
    stripSec.className = 'st-section';
    const stripHead = document.createElement('div');
    stripHead.className = 'st-sec-head';
    stripHead.textContent = '5. Frame Trimmer (Click thumb to toggle · ◀/▶ order · X/Y nudge)';
    this.frameStripEl = document.createElement('div');
    this.frameStripEl.className = 'st-frame-strip';
    stripSec.append(stripHead, this.frameStripEl);
    heroPane.appendChild(stripSec);

    drawer.appendChild(heroPane);

    // === Spells (Cantrips + L1) Inspector Pane ===
    const spellPane = document.createElement('div');
    spellPane.className = 'st-inspector-pane hidden';
    this.spellPaneEl = spellPane;

    // 1. Spell Note & 5e Summary
    const spellNoteSec = document.createElement('section');
    spellNoteSec.className = 'st-section';
    const spellNoteHead = document.createElement('div');
    spellNoteHead.className = 'st-sec-head';
    spellNoteHead.textContent = '1. Spell Placement & 5e Summary';
    this.spellNoteEl = document.createElement('div');
    this.spellNoteEl.className = 'st-spell-desc';
    spellNoteSec.append(spellNoteHead, this.spellNoteEl);
    spellPane.appendChild(spellNoteSec);

    // 2. 2D Spell Strip Stage & Transport
    const spellStageSec = document.createElement('section');
    spellStageSec.className = 'st-section';
    const spellStageHead = document.createElement('div');
    spellStageHead.className = 'st-sec-head';
    const spellStageTitle = document.createElement('span');
    spellStageTitle.textContent = '2. 2D Spell VFX Stage';
    this.spellFrameReadout = document.createElement('span');
    this.spellFrameReadout.className = 'st-frame-readout';
    spellStageHead.append(spellStageTitle, this.spellFrameReadout);

    const spellStageRow = document.createElement('div');
    spellStageRow.className = 'st-stage-row';

    const spellStageBox = document.createElement('div');
    spellStageBox.className = `st-preview-box st-spell-preview bg-${this.previewBg}`;
    spellStageBox.dataset.noPaperBg = '1';
    const spellPreviewCanvas = document.createElement('canvas');
    spellPreviewCanvas.width = 256;
    spellPreviewCanvas.height = 256;
    spellPreviewCanvas.className = 'st-preview-canvas';
    spellPreviewCanvas.dataset.noPaperBg = '1';
    spellStageBox.appendChild(spellPreviewCanvas);
    this.spellStageBox = spellStageBox;
    this.spellPreviewCanvas = spellPreviewCanvas;
    this.spellPreviewCtx = spellPreviewCanvas.getContext('2d');

    const spellTransportCol = document.createElement('div');
    spellTransportCol.className = 'st-transport-col';

    const strRow1 = document.createElement('div');
    strRow1.className = 'st-btn-row';
    this.spellPlayBtn = this.makeBtn('Pause', () => {
      this.spellPlaying = !this.spellPlaying;
      const def = this.getActiveSpellDef();
      if (this.spellPlayBtn) {
        this.spellPlayBtn.textContent = this.spellPlaying ? 'Pause' : 'Play';
        this.spellPlayBtn.classList.toggle('active', !this.spellPlaying);
      }
      if (def) this.syncSpellTransport(def);
    });
    const spPrevBtn = this.makeBtn('◀', () => {
      const def = this.getActiveSpellDef();
      if (!def) return;
      this.spellPlaying = false;
      this.spellPlayPos = (this.spellPlayPos - 1 + def.frameCount) % Math.max(1, def.frameCount);
      if (this.spellPlayBtn) {
        this.spellPlayBtn.textContent = 'Play';
        this.spellPlayBtn.classList.add('active');
      }
      this.syncSpellTransport(def);
    }, 'Previous frame');
    const spNextBtn = this.makeBtn('▶', () => {
      const def = this.getActiveSpellDef();
      if (!def) return;
      this.spellPlaying = false;
      this.spellPlayPos = (this.spellPlayPos + 1) % Math.max(1, def.frameCount);
      if (this.spellPlayBtn) {
        this.spellPlayBtn.textContent = 'Play';
        this.spellPlayBtn.classList.add('active');
      }
      this.syncSpellTransport(def);
    }, 'Next frame');
    strRow1.append(this.spellPlayBtn, spPrevBtn, spNextBtn);

    const strRow2 = document.createElement('div');
    strRow2.className = 'st-btn-row';
    this.spellBgBtn = this.makeBtn('BG: Check', () => {
      this.cyclePreviewBg();
      const def = this.getActiveSpellDef();
      if (def) {
        if (this.spellBgBtn) {
          const bgLbl =
            this.previewBg === 'checker'
              ? 'Check'
              : this.previewBg === 'dark'
                ? 'Dark'
                : 'Paper';
          this.spellBgBtn.textContent = `BG: ${bgLbl}`;
        }
        if (this.spellStageBox) {
          this.spellStageBox.classList.remove('bg-checker', 'bg-dark', 'bg-parchment');
          this.spellStageBox.classList.add(`bg-${this.previewBg}`);
        }
      }
    });
    const cast3DBtn = this.makeBtn('Cast 3D [Space]', () => {
      this.audio.play('confirm');
      this.castSpellOn3DArena();
    });
    strRow2.append(this.spellBgBtn, cast3DBtn);

    const spFpsRow = document.createElement('div');
    spFpsRow.className = 'st-slider-row';
    const spFpsLbl = document.createElement('label');
    spFpsLbl.textContent = 'FPS:';
    this.spellFpsSlider = document.createElement('input');
    this.spellFpsSlider.type = 'range';
    this.spellFpsSlider.min = '1';
    this.spellFpsSlider.max = '24';
    this.spellFpsSlider.step = '1';
    this.spellFpsSlider.addEventListener('input', () => {
      this.spellFpsOverride = Number(this.spellFpsSlider!.value);
      if (this.spellFpsReadout) {
        this.spellFpsReadout.textContent = `${this.spellFpsOverride}`;
      }
    });
    this.spellFpsReadout = document.createElement('span');
    this.spellFpsReadout.className = 'st-slider-val';
    spFpsRow.append(spFpsLbl, this.spellFpsSlider, this.spellFpsReadout);

    spellTransportCol.append(strRow1, strRow2, spFpsRow);
    spellStageRow.append(spellStageBox, spellTransportCol);
    spellStageSec.append(spellStageHead, spellStageRow);
    spellPane.appendChild(spellStageSec);

    // 3. Interactive Spell Frame Strip
    const spellStripSec = document.createElement('section');
    spellStripSec.className = 'st-section';
    const spellStripHead = document.createElement('div');
    spellStripHead.className = 'st-sec-head';
    spellStripHead.textContent = '3. Spell Frame Strip (Click thumb to inspect frame)';
    this.spellStripEl = document.createElement('div');
    this.spellStripEl.className = 'st-frame-strip';
    spellStripSec.append(spellStripHead, this.spellStripEl);
    spellPane.appendChild(spellStripSec);

    drawer.appendChild(spellPane);

    root.appendChild(drawer);
    this.uiRoot.appendChild(root);
    this.root = root;
  }

  private rebuildVariantButtons(): void {
    if (!this.manifest || !this.variantSwitchEl) return;
    const active = this.getActiveSheet();
    const classSheets = this.manifest.sheets.filter((s) => s.classId === active.classId);

    this.variantSwitchEl.innerHTML = '';
    this.sheetBtns.clear();
    for (const s of classSheets) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'retro-btn';
      btn.textContent = s.variantLabel;
      btn.classList.toggle('active', s.id === active.id);
      btn.addEventListener('click', () => {
        this.audio.play('blip');
        void this.selectSheet(s.id);
      });
      this.variantSwitchEl.appendChild(btn);
      this.sheetBtns.set(s.id, btn);
    }
  }

  private rebuildClipButtons(): void {
    if (!this.manifest || !this.clipGridEl) return;
    const active = this.getActiveSheet();
    const activeClip = this.getActiveClip(active);

    this.clipGridEl.innerHTML = '';
    this.clipBtns.clear();
    for (const clip of active.clips) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'retro-btn st-clip-btn';
      b.textContent = clip.label;
      b.classList.toggle('active', clip.id === activeClip.id);
      b.addEventListener('click', () => {
        this.audio.play('blip');
        this.selectClip(clip.id);
      });
      this.clipGridEl.appendChild(b);
      this.clipBtns.set(clip.id, b);
    }
  }

  private rebuildQuickTriggers(): void {
    if (!this.manifest || !this.quickRowEl) return;
    const active = this.getActiveSheet();
    this.quickRowEl.innerHTML = '';

    const coreIds = ['attack', 'cast', 'hurt', 'jump', 'death'];
    const ordered: SpriteClipDef[] = [];
    for (const id of coreIds) {
      const found = active.clips.find((c) => c.id === id);
      if (found) ordered.push(found);
    }
    for (const c of active.clips) {
      if (c.row === 5 && c.id !== 'row5_all' && !ordered.includes(c)) {
        ordered.push(c);
      }
    }

    const coreLabelMap: Record<string, string> = {
      attack: 'Attack',
      cast: 'Cast',
      hurt: 'Hurt',
      jump: 'Jump',
      death: 'Death',
    };

    for (const clip of ordered) {
      const shortLabel =
        coreLabelMap[clip.id] ?? clip.label.replace(/\s*\(.*\)/, '').trim();
      const qb = this.makeBtn(shortLabel, () => {
        this.audio.play('blip');
        this.triggerOneShot3D(clip.id);
      });
      qb.classList.add('st-mini-btn');
      this.quickRowEl.appendChild(qb);
    }
  }

  private makeBtn(label: string, onClick: () => void, title?: string): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'retro-btn st-ctrl-btn';
    b.textContent = label;
    if (title) b.title = title;
    b.addEventListener('click', () => {
      b.blur();
      onClick();
    });
    return b;
  }

  private async selectClass(classId: string): Promise<void> {
    if (!this.manifest) return;
    const cur = this.getActiveSheet();
    if (cur.classId === classId) return;
    const defId = this.manifest.classDefaults?.[classId]?.default;
    const next =
      this.manifest.sheets.find((s) => s.id === defId) ??
      this.manifest.sheets.find((s) => s.classId === classId);
    if (!next) return;
    await this.selectSheet(next.id);
  }

  private async selectSheet(sheetId: string): Promise<void> {
    if (!this.manifest) return;
    const target = this.manifest.sheets.find((s) => s.id === sheetId);
    if (!target) return;
    if (this.activeSheetId === sheetId && this.sheetImages.has(sheetId)) return;

    const seq = ++this.loadSeq;
    this.activeSheetId = sheetId;
    if (!target.clips.some((c) => c.id === this.activeClipId)) {
      this.activeClipId =
        target.clips.find((c) => c.id === 'walk')?.id ?? target.clips[0]?.id ?? 'idle';
    }
    this.playPos = 0;
    this.pingDir = 1;
    this.playAcc = 0;
    this.prevActiveCol = null;
    this.oneShot = null;
    this.holdIdle3D = false;
    this.savePersistedState();

    if (this.statusLineEl) {
      this.statusLineEl.textContent = `Loading ${formatClassLabel(target.classId)}...`;
    }

    await this.ensureClassSheetsLoaded(target.classId);
    if (this.disposed || seq !== this.loadSeq) return;

    this.apply3DScale();
    if (this.primaryRig) this.primaryRig.lastKey = '';
    if (this.compareRig) this.compareRig.lastKey = '';
    this.refreshInspector();
  }

  private selectClip(clipId: string): void {
    this.activeClipId = clipId;
    this.playPos = 0;
    this.pingDir = 1;
    this.playAcc = 0;
    this.prevActiveCol = null;
    this.oneShot = null;
    this.holdIdle3D = false;
    this.walkTarget = null;
    if (clipId !== 'walk' && this.walkPatrol) {
      this.walkPatrol = false;
    }
    const sheet = this.getActiveSheet();
    const clip = this.getActiveClip(sheet);
    this.loopMode = clip.loop === 'once' ? 'once' : 'loop';
    this.playing = true;
    this.savePersistedState();
    this.refreshInspector();
  }

  private togglePlay(): void {
    this.oneShot = null;
    this.holdIdle3D = false;
    this.playing = !this.playing;
    if (this.playing) {
      const sheet = this.getActiveSheet();
      const clip = this.getActiveClip(sheet);
      const active = this.getActiveFrames(sheet.id, clip);
      if (this.loopMode === 'once' && this.playPos >= active.length - 1) {
        this.playPos = 0;
      }
    }
    this.syncTransportControls();
    this.sync3DControls();
  }

  private stepFrame(delta: number): void {
    if (!this.manifest) return;
    const sheet = this.getActiveSheet();
    const clip = this.getActiveClip(sheet);
    const active = this.getActiveFrames(sheet.id, clip);
    if (active.length === 0) return;

    this.playing = false;
    this.oneShot = null;
    this.holdIdle3D = false;
    this.prevActiveCol = active[Math.min(this.playPos, active.length - 1)] ?? null;
    this.playPos = (this.playPos + delta + active.length) % active.length;
    this.syncTransportControls(clip);
    this.sync3DControls();
    this.syncActiveFrameHighlight();
  }

  private toggleMirror(): void {
    this.mirror = !this.mirror;
    this.syncTransportControls();
  }

  private cycleLoopMode(): void {
    const order: LoopMode[] = ['loop', 'pingpong', 'once'];
    this.loopMode = order[(order.indexOf(this.loopMode) + 1) % order.length];
    this.pingDir = 1;
    this.syncTransportControls();
  }

  private toggleOnionSkin(): void {
    this.onionSkin = !this.onionSkin;
    this.syncTransportControls();
  }

  private toggleGuides(): void {
    this.showGuides = !this.showGuides;
    this.syncTransportControls();
  }

  private cyclePreviewBg(): void {
    const order: PreviewBgMode[] = ['checker', 'dark', 'parchment'];
    this.previewBg = order[(order.indexOf(this.previewBg) + 1) % order.length];
    if (this.previewStageBox) {
      this.previewStageBox.classList.remove('bg-checker', 'bg-dark', 'bg-parchment');
      this.previewStageBox.classList.add(`bg-${this.previewBg}`);
    }
    this.syncTransportControls();
  }

  private toggleWalkPatrol(): void {
    this.walkPatrol = !this.walkPatrol;
    this.walkTarget = null;
    this.oneShot = null;
    this.holdIdle3D = false;
    if (this.walkPatrol) {
      this.activeClipId = 'walk';
      this.loopMode = 'loop';
      this.playing = true;
      this.walkAnimPos = 0;
      this.walkAnimAcc = 0;
      this.refreshInspector();
      this.toast.show('3D Walk Patrol active — trim Walk frames below to test live smoothness!');
    } else {
      this.sync3DControls();
    }
  }

  private toggleRefFighter(): void {
    this.showRefFighter = !this.showRefFighter;
    if (this.refFighterGroup) {
      this.refFighterGroup.visible = this.showRefFighter;
    }
    this.sync3DControls();
    this.savePersistedState();
  }

  private toggleCompareBoth(): void {
    this.compareBoth = !this.compareBoth;
    this.rebuildCompareRig();
    this.sync3DControls();
    this.savePersistedState();
  }

  private toggleFilterMode(): void {
    this.smoothFilter = !this.smoothFilter;
    this.applyTextureFilter(this.primaryRig);
    this.applyTextureFilter(this.compareRig);
    this.sync3DControls();
    this.savePersistedState();
  }

  private triggerOneShot3D(clipId: string): void {
    if (!this.manifest) return;
    const sheet = this.getActiveSheet();
    if (!sheet.clips.some((c) => c.id === clipId)) return;
    this.walkPatrol = false;
    this.walkTarget = null;
    this.holdIdle3D = false;
    this.oneShot = {
      clipId,
      activeIdx: 0,
      acc: 0,
      holdAtEnd: clipId === 'death',
    };
    this.sync3DControls();
  }

  private refreshInspector(): void {
    if (!this.manifest) return;
    const sheet = this.getActiveSheet();
    const clip = this.getActiveClip(sheet);
    const cfg = this.getClipConfig(sheet.id, clip);

    if (this.classSelectEl && this.classSelectEl.value !== sheet.classId) {
      this.classSelectEl.value = sheet.classId;
    }
    this.rebuildVariantButtons();
    this.rebuildClipButtons();
    this.rebuildQuickTriggers();

    if (this.noteEl) {
      this.noteEl.textContent = `${sheet.label} · ${clip.label} (Row ${clip.row}): ${clip.note}`;
    }

    this.syncTransportControls(clip, cfg);
    this.sync3DControls();
    this.rebuildPresetsRow(sheet, clip, cfg);
    this.rebuildFrameStrip(sheet, clip, cfg);
  }

  private syncTransportControls(clip?: SpriteClipDef, cfg?: ClipTrimState): void {
    if (!this.manifest) return;
    const sheet = this.getActiveSheet();
    const curClip = clip ?? this.getActiveClip(sheet);
    const curCfg = cfg ?? this.getClipConfig(sheet.id, curClip);
    const active = this.getActiveFrames(sheet.id, curClip);
    const clampedPos = Math.min(this.playPos, Math.max(0, active.length - 1));
    const curCol = active[clampedPos] ?? 0;

    if (this.playBtn) {
      this.playBtn.textContent = this.playing ? 'Pause' : 'Play';
      this.playBtn.classList.toggle('active', !this.playing);
    }
    if (this.flipBtn) {
      this.flipBtn.textContent = this.mirror ? 'Flip: L' : 'Flip: R';
      this.flipBtn.classList.toggle('active', this.mirror);
    }
    if (this.loopBtn) {
      const lbl =
        this.loopMode === 'loop'
          ? 'Loop'
          : this.loopMode === 'pingpong'
            ? 'Ping-Pong'
            : 'Once';
      this.loopBtn.textContent = lbl;
    }
    if (this.onionBtn) {
      this.onionBtn.textContent = this.onionSkin ? 'Onion: ON' : 'Onion: OFF';
      this.onionBtn.classList.toggle('active', this.onionSkin);
    }
    if (this.guidesBtn) {
      this.guidesBtn.textContent = this.showGuides ? 'Guides: ON' : 'Guides: OFF';
      this.guidesBtn.classList.toggle('active', this.showGuides);
    }
    if (this.bgBtn) {
      const bgLbl =
        this.previewBg === 'checker' ? 'Check' : this.previewBg === 'dark' ? 'Dark' : 'Paper';
      this.bgBtn.textContent = `BG: ${bgLbl}`;
    }
    if (this.fpsSlider) {
      this.fpsSlider.value = String(curCfg.fps);
    }
    if (this.fpsReadout) {
      this.fpsReadout.textContent = `${curCfg.fps}`;
    }
    if (this.frameReadout) {
      this.frameReadout.textContent = `Frame ${clampedPos + 1}/${active.length} (col f${curCol})`;
    }
  }

  private sync3DControls(): void {
    if (this.patrolBtn) {
      this.patrolBtn.textContent = `Walk Patrol (P): ${this.walkPatrol ? 'ON' : 'OFF'}`;
      this.patrolBtn.classList.toggle('active', this.walkPatrol);
    }
    if (this.refBtn) {
      this.refBtn.textContent = `Ref Fighter: ${this.showRefFighter ? 'ON' : 'OFF'}`;
      this.refBtn.classList.toggle('active', this.showRefFighter);
    }
    if (this.compareBtn) {
      this.compareBtn.textContent = `Compare Both: ${this.compareBoth ? 'ON' : 'OFF'}`;
      this.compareBtn.classList.toggle('active', this.compareBoth);
    }
    if (this.filterBtn) {
      this.filterBtn.textContent = `Filter: ${this.smoothFilter ? 'Smooth' : 'Pixel'}`;
      this.filterBtn.classList.toggle('active', !this.smoothFilter);
    }
    if (this.scaleSlider) {
      this.scaleSlider.value = String(this.worldScale);
    }
    if (this.scaleReadout) {
      this.scaleReadout.textContent = `${this.worldScale.toFixed(2)}×`;
    }
    if (this.statusLineEl) {
      if (this.oneShot) {
        this.statusLineEl.textContent = `3D: ${this.oneShot.clipId}`;
      } else if (this.walkPatrol) {
        this.statusLineEl.textContent = '3D: Patrolling';
      } else if (this.walkTarget) {
        this.statusLineEl.textContent = '3D: Walking to click';
      } else {
        this.statusLineEl.textContent = '3D: Synced';
      }
    }
  }

  private rebuildPresetsRow(
    sheet: SpriteSheetDef,
    clip: SpriteClipDef,
    cfg: ClipTrimState,
  ): void {
    if (!this.presetsRowEl) return;
    this.presetsRowEl.innerHTML = '';

    const active = this.getActiveFrames(sheet.id, clip);

    const applyPreset = (preset: SpriteClipPreset) => {
      cfg.order = [...clip.allFrames];
      cfg.enabled = [...preset.frames];
      cfg.fps = preset.fps;
      this.playPos = 0;
      this.pingDir = 1;
      this.playAcc = 0;
      this.prevActiveCol = null;
      this.oneShot = null;
      this.holdIdle3D = false;
      this.savePersistedState();
      this.refreshInspector();
    };

    for (const preset of clip.presets) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'retro-btn st-ctrl-btn';
      btn.textContent = preset.label;
      const matches =
        active.length === preset.frames.length &&
        active.every((f, idx) => f === preset.frames[idx]) &&
        cfg.fps === preset.fps;
      btn.classList.toggle('active', matches);
      btn.addEventListener('click', () => {
        this.audio.play('blip');
        applyPreset(preset);
      });
      this.presetsRowEl.appendChild(btn);
    }

    const resetClipBtn = document.createElement('button');
    resetClipBtn.type = 'button';
    resetClipBtn.className = 'retro-btn st-ctrl-btn';
    resetClipBtn.textContent = 'Reset Clip';
    resetClipBtn.addEventListener('click', () => {
      this.audio.play('blip');
      this.clipConfigs[sheet.id][clip.id] = this.makeDefaultClipConfig(clip);
      this.playPos = 0;
      this.pingDir = 1;
      this.oneShot = null;
      this.holdIdle3D = false;
      this.savePersistedState();
      this.refreshInspector();
    });
    this.presetsRowEl.appendChild(resetClipBtn);
  }

  private rebuildFrameStrip(
    sheet: SpriteSheetDef,
    clip: SpriteClipDef,
    cfg: ClipTrimState,
  ): void {
    const stripEl = this.frameStripEl;
    if (!stripEl) return;
    stripEl.innerHTML = '';
    this.frameCardEls.clear();

    const img = this.sheetImages.get(sheet.id);
    if (!img) return;

    const enabledSet = new Set(cfg.enabled);
    const metricsRow = sheet.frameMetrics[clip.row] ?? [];

    cfg.order.forEach((col, orderIdx) => {
      const isEnabled = enabledSet.has(col);
      const nudge = this.getFrameNudge(cfg, col);
      const metrics = metricsRow[col];

      const card = document.createElement('div');
      card.className = `st-frame-card ${isEnabled ? 'is-active' : 'is-trimmed'}`;
      card.dataset.col = String(col);

      // Header row with index + status badge + reorder arrows
      const head = document.createElement('div');
      head.className = 'st-fc-head';

      const colLbl = document.createElement('span');
      colLbl.className = 'st-fc-id';
      colLbl.textContent = `f${col}`;

      const badge = document.createElement('span');
      badge.className = isEnabled ? 'st-fc-badge on' : 'st-fc-badge trim';
      badge.textContent = isEnabled ? 'ON' : 'TRIM';

      const moveBtns = document.createElement('div');
      moveBtns.className = 'st-fc-moves';
      const mvLeft = document.createElement('button');
      mvLeft.type = 'button';
      mvLeft.className = 'st-tiny-btn';
      mvLeft.textContent = '◀';
      mvLeft.disabled = orderIdx === 0;
      mvLeft.title = 'Move frame earlier';
      mvLeft.addEventListener('click', (ev) => {
        ev.stopPropagation();
        this.moveFrameOrder(sheet, clip, orderIdx, -1);
      });

      const mvRight = document.createElement('button');
      mvRight.type = 'button';
      mvRight.className = 'st-tiny-btn';
      mvRight.textContent = '▶';
      mvRight.disabled = orderIdx === cfg.order.length - 1;
      mvRight.title = 'Move frame later';
      mvRight.addEventListener('click', (ev) => {
        ev.stopPropagation();
        this.moveFrameOrder(sheet, clip, orderIdx, 1);
      });
      moveBtns.append(mvLeft, mvRight);
      head.append(colLbl, badge, moveBtns);

      // Thumbnail canvas (click toggles ON/TRIM)
      const thumbWrap = document.createElement('button');
      thumbWrap.type = 'button';
      thumbWrap.className = 'st-thumb-btn';
      thumbWrap.dataset.noPaperBg = '1';
      thumbWrap.title = isEnabled
        ? `Click to trim f${col} from playback`
        : `Click to re-enable f${col}`;

      const thumbCanvas = document.createElement('canvas');
      thumbCanvas.width = 104;
      thumbCanvas.height = 76;
      thumbCanvas.className = 'st-thumb-canvas';
      thumbCanvas.dataset.noPaperBg = '1';
      const tCtx = thumbCanvas.getContext('2d');
      if (tCtx) {
        renderSpriteCellToCanvas(
          tCtx,
          img,
          this.manifest!.cellWidth,
          this.manifest!.cellHeight,
          clip.row,
          col,
          { dx: nudge.dx, dy: nudge.dy },
        );
      }
      thumbWrap.appendChild(thumbCanvas);
      thumbWrap.addEventListener('click', () => {
        this.toggleFrameEnabled(sheet, clip, col);
      });

      // Dimensions + Nudge Steppers
      const meta = document.createElement('div');
      meta.className = 'st-fc-meta';
      meta.textContent = metrics
        ? metrics.width > 0
          ? `${metrics.width}×${metrics.height}`
          : 'empty'
        : `${this.manifest!.cellWidth}×${this.manifest!.cellHeight}`;

      const nudgeRow = document.createElement('div');
      nudgeRow.className = 'st-fc-nudges';

      const xMinus = this.makeTinyBtn('-X', () => this.nudgeFrame(sheet, clip, col, -1, 0));
      const xPlus = this.makeTinyBtn('+X', () => this.nudgeFrame(sheet, clip, col, 1, 0));
      const yMinus = this.makeTinyBtn('-Y', () => this.nudgeFrame(sheet, clip, col, 0, -1));
      const yPlus = this.makeTinyBtn('+Y', () => this.nudgeFrame(sheet, clip, col, 0, 1));
      nudgeRow.append(xMinus, xPlus, yMinus, yPlus);

      card.append(head, thumbWrap, meta, nudgeRow);

      if (nudge.dx !== 0 || nudge.dy !== 0) {
        const nudgeReadout = document.createElement('div');
        nudgeReadout.className = 'st-fc-nudge-val';
        nudgeReadout.textContent = `dx:${nudge.dx >= 0 ? '+' : ''}${nudge.dx} dy:${nudge.dy >= 0 ? '+' : ''}${nudge.dy}`;
        card.appendChild(nudgeReadout);
      }

      stripEl.appendChild(card);
      this.frameCardEls.set(col, card);
    });

    this.syncActiveFrameHighlight();
  }

  private makeTinyBtn(label: string, onClick: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'st-tiny-btn';
    b.textContent = label;
    b.addEventListener('click', (ev) => {
      ev.stopPropagation();
      onClick();
    });
    return b;
  }

  private toggleFrameEnabled(sheet: SpriteSheetDef, clip: SpriteClipDef, col: number): void {
    const cfg = this.getClipConfig(sheet.id, clip);
    const has = cfg.enabled.includes(col);
    if (has) {
      if (cfg.enabled.length <= 1) {
        this.toast.show('At least 1 frame must remain active in a clip.');
        return;
      }
      cfg.enabled = cfg.enabled.filter((c) => c !== col);
    } else {
      cfg.enabled.push(col);
    }
    this.oneShot = null;
    this.holdIdle3D = false;
    this.audio.play('blip');
    const active = this.getActiveFrames(sheet.id, clip);
    if (this.playPos >= active.length) {
      this.playPos = Math.max(0, active.length - 1);
    }
    if (this.primaryRig) this.primaryRig.lastKey = '';
    if (this.compareRig) this.compareRig.lastKey = '';
    this.savePersistedState();
    this.refreshInspector();
  }

  private moveFrameOrder(
    sheet: SpriteSheetDef,
    clip: SpriteClipDef,
    idx: number,
    delta: -1 | 1,
  ): void {
    const cfg = this.getClipConfig(sheet.id, clip);
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= cfg.order.length) return;
    const tmp = cfg.order[idx];
    cfg.order[idx] = cfg.order[nextIdx];
    cfg.order[nextIdx] = tmp;
    this.oneShot = null;
    this.holdIdle3D = false;
    this.audio.play('blip');
    this.savePersistedState();
    this.refreshInspector();
  }

  private nudgeFrame(
    sheet: SpriteSheetDef,
    clip: SpriteClipDef,
    col: number,
    ddx: number,
    ddy: number,
  ): void {
    const cfg = this.getClipConfig(sheet.id, clip);
    const cur = this.getFrameNudge(cfg, col);
    const nextDx = Math.min(20, Math.max(-20, cur.dx + ddx));
    const nextDy = Math.min(20, Math.max(-20, cur.dy + ddy));
    if (nextDx === 0 && nextDy === 0) {
      delete cfg.nudges[col];
    } else {
      cfg.nudges[col] = { dx: nextDx, dy: nextDy };
    }
    this.oneShot = null;
    this.holdIdle3D = false;
    if (this.primaryRig) this.primaryRig.lastKey = '';
    if (this.compareRig) this.compareRig.lastKey = '';
    this.savePersistedState();
    this.rebuildFrameStrip(sheet, clip, cfg);
  }

  private resetAllSheets(): void {
    if (!this.manifest) return;
    this.clipConfigs = {};
    this.ensureDefaultClipConfigs(this.manifest);
    this.playPos = 0;
    this.pingDir = 1;
    this.playAcc = 0;
    this.prevActiveCol = null;
    this.worldScale = 1.0;
    this.apply3DScale();
    if (this.primaryRig) this.primaryRig.lastKey = '';
    if (this.compareRig) this.compareRig.lastKey = '';
    this.savePersistedState();
    this.refreshInspector();
    this.toast.show('Reset all hero clip trims, nudges & scale to suggested defaults.');
  }

  private advancePlayPos(count: number): void {
    if (count <= 1) {
      this.playPos = 0;
      return;
    }
    const sheet = this.getActiveSheet();
    const clip = this.getActiveClip(sheet);
    const active = this.getActiveFrames(sheet.id, clip);
    this.prevActiveCol = active[Math.min(this.playPos, count - 1)] ?? null;

    if (this.loopMode === 'loop') {
      this.playPos = (this.playPos + 1) % count;
    } else if (this.loopMode === 'once') {
      if (this.playPos < count - 1) {
        this.playPos += 1;
      } else {
        this.playing = false;
        this.syncTransportControls(clip);
      }
    } else {
      // pingpong
      let next = this.playPos + this.pingDir;
      if (next >= count) {
        this.pingDir = -1;
        next = Math.max(0, count - 2);
      } else if (next < 0) {
        this.pingDir = 1;
        next = Math.min(count - 1, 1);
      }
      this.playPos = next;
    }
  }

  private render2DPreview(
    sheet: SpriteSheetDef,
    img: HTMLImageElement,
    clip: SpriteClipDef,
  ): void {
    const ctx = this.previewCtx;
    const canvas = this.previewCanvas;
    if (!ctx || !canvas || !this.manifest) return;

    const cfg = this.getClipConfig(sheet.id, clip);
    const active = this.getActiveFrames(sheet.id, clip);
    const idx = Math.min(this.playPos, Math.max(0, active.length - 1));
    const col = active[idx] ?? 0;
    const nudge = this.getFrameNudge(cfg, col);

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Optional onion skin (previous active frame at 28% alpha)
    if (this.onionSkin && active.length > 1) {
      const prevIdx = (idx - 1 + active.length) % active.length;
      const prevCol = this.prevActiveCol ?? active[prevIdx];
      if (prevCol !== undefined && prevCol !== col) {
        const prevNudge = this.getFrameNudge(cfg, prevCol);
        renderSpriteCellToCanvas(
          ctx,
          img,
          this.manifest.cellWidth,
          this.manifest.cellHeight,
          clip.row,
          prevCol,
          {
            mirror: this.mirror,
            dx: prevNudge.dx,
            dy: prevNudge.dy,
            clear: false,
            alpha: 0.28,
          },
        );
      }
    }

    renderSpriteCellToCanvas(
      ctx,
      img,
      this.manifest.cellWidth,
      this.manifest.cellHeight,
      clip.row,
      col,
      {
        mirror: this.mirror,
        dx: nudge.dx,
        dy: nudge.dy,
        clear: false,
        alpha: 1,
      },
    );

    if (this.showGuides) {
      const scaleX = canvas.width / this.manifest.cellWidth;
      const scaleY = canvas.height / this.manifest.cellHeight;
      const ax = this.manifest.anchorX * scaleX;
      const ay = this.manifest.anchorY * scaleY;

      ctx.save();
      ctx.lineWidth = 1;
      // Vertical anchor line
      ctx.strokeStyle = 'rgba(14, 165, 233, 0.8)';
      ctx.beginPath();
      ctx.moveTo(Math.round(ax) + 0.5, 0);
      ctx.lineTo(Math.round(ax) + 0.5, canvas.height);
      ctx.stroke();

      // Floor anchorY line
      ctx.strokeStyle = 'rgba(220, 38, 38, 0.85)';
      ctx.beginPath();
      ctx.moveTo(0, Math.round(ay) + 0.5);
      ctx.lineTo(canvas.width, Math.round(ay) + 0.5);
      ctx.stroke();
      ctx.restore();
    }

    if (this.frameReadout) {
      this.frameReadout.textContent = `Frame ${idx + 1}/${active.length} (col f${col})`;
    }
  }

  private syncActiveFrameHighlight(): void {
    if (!this.manifest) return;
    const sheet = this.getActiveSheet();
    const clip = this.getActiveClip(sheet);
    const active = this.getActiveFrames(sheet.id, clip);
    const curCol = active[Math.min(this.playPos, Math.max(0, active.length - 1))];

    for (const [col, el] of this.frameCardEls) {
      el.classList.toggle('is-playing', col === curCol);
    }
  }

  // === 3D Arena Stage ===

  private createRig3D(ringColorHex: number): Rig3D {
    const cellW = this.manifest?.cellWidth ?? 352;
    const cellH = this.manifest?.cellHeight ?? 256;
    const anchorY = this.manifest?.anchorY ?? 240;

    const canvas = document.createElement('canvas');
    canvas.width = cellW;
    canvas.height = cellH;
    const ctx = canvas.getContext('2d')!;

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = false;
    texture.magFilter = this.smoothFilter ? THREE.LinearFilter : THREE.NearestFilter;
    texture.minFilter = this.smoothFilter ? THREE.LinearFilter : THREE.NearestFilter;
    texture.needsUpdate = true;

    const worldH = BASE_WORLD_SIZE;
    const worldW = BASE_WORLD_SIZE * (cellW / cellH);
    const geo = new THREE.PlaneGeometry(worldW, worldH);
    geo.translate(0, worldH * (anchorY / cellH - 0.5) + 0.08, 0);

    const material = new THREE.MeshStandardMaterial({
      map: texture,
      alphaTest: 0.45,
      roughness: 0.92,
      metalness: 0,
      side: THREE.DoubleSide,
    });

    const depthMaterial = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: texture,
      alphaTest: 0.45,
    });

    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    mesh.customDepthMaterial = depthMaterial;

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.1, 2.65, 28),
      new THREE.MeshBasicMaterial({
        color: ringColorHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.88,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;

    const group = new THREE.Group();
    group.add(mesh, ring);
    this.sceneManager.scene.add(group);

    return {
      group,
      canvas,
      ctx,
      texture,
      material,
      depthMaterial,
      mesh,
      ring,
      lastKey: '',
    };
  }

  private disposeRig3D(rig: Rig3D | null): void {
    if (!rig) return;
    this.sceneManager.scene.remove(rig.group);
    rig.mesh.geometry.dispose();
    rig.material.dispose();
    rig.depthMaterial.dispose();
    rig.texture.dispose();
    rig.ring.geometry.dispose();
    (rig.ring.material as THREE.Material).dispose();
  }

  private dispose3DRigs(): void {
    this.disposeRig3D(this.primaryRig);
    this.primaryRig = null;
    this.disposeRig3D(this.compareRig);
    this.compareRig = null;
    if (this.refFighterGroup) {
      this.sceneManager.scene.remove(this.refFighterGroup);
      this.refFighterGroup.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else if (m.material) m.material.dispose();
      });
      this.refFighterGroup = null;
    }
  }

  private rebuild3DRigs(): void {
    this.dispose3DRigs();
    this.primaryRig = this.createRig3D(0x38bdf8);
    this.primaryRig.group.position.set(this.primaryPos.x, 0, this.primaryPos.z);

    // Reference Fighter from spriteFactory
    const fighterSet = getSpriteSet('fighter', 'sword', true);
    const fTex = fighterSet.frames.right.idle0;
    const fGeo = new THREE.PlaneGeometry(7.2, 7.2);
    fGeo.translate(0, 3.6 + 0.06, 0);
    const fMat = new THREE.MeshStandardMaterial({
      map: fTex,
      alphaTest: 0.5,
      roughness: 0.95,
      metalness: 0,
      side: THREE.DoubleSide,
    });
    const fDepth = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: fTex,
      alphaTest: 0.5,
    });
    const fMesh = new THREE.Mesh(fGeo, fMat);
    fMesh.castShadow = true;
    fMesh.customDepthMaterial = fDepth;

    const fRing = new THREE.Mesh(
      new THREE.RingGeometry(2.1, 2.65, 24),
      new THREE.MeshBasicMaterial({
        color: 0x60a5fa,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      }),
    );
    fRing.rotation.x = -Math.PI / 2;
    fRing.position.y = 0.06;

    this.refFighterGroup = new THREE.Group();
    this.refFighterGroup.position.set(-14, 0, 4);
    this.refFighterGroup.add(fMesh, fRing);
    this.refFighterGroup.visible = this.showRefFighter;
    this.sceneManager.scene.add(this.refFighterGroup);

    this.rebuildCompareRig();
    this.apply3DScale();
  }

  private rebuildCompareRig(): void {
    if (this.compareBoth && !this.compareRig) {
      this.compareRig = this.createRig3D(0xf59e0b);
      this.compareRig.group.position.set(10, 0, 0);
      this.apply3DScale();
    } else if (!this.compareBoth && this.compareRig) {
      this.disposeRig3D(this.compareRig);
      this.compareRig = null;
    }
  }

  private applyTextureFilter(rig: Rig3D | null): void {
    if (!rig) return;
    const f = this.smoothFilter ? THREE.LinearFilter : THREE.NearestFilter;
    rig.texture.magFilter = f;
    rig.texture.minFilter = f;
    rig.texture.needsUpdate = true;
  }

  private apply3DScale(): void {
    if (!this.manifest) return;
    const sheet = this.getActiveSheet();
    if (this.primaryRig) {
      this.primaryRig.group.scale.setScalar(sheet.displayScale * this.worldScale);
    }
    const other = this.getOtherSheet();
    if (this.compareRig && other) {
      this.compareRig.group.scale.setScalar(other.displayScale * this.worldScale);
    }
  }

  private attachFloorClickHandler(): void {
    this.detachFloorClickHandler();
    const dom = this.sceneManager.renderer.domElement;
    this.pointerDownHandler = (e: PointerEvent) => {
      if (e.button !== 0 || !this.manifest) return;
      const ndc = this.sceneManager.clientToNdc(e.clientX, e.clientY);
      const hit = this.sceneManager.raycastFloor(ndc);
      if (!hit) return;
      const tx = Math.min(26, Math.max(-30, hit.x));
      const tz = Math.min(14, Math.max(-14, hit.z));
      if (this.mode === 'spells') {
        this.spellTargetPos.set(tx, 2.2, tz);
        this.castSpellOn3DArena();
        return;
      }
      this.walkPatrol = false;
      this.oneShot = null;
      this.holdIdle3D = false;
      this.walkTarget = { x: tx, z: tz };
      this.walkAnimPos = 0;
      this.walkAnimAcc = 0;
      this.sync3DControls();
    };
    dom.addEventListener('pointerdown', this.pointerDownHandler);
  }

  private detachFloorClickHandler(): void {
    if (this.pointerDownHandler) {
      this.sceneManager.renderer.domElement.removeEventListener(
        'pointerdown',
        this.pointerDownHandler,
      );
      this.pointerDownHandler = null;
    }
  }

  private update3DMovement(sheet: SpriteSheetDef, dt: number): void {
    if (!this.primaryRig) return;

    if (this.walkPatrol) {
      const nextX = this.primaryPos.x + this.patrolDir * WALK_SPEED * dt;
      if (nextX >= PATROL_MAX_X) {
        this.primaryPos.x = PATROL_MAX_X;
        this.patrolDir = -1;
      } else if (nextX <= PATROL_MIN_X) {
        this.primaryPos.x = PATROL_MIN_X;
        this.patrolDir = 1;
      } else {
        this.primaryPos.x = nextX;
      }
      this.mirror = this.patrolDir < 0;
      this.primaryRig.group.position.set(this.primaryPos.x, 0, this.primaryPos.z);

      const walkClip = sheet.clips.find((c) => c.id === 'walk') ?? this.getActiveClip(sheet);
      const walkFrames = this.getActiveFrames(sheet.id, walkClip);
      const walkCfg = this.getClipConfig(sheet.id, walkClip);
      const stepSec = 1 / Math.max(1, walkCfg.fps);
      this.walkAnimAcc += dt;
      while (this.walkAnimAcc >= stepSec) {
        this.walkAnimAcc -= stepSec;
        this.walkAnimPos = (this.walkAnimPos + 1) % Math.max(1, walkFrames.length);
      }
      return;
    }

    if (this.walkTarget) {
      const dx = this.walkTarget.x - this.primaryPos.x;
      const dz = this.walkTarget.z - this.primaryPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= 0.35) {
        this.primaryPos.x = this.walkTarget.x;
        this.primaryPos.z = this.walkTarget.z;
        this.walkTarget = null;
        this.holdIdle3D = true;
        this.primaryRig.group.position.set(this.primaryPos.x, 0, this.primaryPos.z);
        this.sync3DControls();
      } else {
        const step = Math.min(dist, WALK_SPEED * dt);
        this.primaryPos.x += (dx / dist) * step;
        this.primaryPos.z += (dz / dist) * step;
        if (Math.abs(dx) > 0.05) {
          this.mirror = dx < 0;
        }
        this.primaryRig.group.position.set(this.primaryPos.x, 0, this.primaryPos.z);

        const walkClip = sheet.clips.find((c) => c.id === 'walk') ?? this.getActiveClip(sheet);
        const walkFrames = this.getActiveFrames(sheet.id, walkClip);
        const walkCfg = this.getClipConfig(sheet.id, walkClip);
        const stepSec = 1 / Math.max(1, walkCfg.fps);
        this.walkAnimAcc += dt;
        while (this.walkAnimAcc >= stepSec) {
          this.walkAnimAcc -= stepSec;
          this.walkAnimPos = (this.walkAnimPos + 1) % Math.max(1, walkFrames.length);
        }
      }
    }
  }

  private render3DRigs(
    sheet: SpriteSheetDef,
    img: HTMLImageElement,
    clip: SpriteClipDef,
    dt: number,
  ): void {
    if (!this.manifest || !this.primaryRig) return;

    // Determine primary 3D rig frame
    let pClip = clip;
    let pPos = this.playPos;
    const pMirror = this.mirror;

    if (this.oneShot) {
      const osClip = sheet.clips.find((c) => c.id === this.oneShot!.clipId);
      if (osClip) {
        const osFrames = this.getActiveFrames(sheet.id, osClip);
        const osCfg = this.getClipConfig(sheet.id, osClip);
        const stepSec = 1 / Math.max(1, osCfg.fps);
        this.oneShot.acc += dt;
        while (this.oneShot && this.oneShot.acc >= stepSec) {
          this.oneShot.acc -= stepSec;
          if (this.oneShot.activeIdx < osFrames.length - 1) {
            this.oneShot.activeIdx += 1;
          } else if (!this.oneShot.holdAtEnd) {
            this.oneShot = null;
            this.holdIdle3D = true;
            this.sync3DControls();
          }
        }
        if (this.oneShot) {
          pClip = osClip;
          pPos = this.oneShot.activeIdx;
        }
      } else {
        this.oneShot = null;
      }
    } else if (this.walkPatrol || this.walkTarget) {
      pClip = sheet.clips.find((c) => c.id === 'walk') ?? clip;
      pPos = this.walkAnimPos;
    }

    if (!this.oneShot && !this.walkPatrol && !this.walkTarget && this.holdIdle3D) {
      const idleClip = sheet.clips.find((c) => c.id === 'idle') ?? clip;
      const idleFrames = this.getActiveFrames(sheet.id, idleClip);
      const idleCfg = this.getClipConfig(sheet.id, idleClip);
      pClip = idleClip;
      pPos = Math.floor((performance.now() / 1000) * Math.max(1, idleCfg.fps)) % Math.max(1, idleFrames.length);
    }

    const pCfg = this.getClipConfig(sheet.id, pClip);
    const pActive = this.getActiveFrames(sheet.id, pClip);
    const pCol = pActive[Math.min(pPos, Math.max(0, pActive.length - 1))] ?? 0;
    const pNudge = this.getFrameNudge(pCfg, pCol);

    this.drawToRig3D(this.primaryRig, img, pClip.row, pCol, pMirror, pNudge);

    // Optional Compare Both secondary rig
    if (this.compareRig) {
      const other = this.getOtherSheet();
      const otherImg = other ? this.sheetImages.get(other.id) : undefined;
      if (other && otherImg) {
        const oClip = other.clips.find((c) => c.id === pClip.id) ?? other.clips[0];
        const oCfg = this.getClipConfig(other.id, oClip);
        const oActive = this.getActiveFrames(other.id, oClip);
        const oCol = oActive[Math.min(pPos, Math.max(0, oActive.length - 1))] ?? 0;
        const oNudge = this.getFrameNudge(oCfg, oCol);
        this.drawToRig3D(this.compareRig, otherImg, oClip.row, oCol, pMirror, oNudge);
      }
    }
  }

  private drawToRig3D(
    rig: Rig3D,
    img: HTMLImageElement,
    row: number,
    col: number,
    mirror: boolean,
    nudge: FrameNudge,
  ): void {
    const key = `${img.src}|${row}|${col}|${mirror ? 1 : 0}|${nudge.dx}|${nudge.dy}`;
    if (rig.lastKey === key) return;
    rig.lastKey = key;

    renderSpriteCellToCanvas(
      rig.ctx,
      img,
      this.manifest!.cellWidth,
      this.manifest!.cellHeight,
      row,
      col,
      {
        mirror,
        dx: nudge.dx,
        dy: nudge.dy,
        clear: true,
        alpha: 1,
      },
    );
    rig.texture.needsUpdate = true;
  }

  // === Full 8x9 Sheet Lightbox ===

  private showLightbox(): void {
    if (!this.manifest || !this.root) return;
    this.hideLightbox();

    const sheet = this.getActiveSheet();
    const img = this.sheetImages.get(sheet.id);
    if (!img) return;

    const backdrop = document.createElement('div');
    backdrop.className = 'center-modal-backdrop st-lightbox-backdrop';

    const card = document.createElement('div');
    card.className = 'parchment st-lightbox-card';
    applyPaperSurface(card);

    const header = document.createElement('div');
    header.className = 'st-lightbox-head';

    const title = document.createElement('h2');
    title.className = 'title-font';
    title.style.margin = '0';
    title.textContent = `${sheet.label} — Full 8×9 Sliced Atlas (${img.width}×${img.height})`;

    const controls = document.createElement('div');
    controls.className = 'st-topbar-grp';

    const cellW = this.manifest.cellWidth;
    const cellH = this.manifest.cellHeight;
    const gridToggle = this.makeBtn(
      `${cellW}×${cellH} Grid & Anchors: ${this.lightboxShowGrid ? 'ON' : 'OFF'}`,
      () => {
        this.lightboxShowGrid = !this.lightboxShowGrid;
        gridToggle.textContent = `${cellW}×${cellH} Grid & Anchors: ${this.lightboxShowGrid ? 'ON' : 'OFF'}`;
        drawSheetCanvas();
      },
    );

    const closeBtn = this.makeBtn('Close', () => this.hideLightbox());
    closeBtn.classList.add('parchment-btn');
    controls.append(gridToggle, closeBtn);
    header.append(title, controls);

    const wrap = document.createElement('div');
    wrap.className = 'st-lightbox-canvas-wrap bg-checker';
    wrap.dataset.noPaperBg = '1';

    const canvas = document.createElement('canvas');
    // Half-res crisp canvas (1408x1152) for full 8x9 atlas inspection
    canvas.width = 1408;
    canvas.height = 1152;
    canvas.className = 'st-lightbox-canvas';
    canvas.dataset.noPaperBg = '1';
    wrap.appendChild(canvas);

    const rowLabels =
      sheet.classId === 'wizard'
        ? [
            'R0 Idle',
            'R1 Walk',
            'R2 Arcane',
            'R3 Shield',
            'R4 Cast',
            'R5 Books',
            'R6 Attack',
            'R7 Hurt',
            'R8 Death',
          ]
        : sheet.classId === 'warlock'
          ? [
              'R0 Idle',
              'R1 Walk',
              'R2 Eldritch',
              'R3 Ward',
              'R4 Cast',
              'R5 Imp/Aura',
              'R6 Attack',
              'R7 Hurt',
              'R8 Death',
            ]
          : [
              'R0 Idle',
              'R1 Walk',
              'R2 Climb',
              'R3 Jump',
              'R4 Cast',
              'R5 Specials',
              'R6 Attack',
              'R7 Hurt',
              'R8 Death',
            ];

    const drawSheetCanvas = () => {
      const ctx = canvas.getContext('2d');
      if (!ctx || !this.manifest) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      if (!this.lightboxShowGrid) return;
      const cw = canvas.width / this.manifest.cols;
      const ch = canvas.height / this.manifest.rows;
      const axOff = (this.manifest.anchorX / this.manifest.cellWidth) * cw;
      const ayOff = (this.manifest.anchorY / this.manifest.cellHeight) * ch;

      ctx.save();
      ctx.lineWidth = 1;
      for (let r = 0; r < this.manifest.rows; r++) {
        const y0 = r * ch;
        // Row label
        ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
        ctx.fillRect(2, y0 + 2, 74, 16);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 11px monospace';
        ctx.fillText(rowLabels[r] ?? `R${r}`, 6, y0 + 14);

        // Floor anchor line across row
        ctx.strokeStyle = 'rgba(220, 38, 38, 0.55)';
        ctx.beginPath();
        ctx.moveTo(0, y0 + ayOff);
        ctx.lineTo(canvas.width, y0 + ayOff);
        ctx.stroke();

        // Cell borders & X anchor crosshairs
        for (let c = 0; c < this.manifest.cols; c++) {
          const x0 = c * cw;
          ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
          ctx.strokeRect(x0 + 0.5, y0 + 0.5, cw, ch);

          ctx.strokeStyle = 'rgba(14, 165, 233, 0.5)';
          ctx.beginPath();
          ctx.moveTo(x0 + axOff, y0);
          ctx.lineTo(x0 + axOff, y0 + ch);
          ctx.stroke();
        }
      }
      ctx.restore();
    };

    drawSheetCanvas();

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) this.hideLightbox();
    });
    card.append(header, wrap);
    backdrop.appendChild(card);
    this.root.appendChild(backdrop);
    this.lightboxModal = backdrop;
  }

  private hideLightbox(): void {
    this.lightboxModal?.remove();
    this.lightboxModal = null;
  }

  // === Copy Trimmed JSON ===

  private openCopyFallbackModal(titleText: string, json: string): void {
    if (!this.root) return;
    this.jsonFallbackModal?.remove();
    const backdrop = document.createElement('div');
    backdrop.className = 'center-modal-backdrop';
    const card = document.createElement('div');
    card.className = 'parchment st-json-modal';
    applyPaperSurface(card);
    card.innerHTML = `<h3 class="title-font" style="margin:0 0 8px;">${titleText}</h3>`;
    const ta = document.createElement('textarea');
    ta.className = 'st-json-textarea';
    ta.readOnly = true;
    ta.value = json;
    const close = this.makeBtn('Close', () => {
      backdrop.remove();
      this.jsonFallbackModal = null;
    });
    close.classList.add('parchment-btn');
    card.append(ta, close);
    backdrop.appendChild(card);
    this.root.appendChild(backdrop);
    this.jsonFallbackModal = backdrop;
  }

  private async copyTextWithFallback(
    titleText: string,
    toastMsg: string,
    json: string,
  ): Promise<void> {
    try {
      await navigator.clipboard.writeText(json);
      this.toast.show(toastMsg);
      return;
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = json;
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        ta.remove();
        if (ok) {
          this.toast.show(toastMsg);
          return;
        }
      } catch {
        // Show modal fallback below
      }
    }
    this.openCopyFallbackModal(titleText, json);
  }

  private async copyTrimmedJson(): Promise<void> {
    if (!this.manifest) return;
    const out = {
      version: this.manifest.version,
      cellWidth: this.manifest.cellWidth,
      cellHeight: this.manifest.cellHeight,
      anchorX: this.manifest.anchorX,
      anchorY: this.manifest.anchorY,
      worldScale: Number(this.worldScale.toFixed(2)),
      sheets: this.manifest.sheets.map((s) => ({
        id: s.id,
        label: s.label,
        displayScale: s.displayScale,
        clips: s.clips.map((c) => {
          const cfg = this.getClipConfig(s.id, c);
          const activeFrames = this.getActiveFrames(s.id, c);
          const trimmedFrames = cfg.order.filter((col) => !activeFrames.includes(col));
          return {
            id: c.id,
            row: c.row,
            fps: cfg.fps,
            activeFrames,
            trimmedFrames,
            nudges: cfg.nudges,
          };
        }),
      })),
    };
    await this.copyTextWithFallback(
      'Trimmed Hero Sheets JSON',
      'Copied trimmed Hero Sheets JSON to clipboard!',
      JSON.stringify(out, null, 2),
    );
  }

  // === Spells (Cantrips + L1) VFX Mode ===

  private getActiveSpellDef(): SpellVfxDef | null {
    if (!this.spellManifest || this.spellManifest.spells.length === 0) return null;
    return (
      this.spellManifest.spells.find((s) => s.id === this.activeSpellId) ??
      this.spellManifest.spells[0]
    );
  }

  private getSpellEffectiveFps(def: SpellVfxDef): number {
    return this.spellFpsOverride ?? def.defaultFps;
  }

  private async setMode(next: TesterMode): Promise<void> {
    if (this.mode === next) return;
    this.mode = next;
    this.modeHeroesBtn?.classList.toggle('active', next === 'heroes');
    this.modeSpellsBtn?.classList.toggle('active', next === 'spells');
    this.heroTopGrpEl?.classList.toggle('hidden', next !== 'heroes');
    this.spellTopGrpEl?.classList.toggle('hidden', next !== 'spells');
    this.heroPaneEl?.classList.toggle('hidden', next !== 'heroes');
    this.spellPaneEl?.classList.toggle('hidden', next !== 'spells');

    if (this.arenaHintEl) {
      this.arenaHintEl.textContent =
        next === 'spells'
          ? 'Click anywhere on the 3D arena floor to cast the selected Spell there · Keys: [Space] Cast 3D · [◀/▶] Step Frames · [Esc] Exit'
          : 'Click anywhere on the 3D arena floor to walk there · Keys: [Space] Play · [◀/▶] Step · [F] Flip · [O] Onion · [P] Patrol · [Esc] Exit';
    }

    if (next === 'spells') {
      this.walkPatrol = false;
      this.walkTarget = null;
      this.oneShot = null;
      this.holdIdle3D = false;
      if (this.compareRig) {
        this.disposeRig3D(this.compareRig);
        this.compareRig = null;
      }
      if (this.primaryRig) {
        this.primaryRig.group.position.set(10, 0, 0);
        const wizSheet = this.manifest?.sheets.find((s) => s.id === 'wizard_staff');
        if (wizSheet) {
          this.primaryRig.group.scale.setScalar(wizSheet.displayScale * this.worldScale);
        }
        this.primaryRig.lastKey = '';
      }
      if (this.refFighterGroup) {
        this.refFighterGroup.visible = true;
        this.refFighterGroup.position.set(-12, 0, 2);
      }
      if (!this.spellVfxMgr) {
        this.spellVfxMgr = new VfxManager(this.sceneManager.scene);
      }
      await this.initSpellModeAssets();
      if (!this.disposed && this.mode === 'spells') {
        this.castSpellOn3DArena();
      }
    } else {
      this.spellVfxMgr?.clearAll();
      this.spellVfxMgr = null;
      if (this.primaryRig) {
        this.primaryRig.group.position.set(this.primaryPos.x, 0, this.primaryPos.z);
        this.primaryRig.lastKey = '';
      }
      if (this.refFighterGroup) {
        this.refFighterGroup.visible = this.showRefFighter;
        this.refFighterGroup.position.set(-14, 0, 4);
      }
      this.rebuildCompareRig();
      this.apply3DScale();
      this.refreshInspector();
    }
  }

  private async initSpellModeAssets(): Promise<void> {
    try {
      const manifest = await loadSpellVfxManifest();
      if (this.disposed) return;
      this.spellManifest = manifest;

      if (this.spellSelectEl && this.spellSelectEl.options.length === 0) {
        const groups: Array<{ label: string; level: number }> = [
          { label: 'Cantrips', level: 0 },
          { label: 'Level 1', level: 1 },
        ];
        for (const g of groups) {
          const specs = manifest.spells.filter((s) => (SPELLS[s.id]?.slotLevel ?? 1) === g.level);
          if (specs.length === 0) continue;
          const og = document.createElement('optgroup');
          og.label = `${g.label} (${specs.length})`;
          for (const s of specs) {
            const opt = document.createElement('option');
            opt.value = s.id;
            const folderShort = s.sourceFolder
              .replace(/^gemini_generated_image_/, '')
              .replace(/^gemini_generated_image\//, '0/');
            opt.textContent = `${s.name} · ${folderShort}`;
            opt.selected = s.id === this.activeSpellId;
            og.appendChild(opt);
          }
          this.spellSelectEl.appendChild(og);
        }
        if (this.modeSpellsBtn) {
          this.modeSpellsBtn.textContent = `Spells (${manifest.spells.length})`;
        }
      }

      await Promise.all([
        this.ensureClassSheetsLoaded('wizard'),
        this.ensureSpellLoaded(this.activeSpellId),
      ]);
      if (this.disposed) return;
      this.refreshSpellInspector();
    } catch (err) {
      if (this.disposed) return;
      this.toast.show(
        `Failed to load Spell VFX manifest: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  private async ensureSpellLoaded(spellId: string): Promise<HTMLImageElement | null> {
    const ready = this.spellImages.get(spellId);
    if (ready) return ready;
    const img = await ensureSpellVfxLoaded(spellId);
    if (img && !this.disposed) {
      this.spellImages.set(spellId, img);
    }
    return img;
  }

  private async selectSpell(spellId: string): Promise<void> {
    this.activeSpellId = spellId;
    this.spellPlayPos = 0;
    this.spellPlayAcc = 0;
    this.spellFpsOverride = null;
    this.spellPlaying = true;
    await this.ensureSpellLoaded(spellId);
    if (this.disposed || this.mode !== 'spells') return;
    this.refreshSpellInspector();
    this.castSpellOn3DArena();
  }

  private castSpellOn3DArena(): void {
    const def = this.getActiveSpellDef();
    if (!def || !this.spellVfxMgr) return;
    const from = new THREE.Vector3(10, 2.5, 0);
    const to = this.spellTargetPos.clone();
    this.spellVfxMgr.playSpellVfxPreview(def.id, from, to, 11);
    this.oneShot = { clipId: 'cast', activeIdx: 0, acc: 0, holdAtEnd: false };
    this.spellPlayPos = 0;
    this.spellPlayAcc = 0;
  }

  private refreshSpellInspector(): void {
    const def = this.getActiveSpellDef();
    if (!def) return;
    if (this.spellSelectEl && this.spellSelectEl.value !== def.id) {
      this.spellSelectEl.value = def.id;
    }
    const fps = this.getSpellEffectiveFps(def);
    if (this.spellFpsSlider) this.spellFpsSlider.value = String(fps);
    if (this.spellFpsReadout) this.spellFpsReadout.textContent = `${fps}`;
    if (this.spellPlayBtn) {
      this.spellPlayBtn.textContent = this.spellPlaying ? 'Pause' : 'Play';
      this.spellPlayBtn.classList.toggle('active', !this.spellPlaying);
    }
    if (this.spellBgBtn) {
      const bgLbl =
        this.previewBg === 'checker' ? 'Check' : this.previewBg === 'dark' ? 'Dark' : 'Paper';
      this.spellBgBtn.textContent = `BG: ${bgLbl}`;
    }
    if (this.spellStageBox) {
      this.spellStageBox.classList.remove('bg-checker', 'bg-dark', 'bg-parchment');
      this.spellStageBox.classList.add(`bg-${this.previewBg}`);
    }
    if (this.spellNoteEl) {
      const gameDef = SPELLS[def.id];
      const phaseSummary = def.phases?.length
        ? `\nPhases (${def.phases.length}): ` +
          def.phases
            .map((p) => {
              const first = p.frames[0] ?? 0;
              const last = p.frames[p.frames.length - 1] ?? first;
              const lbl = first === last ? `f${first + 1}` : `f${first + 1}-f${last + 1}`;
              return `[${lbl}${p.speed ? ' fly' : ''}]`;
            })
            .join(' -> ')
        : '';
      const extra = gameDef ? `\n5e Stats: ${gameDef.description}` : '';
      this.spellNoteEl.textContent = `${def.name} (${def.sourceFolder}) · placement=${def.placement}, scale=${def.worldScale} · ${def.note}${phaseSummary}${extra}`;
    }
    this.rebuildSpellFrameStrip(def);
    this.syncSpellTransport(def);
  }

  private syncSpellTransport(def: SpellVfxDef): void {
    const idx = Math.min(this.spellPlayPos, Math.max(0, def.frameCount - 1));
    if (this.spellFrameReadout) {
      this.spellFrameReadout.textContent = `Frame ${idx + 1}/${def.frameCount}`;
    }
    for (const [fIdx, card] of this.spellFrameCardEls) {
      card.classList.toggle('is-playing', fIdx === idx);
    }
  }

  private rebuildSpellFrameStrip(def: SpellVfxDef): void {
    if (!this.spellStripEl) return;
    this.spellStripEl.innerHTML = '';
    this.spellFrameCardEls.clear();

    const img = this.spellImages.get(def.id);
    if (!img) return;

    for (let i = 0; i < def.frameCount; i++) {
      const card = document.createElement('div');
      card.className = 'st-frame-card is-active';

      const head = document.createElement('div');
      head.className = 'st-fc-head';
      const idLbl = document.createElement('span');
      idLbl.className = 'st-fc-id';
      idLbl.textContent = `f${i}`;
      head.appendChild(idLbl);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'st-thumb-btn st-spell-thumb';
      btn.dataset.noPaperBg = '1';
      btn.title = `Jump to frame f${i}`;
      const c = document.createElement('canvas');
      c.width = 96;
      c.height = 96;
      c.className = 'st-thumb-canvas';
      c.dataset.noPaperBg = '1';
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.drawImage(
          img,
          i * def.cellWidth,
          0,
          def.cellWidth,
          def.cellHeight,
          0,
          0,
          96,
          96,
        );
      }
      btn.appendChild(c);
      btn.addEventListener('click', () => {
        this.spellPlaying = false;
        this.spellPlayPos = i;
        this.refreshSpellInspector();
      });

      card.append(head, btn);
      this.spellStripEl.appendChild(card);
      this.spellFrameCardEls.set(i, card);
    }
  }

  private renderSpell2DPreview(def: SpellVfxDef, img: HTMLImageElement): void {
    const ctx = this.spellPreviewCtx;
    const canvas = this.spellPreviewCanvas;
    if (!ctx || !canvas) return;
    const idx = Math.min(this.spellPlayPos, Math.max(0, def.frameCount - 1));
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(
      img,
      idx * def.cellWidth,
      0,
      def.cellWidth,
      def.cellHeight,
      0,
      0,
      canvas.width,
      canvas.height,
    );
    this.syncSpellTransport(def);
  }

  private updateSpellMode(dt: number): void {
    this.spellVfxMgr?.stepVisualEffects(dt);

    const def = this.getActiveSpellDef();
    const sImg = def ? this.spellImages.get(def.id) : undefined;
    if (def && sImg) {
      if (this.spellPlaying && def.frameCount > 1) {
        const fps = Math.max(1, this.getSpellEffectiveFps(def));
        const stepSec = 1 / fps;
        this.spellPlayAcc += dt;
        while (this.spellPlayAcc >= stepSec) {
          this.spellPlayAcc -= stepSec;
          this.spellPlayPos = (this.spellPlayPos + 1) % def.frameCount;
        }
      }
      this.renderSpell2DPreview(def, sImg);
    }

    // Animate Wizard caster rig on the right facing left
    const wizSheet = this.manifest?.sheets.find((s) => s.id === 'wizard_staff');
    const wizImg = wizSheet ? this.sheetImages.get(wizSheet.id) : undefined;
    if (wizSheet && wizImg && this.primaryRig) {
      let clip = wizSheet.clips.find((c) => c.id === 'idle') ?? wizSheet.clips[0];
      let frameIdx = Math.floor((performance.now() / 1000) * Math.max(1, clip.defaultFps));
      if (this.oneShot) {
        const castClip = wizSheet.clips.find((c) => c.id === 'cast') ?? clip;
        const frames =
          castClip.recommendedFrames.length > 0 ? castClip.recommendedFrames : castClip.allFrames;
        const stepSec = 1 / Math.max(1, castClip.defaultFps);
        this.oneShot.acc += dt;
        while (this.oneShot && this.oneShot.acc >= stepSec) {
          this.oneShot.acc -= stepSec;
          if (this.oneShot.activeIdx < frames.length - 1) {
            this.oneShot.activeIdx += 1;
          } else {
            this.oneShot = null;
          }
        }
        if (this.oneShot) {
          clip = castClip;
          frameIdx = this.oneShot.activeIdx;
        }
      }
      const frames = clip.recommendedFrames.length > 0 ? clip.recommendedFrames : clip.allFrames;
      const col = frames[frameIdx % Math.max(1, frames.length)] ?? 0;
      this.drawToRig3D(this.primaryRig, wizImg, clip.row, col, true, { dx: 0, dy: 0 });
    }
  }

  private async copySpellMapJson(): Promise<void> {
    if (!this.spellManifest) return;
    await this.copyTextWithFallback(
      'Spell VFX Manifest JSON (Cantrips + L1)',
      'Copied Spell VFX Map JSON to clipboard!',
      JSON.stringify(this.spellManifest, null, 2),
    );
  }
}
