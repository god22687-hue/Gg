import * as THREE from 'three';
import { CollisionWorld } from './physics';

export const ROOF_FLOOR_IDX = 6;
export const ROOF_Y = 4.0;
export const ZOMBIE_TIMER_SECONDS = 45 * 60; // 45 minutes (2700 seconds)
export const GORILLA_MAX_HP = 420;

export interface RooftopBuildResult {
  group: THREE.Group;
  heavyDoorPivot: THREE.Group;
  heavyDoorHit: THREE.Mesh;
  heavyDoorColliderId: string;
  downGatePivot: THREE.Group;
  downGateHit: THREE.Mesh;
  downGateColliderId: string;
  downGateLedMat: THREE.MeshStandardMaterial;
  statueGroup: THREE.Group;
  statueDebris: THREE.Group;
  shedCenter: { x: number; z: number };
  dispose: () => void;
}

export interface GorillaBossModel {
  group: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  jaw: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  furMat: THREE.MeshStandardMaterial;
  eyeMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export interface ZombieModel {
  group: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  eyeMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export interface GhostModel {
  group: THREE.Group;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  shroudMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export interface HauntedWheelchairEntity {
  id: string;
  floorIdx: number;
  startX: number;
  startZ: number;
  targetX: number;
  targetZ: number;
  x: number;
  z: number;
  yaw: number;
  state: 'idle' | 'charging' | 'vanished';
  speed: number;
  group: THREE.Group;
  wheelL: THREE.Mesh;
  wheelR: THREE.Mesh;
  dispose: () => void;
}

export interface BatSwarmEntity {
  id: string;
  floorIdx: number;
  triggerX: number;
  triggerZ: number;
  active: boolean;
  triggered: boolean;
  elapsed: number;
  mesh: THREE.InstancedMesh;
  origins: THREE.Vector3[];
  phases: number[];
  dispose: () => void;
}

export interface MannequinEntity {
  id: string;
  floorIdx: number;
  roomMinX: number;
  roomMaxX: number;
  roomMinZ: number;
  roomMaxZ: number;
  x: number;
  z: number;
  yaw: number;
  frozen: boolean;
  stepTimer: number;
  attackCooldown: number;
  group: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  dispose: () => void;
}

// Module-scope scratch matrix for zero-GC instanced updates
const _instDummy = new THREE.Object3D();

function makeSignTexture(ar: string, en: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0c1314';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 148);
  ctx.fillStyle = accent;
  ctx.font = 'bold 46px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(ar, 256, 60);
  ctx.fillStyle = '#d9e5e0';
  ctx.font = 'bold 28px monospace';
  ctx.fillText(en, 256, 118);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds the Open-Air Rooftop Boss Arena (y = 4.0), ascending East Staircase from Floor 4,
 * Heavy Co-op Steel Door (roof_heavy_door), Floor 3 Descent Gate (f4_down_gate),
 * Open Gorilla Guard Shed, and Instanced Rooftop Railings/Debris.
 */
export function buildRooftopArena(scene: THREE.Scene, collisions: CollisionWorld): RooftopBuildResult {
  const group = new THREE.Group();
  const disposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[] = [];

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x3b4042,
    roughness: 0.92,
    metalness: 0.04,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x2a2f32,
    roughness: 0.88,
    metalness: 0.08,
  });
  const rustedSteelMat = new THREE.MeshStandardMaterial({
    color: 0x4b352c,
    roughness: 0.65,
    metalness: 0.72,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x1e2124,
    roughness: 0.45,
    metalness: 0.82,
  });
  const stairMat = new THREE.MeshStandardMaterial({
    color: 0x4a4f52,
    roughness: 0.86,
    metalness: 0.14,
  });
  const roofSignUpTex = makeSignTexture('السطح ▲', 'ROOFTOP STAIRS ▲', '#38e69a');
  const roofSignDownTex = makeSignTexture('مقفل — مفتاح الغوريلا', 'LOCKED — GORILLA KEY', '#ff5b4d');
  const heavyDoorSignTex = makeSignTexture('باب ثقيل — لاعبان', 'HEAVY DOOR — CO-OP', '#f0a642');
  const signUpMat = new THREE.MeshBasicMaterial({ map: roofSignUpTex });
  const signDownMat = new THREE.MeshBasicMaterial({ map: roofSignDownTex });
  const signHeavyMat = new THREE.MeshBasicMaterial({ map: heavyDoorSignTex });
  const downGateLedMat = new THREE.MeshStandardMaterial({
    color: 0xff3b30,
    emissive: 0xff2211,
    emissiveIntensity: 1.6,
  });
  disposables.push(
    concreteMat, wallMat, rustedSteelMat, darkIronMat, stairMat,
    roofSignUpTex, roofSignDownTex, heavyDoorSignTex, signUpMat, signDownMat, signHeavyMat, downGateLedMat,
  );

  // 1. Main Open-Air Rooftop Deck: x = -18 .. 16.55, z = -9 .. 11, y = 4.0
  const deckGeo = new THREE.BoxGeometry(34.6, 0.28, 20.0);
  const deck = new THREE.Mesh(deckGeo, concreteMat);
  deck.position.set(-0.72, ROOF_Y - 0.14, 1.0);
  deck.receiveShadow = true;
  group.add(deck);
  disposables.push(deckGeo);

  // Rooftop perimeter low parapet walls (prevents falling off while keeping night sky open)
  const parapetH = 1.15;
  const pNorthGeo = new THREE.BoxGeometry(34.8, parapetH, 0.42);
  const pNorth = new THREE.Mesh(pNorthGeo, wallMat);
  pNorth.position.set(-0.72, ROOF_Y + parapetH * 0.5, -9.0);
  group.add(pNorth);
  const pSouth = new THREE.Mesh(pNorthGeo, wallMat);
  pSouth.position.set(-0.72, ROOF_Y + parapetH * 0.5, 11.0);
  group.add(pSouth);
  const pWestGeo = new THREE.BoxGeometry(0.42, parapetH, 20.4);
  const pWest = new THREE.Mesh(pWestGeo, wallMat);
  pWest.position.set(-18.0, ROOF_Y + parapetH * 0.5, 1.0);
  group.add(pWest);
  // East wall split around the heavy door opening (z = 4.1..5.5)
  const pEastNGeo = new THREE.BoxGeometry(0.42, 3.2, 13.1);
  const pEastN = new THREE.Mesh(pEastNGeo, wallMat);
  pEastN.position.set(16.55, ROOF_Y + 1.6, -2.45);
  group.add(pEastN);
  const pEastSGeo = new THREE.BoxGeometry(0.42, 3.2, 5.5);
  const pEastS = new THREE.Mesh(pEastSGeo, wallMat);
  pEastS.position.set(16.55, ROOF_Y + 1.6, 8.25);
  group.add(pEastS);
  const pEastTopGeo = new THREE.BoxGeometry(0.44, 0.9, 1.65);
  const pEastTop = new THREE.Mesh(pEastTopGeo, wallMat);
  pEastTop.position.set(16.55, ROOF_Y + 2.75, 4.8);
  group.add(pEastTop);
  disposables.push(pNorthGeo, pWestGeo, pEastNGeo, pEastSGeo, pEastTopGeo);

  // Rooftop perimeter collisions (floorIdx = ROOF_FLOOR_IDX)
  collisions.addBox('roof_p_n', -18.3, 16.9, -9.3, -8.7, true, ROOF_FLOOR_IDX);
  collisions.addBox('roof_p_s', -18.3, 16.9, 10.7, 11.3, true, ROOF_FLOOR_IDX);
  collisions.addBox('roof_p_w', -18.3, -17.7, -9.3, 11.3, true, ROOF_FLOOR_IDX);
  collisions.addBox('roof_p_en', 16.3, 16.85, -9.3, 4.1, true, ROOF_FLOOR_IDX);
  collisions.addBox('roof_p_es', 16.3, 16.85, 5.5, 11.3, true, ROOF_FLOOR_IDX);

  // 2. Instanced Rooftop Railing Posts (1 draw call for 26 posts!)
  const postGeo = new THREE.CylinderGeometry(0.055, 0.065, 1.15, 6);
  const posts = new THREE.InstancedMesh(postGeo, darkIronMat, 26);
  let pi = 0;
  for (let x = -16; x <= 14; x += 3) {
    if (pi < 26) {
      _instDummy.position.set(x, ROOF_Y + parapetH + 0.55, -9.0);
      _instDummy.rotation.set(0, 0, 0);
      _instDummy.scale.set(1, 1, 1);
      _instDummy.updateMatrix();
      posts.setMatrixAt(pi++, _instDummy.matrix);
    }
    if (pi < 26) {
      _instDummy.position.set(x, ROOF_Y + parapetH + 0.55, 11.0);
      _instDummy.updateMatrix();
      posts.setMatrixAt(pi++, _instDummy.matrix);
    }
  }
  posts.count = pi;
  posts.instanceMatrix.needsUpdate = true;
  posts.computeBoundingSphere();
  group.add(posts);
  disposables.push(postGeo);

  // Instanced Rooftop Concrete Rubble / Pipes (1 draw call)
  const rubbleGeo = new THREE.DodecahedronGeometry(0.28, 0);
  const rubbleInst = new THREE.InstancedMesh(rubbleGeo, wallMat, 24);
  for (let i = 0; i < 24; i++) {
    const rx = -16.5 + ((i * 7.3) % 30);
    const rz = -7.8 + ((i * 5.9) % 17.5);
    _instDummy.position.set(rx, ROOF_Y + 0.12, rz);
    _instDummy.rotation.set(i * 0.7, i * 1.1, i * 0.4);
    const sc = 0.55 + (i % 5) * 0.18;
    _instDummy.scale.set(sc, sc * 0.65, sc);
    _instDummy.updateMatrix();
    rubbleInst.setMatrixAt(i, _instDummy.matrix);
  }
  rubbleInst.instanceMatrix.needsUpdate = true;
  rubbleInst.computeBoundingSphere();
  group.add(rubbleInst);
  disposables.push(rubbleGeo);

  // 3. Open Gorilla Guard Room / Rooftop Shed (x = -12..-4.5, z = -4.2..3.6, open east doorway!)
  const shedWallH = 3.5;
  const shedBackGeo = new THREE.BoxGeometry(0.32, shedWallH, 8.0);
  const shedBack = new THREE.Mesh(shedBackGeo, wallMat);
  shedBack.position.set(-12.0, ROOF_Y + shedWallH * 0.5, -0.3);
  group.add(shedBack);
  const shedSideGeo = new THREE.BoxGeometry(7.6, shedWallH, 0.32);
  const shedN = new THREE.Mesh(shedSideGeo, wallMat);
  shedN.position.set(-8.2, ROOF_Y + shedWallH * 0.5, -4.2);
  group.add(shedN);
  const shedS = new THREE.Mesh(shedSideGeo, wallMat);
  shedS.position.set(-8.2, ROOF_Y + shedWallH * 0.5, 3.6);
  group.add(shedS);
  const shedRoofGeo = new THREE.BoxGeometry(8.2, 0.34, 8.5);
  const shedRoof = new THREE.Mesh(shedRoofGeo, concreteMat);
  shedRoof.position.set(-8.2, ROOF_Y + shedWallH + 0.12, -0.3);
  group.add(shedRoof);
  // Shed front flanks leaving wide 3.2m open doorway for the Gorilla!
  const shedFrontGeo = new THREE.BoxGeometry(0.32, shedWallH, 2.3);
  const shedFN = new THREE.Mesh(shedFrontGeo, wallMat);
  shedFN.position.set(-4.5, ROOF_Y + shedWallH * 0.5, -3.05);
  group.add(shedFN);
  const shedFS = new THREE.Mesh(shedFrontGeo, wallMat);
  shedFS.position.set(-4.5, ROOF_Y + shedWallH * 0.5, 2.45);
  group.add(shedFS);
  disposables.push(shedBackGeo, shedSideGeo, shedRoofGeo, shedFrontGeo);

  collisions.addBox('roof_shed_w', -12.25, -11.75, -4.4, 3.8, true, ROOF_FLOOR_IDX);
  collisions.addBox('roof_shed_n', -12.2, -4.3, -4.45, -3.95, true, ROOF_FLOOR_IDX);
  collisions.addBox('roof_shed_s', -12.2, -4.3, 3.35, 3.85, true, ROOF_FLOOR_IDX);
  collisions.addBox('roof_shed_fn', -4.75, -4.25, -4.4, -1.9, true, ROOF_FLOOR_IDX);
  collisions.addBox('roof_shed_fs', -4.75, -4.25, 1.3, 3.8, true, ROOF_FLOOR_IDX);

  // Subtle moonlight + red alarm beacon lighting inside Rooftop arena (zero heavy shadow passes!)
  const moonTop = new THREE.PointLight(0x6fa0d6, 2.4, 34, 1.2);
  moonTop.position.set(2.0, ROOF_Y + 8.5, 2.0);
  group.add(moonTop);
  const shedLamp = new THREE.PointLight(0xff5232, 1.85, 15, 1.4);
  shedLamp.position.set(-7.5, ROOF_Y + 3.0, -0.3);
  group.add(shedLamp);
  const statueLamp = new THREE.PointLight(0x88b4ff, 1.25, 10, 1.5);
  statueLamp.position.set(-14.5, ROOF_Y + 2.8, 7.2);
  group.add(statueLamp);

  // 4. Ascending East Staircase from Floor 4 (x = 18.45, y = 0) up to Rooftop Landing (x = 24.0, y = 4.0)
  const stepCount = 16;
  const stepGeo = new THREE.BoxGeometry(0.36, 0.24, 1.9);
  const stepInst = new THREE.InstancedMesh(stepGeo, stairMat, stepCount);
  for (let i = 0; i < stepCount; i++) {
    const t = (i + 0.5) / stepCount;
    _instDummy.position.set(18.45 + t * 5.55, t * ROOF_Y - 0.12, 6.8);
    _instDummy.rotation.set(0, 0, 0);
    _instDummy.scale.set(1, 1, 1);
    _instDummy.updateMatrix();
    stepInst.setMatrixAt(i, _instDummy.matrix);
  }
  stepInst.instanceMatrix.needsUpdate = true;
  stepInst.computeBoundingSphere();
  group.add(stepInst);
  disposables.push(stepGeo);

  // Rooftop East Stair Landing (x = 23.9..26.5, z = 3.7..8.0, y = 4.0)
  const landingGeo = new THREE.BoxGeometry(2.7, 0.24, 4.4);
  const landing = new THREE.Mesh(landingGeo, concreteMat);
  landing.position.set(25.2, ROOF_Y - 0.12, 5.85);
  group.add(landing);
  // Upper Return Bridge back west to heavy rooftop door (x = 16.55..24.0, z = 3.7..5.78, y = 4.0)
  const bridgeGeo = new THREE.BoxGeometry(7.55, 0.24, 2.08);
  const bridge = new THREE.Mesh(bridgeGeo, concreteMat);
  bridge.position.set(20.3, ROOF_Y - 0.12, 4.74);
  group.add(bridge);
  // Guard walls along bridge/landing
  const brWallGeo = new THREE.BoxGeometry(9.9, 1.35, 0.22);
  const brWallN = new THREE.Mesh(brWallGeo, wallMat);
  brWallN.position.set(21.5, ROOF_Y + 0.65, 3.65);
  group.add(brWallN);
  const brWallEGeo = new THREE.BoxGeometry(0.22, 1.4, 4.6);
  const brWallE = new THREE.Mesh(brWallEGeo, wallMat);
  brWallE.position.set(26.5, ROOF_Y + 0.65, 5.85);
  group.add(brWallE);
  const brWallSGeo = new THREE.BoxGeometry(8.2, 1.3, 0.2);
  const brWallS = new THREE.Mesh(brWallSGeo, wallMat);
  brWallS.position.set(22.4, ROOF_Y + 0.65, 7.95);
  group.add(brWallS);
  const bridgeLight = new THREE.PointLight(0x4be0a0, 1.1, 10, 1.5);
  bridgeLight.position.set(21.0, ROOF_Y + 2.2, 4.8);
  group.add(bridgeLight);
  disposables.push(landingGeo, bridgeGeo, brWallGeo, brWallEGeo, brWallSGeo);

  // Rooftop stair bridge collisions
  collisions.addBox('roof_st_n', 16.55, 26.6, 3.45, 3.78, true, ROOF_FLOOR_IDX);
  collisions.addBox('roof_st_e', 26.35, 26.75, 3.5, 8.2, true, ROOF_FLOOR_IDX);
  collisions.addBox('roof_st_s', 18.4, 26.6, 7.82, 8.2, true, ROOF_FLOOR_IDX);
  collisions.addBox('roof_st_n_f0', 18.4, 26.6, 7.82, 8.2, true, 0);
  collisions.addBox('roof_st_e_f0', 26.35, 26.75, 3.5, 8.2, true, 0);

  // Glowing "ROOFTOP STAIRS ▲" sign on Floor 4 stairwell landing
  const upSignGeo = new THREE.PlaneGeometry(1.5, 0.48);
  const upSign = new THREE.Mesh(upSignGeo, signUpMat);
  upSign.position.set(19.6, 2.25, 7.76);
  upSign.rotation.y = Math.PI;
  group.add(upSign);
  const upSign2 = new THREE.Mesh(upSignGeo, signUpMat);
  upSign2.position.set(18.1, 2.5, 6.85);
  upSign2.rotation.y = -Math.PI / 2;
  group.add(upSign2);
  disposables.push(upSignGeo);

  // 5. Heavy Co-op Rusted Steel Door at Rooftop Entrance (x = 16.55, z = 4.8, y = 4.0)
  const heavyDoorPivot = new THREE.Group();
  heavyDoorPivot.position.set(16.55, ROOF_Y, 4.12);
  const heavyLeafGeo = new THREE.BoxGeometry(0.16, 2.32, 1.38);
  const heavyLeaf = new THREE.Mesh(heavyLeafGeo, rustedSteelMat);
  heavyLeaf.position.set(0, 1.16, 0.69);
  heavyDoorPivot.add(heavyLeaf);
  const barGeo = new THREE.BoxGeometry(0.22, 0.14, 1.25);
  const barMesh = new THREE.Mesh(barGeo, darkIronMat);
  barMesh.position.set(0, 1.15, 0.69);
  heavyDoorPivot.add(barMesh);
  const heavySignGeo = new THREE.PlaneGeometry(1.12, 0.36);
  const heavySign = new THREE.Mesh(heavySignGeo, signHeavyMat);
  heavySign.rotation.y = Math.PI / 2;
  heavySign.position.set(0.095, 1.72, 0.69);
  heavyDoorPivot.add(heavySign);
  const heavyHitGeo = new THREE.BoxGeometry(0.9, 2.35, 1.55);
  const heavyDoorHit = new THREE.Mesh(heavyHitGeo, new THREE.MeshBasicMaterial({ visible: false }));
  heavyDoorHit.position.set(0.08, 1.18, 0.69);
  heavyDoorPivot.add(heavyDoorHit);
  group.add(heavyDoorPivot);
  disposables.push(heavyLeafGeo, barGeo, heavySignGeo, heavyHitGeo, heavyDoorHit.material as THREE.Material);

  const heavyDoorColliderId = 'roof_heavy_door_col';
  collisions.addBox(heavyDoorColliderId, 16.3, 16.82, 4.05, 5.55, true, ROOF_FLOOR_IDX);

  // 6. Locked Iron Descent Gate on Floor 4 Stairwell (blocks going DOWN to Floor 3 until Gorilla dies!)
  const downGatePivot = new THREE.Group();
  downGatePivot.position.set(18.5, 0, 3.8);
  const gateBarGeo = new THREE.CylinderGeometry(0.032, 0.032, 2.25, 6);
  const bars = new THREE.InstancedMesh(gateBarGeo, darkIronMat, 7);
  for (let i = 0; i < 7; i++) {
    _instDummy.position.set(0, 1.12, 0.14 + i * 0.27);
    _instDummy.rotation.set(0, 0, 0);
    _instDummy.scale.set(1, 1, 1);
    _instDummy.updateMatrix();
    bars.setMatrixAt(i, _instDummy.matrix);
  }
  bars.instanceMatrix.needsUpdate = true;
  bars.computeBoundingSphere();
  downGatePivot.add(bars);
  const crossBarGeo = new THREE.BoxGeometry(0.12, 0.14, 1.92);
  const crossBar = new THREE.Mesh(crossBarGeo, rustedSteelMat);
  crossBar.position.set(0, 1.15, 0.96);
  downGatePivot.add(crossBar);
  const downSign = new THREE.Mesh(heavySignGeo, signDownMat);
  downSign.rotation.y = -Math.PI / 2;
  downSign.position.set(-0.08, 1.65, 0.96);
  downGatePivot.add(downSign);
  const ledMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), downGateLedMat);
  ledMesh.position.set(-0.08, 1.32, 0.96);
  downGatePivot.add(ledMesh);
  const downHit = new THREE.Mesh(heavyHitGeo, new THREE.MeshBasicMaterial({ visible: false }));
  downHit.position.set(-0.1, 1.15, 0.96);
  downGatePivot.add(downHit);
  group.add(downGatePivot);
  disposables.push(gateBarGeo, crossBarGeo, ledMesh.geometry, downHit.material as THREE.Material);

  const downGateColliderId = 'f4_down_gate_col';
  collisions.addBox(downGateColliderId, 18.25, 18.72, 3.65, 5.75, true, 0);

  // 7. Rooftop Mysterious Statue (x = -14.5, z = 7.2, y = 4.0) — Non-interactable! Shatters at 45 min!
  const statue = createRooftopStatue();
  statue.statueGroup.position.set(-14.5, ROOF_Y, 7.2);
  statue.statueDebris.position.set(-14.5, ROOF_Y, 7.2);
  statue.statueDebris.visible = false;
  group.add(statue.statueGroup);
  group.add(statue.statueDebris);
  collisions.addBox('roof_statue_col', -15.35, -13.65, 6.35, 8.05, true, ROOF_FLOOR_IDX);

  scene.add(group);

  return {
    group,
    heavyDoorPivot,
    heavyDoorHit,
    heavyDoorColliderId,
    downGatePivot,
    downGateHit: downHit,
    downGateColliderId,
    downGateLedMat,
    statueGroup: statue.statueGroup,
    statueDebris: statue.statueDebris,
    shedCenter: { x: -8.2, z: -0.3 },
    dispose: () => {
      statue.dispose();
      for (const d of disposables) d.dispose();
      group.removeFromParent();
    },
  };
}

function createRooftopStatue(): { statueGroup: THREE.Group; statueDebris: THREE.Group; dispose: () => void } {
  const statueGroup = new THREE.Group();
  const statueDebris = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x383d40, roughness: 0.9, metalness: 0.12 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e2226, roughness: 0.78, metalness: 0.25 });
  const runeMat = new THREE.MeshStandardMaterial({
    color: 0x62809a,
    emissive: 0x264866,
    emissiveIntensity: 0.95,
    roughness: 0.4,
  });

  const baseGeo = new THREE.BoxGeometry(1.5, 0.42, 1.5);
  const base = new THREE.Mesh(baseGeo, stoneMat);
  base.position.y = 0.21;
  statueGroup.add(base);
  const plinthGeo = new THREE.BoxGeometry(1.12, 0.56, 1.12);
  const plinth = new THREE.Mesh(plinthGeo, darkMat);
  plinth.position.y = 0.7;
  statueGroup.add(plinth);
  const runeGeo = new THREE.BoxGeometry(0.84, 0.12, 1.15);
  const rune = new THREE.Mesh(runeGeo, runeMat);
  rune.position.y = 0.72;
  statueGroup.add(rune);

  const torsoGeo = new THREE.CylinderGeometry(0.32, 0.46, 1.45, 7);
  const torso = new THREE.Mesh(torsoGeo, stoneMat);
  torso.position.y = 1.68;
  statueGroup.add(torso);
  const headGeo = new THREE.DodecahedronGeometry(0.28, 1);
  const head = new THREE.Mesh(headGeo, stoneMat);
  head.position.set(0, 2.55, 0.05);
  statueGroup.add(head);
  const armGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.95, 6);
  const armL = new THREE.Mesh(armGeo, darkMat);
  armL.position.set(-0.46, 2.02, 0.22);
  armL.rotation.x = -0.85;
  armL.rotation.z = 0.25;
  statueGroup.add(armL);
  const armR = new THREE.Mesh(armGeo, darkMat);
  armR.position.set(0.46, 2.02, 0.22);
  armR.rotation.x = -0.85;
  armR.rotation.z = -0.25;
  statueGroup.add(armR);

  // Pooled shattered debris chunks (shown instantly when 45-min timer hits!)
  const chunkGeo = new THREE.DodecahedronGeometry(0.22, 0);
  const debrisInst = new THREE.InstancedMesh(chunkGeo, stoneMat, 18);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const r = 0.35 + (i % 4) * 0.42;
    _instDummy.position.set(Math.cos(a) * r, 0.14 + (i % 3) * 0.06, Math.sin(a) * r);
    _instDummy.rotation.set(i * 0.8, i * 1.4, i * 0.5);
    const sc = 0.65 + (i % 3) * 0.38;
    _instDummy.scale.set(sc, sc * 0.72, sc);
    _instDummy.updateMatrix();
    debrisInst.setMatrixAt(i, _instDummy.matrix);
  }
  debrisInst.instanceMatrix.needsUpdate = true;
  debrisInst.computeBoundingSphere();
  statueDebris.add(debrisInst);
  const brokenBase = new THREE.Mesh(baseGeo, stoneMat);
  brokenBase.position.y = 0.21;
  statueDebris.add(brokenBase);

  geos.push(baseGeo, plinthGeo, runeGeo, torsoGeo, headGeo, armGeo, chunkGeo);

  return {
    statueGroup,
    statueDebris,
    dispose: () => {
      for (const g of geos) g.dispose();
      stoneMat.dispose();
      darkMat.dispose();
      runeMat.dispose();
    },
  };
}

/**
 * Huge Terrifying Black Gorilla Boss (12 articulated parts, bottom-center grounded pivot, height ~2.9m).
 */
export function createGorillaBossModel(): GorillaBossModel {
  const group = new THREE.Group();
  const torso = new THREE.Group();
  torso.position.y = 1.25;
  group.add(torso);

  const furMat = new THREE.MeshStandardMaterial({ color: 0x0e0e10, roughness: 0.94, metalness: 0.05 });
  const chestMat = new THREE.MeshStandardMaterial({ color: 0x26282c, roughness: 0.78, metalness: 0.08 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x1a1718, roughness: 0.62, metalness: 0.06 });
  const fangMat = new THREE.MeshStandardMaterial({ color: 0xe6dac2, roughness: 0.38 });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xff4020,
    emissive: 0xff2200,
    emissiveIntensity: 3.2,
  });

  const geos: THREE.BufferGeometry[] = [];
  const chestGeo = new THREE.SphereGeometry(0.76, 10, 10);
  const chest = new THREE.Mesh(chestGeo, furMat);
  chest.scale.set(1.18, 1.22, 0.92);
  chest.position.y = 0.52;
  torso.add(chest);

  const pecGeo = new THREE.BoxGeometry(1.15, 0.62, 0.36);
  const pec = new THREE.Mesh(pecGeo, chestMat);
  pec.position.set(0, 0.62, 0.52);
  torso.add(pec);

  const hunchGeo = new THREE.SphereGeometry(0.66, 8, 8);
  const hunch = new THREE.Mesh(hunchGeo, furMat);
  hunch.scale.set(1.28, 0.85, 0.9);
  hunch.position.set(0, 1.08, -0.18);
  torso.add(hunch);

  const head = new THREE.Group();
  head.position.set(0, 1.28, 0.42);
  torso.add(head);
  const skullGeo = new THREE.SphereGeometry(0.42, 10, 10);
  const skull = new THREE.Mesh(skullGeo, furMat);
  skull.scale.set(1.0, 1.12, 1.06);
  head.add(skull);

  const browGeo = new THREE.BoxGeometry(0.64, 0.16, 0.28);
  const brow = new THREE.Mesh(browGeo, skinMat);
  brow.position.set(0, 0.18, 0.34);
  head.add(brow);

  const eyeGeo = new THREE.SphereGeometry(0.065, 8, 8);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.15, 0.08, 0.4);
  head.add(eyeL);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.15, 0.08, 0.4);
  head.add(eyeR);

  const jawGeo = new THREE.BoxGeometry(0.46, 0.24, 0.34);
  const jaw = new THREE.Mesh(jawGeo, skinMat);
  jaw.position.set(0, -0.18, 0.32);
  head.add(jaw);

  const fangGeo = new THREE.ConeGeometry(0.032, 0.13, 5);
  for (const fx of [-0.14, -0.05, 0.05, 0.14]) {
    const f = new THREE.Mesh(fangGeo, fangMat);
    f.position.set(fx, 0.04, 0.13);
    jaw.add(f);
  }

  const armUpperGeo = new THREE.CapsuleGeometry(0.24, 0.92, 4, 8);
  const fistGeo = new THREE.BoxGeometry(0.42, 0.38, 0.44);
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.98, 0.96, 0.12);
  const lUpper = new THREE.Mesh(armUpperGeo, furMat);
  lUpper.position.set(0, -0.56, 0.05);
  leftArm.add(lUpper);
  const lFist = new THREE.Mesh(fistGeo, skinMat);
  lFist.position.set(0, -1.25, 0.08);
  leftArm.add(lFist);
  torso.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.98, 0.96, 0.12);
  const rUpper = new THREE.Mesh(armUpperGeo, furMat);
  rUpper.position.set(0, -0.56, 0.05);
  rightArm.add(rUpper);
  const rFist = new THREE.Mesh(fistGeo, skinMat);
  rFist.position.set(0, -1.25, 0.08);
  rightArm.add(rFist);
  torso.add(rightArm);

  const legGeo = new THREE.CapsuleGeometry(0.25, 0.78, 4, 8);
  const footGeo = new THREE.BoxGeometry(0.4, 0.2, 0.56);
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.46, 1.05, 0);
  const ll = new THREE.Mesh(legGeo, furMat);
  ll.position.y = -0.52;
  leftLeg.add(ll);
  const lf = new THREE.Mesh(footGeo, skinMat);
  lf.position.set(0, -0.95, 0.12);
  leftLeg.add(lf);
  group.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.46, 1.05, 0);
  const rl = new THREE.Mesh(legGeo, furMat);
  rl.position.y = -0.52;
  rightLeg.add(rl);
  const rf = new THREE.Mesh(footGeo, skinMat);
  rf.position.set(0, -0.95, 0.12);
  rightLeg.add(rf);
  group.add(rightLeg);

  geos.push(chestGeo, pecGeo, hunchGeo, skullGeo, browGeo, eyeGeo, jawGeo, fangGeo, armUpperGeo, fistGeo, legGeo, footGeo);
  return {
    group, torso, head, jaw, leftArm, rightArm, leftLeg, rightLeg, furMat, eyeMat,
    dispose: () => {
      for (const g of geos) g.dispose();
      furMat.dispose();
      chestMat.dispose();
      skinMat.dispose();
      fangMat.dispose();
      eyeMat.dispose();
    },
  };
}

/**
 * Call-of-Duty-style realistic Zombie emerging after 45 min with bloodied teeth & bloody knife.
 */
export function createZombieModel(): ZombieModel {
  const group = new THREE.Group();
  const torso = new THREE.Group();
  torso.position.y = 0.92;
  group.add(torso);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0x6c7564, roughness: 0.78 });
  const bloodMat = new THREE.MeshStandardMaterial({ color: 0x7e0909, roughness: 0.34, metalness: 0.08 });
  const scrubMat = new THREE.MeshStandardMaterial({ color: 0x2b3e3f, roughness: 0.88 });
  const teethMat = new THREE.MeshStandardMaterial({ color: 0xe6d4be, roughness: 0.4 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffc638, emissive: 0xff9810, emissiveIntensity: 3.0 });
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x8b9296, roughness: 0.25, metalness: 0.9 });

  const geos: THREE.BufferGeometry[] = [];
  const chestGeo = new THREE.BoxGeometry(0.46, 0.62, 0.26);
  const chest = new THREE.Mesh(chestGeo, scrubMat);
  chest.position.y = 0.32;
  torso.add(chest);
  const stainGeo = new THREE.BoxGeometry(0.32, 0.26, 0.275);
  const stain = new THREE.Mesh(stainGeo, bloodMat);
  stain.position.set(0.04, 0.38, 0.01);
  torso.add(stain);

  const head = new THREE.Group();
  head.position.set(0, 0.78, 0.04);
  torso.add(head);
  const headGeo = new THREE.BoxGeometry(0.28, 0.32, 0.28);
  head.add(new THREE.Mesh(headGeo, skinMat));
  const eyeGeo = new THREE.SphereGeometry(0.032, 6, 6);
  const eL = new THREE.Mesh(eyeGeo, eyeMat);
  eL.position.set(-0.07, 0.04, 0.14);
  head.add(eL);
  const eR = new THREE.Mesh(eyeGeo, eyeMat);
  eR.position.set(0.07, 0.04, 0.14);
  head.add(eR);
  const mouthGeo = new THREE.BoxGeometry(0.18, 0.09, 0.06);
  const mouth = new THREE.Mesh(mouthGeo, bloodMat);
  mouth.position.set(0, -0.09, 0.13);
  head.add(mouth);
  const toothGeo = new THREE.BoxGeometry(0.024, 0.032, 0.03);
  for (let i = 0; i < 5; i++) {
    const t = new THREE.Mesh(toothGeo, teethMat);
    t.position.set(-0.06 + i * 0.03, -0.07, 0.155);
    head.add(t);
  }

  const limbGeo = new THREE.CapsuleGeometry(0.072, 0.56, 4, 6);
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.31, 0.54, 0);
  const la = new THREE.Mesh(limbGeo, skinMat);
  la.position.y = -0.3;
  leftArm.add(la);
  torso.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.31, 0.54, 0);
  const ra = new THREE.Mesh(limbGeo, skinMat);
  ra.position.y = -0.3;
  rightArm.add(ra);
  // Bloody serrated knife in right hand
  const knifeHandleGeo = new THREE.BoxGeometry(0.045, 0.14, 0.045);
  const kh = new THREE.Mesh(knifeHandleGeo, bloodMat);
  kh.position.set(0, -0.62, 0.06);
  kh.rotation.x = Math.PI / 2;
  rightArm.add(kh);
  const bladeGeo = new THREE.BoxGeometry(0.018, 0.055, 0.34);
  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  blade.position.set(0, -0.62, 0.28);
  rightArm.add(blade);
  const tipBlood = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.056, 0.12), bloodMat);
  tipBlood.position.set(0, -0.62, 0.39);
  rightArm.add(tipBlood);
  torso.add(rightArm);

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.13, 0.88, 0);
  const ll = new THREE.Mesh(limbGeo, scrubMat);
  ll.position.y = -0.44;
  leftLeg.add(ll);
  group.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.13, 0.88, 0);
  const rl = new THREE.Mesh(limbGeo, scrubMat);
  rl.position.y = -0.44;
  rightLeg.add(rl);
  group.add(rightLeg);

  geos.push(chestGeo, stainGeo, headGeo, eyeGeo, mouthGeo, toothGeo, limbGeo, knifeHandleGeo, bladeGeo, tipBlood.geometry);
  return {
    group, torso, head, leftArm, rightArm, leftLeg, rightLeg, eyeMat,
    dispose: () => {
      for (const g of geos) g.dispose();
      skinMat.dispose();
      bloodMat.dispose();
      scrubMat.dispose();
      teethMat.dispose();
      eyeMat.dispose();
      bladeMat.dispose();
    },
  };
}

/**
 * Translucent Hallway Ghost apparition (scares/knocks player down; retaliates ONLY if hit!).
 */
export function createGhostModel(): GhostModel {
  const group = new THREE.Group();
  const shroudMat = new THREE.MeshStandardMaterial({
    color: 0xc8e4ee,
    emissive: 0x385e70,
    emissiveIntensity: 0.9,
    transparent: true,
    opacity: 0.62,
    roughness: 0.85,
    depthWrite: false,
  });
  const faceMat = new THREE.MeshStandardMaterial({ color: 0x05090c, roughness: 0.9 });

  const bodyGeo = new THREE.ConeGeometry(0.42, 1.72, 10, 1, true);
  const body = new THREE.Mesh(bodyGeo, shroudMat);
  body.position.y = 0.95;
  group.add(body);

  const headGeo = new THREE.SphereGeometry(0.22, 10, 10);
  const head = new THREE.Mesh(headGeo, shroudMat);
  head.position.y = 1.76;
  group.add(head);

  const socketGeo = new THREE.SphereGeometry(0.036, 6, 6);
  const eL = new THREE.Mesh(socketGeo, faceMat);
  eL.position.set(-0.07, 1.78, 0.19);
  group.add(eL);
  const eR = new THREE.Mesh(socketGeo, faceMat);
  eR.position.set(0.07, 1.78, 0.19);
  group.add(eR);

  const armGeo = new THREE.CapsuleGeometry(0.055, 0.56, 3, 6);
  const leftArm = new THREE.Mesh(armGeo, shroudMat);
  leftArm.position.set(-0.32, 1.38, 0.25);
  leftArm.rotation.x = -1.1;
  group.add(leftArm);
  const rightArm = new THREE.Mesh(armGeo, shroudMat);
  rightArm.position.set(0.32, 1.38, 0.25);
  rightArm.rotation.x = -1.1;
  group.add(rightArm);

  return {
    group, leftArm, rightArm, shroudMat,
    dispose: () => {
      bodyGeo.dispose();
      headGeo.dispose();
      socketGeo.dispose();
      armGeo.dispose();
      shroudMat.dispose();
      faceMat.dispose();
    },
  };
}

/**
 * Haunted Wheelchair with a slumped realistic corpse that charges into a closed door & vanishes!
 */
export function createHauntedWheelchair(
  id: string,
  floorIdx: number,
  startX: number,
  startZ: number,
  targetX: number,
  targetZ: number,
): HauntedWheelchairEntity {
  const group = new THREE.Group();
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0x9ca4a8, roughness: 0.28, metalness: 0.88 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x181a1c, roughness: 0.9 });
  const corpseSkin = new THREE.MeshStandardMaterial({ color: 0x7c827c, roughness: 0.8 });
  const gownMat = new THREE.MeshStandardMaterial({ color: 0x5c6964, roughness: 0.88 });
  const bloodMat = new THREE.MeshStandardMaterial({ color: 0x6c0c0c, roughness: 0.4 });

  const seatGeo = new THREE.BoxGeometry(0.54, 0.08, 0.5);
  const seat = new THREE.Mesh(seatGeo, rubberMat);
  seat.position.set(0, 0.5, 0);
  group.add(seat);
  const backGeo = new THREE.BoxGeometry(0.52, 0.58, 0.08);
  const back = new THREE.Mesh(backGeo, gownMat);
  back.position.set(0, 0.8, -0.22);
  group.add(back);

  const wheelGeo = new THREE.TorusGeometry(0.32, 0.032, 8, 16);
  const wheelL = new THREE.Mesh(wheelGeo, chromeMat);
  wheelL.position.set(-0.31, 0.34, -0.04);
  wheelL.rotation.y = Math.PI / 2;
  group.add(wheelL);
  const wheelR = new THREE.Mesh(wheelGeo, chromeMat);
  wheelR.position.set(0.31, 0.34, -0.04);
  wheelR.rotation.y = Math.PI / 2;
  group.add(wheelR);

  // Slumped realistic corpse sitting in wheelchair
  const torsoGeo = new THREE.BoxGeometry(0.38, 0.52, 0.24);
  const corpseTorso = new THREE.Mesh(torsoGeo, gownMat);
  corpseTorso.position.set(0, 0.78, -0.02);
  corpseTorso.rotation.x = 0.22;
  group.add(corpseTorso);
  const bloodGeo = new THREE.BoxGeometry(0.24, 0.2, 0.25);
  const stain = new THREE.Mesh(bloodGeo, bloodMat);
  stain.position.set(0, 0.8, 0.02);
  group.add(stain);
  const headGeo = new THREE.SphereGeometry(0.145, 8, 8);
  const head = new THREE.Mesh(headGeo, corpseSkin);
  head.position.set(0.05, 1.12, 0.14);
  head.rotation.z = -0.35;
  group.add(head);
  const limbGeo = new THREE.CapsuleGeometry(0.055, 0.42, 3, 6);
  const legL = new THREE.Mesh(limbGeo, corpseSkin);
  legL.position.set(-0.12, 0.36, 0.28);
  legL.rotation.x = 0.9;
  group.add(legL);
  const legR = new THREE.Mesh(limbGeo, corpseSkin);
  legR.position.set(0.12, 0.36, 0.28);
  legR.rotation.x = 0.9;
  group.add(legR);

  const yaw = Math.atan2(targetX - startX, targetZ - startZ);
  group.position.set(startX, -floorIdx * 4.0, startZ);
  group.rotation.y = yaw;

  return {
    id, floorIdx, startX, startZ, targetX, targetZ, x: startX, z: startZ, yaw,
    state: 'idle', speed: 6.4, group, wheelL, wheelR,
    dispose: () => {
      seatGeo.dispose(); backGeo.dispose(); wheelGeo.dispose(); torsoGeo.dispose();
      bloodGeo.dispose(); headGeo.dispose(); limbGeo.dispose();
      chromeMat.dispose(); rubberMat.dispose(); corpseSkin.dispose(); gownMat.dispose(); bloodMat.dispose();
    },
  };
}

/**
 * Instanced Bat Swarm (22 flapping bats in ONE draw call for zero mobile lag!).
 */
export function createBatSwarm(id: string, floorIdx: number, triggerX: number, triggerZ: number, baseY: number): BatSwarmEntity {
  const count = 22;
  const wingGeo = new THREE.BoxGeometry(0.28, 0.03, 0.12);
  const batMat = new THREE.MeshBasicMaterial({ color: 0x0b0b10 });
  const mesh = new THREE.InstancedMesh(wingGeo, batMat, count);
  mesh.visible = false;
  mesh.frustumCulled = false;

  const origins: THREE.Vector3[] = [];
  const phases: number[] = [];
  for (let i = 0; i < count; i++) {
    origins.push(new THREE.Vector3(triggerX + (Math.random() - 0.5) * 2.2, baseY + 1.2 + Math.random() * 1.4, triggerZ + (Math.random() - 0.5) * 2.0));
    phases.push(Math.random() * Math.PI * 2);
  }
  return {
    id, floorIdx, triggerX, triggerZ, active: false, triggered: false, elapsed: 0, mesh, origins, phases,
    dispose: () => {
      wingGeo.dispose();
      batMat.dispose();
      mesh.removeFromParent();
    },
  };
}

/**
 * Articulated Porcelain/Plastic Mannequin strictly for Operating & Storage rooms!
 * Freezes when player looks at it with flashlight ON; creeps silently when back turned or light OFF.
 */
export function createMannequin(
  id: string,
  floorIdx: number,
  x: number,
  z: number,
  roomMinX: number,
  roomMaxX: number,
  roomMinZ: number,
  roomMaxZ: number,
): MannequinEntity {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xbcb6aa, roughness: 0.42, metalness: 0.08 });
  const jointMat = new THREE.MeshStandardMaterial({ color: 0x4b4740, roughness: 0.65, metalness: 0.25 });

  const torsoGeo = new THREE.CylinderGeometry(0.16, 0.12, 0.62, 8);
  const torso = new THREE.Mesh(torsoGeo, bodyMat);
  torso.position.y = 1.18;
  group.add(torso);
  const headGeo = new THREE.SphereGeometry(0.125, 8, 8);
  const head = new THREE.Mesh(headGeo, bodyMat);
  head.scale.set(0.88, 1.15, 0.92);
  head.position.y = 1.66;
  group.add(head);

  const limbGeo = new THREE.CapsuleGeometry(0.048, 0.54, 3, 6);
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.22, 1.44, 0);
  const la = new THREE.Mesh(limbGeo, bodyMat);
  la.position.y = -0.28;
  leftArm.add(la);
  leftArm.rotation.x = -0.45;
  group.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.22, 1.44, 0);
  const ra = new THREE.Mesh(limbGeo, bodyMat);
  ra.position.y = -0.28;
  rightArm.add(ra);
  rightArm.rotation.x = -1.1;
  group.add(rightArm);

  const legL = new THREE.Mesh(limbGeo, jointMat);
  legL.position.set(-0.1, 0.44, 0);
  group.add(legL);
  const legR = new THREE.Mesh(limbGeo, jointMat);
  legR.position.set(0.1, 0.44, 0);
  group.add(legR);

  group.position.set(x, -floorIdx * 4.0, z);
  return {
    id, floorIdx, roomMinX, roomMaxX, roomMinZ, roomMaxZ, x, z, yaw: 0,
    frozen: false, stepTimer: 0, attackCooldown: 0, group, leftArm, rightArm,
    dispose: () => {
      torsoGeo.dispose(); headGeo.dispose(); limbGeo.dispose();
      bodyMat.dispose(); jointMat.dispose();
    },
  };
}
