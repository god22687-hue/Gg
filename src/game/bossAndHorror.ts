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

function makeGorillaBloodFurTexture(baseHex: string, streakHex: string, bump = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2000; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const len = 8 + Math.random() * 22;
    const ang = Math.PI * 0.5 + (Math.random() - 0.5) * 0.48;
    ctx.strokeStyle =
      i % 5 === 0
        ? streakHex
        : bump
          ? `rgba(255,255,255,${0.08 + Math.random() * 0.24})`
          : `rgba(8,8,10,${0.25 + Math.random() * 0.42})`;
    ctx.lineWidth = 1 + Math.random() * 2.0;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }
  if (!bump) {
    // Raw crimson battle scars & claw wounds across dark fur
    for (let w = 0; w < 9; w++) {
      const wx = 28 + Math.random() * 200;
      const wy = 24 + Math.random() * 208;
      ctx.fillStyle = 'rgba(84,10,12,0.52)';
      ctx.beginPath();
      ctx.ellipse(wx, wy, 10 + Math.random() * 18, 4 + Math.random() * 8, Math.random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(135,14,18,0.65)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(wx - 12, wy - 3);
      ctx.lineTo(wx + 12, wy + 3);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (!bump) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeZombieFaceTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#7e7d70';
  ctx.fillRect(0, 0, 256, 256);
  // Gaunt ash-pale decay bruising, dark cheekbones & veins
  for (let i = 0; i < 140; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 5 + Math.random() * 22;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(72,14,16,0.28)' : 'rgba(34,36,30,0.26)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Hollow cheekbones
  ctx.fillStyle = 'rgba(28,24,22,0.42)';
  ctx.beginPath();
  ctx.ellipse(72, 146, 22, 16, 0.35, 0, Math.PI * 2);
  ctx.ellipse(184, 146, 22, 16, -0.35, 0, Math.PI * 2);
  ctx.fill();
  // Deep sunken eye sockets
  ctx.fillStyle = '#120808';
  ctx.beginPath();
  ctx.ellipse(90, 106, 24, 18, -0.12, 0, Math.PI * 2);
  ctx.ellipse(166, 106, 24, 18, 0.12, 0, Math.PI * 2);
  ctx.fill();
  // Torn rotted nasal cavity
  ctx.fillStyle = '#1a0a0a';
  ctx.beginPath();
  ctx.moveTo(128, 120);
  ctx.lineTo(114, 148);
  ctx.lineTo(142, 148);
  ctx.closePath();
  ctx.fill();
  // Blood streaks & deep facial gashes
  ctx.strokeStyle = '#6c0808';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(64, 52);
  ctx.lineTo(112, 118);
  ctx.lineTo(100, 166);
  ctx.moveTo(168, 120);
  ctx.lineTo(176, 188);
  ctx.stroke();
  // Gaping screaming bloody mouth
  ctx.fillStyle = '#240304';
  ctx.beginPath();
  ctx.ellipse(128, 182, 42, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7e0a0c';
  ctx.lineWidth = 6;
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeBloodyScrubTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  // Dirty ragged gray-beige patient shirt/trousers matching zombie reference
  ctx.fillStyle = '#6b675c';
  ctx.fillRect(0, 0, 256, 256);
  // Cloth grime weave
  ctx.fillStyle = 'rgba(28,24,20,0.18)';
  for (let y = 0; y < 256; y += 6) {
    ctx.fillRect(0, y, 256, 2);
  }
  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(92,8,10,0.56)' : 'rgba(28,24,18,0.42)';
    ctx.beginPath();
    ctx.ellipse(
      Math.random() * 256,
      Math.random() * 256,
      6 + Math.random() * 24,
      10 + Math.random() * 34,
      Math.random() * Math.PI,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  // Exposed raw rib/wound tears
  ctx.strokeStyle = '#3d0405';
  ctx.lineWidth = 4;
  for (let t = 0; t < 6; t++) {
    const ty = 48 + Math.random() * 160;
    ctx.beginPath();
    ctx.moveTo(40 + Math.random() * 60, ty);
    ctx.lineTo(130 + Math.random() * 80, ty + (Math.random() - 0.5) * 28);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeCrackedPorcelainTexture(withFace = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#c2b39c';
  ctx.fillRect(0, 0, 256, 256);
  // Subtle aged grime mottling
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(84,72,58,0.16)' : 'rgba(230,218,198,0.16)';
    ctx.beginPath();
    ctx.arc(Math.random() * 256, Math.random() * 256, 8 + Math.random() * 24, 0, Math.PI * 2);
    ctx.fill();
  }
  // Hairline porcelain fractures
  ctx.strokeStyle = 'rgba(26,22,18,0.72)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 18; i++) {
    let x = Math.random() * 256;
    let y = Math.random() * 256;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const segs = 3 + Math.floor(Math.random() * 4);
    for (let s = 0; s < segs; s++) {
      x += (Math.random() - 0.5) * 44;
      y += (Math.random() - 0.5) * 44;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  if (withFace) {
    // Deep hollow black empty eye sockets
    ctx.fillStyle = '#090807';
    ctx.beginPath();
    ctx.ellipse(92, 108, 22, 16, -0.05, 0, Math.PI * 2);
    ctx.ellipse(164, 108, 22, 16, 0.05, 0, Math.PI * 2);
    ctx.fill();
    // Soft rim shadowing around empty sockets
    ctx.strokeStyle = 'rgba(42,32,26,0.5)';
    ctx.lineWidth = 4;
    ctx.stroke();
    // Subtle nose shadow
    ctx.fillStyle = 'rgba(72,58,46,0.45)';
    ctx.beginPath();
    ctx.ellipse(128, 138, 9, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    // Rose-gray carved mannequin lips
    ctx.fillStyle = '#734f4d';
    ctx.beginPath();
    ctx.ellipse(128, 174, 24, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2d1c1a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(106, 174);
    ctx.lineTo(150, 174);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeHospitalGownTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#9c9282';
  ctx.fillRect(0, 0, 256, 256);
  // Dirty vertical folds & worn fabric
  for (let x = 0; x < 256; x += 18) {
    ctx.fillStyle = 'rgba(48,42,34,0.16)';
    ctx.fillRect(x, 0, 7, 256);
  }
  // Filth & blood stains on hospital patient gown
  for (let i = 0; i < 42; i++) {
    ctx.fillStyle = i % 3 === 0 ? 'rgba(98,16,16,0.44)' : 'rgba(54,46,36,0.34)';
    ctx.beginPath();
    ctx.ellipse(
      Math.random() * 256,
      Math.random() * 256,
      6 + Math.random() * 22,
      10 + Math.random() * 28,
      Math.random() * Math.PI,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  // Torn frayed bottom hem marks
  ctx.fillStyle = '#3c342b';
  for (let x = 0; x < 256; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, 256);
    ctx.lineTo(x + 8, 232 + Math.random() * 14);
    ctx.lineTo(x + 16, 256);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeBacteriaSkinTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, 256, 256);
  // Wet sinewy dark striations
  for (let i = 0; i < 900; i++) {
    ctx.strokeStyle = i % 4 === 0 ? 'rgba(48,48,54,0.34)' : 'rgba(22,22,26,0.42)';
    ctx.lineWidth = 1 + Math.random() * 1.6;
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + 6, y + 12, x - 6, y + 24, x + (Math.random() - 0.5) * 10, y + 36);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function makeClownFaceTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#d4cbc0';
  ctx.fillRect(0, 0, 256, 256);
  // Cracked dirty greasepaint
  ctx.strokeStyle = 'rgba(34,28,24,0.42)';
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 32; i++) {
    ctx.beginPath();
    const sx = Math.random() * 256;
    const sy = Math.random() * 256;
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + (Math.random() - 0.5) * 52, sy + (Math.random() - 0.5) * 52);
    ctx.stroke();
  }
  // Vertical teal/blue faded streaks across eyes (exact reference match!)
  ctx.fillStyle = 'rgba(34,94,116,0.72)';
  for (const ex of [88, 168]) {
    ctx.beginPath();
    ctx.moveTo(ex - 16, 48);
    ctx.lineTo(ex + 16, 48);
    ctx.lineTo(ex + 12, 152);
    ctx.lineTo(ex, 166);
    ctx.lineTo(ex - 12, 152);
    ctx.closePath();
    ctx.fill();
  }
  // Dark sunken eye rings
  ctx.fillStyle = '#0d0d10';
  ctx.beginPath();
  ctx.ellipse(88, 102, 22, 20, -0.1, 0, Math.PI * 2);
  ctx.ellipse(168, 102, 22, 20, 0.1, 0, Math.PI * 2);
  ctx.fill();
  // Menacing pale yellow pupils
  ctx.fillStyle = '#d8b44c';
  ctx.beginPath();
  ctx.arc(88, 102, 6, 0, Math.PI * 2);
  ctx.arc(168, 102, 6, 0, Math.PI * 2);
  ctx.fill();
  // Wide sinister smeared crimson grin
  ctx.strokeStyle = '#7e0708';
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(128, 138, 68, 0.18, Math.PI - 0.18);
  ctx.stroke();
  ctx.fillStyle = '#1f0304';
  ctx.beginPath();
  ctx.ellipse(128, 178, 56, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  // Sharp yellowed jagged teeth
  ctx.fillStyle = '#cfc199';
  for (let i = 0; i < 10; i++) {
    const tx = 76 + i * 11;
    ctx.beginPath();
    ctx.moveTo(tx, 164);
    ctx.lineTo(tx + 5, 180);
    ctx.lineTo(tx + 10, 164);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeClownJumpsuitTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  // Weathered mustard yellow clown jumpsuit base
  ctx.fillStyle = '#9c864e';
  ctx.fillRect(0, 0, 256, 256);
  // Faded red, teal-blue, and muted green polka dots
  const dotColors = ['#7c2620', '#2c4e5c', '#3c563a'];
  let idx = 0;
  for (let gy = 20; gy < 256; gy += 36) {
    const rowShift = ((gy / 36) | 0) % 2 === 0 ? 0 : 18;
    for (let gx = 16; gx < 256; gx += 36) {
      ctx.fillStyle = dotColors[idx % dotColors.length];
      ctx.beginPath();
      ctx.arc(gx + rowShift, gy, 9.5, 0, Math.PI * 2);
      ctx.fill();
      idx++;
    }
  }
  // Stitched dark fabric patches
  ctx.fillStyle = '#4c463e';
  ctx.fillRect(28, 72, 42, 34);
  ctx.fillRect(168, 164, 48, 40);
  ctx.strokeStyle = '#1e1812';
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 72, 42, 34);
  ctx.strokeRect(168, 164, 48, 40);
  // Grime & dried blood stains
  for (let i = 0; i < 48; i++) {
    ctx.fillStyle = i % 3 === 0 ? 'rgba(84,12,12,0.42)' : 'rgba(28,22,14,0.34)';
    ctx.beginPath();
    ctx.ellipse(
      Math.random() * 256,
      Math.random() * 256,
      10 + Math.random() * 24,
      8 + Math.random() * 22,
      Math.random() * Math.PI,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function makeRottenWoodTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2d2118';
  ctx.fillRect(0, 0, 256, 256);
  for (let p = 0; p < 5; p++) {
    const y = p * 51;
    ctx.fillStyle = p % 2 === 0 ? '#3a291c' : '#312318';
    ctx.fillRect(0, y + 2, 256, 46);
    ctx.strokeStyle = '#140d09';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  // Dark cracks & damp mold
  ctx.strokeStyle = '#0e0a07';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(40, 22);
  ctx.lineTo(132, 128);
  ctx.lineTo(190, 220);
  ctx.moveTo(132, 128);
  ctx.lineTo(75, 210);
  ctx.stroke();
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
 * Huge Terrifying Black Gorilla Boss (~4.0m scale) — thick coarse bloody fur, muscular chest/abs,
 * heavy brow over glowing red eyes, fang-bared roaring snout, bloody knuckles. ZERO BoxGeometry!
 */
export function createGorillaBossModel(): GorillaBossModel {
  const group = new THREE.Group();
  const torso = new THREE.Group();
  torso.position.y = 1.24;
  group.add(torso);

  const furTex = makeGorillaBloodFurTexture('#0d0d10', '#24252a', false);
  const furBump = makeGorillaBloodFurTexture('#808080', '#e4e4e4', true);
  const furMat = new THREE.MeshStandardMaterial({
    color: 0x1a1a1f,
    map: furTex,
    bumpMap: furBump,
    bumpScale: 0.11,
    roughness: 0.96,
    metalness: 0.03,
  });
  const ridgeFurMat = new THREE.MeshStandardMaterial({
    color: 0x2c2d34,
    map: furTex,
    bumpMap: furBump,
    bumpScale: 0.09,
    roughness: 0.94,
    metalness: 0.04,
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x1c1718, roughness: 0.68, metalness: 0.05 });
  const bloodMat = new THREE.MeshStandardMaterial({ color: 0x5c0c0e, roughness: 0.42, metalness: 0.08 });
  const fangMat = new THREE.MeshStandardMaterial({ color: 0xe6dac2, roughness: 0.34 });
  const gumMat = new THREE.MeshStandardMaterial({ color: 0x6c1416, roughness: 0.48 });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xff2810,
    emissive: 0xff1600,
    emissiveIntensity: 3.4,
  });

  const geos: THREE.BufferGeometry[] = [];
  // Broad hunched abdomen + segmented muscular abs
  const bellyGeo = new THREE.SphereGeometry(0.66, 12, 10);
  const belly = new THREE.Mesh(bellyGeo, furMat);
  belly.scale.set(1.12, 1.06, 0.94);
  belly.position.set(0, 0.24, 0.06);
  torso.add(belly);

  const abGeo = new THREE.SphereGeometry(0.14, 8, 6);
  for (let row = 0; row < 2; row++) {
    for (const sx of [-0.15, 0.15]) {
      const ab = new THREE.Mesh(abGeo, skinMat);
      ab.scale.set(1.1, 0.72, 0.55);
      ab.position.set(sx, 0.36 - row * 0.19, 0.64);
      torso.add(ab);
    }
  }

  // Massive barrel chest & scarred muscular pecs
  const chestGeo = new THREE.SphereGeometry(0.78, 14, 12);
  const chest = new THREE.Mesh(chestGeo, furMat);
  chest.scale.set(1.3, 1.06, 0.94);
  chest.position.set(0, 0.74, 0.14);
  torso.add(chest);

  const pecGeo = new THREE.SphereGeometry(0.37, 10, 8);
  for (const sx of [-0.36, 0.36]) {
    const pec = new THREE.Mesh(pecGeo, skinMat);
    pec.scale.set(1.16, 0.84, 0.58);
    pec.position.set(sx, 0.74, 0.71);
    torso.add(pec);
  }
  const slashGeo = new THREE.CapsuleGeometry(0.032, 0.32, 3, 6);
  const slash = new THREE.Mesh(slashGeo, bloodMat);
  slash.position.set(0.28, 0.8, 0.84);
  slash.rotation.z = 0.65;
  torso.add(slash);

  // Thick hunched trapezius back ridge & furry mane tufts
  const hunchGeo = new THREE.SphereGeometry(0.72, 12, 10);
  const hunch = new THREE.Mesh(hunchGeo, ridgeFurMat);
  hunch.scale.set(1.34, 0.9, 0.98);
  hunch.position.set(0, 1.16, -0.22);
  torso.add(hunch);

  const tuftGeo = new THREE.ConeGeometry(0.18, 0.38, 6);
  for (const [tx, ty, tz, rz] of [
    [0, 1.56, 0.02, 0],
    [-0.22, 1.48, -0.1, 0.35],
    [0.22, 1.48, -0.1, -0.35],
    [-0.86, 1.18, -0.02, 0.78],
    [0.86, 1.18, -0.02, -0.78],
  ]) {
    const tf = new THREE.Mesh(tuftGeo, furMat);
    tf.position.set(tx, ty, tz);
    tf.rotation.z = rz;
    torso.add(tf);
  }

  // Sculpted gorilla head with overhanging brow ridge, flared snout & roaring jaw
  const head = new THREE.Group();
  head.position.set(0, 1.32, 0.48);
  torso.add(head);
  const skullGeo = new THREE.SphereGeometry(0.42, 12, 12);
  const skull = new THREE.Mesh(skullGeo, furMat);
  skull.scale.set(0.98, 1.18, 1.06);
  head.add(skull);

  const earGeo = new THREE.SphereGeometry(0.085, 6, 6);
  for (const sx of [-0.38, 0.38]) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.scale.set(0.55, 1.0, 0.8);
    ear.position.set(sx, 0.04, 0.02);
    head.add(ear);
  }

  const browGeo = new THREE.CapsuleGeometry(0.1, 0.48, 4, 8);
  const brow = new THREE.Mesh(browGeo, skinMat);
  brow.rotation.z = Math.PI / 2;
  brow.position.set(0, 0.16, 0.36);
  head.add(brow);

  const eyeGeo = new THREE.SphereGeometry(0.056, 8, 8);
  for (const sx of [-0.145, 0.145]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(sx, 0.06, 0.38);
    head.add(eye);
  }

  const snoutGeo = new THREE.SphereGeometry(0.24, 10, 8);
  const snout = new THREE.Mesh(snoutGeo, skinMat);
  snout.scale.set(1.2, 0.72, 1.04);
  snout.position.set(0, -0.04, 0.37);
  head.add(snout);

  const jawGeo = new THREE.SphereGeometry(0.23, 10, 8);
  const jaw = new THREE.Mesh(jawGeo, skinMat);
  jaw.scale.set(1.08, 0.68, 1.16);
  jaw.position.set(0, -0.24, 0.35);
  jaw.rotation.x = 0.25;
  head.add(jaw);

  const gumGeo = new THREE.CylinderGeometry(0.15, 0.14, 0.07, 8);
  const gum = new THREE.Mesh(gumGeo, gumMat);
  gum.position.set(0, 0.05, 0.1);
  jaw.add(gum);

  const fangGeo = new THREE.ConeGeometry(0.032, 0.155, 6);
  for (const fx of [-0.125, -0.045, 0.045, 0.125]) {
    const f = new THREE.Mesh(fangGeo, fangMat);
    f.position.set(fx, 0.095, 0.17);
    jaw.add(f);
    const uf = new THREE.Mesh(fangGeo, fangMat);
    uf.rotation.x = Math.PI;
    uf.position.set(fx, -0.11, 0.48);
    head.add(uf);
  }

  // Thick muscular shoulders, curved arms, bloody knuckles & fingers
  const deltGeo = new THREE.SphereGeometry(0.38, 10, 8);
  const armUpperGeo = new THREE.CapsuleGeometry(0.25, 0.88, 5, 10);
  const forearmGeo = new THREE.CapsuleGeometry(0.22, 0.72, 5, 10);
  const fistGeo = new THREE.SphereGeometry(0.26, 8, 8);
  const digitGeo = new THREE.CapsuleGeometry(0.048, 0.16, 3, 6);

  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 1.04, 1.02, 0.1);
    const delt = new THREE.Mesh(deltGeo, furMat);
    arm.add(delt);
    const upper = new THREE.Mesh(armUpperGeo, furMat);
    upper.position.set(side * 0.08, -0.52, 0.06);
    upper.rotation.z = side * -0.12;
    arm.add(upper);
    const fore = new THREE.Mesh(forearmGeo, furMat);
    fore.position.set(side * 0.12, -1.16, 0.18);
    fore.rotation.x = -0.3;
    arm.add(fore);
    const fist = new THREE.Mesh(fistGeo, bloodMat);
    fist.scale.set(1.08, 0.82, 1.18);
    fist.position.set(side * 0.12, -1.56, 0.3);
    arm.add(fist);
    for (let d = -1.5; d <= 1.5; d += 1) {
      const dg = new THREE.Mesh(digitGeo, skinMat);
      dg.position.set(side * 0.12 + d * 0.08, -1.72, 0.38);
      dg.rotation.x = -0.25;
      arm.add(dg);
    }
    torso.add(arm);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  const legGeo = new THREE.CapsuleGeometry(0.26, 0.72, 5, 10);
  const footGeo = new THREE.SphereGeometry(0.25, 8, 6);
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.5, 1.06, -0.02);
    const lMesh = new THREE.Mesh(legGeo, furMat);
    lMesh.position.y = -0.52;
    leg.add(lMesh);
    const foot = new THREE.Mesh(footGeo, skinMat);
    foot.scale.set(1.12, 0.5, 1.5);
    foot.position.set(0, -0.96, 0.18);
    leg.add(foot);
    group.add(leg);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  geos.push(
    bellyGeo, abGeo, chestGeo, pecGeo, slashGeo, hunchGeo, tuftGeo,
    skullGeo, earGeo, browGeo, eyeGeo, snoutGeo, jawGeo, gumGeo, fangGeo,
    deltGeo, armUpperGeo, forearmGeo, fistGeo, digitGeo, legGeo, footGeo,
  );
  return {
    group, torso, head, jaw, leftArm, rightArm, leftLeg, rightLeg, furMat, eyeMat,
    dispose: () => {
      for (const g of geos) g.dispose();
      furTex.dispose();
      furBump.dispose();
      furMat.dispose();
      ridgeFurMat.dispose();
      skinMat.dispose();
      bloodMat.dispose();
      fangMat.dispose();
      gumMat.dispose();
      eyeMat.dispose();
    },
  };
}

/**
 * Realistic Emaciated Zombie (~1.85m hunched posture) — sunken milky eyes, screaming bloody jaw,
 * ripped dirty gray-beige shirt, exposed bony knees/bloodied bare feet, curved ExtrudeGeometry cleaver!
 * ZERO BoxGeometry.
 */
export function createZombieModel(): ZombieModel {
  const group = new THREE.Group();
  const torso = new THREE.Group();
  torso.position.y = 0.92;
  group.add(torso);
  group.scale.setScalar(1.06);

  const faceTex = makeZombieFaceTexture();
  const scrubTex = makeBloodyScrubTexture();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x7b786c, roughness: 0.86, metalness: 0.04 });
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.82, metalness: 0.03 });
  const bloodMat = new THREE.MeshStandardMaterial({ color: 0x62080a, roughness: 0.42, metalness: 0.08 });
  const scrubMat = new THREE.MeshStandardMaterial({ map: scrubTex, roughness: 0.94, metalness: 0.02 });
  const teethMat = new THREE.MeshStandardMaterial({ color: 0xdcccb0, roughness: 0.48 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0xd8dfd4, emissive: 0x555e50, emissiveIntensity: 0.8 });
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x8e969a, roughness: 0.3, metalness: 0.86 });

  const geos: THREE.BufferGeometry[] = [];
  // Gaunt hunched ribcage + rounded spine
  const chestGeo = new THREE.CapsuleGeometry(0.19, 0.36, 6, 10);
  const chest = new THREE.Mesh(chestGeo, scrubMat);
  chest.scale.set(1.12, 1.0, 0.68);
  chest.position.set(0, 0.36, 0.04);
  chest.rotation.x = 0.18;
  torso.add(chest);

  const waistGeo = new THREE.CapsuleGeometry(0.15, 0.18, 4, 8);
  const waist = new THREE.Mesh(waistGeo, skinMat);
  waist.scale.set(1.0, 1.0, 0.72);
  waist.position.set(0, 0.12, 0);
  torso.add(waist);

  const woundGeo = new THREE.SphereGeometry(0.085, 8, 6);
  const chestWound = new THREE.Mesh(woundGeo, bloodMat);
  chestWound.scale.set(1.3, 0.7, 0.45);
  chestWound.position.set(-0.04, 0.38, 0.17);
  torso.add(chestWound);

  // Gaunt skull-like head angled forward
  const head = new THREE.Group();
  head.position.set(0, 0.78, 0.12);
  torso.add(head);
  const neckGeo = new THREE.CylinderGeometry(0.056, 0.068, 0.16, 8);
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.set(0, -0.1, -0.02);
  head.add(neck);

  const headGeo = new THREE.SphereGeometry(0.165, 12, 10);
  const headMesh = new THREE.Mesh(headGeo, faceMat);
  headMesh.scale.set(0.84, 1.18, 0.96);
  headMesh.rotation.y = -Math.PI / 2;
  head.add(headMesh);

  const jawGeo = new THREE.SphereGeometry(0.095, 8, 6);
  const lowerJaw = new THREE.Mesh(jawGeo, skinMat);
  lowerJaw.scale.set(0.9, 0.72, 0.95);
  lowerJaw.position.set(0, -0.125, 0.065);
  lowerJaw.rotation.x = 0.42;
  head.add(lowerJaw);

  const eyeGeo = new THREE.SphereGeometry(0.022, 8, 8);
  for (const sx of [-0.05, 0.05]) {
    const e = new THREE.Mesh(eyeGeo, eyeMat);
    e.position.set(sx, 0.025, 0.145);
    head.add(e);
  }
  const toothGeo = new THREE.ConeGeometry(0.012, 0.032, 5);
  for (let i = 0; i < 6; i++) {
    const t = new THREE.Mesh(toothGeo, teethMat);
    t.rotation.x = Math.PI;
    t.position.set(-0.055 + i * 0.022, -0.072, 0.148);
    head.add(t);
  }

  // Thin gaunt arms + splayed clawing hands
  const upperArmGeo = new THREE.CapsuleGeometry(0.052, 0.34, 4, 8);
  const foreArmGeo = new THREE.CapsuleGeometry(0.044, 0.34, 4, 8);
  const palmGeo = new THREE.SphereGeometry(0.052, 6, 6);
  const fingerGeo = new THREE.CapsuleGeometry(0.012, 0.085, 3, 5);
  const sleeveGeo = new THREE.CylinderGeometry(0.078, 0.062, 0.24, 8);

  const buildArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.26, 0.56, 0.06);
    const sleeve = new THREE.Mesh(sleeveGeo, scrubMat);
    sleeve.position.y = -0.1;
    arm.add(sleeve);
    const upper = new THREE.Mesh(upperArmGeo, skinMat);
    upper.position.y = -0.22;
    arm.add(upper);
    const fore = new THREE.Mesh(foreArmGeo, skinMat);
    fore.position.set(0, -0.52, 0.08);
    fore.rotation.x = -0.35;
    arm.add(fore);
    const palm = new THREE.Mesh(palmGeo, bloodMat);
    palm.scale.set(0.85, 1.15, 0.6);
    palm.position.set(0, -0.72, 0.16);
    arm.add(palm);
    for (let f = -1.5; f <= 1.5; f += 1) {
      const fg = new THREE.Mesh(fingerGeo, skinMat);
      fg.position.set(f * 0.024, -0.8, 0.18);
      fg.rotation.x = -0.45;
      arm.add(fg);
    }
    torso.add(arm);
    return arm;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Curved butcher cleaver via ExtrudeGeometry (zero BoxGeometry!)
  const knifeHandleGeo = new THREE.CylinderGeometry(0.02, 0.022, 0.15, 8);
  const kh = new THREE.Mesh(knifeHandleGeo, bloodMat);
  kh.position.set(0, -0.72, 0.18);
  kh.rotation.x = Math.PI / 2;
  rightArm.add(kh);
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, -0.022);
  bladeShape.lineTo(0.36, -0.038);
  bladeShape.quadraticCurveTo(0.44, -0.01, 0.42, 0.056);
  bladeShape.lineTo(0, 0.044);
  bladeShape.closePath();
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.012, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 1 });
  bladeGeo.rotateY(-Math.PI / 2);
  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  blade.position.set(0.006, -0.72, 0.24);
  rightArm.add(blade);
  const tipGeo = new THREE.SphereGeometry(0.042, 6, 6);
  const tipBlood = new THREE.Mesh(tipGeo, bloodMat);
  tipBlood.scale.set(0.35, 1.0, 1.5);
  tipBlood.position.set(0, -0.71, 0.59);
  rightArm.add(tipBlood);

  // Torn trousers exposing bony knees & bare bloodied feet
  const thighGeo = new THREE.CapsuleGeometry(0.068, 0.34, 4, 8);
  const kneeGeo = new THREE.SphereGeometry(0.058, 6, 6);
  const shinGeo = new THREE.CapsuleGeometry(0.048, 0.32, 4, 8);
  const footGeo = new THREE.SphereGeometry(0.058, 6, 6);
  const buildLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.12, 0.88, 0);
    const thigh = new THREE.Mesh(thighGeo, scrubMat);
    thigh.position.y = -0.2;
    leg.add(thigh);
    const knee = new THREE.Mesh(kneeGeo, skinMat);
    knee.position.set(0, -0.42, 0.02);
    leg.add(knee);
    const shin = new THREE.Mesh(shinGeo, skinMat);
    shin.position.y = -0.64;
    leg.add(shin);
    const foot = new THREE.Mesh(footGeo, bloodMat);
    foot.scale.set(0.88, 0.55, 1.75);
    foot.position.set(0, -0.84, 0.06);
    leg.add(foot);
    group.add(leg);
    return leg;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  geos.push(
    chestGeo, waistGeo, woundGeo, neckGeo, headGeo, jawGeo, eyeGeo, toothGeo,
    upperArmGeo, foreArmGeo, palmGeo, fingerGeo, sleeveGeo,
    knifeHandleGeo, bladeGeo, tipGeo, thighGeo, kneeGeo, shinGeo, footGeo,
  );
  return {
    group, torso, head, leftArm, rightArm, leftLeg, rightLeg, eyeMat,
    dispose: () => {
      for (const g of geos) g.dispose();
      faceTex.dispose();
      scrubTex.dispose();
      skinMat.dispose();
      faceMat.dispose();
      bloodMat.dispose();
      scrubMat.dispose();
      teethMat.dispose();
      eyeMat.dispose();
      bladeMat.dispose();
    },
  };
}

/**
 * Cursed Spectral Hospital Ghost (~1.85m) matching reference sheet: translucent pale tattered gown,
 * flowing dark wispy hair, gaunt hollow glowing white eyes, bare floating feet & trailing mist.
 * ZERO BoxGeometry!
 */
export function createGhostModel(): GhostModel {
  const group = new THREE.Group();
  const shroudMat = new THREE.MeshStandardMaterial({
    color: 0xd0d8da,
    emissive: 0x3e5662,
    emissiveIntensity: 0.85,
    transparent: true,
    opacity: 0.62,
    roughness: 0.88,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x161a1f,
    transparent: true,
    opacity: 0.78,
    roughness: 0.92,
    depthWrite: false,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    color: 0xbac6ca,
    emissive: 0x2c424c,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.72,
    roughness: 0.82,
    depthWrite: false,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xe6f8ff });

  // Floating tattered spectral gown
  const gownGeo = new THREE.CylinderGeometry(0.19, 0.36, 1.18, 12, 1, true);
  const gown = new THREE.Mesh(gownGeo, shroudMat);
  gown.position.y = 0.96;
  group.add(gown);

  // Subtle trailing spectral mist skirt & bare floating feet
  const mistGeo = new THREE.ConeGeometry(0.42, 0.56, 10, 1, true);
  const mist = new THREE.Mesh(mistGeo, shroudMat);
  mist.position.y = 0.36;
  group.add(mist);

  const torsoGeo = new THREE.CapsuleGeometry(0.145, 0.44, 4, 10);
  const torso = new THREE.Mesh(torsoGeo, faceMat);
  torso.scale.set(1.06, 1.0, 0.72);
  torso.position.y = 1.24;
  group.add(torso);

  // Gaunt pale head, hollow glowing spectral eyes, flowing dark hair drapes
  const headGeo = new THREE.SphereGeometry(0.155, 12, 10);
  const head = new THREE.Mesh(headGeo, faceMat);
  head.scale.set(0.84, 1.18, 0.92);
  head.position.set(0, 1.72, 0.04);
  group.add(head);

  const hairGeo = new THREE.SphereGeometry(0.168, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65);
  const hairCap = new THREE.Mesh(hairGeo, hairMat);
  hairCap.position.set(0, 1.75, -0.02);
  group.add(hairCap);
  const drapeGeo = new THREE.CapsuleGeometry(0.068, 0.42, 3, 6);
  for (const sx of [-0.14, 0.14]) {
    const hd = new THREE.Mesh(drapeGeo, hairMat);
    hd.position.set(sx, 1.56, -0.04);
    hd.rotation.z = sx * -0.4;
    group.add(hd);
  }

  const socketGeo = new THREE.SphereGeometry(0.026, 6, 6);
  const eL = new THREE.Mesh(socketGeo, eyeMat);
  eL.position.set(-0.048, 1.73, 0.168);
  group.add(eL);
  const eR = new THREE.Mesh(socketGeo, eyeMat);
  eR.position.set(0.048, 1.73, 0.168);
  group.add(eR);

  // Thin floating clawing arms
  const armGeo = new THREE.CapsuleGeometry(0.044, 0.56, 3, 7);
  const leftArm = new THREE.Mesh(armGeo, faceMat);
  leftArm.position.set(-0.27, 1.38, 0.22);
  leftArm.rotation.x = -0.95;
  group.add(leftArm);
  const rightArm = new THREE.Mesh(armGeo, faceMat);
  rightArm.position.set(0.27, 1.38, 0.22);
  rightArm.rotation.x = -0.95;
  group.add(rightArm);

  return {
    group, leftArm, rightArm, shroudMat,
    dispose: () => {
      gownGeo.dispose();
      mistGeo.dispose();
      torsoGeo.dispose();
      headGeo.dispose();
      hairGeo.dispose();
      drapeGeo.dispose();
      socketGeo.dispose();
      armGeo.dispose();
      shroudMat.dispose();
      hairMat.dispose();
      faceMat.dispose();
      eyeMat.dispose();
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

  // Slumped organic corpse sitting in wheelchair (zero BoxGeometry!)
  const torsoGeo = new THREE.CapsuleGeometry(0.16, 0.34, 5, 10);
  const corpseTorso = new THREE.Mesh(torsoGeo, gownMat);
  corpseTorso.scale.set(1.12, 1.0, 0.72);
  corpseTorso.position.set(0, 0.78, -0.02);
  corpseTorso.rotation.x = 0.22;
  group.add(corpseTorso);
  const bloodGeo = new THREE.SphereGeometry(0.11, 8, 6);
  const stain = new THREE.Mesh(bloodGeo, bloodMat);
  stain.scale.set(1.0, 0.9, 0.45);
  stain.position.set(0, 0.8, 0.11);
  group.add(stain);
  const headGeo = new THREE.SphereGeometry(0.145, 10, 8);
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
 * Instanced Small Bat Swarm (22 organic scalloped-wing bats in ONE draw call for zero mobile lag!).
 * ZERO BoxGeometry.
 */
export function createBatSwarm(id: string, floorIdx: number, triggerX: number, triggerZ: number, baseY: number): BatSwarmEntity {
  const count = 22;
  const batShape = new THREE.Shape();
  // Organic scalloped bat silhouette matching reference wingspan (~0.35m)
  batShape.moveTo(0, 0.045);
  batShape.lineTo(0.035, 0.068);
  batShape.lineTo(0.05, 0.03);
  batShape.quadraticCurveTo(0.11, 0.095, 0.21, 0.04);
  batShape.quadraticCurveTo(0.16, -0.025, 0.115, -0.01);
  batShape.quadraticCurveTo(0.08, -0.05, 0.04, -0.025);
  batShape.lineTo(0, -0.055);
  batShape.lineTo(-0.04, -0.025);
  batShape.quadraticCurveTo(-0.08, -0.05, -0.115, -0.01);
  batShape.quadraticCurveTo(-0.16, -0.025, -0.21, 0.04);
  batShape.quadraticCurveTo(-0.11, 0.095, -0.05, 0.03);
  batShape.lineTo(-0.035, 0.068);
  batShape.closePath();
  const wingGeo = new THREE.ExtrudeGeometry(batShape, { depth: 0.012, bevelEnabled: false });
  wingGeo.rotateX(Math.PI / 2);
  const batMat = new THREE.MeshBasicMaterial({ color: 0x161214, side: THREE.DoubleSide });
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
 * Haunted Cracked Porcelain Medical Mannequin (~1.80m) with ball-joints, empty hollow black sockets,
 * and filthy torn hospital patient gown (open tie-back split). ZERO BoxGeometry!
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
  const bodyTex = makeCrackedPorcelainTexture(false);
  const faceTex = makeCrackedPorcelainTexture(true);
  const gownTex = makeHospitalGownTexture();

  const bodyMat = new THREE.MeshStandardMaterial({ map: bodyTex, roughness: 0.72, metalness: 0.05 });
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.68, metalness: 0.05 });
  const gownMat = new THREE.MeshStandardMaterial({
    map: gownTex,
    roughness: 0.94,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const jointMat = new THREE.MeshStandardMaterial({ color: 0x26211c, roughness: 0.7, metalness: 0.22 });
  const socketMat = new THREE.MeshBasicMaterial({ color: 0x050404 });
  const geos: THREE.BufferGeometry[] = [];

  // Core inner mannequin torso visible through the open tie-back gown split
  const innerTorsoGeo = new THREE.CapsuleGeometry(0.13, 0.42, 5, 10);
  const innerTorso = new THREE.Mesh(innerTorsoGeo, bodyMat);
  innerTorso.scale.set(1.06, 1.0, 0.76);
  innerTorso.position.y = 1.18;
  group.add(innerTorso);

  // Torn hospital patient gown (front & open back skirt via curved CylinderGeometry arc)
  const gownGeo = new THREE.CylinderGeometry(0.19, 0.26, 0.74, 14, 1, true, 0.28, Math.PI * 1.82);
  const gown = new THREE.Mesh(gownGeo, gownMat);
  gown.rotation.y = Math.PI;
  gown.position.y = 1.12;
  group.add(gown);

  // Gown shoulder cap + rear tie strings
  const capGeo = new THREE.SphereGeometry(0.19, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.46);
  const cap = new THREE.Mesh(capGeo, gownMat);
  cap.scale.set(1.16, 0.7, 0.85);
  cap.position.y = 1.44;
  group.add(cap);

  const tieGeo = new THREE.TorusGeometry(0.055, 0.01, 5, 10);
  const tieTop = new THREE.Mesh(tieGeo, gownMat);
  tieTop.position.set(0, 1.42, -0.17);
  group.add(tieTop);
  const tieMid = new THREE.Mesh(tieGeo, gownMat);
  tieMid.position.set(0, 1.14, -0.2);
  group.add(tieMid);

  // Neck joint + cracked porcelain sculpted head
  const neckJointGeo = new THREE.SphereGeometry(0.052, 8, 8);
  const neckJoint = new THREE.Mesh(neckJointGeo, jointMat);
  neckJoint.position.y = 1.54;
  group.add(neckJoint);

  const headGeo = new THREE.SphereGeometry(0.128, 12, 10);
  const head = new THREE.Mesh(headGeo, faceMat);
  head.scale.set(0.86, 1.18, 0.94);
  head.rotation.y = -Math.PI / 2;
  head.position.y = 1.68;
  group.add(head);

  const eyeSocketGeo = new THREE.SphereGeometry(0.025, 8, 8);
  for (const sx of [-0.042, 0.042]) {
    const s = new THREE.Mesh(eyeSocketGeo, socketMat);
    s.scale.set(1.15, 0.8, 0.45);
    s.position.set(sx, 1.69, 0.112);
    group.add(s);
  }

  // Articulated jointed arms with torn short sleeves
  const jointGeo = new THREE.SphereGeometry(0.042, 8, 8);
  const sleeveGeo = new THREE.CylinderGeometry(0.068, 0.08, 0.22, 10, 1, true);
  const segGeo = new THREE.CapsuleGeometry(0.036, 0.23, 3, 8);
  const handGeo = new THREE.SphereGeometry(0.042, 6, 6);

  const buildArm = (sx: number, rotX: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(sx * 0.22, 1.46, 0);
    const sh = new THREE.Mesh(jointGeo, jointMat);
    pivot.add(sh);
    const sl = new THREE.Mesh(sleeveGeo, gownMat);
    sl.position.y = -0.09;
    pivot.add(sl);
    const upper = new THREE.Mesh(segGeo, bodyMat);
    upper.position.y = -0.18;
    pivot.add(upper);
    const elbow = new THREE.Mesh(jointGeo, jointMat);
    elbow.scale.setScalar(0.85);
    elbow.position.y = -0.34;
    pivot.add(elbow);
    const fore = new THREE.Mesh(segGeo, bodyMat);
    fore.position.y = -0.5;
    pivot.add(fore);
    const wrist = new THREE.Mesh(jointGeo, jointMat);
    wrist.scale.setScalar(0.65);
    wrist.position.y = -0.65;
    pivot.add(wrist);
    const hand = new THREE.Mesh(handGeo, bodyMat);
    hand.scale.set(0.75, 1.25, 0.52);
    hand.position.y = -0.72;
    pivot.add(hand);
    pivot.rotation.x = rotX;
    group.add(pivot);
    return pivot;
  };
  const leftArm = buildArm(-1, -0.38);
  const rightArm = buildArm(1, -1.05);

  // Articulated porcelain legs with visible knee & ankle joints + bare mannequin feet
  const thighGeo = new THREE.CapsuleGeometry(0.058, 0.34, 4, 8);
  const shinGeo = new THREE.CapsuleGeometry(0.046, 0.34, 4, 8);
  const footGeo = new THREE.SphereGeometry(0.052, 6, 6);
  for (const sx of [-0.1, 0.1]) {
    const leg = new THREE.Group();
    leg.position.set(sx, 0.86, 0);
    const th = new THREE.Mesh(thighGeo, bodyMat);
    th.position.y = -0.22;
    leg.add(th);
    const kn = new THREE.Mesh(jointGeo, jointMat);
    kn.position.y = -0.44;
    leg.add(kn);
    const sn = new THREE.Mesh(shinGeo, bodyMat);
    sn.position.y = -0.66;
    leg.add(sn);
    const ak = new THREE.Mesh(jointGeo, jointMat);
    ak.scale.setScalar(0.72);
    ak.position.y = -0.82;
    leg.add(ak);
    const ft = new THREE.Mesh(footGeo, bodyMat);
    ft.scale.set(0.85, 0.45, 1.75);
    ft.position.set(0, -0.85, 0.06);
    leg.add(ft);
    group.add(leg);
  }

  geos.push(
    innerTorsoGeo, gownGeo, capGeo, tieGeo, neckJointGeo, headGeo, eyeSocketGeo,
    jointGeo, sleeveGeo, segGeo, handGeo, thighGeo, shinGeo, footGeo,
  );
  group.position.set(x, -floorIdx * 4.0, z);
  return {
    id, floorIdx, roomMinX, roomMaxX, roomMinZ, roomMaxZ, x, z, yaw: 0,
    frozen: false, stepTimer: 0, attackCooldown: 0, group, leftArm, rightArm,
    dispose: () => {
      for (const g of geos) g.dispose();
      bodyTex.dispose();
      faceTex.dispose();
      gownTex.dispose();
      bodyMat.dispose();
      faceMat.dispose();
      gownMat.dispose();
      jointMat.dispose();
      socketMat.dispose();
    },
  };
}

// =========================================================================
// PHASE 3: BACKROOMS BACTERIA, DISTORTED CLOWN, MIMIC SHADOW, WRISTWATCH,
// TRIPWIRE ALARM BELLS, ROTTEN FLOORS, HAUNTED MIRRORS & DOOR BARRICADES
// =========================================================================

export interface BackroomsEntityModel {
  group: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  dispose: () => void;
}

/**
 * Tall Slender Black Backrooms "Bacteria" Entity (~3.20m height) — visible spine vertebrae & ribcage,
 * glossy dark organic tendrils, gaunt skull head with hollow sockets & jagged maw, impossibly long clawed arms.
 * ZERO BoxGeometry.
 */
export function createBackroomsBacteriaModel(): BackroomsEntityModel {
  const group = new THREE.Group();
  const skinTex = makeBacteriaSkinTexture();
  const mat = new THREE.MeshStandardMaterial({
    color: 0x0b0b0e,
    map: skinTex,
    roughness: 0.46,
    metalness: 0.16,
  });
  const tendrilMat = new THREE.MeshStandardMaterial({ color: 0x050507, roughness: 0.36, metalness: 0.22 });
  const socketMat = new THREE.MeshBasicMaterial({ color: 0x010101 });
  const geos: THREE.BufferGeometry[] = [];

  // Slender hunched torso & protruding spinal vertebrae
  const pelvisGeo = new THREE.SphereGeometry(0.13, 8, 6);
  const pelvis = new THREE.Mesh(pelvisGeo, mat);
  pelvis.scale.set(1.05, 0.85, 0.72);
  pelvis.position.set(0, 1.48, -0.02);
  group.add(pelvis);

  const spineGeo = new THREE.CapsuleGeometry(0.056, 1.12, 4, 8);
  const spine = new THREE.Mesh(spineGeo, mat);
  spine.position.set(0, 2.08, 0.04);
  spine.rotation.x = 0.16;
  group.add(spine);

  const vertGeo = new THREE.SphereGeometry(0.042, 6, 5);
  for (let i = 0; i < 8; i++) {
    const v = new THREE.Mesh(vertGeo, tendrilMat);
    v.scale.set(0.85, 0.72, 1.25);
    v.position.set(0, 1.66 + i * 0.125, -0.05 + i * 0.015);
    group.add(v);
  }

  // Thin organic ribcage arcs wrapping tight to gaunt chest
  const ribGeo = new THREE.TorusGeometry(0.175, 0.022, 5, 10, Math.PI * 1.45);
  for (let i = 0; i < 5; i++) {
    const r = new THREE.Mesh(ribGeo, mat);
    const s = 0.78 + Math.sin((i / 4) * Math.PI * 0.8) * 0.32;
    r.scale.set(s, s * 0.72, 1.0);
    r.position.set(0, 1.88 + i * 0.145, 0.08 + i * 0.015);
    r.rotation.set(Math.PI * 0.48, 0, Math.PI * 0.78);
    group.add(r);
  }

  // Wet curling tendrils branching off shoulders, hips & back
  const tendrilGeos: THREE.TubeGeometry[] = [];
  for (const sx of [-1, 1]) {
    const curve1 = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.18, 2.52, -0.02),
      new THREE.Vector3(sx * 0.34, 2.66, -0.14),
      new THREE.Vector3(sx * 0.28, 2.86, -0.06),
      new THREE.Vector3(sx * 0.42, 2.94, 0.08),
    ]);
    const t1 = new THREE.TubeGeometry(curve1, 10, 0.014, 5, false);
    group.add(new THREE.Mesh(t1, tendrilMat));
    tendrilGeos.push(t1);

    const curve2 = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.24, 2.38, -0.05),
      new THREE.Vector3(sx * 0.4, 2.15, -0.18),
      new THREE.Vector3(sx * 0.32, 1.9, -0.12),
    ]);
    const t2 = new THREE.TubeGeometry(curve2, 8, 0.012, 5, false);
    group.add(new THREE.Mesh(t2, tendrilMat));
    tendrilGeos.push(t2);
  }

  // Gaunt black skull head with deep hollow eye sockets & jagged dark maw
  const head = new THREE.Group();
  head.position.set(0, 2.88, 0.14);
  group.add(head);
  const craniumGeo = new THREE.SphereGeometry(0.15, 10, 10);
  const cranium = new THREE.Mesh(craniumGeo, mat);
  cranium.scale.set(0.76, 1.38, 0.92);
  head.add(cranium);

  const socketGeo = new THREE.SphereGeometry(0.036, 7, 7);
  for (const sx of [-0.048, 0.048]) {
    const s = new THREE.Mesh(socketGeo, socketMat);
    s.scale.set(1.0, 1.15, 0.65);
    s.position.set(sx, 0.03, 0.12);
    head.add(s);
  }
  const jawGeo = new THREE.SphereGeometry(0.082, 8, 6);
  const jaw = new THREE.Mesh(jawGeo, mat);
  jaw.scale.set(0.78, 1.0, 0.85);
  jaw.position.set(0, -0.12, 0.06);
  head.add(jaw);
  const mawGeo = new THREE.SphereGeometry(0.048, 6, 6);
  const maw = new THREE.Mesh(mawGeo, socketMat);
  maw.scale.set(0.95, 1.25, 0.55);
  maw.position.set(0, -0.115, 0.125);
  head.add(maw);

  // Impossibly long thin arms reaching past knees with splayed elongated claws
  const armUpperGeo = new THREE.CapsuleGeometry(0.036, 0.62, 3, 7);
  const armForeGeo = new THREE.CapsuleGeometry(0.028, 0.72, 3, 7);
  const clawGeo = new THREE.ConeGeometry(0.012, 0.24, 5);
  const buildArm = (sx: number) => {
    const arm = new THREE.Group();
    arm.position.set(sx * 0.24, 2.52, 0.04);
    const u = new THREE.Mesh(armUpperGeo, mat);
    u.position.set(sx * 0.04, -0.34, 0.02);
    u.rotation.z = sx * -0.1;
    arm.add(u);
    const f = new THREE.Mesh(armForeGeo, mat);
    f.position.set(sx * 0.09, -0.96, 0.08);
    f.rotation.x = -0.18;
    arm.add(f);
    for (let c = -1.5; c <= 1.5; c += 1) {
      const cl = new THREE.Mesh(clawGeo, tendrilMat);
      cl.position.set(sx * 0.09 + c * 0.024, -1.42, 0.12);
      cl.rotation.x = Math.PI + 0.22;
      cl.rotation.z = c * 0.18;
      arm.add(cl);
    }
    group.add(arm);
    return arm;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Crooked slender legs (~1.45m height)
  const legUpperGeo = new THREE.CapsuleGeometry(0.046, 0.68, 3, 7);
  const legLowerGeo = new THREE.CapsuleGeometry(0.034, 0.72, 3, 7);
  const footGeo = new THREE.SphereGeometry(0.056, 6, 6);
  const buildLeg = (sx: number) => {
    const leg = new THREE.Group();
    leg.position.set(sx * 0.115, 1.46, -0.02);
    const u = new THREE.Mesh(legUpperGeo, mat);
    u.position.set(0, -0.36, 0.04);
    u.rotation.x = -0.16;
    leg.add(u);
    const l = new THREE.Mesh(legLowerGeo, mat);
    l.position.set(0, -1.02, -0.02);
    l.rotation.x = 0.14;
    leg.add(l);
    const ft = new THREE.Mesh(footGeo, mat);
    ft.scale.set(0.85, 0.45, 2.0);
    ft.position.set(0, -1.42, 0.06);
    leg.add(ft);
    group.add(leg);
    return leg;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  geos.push(
    pelvisGeo, spineGeo, vertGeo, ribGeo, ...tendrilGeos,
    craniumGeo, socketGeo, jawGeo, mawGeo,
    armUpperGeo, armForeGeo, clawGeo, legUpperGeo, legLowerGeo, footGeo,
  );
  return {
    group, head, leftArm, rightArm, leftLeg, rightLeg,
    dispose: () => {
      for (const g of geos) g.dispose();
      skinTex.dispose();
      mat.dispose();
      tendrilMat.dispose();
      socketMat.dispose();
    },
  };
}

/**
 * The Twisted Clown (~2.10m lanky posture) — mustard polka-dot jumpsuit with stitched patches,
 * dirty cream pleated ruffle collar/cuffs, 3 pom-poms, teal eye streaks, fiery rust-orange side tufts,
 * oversized brown leather clown boots. ZERO BoxGeometry!
 */
export function createDistortedClownModel(): BackroomsEntityModel {
  const group = new THREE.Group();
  const faceTex = makeClownFaceTexture();
  const suitTex = makeClownJumpsuitTexture();

  const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.72, metalness: 0.02 });
  const suitMat = new THREE.MeshStandardMaterial({ map: suitTex, roughness: 0.92, metalness: 0.02 });
  const ruffMat = new THREE.MeshStandardMaterial({ color: 0xb6a992, roughness: 0.9 });
  const pomMat = new THREE.MeshStandardMaterial({ color: 0x625a4c, roughness: 0.96 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x923018, roughness: 0.95 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0x9a0e0e, roughness: 0.34 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc2b8ae, roughness: 0.8 });
  const bloodMat = new THREE.MeshStandardMaterial({ color: 0x640c0c, roughness: 0.44 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x3b2419, roughness: 0.76, metalness: 0.08 });
  const geos: THREE.BufferGeometry[] = [];

  // Slightly hunched lanky torso in polka-dot jumpsuit
  const torsoGeo = new THREE.CapsuleGeometry(0.24, 0.56, 5, 12);
  const torso = new THREE.Mesh(torsoGeo, suitMat);
  torso.scale.set(1.06, 1.0, 0.76);
  torso.position.set(0, 1.24, 0.02);
  torso.rotation.x = 0.08;
  group.add(torso);

  // 3 fuzzy pom-pom chest buttons
  const pomGeo = new THREE.SphereGeometry(0.056, 8, 8);
  for (let i = 0; i < 3; i++) {
    const pm = new THREE.Mesh(pomGeo, pomMat);
    pm.position.set(0, 1.48 - i * 0.2, 0.2);
    group.add(pm);
  }

  // Huge pleated dirty cream ruffle collar
  const ruffGeo = new THREE.TorusGeometry(0.22, 0.072, 7, 16);
  const ruff = new THREE.Mesh(ruffGeo, ruffMat);
  ruff.rotation.x = Math.PI / 2;
  ruff.position.set(0, 1.66, 0.04);
  group.add(ruff);
  const pleatGeo = new THREE.SphereGeometry(0.068, 6, 6);
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2;
    const pl = new THREE.Mesh(pleatGeo, ruffMat);
    pl.position.set(Math.cos(ang) * 0.24, 1.66, 0.04 + Math.sin(ang) * 0.22);
    group.add(pl);
  }

  // Bald cracked head, fiery rust-orange side hair tufts & small top tuft, big red nose
  const head = new THREE.Group();
  head.position.set(0, 1.9, 0.06);
  group.add(head);
  const headGeo = new THREE.SphereGeometry(0.185, 12, 12);
  const hm = new THREE.Mesh(headGeo, faceMat);
  hm.scale.set(0.9, 1.18, 0.96);
  hm.rotation.y = -Math.PI / 2;
  head.add(hm);
  const noseGeo = new THREE.SphereGeometry(0.042, 8, 8);
  const nose = new THREE.Mesh(noseGeo, noseMat);
  nose.position.set(0, 0.005, 0.18);
  head.add(nose);
  const tuftGeo = new THREE.ConeGeometry(0.095, 0.2, 7);
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 2; k++) {
      const tf = new THREE.Mesh(tuftGeo, hairMat);
      tf.position.set(sx * 0.2, 0.05 + k * 0.08, -0.02 - k * 0.04);
      tf.rotation.z = sx * (-1.35 + k * 0.25);
      head.add(tf);
    }
  }
  const topTuft = new THREE.Mesh(tuftGeo, hairMat);
  topTuft.scale.set(0.65, 0.85, 0.65);
  topTuft.position.set(0, 0.24, -0.01);
  head.add(topTuft);

  // Arms with ruffle cuffs & pale bloody gnarled hands
  const sleeveGeo = new THREE.CapsuleGeometry(0.082, 0.56, 4, 8);
  const cuffGeo = new THREE.TorusGeometry(0.072, 0.026, 6, 10);
  const handGeo = new THREE.SphereGeometry(0.06, 7, 7);
  const fingerGeo = new THREE.CapsuleGeometry(0.015, 0.09, 3, 5);
  const buildArm = (sx: number) => {
    const arm = new THREE.Group();
    arm.position.set(sx * 0.3, 1.56, 0.02);
    const sl = new THREE.Mesh(sleeveGeo, suitMat);
    sl.position.y = -0.32;
    arm.add(sl);
    const cf = new THREE.Mesh(cuffGeo, ruffMat);
    cf.rotation.x = Math.PI / 2;
    cf.position.y = -0.62;
    arm.add(cf);
    const hn = new THREE.Mesh(handGeo, bloodMat);
    hn.scale.set(0.9, 1.15, 0.65);
    hn.position.set(0, -0.71, 0.02);
    arm.add(hn);
    for (let f = -1.5; f <= 1.5; f += 1) {
      const fg = new THREE.Mesh(fingerGeo, skinMat);
      fg.position.set(f * 0.028, -0.79, 0.04);
      arm.add(fg);
    }
    group.add(arm);
    return arm;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Polka-dot legs with torn bloody knee patch, ankle ruffle cuffs & oversized brown clown boots
  const legGeo = new THREE.CapsuleGeometry(0.096, 0.64, 4, 8);
  const kneeTearGeo = new THREE.SphereGeometry(0.065, 6, 6);
  const ankleCuffGeo = new THREE.TorusGeometry(0.085, 0.028, 6, 10);
  const bootGeo = new THREE.SphereGeometry(0.115, 8, 7);
  const buildLeg = (sx: number) => {
    const leg = new THREE.Group();
    leg.position.set(sx * 0.145, 0.88, 0);
    const lg = new THREE.Mesh(legGeo, suitMat);
    lg.position.y = -0.38;
    leg.add(lg);
    const kn = new THREE.Mesh(kneeTearGeo, bloodMat);
    kn.scale.set(0.85, 1.0, 0.45);
    kn.position.set(0, -0.38, 0.08);
    leg.add(kn);
    const ac = new THREE.Mesh(ankleCuffGeo, ruffMat);
    ac.rotation.x = Math.PI / 2;
    ac.position.y = -0.72;
    leg.add(ac);
    const bt = new THREE.Mesh(bootGeo, bootMat);
    bt.scale.set(0.95, 0.66, 2.05);
    bt.position.set(0, -0.82, 0.13);
    leg.add(bt);
    group.add(leg);
    return leg;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  geos.push(
    torsoGeo, pomGeo, ruffGeo, pleatGeo, headGeo, noseGeo, tuftGeo,
    sleeveGeo, cuffGeo, handGeo, fingerGeo, legGeo, kneeTearGeo, ankleCuffGeo, bootGeo,
  );
  return {
    group, head, leftArm, rightArm, leftLeg, rightLeg,
    dispose: () => {
      for (const g of geos) g.dispose();
      faceTex.dispose();
      suitTex.dispose();
      faceMat.dispose();
      suitMat.dispose();
      ruffMat.dispose();
      pomMat.dispose();
      hairMat.dispose();
      noseMat.dispose();
      skinMat.dispose();
      bloodMat.dispose();
      bootMat.dispose();
    },
  };
}

export interface MimicShadowModel {
  group: THREE.Group;
  floorShadow: THREE.Mesh;
  wallShadow: THREE.Mesh;
  ceilShadow: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  dispose: () => void;
}

/**
 * Unkillable Mimic Shadow: flat smoky silhouette hugging walls, ceiling, and floor
 * with trailing wisps, clawed fingers, glowing pale pinprick eyes, and sinister grin!
 */
export function createMimicShadowModel(): MimicShadowModel {
  const group = new THREE.Group();
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  // Soft smoky outer halo
  const grad = ctx.createRadialGradient(128, 128, 14, 128, 128, 118);
  grad.addColorStop(0, 'rgba(5,5,8,0.88)');
  grad.addColorStop(0.55, 'rgba(5,5,8,0.34)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Smoky humanoid silhouette with hunched shoulders & trailing wisps
  ctx.fillStyle = 'rgba(4,4,6,0.94)';
  ctx.beginPath();
  ctx.ellipse(128, 62, 24, 30, 0.08, 0, Math.PI * 2);
  ctx.fill();
  // Torso
  ctx.beginPath();
  ctx.moveTo(92, 96);
  ctx.quadraticCurveTo(128, 82, 164, 96);
  ctx.lineTo(152, 168);
  ctx.lineTo(104, 168);
  ctx.closePath();
  ctx.fill();
  // Reaching spindly arms with clawed fingers
  ctx.strokeStyle = 'rgba(4,4,6,0.94)';
  ctx.lineCap = 'round';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(96, 102);
  ctx.quadraticCurveTo(64, 134, 42, 178);
  ctx.moveTo(160, 102);
  ctx.quadraticCurveTo(192, 128, 214, 166);
  ctx.stroke();
  ctx.lineWidth = 4;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(42, 178);
    ctx.lineTo(20 + i * 10, 198 + (i % 2) * 8);
    ctx.moveTo(214, 166);
    ctx.lineTo(234 - i * 8, 188 + (i % 2) * 8);
    ctx.stroke();
  }
  // Slender legs
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(114, 166);
  ctx.lineTo(96, 238);
  ctx.moveTo(142, 166);
  ctx.lineTo(158, 238);
  ctx.stroke();

  // Eerie pale glowing pinprick eyes
  ctx.fillStyle = 'rgba(235,240,235,0.96)';
  ctx.shadowColor = 'rgba(220,235,245,0.9)';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(118, 58, 4.2, 0, Math.PI * 2);
  ctx.arc(138, 58, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Faint jagged sinister grin
  ctx.strokeStyle = 'rgba(210,218,215,0.75)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(114, 74);
  ctx.quadraticCurveTo(128, 86, 144, 74);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const pGeo = new THREE.PlaneGeometry(1.75, 2.35);
  const floorShadow = new THREE.Mesh(pGeo, mat);
  floorShadow.rotation.x = -Math.PI / 2;
  floorShadow.position.y = 0.03;
  group.add(floorShadow);

  const wallShadow = new THREE.Mesh(pGeo, mat);
  wallShadow.position.set(0, 1.45, -1.85);
  group.add(wallShadow);

  const ceilShadow = new THREE.Mesh(pGeo, mat);
  ceilShadow.rotation.x = Math.PI / 2;
  ceilShadow.position.y = 3.02;
  group.add(ceilShadow);

  return {
    group, floorShadow, wallShadow, ceilShadow, mat,
    dispose: () => {
      pGeo.dispose();
      tex.dispose();
      mat.dispose();
    },
  };
}

export interface WristwatchRig {
  group: THREE.Group;
  updateCountdown: (secondsLeft: number) => void;
  dispose: () => void;
}

/**
 * 3D Mechanical Wristwatch mounted to player forearm (raises smoothly while held!).
 */
export function createWristwatchViewmodel(): WristwatchRig {
  const group = new THREE.Group();
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb68d70, roughness: 0.72 });
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x2c3638, roughness: 0.9 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x8e959a, roughness: 0.3, metalness: 0.88 });
  const strapMat = new THREE.MeshStandardMaterial({ color: 0x1b1614, roughness: 0.85 });
  const dialMat = new THREE.MeshBasicMaterial({ map: tex });

  const armGeo = new THREE.CapsuleGeometry(0.038, 0.24, 4, 8);
  const arm = new THREE.Mesh(armGeo, skinMat);
  arm.rotation.z = Math.PI / 2;
  arm.position.set(0.02, -0.02, 0);
  group.add(arm);

  const sleeveGeo = new THREE.CylinderGeometry(0.048, 0.05, 0.14, 10);
  const sleeve = new THREE.Mesh(sleeveGeo, sleeveMat);
  sleeve.rotation.z = Math.PI / 2;
  sleeve.position.set(-0.14, -0.02, 0);
  group.add(sleeve);

  const strapGeo = new THREE.TorusGeometry(0.042, 0.012, 6, 14);
  const strap = new THREE.Mesh(strapGeo, strapMat);
  strap.rotation.y = Math.PI / 2;
  strap.position.set(0.04, -0.02, 0);
  group.add(strap);

  const bezelGeo = new THREE.CylinderGeometry(0.038, 0.038, 0.016, 18);
  const bezel = new THREE.Mesh(bezelGeo, steelMat);
  bezel.position.set(0.04, 0.025, 0.008);
  bezel.rotation.x = 0.28;
  group.add(bezel);

  const dialGeo = new THREE.CircleGeometry(0.032, 20);
  const dial = new THREE.Mesh(dialGeo, dialMat);
  dial.position.set(0.04, 0.034, 0.01);
  dial.rotation.x = -Math.PI / 2 + 0.28;
  group.add(dial);

  let lastSec = -1;
  const updateCountdown = (secondsLeft: number) => {
    const s = Math.max(0, Math.floor(secondsLeft));
    if (s === lastSec) return;
    lastSec = s;
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    ctx.fillStyle = '#0e1314';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = s < 300 ? '#ff4a3a' : '#8fd2be';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(128, 128, 112, 0, Math.PI * 2);
    ctx.stroke();
    // Tick marks
    ctx.strokeStyle = '#c8d6d0';
    ctx.lineWidth = 4;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86);
      ctx.lineTo(128 + Math.cos(a) * 102, 128 + Math.sin(a) * 102);
      ctx.stroke();
    }
    ctx.fillStyle = s < 300 ? '#ff6454' : '#e4efe8';
    ctx.font = 'bold 58px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${mm}:${ss}`, 128, 126);
    ctx.fillStyle = '#7b918a';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('STATUE', 128, 174);
    tex.needsUpdate = true;
  };
  updateCountdown(ZOMBIE_TIMER_SECONDS);

  return {
    group,
    updateCountdown,
    dispose: () => {
      armGeo.dispose(); sleeveGeo.dispose(); strapGeo.dispose(); bezelGeo.dispose(); dialGeo.dispose();
      skinMat.dispose(); sleeveMat.dispose(); steelMat.dispose(); strapMat.dispose(); dialMat.dispose();
      tex.dispose();
    },
  };
}

export interface TripwireBellEntity {
  id: string;
  floorIdx: number;
  x: number;
  z: number;
  spanZ: number;
  armed: boolean;
  group: THREE.Group;
  wireMesh: THREE.Mesh;
  bellMesh: THREE.Mesh;
  hitMesh: THREE.Mesh;
  dispose: () => void;
}

export function createTripwireBell(id: string, floorIdx: number, x: number, z: number, spanZ = 2.6): TripwireBellEntity {
  const group = new THREE.Group();
  const wireMat = new THREE.MeshStandardMaterial({ color: 0xbcb092, roughness: 0.35, metalness: 0.72, emissive: 0x3b2c12, emissiveIntensity: 0.35 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xdfbe5c, roughness: 0.25, metalness: 0.9 });
  const wireGeo = new THREE.CylinderGeometry(0.008, 0.008, spanZ, 5);
  const wireMesh = new THREE.Mesh(wireGeo, wireMat);
  wireMesh.rotation.x = Math.PI / 2;
  wireMesh.position.y = 0.28;
  group.add(wireMesh);

  const bellGeo = new THREE.ConeGeometry(0.075, 0.14, 8);
  const bellMesh = new THREE.Mesh(bellGeo, brassMat);
  bellMesh.position.set(0, 0.34, spanZ * 0.45);
  group.add(bellMesh);

  const hitGeo = new THREE.BoxGeometry(0.65, 0.85, spanZ);
  const hitMesh = new THREE.Mesh(hitGeo, new THREE.MeshBasicMaterial({ visible: false }));
  hitMesh.position.y = 0.4;
  group.add(hitMesh);

  group.position.set(x, -floorIdx * 4.0, z);
  return {
    id, floorIdx, x, z, spanZ, armed: true, group, wireMesh, bellMesh, hitMesh,
    dispose: () => {
      wireGeo.dispose(); bellGeo.dispose(); hitGeo.dispose();
      wireMat.dispose(); brassMat.dispose();
      (hitMesh.material as THREE.Material).dispose();
    },
  };
}

export interface RottenFloorEntity {
  id: string;
  floorIdx: number;
  targetFloorIdx: number;
  x: number;
  z: number;
  radius: number;
  collapsed: boolean;
  group: THREE.Group;
  plankMesh: THREE.Mesh;
  holeMesh: THREE.Mesh;
  dispose: () => void;
}

export function createRottenFloorPatch(id: string, floorIdx: number, targetFloorIdx: number, x: number, z: number): RottenFloorEntity {
  const group = new THREE.Group();
  const woodTex = makeRottenWoodTexture();
  const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.94 });
  const holeMat = new THREE.MeshBasicMaterial({ color: 0x030304 });

  const pGeo = new THREE.BoxGeometry(1.75, 0.05, 1.75);
  const plankMesh = new THREE.Mesh(pGeo, woodMat);
  plankMesh.position.y = 0.025;
  group.add(plankMesh);

  const hGeo = new THREE.PlaneGeometry(1.68, 1.68);
  const holeMesh = new THREE.Mesh(hGeo, holeMat);
  holeMesh.rotation.x = -Math.PI / 2;
  holeMesh.position.y = 0.015;
  holeMesh.visible = false;
  group.add(holeMesh);

  group.position.set(x, -floorIdx * 4.0, z);
  return {
    id, floorIdx, targetFloorIdx, x, z, radius: 0.85, collapsed: false, group, plankMesh, holeMesh,
    dispose: () => {
      pGeo.dispose(); hGeo.dispose(); woodTex.dispose(); woodMat.dispose(); holeMat.dispose();
    },
  };
}

export interface HauntedMirrorEntity {
  id: string;
  floorIdx: number;
  x: number;
  z: number;
  scared: boolean;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  faceOverlay: THREE.Mesh;
  dispose: () => void;
}

export function createHauntedMirror(id: string, floorIdx: number, x: number, z: number, rotY: number): HauntedMirrorEntity {
  const group = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x26292c, roughness: 0.5, metalness: 0.72 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x627c84, roughness: 0.08, metalness: 0.88, clearcoat: 1.0, reflectivity: 0.95 });
  const spookMat = new THREE.MeshBasicMaterial({ color: 0xd9e8ee, transparent: true, opacity: 0, depthWrite: false });

  const frameGeo = new THREE.BoxGeometry(0.86, 1.06, 0.05);
  group.add(new THREE.Mesh(frameGeo, frameMat));
  const glassGeo = new THREE.PlaneGeometry(0.76, 0.96);
  const glass = new THREE.Mesh(glassGeo, glassMat);
  glass.position.z = 0.03;
  group.add(glass);

  const faceGeo = new THREE.CircleGeometry(0.24, 14);
  const faceOverlay = new THREE.Mesh(faceGeo, spookMat);
  faceOverlay.position.set(0, 0.06, 0.04);
  group.add(faceOverlay);

  const hitGeo = new THREE.BoxGeometry(0.95, 1.15, 0.25);
  const hitMesh = new THREE.Mesh(hitGeo, new THREE.MeshBasicMaterial({ visible: false }));
  hitMesh.position.z = 0.1;
  group.add(hitMesh);

  group.position.set(x, -floorIdx * 4.0 + 1.55, z);
  group.rotation.y = rotY;
  return {
    id, floorIdx, x, z, scared: false, group, hitMesh, faceOverlay,
    dispose: () => {
      frameGeo.dispose(); glassGeo.dispose(); faceGeo.dispose(); hitGeo.dispose();
      frameMat.dispose(); glassMat.dispose(); spookMat.dispose();
      (hitMesh.material as THREE.Material).dispose();
    },
  };
}

export function createRedFlashlightMesh(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x261214, roughness: 0.36, metalness: 0.82 });
  const lensMat = new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xd91010, emissiveIntensity: 1.8 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.28, 10), bodyMat);
  body.rotation.z = Math.PI / 2;
  body.position.y = 0.04;
  g.add(body);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.032, 0.08, 10), bodyMat);
  head.rotation.z = Math.PI / 2;
  head.position.set(0.15, 0.04, 0);
  g.add(head);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.04, 12), lensMat);
  lens.rotation.y = Math.PI / 2;
  lens.position.set(0.192, 0.04, 0);
  g.add(lens);
  const hit = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.28), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = 0.05;
  g.add(hit);
  return g;
}

export function createDoorBarricadeVisual(): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x5c3e24, roughness: 0.9 });
  const pGeo = new THREE.BoxGeometry(1.18, 0.14, 0.06);
  const p1 = new THREE.Mesh(pGeo, wood);
  p1.position.set(0, 0.92, 0.14);
  p1.rotation.z = 0.12;
  g.add(p1);
  const p2 = new THREE.Mesh(pGeo, wood);
  p2.position.set(0, 1.38, 0.14);
  p2.rotation.z = -0.09;
  g.add(p2);
  // Leaning wooden chair prop under handle
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.42), wood);
  seat.position.set(0, 0.48, 0.34);
  seat.rotation.x = -0.25;
  g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.05), wood);
  back.position.set(0, 0.72, 0.2);
  back.rotation.x = 0.18;
  g.add(back);
  g.visible = false;
  return g;
}

