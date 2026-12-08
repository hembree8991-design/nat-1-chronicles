import * as THREE from 'three';
import type {
  CombatEvent,
  CombatStateSnapshot,
  ICombatEngine,
  SettingsState,
  UnitState,
} from '../sim/types';
import { buildArena, type ArenaHandle, type CameraPreset } from './arenaBuilder';
import {
  createUnitCollider,
  InteractionController,
  type SceneCallbacks,
  type ScreenMode,
  type UnitVisualRef,
} from './interactionController';
import {
  createUnitSprite,
  setSpriteFrame,
  type UnitSpriteHandle,
} from './spriteFactory';
import {
  createUnitDiegeticVisuals,
  type UnitDiegeticVisuals,
  VfxManager,
} from './vfxManager';

export type { SceneCallbacks, ScreenMode };

interface UnitEntity {
  unit: UnitState;
  group: THREE.Group;
  sprite: UnitSpriteHandle;
  collider: THREE.Mesh;
  diegetic: UnitDiegeticVisuals;
  slotSeed: number;
}

interface MenuDioramaProp {
  group: THREE.Group;
  sprite: UnitSpriteHandle;
  facing: 1 | -1;
  seed: number;
}

export class SceneManager {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly arena: ArenaHandle;
  private readonly vfx: VfxManager;
  private readonly interaction: InteractionController;

  private readonly unitsRoot = new THREE.Group();
  private readonly unitEntities = new Map<string, UnitEntity>();
  private readonly diegeticMap = new Map<string, UnitDiegeticVisuals>();
  private readonly unitRefsMap = new Map<string, UnitVisualRef>();
  private readonly menuProps: MenuDioramaProp[] = [];

  private mode: ScreenMode = 'menu';
  private uiScale = 1;
  private elapsedSeconds = 0;
  private lastSnapshot: CombatStateSnapshot | null = null;
  private lastEncounterId: string | null = null;
  private lastPhase: string | null = null;
  private disposed = false;

  private readonly projVec = new THREE.Vector3();
  private readonly onResizeBound: () => void;
  private resizeObserver: ResizeObserver | null = null;

  constructor(canvas: HTMLCanvasElement, engine: ICombatEngine, callbacks: SceneCallbacks = {}) {
    this.canvas = canvas;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x090c14);
    this.scene.fog = new THREE.FogExp2(0x090c14, 0.024);

    const w = Math.max(1, canvas.clientWidth || window.innerWidth);
    const h = Math.max(1, canvas.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 80);

    this.arena = buildArena();
    this.scene.add(this.arena.group);
    this.scene.add(this.unitsRoot);

    this.vfx = new VfxManager(this.scene);
    this.interaction = new InteractionController(
      canvas,
      this.camera,
      this.scene,
      engine,
      callbacks,
      (intensity) => this.arena.setZoneBoundaryHighlight(intensity),
      () => this.syncImmediateTransforms()
    );

    this.onResizeBound = this.handleResize.bind(this);
    window.addEventListener('resize', this.onResizeBound);
    if (typeof ResizeObserver !== 'undefined' && canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(canvas.parentElement);
    }

    this.handleResize();
    this.spawnMenuDiorama();
  }

  private handleResize(): void {
    if (this.disposed) return;
    const parent = this.canvas.parentElement;
    const width = Math.max(320, parent?.clientWidth || window.innerWidth);
    const height = Math.max(240, parent?.clientHeight || window.innerHeight);

    this.renderer.setSize(width, height, false);
    const preset: CameraPreset = this.mode === 'menu' ? 'menu' : 'combat';
    this.arena.frameCamera(this.camera, preset, width, height, this.uiScale);
  }

  private spawnMenuDiorama(): void {
    if (this.menuProps.length > 0 || this.unitEntities.size > 0) return;
    const entries: Array<{ key: string; x: number; z: number; facing: 1 | -1; seed: number }> = [
      { key: 'fighter', x: 1.5, z: -0.7, facing: -1, seed: 0 },
      { key: 'cleric', x: 2.3, z: 0.6, facing: -1, seed: 0.7 },
      { key: 'rogue', x: 3.1, z: -0.9, facing: -1, seed: 1.4 },
      { key: 'wizard', x: 3.7, z: 0.8, facing: -1, seed: 2.1 },
      { key: 'goblin_bruiser', x: -2.4, z: -0.8, facing: 1, seed: 0.3 },
      { key: 'hobgoblin_captain', x: -3.1, z: 0.5, facing: 1, seed: 1.1 },
      { key: 'goblin_archer', x: -4.2, z: -0.4, facing: 1, seed: 1.9 },
    ];
    for (const entry of entries) {
      const group = new THREE.Group();
      const sprite = createUnitSprite(entry.key);
      setSpriteFrame(sprite, 'idle1', entry.facing);
      group.add(sprite.mesh);
      group.position.set(entry.x, 0, entry.z);
      this.unitsRoot.add(group);
      this.menuProps.push({
        group,
        sprite,
        facing: entry.facing,
        seed: entry.seed,
      });
    }
  }

  private clearMenuDiorama(): void {
    for (const prop of this.menuProps) {
      this.unitsRoot.remove(prop.group);
      prop.sprite.dispose();
    }
    this.menuProps.length = 0;
  }

  public setScreenMode(mode: ScreenMode): void {
    if (this.mode === mode) return;
    this.mode = mode;
    this.arena.setStagingOverlaysVisible(mode === 'staging');
    this.interaction.setMode(mode);

    if (mode === 'menu') {
      this.vfx.clearTransient();
      if (this.unitEntities.size === 0) {
        this.spawnMenuDiorama();
      }
    }

    this.handleResize();
  }

  public syncUnits(snapshot: CombatStateSnapshot): void {
    this.clearMenuDiorama();

    // Detect encounter swap or combat reset to staging -> clear transient VFX
    if (
      this.lastEncounterId !== snapshot.encounterId ||
      (this.lastPhase !== 'staging' && snapshot.phase === 'staging')
    ) {
      this.vfx.clearTransient();
    }
    this.lastEncounterId = snapshot.encounterId;
    this.lastPhase = snapshot.phase;
    this.lastSnapshot = snapshot;

    const incomingIds = new Set(snapshot.units.map((u) => u.id));

    // Remove units no longer in snapshot
    for (const [id, ent] of this.unitEntities.entries()) {
      if (!incomingIds.has(id)) {
        this.unitsRoot.remove(ent.group);
        ent.sprite.dispose();
        ent.collider.geometry.dispose();
        (ent.collider.material as THREE.Material).dispose();
        ent.diegetic.dispose();
        this.unitEntities.delete(id);
        this.diegeticMap.delete(id);
        this.unitRefsMap.delete(id);
      }
    }

    // Add or update units
    snapshot.units.forEach((unit, idx) => {
      let ent = this.unitEntities.get(unit.id);
      if (!ent || ent.sprite.spriteKey !== unit.spriteKey) {
        if (ent) {
          this.unitsRoot.remove(ent.group);
          ent.sprite.dispose();
          ent.collider.geometry.dispose();
          (ent.collider.material as THREE.Material).dispose();
          ent.diegetic.dispose();
        }
        const group = new THREE.Group();
        const sprite = createUnitSprite(unit.spriteKey);
        const collider = createUnitCollider(unit.id, unit.isBoss);
        const diegetic = createUnitDiegeticVisuals(unit);

        group.add(diegetic.group, sprite.mesh, collider);
        this.unitsRoot.add(group);

        ent = {
          unit: { ...unit, pos: { ...unit.pos } },
          group,
          sprite,
          collider,
          diegetic,
          slotSeed: idx * 0.73,
        };
        this.unitEntities.set(unit.id, ent);
        this.diegeticMap.set(unit.id, diegetic);
        this.unitRefsMap.set(unit.id, {
          unit: ent.unit,
          group: ent.group,
          collider: ent.collider,
        });
      }

      // Sync snapshot state onto entity copy
      Object.assign(ent.unit, unit);
      ent.unit.pos = { ...unit.pos };
      ent.group.position.set(unit.pos.x, 0, unit.pos.z);
      ent.group.visible = !unit.isDead;
    });

    this.interaction.syncState(snapshot, this.unitRefsMap);
  }

  private syncImmediateTransforms(): void {
    for (const ent of this.unitEntities.values()) {
      ent.group.position.set(ent.unit.pos.x, 0, ent.unit.pos.z);
    }
  }

  public consumeEvents(events: CombatEvent[]): void {
    if (!this.lastSnapshot || events.length === 0) return;
    this.vfx.consumeEvents(events, this.lastSnapshot);
  }

  public update(dtRealSeconds: number, snapshot: CombatStateSnapshot): void {
    if (this.disposed) return;

    const dt = Math.min(0.1, Math.max(0, dtRealSeconds));
    this.elapsedSeconds += dt;

    // Reconcile if snapshot changed or units added/removed
    if (
      !this.lastSnapshot ||
      this.lastSnapshot.encounterId !== snapshot.encounterId ||
      this.lastSnapshot.phase !== snapshot.phase ||
      this.unitEntities.size !== snapshot.units.length
    ) {
      this.syncUnits(snapshot);
    } else {
      this.lastSnapshot = snapshot;
      for (const unit of snapshot.units) {
        const ent = this.unitEntities.get(unit.id);
        if (!ent) {
          this.syncUnits(snapshot);
          break;
        }
        Object.assign(ent.unit, unit);
        ent.unit.pos = { ...unit.pos };
        ent.group.visible = !unit.isDead;
      }
      this.interaction.syncState(snapshot, this.unitRefsMap);
    }

    // Animate menu diorama if in menu without combat units
    for (const prop of this.menuProps) {
      const bob = Math.floor(this.elapsedSeconds * 2.2 + prop.seed) % 2 === 0 ? 'idle1' : 'idle2';
      setSpriteFrame(prop.sprite, bob, prop.facing);
    }

    // Animate active combat/staging units
    const windupUnits = new Set(snapshot.activeWindups.map((w) => w.unitId));
    for (const ent of this.unitEntities.values()) {
      const pose = this.vfx.getUnitPose(
        ent.unit,
        this.elapsedSeconds,
        windupUnits.has(ent.unit.id),
        ent.slotSeed
      );
      setSpriteFrame(ent.sprite, pose.frame, ent.unit.facing);
      ent.group.position.set(
        ent.unit.pos.x + pose.offsetX,
        0,
        ent.unit.pos.z + pose.offsetZ
      );
      ent.sprite.mesh.position.y = ent.sprite.baseY + pose.offsetY;

      // Billboard HP bars cleanly toward camera
      ent.diegetic.hpBarBg.quaternion.copy(this.camera.quaternion);
      ent.diegetic.hpBarFill.quaternion.copy(this.camera.quaternion);
    }

    this.arena.update(this.elapsedSeconds, dt);
    this.vfx.update(dt, this.elapsedSeconds, snapshot, this.diegeticMap);
    this.interaction.update(this.elapsedSeconds);

    // Apply subtle screen shake offset
    const basePos = this.arena.getBaseCameraPosition();
    const baseTarget = this.arena.getBaseCameraTarget();
    const shake = this.vfx.getCameraShakeOffset(this.elapsedSeconds);
    this.camera.position.set(basePos.x + shake.x, basePos.y + shake.y, basePos.z + shake.z);
    this.camera.lookAt(baseTarget.x + shake.x * 0.35, baseTarget.y + shake.y * 0.35, baseTarget.z);

    this.renderer.render(this.scene, this.camera);
  }

  public setOverlayOptions(opts: { showRangeRings: boolean; showIntentTethers: boolean }): void {
    this.interaction.setOverlayOptions(opts);
  }

  public applySettings(settings: SettingsState): void {
    const scaleChanged = Math.abs(this.uiScale - settings.uiScale) > 0.001;
    this.uiScale = Math.max(0.8, Math.min(1.4, settings.uiScale));
    this.vfx.setScreenShakeEnabled(settings.screenShake);
    this.interaction.setOverlayOptions({
      showRangeRings: settings.showRangeRings,
      showIntentTethers: settings.showIntentTethers,
    });
    if (scaleChanged) {
      this.handleResize();
    }
  }

  public worldToScreen(pos: { x: number; y: number; z: number }): {
    x: number;
    y: number;
    visible: boolean;
  } {
    this.camera.updateMatrixWorld();
    this.projVec.set(pos.x, pos.y, pos.z).project(this.camera);

    const rect = this.canvas.getBoundingClientRect();
    const width = rect.width || this.canvas.clientWidth || window.innerWidth;
    const height = rect.height || this.canvas.clientHeight || window.innerHeight;

    const visible =
      this.projVec.z >= -1 &&
      this.projVec.z <= 1 &&
      this.projVec.x >= -1.15 &&
      this.projVec.x <= 1.15 &&
      this.projVec.y >= -1.15 &&
      this.projVec.y <= 1.15;

    return {
      x: rect.left + (this.projVec.x * 0.5 + 0.5) * width,
      y: rect.top + (-this.projVec.y * 0.5 + 0.5) * height,
      visible,
    };
  }

  public getUnitScreenBounds(): Array<{
    id: string;
    team: string;
    x: number;
    z: number;
    screenX: number;
    screenY: number;
  }> {
    const out: Array<{
      id: string;
      team: string;
      x: number;
      z: number;
      screenX: number;
      screenY: number;
    }> = [];

    for (const ent of this.unitEntities.values()) {
      if (ent.unit.isDead) continue;
      const screen = this.worldToScreen({
        x: ent.unit.pos.x,
        y: ent.sprite.baseY,
        z: ent.unit.pos.z,
      });
      out.push({
        id: ent.unit.id,
        team: ent.unit.team,
        x: ent.unit.pos.x,
        z: ent.unit.pos.z,
        screenX: screen.x,
        screenY: screen.y,
      });
    }
    return out;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    window.removeEventListener('resize', this.onResizeBound);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;

    this.clearMenuDiorama();
    for (const ent of this.unitEntities.values()) {
      ent.sprite.dispose();
      ent.collider.geometry.dispose();
      (ent.collider.material as THREE.Material).dispose();
      ent.diegetic.dispose();
    }
    this.unitEntities.clear();
    this.diegeticMap.clear();
    this.unitRefsMap.clear();

    this.interaction.dispose();
    this.vfx.dispose();
    this.arena.dispose();
    this.renderer.dispose();
  }
}
