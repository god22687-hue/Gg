import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HorrorAudioEngine } from './audio';
import {
  buildAllFloors,
  ContainerRecord,
  DoorRecord,
  evaluateFloorAndStairHeight,
  FloorBuildResult,
  RunningFaucetRecord,
  WING_DIVIDER_X,
} from './hospitalBuilder';
import { CollisionWorld } from './physics';
import {
  createCodeNoteTexture,
  createDustParticles,
  createECGMonitor,
  createFluorescentFixture,
  createHospitalBed,
  createHospitalChair,
  createHospitalDoor,
  createHospitalExterior,
  createIVStand,
  createMaterialPalette,
  createMoonlitWindow,
  createOpenableMedicalTable,
  createOpenableNightstand,
  createOpenableWardCabinet,
  MaterialPalette,
} from './props';
import { createDynamicCodeNoteTexture, createPhase2ItemMesh } from './propsPhase2';
import { createCrowModel, createStalkerModel } from './propsPhase3';
import {
  BASEMENT_FLOOR_IDX,
  BASEMENT_Y,
  buildBasementAndCourtyard,
  COURTYARD_FLOOR_IDX,
  COURTYARD_Y,
  Phase3WorldResult,
} from './worldPhase3';
import { createProceduralTextures, ECGScreenTexture, ProceduralTextureSet } from './textures';
import { PlayerPosePayload, WorldSyncEvent } from './multiplayer';
import { RemoteSurvivorAvatar } from './remoteAvatar';
import {
  ActiveKeypadData,
  CLUE_NOTES,
  ClueNoteData,
  ControlMode,
  DeathCause,
  GraphicsQuality,
  HudSnapshot,
  InteractPrompt,
  INTRO_SUBTITLES,
  InventoryItem,
  ItemKind,
  MAX_INVENTORY_SLOTS,
  MAX_SURVIVAL_DAYS,
  ScreenMode,
  SECRET_DOOR_CODE,
  STRINGS,
} from './types';

interface InteractableEntry {
  id: string;
  floorIdx: number; // -1 = always, 0..3 = specific floor
  mesh: THREE.Object3D;
  prompt: () => InteractPrompt;
  maxDist: number;
  active: () => boolean;
}

interface WorldItemEntity {
  uid: string;
  kind: ItemKind;
  floorIdx: number;
  nameAr: string;
  nameEn: string;
  noteData?: ClueNoteData;
  containerId?: string;
  mesh: THREE.Group;
  picked: boolean;
  falling: boolean;
  vy: number;
  groundY: number;
  origParent: THREE.Object3D;
  origFloorIdx: number;
  origLocalPos: THREE.Vector3;
  origRotY: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onNoteOpen: () => void;
  onCodeNoteOpen: (note: ClueNoteData) => void;
  onKeypadOpen: (keypad: ActiveKeypadData) => void;
  onTransientMessage: (
    kind:
      | 'need_item'
      | 'inv_full'
      | 'no_flashlight'
      | 'battery_empty'
      | 'battery_loaded'
      | 'door_unlocked'
      | 'hold_hint'
      | 'picked'
      | 'glass_broken'
      | 'planks_broken'
      | 'chain_cut'
      | 'gen_need_parts'
      | 'gen_on'
      | 'gen_off_gate'
      | 'stalker_stunned'
      | 'dog_distracted'
      | 'dog_scared'
      | 'snake_repelled'
      | 'snake_bite'
      | 'dog_bite'
      | 'trapped'
      | 'trap_free'
      | 'hiding'
      | 'caught_warn'
      | 'faucet_closed',
    extra?: string,
  ) => void;
  onIntroFinished: () => void;
  onAwakeningDone: () => void;
  onEscaped: (seconds: number, roomsExplored: number) => void;
  onCaught: (seconds: number, roomsExplored: number) => void;
  onPauseRequested: () => void;
  onRespawnStart?: (dayCount: number, text: string) => void;
}

// Pre-allocated scratch helpers (zero GC in loop)
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _lookTarget = new THREE.Vector3();
const _flashPos = new THREE.Vector3();
const _flashDir = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _centerNDC = new THREE.Vector2(0, 0);
const _resolveOut = { x: 0, z: 0 };
const _frustum = new THREE.Frustum();
const _projScreenMatrix = new THREE.Matrix4();
const _cullSphere = new THREE.Sphere(new THREE.Vector3(), 4.8);

const PLAYER_RADIUS = 0.28;
const STAND_EYE_HEIGHT = 1.62;
const CROUCH_EYE_HEIGHT = 0.96;

const ITEM_NAMES: Record<ItemKind, { ar: string; en: string }> = {
  flashlight: { ar: 'كشاف يدوي', en: 'Flashlight' },
  battery: { ar: 'بطارية', en: 'Battery' },
  key_404: { ar: 'مفتاح الغرفة 404', en: 'Room 404 Key' },
  key_wing_4w: { ar: 'مفتاح الجناح الغربي (ط4)', en: 'Floor 4 West Wing Key' },
  key_stair_4: { ar: 'مفتاح درج الطابق 4', en: 'Floor 4 Stairwell Key' },
  key_stair_3: { ar: 'مفتاح درج الطابق 3', en: 'Floor 3 Stairwell Key' },
  key_stair_2: { ar: 'مفتاح درج الطابق 2', en: 'Floor 2 Stairwell Key' },
  key_exit: { ar: 'مفتاح باب الحوش', en: 'Courtyard Exit Key' },
  car_key: { ar: 'مفتاح السيارة', en: 'Car Key' },
  safe_key: { ar: 'مفتاح خزنة الحارس', en: 'Safe Key' },
  guard_key: { ar: 'مفتاح غرفة الحارس', en: 'Guard House Key' },
  master_key: { ar: 'المفتاح الرئيسي للبوابة', en: 'Gate Master Key' },
  nurse_key: { ar: 'مفتاح مكتب الممرضات', en: 'Nurse Desk Key' },
  screwdriver: { ar: 'مفك براغي', en: 'Screwdriver' },
  crowbar: { ar: 'عتلة حديدية', en: 'Crowbar' },
  hammer: { ar: 'مطرقة', en: 'Hammer' },
  wire_cutter: { ar: 'قاطع الأسلاك', en: 'Wire Cutter' },
  gear: { ar: 'ترس المولد', en: 'Generator Gear' },
  car_battery: { ar: 'بطارية سيارة', en: 'Car Battery' },
  meat: { ar: 'قطعة لحم', en: 'Meat' },
  code_note: { ar: 'ورقة رمز سري', en: 'Secret Code Note' },
};

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class HospitalEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: EngineCallbacks;
  private readonly audio: HorrorAudioEngine;
  private readonly isSoftwareGl: boolean;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly textures: ProceduralTextureSet;
  private readonly codeNoteTex: THREE.CanvasTexture;
  private readonly palette: MaterialPalette;
  private readonly ecgTex: ECGScreenTexture;
  private readonly collisions = new CollisionWorld();
  private readonly dust: ReturnType<typeof createDustParticles>;
  private readonly exterior: ReturnType<typeof createHospitalExterior>;
  private readonly builtWorld: FloorBuildResult;
  private readonly phase3: Phase3WorldResult;

  // Phase 3 Entities: Stalker, Crow, Hiding, Health, Traps
  private readonly stalkerModel = createStalkerModel();
  private stalkerX = 4.0;
  private stalkerZ = 5.78;
  private stalkerFloorIdx = 2; // Starts on Floor 2 calmly
  private stalkerYaw = 0;
  private stalkerState: 'patrol' | 'investigate' | 'chase' | 'stunned' = 'patrol';
  private stalkerTargetX = -6.0;
  private stalkerTargetZ = 5.78;
  private stalkerTargetFloor = 2;
  private stalkerStunTimer = 0;
  private stalkerStepTimer = 0;
  private stalkerPhase = 0;
  private dangerLevel = 0;
  private heartbeatTimer = 0;
  private lastSawPlayerAt = -999;

  private readonly crowObj = createCrowModel();
  private crowTriggered = false;
  private crowTimer = 0;
  private owlTimer = 8.0;

  private health = 100;
  private isHiding = false;
  private activeHideId: string | null = null;
  private hideReturnX = 0;
  private hideReturnZ = 0;
  private hideSawWarning = false;
  private hideBreathTimer = 0;
  private faucetAlertTimer = 0;
  private trappedInId: string | null = null;
  private trapProgress = 0;
  private weaponCooldown = 0;
  private screenShake = 0;

  private readonly interactables: InteractableEntry[] = [];
  private readonly worldItems: WorldItemEntity[] = [];
  private readonly allDoors = new Map<string, DoorRecord>();
  private readonly allContainers = new Map<string, ContainerRecord>();
  private readonly extraTextures: THREE.CanvasTexture[] = [];
  private readonly remoteAvatars = new Map<string, RemoteSurvivorAvatar>();
  private worldEventEmitter: ((ev: WorldSyncEvent) => void) | null = null;
  private isApplyingRemote = false;

  // Handcrafted Hero Room 404 Group (lives on Floor 4 -> floorIdx = 0)
  private readonly room404Group = new THREE.Group();
  private room404Visited = true;
  private door404Ref!: DoorRecord;

  // Animated Atmosphere
  private curtainLeft!: THREE.Mesh;
  private curtainRight!: THREE.Mesh;
  private ecgScreenMat!: THREE.MeshStandardMaterial;
  private ecgActive = true;
  private ecgLight!: THREE.PointLight;
  private ecgWorldPos = new THREE.Vector3(-2.72, 1.35, -2.42);
  private flickerTimer = 0;
  private flickerState = 1;

  // Flashlight Rig
  private readonly flashlight: THREE.SpotLight;
  private readonly flashlightTarget = new THREE.Object3D();
  private flashlightOn = false;
  private flashlightBattery = 100;

  // Inventory (5 slots max, starts EMPTY!)
  private inventory: (InventoryItem | null)[] = Array(MAX_INVENTORY_SLOTS).fill(null);
  private selectedSlot = 0;

  // Hold-to-Unlock state
  private holdInteractActive = false;
  private holdProgress = 0;
  private holdTargetId: string | null = null;
  private holdScrapeTimer = 0;

  // Game mode & player state
  private mode: ScreenMode = 'menu';
  private paused = false;
  private sensitivity = 1.0;
  private controlMode: ControlMode = 'touch';
  private dayCount = 1;
  private respawnText: string | null = null;
  private deathCause: DeathCause | null = null;
  private deathMessage: string | null = null;
  private spawnGraceTimer = 14;
  private respawnTimerId: number | null = null;
  private introBoostHemi!: THREE.HemisphereLight;
  private introBoostDir!: THREE.DirectionalLight;
  private gameplayAmbient!: THREE.AmbientLight;
  private gameplayHemi!: THREE.HemisphereLight;
  private gameplayMoonKey!: THREE.DirectionalLight;
  private activeHidePrompt: InteractPrompt | null = null;
  private readonly hideSpotMeta = new Map<
    string,
    { requireOpenContainerId?: string; isCab: boolean; floorIdx: number; x: number; z: number }
  >();
  private gamepadPrevButtons: boolean[] = [];

  private playerX = -0.68;
  private playerZ = -1.55;
  private playerFootY = 0;
  private activeFloorIdx = 0; // 0=F4, 1=F3, 2=F2, 3=F1, 4=B1, 5=Courtyard
  private eyeOffsetY = STAND_EYE_HEIGHT;
  private yaw = -Math.PI * 0.92;
  private pitch = 0;
  private headBobPhase = 0;
  private lastBobSinSign = 1;
  private crouching = false;
  private sprinting = false;
  private sprintHeld = false;
  private stamina = 100;
  private playSeconds = 0;

  // Inputs
  private joystickX = 0;
  private joystickY = 0;
  private readonly keysHeld = new Set<string>();
  private dragLooking = false;
  private dragLastX = 0;
  private dragLastY = 0;

  // Intro & Awakening state
  private introElapsed = 0;
  private introSubtitle: string | null = null;
  private introSubtitleProgress = 0;
  private introLanguage: 'ar' | 'en' = 'ar';
  private awakeningTime = 0;
  private readonly awakeningDuration = 8.4;
  private blackoutAlpha = 0;
  private hudReady = false;
  private introBlackoutTimerId: number | null = null;
  private introCompleteTimerId: number | null = null;

  private activePrompt: InteractPrompt | null = null;
  private activeKeypadDoorId: string | null = null;
  private raycastTimer = 0;
  private cullTimer = 0;
  private hudEmitTimer = 0;
  private elapsed = 0;

  private frameId = 0;
  private lastFrameMs = 0;
  private disposed = false;

  constructor(container: HTMLElement, audio: HorrorAudioEngine, callbacks: EngineCallbacks) {
    this.container = container;
    this.audio = audio;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    const aspect = width / height;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    // Android 60 FPS optimization: cap pixel ratio at 1.5 (1.0 on software WebGL)
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x010203);
    this.scene.fog = new THREE.FogExp2(0x020304, 0.185);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.02;
    pmrem.dispose();

    // Dynamic FOV: wider on portrait phones so narrow corridors feel clear & comfortable
    this.camera = new THREE.PerspectiveCamera(aspect < 1 ? 76 : 66, aspect, 0.08, 120);
    this.scene.add(this.camera);

    const maxAniso = Math.min(this.renderer.capabilities.getMaxAnisotropy(), 8);
    this.textures = createProceduralTextures(maxAniso);
    this.codeNoteTex = createCodeNoteTexture(SECRET_DOOR_CODE);
    this.palette = createMaterialPalette(this.textures, this.isSoftwareGl);
    this.ecgTex = new ECGScreenTexture(maxAniso);

    // Handheld flashlight spotlight — PRIMARY light source with crisp 512px mobile-friendly shadows!
    this.flashlight = new THREE.SpotLight(0xfff4da, 0, 26, Math.PI * 0.2, 0.42, 1.25);
    this.flashlight.castShadow = !this.isSoftwareGl;
    this.flashlight.shadow.mapSize.width = 512;
    this.flashlight.shadow.mapSize.height = 512;
    this.flashlight.shadow.bias = -0.0005;
    this.scene.add(this.flashlight);
    this.scene.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    // Exterior hospital zone at z = -68 for the 18s intro cutscene (unchanged!)
    this.exterior = createHospitalExterior(this.palette);
    this.exterior.group.position.set(0, 0, -68);
    this.scene.add(this.exterior.group);

    this.buildLighting();

    // Build all 4 floors (8 wings, 48 rooms, stairwell, progression!)
    this.builtWorld = buildAllFloors(
      this.scene,
      this.collisions,
      this.palette,
      this.textures,
      (w, h, rx) => this.createWallMesh(w, h, rx),
    );
    this.extraTextures.push(...this.builtWorld.extraTextures);

    // Build Phase 3: Basement B1 Parking Garage + Exterior Courtyard!
    this.phase3 = buildBasementAndCourtyard(
      this.scene,
      this.collisions,
      this.palette,
      this.textures,
    );

    // Mount Stalker AI figure & Corridor Scare Crow
    this.stalkerModel.group.position.set(this.stalkerX, -this.stalkerFloorIdx * 4.0, this.stalkerZ);
    this.scene.add(this.stalkerModel.group);

    this.crowObj.group.position.set(8.2, -4.0 + 1.25, 4.9); // Floor 3 corridor scare
    this.crowObj.group.visible = false;
    this.scene.add(this.crowObj.group);

    // Register all generated doors, containers, items, cars, panels, traps, hiding spots, generator, and gate!
    this.registerGeneratedWorld();
    this.registerPhase3World();

    // Mount handcrafted hero Room 404 inside Floor 4 (index 0) so it's culled seamlessly with Floor 4!
    this.builtWorld.floorGroups[0].add(this.room404Group);
    this.buildWard404();

    // Dust motes drifting across Room 404 & corridor
    this.dust = createDustParticles(200);
    this.scene.add(this.dust.points);

    // Apply initial smart culling (Floor 4 visible, other floors & courtyard hidden)
    this.updateCulling();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.lastFrameMs = performance.now();
    this.loop(this.lastFrameMs);
  }

  private buildLighting(): void {
    // True pitch-dark survival horror base lighting!
    this.gameplayAmbient = new THREE.AmbientLight(0x080d12, 0.02);
    this.scene.add(this.gameplayAmbient);

    this.gameplayHemi = new THREE.HemisphereLight(0x121e2a, 0x020303, 0.02);
    this.scene.add(this.gameplayHemi);

    this.gameplayMoonKey = new THREE.DirectionalLight(0x527aa6, 0.11);
    this.gameplayMoonKey.position.set(-10.5, 4.8, -0.4);
    this.gameplayMoonKey.target.position.set(0.8, 0.3, -0.2);
    this.gameplayMoonKey.castShadow = false; // Disable second heavy shadow pass for smooth 60 FPS on Android
    this.gameplayMoonKey.shadow.camera.left = -5.5;
    this.gameplayMoonKey.shadow.camera.right = 5.5;
    this.gameplayMoonKey.shadow.camera.top = 5.0;
    this.gameplayMoonKey.shadow.camera.bottom = -4.0;
    this.gameplayMoonKey.shadow.camera.near = 1;
    this.gameplayMoonKey.shadow.camera.far = 22;
    this.gameplayMoonKey.shadow.bias = -0.0006;
    this.gameplayMoonKey.shadow.normalBias = 0.02;
    this.scene.add(this.gameplayMoonKey);
    this.scene.add(this.gameplayMoonKey.target);

    // Cinematic fill lights enabled EXCLUSIVELY during Intro Cutscene for crystal clarity
    this.introBoostHemi = new THREE.HemisphereLight(0x6e92b8, 0x161d24, 0);
    this.scene.add(this.introBoostHemi);
    this.introBoostDir = new THREE.DirectionalLight(0x9cbfe0, 0);
    this.introBoostDir.position.set(-18, 18, -32);
    this.scene.add(this.introBoostDir);

    const windowGlow = new THREE.PointLight(0x466d96, 0.34, 4.8, 2.0);
    windowGlow.position.set(-2.75, 1.9, -0.1);
    this.room404Group.add(windowGlow);

    this.ecgLight = new THREE.PointLight(0x24d67e, 0.32, 2.5, 2.0);
    this.ecgLight.position.set(-2.55, 1.38, -1.95);
    this.room404Group.add(this.ecgLight);
  }

  private createWallMesh(w: number, h: number, repeatX: number): THREE.Mesh {
    const tex = this.textures.wallColor.clone();
    tex.needsUpdate = true;
    tex.repeat.set(repeatX, 1);
    const bump = this.textures.wallBump.clone();
    bump.needsUpdate = true;
    bump.repeat.set(repeatX, 1);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      bumpMap: bump,
      bumpScale: 0.02,
      roughness: 0.86,
      metalness: 0.04,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.18), mat);
    mesh.receiveShadow = true;
    return mesh;
  }

  private registerWorldItem(
    uid: string,
    kind: ItemKind,
    floorIdx: number,
    parent: THREE.Object3D,
    localPos: THREE.Vector3,
    rotY = 0,
    containerId?: string,
    noteId?: string,
  ): void {
    let customTex: THREE.CanvasTexture | undefined;
    let noteData: ClueNoteData | undefined;
    if (kind === 'code_note') {
      noteData = CLUE_NOTES[noteId || 'note_406'];
      if (noteId && noteId !== 'note_406') {
        customTex = createDynamicCodeNoteTexture(noteId.replace('note_', 'ROOM '), noteData.code);
        this.extraTextures.push(customTex);
      } else {
        customTex = this.codeNoteTex;
      }
    }

    const mesh = createPhase2ItemMesh(kind, this.palette, customTex);
    mesh.position.copy(localPos);
    mesh.rotation.y = rotY;
    parent.add(mesh);

    const names = ITEM_NAMES[kind];
    const entity: WorldItemEntity = {
      uid,
      kind,
      floorIdx,
      nameAr: noteData ? noteData.titleAr : names.ar,
      nameEn: noteData ? noteData.titleEn : names.en,
      noteData,
      containerId,
      mesh,
      picked: false,
      falling: false,
      vy: 0,
      groundY: -floorIdx * 4.0 + 0.015,
      origParent: parent,
      origFloorIdx: floorIdx,
      origLocalPos: localPos.clone(),
      origRotY: rotY,
    };
    this.worldItems.push(entity);

    this.interactables.push({
      id: `item_${uid}`,
      floorIdx: -1, // filtered dynamically via entity.floorIdx so dropped items work on any floor!
      mesh,
      maxDist: 2.45,
      active: () =>
        !entity.picked &&
        entity.floorIdx === this.activeFloorIdx &&
        this.isItemAccessible(entity),
      prompt: () => ({
        id: `item_${uid}`,
        kind: 'pickup_item',
        labelAr: `التقاط: ${entity.nameAr}`,
        labelEn: `Take: ${entity.nameEn}`,
      }),
    });
  }

  private isItemAccessible(entity: WorldItemEntity): boolean {
    if (entity.mesh.parent === this.scene) return true; // dropped on floor!
    if (entity.containerId) {
      const c = this.allContainers.get(entity.containerId);
      if (c) return c.open;
      const car = this.phase3.cars.find((p) => p.id === entity.containerId);
      if (car) return car.part === 'glass' ? car.broken : car.open;
      const pnl = this.phase3.panels.find((p) => p.id === entity.containerId);
      if (pnl) return pnl.open;
    }
    return true;
  }

  private getGateLocksLeft(): number {
    const g = this.phase3.gate;
    return (
      (g.planksRemoved ? 0 : 1) +
      (g.chainCut ? 0 : 1) +
      (g.elecDisabled ? 0 : 1) +
      (g.padlockRemoved ? 0 : 1)
    );
  }

  private hasMeleeWeapon(): boolean {
    return this.hasItemKind('hammer') || this.hasItemKind('crowbar');
  }

  private makeDoorPrompt(d: DoorRecord): InteractPrompt {
    if (d.lockType === 'exit' && !d.unlocked) {
      return {
        id: d.id,
        kind: 'door_exit',
        requiredItem: d.requiredItem,
        labelAr: 'فتح باب الخروج إلى الحوش (مفتاح باب الحوش)',
        labelEn: 'Unlock Courtyard Exit (Courtyard Key)',
      };
    }
    if (d.lockType === 'planks' && !d.unlocked) {
      return {
        id: d.id,
        kind: 'door_planks',
        requiredItem: 'hammer',
        labelAr: `كسر ألواح ${d.labelNameAr} (مطرقة/عتلة)`,
        labelEn: `Break Planks — ${d.labelNameEn} (Hammer/Crowbar)`,
      };
    }
    if (d.lockType === 'keypad' && !d.unlocked) {
      return {
        id: d.id,
        kind: 'door_keypad',
        keypadId: d.id,
        labelAr: `إدخال الرمز السري — ${d.labelNameAr}`,
        labelEn: `Enter Code — ${d.labelNameEn}`,
      };
    }
    if (d.lockType === 'hold' && !d.unlocked) {
      const toolAr = d.requiredItem ? ITEM_NAMES[d.requiredItem].ar : '';
      const toolEn = d.requiredItem ? ITEM_NAMES[d.requiredItem].en : '';
      return {
        id: d.id,
        kind: 'door_hold',
        requiredItem: d.requiredItem,
        labelAr: toolAr ? `فتح ${d.labelNameAr} (${toolAr})` : `فتح ${d.labelNameAr}`,
        labelEn: toolEn ? `Unlock ${d.labelNameEn} (${toolEn})` : `Unlock ${d.labelNameEn}`,
      };
    }
    if (d.lockType === 'key' && !d.unlocked) {
      const keyAr = d.requiredItem ? ITEM_NAMES[d.requiredItem].ar : '';
      const keyEn = d.requiredItem ? ITEM_NAMES[d.requiredItem].en : '';
      return {
        id: d.id,
        kind: 'door_key',
        requiredItem: d.requiredItem,
        labelAr: `${d.labelNameAr} (مقفل: ${keyAr})`,
        labelEn: `${d.labelNameEn} (Locked: ${keyEn})`,
      };
    }
    return {
      id: d.id,
      kind: 'door_open',
      labelAr: d.open ? `إغلاق ${d.labelNameAr}` : `فتح ${d.labelNameAr}`,
      labelEn: d.open ? `Close ${d.labelNameEn}` : `Open ${d.labelNameEn}`,
    };
  }

  private registerGeneratedWorld(): void {
    for (const d of this.builtWorld.doors) {
      this.allDoors.set(d.id, d);
    }
    for (const c of this.builtWorld.containers) {
      this.allContainers.set(c.id, c);
    }
    for (const di of this.builtWorld.doorInteractables) {
      const rec = this.allDoors.get(di.id);
      if (!rec) continue;
      this.interactables.push({
        id: di.id,
        floorIdx: di.floorIdx,
        mesh: di.mesh,
        maxDist: di.maxDist,
        active: () => true,
        prompt: () => this.makeDoorPrompt(rec),
      });
    }
    for (const ci of this.builtWorld.containerInteractables) {
      const rec = this.allContainers.get(ci.id);
      if (!rec) continue;
      this.interactables.push({
        id: ci.id,
        floorIdx: ci.floorIdx,
        mesh: ci.mesh,
        maxDist: ci.maxDist,
        active: () => true,
        prompt: () => ({
          id: ci.id,
          kind: rec.kind === 'drawer' ? 'container_drawer' : 'container_door',
          labelAr: rec.open ? `إغلاق ${rec.labelAr}` : `فتح ${rec.labelAr}`,
          labelEn: rec.open ? `Close ${rec.labelEn}` : `Open ${rec.labelEn}`,
        }),
      });
    }
    for (const item of this.builtWorld.itemSpecs) {
      this.registerWorldItem(
        item.uid,
        item.kind,
        item.floorIdx,
        item.parent,
        item.localPos,
        item.rotY ?? 0,
        item.containerId,
        item.noteId,
      );
    }
    // Register Phase 5 OR safe directly into phase3.panels list before registerPhase3World runs
    for (const s of this.builtWorld.extraSafes) {
      this.phase3.panels.push(s);
    }
    // Register Phase 5 open running water faucets (instant single-tap shutoff!)
    for (const f of this.builtWorld.faucets) {
      this.interactables.push({
        id: f.id,
        floorIdx: f.floorIdx,
        mesh: f.hitMesh,
        maxDist: 2.35,
        active: () => f.running,
        prompt: () => ({
          id: f.id,
          kind: 'faucet',
          labelAr: 'إغلاق صنبور المياه',
          labelEn: 'Turn Off Faucet',
        }),
      });
    }
  }

  private registerPhase3World(): void {
    // Register Guard House door & drawer
    for (const d of this.phase3.doors) this.allDoors.set(d.id, d);
    for (const c of this.phase3.containers) this.allContainers.set(c.id, c);
    for (const di of this.phase3.doorInteractables) {
      const rec = this.allDoors.get(di.id);
      if (!rec) continue;
      this.interactables.push({
        id: di.id,
        floorIdx: di.floorIdx,
        mesh: di.mesh,
        maxDist: di.maxDist,
        active: () => true,
        prompt: () => this.makeDoorPrompt(rec),
      });
    }
    for (const ci of this.phase3.containerInteractables) {
      const rec = this.allContainers.get(ci.id);
      if (!rec) continue;
      this.interactables.push({
        id: ci.id,
        floorIdx: ci.floorIdx,
        mesh: ci.mesh,
        maxDist: ci.maxDist,
        active: () => true,
        prompt: () => ({
          id: ci.id,
          kind: rec.kind === 'drawer' ? 'container_drawer' : 'container_door',
          labelAr: rec.open ? `إغلاق ${rec.labelAr}` : `فتح ${rec.labelAr}`,
          labelEn: rec.open ? `Close ${rec.labelEn}` : `Open ${rec.labelEn}`,
        }),
      });
    }

    // Register all Phase 3 basement/courtyard loot items
    for (const item of this.phase3.itemSpecs) {
      this.registerWorldItem(
        item.uid,
        item.kind,
        item.floorIdx,
        item.parent,
        item.localPos,
        item.rotY ?? 0,
        item.containerId,
        item.noteId,
      );
    }

    // Register parked car parts (trunk / hood / breakable glass window)
    for (const cp of this.phase3.cars) {
      this.interactables.push({
        id: cp.id,
        floorIdx: cp.floorIdx,
        mesh: cp.hitMesh,
        maxDist: 2.8,
        active: () => (cp.part === 'glass' ? !cp.broken : true),
        prompt: () => {
          if (cp.part === 'glass') {
            return {
              id: cp.id,
              kind: 'car_glass',
              requiredItem: 'hammer',
              labelAr: 'كسر زجاج السيارة (مطرقة/عتلة)',
              labelEn: 'Smash Car Glass (Hammer/Crowbar)',
            };
          }
          if (cp.part === 'trunk') {
            return {
              id: cp.id,
              kind: 'car_trunk',
              requiredItem: cp.unlocked ? undefined : cp.requiredItem,
              labelAr: cp.open
                ? 'إغلاق صندوق السيارة'
                : cp.unlocked
                  ? 'فتح صندوق السيارة'
                  : cp.requiredItem === 'car_key'
                    ? 'فتح صندوق السيارة (مفتاح السيارة / عتلة)'
                    : 'فتح صندوق السيارة (عتلة)',
              labelEn: cp.open
                ? 'Close Car Trunk'
                : cp.unlocked
                  ? 'Open Car Trunk'
                  : cp.requiredItem === 'car_key'
                    ? 'Unlock Trunk (Car Key / Crowbar)'
                    : 'Pry Trunk (Crowbar)',
            };
          }
          return {
            id: cp.id,
            kind: 'car_hood',
            requiredItem: cp.unlocked ? undefined : 'crowbar',
            labelAr: cp.open
              ? 'إغلاق غطاء المحرك'
              : cp.unlocked
                ? 'فتح غطاء المحرك'
                : 'فتح غطاء المحرك (عتلة)',
            labelEn: cp.open
              ? 'Close Hood'
              : cp.unlocked
                ? 'Open Hood'
                : 'Pry Hood (Crowbar)',
          };
        },
      });
    }

    // Register Electrical Panel, Air Vent & Guard House Safe
    for (const p of this.phase3.panels) {
      this.interactables.push({
        id: p.id,
        floorIdx: p.floorIdx,
        mesh: p.hitMesh,
        maxDist: 2.5,
        active: () => !p.open,
        prompt: () => ({
          id: p.id,
          kind: p.kind === 'safe' ? 'safe_lock' : p.kind === 'elec' ? 'elec_panel' : 'vent_grate',
          requiredItem: p.requiredItem,
          labelAr: p.kind === 'safe' ? p.labelAr : `فك ${p.labelAr}`,
          labelEn: p.kind === 'safe' ? p.labelEn : `Unscrew ${p.labelEn}`,
        }),
      });
    }

    // Register Basement Backup Generator
    this.interactables.push({
      id: 'b1_generator',
      floorIdx: BASEMENT_FLOOR_IDX,
      mesh: this.phase3.generator.interactMesh,
      maxDist: 2.8,
      active: () => !this.phase3.generator.running,
      prompt: () => ({
        id: 'b1_generator',
        kind: 'generator',
        labelAr: this.phase3.generator.running
          ? 'المولد يعمل'
          : 'تشغيل المولد (الترس + بطارية السيارة)',
        labelEn: this.phase3.generator.running
          ? 'Generator Running'
          : 'Start Generator (Gear + Car Battery)',
      }),
    });

    // Register Fortified Courtyard Escape Gate (4 physical locks — instant single tap each!)
    this.interactables.push({
      id: 'cy_escape_gate',
      floorIdx: COURTYARD_FLOOR_IDX,
      mesh: this.phase3.gate.interactMesh,
      maxDist: 3.4,
      active: () => !this.phase3.gate.open,
      prompt: () => {
        const g = this.phase3.gate;
        if (!g.planksRemoved) {
          return {
            id: 'cy_escape_gate',
            kind: 'gate_lock',
            requiredItem: 'hammer',
            labelAr: 'قفل (1/4): كسر الألواح الخشبية (مطرقة/عتلة)',
            labelEn: 'Lock (1/4): Break Planks (Hammer/Crowbar)',
          };
        }
        if (!g.chainCut) {
          return {
            id: 'cy_escape_gate',
            kind: 'gate_lock',
            requiredItem: 'wire_cutter',
            labelAr: 'قفل (2/4): قطع السلسلة المعدنية (قاطع الأسلاك)',
            labelEn: 'Lock (2/4): Cut Chain (Wire Cutter)',
          };
        }
        if (!g.elecDisabled) {
          return {
            id: 'cy_escape_gate',
            kind: 'gate_lock',
            labelAr: this.phase3.generator.running
              ? 'قفل (3/4): تعطيل القفل الإلكتروني'
              : 'قفل (3/4): شغّل مولد القبو B1 أولًا!',
            labelEn: this.phase3.generator.running
              ? 'Lock (3/4): Disable Electronic Lock'
              : 'Lock (3/4): Start Basement Generator First!',
          };
        }
        if (!g.padlockRemoved) {
          return {
            id: 'cy_escape_gate',
            kind: 'gate_lock',
            requiredItem: 'master_key',
            labelAr: 'قفل (4/4): فتح القفل الرئيسي (المفتاح الرئيسي)',
            labelEn: 'Lock (4/4): Unlock Master Padlock (Master Key)',
          };
        }
        return {
          id: 'cy_escape_gate',
          kind: 'gate_lock',
          labelAr: 'فتح بوابة الهروب!',
          labelEn: 'Open Escape Gate!',
        };
      },
    });

    // Register Patient Room Bed & Cabinet Hiding Spots from builtWorld
    for (const hs of this.builtWorld.hideSpotDefs) {
      const isCab = hs.kind === 'cabinet';
      this.phase3.hideSpots.push({
        id: hs.id,
        floorIdx: hs.floorIdx,
        kind: hs.kind,
        x: hs.x,
        z: hs.z,
        y: -hs.floorIdx * 4.0 + (isCab ? 1.34 : 0.36),
        exitX: hs.exitX,
        exitZ: hs.exitZ,
        lookYaw: hs.lookYaw,
        hitMesh: hs.mesh as THREE.Mesh,
        labelAr: isCab ? 'الاختباء داخل الخزانة' : 'الاختباء تحت السرير',
        labelEn: isCab ? 'Hide in Cabinet' : 'Hide Under Bed',
      });
      this.hideSpotMeta.set(hs.id, {
        requireOpenContainerId: hs.requireOpenContainerId,
        isCab,
        floorIdx: hs.floorIdx,
        x: hs.x,
        z: hs.z,
      });
    }
  }

  private buildWard404(): void {
    const roomW = 6.8;
    const roomL = 8.0;
    const roomH = 3.35;
    const g = this.room404Group;

    const floorMat = new THREE.MeshStandardMaterial({
      map: this.textures.floorColor,
      roughnessMap: this.textures.floorRoughness,
      bumpMap: this.textures.floorBump,
      bumpScale: 0.015,
      roughness: 0.92,
      metalness: 0.08,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomL), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    g.add(floor);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(roomW, roomL),
      new THREE.MeshStandardMaterial({
        map: this.textures.ceilingColor,
        bumpMap: this.textures.ceilingBump,
        bumpScale: 0.015,
        roughness: 0.94,
      }),
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = roomH;
    g.add(ceiling);

    // Dead fluorescent light housing inside Room 404 (pitch dark!)
    const deadFixture = createFluorescentFixture(this.palette, false);
    deadFixture.group.position.set(0.2, roomH, -0.35);
    g.add(deadFixture.group);

    const ventFrame = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.04, 0.42), this.palette.darkSteel);
    ventFrame.position.set(-1.55, roomH - 0.02, -1.6);
    g.add(ventFrame);

    // North wall (-Z)
    const wallN = this.createWallMesh(roomW + 0.36, roomH, 2.5);
    wallN.position.set(0, roomH * 0.5, -4.09);
    g.add(wallN);
    this.collisions.addBox('wall_n', -3.6, 3.6, -4.2, -3.95, true, 0);

    // East wall (+X)
    const wallE = this.createWallMesh(roomL + 0.36, roomH, 3);
    wallE.rotation.y = Math.PI / 2;
    wallE.position.set(3.49, roomH * 0.5, 0);
    g.add(wallE);
    this.collisions.addBox('wall_e', 3.35, 3.65, -4.15, 4.15, true, 0);

    // West wall (-X) around moonlit window
    const wallWBottom = this.createWallMesh(roomL + 0.36, 1.08, 3);
    wallWBottom.rotation.y = Math.PI / 2;
    wallWBottom.position.set(-3.49, 0.54, 0);
    g.add(wallWBottom);
    const wallWTop = this.createWallMesh(roomL + 0.36, roomH - 2.73, 3);
    wallWTop.rotation.y = Math.PI / 2;
    wallWTop.position.set(-3.49, 2.73 + (roomH - 2.73) * 0.5, 0);
    g.add(wallWTop);
    const wallWLeft = this.createWallMesh(2.6, 1.65, 1);
    wallWLeft.rotation.y = Math.PI / 2;
    wallWLeft.position.set(-3.49, 1.905, -2.7);
    g.add(wallWLeft);
    const wallWRight = this.createWallMesh(2.8, 1.65, 1.1);
    wallWRight.rotation.y = Math.PI / 2;
    wallWRight.position.set(-3.49, 1.905, 2.6);
    g.add(wallWRight);
    this.collisions.addBox('wall_w', -3.65, -3.35, -4.15, 4.15, true, 0);

    const win = createMoonlitWindow(this.palette, this.textures);
    win.group.rotation.y = Math.PI / 2;
    win.group.position.set(-3.42, 1.905, -0.1);
    g.add(win.group);
    this.curtainLeft = win.curtainLeft;
    this.curtainRight = win.curtainRight;

    // Door 404 (requires Brass Key from nightstand drawer!)
    const door404 = createHospitalDoor(this.palette, this.textures.plaque404);
    door404.frameGroup.position.set(0.8, 0, 4.09);
    this.builtWorld.floorGroups[0].add(door404.frameGroup);
    this.collisions.addBox('door_404', 0.22, 1.38, 3.96, 4.22, true, 0);

    this.door404Ref = {
      id: 'door_404',
      floorIdx: 0,
      pivot: door404.hingePivot,
      unlocked: false,
      open: false,
      angle: 0,
      openDir: 1.56,
      colliderId: 'door_404',
      lockType: 'key',
      requiredItem: 'key_404',
      labelNameAr: 'باب الغرفة 404',
      labelNameEn: 'Room 404',
    };
    this.allDoors.set('door_404', this.door404Ref);
    this.interactables.push({
      id: 'door_404',
      floorIdx: 0,
      mesh: door404.interactMesh,
      maxDist: 2.6,
      active: () => true,
      prompt: () => this.makeDoorPrompt(this.door404Ref),
    });

    // Detailed Hero Room 404 Furniture
    const bed = createHospitalBed(this.palette);
    bed.position.set(-1.65, 0, -2.25);
    g.add(bed);
    this.collisions.addCenterSize('bed_404', -1.65, -2.25, 1.18, 2.24, true, 0);

    const iv = createIVStand(this.palette);
    iv.position.set(-0.62, 0, -2.52);
    iv.rotation.y = 0.25;
    g.add(iv);
    this.collisions.addCenterSize('iv_404', -0.62, -2.52, 0.48, 0.48, true, 0);

    const ecg = createECGMonitor(this.palette, this.ecgTex.texture);
    ecg.group.position.set(-2.72, 0, -2.42);
    ecg.group.rotation.y = 0.52;
    g.add(ecg.group);
    this.ecgScreenMat = ecg.screenMat;
    this.ecgWorldPos.set(-2.72, 1.35, -2.42);
    this.collisions.addCenterSize('ecg_404', -2.72, -2.42, 0.5, 0.5, true, 0);
    this.interactables.push({
      id: 'ecg_monitor',
      floorIdx: 0,
      mesh: ecg.screenMesh,
      maxDist: 2.3,
      active: () => true,
      prompt: () => ({
        id: 'ecg_monitor',
        kind: 'ecg_monitor',
        labelAr: this.ecgActive ? 'إيقاف جهاز النبضات' : 'تشغيل جهاز النبضات',
        labelEn: this.ecgActive ? 'Mute Pulse Monitor' : 'Turn On Monitor',
      }),
    });

    // Openable Nightstand Drawer holding Key 404
    const stand = createOpenableNightstand(this.palette);
    stand.group.position.set(-0.55, 0, -3.52);
    g.add(stand.group);
    this.collisions.addCenterSize('ns_404', -0.55, -3.52, 0.56, 0.52, true, 0);
    const ns404Rec: ContainerRecord = {
      id: 'ns_404',
      floorIdx: 0,
      kind: 'drawer',
      open: false,
      current: 0,
      openValue: 0.34,
      baseZ: 0,
      target: stand.drawerGroup,
      labelAr: 'درج الكومودينو',
      labelEn: 'Nightstand Drawer',
    };
    this.allContainers.set('ns_404', ns404Rec);
    this.interactables.push({
      id: 'ns_404',
      floorIdx: 0,
      mesh: stand.drawerHit,
      maxDist: 2.3,
      active: () => true,
      prompt: () => ({
        id: 'ns_404',
        kind: 'container_drawer',
        labelAr: ns404Rec.open ? 'إغلاق درج الكومودينو' : 'فتح درج الكومودينو',
        labelEn: ns404Rec.open ? 'Close Drawer' : 'Open Drawer',
      }),
    });
    this.registerWorldItem('key_404', 'key_404', 0, stand.drawerGroup, stand.itemMountLocal, 0.35, 'ns_404');

    // Openable Metal Table Drawer holding Code Note 4072 + Spare Battery
    const table = createOpenableMedicalTable(this.palette);
    table.group.position.set(2.15, 0, -2.25);
    table.group.rotation.y = -0.14;
    g.add(table.group);
    this.collisions.addCenterSize('med_table_404', 2.15, -2.25, 1.48, 0.85, true, 0);

    this.interactables.push({
      id: 'patient_note',
      floorIdx: 0,
      mesh: table.noteInteractMesh,
      maxDist: 2.4,
      active: () => true,
      prompt: () => ({
        id: 'patient_note',
        kind: 'patient_note',
        labelAr: 'قراءة سجل المريض',
        labelEn: 'Read Patient Chart',
      }),
    });
    const tbl404Rec: ContainerRecord = {
      id: 'tbl_404',
      floorIdx: 0,
      kind: 'drawer',
      open: false,
      current: 0,
      openValue: 0.36,
      baseZ: 0.08,
      target: table.drawerGroup,
      labelAr: 'درج الطاولة',
      labelEn: 'Table Drawer',
    };
    this.allContainers.set('tbl_404', tbl404Rec);
    this.interactables.push({
      id: 'tbl_404',
      floorIdx: 0,
      mesh: table.drawerHit,
      maxDist: 2.4,
      active: () => true,
      prompt: () => ({
        id: 'tbl_404',
        kind: 'container_drawer',
        labelAr: tbl404Rec.open ? 'إغلاق درج الطاولة' : 'فتح درج الطاولة',
        labelEn: tbl404Rec.open ? 'Close Table Drawer' : 'Open Table Drawer',
      }),
    });
    this.registerWorldItem('code_note_406', 'code_note', 0, table.drawerGroup, table.noteMountLocal, 0.14, 'tbl_404', 'note_406');
    this.registerWorldItem('battery_tbl_404', 'battery', 0, table.drawerGroup, table.batteryMountLocal, 0.6, 'tbl_404');

    const chair = createHospitalChair(this.palette);
    chair.position.set(1.42, 0, -1.18);
    chair.rotation.y = 0.72;
    g.add(chair);
    this.collisions.addCenterSize('chair_404', 1.42, -1.18, 0.55, 0.55, true, 0);

    // Openable Hollow Steel Cabinet holding FLASHLIGHT + SPARE BATTERY
    const cabinet = createOpenableWardCabinet(this.palette);
    cabinet.group.position.set(2.98, 0, 1.65);
    cabinet.group.rotation.y = -Math.PI / 2;
    g.add(cabinet.group);
    this.collisions.addCenterSize('cab_404', 2.98, 1.65, 0.62, 1.14, true, 0);

    const cabLRec: ContainerRecord = {
      id: 'cabL_404',
      floorIdx: 0,
      kind: 'door',
      open: false,
      current: 0,
      openValue: -1.85,
      target: cabinet.leftDoorPivot,
      labelAr: 'باب الخزانة',
      labelEn: 'Cabinet Door',
    };
    const cabRRec: ContainerRecord = {
      id: 'cabR_404',
      floorIdx: 0,
      kind: 'door',
      open: false,
      current: 0,
      openValue: 1.85,
      target: cabinet.rightDoorPivot,
      labelAr: 'باب الخزانة',
      labelEn: 'Cabinet Door',
    };
    this.allContainers.set('cabL_404', cabLRec);
    this.allContainers.set('cabR_404', cabRRec);

    this.interactables.push({
      id: 'cabL_404',
      floorIdx: 0,
      mesh: cabinet.leftDoorHit,
      maxDist: 2.5,
      active: () => true,
      prompt: () => ({
        id: 'cabL_404',
        kind: 'container_door',
        labelAr: cabLRec.open ? 'إغلاق باب الخزانة' : 'فتح باب الخزانة',
        labelEn: cabLRec.open ? 'Close Cabinet Door' : 'Open Cabinet Door',
      }),
    });
    this.interactables.push({
      id: 'cabR_404',
      floorIdx: 0,
      mesh: cabinet.rightDoorHit,
      maxDist: 2.5,
      active: () => true,
      prompt: () => ({
        id: 'cabR_404',
        kind: 'container_door',
        labelAr: cabRRec.open ? 'إغلاق باب الخزانة' : 'فتح باب الخزانة',
        labelEn: cabRRec.open ? 'Close Cabinet Door' : 'Open Cabinet Door',
      }),
    });

    this.registerWorldItem('flashlight_1', 'flashlight', 0, cabinet.group, cabinet.shelfMidWorldLocal, 0.25, 'cabL_404');
    this.registerWorldItem('battery_cab_404', 'battery', 0, cabinet.group, cabinet.shelfLowWorldLocal, -0.35, 'cabR_404');

    // Add Room 404 Bed & Cabinet as Hiding Spots!
    this.phase3.hideSpots.push({
      id: 'hide_bed_404',
      floorIdx: 0,
      kind: 'bed',
      x: -1.65,
      z: -2.25,
      y: 0.34,
      exitX: -0.65,
      exitZ: -2.05,
      lookYaw: Math.PI * 0.5,
      hitMesh: bed as unknown as THREE.Mesh,
      labelAr: 'الاختباء تحت السرير',
      labelEn: 'Hide Under Bed',
    });
    this.hideSpotMeta.set('hide_bed_404', {
      isCab: false,
      floorIdx: 0,
      x: -1.65,
      z: -2.25,
    });

    this.phase3.hideSpots.push({
      id: 'hide_cab_404',
      floorIdx: 0,
      kind: 'cabinet',
      x: 2.86,
      z: 1.65,
      y: 1.34,
      exitX: 1.98,
      exitZ: 1.65,
      lookYaw: Math.PI * 0.5,
      hitMesh: cabinet.group as unknown as THREE.Mesh,
      labelAr: 'الاختباء داخل الخزانة',
      labelEn: 'Hide in Cabinet',
    });
    this.hideSpotMeta.set('hide_cab_404', {
      isCab: true,
      floorIdx: 0,
      x: 2.86,
      z: 1.65,
    });
  }

  /**
   * Smart Floor & Room Culling for rock-solid 60 FPS on Android:
   * - Hides non-active floors completely (unless player is walking inside the stairwell).
   * - Hides Basement B1 & Courtyard unless player is inside or crossing their doorway.
   */
  private updateCulling(): void {
    const inStairwell = this.playerX > 16.2;
    const isMenuOrIntro = this.mode === 'menu' || this.mode === 'intro' || this.mode === 'awakening';

    for (let f = 0; f < this.builtWorld.floorGroups.length; f++) {
      const fg = this.builtWorld.floorGroups[f];
      if (isMenuOrIntro) {
        fg.visible = f === 0;
      } else if (inStairwell) {
        fg.visible = Math.abs(f - this.activeFloorIdx) <= 1;
      } else if (this.activeFloorIdx === COURTYARD_FLOOR_IDX) {
        fg.visible = f === 3 && this.playerX > -28;
      } else {
        fg.visible = f === this.activeFloorIdx;
      }
    }

    // Basement B1 visibility
    this.phase3.basementGroup.visible =
      !isMenuOrIntro &&
      (this.activeFloorIdx === BASEMENT_FLOOR_IDX || (inStairwell && this.activeFloorIdx === 3));

    // Courtyard visibility
    const exitDoor = this.allDoors.get('main_exit_door');
    this.phase3.courtyardGroup.visible =
      !isMenuOrIntro &&
      (this.activeFloorIdx === COURTYARD_FLOOR_IDX ||
        (this.activeFloorIdx === 3 && (this.playerX < -18 || Boolean(exitDoor?.open))));

    // Stalker model visibility matches active/adjacent visible floor
    const sDistFloors = Math.abs(this.stalkerFloorIdx - this.activeFloorIdx);
    this.stalkerModel.group.visible =
      !isMenuOrIntro && (sDistFloors === 0 || (inStairwell && sDistFloors <= 1) || (this.activeFloorIdx === COURTYARD_FLOOR_IDX && this.stalkerFloorIdx === COURTYARD_FLOOR_IDX));

    // Floor 3 scare crow only visible on Floor 3 before finishing its fly-away
    this.crowObj.group.visible =
      !isMenuOrIntro && this.activeFloorIdx === 1 && (!this.crowTriggered || this.crowTimer < 1.8);

    // Frustum + 25m Distance Culling on active floor room interiors (zero-GC)
    this.camera.updateMatrixWorld();
    _projScreenMatrix.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_projScreenMatrix);
    const activeFloorY = -this.activeFloorIdx * 4.0;

    for (let i = 0; i < this.builtWorld.rooms.length; i++) {
      const r = this.builtWorld.rooms[i];
      if (r.floorIdx !== this.activeFloorIdx || isMenuOrIntro) {
        r.interiorGroup.visible = false;
        continue;
      }
      const inside =
        this.playerX >= r.minX - 0.15 &&
        this.playerX <= r.maxX + 0.15 &&
        this.playerZ >= r.minZ - 0.15 &&
        this.playerZ <= r.maxZ + 0.15;
      if (inside) {
        r.visited = true;
        r.interiorGroup.visible = true;
        continue;
      }
      const d = r.doorId ? this.allDoors.get(r.doorId) : undefined;
      const dist = Math.hypot(this.playerX - r.centerX, this.playerZ - r.centerZ);
      if (!d || !(d.open || Math.abs(d.angle) > 0.04) || dist > 25) {
        r.interiorGroup.visible = false;
        continue;
      }
      _cullSphere.center.set(r.centerX, activeFloorY + 1.6, r.centerZ);
      _cullSphere.radius = 5.2;
      r.interiorGroup.visible = _frustum.intersectsSphere(_cullSphere);
    }

    // Distance/floor culling for remote multiplayer avatars (25m limit)
    this.remoteAvatars.forEach((avatar) => {
      if (isMenuOrIntro) {
        avatar.group.visible = false;
        return;
      }
      const sameFloor = avatar.currentFloorIdx === this.activeFloorIdx;
      const nearStair = inStairwell && Math.abs(avatar.currentFloorIdx - this.activeFloorIdx) <= 1;
      const dist = Math.hypot(this.playerX - avatar.currentX, this.playerZ - avatar.currentZ);
      avatar.group.visible = !avatar.isHiding && (sameFloor || nearStair) && dist <= 25;
    });

    if (isMenuOrIntro) {
      this.room404Group.visible = true;
    } else if (this.activeFloorIdx !== 0) {
      this.room404Group.visible = false;
    } else {
      const inside404 = this.playerX >= -3.6 && this.playerX <= 3.6 && this.playerZ >= -4.2 && this.playerZ <= 4.2;
      this.room404Group.visible = inside404 || this.door404Ref.open || Math.abs(this.door404Ref.angle) > 0.04;
    }

    // Dynamic pitch-dark horror fog & adaptive ambient drone zone!
    const fog = this.scene.fog as THREE.FogExp2 | null;
    if (this.mode === 'playing') {
      if (this.activeFloorIdx === COURTYARD_FLOOR_IDX) {
        if (fog) {
          fog.color.setHex(0x020407);
          fog.density = 0.095;
        }
        this.audio.setZone('courtyard');
      } else if (this.activeFloorIdx === BASEMENT_FLOOR_IDX) {
        if (fog) {
          fog.color.setHex(0x020202);
          fog.density = this.phase3.generator.running ? 0.125 : 0.21;
        }
        this.audio.setZone('basement');
      } else {
        if (fog) {
          fog.color.setHex(0x020304);
          fog.density = 0.18;
        }
        this.audio.setZone('hospital');
      }
    }
  }

  private resetGameplayState(): void {
    this.allDoors.forEach((d) => {
      d.unlocked = d.lockType === 'free';
      d.open = false;
      d.angle = 0;
      d.pivot.rotation.y = 0;
      if (d.pivot2) d.pivot2.rotation.y = 0;
      if (d.planksMesh) d.planksMesh.visible = true;
      this.collisions.setEnabled(d.colliderId, true);
      if (d.ledMat) {
        d.ledMat.color.setHex(0xff4433);
        d.ledMat.emissive.setHex(0xff2211);
      }
    });
    this.allContainers.forEach((c) => {
      c.open = false;
      c.current = 0;
      if (c.kind === 'door') c.target.rotation.y = 0;
      else c.target.position.z = c.baseZ ?? 0;
    });

    // Reset stair_door_3 back to planks->keypad 3849 stage
    const stair3 = this.allDoors.get('stair_door_3');
    if (stair3) {
      stair3.lockType = 'planks';
      stair3.unlocked = false;
      stair3.open = false;
      if (stair3.planksMesh) stair3.planksMesh.visible = true;
    }

    // Reset Phase 5 open running water faucets
    for (const f of this.builtWorld.faucets) {
      f.running = true;
      f.streamMesh.visible = true;
      f.puddleMesh.visible = true;
    }
    this.audio.updateWaterFlow(0);

    // Reset Phase 3 cars, panels, traps, snakes, generator, gate, guard dog, crow, Stalker
    for (const cp of this.phase3.cars) {
      cp.open = false;
      cp.broken = false;
      cp.current = 0;
      cp.unlocked = !cp.requiredItem;
      if (cp.pivot) cp.pivot.rotation.x = 0;
      if (cp.glassMesh) cp.glassMesh.visible = true;
    }
    for (const p of this.phase3.panels) {
      p.open = false;
      p.current = 0;
      p.pivot.rotation.y = 0;
    }
    for (const tr of this.phase3.traps) {
      tr.armed = true;
      tr.sprung = false;
      tr.jawL.rotation.z = 0;
      tr.jawR.rotation.z = 0;
    }
    for (const sn of this.phase3.snakes) {
      sn.x = sn.homeX;
      sn.z = sn.homeZ;
      sn.repelTimer = 0;
      sn.biteCooldown = 0;
      sn.group.visible = true;
      sn.group.position.set(sn.homeX, 0, sn.homeZ);
    }
    const gen = this.phase3.generator;
    gen.hasGear = false;
    gen.hasBattery = false;
    gen.running = false;
    gen.gearVisual.visible = false;
    gen.batVisual.visible = false;
    gen.ledMat.color.setHex(0xff3b2f);
    gen.ledMat.emissive.setHex(0xff2211);
    gen.light.color.setHex(0xff382a);
    gen.light.intensity = 1.8;

    const gt = this.phase3.gate;
    gt.planksRemoved = false;
    gt.chainCut = false;
    gt.elecDisabled = false;
    gt.padlockRemoved = false;
    gt.open = false;
    gt.angle = 0;
    gt.planksMesh.visible = true;
    gt.chainMesh.visible = true;
    gt.padlockMesh.visible = true;
    gt.elecLedMat.color.setHex(0xff3b2f);
    gt.elecLedMat.emissive.setHex(0xff1e10);
    gt.leftPivot.rotation.y = 0;
    gt.rightPivot.rotation.y = 0;
    this.collisions.setEnabled(gt.colliderId, true);

    const dog = this.phase3.guardDog;
    dog.x = dog.homeX;
    dog.z = dog.homeZ;
    dog.distractTimer = 0;
    dog.scaredTimer = 0;
    dog.barkCooldown = 0;
    dog.biteCooldown = 0;
    dog.meatPos = null;
    dog.group.position.set(dog.x, 0, dog.z);

    this.stalkerX = 4.0;
    this.stalkerZ = 5.78;
    this.stalkerFloorIdx = 2;
    this.stalkerState = 'patrol';
    this.stalkerStunTimer = 0;
    this.dangerLevel = 0;
    this.lastSawPlayerAt = -999;
    this.stalkerModel.group.position.set(this.stalkerX, -this.stalkerFloorIdx * 4.0, this.stalkerZ);

    this.crowTriggered = false;
    this.crowTimer = 0;
    this.crowObj.group.position.set(8.2, -4.0 + 1.25, 4.9);
    this.crowObj.group.visible = false;

    this.health = 100;
    this.isHiding = false;
    this.activeHideId = null;
    this.trappedInId = null;
    this.trapProgress = 0;
    this.weaponCooldown = 0;
    this.screenShake = 0;

    for (const r of this.builtWorld.rooms) r.visited = false;
    this.room404Visited = true;

    this.inventory = Array(MAX_INVENTORY_SLOTS).fill(null);
    this.selectedSlot = 0;
    this.flashlightOn = false;
    this.flashlightBattery = 100;
    this.holdInteractActive = false;
    this.holdProgress = 0;
    this.holdTargetId = null;
    this.crouching = false;
    this.sprinting = false;
    this.stamina = 100;
    this.playerFootY = 0;
    this.activeFloorIdx = 0;
    this.playSeconds = 0;

    for (const ent of this.worldItems) {
      ent.origParent.add(ent.mesh);
      ent.floorIdx = ent.origFloorIdx;
      ent.mesh.position.copy(ent.origLocalPos);
      ent.mesh.rotation.set(0, ent.origRotY, 0);
      ent.mesh.visible = true;
      ent.picked = false;
      ent.falling = false;
      ent.vy = 0;
      ent.groundY = -ent.origFloorIdx * 4.0 + 0.015;
    }
    this.updateCulling();
  }

  // === PUBLIC API ===
  setLanguage(lang: 'ar' | 'en'): void {
    this.introLanguage = lang;
  }

  private clearIntroFallbackTimers(): void {
    if (this.introBlackoutTimerId !== null) {
      window.clearTimeout(this.introBlackoutTimerId);
      this.introBlackoutTimerId = null;
    }
    if (this.introCompleteTimerId !== null) {
      window.clearTimeout(this.introCompleteTimerId);
      this.introCompleteTimerId = null;
    }
  }

  startIntroCutscene(): void {
    this.clearIntroFallbackTimers();
    this.resetGameplayState();
    this.mode = 'intro';
    this.introElapsed = 0;
    this.introSubtitle = null;
    this.introSubtitleProgress = 0;
    this.dayCount = 1;
    this.respawnText = null;
    this.deathCause = null;
    this.deathMessage = null;
    this.spawnGraceTimer = 14;
    if (this.respawnTimerId !== null) {
      window.clearTimeout(this.respawnTimerId);
      this.respawnTimerId = null;
    }
    this.blackoutAlpha = 0;
    this.hudReady = false;
    this.paused = false;
    this.introBoostHemi.intensity = 0.92;
    this.introBoostDir.intensity = 1.05;
    const fog = this.scene.fog as THREE.FogExp2 | null;
    if (fog) {
      fog.color.setHex(0x09131c);
      fog.density = 0.014;
    }
    this.exterior.group.visible = true;
    this.updateCulling();

    // Strict engine-level fallback timers: guarantee intro ALWAYS transitions
    // through 2.0s blackout -> awakening bed even if audio fails, stalls, or is muted.
    this.introBlackoutTimerId = window.setTimeout(() => {
      if (this.disposed || this.mode !== 'intro') return;
      this.introSubtitle = null;
      this.introSubtitleProgress = 0;
      this.blackoutAlpha = 1;
      this.emitHud();
    }, 18250);

    this.introCompleteTimerId = window.setTimeout(() => {
      if (this.disposed || this.mode !== 'intro') return;
      this.audio.stopIntroSequence();
      this.beginAwakening();
    }, 20350);

    let lastSubText: string | null = null;
    let lastProgBucket = -1;
    void this.audio
      .startIntroSequence(
        (sec) => {
          if (this.mode !== 'intro') return;
          this.introElapsed = sec;
          const cue = INTRO_SUBTITLES.find((c) => sec >= c.start && sec <= c.end);
          const text = cue ? (this.introLanguage === 'ar' ? cue.ar : cue.en) : null;
          const prog = cue ? THREE.MathUtils.clamp((sec - cue.start) / Math.max(0.1, cue.end - cue.start), 0, 1) : 0;
          const bucket = Math.round(prog * 40);
          if (text !== lastSubText || bucket !== lastProgBucket) {
            lastSubText = text;
            lastProgBucket = bucket;
            this.introSubtitle = text;
            this.introSubtitleProgress = prog;
            this.emitHud();
          }
        },
        () => {
          if (this.mode !== 'intro') return;
          this.introSubtitle = null;
          this.introSubtitleProgress = 0;
          this.blackoutAlpha = 1;
          this.emitHud();
        },
        () => {
          if (this.mode !== 'intro') return;
          this.beginAwakening();
        },
      )
      .catch(() => {
        // Fallback timers handle transition smoothly even if audio throws.
      });
    this.emitHud();
  }

  skipIntro(): void {
    if (this.mode !== 'intro') return;
    this.clearIntroFallbackTimers();
    this.audio.stopIntroSequence();
    this.introSubtitle = null;
    this.introSubtitleProgress = 0;
    this.beginAwakening();
  }

  private beginAwakening(isRespawn = false): void {
    if (!isRespawn && this.mode !== 'intro') return;
    this.clearIntroFallbackTimers();
    this.mode = 'awakening';
    this.awakeningTime = 0;
    this.hudReady = false;
    this.blackoutAlpha = 0;
    this.respawnText = null;
    this.deathCause = null;
    this.deathMessage = null;
    this.spawnGraceTimer = 14;
    this.activeFloorIdx = 0;
    this.playerFootY = 0;
    this.introBoostHemi.intensity = 0;
    this.introBoostDir.intensity = 0;
    const fog = this.scene.fog as THREE.FogExp2 | null;
    if (fog) {
      fog.color.setHex(0x020304);
      fog.density = 0.19;
    }
    this.audio.setZone('hospital');
    this.audio.startAmbience(false);
    // Start continuous looping BGM soundtrack when waking up (keeps running across Granny respawns!)
    void this.audio.startGameplayBGM();
    this.audio.playSheetRustle();
    if (!isRespawn) {
      this.callbacks.onIntroFinished();
    } else {
      this.callbacks.onIntroFinished();
    }
    this.updateCulling();
    this.emitHud();
  }

  setMode(mode: ScreenMode): void {
    this.mode = mode;
    if (mode === 'menu') {
      this.clearIntroFallbackTimers();
      if (this.respawnTimerId !== null) {
        window.clearTimeout(this.respawnTimerId);
        this.respawnTimerId = null;
      }
      this.respawnText = null;
      this.audio.stopIntroSequence();
      this.audio.stopGameplayBGM();
      this.audio.stopAmbience();
      this.audio.startAmbience(true);
      this.introBoostHemi.intensity = 0;
      this.introBoostDir.intensity = 0;
      this.blackoutAlpha = 0;
      this.hudReady = false;
      this.paused = false;
      this.activeFloorIdx = 0;
      this.playerFootY = 0;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
      const fog = this.scene.fog as THREE.FogExp2 | null;
      if (fog) {
        fog.color.setHex(0x020304);
        fog.density = 0.16;
      }
      this.updateCulling();
    }
  }

  setControlMode(mode: ControlMode): void {
    this.controlMode = mode;
    if (mode !== 'keyboard' && document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.keysHeld.clear();
      this.joystickX = 0;
      this.joystickY = 0;
      this.sprintHeld = false;
      this.dragLooking = false;
      this.holdInteractActive = false;
      this.holdProgress = 0;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    }
  }

  skipAwakening(): void {
    if (this.mode !== 'awakening') return;
    this.finishAwakening();
  }

  private finishAwakening(): void {
    this.clearIntroFallbackTimers();
    this.blackoutAlpha = 0;
    this.mode = 'playing';
    this.hudReady = true;
    this.playerX = -0.68;
    this.playerZ = -1.55;
    this.playerFootY = 0;
    this.activeFloorIdx = 0;
    this.eyeOffsetY = STAND_EYE_HEIGHT;
    this.yaw = -Math.PI * 0.92;
    this.pitch = -0.04;
    this.callbacks.onAwakeningDone();
    this.updateCulling();
    this.emitHud();
  }

  setSensitivity(sens: number): void {
    this.sensitivity = sens;
  }

  setGraphics(quality: GraphicsQuality): void {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      return;
    }
    const base = Math.min(window.devicePixelRatio, 1.5);
    if (quality === 'high') {
      this.renderer.setPixelRatio(base);
      this.renderer.shadowMap.enabled = true;
    } else if (quality === 'medium') {
      this.renderer.setPixelRatio(Math.min(base, 1.2));
      this.renderer.shadowMap.enabled = true;
    } else {
      this.renderer.setPixelRatio(Math.min(base, 1.0));
      this.renderer.shadowMap.enabled = false;
    }
    this.flashlight.castShadow = this.renderer.shadowMap.enabled;
  }

  // === MULTIPLAYER API (PeerJS P2P Real-Time Sync) ===
  setWorldEventEmitter(fn: ((ev: WorldSyncEvent) => void) | null): void {
    this.worldEventEmitter = fn;
  }

  private emitWorldEvent(ev: WorldSyncEvent): void {
    if (this.isApplyingRemote || !this.worldEventEmitter) return;
    this.worldEventEmitter(ev);
  }

  getLocalPlayerPose(): Omit<PlayerPosePayload, 'id' | 'slot' | 'name' | 'color'> {
    return {
      x: Number(this.playerX.toFixed(3)),
      y: Number(this.playerFootY.toFixed(3)),
      z: Number(this.playerZ.toFixed(3)),
      yaw: Number(this.yaw.toFixed(3)),
      pitch: Number(this.pitch.toFixed(3)),
      floorIdx: this.activeFloorIdx,
      crouching: this.crouching,
      flashlightOn: this.flashlightOn,
      hiding: this.isHiding,
    };
  }

  applyRemotePlayers(poses: PlayerPosePayload[]): void {
    const aliveIds = new Set<string>();
    for (const pose of poses) {
      aliveIds.add(pose.id);
      let avatar = this.remoteAvatars.get(pose.id);
      if (!avatar) {
        avatar = new RemoteSurvivorAvatar(pose.id, pose.name, pose.color);
        this.scene.add(avatar.group);
        this.remoteAvatars.set(pose.id, avatar);
        avatar.applyPose(pose, true);
      } else {
        avatar.applyPose(pose, false);
      }
    }
    this.remoteAvatars.forEach((avatar, id) => {
      if (!aliveIds.has(id)) {
        avatar.dispose();
        this.remoteAvatars.delete(id);
      }
    });
  }

  clearRemotePlayers(): void {
    this.remoteAvatars.forEach((avatar) => avatar.dispose());
    this.remoteAvatars.clear();
  }

  applyRemoteWorldEvent(ev: WorldSyncEvent): void {
    this.isApplyingRemote = true;
    try {
      if (ev.kind === 'door') {
        const d = this.allDoors.get(ev.doorId);
        if (d) {
          if (ev.planksRemoved && d.planksMesh) d.planksMesh.visible = false;
          if (ev.lockType) d.lockType = ev.lockType as DoorRecord['lockType'];
          d.unlocked = ev.unlocked;
          d.open = ev.open;
          this.collisions.setEnabled(d.colliderId, !d.open);
          if (ev.unlocked && d.ledMat) {
            d.ledMat.color.setHex(0x38ff8c);
            d.ledMat.emissive.setHex(0x1fd16a);
          }
          this.updateCulling();
        }
      } else if (ev.kind === 'container') {
        const c = this.allContainers.get(ev.containerId);
        if (c) c.open = ev.open;
      } else if (ev.kind === 'item_pickup') {
        const ent = this.worldItems.find((w) => w.uid === ev.uid);
        if (ent && !ent.picked) {
          ent.picked = true;
          ent.falling = false;
          ent.mesh.visible = false;
        }
      } else if (ev.kind === 'panel') {
        const pnl = this.phase3.panels.find((p) => p.id === ev.panelId);
        if (pnl) pnl.open = ev.open;
      } else if (ev.kind === 'car') {
        const cp = this.phase3.cars.find((c) => c.id === ev.partId);
        if (cp) {
          cp.unlocked = ev.unlocked;
          cp.open = ev.open;
          cp.broken = ev.broken;
          if (cp.broken && cp.glassMesh) cp.glassMesh.visible = false;
        }
      } else if (ev.kind === 'generator') {
        const gen = this.phase3.generator;
        gen.hasGear = ev.hasGear;
        gen.hasBattery = ev.hasBattery;
        gen.gearVisual.visible = ev.hasGear;
        gen.batVisual.visible = ev.hasBattery;
        if (ev.running && !gen.running) {
          gen.running = true;
          gen.ledMat.color.setHex(0x38ff8c);
          gen.ledMat.emissive.setHex(0x1fd16a);
          gen.light.color.setHex(0x64f0a8);
          gen.light.intensity = 2.0;
          this.phase3.gate.elecLedMat.color.setHex(0x38ff8c);
          this.phase3.gate.elecLedMat.emissive.setHex(0x1fd16a);
          this.updateCulling();
        }
      } else if (ev.kind === 'gate') {
        const g = this.phase3.gate;
        g.planksRemoved = ev.planksRemoved;
        g.chainCut = ev.chainCut;
        g.elecDisabled = ev.elecDisabled;
        g.padlockRemoved = ev.padlockRemoved;
        g.open = ev.open;
        g.planksMesh.visible = !ev.planksRemoved;
        g.chainMesh.visible = !ev.chainCut;
        g.padlockMesh.visible = !ev.padlockRemoved;
        if (ev.open) this.collisions.setEnabled(g.colliderId, false);
      } else if (ev.kind === 'faucet') {
        const f = this.builtWorld.faucets.find((x: RunningFaucetRecord) => x.id === ev.faucetId);
        if (f) {
          f.running = ev.running;
          f.streamMesh.visible = ev.running;
        }
      } else if (ev.kind === 'escaped' && this.mode === 'playing') {
        this.mode = 'escaped';
        this.audio.playVictoryChord();
        this.callbacks.onEscaped(Math.round(this.playSeconds), this.getRoomsExploredCount());
      }
      this.emitHud();
    } finally {
      this.isApplyingRemote = false;
    }
  }

  setJoystick(x: number, y: number): void {
    this.joystickX = Math.max(-1, Math.min(1, x));
    this.joystickY = Math.max(-1, Math.min(1, y));
  }

  addLookDelta(dx: number, dy: number): void {
    if (this.mode !== 'playing' || this.paused) return;
    const scale = 0.0036 * this.sensitivity;
    this.yaw -= dx * scale;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * scale, -1.25, 1.22);
  }

  private hasItemKind(kind: ItemKind): boolean {
    return this.inventory.some((s) => s !== null && s.kind === kind);
  }

  selectSlot(index: number): void {
    if (index < 0 || index >= MAX_INVENTORY_SLOTS) return;
    this.selectedSlot = index;
    const item = this.inventory[index];
    if (item && item.kind === 'battery' && this.hasItemKind('flashlight')) {
      this.useSelectedItem();
    } else if (item && item.kind === 'code_note') {
      this.useSelectedItem();
    } else {
      this.audio.playUiTick();
    }
    this.emitHud();
  }

  useSelectedItem(): void {
    if (this.mode !== 'playing' || this.paused) return;
    const item = this.inventory[this.selectedSlot];
    if (!item) return;

    if (item.kind === 'flashlight') {
      this.toggleFlashlight();
    } else if (item.kind === 'battery') {
      if (!this.hasItemKind('flashlight')) {
        this.callbacks.onTransientMessage('no_flashlight');
        return;
      }
      this.flashlightBattery = Math.min(100, this.flashlightBattery + 55);
      this.inventory[this.selectedSlot] = null;
      this.audio.playBatteryReload();
      this.callbacks.onTransientMessage('battery_loaded');
      this.emitHud();
    } else if (item.kind === 'code_note' && item.noteCode) {
      this.audio.playPaperRustle();
      this.callbacks.onCodeNoteOpen({
        id: item.uid,
        code: item.noteCode,
        titleAr: item.noteTitleAr || item.nameAr,
        titleEn: item.noteTitleEn || item.nameEn,
        bodyAr: item.noteBodyAr || '',
        bodyEn: item.noteBodyEn || '',
      });
    }
  }

  dropSelectedItem(): void {
    if (this.mode !== 'playing' || this.paused) return;
    const item = this.inventory[this.selectedSlot];
    if (!item) return;

    if (item.kind === 'flashlight') this.flashlightOn = false;
    this.inventory[this.selectedSlot] = null;

    const ent = this.worldItems.find((w) => w.uid === item.uid);
    if (ent) {
      this.scene.add(ent.mesh);
      _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const dropX = this.playerX + _forward.x * 0.65;
      const dropZ = this.playerZ + _forward.z * 0.65;
      this.collisions.resolveCircle(dropX, dropZ, 0.14, _resolveOut, this.activeFloorIdx);
      ent.floorIdx = this.activeFloorIdx;
      ent.groundY = this.playerFootY + 0.015;
      ent.mesh.position.set(_resolveOut.x, this.playerFootY + 1.05, _resolveOut.z);
      ent.mesh.rotation.set(0, Math.random() * Math.PI * 2, 0);
      ent.mesh.visible = true;
      ent.picked = false;
      ent.falling = true;
      ent.vy = 0;
      // Dropping meat near Courtyard Guard Dog distracts it immediately!
      if (ent.kind === 'meat' && this.activeFloorIdx === COURTYARD_FLOOR_IDX) {
        this.phase3.guardDog.meatPos = new THREE.Vector3(_resolveOut.x, 0, _resolveOut.z);
        this.phase3.guardDog.distractTimer = 26;
        this.callbacks.onTransientMessage('dog_distracted');
      }
      // Loud drop alerts Stalker to investigate!
      this.alertStalker(_resolveOut.x, _resolveOut.z, this.activeFloorIdx, 18);
    }
    this.emitHud();
  }

  private getDropSoundType(kind: ItemKind): 'heavy_metal' | 'key' | 'plastic' | 'paper' | 'soft' {
    if (kind === 'hammer' || kind === 'crowbar' || kind === 'gear' || kind === 'car_battery' || kind === 'wire_cutter') {
      return 'heavy_metal';
    }
    if (kind.startsWith('key_') || kind === 'car_key' || kind === 'safe_key' || kind === 'guard_key' || kind === 'master_key') {
      return 'key';
    }
    if (kind === 'code_note') return 'paper';
    if (kind === 'meat') return 'soft';
    return 'plastic';
  }

  private alertStalker(x: number, z: number, floorIdx: number, radius: number): void {
    if (this.stalkerState === 'stunned' || this.stalkerState === 'chase') return;
    const dist = Math.hypot(this.stalkerX - x, this.stalkerZ - z) + Math.abs(this.stalkerFloorIdx - floorIdx) * 8;
    if (dist <= radius) {
      this.stalkerState = 'investigate';
      this.stalkerTargetX = x;
      this.stalkerTargetZ = z;
      this.stalkerTargetFloor = floorIdx;
    }
  }

  triggerStrike(): void {
    if (this.mode !== 'playing' || this.paused || this.isHiding || this.weaponCooldown > 0) return;
    if (!this.hasMeleeWeapon()) return;
    this.weaponCooldown = 0.65;
    this.audio.playWeaponHit();
    this.screenShake = Math.max(this.screenShake, 0.08);

    // Check Stalker hit
    if (this.stalkerFloorIdx === this.activeFloorIdx) {
      const sd = Math.hypot(this.stalkerX - this.playerX, this.stalkerZ - this.playerZ);
      if (sd < 3.0) {
        this.stalkerState = 'stunned';
        this.stalkerStunTimer = 8.0;
        this.callbacks.onTransientMessage('stalker_stunned');
        this.emitHud();
        return;
      }
    }
    // Check Courtyard Guard Dog hit
    if (this.activeFloorIdx === COURTYARD_FLOOR_IDX) {
      const d = this.phase3.guardDog;
      const dd = Math.hypot(d.x - this.playerX, d.z - this.playerZ);
      if (dd < 3.0) {
        d.scaredTimer = 14.0;
        this.callbacks.onTransientMessage('dog_scared');
        return;
      }
    }
    // Check Basement Snakes hit
    for (const s of this.phase3.snakes) {
      if (s.floorIdx === this.activeFloorIdx && s.repelTimer <= 0) {
        const sd = Math.hypot(s.x - this.playerX, s.z - this.playerZ);
        if (sd < 2.8) {
          s.repelTimer = 18.0;
          s.group.visible = false;
          this.callbacks.onTransientMessage('snake_repelled');
          return;
        }
      }
    }
  }

  exitHide(): void {
    if (!this.isHiding) return;
    this.isHiding = false;
    this.playerX = this.hideReturnX;
    this.playerZ = this.hideReturnZ;
    this.activeHideId = null;
    this.hideSawWarning = false;
    this.emitHud();
  }

  toggleFlashlight(): void {
    if (this.mode !== 'playing' || this.paused) return;
    if (!this.hasItemKind('flashlight')) {
      this.callbacks.onTransientMessage('no_flashlight');
      return;
    }
    if (!this.flashlightOn && this.flashlightBattery <= 0.5) {
      this.audio.playFlashlightClick();
      this.callbacks.onTransientMessage('battery_empty');
      return;
    }
    this.flashlightOn = !this.flashlightOn;
    this.audio.playFlashlightClick();
    this.emitHud();
  }

  toggleCrouch(): void {
    if (this.mode !== 'playing' || this.paused) return;
    if (this.isHiding) {
      this.exitHide();
      return;
    }
    this.crouching = !this.crouching;
    if (this.crouching) this.sprintHeld = false;
    this.emitHud();
  }

  setSprintHeld(held: boolean): void {
    this.sprintHeld = held;
    if (held && this.crouching) this.crouching = false;
  }

  submitDoorCode(code: string): boolean {
    const targetId = this.activeKeypadDoorId;
    if (!targetId) return false;
    const d = this.allDoors.get(targetId);
    if (!d || d.requiredCode !== code) {
      this.audio.playLockedRattle();
      return false;
    }
    d.unlocked = true;
    d.open = true;
    this.collisions.setEnabled(d.colliderId, false);
    if (d.ledMat) {
      d.ledMat.color.setHex(0x38ff8c);
      d.ledMat.emissive.setHex(0x1fd16a);
    }
    this.audio.playKeypadBeep(980);
    this.audio.playDoorCreak(true);
    this.callbacks.onTransientMessage('door_unlocked');
    this.emitWorldEvent({ kind: 'door', doorId: d.id, unlocked: true, open: true });
    this.updateCulling();
    this.emitHud();
    return true;
  }

  setInteractHeld(held: boolean): void {
    this.holdInteractActive = held;
    if (!held) {
      this.holdProgress = 0;
      this.holdTargetId = null;
      this.emitHud();
    }
  }

  private getRoomsExploredCount(): number {
    let count = this.room404Visited ? 1 : 0;
    for (const r of this.builtWorld.rooms) if (r.visited) count++;
    return count;
  }

  triggerHide(): void {
    if (this.mode !== 'playing' || this.paused) return;
    if (this.isHiding) {
      this.exitHide();
      return;
    }
    this.updateHideProximity();
    const target = this.activeHidePrompt;
    if (!target) return;
    const hs = this.phase3.hideSpots.find((h) => h.id === target.id);
    if (!hs) return;
    this.hideReturnX = this.playerX;
    this.hideReturnZ = this.playerZ;
    this.isHiding = true;
    this.activeHideId = hs.id;
    this.playerX = hs.x;
    this.playerZ = hs.z;
    this.yaw = hs.lookYaw;
    this.hideSawWarning = this.elapsed - this.lastSawPlayerAt < 3.0;
    this.hideBreathTimer = 1.6;
    if (hs.kind === 'bed') this.audio.playSheetRustle();
    else this.audio.playCabinetCreak(false);
    this.callbacks.onTransientMessage('hiding');
    this.emitHud();
  }

  triggerInteract(): void {
    if (this.mode !== 'playing' || this.paused) return;
    if (this.isHiding) {
      this.exitHide();
      return;
    }
    if (this.trappedInId) {
      const tr = this.phase3.traps.find((t) => t.id === this.trappedInId);
      if (tr) {
        tr.armed = false;
        tr.jawL.rotation.z = 0;
        tr.jawR.rotation.z = 0;
      }
      this.trappedInId = null;
      this.trapProgress = 0;
      this.holdProgress = 0;
      this.audio.playTrapSnap();
      this.callbacks.onTransientMessage('trap_free');
      this.emitHud();
      return;
    }
    this.updateRaycast();
    const target = this.activePrompt;
    if (!target) return;

    if (target.kind === 'faucet') {
      const f = this.builtWorld.faucets.find((x: RunningFaucetRecord) => x.id === target.id);
      if (f && f.running) {
        f.running = false;
        f.streamMesh.visible = false;
        this.audio.updateWaterFlow(0);
        this.audio.playUiTick();
        this.callbacks.onTransientMessage('faucet_closed');
        this.emitWorldEvent({ kind: 'faucet', faucetId: f.id, running: false });
        this.emitHud();
      }
      return;
    }

    if (target.kind === 'car_trunk' || target.kind === 'car_hood') {
      const cp = this.phase3.cars.find((c) => c.id === target.id);
      if (!cp) return;
      if (cp.unlocked) {
        cp.open = !cp.open;
        this.audio.playCabinetCreak(cp.open);
        this.emitWorldEvent({ kind: 'car', partId: cp.id, unlocked: true, open: cp.open, broken: cp.broken });
        return;
      }
      if (cp.requiredItem === 'car_key' && this.hasItemKind('car_key')) {
        cp.unlocked = true;
        cp.open = true;
        this.audio.playKeyTurn();
        this.audio.playCabinetCreak(true);
        this.callbacks.onTransientMessage('door_unlocked');
        this.emitWorldEvent({ kind: 'car', partId: cp.id, unlocked: true, open: true, broken: cp.broken });
        return;
      }
      if (this.hasItemKind('crowbar')) {
        cp.unlocked = true;
        cp.open = true;
        this.audio.playCabinetCreak(true);
        this.callbacks.onTransientMessage('door_unlocked');
        this.emitWorldEvent({ kind: 'car', partId: cp.id, unlocked: true, open: true, broken: cp.broken });
        this.alertStalker(cp.worldPos.x, cp.worldPos.z, cp.floorIdx, 14);
      } else {
        this.audio.playLockedRattle();
        this.callbacks.onTransientMessage(
          'need_item',
          this.introLanguage === 'ar' ? 'مفتاح السيارة / عتلة' : 'Car Key / Crowbar',
        );
      }
      return;
    }

    if (target.kind === 'car_glass') {
      if (this.hasMeleeWeapon()) {
        const cp = this.phase3.cars.find((c) => c.id === target.id);
        if (cp) {
          cp.broken = true;
          if (cp.glassMesh) cp.glassMesh.visible = false;
          this.audio.playGlassShatter();
          this.screenShake = 0.08;
          this.callbacks.onTransientMessage('glass_broken');
          this.emitWorldEvent({ kind: 'car', partId: cp.id, unlocked: cp.unlocked, open: cp.open, broken: true });
          this.alertStalker(cp.worldPos.x, cp.worldPos.z, cp.floorIdx, 30);
        }
      } else {
        this.audio.playLockedRattle();
        this.callbacks.onTransientMessage(
          'need_item',
          this.introLanguage === 'ar' ? 'مطرقة / عتلة' : 'Hammer / Crowbar',
        );
      }
      return;
    }

    if (target.kind === 'elec_panel' || target.kind === 'vent_grate') {
      if (this.hasItemKind('screwdriver')) {
        const pnl = this.phase3.panels.find((x) => x.id === target.id);
        if (pnl) {
          pnl.open = true;
          this.audio.playCabinetCreak(true);
          this.callbacks.onTransientMessage('door_unlocked');
          this.emitWorldEvent({ kind: 'panel', panelId: pnl.id, open: true });
        }
      } else {
        this.audio.playLockedRattle();
        this.callbacks.onTransientMessage(
          'need_item',
          this.introLanguage === 'ar' ? 'مفك براغي' : 'Screwdriver',
        );
      }
      return;
    }

    if (target.kind === 'safe_lock') {
      const pnl = this.phase3.panels.find((p) => p.id === target.id);
      if (!pnl) return;
      const req = pnl.requiredItem;
      if (this.hasItemKind(req)) {
        pnl.open = true;
        this.audio.playKeyTurn();
        this.audio.playDoorCreak(true);
        this.callbacks.onTransientMessage('door_unlocked');
        this.emitWorldEvent({ kind: 'panel', panelId: pnl.id, open: true });
      } else {
        this.audio.playLockedRattle();
        this.callbacks.onTransientMessage(
          'need_item',
          this.introLanguage === 'ar' ? ITEM_NAMES[req].ar : ITEM_NAMES[req].en,
        );
      }
      return;
    }

    if (target.kind === 'generator') {
      const gen = this.phase3.generator;
      if (gen.running) return;
      const gIdx = this.inventory.findIndex((i) => i?.kind === 'gear');
      if (gIdx !== -1 && !gen.hasGear) {
        gen.hasGear = true;
        gen.gearVisual.visible = true;
        this.inventory[gIdx] = null;
        this.audio.playBatteryReload();
      }
      const bIdx = this.inventory.findIndex((i) => i?.kind === 'car_battery');
      if (bIdx !== -1 && !gen.hasBattery) {
        gen.hasBattery = true;
        gen.batVisual.visible = true;
        this.inventory[bIdx] = null;
        this.audio.playBatteryReload();
      }
      if (gen.hasGear && gen.hasBattery) {
        gen.running = true;
        gen.ledMat.color.setHex(0x38ff8c);
        gen.ledMat.emissive.setHex(0x1fd16a);
        gen.light.color.setHex(0x64f0a8);
        gen.light.intensity = 2.0;
        this.phase3.gate.elecLedMat.color.setHex(0x38ff8c);
        this.phase3.gate.elecLedMat.emissive.setHex(0x1fd16a);
        this.audio.playGeneratorStart();
        this.callbacks.onTransientMessage('gen_on');
        this.emitWorldEvent({ kind: 'generator', running: true, hasGear: true, hasBattery: true });
        this.alertStalker(-19.5, 10.6, BASEMENT_FLOOR_IDX, 26);
        this.updateCulling();
      } else {
        this.emitWorldEvent({ kind: 'generator', running: gen.running, hasGear: gen.hasGear, hasBattery: gen.hasBattery });
        this.audio.playLockedRattle();
        this.callbacks.onTransientMessage('gen_need_parts');
      }
      this.emitHud();
      return;
    }

    if (target.kind === 'gate_lock') {
      const g = this.phase3.gate;
      if (!g.planksRemoved) {
        if (this.hasMeleeWeapon()) {
          g.planksRemoved = true;
          g.planksMesh.visible = false;
          this.audio.playWoodBreak();
          this.callbacks.onTransientMessage('planks_broken');
          this.emitWorldEvent({
            kind: 'gate',
            planksRemoved: g.planksRemoved,
            chainCut: g.chainCut,
            elecDisabled: g.elecDisabled,
            padlockRemoved: g.padlockRemoved,
            open: g.open,
          });
          this.alertStalker(-52.5, 5.78, COURTYARD_FLOOR_IDX, 32);
          this.emitHud();
        } else {
          this.audio.playLockedRattle();
          this.callbacks.onTransientMessage('need_item', this.introLanguage === 'ar' ? 'مطرقة / عتلة' : 'Hammer / Crowbar');
        }
        return;
      }
      if (!g.chainCut) {
        if (this.hasItemKind('wire_cutter')) {
          g.chainCut = true;
          g.chainMesh.visible = false;
          this.audio.playChainCut();
          this.callbacks.onTransientMessage('chain_cut');
          this.emitWorldEvent({
            kind: 'gate',
            planksRemoved: g.planksRemoved,
            chainCut: g.chainCut,
            elecDisabled: g.elecDisabled,
            padlockRemoved: g.padlockRemoved,
            open: g.open,
          });
          this.emitHud();
        } else {
          this.audio.playLockedRattle();
          this.callbacks.onTransientMessage('need_item', this.introLanguage === 'ar' ? 'قاطع الأسلاك' : 'Wire Cutter');
        }
        return;
      }
      if (!g.elecDisabled) {
        if (this.phase3.generator.running) {
          g.elecDisabled = true;
          this.audio.playKeypadBeep(980);
          this.callbacks.onTransientMessage('door_unlocked');
          this.emitWorldEvent({
            kind: 'gate',
            planksRemoved: g.planksRemoved,
            chainCut: g.chainCut,
            elecDisabled: g.elecDisabled,
            padlockRemoved: g.padlockRemoved,
            open: g.open,
          });
        } else {
          this.audio.playLockedRattle();
          this.callbacks.onTransientMessage('gen_off_gate');
        }
        this.emitHud();
        return;
      }
      if (!g.padlockRemoved) {
        if (this.hasItemKind('master_key')) {
          g.padlockRemoved = true;
          g.padlockMesh.visible = false;
          this.audio.playKeyTurn();
          g.open = true;
          this.collisions.setEnabled(g.colliderId, false);
          this.audio.playDoorCreak(true);
          this.audio.playVictoryChord();
          this.emitWorldEvent({
            kind: 'gate',
            planksRemoved: g.planksRemoved,
            chainCut: g.chainCut,
            elecDisabled: g.elecDisabled,
            padlockRemoved: g.padlockRemoved,
            open: g.open,
          });
          this.emitWorldEvent({ kind: 'escaped' });
          this.mode = 'escaped';
          this.callbacks.onEscaped(Math.round(this.playSeconds), this.getRoomsExploredCount());
        } else {
          this.audio.playLockedRattle();
          this.callbacks.onTransientMessage('need_item', this.introLanguage === 'ar' ? 'المفتاح الرئيسي' : 'Master Key');
        }
      }
      return;
    }

    if (target.kind === 'pickup_item') {
      const uid = target.id.replace('item_', '');
      const ent = this.worldItems.find((w) => w.uid === uid && !w.picked);
      if (!ent) return;
      const freeSlot = this.inventory.findIndex((s) => s === null);
      if (freeSlot === -1) {
        this.callbacks.onTransientMessage('inv_full');
        this.audio.playLockedRattle();
        return;
      }
      ent.picked = true;
      ent.falling = false;
      ent.mesh.visible = false;
      this.inventory[freeSlot] = {
        uid: ent.uid,
        kind: ent.kind,
        nameAr: ent.nameAr,
        nameEn: ent.nameEn,
        noteCode: ent.noteData?.code,
        noteTitleAr: ent.noteData?.titleAr,
        noteTitleEn: ent.noteData?.titleEn,
        noteBodyAr: ent.noteData?.bodyAr,
        noteBodyEn: ent.noteData?.bodyEn,
      };
      this.selectedSlot = freeSlot;
      this.audio.playItemPickup();
      this.callbacks.onTransientMessage(
        'picked',
        this.introLanguage === 'ar' ? ent.nameAr : ent.nameEn,
      );
      this.emitWorldEvent({ kind: 'item_pickup', uid: ent.uid });
      this.emitHud();
      return;
    }

    if (target.kind === 'container_door' || target.kind === 'container_drawer') {
      const rec = this.allContainers.get(target.id);
      if (!rec) return;
      rec.open = !rec.open;
      if (rec.kind === 'drawer') this.audio.playDrawerSlide(rec.open);
      else this.audio.playCabinetCreak(rec.open);
      this.emitWorldEvent({ kind: 'container', containerId: rec.id, open: rec.open });
      return;
    }

    if (target.kind === 'patient_note') {
      this.audio.playPaperRustle();
      this.callbacks.onNoteOpen();
      return;
    }

    if (target.kind === 'ecg_monitor') {
      this.ecgActive = !this.ecgActive;
      this.audio.playUiTick();
      return;
    }

    // All Doors (Free, Key, Hold, Keypad, Planks, Courtyard Exit!)
    const door = this.allDoors.get(target.id);
    if (!door) return;

    if (door.unlocked) {
      door.open = !door.open;
      this.collisions.setEnabled(door.colliderId, !door.open);
      this.audio.playDoorCreak(door.open);
      this.emitWorldEvent({ kind: 'door', doorId: door.id, unlocked: true, open: door.open });
      this.updateCulling();
      this.emitHud();
      return;
    }

    if (door.lockType === 'exit') {
      if (door.requiredItem && this.hasItemKind(door.requiredItem)) {
        door.unlocked = true;
        door.open = true;
        this.collisions.setEnabled(door.colliderId, false);
        this.audio.playKeyTurn();
        this.audio.playDoorCreak(true);
        this.callbacks.onTransientMessage('door_unlocked');
        this.emitWorldEvent({ kind: 'door', doorId: door.id, unlocked: true, open: true });
        this.updateCulling();
      } else {
        this.audio.playLockedRattle();
        const label = door.requiredItem
          ? this.introLanguage === 'ar'
            ? ITEM_NAMES[door.requiredItem].ar
            : ITEM_NAMES[door.requiredItem].en
          : '';
        this.callbacks.onTransientMessage('need_item', label);
      }
      return;
    }

    if (door.lockType === 'planks') {
      if (this.hasMeleeWeapon()) {
        if (door.planksMesh) door.planksMesh.visible = false;
        this.audio.playWoodBreak();
        this.callbacks.onTransientMessage('planks_broken');
        this.alertStalker(this.playerX, this.playerZ, this.activeFloorIdx, 22);
        if (door.requiredCode) {
          door.lockType = 'keypad';
          door.unlocked = false;
          door.open = false;
          this.emitWorldEvent({ kind: 'door', doorId: door.id, unlocked: false, open: false, lockType: 'keypad', planksRemoved: true });
        } else {
          door.unlocked = true;
          door.open = true;
          this.collisions.setEnabled(door.colliderId, false);
          this.emitWorldEvent({ kind: 'door', doorId: door.id, unlocked: true, open: true, planksRemoved: true });
          this.updateCulling();
        }
      } else {
        this.audio.playLockedRattle();
        this.callbacks.onTransientMessage('need_item', this.introLanguage === 'ar' ? 'مطرقة / عتلة' : 'Hammer / Crowbar');
      }
      this.emitHud();
      return;
    }

    if (door.lockType === 'key') {
      if (door.requiredItem && this.hasItemKind(door.requiredItem)) {
        door.unlocked = true;
        door.open = true;
        this.collisions.setEnabled(door.colliderId, false);
        this.audio.playKeyTurn();
        this.audio.playDoorCreak(true);
        this.callbacks.onTransientMessage('door_unlocked');
        this.emitWorldEvent({ kind: 'door', doorId: door.id, unlocked: true, open: true });
        this.updateCulling();
      } else {
        this.audio.playLockedRattle();
        const label = door.requiredItem
          ? this.introLanguage === 'ar'
            ? ITEM_NAMES[door.requiredItem].ar
            : ITEM_NAMES[door.requiredItem].en
          : '';
        this.callbacks.onTransientMessage('need_item', label);
      }
      this.emitHud();
      return;
    }

    if (door.lockType === 'keypad') {
      this.activeKeypadDoorId = door.id;
      this.audio.playKeypadBeep(520);
      this.callbacks.onKeypadOpen({
        doorId: door.id,
        titleAr: door.keypadTitleAr || door.labelNameAr,
        titleEn: door.keypadTitleEn || door.labelNameEn,
      });
      return;
    }

    if (door.lockType === 'hold') {
      if (door.requiredItem && !this.hasItemKind(door.requiredItem)) {
        this.audio.playLockedRattle();
        const label =
          this.introLanguage === 'ar'
            ? ITEM_NAMES[door.requiredItem].ar
            : ITEM_NAMES[door.requiredItem].en;
        this.callbacks.onTransientMessage('need_item', label);
      } else {
        door.unlocked = true;
        door.open = true;
        this.collisions.setEnabled(door.colliderId, false);
        this.audio.playKeyTurn();
        this.audio.playDoorCreak(true);
        this.callbacks.onTransientMessage('door_unlocked');
        this.emitWorldEvent({ kind: 'door', doorId: door.id, unlocked: true, open: true });
        this.updateCulling();
        this.emitHud();
      }
    }
  }

  // === EVENTS ===
  private readonly handleResize = () => {
    const w = Math.max(this.container.clientWidth, 1);
    const h = Math.max(this.container.clientHeight, 1);
    const aspect = w / h;
    this.camera.aspect = aspect;
    this.camera.fov = aspect < 1 ? 76 : 66;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private readonly handleKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'Escape' && this.mode === 'playing') {
      this.callbacks.onPauseRequested();
      return;
    }
    this.keysHeld.add(e.code);
    if (this.mode !== 'playing' || this.paused) return;

    if (e.code === 'KeyE') {
      this.setInteractHeld(true);
      if (!e.repeat) this.triggerInteract();
      return;
    }
    if (e.repeat) return;

    if (e.code === 'KeyF') this.toggleFlashlight();
    else if (e.code === 'KeyH') this.triggerHide();
    else if (e.code === 'KeyV') this.triggerStrike();
    else if (e.code === 'KeyC' || e.code === 'ControlLeft') this.toggleCrouch();
    else if (e.code === 'KeyG') this.dropSelectedItem();
    else if (e.code === 'KeyR') {
      const batIdx = this.inventory.findIndex((i) => i && i.kind === 'battery');
      if (batIdx !== -1) {
        this.selectedSlot = batIdx;
        this.useSelectedItem();
      }
    } else if (e.code.startsWith('Digit')) {
      const n = parseInt(e.code.replace('Digit', ''), 10);
      if (n >= 1 && n <= 5) this.selectSlot(n - 1);
    }
  };

  private readonly handleKeyUp = (e: KeyboardEvent) => {
    this.keysHeld.delete(e.code);
    if (e.code === 'KeyE') this.setInteractHeld(false);
  };

  private readonly handleWindowBlur = () => {
    this.keysHeld.clear();
    this.joystickX = 0;
    this.joystickY = 0;
    this.sprintHeld = false;
    this.dragLooking = false;
    this.setInteractHeld(false);
  };

  private readonly handleMouseDown = (e: MouseEvent) => {
    if (this.mode !== 'playing' || this.paused) return;
    if (this.controlMode === 'keyboard') {
      if (document.pointerLockElement !== this.renderer.domElement) {
        this.renderer.domElement.requestPointerLock?.();
      }
      if (e.button === 0 && document.pointerLockElement === this.renderer.domElement) {
        this.triggerStrike();
      }
      return;
    }
    if (e.button === 0 || e.button === 2) {
      this.dragLooking = true;
      this.dragLastX = e.clientX;
      this.dragLastY = e.clientY;
    }
  };

  private readonly handleMouseMove = (e: MouseEvent) => {
    if (this.mode !== 'playing' || this.paused) return;
    if (this.controlMode === 'keyboard' && document.pointerLockElement === this.renderer.domElement) {
      this.addLookDelta(e.movementX, e.movementY);
      return;
    }
    if (!this.dragLooking) return;
    const dx = e.clientX - this.dragLastX;
    const dy = e.clientY - this.dragLastY;
    this.dragLastX = e.clientX;
    this.dragLastY = e.clientY;
    this.addLookDelta(dx, dy);
  };

  private readonly handleMouseUp = () => {
    this.dragLooking = false;
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    const canvas = this.renderer.domElement;
    canvas.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mouseup', this.handleMouseUp);
  }

  // === MAIN LOOP ===
  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 6);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 6);
  }

  private readonly loop = (nowMs: number) => {
    if (this.disposed) return;
    const rawDt = (nowMs - this.lastFrameMs) / 1000;
    this.lastFrameMs = nowMs;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    if (!this.paused) {
      this.elapsed += dt;
      this.updateAtmosphereAndAnimations(dt);

      if (this.mode === 'menu') {
        this.updateMenuCamera();
      } else if (this.mode === 'intro') {
        this.updateIntroCamera();
      } else if (this.mode === 'awakening') {
        this.updateAwakening(dt);
      } else if (this.mode === 'playing') {
        this.updateGameplay(dt);
      }

      this.updateFlashlight(dt);
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(() => this.loop(performance.now()));
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  private updateAtmosphereAndAnimations(dt: number): void {
    this.dust.update(dt);
    this.remoteAvatars.forEach((avatar) => avatar.update(dt));

    if (this.curtainLeft && this.curtainRight && this.activeFloorIdx === 0) {
      const sway = Math.sin(this.elapsed * 0.72) * 0.05 + Math.sin(this.elapsed * 1.43) * 0.02;
      this.curtainLeft.rotation.x = 0.03 + sway;
      this.curtainRight.rotation.x = 0.025 - sway * 0.8;
    }

    // Animate all doors smoothly (single & double wing doors)
    this.allDoors.forEach((d) => {
      const target = d.open ? d.openDir : 0;
      if (Math.abs(d.angle - target) > 0.001) {
        d.angle = THREE.MathUtils.damp(d.angle, target, 5.2, dt);
        if (d.pivot2) {
          d.pivot.rotation.y = d.angle;
          d.pivot2.rotation.y = -d.angle;
        } else {
          d.pivot.rotation.y = d.angle;
        }
      }
    });

    // Animate all openable cabinets & sliding drawers smoothly
    this.allContainers.forEach((c) => {
      const target = c.open ? c.openValue : 0;
      if (Math.abs(c.current - target) > 0.001) {
        c.current = THREE.MathUtils.damp(c.current, target, 6.8, dt);
        if (c.kind === 'door') c.target.rotation.y = c.current;
        else c.target.position.z = (c.baseZ ?? 0) + c.current;
      }
    });

    // Physics drop/bounce update for dropped items (tool-specific sound!)
    for (const ent of this.worldItems) {
      if (!ent.falling) continue;
      ent.vy -= 14.0 * dt;
      ent.mesh.position.y += ent.vy * dt;
      if (ent.mesh.position.y <= ent.groundY) {
        ent.mesh.position.y = ent.groundY;
        if (Math.abs(ent.vy) > 1.2) {
          ent.vy = -ent.vy * 0.28;
          this.audio.playItemDropByType(this.getDropSoundType(ent.kind));
        } else {
          ent.vy = 0;
          ent.falling = false;
        }
      }
    }

    // Animate Car Trunks/Hoods & Service Panels & Escape Gate
    for (const cp of this.phase3.cars) {
      if (!cp.pivot) continue;
      const target = cp.open ? cp.openValue : 0;
      if (Math.abs(cp.current - target) > 0.002) {
        cp.current = THREE.MathUtils.damp(cp.current, target, 6.0, dt);
        cp.pivot.rotation.x = cp.current;
      }
    }
    for (const pnl of this.phase3.panels) {
      const target = pnl.open ? pnl.openValue : 0;
      if (Math.abs(pnl.current - target) > 0.002) {
        pnl.current = THREE.MathUtils.damp(pnl.current, target, 6.0, dt);
        pnl.pivot.rotation.y = pnl.current;
      }
    }
    if (this.phase3.gate.open && this.phase3.gate.angle < 1.35) {
      this.phase3.gate.angle = THREE.MathUtils.damp(this.phase3.gate.angle, 1.4, 3.0, dt);
      this.phase3.gate.leftPivot.rotation.y = this.phase3.gate.angle;
      this.phase3.gate.rightPivot.rotation.y = -this.phase3.gate.angle;
    }

    // Live ECG monitor inside Room 404
    if (this.activeFloorIdx === 0) {
      const beatFired = this.ecgTex.update(dt, this.ecgActive);
      this.ecgTex.bpm = 72 + Math.sin(this.elapsed * 0.35) * 4;
      if (this.ecgScreenMat) this.ecgScreenMat.emissiveIntensity = this.ecgActive ? (beatFired ? 1.3 : 0.85) : 0.06;
      if (this.ecgLight) this.ecgLight.intensity = this.ecgActive ? (beatFired ? 0.95 : 0.45) : 0.04;
      if (beatFired && (this.mode === 'awakening' || this.mode === 'playing')) {
        const dist = Math.hypot(
          this.camera.position.x - this.ecgWorldPos.x,
          this.camera.position.z - this.ecgWorldPos.z,
        );
        const factor = THREE.MathUtils.clamp(1 - dist / 7.5, 0, 1);
        this.audio.playECGBeep(factor);
      }
    }

    // Phase 5: Running water faucet shimmer + spatialized water flow audio + Stalker sound attraction!
    let closestWaterFactor = 0;
    let loudestFaucet: RunningFaucetRecord | null = null;
    for (const f of this.builtWorld.faucets) {
      if (!f.running) continue;
      if (f.floorIdx === this.activeFloorIdx) {
        const pulse = 0.88 + Math.sin(this.elapsed * 22 + f.worldPos.x) * 0.14;
        f.streamMesh.scale.set(pulse, 1, pulse);
        const wd = Math.hypot(this.playerX - f.worldPos.x, this.playerZ - f.worldPos.z);
        const wf = THREE.MathUtils.clamp(1 - wd / 11.5, 0, 1);
        if (wf > closestWaterFactor) {
          closestWaterFactor = wf;
          loudestFaucet = f;
        }
      }
    }
    this.audio.updateWaterFlow(this.mode === 'playing' ? closestWaterFactor : 0);
    if (this.mode === 'playing' && loudestFaucet && closestWaterFactor > 0.35) {
      this.faucetAlertTimer -= dt;
      if (this.faucetAlertTimer <= 0) {
        this.faucetAlertTimer = 6.5;
        this.alertStalker(loudestFaucet.worldPos.x, loudestFaucet.worldPos.z, loudestFaucet.floorIdx, 13);
      }
    }

    // Corridor fluorescent flicker across active floor
    this.flickerTimer -= dt;
    if (this.flickerTimer <= 0) {
      const roll = Math.random();
      if (roll < 0.16) {
        this.flickerState = 0.08;
        this.flickerTimer = 0.05 + Math.random() * 0.09;
        if (this.mode === 'playing' || this.mode === 'awakening') this.audio.playFlickerSnap();
      } else if (roll < 0.3) {
        this.flickerState = 0.5;
        this.flickerTimer = 0.08 + Math.random() * 0.14;
      } else {
        this.flickerState = 1.0;
        this.flickerTimer = 0.45 + Math.random() * 1.9;
      }
    }
    const fl = this.builtWorld.flickerLights[this.activeFloorIdx];
    if (fl) {
      fl.light.intensity = fl.base * this.flickerState;
      fl.tubeMat.emissiveIntensity = 2.2 * this.flickerState;
    }
  }

  private updateMenuCamera(): void {
    const drift = this.elapsed * 0.2;
    this.camera.position.set(
      -1.2 + Math.sin(drift) * 0.45,
      1.54 + Math.sin(drift * 0.8) * 0.04,
      5.65 + Math.cos(drift * 0.6) * 0.16,
    );
    _lookTarget.set(12.5, 1.48, 5.8);
    this.camera.lookAt(_lookTarget);
  }

  private updateIntroCamera(): void {
    const t = this.introElapsed;
    const fog = this.scene.fog as THREE.FogExp2 | null;
    if (t < 7.5) {
      if (fog) {
        fog.color.setHex(0x0b1622);
        fog.density = 0.012;
      }
      this.introBoostHemi.intensity = 1.15;
      this.introBoostDir.intensity = 1.35;
      const u = THREE.MathUtils.smoothstep(t, 0, 7.5);
      this.camera.position.set(
        THREE.MathUtils.lerp(-12, 5.5, u),
        THREE.MathUtils.lerp(4.2, 7.8, u),
        THREE.MathUtils.lerp(-40.0, -56.0, u),
      );
      _lookTarget.set(0, 7.5, -72.0);
      this.camera.lookAt(_lookTarget);
    } else if (t < 13.0) {
      const u = THREE.MathUtils.smoothstep(t, 7.5, 13.0);
      if (fog) {
        fog.color.setHex(0x070e14);
        fog.density = 0.048;
      }
      this.introBoostHemi.intensity = 0.72;
      this.introBoostDir.intensity = 0.6;
      this.camera.position.set(
        THREE.MathUtils.lerp(-1.8, 9.5, u),
        1.55 + Math.sin(u * Math.PI * 2) * 0.06,
        5.78,
      );
      _lookTarget.set(16.0, 1.45, 5.78);
      this.camera.lookAt(_lookTarget);
    } else {
      const u = THREE.MathUtils.smoothstep(t, 13.0, 17.8);
      if (fog) {
        fog.color.setHex(0x070e14);
        fog.density = 0.055;
      }
      this.introBoostHemi.intensity = 0.65;
      this.introBoostDir.intensity = 0.45;
      this.camera.position.set(
        THREE.MathUtils.lerp(1.4, -1.0, u),
        THREE.MathUtils.lerp(1.62, 1.42, u),
        THREE.MathUtils.lerp(2.9, -1.0, u),
      );
      _lookTarget.set(
        THREE.MathUtils.lerp(-2.5, -1.65, u),
        THREE.MathUtils.lerp(1.4, 1.05, u),
        -2.25,
      );
      this.camera.lookAt(_lookTarget);
    }
  }

  private updateAwakening(dt: number): void {
    this.awakeningTime += dt;
    const t = this.awakeningTime;
    let x = -1.65, y = 0.92, z = -2.65;
    let lookX = -1.65, lookY = 3.2, lookZ = -1.85;
    let roll = 0;

    if (t < 2.2) {
      y = 0.95 + Math.sin(t * 2.1) * 0.02;
      lookX = -1.45 + Math.sin(t * 0.9) * 0.25;
      lookY = 3.32;
      lookZ = -1.55;
      roll = 0.08 * Math.sin(t * 0.7);
    } else if (t < 4.7) {
      const u = (t - 2.2) / 2.5;
      const pan = Math.sin(u * Math.PI * 2 - Math.PI * 0.5);
      const settle = THREE.MathUtils.smoothstep(u, 0, 0.25);
      y = THREE.MathUtils.lerp(0.95, 1.12, settle);
      lookX = -1.65 + pan * 2.6;
      lookY = THREE.MathUtils.lerp(3.2, 1.48, settle);
      lookZ = -1.6 + Math.abs(pan) * 0.6;
      roll = -pan * 0.07;
    } else if (t < 6.8) {
      const u = THREE.MathUtils.smoothstep(t, 4.7, 6.8);
      x = THREE.MathUtils.lerp(-1.65, -0.96, u);
      y = THREE.MathUtils.lerp(1.12, 1.32, u) + Math.sin(u * Math.PI) * 0.05;
      z = THREE.MathUtils.lerp(-2.55, -1.75, u);
      lookX = THREE.MathUtils.lerp(-1.2, 1.1, u);
      lookY = THREE.MathUtils.lerp(1.42, 1.18, u);
      lookZ = THREE.MathUtils.lerp(-1.6, 2.2, u);
      roll = Math.sin(u * Math.PI) * 0.04;
    } else {
      const u = THREE.MathUtils.smoothstep(t, 6.8, this.awakeningDuration);
      x = THREE.MathUtils.lerp(-0.96, -0.68, u);
      y = THREE.MathUtils.lerp(1.32, STAND_EYE_HEIGHT, u);
      z = THREE.MathUtils.lerp(-1.75, -1.55, u);
      lookX = THREE.MathUtils.lerp(1.1, 0.8, u);
      lookY = THREE.MathUtils.lerp(1.18, 1.46, u);
      lookZ = THREE.MathUtils.lerp(2.2, 4.0, u);
      roll = THREE.MathUtils.lerp(0.02, 0, u);
    }

    this.camera.position.set(x, y, z);
    _lookTarget.set(lookX, lookY, lookZ);
    this.camera.lookAt(_lookTarget);
    this.camera.rotation.z += roll;

    this.hudEmitTimer -= dt;
    if (this.hudEmitTimer <= 0) {
      this.hudEmitTimer = 0.04;
      this.emitHud();
    }
    if (t >= this.awakeningDuration) this.finishAwakening();
  }

  private getEyelidState(): { open: number; blur: number } {
    if (this.mode !== 'awakening') return { open: 1, blur: 0 };
    const t = this.awakeningTime;
    if (t < 0.4) return { open: 0.02, blur: 6 };
    if (t < 1.1) {
      const u = (t - 0.4) / 0.7;
      return { open: THREE.MathUtils.lerp(0.02, 0.42, u), blur: THREE.MathUtils.lerp(6, 4, u) };
    }
    if (t < 1.5) return { open: 0.08, blur: 4.5 };
    if (t < 2.6) {
      const u = (t - 1.5) / 1.1;
      return { open: THREE.MathUtils.lerp(0.08, 0.85, u), blur: THREE.MathUtils.lerp(4.5, 1.6, u) };
    }
    if (t < 3.0) return { open: 0.35, blur: 1.4 };
    const u = THREE.MathUtils.smoothstep(t, 3.0, 4.3);
    return { open: THREE.MathUtils.lerp(0.35, 1.0, u), blur: THREE.MathUtils.lerp(1.4, 0, u) };
  }

  private updateGameplay(dt: number): void {
    this.playSeconds += dt;
    if (this.weaponCooldown > 0) this.weaponCooldown -= dt;
    if (this.spawnGraceTimer > 0) this.spawnGraceTimer = Math.max(0, this.spawnGraceTimer - dt);
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 1.4);

    // 0. Poll Gamepad API when controlMode === 'gamepad'
    const gp = this.pollGamepad(dt);

    // 1. Movement (locked cleanly if hiding or stuck inside Bear Trap!)
    let inputLen = 0;
    if (!this.isHiding && !this.trappedInId) {
      let moveForward = this.joystickY + gp.moveY;
      let moveRight = this.joystickX + gp.moveX;
      if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) moveForward += 1;
      if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) moveForward -= 1;
      if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) moveRight += 1;
      if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) moveRight -= 1;

      inputLen = Math.hypot(moveForward, moveRight);
      if (inputLen > 1) {
        moveForward /= inputLen;
        moveRight /= inputLen;
      }

      const wantsSprint =
        (this.sprintHeld || gp.sprint || this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight')) &&
        !this.crouching &&
        inputLen > 0.25;
      if (wantsSprint && this.stamina > 8) {
        this.sprinting = true;
        this.stamina = Math.max(0, this.stamina - 22 * dt);
      } else {
        this.sprinting = false;
        this.stamina = Math.min(100, this.stamina + (inputLen < 0.1 ? 18 : 9) * dt);
      }

      const speed = this.crouching ? 1.55 : this.sprinting ? 4.4 : 2.65;
      _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      _right.crossVectors(_forward, _up).normalize();

      const stepX = (_forward.x * moveForward + _right.x * moveRight) * speed * dt;
      const stepZ = (_forward.z * moveForward + _right.z * moveRight) * speed * dt;
      this.collisions.resolveCircle(
        this.playerX + stepX,
        this.playerZ + stepZ,
        PLAYER_RADIUS,
        _resolveOut,
        this.activeFloorIdx,
      );
      this.playerX = _resolveOut.x;
      this.playerZ = _resolveOut.z;
    }

    // 2. Continuous multi-floor stairwell foot height & activeFloor update
    const floorState = evaluateFloorAndStairHeight(this.playerX, this.playerZ, this.playerFootY);
    this.playerFootY = THREE.MathUtils.damp(this.playerFootY, floorState.footY, 16, dt);
    const floorChanged = floorState.floorIdx !== this.activeFloorIdx;
    this.activeFloorIdx = floorState.floorIdx;

    const activeHideSpot = this.isHiding && this.activeHideId
      ? this.phase3.hideSpots.find((h) => h.id === this.activeHideId)
      : undefined;
    const hideEyeHeight = activeHideSpot?.kind === 'cabinet' ? 1.34 : 0.36;
    const targetEyeOffset = this.isHiding ? hideEyeHeight : this.crouching ? CROUCH_EYE_HEIGHT : STAND_EYE_HEIGHT;
    this.eyeOffsetY = THREE.MathUtils.damp(this.eyeOffsetY, targetEyeOffset, 9.5, dt);

    let bobOffset = 0;
    if (inputLen > 0.12) {
      const bobFreq = this.crouching ? 5.6 : this.sprinting ? 12.2 : 8.2;
      const bobAmp = this.crouching ? 0.022 : this.sprinting ? 0.068 : 0.04;
      this.headBobPhase += bobFreq * dt;
      const s = Math.sin(this.headBobPhase);
      bobOffset = s * bobAmp;
      const sign = s >= 0 ? 1 : -1;
      if (this.lastBobSinSign === -1 && sign === 1) {
        let surf: 'tile' | 'wet_tile' | 'wood' | 'asphalt' | 'concrete' | 'gravel' = 'tile';
        if (this.activeFloorIdx === COURTYARD_FLOOR_IDX) {
          surf = 'gravel';
        } else if (this.activeFloorIdx === BASEMENT_FLOOR_IDX) {
          surf = 'asphalt';
        } else {
          const nearWater = this.builtWorld.faucets.some(
            (f) => f.running && f.floorIdx === this.activeFloorIdx && Math.hypot(this.playerX - f.worldPos.x, this.playerZ - f.worldPos.z) < 2.8,
          );
          if (nearWater) {
            surf = 'wet_tile';
          } else {
            const inNurse = this.builtWorld.rooms.some(
              (r) =>
                r.floorIdx === this.activeFloorIdx &&
                r.archetype === 'nurse' &&
                this.playerX >= r.minX &&
                this.playerX <= r.maxX &&
                this.playerZ >= r.minZ &&
                this.playerZ <= r.maxZ,
            );
            surf = inNurse ? 'wood' : 'tile';
          }
        }
        this.audio.playFootstep(this.sprinting ? 'sprint' : this.crouching ? 'crouch' : 'walk', surf);
        if (this.sprinting) this.alertStalker(this.playerX, this.playerZ, this.activeFloorIdx, 16);
      }
      this.lastBobSinSign = sign;
    } else {
      bobOffset = Math.sin(this.elapsed * 1.45) * 0.008;
    }

    // Muffled nervous breathing while hiding inside lockers / beds / operating tables
    if (this.isHiding) {
      this.hideBreathTimer -= dt;
      if (this.hideBreathTimer <= 0) {
        this.hideBreathTimer = this.dangerLevel > 0.3 ? 1.9 : 3.2;
        this.audio.playHidingBreath();
      }
    }

    const shakeX = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;
    const shakeY = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;
    this.camera.position.set(
      this.playerX + shakeX,
      this.playerFootY + this.eyeOffsetY + bobOffset + shakeY,
      this.playerZ,
    );
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
    this.camera.rotation.z = 0;

    // 3. Flashlight battery drain while ON (dramatically extended ~4.3 min per 100% battery!)
    if (this.flashlightOn && this.hasItemKind('flashlight')) {
      this.flashlightBattery = Math.max(0, this.flashlightBattery - 0.38 * dt);
      if (this.flashlightBattery <= 0) {
        this.flashlightOn = false;
        this.audio.playFlashlightClick();
        this.callbacks.onTransientMessage('battery_empty');
      }
    }

    // 4. Smart floor & room culling check
    this.cullTimer -= dt;
    if (floorChanged || this.cullTimer <= 0) {
      this.cullTimer = 0.22;
      this.updateCulling();
    }

    // 5. Phase 3 AI Entities: Stalker, Guard Dog, Snakes, Bear Traps, Scare Crow & Owl!
    this.updateStalkerAI(dt);
    this.updateCourtyardAndBasementHazards(dt);

    // 6. Throttled center raycast + independent Hide proximity check
    this.raycastTimer -= dt;
    if (this.raycastTimer <= 0) {
      this.raycastTimer = 0.065;
      this.updateRaycast();
      this.updateHideProximity();
    }

    // 7. Instant-interact mode: zero hold-to-interact progress ring!
    this.holdProgress = 0;
    this.trapProgress = 0;
    this.holdTargetId = null;

    this.hudEmitTimer -= dt;
    if (this.hudEmitTimer <= 0) {
      this.hudEmitTimer = 0.08;
      this.emitHud();
    }
  }

  private pollGamepad(dt: number): { moveX: number; moveY: number; sprint: boolean } {
    const out = { moveX: 0, moveY: 0, sprint: false };
    if (this.controlMode !== 'gamepad' || typeof navigator === 'undefined' || !navigator.getGamepads) {
      return out;
    }
    const pads = navigator.getGamepads();
    const gp = pads.find((p) => p && p.connected);
    if (!gp) return out;

    const dz = (v: number) => (Math.abs(v) < 0.16 ? 0 : v);
    out.moveX = dz(gp.axes[0] ?? 0);
    out.moveY = -dz(gp.axes[1] ?? 0);
    const lookX = dz(gp.axes[2] ?? 0);
    const lookY = dz(gp.axes[3] ?? 0);
    if (lookX !== 0 || lookY !== 0) {
      this.addLookDelta(lookX * 680 * dt, lookY * 520 * dt);
    }

    const pressed = (idx: number) => Boolean(gp.buttons[idx]?.pressed);
    const justPressed = (idx: number) => pressed(idx) && !this.gamepadPrevButtons[idx];

    if (justPressed(0)) this.triggerInteract(); // A / Cross
    if (justPressed(1)) this.toggleCrouch(); // B / Circle
    if (justPressed(2)) this.toggleFlashlight(); // X / Square
    if (justPressed(3)) this.triggerHide(); // Y / Triangle
    out.sprint = pressed(4); // LB / L1
    if (justPressed(5)) this.triggerStrike(); // RB / R1
    if (justPressed(14)) this.selectSlot((this.selectedSlot + MAX_INVENTORY_SLOTS - 1) % MAX_INVENTORY_SLOTS);
    if (justPressed(15)) this.selectSlot((this.selectedSlot + 1) % MAX_INVENTORY_SLOTS);
    if (justPressed(9)) this.callbacks.onPauseRequested(); // Start / Options

    this.gamepadPrevButtons = gp.buttons.map((b) => Boolean(b.pressed));
    return out;
  }

  private updateHideProximity(): void {
    if (this.isHiding || this.trappedInId) {
      this.activeHidePrompt = null;
      return;
    }
    let bestId: string | null = null;
    let bestDist = 2.35;
    let bestIsCab = true;
    this.hideSpotMeta.forEach((meta, id) => {
      if (meta.floorIdx !== this.activeFloorIdx) return;
      if (meta.isCab) {
        if (meta.requireOpenContainerId) {
          const c = this.allContainers.get(meta.requireOpenContainerId);
          if (c && !c.open) return;
        } else if (id === 'hide_cab_404') {
          const cL = this.allContainers.get('cabL_404');
          const cR = this.allContainers.get('cabR_404');
          if ((!cL || !cL.open) && (!cR || !cR.open)) return;
        }
      }
      const d = Math.hypot(this.playerX - meta.x, this.playerZ - meta.z);
      if (d < bestDist) {
        bestDist = d;
        bestId = id;
        bestIsCab = meta.isCab;
      }
    });
    this.activeHidePrompt = bestId
      ? {
          id: bestId,
          kind: 'hide_spot',
          labelAr: bestIsCab ? 'اختباء داخل الدولاب' : 'اختباء تحت السرير',
          labelEn: bestIsCab ? 'Hide Inside' : 'Hide Under',
        }
      : null;
  }

  private updateHoldInteraction(dt: number): void {
    const p = this.activePrompt!;
    const holdKinds = ['door_hold', 'door_planks', 'car_trunk', 'car_hood', 'car_glass', 'elec_panel', 'vent_grate', 'gate_lock'];
    if (!holdKinds.includes(p.kind) || !p.holdDuration) return;

    // Validate tool requirement before advancing circular progress ring
    let ok = true;
    if (p.kind === 'door_planks' || p.kind === 'car_glass') ok = this.hasMeleeWeapon();
    else if (p.kind === 'car_trunk' || p.kind === 'car_hood') ok = this.hasItemKind('crowbar') || (p.kind === 'car_trunk' && this.hasItemKind('car_key'));
    else if (p.kind === 'elec_panel' || p.kind === 'vent_grate' || p.kind === 'door_hold') ok = !p.requiredItem || this.hasItemKind(p.requiredItem);
    else if (p.kind === 'gate_lock') {
      const g = this.phase3.gate;
      if (!g.planksRemoved) ok = this.hasMeleeWeapon();
      else if (!g.chainCut) ok = this.hasItemKind('wire_cutter');
      else ok = false;
    }
    if (!ok) return;

    if (this.holdTargetId !== p.id) {
      this.holdTargetId = p.id;
      this.holdProgress = 0;
    }
    this.holdProgress = Math.min(1, this.holdProgress + dt / p.holdDuration);
    this.holdScrapeTimer -= dt;
    if (this.holdScrapeTimer <= 0) {
      this.holdScrapeTimer = 0.36;
      this.audio.playHoldScrape();
    }

    if (this.holdProgress < 1) return;

    this.holdProgress = 0;
    this.holdTargetId = null;
    this.holdInteractActive = false;

    if (p.kind === 'door_hold') {
      const d = this.allDoors.get(p.id);
      if (d) {
        d.unlocked = true;
        d.open = true;
        this.collisions.setEnabled(d.colliderId, false);
        this.audio.playKeyTurn();
        this.audio.playDoorCreak(true);
        this.callbacks.onTransientMessage('door_unlocked');
        this.updateCulling();
      }
    } else if (p.kind === 'door_planks') {
      const d = this.allDoors.get(p.id);
      if (d) {
        d.unlocked = true;
        d.open = true;
        if (d.planksMesh) d.planksMesh.visible = false;
        this.collisions.setEnabled(d.colliderId, false);
        this.audio.playWoodBreak();
        this.callbacks.onTransientMessage('planks_broken');
        this.alertStalker(this.playerX, this.playerZ, this.activeFloorIdx, 22);
        this.updateCulling();
      }
    } else if (p.kind === 'car_trunk' || p.kind === 'car_hood') {
      const cp = this.phase3.cars.find((c) => c.id === p.id);
      if (cp) {
        cp.unlocked = true;
        cp.open = true;
        this.audio.playCabinetCreak(true);
        this.callbacks.onTransientMessage('door_unlocked');
        this.alertStalker(cp.worldPos.x, cp.worldPos.z, cp.floorIdx, 14);
      }
    } else if (p.kind === 'car_glass') {
      const cp = this.phase3.cars.find((c) => c.id === p.id);
      if (cp) {
        cp.broken = true;
        if (cp.glassMesh) cp.glassMesh.visible = false;
        this.audio.playGlassShatter();
        this.screenShake = 0.08;
        this.callbacks.onTransientMessage('glass_broken');
        this.alertStalker(cp.worldPos.x, cp.worldPos.z, cp.floorIdx, 30);
      }
    } else if (p.kind === 'elec_panel' || p.kind === 'vent_grate') {
      const pnl = this.phase3.panels.find((x) => x.id === p.id);
      if (pnl) {
        pnl.open = true;
        this.audio.playCabinetCreak(true);
        this.callbacks.onTransientMessage('door_unlocked');
      }
    } else if (p.kind === 'gate_lock') {
      const g = this.phase3.gate;
      if (!g.planksRemoved) {
        g.planksRemoved = true;
        g.planksMesh.visible = false;
        this.audio.playWoodBreak();
        this.callbacks.onTransientMessage('planks_broken');
        this.alertStalker(-52.5, 5.78, COURTYARD_FLOOR_IDX, 32);
      } else if (!g.chainCut) {
        g.chainCut = true;
        g.chainMesh.visible = false;
        this.audio.playChainCut();
        this.callbacks.onTransientMessage('chain_cut');
      }
      this.emitHud();
    }
  }

  private isPlayerInRoom404(): boolean {
    return (
      this.activeFloorIdx === 0 &&
      this.playerX >= -3.65 &&
      this.playerX <= 3.65 &&
      this.playerZ >= -4.25 &&
      this.playerZ <= 4.35
    );
  }

  private getDeathCauseText(cause: DeathCause): string {
    const s = STRINGS[this.introLanguage];
    if (cause === 'stalker') return s.deathCauseStalker;
    if (cause === 'snake') return s.deathCauseSnake;
    if (cause === 'dog') return s.deathCauseDog;
    return s.deathCauseTrap;
  }

  private damagePlayer(amount: number, msg: 'snake_bite' | 'dog_bite' | 'trapped'): void {
    // No random damage inside the safe starting room
    if (this.isPlayerInRoom404()) return;
    this.health = Math.max(0, this.health - amount);
    this.screenShake = 0.22;
    this.callbacks.onTransientMessage(msg);
    if (this.health <= 0) {
      const cause: DeathCause =
        msg === 'snake_bite' ? 'snake' : msg === 'dog_bite' ? 'dog' : 'trap';
      this.triggerCaught(cause);
    }
  }

  /**
   * 5-Day / 5-Attempt Survival System (Granny-style):
   * - Deaths 1..4: Show exact death reason + "اليوم X / 5", preserve ALL progress, wake up on Room 404 bed.
   * - Death 5: Final Game Over screen with exact death cause and stats.
   */
  private triggerCaught(cause: DeathCause): void {
    if (this.mode === 'caught') return;
    this.mode = 'caught';
    this.deathCause = cause;
    this.deathMessage = this.getDeathCauseText(cause);
    this.screenShake = 0.35;
    this.audio.playCaughtJumpscare();

    this.isHiding = false;
    this.activeHideId = null;
    this.trappedInId = null;
    this.trapProgress = 0;
    this.activePrompt = null;
    this.activeHidePrompt = null;
    this.health = 100;
    this.stamina = 100;
    this.crouching = false;
    this.sprinting = false;
    this.flashlightOn = false;
    this.blackoutAlpha = 1;

    // Move Stalker safely away so player isn't spawn-killed in Room 404
    this.stalkerFloorIdx = 2;
    this.stalkerTargetFloor = 2;
    this.stalkerX = -12.0;
    this.stalkerZ = 5.78;
    this.stalkerState = 'patrol';
    this.dangerLevel = 0;
    this.lastSawPlayerAt = -999;
    this.stalkerModel.group.position.set(this.stalkerX, -this.stalkerFloorIdx * 4.0, this.stalkerZ);

    if (this.dayCount >= MAX_SURVIVAL_DAYS) {
      this.respawnText = null;
      this.callbacks.onCaught(Math.round(this.playSeconds), this.getRoomsExploredCount());
      this.emitHud();
      return;
    }

    this.dayCount += 1;
    const phrase =
      this.introLanguage === 'ar'
        ? `اليوم ${this.dayCount} / ${MAX_SURVIVAL_DAYS}`
        : `Day ${this.dayCount} / ${MAX_SURVIVAL_DAYS}`;
    this.respawnText = phrase;
    this.callbacks.onRespawnStart?.(this.dayCount, phrase);
    this.emitHud();

    if (this.respawnTimerId !== null) window.clearTimeout(this.respawnTimerId);
    this.respawnTimerId = window.setTimeout(() => {
      this.respawnTimerId = null;
      if (this.disposed || this.mode !== 'caught') return;
      this.beginAwakening(true);
    }, 3100);
  }

  private updateStalkerAI(dt: number): void {
    if (this.mode !== 'playing') return;

    if (this.stalkerState === 'stunned') {
      this.stalkerStunTimer -= dt;
      this.stalkerModel.head.rotation.x = 0.45;
      this.stalkerModel.eyeMat.emissiveIntensity = 0.3;
      if (this.stalkerStunTimer <= 0) {
        this.stalkerState = 'patrol';
        this.stalkerModel.head.rotation.x = 0;
        this.stalkerModel.eyeMat.emissiveIntensity = 2.2;
      }
      return;
    }

    // Room 404 is strictly safe while door is closed OR during start/respawn grace window!
    const playerSafeInStartRoom =
      this.isPlayerInRoom404() && (!this.door404Ref.open || this.spawnGraceTimer > 0);

    // Vision cone check (corridor line-of-sight only — NEVER sees through closed Room 404 wall!)
    const sameFloor = this.stalkerFloorIdx === this.activeFloorIdx;
    const toPlayerX = this.playerX - this.stalkerX;
    const toPlayerZ = this.playerZ - this.stalkerZ;
    const dist = Math.hypot(toPlayerX, toPlayerZ);
    const forwardX = Math.sin(this.stalkerYaw);
    const forwardZ = Math.cos(this.stalkerYaw);
    const dot = dist > 0.01 ? (toPlayerX * forwardX + toPlayerZ * forwardZ) / dist : 1;
    const maxSight = this.flashlightOn ? 16.5 : this.crouching ? 5.8 : 9.5;
    const inVisionCone = dot > 0.32 || dist < 1.9;
    const canSee =
      !playerSafeInStartRoom &&
      sameFloor &&
      dist < maxSight &&
      inVisionCone &&
      (!this.isHiding || this.hideSawWarning) &&
      Math.abs(toPlayerZ) < (this.stalkerFloorIdx === 0 && !this.door404Ref.open ? 2.4 : 5.2);

    if (canSee) {
      this.lastSawPlayerAt = this.elapsed;
      this.stalkerState = 'chase';
      this.stalkerTargetX = this.playerX;
      this.stalkerTargetZ = this.playerZ;
      this.stalkerTargetFloor = this.activeFloorIdx;
    } else if (
      this.stalkerState === 'chase' &&
      (playerSafeInStartRoom || !sameFloor || dist > 16 || (this.isHiding && !this.hideSawWarning))
    ) {
      this.stalkerState = 'patrol';
      this.stalkerTargetFloor = 2;
      this.stalkerTargetX = -10.5;
      this.stalkerTargetZ = 5.78;
    }

    // Movement & Floor Navigation via East Stairwell (x = 16.8)
    const speed = this.stalkerState === 'chase' ? 2.45 : this.stalkerState === 'investigate' ? 1.8 : 1.12;
    let tx = this.stalkerTargetX;
    let tz = this.stalkerTargetZ;
    if (this.stalkerFloorIdx !== this.stalkerTargetFloor) {
      tx = 16.8;
      tz = 5.78;
      if (Math.hypot(this.stalkerX - tx, this.stalkerZ - tz) < 1.0) {
        this.stalkerFloorIdx += this.stalkerFloorIdx < this.stalkerTargetFloor ? 1 : -1;
        this.stalkerX = 16.2;
        this.stalkerZ = 5.78;
      }
    }

    const dx = tx - this.stalkerX;
    const dz = tz - this.stalkerZ;
    const dLen = Math.hypot(dx, dz);
    if (dLen > 0.35) {
      let nextX = this.stalkerX + (dx / dLen) * speed * dt;
      let nextZ = this.stalkerZ + (dz / dLen) * speed * dt;
      // Never allow Stalker to clip through Room 404 wall while closed or during grace period
      if (
        this.stalkerFloorIdx === 0 &&
        (!this.door404Ref.open || this.spawnGraceTimer > 0) &&
        nextX >= -4.0 &&
        nextX <= 4.0 &&
        nextZ < 4.75
      ) {
        nextZ = 4.75;
      }
      this.stalkerX = nextX;
      this.stalkerZ = nextZ;
      this.stalkerYaw = Math.atan2(dx, dz);
      this.stalkerPhase += speed * 2.8 * dt;
      this.stalkerModel.leftLeg.rotation.x = Math.sin(this.stalkerPhase) * 0.45;
      this.stalkerModel.rightLeg.rotation.x = -Math.sin(this.stalkerPhase) * 0.45;
      this.stalkerModel.leftArm.rotation.x = -Math.sin(this.stalkerPhase) * 0.25 + (this.stalkerState === 'chase' ? -0.9 : 0);
      this.stalkerModel.rightArm.rotation.x = Math.sin(this.stalkerPhase) * 0.25 + (this.stalkerState === 'chase' ? -0.9 : 0);

      this.stalkerStepTimer -= dt;
      if (this.stalkerStepTimer <= 0) {
        this.stalkerStepTimer = this.stalkerState === 'chase' ? 0.42 : 0.78;
        const factor = sameFloor ? THREE.MathUtils.clamp(1 - dist / 22, 0, 1) : 0;
        if (factor > 0.05) this.audio.playEnemyFootstep(factor);
      }
    } else if (this.stalkerState === 'patrol' || this.stalkerState === 'investigate') {
      // Patrol strictly in hospital corridors (avoid spawning directly outside Room 404 during grace period!)
      this.stalkerState = 'patrol';
      const allowF4 = this.spawnGraceTimer <= 0 && !this.isPlayerInRoom404();
      this.stalkerTargetFloor = allowF4 && Math.random() < 0.3 ? 0 : 1 + Math.floor(Math.random() * 4);
      this.stalkerTargetX = -14 + Math.random() * 28;
      this.stalkerTargetZ = this.stalkerTargetFloor === BASEMENT_FLOOR_IDX ? 5.2 : 5.78;
    }

    const stalkerBaseY = this.stalkerFloorIdx === COURTYARD_FLOOR_IDX ? COURTYARD_Y : -this.stalkerFloorIdx * 4.0;
    this.stalkerModel.group.position.set(this.stalkerX, stalkerBaseY, this.stalkerZ);
    this.stalkerModel.group.rotation.y = this.stalkerYaw;

    // Proximity Heartbeat & Danger Vignette
    this.dangerLevel =
      sameFloor && !playerSafeInStartRoom ? THREE.MathUtils.clamp(1 - dist / 14, 0, 1) : 0;
    if (this.dangerLevel > 0.12) {
      this.heartbeatTimer -= dt;
      if (this.heartbeatTimer <= 0) {
        this.heartbeatTimer = THREE.MathUtils.lerp(1.1, 0.36, this.dangerLevel);
        this.audio.playDangerHeartbeat(this.dangerLevel);
      }
    }

    // Grab / Caught check! (Strictly forbidden inside safe Room 404!)
    if (
      !playerSafeInStartRoom &&
      sameFloor &&
      dist < 1.05 &&
      (!this.isHiding || this.hideSawWarning)
    ) {
      this.triggerCaught('stalker');
    }
  }

  private updateCourtyardAndBasementHazards(dt: number): void {
    // 1. Bear Traps
    for (const tr of this.phase3.traps) {
      if (!tr.armed || tr.sprung || tr.floorIdx !== this.activeFloorIdx || this.isHiding) continue;
      if (Math.hypot(this.playerX - tr.x, this.playerZ - tr.z) < 0.52) {
        tr.sprung = true;
        tr.jawL.rotation.z = 0.85;
        tr.jawR.rotation.z = -0.85;
        this.trappedInId = tr.id;
        this.trapProgress = 0;
        this.audio.playTrapSnap();
        this.damagePlayer(15, 'trapped');
        this.alertStalker(tr.x, tr.z, tr.floorIdx, 26);
      }
    }

    // 2. Basement Snakes
    if (this.activeFloorIdx === BASEMENT_FLOOR_IDX) {
      for (const sn of this.phase3.snakes) {
        if (sn.repelTimer > 0) {
          sn.repelTimer -= dt;
          if (sn.repelTimer <= 0) sn.group.visible = true;
          continue;
        }
        if (sn.biteCooldown > 0) sn.biteCooldown -= dt;
        sn.group.rotation.y = Math.sin(this.elapsed * 2.4) * 0.28;
        const sd = Math.hypot(this.playerX - sn.x, this.playerZ - sn.z);
        if (sd < 2.2 && sn.biteCooldown <= 0) {
          this.audio.playSnakeHiss();
          if (sd < 1.35) {
            sn.biteCooldown = 3.2;
            this.damagePlayer(25, 'snake_bite');
          } else {
            sn.biteCooldown = 2.6;
          }
        }
      }
    }

    // 3. Courtyard Guard Dog & Owl
    if (this.activeFloorIdx === COURTYARD_FLOOR_IDX) {
      const dog = this.phase3.guardDog;
      if (dog.barkCooldown > 0) dog.barkCooldown -= dt;
      if (dog.biteCooldown > 0) dog.biteCooldown -= dt;

      let tx = dog.homeX + Math.sin(this.elapsed * 0.35) * 4.0;
      let tz = dog.homeZ + Math.cos(this.elapsed * 0.28) * 2.4;
      let speed = 1.4;

      if (dog.scaredTimer > 0) {
        dog.scaredTimer -= dt;
        tx = -28.0;
        tz = 20.0;
        speed = 3.2;
      } else if (dog.distractTimer > 0 && dog.meatPos) {
        dog.distractTimer -= dt;
        tx = dog.meatPos.x;
        tz = dog.meatPos.z;
        speed = 2.6;
      } else {
        const pd = Math.hypot(this.playerX - dog.x, this.playerZ - dog.z);
        if (pd < 11.5) {
          tx = this.playerX;
          tz = this.playerZ;
          speed = 2.75;
          if (dog.barkCooldown <= 0) {
            dog.barkCooldown = 2.8;
            this.audio.playDogBark(THREE.MathUtils.clamp(1 - pd / 18, 0.2, 1));
            this.alertStalker(dog.x, dog.z, COURTYARD_FLOOR_IDX, 32);
          }
          if (pd < 1.15 && dog.biteCooldown <= 0) {
            dog.biteCooldown = 2.4;
            this.damagePlayer(20, 'dog_bite');
          }
        }
      }

      const dx = tx - dog.x;
      const dz = tz - dog.z;
      const dl = Math.hypot(dx, dz);
      if (dl > 0.35) {
        dog.x += (dx / dl) * speed * dt;
        dog.z += (dz / dl) * speed * dt;
        dog.yaw = Math.atan2(dx, dz);
        dog.group.position.set(dog.x, 0, dog.z);
        dog.group.rotation.y = dog.yaw;
        dog.legs.forEach((leg, i) => {
          leg.rotation.x = Math.sin(this.elapsed * 10 + (i % 2) * Math.PI) * 0.45;
        });
      }

      // Haunting Courtyard Owl hoot
      this.owlTimer -= dt;
      if (this.owlTimer <= 0) {
        this.owlTimer = 11 + Math.random() * 12;
        this.audio.playOwlHoot();
      }
    }

    // 4. Floor 3 Corridor Scare Crow
    if (!this.crowTriggered && this.activeFloorIdx === 1 && Math.hypot(this.playerX - 8.2, this.playerZ - 5.5) < 4.5) {
      this.crowTriggered = true;
      this.crowTimer = 0;
      this.audio.playCrowScare();
    }
    if (this.crowTriggered && this.crowTimer < 1.8) {
      this.crowTimer += dt;
      this.crowObj.group.position.x -= 9.5 * dt;
      this.crowObj.group.position.y += Math.sin(this.crowTimer * 10) * 0.6 * dt;
      const flap = Math.sin(this.crowTimer * 28) * 0.7;
      this.crowObj.wingL.rotation.z = flap;
      this.crowObj.wingR.rotation.z = -flap;
      if (this.crowTimer >= 1.8) this.crowObj.group.visible = false;
    }
  }

  private isEffectivelyVisible(obj: THREE.Object3D): boolean {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (!cur.visible) return false;
      cur = cur.parent;
    }
    return true;
  }

  private updateRaycast(): void {
    if (this.isHiding || this.trappedInId) {
      this.activePrompt = null;
      return;
    }
    _raycaster.setFromCamera(_centerNDC, this.camera);
    let found: InteractPrompt | null = null;
    let bestDist = Infinity;

    for (let i = 0; i < this.interactables.length; i++) {
      const entry = this.interactables[i];
      if (entry.floorIdx !== -1 && entry.floorIdx !== this.activeFloorIdx) continue;
      if (!entry.active()) continue;
      if (!this.isEffectivelyVisible(entry.mesh)) continue;
      const hits = _raycaster.intersectObject(entry.mesh, true);
      if (hits.length > 0 && hits[0].distance <= entry.maxDist && hits[0].distance < bestDist) {
        bestDist = hits[0].distance;
        found = entry.prompt();
      }
    }
    this.activePrompt = found;
  }

  private updateFlashlight(dt: number): void {
    const canShine =
      this.mode === 'playing' &&
      this.flashlightOn &&
      this.hasItemKind('flashlight') &&
      this.flashlightBattery > 0;
    const lowFlicker = this.flashlightBattery < 15 && canShine && Math.random() < 0.09 ? 0.25 : 1.0;
    const targetIntensity = canShine ? 15.5 * lowFlicker : 0;
    this.flashlight.intensity = THREE.MathUtils.damp(this.flashlight.intensity, targetIntensity, 18, dt);

    _flashPos.copy(this.camera.position);
    this.camera.getWorldDirection(_flashDir);
    _right.crossVectors(_flashDir, _up).normalize();
    _flashPos.addScaledVector(_right, 0.14);
    _flashPos.y -= 0.11;
    this.flashlight.position.copy(_flashPos);

    _lookTarget.copy(this.camera.position).addScaledVector(_flashDir, 8);
    this.flashlightTarget.position.lerp(_lookTarget, 1 - Math.exp(-15 * dt));
  }

  private emitHud(): void {
    const eye = this.getEyelidState();
    const isCourtyard = this.activeFloorIdx === COURTYARD_FLOOR_IDX;
    const isBasement = this.activeFloorIdx === BASEMENT_FLOOR_IDX;
    const currentFloorNum = isCourtyard ? -1 : isBasement ? 0 : 4 - this.activeFloorIdx;
    const isWest = this.playerX < WING_DIVIDER_X;
    const inStair = this.playerX > 16.5;

    this.callbacks.onHudUpdate({
      hasFlashlight: this.hasItemKind('flashlight'),
      flashlightOn: this.flashlightOn,
      flashlightBattery: Math.round(this.flashlightBattery),
      health: Math.round(this.health),
      crouching: this.crouching,
      sprinting: this.sprinting,
      stamina: Math.round(this.stamina),
      isHiding: this.isHiding,
      inTrap: Boolean(this.trappedInId),
      trapProgress: this.trapProgress,
      dangerLevel: this.dangerLevel,
      generatorOn: this.phase3.generator.running,
      gateLocksLeft: this.getGateLocksLeft(),
      hasWeapon: this.hasMeleeWeapon(),
      prompt: this.activePrompt,
      hidePrompt: this.activeHidePrompt,
      holdProgress: this.holdProgress,
      eyelidOpen: eye.open,
      awakeningBlur: eye.blur,
      blackoutAlpha: this.blackoutAlpha,
      hudReady: this.hudReady,
      introSubtitle: this.introSubtitle,
      introSubtitleProgress: this.introSubtitleProgress,
      introElapsed: this.introElapsed,
      dayCount: this.dayCount,
      respawnText: this.respawnText,
      deathCause: this.deathCause,
      deathMessage: this.deathMessage,
      inventory: [...this.inventory],
      selectedSlot: this.selectedSlot,
      currentFloor: currentFloorNum,
      currentWingAr: isCourtyard
        ? 'الحوش الخارجي'
        : isBasement
          ? 'مواقف السيارات والمخازن'
          : inStair
            ? 'الدرج الشرقي'
            : isWest
              ? 'الجناح الغربي'
              : 'الجناح الشرقي',
      currentWingEn: isCourtyard
        ? 'Courtyard'
        : isBasement
          ? 'Parking & Storage'
          : inStair
            ? 'East Stairwell'
            : isWest
              ? 'West Wing'
              : 'East Wing',
      roomsExplored: this.getRoomsExploredCount(),
      totalRooms: 48,
      playSeconds: Math.round(this.playSeconds),
    });
  }

  dispose(): void {
    this.disposed = true;
    this.clearIntroFallbackTimers();
    if (this.respawnTimerId !== null) {
      window.clearTimeout(this.respawnTimerId);
      this.respawnTimerId = null;
    }
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mouseup', this.handleMouseUp);

    this.clearRemotePlayers();
    this.exterior.dispose();
    this.dust.dispose();
    this.ecgTex.dispose();
    this.codeNoteTex.dispose();
    for (const tex of this.extraTextures) tex.dispose();
    this.palette.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
