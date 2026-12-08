import * as THREE from 'three';
import { ARENA_DEPTH, ARENA_WIDTH, HERO_ZONE } from '../app/config';

export type CameraPreset = 'menu' | 'combat';

interface FlickeringLight {
  light: THREE.PointLight;
  flameMesh: THREE.Mesh;
  baseIntensity: number;
  baseY: number;
  phase: number;
}

export interface ArenaHandle {
  group: THREE.Group;
  update: (elapsedSeconds: number, dtSeconds: number) => void;
  setStagingOverlaysVisible: (visible: boolean) => void;
  setZoneBoundaryHighlight: (intensity: number) => void; // 0 = subtle idle, 1 = bright near edge
  frameCamera: (
    camera: THREE.PerspectiveCamera,
    preset: CameraPreset,
    viewportWidth: number,
    viewportHeight: number,
    uiScale: number
  ) => void;
  getBaseCameraPosition: () => THREE.Vector3;
  getBaseCameraTarget: () => THREE.Vector3;
  dispose: () => void;
}

/** Deterministic PRNG for procedural pixel textures and particles. */
function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createStoneFloorTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rng = makeRng(1337);

  // Dark slate base
  ctx.fillStyle = '#1b1f2a';
  ctx.fillRect(0, 0, size, size);

  const tile = 32;
  const tones = ['#232836', '#262b3b', '#1f2431', '#2a3041', '#212633'];

  for (let row = 0; row < 4; row++) {
    const offset = row % 2 === 1 ? tile / 2 : 0;
    for (let col = -1; col < 5; col++) {
      const x = col * tile + offset;
      const y = row * tile;
      ctx.fillStyle = tones[Math.floor(rng() * tones.length)]!;
      ctx.fillRect(x + 1, y + 1, tile - 2, tile - 2);

      // Top-left bevel highlight
      ctx.fillStyle = 'rgba(148, 163, 184, 0.12)';
      ctx.fillRect(x + 1, y + 1, tile - 2, 1);
      ctx.fillRect(x + 1, y + 1, 1, tile - 2);

      // Bottom-right mortar shadow
      ctx.fillStyle = 'rgba(8, 10, 16, 0.55)';
      ctx.fillRect(x + 1, y + tile - 2, tile - 2, 1);
      ctx.fillRect(x + tile - 2, y + 1, 1, tile - 2);

      // Subtle pixel speckles / cracks
      for (let i = 0; i < 6; i++) {
        const px = x + 3 + Math.floor(rng() * (tile - 6));
        const py = y + 3 + Math.floor(rng() * (tile - 6));
        ctx.fillStyle = rng() > 0.5 ? 'rgba(12, 14, 22, 0.35)' : 'rgba(180, 195, 220, 0.08)';
        ctx.fillRect(px, py, 2, 1);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 3.5);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWallBrickTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rng = makeRng(4242);

  ctx.fillStyle = '#141720';
  ctx.fillRect(0, 0, size, size);

  const brickW = 16;
  const brickH = 8;
  const shades = ['#1e2330', '#242938', '#1a1f2b', '#282e3f'];

  for (let r = 0; r < size / brickH; r++) {
    const offset = r % 2 === 1 ? brickW / 2 : 0;
    for (let c = -1; c < size / brickW + 1; c++) {
      const bx = c * brickW + offset;
      const by = r * brickH;
      ctx.fillStyle = shades[Math.floor(rng() * shades.length)]!;
      ctx.fillRect(bx + 1, by + 1, brickW - 2, brickH - 2);
      ctx.fillStyle = 'rgba(200, 210, 230, 0.08)';
      ctx.fillRect(bx + 1, by + 1, brickW - 2, 1);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 2);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildArena(): ArenaHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const flickeringLights: FlickeringLight[] = [];

  // 1. Stone floor & outer courtyard skirt
  const floorTex = createStoneFloorTexture();
  disposables.push(floorTex);

  const floorGeo = new THREE.PlaneGeometry(ARENA_WIDTH, ARENA_DEPTH);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.92,
    metalness: 0.06,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.receiveShadow = true;
  group.add(floorMesh);
  disposables.push(floorGeo, floorMat);

  // Extended surrounding stone plinth so camera edges never reveal void
  const skirtGeo = new THREE.BoxGeometry(ARENA_WIDTH + 10, 0.8, ARENA_DEPTH + 9);
  const skirtMat = new THREE.MeshStandardMaterial({
    color: 0x0e111a,
    roughness: 0.96,
    metalness: 0.05,
  });
  const skirt = new THREE.Mesh(skirtGeo, skirtMat);
  skirt.position.set(0, -0.41, 0);
  skirt.receiveShadow = true;
  group.add(skirt);
  disposables.push(skirtGeo, skirtMat);

  // Subtle carved stone border rim around the playable 14x7 arena
  const borderMat = new THREE.MeshStandardMaterial({
    color: 0x32394a,
    roughness: 0.85,
    metalness: 0.12,
  });
  const topBottomBorderGeo = new THREE.BoxGeometry(ARENA_WIDTH + 0.4, 0.14, 0.22);
  const sideBorderGeo = new THREE.BoxGeometry(0.22, 0.14, ARENA_DEPTH + 0.4);
  disposables.push(borderMat, topBottomBorderGeo, sideBorderGeo);

  const northRim = new THREE.Mesh(topBottomBorderGeo, borderMat);
  northRim.position.set(0, 0.05, -ARENA_DEPTH / 2 - 0.11);
  northRim.receiveShadow = true;
  const southRim = new THREE.Mesh(topBottomBorderGeo, borderMat);
  southRim.position.set(0, 0.05, ARENA_DEPTH / 2 + 0.11);
  southRim.receiveShadow = true;
  const westRim = new THREE.Mesh(sideBorderGeo, borderMat);
  westRim.position.set(-ARENA_WIDTH / 2 - 0.11, 0.05, 0);
  westRim.receiveShadow = true;
  const eastRim = new THREE.Mesh(sideBorderGeo, borderMat);
  eastRim.position.set(ARENA_WIDTH / 2 + 0.11, 0.05, 0);
  eastRim.receiveShadow = true;
  group.add(northRim, southRim, westRim, eastRim);

  // 2. Back stone wall & dungeon archway
  const wallTex = createWallBrickTexture();
  disposables.push(wallTex);
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex,
    roughness: 0.9,
    metalness: 0.08,
  });
  disposables.push(wallMat);

  const wallHeight = 4.2;
  const leftWallGeo = new THREE.BoxGeometry(6.6, wallHeight, 0.6);
  const rightWallGeo = new THREE.BoxGeometry(6.6, wallHeight, 0.6);
  const lintelGeo = new THREE.BoxGeometry(4.4, 1.35, 0.72);
  disposables.push(leftWallGeo, rightWallGeo, lintelGeo);

  const leftWall = new THREE.Mesh(leftWallGeo, wallMat);
  leftWall.position.set(-5.3, wallHeight / 2, -4.15);
  leftWall.receiveShadow = true;
  leftWall.castShadow = true;

  const rightWall = new THREE.Mesh(rightWallGeo, wallMat);
  rightWall.position.set(5.3, wallHeight / 2, -4.15);
  rightWall.receiveShadow = true;
  rightWall.castShadow = true;

  const archLintel = new THREE.Mesh(lintelGeo, wallMat);
  archLintel.position.set(0, 3.55, -4.15);
  archLintel.receiveShadow = true;
  archLintel.castShadow = true;

  // Deep doorway recess behind archway
  const recessGeo = new THREE.PlaneGeometry(4.0, 3.2);
  const recessMat = new THREE.MeshBasicMaterial({ color: 0x06080f });
  const recessMesh = new THREE.Mesh(recessGeo, recessMat);
  recessMesh.position.set(0, 1.6, -4.46);
  disposables.push(recessGeo, recessMat);

  // Iron portcullis bars in archway
  const barMat = new THREE.MeshStandardMaterial({
    color: 0x1e2430,
    roughness: 0.6,
    metalness: 0.75,
  });
  const barGeo = new THREE.CylinderGeometry(0.04, 0.04, 2.9, 6);
  disposables.push(barMat, barGeo);
  for (let i = -3; i <= 3; i++) {
    const bar = new THREE.Mesh(barGeo, barMat);
    bar.position.set(i * 0.45, 1.45, -4.25);
    group.add(bar);
  }

  group.add(leftWall, rightWall, archLintel, recessMesh);

  // 3. Flanking stone pillars + glowing braziers
  const pillarGeo = new THREE.BoxGeometry(0.82, 3.8, 0.82);
  const capGeo = new THREE.BoxGeometry(1.04, 0.28, 1.04);
  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0x2a3040,
    roughness: 0.88,
    metalness: 0.1,
  });
  disposables.push(pillarGeo, capGeo, pillarMat);

  const pillarPositions: Array<[number, number]> = [
    [-7.3, -3.7],
    [-2.2, -3.85],
    [2.2, -3.85],
    [7.3, -3.7],
    [-7.45, 2.9],
    [7.45, 2.9],
  ];

  for (const [px, pz] of pillarPositions) {
    const pillar = new THREE.Mesh(pillarGeo, pillarMat);
    pillar.position.set(px, 1.9, pz);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    const cap = new THREE.Mesh(capGeo, pillarMat);
    cap.position.set(px, 3.88, pz);
    cap.castShadow = true;
    group.add(pillar, cap);
  }

  // Braziers with warm flickering PointLights
  const bowlGeo = new THREE.CylinderGeometry(0.32, 0.18, 0.34, 8);
  const pedestalGeo = new THREE.CylinderGeometry(0.14, 0.22, 0.75, 8);
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x262932,
    roughness: 0.65,
    metalness: 0.7,
  });
  const flameGeo = new THREE.OctahedronGeometry(0.18, 0);
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xff9a2e });
  disposables.push(bowlGeo, pedestalGeo, ironMat, flameGeo, flameMat);

  const brazierCoords: Array<[number, number, number]> = [
    [-2.75, -3.35, 13],
    [2.75, -3.35, 13],
    [-6.9, 2.6, 9],
    [6.9, 2.6, 9],
  ];

  brazierCoords.forEach(([bx, bz, intensity], idx) => {
    const ped = new THREE.Mesh(pedestalGeo, ironMat);
    ped.position.set(bx, 0.375, bz);
    ped.castShadow = true;
    const bowl = new THREE.Mesh(bowlGeo, ironMat);
    bowl.position.set(bx, 0.88, bz);
    bowl.castShadow = true;

    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(bx, 1.12, bz);

    const pt = new THREE.PointLight(0xff8c32, intensity, 11, 1.7);
    pt.position.set(bx, 1.35, bz);

    group.add(ped, bowl, flame, pt);
    flickeringLights.push({
      light: pt,
      flameMesh: flame,
      baseIntensity: intensity,
      baseY: 1.12,
      phase: idx * 1.73,
    });
  });

  // 4. Lighting: Directional key light with crisp PCFSoftShadowMap + Hemisphere fill
  const hemiLight = new THREE.HemisphereLight(0x7c93c4, 0x1a1520, 0.85);
  group.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xffe4c4, 1.85);
  dirLight.position.set(4.5, 11.5, 6.5);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 2048;
  dirLight.shadow.mapSize.height = 2048;
  dirLight.shadow.camera.near = 1;
  dirLight.shadow.camera.far = 30;
  dirLight.shadow.camera.left = -9.5;
  dirLight.shadow.camera.right = 9.5;
  dirLight.shadow.camera.top = 6.5;
  dirLight.shadow.camera.bottom = -6.5;
  dirLight.shadow.bias = -0.0005;
  group.add(dirLight);

  // Subtle cool rim light from back archway
  const rimLight = new THREE.DirectionalLight(0x6388d6, 0.55);
  rimLight.position.set(0, 4.5, -8.0);
  group.add(rimLight);

  // 5. Floating warm dust / ember particles (THREE.Points)
  const emberCount = 75;
  const emberPositions = new Float32Array(emberCount * 3);
  const emberSeeds = new Float32Array(emberCount);
  const rng = makeRng(9001);
  for (let i = 0; i < emberCount; i++) {
    emberPositions[i * 3] = (rng() - 0.5) * (ARENA_WIDTH + 2);
    emberPositions[i * 3 + 1] = 0.25 + rng() * 3.4;
    emberPositions[i * 3 + 2] = (rng() - 0.5) * (ARENA_DEPTH + 1.5);
    emberSeeds[i] = rng() * Math.PI * 2;
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3));
  const emberMat = new THREE.PointsMaterial({
    color: 0xffb347,
    size: 0.085,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const embers = new THREE.Points(emberGeo, emberMat);
  group.add(embers);
  disposables.push(emberGeo, emberMat);

  // 6. Staging overlays: Center divider line + Hero Deployment Zone outline glow
  const stagingGroup = new THREE.Group();
  group.add(stagingGroup);

  const dividerGeo = new THREE.PlaneGeometry(0.07, ARENA_DEPTH - 0.3);
  const dividerMat = new THREE.MeshBasicMaterial({
    color: 0xd8b46a,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const divider = new THREE.Mesh(dividerGeo, dividerMat);
  divider.rotation.x = -Math.PI / 2;
  divider.position.set(0, 0.015, 0);
  stagingGroup.add(divider);
  disposables.push(dividerGeo, dividerMat);

  // Hero Zone translucent tint + glowing perimeter border
  const hzW = HERO_ZONE.maxX - HERO_ZONE.minX;
  const hzD = HERO_ZONE.maxZ - HERO_ZONE.minZ;
  const hzCenterX = (HERO_ZONE.minX + HERO_ZONE.maxX) * 0.5;
  const hzCenterZ = (HERO_ZONE.minZ + HERO_ZONE.maxZ) * 0.5;

  const hzFillGeo = new THREE.PlaneGeometry(hzW, hzD);
  const hzFillMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.06,
    depthWrite: false,
  });
  const hzFill = new THREE.Mesh(hzFillGeo, hzFillMat);
  hzFill.rotation.x = -Math.PI / 2;
  hzFill.position.set(hzCenterX, 0.012, hzCenterZ);
  stagingGroup.add(hzFill);
  disposables.push(hzFillGeo, hzFillMat);

  // Glowing outline loop around HERO_ZONE
  const borderPts = [
    new THREE.Vector3(HERO_ZONE.minX, 0.02, HERO_ZONE.minZ),
    new THREE.Vector3(HERO_ZONE.maxX, 0.02, HERO_ZONE.minZ),
    new THREE.Vector3(HERO_ZONE.maxX, 0.02, HERO_ZONE.maxZ),
    new THREE.Vector3(HERO_ZONE.minX, 0.02, HERO_ZONE.maxZ),
    new THREE.Vector3(HERO_ZONE.minX, 0.02, HERO_ZONE.minZ),
  ];
  const hzLineGeo = new THREE.BufferGeometry().setFromPoints(borderPts);
  const hzLineMat = new THREE.LineBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.45,
  });
  const hzBorderLine = new THREE.Line(hzLineGeo, hzLineMat);
  stagingGroup.add(hzBorderLine);
  disposables.push(hzLineGeo, hzLineMat);

  // Secondary inner glow strip along border edges for crisp visibility
  const hzGlowMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  const edgeThickness = 0.06;
  const edgeNorthGeo = new THREE.PlaneGeometry(hzW, edgeThickness);
  const edgeEastGeo = new THREE.PlaneGeometry(edgeThickness, hzD);
  disposables.push(hzGlowMat, edgeNorthGeo, edgeEastGeo);

  const eNorth = new THREE.Mesh(edgeNorthGeo, hzGlowMat);
  eNorth.rotation.x = -Math.PI / 2;
  eNorth.position.set(hzCenterX, 0.016, HERO_ZONE.minZ);
  const eSouth = new THREE.Mesh(edgeNorthGeo, hzGlowMat);
  eSouth.rotation.x = -Math.PI / 2;
  eSouth.position.set(hzCenterX, 0.016, HERO_ZONE.maxZ);
  const eWest = new THREE.Mesh(edgeEastGeo, hzGlowMat);
  eWest.rotation.x = -Math.PI / 2;
  eWest.position.set(HERO_ZONE.minX, 0.016, hzCenterZ);
  const eEast = new THREE.Mesh(edgeEastGeo, hzGlowMat);
  eEast.rotation.x = -Math.PI / 2;
  eEast.position.set(HERO_ZONE.maxX, 0.016, hzCenterZ);
  stagingGroup.add(eNorth, eSouth, eWest, eEast);

  let boundaryHighlight = 0;
  const baseCameraPos = new THREE.Vector3(0, 7.2, 13.5);
  const baseCameraTarget = new THREE.Vector3(0, 0.2, 0.35);

  const arenaBoundsCorners = [
    new THREE.Vector3(-7.35, 0, -3.6),
    new THREE.Vector3(7.35, 0, -3.6),
    new THREE.Vector3(-7.35, 0, 3.6),
    new THREE.Vector3(7.35, 0, 3.6),
    new THREE.Vector3(-7.35, 1.85, -3.6),
    new THREE.Vector3(7.35, 1.85, -3.6),
    new THREE.Vector3(-7.35, 1.85, 3.6),
    new THREE.Vector3(7.35, 1.85, 3.6),
  ];

  return {
    group,
    update: (elapsedSeconds: number, dtSeconds: number) => {
      // Flicker torches
      for (const fl of flickeringLights) {
        const wave =
          Math.sin(elapsedSeconds * 7.3 + fl.phase) * 0.12 +
          Math.sin(elapsedSeconds * 13.1 + fl.phase * 1.7) * 0.07;
        fl.light.intensity = fl.baseIntensity * (1 + wave);
        fl.flameMesh.scale.set(1 + wave * 0.6, 1.2 + wave * 1.1, 1 + wave * 0.6);
        fl.flameMesh.position.y = fl.baseY + wave * 0.05;
        fl.flameMesh.rotation.y = elapsedSeconds * 2.2 + fl.phase;
      }

      // Drift warm embers upward
      const posAttr = emberGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < emberCount; i++) {
        let x = posAttr.getX(i);
        let y = posAttr.getY(i);
        let z = posAttr.getZ(i);
        const seed = emberSeeds[i]!;
        y += dtSeconds * (0.28 + (i % 5) * 0.05);
        x += Math.sin(elapsedSeconds * 1.1 + seed) * dtSeconds * 0.18;
        z += Math.cos(elapsedSeconds * 0.9 + seed) * dtSeconds * 0.12;
        if (y > 3.9) {
          y = 0.2;
          x = ((i * 73) % 150) / 10 - 7.5;
        }
        posAttr.setXYZ(i, x, y, z);
      }
      posAttr.needsUpdate = true;

      // Pulse Hero Deployment Zone outline smoothly
      const pulse = 0.5 + 0.5 * Math.sin(elapsedSeconds * 3.2);
      hzLineMat.opacity = 0.35 + pulse * 0.12 + boundaryHighlight * 0.53;
      hzGlowMat.opacity = 0.12 + pulse * 0.06 + boundaryHighlight * 0.38;
      hzFillMat.opacity = 0.045 + boundaryHighlight * 0.08;
    },

    setStagingOverlaysVisible: (visible: boolean) => {
      stagingGroup.visible = visible;
    },

    setZoneBoundaryHighlight: (intensity: number) => {
      boundaryHighlight = Math.max(0, Math.min(1, intensity));
    },

    frameCamera: (
      camera: THREE.PerspectiveCamera,
      preset: CameraPreset,
      viewportWidth: number,
      viewportHeight: number,
      uiScale: number
    ) => {
      const w = Math.max(320, viewportWidth);
      const h = Math.max(240, viewportHeight);
      const aspect = w / h;
      camera.aspect = aspect;

      if (preset === 'menu') {
        camera.fov = 38;
        camera.updateProjectionMatrix();
        baseCameraPos.set(1.9, 3.85, 11.4);
        baseCameraTarget.set(-0.35, 0.95, -0.4);
        camera.position.copy(baseCameraPos);
        camera.lookAt(baseCameraTarget);
        return;
      }

      // 'combat' / 'staging' / 'post_combat': ~28° low-angle side camera
      // Fit arena cleanly between Top Bar (48px * uiScale) and Bottom HUD (155px * uiScale)
      const topReserved = 48 * uiScale + 14;
      const bottomReserved = 155 * uiScale + 14;
      const safeHeightPx = Math.max(110, h - topReserved - bottomReserved);

      const ndcTop = 1 - (2 * topReserved) / h;
      const ndcBottom = -1 + (2 * bottomReserved) / h;
      const safeNdcCenterY = (ndcTop + ndcBottom) * 0.5;
      const safeNdcSpanY = Math.max(0.28, ndcTop - ndcBottom);

      const pitchRad = THREE.MathUtils.degToRad(28);
      const sinP = Math.sin(pitchRad);
      const cosP = Math.cos(pitchRad);

      camera.fov = 36;
      camera.updateProjectionMatrix();

      // Iteratively fit distance and targetZ using exact NDC corner projection
      let dist = 16.5;
      let targetZ = 0.45;
      const targetY = 0.35;

      for (let iter = 0; iter < 5; iter++) {
        baseCameraTarget.set(0, targetY, targetZ);
        baseCameraPos.set(0, targetY + dist * sinP, targetZ + dist * cosP);
        camera.position.copy(baseCameraPos);
        camera.lookAt(baseCameraTarget);
        camera.updateMatrixWorld();

        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;

        for (const corner of arenaBoundsCorners) {
          const p = corner.clone().project(camera);
          if (p.x < minX) minX = p.x;
          if (p.x > maxX) maxX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.y > maxY) maxY = p.y;
        }

        const curSpanX = maxX - minX;
        const curSpanY = maxY - minY;
        const curCenterY = (minY + maxY) * 0.5;

        // Scale distance to fit both horizontal (92% of screen) and vertical safe zone (92% of safeNdcSpanY)
        const desiredSpanX = 1.84;
        const desiredSpanY = safeNdcSpanY * 0.92;
        const scaleRatio = Math.max(curSpanX / desiredSpanX, curSpanY / desiredSpanY);
        dist *= scaleRatio;

        // Shift targetZ so curCenterY aligns with safeNdcCenterY
        // Moving targetZ positive moves the arena higher on screen (increases NDC Y)
        const errY = safeNdcCenterY - curCenterY;
        targetZ += errY * (dist * 0.36);

        // Keep ratio bounded in case viewport is super tiny
        if (safeHeightPx < 130) {
          dist = Math.max(dist, 18);
        }
      }

      baseCameraTarget.set(0, targetY, targetZ);
      baseCameraPos.set(0, targetY + dist * sinP, targetZ + dist * cosP);
      camera.position.copy(baseCameraPos);
      camera.lookAt(baseCameraTarget);
    },

    getBaseCameraPosition: () => baseCameraPos,
    getBaseCameraTarget: () => baseCameraTarget,

    dispose: () => {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
