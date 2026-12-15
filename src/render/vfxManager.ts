import * as THREE from 'three';
import type { CombatEngine } from '../sim/combatEngine.ts';
import type { SimEvent, Unit, VisualKind } from '../sim/types.ts';
import {
  BASE_HERO_WORLD_H,
  HERO_SHEET_ANCHOR_Y,
  HERO_SHEET_CELL_H,
  HERO_SHEET_CELL_W,
} from './heroSpriteRig.ts';
import { getSpriteSet } from './spriteFactory.ts';
import {
  getLoadedHeroManifest,
  getLoadedSheetImage,
  getSheetDefById,
  hasHeroSpriteSheet,
  renderSpriteCellToCanvas,
  resolveHeroSheetId,
} from './spriteSheetLoader.ts';
import {
  ensureSpellVfxLoaded,
  getLoadedSpellVfxImage,
  getSpellVfxDef,
  type SpellVfxPhase,
} from './spellVfxLoader.ts';
import { UnitView } from './unitView.ts';

interface ProjectileVfx {
  mesh: THREE.Object3D;
  from: THREE.Vector3;
  to: THREE.Vector3;
  age: number;
  duration: number;
  kind: string;
  aoeRadius?: number;
  arcHeight?: number;
  lateralArc?: number;
  delay?: number;
  onImpact?: () => void;
}

interface BurstVfx {
  mesh: THREE.Mesh;
  age: number;
  duration: number;
  startScale: number;
  endScale: number;
  rise?: number;
}

interface SpriteVfxInstance {
  root: THREE.Object3D;
  tex: THREE.Texture;
  frameCount: number;
  fps: number;
  age: number;
  duration: number;
  baseOpacity: number;
}

interface PhasedSpriteVfxInstance {
  root: THREE.Group;
  billboardMesh: THREE.Mesh;
  beamGroup: THREE.Group | null;
  tex: THREE.Texture;
  frameCount: number;
  defaultFps: number;
  worldScale: number;
  tintHex: number;
  aoeRadius: number;
  handPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  dx: number;
  dz: number;
  phases: SpellVfxPhase[];
  phaseDurations: number[];
  totalDuration: number;
  age: number;
  lastPhaseIdx: number;
  baseOpacity: number;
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
  private readonly zoneTextures = new Map<string, THREE.Texture>();
  private readonly summonMeshes = new Map<string, THREE.Mesh>();
  private readonly telegraphs = new Map<string, TelegraphVfx>();
  private readonly projectiles: ProjectileVfx[] = [];
  private readonly bursts: BurstVfx[] = [];
  private readonly spriteVfx: SpriteVfxInstance[] = [];
  private readonly phasedSpriteVfx: PhasedSpriteVfxInstance[] = [];

  private stagingGroup: THREE.Group | null = null;
  private tetherGroup: THREE.Group | null = null;
  private benchDragGroup: THREE.Group | null = null;
  private benchDragSpriteMat: THREE.MeshBasicMaterial | null = null;
  private benchDragRingMat: THREE.MeshBasicMaterial | null = null;
  private benchDragTargetRing: THREE.Mesh | null = null;
  private benchDragTexture: THREE.CanvasTexture | null = null;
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

    // Persistent zones (Web, Grease, Fog Cloud)
    const zoneIds = new Set(engine.zones.map((z) => z.id));
    for (const [id, mesh] of this.webMeshes) {
      if (!zoneIds.has(id)) {
        this.disposeObject(mesh);
        this.scene.remove(mesh);
        this.webMeshes.delete(id);
        const zTex = this.zoneTextures.get(id);
        if (zTex) {
          zTex.dispose();
          this.zoneTextures.delete(id);
        }
      }
    }
    for (const z of engine.zones) {
      if (!this.webMeshes.has(z.id)) {
        const g = new THREE.Group();
        if (z.kind === 'grease') {
          const puddle = new THREE.Mesh(
            new THREE.CircleGeometry(z.radius, 24),
            new THREE.MeshBasicMaterial({
              color: 0x92400e,
              transparent: true,
              opacity: 0.36,
              side: THREE.DoubleSide,
            }),
          );
          puddle.rotation.x = -Math.PI / 2;
          g.add(puddle);
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(z.radius * 0.88, z.radius, 24),
            new THREE.MeshBasicMaterial({
              color: 0xf59e0b,
              transparent: true,
              opacity: 0.55,
              side: THREE.DoubleSide,
            }),
          );
          ring.rotation.x = -Math.PI / 2;
          ring.position.y = 0.02;
          g.add(ring);
          const gImg = getLoadedSpellVfxImage('grease');
          if (gImg) {
            const def = getSpellVfxDef('grease');
            const count = def?.frameCount ?? 8;
            const tex = this.createSpriteStripTexture(gImg, count);
            tex.offset.set(Math.min(count - 1, 4) / count, 0);
            this.zoneTextures.set(z.id, tex);
            const decal = new THREE.Mesh(
              new THREE.PlaneGeometry(z.radius * 1.9, z.radius * 1.9),
              new THREE.MeshBasicMaterial({
                map: tex,
                transparent: true,
                opacity: 0.86,
                alphaTest: 0.06,
                depthWrite: false,
                side: THREE.DoubleSide,
              }),
            );
            decal.rotation.x = -Math.PI / 2;
            decal.position.y = 0.03;
            g.add(decal);
          }
        } else if (z.kind === 'fog') {
          const disc = new THREE.Mesh(
            new THREE.CircleGeometry(z.radius, 24),
            new THREE.MeshBasicMaterial({
              color: 0xcbd5e1,
              transparent: true,
              opacity: 0.24,
              side: THREE.DoubleSide,
            }),
          );
          disc.rotation.x = -Math.PI / 2;
          g.add(disc);
          const fImg = getLoadedSpellVfxImage('fog_cloud');
          if (fImg) {
            const def = getSpellVfxDef('fog_cloud');
            const count = def?.frameCount ?? 9;
            const tex = this.createSpriteStripTexture(fImg, count);
            tex.offset.set(Math.min(count - 1, 4) / count, 0);
            this.zoneTextures.set(z.id, tex);
            const mist = new THREE.Mesh(
              new THREE.PlaneGeometry(z.radius * 1.35, z.radius * 1.05),
              new THREE.MeshBasicMaterial({
                map: tex,
                transparent: true,
                opacity: 0.68,
                alphaTest: 0.06,
                depthWrite: false,
                side: THREE.DoubleSide,
              }),
            );
            mist.position.set(0, z.radius * 0.42, 0.2);
            g.add(mist);
          }
        } else {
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

    this.stepVisualEffects(dt);
  }

  public stepVisualEffects(dt: number): void {
    // Projectiles (physical arrows/bolts/daggers + spell projectiles & sky-drops)
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.age += dt;
      if (p.delay && p.age < p.delay) {
        p.mesh.visible = false;
        continue;
      }
      p.mesh.visible = true;
      const activeAge = p.age - (p.delay ?? 0);
      const frac = Math.min(1, activeAge / p.duration);
      const evalPos = (t: number): THREE.Vector3 => {
        const clamped = Math.min(1, t);
        const pt = new THREE.Vector3().lerpVectors(p.from, p.to, clamped);
        const arc = p.arcHeight ?? 1.4;
        if (arc !== 0) {
          pt.y += Math.sin(clamped * Math.PI) * arc;
        }
        if (p.lateralArc) {
          const dx = p.to.x - p.from.x;
          const dz = p.to.z - p.from.z;
          const len = Math.hypot(dx, dz) || 1;
          const px = -dz / len;
          const pz = dx / len;
          const side = Math.sin(clamped * Math.PI) * p.lateralArc;
          pt.x += px * side;
          pt.z += pz * side;
        }
        return pt;
      };
      const curPos = evalPos(frac);
      p.mesh.position.copy(curPos);
      if (p.kind === 'arrow' || p.kind === 'bolt' || p.kind === 'dagger') {
        const aheadPos = evalPos(Math.min(1, frac + 0.06));
        if (aheadPos.distanceToSquared(curPos) > 0.0001) {
          p.mesh.lookAt(aheadPos);
        }
      }
      if (frac >= 1) {
        if (p.onImpact) {
          p.onImpact();
        } else if (p.kind === 'fireball') {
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

    // Animated sprite-strip spell VFX
    for (let i = this.spriteVfx.length - 1; i >= 0; i--) {
      const sv = this.spriteVfx[i];
      sv.age += dt;
      const frame = Math.min(sv.frameCount - 1, Math.floor(sv.age * sv.fps));
      sv.tex.offset.set(frame / Math.max(1, sv.frameCount), 0);
      if (sv.age > sv.duration * 0.78) {
        const fade = THREE.MathUtils.clamp(
          (sv.duration - sv.age) / Math.max(0.05, sv.duration * 0.22),
          0.05,
          1,
        );
        sv.root.traverse((child) => {
          const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
          if (mat && typeof mat.opacity === 'number') {
            mat.opacity = sv.baseOpacity * fade;
          }
        });
      }
      if (sv.age >= sv.duration) {
        this.disposeObject(sv.root);
        sv.tex.dispose();
        this.scene.remove(sv.root);
        this.spriteVfx.splice(i, 1);
      }
    }

    // Phased multi-stage spell strip VFX
    for (let i = this.phasedSpriteVfx.length - 1; i >= 0; i--) {
      const pv = this.phasedSpriteVfx[i];
      pv.age += dt;
      if (this.applyPhasedVisualState(pv)) {
        this.disposeObject(pv.root);
        pv.tex.dispose();
        this.scene.remove(pv.root);
        this.phasedSpriteVfx.splice(i, 1);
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
      case 'SPELL_CAST': {
        this.unitViews.get(ev.unitId)?.triggerCastFollowThrough(0.22);
        this.playSpellAnimation(ev.abilityId, ev.unitId, ev.targetId, ev.point, ev.aoeRadius);
        break;
      }
      case 'REACTION_TRIGGERED': {
        if (ev.reactionName === 'Shield') {
          this.playSpellAnimation('shield', ev.unitId, ev.unitId);
        }
        break;
      }
      case 'PROJECTILE': {
        // Spell projectiles are animated directly via SPELL_CAST for bespoke visuals per spell
        if (ev.kind === 'fireball' || ev.kind === 'firebolt' || ev.kind === 'sacred_flame') {
          break;
        }
        const from = new THREE.Vector3(ev.from.x, 2.6, ev.from.y);
        const tgtView = ev.targetId ? this.unitViews.get(ev.targetId) : undefined;
        const to = tgtView
          ? new THREE.Vector3(
              tgtView.group.position.x,
              Math.max(1.8, tgtView.height * 0.52),
              tgtView.group.position.z,
            )
          : new THREE.Vector3(ev.to.x, 2.2, ev.to.y);
        const dist = from.distanceTo(to);
        const group = new THREE.Group();

        if (ev.kind === 'bolt') {
          const shaftGeo = new THREE.CylinderGeometry(0.075, 0.075, 1.45, 6);
          shaftGeo.rotateX(Math.PI / 2);
          const shaft = new THREE.Mesh(shaftGeo, new THREE.MeshBasicMaterial({ color: 0x94a3b8 }));
          const tipGeo = new THREE.ConeGeometry(0.18, 0.48, 4);
          tipGeo.rotateX(Math.PI / 2);
          const tip = new THREE.Mesh(tipGeo, new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
          tip.position.z = 0.9;
          const fletchMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
          const fletchH = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.34), fletchMat);
          const fletchV = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3, 0.34), fletchMat);
          fletchH.position.z = -0.6;
          fletchV.position.z = -0.6;
          group.add(shaft, tip, fletchH, fletchV);
        } else if (ev.kind === 'dagger') {
          const bladeGeo = new THREE.ConeGeometry(0.15, 1.05, 4);
          bladeGeo.rotateX(Math.PI / 2);
          const blade = new THREE.Mesh(bladeGeo, new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }));
          blade.scale.set(0.45, 1, 1);
          blade.position.z = 0.28;
          const guard = new THREE.Mesh(
            new THREE.BoxGeometry(0.42, 0.08, 0.1),
            new THREE.MeshBasicMaterial({ color: 0xb45309 }),
          );
          guard.position.z = -0.22;
          const hiltGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.38, 6);
          hiltGeo.rotateX(Math.PI / 2);
          const hilt = new THREE.Mesh(hiltGeo, new THREE.MeshBasicMaterial({ color: 0x78350f }));
          hilt.position.z = -0.45;
          group.add(blade, guard, hilt);
        } else {
          // Arrow
          const shaftGeo = new THREE.CylinderGeometry(0.055, 0.055, 2.2, 6);
          shaftGeo.rotateX(Math.PI / 2);
          const shaft = new THREE.Mesh(shaftGeo, new THREE.MeshBasicMaterial({ color: 0xd9a05b }));
          const tipGeo = new THREE.ConeGeometry(0.16, 0.54, 4);
          tipGeo.rotateX(Math.PI / 2);
          const tip = new THREE.Mesh(tipGeo, new THREE.MeshBasicMaterial({ color: 0xf1f5f9 }));
          tip.position.z = 1.3;
          const fletchMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
          const fletchH = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.44), fletchMat);
          const fletchV = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.34, 0.44), fletchMat);
          fletchH.position.z = -0.92;
          fletchV.position.z = -0.92;
          group.add(shaft, tip, fletchH, fletchV);
        }

        group.position.copy(from);
        group.lookAt(to);
        this.scene.add(group);

        const duration =
          ev.kind === 'bolt'
            ? Math.max(0.11, Math.min(0.32, dist / 145))
            : ev.kind === 'dagger'
              ? Math.max(0.13, Math.min(0.36, dist / 110))
              : Math.max(0.14, Math.min(0.42, dist / 120));
        const arcHeight =
          ev.kind === 'bolt'
            ? Math.min(1.1, Math.max(0.25, dist * 0.025))
            : ev.kind === 'dagger'
              ? Math.min(1.5, Math.max(0.4, dist * 0.04))
              : Math.min(3.4, Math.max(0.9, dist * 0.085));

        this.projectiles.push({
          mesh: group,
          from,
          to,
          age: 0,
          duration,
          kind: ev.kind,
          aoeRadius: ev.aoeRadius,
          arcHeight,
          onImpact: () => {
            const impactColor =
              ev.kind === 'bolt' ? 0xfbbf24 : ev.kind === 'dagger' ? 0xe2e8f0 : 0x86efac;
            const impactRadius = ev.kind === 'bolt' ? 2.1 : 1.7;
            this.spawnRingBurst(
              new THREE.Vector3(to.x, Math.max(0.6, to.y * 0.65), to.z),
              impactRadius,
              impactColor,
              0.24,
              0.8,
              0.28,
              1.15,
            );
          },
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
      case 'DIVINE_INTERVENTION': {
        const center = new THREE.Vector3(0, 0.25, 0);
        this.spawnSkyPillar(center, 0xfde047, 3.6, 0.85);
        this.spawnRingBurst(center, 34, 0xfbbf24, 0.9, 0, 0.15, 1.3);
        this.spawnSphereBurst(center, 0xfef08a, 1.2, 9.5, 0.7);
        for (const [, view] of this.unitViews) {
          this.spawnRingBurst(
            new THREE.Vector3(view.group.position.x, 0.22, view.group.position.z),
            3.2,
            0xfef08a,
            0.55,
            0.35,
            0.4,
            1.15,
          );
        }
        break;
      }
      case 'ACT_BROKEN': {
        const view = this.unitViews.get(ev.targetId);
        if (view) {
          const p = view.group.position;
          this.spawnRingBurst(new THREE.Vector3(p.x, 0.25, p.z), 4.8, 0xf59e0b, 0.55, 0.2, 0.35, 1.25);
          this.spawnSphereBurst(new THREE.Vector3(p.x, 2.2, p.z), 0xfef08a, 0.5, 2.8, 0.38, 1.5);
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

  private spawnRingBurst(
    at: THREE.Vector3,
    radius: number,
    color: number,
    duration = 0.5,
    rise = 0,
    startScale = 0.35,
    endScale = 1.05,
  ): void {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(Math.max(0.2, radius * 0.72), radius, 24),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(at.x, Math.max(0.16, at.y), at.z);
    this.scene.add(ring);
    this.bursts.push({ mesh: ring, age: 0, duration, startScale, endScale, rise });
  }

  private spawnSphereBurst(
    at: THREE.Vector3,
    color: number,
    startScale: number,
    endScale: number,
    duration = 0.42,
    rise = 0,
  ): void {
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(1, 10, 8),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.76 }),
    );
    sphere.position.set(at.x, Math.max(0.8, at.y), at.z);
    this.scene.add(sphere);
    this.bursts.push({ mesh: sphere, age: 0, duration, startScale, endScale, rise });
  }

  private spawnSkyPillar(at: THREE.Vector3, color: number, radius = 1.6, duration = 0.52): void {
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.85, radius * 1.15, 18, 12),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.78 }),
    );
    pillar.position.set(at.x, 9, at.z);
    this.scene.add(pillar);
    this.bursts.push({ mesh: pillar, age: 0, duration, startScale: 1.05, endScale: 0.25 });
    this.spawnRingBurst(new THREE.Vector3(at.x, 0.16, at.z), radius * 2.2, color, duration);
  }

  private spawnBeam(from: THREE.Vector3, to: THREE.Vector3, color: number, thickness = 0.32, duration = 0.32): void {
    const dir = new THREE.Vector3().subVectors(to, from);
    const len = Math.max(0.5, dir.length());
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(thickness, thickness, len, 8),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.88 }),
    );
    const mid = new THREE.Vector3().addVectors(from, to).multiplyScalar(0.5);
    beam.position.copy(mid);
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    this.scene.add(beam);
    this.bursts.push({ mesh: beam, age: 0, duration, startScale: 1, endScale: 0.2 });
    this.spawnSphereBurst(to, color, 0.4, 1.8, duration);
  }

  private spawnConeWave(from: THREE.Vector3, to: THREE.Vector3, radius: number, color: number, duration = 0.5): void {
    const angle = Math.PI / 2.6;
    const wave = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 20, -angle / 2, angle),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.72, side: THREE.DoubleSide }),
    );
    wave.rotation.x = -Math.PI / 2;
    wave.position.set(from.x, 0.35, from.z);
    wave.rotation.z = -Math.atan2(to.z - from.z, to.x - from.x);
    this.scene.add(wave);
    this.bursts.push({ mesh: wave, age: 0, duration, startScale: 0.15, endScale: 1.05 });
  }

  private spawnOrbProjectile(
    from: THREE.Vector3,
    to: THREE.Vector3,
    color: number,
    size = 0.52,
    duration = 0.24,
    opts?: { arcHeight?: number; lateralArc?: number; delay?: number; impactRadius?: number },
  ): void {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(size, 8, 6),
      new THREE.MeshBasicMaterial({ color }),
    );
    mesh.position.copy(from);
    this.scene.add(mesh);
    this.projectiles.push({
      mesh,
      from: from.clone(),
      to: to.clone(),
      age: 0,
      duration,
      kind: 'spell_orb',
      arcHeight: opts?.arcHeight ?? 1.2,
      lateralArc: opts?.lateralArc,
      delay: opts?.delay,
      onImpact: () => {
        this.spawnSphereBurst(to, color, size, (opts?.impactRadius ?? 2.2), 0.28);
        this.spawnRingBurst(new THREE.Vector3(to.x, 0.18, to.z), opts?.impactRadius ?? 2.6, color, 0.32);
      },
    });
  }

  private spawnSkyDrop(
    to: THREE.Vector3,
    color: number,
    size: number,
    duration: number,
    onImpact: () => void,
    delay = 0,
    offsetX = 0,
    offsetZ = 0,
  ): void {
    const start = new THREE.Vector3(to.x + offsetX * 0.4, 22, to.z + offsetZ * 0.4);
    const land = new THREE.Vector3(to.x + offsetX, 0.7, to.z + offsetZ);
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(size, 10, 8),
      new THREE.MeshBasicMaterial({ color }),
    );
    mesh.position.copy(start);
    this.scene.add(mesh);
    this.projectiles.push({
      mesh,
      from: start,
      to: land,
      age: 0,
      duration,
      kind: 'sky_drop',
      arcHeight: 0,
      delay,
      onImpact,
    });
  }

  public playSpellVfxPreview(
    abilityId: string,
    from: THREE.Vector3,
    to: THREE.Vector3,
    aoeRadius = 10,
  ): boolean {
    return this.spawnSpellSpriteVfx(abilityId, from, to, aoeRadius);
  }

  private createSpriteStripTexture(img: HTMLImageElement, frameCount: number): THREE.Texture {
    const tex = new THREE.Texture(img);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(1 / Math.max(1, frameCount), 1);
    tex.offset.set(0, 0);
    tex.needsUpdate = true;
    return tex;
  }

  private spawnSpriteStripInstance(
    def: NonNullable<ReturnType<typeof getSpellVfxDef>>,
    img: HTMLImageElement,
    placementOverride: string | null,
    from: THREE.Vector3,
    to: THREE.Vector3,
    aoeRadius: number,
  ): void {
    const placement = placementOverride ?? def.placement;
    const tex = this.createSpriteStripTexture(img, def.frameCount);
    const tintHex = Number.parseInt(def.tintColor.replace('#', ''), 16) || 0x38bdf8;
    const baseOpacity = 0.96;

    const makeMat = () =>
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: baseOpacity,
        alphaTest: 0.06,
        depthWrite: false,
        side: THREE.DoubleSide,
      });

    const groundTo = new THREE.Vector3(to.x, 0.16, to.z);
    let root: THREE.Object3D;

    if (placement === 'beam_span') {
      const dx = to.x - from.x;
      const dz = to.z - from.z;
      const dist2D = Math.hypot(dx, dz);
      const isBurstCone = def.id === 'burning_hands' || def.id === 'thunderwave';
      const spanW = isBurstCone
        ? Math.max(def.worldScale * 1.15, Math.min(15.5, Math.max(8.5, dist2D * 0.9)))
        : THREE.MathUtils.clamp(dist2D, 7.5, 24);
      const spanH = def.worldScale;
      const g = new THREE.Group();
      const yaw = dist2D > 0.05 ? -Math.atan2(dz, dx) : 0;

      const planeV = new THREE.Mesh(new THREE.PlaneGeometry(spanW, spanH), makeMat());
      const planeT = new THREE.Mesh(new THREE.PlaneGeometry(spanW, spanH), makeMat());
      planeT.rotation.x = -Math.PI * 0.34;
      g.add(planeV, planeT);

      const tAlong = isBurstCone ? 0.48 : 0.5;
      const cx = THREE.MathUtils.lerp(from.x, to.x, tAlong);
      const cz = THREE.MathUtils.lerp(from.z, to.z, tAlong);
      const cy = def.groundAnchor ? Math.max(0.2, spanH * 0.42) : 2.7;
      g.position.set(cx, cy, cz);
      g.rotation.y = yaw;
      root = g;

      this.spawnRingBurst(groundTo, isBurstCone ? Math.min(10, aoeRadius) : 2.8, tintHex, 0.38);
    } else if (placement === 'aoe_ground_flat') {
      const size = Math.max(def.worldScale, aoeRadius * 1.75);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), makeMat());
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(to.x, 0.18, to.z);
      root = mesh;
      this.spawnRingBurst(groundTo, Math.max(4, aoeRadius * 0.92), tintHex, 0.48);
    } else if (placement === 'aoe_grounded' || placement === 'aoe_center') {
      const size = Math.max(def.worldScale, aoeRadius * (placement === 'aoe_grounded' ? 1.15 : 1.05));
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), makeMat());
      const yPos = placement === 'aoe_grounded' ? 0.14 + size * 0.48 : 3.6;
      mesh.position.set(to.x, yPos, to.z + 0.45);
      root = mesh;
      this.spawnRingBurst(groundTo, Math.max(4, aoeRadius * 0.9), tintHex, 0.52);
    } else if (placement === 'target_grounded') {
      const size = def.worldScale;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), makeMat());
      mesh.position.set(to.x, 0.12 + size * 0.48, to.z + 0.55);
      root = mesh;
      this.spawnRingBurst(groundTo, 3.1, tintHex, 0.42);
    } else {
      // 'target_center'
      const size = def.worldScale;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), makeMat());
      mesh.position.set(to.x, 3.6, to.z + 0.55);
      root = mesh;
      this.spawnRingBurst(groundTo, 2.8, tintHex, 0.4);
    }

    if (
      def.flipTowardsTarget &&
      to.x < from.x &&
      placement !== 'beam_span' &&
      placement !== 'aoe_ground_flat'
    ) {
      root.scale.x = -1;
    }

    this.scene.add(root);
    const fps = Math.max(1, def.defaultFps);
    const duration = Math.max(0.55, def.frameCount / fps);
    this.spriteVfx.push({
      root,
      tex,
      frameCount: def.frameCount,
      fps,
      age: 0,
      duration,
      baseOpacity,
    });
  }

  private applyPhasedVisualState(pv: PhasedSpriteVfxInstance): boolean {
    if (pv.age >= pv.totalDuration || pv.phases.length === 0) return true;

    let accum = 0;
    let pi = pv.phases.length - 1;
    let localAge = 0;
    for (let idx = 0; idx < pv.phases.length; idx++) {
      const dur = pv.phaseDurations[idx];
      if (pv.age < accum + dur || idx === pv.phases.length - 1) {
        pi = idx;
        localAge = Math.max(0, pv.age - accum);
        break;
      }
      accum += dur;
    }

    const phase = pv.phases[pi];
    const dur = Math.max(0.01, pv.phaseDurations[pi]);
    const localFrac = THREE.MathUtils.clamp(localAge / dur, 0, 1);

    if (pi !== pv.lastPhaseIdx) {
      pv.lastPhaseIdx = pi;
      if (phase.impactRing) {
        this.spawnRingBurst(
          new THREE.Vector3(pv.targetPos.x, 0.16, pv.targetPos.z),
          Math.max(2.8, Math.min(8.5, pv.aoeRadius * 0.45)),
          pv.tintHex,
          0.38,
        );
      }
    }

    const phaseFrames = phase.frames.length > 0 ? phase.frames : [0];
    const fIdx = Math.min(phaseFrames.length - 1, Math.floor(localFrac * phaseFrames.length));
    const frame = THREE.MathUtils.clamp(phaseFrames[fIdx] ?? 0, 0, pv.frameCount - 1);
    pv.tex.offset.set(frame / Math.max(1, pv.frameCount), 0);

    if (phase.orient === 'beam' && pv.beamGroup) {
      pv.beamGroup.visible = true;
      pv.billboardMesh.visible = false;
    } else {
      if (pv.beamGroup) pv.beamGroup.visible = false;
      pv.billboardMesh.visible = true;

      const t = THREE.MathUtils.lerp(phase.tStart, phase.tEnd, localFrac);
      const basePos = new THREE.Vector3().lerpVectors(pv.handPos, pv.targetPos, t);
      if (phase.arcHeight) {
        basePos.y += Math.sin(localFrac * Math.PI) * phase.arcHeight;
      }
      if (phase.yStartOffset !== undefined || phase.yEndOffset !== undefined) {
        basePos.y += THREE.MathUtils.lerp(
          phase.yStartOffset ?? 0,
          phase.yEndOffset ?? 0,
          localFrac,
        );
      }
      if (phase.bobAmp) {
        basePos.y += Math.sin(localAge * 26) * phase.bobAmp;
      }

      const sBase = THREE.MathUtils.lerp(phase.scaleStart ?? 1, phase.scaleEnd ?? 1, localFrac);
      const pulse = phase.pulseAmp ? 1 + Math.sin(localAge * 34) * phase.pulseAmp : 1;
      const sx = pv.worldScale * sBase * pulse;
      const sy = pv.worldScale * sBase * pulse;

      if (phase.groundAnchor) {
        basePos.y = 0.12 + sy * 0.48;
      }
      pv.billboardMesh.position.copy(basePos);

      const orient = phase.orient ?? 'none';
      if (orient === 'flip_x') {
        pv.billboardMesh.scale.set(pv.dx < 0 ? -sx : sx, sy, 1);
        pv.billboardMesh.rotation.set(0, 0, 0);
      } else if (orient === 'aim') {
        const screenDy = pv.targetPos.y - pv.handPos.y - pv.dz * 0.52;
        const rawRotZ =
          pv.dx < 0
            ? Math.atan2(-screenDy, Math.max(0.5, -pv.dx))
            : Math.atan2(screenDy, Math.max(0.5, pv.dx));
        const rotZ = THREE.MathUtils.clamp(rawRotZ, -0.85, 0.85);
        pv.billboardMesh.scale.set(pv.dx < 0 ? -sx : sx, sy, 1);
        pv.billboardMesh.rotation.set(0, 0, rotZ);
      } else {
        pv.billboardMesh.scale.set(sx, sy, 1);
        pv.billboardMesh.rotation.set(0, 0, 0);
      }
    }

    let opacity = pv.baseOpacity;
    if (phase.fadeOut && localFrac > 0.35) {
      opacity *= THREE.MathUtils.clamp((1 - localFrac) / 0.65, 0.08, 1);
    }
    pv.root.traverse((child) => {
      const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
      if (mat && typeof mat.opacity === 'number') {
        mat.opacity = opacity;
      }
    });

    return false;
  }

  private spawnPhasedSpriteStrip(
    def: NonNullable<ReturnType<typeof getSpellVfxDef>>,
    img: HTMLImageElement,
    from: THREE.Vector3,
    to: THREE.Vector3,
    aoeRadius: number,
  ): void {
    const phases = def.phases ?? [];
    if (phases.length === 0) return;

    const tex = this.createSpriteStripTexture(img, def.frameCount);
    const tintHex = Number.parseInt(def.tintColor.replace('#', ''), 16) || 0x38bdf8;
    const baseOpacity = 0.96;

    const makeMat = () =>
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: baseOpacity,
        alphaTest: 0.06,
        depthWrite: false,
        side: THREE.DoubleSide,
      });

    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const dist2D = Math.hypot(dx, dz);
    const dirX = dist2D > 0.01 ? dx / dist2D : 1;
    const dirZ = dist2D > 0.01 ? dz / dist2D : 0;
    const handOffset = dist2D > 0.5 ? Math.min(1.9, dist2D * 0.3) : 0;
    const handPos = new THREE.Vector3(
      from.x + dirX * handOffset,
      from.y + 0.7,
      from.z + dirZ * handOffset + 0.35,
    );
    const targetPos = new THREE.Vector3(to.x, Math.max(2.6, to.y + 0.8), to.z + 0.55);

    const pathDist = handPos.distanceTo(targetPos);
    const phaseDurations = phases.map((p) => {
      if (p.speed) {
        return THREE.MathUtils.clamp(
          pathDist / Math.max(1, p.speed),
          p.minDuration ?? 0.35,
          p.maxDuration ?? 0.75,
        );
      }
      if (p.duration !== undefined) {
        return p.duration;
      }
      const fLen = Math.max(1, p.frames.length);
      return fLen / Math.max(1, p.fps ?? def.defaultFps);
    });
    const totalDuration = phaseDurations.reduce((acc, v) => acc + v, 0);

    const root = new THREE.Group();
    const billboardMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), makeMat());
    root.add(billboardMesh);

    let beamGroup: THREE.Group | null = null;
    if (phases.some((p) => p.orient === 'beam')) {
      beamGroup = new THREE.Group();
      const spanW = THREE.MathUtils.clamp(dist2D, 7.5, 24);
      const spanH = def.worldScale;
      const yaw = dist2D > 0.05 ? -Math.atan2(dz, dx) : 0;
      const planeV = new THREE.Mesh(new THREE.PlaneGeometry(spanW, spanH), makeMat());
      const planeT = new THREE.Mesh(new THREE.PlaneGeometry(spanW, spanH), makeMat());
      planeT.rotation.x = -Math.PI * 0.34;
      beamGroup.add(planeV, planeT);
      beamGroup.position.set(
        THREE.MathUtils.lerp(handPos.x, targetPos.x, 0.5),
        THREE.MathUtils.lerp(handPos.y, targetPos.y, 0.5),
        THREE.MathUtils.lerp(handPos.z, targetPos.z, 0.5),
      );
      beamGroup.rotation.y = yaw;
      beamGroup.visible = false;
      root.add(beamGroup);
    }

    this.scene.add(root);
    const pv: PhasedSpriteVfxInstance = {
      root,
      billboardMesh,
      beamGroup,
      tex,
      frameCount: def.frameCount,
      defaultFps: def.defaultFps,
      worldScale: def.worldScale,
      tintHex,
      aoeRadius,
      handPos,
      targetPos,
      dx,
      dz,
      phases,
      phaseDurations,
      totalDuration,
      age: 0,
      lastPhaseIdx: -1,
      baseOpacity,
    };
    this.applyPhasedVisualState(pv);
    this.phasedSpriteVfx.push(pv);
  }

  private spawnSpellSpriteVfx(
    abilityId: string,
    from: THREE.Vector3,
    to: THREE.Vector3,
    aoeRadius = 10,
  ): boolean {
    const def = getSpellVfxDef(abilityId);
    if (!def) return false;
    const img = getLoadedSpellVfxImage(abilityId);
    if (!img) {
      void ensureSpellVfxLoaded(abilityId);
      return false;
    }

    if (def.placement === 'phased' && def.phases && def.phases.length > 0) {
      this.spawnPhasedSpriteStrip(def, img, from, to, aoeRadius);
      return true;
    }

    if (def.placement === 'projectile_impact') {
      const tintHex = Number.parseInt(def.tintColor.replace('#', ''), 16) || 0xe879f9;
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.56, 8, 6),
        new THREE.MeshBasicMaterial({ color: tintHex }),
      );
      orb.position.copy(from);
      this.scene.add(orb);
      this.projectiles.push({
        mesh: orb,
        from: from.clone(),
        to: to.clone(),
        age: 0,
        duration: 0.2,
        kind: 'spell_orb',
        arcHeight: 1.1,
        onImpact: () => {
          this.spawnSpriteStripInstance(def, img, 'target_center', from, to, aoeRadius);
        },
      });
      return true;
    }

    this.spawnSpriteStripInstance(def, img, null, from, to, aoeRadius);
    return true;
  }

  private playSpellAnimation(
    abilityId: string,
    casterId: string,
    targetId?: string,
    point?: { x: number; y: number },
    aoeRadius?: number,
  ): void {
    const casterView = this.unitViews.get(casterId);
    const targetView = targetId ? this.unitViews.get(targetId) : undefined;
    const from = casterView
      ? new THREE.Vector3(casterView.group.position.x, 2.5, casterView.group.position.z)
      : new THREE.Vector3(0, 2.5, 0);
    const to = point
      ? new THREE.Vector3(point.x, 2.0, point.y)
      : targetView
        ? new THREE.Vector3(targetView.group.position.x, 2.2, targetView.group.position.z)
        : from.clone();
    const groundTo = new THREE.Vector3(to.x, 0.18, to.z);
    const r = aoeRadius ?? 10;

    if (this.spawnSpellSpriteVfx(abilityId, from, to, r)) {
      return;
    }

    switch (abilityId) {
      // === FIRE SPELLS ===
      case 'fire_bolt':
        this.spawnOrbProjectile(from, to, 0xff7b29, 0.55, 0.22, { arcHeight: 0.9, impactRadius: 2.4 });
        break;
      case 'fireball':
        // Giant blazing ball of fire falls from the sky and detonates!
        this.spawnSkyDrop(to, 0xff5a1f, 1.35, 0.34, () => {
          this.spawnFireballExplosion(to, aoeRadius ?? 15);
        });
        break;
      case 'scorching_ray':
        for (let i = 0; i < 3; i++) {
          this.spawnOrbProjectile(from, to, i === 1 ? 0xffaa33 : 0xff5722, 0.42, 0.2, {
            arcHeight: 0.8 + i * 0.35,
            lateralArc: (i - 1) * 1.4,
            delay: i * 0.06,
            impactRadius: 2.0,
          });
        }
        break;
      case 'burning_hands':
        this.spawnConeWave(from, to, aoeRadius ?? 12, 0xfb923c, 0.48);
        break;
      case 'hellish_rebuke':
        this.spawnSkyPillar(to, 0xf97316, 1.4, 0.48);
        break;
      case 'wall_of_fire':
        for (let i = -2; i <= 2; i++) {
          const p = new THREE.Vector3(to.x + i * 2.4, 0.18, to.z + (i % 2) * 0.8);
          this.spawnSkyPillar(p, i % 2 === 0 ? 0xff5722 : 0xff9800, 1.15, 0.85);
        }
        break;

      // === RADIANT & HOLY SPELLS ===
      case 'sacred_flame':
      case 'shaman_sacred_flame':
        this.spawnSkyPillar(to, 0xffe47a, 1.4, 0.48);
        break;
      case 'guiding_bolt':
        this.spawnOrbProjectile(from, to, 0xfff099, 0.65, 0.24, { arcHeight: 0.7, impactRadius: 3.4 });
        break;
      case 'moonbeam':
        this.spawnSkyPillar(to, 0xbbeeff, 2.2, 0.7);
        this.spawnRingBurst(groundTo, r * 0.8, 0x93c5fd, 0.7);
        break;
      case 'spirit_guardians':
        this.spawnRingBurst(new THREE.Vector3(from.x, 1.2, from.z), r * 0.85, 0xfde047, 0.75, 1.2, 0.4, 1.1);
        this.spawnRingBurst(new THREE.Vector3(from.x, 2.2, from.z), r * 0.6, 0xfffbeb, 0.65, 0.8, 0.5, 1.15);
        break;
      case 'spiritual_weapon':
        this.spawnSkyPillar(to, 0xfacc15, 1.1, 0.42);
        break;

      // === ARCANE FORCE, BOLTS & BEAMS ===
      case 'eldritch_blast':
        for (let i = 0; i < 2; i++) {
          this.spawnOrbProjectile(from, to, 0xc026d3, 0.46, 0.2, {
            arcHeight: 0.5,
            lateralArc: i === 0 ? -1.1 : 1.1,
            delay: i * 0.07,
            impactRadius: 2.2,
          });
        }
        break;
      case 'magic_missile':
        for (let i = 0; i < 3; i++) {
          this.spawnOrbProjectile(from, to, 0x67e8f9, 0.34, 0.26, {
            arcHeight: 1.5 + i * 0.3,
            lateralArc: (i - 1) * 2.6,
            delay: i * 0.05,
            impactRadius: 1.6,
          });
        }
        break;
      case 'chromatic_orb':
        this.spawnOrbProjectile(from, to, 0xe879f9, 0.62, 0.25, { arcHeight: 1.3, impactRadius: 3.0 });
        this.spawnRingBurst(groundTo, 3.4, 0x38bdf8, 0.45);
        break;
      case 'disintegrate':
        this.spawnBeam(from, to, 0x22c55e, 0.44, 0.42);
        this.spawnRingBurst(groundTo, 3.8, 0x86efac, 0.48);
        break;
      case 'ray_of_sickness':
        this.spawnBeam(from, to, 0x84cc16, 0.32, 0.34);
        break;

      // === LIGHTNING & THUNDER ===
      case 'witch_bolt':
        this.spawnBeam(from, to, 0x818cf8, 0.36, 0.38);
        break;
      case 'lightning_bolt':
        this.spawnBeam(from, to, 0x38bdf8, 0.46, 0.36);
        this.spawnBeam(from, to, 0xe0f2fe, 0.2, 0.28);
        break;
      case 'chain_lightning':
        this.spawnBeam(from, to, 0x0ea5e9, 0.48, 0.4);
        this.spawnRingBurst(groundTo, Math.min(12, r), 0x7dd3fc, 0.52);
        break;
      case 'shocking_grasp':
        this.spawnBeam(from, to, 0x38bdf8, 0.26, 0.24);
        break;
      case 'thunderwave':
        this.spawnConeWave(from, to, aoeRadius ?? 12, 0x7dd3fc, 0.48);
        this.spawnRingBurst(new THREE.Vector3(from.x, 0.3, from.z), (aoeRadius ?? 12) * 0.7, 0xe0f2fe, 0.42);
        break;
      case 'thunderous_smite':
        this.spawnSkyPillar(to, 0x38bdf8, 1.3, 0.42);
        this.spawnRingBurst(groundTo, 4.5, 0x7dd3fc, 0.45);
        break;
      case 'shatter':
        this.spawnSphereBurst(to, 0xbae6fd, 0.6, (aoeRadius ?? 10) * 0.65, 0.42);
        this.spawnRingBurst(groundTo, aoeRadius ?? 10, 0x38bdf8, 0.5);
        break;
      case 'booming_blade':
        this.spawnRingBurst(new THREE.Vector3(to.x, 1.4, to.z), 3.2, 0x38bdf8, 0.45, 0.6);
        this.spawnSphereBurst(to, 0x7dd3fc, 0.4, 2.2, 0.3);
        break;

      // === COLD & ICE ===
      case 'ray_of_frost':
        this.spawnBeam(from, to, 0x7dd3fc, 0.28, 0.28);
        break;
      case 'cone_of_cold':
        this.spawnConeWave(from, to, aoeRadius ?? 16, 0x67e8f9, 0.56);
        break;
      case 'ice_storm':
        // Hail of jagged ice shards falling from the sky!
        for (let i = 0; i < 5; i++) {
          const ang = (i / 5) * Math.PI * 2;
          const ox = i === 0 ? 0 : Math.cos(ang) * 4.2;
          const oz = i === 0 ? 0 : Math.sin(ang) * 4.2;
          this.spawnSkyDrop(
            to,
            i % 2 === 0 ? 0xbae6fd : 0x38bdf8,
            0.75,
            0.3,
            () => {
              this.spawnRingBurst(
                new THREE.Vector3(to.x + ox, 0.16, to.z + oz),
                i === 0 ? (aoeRadius ?? 14) : 3.2,
                0x7dd3fc,
                0.45,
              );
            },
            i * 0.05,
            ox,
            oz,
          );
        }
        break;

      // === NECROTIC, SHADOW & CURSES ===
      case 'chill_touch':
        this.spawnOrbProjectile(from, to, 0x94a3b8, 0.48, 0.24, { arcHeight: 0.8, impactRadius: 2.4 });
        break;
      case 'inflict_wounds':
        this.spawnSphereBurst(to, 0x9333ea, 0.5, 2.8, 0.42);
        break;
      case 'arms_of_hadar':
        this.spawnRingBurst(groundTo, aoeRadius ?? 12, 0x7e22ce, 0.55);
        this.spawnSphereBurst(to, 0x581c87, 0.6, 3.6, 0.48);
        break;
      case 'toll_the_dead':
        this.spawnRingBurst(new THREE.Vector3(to.x, 2.8, to.z), 3.6, 0x475569, 0.55, -2.0, 1.1, 0.35);
        this.spawnRingBurst(groundTo, 3.8, 0x9333ea, 0.5);
        break;
      case 'blight':
        this.spawnSphereBurst(to, 0x166534, 0.6, 3.6, 0.52, 0.8);
        this.spawnRingBurst(groundTo, 4.2, 0x14532d, 0.55);
        break;
      case 'hex':
        this.spawnRingBurst(new THREE.Vector3(to.x, 2.8, to.z), 2.8, 0xbe123c, 0.55, -1.2);
        break;
      case 'bane':
        this.spawnRingBurst(groundTo, aoeRadius ?? 14, 0xa855f7, 0.55);
        break;
      case 'command':
      case 'hideous_laughter':
      case 'charm_person':
        this.spawnRingBurst(
          new THREE.Vector3(to.x, 2.4, to.z),
          2.8,
          abilityId === 'command' ? 0xef4444 : abilityId === 'hideous_laughter' ? 0xd946ef : 0xf472b6,
          0.52,
        );
        break;
      case 'sleep':
        this.spawnRingBurst(groundTo, aoeRadius ?? 14, 0x8b5cf6, 0.6);
        this.spawnSphereBurst(to, 0xc4b5fd, 0.5, 3.4, 0.5, 1.2);
        break;
      case 'hunters_mark':
        this.spawnRingBurst(new THREE.Vector3(to.x, 3.0, to.z), 2.5, 0x22c55e, 0.5, -1.0);
        break;
      case 'vicious_mockery':
        this.spawnOrbProjectile(from, to, 0xa855f7, 0.4, 0.24, { arcHeight: 1.6, impactRadius: 2.5 });
        break;
      case 'blindness_deafness':
        this.spawnSphereBurst(new THREE.Vector3(to.x, 2.6, to.z), 0x1e1b4b, 1.8, 0.4, 0.5);
        break;

      // === CONTROL, NATURE & ILLUSION ===
      case 'thorn_whip':
        this.spawnBeam(from, to, 0x16a34a, 0.24, 0.26);
        break;
      case 'hail_of_thorns':
        this.spawnRingBurst(groundTo, aoeRadius ?? 10, 0x4ade80, 0.52);
        break;
      case 'entangle':
        this.spawnRingBurst(groundTo, aoeRadius ?? 12, 0x15803d, 0.65);
        this.spawnSphereBurst(to, 0x22c55e, 0.5, 3.5, 0.5, 1.0);
        break;
      case 'web':
        this.spawnRingBurst(groundTo, aoeRadius ?? 12, 0xe2e8f0, 0.6);
        break;
      case 'grease':
        this.spawnRingBurst(groundTo, aoeRadius ?? 10, 0xa16207, 0.55);
        break;
      case 'fog_cloud':
        this.spawnRingBurst(groundTo, aoeRadius ?? 14, 0xcbd5e1, 0.6);
        break;
      case 'faerie_fire':
        this.spawnRingBurst(groundTo, aoeRadius ?? 12, 0xe879f9, 0.65, 1.5);
        this.spawnRingBurst(groundTo, (aoeRadius ?? 12) * 0.7, 0xfde047, 0.55, 2.2);
        break;
      case 'hypnotic_pattern':
        this.spawnRingBurst(new THREE.Vector3(to.x, 1.5, to.z), aoeRadius ?? 12, 0xc084fc, 0.7, 1.2);
        this.spawnRingBurst(new THREE.Vector3(to.x, 2.3, to.z), (aoeRadius ?? 12) * 0.65, 0x38bdf8, 0.65, -0.6);
        break;
      case 'slow':
        this.spawnRingBurst(new THREE.Vector3(to.x, 2.4, to.z), aoeRadius ?? 12, 0xd97706, 0.7, -1.8);
        break;
      case 'hold_person':
      case 'hold_monster':
        this.spawnRingBurst(new THREE.Vector3(to.x, 1.6, to.z), 2.8, abilityId === 'hold_monster' ? 0xa855f7 : 0xf59e0b, 0.6, 0, 1.3, 0.55);
        this.spawnRingBurst(new THREE.Vector3(to.x, 2.6, to.z), 2.4, 0xfef08a, 0.6, 0, 1.2, 0.55);
        break;
      case 'banishment':
        this.spawnSkyPillar(to, 0x7e22ce, 1.8, 0.65);
        break;
      case 'minor_illusion':
      case 'silent_image':
        this.spawnRingBurst(new THREE.Vector3(to.x, 1.2, to.z), 2.6, 0x22d3ee, 0.55, 1.4);
        break;
      case 'counterspell':
        this.spawnSphereBurst(to, 0x6366f1, 2.6, 0.3, 0.42);
        this.spawnRingBurst(new THREE.Vector3(to.x, 2.0, to.z), 3.6, 0x818cf8, 0.42);
        break;

      // === HEALING, BUFFS & UTILITY ===
      case 'healing_word':
      case 'shaman_healing_word':
      case 'cure_wounds':
      case 'goodberry':
      case 'heal':
        this.spawnRingBurst(new THREE.Vector3(to.x, 0.4, to.z), abilityId === 'heal' ? 4.2 : 2.8, 0x4ade80, 0.6, 3.2);
        if (abilityId === 'heal') this.spawnSkyPillar(to, 0x86efac, 1.6, 0.55);
        break;
      case 'mass_cure_wounds':
        this.spawnRingBurst(groundTo, aoeRadius ?? 15, 0x4ade80, 0.7, 2.2);
        this.spawnRingBurst(new THREE.Vector3(to.x, 1.0, to.z), (aoeRadius ?? 15) * 0.65, 0xfef08a, 0.65, 2.8);
        break;
      case 'revivify':
        this.spawnSkyPillar(to, 0xfef08a, 2.0, 0.75);
        this.spawnRingBurst(groundTo, 4.5, 0x4ade80, 0.7, 2.5);
        break;
      case 'bless':
      case 'shaman_bless':
        this.spawnRingBurst(new THREE.Vector3(from.x, 0.5, from.z), 10, 0xfacc15, 0.65, 2.5);
        break;
      case 'guidance':
      case 'heroism':
      case 'sanctuary':
      case 'shield_of_faith':
        this.spawnRingBurst(new THREE.Vector3(to.x, 2.2, to.z), 2.6, 0xfde047, 0.55, 1.6);
        break;
      case 'haste':
      case 'jump':
      case 'longstrider':
      case 'zephyr_strike':
      case 'feather_fall':
        this.spawnRingBurst(new THREE.Vector3(to.x, 0.4, to.z), 2.6, 0x38bdf8, 0.5, 3.8);
        this.spawnRingBurst(new THREE.Vector3(to.x, 1.2, to.z), 2.2, 0x4ade80, 0.45, 4.2);
        break;
      case 'shield':
      case 'mage_armor':
        this.spawnSphereBurst(from, 0x38bdf8, 0.8, 2.8, 0.45);
        break;
      case 'false_life':
        this.spawnSphereBurst(from, 0x94a3b8, 0.7, 2.6, 0.45, 1.2);
        break;
      case 'mirror_image':
        for (let i = 0; i < 3; i++) {
          const ang = (i / 3) * Math.PI * 2;
          this.spawnRingBurst(
            new THREE.Vector3(from.x + Math.cos(ang) * 2.2, 1.4, from.z + Math.sin(ang) * 2.2),
            1.6,
            0x67e8f9,
            0.6,
            1.2,
          );
        }
        break;
      case 'greater_invisibility':
        this.spawnSphereBurst(to, 0xc4b5fd, 2.4, 0.4, 0.55, 1.0);
        break;
      case 'misty_step':
        this.spawnSphereBurst(from, 0x99f6e4, 0.6, 3.0, 0.42, 1.4);
        this.spawnRingBurst(new THREE.Vector3(to.x, 0.4, to.z), 3.2, 0x5eead4, 0.45, 2.0);
        break;
      default:
        // Fallback arcane burst for any future spell
        this.spawnOrbProjectile(from, to, 0x818cf8, 0.48, 0.24, { arcHeight: 1.2, impactRadius: 2.4 });
        break;
    }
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

    const sheetId = hasHeroSpriteSheet(visualKind) ? resolveHeroSheetId(visualKind) : null;
    const manifest = sheetId ? getLoadedHeroManifest() : null;
    const sheetDef = sheetId ? getSheetDefById(sheetId) : null;
    const sheetImg = sheetId ? getLoadedSheetImage(sheetId) : null;
    const canUseSheet = Boolean(manifest && sheetDef && sheetImg);

    if (
      !this.benchDragGroup ||
      this.benchDragVisualKind !== visualKind ||
      (canUseSheet && !this.benchDragTexture)
    ) {
      this.clearBenchDragPreview();
      const g = new THREE.Group();
      let geo: THREE.PlaneGeometry;
      let tex: THREE.CanvasTexture;

      if (manifest && sheetDef && sheetImg) {
        const canvas = document.createElement('canvas');
        canvas.width = HERO_SHEET_CELL_W;
        canvas.height = HERO_SHEET_CELL_H;
        const ctx = canvas.getContext('2d')!;
        renderSpriteCellToCanvas(
          ctx,
          sheetImg,
          manifest.cellWidth,
          manifest.cellHeight,
          0,
          0,
          { mirror: true },
        );
        tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.generateMipmaps = false;
        tex.magFilter = THREE.LinearFilter;
        tex.minFilter = THREE.LinearFilter;
        this.benchDragTexture = tex;

        const worldH = BASE_HERO_WORLD_H * (0.32 / 0.3) * sheetDef.displayScale;
        const worldW = worldH * (HERO_SHEET_CELL_W / HERO_SHEET_CELL_H);
        geo = new THREE.PlaneGeometry(worldW, worldH);
        geo.translate(0, worldH * (HERO_SHEET_ANCHOR_Y / HERO_SHEET_CELL_H - 0.5) + 0.08, 0);
      } else {
        const set = getSpriteSet(visualKind);
        const worldW = set.w * 0.32;
        const worldH = set.h * 0.32;
        geo = new THREE.PlaneGeometry(worldW, worldH);
        geo.translate(0, worldH * 0.5, 0);
        tex = set.frames.left.idle0;
      }

      const spriteMat = new THREE.MeshBasicMaterial({
        map: tex,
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
    if (this.benchDragTexture) {
      this.benchDragTexture.dispose();
      this.benchDragTexture = null;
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
    for (const tex of this.zoneTextures.values()) {
      tex.dispose();
    }
    this.zoneTextures.clear();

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

    for (const sv of this.spriteVfx) {
      this.disposeObject(sv.root);
      sv.tex.dispose();
      this.scene.remove(sv.root);
    }
    this.spriteVfx.length = 0;

    for (const pv of this.phasedSpriteVfx) {
      this.disposeObject(pv.root);
      pv.tex.dispose();
      this.scene.remove(pv.root);
    }
    this.phasedSpriteVfx.length = 0;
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
