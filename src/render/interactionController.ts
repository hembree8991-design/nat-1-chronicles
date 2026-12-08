import * as THREE from 'three';
import { ARENA_MAX_Z, ARENA_MIN_Z, HERO_ZONE } from '../app/config';
import type { CombatStateSnapshot, ICombatEngine, UnitState, Vec2 } from '../sim/types';

export type ScreenMode = 'menu' | 'staging' | 'combat' | 'post_combat';

export interface SceneCallbacks {
  onHoverUnit?: (unitId: string | null, screenPos: { x: number; y: number } | null) => void;
  onInspectUnit?: (unitId: string) => void;
  onSelectUnit?: (unitId: string | null) => void;
  onHeroMoved?: (unitId: string, pos: Vec2) => void;
}

export interface UnitVisualRef {
  unit: UnitState;
  group: THREE.Group;
  collider: THREE.Mesh;
}

interface PendingDrag {
  unitId: string;
  pointerId: number;
  startX: number;
  startY: number;
  isDragging: boolean;
  grabOffsetX: number;
  grabOffsetZ: number;
}

interface PendingClick {
  unitId: string | null;
  pointerId: number;
  startX: number;
  startY: number;
  kind: 'inspect' | 'floor_move';
}

const DRAG_THRESHOLD_PX = 5;

/**
 * Creates a generous invisible 3D cylindrical collider mesh for reliable angled-camera picking.
 * CRITICAL: visible MUST remain true so Three.js Raycaster evaluates it.
 */
export function createUnitCollider(unitId: string, isBoss: boolean): THREE.Mesh {
  const radius = isBoss ? 0.78 : 0.55;
  const height = isBoss ? 2.1 : 1.65;
  const geo = new THREE.CylinderGeometry(radius, radius, height, 12);
  const mat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    colorWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.visible = true;
  mesh.position.set(0, height * 0.5, 0);
  mesh.userData = { unitId };
  return mesh;
}

function createFloorRing(color: number, innerR: number, outerR: number, opacity: number): THREE.Mesh {
  const geo = new THREE.RingGeometry(innerR, outerR, 48);
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

export class InteractionController {
  private readonly canvas: HTMLCanvasElement;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly engine: ICombatEngine;
  private readonly callbacks: SceneCallbacks;
  private readonly onBoundaryHighlight: (intensity: number) => void;
  private readonly onPositionsChanged: () => void;

  private readonly raycaster = new THREE.Raycaster();
  private readonly floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly ndc = new THREE.Vector2();
  private readonly planeHit = new THREE.Vector3();

  private readonly overlayGroup = new THREE.Group();
  private readonly rangeRingsGroup = new THREE.Group();
  private readonly tethersGroup = new THREE.Group();

  private readonly meleeRing: THREE.Mesh;
  private readonly touchRing: THREE.Mesh;
  private readonly spellRing: THREE.Mesh;
  private readonly landingReticle: THREE.Group;
  private readonly selectedRing: THREE.Mesh;
  private readonly hoverRing: THREE.Mesh;
  private readonly intentTargetRing: THREE.Mesh;

  private readonly tetherPool: Array<{
    line: THREE.Line;
    geo: THREE.BufferGeometry;
    mat: THREE.LineDashedMaterial;
  }> = [];

  private mode: ScreenMode = 'menu';
  private showRangeRings = false;
  private showIntentTethers = false;
  private snapshot: CombatStateSnapshot | null = null;
  private unitRefs = new Map<string, UnitVisualRef>();

  private hoveredUnitId: string | null = null;
  private selectedHeroId: string | null = null;
  private pendingDrag: PendingDrag | null = null;
  private pendingClick: PendingClick | null = null;

  private readonly onPointerDownBound: (e: PointerEvent) => void;
  private readonly onPointerMoveBound: (e: PointerEvent) => void;
  private readonly onPointerUpBound: (e: PointerEvent) => void;
  private readonly onPointerCancelBound: (e: PointerEvent) => void;
  private readonly onContextMenuBound: (e: MouseEvent) => void;
  private readonly onWindowBlurBound: () => void;

  constructor(
    canvas: HTMLCanvasElement,
    camera: THREE.PerspectiveCamera,
    scene: THREE.Scene,
    engine: ICombatEngine,
    callbacks: SceneCallbacks,
    onBoundaryHighlight: (intensity: number) => void,
    onPositionsChanged: () => void
  ) {
    this.canvas = canvas;
    this.camera = camera;
    this.engine = engine;
    this.callbacks = callbacks;
    this.onBoundaryHighlight = onBoundaryHighlight;
    this.onPositionsChanged = onPositionsChanged;

    scene.add(this.overlayGroup);
    this.overlayGroup.add(this.rangeRingsGroup);
    this.overlayGroup.add(this.tethersGroup);

    // Reach / Range rings: Melee (amber), Touch (emerald), Ranged/Spell (cyan)
    this.meleeRing = createFloorRing(0xf59e0b, 0.94, 1.0, 0.55);
    this.touchRing = createFloorRing(0x10b981, 0.95, 1.0, 0.45);
    this.spellRing = createFloorRing(0x38bdf8, 0.97, 1.0, 0.36);
    this.meleeRing.position.y = 0.022;
    this.touchRing.position.y = 0.02;
    this.spellRing.position.y = 0.018;
    this.rangeRingsGroup.add(this.spellRing, this.touchRing, this.meleeRing);
    this.rangeRingsGroup.visible = false;

    // Floor landing reticle during drag
    this.landingReticle = new THREE.Group();
    const outerReticle = createFloorRing(0xfef08a, 0.48, 0.56, 0.85);
    const innerReticle = createFloorRing(0xfacc15, 0.14, 0.22, 0.9);
    outerReticle.position.y = 0.028;
    innerReticle.position.y = 0.029;
    this.landingReticle.add(outerReticle, innerReticle);
    this.landingReticle.visible = false;
    this.overlayGroup.add(this.landingReticle);

    // Selection, Hover, and Intent Target ground rings
    this.selectedRing = createFloorRing(0xfacc15, 0.56, 0.66, 0.9);
    this.selectedRing.position.y = 0.025;
    this.selectedRing.visible = false;

    this.hoverRing = createFloorRing(0xfde047, 0.58, 0.68, 0.8);
    this.hoverRing.position.y = 0.024;
    this.hoverRing.visible = false;

    this.intentTargetRing = createFloorRing(0xef4444, 0.6, 0.7, 0.75);
    this.intentTargetRing.position.y = 0.023;
    this.intentTargetRing.visible = false;

    this.overlayGroup.add(this.selectedRing, this.hoverRing, this.intentTargetRing);

    this.onPointerDownBound = this.handlePointerDown.bind(this);
    this.onPointerMoveBound = this.handlePointerMove.bind(this);
    this.onPointerUpBound = this.handlePointerUp.bind(this);
    this.onPointerCancelBound = this.handlePointerCancel.bind(this);
    this.onContextMenuBound = this.handleContextMenu.bind(this);
    this.onWindowBlurBound = this.cancelActiveDrag.bind(this);

    this.canvas.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    window.addEventListener('pointercancel', this.onPointerCancelBound);
    this.canvas.addEventListener('contextmenu', this.onContextMenuBound);
    window.addEventListener('blur', this.onWindowBlurBound);
  }

  public setMode(mode: ScreenMode): void {
    this.mode = mode;
    if (mode !== 'staging') {
      this.cancelActiveDrag();
      this.selectedHeroId = null;
      this.selectedRing.visible = false;
      this.rangeRingsGroup.visible = false;
      this.onBoundaryHighlight(0);
    }
    this.refreshOverlays();
  }

  public setOverlayOptions(opts: { showRangeRings: boolean; showIntentTethers: boolean }): void {
    this.showRangeRings = opts.showRangeRings;
    this.showIntentTethers = opts.showIntentTethers;
    this.refreshOverlays();
  }

  public syncState(snapshot: CombatStateSnapshot, unitRefs: Map<string, UnitVisualRef>): void {
    this.snapshot = snapshot;
    this.unitRefs = unitRefs;
    if (this.selectedHeroId && !unitRefs.has(this.selectedHeroId)) {
      this.selectedHeroId = null;
    }
    if (this.hoveredUnitId && !unitRefs.has(this.hoveredUnitId)) {
      this.hoveredUnitId = null;
      this.callbacks.onHoverUnit?.(null, null);
    }
    this.refreshOverlays();
  }

  public update(elapsedSeconds: number): void {
    if (this.landingReticle.visible) {
      this.landingReticle.rotation.y = elapsedSeconds * 2.4;
    }
    if (this.selectedRing.visible && this.selectedHeroId) {
      const ref = this.unitRefs.get(this.selectedHeroId);
      if (ref) {
        this.selectedRing.position.set(ref.unit.pos.x, 0.025, ref.unit.pos.z);
        const pulse = 1 + Math.sin(elapsedSeconds * 4.5) * 0.04;
        this.selectedRing.scale.setScalar(pulse);
      }
    }
    if (this.hoverRing.visible && this.hoveredUnitId) {
      const ref = this.unitRefs.get(this.hoveredUnitId);
      if (ref) {
        this.hoverRing.position.set(ref.unit.pos.x, 0.024, ref.unit.pos.z);
      }
    }
  }

  private getRaycastColliders(): THREE.Object3D[] {
    const list: THREE.Object3D[] = [];
    for (const ref of this.unitRefs.values()) {
      if (!ref.unit.isDead) {
        list.push(ref.collider);
      }
    }
    return list;
  }

  private updateRayFromClient(clientX: number, clientY: number): void {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    this.ndc.x = ((clientX - rect.left) / w) * 2 - 1;
    this.ndc.y = -((clientY - rect.top) / h) * 2 + 1;
    this.raycaster.setFromCamera(this.ndc, this.camera);
  }

  private pickUnitAt(clientX: number, clientY: number): UnitVisualRef | null {
    this.updateRayFromClient(clientX, clientY);
    const hits = this.raycaster.intersectObjects(this.getRaycastColliders(), false);
    const first = hits[0];
    if (!first) return null;
    const unitId = first.object.userData.unitId as string | undefined;
    if (!unitId) return null;
    return this.unitRefs.get(unitId) ?? null;
  }

  private raycastFloorAt(clientX: number, clientY: number): Vec2 | null {
    this.updateRayFromClient(clientX, clientY);
    const ok = this.raycaster.ray.intersectPlane(this.floorPlane, this.planeHit);
    if (!ok) return null;
    return { x: this.planeHit.x, z: this.planeHit.z };
  }

  private handleContextMenu(e: MouseEvent): void {
    if (this.mode === 'menu') return;
    e.preventDefault();
  }

  private handlePointerDown(e: PointerEvent): void {
    if (this.mode === 'menu') return;

    const hitRef = this.pickUnitAt(e.clientX, e.clientY);

    // Right-click inspects any unit immediately without triggering drag
    if (e.button === 2) {
      if (hitRef) {
        this.callbacks.onInspectUnit?.(hitRef.unit.id);
      }
      return;
    }

    if (e.button !== 0) return;

    if (this.mode === 'staging') {
      if (hitRef && hitRef.unit.team === 'hero' && !hitRef.unit.isDowned && !hitRef.unit.isDead) {
        const floorPt = this.raycastFloorAt(e.clientX, e.clientY);
        const grabOffsetX = floorPt ? hitRef.unit.pos.x - floorPt.x : 0;
        const grabOffsetZ = floorPt ? hitRef.unit.pos.z - floorPt.z : 0;

        this.pendingDrag = {
          unitId: hitRef.unit.id,
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          isDragging: false,
          grabOffsetX,
          grabOffsetZ,
        };
        this.pendingClick = null;
        return;
      }

      if (hitRef && hitRef.unit.team === 'enemy') {
        this.pendingClick = {
          unitId: hitRef.unit.id,
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          kind: 'inspect',
        };
        return;
      }

      if (!hitRef && this.selectedHeroId) {
        this.pendingClick = {
          unitId: null,
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          kind: 'floor_move',
        };
      }
      return;
    }

    // Combat or Post-combat: left-clicking any unit opens Inspector
    if (hitRef) {
      this.pendingClick = {
        unitId: hitRef.unit.id,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        kind: 'inspect',
      };
    }
  }

  private handlePointerMove(e: PointerEvent): void {
    if (this.mode === 'menu') return;

    // Active drag or pending drag threshold check
    if (this.pendingDrag && e.pointerId === this.pendingDrag.pointerId) {
      const dist = Math.hypot(e.clientX - this.pendingDrag.startX, e.clientY - this.pendingDrag.startY);
      if (!this.pendingDrag.isDragging && dist >= DRAG_THRESHOLD_PX) {
        this.pendingDrag.isDragging = true;
        this.selectedHeroId = this.pendingDrag.unitId;
        this.callbacks.onSelectUnit?.(this.selectedHeroId);
        this.callbacks.onHoverUnit?.(null, null);
        try {
          this.canvas.setPointerCapture(e.pointerId);
        } catch {
          // Safe fallback if browser rejects capture
        }
        this.canvas.style.cursor = 'grabbing';
      }

      if (this.pendingDrag.isDragging) {
        const hit = this.raycastFloorAt(e.clientX, e.clientY);
        if (hit) {
          const targetX = hit.x + this.pendingDrag.grabOffsetX;
          const targetZ = hit.z + this.pendingDrag.grabOffsetZ;
          const moved = this.engine.setUnitPosition(this.pendingDrag.unitId, targetX, targetZ);

          // Update visual immediately so drag has 0-frame lag
          const ref = this.unitRefs.get(this.pendingDrag.unitId);
          if (ref) {
            ref.unit.pos.x = moved.x;
            ref.unit.pos.z = moved.z;
            ref.group.position.set(moved.x, 0, moved.z);
          }

          this.landingReticle.visible = true;
          this.landingReticle.position.set(moved.x, 0, moved.z);

          // Highlight boundary when approaching HERO_ZONE perimeter
          const distToEdge = Math.min(
            Math.abs(moved.x - HERO_ZONE.minX),
            Math.abs(HERO_ZONE.maxX - moved.x),
            Math.abs(moved.z - HERO_ZONE.minZ),
            Math.abs(HERO_ZONE.maxZ - moved.z)
          );
          const edgeGlow = distToEdge < 0.6 ? 1 - distToEdge / 0.6 : 0.25;
          this.onBoundaryHighlight(edgeGlow);

          this.onPositionsChanged();
          this.callbacks.onHeroMoved?.(this.pendingDrag.unitId, moved);
          this.refreshOverlays();
        }
        return;
      }
    }

    // Hover detection when not dragging (ignore if pointer is over a UI element above canvas)
    const targetEl = e.target as HTMLElement | null;
    if (targetEl && targetEl !== this.canvas) {
      if (this.hoveredUnitId !== null) {
        this.hoveredUnitId = null;
        this.canvas.style.cursor = 'default';
        this.callbacks.onHoverUnit?.(null, null);
        this.refreshOverlays();
      }
      return;
    }

    const hitRef = this.pickUnitAt(e.clientX, e.clientY);
    const nextHoverId = hitRef ? hitRef.unit.id : null;

    if (hitRef) {
      if (this.mode === 'staging' && hitRef.unit.team === 'hero') {
        this.canvas.style.cursor = 'grab';
      } else {
        this.canvas.style.cursor = 'pointer';
      }
      this.callbacks.onHoverUnit?.(hitRef.unit.id, { x: e.clientX, y: e.clientY });
    } else {
      this.canvas.style.cursor = 'default';
      if (this.hoveredUnitId !== null) {
        this.callbacks.onHoverUnit?.(null, null);
      }
    }

    if (nextHoverId !== this.hoveredUnitId) {
      this.hoveredUnitId = nextHoverId;
      this.refreshOverlays();
    }
  }

  private handlePointerUp(e: PointerEvent): void {
    if (this.pendingDrag && e.pointerId === this.pendingDrag.pointerId) {
      const wasDragging = this.pendingDrag.isDragging;
      const unitId = this.pendingDrag.unitId;
      this.releaseCapture(e.pointerId);
      this.pendingDrag = null;
      this.landingReticle.visible = false;
      this.onBoundaryHighlight(0);

      if (!wasDragging) {
        // Click (<5px) selects/deselects hero for click-to-move fallback
        this.selectedHeroId = this.selectedHeroId === unitId ? null : unitId;
        this.callbacks.onSelectUnit?.(this.selectedHeroId);
      }

      const hoverAfter = this.pickUnitAt(e.clientX, e.clientY);
      this.canvas.style.cursor =
        hoverAfter && this.mode === 'staging' && hoverAfter.unit.team === 'hero' ? 'grab' : 'default';
      this.refreshOverlays();
      return;
    }

    if (this.pendingClick && e.pointerId === this.pendingClick.pointerId) {
      const dist = Math.hypot(e.clientX - this.pendingClick.startX, e.clientY - this.pendingClick.startY);
      const click = this.pendingClick;
      this.pendingClick = null;

      if (dist < DRAG_THRESHOLD_PX) {
        if (click.kind === 'inspect' && click.unitId) {
          this.callbacks.onInspectUnit?.(click.unitId);
        } else if (click.kind === 'floor_move' && this.selectedHeroId && this.mode === 'staging') {
          const hit = this.raycastFloorAt(e.clientX, e.clientY);
          // Allow clicking anywhere on the right half of the arena to place the selected hero
          if (hit && hit.x >= 0.0 && hit.z >= ARENA_MIN_Z - 0.5 && hit.z <= ARENA_MAX_Z + 0.5) {
            const moved = this.engine.setUnitPosition(this.selectedHeroId, hit.x, hit.z);
            const ref = this.unitRefs.get(this.selectedHeroId);
            if (ref) {
              ref.unit.pos.x = moved.x;
              ref.unit.pos.z = moved.z;
              ref.group.position.set(moved.x, 0, moved.z);
            }
            this.onPositionsChanged();
            this.callbacks.onHeroMoved?.(this.selectedHeroId, moved);
            this.refreshOverlays();
          }
        }
      }
    }
  }

  private handlePointerCancel(e: PointerEvent): void {
    if (this.pendingDrag && e.pointerId === this.pendingDrag.pointerId) {
      this.releaseCapture(e.pointerId);
      this.cancelActiveDrag();
    }
    if (this.pendingClick && e.pointerId === this.pendingClick.pointerId) {
      this.pendingClick = null;
    }
  }

  private releaseCapture(pointerId: number): void {
    try {
      if (this.canvas.hasPointerCapture?.(pointerId)) {
        this.canvas.releasePointerCapture(pointerId);
      }
    } catch {
      // Ignore if pointer already released
    }
  }

  public cancelActiveDrag(): void {
    if (this.pendingDrag) {
      this.releaseCapture(this.pendingDrag.pointerId);
      this.pendingDrag = null;
    }
    this.pendingClick = null;
    this.landingReticle.visible = false;
    this.onBoundaryHighlight(0);
    this.canvas.style.cursor = 'default';
    this.refreshOverlays();
  }

  public refreshOverlays(): void {
    // 1. Selected ring
    if (this.mode === 'staging' && this.selectedHeroId) {
      const selRef = this.unitRefs.get(this.selectedHeroId);
      if (selRef) {
        this.selectedRing.visible = true;
        this.selectedRing.position.set(selRef.unit.pos.x, 0.025, selRef.unit.pos.z);
      } else {
        this.selectedRing.visible = false;
      }
    } else {
      this.selectedRing.visible = false;
    }

    // 2. Hover ring
    const hoverRef = this.hoveredUnitId ? this.unitRefs.get(this.hoveredUnitId) : null;
    if (hoverRef && this.mode !== 'menu' && !this.pendingDrag?.isDragging) {
      this.hoverRing.visible = true;
      this.hoverRing.position.set(hoverRef.unit.pos.x, 0.024, hoverRef.unit.pos.z);
      const hoverMat = this.hoverRing.material as THREE.MeshBasicMaterial;
      hoverMat.color.setHex(hoverRef.unit.team === 'hero' ? 0xfde047 : 0xef4444);
    } else {
      this.hoverRing.visible = false;
    }

    // 3. Reach/Range rings (during drag, OR when showRangeRings is on for selected/hovered hero)
    let rangeUnitId: string | null = null;
    if (this.pendingDrag?.isDragging) {
      rangeUnitId = this.pendingDrag.unitId;
    } else if (this.showRangeRings && this.mode !== 'menu') {
      if (hoverRef && hoverRef.unit.team === 'hero') {
        rangeUnitId = hoverRef.unit.id;
      } else if (this.selectedHeroId) {
        rangeUnitId = this.selectedHeroId;
      } else if (this.snapshot) {
        // Show for first living hero if nothing hovered/selected
        const firstHero = this.snapshot.units.find((u) => u.team === 'hero' && !u.isDead);
        rangeUnitId = firstHero?.id ?? null;
      }
    }

    if (rangeUnitId && this.unitRefs.has(rangeUnitId)) {
      const ref = this.unitRefs.get(rangeUnitId)!;
      const ranges = this.engine.getUnitReachAndRanges(rangeUnitId);
      this.rangeRingsGroup.visible = true;
      this.rangeRingsGroup.position.set(ref.unit.pos.x, 0, ref.unit.pos.z);
      this.meleeRing.scale.setScalar(Math.max(0.5, ranges.meleeReach));
      this.touchRing.scale.setScalar(Math.max(0.5, ranges.touchRange));
      this.spellRing.visible = ranges.spellRange > ranges.touchRange + 0.1;
      this.spellRing.scale.setScalar(Math.max(0.5, ranges.spellRange));
    } else {
      this.rangeRingsGroup.visible = false;
    }

    // 4. Dotted Initial Target Intent Tethers
    this.updateIntentTethers(hoverRef?.unit ?? null);
  }

  private updateIntentTethers(hoveredUnit: UnitState | null): void {
    // Hide all pooled lines first
    for (const item of this.tetherPool) {
      item.line.visible = false;
    }
    this.intentTargetRing.visible = false;

    if (this.mode === 'menu' || !this.snapshot) return;

    const hoveredEnemyId = hoveredUnit && hoveredUnit.team === 'enemy' ? hoveredUnit.id : null;
    const enemiesToShow: UnitState[] = [];

    if (this.showIntentTethers) {
      for (const u of this.snapshot.units) {
        if (u.team === 'enemy' && !u.isDowned && !u.isDead) {
          enemiesToShow.push(u);
        }
      }
    } else if (hoveredEnemyId && hoveredUnit) {
      enemiesToShow.push(hoveredUnit);
    }

    let poolIdx = 0;
    for (const enemy of enemiesToShow) {
      const targetId =
        this.mode === 'staging'
          ? this.engine.getEnemyIntentTarget(enemy.id)
          : enemy.currentTargetId ?? this.engine.getEnemyIntentTarget(enemy.id);
      if (!targetId) continue;
      const targetRef = this.unitRefs.get(targetId);
      if (!targetRef || targetRef.unit.isDead) continue;

      const isFocused = enemy.id === hoveredEnemyId;
      const tether = this.getOrCreateTether(poolIdx++);

      const p0 = new THREE.Vector3(enemy.pos.x, 0.26, enemy.pos.z);
      const p2 = new THREE.Vector3(targetRef.unit.pos.x, 0.26, targetRef.unit.pos.z);
      const mid = new THREE.Vector3(
        (p0.x + p2.x) * 0.5,
        0.75 + p0.distanceTo(p2) * 0.14,
        (p0.z + p2.z) * 0.5
      );
      const curve = new THREE.QuadraticBezierCurve3(p0, mid, p2);
      const points = curve.getPoints(24);
      tether.geo.setFromPoints(points);
      tether.line.computeLineDistances();
      tether.mat.opacity = isFocused ? 0.92 : 0.36;
      tether.mat.color.setHex(isFocused ? 0xf87171 : 0xdc2626);
      tether.line.visible = true;

      if (isFocused) {
        this.intentTargetRing.visible = true;
        this.intentTargetRing.position.set(p2.x, 0.023, p2.z);
      }
    }
  }

  private getOrCreateTether(index: number) {
    while (this.tetherPool.length <= index) {
      const geo = new THREE.BufferGeometry();
      const mat = new THREE.LineDashedMaterial({
        color: 0xef4444,
        dashSize: 0.25,
        gapSize: 0.16,
        transparent: true,
        opacity: 0.85,
      });
      const line = new THREE.Line(geo, mat);
      this.tethersGroup.add(line);
      this.tetherPool.push({ line, geo, mat });
    }
    return this.tetherPool[index]!;
  }

  public dispose(): void {
    this.canvas.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    window.removeEventListener('pointercancel', this.onPointerCancelBound);
    this.canvas.removeEventListener('contextmenu', this.onContextMenuBound);
    window.removeEventListener('blur', this.onWindowBlurBound);

    for (const item of this.tetherPool) {
      item.geo.dispose();
      item.mat.dispose();
    }
    this.meleeRing.geometry.dispose();
    (this.meleeRing.material as THREE.Material).dispose();
    this.touchRing.geometry.dispose();
    (this.touchRing.material as THREE.Material).dispose();
    this.spellRing.geometry.dispose();
    (this.spellRing.material as THREE.Material).dispose();
    this.selectedRing.geometry.dispose();
    (this.selectedRing.material as THREE.Material).dispose();
    this.hoverRing.geometry.dispose();
    (this.hoverRing.material as THREE.Material).dispose();
    this.intentTargetRing.geometry.dispose();
    (this.intentTargetRing.material as THREE.Material).dispose();
    for (const child of this.landingReticle.children) {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        (child.material as THREE.Material).dispose();
      }
    }
  }
}
