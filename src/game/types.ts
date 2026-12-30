export type Language = 'ar' | 'en';

export type ScreenMode =
  | 'menu'
  | 'intro'
  | 'awakening'
  | 'playing'
  | 'escaped'
  | 'caught';

export type GraphicsQuality = 'high' | 'medium' | 'low';

export type OrientationMode = 'auto' | 'landscape' | 'portrait';

export type ControlMode = 'touch' | 'gamepad' | 'keyboard';

export type DeathCause = 'stalker' | 'snake' | 'dog' | 'trap' | 'gorilla' | 'zombie' | 'ghost';

export type TargetFps = 30 | 60 | 90 | 120 | 144;

export type EmoteKind = 'wave' | 'dance' | 'clap' | 'salute' | 'laugh';

export type PingCategory = 'key' | 'danger' | 'here';

export interface QuickPingMarker {
  id: string;
  x: number;
  y: number;
  z: number;
  floorIdx: number;
  category: PingCategory;
  color: string;
  senderName: string;
  screenX: number; // 0..100%
  screenY: number; // 0..100%
  inFront: boolean;
  dist: number;
  timeLeft: number;
}

export interface SurvivalStats {
  seconds: number;
  roomsExplored: number;
  revives: number;
  doorsUnlocked: number;
  pingsSent: number;
  emotesUsed: number;
  dayCount: number;
}

export const MAX_SURVIVAL_DAYS = 5;

export interface GameSettings {
  language: Language;
  sensitivity: number; // 0.5 - 2.0
  masterVolume: number; // 0 - 1
  muted: boolean;
  graphics: GraphicsQuality;
  targetFps: TargetFps;
  smartPerformance: boolean;
  orientation: OrientationMode;
  controlMode: ControlMode;
  showTouchControls: boolean;
  customIntroName: string | null;
  customBgmName: string | null;
}

export type ItemKind =
  | 'flashlight'
  | 'battery'
  | 'key_404'
  | 'key_wing_4w'
  | 'key_stair_4'
  | 'key_stair_3'
  | 'key_stair_2'
  | 'key_roof_boss'
  | 'key_exit'
  | 'car_key'
  | 'safe_key'
  | 'guard_key'
  | 'master_key'
  | 'nurse_key'
  | 'screwdriver'
  | 'crowbar'
  | 'hammer'
  | 'axe'
  | 'bat'
  | 'knife'
  | 'wire_cutter'
  | 'gear'
  | 'car_battery'
  | 'meat'
  | 'code_note'
  | 'uv_flashlight'
  | 'spray_paint'
  | 'fuse'
  | 'food_beans'
  | 'food_tuna'
  | 'food_pepsi'
  | 'food_chicken'
  | 'distraction_bottle';

export interface InventoryItem {
  uid: string;
  kind: ItemKind;
  nameAr: string;
  nameEn: string;
  uses?: number;
  maxUses?: number;
  noteCode?: string;
  noteTitleAr?: string;
  noteTitleEn?: string;
  noteBodyAr?: string;
  noteBodyEn?: string;
}

export const MAX_INVENTORY_SLOTS = 5;
export const SECRET_DOOR_CODE = '4072';

export interface ClueNoteData {
  id: string;
  code: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
}

export const CLUE_NOTES: Record<string, ClueNoteData> = {
  note_406: {
    id: 'note_406',
    code: '4072',
    titleAr: 'ورقة رمز سري — الغرفة 406',
    titleEn: 'Secret Code Note — Room 406',
    bodyAr: 'الرمز السري للوحة باب الغرفة 406 في الجناح الشرقي (الطابق الرابع) هو:',
    bodyEn: 'The keypad code for Room 406 (Floor 4 East Wing) is:',
  },
  note_302: {
    id: 'note_302',
    code: '5194',
    titleAr: 'ملاحظة طبيب — الغرفة 302',
    titleEn: 'Doctor Note — Room 302',
    bodyAr: 'أغلقنا معمل الطابق الثالث بعد انقطاع الكهرباء. رمز الباب 302 هو:',
    bodyEn: 'Floor 3 lab was sealed after the blackout. Room 302 code:',
  },
  note_205: {
    id: 'note_205',
    code: '2841',
    titleAr: 'تقرير الأرشيف — الغرفة 205',
    titleEn: 'Archive Memo — Room 205',
    bodyAr: 'تم تغيير رمز أرشيف العيادات في الطابق الثاني (غرفة 205) ليصبح:',
    bodyEn: 'Floor 2 clinic archive (Room 205) keypad code was reset to:',
  },
  note_108: {
    id: 'note_108',
    code: '7319',
    titleAr: 'أمر أمني — غرفة الخزنة 108',
    titleEn: 'Security Order — Vault 108',
    bodyAr: 'مفتاح باب الحوش الخارجي محفوظ في غرفة الأمن 108 بالطابق الأول. الرمز هو:',
    bodyEn: 'The courtyard exit key is locked in Security Room 108 (Floor 1). Code:',
  },
  note_b1: {
    id: 'note_b1',
    code: '0911',
    titleAr: 'مذكرة المهندس — القبو B1',
    titleEn: 'Engineer Memo — Basement B1',
    bodyAr: 'لإطفاء القفل الإلكتروني لبوابة الحوش، ركّب الترس وبطارية السيارة في مولد القبو. رمز فتح البوابة الاحتياطي:',
    bodyEn: 'Install the gear and car battery in the Basement generator to power down the main gate electronic lock:',
  },
  note_stair_b1: {
    id: 'note_stair_b1',
    code: '3849',
    titleAr: 'رمز باب القبو B1 — خزنة العمليات',
    titleEn: 'Basement B1 Door Code — OR Safe',
    bodyAr: 'الأرقام الأربعة المرسومة بالدماء على جدران المستشفى (غرفة العمليات 407 · مكتب الممرضات 308 · الأرشيف 207 · غرفة العمليات 105) تشكّل رمز باب درج القبو:',
    bodyEn: 'The 4 blood-painted numerals on the hospital walls (OR 407 · Nurse 308 · Archive 207 · OR 105) unlock the Basement B1 stairwell:',
  },
};

export type InteractableKind =
  | 'door_key'
  | 'door_hold'
  | 'door_keypad'
  | 'door_open'
  | 'door_exit'
  | 'door_planks'
  | 'container_door'
  | 'container_drawer'
  | 'car_trunk'
  | 'car_hood'
  | 'car_glass'
  | 'elec_panel'
  | 'vent_grate'
  | 'generator'
  | 'gate_lock'
  | 'hide_spot'
  | 'bear_trap'
  | 'safe_lock'
  | 'faucet'
  | 'pickup_item'
  | 'patient_note'
  | 'ecg_monitor'
  | 'elevator_call'
  | 'elevator_panel'
  | 'fuse_box'
  | 'fridge'
  | 'projector'
  | 'cctv'
  | 'radio'
  | 'revive_player';

export interface InteractPrompt {
  id: string;
  kind: InteractableKind;
  labelAr: string;
  labelEn: string;
  holdDuration?: number; // seconds if hold-to-unlock
  requiredItem?: ItemKind;
  keypadId?: string;
}

export interface ActiveKeypadData {
  doorId: string;
  titleAr: string;
  titleEn: string;
}

export interface HudSnapshot {
  hasFlashlight: boolean;
  flashlightOn: boolean;
  flashlightBattery: number; // 0..100
  health: number; // 0..100
  crouching: boolean;
  sprinting: boolean;
  stamina: number; // 0..100
  isHiding: boolean;
  inTrap: boolean;
  trapProgress: number; // 0..1
  dangerLevel: number; // 0..1 Stalker proximity intensity
  generatorOn: boolean;
  gateLocksLeft: number;
  hasWeapon: boolean;
  prompt: InteractPrompt | null;
  hidePrompt: InteractPrompt | null;
  holdProgress: number; // 0..1 circular radial unlock progress
  eyelidOpen: number; // 0..1
  awakeningBlur: number; // px
  blackoutAlpha: number; // 0..1
  hudReady: boolean;
  introElapsed: number;
  dayCount: number;
  respawnText: string | null;
  deathCause: DeathCause | null;
  deathMessage: string | null;
  inventory: (InventoryItem | null)[]; // length = 5
  selectedSlot: number; // 0..4
  currentFloor: number; // 1..4, 0=B1, -1=Courtyard
  currentWingAr: string;
  currentWingEn: string;
  roomsExplored: number;
  totalRooms: number;
  playSeconds: number;
  hunger: number; // 0..100 (drains very slowly)
  uvOn: boolean;
  hasUvFlashlight: boolean;
  eatingActive: boolean;
  eatingProgress: number; // 0..1
  eatingLabel: string | null;
  elevatorFloor: number; // 0=F4,1=F3,2=F2,3=F1,4=P
  elevatorMoving: boolean;
  moonPhase: 'crescent' | 'full' | 'blood';
  weatherType: 'clear' | 'rain' | 'snow';
  projectorActive: boolean;
  projectorElapsed: number;
  sprayUsesLeft: number | null;
  downed: boolean;
  downedLeft: number; // 0..60 seconds
  nearbyReviveId: string | null;
  nearbyReviveName: string | null;
  activePings: QuickPingMarker[];
  doorPeeking: boolean;
  currentFps: number;
  bossActive: boolean;
  bossHp: number;
  bossMaxHp: number;
  bossNameAr: string;
  bossNameEn: string;
  roofDoorPushProgress: number; // 0..1
  zombieActive: boolean;
  zombieSecondsLeft: number; // counts down from 2700s (45 min)
  batOverlayAlpha: number; // 0..1
  knockdownAlpha: number; // 0..1
  zombieKillAlpha: number; // 0..1
  stats: SurvivalStats;
}

export interface LocaleStrings {
  titleAr: string;
  subtitleEn: string;
  startGame: string;
  settings: string;
  controls: string;
  resume: string;
  restart: string;
  mainMenu: string;
  close: string;
  pause: string;
  skipIntro: string;
  skipWake: string;
  flashlight: string;
  crouch: string;
  sprint: string;
  interact: string;
  takeItem: string;
  hideInside: string;
  hideUnder: string;
  strike: string;
  drop: string;
  useItem: string;
  exitHide: string;
  escapeTrap: string;
  controlModeBtn: string;
  controlModeTitle: string;
  controlTouchTitle: string;
  controlTouchDesc: string;
  controlGamepadTitle: string;
  controlGamepadDesc: string;
  controlKeyboardTitle: string;
  controlKeyboardDesc: string;
  pointerLockHint: string;
  respawnPhrase: string;
  dayLabel: string;
  soundOn: string;
  soundOff: string;
  volumeLabel: string;
  sensitivityLabel: string;
  graphicsLabel: string;
  graphicsHigh: string;
  graphicsMedium: string;
  graphicsLow: string;
  orientationLabel: string;
  orientationAuto: string;
  orientationLandscape: string;
  orientationPortrait: string;
  languageLabel: string;
  touchLabel: string;
  touchAuto: string;
  touchHidden: string;
  introAudioLabel: string;
  introAudioUpload: string;
  introAudioDefault: string;
  controlsTitle: string;
  controlsMoveTitle: string;
  controlsMoveDesc: string;
  controlsLookTitle: string;
  controlsLookDesc: string;
  controlsActionsTitle: string;
  controlsActionsDesc: string;
  controlsDesktopHint: string;
  noteTitle: string;
  noteDate: string;
  noteBody: string[];
  noteFooter: string;
  keypadClear: string;
  keypadEnter: string;
  keypadWrong: string;
  keypadUnlocked: string;
  msgNeedItem: string;
  msgInventoryFull: string;
  msgNoFlashlight: string;
  msgBatteryEmpty: string;
  msgBatteryLoaded: string;
  msgDoorUnlocked: string;
  msgPickedUp: string;
  msgHoldHint: string;
  msgGlassBroken: string;
  msgPlanksBroken: string;
  msgChainCut: string;
  msgGenNeedParts: string;
  msgGenOn: string;
  msgGenOffGate: string;
  msgStalkerStunned: string;
  msgDogDistracted: string;
  msgDogScared: string;
  msgSnakeRepelled: string;
  msgSnakeBite: string;
  msgDogBite: string;
  msgTrapped: string;
  msgTrapFree: string;
  msgHiding: string;
  msgCaughtWarn: string;
  msgFaucetClosed: string;
  floorLabel: string;
  basementLabel: string;
  courtyardLabel: string;
  victoryTitle: string;
  victoryDesc: string;
  victoryTime: string;
  victoryRooms: string;
  victoryPlayAgain: string;
  caughtTitle: string;
  caughtDesc: string;
  caughtRetry: string;
  deathCauseStalker: string;
  deathCauseSnake: string;
  deathCauseDog: string;
  deathCauseTrap: string;
  deathCauseGorilla: string;
  deathCauseZombie: string;
  deathCauseGhost: string;
  attemptsLeftLabel: string;
}

export const STRINGS: Record<Language, LocaleStrings> = {
  ar: {
    titleAr: 'الجناح الأخير',
    subtitleEn: 'THE LAST WARD',
    startGame: 'بدء لعبة جديدة',
    settings: 'الإعدادات',
    controls: 'التحكم',
    resume: 'متابعة',
    restart: 'إعادة البدء',
    mainMenu: 'القائمة الرئيسية',
    close: 'إغلاق',
    pause: 'إيقاف',
    skipIntro: 'تخطي المشهد',
    skipWake: 'تخطي',
    flashlight: 'كشاف',
    crouch: 'انحناء',
    sprint: 'ركض',
    interact: 'تفاعل',
    takeItem: 'التقاط الأداة',
    hideInside: '',
    hideUnder: '',
    strike: 'ضرب',
    drop: 'إسقاط',
    useItem: 'استخدام',
    exitHide: 'خروج',
    escapeTrap: 'تحرير',
    controlModeBtn: 'وضع التحكم',
    controlModeTitle: 'اختيار وضع التحكم',
    controlTouchTitle: 'اللمس (افتراضي للجوال)',
    controlTouchDesc: 'عصا تحكم افتراضية وأزرار لمس مباشرة سريعة الاستجابة على الشاشة.',
    controlGamepadTitle: 'يد التحكم (PlayStation / Xbox)',
    controlGamepadDesc: 'العصا اليسرى للحركة · اليمنى للنظر · X/A تفاعل · △/Y اختباء · □/X كشاف · ○/B انحناء · R1/RB ضرب · L1/LB ركض.',
    controlKeyboardTitle: 'لوحة المفاتيح والماوس',
    controlKeyboardDesc: 'WASD حركة · انقر داخل الشاشة للتحكم بالماوس (Pointer Lock) · E تفاعل · H اختباء · F كشاف · C انحناء · Shift ركض · V ضرب · G إسقاط · R شحن · 1–5 الحقيبة.',
    pointerLockHint: 'انقر على الشاشة للتحكم بالكاميرا بالماوس (Esc للإيقاف)',
    respawnPhrase: 'اليوم التالي...',
    dayLabel: 'اليوم',
    soundOn: 'الصوت مفعّل',
    soundOff: 'مكتوم',
    volumeLabel: 'مستوى الصوت',
    sensitivityLabel: 'حساسية الكاميرا',
    graphicsLabel: 'جودة الرسومات',
    graphicsHigh: 'عالية',
    graphicsMedium: 'متوسطة',
    graphicsLow: 'منخفضة (60 FPS)',
    orientationLabel: 'اتجاه الشاشة',
    orientationAuto: 'تلقائي',
    orientationLandscape: 'أفقي',
    orientationPortrait: 'رأسي',
    languageLabel: 'اللغة',
    touchLabel: 'أزرار اللمس',
    touchAuto: 'ظاهر',
    touchHidden: 'مخفي',
    introAudioLabel: 'موسيقى المقدمة',
    introAudioUpload: 'استبدال بملف صوتي',
    introAudioDefault: 'الموسيقى السينمائية الافتراضية',
    controlsTitle: 'دليل التحكم',
    controlsMoveTitle: 'الحركة والاختباء',
    controlsMoveDesc: 'اسحب العصا اليسرى للحركة. يمكنك الاختباء داخل الخزائن وتحت الأسرّة؛ إن لم يرك الكائن وأنت تدخل فلن يكتشفك.',
    controlsLookTitle: 'تدوير الكاميرا',
    controlsLookDesc: 'اسحب بإصبعك على النصف الأيمن للالتفات بحرية (يتكيف تلقائيًا مع الوضع الأفقي والرأسي).',
    controlsActionsTitle: 'الأدوات المتعددة والدفاع',
    controlsActionsDesc: 'المطرقة/العتلة: كسر الألواح وزجاج السيارات وصد الأعداء. المفك: فك لوحات الكهرباء والتهوية. قاطع الأسلاك: قطع السلاسل. قطعة اللحم: إلهاء كلب الحراسة في الحوش.',
    controlsDesktopHint: 'كمبيوتر: WASD حركة · فأرة نظر · F كشاف · R شحن · C انحناء · Shift ركض · E تفاعل/استمرار · V ضرب · G إسقاط · 1–5 الحقيبة',
    noteTitle: 'سجل المريض — غرفة 404',
    noteDate: '14 نوفمبر · الساعة 03:17 فجرًا',
    noteBody: [
      'أُغلقت الطوابق الأربعة (48 غرفة) بالإضافة إلى القبو السفلي (مواقف السيارات) والحوش الخارجي المحصّن.',
      'مفتاح غرفة 404 في درج الكومودينو، والكشاف في الخزانة، ورمز غرفة 406 في درج الطاولة.',
      'للهروب النهائي من الحوش: ابحث عن أدوات القبو لتشغيل المولد الكهربائي، وافتح السيارات، وأحضر القاطع والمفتاح الرئيسي لفتح بوابة الخروج المحصّنة.',
    ],
    noteFooter: 'د. طارق المنصور — رئيس المناوبة الليلية',
    keypadClear: 'مسح',
    keypadEnter: 'فتح',
    keypadWrong: 'رمز غير صحيح',
    keypadUnlocked: 'تم فتح الباب',
    msgNeedItem: 'مغلق — تحتاج إلى: ',
    msgInventoryFull: 'الحقيبة ممتلئة (الحد الأقصى 5 خانات). أسقط أداة أولًا.',
    msgNoFlashlight: 'لا تملك كشافًا بعد — افتح الخزانة المعدنية للبحث عنه.',
    msgBatteryEmpty: 'نفدت بطارية الكشاف — التقط بطارية إضافية واشحنها.',
    msgBatteryLoaded: 'تم تركيب البطارية (+55%).',
    msgDoorUnlocked: 'تم الفتح بنجاح.',
    msgPickedUp: 'تم الالتقاط: ',
    msgHoldHint: 'اضغط على زر التفاعل للفتح الفوري.',
    msgGlassBroken: 'تحطم الزجاج! احذر… الكائن سمع الصوت!',
    msgPlanksBroken: 'تم تحطيم الألواح الخشبية.',
    msgChainCut: 'تم قطع السلسلة المعدنية.',
    msgGenNeedParts: 'المولد ينقصه: الترس + بطارية السيارة.',
    msgGenOn: 'يعمل المولد الآن! تم تعطيل القفل الإلكتروني لبوابة الحوش.',
    msgGenOffGate: 'القفل الإلكتروني يحتاج إلى تشغيل المولد في القبو B1.',
    msgStalkerStunned: 'أصبت الكائن! لديك بضع ثوانٍ للهرب.',
    msgDogDistracted: 'انشغل كلب الحراسة بقطعة اللحم!',
    msgDogScared: 'أبعدت كلب الحراسة مؤقتًا.',
    msgSnakeRepelled: 'أبعدت الثعبان السام.',
    msgSnakeBite: 'لدغك ثعبان سام! اضربه بالمطرقة أو العتلة.',
    msgDogBite: 'هاجمك كلب الحراسة! ألهِه باللحم أو أبعده.',
    msgTrapped: 'وقعت في فخ دببة! اضغط زر التفاعل فورًا لتحرير قدمك!',
    msgTrapFree: 'تحررت من الفخ.',
    msgHiding: 'أنت مختبئ — انتظر حتى يبتعد الخطر.',
    msgCaughtWarn: 'الكائن قريب جدًا!',
    msgFaucetClosed: 'تم إغلاق الصنبور وإيقاف صوت الماء.',
    floorLabel: 'الطابق',
    basementLabel: 'القبو B1',
    courtyardLabel: 'الحوش الخارجي',
    victoryTitle: 'تم الهروب من الجناح الأخير',
    victoryDesc: 'نجوت من الكائن وكلب الحراسة والألغاز وفتحت بوابة الهروب الرئيسية المحصّنة.',
    victoryTime: 'الوقت المستغرق',
    victoryRooms: 'الغرف المكتشفة',
    victoryPlayAgain: 'لعب مرة أخرى',
    caughtTitle: 'انتهت محاولاتك (اليوم 5 / 5)',
    caughtDesc: 'لم تتمكن من النجاة من الجناح الأخير بعد 5 محاولات.',
    caughtRetry: 'إعادة المحاولة',
    deathCauseStalker: 'أمسك بك الكائن في الممر',
    deathCauseSnake: 'لدغك ثعبان سام',
    deathCauseDog: 'هاجمك كلب الحراسة في الحوش',
    deathCauseTrap: 'نزفت حتى الموت بسبب فخ الدببة',
    deathCauseGorilla: 'سحقتك الغوريلا السوداء على السطح',
    deathCauseZombie: 'افترسك الزومبي بعد تحطّم تمثال السطح',
    deathCauseGhost: 'انتقم منك الشبح بعد أن اعتديت عليه',
    attemptsLeftLabel: 'المحاولات المتبقية:',
  },
  en: {
    titleAr: 'الجناح الأخير',
    subtitleEn: 'THE LAST WARD',
    startGame: 'New Game',
    settings: 'Settings',
    controls: 'Controls',
    resume: 'Resume',
    restart: 'Restart',
    mainMenu: 'Main Menu',
    close: 'Close',
    pause: 'Pause',
    skipIntro: 'Skip Intro',
    skipWake: 'Skip',
    flashlight: 'Light',
    crouch: 'Crouch',
    sprint: 'Run',
    interact: 'Use',
    takeItem: 'Take Item',
    hideInside: '',
    hideUnder: '',
    strike: 'Hit',
    drop: 'Drop',
    useItem: 'Use',
    exitHide: 'Exit',
    escapeTrap: 'Free',
    controlModeBtn: 'Control Mode',
    controlModeTitle: 'Select Control Mode',
    controlTouchTitle: 'Touch Controls (Default)',
    controlTouchDesc: 'Responsive virtual joystick and dedicated action buttons for mobile.',
    controlGamepadTitle: 'Gamepad (PlayStation / Xbox)',
    controlGamepadDesc: 'Left Stick Move · Right Stick Look · A/Cross Use · Y/Tri Hide · X/Square Light · B/Circle Crouch · RB/R1 Hit · LB/L1 Run.',
    controlKeyboardTitle: 'Keyboard & Mouse',
    controlKeyboardDesc: 'WASD Move · Click canvas for Mouse Look (Pointer Lock) · E Use · H Hide · F Light · C Crouch · Shift Run · V Hit · G Drop · R Reload · 1–5 Slots.',
    pointerLockHint: 'Click screen to lock mouse look (Esc to pause)',
    respawnPhrase: 'The Next Day...',
    dayLabel: 'Day',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    volumeLabel: 'Master Volume',
    sensitivityLabel: 'Look Sensitivity',
    graphicsLabel: 'Graphics Quality',
    graphicsHigh: 'High',
    graphicsMedium: 'Medium',
    graphicsLow: 'Low (60 FPS)',
    orientationLabel: 'Screen Orientation',
    orientationAuto: 'Auto',
    orientationLandscape: 'Landscape',
    orientationPortrait: 'Portrait',
    languageLabel: 'Language',
    touchLabel: 'Touch Controls',
    touchAuto: 'Visible',
    touchHidden: 'Hidden',
    introAudioLabel: 'Intro Music',
    introAudioUpload: 'Replace Audio File',
    introAudioDefault: 'Default Cinematic Score',
    controlsTitle: 'Controls Guide',
    controlsMoveTitle: 'Movement & Hiding',
    controlsMoveDesc: 'Drag the left joystick to move. Hide inside steel cabinets or under hospital beds; if unseen entering, the Stalker walks right past.',
    controlsLookTitle: 'Camera Look',
    controlsLookDesc: 'Drag on the right side to look around (adapts smoothly to portrait and landscape).',
    controlsActionsTitle: 'Multi-Use Tools & Defense',
    controlsActionsDesc: 'Hammer/Crowbar: smash planks, car glass, and stun enemies. Screwdriver: open electrical panels & vents. Wire Cutter: cut metal chains. Meat: distract the Guard Dog.',
    controlsDesktopHint: 'Desktop: WASD Move · Mouse Look · F Light · R Reload · C Crouch · Shift Run · E Use · V Hit · G Drop · 1–5 Slots',
    noteTitle: 'Patient Chart — Room 404',
    noteDate: 'November 14 · 03:17 AM',
    noteBody: [
      'All 4 floors (48 rooms), the underground parking basement (B1), and the fortified courtyard are sealed.',
      'Room 404 key is in the nightstand drawer, the flashlight in the cabinet, and Room 406 code inside the table drawer.',
      'To escape the courtyard gate: repair the Basement generator, search parked cars, and gather the wire cutter and master key.',
    ],
    noteFooter: 'Dr. Tarek Al-Mansour — Night Shift Lead',
    keypadClear: 'CLR',
    keypadEnter: 'OPEN',
    keypadWrong: 'Wrong Code',
    keypadUnlocked: 'Door Unlocked',
    msgNeedItem: 'Locked — requires: ',
    msgInventoryFull: 'Inventory full (5 slots max). Drop an item first.',
    msgNoFlashlight: 'No flashlight yet — open the metal cabinet to find one.',
    msgBatteryEmpty: 'Flashlight battery is dead — load a spare battery.',
    msgBatteryLoaded: 'Battery installed (+55%).',
    msgDoorUnlocked: 'Unlocked.',
    msgPickedUp: 'Picked up: ',
    msgHoldHint: 'Tap Interact to use immediately.',
    msgGlassBroken: 'Glass shattered! The Stalker heard that!',
    msgPlanksBroken: 'Wooden planks broken.',
    msgChainCut: 'Metal chain cut.',
    msgGenNeedParts: 'Generator requires: Gear + Car Battery.',
    msgGenOn: 'Generator ON! Courtyard gate electronic lock disabled.',
    msgGenOffGate: 'Power up the Basement B1 generator first.',
    msgStalkerStunned: 'Stalker stunned! Run!',
    msgDogDistracted: 'Guard dog distracted by meat!',
    msgDogScared: 'Guard dog scared back temporarily.',
    msgSnakeRepelled: 'Venomous snake repelled.',
    msgSnakeBite: 'Bitten by a snake! Strike it with hammer/crowbar.',
    msgDogBite: 'Bitten by the guard dog! Distract with meat or strike.',
    msgTrapped: 'Caught in a bear trap! Tap Interact immediately to free yourself!',
    msgTrapFree: 'Freed from bear trap.',
    msgHiding: 'Hiding — stay quiet until danger passes.',
    msgCaughtWarn: 'The Stalker is right behind you!',
    msgFaucetClosed: 'Faucet turned off. Running water silenced.',
    floorLabel: 'Floor',
    basementLabel: 'Basement B1',
    courtyardLabel: 'Courtyard',
    victoryTitle: 'Escaped The Last Ward',
    victoryDesc: 'You survived the Stalker, guard dog, and traps and escaped through the fortified gate.',
    victoryTime: 'Time',
    victoryRooms: 'Rooms Explored',
    victoryPlayAgain: 'Play Again',
    caughtTitle: 'Game Over (Day 5 / 5)',
    caughtDesc: 'You ran out of survival attempts inside The Last Ward.',
    caughtRetry: 'Try Again',
    deathCauseStalker: 'The Stalker caught you in the corridor',
    deathCauseSnake: 'Bitten by a venomous snake',
    deathCauseDog: 'Attacked by the guard dog in the courtyard',
    deathCauseTrap: 'Bled out in a bear trap',
    deathCauseGorilla: 'Crushed by the Black Gorilla on the rooftop',
    deathCauseZombie: 'Torn apart by the Rooftop Statue Zombie',
    deathCauseGhost: 'Killed by the vengeful ghost you attacked',
    attemptsLeftLabel: 'Attempts left:',
  },
};
