import * as THREE from 'three';
import { AtmosphericParticles } from '../particles.ts';

interface TorchItem {
  light: THREE.PointLight;
  flame: THREE.Mesh;
  baseIntensity: number;
  phase: number;
}

export interface ArenaDiorama {
  group: THREE.Group;
  setStagingVisual: (active: boolean) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

function makeFlagstoneTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#252936';
  ctx.fillRect(0, 0, c.width, c.height);

  const cols = 16;
  const rows = 8;
  const cw = c.width / cols;
  const ch = c.height / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const v = 40 + ((r * 11 + col * 17) % 16);
      ctx.fillStyle = `rgb(${v}, ${v + 4}, ${v + 14})`;
      ctx.fillRect(col * cw + 1, r * ch + 1, cw - 2, ch - 2);
      ctx.fillStyle = `rgba(255,255,255,0.05)`;
      ctx.fillRect(col * cw + 1, r * ch + 1, cw - 2, 1);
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

function makeBrickWallTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1b1d28';
  ctx.fillRect(0, 0, c.width, c.height);
  for (let y = 0; y < 64; y += 8) {
    const offset = (y / 8) % 2 === 0 ? 0 : 8;
    for (let x = -8; x < 128; x += 16) {
      const shade = 36 + ((x * 5 + y * 9) % 14);
      ctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 10})`;
      ctx.fillRect(x + offset + 1, y + 1, 14, 6);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  return tex;
}

export function createArenaDiorama(): ArenaDiorama {
  const group = new THREE.Group();
  const torches: TorchItem[] = [];
  let elapsed = 0;

  // Dark tabletop base
  const table = new THREE.Mesh(
    new THREE.PlaneGeometry(260, 180),
    new THREE.MeshStandardMaterial({ color: 0x161114, roughness: 0.95 }),
  );
  table.rotation.x = -Math.PI / 2;
  table.position.y = -1.7;
  group.add(table);

  // Dark plinth
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(126, 1.6, 66),
    new THREE.MeshStandardMaterial({ color: 0x241d1c, roughness: 0.9 }),
  );
  plinth.position.y = -0.85;
  plinth.receiveShadow = true;
  group.add(plinth);

  // Stone floor slab (120 x 60 ft)
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(120, 0.8, 60),
    new THREE.MeshStandardMaterial({
      map: makeFlagstoneTex(),
      roughness: 0.9,
      metalness: 0.05,
    }),
  );
  slab.position.y = -0.4;
  slab.receiveShadow = true;
  group.add(slab);

  // Back stone wall at z = -33 & 5 pillars
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(126, 22, 3),
    new THREE.MeshStandardMaterial({
      map: makeBrickWallTex(),
      roughness: 0.92,
    }),
  );
  wall.position.set(0, 11, -33);
  wall.receiveShadow = true;
  group.add(wall);

  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x32374a, roughness: 0.85 });
  for (const px of [-54, -27, 0, 27, 54]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(4, 23, 4), pillarMat);
    pillar.position.set(px, 11.5, -31.2);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    group.add(pillar);
  }

  // Hero/Enemy divider line & staging tints
  const centerLine = new THREE.Mesh(
    new THREE.PlaneGeometry(0.5, 59.5),
    new THREE.MeshBasicMaterial({ color: 0xd8b46a, transparent: true, opacity: 0.5 }),
  );
  centerLine.rotation.x = -Math.PI / 2;
  centerLine.position.y = 0.03;
  group.add(centerLine);

  const heroZone = new THREE.Mesh(
    new THREE.PlaneGeometry(58, 58),
    new THREE.MeshBasicMaterial({ color: 0x3b82f6, transparent: true, opacity: 0.12 }),
  );
  heroZone.rotation.x = -Math.PI / 2;
  heroZone.position.set(30, 0.02, 0);
  group.add(heroZone);

  const enemyZone = new THREE.Mesh(
    new THREE.PlaneGeometry(58, 58),
    new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.1 }),
  );
  enemyZone.rotation.x = -Math.PI / 2;
  enemyZone.position.set(-30, 0.02, 0);
  group.add(enemyZone);

  // 4 wall torches + 2 front-corner braziers (warm front fill for sprites)
  const torchCoords: Array<{ x: number; y: number; z: number; wall: boolean }> = [
    { x: -42, y: 10, z: -30.5, wall: true },
    { x: -14, y: 10, z: -30.5, wall: true },
    { x: 14, y: 10, z: -30.5, wall: true },
    { x: 42, y: 10, z: -30.5, wall: true },
    { x: -56, y: 5.5, z: 28, wall: false },
    { x: 56, y: 5.5, z: 28, wall: false },
  ];

  const emberAnchors = torchCoords.map((t) => ({ x: t.x, z: t.z }));
  const particles = new AtmosphericParticles(emberAnchors);
  group.add(particles.group);

  torchCoords.forEach((tc, i) => {
    const post = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, tc.wall ? 3.2 : 5.5, 0.9),
      new THREE.MeshStandardMaterial({ color: 0x3d291a, roughness: 0.9 }),
    );
    post.position.set(tc.x, tc.wall ? tc.y - 1.6 : tc.y * 0.5, tc.z);
    group.add(post);

    const flame = new THREE.Mesh(
      new THREE.PlaneGeometry(2.0, 2.6),
      new THREE.MeshBasicMaterial({ color: 0xffd275, side: THREE.DoubleSide }),
    );
    flame.position.set(tc.x, tc.y + 0.9, tc.z);
    group.add(flame);

    const light = new THREE.PointLight(0xff9b3d, 44, 58, 1.35);
    light.position.set(tc.x, tc.y + 1.8, tc.z + (tc.wall ? 2.5 : -1.5));
    group.add(light);

    torches.push({
      light,
      flame,
      baseIntensity: tc.wall ? 44 : 36,
      phase: i * 1.4,
    });
  });

  return {
    group,
    setStagingVisual(active: boolean) {
      heroZone.visible = active;
      enemyZone.visible = active;
      (centerLine.material as THREE.MeshBasicMaterial).opacity = active ? 0.55 : 0.16;
    },
    update(dt: number) {
      elapsed += dt;
      particles.update(dt);
      for (const t of torches) {
        const f =
          Math.sin(elapsed * 9.5 + t.phase) * 4.5 +
          Math.cos(elapsed * 16.2 + t.phase * 1.7) * 2.5;
        t.light.intensity = t.baseIntensity + f;
        t.flame.scale.set(1, 1 + f * 0.025, 1);
      }
    },
    dispose() {
      particles.dispose();
      group.traverse((c) => {
        const m = c as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else if (m.material) m.material.dispose();
      });
    },
  };
}
