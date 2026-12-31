import React, { useState } from 'react';
import { Check, Copy, Crown, LogOut, Mic, MicOff, Play, UserX, Users, Volume2, VolumeX } from 'lucide-react';
import { Language } from '../game/types';
import { MAX_MP_PLAYERS, MultiplayerMember } from '../game/multiplayer';

export interface LobbyAnchor {
  id: string;
  xPct: number;
  yPct: number;
}

interface LobbyOverlayProps {
  language: Language;
  roomCode: string;
  members: MultiplayerMember[];
  selfId: string;
  isHost: boolean;
  micOn: boolean;
  speakerOn: boolean;
  speakingIds: string[];
  anchors: LobbyAnchor[];
  onToggleMic: () => void;
  onToggleSpeaker: () => void;
  onKickMember: (peerId: string) => void;
  onStartGame: () => void;
  onLeaveRoom: () => void;
}

export const LobbyOverlay: React.FC<LobbyOverlayProps> = ({
  language,
  roomCode,
  members,
  selfId,
  isHost,
  micOn,
  speakerOn,
  speakingIds,
  anchors,
  onToggleMic,
  onToggleSpeaker,
  onKickMember,
  onStartGame,
  onLeaveRoom,
}) => {
  const isAr = language === 'ar';
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (!roomCode) return;
    navigator.clipboard?.writeText(roomCode).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const speakingSet = new Set(speakingIds);

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-40 pointer-events-none select-none overflow-hidden"
    >
      {/* Top Minimal Squad Header (Room Code + Player Count) */}
      <div
        className="fixed top-3 left-3 right-3 flex items-center justify-between gap-2"
        style={{ paddingTop: 'env(safe-area-inset-top)' }}
      >
        <div className="pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[rgba(128,220,194,0.34)] bg-[rgba(5,11,12,0.82)] backdrop-blur-sm">
          <Users className="w-4 h-4 text-[#78e8c4] shrink-0" />
          <span className="text-xs font-bold text-[#e6f5ef] whitespace-nowrap">
            {isAr ? 'ردهة الفريق' : 'Squad Lobby'}
          </span>
          <span className="font-mono-num text-xs font-bold text-[#78e8c4]">
            {members.length}/{MAX_MP_PLAYERS}
          </span>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[rgba(156,214,196,0.42)] bg-[rgba(7,15,16,0.86)] hover:bg-[rgba(16,32,30,0.94)] text-[#edf9f5] cursor-pointer transition-colors"
        >
          <span className="text-[11px] text-[#9ab9b0]">
            {isAr ? 'الكود:' : 'Code:'}
          </span>
          <span className="font-mono-num text-sm sm:text-base font-bold tracking-[0.22em]">
            {roomCode}
          </span>
          {copied ? (
            <Check className="w-3.5 h-3.5 text-[#7ef0c2]" />
          ) : (
            <Copy className="w-3.5 h-3.5 text-[#9ab9b0]" />
          )}
        </button>
      </div>

      {/* Floating Player Name Cards projected directly above each 3D character */}
      {members.map((m, idx) => {
        const anchor = anchors.find((a) => a.id === m.id);
        const fallbackStep = members.length <= 1 ? 50 : 20 + (idx / (members.length - 1)) * 60;
        const leftPct = anchor ? anchor.xPct : fallbackStep;
        const topPct = anchor ? anchor.yPct : 26;
        const isSpeaking = speakingSet.has(m.id);
        const canKick = isHost && m.id !== selfId;

        return (
          <div
            key={m.id}
            style={{
              left: `${leftPct.toFixed(2)}%`,
              top: `${topPct.toFixed(2)}%`,
              transform: 'translate(-50%, -100%)',
            }}
            className="fixed flex flex-col items-center gap-1 pointer-events-auto transition-[left,top] duration-75"
          >
            <div
              className={`px-2.5 py-1.5 rounded-md border bg-[rgba(5,11,12,0.84)] backdrop-blur-sm flex items-center gap-1.5 whitespace-nowrap transition-all ${
                isSpeaking
                  ? 'border-[#4ef2a8] shadow-[0_0_16px_rgba(78,242,168,0.65)] scale-[1.04]'
                  : 'border-[rgba(182,208,200,0.3)]'
              }`}
            >
              <span
                className={`w-2.5 h-2.5 rounded-full shrink-0 ${isSpeaking ? 'animate-pulse' : ''}`}
                style={{ backgroundColor: isSpeaking ? '#4ef2a8' : m.color }}
              />
              {m.isHost && <Crown className="w-3.5 h-3.5 text-[#f7c85c] shrink-0" />}
              <span className="text-xs font-bold text-[#f0faf6] max-w-[110px] truncate">
                {m.name}
              </span>
              {isSpeaking && <Mic className="w-3 h-3 text-[#4ef2a8] shrink-0" />}
            </div>

            {canKick && (
              <button
                type="button"
                onClick={() => onKickMember(m.id)}
                className="px-2 py-0.5 rounded border border-[rgba(235,96,86,0.6)] bg-[rgba(56,12,12,0.9)] hover:bg-[rgba(96,18,18,0.96)] text-[10px] font-bold text-[#ffd2ce] flex items-center gap-1 cursor-pointer transition-colors"
              >
                <UserX className="w-3 h-3 shrink-0" />
                <span>{isAr ? 'إزالة اللاعب' : 'Kick Player'}</span>
              </button>
            )}
          </div>
        );
      })}

      {/* Bottom PUBG-Style Control Dock */}
      <div
        className="fixed bottom-4 left-3 right-3 flex items-center justify-center gap-2.5 sm:gap-3"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <button
          type="button"
          onClick={onToggleMic}
          className={`pointer-events-auto h-11 sm:h-12 px-4 rounded-lg border font-bold text-xs sm:text-sm flex items-center gap-2 cursor-pointer transition-all whitespace-nowrap ${
            micOn
              ? 'border-[#5ef2b2] bg-[rgba(22,110,78,0.85)] text-[#f2fff9] shadow-[0_0_18px_rgba(78,242,168,0.35)]'
              : 'border-[rgba(182,208,200,0.36)] bg-[rgba(8,14,16,0.88)] text-[#d8e6e1] hover:bg-[rgba(18,28,30,0.95)]'
          }`}
        >
          {micOn ? <Mic className="w-4 h-4 shrink-0" /> : <MicOff className="w-4 h-4 shrink-0" />}
          <span>{micOn ? (isAr ? 'كتم المايك' : 'Mute Mic') : isAr ? 'فتح المايك' : 'Open Mic'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleSpeaker}
          aria-label={speakerOn ? (isAr ? 'كتم الصوت' : 'Mute Speaker') : isAr ? 'تشغيل الصوت' : 'Enable Speaker'}
          className={`pointer-events-auto w-11 h-11 sm:w-12 sm:h-12 rounded-lg border flex items-center justify-center cursor-pointer transition-all ${
            speakerOn
              ? 'border-[rgba(156,214,196,0.42)] bg-[rgba(8,18,18,0.86)] text-[#dff2ec]'
              : 'border-[rgba(228,112,102,0.48)] bg-[rgba(42,14,14,0.86)] text-[#ffb8b2]'
          }`}
        >
          {speakerOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>

        {isHost ? (
          <button
            type="button"
            onClick={onStartGame}
            className="pointer-events-auto h-11 sm:h-12 px-6 sm:px-8 rounded-lg border border-[rgba(136,245,198,0.82)] bg-[rgba(28,118,86,0.88)] hover:bg-[rgba(36,144,106,0.96)] text-[#f4fffb] font-bold text-xs sm:text-sm flex items-center gap-2 cursor-pointer transition-all shadow-[0_0_24px_rgba(46,196,138,0.3)] whitespace-nowrap"
          >
            <Play className="w-4 h-4 shrink-0" />
            <span>{isAr ? 'بدء اللعبة' : 'Start Match'}</span>
          </button>
        ) : (
          <div className="pointer-events-auto h-11 sm:h-12 px-4 sm:px-5 rounded-lg border border-[rgba(182,208,200,0.28)] bg-[rgba(6,12,14,0.84)] text-xs font-semibold text-[#c5d7d1] flex items-center whitespace-nowrap">
            {isAr ? 'بانتظار صاحب الغرفة...' : 'Waiting for host...'}
          </div>
        )}

        <button
          type="button"
          onClick={onLeaveRoom}
          className="pointer-events-auto h-11 sm:h-12 px-4 rounded-lg border border-[rgba(232,108,98,0.48)] bg-[rgba(42,14,14,0.88)] hover:bg-[rgba(62,18,18,0.95)] text-[#ffd2ce] font-bold text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>{isAr ? 'مغادرة الغرفة' : 'Leave Room'}</span>
        </button>
      </div>
    </div>
  );
};
