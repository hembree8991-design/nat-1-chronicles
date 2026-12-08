import * as THREE from 'three';
import type { CombatEngine } from '../sim/combatEngine.ts';
import type { SimEvent, Unit, VisualKind } from '../sim/types.ts';
import { getSpriteSet } from './spriteFactory.ts';
import { UnitView } from './unitView.ts';

interface ProjectileVfx {
  mesh: THREE.Object3D;
  from: THREE.Vector3;
  to: THREE.Vector3;
  age: number;
  duration: number;
  kind: string;
  aoeRadius?: number;
}

interface BurstVfx {
  mesh: THREE.Mesh;
  age: number;
  duration: number;
  startScale: number;
  endScale: number;
  rise?: number;
}

interface TelegraphVfx {
  id: string;
  group: THREE.Group;
  fillMesh: THREE.Mesh;
  startAt: number;
  resolveAt: number;
  radius: number;
  angleRad: number;
}

export class VfxManager {
  public readonly unitViews = new Map<string, UnitView>();
  public readonly unitGroups = new Map<string, THREE.Group>();

  private readonly webMeshes = new Map<string, THREE.Group>();
  private readonly summonMeshes = new Map<string, THREE.Mesh>();
  private readonly telegraphs = new Map<string, TelegraphVfx>();
  private readonly projectiles: ProjectileVfx[] = [];
  private readonly bursts: BurstVfx[] = [];

  private stagingGroup: THREE.Group | null = null;
  private tetherGroup: THREE.Group | null = null;
  private benchDragGroup: THREE.Group | null = null;
  private benchDragSpriteMat: THREE.MeshBasicMaterial | null = null;
  private benchDragRingMat: THREE.MeshBasicMaterial | null = null;
  private benchDragTargetRing: THREE.Mesh | null = null;
  private benchDragVisualKind: VisualKind | null = null;
  private celebrate = false;
  private elapsed = 0;

  constructor(private readonly scene: THREE.Scene) {}

  public setCelebrate(active: boolean): void {
    this.celebrate = active;
  }

  public syncUnits(engine: CombatEngine, dt: number): void {
    this.elapsed += dt;
    const isStaging = engine.phase === 'staging';

    for (const u of engine.units) {
      let view = this.unitViews.get(u.id);
      if (!view) {
        view = new UnitView(this.scene, u);
        this.unitViews.set(u.id, view);
        this.unitGroups.set(u.id, view.group);
      }
      view.sync(u, dt, isStaging, this.celebrate);
    }

    // Web zones
    const zoneIds = new Set(engine.zones.map((z) => z.id));
    for (const [id, mesh] of this.webMeshes) {
      if (!zoneIds.has(id)) {
        this.disposeObject(mesh);
        this.scene.remove(mesh);
        this.webMeshes.delete(id);
      }
    }
    for (const z of engine.zones) {
      if (!this.webMeshes.has(z.id)) {
        const g = new THREE.Group();
        const disc = new THREE.Mesh(
          new THREE.CircleGeometry(z.radius, 24),
          new THREE.MeshBasicMaterial({
            color: 0xe2e8f0,
            transparent: true,
            opacity: 0.28,
            side: THREE.DoubleSide,
          }),
        );
        disc.rotation.x = -Math.PI / 2;
        g.add(disc);
        for (let k = 0; k < 6; k++) {
          const line = new THREE.Mesh(
            new THREE.PlaneGeometry(z.radius * 2, 0.22),
            new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, side: THREE.DoubleSide }),
          );
          line.rotation.x = -Math.PI / 2;
          line.rotation.z = (k * Math.PI) / 3;
          line.position.y = 0.02;
          g.add(line);
        }
        g.position.set(z.pos.x, 0.09, z.pos.y);
        this.scene.add(g);
        this.webMeshes.set(z.id, g);
      }
    }

    // Spiritual Weapon 16x16 sprite plane
    const summonIds = new Set(engine.summons.map((s) => s.id));
    for (const [id, mesh] of this.summonMeshes) {
      if (!summonIds.has(id)) {
        this.disposeObject(mesh);
        this.scene.remove(mesh);
        this.summonMeshes.delete(id);
      }
    }
    for (const s of engine.summons) {
      let mesh = this.summonMeshes.get(s.id);
      if (!mesh) {
        const set = getSpriteSet('spiritual_weapon');
        const geo = new THREE.PlaneGeometry(set.w * 0.32, set.h * 0.32);
        const mat = new THREE.MeshBasicMaterial({
          map: set.frames.left.idle0,
          transparent: true,
          alphaTest: 0.4,
          side: THREE.DoubleSide,
        });
        mesh = new THREE.Mesh(geo, mat);
        this.scene.add(mesh);
        this.summonMeshes.set(s.id, mesh);
      }
      mesh.position.x = THREE.MathUtils.lerp(mesh.position.x, s.pos.x, Math.min(1, dt * 10));
      mesh.position.z = THREE.MathUtils.lerp(mesh.position.z, s.pos.y, Math.min(1, dt * 10));
      mesh.position.y = 3.2 + Math.sin(this.elapsed * 5.5) * 0.55;
    }

    // Telegraphs
    const tgIds = new Set(engine.telegraphs.map((t) => t.id));
    for (const [id, tg] of this.telegraphs) {
      if (!tgIds.has(id)) {
        this.disposeObject(tg.group);
        this.scene.remove(tg.group);
        this.telegraphs.delete(id);
      }
    }
    for (const tg of this.telegraphs.values()) {
      const progress = THREE.MathUtils.clamp(
        (engine.time - tg.startAt) / Math.max(0.1, tg.resolveAt - tg.startAt),
        0.02,
        1,
      );
      tg.fillMesh.scale.set(progress, progress, 1);
    }

    // Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.age += dt;
      const frac = Math.min(1, p.age / p.duration);
      p.mesh.position.lerpVectors(p.from, p.to, frac);
      p.mesh.position.y += Math.sin(frac * Math.PI) * (p.kind === 'fireball' ? 4.5 : 1.5);
      if (frac >= 1) {
        if (p.kind === 'fireball') {
          this.spawnFireballExplosion(p.to, p.aoeRadius ?? 15);
        }
        this.disposeObject(p.mesh);
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    // Bursts
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.age += dt;
      const frac = Math.min(1, b.age / b.duration);
      const scale = THREE.MathUtils.lerp(b.startScale, b.endScale, frac);
      b.mesh.scale.setScalar(scale);
      if (b.rise) {
        b.mesh.position.y += b.rise * dt;
      }
      const m = b.mesh.material as THREE.MeshBasicMaterial;
      m.opacity = (1 - frac) * 0.78;
      if (frac >= 1) {
        this.disposeObject(b.mesh);
        this.scene.remove(b.mesh);
        this.bursts.splice(i, 1);
      }
    }
  }

  public onConcentrationBroken(unitId: string): void {
    this.unitViews.get(unitId)?.shatterConcentration();
  }

  public handleEvent(ev: SimEvent): void {
    switch (ev.type) {
      case 'ATTACK_ROLLED': {
        this.unitViews.get(ev.attackerId)?.triggerAttack();
        break;
      }
      case 'DAMAGE_DEALT': {
        this.unitViews.get(ev.targetId)?.triggerHit();
        break;
      }
      case 'CONCENTRATION_BROKEN': {
        this.onConcentrationBroken(ev.unitId);
        break;
      }
      case 'HEALED': {
        const view = this.unitViews.get(ev.targetId);
        if (view) {
          for (let i = 0; i < 4; i++) {
            const sparkle = new THREE.Mesh(
              new THREE.PlaneGeometry(0.6, 0.6),
              new THREE.MeshBasicMaterial({ color: 0x4cd97b, transparent: true, opacity: 0.9, side: THREE.DoubleSide }),
            );
            sparkle.position.set(
              view.group.position.x + (Math.random() - 0.5) * 2.5,
              1.0 + i * 0.4,
              view.group.position.z + (Math.random() - 0.5) * 2.5,
            );
            this.scene.add(sparkle);
            this.bursts.push({
              mesh: sparkle,
              age: 0,
              duration: 0.75,
              startScale: 1,
              endScale: 0.25,
              rise: 3.5,
            });
          }
        }
        break;
      }
      case 'PROJECTILE': {
        const from = new THREE.Vector3(ev.from.x, 2.5, ev.from.y);
        const to = new THREE.Vector3(ev.to.x, ev.kind === 'fireball' ? 0.5 : 2.2, ev.to.y);

        if (ev.kind === 'sacred_flame') {
          const pillar = new THREE.Mesh(
            new THREE.CylinderGeometry(1.4, 1.4, 16, 10),
            new THREE.MeshBasicMaterial({ color: 0xffe47a, transparent: true, opacity: 0.8 }),
          );
          pillar.position.set(ev.to.x, 8, ev.to.y);
          this.scene.add(pillar);
          this.bursts.push({ mesh: pillar, age: 0, duration: 0.5, startScale: 1, endScale: 0.3 });
          break;
        }

        let mesh: THREE.Mesh;
        if (ev.kind === 'fireball') {
          mesh = new THREE.Mesh(
            new THREE.SphereGeometry(0.95, 8, 6),
            new THREE.MeshBasicMaterial({ color: 0xff7b29 }),
          );
        } else if (ev.kind === 'firebolt') {
          mesh = new THREE.Mesh(
            new THREE.SphereGeometry(0.55, 6, 5),
            new THREE.MeshBasicMaterial({ color: 0xffa94d }),
          );
        } else {
          mesh = new THREE.Mesh(
            new THREE.ConeGeometry(0.22, 1.4, 4),
            new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }),
          );
          mesh.rotation.z = -Math.PI / 2;
        }
        mesh.position.copy(from);
        this.scene.add(mesh);
        this.projectiles.push({
          mesh,
          from,
          to,
          age: 0,
          duration: ev.kind === 'fireball' ? 0.35 : 0.24,
          kind: ev.kind,
          aoeRadius: ev.aoeRadius,
        });
        break;
      }
      case 'TELEGRAPH_START': {
        const tg = ev.telegraph;
        const group = new THREE.Group();
        const angleRad = (tg.angleDeg * Math.PI) / 180;
        const half = angleRad / 2;

        const outlineMesh = new THREE.Mesh(
          new THREE.CircleGeometry(tg.radius, 24, -half, angleRad),
          new THREE.MeshBasicMaterial({
            color: 0xff3b3b,
            transparent: true,
            opacity: 0.26,
            side: THREE.DoubleSide,
          }),
        );
        outlineMesh.rotation.x = -Math.PI / 2;

        const fillMesh = new THREE.Mesh(
          new THREE.CircleGeometry(tg.radius, 24, -half, angleRad),
          new THREE.MeshBasicMaterial({
            color: 0xff1e1e,
            transparent: true,
            opacity: 0.52,
            side: THREE.DoubleSide,
          }),
        );
        fillMesh.rotation.x = -Math.PI / 2;
        fillMesh.position.y = 0.02;
        fillMesh.scale.set(0.05, 0.05, 1);

        group.add(outlineMesh, fillMesh);
        group.position.set(tg.origin.x, 0.1, tg.origin.y);
        group.rotation.y = -Math.atan2(tg.dir.y, tg.dir.x);
        this.scene.add(group);

        this.telegraphs.set(tg.id, {
          id: tg.id,
          group,
          fillMesh,
          startAt: tg.startAt,
          resolveAt: tg.resolveAt,
          radius: tg.radius,
          angleRad,
        });
        break;
      }
      case 'TELEGRAPH_RESOLVE': {
        const tg = this.telegraphs.get(ev.telegraphId);
        if (tg) {
          const flash = new THREE.Mesh(
            new THREE.CircleGeometry(tg.radius, 20, -tg.angleRad / 2, tg.angleRad),
            new THREE.MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
          );
          flash.rotation.x = -Math.PI / 2;
          flash.position.copy(tg.group.position);
          flash.rotation.y = tg.group.rotation.y;
          this.scene.add(flash);
          this.bursts.push({ mesh: flash, age: 0, duration: 0.3, startScale: 1, endScale: 1.08 });

          this.disposeObject(tg.group);
          this.scene.remove(tg.group);
          this.telegraphs.delete(ev.telegraphId);
        }
        break;
      }
    }
  }

  private spawnFireballExplosion(at: THREE.Vector3, radius: number): void {
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(1, 12, 8),
      new THREE.MeshBasicMaterial({ color: 0xff6b21, transparent: true, opacity: 0.82 }),
    );
    sphere.position.set(at.x, 1.0, at.z);
    this.scene.add(sphere);
    this.bursts.push({
      mesh: sphere,
      age: 0,
      duration: 0.45,
      startScale: 1,
      endScale: radius * 0.75,
    });

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.88, radius, 28),
      new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.88, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(at.x, 0.14, at.z);
    this.scene.add(ring);
    this.bursts.push({
      mesh: ring,
      age: 0,
      duration: 0.55,
      startScale: 0.4,
      endScale: 1.05,
    });
  }

  public showStagingRings(unit: Unit | null): void {
    if (this.stagingGroup) {
      this.disposeObject(this.stagingGroup);
      this.scene.remove(this.stagingGroup);
      this.stagingGroup = null;
    }
    if (!unit) return;

    const g = new THREE.Group();
    g.position.set(unit.pos.x, 0.08, unit.pos.y);

    const maxReach = Math.max(5, ...unit.abilities.map((a) => a.reachFt));
    const maxRange = Math.max(maxReach, ...unit.abilities.map((a) => a.rangeFt));
    const hasTouchHeal = unit.abilities.some((a) => a.targeting === 'ally' && a.rangeFt <= 5);

    const addBand = (r: number, color: number, fillOpacity = 0) => {
      const band = new THREE.Mesh(
        new THREE.RingGeometry(Math.max(0.5, r - 0.6), r, 48),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
        }),
      );
      band.rotation.x = -Math.PI / 2;
      g.add(band);

      if (fillOpacity > 0) {
        const fill = new THREE.Mesh(
          new THREE.CircleGeometry(r, 48),
          new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: fillOpacity,
            side: THREE.DoubleSide,
          }),
        );
        fill.rotation.x = -Math.PI / 2;
        fill.position.y = -0.01;
        g.add(fill);
      }
    };

    // Melee amber ring
    addBand(unit.radius + maxReach, 0xf59e0b, 0.06);

    // Touch green ring (slightly inside amber if unit has <= 5ft ally spell)
    if (hasTouchHeal) {
      addBand(unit.radius + 4.7, 0x22c55e, 0);
    }

    // Ranged/Spell cyan ring
    if (maxRange > maxReach) {
      addBand(unit.radius + maxRange, 0x22d3ee, 0.03);
    }

    this.scene.add(g);
    this.stagingGroup = g;
  }

  public showIntentTether(enemy: Unit | null, targetHero: Unit | null): void {
    if (this.tetherGroup) {
      this.disposeObject(this.tetherGroup);
      this.scene.remove(this.tetherGroup);
      this.tetherGroup = null;
    }
    if (!enemy || !targetHero) return;

    const g = new THREE.Group();
    const pts = [
      new THREE.Vector3(enemy.pos.x, 0.35, enemy.pos.y),
      new THREE.Vector3(targetHero.pos.x, 0.35, targetHero.pos.y),
    ];
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const line = new THREE.Line(
      geo,
      new THREE.LineDashedMaterial({
        color: 0xff4747,
        dashSize: 2.0,
        gapSize: 1.2,
        transparent: true,
        opacity: 0.9,
      }),
    );
    line.computeLineDistances();
    g.add(line);

    const marker = new THREE.Mesh(
      new THREE.RingGeometry(targetHero.radius * 1.15, targetHero.radius * 1.45, 24),
      new THREE.MeshBasicMaterial({
        color: 0xff4747,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
      }),
    );
    marker.rotation.x = -Math.PI / 2;
    marker.position.set(targetHero.pos.x, 0.12, targetHero.pos.y);
    g.add(marker);

    this.scene.add(g);
    this.tetherGroup = g;
  }

  public getUnitScreenAnchor(unitId: string): THREE.Vector3 | null {
    const view = this.unitViews.get(unitId);
    if (!view) return null;
    return new THREE.Vector3(
      view.group.position.x,
      view.height + 0.6,
      view.group.position.z,
    );
  }

  public showBenchDragPreview(
    visualKind: VisualKind | null,
    pos: { x: number; y: number } | null,
    valid: boolean,
    swapTarget: Unit | null = null,
  ): void {
    if (!visualKind || !pos) {
      this.clearBenchDragPreview();
      return;
    }

    if (!this.benchDragGroup || this.benchDragVisualKind !== visualKind) {
      this.clearBenchDragPreview();
      const set = getSpriteSet(visualKind);
      const worldW = set.w * 0.32;
      const worldH = set.h * 0.32;

      const g = new THREE.Group();
      const geo = new THREE.PlaneGeometry(worldW, worldH);
      geo.translate(0, worldH * 0.5, 0);

      const spriteMat = new THREE.MeshBasicMaterial({
        map: set.frames.left.idle0,
        color: valid ? 0x4ade80 : 0xff4d4d,
        transparent: true,
        opacity: 0.9,
        alphaTest: 0.4,
        side: THREE.DoubleSide,
      });
      const spriteMesh = new THREE.Mesh(geo, spriteMat);
      spriteMesh.position.y = 0.25;
      g.add(spriteMesh);

      const ringMat = new THREE.MeshBasicMaterial({
        color: valid ? 0x22c55e : 0xef4444,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(2.3, 3.05, 28), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.14;
      g.add(ring);

      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(2.3, 28),
        new THREE.MeshBasicMaterial({
          color: valid ? 0x22c55e : 0xef4444,
          transparent: true,
          opacity: 0.24,
          side: THREE.DoubleSide,
        }),
      );
      disc.name = 'drag-disc';
      disc.rotation.x = -Math.PI / 2;
      disc.position.y = 0.12;
      g.add(disc);

      this.scene.add(g);
      this.benchDragGroup = g;
      this.benchDragSpriteMat = spriteMat;
      this.benchDragRingMat = ringMat;
      this.benchDragVisualKind = visualKind;
    }

    const colorHex = valid ? 0x4ade80 : 0xff4d4d;
    const ringHex = valid ? 0x22c55e : 0xef4444;
    if (this.benchDragSpriteMat) this.benchDragSpriteMat.color.setHex(colorHex);
    if (this.benchDragRingMat) this.benchDragRingMat.color.setHex(ringHex);
    const discMesh = this.benchDragGroup.getObjectByName('drag-disc') as THREE.Mesh | undefined;
    if (discMesh) {
      (discMesh.material as THREE.MeshBasicMaterial).color.setHex(ringHex);
    }

    // If hovering a swap target, offset slightly above/in front so both heroes are clearly legible
    const drawX = swapTarget ? swapTarget.pos.x + 1.8 : pos.x;
    const drawZ = swapTarget ? swapTarget.pos.y + 0.8 : pos.y;
    this.benchDragGroup.position.set(drawX, 0, drawZ);

    // Highlight the battlefield hero being swapped with a glowing emerald target ring
    if (swapTarget) {
      if (!this.benchDragTargetRing) {
        this.benchDragTargetRing = new THREE.Mesh(
          new THREE.RingGeometry(2.6, 3.55, 28),
          new THREE.MeshBasicMaterial({
            color: 0x22c55e,
            transparent: true,
            opacity: 0.92,
            side: THREE.DoubleSide,
          }),
        );
        this.benchDragTargetRing.rotation.x = -Math.PI / 2;
        this.scene.add(this.benchDragTargetRing);
      }
      this.benchDragTargetRing.position.set(swapTarget.pos.x, 0.16, swapTarget.pos.y);
      this.benchDragTargetRing.visible = true;
    } else if (this.benchDragTargetRing) {
      this.benchDragTargetRing.visible = false;
    }
  }

  public clearBenchDragPreview(): void {
    if (this.benchDragGroup) {
      this.disposeObject(this.benchDragGroup);
      this.scene.remove(this.benchDragGroup);
      this.benchDragGroup = null;
      this.benchDragSpriteMat = null;
      this.benchDragRingMat = null;
      this.benchDragVisualKind = null;
    }
    if (this.benchDragTargetRing) {
      this.disposeObject(this.benchDragTargetRing);
      this.scene.remove(this.benchDragTargetRing);
      this.benchDragTargetRing = null;
    }
  }

  public clearAll(): void {
    this.celebrate = false;
    this.showStagingRings(null);
    this.showIntentTether(null, null);
    this.clearBenchDragPreview();

    for (const v of this.unitViews.values()) {
      v.dispose();
    }
    this.unitViews.clear();
    this.unitGroups.clear();

    for (const w of this.webMeshes.values()) {
      this.disposeObject(w);
      this.scene.remove(w);
    }
    this.webMeshes.clear();

    for (const s of this.summonMeshes.values()) {
      this.disposeObject(s);
      this.scene.remove(s);
    }
    this.summonMeshes.clear();

    for (const tg of this.telegraphs.values()) {
      this.disposeObject(tg.group);
      this.scene.remove(tg.group);
    }
    this.telegraphs.clear();

    for (const p of this.projectiles) {
      this.disposeObject(p.mesh);
      this.scene.remove(p.mesh);
    }
    this.projectiles.length = 0;

    for (const b of this.bursts) {
      this.disposeObject(b.mesh);
      this.scene.remove(b.mesh);
    }
    this.bursts.length = 0;
  }

  private disposeObject(obj: THREE.Object3D): void {
    obj.traverse((child) => {
      const m = child as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      if (Array.isArray(m.material)) {
        m.material.forEach((mat) => mat.dispose());
      } else if (m.material) {
        m.material.dispose();
      }
    });
  }
}
