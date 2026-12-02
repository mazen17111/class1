import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Sparkles, Undo2, Volume2, XCircle } from 'lucide-react';
import { EditableGameItem, FlexibleItemMode } from '../types';
import { sound } from '../utils/audio';

interface FlexibleItemChallengeProps {
  item: EditableGameItem;
  mode: FlexibleItemMode;
  onSolved: () => void;
  onWrong: () => void;
  accentColor?: string;
  compact?: boolean;
  trainWrongHint?: boolean;
}

function stripTashkeel(text: string): string {
  return text.replace(/[\u064B-\u065F\u0670]/g, '').trim();
}

function shuffleArr<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const FlexibleItemChallenge: React.FC<FlexibleItemChallengeProps> = ({
  item,
  mode,
  onSolved,
  onWrong,
  accentColor = '#0F172A',
  compact = false,
  trainWrongHint = false,
}) => {
  const [selectedMcqIdx, setSelectedMcqIdx] = useState<number | null>(null);
  const [mcqStatus, setMcqStatus] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [tfSelected, setTfSelected] = useState<boolean | null>(null);
  const [tfStatus, setTfStatus] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [pickedTileIds, setPickedTileIds] = useState<string[]>([]);
  const [orderStatus, setOrderStatus] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [revealedDone, setRevealedDone] = useState(false);

  const hasOrderItems = useMemo(() => {
    if (mode === 'order_letters') {
      const base = stripTashkeel(item.displayWord || item.prompt || '').replace(/\s+/g, '');
      return (item.orderItems && item.orderItems.length >= 2) || Array.from(base).length >= 2;
    }
    if (mode === 'order_sequence') {
      return (
        (item.orderItems && item.orderItems.length >= 2) ||
        (item.options && item.options.length >= 2) ||
        (item.prompt || '').trim().split(/\s+/).length >= 2
      );
    }
    if (mode === 'all_combined') {
      return Boolean(item.orderItems && item.orderItems.length >= 2);
    }
    return false;
  }, [item, mode]);

  const targetOrderArray = useMemo<string[]>(() => {
    if (mode === 'order_letters') {
      if (item.orderItems && item.orderItems.length >= 2) return item.orderItems;
      const clean = stripTashkeel(item.displayWord || item.prompt || '').replace(/\s+/g, '');
      return Array.from(clean);
    }
    if (item.orderItems && item.orderItems.length >= 2) {
      return item.orderItems;
    }
    if (mode === 'order_sequence') {
      if (item.options && item.options.length >= 2) return item.options;
      const words = (item.prompt || '').trim().split(/\s+/).filter(Boolean);
      return words.length >= 2 ? words : ['١', '٢', '٣'];
    }
    return [];
  }, [item, mode]);

  const [shuffledTiles, setShuffledTiles] = useState<{ id: string; text: string }[]>([]);

  useEffect(() => {
    setSelectedMcqIdx(null);
    setMcqStatus('idle');
    setTfSelected(null);
    setTfStatus('idle');
    setPickedTileIds([]);
    setOrderStatus('idle');
    setRevealedDone(false);

    if (hasOrderItems && targetOrderArray.length > 0) {
      const base = targetOrderArray.map((t, idx) => ({
        id: `${item.id}_flex_${idx}`,
        text: t,
      }));
      setShuffledTiles(base.length > 1 ? shuffleArr(base) : base);
    } else {
      setShuffledTiles([]);
    }
  }, [item.id, mode, hasOrderItems, targetOrderArray]);

  const hasMcq =
    mode === 'question_mcq' ||
    (mode === 'all_combined' && Boolean(item.options && item.options.length >= 2));

  const hasTrueFalse =
    mode === 'true_false' ||
    (mode === 'all_combined' && !hasMcq && !hasOrderItems && item.isCorrect !== undefined);

  const hasOrdering =
    (mode === 'order_sequence' || mode === 'order_letters' || mode === 'all_combined') &&
    hasOrderItems &&
    targetOrderArray.length > 0;

  const isPureReveal =
    mode === 'word' ||
    mode === 'image' ||
    (mode === 'all_combined' && !hasMcq && !hasTrueFalse && !hasOrdering);

  const checkCombinedCompletion = (nextMcqOk: boolean, nextOrderOk: boolean) => {
    if (mode !== 'all_combined') return true;
    const needMcq = hasMcq;
    const needOrder = hasOrdering;
    if (needMcq && !nextMcqOk) return false;
    if (needOrder && !nextOrderOk) return false;
    return true;
  };

  const handlePickMcq = (idx: number) => {
    if (mcqStatus === 'correct') return;
    setSelectedMcqIdx(idx);
    const rightIdx = item.correctIndex ?? 0;
    if (idx === rightIdx) {
      sound.playSuccess();
      setMcqStatus('correct');
      if (checkCombinedCompletion(true, orderStatus === 'correct')) {
        onSolved();
      }
    } else {
      setMcqStatus('wrong');
      onWrong();
    }
  };

  const handlePickTf = (val: boolean) => {
    if (tfStatus === 'correct') return;
    setTfSelected(val);
    if (Boolean(item.isCorrect) === val) {
      sound.playSuccess();
      setTfStatus('correct');
      onSolved();
    } else {
      setTfStatus('wrong');
      onWrong();
    }
  };

  const handlePickOrderTile = (tile: { id: string; text: string }) => {
    if (orderStatus === 'correct' || pickedTileIds.includes(tile.id)) return;
    sound.playSnap();
    const nextPicked = [...pickedTileIds, tile.id];
    setPickedTileIds(nextPicked);

    if (nextPicked.length === targetOrderArray.length) {
      const assembled = nextPicked
        .map((id) => shuffledTiles.find((t) => t.id === id)?.text || '')
        .join('');
      const expected = targetOrderArray.join('');

      if (assembled === expected) {
        sound.playSuccess();
        setOrderStatus('correct');
        if (checkCombinedCompletion(mcqStatus === 'correct', true)) {
          onSolved();
        }
      } else {
        setOrderStatus('wrong');
        onWrong();
        window.setTimeout(() => {
          setPickedTileIds([]);
          setOrderStatus('idle');
        }, 900);
      }
    }
  };

  const speechTarget = (item.displayWord || item.prompt || '').trim();
  const showWordHero = Boolean(item.displayWord?.trim()) || mode === 'word';

  return (
    <div className="space-y-5 text-center w-full">
      {/* 1. Optional Image */}
      {item.image && (
        <div className="flex justify-center">
          <img
            src={item.image}
            alt={item.displayWord || item.prompt}
            referrerPolicy="no-referrer"
            className={`${
              compact ? 'w-32 h-32' : 'w-40 h-40 sm:w-48 sm:h-48'
            } rounded-2xl object-cover border-2 border-slate-200 shadow-xs bg-slate-50`}
          />
        </div>
      )}

      {/* 2. Highlighted Word + Pronunciation */}
      {showWordHero && (
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <div
            className="px-5 py-2.5 rounded-2xl border-2 bg-amber-50/70 text-slate-900 font-black text-2xl sm:text-3xl shadow-xs"
            style={{ borderColor: accentColor }}
          >
            {item.displayWord?.trim() || item.prompt}
          </div>
          {speechTarget && (
            <button
              type="button"
              onClick={() => sound.speakArabic(speechTarget)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-900 font-black text-xs sm:text-sm cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              <span>نطق</span>
            </button>
          )}
        </div>
      )}

      {/* 3. Question / Prompt Text */}
      {item.prompt && (!showWordHero || item.prompt.trim() !== (item.displayWord || '').trim()) && (
        <h2
          className={`${
            compact ? 'text-lg sm:text-xl' : 'text-xl sm:text-3xl'
          } font-black text-slate-900 leading-snug`}
        >
          {item.prompt}
        </h2>
      )}

      {item.subPrompt && (
        <p className="text-sm font-bold text-slate-500 max-w-xl mx-auto">{item.subPrompt}</p>
      )}

      {/* 4. Ordering Section (Sequence / Letters / Combined) */}
      {hasOrdering && (
        <div className="space-y-3 pt-1">
          <div className="text-xs font-black text-slate-600">
            {mode === 'order_letters' ? 'رتّب الحروف لتكوين الكلمة:' : 'رتّب العناصر بالترتيب الصحيح:'}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 min-h-[60px] p-3.5 rounded-2xl bg-slate-50 border-2 border-dashed border-slate-300">
            {targetOrderArray.map((_, slotIdx) => {
              const tileId = pickedTileIds[slotIdx];
              const tile = shuffledTiles.find((t) => t.id === tileId);
              return (
                <div
                  key={slotIdx}
                  className={`min-w-[50px] h-12 px-3 rounded-xl border-2 font-black text-lg flex items-center justify-center transition-all ${
                    tile
                      ? orderStatus === 'correct'
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : orderStatus === 'wrong'
                          ? 'bg-rose-500 border-rose-500 text-white'
                          : 'bg-slate-900 border-slate-900 text-amber-300'
                      : 'bg-white border-slate-300 text-slate-300'
                  }`}
                >
                  {tile ? tile.text : '؟'}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {shuffledTiles.map((tile) => {
              const used = pickedTileIds.includes(tile.id);
              return (
                <button
                  key={tile.id}
                  type="button"
                  disabled={used || orderStatus === 'correct'}
                  onClick={() => handlePickOrderTile(tile)}
                  className={`min-w-[52px] h-12 px-3.5 rounded-2xl border-2 font-black text-lg transition-all cursor-pointer ${
                    used
                      ? 'opacity-25 bg-slate-100 border-slate-200 cursor-default'
                      : 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-slate-900 shadow-xs active:scale-95'
                  }`}
                >
                  {tile.text}
                </button>
              );
            })}
          </div>

          {pickedTileIds.length > 0 && orderStatus === 'idle' && (
            <button
              type="button"
              onClick={() => setPickedTileIds((prev) => prev.slice(0, -1))}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>تراجع</span>
            </button>
          )}
        </div>
      )}

      {/* 5. MCQ Options Section */}
      {hasMcq && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl mx-auto">
          {(item.options && item.options.length > 0 ? item.options : ['نعم', 'لا']).map((opt, idx) => {
            const isPicked = selectedMcqIdx === idx;
            const isRight = (item.correctIndex ?? 0) === idx;
            let cls =
              'border-slate-200 bg-slate-50 hover:border-slate-900 hover:bg-white text-slate-900';
            if (mcqStatus !== 'idle') {
              if (mcqStatus === 'correct' && isRight) {
                cls = 'border-emerald-600 bg-emerald-50 text-emerald-900';
              } else if (isPicked && !isRight) {
                cls = 'border-rose-500 bg-rose-50 text-rose-900';
              }
            }
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handlePickMcq(idx)}
                className={`min-h-[54px] px-4 py-3.5 rounded-2xl border-2 font-black text-base sm:text-lg transition-all flex items-center justify-between gap-2 cursor-pointer active:scale-[0.98] ${cls}`}
              >
                <span>{opt}</span>
                {mcqStatus === 'correct' && isRight && (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                )}
                {mcqStatus !== 'idle' && isPicked && !isRight && (
                  <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* 6. True / False Section */}
      {hasTrueFalse && (
        <div className="grid grid-cols-2 gap-4 max-w-lg mx-auto">
          <button
            type="button"
            onClick={() => handlePickTf(true)}
            className={`py-4 rounded-2xl border-2 font-black text-xl flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-95 ${
              tfStatus === 'correct' && item.isCorrect
                ? 'bg-emerald-600 border-emerald-600 text-white'
                : tfSelected === true && tfStatus === 'wrong'
                  ? 'bg-rose-100 border-rose-500 text-rose-900'
                  : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-900'
            }`}
          >
            <CheckCircle2 className="w-6 h-6" />
            <span>صح</span>
          </button>

          <button
            type="button"
            onClick={() => handlePickTf(false)}
            className={`py-4 rounded-2xl border-2 font-black text-xl flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-95 ${
              tfStatus === 'correct' && !item.isCorrect
                ? 'bg-emerald-600 border-emerald-600 text-white'
                : tfSelected === false && tfStatus === 'wrong'
                  ? 'bg-rose-100 border-rose-500 text-rose-900'
                  : 'bg-rose-50 hover:bg-rose-100 border-rose-300 text-rose-900'
            }`}
          >
            <XCircle className="w-6 h-6" />
            <span>خطأ</span>
          </button>
        </div>
      )}

      {/* 7. Pure Word / Image / Reveal Completion Button */}
      {isPureReveal && (
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          {!showWordHero && speechTarget && (
            <button
              type="button"
              onClick={() => sound.speakArabic(speechTarget)}
              className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-900 font-black text-sm cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              <span>استمع للنطق</span>
            </button>
          )}
          <button
            type="button"
            disabled={revealedDone}
            onClick={() => {
              setRevealedDone(true);
              sound.playSuccess();
              onSolved();
            }}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm sm:text-base shadow-sm cursor-pointer disabled:opacity-60"
          >
            <Sparkles className="w-4 h-4" />
            <span>{revealedDone ? 'تم التحصيل ⭐' : 'إتمام وتحصيل نجمة ⭐'}</span>
          </button>
        </div>
      )}

      {/* Feedback Banner for Train or Combined Tasks */}
      {trainWrongHint && (mcqStatus === 'wrong' || tfStatus === 'wrong' || orderStatus === 'wrong') && (
        <div className="max-w-xl mx-auto rounded-2xl bg-rose-50 border border-rose-300 px-4 py-2.5 text-center text-rose-900 font-black text-sm">
          إجابة خاطئة — القطار ثابت في مكانه ولن يتحرك حتى تجيب إجابة صحيحة!
        </div>
      )}
    </div>
  );
};
