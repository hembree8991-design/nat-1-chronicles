import * as THREE from 'three';
import { getHeroVisualEquipState, type HeroCharacter } from '../../sim/characterGen.ts';
import { HeroSpriteRig } from '../heroSpriteRig.ts';
import { AtmosphericParticles } from '../particles.ts';
import { getSpriteSet } from '../spriteFactory.ts';
import { hasHeroSpriteSheet } from '../spriteSheetLoader.ts';

interface CandidateSpriteSlot {
  group: THREE.Group;
  mesh: THREE.Mesh;
  ring: THREE.Mesh;
  hero: HeroCharacter;
  flourishTimer: number;
  rig: HeroSpriteRig | null;
}

export interface TavernDiorama {
  group: THREE.Group;
  setCandidates: (heroes: HeroCharacter[]) => void;
  highlightCandidate: (index: number | null) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

function makeWoodFloorTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#331f12';
  ctx.fillRect(0, 0, 256, 128);
  for (let y = 0; y < 128; y += 8) {
    const shade = 48 + ((y * 7) % 14);
    ctx.fillStyle = `rgb(${shade + 12}, ${shade - 4}, ${Math.max(12, shade - 20)})`;
    ctx.fillRect(0, y + 1, 256, 6);
    ctx.fillStyle = 'rgba(15, 8, 4, 0.45)';
    for (let x = (y % 16) * 4; x < 256; x += 64) {
      ctx.fillRect(x, y, 2, 8);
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

export function createTavernDiorama(): TavernDiorama {
  const group = new THREE.Group();
  const candidateContainer = new THREE.Group();
  group.add(candidateContainer);

  let slots: CandidateSpriteSlot[] = [];
  let highlightedIdx: number | null = null;
  let elapsed = 0;

  // Oak plank floor
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(130, 1, 70),
    new THREE.MeshStandardMaterial({ map: makeWoodFloorTex(), roughness: 0.88 }),
  );
  floor.position.y = -0.5;
  floor.receiveShadow = true;
  group.add(floor);

  // Back Tavern Wall
  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(128, 26, 3),
    new THREE.MeshStandardMaterial({ color: 0x3b271c, roughness: 0.92 }),
  );
  backWall.position.set(0, 13, -28);
  backWall.receiveShadow = true;
  group.add(backWall);

  // Stone Hearth Fireplace (left-back)
  const hearth = new THREE.Mesh(
    new THREE.BoxGeometry(16, 15, 5),
    new THREE.MeshStandardMaterial({ color: 0x3a3f4e, roughness: 0.9 }),
  );
  hearth.position.set(-28, 7.5, -24.5);
  hearth.castShadow = true;
  group.add(hearth);

  const fireFlame = new THREE.Mesh(
    new THREE.PlaneGeometry(6.5, 5.5),
    new THREE.MeshBasicMaterial({ color: 0xffb84d, side: THREE.DoubleSide }),
  );
  fireFlame.position.set(-28, 3.2, -21.8);
  group.add(fireFlame);

  const fireLight = new THREE.PointLight(0xff9436, 58, 65, 1.2);
  fireLight.position.set(-28, 6, -18);
  group.add(fireLight);

  // Oak Bar Counter (right-back)
  const barCounter = new THREE.Mesh(
    new THREE.BoxGeometry(34, 4.2, 5.5),
    new THREE.MeshStandardMaterial({ color: 0x5c361c, roughness: 0.8 }),
  );
  barCounter.position.set(24, 2.1, -21);
  barCounter.castShadow = true;
  barCounter.receiveShadow = true;
  group.add(barCounter);

  // Bartender sprite behind bar
  const keeperRig = new HeroSpriteRig('cleric', 'default', undefined, 0.34 / 0.3);
  keeperRig.mesh.position.set(24, 0, -24.5);
  keeperRig.renderClip('idle', 0, { mirror: true, mode: 'loop' });
  group.add(keeperRig.mesh);

  // 4 Wooden Tavern Tables
  const tablePositions: Array<[number, number]> = [
    [-34, -4],
    [-12, -8],
    [12, -8],
    [34, -4],
  ];
  const tableMat = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.85 });
  for (const [tx, tz] of tablePositions) {
    const tbl = new THREE.Mesh(new THREE.BoxGeometry(8, 2.6, 6), tableMat);
    tbl.position.set(tx, 1.3, tz);
    tbl.castShadow = true;
    tbl.receiveShadow = true;
    group.add(tbl);
  }

  // Front ambient lanterns
  const rightLantern = new THREE.PointLight(0xffaa4c, 40, 62, 1.3);
  rightLantern.position.set(28, 12, 16);
  group.add(rightLantern);

  const particles = new AtmosphericParticles([
    { x: -28, z: -21 },
    { x: 24, z: -18 },
  ]);
  group.add(particles.group);

  const candidateCoords: Array<[number, number]> = [
    [-36, 7],
    [-22, 11],
    [-7, 7],
    [8, 11],
    [22, 7],
    [36, 10],
  ];

  function clearSlots(): void {
    for (const s of slots) {
      if (s.rig) {
        s.group.remove(s.rig.mesh);
        s.rig.dispose();
      }
      s.group.traverse((c) => {
        const m = c as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else if (m.material) m.material.dispose();
      });
      candidateContainer.remove(s.group);
    }
    slots = [];
  }

  return {
    group,
    setCandidates(heroes: HeroCharacter[]) {
      clearSlots();
      heroes.slice(0, 6).forEach((hero, i) => {
        const g = new THREE.Group();
        const [cx, cz] = candidateCoords[i] ?? [0, 8];
        g.position.set(cx, 0, cz);
        const dir = cx >= 0 ? 'left' : 'right';

        let mesh: THREE.Mesh;
        let rig: HeroSpriteRig | null = null;

        if (hasHeroSpriteSheet(hero.visualKind)) {
          const vis = getHeroVisualEquipState(hero);
          rig = new HeroSpriteRig(hero.visualKind, vis.weaponVisual, vis.shieldEquipped, 0.36 / 0.3);
          rig.renderClip('idle', 0, { mirror: dir === 'left', mode: 'loop' });
          mesh = rig.mesh;
          g.add(mesh);
        } else {
          const set = getSpriteSet(hero.visualKind);
          const w = set.w * 0.36;
          const h = set.h * 0.36;
          const geo = new THREE.PlaneGeometry(w, h);
          geo.translate(0, h * 0.5, 0);
          const tex = set.frames[dir].idle0;

          const mat = new THREE.MeshStandardMaterial({
            map: tex,
            alphaTest: 0.5,
            roughness: 0.9,
            side: THREE.DoubleSide,
          });
          mesh = new THREE.Mesh(geo, mat);
          mesh.customDepthMaterial = new THREE.MeshDepthMaterial({
            depthPacking: THREE.RGBADepthPacking,
            map: tex,
            alphaTest: 0.5,
          });
          mesh.castShadow = true;
          g.add(mesh);
        }

        const ring = new THREE.Mesh(
          new THREE.RingGeometry(2.6, 3.4, 24),
          new THREE.MeshBasicMaterial({
            color: 0xf7dc88,
            transparent: true,
            opacity: 0.92,
            side: THREE.DoubleSide,
          }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.08;
        ring.visible = false;
        g.add(ring);

        candidateContainer.add(g);
        slots.push({ group: g, mesh, ring, hero, flourishTimer: 0, rig });
      });
    },
    highlightCandidate(index: number | null) {
      if (index !== null && index !== highlightedIdx && slots[index]) {
        slots[index].flourishTimer = 0.55;
      }
      highlightedIdx = index;
      slots.forEach((s, i) => {
        s.ring.visible = i === index;
      });
    },
    update(dt: number) {
      elapsed += dt;
      particles.update(dt);
      const fl = Math.sin(elapsed * 9) * 5 + Math.cos(elapsed * 15) * 3;
      fireLight.intensity = 56 + fl;
      fireFlame.scale.set(1, 1 + fl * 0.02, 1);

      keeperRig.renderClip('idle', elapsed, { mirror: true, mode: 'loop' });

      slots.forEach((s, i) => {
        const dir = s.group.position.x >= 0 ? 'left' : 'right';
        if (s.rig) {
          if (s.flourishTimer > 0) {
            s.flourishTimer = Math.max(0, s.flourishTimer - dt);
            s.rig.renderClip('attack', 0.55 - s.flourishTimer, {
              mirror: dir === 'left',
              mode: 'once',
            });
          } else {
            s.rig.renderClip('idle', elapsed + i * 0.4, {
              mirror: dir === 'left',
              mode: 'loop',
            });
          }
          s.mesh.position.y = 0;
          return;
        }

        const set = getSpriteSet(s.hero.visualKind);
        let pose: 'idle0' | 'idle1' | 'attack' =
          Math.floor((elapsed + i * 0.4) / 0.5) % 2 === 0 ? 'idle0' : 'idle1';
        if (s.flourishTimer > 0) {
          s.flourishTimer = Math.max(0, s.flourishTimer - dt);
          pose = 'attack';
          s.mesh.position.y = Math.sin((s.flourishTimer / 0.55) * Math.PI) * 1.4;
        } else {
          s.mesh.position.y = 0;
        }
        const tex = set.frames[dir][pose];
        const mat = s.mesh.material as THREE.MeshStandardMaterial;
        if (mat.map !== tex) {
          mat.map = tex;
          (s.mesh.customDepthMaterial as THREE.MeshDepthMaterial).map = tex;
        }
      });
    },
    dispose() {
      clearSlots();
      group.remove(keeperRig.mesh);
      keeperRig.dispose();
      particles.dispose();
      group.traverse((c) => {
        const m = c as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else if (m.material) m.material.dispose();
      });
    },
  };
}
