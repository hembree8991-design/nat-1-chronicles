import * as THREE from 'three';
import type {
  ActionCategory,
  ActiveCastWindup,
  ActiveZone,
  CombatEvent,
  CombatStateSnapshot,
  UnitState,
  Vec2,
} from '../sim/types';
import type { SpriteFrame } from './spriteFactory';

export interface UnitDiegeticVisuals {
  group: THREE.Group;
  teamRing: THREE.Mesh;
  concentrationGroup: THREE.Group;
  reactionPip: THREE.Mesh;
  windupRing: THREE.Mesh;
  hpBarBg: THREE.Mesh;
  hpBarFill: THREE.Mesh;
  dispose: () => void;
}

interface UnitAnimTracker {
  lungeTimer: number;
  lungeDirX: number;
  lungeDirZ: number;
  castTimer: number;
  hurtTimer: number;
}

interface ActiveParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  gravity: number;
}

interface ActiveProjectile {
  mesh: THREE.Mesh;
  start: THREE.Vector3;
  end: THREE.Vector3;
  arcHeight: number;
  age: number;
  duration: number;
  impactColor: number;
  aoeRadius: number;
}

interface ActiveShockwave {
  mesh: THREE.Mesh;
  age: number;
  duration: number;
  maxScale: number;
}

const CATEGORY_COLORS: Record<ActionCategory, number> = {
  heal: 0x10b981,
  offense: 0xef4444,
  buff: 0xfacc15,
  control: 0xa855f7,
  defense: 0x38bdf8,
};

const CLASS_RING_COLORS: Record<string, number> = {
  fighter: 0xdc2626,
  cleric: 0xfacc15,
  rogue: 0x10b981,
  wizard: 0x38bdf8,
};

function createWebDecalTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
  ctx.lineWidth = 2;

  // Radial strands
  const spokes = 10;
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * (size * 0.46), cy + Math.sin(a) * (size * 0.46));
    ctx.stroke();
  }

  // Concentric web rings
  for (const frac of [0.16, 0.28, 0.4, 0.46]) {
    ctx.beginPath();
    ctx.arc(cx, cy, size * frac, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createUnitDiegeticVisuals(unit: UnitState): UnitDiegeticVisuals {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const radiusScale = unit.isBoss ? 1.45 : 1.0;

  // 1. Class/Team ground ring
  const ringColor =
    unit.team === 'hero'
      ? CLASS_RING_COLORS[unit.classId ?? 'fighter'] ?? 0x38bdf8
      : unit.isBoss
        ? 0xf59e0b
        : 0xb91c1c;

  const teamGeo = new THREE.RingGeometry(0.42 * radiusScale, 0.5 * radiusScale, 28);
  const teamMat = new THREE.MeshBasicMaterial({
    color: ringColor,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const teamRing = new THREE.Mesh(teamGeo, teamMat);
  teamRing.rotation.x = -Math.PI / 2;
  teamRing.position.y = 0.015;
  group.add(teamRing);
  disposables.push(teamGeo, teamMat);

  // 2. Spinning Concentration Halo (emerald/gold segmented ring + orbiting pips)
  const concentrationGroup = new THREE.Group();
  concentrationGroup.position.y = 0.036;
  concentrationGroup.visible = false;

  const concRingGeo = new THREE.RingGeometry(0.56 * radiusScale, 0.65 * radiusScale, 24, 1, 0, Math.PI * 1.45);
  const concRingMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const concArc1 = new THREE.Mesh(concRingGeo, concRingMat);
  concArc1.rotation.x = -Math.PI / 2;

  const concGoldMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const concArc2 = new THREE.Mesh(concRingGeo, concGoldMat);
  concArc2.rotation.x = -Math.PI / 2;
  concArc2.rotation.z = Math.PI;

  const pipGeo = new THREE.OctahedronGeometry(0.08, 0);
  const pip1 = new THREE.Mesh(pipGeo, concGoldMat);
  pip1.position.set(0.62 * radiusScale, 0.14, 0);
  const pip2 = new THREE.Mesh(pipGeo, concRingMat);
  pip2.position.set(-0.62 * radiusScale, 0.14, 0);

  concentrationGroup.add(concArc1, concArc2, pip1, pip2);
  group.add(concentrationGroup);
  disposables.push(concRingGeo, concRingMat, concGoldMat, pipGeo);

  // 3. Lit Reaction diamond pip floating beside base
  const reactGeo = new THREE.OctahedronGeometry(0.1, 0);
  const reactMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.95,
  });
  const reactionPip = new THREE.Mesh(reactGeo, reactMat);
  reactionPip.position.set(unit.team === 'hero' ? -0.52 : 0.52, 0.28, 0.25);
  group.add(reactionPip);
  disposables.push(reactGeo, reactMat);

  // 4. Cast wind-up floor circle
  const windGeo = new THREE.RingGeometry(0.68 * radiusScale, 0.78 * radiusScale, 32);
  const windMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const windupRing = new THREE.Mesh(windGeo, windMat);
  windupRing.rotation.x = -Math.PI / 2;
  windupRing.position.y = 0.032;
  windupRing.visible = false;
  group.add(windupRing);
  disposables.push(windGeo, windMat);

  // 5. Crisp diegetic sprite HP bar just beneath/above sprite head
  const barWidth = unit.isBoss ? 1.5 : 0.92;
  const barY = unit.isBoss ? 2.28 : 1.56;
  const hpBgGeo = new THREE.PlaneGeometry(barWidth + 0.06, 0.11);
  const hpBgMat = new THREE.MeshBasicMaterial({
    color: 0x090d16,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const hpBarBg = new THREE.Mesh(hpBgGeo, hpBgMat);
  hpBarBg.position.set(0, barY, 0);

  const hpFillGeo = new THREE.PlaneGeometry(barWidth, 0.065);
  const hpFillMat = new THREE.MeshBasicMaterial({
    color: unit.team === 'hero' ? 0x22c55e : 0xef4444,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const hpBarFill = new THREE.Mesh(hpFillGeo, hpFillMat);
  hpBarFill.position.set(0, barY, 0.01);
  group.add(hpBarBg, hpBarFill);
  disposables.push(hpBgGeo, hpBgMat, hpFillGeo, hpFillMat);

  return {
    group,
    teamRing,
    concentrationGroup,
    reactionPip,
    windupRing,
    hpBarBg,
    hpBarFill,
    dispose: () => {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}

export class VfxManager {
  private readonly scene: THREE.Scene;
  private readonly vfxGroup = new THREE.Group();
  private readonly telegraphGroup = new THREE.Group();
  private readonly zoneGroup = new THREE.Group();

  private readonly unitAnims = new Map<string, UnitAnimTracker>();
  private readonly particles: ActiveParticle[] = [];
  private readonly projectiles: ActiveProjectile[] = [];
  private readonly shockwaves: ActiveShockwave[] = [];
  private readonly zoneMeshes = new Map<string, THREE.Mesh>();
  private readonly telegraphMeshes: THREE.Object3D[] = [];

  private readonly sharedParticleGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09);
  private readonly sharedProjGeo = new THREE.SphereGeometry(0.14, 8, 8);
  private readonly sharedRingGeo = new THREE.RingGeometry(0.75, 1.0, 28);
  private readonly webTexture: THREE.CanvasTexture;

  private shakeTimer = 0;
  private shakeIntensity = 0;
  private screenShakeEnabled = true;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.webTexture = createWebDecalTexture();
    this.scene.add(this.zoneGroup, this.telegraphGroup, this.vfxGroup);
  }

  public setScreenShakeEnabled(enabled: boolean): void {
    this.screenShakeEnabled = enabled;
    if (!enabled) {
      this.shakeTimer = 0;
      this.shakeIntensity = 0;
    }
  }

  public clearTransient(): void {
    this.unitAnims.clear();
    for (const p of this.particles) {
      this.vfxGroup.remove(p.mesh);
      (p.mesh.material as THREE.Material).dispose();
    }
    this.particles.length = 0;

    for (const pr of this.projectiles) {
      this.vfxGroup.remove(pr.mesh);
      (pr.mesh.material as THREE.Material).dispose();
    }
    this.projectiles.length = 0;

    for (const sw of this.shockwaves) {
      this.vfxGroup.remove(sw.mesh);
      (sw.mesh.material as THREE.Material).dispose();
    }
    this.shockwaves.length = 0;

    this.clearTelegraphs();
    for (const mesh of this.zoneMeshes.values()) {
      this.zoneGroup.remove(mesh);
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
    this.zoneMeshes.clear();
    this.shakeTimer = 0;
  }

  private clearTelegraphs(): void {
    for (const obj of this.telegraphMeshes) {
      this.telegraphGroup.remove(obj);
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        (obj.material as THREE.Material).dispose();
      }
    }
    this.telegraphMeshes.length = 0;
  }

  private getOrCreateAnim(unitId: string): UnitAnimTracker {
    let t = this.unitAnims.get(unitId);
    if (!t) {
      t = { lungeTimer: 0, lungeDirX: 0, lungeDirZ: 0, castTimer: 0, hurtTimer: 0 };
      this.unitAnims.set(unitId, t);
    }
    return t;
  }

  public consumeEvents(events: CombatEvent[], snapshot: CombatStateSnapshot): void {
    const unitsById = new Map(snapshot.units.map((u) => [u.id, u]));

    for (const ev of events) {
      switch (ev.type) {
        case 'ATTACK_ROLLED': {
          const attacker = unitsById.get(ev.attackerId);
          const target = unitsById.get(ev.targetId);
          if (attacker && target) {
            const dx = target.pos.x - attacker.pos.x;
            const dz = target.pos.z - attacker.pos.z;
            const len = Math.max(0.01, Math.hypot(dx, dz));
            const anim = this.getOrCreateAnim(attacker.id);
            anim.lungeTimer = 0.22;
            anim.lungeDirX = dx / len;
            anim.lungeDirZ = dz / len;
          }
          break;
        }

        case 'SPELL_CAST': {
          const caster = unitsById.get(ev.unitId);
          if (caster) {
            const anim = this.getOrCreateAnim(caster.id);
            anim.castTimer = 0.28;
            const color = CATEGORY_COLORS[ev.category] ?? 0x38bdf8;
            const dist = Math.hypot(ev.targetPos.x - caster.pos.x, ev.targetPos.z - caster.pos.z);

            if (dist > 1.7 || ev.aoeShape !== 'none') {
              this.spawnProjectile(
                caster.pos,
                ev.targetPos,
                color,
                ev.aoeShape !== 'none' ? ev.aoeRadius : 0.4
              );
            } else {
              this.spawnBurst(ev.targetPos.x, 0.7, ev.targetPos.z, color, 8, 2.5);
            }
          }
          break;
        }

        case 'DAMAGE_DEALT': {
          const anim = this.getOrCreateAnim(ev.targetId);
          anim.hurtTimer = 0.24;
          const color = ev.isCrit ? 0xfacc15 : ev.damageType === 'fire' ? 0xf97316 : 0xef4444;
          this.spawnBurst(ev.pos.x, 0.75, ev.pos.z, color, ev.isCrit ? 16 : 8, ev.isCrit ? 3.8 : 2.4);
          if (ev.isCrit || ev.amount >= 14) {
            this.triggerShake(ev.isCrit ? 0.16 : 0.09, ev.isCrit ? 0.25 : 0.16);
          }
          break;
        }

        case 'HEAL_APPLIED': {
          this.spawnHealShimmer(ev.pos.x, ev.pos.z, 12);
          break;
        }

        case 'CONCENTRATION_BROKEN': {
          this.spawnBurst(ev.pos.x, 0.65, ev.pos.z, 0x34d399, 14, 3.4);
          this.spawnBurst(ev.pos.x, 0.75, ev.pos.z, 0xfacc15, 8, 2.8);
          this.spawnShockwave(ev.pos.x, ev.pos.z, 0x34d399, 1.35);
          break;
        }

        case 'BOSS_PHASE_CHANGE': {
          this.spawnShockwave(ev.pos.x, ev.pos.z, 0xef4444, 3.6);
          this.spawnBurst(ev.pos.x, 1.0, ev.pos.z, 0xf97316, 22, 4.5);
          this.triggerShake(0.24, 0.35);
          break;
        }

        case 'LEGENDARY_ACTION': {
          this.spawnShockwave(ev.pos.x, ev.pos.z, 0xf59e0b, 2.2);
          this.triggerShake(0.12, 0.2);
          break;
        }

        case 'INSPIRATION_REROLL': {
          this.spawnBurst(ev.pos.x, 0.9, ev.pos.z, 0xfde047, 14, 3.0);
          this.spawnShockwave(ev.pos.x, ev.pos.z, 0xfacc15, 1.4);
          break;
        }

        case 'UNIT_DOWNED': {
          this.spawnBurst(ev.pos.x, 0.5, ev.pos.z, 0x991b1b, 10, 2.2);
          break;
        }

        default:
          break;
      }
    }
  }

  public triggerShake(intensity: number, duration: number): void {
    if (!this.screenShakeEnabled) return;
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  public getCameraShakeOffset(elapsedSeconds: number): THREE.Vector3 {
    if (!this.screenShakeEnabled || this.shakeTimer <= 0) {
      return new THREE.Vector3(0, 0, 0);
    }
    const amp = this.shakeIntensity * Math.min(1, this.shakeTimer * 4);
    return new THREE.Vector3(
      Math.sin(elapsedSeconds * 55) * amp,
      Math.cos(elapsedSeconds * 48) * amp * 0.6,
      0
    );
  }

  private spawnProjectile(from: Vec2, to: Vec2, color: number, aoeRadius: number): void {
    const mat = new THREE.MeshBasicMaterial({ color });
    const mesh = new THREE.Mesh(this.sharedProjGeo, mat);
    const start = new THREE.Vector3(from.x, 0.85, from.z);
    const end = new THREE.Vector3(to.x, 0.55, to.z);
    mesh.position.copy(start);
    this.vfxGroup.add(mesh);
    this.projectiles.push({
      mesh,
      start,
      end,
      arcHeight: 0.7 + start.distanceTo(end) * 0.12,
      age: 0,
      duration: 0.24,
      impactColor: color,
      aoeRadius,
    });
  }

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    color: number,
    count: number,
    speed: number
  ): void {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.sharedParticleGeo, mat);
      mesh.position.set(x, y, z);
      this.vfxGroup.add(mesh);

      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const spd = speed * (0.45 + Math.random() * 0.7);
      this.particles.push({
        mesh,
        vx: Math.cos(angle) * spd,
        vy: 1.2 + Math.random() * 2.4,
        vz: Math.sin(angle) * spd,
        age: 0,
        maxAge: 0.38 + Math.random() * 0.25,
        gravity: 7.5,
      });
    }
  }

  private spawnHealShimmer(x: number, z: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const color = i % 2 === 0 ? 0x34d399 : 0xfef08a;
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.95,
      });
      const mesh = new THREE.Mesh(this.sharedParticleGeo, mat);
      const ang = (i / count) * Math.PI * 2;
      mesh.position.set(x + Math.cos(ang) * 0.35, 0.2 + Math.random() * 0.4, z + Math.sin(ang) * 0.35);
      this.vfxGroup.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.cos(ang) * 0.25,
        vy: 1.6 + Math.random() * 0.9,
        vz: Math.sin(ang) * 0.25,
        age: 0,
        maxAge: 0.65,
        gravity: -0.5,
      });
    }
  }

  private spawnShockwave(x: number, z: number, color: number, maxScale: number): void {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.sharedRingGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.04, z);
    mesh.scale.setScalar(0.2);
    this.vfxGroup.add(mesh);
    this.shockwaves.push({
      mesh,
      age: 0,
      duration: 0.36,
      maxScale,
    });
  }

  public update(
    dtRealSeconds: number,
    elapsedSeconds: number,
    snapshot: CombatStateSnapshot,
    diegeticsMap: Map<string, UnitDiegeticVisuals>
  ): void {
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dtRealSeconds);
    }

    // Update anim timers
    for (const anim of this.unitAnims.values()) {
      if (anim.lungeTimer > 0) anim.lungeTimer = Math.max(0, anim.lungeTimer - dtRealSeconds);
      if (anim.castTimer > 0) anim.castTimer = Math.max(0, anim.castTimer - dtRealSeconds);
      if (anim.hurtTimer > 0) anim.hurtTimer = Math.max(0, anim.hurtTimer - dtRealSeconds);
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]!;
      p.age += dtRealSeconds;
      if (p.age >= p.maxAge) {
        this.vfxGroup.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dtRealSeconds;
      p.mesh.position.x += p.vx * dtRealSeconds;
      p.mesh.position.y = Math.max(0.05, p.mesh.position.y + p.vy * dtRealSeconds);
      p.mesh.position.z += p.vz * dtRealSeconds;
      const t = 1 - p.age / p.maxAge;
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = t;
      p.mesh.scale.setScalar(0.5 + t * 0.7);
    }

    // Update projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i]!;
      pr.age += dtRealSeconds;
      const t = Math.min(1, pr.age / pr.duration);
      pr.mesh.position.lerpVectors(pr.start, pr.end, t);
      pr.mesh.position.y += Math.sin(t * Math.PI) * pr.arcHeight;
      if (t >= 1) {
        this.spawnBurst(pr.end.x, 0.3, pr.end.z, pr.impactColor, 10, 2.8);
        if (pr.aoeRadius > 0.6) {
          this.spawnShockwave(pr.end.x, pr.end.z, pr.impactColor, pr.aoeRadius);
        }
        this.vfxGroup.remove(pr.mesh);
        (pr.mesh.material as THREE.Material).dispose();
        this.projectiles.splice(i, 1);
      }
    }

    // Update shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i]!;
      sw.age += dtRealSeconds;
      const t = Math.min(1, sw.age / sw.duration);
      sw.mesh.scale.setScalar(0.2 + t * sw.maxScale);
      (sw.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
      if (t >= 1) {
        this.vfxGroup.remove(sw.mesh);
        (sw.mesh.material as THREE.Material).dispose();
        this.shockwaves.splice(i, 1);
      }
    }

    // Update per-unit diegetic rings, concentration halos, reaction pips, HP bars
    const windupByUnit = new Map<string, ActiveCastWindup>();
    for (const w of snapshot.activeWindups) {
      windupByUnit.set(w.unitId, w);
    }

    for (const unit of snapshot.units) {
      const dv = diegeticsMap.get(unit.id);
      if (!dv) continue;

      const alive = !unit.isDead;
      dv.group.visible = alive;
      if (!alive) continue;

      // Concentration spinning halo
      if (unit.concentratingOn && !unit.isDowned) {
        dv.concentrationGroup.visible = true;
        dv.concentrationGroup.rotation.y = elapsedSeconds * 2.6;
      } else {
        dv.concentrationGroup.visible = false;
      }

      // Reaction diamond pip
      dv.reactionPip.visible = unit.reactionAvailable && !unit.isDowned;
      if (dv.reactionPip.visible) {
        dv.reactionPip.rotation.y = elapsedSeconds * 3.0;
        dv.reactionPip.position.y = 0.28 + Math.sin(elapsedSeconds * 4.2) * 0.05;
      }

      // Windup ring
      const windup = windupByUnit.get(unit.id);
      if (windup && !unit.isDowned) {
        dv.windupRing.visible = true;
        const wMat = dv.windupRing.material as THREE.MeshBasicMaterial;
        wMat.color.setHex(CATEGORY_COLORS[windup.category] ?? 0xfacc15);
        const progress = windup.totalSeconds > 0 ? windup.elapsedSeconds / windup.totalSeconds : 0;
        const pulse = 1 + Math.sin(elapsedSeconds * 16) * 0.05;
        dv.windupRing.scale.setScalar((0.88 + progress * 0.22) * pulse);
      } else {
        dv.windupRing.visible = false;
      }

      // Diegetic sprite HP bar
      const showHp = snapshot.phase === 'combat' && !unit.isDowned;
      dv.hpBarBg.visible = showHp;
      dv.hpBarFill.visible = showHp;
      if (showHp) {
        const pct = Math.max(0.001, Math.min(1, unit.hp / Math.max(1, unit.maxHp)));
        const fullW = unit.isBoss ? 1.5 : 0.92;
        dv.hpBarFill.scale.x = pct;
        dv.hpBarFill.position.x = -fullW * 0.5 * (1 - pct);
      }
    }

    // Sync Boss & AoE Telegraphs
    this.syncTelegraphs(elapsedSeconds, snapshot);

    // Sync Persistent Zones (e.g. Web)
    this.syncZones(elapsedSeconds, snapshot.activeZones);
  }

  private syncTelegraphs(elapsedSeconds: number, snapshot: CombatStateSnapshot): void {
    this.clearTelegraphs();
    const unitsById = new Map(snapshot.units.map((u) => [u.id, u]));

    for (const w of snapshot.activeWindups) {
      if (!w.isBossTelegraph && w.aoeShape === 'none') continue;
      if (w.aoeShape === 'none') continue;

      const caster = unitsById.get(w.unitId);
      const progress = w.totalSeconds > 0 ? Math.min(1, w.elapsedSeconds / w.totalSeconds) : 0;
      const pulse = 0.45 + 0.35 * Math.sin(elapsedSeconds * 18);
      const color = w.isBossTelegraph || w.team === 'enemy' ? 0xef4444 : CATEGORY_COLORS[w.category];

      if (w.aoeShape === 'circle') {
        const radius = Math.max(0.5, w.aoeRadius);
        const fillGeo = new THREE.CircleGeometry(radius * Math.max(0.15, progress), 32);
        const fillMat = new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.25 + pulse * 0.2,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const fillMesh = new THREE.Mesh(fillGeo, fillMat);
        fillMesh.rotation.x = -Math.PI / 2;
        fillMesh.position.set(w.targetPos.x, 0.025, w.targetPos.z);

        const edgeGeo = new THREE.RingGeometry(radius - 0.08, radius, 36);
        const edgeMat = new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const edgeMesh = new THREE.Mesh(edgeGeo, edgeMat);
        edgeMesh.rotation.x = -Math.PI / 2;
        edgeMesh.position.set(w.targetPos.x, 0.028, w.targetPos.z);

        this.telegraphGroup.add(fillMesh, edgeMesh);
        this.telegraphMeshes.push(fillMesh, edgeMesh);
      } else if (w.aoeShape === 'cone' && caster) {
        const radius = Math.max(0.8, w.aoeRadius);
        const angleRad = THREE.MathUtils.degToRad(w.aoeAngleDeg || 85);
        const dirAngle = Math.atan2(w.targetPos.z - caster.pos.z, w.targetPos.x - caster.pos.x);

        const outerGeo = new THREE.CircleGeometry(radius, 24, -angleRad * 0.5, angleRad);
        const outerMat = new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.28 + pulse * 0.22,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const outerCone = new THREE.Mesh(outerGeo, outerMat);
        outerCone.rotation.x = -Math.PI / 2;
        outerCone.rotation.z = -dirAngle;
        outerCone.position.set(caster.pos.x, 0.026, caster.pos.z);

        const innerGeo = new THREE.CircleGeometry(
          radius * Math.max(0.15, progress),
          24,
          -angleRad * 0.5,
          angleRad
        );
        const innerMat = new THREE.MeshBasicMaterial({
          color: 0xfca5a5,
          transparent: true,
          opacity: 0.38,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const innerCone = new THREE.Mesh(innerGeo, innerMat);
        innerCone.rotation.x = -Math.PI / 2;
        innerCone.rotation.z = -dirAngle;
        innerCone.position.set(caster.pos.x, 0.028, caster.pos.z);

        this.telegraphGroup.add(outerCone, innerCone);
        this.telegraphMeshes.push(outerCone, innerCone);
      } else if (w.aoeShape === 'line' && caster) {
        const len = Math.max(1.2, w.aoeRadius);
        const width = 0.9;
        const dirAngle = Math.atan2(w.targetPos.z - caster.pos.z, w.targetPos.x - caster.pos.x);
        const lineGeo = new THREE.PlaneGeometry(len, width);
        const lineMat = new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.34 + pulse * 0.2,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const lineMesh = new THREE.Mesh(lineGeo, lineMat);
        lineMesh.rotation.x = -Math.PI / 2;
        lineMesh.rotation.z = -dirAngle;
        lineMesh.position.set(
          caster.pos.x + Math.cos(dirAngle) * len * 0.5,
          0.026,
          caster.pos.z + Math.sin(dirAngle) * len * 0.5
        );
        this.telegraphGroup.add(lineMesh);
        this.telegraphMeshes.push(lineMesh);
      }
    }
  }

  private syncZones(elapsedSeconds: number, zones: ActiveZone[]): void {
    const activeIds = new Set(zones.map((z) => z.id));

    for (const [id, mesh] of this.zoneMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.zoneGroup.remove(mesh);
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
        this.zoneMeshes.delete(id);
      }
    }

    for (const zone of zones) {
      let mesh = this.zoneMeshes.get(zone.id);
      if (!mesh) {
        const geo = new THREE.CircleGeometry(zone.radius, 28);
        const mat =
          zone.kind === 'web'
            ? new THREE.MeshBasicMaterial({
                map: this.webTexture,
                transparent: true,
                opacity: 0.78,
                side: THREE.DoubleSide,
                depthWrite: false,
              })
            : new THREE.MeshBasicMaterial({
                color: 0xf97316,
                transparent: true,
                opacity: 0.35,
                side: THREE.DoubleSide,
                depthWrite: false,
              });
        mesh = new THREE.Mesh(geo, mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(zone.center.x, 0.019, zone.center.z);
        this.zoneGroup.add(mesh);
        this.zoneMeshes.set(zone.id, mesh);
      }
      mesh.rotation.z = zone.kind === 'web' ? Math.sin(elapsedSeconds * 0.5) * 0.04 : elapsedSeconds * 0.8;
    }
  }

  /** Computes per-unit frame and local animation offset. */
  public getUnitPose(
    unit: UnitState,
    elapsedSeconds: number,
    isCasting: boolean,
    slotSeed: number
  ): { frame: SpriteFrame; offsetX: number; offsetY: number; offsetZ: number } {
    if (unit.isDowned || unit.isDead) {
      return { frame: 'downed', offsetX: 0, offsetY: -0.05, offsetZ: 0 };
    }

    const anim = this.unitAnims.get(unit.id);
    if (anim && anim.hurtTimer > 0) {
      const jitter = Math.sin(elapsedSeconds * 55) * 0.06;
      return { frame: 'hurt', offsetX: -unit.facing * 0.1 + jitter, offsetY: 0.04, offsetZ: 0 };
    }
    if (anim && anim.lungeTimer > 0) {
      const t = Math.sin((anim.lungeTimer / 0.22) * Math.PI);
      return {
        frame: 'attack',
        offsetX: anim.lungeDirX * 0.28 * t,
        offsetY: 0.05 * t,
        offsetZ: anim.lungeDirZ * 0.28 * t,
      };
    }
    if (isCasting || (anim && anim.castTimer > 0)) {
      return {
        frame: 'cast',
        offsetX: 0,
        offsetY: Math.sin(elapsedSeconds * 12) * 0.03,
        offsetZ: 0,
      };
    }

    const bobFrame: SpriteFrame = Math.floor(elapsedSeconds * 2.4 + slotSeed) % 2 === 0 ? 'idle1' : 'idle2';
    return { frame: bobFrame, offsetX: 0, offsetY: 0, offsetZ: 0 };
  }

  public dispose(): void {
    this.clearTransient();
    this.sharedParticleGeo.dispose();
    this.sharedProjGeo.dispose();
    this.sharedRingGeo.dispose();
    this.webTexture.dispose();
  }
}
