import React, { useState } from 'react';
import confetti from 'canvas-confetti';
import { Award, Frown, PartyPopper, Volume2 } from 'lucide-react';
import { sound } from '../utils/audio';

interface GameSoundControlsBarProps {
  compact?: boolean;
  onPulse?: (kind: 'applause' | 'loss') => void;
}

export const GameSoundControlsBar: React.FC<GameSoundControlsBarProps> = ({
  compact = false,
  onPulse,
}) => {
  const [activeEffect, setActiveEffect] = useState<'applause' | 'loss' | null>(null);

  const triggerApplause = () => {
    sound.playApplause();
    setActiveEffect('applause');
    onPulse?.('applause');
    try {
      confetti({
        particleCount: 45,
        spread: 65,
        origin: { y: 0.35 },
      });
    } catch {
      // ignore
    }
    window.setTimeout(() => {
      setActiveEffect((cur) => (cur === 'applause' ? null : cur));
    }, 1100);
  };

  const triggerLoss = () => {
    sound.playLoss();
    setActiveEffect('loss');
    onPulse?.('loss');
    window.setTimeout(() => {
      setActiveEffect((cur) => (cur === 'loss' ? null : cur));
    }, 1100);
  };

  return (
    <div
      dir="rtl"
      className={`rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-2.5 ${
        compact ? 'px-3 py-2 mb-3' : 'px-4 py-2.5 mb-4'
      }`}
    >
      <div className="flex items-center gap-2 text-xs font-black text-slate-600">
        <Volume2 className="w-4 h-4 text-slate-800 shrink-0" />
        <span>مؤثرات التحدي الفورية:</span>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={triggerApplause}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl font-black text-xs sm:text-sm border-2 transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0 ${
            activeEffect === 'applause'
              ? 'bg-emerald-600 border-emerald-700 text-white shadow-md scale-[1.03]'
              : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-400 text-emerald-950'
          }`}
        >
          <PartyPopper className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>👏 صوت تصفيق</span>
          {activeEffect === 'applause' && <Award className="w-4 h-4 text-amber-200 animate-bounce" />}
        </button>

        <button
          type="button"
          onClick={triggerLoss}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl font-black text-xs sm:text-sm border-2 transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0 ${
            activeEffect === 'loss'
              ? 'bg-rose-600 border-rose-700 text-white shadow-md scale-[1.03]'
              : 'bg-rose-50 hover:bg-rose-100 border-rose-300 text-rose-950'
          }`}
        >
          <Frown className="w-4 h-4 text-rose-700 shrink-0" />
          <span>😢 صوت حزن / خسارة</span>
        </button>
      </div>
    </div>
  );
};
