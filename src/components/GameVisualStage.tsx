import React, { useState } from 'react';
import { ClassroomGame } from '../types';
import { sound } from '../utils/audio';

interface TrainVisualStageProps {
  totalStations: number;
  completedStations: number;
  isMoving: boolean;
  hasStayedFixedWrong: boolean;
  awaitingMove: boolean;
  stationTitle?: string;
  onMoveTrain: () => void;
}

/**
 * Interactive SVG Railway Track + Animated Locomotive Stage for Train Games.
 * - Teacher clicks "تحرك" -> train chugs & whistles forward, stops at the next station, and reveals the question.
 * - If answered correctly, station unlocks so train can proceed on the next "تحرك" press.
 * - If answered wrong, the train shakes gently and stays fixed in its exact station until answered correctly.
 */
export const TrainVisualStage: React.FC<TrainVisualStageProps> = ({
  totalStations,
  completedStations,
  isMoving,
  hasStayedFixedWrong,
  awaitingMove,
  stationTitle,
  onMoveTrain,
}) => {
  const safeTotal = Math.max(1, totalStations);
  const effectiveStop = Math.min(safeTotal, completedStations + (awaitingMove ? 0 : 0.75));
  const pct = Math.min(92, Math.max(4, (effectiveStop / safeTotal) * 86 + 4));

  return (
    <div className="rounded-3xl border border-slate-200 bg-gradient-to-b from-sky-50 via-sky-50/50 to-emerald-50/40 p-4 sm:p-5 mb-5 shadow-xs overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2.5">
          <span className="text-xl" aria-hidden="true">
            🚂
          </span>
          <div>
            <div className="text-sm sm:text-base font-black text-slate-900">
              {stationTitle || 'سكة القطار السريع'}
            </div>
            <div className="text-xs font-bold text-slate-600 tabular-nums">
              المحطات المنجزة: {completedStations} من {safeTotal}
              {hasStayedFixedWrong && ' · القطار ثابت في مكانه حتى الإجابة الصحيحة!'}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            sound.playTrainMove();
            onMoveTrain();
          }}
          disabled={!awaitingMove || isMoving}
          className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl font-black text-sm sm:text-base shadow-md transition-all cursor-pointer whitespace-nowrap shrink-0 ${
            awaitingMove && !isMoving
              ? 'bg-emerald-600 hover:bg-emerald-500 text-white active:scale-95 ring-4 ring-emerald-200'
              : isMoving
                ? 'bg-amber-500 text-slate-950 animate-pulse cursor-wait'
                : 'bg-slate-200 text-slate-500 cursor-default shadow-none'
          }`}
        >
          <span>🚂</span>
          <span>
            {isMoving
              ? 'القطار يتحرك...'
              : awaitingMove
                ? `تحرك للمحطة ${Math.min(safeTotal, completedStations + 1)}`
                : `توقف في المحطة ${Math.min(safeTotal, completedStations + 1)} ✓`}
          </span>
        </button>
      </div>

      {/* Animated Railway Scene */}
      <div
        dir="ltr"
        className={`relative w-full h-36 sm:h-40 rounded-2xl bg-gradient-to-b from-sky-200/70 via-sky-100/50 to-emerald-100 border border-sky-200/80 overflow-hidden ${
          hasStayedFixedWrong ? 'animate-[shake_0.45s_ease-in-out]' : ''
        }`}
      >
        <svg
          viewBox="0 0 800 160"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          <circle cx="725" cy="34" r="18" fill="#FBBF24" opacity="0.9" />
          <circle cx="725" cy="34" r="25" fill="#FDE68A" opacity="0.4" />
          <g fill="#FFFFFF" opacity="0.85">
            <ellipse cx="140" cy="34" rx="28" ry="12" />
            <ellipse cx="160" cy="30" rx="20" ry="14" />
            <ellipse cx="430" cy="28" rx="34" ry="13" />
            <ellipse cx="456" cy="24" rx="22" ry="13" />
          </g>
          <path d="M0,122 Q160,78 340,118 T700,112 L800,108 L800,160 L0,160 Z" fill="#86EFAC" opacity="0.55" />
          <path d="M0,128 Q220,96 460,126 T800,122 L800,160 L0,160 Z" fill="#34D399" opacity="0.45" />
          <rect x="0" y="130" width="800" height="30" fill="#78716C" opacity="0.25" />
          {Array.from({ length: 32 }).map((_, i) => (
            <rect
              key={i}
              x={i * 26 + 4}
              y="131"
              width="12"
              height="16"
              rx="2"
              fill="#78350F"
              opacity="0.7"
            />
          ))}
          <rect x="0" y="133" width="800" height="4" fill="#334155" />
          <rect x="0" y="143" width="800" height="4" fill="#475569" />
        </svg>

        {Array.from({ length: safeTotal }).map((_, idx) => {
          const stPct = ((idx + 1) / safeTotal) * 86 + 4;
          const isCleared = idx < completedStations;
          const isCurrent = idx === completedStations && !awaitingMove;
          return (
            <div
              key={idx}
              style={{ left: `${stPct}%`, transform: 'translateX(-50%)' }}
              className="absolute bottom-7 z-10 flex flex-col items-center"
            >
              <div
                className={`w-7 h-7 rounded-full border-2 flex items-center justify-center text-xs font-black shadow-xs transition-all tabular-nums ${
                  isCleared
                    ? 'bg-emerald-600 border-white text-white scale-105'
                    : isCurrent
                      ? 'bg-amber-400 border-slate-900 text-slate-950 scale-115 shadow-md'
                      : 'bg-white border-slate-400 text-slate-600'
                }`}
              >
                {isCleared ? '★' : idx + 1}
              </div>
              <div className="w-1 h-4 bg-slate-700" />
            </div>
          );
        })}

        <div
          style={{
            left: `${pct}%`,
            transform: 'translateX(-50%)',
          }}
          className="absolute bottom-4 z-20 transition-[left] duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)]"
        >
          <svg width="136" height="78" viewBox="0 0 136 78" className="drop-shadow-md">
            <g opacity={isMoving ? '0.95' : '0.45'}>
              <circle
                cx="98"
                cy="12"
                r={isMoving ? '8' : '5'}
                fill="#FFFFFF"
                className={isMoving ? 'animate-ping' : ''}
              />
              <circle cx="84" cy="18" r="6" fill="#F8FAFC" />
              <circle cx="70" cy="22" r="4" fill="#F1F5F9" />
            </g>
            <rect x="6" y="28" width="44" height="32" rx="6" fill="#2563EB" stroke="#1E3A8A" strokeWidth="2" />
            <rect x="12" y="34" width="12" height="12" rx="2" fill="#E0F2FE" />
            <rect x="28" y="34" width="12" height="12" rx="2" fill="#E0F2FE" />
            <rect x="4" y="24" width="48" height="6" rx="3" fill="#F59E0B" />
            <rect x="50" y="50" width="8" height="4" fill="#0F172A" />
            <rect x="56" y="20" width="32" height="40" rx="5" fill="#DC2626" stroke="#7F1D1D" strokeWidth="2" />
            <rect x="53" y="16" width="38" height="6" rx="3" fill="#FACC15" />
            <rect x="63" y="27" width="18" height="15" rx="3" fill="#FEF9C3" />
            <rect x="86" y="32" width="34" height="28" rx="6" fill="#0F172A" />
            <rect x="88" y="37" width="30" height="4" fill="#F59E0B" />
            <path d="M104,32 L102,16 L114,16 L112,32 Z" fill="#334155" />
            <rect x="100" y="14" width="16" height="4" rx="2" fill="#F59E0B" />
            <polygon points="120,60 132,60 120,48" fill="#B91C1C" />
            <circle cx="121" cy="40" r="4" fill="#FEF08A" />
            {[18, 38, 68, 92, 110].map((cx, i) => (
              <g key={i}>
                <circle cx={cx} cy="64" r={i === 2 ? 9 : 7} fill="#1E293B" stroke="#E2E8F0" strokeWidth="2" />
                <circle cx={cx} cy="64" r="2.5" fill="#FACC15" />
              </g>
            ))}
          </svg>
        </div>
      </div>
    </div>
  );
};

interface GameVisualStageProps {
  game: ClassroomGame;
  roundIdx: number;
  totalRounds: number;
  score: number;
  roundStatus: 'idle' | 'correct' | 'wrong';
  pulseEffect?: 'applause' | 'loss' | null;
  revealedCount?: number;
  isSpinning?: boolean;
}

interface SceneThemeConfig {
  emoji: string;
  title: string;
  actionLabel: string;
  bgGradient: string;
  skyTop: string;
  skyBottom: string;
  groundFill: string;
  trackColor: string;
  isNight?: boolean;
  actorKind:
    | 'balloon'
    | 'frog'
    | 'rocket'
    | 'ship'
    | 'crane'
    | 'bridge'
    | 'arrow'
    | 'lantern'
    | 'bulb'
    | 'cart'
    | 'magnifier'
    | 'curtain'
    | 'carousel'
    | 'explorer'
    | 'scholar';
}

function resolveSceneTheme(game: ClassroomGame): SceneThemeConfig {
  if (game.id === 'game_vowels_adventure') {
    return {
      emoji: '🎈',
      title: 'منطاد الحركات والمدود يصعد القمم',
      actionLabel: '🎈 حلّق بالمنطاد',
      bgGradient: 'from-purple-50 via-fuchsia-50/40 to-sky-50/60',
      skyTop: '#EDE9FE',
      skyBottom: '#FCE7F3',
      groundFill: '#C4B5FD',
      trackColor: '#9333EA',
      actorKind: 'balloon',
    };
  }
  if (game.id === 'game_math_counting') {
    return {
      emoji: '🐸',
      title: 'ضفدع الأرقام ومعدّاد البركة',
      actionLabel: '🐸 اقفز للهدف',
      bgGradient: 'from-rose-50 via-amber-50/40 to-emerald-50/60',
      skyTop: '#FFE4E6',
      skyBottom: '#ECFDF5',
      groundFill: '#6EE7B7',
      trackColor: '#059669',
      actorKind: 'frog',
    };
  }
  if (game.id === 'game_riddle_match') {
    return {
      emoji: '🔮',
      title: 'رحلة المستكشف وخيمة الألغاز',
      actionLabel: '🔮 أضئ الكشاف',
      bgGradient: 'from-sky-50 via-indigo-50/50 to-amber-50/40',
      skyTop: '#BAE6FD',
      skyBottom: '#FEF3C7',
      groundFill: '#FCD34D',
      trackColor: '#0369A1',
      actorKind: 'explorer',
    };
  }

  switch (game.engine) {
    case 'board_race':
      return {
        emoji: '🚀',
        title: 'مضمار انطلاق الصاروخ إلى كوكب التتويج',
        actionLabel: '🚀 أشعل المحرك',
        bgGradient: 'from-indigo-950 via-slate-900 to-indigo-900',
        skyTop: '#0F172A',
        skyBottom: '#1E1B4B',
        groundFill: '#312E81',
        trackColor: '#818CF8',
        isNight: true,
        actorKind: 'rocket',
      };
    case 'mystery_boxes':
      return {
        emoji: '🏴‍☠️',
        title: 'سفينة الكنز وجزيرة الصناديق السرية',
        actionLabel: '⛵ أبحر للجزيرة',
        bgGradient: 'from-sky-50 via-cyan-50/60 to-amber-50',
        skyTop: '#BAE6FD',
        skyBottom: '#FEF3C7',
        groundFill: '#38BDF8',
        trackColor: '#B45309',
        actorKind: 'ship',
      };
    case 'word_scramble':
      return {
        emoji: '🏗️',
        title: 'رافعة المكعبات وبناء برج الحروف',
        actionLabel: '🏗️ حرّك الرافعة',
        bgGradient: 'from-amber-50 via-orange-50/40 to-sky-50',
        skyTop: '#FEF3C7',
        skyBottom: '#FFEDD5',
        groundFill: '#FDBA74',
        trackColor: '#D97706',
        actorKind: 'crane',
      };
    case 'fill_blank':
      return {
        emoji: '🧩',
        title: 'جسر القطع الملونة إلى القلعة',
        actionLabel: '🧩 ثبّت القطعة',
        bgGradient: 'from-pink-50 via-rose-50/40 to-sky-50',
        skyTop: '#FCE7F3',
        skyBottom: '#E0F2FE',
        groundFill: '#93C5FD',
        trackColor: '#DB2777',
        actorKind: 'bridge',
      };
    case 'whack_correct':
      return {
        emoji: '🎯',
        title: 'ميدان الرماية والأسهم الذهبية',
        actionLabel: '🏹 أطلق السهم',
        bgGradient: 'from-rose-50 via-red-50/40 to-emerald-50/50',
        skyTop: '#FFE4E6',
        skyBottom: '#F0FDF4',
        groundFill: '#86EFAC',
        trackColor: '#DC2626',
        actorKind: 'arrow',
      };
    case 'memory_match':
      return {
        emoji: '🏮',
        title: 'حديقة الفوانيس السحرية الليلية',
        actionLabel: '🏮 أضئ الفوانيس',
        bgGradient: 'from-violet-950 via-slate-900 to-purple-950',
        skyTop: '#1E1B4B',
        skyBottom: '#3B0764',
        groundFill: '#4C1D95',
        trackColor: '#FACC15',
        isNight: true,
        actorKind: 'lantern',
      };
    case 'connect_pairs':
      return {
        emoji: '💡',
        title: 'لوحة الدوائر والمصابيح المضيئة',
        actionLabel: '⚡ شغّل الشرارة',
        bgGradient: 'from-cyan-50 via-sky-50 to-amber-50/50',
        skyTop: '#CFFAFE',
        skyBottom: '#F0F9FF',
        groundFill: '#BAE6FD',
        trackColor: '#0891B2',
        actorKind: 'bulb',
      };
    case 'category_sort':
      return {
        emoji: '🧺',
        title: 'بستان الشجرة المثمرة وسلال الجمع',
        actionLabel: '🧺 حرّك العربة',
        bgGradient: 'from-emerald-50 via-lime-50/50 to-amber-50/40',
        skyTop: '#DCFCE7',
        skyBottom: '#FEF9C3',
        groundFill: '#4ADE80',
        trackColor: '#16A34A',
        actorKind: 'cart',
      };
    case 'odd_one_out':
      return {
        emoji: '🔎',
        title: 'مختبر العدسة المكبرة واكتشاف المختلف',
        actionLabel: '🔎 افحص بالعدسة',
        bgGradient: 'from-pink-50 via-fuchsia-50/40 to-slate-50',
        skyTop: '#FCE7F3',
        skyBottom: '#F1F5F9',
        groundFill: '#CBD5E1',
        trackColor: '#BE185D',
        actorKind: 'magnifier',
      };
    case 'reveal_picture':
      return {
        emoji: '🎭',
        title: 'خشبة المسرح والستارة الملكية',
        actionLabel: '🎭 حرّك الكشاف',
        bgGradient: 'from-sky-50 via-indigo-50/40 to-rose-50/50',
        skyTop: '#E0F2FE',
        skyBottom: '#FFE4E6',
        groundFill: '#FDA4AF',
        trackColor: '#0284C7',
        actorKind: 'curtain',
      };
    case 'spin_wheel':
      return {
        emoji: '🎡',
        title: 'مسرح مهرجان عجلة الحظ المضيء',
        actionLabel: '✨ أضئ المهرجان',
        bgGradient: 'from-orange-50 via-amber-50/60 to-yellow-50',
        skyTop: '#FFEDD5',
        skyBottom: '#FEF3C7',
        groundFill: '#FDBA74',
        trackColor: '#EA580C',
        actorKind: 'carousel',
      };
    default:
      return {
        emoji: '🌟',
        title: 'ممشى البطل والنجوم الذهبية',
        actionLabel: '🌟 شجّع البطل',
        bgGradient: 'from-blue-50 via-sky-50/60 to-amber-50/50',
        skyTop: '#DBEAFE',
        skyBottom: '#FEF3C7',
        groundFill: '#93C5FD',
        trackColor: '#2563EB',
        actorKind: 'scholar',
      };
  }
}

/**
 * Rich, animated, full-scene SVG companion for EVERY game in "ألعابي" —
 * matching the Train stage's presence, station progress markers, interactive trigger button,
 * smooth forward movement on correct answers, and fixed-place shake on wrong answers.
 */
export const GameVisualStage: React.FC<GameVisualStageProps> = ({
  game,
  roundIdx,
  totalRounds,
  score,
  roundStatus,
  pulseEffect,
  revealedCount = 0,
  isSpinning = false,
}) => {
  const [isBoosting, setIsBoosting] = useState(false);

  const safeTotal = Math.max(1, totalRounds);
  const completedSteps = Math.min(safeTotal, Math.max(score, roundIdx));
  const actorPct = Math.min(92, Math.max(6, (completedSteps / safeTotal) * 84 + 6));
  const isWrong = roundStatus === 'wrong' || pulseEffect === 'loss';
  const isHappy = roundStatus === 'correct' || pulseEffect === 'applause' || isBoosting;

  const theme = resolveSceneTheme(game);

  const handleInteractiveBoost = () => {
    if (theme.actorKind === 'rocket' || theme.actorKind === 'ship') {
      sound.playTrainMove();
    } else if (theme.actorKind === 'carousel') {
      sound.playTick(1.1);
    } else {
      sound.playSnap();
    }
    setIsBoosting(true);
    window.setTimeout(() => setIsBoosting(false), 950);
  };

  const renderMovingActorSvg = () => {
    switch (theme.actorKind) {
      case 'balloon':
        return (
          <svg width="72" height="84" viewBox="0 0 72 84" className="drop-shadow-md">
            <ellipse cx="36" cy="28" rx="24" ry="26" fill="#9333EA" stroke="#FFFFFF" strokeWidth="2.5" />
            <path d="M21,28 Q36,4 51,28 Q36,52 21,28 Z" fill="#F59E0B" opacity="0.9" />
            <line x1="26" y1="52" x2="30" y2="64" stroke="#78350F" strokeWidth="2" />
            <line x1="46" y1="52" x2="42" y2="64" stroke="#78350F" strokeWidth="2" />
            <rect x="27" y="64" width="18" height="13" rx="3" fill="#B45309" stroke="#78350F" strokeWidth="2" />
          </svg>
        );
      case 'frog':
        return (
          <svg width="74" height="68" viewBox="0 0 74 68" className="drop-shadow-md">
            <ellipse cx="37" cy="56" rx="28" ry="8" fill="#10B981" stroke="#047857" strokeWidth="2" />
            <ellipse cx="37" cy="40" rx="18" ry="14" fill="#22C55E" stroke="#15803D" strokeWidth="2" />
            <circle cx="28" cy="24" r="7" fill="#FFFFFF" stroke="#15803D" strokeWidth="2" />
            <circle cx="46" cy="24" r="7" fill="#FFFFFF" stroke="#15803D" strokeWidth="2" />
            <circle cx="28" cy="24" r="3" fill="#0F172A" />
            <circle cx="46" cy="24" r="3" fill="#0F172A" />
            <path d="M28,42 Q37,49 46,42" fill="none" stroke="#14532D" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        );
      case 'rocket':
        return (
          <svg width="96" height="72" viewBox="0 0 96 72" className="drop-shadow-lg">
            <polygon
              points={isHappy || isBoosting ? '4,36 22,26 22,46' : '10,36 22,29 22,43'}
              fill="#F97316"
            />
            <polygon points="14,36 24,31 24,41" fill="#FDE047" />
            <path d="M24,22 L66,22 Q86,36 66,50 L24,50 Z" fill="#F8FAFC" stroke="#475569" strokeWidth="2" />
            <path d="M62,22 Q86,36 62,50 Z" fill="#EF4444" />
            <circle cx="48" cy="36" r="8" fill="#38BDF8" stroke="#0284C7" strokeWidth="2" />
            <polygon points="24,22 16,12 34,22" fill="#EF4444" />
            <polygon points="24,50 16,60 34,50" fill="#EF4444" />
          </svg>
        );
      case 'ship':
        return (
          <svg width="92" height="78" viewBox="0 0 92 78" className="drop-shadow-md">
            <rect x="44" y="10" width="4" height="44" fill="#78350F" />
            <path d="M48,14 L78,34 L48,46 Z" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
            <path d="M44,18 L18,38 L44,44 Z" fill="#FEF3C7" />
            <polygon points="44,8 60,13 44,18" fill="#DC2626" />
            <path d="M12,50 L80,50 L70,68 L22,68 Z" fill="#92400E" stroke="#451A03" strokeWidth="2" />
            <rect x="22" y="54" width="48" height="4" fill="#F59E0B" />
          </svg>
        );
      case 'crane':
        return (
          <svg width="86" height="82" viewBox="0 0 86 82" className="drop-shadow-md">
            <rect x="14" y="52" width="44" height="20" rx="5" fill="#F59E0B" stroke="#78350F" strokeWidth="2" />
            <rect x="40" y="34" width="18" height="18" rx="3" fill="#FEF3C7" stroke="#78350F" strokeWidth="2" />
            <path d="M22,52 L68,14 L76,20 L30,52 Z" fill="#D97706" />
            <line x1="72" y1="18" x2="72" y2="46" stroke="#334155" strokeWidth="2" />
            <rect x="62" y="46" width="20" height="20" rx="4" fill="#2563EB" stroke="#FFFFFF" strokeWidth="2" />
            <circle cx="24" cy="73" r="6" fill="#1E293B" />
            <circle cx="48" cy="73" r="6" fill="#1E293B" />
          </svg>
        );
      case 'bridge':
        return (
          <svg width="74" height="72" viewBox="0 0 74 72" className="drop-shadow-md">
            <rect x="15" y="18" width="44" height="38" rx="10" fill="#EC4899" stroke="#FFFFFF" strokeWidth="2.5" />
            <circle cx="59" cy="37" r="7" fill="#EC4899" />
            <circle cx="30" cy="34" r="3.5" fill="#FFFFFF" />
            <circle cx="44" cy="34" r="3.5" fill="#FFFFFF" />
            <path d="M29,44 Q37,50 45,44" fill="none" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        );
      case 'arrow':
        return (
          <svg width="88" height="62" viewBox="0 0 88 62" className="drop-shadow-md">
            <line x1="12" y1="31" x2="72" y2="31" stroke="#0F172A" strokeWidth="4" strokeLinecap="round" />
            <polygon points="72,22 86,31 72,40" fill="#DC2626" />
            <polygon points="8,23 22,31 8,39" fill="#F59E0B" />
            <circle cx="44" cy="31" r="14" fill="none" stroke="#DC2626" strokeWidth="3" strokeDasharray="4 4" />
          </svg>
        );
      case 'lantern':
        return (
          <svg width="64" height="78" viewBox="0 0 64 78" className="drop-shadow-lg">
            <line x1="32" y1="2" x2="32" y2="16" stroke="#FACC15" strokeWidth="3" />
            <polygon points="20,16 44,16 50,24 14,24" fill="#F59E0B" />
            <rect x="16" y="24" width="32" height="38" rx="8" fill="#FEF08A" stroke="#F59E0B" strokeWidth="3" />
            <circle cx="32" cy="43" r="9" fill="#FACC15" opacity="0.9" />
            <polygon points="14,62 50,62 42,72 22,72" fill="#B45309" />
          </svg>
        );
      case 'bulb':
        return (
          <svg width="64" height="74" viewBox="0 0 64 74" className="drop-shadow-md">
            <circle cx="32" cy="28" r="20" fill="#FACC15" stroke="#CA8A04" strokeWidth="2.5" />
            <path d="M26,28 L32,18 L38,28 L32,36 Z" fill="#FFFFFF" opacity="0.85" />
            <rect x="24" y="47" width="16" height="12" rx="3" fill="#475569" />
            <rect x="27" y="59" width="10" height="5" rx="2" fill="#94A3B8" />
          </svg>
        );
      case 'cart':
        return (
          <svg width="86" height="72" viewBox="0 0 86 72" className="drop-shadow-md">
            <circle cx="28" cy="24" r="10" fill="#EF4444" />
            <circle cx="46" cy="22" r="10" fill="#F59E0B" />
            <circle cx="60" cy="26" r="9" fill="#22C55E" />
            <path d="M12,28 L74,28 L66,54 L20,54 Z" fill="#D97706" stroke="#78350F" strokeWidth="2.5" />
            <rect x="8" y="24" width="70" height="7" rx="3" fill="#92400E" />
            <circle cx="28" cy="61" r="7" fill="#0F172A" stroke="#FFFFFF" strokeWidth="2" />
            <circle cx="58" cy="61" r="7" fill="#0F172A" stroke="#FFFFFF" strokeWidth="2" />
          </svg>
        );
      case 'magnifier':
        return (
          <svg width="74" height="74" viewBox="0 0 74 74" className="drop-shadow-md">
            <circle cx="30" cy="30" r="20" fill="#FDF2F8" stroke="#BE185D" strokeWidth="5" />
            <circle cx="30" cy="30" r="11" fill="#FBCFE8" opacity="0.7" />
            <line x1="44" y1="44" x2="64" y2="64" stroke="#0F172A" strokeWidth="7" strokeLinecap="round" />
          </svg>
        );
      case 'curtain':
        return (
          <svg width="88" height="72" viewBox="0 0 88 72" className="drop-shadow-md">
            <rect x="8" y="8" width="72" height="54" rx="8" fill="#0EA5E9" stroke="#0369A1" strokeWidth="2.5" />
            <path d="M8,8 L32,8 Q24,36 8,62 Z" fill="#BE123C" />
            <path d="M80,8 L56,8 Q64,36 80,62 Z" fill="#BE123C" />
            <circle cx="44" cy="34" r="12" fill="#FEF08A" />
            <text x="44" y="39" fontSize="14" fontWeight="900" textAnchor="middle" fill="#0F172A">
              {revealedCount}
            </text>
          </svg>
        );
      case 'carousel':
        return (
          <svg
            width="72"
            height="72"
            viewBox="0 0 72 72"
            className={`drop-shadow-md ${isSpinning ? 'animate-spin' : ''}`}
          >
            <circle cx="36" cy="36" r="28" fill="#F97316" stroke="#FFFFFF" strokeWidth="3" />
            <path d="M36,8 L36,64 M8,36 L64,36 M16,16 L56,56 M56,16 L16,56" stroke="#FEF08A" strokeWidth="2.5" />
            <circle cx="36" cy="36" r="9" fill="#0F172A" stroke="#FFFFFF" strokeWidth="2" />
          </svg>
        );
      case 'explorer':
        return (
          <svg width="74" height="74" viewBox="0 0 74 74" className="drop-shadow-md">
            <circle cx="37" cy="38" r="24" fill="#0284C7" stroke="#FFFFFF" strokeWidth="3" />
            <polygon points="37,16 44,38 37,60 30,38" fill="#FACC15" />
            <circle cx="37" cy="38" r="5" fill="#0F172A" />
          </svg>
        );
      default:
        return (
          <svg width="74" height="74" viewBox="0 0 74 74" className="drop-shadow-md">
            <polygon
              points="37,6 45,25 66,27 50,41 55,62 37,51 19,62 24,41 8,27 29,25"
              fill="#FACC15"
              stroke="#B45309"
              strokeWidth="2.5"
            />
            <circle cx="31" cy="33" r="2.5" fill="#0F172A" />
            <circle cx="43" cy="33" r="2.5" fill="#0F172A" />
            <path d="M31,41 Q37,46 43,41" fill="none" stroke="#0F172A" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        );
    }
  };

  return (
    <div
      dir="rtl"
      className={`rounded-3xl border p-4 sm:p-5 mb-5 shadow-xs overflow-hidden transition-all ${
        theme.isNight
          ? `bg-gradient-to-b ${theme.bgGradient} border-indigo-800 text-white`
          : isHappy
            ? 'bg-gradient-to-b from-emerald-50 to-white border-emerald-300'
            : isWrong
              ? 'bg-gradient-to-b from-rose-50 to-white border-rose-300'
              : `bg-gradient-to-b ${theme.bgGradient} border-slate-200`
      }`}
    >
      {/* Header Row with Action Button just like the Train */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2.5">
          <span className="text-xl" aria-hidden="true">
            {theme.emoji}
          </span>
          <div>
            <div className={`text-sm sm:text-base font-black ${theme.isNight ? 'text-white' : 'text-slate-900'}`}>
              {theme.title}
            </div>
            <div className={`text-xs font-bold tabular-nums ${theme.isNight ? 'text-indigo-200' : 'text-slate-600'}`}>
              التقدم: {completedSteps} من {safeTotal}
              {isWrong && ' · بقي ثابتاً في مكانه حتى الإجابة الصحيحة!'}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleInteractiveBoost}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-black text-xs sm:text-sm shadow-sm active:scale-95 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
            theme.isNight
              ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
              : 'bg-slate-900 hover:bg-slate-800 text-amber-300'
          }`}
        >
          <span>{theme.actionLabel}</span>
        </button>
      </div>

      {/* Rich Full-Width Illustrated SVG Stage */}
      <div
        dir="ltr"
        className={`relative w-full h-36 sm:h-40 rounded-2xl border overflow-hidden ${
          theme.isNight ? 'border-indigo-700/70' : 'border-slate-200/80'
        } ${isWrong ? 'animate-[shake_0.45s_ease-in-out]' : ''}`}
        style={{ background: `linear-gradient(to bottom, ${theme.skyTop}, ${theme.skyBottom})` }}
      >
        {/* Background Scenery */}
        <svg
          viewBox="0 0 800 160"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          {theme.isNight ? (
            <g fill="#FEF08A" opacity="0.85">
              <circle cx="80" cy="24" r="2.5" />
              <circle cx="190" cy="36" r="2" />
              <circle cx="310" cy="18" r="3" />
              <circle cx="440" cy="32" r="2" />
              <circle cx="590" cy="22" r="2.5" />
              <circle cx="710" cy="38" r="3" />
              <circle cx="745" cy="28" r="14" fill="#FDE047" opacity="0.9" />
            </g>
          ) : (
            <g>
              <circle cx="730" cy="32" r="16" fill="#FBBF24" opacity="0.9" />
              <g fill="#FFFFFF" opacity="0.8">
                <ellipse cx="130" cy="30" rx="28" ry="11" />
                <ellipse cx="420" cy="24" rx="34" ry="12" />
                <ellipse cx="620" cy="34" rx="24" ry="10" />
              </g>
            </g>
          )}

          {/* Soft Landscape Hills / Horizon */}
          <path
            d="M0,124 Q180,82 380,118 T760,112 L800,110 L800,160 L0,160 Z"
            fill={theme.groundFill}
            opacity="0.55"
          />
          <rect x="0" y="132" width="800" height="28" fill={theme.groundFill} opacity="0.85" />
          {/* Milestone Pathway */}
          <line
            x1="36"
            y1="136"
            x2="764"
            y2="136"
            stroke={theme.trackColor}
            strokeWidth="5"
            strokeDasharray="10 8"
            strokeLinecap="round"
            opacity="0.7"
          />
        </svg>

        {/* Station Checkpoints 1..N */}
        {Array.from({ length: Math.min(12, safeTotal) }).map((_, idx) => {
          const totalMarkers = Math.min(12, safeTotal);
          const stPct = ((idx + 1) / totalMarkers) * 84 + 6;
          const isCleared = idx < completedSteps;
          const isCurrent = idx === completedSteps;
          return (
            <div
              key={idx}
              style={{ left: `${stPct}%`, transform: 'translateX(-50%)' }}
              className="absolute bottom-3 z-10 flex flex-col items-center"
            >
              <div
                className={`w-7 h-7 rounded-full border-2 flex items-center justify-center text-xs font-black shadow-xs transition-all tabular-nums ${
                  isCleared
                    ? 'bg-emerald-600 border-white text-white scale-105'
                    : isCurrent
                      ? 'bg-amber-400 border-slate-900 text-slate-950 scale-110 shadow-md'
                      : 'bg-white border-slate-300 text-slate-600'
                }`}
              >
                {isCleared ? '★' : idx + 1}
              </div>
            </div>
          );
        })}

        {/* Animated Moving Actor */}
        <div
          style={{
            left: `${actorPct}%`,
            transform: `translateX(-50%) ${isHappy ? 'translateY(-10px) scale(1.06)' : ''}`,
          }}
          className="absolute bottom-9 z-20 transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
        >
          {renderMovingActorSvg()}
        </div>
      </div>
    </div>
  );
};
