import React, { useEffect, useRef, useState } from 'react';
import { Pause, Users, Volume2, VolumeX } from 'lucide-react';
import { HorrorAudioEngine } from './game/audio';
import { HospitalEngine } from './game/HospitalEngine';
import { MultiplayerManager, MultiplayerMember } from './game/multiplayer';
import {
  ActiveKeypadData,
  CLUE_NOTES,
  ClueNoteData,
  GameSettings,
  HudSnapshot,
  Language,
  MAX_INVENTORY_SLOTS,
  MAX_SURVIVAL_DAYS,
  OrientationMode,
  ScreenMode,
  STRINGS,
} from './game/types';
import {
  CaughtOverlay,
  CodeNoteModal,
  ControlModeModal,
  ControlsModal,
  EscapeVictoryOverlay,
  EyelidOverlay,
  IntroOverlay,
  KeypadModal,
  MainMenuOverlay,
  NoteReaderModal,
  PauseModal,
  SettingsModal,
} from './components/Overlays';
import { TouchControls } from './components/TouchControls';
import { MultiplayerModal, MultiplayerStatus } from './components/MultiplayerModal';

const DEFAULT_SETTINGS: GameSettings = {
  language: 'ar',
  sensitivity: 1.0,
  masterVolume: 0.85,
  muted: false,
  graphics: 'high',
  orientation: 'auto',
  controlMode: 'touch',
  showTouchControls: true,
  customIntroName: null,
};

const INITIAL_HUD: HudSnapshot = {
  hasFlashlight: false,
  flashlightOn: false,
  flashlightBattery: 100,
  health: 100,
  crouching: false,
  sprinting: false,
  stamina: 100,
  isHiding: false,
  inTrap: false,
  trapProgress: 0,
  dangerLevel: 0,
  generatorOn: false,
  gateLocksLeft: 4,
  hasWeapon: false,
  prompt: null,
  hidePrompt: null,
  holdProgress: 0,
  eyelidOpen: 0,
  awakeningBlur: 0,
  blackoutAlpha: 0,
  hudReady: false,
  introSubtitle: null,
  introSubtitleProgress: 0,
  introElapsed: 0,
  dayCount: 1,
  respawnText: null,
  deathCause: null,
  deathMessage: null,
  inventory: Array(MAX_INVENTORY_SLOTS).fill(null),
  selectedSlot: 0,
  currentFloor: 4,
  currentWingAr: 'الجناح الشرقي',
  currentWingEn: 'East Wing',
  roomsExplored: 1,
  totalRooms: 48,
  playSeconds: 0,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<HospitalEngine | null>(null);
  const audioRef = useRef<HorrorAudioEngine | null>(null);
  const mpRef = useRef<MultiplayerManager | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [screen, setScreen] = useState<ScreenMode>('menu');
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [paused, setPaused] = useState(false);
  const [activeModal, setActiveModal] = useState<
    'none' | 'settings' | 'control_mode' | 'controls' | 'note' | 'code_note' | 'keypad' | 'multiplayer'
  >('none');
  const [mpStatus, setMpStatus] = useState<MultiplayerStatus>('idle');
  const [mpError, setMpError] = useState<string | null>(null);
  const [mpRoomCode, setMpRoomCode] = useState('');
  const [mpMembers, setMpMembers] = useState<MultiplayerMember[]>([]);
  const [mpSelfId, setMpSelfId] = useState('');
  const [mpIsHost, setMpIsHost] = useState(false);
  const [activeNote, setActiveNote] = useState<ClueNoteData>(CLUE_NOTES.note_406);
  const [activeKeypad, setActiveKeypad] = useState<ActiveKeypadData>({
    doorId: 'door_406',
    titleAr: 'لوحة الرمز السري — غرفة 406',
    titleEn: 'Door 406 Keypad',
  });
  const [escapeStats, setEscapeStats] = useState({ seconds: 0, rooms: 1 });
  const [toastText, setToastText] = useState<string | null>(null);
  const [isPortrait, setIsPortrait] = useState(false);

  const strings = STRINGS[settings.language];
  const langRef = useRef<Language>(settings.language);
  langRef.current = settings.language;

  useEffect(() => {
    document.documentElement.lang = settings.language;
    document.documentElement.dir = settings.language === 'ar' ? 'rtl' : 'ltr';
    engineRef.current?.setLanguage(settings.language);
  }, [settings.language]);

  // Responsive Portrait vs Landscape detection (no forced blocking!)
  useEffect(() => {
    const check = () => {
      setIsPortrait(window.innerHeight > window.innerWidth);
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  const applyOrientationPreference = (mode: OrientationMode) => {
    try {
      const scr = window.screen as unknown as {
        orientation?: {
          lock?: (mode: string) => Promise<void>;
          unlock?: () => void;
        };
      };
      if (!scr.orientation) return;
      if (mode === 'auto') {
        scr.orientation.unlock?.();
      } else {
        scr.orientation.lock?.(mode).catch(() => {});
      }
    } catch {
      // Orientation lock API not supported in desktop/embedded browsers
    }
  };

  // Initialize isolated Three.js & Web Audio engines once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const audio = new HorrorAudioEngine();
    audioRef.current = audio;

    const engine = new HospitalEngine(mount, audio, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onNoteOpen: () => {
        setPaused(true);
        engine.setPaused(true);
        setActiveModal('note');
      },
      onCodeNoteOpen: (note) => {
        setActiveNote(note);
        setPaused(true);
        engine.setPaused(true);
        setActiveModal('code_note');
      },
      onKeypadOpen: (keypad) => {
        setActiveKeypad(keypad);
        setPaused(true);
        engine.setPaused(true);
        setActiveModal('keypad');
      },
      onTransientMessage: (kind, extra) => {
        const s = STRINGS[langRef.current];
        let msg = '';
        if (kind === 'need_item') msg = `${s.msgNeedItem}${extra ?? ''}`;
        else if (kind === 'inv_full') msg = s.msgInventoryFull;
        else if (kind === 'no_flashlight') msg = s.msgNoFlashlight;
        else if (kind === 'battery_empty') msg = s.msgBatteryEmpty;
        else if (kind === 'battery_loaded') msg = s.msgBatteryLoaded;
        else if (kind === 'door_unlocked') msg = s.msgDoorUnlocked;
        else if (kind === 'hold_hint') msg = s.msgHoldHint;
        else if (kind === 'picked') msg = `${s.msgPickedUp}${extra ?? ''}`;
        else if (kind === 'glass_broken') msg = s.msgGlassBroken;
        else if (kind === 'planks_broken') msg = s.msgPlanksBroken;
        else if (kind === 'chain_cut') msg = s.msgChainCut;
        else if (kind === 'gen_need_parts') msg = s.msgGenNeedParts;
        else if (kind === 'gen_on') msg = s.msgGenOn;
        else if (kind === 'gen_off_gate') msg = s.msgGenOffGate;
        else if (kind === 'stalker_stunned') msg = s.msgStalkerStunned;
        else if (kind === 'dog_distracted') msg = s.msgDogDistracted;
        else if (kind === 'dog_scared') msg = s.msgDogScared;
        else if (kind === 'snake_repelled') msg = s.msgSnakeRepelled;
        else if (kind === 'snake_bite') msg = s.msgSnakeBite;
        else if (kind === 'dog_bite') msg = s.msgDogBite;
        else if (kind === 'trapped') msg = s.msgTrapped;
        else if (kind === 'trap_free') msg = s.msgTrapFree;
        else if (kind === 'hiding') msg = s.msgHiding;
        else if (kind === 'caught_warn') msg = s.msgCaughtWarn;
        else if (kind === 'faucet_closed') msg = s.msgFaucetClosed;

        setToastText(msg);
        if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = window.setTimeout(() => setToastText(null), 3400);
      },
      onIntroFinished: () => {
        setScreen('awakening');
      },
      onAwakeningDone: () => {
        setScreen('playing');
      },
      onEscaped: (seconds, rooms) => {
        setEscapeStats({ seconds, rooms });
        setScreen('escaped');
      },
      onCaught: (seconds, rooms) => {
        setEscapeStats({ seconds, rooms });
        setPaused(false);
        setActiveModal('none');
        setToastText(null);
        setScreen('caught');
      },
      onRespawnStart: () => {
        setPaused(false);
        setActiveModal('none');
        setToastText(null);
        setScreen('caught');
      },
      onPauseRequested: () => {
        setActiveModal((curr) => {
          if (curr !== 'none') {
            setPaused(false);
            engine.setPaused(false);
            return 'none';
          }
          setPaused((prev) => {
            const next = !prev;
            engine.setPaused(next);
            return next;
          });
          return 'none';
        });
      },
    });
    engineRef.current = engine;

    const mp = new MultiplayerManager({
      onStatusChange: (status, err) => {
        setMpStatus(status);
        setMpError(err ?? null);
        if (status === 'idle' || status === 'error') {
          engine.clearRemotePlayers();
        }
      },
      onMembersChange: (members, selfId, code, isHost) => {
        setMpMembers(members);
        setMpSelfId(selfId);
        setMpRoomCode(code);
        setMpIsHost(isHost);
      },
      onGameStarted: () => {
        audioRef.current?.unlock();
        setPaused(false);
        setActiveModal('none');
        setToastText(null);
        engine.clearRemotePlayers();
        engine.setLanguage(langRef.current);
        setScreen('intro');
        engine.startIntroCutscene();
      },
      onRemotePoses: (poses) => {
        engine.applyRemotePlayers(poses);
      },
      onRemoteWorldEvent: (ev) => {
        engine.applyRemoteWorldEvent(ev);
      },
    });
    mpRef.current = mp;
    engine.setWorldEventEmitter((ev) => {
      if (mp.active) mp.sendWorldEvent(ev);
    });

    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      engine.setWorldEventEmitter(null);
      mp.dispose();
      engine.dispose();
      audio.dispose();
      mpRef.current = null;
      engineRef.current = null;
      audioRef.current = null;
    };
  }, []);

  // Broadcast local player pose at ~15 Hz during active multiplayer gameplay
  useEffect(() => {
    if (mpStatus !== 'playing' || screen !== 'playing') return;
    const id = window.setInterval(() => {
      const eng = engineRef.current;
      const mp = mpRef.current;
      if (!eng || !mp || !mp.active) return;
      mp.sendLocalPose(eng.getLocalPlayerPose());
    }, 66);
    return () => window.clearInterval(id);
  }, [mpStatus, screen]);

  const updateSettings = (patch: Partial<GameSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      audioRef.current?.setVolume(next.masterVolume);
      audioRef.current?.setMuted(next.muted);
      engineRef.current?.setSensitivity(next.sensitivity);
      engineRef.current?.setGraphics(next.graphics);
      if (patch.controlMode) engineRef.current?.setControlMode(patch.controlMode);
      if (patch.orientation) applyOrientationPreference(patch.orientation);
      return next;
    });
  };

  const handleUploadIntroAudio = async (file: File) => {
    const ok = await audioRef.current?.setCustomIntroFile(file);
    if (ok) {
      updateSettings({ customIntroName: file.name });
    }
  };

  const handleStartNewGame = (keepMpSession = false) => {
    if (!keepMpSession && mpRef.current?.active) {
      mpRef.current.leaveRoom(true);
      setMpRoomCode('');
      setMpMembers([]);
      setMpIsHost(false);
    }
    if (settings.orientation !== 'auto') applyOrientationPreference(settings.orientation);
    audioRef.current?.unlock();
    setPaused(false);
    setActiveModal('none');
    setToastText(null);
    engineRef.current?.clearRemotePlayers();
    engineRef.current?.setLanguage(settings.language);
    setScreen('intro');
    engineRef.current?.startIntroCutscene();
  };

  const handlePauseToggle = () => {
    audioRef.current?.playUiTick();
    const next = !paused;
    setPaused(next);
    engineRef.current?.setPaused(next);
    if (!next) setActiveModal('none');
  };

  const handleCloseModal = () => {
    audioRef.current?.playUiTick();
    if (activeModal === 'note' || activeModal === 'code_note' || activeModal === 'keypad') {
      setActiveModal('none');
      setPaused(false);
      engineRef.current?.setPaused(false);
    } else {
      setActiveModal('none');
    }
  };

  const handleReturnMainMenu = () => {
    audioRef.current?.playUiTick();
    if (mpRef.current?.active) {
      mpRef.current.leaveRoom(true);
      setMpRoomCode('');
      setMpMembers([]);
      setMpIsHost(false);
    }
    setPaused(false);
    setActiveModal('none');
    setToastText(null);
    engineRef.current?.clearRemotePlayers();
    engineRef.current?.setPaused(false);
    engineRef.current?.setMode('menu');
    setScreen('menu');
  };

  const isPlayingActive = screen === 'playing' && !paused && activeModal === 'none';

  return (
    <div
      className="relative w-screen h-screen overflow-hidden bg-[#040708] select-none"
      onPointerDown={() => {
        if (screen === 'menu') {
          audioRef.current?.unlock();
          audioRef.current?.startAmbience(true);
        }
      }}
    >
      {/* Isolated Full-Viewport WebGL Canvas */}
      <div
        ref={canvasMountRef}
        className="fixed inset-0 w-full h-full"
        style={{
          filter:
            screen === 'awakening' && hud.awakeningBlur > 0.2
              ? `blur(${hud.awakeningBlur.toFixed(1)}px)`
              : 'none',
        }}
      />

      {/* Stalker Danger / Low-Health Red Vignette (pure CSS radial-gradient, zero backdrop-filter) */}
      {screen === 'playing' && (hud.dangerLevel > 0.04 || hud.health < 65) && (
        <div
          className="fixed inset-0 z-15 pointer-events-none transition-opacity duration-200"
          style={{
            background: `radial-gradient(circle at center, transparent 42%, rgba(145,14,14,${Math.min(
              0.72,
              hud.dangerLevel * 0.58 + (hud.health < 65 ? (65 - hud.health) / 140 : 0),
            ).toFixed(2)}) 100%)`,
          }}
        />
      )}

      {/* Hiding Claustrophobic Dark Vignette Framing */}
      {screen === 'playing' && hud.isHiding && (
        <div
          className="fixed inset-0 z-16 pointer-events-none transition-opacity duration-300"
          style={{
            background:
              'radial-gradient(ellipse at center, transparent 28%, rgba(2,4,5,0.88) 72%, rgba(0,0,0,0.97) 100%)',
          }}
        />
      )}

      {/* Synchronized Pure Black Screen (Cymbal impact + 2.0s total silence) */}
      <div
        className="fixed inset-0 z-40 pointer-events-none bg-black transition-opacity"
        style={{
          opacity: hud.blackoutAlpha,
          transitionDuration: hud.blackoutAlpha > 0.5 ? '70ms' : '900ms',
        }}
      />

      {/* 18-Second Cinematic Intro Overlay (Karaoke Sync) */}
      {screen === 'intro' && (
        <IntroOverlay
          strings={strings}
          language={settings.language}
          subtitle={hud.introSubtitle}
          subtitleProgress={hud.introSubtitleProgress}
          onSkip={() => engineRef.current?.skipIntro()}
        />
      )}

      {/* Awakening Eyelid Shutter Vignette */}
      {screen === 'awakening' && <EyelidOverlay openAmount={hud.eyelidOpen} />}

      {screen === 'awakening' && (
        <button
          type="button"
          onClick={() => engineRef.current?.skipAwakening()}
          className="fixed top-4 left-4 z-30 px-4 py-1.5 rounded border border-[rgba(192,210,204,0.3)] bg-[rgba(8,14,15,0.68)] text-xs font-semibold text-[#c9d7d2] cursor-pointer whitespace-nowrap"
        >
          {strings.skipWake}
        </button>
      )}

      {/* Main Menu (RTL Arabic, SPA) */}
      {screen === 'menu' && (
        <MainMenuOverlay
          strings={strings}
          language={settings.language}
          muted={settings.muted}
          onToggleMute={() => updateSettings({ muted: !settings.muted })}
          onStartGame={() => handleStartNewGame(false)}
          onOpenMultiplayer={() => {
            audioRef.current?.unlock();
            audioRef.current?.playUiTick();
            setMpError(null);
            setActiveModal('multiplayer');
          }}
          onOpenSettings={() => {
            audioRef.current?.playUiTick();
            setActiveModal('settings');
          }}
          onOpenControlMode={() => {
            audioRef.current?.playUiTick();
            setActiveModal('control_mode');
          }}
          onOpenControls={() => {
            audioRef.current?.playUiTick();
            setActiveModal('controls');
          }}
        />
      )}

      {/* Minimal Top HUD + Diegetic Floor/Wing Plaque */}
      {screen === 'playing' && (
        <div
          dir="ltr"
          className="fixed top-3 left-3 right-3 sm:top-3.5 sm:left-4 sm:right-4 z-30 flex items-center justify-between gap-2 pointer-events-none"
        >
          <button
            type="button"
            onClick={handlePauseToggle}
            aria-label={strings.pause}
            className="pointer-events-auto w-10 h-10 shrink-0 rounded-full border border-[rgba(182,200,194,0.26)] bg-[rgba(8,14,15,0.56)] hover:bg-[rgba(16,26,25,0.78)] flex items-center justify-center text-[#dce8e4] cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>

          <div className="flex flex-col items-center gap-1">
            <div className="flex items-center gap-1.5">
              <div
                dir={settings.language === 'ar' ? 'rtl' : 'ltr'}
                className="px-2.5 py-1 rounded border border-[rgba(220,120,110,0.3)] bg-[rgba(24,8,8,0.64)] text-[10px] sm:text-xs font-bold text-[#f2cbc6] whitespace-nowrap"
              >
                {strings.dayLabel} {hud.dayCount} / {MAX_SURVIVAL_DAYS}
              </div>
              {mpStatus === 'playing' && mpRoomCode && (
                <div
                  dir="ltr"
                  className="px-2 py-1 rounded border border-[rgba(116,220,192,0.38)] bg-[rgba(10,32,28,0.68)] text-[10px] sm:text-xs font-mono-num font-bold text-[#a4f2d8] whitespace-nowrap flex items-center gap-1"
                >
                  <Users className="w-3 h-3" />
                  <span>
                    {mpMembers.length}/5 · #{mpRoomCode}
                  </span>
                </div>
              )}
              <div
                dir={settings.language === 'ar' ? 'rtl' : 'ltr'}
                className="px-3 py-1 rounded border border-[rgba(182,200,194,0.2)] bg-[rgba(6,11,12,0.56)] text-[11px] sm:text-xs font-semibold text-[#d2e0db] whitespace-nowrap"
              >
                {hud.currentFloor === -1
                  ? `${strings.courtyardLabel} · ${4 - hud.gateLocksLeft}/4`
                  : hud.currentFloor === 0
                    ? `${strings.basementLabel} · ${settings.language === 'ar' ? hud.currentWingAr : hud.currentWingEn}`
                    : `${strings.floorLabel} ${hud.currentFloor} · ${settings.language === 'ar' ? hud.currentWingAr : hud.currentWingEn}`}
              </div>
            </div>
            {hud.health < 100 && (
              <div className="w-24 h-1.5 rounded-full bg-[rgba(20,6,6,0.75)] border border-[rgba(220,112,102,0.3)] overflow-hidden">
                <div
                  className="h-full transition-all duration-150"
                  style={{
                    width: `${Math.max(0, hud.health)}%`,
                    backgroundColor: hud.health < 35 ? '#e84840' : '#d96e62',
                  }}
                />
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => updateSettings({ muted: !settings.muted })}
            aria-label={settings.muted ? strings.soundOff : strings.soundOn}
            className="pointer-events-auto w-10 h-10 shrink-0 rounded-full border border-[rgba(182,200,194,0.26)] bg-[rgba(8,14,15,0.56)] hover:bg-[rgba(16,26,25,0.78)] flex items-center justify-center text-[#dce8e4] cursor-pointer"
          >
            {settings.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      )}

      {/* Minimal Center Reticle */}
      {isPlayingActive && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none">
          <div
            className="rounded-full transition-all duration-150"
            style={{
              width: hud.prompt ? 9 : 4,
              height: hud.prompt ? 9 : 4,
              backgroundColor: hud.prompt ? '#8af0be' : 'rgba(224,236,232,0.56)',
              boxShadow: hud.prompt ? '0 0 10px rgba(100,240,175,0.65)' : '0 0 4px rgba(0,0,0,0.8)',
            }}
          />
        </div>
      )}

      {/* Transient Notification Message */}
      {toastText && screen === 'playing' && (
        <div
          dir={settings.language === 'ar' ? 'rtl' : 'ltr'}
          className="fixed top-15 left-1/2 -translate-x-1/2 z-30 pointer-events-none px-4 py-1.5 rounded bg-[rgba(6,11,12,0.9)] border border-[rgba(186,204,198,0.28)] text-[#e2ece8] text-xs sm:text-sm font-medium whitespace-nowrap max-w-[92vw] truncate"
        >
          {toastText}
        </div>
      )}

      {/* Touch / Inventory Controls (Responsive Portrait & Landscape + Control Mode Aware!) */}
      <TouchControls
        visible={isPlayingActive && hud.hudReady && (settings.showTouchControls || settings.controlMode !== 'touch')}
        controlMode={settings.controlMode}
        isPortrait={isPortrait}
        strings={strings}
        language={settings.language}
        hasFlashlight={hud.hasFlashlight}
        flashlightOn={hud.flashlightOn}
        flashlightBattery={hud.flashlightBattery}
        crouching={hud.crouching}
        sprinting={hud.sprinting}
        stamina={hud.stamina}
        hasWeapon={hud.hasWeapon}
        isHiding={hud.isHiding}
        inTrap={hud.inTrap}
        prompt={hud.prompt}
        hidePrompt={hud.hidePrompt}
        holdProgress={hud.inTrap ? hud.trapProgress : hud.holdProgress}
        inventory={hud.inventory}
        selectedSlot={hud.selectedSlot}
        onJoystick={(x, y) => engineRef.current?.setJoystick(x, y)}
        onLookDelta={(dx, dy) => engineRef.current?.addLookDelta(dx, dy)}
        onToggleFlashlight={() => engineRef.current?.toggleFlashlight()}
        onToggleCrouch={() => engineRef.current?.toggleCrouch()}
        onSprintHeld={(held) => engineRef.current?.setSprintHeld(held)}
        onInteractDown={() => {
          engineRef.current?.setInteractHeld(true);
          engineRef.current?.triggerInteract();
        }}
        onInteractUp={() => engineRef.current?.setInteractHeld(false)}
        onHide={() => engineRef.current?.triggerHide()}
        onStrike={() => engineRef.current?.triggerStrike()}
        onSelectSlot={(idx) => engineRef.current?.selectSlot(idx)}
        onDropSelected={() => engineRef.current?.dropSelectedItem()}
      />

      {/* Modals */}
      {paused && activeModal === 'none' && (
        <PauseModal
          strings={strings}
          language={settings.language}
          onResume={handlePauseToggle}
          onSettings={() => setActiveModal('settings')}
          onControlMode={() => setActiveModal('control_mode')}
          onControls={() => setActiveModal('controls')}
          onRestart={() => handleStartNewGame(mpStatus === 'playing')}
          onMainMenu={handleReturnMainMenu}
        />
      )}

      {activeModal === 'multiplayer' && (
        <MultiplayerModal
          language={settings.language}
          status={mpStatus}
          errorCode={mpError}
          roomCode={mpRoomCode}
          members={mpMembers}
          selfId={mpSelfId}
          isHost={mpIsHost}
          onCreateRoom={(name) => {
            audioRef.current?.playUiTick();
            mpRef.current?.createRoom(name);
          }}
          onJoinRoom={(code, name) => {
            audioRef.current?.playUiTick();
            mpRef.current?.joinRoom(code, name);
          }}
          onStartGame={() => {
            audioRef.current?.playUiTick();
            mpRef.current?.startGameForAll();
          }}
          onLeave={() => {
            audioRef.current?.playUiTick();
            mpRef.current?.leaveRoom(true);
            setMpRoomCode('');
            setMpMembers([]);
            setMpIsHost(false);
            engineRef.current?.clearRemotePlayers();
          }}
          onClose={handleCloseModal}
        />
      )}

      {activeModal === 'settings' && (
        <SettingsModal
          strings={strings}
          settings={settings}
          onChange={updateSettings}
          onUploadIntroAudio={handleUploadIntroAudio}
          onClose={handleCloseModal}
        />
      )}

      {activeModal === 'control_mode' && (
        <ControlModeModal
          strings={strings}
          language={settings.language}
          controlMode={settings.controlMode}
          onSelect={(mode) => {
            audioRef.current?.playUiTick();
            updateSettings({ controlMode: mode });
          }}
          onClose={handleCloseModal}
        />
      )}

      {activeModal === 'controls' && (
        <ControlsModal strings={strings} language={settings.language} onClose={handleCloseModal} />
      )}

      {activeModal === 'note' && (
        <NoteReaderModal strings={strings} language={settings.language} onClose={handleCloseModal} />
      )}

      {activeModal === 'code_note' && (
        <CodeNoteModal
          strings={strings}
          language={settings.language}
          note={activeNote}
          onClose={handleCloseModal}
        />
      )}

      {activeModal === 'keypad' && (
        <KeypadModal
          strings={strings}
          language={settings.language}
          keypad={activeKeypad}
          onSubmit={(code) => engineRef.current?.submitDoorCode(code) ?? false}
          onBeep={() => audioRef.current?.playKeypadBeep()}
          onClose={handleCloseModal}
        />
      )}

      {screen === 'escaped' && (
        <EscapeVictoryOverlay
          strings={strings}
          language={settings.language}
          seconds={escapeStats.seconds}
          roomsExplored={escapeStats.rooms}
          onPlayAgain={() => handleStartNewGame(mpStatus === 'playing')}
          onMainMenu={handleReturnMainMenu}
        />
      )}

      {/* Granny-Style Respawn Blackout Phrase (Exact Death Cause + Day X / 5 before bed awakening!) */}
      {screen === 'caught' && hud.respawnText && (
        <div
          dir={settings.language === 'ar' ? 'rtl' : 'ltr'}
          className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-[radial-gradient(circle_at_center,rgba(54,6,6,0.75)_0%,rgba(0,0,0,0.98)_72%)] px-6 text-center pointer-events-none gap-3"
        >
          {hud.deathMessage && (
            <p className="font-display text-xl sm:text-3xl font-bold text-[#ff867c] drop-shadow-[0_0_20px_rgba(200,32,32,0.65)]">
              {hud.deathMessage}
            </p>
          )}
          <p className="font-display text-3xl sm:text-5xl font-bold text-[#f2dedb] tracking-wide">
            {hud.respawnText}
          </p>
          <p className="text-xs sm:text-sm text-[#b99692]">
            {strings.attemptsLeftLabel} {Math.max(0, MAX_SURVIVAL_DAYS - hud.dayCount + 1)} / {MAX_SURVIVAL_DAYS}
          </p>
        </div>
      )}

      {screen === 'caught' && !hud.respawnText && (
        <CaughtOverlay
          strings={strings}
          language={settings.language}
          deathMessage={hud.deathMessage}
          seconds={escapeStats.seconds}
          roomsExplored={escapeStats.rooms}
          onRetry={() => handleStartNewGame(mpStatus === 'playing')}
          onMainMenu={handleReturnMainMenu}
        />
      )}
    </div>
  );
}
