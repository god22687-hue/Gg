import * as THREE from 'three';
import { PlayerPosePayload } from './multiplayer';
import { EmoteKind } from './types';

type SurvivorArchetypeId = 'daniel' | 'emily' | 'mark' | 'david' | 'sarah';

interface SurvivorArchetype {
  id: SurvivorArchetypeId;
  heightScale: number;
  widthScale: number;
  shoulderScale: number;
  hipScale: number;
  armThickness: number;
  legThickness: number;
  isFemale: boolean;
  skinHex: string;
  lipHex: string;
  hairHex: string;
  irisHex: string;
  browHex: string;
  shirtHex: string;
  jacketHex: string | null;
  jacketKind: 'hoodie_denim' | 'open_shirt' | 'burgundy_crop' | 'none';
  hasSleeves: 'rolled_jacket' | 'rolled_shirt' | 'none';
  pantsHex: string;
  bootHex: string;
  packHex: string;
  gloveHex: string | null;
  hasGlasses: boolean;
  hairStyle: 'messy_daniel' | 'ponytail' | 'fade_short' | 'parted_david';
  stubble: boolean;
  bloodIntensity: number;
  hasThighHolster: boolean;
  hasWatch: boolean;
  hasBeltPouches: boolean;
}

/**
 * Exact 5 survivor archetypes matched to the attached reference sheets:
 * 1: Daniel (1.80m, Average, torn charcoal hooded denim jacket, stained gray tee, dark torn jeans, olive pack)
 * 2: Emily  (1.65m, Athletic Slim, dark ponytail, torn charcoal tank, olive-brown torn cargo pants, thigh holster)
 * 3: Mark   (1.88m, Muscular Broad, short fade & beard, torn bloodied light-gray tank, dark cargo, olive-tan pack)
 * 4: David  (1.82m, Fit Slim, glasses, parted brown hair, torn slate-blue rolled shirt over gray tee, olive cargo)
 * 5: Sarah  (1.70m, Athletic Slim, ponytail, torn burgundy cropped hooded jacket over gray tank, dark olive cargo)
 */
const SURVIVOR_ARCHETYPES: SurvivorArchetype[] = [
  {
    id: 'daniel',
    heightScale: 1.0,
    widthScale: 1.0,
    shoulderScale: 1.04,
    hipScale: 0.96,
    armThickness: 1.0,
    legThickness: 1.0,
    isFemale: false,
    skinHex: '#cfa081',
    lipHex: '#945b52',
    hairHex: '#191412',
    irisHex: '#332924',
    browHex: '#1d1714',
    shirtHex: '#8d8681',
    jacketHex: '#343b43',
    jacketKind: 'hoodie_denim',
    hasSleeves: 'rolled_jacket',
    pantsHex: '#2b3139',
    bootHex: '#3d3026',
    packHex: '#4b4537',
    gloveHex: '#232325',
    hasGlasses: false,
    hairStyle: 'messy_daniel',
    stubble: true,
    bloodIntensity: 0.85,
    hasThighHolster: false,
    hasWatch: true,
    hasBeltPouches: true,
  },
  {
    id: 'emily',
    heightScale: 0.92,
    widthScale: 0.86,
    shoulderScale: 0.86,
    hipScale: 1.02,
    armThickness: 0.8,
    legThickness: 0.88,
    isFemale: true,
    skinHex: '#d5a88d',
    lipHex: '#a8645c',
    hairHex: '#291e18',
    irisHex: '#3a3028',
    browHex: '#2a1f18',
    shirtHex: '#35383c',
    jacketHex: null,
    jacketKind: 'none',
    hasSleeves: 'none',
    pantsHex: '#474337',
    bootHex: '#423328',
    packHex: '#3c3e36',
    gloveHex: '#222224',
    hasGlasses: false,
    hairStyle: 'ponytail',
    stubble: false,
    bloodIntensity: 0.72,
    hasThighHolster: true,
    hasWatch: true,
    hasBeltPouches: true,
  },
  {
    id: 'mark',
    heightScale: 1.045,
    widthScale: 1.15,
    shoulderScale: 1.24,
    hipScale: 1.0,
    armThickness: 1.28,
    legThickness: 1.16,
    isFemale: false,
    skinHex: '#6c4530',
    lipHex: '#59332a',
    hairHex: '#151211',
    irisHex: '#241c18',
    browHex: '#141110',
    shirtHex: '#96908a',
    jacketHex: null,
    jacketKind: 'none',
    hasSleeves: 'none',
    pantsHex: '#342f2a',
    bootHex: '#382b22',
    packHex: '#524b3c',
    gloveHex: '#242220',
    hasGlasses: false,
    hairStyle: 'fade_short',
    stubble: true,
    bloodIntensity: 0.95,
    hasThighHolster: false,
    hasWatch: true,
    hasBeltPouches: true,
  },
  {
    id: 'david',
    heightScale: 1.012,
    widthScale: 0.95,
    shoulderScale: 0.98,
    hipScale: 0.94,
    armThickness: 0.94,
    legThickness: 0.94,
    isFemale: false,
    skinHex: '#d3a588',
    lipHex: '#9a6056',
    hairHex: '#413025',
    irisHex: '#36413b',
    browHex: '#33241b',
    shirtHex: '#97918b',
    jacketHex: '#41505d',
    jacketKind: 'open_shirt',
    hasSleeves: 'rolled_shirt',
    pantsHex: '#4a4134',
    bootHex: '#423327',
    packHex: '#4c4537',
    gloveHex: null,
    hasGlasses: true,
    hairStyle: 'parted_david',
    stubble: false,
    bloodIntensity: 0.62,
    hasThighHolster: false,
    hasWatch: true,
    hasBeltPouches: false,
  },
  {
    id: 'sarah',
    heightScale: 0.945,
    widthScale: 0.87,
    shoulderScale: 0.89,
    hipScale: 1.01,
    armThickness: 0.82,
    legThickness: 0.89,
    isFemale: true,
    skinHex: '#d4a68b',
    lipHex: '#a36058',
    hairHex: '#2c201a',
    irisHex: '#3e3026',
    browHex: '#291e18',
    shirtHex: '#8f8882',
    jacketHex: '#632c33',
    jacketKind: 'burgundy_crop',
    hasSleeves: 'rolled_jacket',
    pantsHex: '#454038',
    bootHex: '#403126',
    packHex: '#2a2c2f',
    gloveHex: '#202022',
    hasGlasses: false,
    hairStyle: 'ponytail',
    stubble: false,
    bloodIntensity: 0.78,
    hasThighHolster: true,
    hasWatch: true,
    hasBeltPouches: true,
  },
];

/**
 * Deterministic PRNG so every survivor's procedural clothing wear/blood pattern stays consistent.
 */
function createSeededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Smoothly displaces a SphereGeometry into a sculpted organic human head
 * (cranium, fuller cheeks, subtle brow ridge, tapered chin & jawline, occipital back curve).
 */
function createSculptedHeadGeometry(isFemale: boolean): THREE.SphereGeometry {
  const geo = new THREE.SphereGeometry(0.112, 18, 16);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const nx = v.x / 0.112;
    const ny = v.y / 0.112; // -1 chin .. +1 crown
    const nz = v.z / 0.112; // +1 face .. -1 back

    // Natural elongated oval proportions
    let x = v.x * (isFemale ? 0.84 : 0.88);
    let y = v.y * 1.16;
    let z = v.z * 0.99;

    // Taper lower jaw & chin organically
    if (ny < 0) {
      const jawT = Math.abs(ny);
      const taper = 1.0 - jawT * (isFemale ? 0.36 : 0.28);
      x *= taper;
      if (nz > 0) {
        // Point chin slightly forward, soften jaw under ears
        z += Math.pow(jawT, 1.5) * 0.012 * Math.max(0, 1 - Math.abs(nx));
        // Slight hollow below cheekbones
        x *= 1.0 - jawT * 0.12 * Math.max(0, nz);
      } else {
        // Round back of skull / neck transition
        z *= 1.0 - jawT * 0.35;
      }
    } else {
      // Slight frontal cranium widening around temples & crown
      z *= 1.0 + ny * 0.04;
      if (nz < 0) {
        z -= Math.sin(ny * Math.PI * 0.8) * 0.012;
      }
    }

    // Cheekbone projection
    if (ny > -0.25 && ny < 0.22 && nz > 0.25) {
      const cheekMask = Math.exp(-Math.pow((ny + 0.03) / 0.16, 2)) * Math.exp(-Math.pow((Math.abs(nx) - 0.56) / 0.28, 2));
      z += cheekMask * 0.01;
      x += Math.sign(nx) * cheekMask * 0.008;
    }

    // Gentle brow ridge above eyes
    if (ny > 0.14 && ny < 0.36 && nz > 0.45) {
      const browMask = Math.exp(-Math.pow((ny - 0.24) / 0.09, 2)) * Math.max(0, 1 - Math.abs(nx) * 1.15);
      z += browMask * (isFemale ? 0.005 : 0.009);
    }

    // Subtle eye socket depression so eyeballs seat naturally inside face
    if (ny > 0.0 && ny < 0.22 && nz > 0.55) {
      const socketL = Math.exp(-Math.pow((nx + 0.36) / 0.2, 2) - Math.pow((ny - 0.11) / 0.09, 2));
      const socketR = Math.exp(-Math.pow((nx - 0.36) / 0.2, 2) - Math.pow((ny - 0.11) / 0.09, 2));
      z -= (socketL + socketR) * 0.011;
    }

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Smoothly contours a torso Capsule/Lathe silhouette for natural chest, waist taper, and back curve.
 */
function createOrganicTorsoGeometry(arch: SurvivorArchetype): THREE.LatheGeometry {
  const w = arch.widthScale;
  const f = arch.isFemale;
  const pts = [
    new THREE.Vector2(0.01, -0.02),
    new THREE.Vector2(0.125 * w, 0.0),
    new THREE.Vector2((f ? 0.115 : 0.132) * w, 0.11), // waist
    new THREE.Vector2((f ? 0.126 : 0.146) * w, 0.22), // lower ribcage
    new THREE.Vector2((f ? 0.15 : 0.168) * arch.shoulderScale, 0.34), // chest/bust
    new THREE.Vector2(0.172 * arch.shoulderScale, 0.43), // upper chest
    new THREE.Vector2(0.142 * arch.shoulderScale, 0.49), // trapezius
    new THREE.Vector2(0.072 * w, 0.515), // neck base
    new THREE.Vector2(0.01, 0.52),
  ];
  const geo = new THREE.LatheGeometry(pts, 16);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const yNorm = THREE.MathUtils.clamp(v.y / 0.52, 0, 1);
    const front = v.z > 0;
    // Slight anatomical flattening front-to-back and gentle spine curvature
    v.z *= f ? 0.72 : 0.74;
    if (front && yNorm > 0.5 && yNorm < 0.85) {
      const chestCurve = Math.sin(((yNorm - 0.5) / 0.35) * Math.PI);
      const sideMask = Math.exp(-Math.pow((Math.abs(v.x) - 0.068 * w) / 0.065, 2));
      v.z += chestCurve * (f ? 0.042 : 0.018 * arch.shoulderScale) * (0.45 + 0.55 * sideMask);
    }
    // Gentle forward shoulder slope / upper back rounding
    if (!front && yNorm > 0.55 && yNorm < 0.92) {
      v.z -= Math.sin(((yNorm - 0.55) / 0.37) * Math.PI) * 0.014;
    }
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Realistic Articulated 3D Human Survivor Avatar (Zero BoxGeometry!).
 * Built from smooth organic CapsuleGeometry, vertex-sculpted SphereGeometry,
 * contoured LatheGeometry, TorusGeometry, and CylinderGeometry matching the 5 reference sheets:
 * Daniel (1), Emily (2), Mark (3), David (4), Sarah (5).
 */
export class RemoteSurvivorAvatar {
  readonly id: string;
  readonly group = new THREE.Group();

  private readonly archetype: SurvivorArchetype;
  private readonly hipsPivot = new THREE.Group();
  private readonly torsoPivot = new THREE.Group();
  private readonly neckPivot = new THREE.Group();
  private readonly headGroup = new THREE.Group();

  private readonly leftShoulderPivot = new THREE.Group();
  private readonly leftElbowPivot = new THREE.Group();
  private readonly leftWristPivot = new THREE.Group();
  private readonly rightShoulderPivot = new THREE.Group();
  private readonly rightElbowPivot = new THREE.Group();
  private readonly rightWristPivot = new THREE.Group();

  private readonly leftHipPivot = new THREE.Group();
  private readonly leftKneePivot = new THREE.Group();
  private readonly rightHipPivot = new THREE.Group();
  private readonly rightKneePivot = new THREE.Group();

  private readonly flashlightSpot: THREE.SpotLight;
  private readonly flashlightTarget = new THREE.Object3D();
  private readonly beamMesh: THREE.Mesh;
  private readonly lensMat: THREE.MeshStandardMaterial;
  private readonly nameSprite: THREE.Sprite;
  private readonly reviveRing: THREE.Mesh;
  private readonly recallDeviceRig: THREE.Group;
  private readonly disposables: { dispose: () => void }[] = [];
  private readonly lodDetailParts: THREE.Object3D[] = [];

  private targetX = 0;
  private targetY = 0;
  private targetZ = 0;
  private targetYaw = 0;
  private targetPitch = 0;
  private prevYaw = 0;
  private floorIdx = 0;
  private crouching = false;
  private flashlightOn = false;
  private hiding = false;
  private downed = false;
  private downedLeft = 40;
  private carriedById: string | null = null;
  private ridingGurneyId: string | null = null;
  private ridingWheelchairId: string | null = null;
  private pushingWheelchairId: string | null = null;
  private holdingTableId: string | null = null;
  private boosted = false;
  private carryingRecallDevice = false;
  private activeEmote: EmoteKind | null = null;
  private emoteTimer = 0;
  private emoteTime = 0;
  private readonly memberName: string;
  private walkPhase = 0;
  private breathPhase = Math.random() * Math.PI * 2;
  private smoothSpeed = 0;
  private leftWristX = 0;
  private leftWristVelX = 0;
  private leftWristZ = 0;
  private leftWristVelZ = 0;
  private rightWristX = 0;
  private rightWristVelX = 0;
  private rightWristY = 0;
  private rightWristVelY = 0;
  private lodHigh = true;
  private fearLevel = 0;
  private readonly baseHipY: number;

  setFearLevel(level: number): void {
    this.fearLevel = THREE.MathUtils.clamp(level, 0, 1);
  }

  constructor(id: string, name: string, colorHex: string, slot = 1) {
    this.id = id;
    this.memberName = name;
    const archIdx = Math.max(0, (Math.abs(Math.floor(slot)) - 1) % SURVIVOR_ARCHETYPES.length);
    const arch = SURVIVOR_ARCHETYPES[archIdx];
    this.archetype = arch;

    const reg = <T extends { dispose: () => void }>(r: T): T => {
      this.disposables.push(r);
      return r;
    };

    const seed = archIdx * 97 + 13;
    const accent = new THREE.Color(colorHex);

    // Apply natural height ratio relative to Daniel (1.80m)
    this.group.scale.setScalar(arch.heightScale);
    this.baseHipY = 0.92;
    this.hipsPivot.position.set(0, this.baseHipY, 0);
    this.group.add(this.hipsPivot);

    // --- NON-PLASTIC PBR TEXTURES & MATERIALS ---
    const fabricBump = reg(createFabricBumpTexture());
    const skinBump = reg(createSkinBumpTexture());
    const shirtTex = reg(createWeatheredClothTexture(arch.shirtHex, seed + 1, arch.bloodIntensity, true));
    const pantsTex = reg(createWeatheredClothTexture(arch.pantsHex, seed + 5, arch.bloodIntensity * 0.8, false));
    const skinTex = reg(createNaturalSkinTexture(arch.skinHex, seed + 11, arch.bloodIntensity * 0.5, arch.stubble));
    const jacketTex = arch.jacketHex
      ? reg(createWeatheredClothTexture(arch.jacketHex, seed + 23, arch.bloodIntensity * 0.7, false))
      : null;

    const shirtMat = reg(
      new THREE.MeshStandardMaterial({
        map: shirtTex,
        bumpMap: fabricBump,
        bumpScale: 0.014,
        color: 0xffffff,
        roughness: 0.94,
        metalness: 0.0,
      }),
    );
    const jacketMat = jacketTex
      ? reg(
          new THREE.MeshStandardMaterial({
            map: jacketTex,
            bumpMap: fabricBump,
            bumpScale: 0.018,
            color: 0xffffff,
            roughness: 0.91,
            metalness: 0.0,
            side: THREE.DoubleSide,
          }),
        )
      : null;
    const tornTrimMat = reg(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(arch.jacketHex ?? arch.shirtHex).multiplyScalar(0.76),
        bumpMap: fabricBump,
        bumpScale: 0.02,
        roughness: 0.97,
        metalness: 0.0,
        side: THREE.DoubleSide,
      }),
    );
    const pantsMat = reg(
      new THREE.MeshStandardMaterial({
        map: pantsTex,
        bumpMap: fabricBump,
        bumpScale: 0.016,
        color: 0xffffff,
        roughness: 0.95,
        metalness: 0.0,
      }),
    );
    const skinMat = reg(
      new THREE.MeshStandardMaterial({
        map: skinTex,
        bumpMap: skinBump,
        bumpScale: 0.005,
        color: 0xffffff,
        roughness: 0.72,
        metalness: 0.0,
      }),
    );
    const faceSkinMat = reg(
      new THREE.MeshStandardMaterial({
        map: reg(createFaceSkinTexture(arch.skinHex, seed + 19, arch.stubble, arch.bloodIntensity * 0.5)),
        bumpMap: skinBump,
        bumpScale: 0.004,
        color: 0xffffff,
        roughness: 0.7,
        metalness: 0.0,
      }),
    );
    const lipMat = reg(
      new THREE.MeshStandardMaterial({
        color: arch.lipHex,
        roughness: 0.58,
        metalness: 0.0,
      }),
    );
    const mouthCreaseMat = reg(
      new THREE.MeshBasicMaterial({ color: 0x3b1f1c }),
    );
    const hairMat = reg(
      new THREE.MeshStandardMaterial({
        color: arch.hairHex,
        bumpMap: fabricBump,
        bumpScale: 0.008,
        roughness: 0.86,
        metalness: 0.02,
      }),
    );
    const browMat = reg(
      new THREE.MeshStandardMaterial({
        color: arch.browHex,
        roughness: 0.9,
        metalness: 0.0,
      }),
    );
    const bootMat = reg(
      new THREE.MeshStandardMaterial({
        color: arch.bootHex,
        bumpMap: fabricBump,
        bumpScale: 0.014,
        roughness: 0.78,
        metalness: 0.05,
      }),
    );
    const soleMat = reg(
      new THREE.MeshStandardMaterial({
        color: 0x241e19,
        roughness: 0.96,
        metalness: 0.0,
      }),
    );
    const packMat = reg(
      new THREE.MeshStandardMaterial({
        map: reg(createWeatheredClothTexture(arch.packHex, seed + 31, 0.25, false)),
        bumpMap: fabricBump,
        bumpScale: 0.018,
        color: 0xffffff,
        roughness: 0.92,
        metalness: 0.0,
      }),
    );
    const leatherMat = reg(
      new THREE.MeshStandardMaterial({
        color: 0x2f2620,
        roughness: 0.76,
        metalness: 0.04,
      }),
    );
    const gloveMat = arch.gloveHex
      ? reg(
          new THREE.MeshStandardMaterial({
            color: arch.gloveHex,
            roughness: 0.84,
            metalness: 0.02,
          }),
        )
      : null;
    const metalMat = reg(
      new THREE.MeshStandardMaterial({
        color: 0x8e989e,
        roughness: 0.34,
        metalness: 0.82,
      }),
    );
    const glassesFrameMat = reg(
      new THREE.MeshStandardMaterial({
        color: 0x1b1a1c,
        roughness: 0.38,
        metalness: 0.25,
      }),
    );
    const glassesLensMat = reg(
      new THREE.MeshStandardMaterial({
        color: 0xcfe0e6,
        roughness: 0.14,
        metalness: 0.1,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      }),
    );
    const scleraMat = reg(new THREE.MeshStandardMaterial({ color: 0xeae6e0, roughness: 0.28, metalness: 0.0 }));
    const irisMat = reg(new THREE.MeshBasicMaterial({ color: arch.irisHex }));
    const pupilMat = reg(new THREE.MeshBasicMaterial({ color: 0x0b0a0a }));
    const specDotMat = reg(new THREE.MeshBasicMaterial({ color: 0xffffff }));

    const w = arch.widthScale;
    const shW = arch.shoulderScale;
    const hW = arch.hipScale;

    // --- 1. PELVIS & HIPS (smooth contoured lathe) ---
    const pelvisPoints = [
      new THREE.Vector2(0.01, -0.095),
      new THREE.Vector2(0.132 * hW, -0.072),
      new THREE.Vector2(0.162 * hW, 0.0),
      new THREE.Vector2(0.145 * hW, 0.085),
      new THREE.Vector2(0.125 * w, 0.112),
      new THREE.Vector2(0.01, 0.112),
    ];
    const pelvis = new THREE.Mesh(reg(new THREE.LatheGeometry(pelvisPoints, 14)), pantsMat);
    pelvis.scale.set(1.06, 1.0, arch.isFemale ? 0.8 : 0.76);
    this.hipsPivot.add(pelvis);

    // Organic leather belt + rounded torus buckle
    const belt = new THREE.Mesh(
      reg(new THREE.TorusGeometry(0.145 * hW, 0.018, 6, 18)),
      leatherMat,
    );
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1.07, 0.78, 1.1);
    belt.position.set(0, 0.078, 0);
    this.hipsPivot.add(belt);

    const buckleLoop = new THREE.Mesh(
      reg(new THREE.TorusGeometry(0.022, 0.0055, 6, 12)),
      metalMat,
    );
    buckleLoop.scale.set(1.25, 0.86, 0.65);
    buckleLoop.position.set(0, 0.078, 0.118 * hW);
    this.hipsPivot.add(buckleLoop);
    this.lodDetailParts.push(buckleLoop);

    // Rounded tactical utility pouches on belt (zero BoxGeometry!)
    if (arch.hasBeltPouches) {
      const pouchGeo = reg(new THREE.CapsuleGeometry(0.032, 0.042, 4, 8));
      for (const sx of [-1, 1]) {
        const pouch = new THREE.Mesh(pouchGeo, packMat);
        pouch.scale.set(0.75, 1.0, 1.12);
        pouch.position.set(sx * 0.158 * hW, 0.052, 0.045);
        pouch.rotation.z = sx * -0.14;
        pouch.rotation.y = sx * 0.25;
        this.hipsPivot.add(pouch);
        this.lodDetailParts.push(pouch);
      }
    }

    // --- 2. TORSO / SPINE (sculpted organic chest, waist & back) ---
    this.torsoPivot.position.set(0, 0.08, 0);
    this.hipsPivot.add(this.torsoPivot);

    const torsoGeo = reg(createOrganicTorsoGeometry(arch));
    const torso = new THREE.Mesh(torsoGeo, shirtMat);
    this.torsoPivot.add(torso);

    // Optional layered open jacket / rolled button-up shirt panels around torso
    if (jacketMat && arch.jacketKind !== 'none') {
      const jacketTop = arch.jacketKind === 'burgundy_crop' ? 0.495 : 0.505;
      const jacketBot = arch.jacketKind === 'burgundy_crop' ? 0.08 : -0.04;
      const jacketHeight = jacketTop - jacketBot;
      const openArc = Math.PI * 1.62;
      const jacketShell = new THREE.Mesh(
        reg(new THREE.CylinderGeometry(0.168 * shW, 0.152 * w, jacketHeight, 14, 1, true, Math.PI * 0.19, openArc)),
        jacketMat,
      );
      jacketShell.scale.set(1.06, 1.0, 0.78);
      jacketShell.position.set(0, jacketBot + jacketHeight * 0.5, -0.008);
      this.torsoPivot.add(jacketShell);

      // Rounded jacket front lapel edges framing inner blood-stained t-shirt
      const lapelGeo = reg(new THREE.CapsuleGeometry(0.02, jacketHeight * 0.85, 4, 8));
      for (const sx of [-1, 1]) {
        const lapel = new THREE.Mesh(lapelGeo, jacketMat);
        lapel.position.set(sx * 0.072 * w, jacketBot + jacketHeight * 0.5, 0.118 * w);
        lapel.rotation.z = sx * 0.08;
        lapel.rotation.x = 0.04;
        this.torsoPivot.add(lapel);
      }

      // Hood bunched softly behind neck for Daniel & Sarah
      if (arch.jacketKind === 'hoodie_denim' || arch.jacketKind === 'burgundy_crop') {
        const hoodCollar = new THREE.Mesh(
          reg(new THREE.TorusGeometry(0.115 * w, 0.036, 6, 14, Math.PI * 1.35)),
          jacketMat,
        );
        hoodCollar.rotation.x = Math.PI * 0.46;
        hoodCollar.rotation.z = Math.PI * 0.82;
        hoodCollar.position.set(0, 0.485, -0.028);
        this.torsoPivot.add(hoodCollar);
      } else {
        // Folded open shirt collar for David
        const collar = new THREE.Mesh(
          reg(new THREE.TorusGeometry(0.085 * w, 0.018, 6, 12, Math.PI * 1.35)),
          jacketMat,
        );
        collar.rotation.x = Math.PI * 0.52;
        collar.rotation.z = Math.PI * 0.82;
        collar.position.set(0, 0.495, -0.006);
        this.torsoPivot.add(collar);
      }
    }

    // Smooth rounded shoulder yoke (only clothed for jacketed/sleeved characters; bare skin for Emily & Mark!)
    const yokeMat = jacketMat ?? shirtMat;
    if (arch.hasSleeves !== 'none') {
      const yoke = new THREE.Mesh(
        reg(new THREE.CapsuleGeometry(0.064 * shW, 0.25 * shW, 6, 10)),
        yokeMat,
      );
      yoke.rotation.z = Math.PI / 2;
      yoke.position.set(0, 0.445, -0.006);
      yoke.scale.set(0.92, 1.0, 1.02);
      this.torsoPivot.add(yoke);
    } else {
      // Bare sculpted skin shoulders & collarbone yoke for Emily & Mark
      const bareYoke = new THREE.Mesh(
        reg(new THREE.CapsuleGeometry(0.06 * shW, 0.24 * shW, 6, 10)),
        skinMat,
      );
      bareYoke.rotation.z = Math.PI / 2;
      bareYoke.position.set(0, 0.445, 0);
      bareYoke.scale.set(0.88, 1.0, 0.96);
      this.torsoPivot.add(bareYoke);
      // Tank-top shoulder straps
      const tankStrapGeo = reg(new THREE.TorusGeometry(0.072, 0.016, 6, 12, Math.PI * 0.92));
      for (const sx of [-1, 1]) {
        const ts = new THREE.Mesh(tankStrapGeo, shirtMat);
        ts.rotation.y = Math.PI / 2;
        ts.position.set(sx * 0.095 * shW, 0.435, 0.004);
        ts.scale.set(0.98, 1.0, 1.3);
        this.torsoPivot.add(ts);
      }
    }

    // Torn frayed cloth strips around lower hem
    const tearGeo = reg(new THREE.PlaneGeometry(0.062, 0.095));
    const hemStripMat = jacketMat ?? tornTrimMat;
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.35;
      const strip = new THREE.Mesh(tearGeo, hemStripMat);
      const hemY = arch.jacketKind === 'burgundy_crop' ? 0.065 : -0.035;
      strip.position.set(
        Math.sin(ang) * 0.145 * w,
        hemY - (i % 2) * 0.016,
        Math.cos(ang) * 0.105 * w,
      );
      strip.rotation.y = ang;
      strip.rotation.x = 0.14 + (i % 3) * 0.08;
      strip.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.2;
      this.torsoPivot.add(strip);
      this.lodDetailParts.push(strip);
    }

    // Organic sculpted survival backpack on back (rounded Capsule + side pockets + straps)
    const packScale = arch.isFemale ? 0.78 : arch.id === 'mark' ? 1.12 : 1.0;
    const packBody = new THREE.Mesh(
      reg(new THREE.CapsuleGeometry(0.09 * packScale, 0.2 * packScale, 6, 10)),
      packMat,
    );
    packBody.scale.set(1.26, 1.0, 0.66);
    packBody.position.set(0, 0.28, -0.145 - 0.015 * w);
    this.torsoPivot.add(packBody);

    const packTopPocket = new THREE.Mesh(
      reg(new THREE.SphereGeometry(0.068 * packScale, 10, 8)),
      packMat,
    );
    packTopPocket.scale.set(1.38, 0.66, 0.62);
    packTopPocket.position.set(0, 0.34, -0.195 - 0.015 * w);
    this.torsoPivot.add(packTopPocket);
    this.lodDetailParts.push(packTopPocket);

    const packLowPocket = new THREE.Mesh(
      reg(new THREE.CapsuleGeometry(0.042 * packScale, 0.1 * packScale, 4, 8)),
      packMat,
    );
    packLowPocket.rotation.z = Math.PI / 2;
    packLowPocket.scale.set(0.9, 1.0, 0.68);
    packLowPocket.position.set(0, 0.19, -0.2 - 0.015 * w);
    this.torsoPivot.add(packLowPocket);
    this.lodDetailParts.push(packLowPocket);

    // Backpack shoulder straps wrapping smoothly over collarbone & front chest
    const strapGeo = reg(new THREE.TorusGeometry(0.118 * w, 0.014, 6, 16, Math.PI * 0.98));
    for (const sx of [-1, 1]) {
      const strap = new THREE.Mesh(strapGeo, leatherMat);
      strap.rotation.y = Math.PI / 2;
      strap.rotation.z = 0.06;
      strap.position.set(sx * 0.112 * shW, 0.365, -0.004);
      strap.scale.set(0.98, 1.12, 1.0);
      this.torsoPivot.add(strap);
    }

    // Subtle chest team accent tag (tiny rounded badge pin)
    const accentPin = new THREE.Mesh(
      reg(new THREE.SphereGeometry(0.014, 8, 6)),
      reg(new THREE.MeshStandardMaterial({ color: accent, roughness: 0.5 })),
    );
    accentPin.scale.set(1.0, 1.0, 0.4);
    accentPin.position.set(-0.088 * w, 0.355, 0.125 * w);
    this.torsoPivot.add(accentPin);
    this.lodDetailParts.push(accentPin);

    // --- 3. NECK & SCULPTED REALISTIC HUMAN HEAD ---
    this.neckPivot.position.set(0, 0.505, 0.004);
    this.torsoPivot.add(this.neckPivot);

    const neck = new THREE.Mesh(
      reg(new THREE.CylinderGeometry(0.052 * w, 0.062 * w, 0.125, 12)),
      skinMat,
    );
    neck.position.set(0, 0.055, -0.006);
    this.neckPivot.add(neck);

    this.headGroup.position.set(0, 0.165, 0.012);
    this.neckPivot.add(this.headGroup);

    // Sculpted oval human head (displaced SphereGeometry!)
    const headMesh = new THREE.Mesh(reg(createSculptedHeadGeometry(arch.isFemale)), faceSkinMat);
    this.headGroup.add(headMesh);

    // Prominent sculpted nose (bridge + rounded tip + nostrils)
    const noseBridge = new THREE.Mesh(
      reg(new THREE.CapsuleGeometry(0.011, 0.036, 4, 8)),
      skinMat,
    );
    noseBridge.rotation.x = -0.34;
    noseBridge.position.set(0, 0.006, 0.103);
    this.headGroup.add(noseBridge);

    const noseTip = new THREE.Mesh(
      reg(new THREE.SphereGeometry(0.0135, 8, 8)),
      skinMat,
    );
    noseTip.scale.set(1.06, 0.85, 1.02);
    noseTip.position.set(0, -0.012, 0.114);
    this.headGroup.add(noseTip);

    const nostrilGeo = reg(new THREE.SphereGeometry(0.0072, 6, 6));
    for (const sx of [-1, 1]) {
      const nos = new THREE.Mesh(nostrilGeo, skinMat);
      nos.scale.set(1.1, 0.78, 0.9);
      nos.position.set(sx * 0.011, -0.016, 0.106);
      this.headGroup.add(nos);
      this.lodDetailParts.push(nos);
    }

    // Expressive eyebrows (curved CapsuleGeometry)
    const browGeo = reg(new THREE.CapsuleGeometry(0.0052, 0.03, 4, 6));
    for (const sx of [-1, 1]) {
      const brow = new THREE.Mesh(browGeo, browMat);
      brow.rotation.z = Math.PI / 2 + sx * (arch.isFemale ? -0.14 : -0.06);
      brow.rotation.y = sx * -0.22;
      brow.position.set(sx * 0.036, 0.038, 0.095);
      this.headGroup.add(brow);
      this.lodDetailParts.push(brow);
    }

    // Realistic eyes (recessed sclera + iris + dark pupil + tiny specular catchlight + upper eyelid)
    const scleraGeo = reg(new THREE.SphereGeometry(0.0145, 10, 8));
    const irisGeo = reg(new THREE.SphereGeometry(0.0085, 8, 6));
    const pupilGeo = reg(new THREE.SphereGeometry(0.0048, 6, 6));
    const specGeo = reg(new THREE.SphereGeometry(0.0022, 4, 4));
    const lidGeo = reg(new THREE.CapsuleGeometry(0.0048, 0.022, 4, 6));
    for (const sx of [-1, 1]) {
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(sx * 0.034, 0.016, 0.088);
      eyeGroup.rotation.y = sx * 0.16;
      this.headGroup.add(eyeGroup);

      const sc = new THREE.Mesh(scleraGeo, scleraMat);
      sc.scale.set(1.12, 0.72, 0.72);
      eyeGroup.add(sc);

      const ir = new THREE.Mesh(irisGeo, irisMat);
      ir.position.set(0, 0, 0.0068);
      eyeGroup.add(ir);

      const pu = new THREE.Mesh(pupilGeo, pupilMat);
      pu.position.set(0, 0, 0.0118);
      eyeGroup.add(pu);

      const sp = new THREE.Mesh(specGeo, specDotMat);
      sp.position.set(0.0026, 0.0025, 0.0145);
      eyeGroup.add(sp);

      const lid = new THREE.Mesh(lidGeo, browMat);
      lid.rotation.z = Math.PI / 2;
      lid.position.set(0, 0.0082, 0.0085);
      eyeGroup.add(lid);
      this.lodDetailParts.push(sp, lid);
    }

    // David's signature rectangular-rounded dark-framed glasses (Torus + Capsule, zero BoxGeometry!)
    if (arch.hasGlasses) {
      const glassesGroup = new THREE.Group();
      glassesGroup.position.set(0, 0.016, 0.109);
      this.headGroup.add(glassesGroup);

      const rimGeo = reg(new THREE.TorusGeometry(0.021, 0.0032, 6, 16));
      const lensGeo = reg(new THREE.CircleGeometry(0.0195, 16));
      for (const sx of [-1, 1]) {
        const rim = new THREE.Mesh(rimGeo, glassesFrameMat);
        rim.scale.set(1.18, 0.82, 1.0);
        rim.position.set(sx * 0.034, 0, 0);
        rim.rotation.y = sx * 0.14;
        glassesGroup.add(rim);

        const gLens = new THREE.Mesh(lensGeo, glassesLensMat);
        gLens.scale.set(1.16, 0.8, 1.0);
        gLens.position.set(sx * 0.034, 0, -0.001);
        gLens.rotation.y = sx * 0.14;
        glassesGroup.add(gLens);

        // Temple arms reaching smoothly back toward ears
        const arm = new THREE.Mesh(
          reg(new THREE.CapsuleGeometry(0.0026, 0.095, 4, 6)),
          glassesFrameMat,
        );
        arm.rotation.x = Math.PI / 2;
        arm.position.set(sx * 0.068, 0.004, -0.048);
        arm.rotation.z = sx * -0.22;
        glassesGroup.add(arm);
      }
      // Nose bridge
      const bridge = new THREE.Mesh(
        reg(new THREE.CapsuleGeometry(0.0028, 0.018, 4, 6)),
        glassesFrameMat,
      );
      bridge.rotation.z = Math.PI / 2;
      bridge.position.set(0, 0.004, 0.004);
      glassesGroup.add(bridge);
    }

    // Sculpted mouth & upper/lower lips
    const upperLip = new THREE.Mesh(
      reg(new THREE.CapsuleGeometry(0.0056, 0.032, 4, 8)),
      lipMat,
    );
    upperLip.rotation.z = Math.PI / 2;
    upperLip.scale.set(0.95, 1.0, 0.78);
    upperLip.position.set(0, -0.047, 0.088);
    this.headGroup.add(upperLip);

    const lowerLip = new THREE.Mesh(
      reg(new THREE.CapsuleGeometry(0.0068, 0.026, 4, 8)),
      lipMat,
    );
    lowerLip.rotation.z = Math.PI / 2;
    lowerLip.scale.set(1.05, 1.0, 0.85);
    lowerLip.position.set(0, -0.056, 0.087);
    this.headGroup.add(lowerLip);

    const mouthCrease = new THREE.Mesh(
      reg(new THREE.CapsuleGeometry(0.0024, 0.034, 3, 6)),
      mouthCreaseMat,
    );
    mouthCrease.rotation.z = Math.PI / 2;
    mouthCrease.position.set(0, -0.051, 0.091);
    this.headGroup.add(mouthCrease);
    this.lodDetailParts.push(mouthCrease);

    // Sculpted Ears (outer helix + inner cavity)
    const earGeo = reg(new THREE.SphereGeometry(0.024, 8, 8));
    const earRimGeo = reg(new THREE.TorusGeometry(0.015, 0.005, 5, 10, Math.PI * 1.3));
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, skinMat);
      ear.scale.set(0.42, 1.12, 0.78);
      ear.position.set(sx * (arch.isFemale ? 0.093 : 0.097), 0.002, -0.006);
      ear.rotation.y = sx * -0.22;
      this.headGroup.add(ear);

      const earRim = new THREE.Mesh(earRimGeo, skinMat);
      earRim.position.set(sx * (arch.isFemale ? 0.098 : 0.102), 0.005, -0.008);
      earRim.rotation.y = Math.PI / 2;
      earRim.rotation.z = sx > 0 ? -0.35 : 0.35;
      this.headGroup.add(earRim);
      this.lodDetailParts.push(earRim);
    }

    // --- 4. DETAILED 3D HAIR MATCHING EACH REFERENCE SHEET ---
    const hairCrown = new THREE.Mesh(
      reg(new THREE.SphereGeometry(0.114, 16, 12, 0, Math.PI * 2, 0, Math.PI * (arch.hairStyle === 'fade_short' ? 0.48 : 0.56))),
      hairMat,
    );
    hairCrown.scale.set(arch.isFemale ? 0.89 : 0.93, 1.18, 1.04);
    hairCrown.position.set(0, 0.024, -0.01);
    hairCrown.rotation.x = -0.2;
    this.headGroup.add(hairCrown);

    if (arch.hairStyle === 'fade_short') {
      // Mark's clean short textured fade + trimmed beard/jaw shadow
      const fadeBack = new THREE.Mesh(reg(new THREE.SphereGeometry(0.096, 12, 8)), hairMat);
      fadeBack.scale.set(0.92, 0.9, 0.72);
      fadeBack.position.set(0, 0.015, -0.048);
      this.headGroup.add(fadeBack);

      const beardJaw = new THREE.Mesh(
        reg(new THREE.TorusGeometry(0.068, 0.016, 6, 14, Math.PI * 1.1)),
        hairMat,
      );
      beardJaw.rotation.x = Math.PI * 0.56;
      beardJaw.rotation.z = -Math.PI * 0.05;
      beardJaw.position.set(0, -0.072, 0.028);
      beardJaw.scale.set(1.06, 0.95, 1.0);
      this.headGroup.add(beardJaw);
    } else {
      // Full layered back hair volume for Daniel, Emily, David, Sarah
      const hairBack = new THREE.Mesh(reg(new THREE.SphereGeometry(0.098, 12, 10)), hairMat);
      hairBack.scale.set(arch.isFemale ? 0.92 : 0.95, 1.08, 0.78);
      hairBack.position.set(0, -0.005, -0.056);
      this.headGroup.add(hairBack);

      // Swept forehead strands / bangs built from tapered CapsuleGeometry tufts
      const strandGeo = reg(new THREE.CapsuleGeometry(0.018, 0.075, 4, 8));
      const strandSpecs =
        arch.hairStyle === 'parted_david'
          ? [
              [-0.042, 0.095, 0.068, 0.55, 0.2],
              [0.042, 0.095, 0.068, -0.55, -0.2],
              [-0.068, 0.062, 0.052, 0.28, 0.35],
              [0.068, 0.062, 0.052, -0.28, -0.35],
              [0.0, 0.118, 0.03, 0.1, 0.0],
            ]
          : arch.hairStyle === 'ponytail'
            ? [
                [-0.044, 0.082, 0.065, 0.42, 0.22],
                [0.046, 0.084, 0.064, -0.46, -0.2],
                [-0.074, 0.03, 0.048, 0.18, 0.38],
                [0.074, 0.03, 0.048, -0.18, -0.38],
              ]
            : [
                // Daniel messy dark spikes across forehead
                [-0.036, 0.096, 0.072, 0.34, 0.28],
                [0.012, 0.1, 0.078, -0.28, 0.15],
                [0.052, 0.09, 0.064, -0.48, -0.2],
                [-0.07, 0.058, 0.05, 0.22, 0.35],
                [0.07, 0.058, 0.05, -0.22, -0.35],
              ];
      for (const [sx, sy, sz, rz, rx] of strandSpecs) {
        const strand = new THREE.Mesh(strandGeo, hairMat);
        strand.position.set(sx, sy, sz);
        strand.rotation.set(rx, 0, rz);
        strand.scale.set(0.88, 1.0, 0.65);
        this.headGroup.add(strand);
      }

      // Messy high ponytail cluster for Emily & Sarah!
      if (arch.hairStyle === 'ponytail') {
        const tie = new THREE.Mesh(reg(new THREE.TorusGeometry(0.028, 0.008, 6, 12)), leatherMat);
        tie.position.set(0, 0.045, -0.118);
        tie.rotation.x = 0.3;
        this.headGroup.add(tie);

        const tailMain = new THREE.Mesh(reg(new THREE.CapsuleGeometry(0.034, 0.155, 6, 10)), hairMat);
        tailMain.position.set(0, -0.025, -0.148);
        tailMain.rotation.x = 0.28;
        this.headGroup.add(tailMain);

        const tailTip = new THREE.Mesh(reg(new THREE.ConeGeometry(0.034, 0.095, 8)), hairMat);
        tailTip.rotation.x = Math.PI + 0.22;
        tailTip.position.set(0, -0.12, -0.168);
        this.headGroup.add(tailTip);
        this.lodDetailParts.push(tailTip);
      }
    }

    // --- 5. ORGANIC ARMS (Shoulder -> Upper Arm -> Rolled Cuff -> Forearm -> Sculpted Hand/Glove) ---
    const armR = arch.armThickness;
    const upperArmGeo = reg(new THREE.CapsuleGeometry(0.044 * armR, 0.21, 6, 10));
    const cuffGeo = reg(new THREE.TorusGeometry(0.048 * armR, 0.013, 6, 12));
    const forearmGeo = reg(new THREE.CapsuleGeometry(0.035 * armR, 0.19, 6, 10));
    const palmGeo = reg(new THREE.SphereGeometry(0.038, 10, 8));
    const fingerGeo = reg(new THREE.CapsuleGeometry(0.0085, 0.034, 4, 6));
    const upperArmMat = arch.hasSleeves === 'none' ? skinMat : (jacketMat ?? shirtMat);
    const handMat = gloveMat ?? skinMat;

    // Left Arm
    this.leftShoulderPivot.position.set(-0.215 * shW, 0.44, 0);
    this.torsoPivot.add(this.leftShoulderPivot);
    const lDeltoid = new THREE.Mesh(reg(new THREE.SphereGeometry(0.052 * armR, 10, 8)), upperArmMat);
    this.leftShoulderPivot.add(lDeltoid);
    const lUpper = new THREE.Mesh(upperArmGeo, upperArmMat);
    lUpper.position.set(0, -0.145, 0);
    this.leftShoulderPivot.add(lUpper);

    if (arch.hasSleeves !== 'none') {
      const lCuff = new THREE.Mesh(cuffGeo, upperArmMat);
      lCuff.rotation.x = Math.PI / 2;
      lCuff.position.set(0, -0.265, 0);
      this.leftShoulderPivot.add(lCuff);
    }

    this.leftElbowPivot.position.set(0, -0.275, 0);
    this.leftShoulderPivot.add(this.leftElbowPivot);
    const lForearm = new THREE.Mesh(forearmGeo, skinMat);
    lForearm.position.set(0, -0.125, 0);
    this.leftElbowPivot.add(lForearm);

    if (arch.hasWatch) {
      const watchBand = new THREE.Mesh(reg(new THREE.TorusGeometry(0.032 * armR, 0.006, 5, 12)), leatherMat);
      watchBand.rotation.x = Math.PI / 2;
      watchBand.position.set(0, -0.205, 0);
      this.leftElbowPivot.add(watchBand);
      this.lodDetailParts.push(watchBand);
    }

    this.leftWristPivot.position.set(0, -0.228, 0);
    this.leftElbowPivot.add(this.leftWristPivot);
    const lHand = new THREE.Mesh(palmGeo, handMat);
    lHand.scale.set(0.84, 1.08, 0.46);
    lHand.position.set(0, -0.028, 0.004);
    this.leftWristPivot.add(lHand);
    for (let f = 0; f < 3; f++) {
      const fi = new THREE.Mesh(fingerGeo, skinMat);
      fi.position.set(-0.016 + f * 0.016, -0.072, 0.006);
      fi.rotation.x = 0.14;
      this.leftWristPivot.add(fi);
      this.lodDetailParts.push(fi);
    }

    // Right Arm (holding realistic multi-part metallic flashlight!)
    this.rightShoulderPivot.position.set(0.215 * shW, 0.44, 0);
    this.torsoPivot.add(this.rightShoulderPivot);
    const rDeltoid = new THREE.Mesh(reg(new THREE.SphereGeometry(0.052 * armR, 10, 8)), upperArmMat);
    this.rightShoulderPivot.add(rDeltoid);
    const rUpper = new THREE.Mesh(upperArmGeo, upperArmMat);
    rUpper.position.set(0, -0.145, 0);
    this.rightShoulderPivot.add(rUpper);

    if (arch.hasSleeves !== 'none') {
      const rCuff = new THREE.Mesh(cuffGeo, upperArmMat);
      rCuff.rotation.x = Math.PI / 2;
      rCuff.position.set(0, -0.265, 0);
      this.rightShoulderPivot.add(rCuff);
    }

    this.rightElbowPivot.position.set(0, -0.275, 0);
    this.rightShoulderPivot.add(this.rightElbowPivot);
    const rForearm = new THREE.Mesh(forearmGeo, skinMat);
    rForearm.position.set(0, -0.125, 0);
    this.rightElbowPivot.add(rForearm);

    this.rightWristPivot.position.set(0, -0.228, 0);
    this.rightElbowPivot.add(this.rightWristPivot);
    const rHand = new THREE.Mesh(palmGeo, handMat);
    rHand.scale.set(0.84, 1.08, 0.48);
    rHand.position.set(0, -0.028, 0.01);
    this.rightWristPivot.add(rHand);

    // Multi-part Metallic Flashlight aligned along forearm forward axis
    const torchGroup = new THREE.Group();
    torchGroup.position.set(0, -0.05, 0.025);
    torchGroup.rotation.x = Math.PI;
    this.rightWristPivot.add(torchGroup);

    const torchGrip = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.022, 0.02, 0.17, 12)), metalMat);
    torchGroup.add(torchGrip);

    const torchBezel = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.036, 0.024, 0.058, 12)), metalMat);
    torchBezel.position.set(0, 0.11, 0);
    torchGroup.add(torchBezel);

    const torchCap = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.021, 0.021, 0.024, 10)), leatherMat);
    torchCap.position.set(0, -0.092, 0);
    torchGroup.add(torchCap);

    this.lensMat = reg(
      new THREE.MeshStandardMaterial({
        color: 0xfff5dc,
        emissive: 0xffebb8,
        emissiveIntensity: 0,
        roughness: 0.12,
        metalness: 0.1,
      }),
    );
    const lens = new THREE.Mesh(reg(new THREE.CircleGeometry(0.031, 12)), this.lensMat);
    lens.rotation.x = -Math.PI / 2;
    lens.position.set(0, 0.141, 0);
    torchGroup.add(lens);

    // Lightweight real SpotLight (castShadow = false -> preserves 60 FPS!)
    this.flashlightSpot = new THREE.SpotLight(0xffeec8, 0, 14, Math.PI * 0.2, 0.55, 1.6);
    this.flashlightSpot.castShadow = false;
    this.flashlightSpot.position.set(0, 0.15, 0);
    this.flashlightTarget.position.set(0, 7.2, 0);
    torchGroup.add(this.flashlightSpot);
    torchGroup.add(this.flashlightTarget);
    this.flashlightSpot.target = this.flashlightTarget;

    const beamGeo = reg(new THREE.ConeGeometry(1.15, 5.2, 14, 1, true));
    beamGeo.rotateX(Math.PI);
    beamGeo.translate(0, 2.6, 0);
    const beamMat = reg(
      new THREE.MeshBasicMaterial({
        color: 0xfff2d2,
        transparent: true,
        opacity: 0.085,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );
    this.beamMesh = new THREE.Mesh(beamGeo, beamMat);
    this.beamMesh.position.set(0, 0.15, 0);
    this.beamMesh.visible = false;
    torchGroup.add(this.beamMesh);

    this.rightShoulderPivot.rotation.set(-0.55, -0.06, -0.06);
    this.rightElbowPivot.rotation.set(-0.98, 0, 0);

    // --- 6. LEGS (Hip -> Thigh -> Torn Knee Rip -> Shin -> Lace-up Combat Boot, ZERO BoxGeometry!) ---
    const legR = arch.legThickness;
    const thighGeo = reg(new THREE.CapsuleGeometry(0.072 * legR, 0.29, 6, 10));
    const shinGeo = reg(new THREE.CapsuleGeometry(0.055 * legR, 0.29, 6, 10));
    const ripKneeGeo = reg(new THREE.SphereGeometry(0.044 * legR, 8, 6));
    const bootUpperGeo = reg(new THREE.CapsuleGeometry(0.054 * legR, 0.115, 6, 10));
    const bootSoleGeo = reg(new THREE.CapsuleGeometry(0.056 * legR, 0.125, 4, 8));
    const cargoPocketGeo = reg(new THREE.CapsuleGeometry(0.036, 0.078, 4, 8));

    const buildLeg = (hipPivot: THREE.Group, kneePivot: THREE.Group, offsetX: number, isRight: boolean) => {
      hipPivot.position.set(offsetX, -0.04, 0);
      this.hipsPivot.add(hipPivot);

      const thigh = new THREE.Mesh(thighGeo, pantsMat);
      thigh.position.set(0, -0.21, 0);
      hipPivot.add(thigh);

      // Cargo side pocket (rounded capsule, zero box!)
      const pocket = new THREE.Mesh(cargoPocketGeo, pantsMat);
      pocket.scale.set(0.55, 1.0, 0.92);
      pocket.position.set((isRight ? 1 : -1) * 0.072 * legR, -0.22, 0.004);
      hipPivot.add(pocket);
      this.lodDetailParts.push(pocket);

      // Thigh holster strap for Emily & Sarah matching reference sheets
      if (isRight && arch.hasThighHolster) {
        const holsterStrap = new THREE.Mesh(
          reg(new THREE.TorusGeometry(0.074 * legR, 0.011, 5, 12)),
          leatherMat,
        );
        holsterStrap.rotation.x = Math.PI / 2;
        holsterStrap.position.set(0, -0.17, 0);
        hipPivot.add(holsterStrap);
        const holster = new THREE.Mesh(
          reg(new THREE.CapsuleGeometry(0.026, 0.095, 4, 8)),
          leatherMat,
        );
        holster.position.set(0.082 * legR, -0.19, 0.015);
        hipPivot.add(holster);
      }

      kneePivot.position.set(0, -0.425, 0);
      hipPivot.add(kneePivot);

      const shin = new THREE.Mesh(shinGeo, pantsMat);
      shin.position.set(0, -0.21, 0);
      kneePivot.add(shin);

      // Torn knee skin peeking organically through ripped jeans/cargo pants
      const kneeSkin = new THREE.Mesh(ripKneeGeo, skinMat);
      kneeSkin.scale.set(0.88, 0.72, 0.45);
      kneeSkin.position.set(0, -0.025, 0.056 * legR);
      kneePivot.add(kneeSkin);
      this.lodDetailParts.push(kneeSkin);

      // Rugged lace-up combat boot shaft + contoured foot + rounded tread sole
      const ankle = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.054 * legR, 0.056 * legR, 0.115, 10)), bootMat);
      ankle.position.set(0, -0.362, 0);
      kneePivot.add(ankle);

      const collar = new THREE.Mesh(reg(new THREE.TorusGeometry(0.055 * legR, 0.012, 5, 10)), leatherMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, -0.305, 0);
      kneePivot.add(collar);
      this.lodDetailParts.push(collar);

      const bootUpper = new THREE.Mesh(bootUpperGeo, bootMat);
      bootUpper.rotation.x = Math.PI / 2;
      bootUpper.position.set(0, -0.405, 0.052);
      bootUpper.scale.set(1.0, 1.0, 0.76);
      kneePivot.add(bootUpper);

      const sole = new THREE.Mesh(bootSoleGeo, soleMat);
      sole.rotation.x = Math.PI / 2;
      sole.position.set(0, -0.436, 0.052);
      sole.scale.set(1.08, 1.05, 0.34);
      kneePivot.add(sole);
    };

    buildLeg(this.leftHipPivot, this.leftKneePivot, -0.098 * hW, false);
    buildLeg(this.rightHipPivot, this.rightKneePivot, 0.098 * hW, true);

    // Floating Name Badge above head (scaled inversely so text size stays consistent across heights)
    const spriteTex = reg(createNameSpriteTexture(name, colorHex));
    const spriteMat = reg(new THREE.SpriteMaterial({ map: spriteTex, transparent: true, depthTest: false }));
    this.nameSprite = new THREE.Sprite(spriteMat);
    this.nameSprite.position.set(0, 2.02, 0);
    this.nameSprite.scale.set(1.12 / arch.heightScale, 0.27 / arch.heightScale, 1);
    this.group.add(this.nameSprite);

    // Crimson Revive Ring Halo when downed
    const ringGeo = reg(new THREE.RingGeometry(0.45, 0.62, 24));
    const ringMat = reg(
      new THREE.MeshBasicMaterial({
        color: 0xff5a52,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      }),
    );
    this.reviveRing = new THREE.Mesh(ringGeo, ringMat);
    this.reviveRing.rotation.x = -Math.PI / 2;
    this.reviveRing.position.set(0, 0.06, 0);
    this.reviveRing.visible = false;
    this.group.add(this.reviveRing);

    // Rounded contoured Recall Device chest/back rig (zero BoxGeometry!)
    this.recallDeviceRig = new THREE.Group();
    const rdBodyMat = reg(new THREE.MeshStandardMaterial({ color: 0x2c3c42, roughness: 0.42, metalness: 0.72 }));
    const rdTrimMat = reg(new THREE.MeshStandardMaterial({ color: 0x9aa6ac, roughness: 0.28, metalness: 0.85 }));
    const rdGlowMat = reg(
      new THREE.MeshStandardMaterial({ color: 0x4ef2be, emissive: 0x2cd4ab, emissiveIntensity: 1.2 }),
    );
    const rdPack = new THREE.Mesh(reg(new THREE.CapsuleGeometry(0.18, 0.22, 6, 12)), rdBodyMat);
    rdPack.scale.set(1.45, 1.0, 0.85);
    rdPack.position.set(0, 0.28, -0.26);
    this.recallDeviceRig.add(rdPack);
    const rdScreen = new THREE.Mesh(reg(new THREE.PlaneGeometry(0.32, 0.13)), rdGlowMat);
    rdScreen.rotation.y = Math.PI;
    rdScreen.position.set(0, 0.34, -0.415);
    this.recallDeviceRig.add(rdScreen);
    for (const sx of [-0.21, 0.21]) {
      const ant = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.012, 0.018, 0.54, 8)), rdTrimMat);
      ant.position.set(sx, 0.74, -0.28);
      this.recallDeviceRig.add(ant);
      const tip = new THREE.Mesh(reg(new THREE.SphereGeometry(0.026, 8, 8)), rdGlowMat);
      tip.position.set(sx, 1.02, -0.28);
      this.recallDeviceRig.add(tip);
    }
    this.recallDeviceRig.visible = false;
    this.torsoPivot.add(this.recallDeviceRig);
  }

  get currentFloorIdx(): number {
    return this.floorIdx;
  }

  get currentX(): number {
    return this.group.position.x;
  }

  get currentZ(): number {
    return this.group.position.z;
  }

  get isHiding(): boolean {
    return this.hiding;
  }

  get isDowned(): boolean {
    return this.downed;
  }

  get downedSecondsLeft(): number {
    return this.downedLeft;
  }

  get displayName(): string {
    return this.memberName;
  }

  playEmote(emote: EmoteKind): void {
    this.activeEmote = emote;
    this.emoteTimer = emote === 'dance' ? 4.2 : 2.8;
    this.emoteTime = 0;
  }

  setNameSpriteVisible(visible: boolean): void {
    this.nameSprite.visible = visible;
  }

  applyPose(pose: PlayerPosePayload, snap = false): void {
    this.targetX = pose.x;
    this.targetY = pose.y;
    this.targetZ = pose.z;
    this.targetYaw = pose.yaw + Math.PI;
    this.targetPitch = pose.pitch;
    this.floorIdx = pose.floorIdx;
    this.crouching = pose.crouching;
    this.flashlightOn = pose.flashlightOn;
    this.hiding = pose.hiding;
    this.downed = Boolean(pose.downed);
    this.downedLeft = pose.downedLeft ?? 40;
    this.carriedById = pose.carriedById ?? null;
    this.ridingGurneyId = pose.ridingGurneyId ?? null;
    this.ridingWheelchairId = pose.ridingWheelchairId ?? null;
    this.pushingWheelchairId = pose.pushingWheelchairId ?? null;
    this.holdingTableId = pose.holdingTableId ?? null;
    this.boosted = Boolean(pose.boosted);
    this.carryingRecallDevice = Boolean(pose.carryingRecallDevice);
    this.recallDeviceRig.visible = this.carryingRecallDevice;
    if (snap) {
      this.group.position.set(pose.x, pose.y, pose.z);
      this.group.rotation.y = this.targetYaw;
    }
  }

  update(dt: number, distToCamera = 4): void {
    const wantHighLod = distToCamera <= 10.0;
    if (wantHighLod !== this.lodHigh) {
      this.lodHigh = wantHighLod;
      for (let i = 0; i < this.lodDetailParts.length; i++) {
        this.lodDetailParts[i].visible = wantHighLod;
      }
    }

    const prevX = this.group.position.x;
    const prevZ = this.group.position.z;
    this.group.position.x = THREE.MathUtils.damp(this.group.position.x, this.targetX, 13, dt);
    this.group.position.y = THREE.MathUtils.damp(this.group.position.y, this.targetY, 13, dt);
    this.group.position.z = THREE.MathUtils.damp(this.group.position.z, this.targetZ, 13, dt);

    let diff = this.targetYaw - this.group.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.group.rotation.y += diff * (1 - Math.exp(-15 * dt));

    let yawDelta = this.group.rotation.y - this.prevYaw;
    while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
    while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
    this.prevYaw = this.group.rotation.y;
    const yawRate = THREE.MathUtils.clamp(yawDelta / Math.max(dt, 0.001), -6, 6);

    const instSpeed = Math.hypot(this.group.position.x - prevX, this.group.position.z - prevZ) / Math.max(dt, 0.001);
    this.smoothSpeed = THREE.MathUtils.damp(this.smoothSpeed, instSpeed, 10, dt);
    this.breathPhase += dt * 1.9;
    const breath = Math.sin(this.breathPhase) * 0.015;

    const moving = this.smoothSpeed > 0.18;
    const runFactor = THREE.MathUtils.clamp((this.smoothSpeed - 1.8) / 2.2, 0, 1);

    let hipY = this.crouching ? 0.68 : this.baseHipY;
    let hipSwingL = 0;
    let hipSwingR = 0;
    let kneeBendL = this.crouching ? 0.72 : 0.04;
    let kneeBendR = this.crouching ? 0.72 : 0.04;
    let leftArmSwing = -0.05;
    let leftElbowBend = -0.18;
    let torsoTwist = 0;
    let torsoLeanX = this.crouching ? 0.24 : 0.02 + breath * 0.4;
    let hipRollZ = 0;

    if (moving) {
      this.walkPhase += dt * (4.8 + this.smoothSpeed * 1.45);
      const s = Math.sin(this.walkPhase);
      const c = Math.cos(this.walkPhase);
      const amp = THREE.MathUtils.clamp(this.smoothSpeed * 0.19, 0.22, 0.72);

      hipSwingL = s * amp;
      hipSwingR = -s * amp;

      const recL = Math.max(0, -c);
      const recR = Math.max(0, c);
      kneeBendL = (this.crouching ? 0.52 : 0.08) + recL * (0.58 + runFactor * 0.45);
      kneeBendR = (this.crouching ? 0.52 : 0.08) + recR * (0.58 + runFactor * 0.45);

      leftArmSwing = -s * (amp * 0.78);
      leftElbowBend = -0.25 - runFactor * 0.55 - Math.max(0, -s) * 0.22;

      hipY += Math.abs(s) * (0.028 + runFactor * 0.032) - (this.crouching ? 0.02 : 0);
      torsoTwist = s * (0.08 + runFactor * 0.07);
      torsoLeanX = (this.crouching ? 0.26 : 0.05) + runFactor * 0.14;
      hipRollZ = c * (0.03 + runFactor * 0.025);
    } else if (this.crouching) {
      hipSwingL = -0.38;
      hipSwingR = -0.38;
      kneeBendL = 0.76;
      kneeBendR = 0.76;
    }

    this.hipsPivot.position.y = THREE.MathUtils.damp(this.hipsPivot.position.y, hipY, 12, dt);
    this.hipsPivot.rotation.z = THREE.MathUtils.damp(this.hipsPivot.rotation.z, hipRollZ, 12, dt);

    this.leftHipPivot.rotation.x = THREE.MathUtils.damp(this.leftHipPivot.rotation.x, -hipSwingL, 14, dt);
    this.rightHipPivot.rotation.x = THREE.MathUtils.damp(this.rightHipPivot.rotation.x, -hipSwingR, 14, dt);
    this.leftKneePivot.rotation.x = THREE.MathUtils.damp(this.leftKneePivot.rotation.x, kneeBendL, 14, dt);
    this.rightKneePivot.rotation.x = THREE.MathUtils.damp(this.rightKneePivot.rotation.x, kneeBendR, 14, dt);

    this.torsoPivot.rotation.y = THREE.MathUtils.damp(this.torsoPivot.rotation.y, torsoTwist, 12, dt);
    this.torsoPivot.rotation.x = THREE.MathUtils.damp(this.torsoPivot.rotation.x, torsoLeanX, 12, dt);

    this.leftShoulderPivot.rotation.x = THREE.MathUtils.damp(this.leftShoulderPivot.rotation.x, -leftArmSwing, 12, dt);
    this.leftShoulderPivot.rotation.z = THREE.MathUtils.damp(this.leftShoulderPivot.rotation.z, 0.07, 10, dt);
    this.leftElbowPivot.rotation.x = THREE.MathUtils.damp(this.leftElbowPivot.rotation.x, leftElbowBend, 12, dt);

    if (this.carriedById) {
      this.hipsPivot.position.y = THREE.MathUtils.damp(this.hipsPivot.position.y, 1.28, 12, dt);
      this.hipsPivot.rotation.x = THREE.MathUtils.damp(this.hipsPivot.rotation.x, 1.48, 12, dt);
      this.reviveRing.visible = true;
      this.nameSprite.position.y = THREE.MathUtils.damp(this.nameSprite.position.y, 1.95, 10, dt);
      this.flashlightSpot.intensity = 0;
      this.lensMat.emissiveIntensity = 0;
      this.beamMesh.visible = false;
      return;
    } else if (this.ridingWheelchairId) {
      // Proper medical wheelchair Seated Pose: hips on cushion, thighs forward, feet on footrests, hands on armrests!
      this.hipsPivot.position.y = THREE.MathUtils.damp(this.hipsPivot.position.y, 0.5, 14, dt);
      this.hipsPivot.rotation.x = THREE.MathUtils.damp(this.hipsPivot.rotation.x, -0.04, 12, dt);
      this.torsoPivot.rotation.x = THREE.MathUtils.damp(this.torsoPivot.rotation.x, -0.06, 12, dt);
      this.leftHipPivot.rotation.x = THREE.MathUtils.damp(this.leftHipPivot.rotation.x, -1.5, 12, dt);
      this.rightHipPivot.rotation.x = THREE.MathUtils.damp(this.rightHipPivot.rotation.x, -1.5, 12, dt);
      this.leftKneePivot.rotation.x = THREE.MathUtils.damp(this.leftKneePivot.rotation.x, 1.42, 12, dt);
      this.rightKneePivot.rotation.x = THREE.MathUtils.damp(this.rightKneePivot.rotation.x, 1.42, 12, dt);
      this.leftShoulderPivot.rotation.x = THREE.MathUtils.damp(this.leftShoulderPivot.rotation.x, -0.46, 12, dt);
      this.leftShoulderPivot.rotation.z = THREE.MathUtils.damp(this.leftShoulderPivot.rotation.z, 0.24, 12, dt);
      this.leftElbowPivot.rotation.x = THREE.MathUtils.damp(this.leftElbowPivot.rotation.x, -0.92, 12, dt);
      this.rightShoulderPivot.rotation.x = THREE.MathUtils.damp(this.rightShoulderPivot.rotation.x, -0.46, 12, dt);
      this.rightShoulderPivot.rotation.z = THREE.MathUtils.damp(this.rightShoulderPivot.rotation.z, -0.24, 12, dt);
      this.rightElbowPivot.rotation.x = THREE.MathUtils.damp(this.rightElbowPivot.rotation.x, -0.92, 12, dt);
      this.reviveRing.visible = false;
      this.nameSprite.position.y = THREE.MathUtils.damp(this.nameSprite.position.y, 1.58, 10, dt);
      const active = this.flashlightOn && !this.hiding;
      this.flashlightSpot.intensity = active ? 3.8 : 0;
      this.lensMat.emissiveIntensity = active ? 3.2 : 0;
      this.beamMesh.visible = active;
      return;
    } else if (this.ridingGurneyId) {
      this.hipsPivot.position.y = THREE.MathUtils.damp(this.hipsPivot.position.y, 0.88, 12, dt);
      this.hipsPivot.rotation.x = THREE.MathUtils.damp(this.hipsPivot.rotation.x, -0.35, 12, dt);
      this.leftHipPivot.rotation.x = THREE.MathUtils.damp(this.leftHipPivot.rotation.x, -1.15, 12, dt);
      this.rightHipPivot.rotation.x = THREE.MathUtils.damp(this.rightHipPivot.rotation.x, -1.15, 12, dt);
      this.leftKneePivot.rotation.x = THREE.MathUtils.damp(this.leftKneePivot.rotation.x, 0.55, 12, dt);
      this.rightKneePivot.rotation.x = THREE.MathUtils.damp(this.rightKneePivot.rotation.x, 0.55, 12, dt);
      this.reviveRing.visible = false;
      this.nameSprite.position.y = THREE.MathUtils.damp(this.nameSprite.position.y, 1.78, 10, dt);
      const active = this.flashlightOn && !this.hiding;
      this.flashlightSpot.intensity = active ? 3.8 : 0;
      this.lensMat.emissiveIntensity = active ? 3.2 : 0;
      this.beamMesh.visible = active;
      return;
    } else if (this.downed) {
      this.hipsPivot.position.y = THREE.MathUtils.damp(this.hipsPivot.position.y, 0.22, 10, dt);
      this.hipsPivot.rotation.x = THREE.MathUtils.damp(this.hipsPivot.rotation.x, -1.35, 10, dt);
      this.leftHipPivot.rotation.x = THREE.MathUtils.damp(this.leftHipPivot.rotation.x, 0.35, 10, dt);
      this.rightHipPivot.rotation.x = THREE.MathUtils.damp(this.rightHipPivot.rotation.x, 0.22, 10, dt);
      this.leftKneePivot.rotation.x = THREE.MathUtils.damp(this.leftKneePivot.rotation.x, 0.45, 10, dt);
      this.rightKneePivot.rotation.x = THREE.MathUtils.damp(this.rightKneePivot.rotation.x, 0.3, 10, dt);
      this.reviveRing.visible = true;
      const pulse = 1.0 + Math.sin(this.breathPhase * 3.5) * 0.14;
      this.reviveRing.scale.set(pulse, pulse, 1);
      this.nameSprite.position.y = THREE.MathUtils.damp(this.nameSprite.position.y, 1.05, 10, dt);
      this.flashlightSpot.intensity = 0;
      this.lensMat.emissiveIntensity = 0;
      this.beamMesh.visible = false;
      return;
    } else {
      this.reviveRing.visible = false;
      this.hipsPivot.rotation.x = THREE.MathUtils.damp(this.hipsPivot.rotation.x, 0, 10, dt);
    }

    let rightArmOverride = false;
    if (this.pushingWheelchairId) {
      // Pushing Pose: both arms extended forward directly onto the wheelchair rear push grips!
      rightArmOverride = true;
      this.torsoPivot.rotation.x = THREE.MathUtils.damp(this.torsoPivot.rotation.x, 0.14, 14, dt);
      this.leftShoulderPivot.rotation.x = THREE.MathUtils.damp(this.leftShoulderPivot.rotation.x, -1.26, 16, dt);
      this.leftShoulderPivot.rotation.z = THREE.MathUtils.damp(this.leftShoulderPivot.rotation.z, 0.08, 14, dt);
      this.leftElbowPivot.rotation.x = THREE.MathUtils.damp(this.leftElbowPivot.rotation.x, -0.22, 16, dt);
      this.rightShoulderPivot.rotation.x = THREE.MathUtils.damp(this.rightShoulderPivot.rotation.x, -1.26, 16, dt);
      this.rightShoulderPivot.rotation.z = THREE.MathUtils.damp(this.rightShoulderPivot.rotation.z, -0.08, 14, dt);
      this.rightElbowPivot.rotation.x = THREE.MathUtils.damp(this.rightElbowPivot.rotation.x, -0.22, 16, dt);
    } else if (this.holdingTableId) {
      // Two-Handed Table Grip Pose: arms extended wider gripping medical table edges!
      rightArmOverride = true;
      this.torsoPivot.rotation.x = THREE.MathUtils.damp(this.torsoPivot.rotation.x, 0.16, 14, dt);
      this.leftShoulderPivot.rotation.x = THREE.MathUtils.damp(this.leftShoulderPivot.rotation.x, -1.16, 16, dt);
      this.leftShoulderPivot.rotation.z = THREE.MathUtils.damp(this.leftShoulderPivot.rotation.z, 0.24, 14, dt);
      this.leftElbowPivot.rotation.x = THREE.MathUtils.damp(this.leftElbowPivot.rotation.x, -0.34, 16, dt);
      this.rightShoulderPivot.rotation.x = THREE.MathUtils.damp(this.rightShoulderPivot.rotation.x, -1.16, 16, dt);
      this.rightShoulderPivot.rotation.z = THREE.MathUtils.damp(this.rightShoulderPivot.rotation.z, -0.24, 14, dt);
      this.rightElbowPivot.rotation.x = THREE.MathUtils.damp(this.rightElbowPivot.rotation.x, -0.34, 16, dt);
    }
    if (this.activeEmote) {
      this.emoteTimer -= dt;
      this.emoteTime += dt;
      const t = this.emoteTime;
      if (this.activeEmote === 'wave') {
        this.leftShoulderPivot.rotation.z = THREE.MathUtils.damp(this.leftShoulderPivot.rotation.z, 2.45, 14, dt);
        this.leftElbowPivot.rotation.z = Math.sin(t * 10) * 0.45;
      } else if (this.activeEmote === 'dance') {
        rightArmOverride = true;
        this.hipsPivot.position.y = this.baseHipY + Math.abs(Math.sin(t * 8.5)) * 0.08;
        this.hipsPivot.rotation.z = Math.sin(t * 4.25) * 0.16;
        this.torsoPivot.rotation.y = Math.sin(t * 4.25) * 0.38;
        this.leftShoulderPivot.rotation.x = -1.1 + Math.sin(t * 8.5) * 0.55;
        this.leftShoulderPivot.rotation.z = 0.9 + Math.cos(t * 4.25) * 0.35;
        this.rightShoulderPivot.rotation.x = -1.1 - Math.sin(t * 8.5) * 0.55;
        this.rightShoulderPivot.rotation.z = -0.9 - Math.cos(t * 4.25) * 0.35;
        this.leftKneePivot.rotation.x = Math.max(0, Math.sin(t * 8.5)) * 0.48;
        this.rightKneePivot.rotation.x = Math.max(0, -Math.sin(t * 8.5)) * 0.48;
      } else if (this.activeEmote === 'clap') {
        rightArmOverride = true;
        const c = Math.abs(Math.sin(t * 9.5));
        this.leftShoulderPivot.rotation.x = -1.1;
        this.leftShoulderPivot.rotation.z = 0.35 - c * 0.25;
        this.rightShoulderPivot.rotation.x = -1.1;
        this.rightShoulderPivot.rotation.z = -0.35 + c * 0.25;
        this.leftElbowPivot.rotation.x = -0.8;
        this.rightElbowPivot.rotation.x = -0.8;
      } else if (this.activeEmote === 'salute') {
        rightArmOverride = true;
        this.rightShoulderPivot.rotation.x = -1.65;
        this.rightShoulderPivot.rotation.z = -0.45;
        this.rightElbowPivot.rotation.x = -1.45;
        this.torsoPivot.rotation.x = -0.04;
      } else if (this.activeEmote === 'laugh') {
        this.torsoPivot.rotation.x = 0.14 + Math.sin(t * 14) * 0.08;
        this.headGroup.rotation.x = -0.18 + Math.sin(t * 14) * 0.1;
      }
      if (this.emoteTimer <= 0) {
        this.activeEmote = null;
        this.leftShoulderPivot.rotation.z = 0.07;
        this.leftElbowPivot.rotation.z = 0;
        this.rightShoulderPivot.rotation.z = -0.06;
      }
    } else {
      this.leftElbowPivot.rotation.z = THREE.MathUtils.damp(this.leftElbowPivot.rotation.z, 0, 10, dt);
      this.rightShoulderPivot.rotation.z = THREE.MathUtils.damp(this.rightShoulderPivot.rotation.z, -0.06, 10, dt);
    }

    const tremble = this.hiding && this.fearLevel > 0.08 ? this.fearLevel : 0;
    const trembleYaw = tremble > 0 ? Math.sin(this.breathPhase * 28.0) * 0.065 * tremble : 0;
    const tremblePitch = tremble > 0 ? Math.cos(this.breathPhase * 23.0) * 0.04 * tremble : 0;
    this.headGroup.rotation.y = THREE.MathUtils.damp(this.headGroup.rotation.y, trembleYaw, 18, dt);
    this.torsoPivot.rotation.z = THREE.MathUtils.damp(
      this.torsoPivot.rotation.z,
      tremble > 0 ? Math.sin(this.breathPhase * 32.0) * 0.032 * tremble : 0,
      16,
      dt,
    );
    if (!rightArmOverride) {
      const clampedPitch = THREE.MathUtils.clamp(-this.targetPitch, -0.62, 0.58) + tremblePitch;
      this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, clampedPitch, 14, dt);
      this.rightShoulderPivot.rotation.x = THREE.MathUtils.damp(
        this.rightShoulderPivot.rotation.x,
        -0.55 + clampedPitch * 0.72 + (moving ? Math.sin(this.walkPhase) * 0.05 : breath * 0.5),
        14,
        dt,
      );
      this.rightElbowPivot.rotation.x = THREE.MathUtils.damp(
        this.rightElbowPivot.rotation.x,
        -0.98 + clampedPitch * 0.28,
        14,
        dt,
      );
    }

    const safeDt = Math.min(dt, 0.05);
    const stiffness = 120;
    const damping = 13;
    const targetLWX = moving ? Math.sin(this.walkPhase - 0.55) * (0.22 + runFactor * 0.16) : breath * 1.4;
    const targetLWZ = -yawRate * 0.045 + (this.activeEmote === 'wave' ? Math.sin(this.emoteTime * 11) * 0.35 : 0);
    const targetRWX = moving ? -Math.sin(this.walkPhase - 0.45) * (0.09 + runFactor * 0.06) : -breath * 0.9;
    const targetRWY = -yawRate * 0.065;

    this.leftWristVelX += ((targetLWX - this.leftWristX) * stiffness - this.leftWristVelX * damping) * safeDt;
    this.leftWristX += this.leftWristVelX * safeDt;
    this.leftWristVelZ += ((targetLWZ - this.leftWristZ) * stiffness - this.leftWristVelZ * damping) * safeDt;
    this.leftWristZ += this.leftWristVelZ * safeDt;
    this.rightWristVelX += ((targetRWX - this.rightWristX) * stiffness - this.rightWristVelX * damping) * safeDt;
    this.rightWristX += this.rightWristVelX * safeDt;
    this.rightWristVelY += ((targetRWY - this.rightWristY) * stiffness - this.rightWristVelY * damping) * safeDt;
    this.rightWristY += this.rightWristVelY * safeDt;

    this.leftWristPivot.rotation.set(this.leftWristX, 0, this.leftWristZ);
    this.rightWristPivot.rotation.set(this.rightWristX, this.rightWristY, 0);

    this.nameSprite.position.y = THREE.MathUtils.damp(
      this.nameSprite.position.y,
      this.crouching ? 1.64 : 2.02,
      10,
      dt,
    );

    const active = this.flashlightOn && !this.hiding;
    this.flashlightSpot.intensity = active ? 3.8 : 0;
    this.lensMat.emissiveIntensity = active ? 3.2 : 0;
    this.beamMesh.visible = active;
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
  }
}

/* --- PROCEDURAL NON-PLASTIC PBR TEXTURE GENERATORS --- */

function createWeatheredClothTexture(
  baseColor: string,
  seed: number,
  bloodIntensity: number,
  isInnerTee: boolean,
): THREE.CanvasTexture {
  const rand = createSeededRandom(seed);
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 128, 128);

  // Subtle woven twill / cotton grain
  for (let y = 0; y < 128; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.055)';
    ctx.fillRect(0, y, 128, 1);
  }
  for (let x = 0; x < 128; x += 3) {
    ctx.fillStyle = x % 6 === 0 ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.03)';
    ctx.fillRect(x, 0, 1, 128);
  }

  // Seams & soft stitched folds
  ctx.strokeStyle = 'rgba(18,15,13,0.22)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(64, 0);
  ctx.lineTo(64, 128);
  ctx.stroke();
  ctx.setLineDash([]);

  // Dirt, dust & worn grime smudges
  for (let i = 0; i < 8; i++) {
    const gx = rand() * 128;
    const gy = rand() * 128;
    const r = 14 + rand() * 20;
    const grad = ctx.createRadialGradient(gx, gy, 2, gx, gy, r);
    grad.addColorStop(0, `rgba(26,20,14,${0.18 + rand() * 0.14})`);
    grad.addColorStop(1, 'rgba(26,20,14,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(gx - r, gy - r, r * 2, r * 2);
  }

  // Dried crimson blood stains matching reference artwork
  const bloodCount = Math.round((isInnerTee ? 5 : 3) * bloodIntensity);
  for (let i = 0; i < bloodCount; i++) {
    const bx = 24 + rand() * 80;
    const by = 22 + rand() * 84;
    const br = 8 + rand() * 16;
    const grad = ctx.createRadialGradient(bx, by, 1, bx, by, br);
    grad.addColorStop(0, `rgba(88,18,16,${0.48 * bloodIntensity})`);
    grad.addColorStop(0.55, `rgba(68,14,12,${0.26 * bloodIntensity})`);
    grad.addColorStop(1, 'rgba(68,14,12,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(bx - br, by - br, br * 2, br * 2);
  }

  // Subtle fabric micro-fray speckles
  for (let i = 0; i < 360; i++) {
    const x = rand() * 128;
    const y = rand() * 128;
    const alpha = rand() * 0.06;
    ctx.fillStyle = rand() > 0.5 ? `rgba(20,16,12,${alpha})` : `rgba(230,226,216,${alpha})`;
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNaturalSkinTexture(
  baseColor: string,
  seed: number,
  bloodIntensity: number,
  _stubble: boolean,
): THREE.CanvasTexture {
  const rand = createSeededRandom(seed);
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 128, 128);

  // Subtle mottled skin tone variation (natural subsurface warmth + dirt)
  for (let i = 0; i < 10; i++) {
    const sx = rand() * 128;
    const sy = rand() * 128;
    const r = 12 + rand() * 20;
    const grad = ctx.createRadialGradient(sx, sy, 2, sx, sy, r);
    const tone = i % 2 === 0 ? 'rgba(92,46,34,0.12)' : 'rgba(28,22,18,0.12)';
    grad.addColorStop(0, tone);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
  }

  // Minor scrape / dried blood smudges on forearms/shoulders
  const stains = Math.max(1, Math.round(3 * bloodIntensity));
  for (let i = 0; i < stains; i++) {
    const bx = rand() * 128;
    const by = rand() * 128;
    const br = 6 + rand() * 10;
    const grad = ctx.createRadialGradient(bx, by, 1, bx, by, br);
    grad.addColorStop(0, `rgba(98,22,20,${0.32 * bloodIntensity})`);
    grad.addColorStop(1, 'rgba(98,22,20,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(bx - br, by - br, br * 2, br * 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFaceSkinTexture(
  baseColor: string,
  seed: number,
  stubble: boolean,
  bloodIntensity: number,
): THREE.CanvasTexture {
  const rand = createSeededRandom(seed);
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 128, 128);

  // Subtle cheekbone warmth & eye contour shading
  const blushGrad = ctx.createRadialGradient(64, 68, 8, 64, 68, 48);
  blushGrad.addColorStop(0, 'rgba(130,52,44,0.12)');
  blushGrad.addColorStop(1, 'rgba(130,52,44,0)');
  ctx.fillStyle = blushGrad;
  ctx.fillRect(0, 0, 128, 128);

  // Light stubble shadow on lower jaw for Daniel & Mark
  if (stubble) {
    const stubbleGrad = ctx.createLinearGradient(0, 74, 0, 120);
    stubbleGrad.addColorStop(0, 'rgba(20,16,14,0)');
    stubbleGrad.addColorStop(0.55, 'rgba(20,16,14,0.22)');
    stubbleGrad.addColorStop(1, 'rgba(20,16,14,0.28)');
    ctx.fillStyle = stubbleGrad;
    ctx.fillRect(28, 74, 72, 48);
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = 'rgba(16,12,10,0.22)';
      ctx.fillRect(32 + rand() * 64, 80 + rand() * 38, 1, 1);
    }
  }

  // Minor cheek scratch/blood smudge matching reference portraits
  if (bloodIntensity > 0.2) {
    const grad = ctx.createRadialGradient(78, 56, 1, 78, 56, 9);
    grad.addColorStop(0, `rgba(116,24,22,${0.36 * bloodIntensity})`);
    grad.addColorStop(1, 'rgba(116,24,22,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(68, 46, 20, 20);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFabricBumpTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 2) {
    for (let x = 0; x < 64; x += 2) {
      const v = ((x + y) % 4 === 0 ? 152 : 104) + Math.floor((Math.random() - 0.5) * 18);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function createSkinBumpTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 420; i++) {
    const v = 114 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(Math.random() * 64, Math.random() * 64, 1, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createNameSpriteTexture(label: string, colorHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);

  ctx.fillStyle = 'rgba(6, 12, 13, 0.84)';
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(12, 10, 232, 44, 12);
  ctx.fill();
  ctx.stroke();

  ctx.font = 'bold 26px "Cairo", system-ui, sans-serif';
  ctx.fillStyle = '#f2f7f5';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label.slice(0, 14), 128, 33);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
