import React, { useState } from 'react';
import { UserCheck } from 'lucide-react';
import { Language } from '../game/types';

interface PlayerNameScreenProps {
  language: Language;
  initialName?: string;
  onConfirm: (name: string) => void;
  titleAr: string;
  subtitleEn: string;
}

export const PlayerNameScreen: React.FC<PlayerNameScreenProps> = ({
  language,
  initialName = '',
  onConfirm,
  titleAr,
  subtitleEn,
}) => {
  const isAr = language === 'ar';
  const [name, setName] = useState(initialName);
  const trimmed = name.trim();
  const canConfirm = trimmed.length > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canConfirm) return;
    onConfirm(trimmed);
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-[70] flex items-center justify-center px-4 bg-gradient-to-b from-[rgba(0,0,0,0.92)] via-[rgba(4,9,10,0.78)] to-[rgba(0,0,0,0.96)]"
      style={{ height: '100dvh', maxHeight: '100dvh', overflowY: 'auto' }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-lg border border-[rgba(148,214,196,0.3)] bg-[#070e0f]/95 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.9)] flex flex-col items-center text-center"
      >
        <h1 className="font-display text-3xl font-bold text-[#eef4f1] leading-tight">
          {titleAr}
        </h1>
        <p className="font-mono-num text-[11px] tracking-[0.34em] text-[#8ea69f] mt-1">
          {subtitleEn}
        </p>

        <div className="w-20 h-px bg-gradient-to-r from-transparent via-[rgba(136,220,194,0.45)] to-transparent my-4" />

        <label
          htmlFor="mandatory-player-name"
          className="text-sm font-bold text-[#dceae5] mb-2 block"
        >
          {isAr ? 'أدخل اسم اللاعب للمتابعة' : 'Enter Player Name to Continue'}
        </label>
        <p className="text-[11px] text-[#889e97] mb-3 leading-relaxed">
          {isAr
            ? 'سيظهر هذا الاسم فوق شخصيتك وفي ردهة اللعب الجماعي'
            : 'Shown above your character and inside the multiplayer lobby'}
        </p>

        <input
          id="mandatory-player-name"
          type="text"
          maxLength={16}
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={isAr ? 'اكتب اسمك هنا...' : 'Type your name...'}
          className="w-full h-12 px-4 rounded border border-[rgba(156,214,196,0.34)] bg-[#040809] text-center text-base font-bold text-[#f2faf7] placeholder-[#4f645e] outline-none focus:border-[#78ecc8] transition-colors"
        />

        <button
          type="submit"
          disabled={!canConfirm}
          className="mt-4 w-full h-12 rounded border border-[rgba(128,232,196,0.68)] bg-[rgba(32,102,84,0.68)] hover:bg-[rgba(40,126,102,0.82)] disabled:opacity-40 disabled:cursor-not-allowed text-[#f4fffb] font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
        >
          <UserCheck className="w-4 h-4 shrink-0" />
          <span>{isAr ? 'تأكيد الاسم والدخول' : 'Confirm & Enter'}</span>
        </button>
      </form>
    </div>
  );
};
