import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Battery,
  BatteryCharging,
  Beef,
  Cog,
  EyeOff,
  FileText,
  Flashlight,
  FlashlightOff,
  Footprints,
  Hammer,
  Hand,
  KeyRound,
  LogOut,
  Scissors,
  Trash2,
  Unlock,
  Wrench,
} from 'lucide-react';
import { ControlMode, InteractPrompt, InventoryItem, LocaleStrings } from '../game/types';

interface TouchControlsProps {
  visible: boolean;
  controlMode: ControlMode;
  isPortrait: boolean;
  strings: LocaleStrings;
  language: 'ar' | 'en';
  hasFlashlight: boolean;
  flashlightOn: boolean;
  flashlightBattery: number;
  crouching: boolean;
  sprinting: boolean;
  stamina: number;
  hasWeapon: boolean;
  isHiding: boolean;
  inTrap: boolean;
  prompt: InteractPrompt | null;
  hidePrompt: InteractPrompt | null;
  holdProgress: number; // 0..1
  inventory: (InventoryItem | null)[];
  selectedSlot: number;
  onJoystick: (x: number, y: number) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onToggleFlashlight: () => void;
  onToggleCrouch: () => void;
  onSprintHeld: (held: boolean) => void;
  onInteractDown: () => void;
  onInteractUp: () => void;
  onHide: () => void;
  onStrike: () => void;
  onSelectSlot: (idx: number) => void;
  onDropSelected: () => void;
}

const STICK_RADIUS = 30;

function renderItemIcon(kind: InventoryItem['kind']) {
  const cls = 'w-3.5 h-3.5 sm:w-4 sm:h-4';
  switch (kind) {
    case 'flashlight':
      return <Flashlight className={`${cls} text-[#f2dfb0]`} />;
    case 'battery':
      return <BatteryCharging className={`${cls} text-[#9ee8ba]`} />;
    case 'key_404':
      return <KeyRound className={`${cls} text-[#e4c16e]`} />;
    case 'key_wing_4w':
      return <KeyRound className={`${cls} text-[#6ecbb8]`} />;
    case 'key_stair_4':
      return <KeyRound className={`${cls} text-[#e68470]`} />;
    case 'key_stair_3':
      return <KeyRound className={`${cls} text-[#8eb8e0]`} />;
    case 'key_stair_2':
      return <KeyRound className={`${cls} text-[#c89cde]`} />;
    case 'key_exit':
      return <KeyRound className={`${cls} text-[#ffe678]`} />;
    case 'car_key':
      return <KeyRound className={`${cls} text-[#84d8f2]`} />;
    case 'safe_key':
      return <KeyRound className={`${cls} text-[#e8a45c]`} />;
    case 'guard_key':
      return <KeyRound className={`${cls} text-[#94d996]`} />;
    case 'master_key':
      return <KeyRound className={`${cls} text-[#ffdf66]`} />;
    case 'nurse_key':
      return <KeyRound className={`${cls} text-[#f096c4]`} />;
    case 'screwdriver':
      return <Wrench className={`${cls} text-[#df7c68]`} />;
    case 'crowbar':
      return <Hammer className={`${cls} text-[#cf6f68]`} />;
    case 'hammer':
      return <Hammer className={`${cls} text-[#e0b878]`} />;
    case 'wire_cutter':
      return <Scissors className={`${cls} text-[#d9847c]`} />;
    case 'gear':
      return <Cog className={`${cls} text-[#c0cbd0]`} />;
    case 'car_battery':
      return <Battery className={`${cls} text-[#7ee0a8]`} />;
    case 'meat':
      return <Beef className={`${cls} text-[#e07268]`} />;
    case 'code_note':
      return <FileText className={`${cls} text-[#dcd6c3]`} />;
  }
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  visible,
  controlMode,
  isPortrait,
  strings,
  language,
  hasFlashlight,
  flashlightOn,
  flashlightBattery,
  crouching,
  sprinting,
  stamina,
  hasWeapon,
  isHiding,
  inTrap,
  prompt,
  hidePrompt,
  holdProgress: _holdProgress,
  inventory,
  selectedSlot,
  onJoystick,
  onLookDelta,
  onToggleFlashlight,
  onToggleCrouch,
  onSprintHeld,
  onInteractDown,
  onInteractUp,
  onHide,
  onStrike,
  onSelectSlot,
  onDropSelected,
}) => {
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [stickActive, setStickActive] = useState(false);

  const stickTouchId = useRef<number | null>(null);
  const stickOrigin = useRef({ x: 0, y: 0 });
  const lookTouchId = useRef<number | null>(null);
  const lookLast = useRef({ x: 0, y: 0 });

  if (!visible) return null;

  const handleStickStart = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (stickTouchId.current !== null) return;
    const t = e.changedTouches[0];
    const rect = e.currentTarget.getBoundingClientRect();
    stickTouchId.current = t.identifier;
    stickOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    setStickActive(true);
    updateStick(t.clientX, t.clientY);
  };

  const updateStick = (clientX: number, clientY: number) => {
    const dx = clientX - stickOrigin.current.x;
    const dy = clientY - stickOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, STICK_RADIUS);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 0.01 ? Math.cos(angle) * clamped : 0;
    const ky = dist > 0.01 ? Math.sin(angle) * clamped : 0;
    setKnobOffset({ x: kx, y: ky });
    onJoystick(kx / STICK_RADIUS, -ky / STICK_RADIUS);
  };

  const handleStickMove = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (stickTouchId.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === stickTouchId.current) {
        updateStick(t.clientX, t.clientY);
        break;
      }
    }
  };

  const handleStickEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (stickTouchId.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === stickTouchId.current) {
        stickTouchId.current = null;
        setStickActive(false);
        setKnobOffset({ x: 0, y: 0 });
        onJoystick(0, 0);
        break;
      }
    }
  };

  const handleLookStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (lookTouchId.current !== null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === stickTouchId.current) continue;
      lookTouchId.current = t.identifier;
      lookLast.current = { x: t.clientX, y: t.clientY };
      break;
    }
  };

  const handleLookMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (lookTouchId.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === lookTouchId.current && t.identifier !== stickTouchId.current) {
        const dx = t.clientX - lookLast.current.x;
        const dy = t.clientY - lookLast.current.y;
        lookLast.current = { x: t.clientX, y: t.clientY };
        onLookDelta(dx, dy);
        break;
      }
    }
  };

  const handleLookEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (lookTouchId.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === lookTouchId.current) {
        lookTouchId.current = null;
        break;
      }
    }
  };

  const stop = (e: React.TouchEvent | React.MouseEvent) => e.stopPropagation();
  const promptLabel = prompt ? (language === 'ar' ? prompt.labelAr : prompt.labelEn) : null;
  const hideLabel = hidePrompt ? (language === 'ar' ? hidePrompt.labelAr : hidePrompt.labelEn) : null;
  const isItemPickup = prompt?.kind === 'pickup_item';
  const selectedItem = inventory[selectedSlot];
  const isTouchMode = controlMode === 'touch';

  return (
    <div dir="ltr" className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden">
      {/* FULL-SCREEN Multi-Touch Camera Look Surface (drag ANY empty area anywhere!) */}
      {isTouchMode && (
        <div
          className="fixed inset-0 pointer-events-auto touch-none"
          onTouchStart={handleLookStart}
          onTouchMove={handleLookMove}
          onTouchEnd={handleLookEnd}
          onTouchCancel={handleLookEnd}
        />
      )}

      {/* Contextual Action Pills near center reticle — SEPARATED Take Item & Hide Inside buttons! */}
      {(promptLabel || hideLabel) && (
        <div
          dir={language === 'ar' ? 'rtl' : 'ltr'}
          className="fixed left-1/2 top-[56%] -translate-x-1/2 flex flex-wrap items-center justify-center gap-2 max-w-[92vw]"
        >
          {promptLabel && (
            <div className="pointer-events-none text-center px-3.5 py-1.5 rounded bg-[rgba(5,12,10,0.88)] border border-[rgba(138,236,192,0.48)] text-[#eafff4] text-xs sm:text-sm font-semibold whitespace-nowrap">
              {isItemPickup ? `${strings.takeItem}: ${promptLabel}` : promptLabel}
            </div>
          )}
          {hideLabel && !isHiding && !inTrap && (
            <button
              type="button"
              onTouchStart={(e) => {
                stop(e);
                e.preventDefault();
                onHide();
              }}
              onClick={(e) => {
                stop(e);
                onHide();
              }}
              className="pointer-events-auto inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-[rgba(16,38,56,0.9)] border border-[rgba(132,198,240,0.62)] text-[#e4f5ff] text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer active:scale-95"
            >
              <EyeOff className="w-3.5 h-3.5" />
              {hideLabel}
            </button>
          )}
        </div>
      )}

      {/* Subtle hint for Keyboard & Mouse Pointer Lock mode */}
      {controlMode === 'keyboard' && (
        <div
          dir={language === 'ar' ? 'rtl' : 'ltr'}
          className="fixed bottom-16 left-1/2 -translate-x-1/2 pointer-events-none px-3 py-1 rounded bg-[rgba(6,11,12,0.58)] text-[11px] text-[#9bb0a9] whitespace-nowrap"
        >
          {strings.pointerLockHint}
        </div>
      )}

      {/* Compact Left Virtual Joystick (-30% size, sleek & transparent at edge) */}
      {isTouchMode && (
        <div
          className={`fixed pointer-events-auto touch-none flex items-center justify-center ${
            isPortrait
              ? 'left-3 bottom-16 w-[68px] h-[68px]'
              : 'left-3 bottom-3 sm:left-5 sm:bottom-4 w-[68px] h-[68px] sm:w-[78px] sm:h-[78px]'
          }`}
          onTouchStart={handleStickStart}
          onTouchMove={handleStickMove}
          onTouchEnd={handleStickEnd}
          onTouchCancel={handleStickEnd}
        >
          <div
            className="relative w-full h-full rounded-full border transition-colors"
            style={{
              background: stickActive ? 'rgba(18, 28, 26, 0.34)' : 'rgba(10, 16, 15, 0.18)',
              borderColor: stickActive ? 'rgba(202, 224, 215, 0.48)' : 'rgba(182, 200, 194, 0.18)',
            }}
          >
            <span className="absolute top-1 left-1/2 -translate-x-1/2 text-[rgba(210,224,218,0.28)]">
              <ArrowUp className="w-2.5 h-2.5" />
            </span>
            <span className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[rgba(210,224,218,0.28)]">
              <ArrowDown className="w-2.5 h-2.5" />
            </span>
            <div
              className="absolute left-1/2 top-1/2 w-8 h-8 rounded-full border"
              style={{
                transform: `translate(calc(-50% + ${knobOffset.x}px), calc(-50% + ${knobOffset.y}px))`,
                background: stickActive ? 'rgba(208, 224, 218, 0.3)' : 'rgba(190, 208, 201, 0.14)',
                borderColor: stickActive ? 'rgba(232, 244, 239, 0.65)' : 'rgba(204, 220, 214, 0.28)',
              }}
            />
          </div>
        </div>
      )}

      {/* Compact Bottom-Center 5-Slot Inventory Bar (-30% size, translucent) */}
      <div className="fixed bottom-2 sm:bottom-3 left-1/2 -translate-x-1/2 pointer-events-auto flex items-end gap-1 max-w-[94vw]">
        <div
          dir={language === 'ar' ? 'rtl' : 'ltr'}
          className="flex items-center gap-1 p-1 rounded bg-[rgba(7,12,13,0.44)] border border-[rgba(182,200,194,0.18)]"
        >
          {inventory.slice(0, 5).map((item, idx) => {
            const active = idx === selectedSlot;
            return (
              <button
                key={idx}
                type="button"
                title={item ? (language === 'ar' ? item.nameAr : item.nameEn) : undefined}
                onTouchStart={(e) => {
                  stop(e);
                  e.preventDefault();
                  onSelectSlot(idx);
                }}
                onClick={(e) => {
                  stop(e);
                  onSelectSlot(idx);
                }}
                className="relative w-8 h-8 sm:w-9 sm:h-9 rounded border flex flex-col items-center justify-center transition-colors cursor-pointer"
                style={{
                  background: active ? 'rgba(42, 62, 57, 0.56)' : 'rgba(12, 18, 18, 0.36)',
                  borderColor: active ? 'rgba(206, 228, 218, 0.64)' : 'rgba(170, 188, 182, 0.15)',
                }}
              >
                <span className="absolute top-0 right-0.5 text-[7px] font-mono-num text-[rgba(200,216,210,0.4)]">
                  {idx + 1}
                </span>
                {item && renderItemIcon(item.kind)}
                {item?.kind === 'flashlight' && (
                  <div className="absolute bottom-0.5 left-1 right-1 h-0.5 rounded-full bg-[rgba(0,0,0,0.55)] overflow-hidden">
                    <div
                      className="h-full"
                      style={{
                        width: `${flashlightBattery}%`,
                        backgroundColor: flashlightBattery < 20 ? '#d95848' : '#edd58e',
                      }}
                    />
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {selectedItem && (
          <button
            type="button"
            onTouchStart={(e) => {
              stop(e);
              e.preventDefault();
              onDropSelected();
            }}
            onClick={(e) => {
              stop(e);
              onDropSelected();
            }}
            aria-label={strings.drop}
            className="h-8 sm:h-9 px-1.5 rounded border border-[rgba(210,126,112,0.34)] bg-[rgba(48,18,16,0.46)] text-[#edd0ca] flex flex-col items-center justify-center gap-0.5 text-[7px] font-semibold cursor-pointer active:scale-95"
          >
            <Trash2 className="w-3 h-3" />
            <span className="whitespace-nowrap">{strings.drop}</span>
          </button>
        )}
      </div>

      {/* Compact Right Action Button Cluster (-30% size, transparent edge controls) */}
      {isTouchMode && (
      <div
        className={`fixed pointer-events-none flex flex-col items-end gap-1 ${
          isPortrait ? 'right-2.5 bottom-16' : 'right-2.5 bottom-2.5 sm:right-5 sm:bottom-4'
        }`}
      >
        {stamina < 98 && (
          <div className="w-18 h-1 rounded-full bg-[rgba(8,14,13,0.48)] border border-[rgba(200,216,210,0.16)] overflow-hidden">
            <div
              className="h-full transition-all duration-100"
              style={{
                width: `${stamina}%`,
                backgroundColor: stamina < 25 ? '#c7584a' : '#c6ddd4',
              }}
            />
          </div>
        )}

        <div className={isPortrait ? 'grid grid-cols-2 gap-1.5 place-items-center' : 'flex items-end gap-1.5'}>
          {/* Flashlight */}
          <button
            type="button"
            onTouchStart={(e) => {
              stop(e);
              e.preventDefault();
              onToggleFlashlight();
            }}
            onClick={(e) => {
              stop(e);
              onToggleFlashlight();
            }}
            aria-label={strings.flashlight}
            className="pointer-events-auto relative w-9 h-9 sm:w-10 sm:h-10 rounded-full border flex flex-col items-center justify-center gap-0.5 transition-colors active:scale-95 cursor-pointer"
            style={{
              background: !hasFlashlight
                ? 'rgba(10,14,14,0.16)'
                : flashlightOn
                  ? 'rgba(235, 220, 178, 0.2)'
                  : 'rgba(10, 16, 15, 0.28)',
              borderColor: !hasFlashlight
                ? 'rgba(160,176,170,0.14)'
                : flashlightOn
                  ? 'rgba(244, 226, 176, 0.56)'
                  : 'rgba(182, 200, 194, 0.22)',
              color: !hasFlashlight ? '#5e6f69' : flashlightOn ? '#f6e7bd' : '#c5d3cd',
            }}
          >
            {flashlightOn ? <Flashlight className="w-3.5 h-3.5" /> : <FlashlightOff className="w-3.5 h-3.5" />}
            <span className="text-[7px] leading-none font-semibold whitespace-nowrap">
              {hasFlashlight ? `${flashlightBattery}%` : strings.flashlight}
            </span>
          </button>

          {/* Crouch */}
          <button
            type="button"
            onTouchStart={(e) => {
              stop(e);
              e.preventDefault();
              onToggleCrouch();
            }}
            onClick={(e) => {
              stop(e);
              onToggleCrouch();
            }}
            aria-label={strings.crouch}
            className="pointer-events-auto w-9 h-9 sm:w-10 sm:h-10 rounded-full border flex flex-col items-center justify-center gap-0.5 transition-colors active:scale-95 cursor-pointer"
            style={{
              background: crouching ? 'rgba(116, 168, 154, 0.24)' : 'rgba(10, 16, 15, 0.26)',
              borderColor: crouching ? 'rgba(156, 214, 198, 0.55)' : 'rgba(182, 200, 194, 0.2)',
              color: crouching ? '#d9f2ea' : '#c5d3cd',
            }}
          >
            <ArrowDown className="w-3.5 h-3.5" />
            <span className="text-[7px] leading-none font-semibold whitespace-nowrap">{strings.crouch}</span>
          </button>

          {/* Sprint */}
          <button
            type="button"
            onTouchStart={(e) => {
              stop(e);
              e.preventDefault();
              onSprintHeld(true);
            }}
            onTouchEnd={(e) => {
              stop(e);
              onSprintHeld(false);
            }}
            onTouchCancel={(e) => {
              stop(e);
              onSprintHeld(false);
            }}
            onMouseDown={(e) => {
              stop(e);
              onSprintHeld(true);
            }}
            onMouseUp={(e) => {
              stop(e);
              onSprintHeld(false);
            }}
            onMouseLeave={() => onSprintHeld(false)}
            aria-label={strings.sprint}
            className="pointer-events-auto w-9 h-9 sm:w-10 sm:h-10 rounded-full border flex flex-col items-center justify-center gap-0.5 transition-colors active:scale-95 cursor-pointer"
            style={{
              background: sprinting ? 'rgba(186, 114, 96, 0.26)' : 'rgba(10, 16, 15, 0.26)',
              borderColor: sprinting ? 'rgba(228, 156, 134, 0.6)' : 'rgba(182, 200, 194, 0.2)',
              color: sprinting ? '#f6d8cf' : '#c5d3cd',
            }}
          >
            <Footprints className="w-3.5 h-3.5" />
            <span className="text-[7px] leading-none font-semibold whitespace-nowrap">{strings.sprint}</span>
          </button>

          {/* Strike / Defend Weapon Button */}
          {hasWeapon && !isHiding && !inTrap && (
            <button
              type="button"
              onTouchStart={(e) => {
                stop(e);
                e.preventDefault();
                onStrike();
              }}
              onClick={(e) => {
                stop(e);
                onStrike();
              }}
              aria-label={strings.strike}
              className="pointer-events-auto w-9 h-9 sm:w-10 sm:h-10 rounded-full border flex flex-col items-center justify-center gap-0.5 transition-colors active:scale-95 cursor-pointer"
              style={{
                background: 'rgba(168, 52, 44, 0.28)',
                borderColor: 'rgba(238, 128, 114, 0.62)',
                color: '#ffe2dd',
              }}
            >
              <Hammer className="w-3.5 h-3.5" />
              <span className="text-[7px] leading-none font-bold whitespace-nowrap">{strings.strike}</span>
            </button>
          )}

          {/* Independent Hide Inside Button */}
          {hidePrompt && !isHiding && !inTrap && (
            <button
              type="button"
              onTouchStart={(e) => {
                stop(e);
                e.preventDefault();
                onHide();
              }}
              onClick={(e) => {
                stop(e);
                onHide();
              }}
              aria-label={strings.hideInside}
              className="pointer-events-auto w-10 h-10 sm:w-11 sm:h-11 rounded-full border flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 cursor-pointer"
              style={{
                background: 'rgba(34, 86, 128, 0.34)',
                borderColor: 'rgba(138, 206, 248, 0.72)',
                color: '#e6f6ff',
              }}
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span className="text-[7px] leading-none font-bold whitespace-nowrap">
                {language === 'ar' ? 'اختباء' : 'Hide'}
              </span>
            </button>
          )}

          {/* Interact / Take Item / Exit Hide / Escape Trap Primary Button */}
          <button
            type="button"
            onTouchStart={(e) => {
              stop(e);
              e.preventDefault();
              onInteractDown();
            }}
            onTouchEnd={(e) => {
              stop(e);
              onInteractUp();
            }}
            onTouchCancel={(e) => {
              stop(e);
              onInteractUp();
            }}
            onMouseDown={(e) => {
              stop(e);
              onInteractDown();
            }}
            onMouseUp={(e) => {
              stop(e);
              onInteractUp();
            }}
            onMouseLeave={onInteractUp}
            aria-label={
              inTrap
                ? strings.escapeTrap
                : isHiding
                  ? strings.exitHide
                  : isItemPickup
                    ? strings.takeItem
                    : strings.interact
            }
            className="pointer-events-auto relative w-10 h-10 sm:w-11 sm:h-11 rounded-full border flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 cursor-pointer"
            style={{
              background: inTrap
                ? 'rgba(196, 62, 44, 0.36)'
                : isHiding
                  ? 'rgba(84, 152, 192, 0.3)'
                  : prompt
                    ? 'rgba(84, 192, 146, 0.28)'
                    : 'rgba(10, 16, 15, 0.22)',
              borderColor: inTrap
                ? 'rgba(248, 128, 104, 0.78)'
                : isHiding
                  ? 'rgba(142, 206, 242, 0.72)'
                  : prompt
                    ? 'rgba(142, 238, 196, 0.74)'
                    : 'rgba(182, 200, 194, 0.18)',
              color: inTrap ? '#ffebe6' : isHiding ? '#e4f5ff' : prompt ? '#e8fff4' : '#96a8a2',
              opacity: prompt || isHiding || inTrap ? 0.95 : 0.65,
            }}
          >
            {inTrap ? (
              <Unlock className="w-3.5 h-3.5" />
            ) : isHiding ? (
              <LogOut className="w-3.5 h-3.5" />
            ) : (
              <Hand className="w-3.5 h-3.5" />
            )}
            <span className="text-[7px] leading-none font-bold whitespace-nowrap">
              {inTrap
                ? strings.escapeTrap
                : isHiding
                  ? strings.exitHide
                  : isItemPickup
                    ? language === 'ar'
                      ? 'التقاط'
                      : 'Take'
                    : strings.interact}
            </span>
          </button>
        </div>
      </div>
      )}
    </div>
  );
};
