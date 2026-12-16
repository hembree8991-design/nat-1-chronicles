import * as THREE from 'three';
import { HERO_TEMPLATES } from '../../data/classes.ts';
import { preloadEnemySheetsForVisualKinds } from '../enemySpriteLoader.ts';
import { EnemySpriteRig } from '../enemySpriteRig.ts';
import { HeroSpriteRig } from '../heroSpriteRig.ts';
import { AtmosphericParticles } from '../particles.ts';
import { getSpriteSet } from '../spriteFactory.ts';
import { hasHeroSpriteSheet } from '../spriteSheetLoader.ts';

export interface CourtyardDiorama {
  group: THREE.Group;
  background: THREE.CanvasTexture;
  getHeroSprites: () => THREE.Mesh[];
  update: (dt: number) => void;
  dispose: () => void;
}

function makeDuskSky(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#120d26');
  grad.addColorStop(0.55, '#3b1d4a');
  grad.addColorStop(0.85, '#8c3d35');
  grad.addColorStop(1, '#cf6a2b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 4, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCobbleTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1f222d';
  ctx.fillRect(0, 0, 256, 128);
  for (let y = 0; y < 128; y += 8) {
    const off = (y / 8) % 2 === 0 ? 0 : 6;
    for (let x = -6; x < 256; x += 12) {
      const s = 38 + ((x * 7 + y * 13) % 16);
      ctx.fillStyle = `rgb(${s}, ${s + 2}, ${s + 9})`;
      ctx.fillRect(x + off + 1, y + 1, 10, 6);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

export function createCourtyardDiorama(): CourtyardDiorama {
  const group = new THREE.Group();
  const background = makeDuskSky();
  const heroSprites: THREE.Mesh[] = [];
  const heroRigs = new Map<number, HeroSpriteRig>();
  const enemyRigs: Array<{ rig: EnemySpriteRig; phase: number }> = [];
  const torches: Array<{ light: THREE.PointLight; flame: THREE.Mesh; phase: number }> = [];
  let elapsed = 0;

  void preloadEnemySheetsForVisualKinds(['goblin_archer', 'undead_knight', 'gargoyle_sentinel']);

  // Cobblestone floor
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(130, 1, 70),
    new THREE.MeshStandardMaterial({ map: makeCobbleTex(), roughness: 0.92 }),
  );
  floor.position.y = -0.5;
  floor.receiveShadow = true;
  group.add(floor);

  // Tavern Facade Wall (right-center background)
  const facade = new THREE.Mesh(
    new THREE.BoxGeometry(66, 26, 4),
    new THREE.MeshStandardMaterial({ color: 0x3b2a22, roughness: 0.9 }),
  );
  facade.position.set(16, 13, -24);
  facade.receiveShadow = true;
  facade.castShadow = true;
  group.add(facade);

  // Roof overhang
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(70, 3.5, 8),
    new THREE.MeshStandardMaterial({ color: 0x241714, roughness: 0.9 }),
  );
  roof.position.set(16, 26.5, -23);
  group.add(roof);

  // Oak door
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(7, 12, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x5c361a, roughness: 0.85 }),
  );
  door.position.set(16, 6, -21.9);
  group.add(door);

  // Warm emissive tavern windows (blooms slightly)
  for (const wx of [-2, 34]) {
    const win = new THREE.Mesh(
      new THREE.PlaneGeometry(7.5, 6),
      new THREE.MeshBasicMaterial({ color: 0xffd27d }),
    );
    win.position.set(wx, 12, -21.85);
    group.add(win);
  }

  // Hanging Tavern Sign
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(8, 4, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x7c4d25, roughness: 0.8 }),
  );
  sign.position.set(16, 16, -20.5);
  group.add(sign);

  // 3 flickering torches
  const torchCoords = [
    { x: 4, y: 9, z: -20.5 },
    { x: 28, y: 9, z: -20.5 },
    { x: 44, y: 5, z: 12 },
  ];
  const particles = new AtmosphericParticles(torchCoords.map((t) => ({ x: t.x, z: t.z })));
  group.add(particles.group);

  torchCoords.forEach((tc, i) => {
    const flame = new THREE.Mesh(
      new THREE.PlaneGeometry(1.8, 2.4),
      new THREE.MeshBasicMaterial({ color: 0xffcf6e, side: THREE.DoubleSide }),
    );
    flame.position.set(tc.x, tc.y, tc.z);
    group.add(flame);

    const light = new THREE.PointLight(0xff9938, 46, 56, 1.3);
    light.position.set(tc.x, tc.y + 1, tc.z + 2);
    group.add(light);
    torches.push({ light, flame, phase: i * 1.9 });
  });

  // 4 idle hero sprites on the right facing left
  const heroSpots: Array<[number, number]> = [
    [14, -4],
    [22, 6],
    [29, -8],
    [35, 3],
  ];
  HERO_TEMPLATES.forEach((h, i) => {
    const [hx, hz] = heroSpots[i] ?? [20, 0];
    if (hasHeroSpriteSheet(h.visualKind)) {
      const rig = new HeroSpriteRig(h.visualKind, 'default', undefined, 0.34 / 0.3);
      rig.mesh.position.set(hx, 0, hz);
      rig.mesh.userData.visualKind = h.visualKind;
      rig.renderClip('idle', 0, { mirror: true, mode: 'loop' });
      group.add(rig.mesh);
      heroSprites.push(rig.mesh);
      heroRigs.set(i, rig);
      return;
    }

    const set = getSpriteSet(h.visualKind);
    const w = set.w * 0.34;
    const ht = set.h * 0.34;
    const geo = new THREE.PlaneGeometry(w, ht);
    geo.translate(0, ht * 0.5, 0);
    const tex = set.frames.left.idle0;
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      alphaTest: 0.5,
      roughness: 0.95,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.customDepthMaterial = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: tex,
      alphaTest: 0.5,
    });
    mesh.castShadow = true;
    mesh.position.set(hx, 0, hz);
    mesh.userData.visualKind = h.visualKind;
    group.add(mesh);
    heroSprites.push(mesh);
  });

  // 3 dark-tinted enemy silhouettes far left/back
  const foeKinds: Array<{
    kind: 'goblin_archer' | 'undead_knight' | 'gargoyle_sentinel';
    x: number;
    z: number;
    scale: number;
    phase: number;
  }> = [
    { kind: 'undead_knight', x: -34, z: -12, scale: 0.92, phase: 0.1 },
    { kind: 'goblin_archer', x: -42, z: -4, scale: 0.85, phase: 0.7 },
    { kind: 'gargoyle_sentinel', x: -30, z: 8, scale: 0.95, phase: 1.3 },
  ];
  foeKinds.forEach((f) => {
    const rig = new EnemySpriteRig(f.kind, f.scale);
    rig.material.color.setHex(0x282038);
    rig.mesh.position.set(f.x, 0, f.z);
    rig.renderClip('idle', f.phase, { mirror: false, mode: 'loop' });
    group.add(rig.mesh);
    enemyRigs.push({ rig, phase: f.phase });
  });

  return {
    group,
    background,
    getHeroSprites: () => heroSprites,
    update(dt: number) {
      elapsed += dt;
      particles.update(dt);
      for (const t of torches) {
        const fl = Math.sin(elapsed * 8.5 + t.phase) * 4 + Math.cos(elapsed * 14 + t.phase) * 2.5;
        t.light.intensity = 44 + fl;
        t.flame.scale.set(1, 1 + fl * 0.025, 1);
      }
      for (const entry of enemyRigs) {
        entry.rig.renderClip('idle', elapsed + entry.phase, { mirror: false, mode: 'loop' });
      }
      HERO_TEMPLATES.forEach((h, i) => {
        const rig = heroRigs.get(i);
        if (rig) {
          rig.renderClip('idle', elapsed + i * 0.35, { mirror: true, mode: 'loop' });
          return;
        }
        const mesh = heroSprites[i];
        if (!mesh) return;
        const set = getSpriteSet(h.visualKind);
        const frame = Math.floor((elapsed + i * 0.35) / 0.5) % 2 === 0 ? 'idle0' : 'idle1';
        const tex = set.frames.left[frame];
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (mat.map !== tex) {
          mat.map = tex;
          (mesh.customDepthMaterial as THREE.MeshDepthMaterial).map = tex;
        }
      });
    },
    dispose() {
      for (const rig of heroRigs.values()) {
        group.remove(rig.mesh);
        rig.dispose();
      }
      heroRigs.clear();
      for (const entry of enemyRigs) {
        group.remove(entry.rig.mesh);
        entry.rig.dispose();
      }
      enemyRigs.length = 0;
      particles.dispose();
      background.dispose();
      group.traverse((c) => {
        const m = c as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else if (m.material) m.material.dispose();
      });
    },
  };
}
