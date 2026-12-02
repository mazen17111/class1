import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Dices,
  Edit3,
  Gift,
  Maximize2,
  Minimize2,
  RotateCcw,
  Sparkles,
  Trophy,
  Undo2,
  Volume2,
  XCircle,
} from 'lucide-react';
import { ClassroomGame, EditableGameItem } from '../types';
import { sound } from '../utils/audio';
import { GameSoundControlsBar } from './GameSoundControlsBar';
import { GameVisualStage, TrainVisualStage } from './GameVisualStage';
import { FlexibleItemChallenge } from './FlexibleItemChallenge';

interface GamePlayEnginesProps {
  game: ClassroomGame;
  onEditGame: () => void;
  onBack: () => void;
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function stripTashkeel(text: string): string {
  return text.replace(/[\u064B-\u065F\u0670]/g, '').trim();
}

const PAIR_BADGE_COLORS = [
  '#2563EB',
  '#059669',
  '#D97706',
  '#7C3AED',
  '#DB2777',
  '#0891B2',
  '#DC2626',
  '#4F46E5',
];

export const GamePlayEngines: React.FC<GamePlayEnginesProps> = ({
  game,
  onEditGame,
  onBack,
}) => {
  const items = game.items || [];
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [phase, setPhase] = useState<'playing' | 'summary'>('playing');
  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [roundStatus, setRoundStatus] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [restartSeed, setRestartSeed] = useState(0);

  // Memory match state
  const [memoryCards, setMemoryCards] = useState<
    { uid: string; pairId: string; kind: 'image' | 'text'; text: string; image?: string }[]
  >([]);
  const [flippedUids, setFlippedUids] = useState<string[]>([]);
  const [matchedPairIds, setMatchedPairIds] = useState<string[]>([]);

  // Connect pairs state
  const [leftList, setLeftList] = useState<EditableGameItem[]>([]);
  const [rightList, setRightList] = useState<EditableGameItem[]>([]);
  const [activeLeftId, setActiveLeftId] = useState<string | null>(null);
  const [matchedConnectIds, setMatchedConnectIds] = useState<string[]>([]);
  const [wrongConnectPair, setWrongConnectPair] = useState<string | null>(null);

  // Spin wheel state
  const [wheelAngle, setWheelAngle] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [activeWheelItemIdx, setActiveWheelItemIdx] = useState<number | null>(null);
  const [completedWheelIds, setCompletedWheelIds] = useState<Record<string, boolean>>({});

  // Word scramble & sequence order state
  const [shuffledTiles, setShuffledTiles] = useState<{ id: string; text: string }[]>([]);
  const [pickedTileIds, setPickedTileIds] = useState<string[]>([]);

  // Whack correct state
  const [caughtIds, setCaughtIds] = useState<string[]>([]);
  const [wrongWhackId, setWrongWhackId] = useState<string | null>(null);

  // Mystery boxes state
  const [openedBoxes, setOpenedBoxes] = useState<Record<string, boolean>>({});
  const [activeBoxItem, setActiveBoxItem] = useState<EditableGameItem | null>(null);

  // Board race state
  const [raceDiceRolling, setRaceDiceRolling] = useState(false);
  const [lastDiceFace, setLastDiceFace] = useState<number>(1);
  const [raceQuestionVisible, setRaceQuestionVisible] = useState(false);

  // Reveal picture state
  const [revealedTileIndices, setRevealedTileIndices] = useState<number[]>([]);

  // Teacher sound pulse reaction & train interactive state
  const isTrainGame =
    game.id === 'game_true_false_train' ||
    game.id === 'game_sentence_train' ||
    game.title.includes('قطار');
  const [pulseEffect, setPulseEffect] = useState<'applause' | 'loss' | null>(null);
  const [trainAwaitingMove, setTrainAwaitingMove] = useState<boolean>(isTrainGame);
  const [isTrainMoving, setIsTrainMoving] = useState<boolean>(false);
  const [trainWrongShake, setTrainWrongShake] = useState<boolean>(false);

  const timersRef = useRef<number[]>([]);
  const registerTimer = (id: number) => {
    timersRef.current.push(id);
  };
  const clearAllTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    sound.stopWheelSpin();
  };

  useEffect(() => {
    return () => clearAllTimers();
  }, []);

  const triggerPulse = (kind: 'applause' | 'loss') => {
    setPulseEffect(kind);
    const t = window.setTimeout(() => {
      setPulseEffect((cur) => (cur === kind ? null : cur));
    }, 1100);
    registerTimer(t);
  };

  // Initialize / Reset per game or restartSeed
  useEffect(() => {
    clearAllTimers();
    setPhase('playing');
    setRoundIdx(0);
    setScore(0);
    setAttempts(0);
    setSelectedIdx(null);
    setRoundStatus('idle');
    setFlippedUids([]);
    setMatchedPairIds([]);
    setActiveLeftId(null);
    setMatchedConnectIds([]);
    setWrongConnectPair(null);
    setIsSpinning(false);
    setActiveWheelItemIdx(null);
    setCompletedWheelIds({});
    setPickedTileIds([]);
    setCaughtIds([]);
    setWrongWhackId(null);
    setOpenedBoxes({});
    setActiveBoxItem(null);
    setRaceDiceRolling(false);
    setRaceQuestionVisible(false);
    setRevealedTileIndices([]);
    setPulseEffect(null);
    setTrainAwaitingMove(isTrainGame);
    setIsTrainMoving(false);
    setTrainWrongShake(false);

    if (game.engine === 'memory_match') {
      const deck: {
        uid: string;
        pairId: string;
        kind: 'image' | 'text';
        text: string;
        image?: string;
      }[] = [];
      items.slice(0, 8).forEach((it) => {
        const labelText = it.displayWord?.trim() || it.prompt;
        deck.push({
          uid: `${it.id}_img`,
          pairId: it.id,
          kind: 'image',
          text: labelText,
          image: it.image,
        });
        deck.push({
          uid: `${it.id}_txt`,
          pairId: it.id,
          kind: 'text',
          text: labelText,
        });
      });
      setMemoryCards(shuffleArray(deck));
    } else if (game.engine === 'connect_pairs') {
      setLeftList([...items]);
      setRightList(shuffleArray(items));
    }
  }, [game.id, game.engine, isTrainGame, restartSeed, items.length]);

  // Setup per-round tiles for word_scramble & sequence_order, and lock train at station start
  useEffect(() => {
    const current = items[roundIdx];
    if (!current) return;
    setSelectedIdx(null);
    setRoundStatus('idle');
    setPickedTileIds([]);
    setRevealedTileIndices([]);
    setTrainAwaitingMove(isTrainGame);
    setIsTrainMoving(false);
    setTrainWrongShake(false);

    if (game.engine === 'word_scramble') {
      const clean = stripTashkeel(current.displayWord || current.prompt).replace(/\s+/g, '');
      const chars = Array.from(clean);
      let tiles = chars.map((ch, idx) => ({ id: `${current.id}_c_${idx}`, text: ch }));
      if (tiles.length > 1) {
        tiles = shuffleArray(tiles);
      }
      setShuffledTiles(tiles);
    } else if (game.engine === 'sequence_order') {
      const wordsArr =
        current.orderItems && current.orderItems.length > 0
          ? current.orderItems
          : current.options || [];
      let tiles = wordsArr.map((w, idx) => ({ id: `${current.id}_w_${idx}`, text: w }));
      if (tiles.length > 1) {
        tiles = shuffleArray(tiles);
      }
      setShuffledTiles(tiles);
    }
  }, [roundIdx, game.engine, isTrainGame, restartSeed, items]);

  const finishGame = () => {
    sound.playVictory();
    setPhase('summary');
    try {
      confetti({ particleCount: 90, spread: 80, origin: { y: 0.6 } });
    } catch {
      // ignore
    }
  };

  const handleRestart = () => {
    sound.playClick();
    setRestartSeed((s) => s + 1);
  };

  const handleMoveTrain = () => {
    if (!trainAwaitingMove || isTrainMoving) return;
    setIsTrainMoving(true);
    setTrainWrongShake(false);
    setRoundStatus('idle');
    const t = window.setTimeout(() => {
      setIsTrainMoving(false);
      setTrainAwaitingMove(false);
      sound.playSnap();
    }, 950);
    registerTimer(t);
  };

  const advanceRound = (delayMs = 950) => {
    const t = window.setTimeout(() => {
      if (roundIdx + 1 >= items.length) {
        finishGame();
      } else {
        setRoundIdx((r) => r + 1);
      }
    }, delayMs);
    registerTimer(t);
  };

  const handleFlexibleRoundSolved = () => {
    setAttempts((a) => a + 1);
    setRoundStatus('correct');
    setTrainWrongShake(false);
    setScore((s) => s + 1);
    if (game.engine === 'reveal_picture') {
      setRevealedTileIndices([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    }
    if (game.engine === 'board_race') {
      const t = window.setTimeout(() => {
        setRaceQuestionVisible(false);
        if (roundIdx + 1 >= items.length) {
          finishGame();
        } else {
          setRoundIdx((r) => r + 1);
        }
      }, 1050);
      registerTimer(t);
    } else {
      advanceRound(1000);
    }
  };

  const handleFlexibleRoundWrong = () => {
    setAttempts((a) => a + 1);
    if (isTrainGame) {
      sound.playLoss();
      setTrainWrongShake(true);
      const shakeT = window.setTimeout(() => setTrainWrongShake(false), 650);
      registerTimer(shakeT);
    } else {
      sound.playError();
    }
    setRoundStatus('wrong');
  };

  const currentItem = items[roundIdx];

  // Empty guard if teacher deleted all items
  if (items.length === 0) {
    return (
      <div className="min-h-[75vh] bg-slate-50 flex flex-col items-center justify-center p-6 text-center" dir="rtl">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-8 max-w-md w-full space-y-4">
          <h2 className="text-xl font-black text-slate-900">لا توجد عناصر في هذه اللعبة بعد</h2>
          <p className="text-sm font-medium text-slate-500">
            اضغط على زر «تعديل اللعبة» لإضافة الأسئلة والصور والاختيارات.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onBack}
              className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-800 font-black text-sm cursor-pointer"
            >
              رجوع
            </button>
            <button
              type="button"
              onClick={onEditGame}
              className="px-5 py-2.5 rounded-xl bg-slate-900 text-amber-300 font-black text-sm cursor-pointer"
            >
              تعديل اللعبة
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Standard choice handler (mcq, fill_blank, odd_one_out, board_race)
  const handlePickOption = (idx: number) => {
    if (!currentItem || roundStatus === 'correct') return;
    setSelectedIdx(idx);
    setAttempts((a) => a + 1);
    const rightIdx = currentItem.correctIndex ?? 0;
    if (idx === rightIdx) {
      sound.playSuccess();
      setRoundStatus('correct');
      setScore((s) => s + 1);
      if (game.engine === 'reveal_picture') {
        setRevealedTileIndices([0, 1, 2, 3, 4, 5, 6, 7, 8]);
      }
      if (game.engine === 'board_race') {
        const t = window.setTimeout(() => {
          setRaceQuestionVisible(false);
          if (roundIdx + 1 >= items.length) {
            finishGame();
          } else {
            setRoundIdx((r) => r + 1);
          }
        }, 1050);
        registerTimer(t);
      } else {
        advanceRound(1000);
      }
    } else {
      sound.playError();
      setRoundStatus('wrong');
    }
  };

  // True/False handler
  const handlePickTrueFalse = (choice: boolean) => {
    if (!currentItem || roundStatus === 'correct') return;
    if (isTrainGame && trainAwaitingMove) return;
    setAttempts((a) => a + 1);
    setSelectedIdx(choice ? 1 : 0);
    if (Boolean(currentItem.isCorrect) === choice) {
      sound.playSuccess();
      setRoundStatus('correct');
      setTrainWrongShake(false);
      setScore((s) => s + 1);
      advanceRound(1100);
    } else {
      if (isTrainGame) {
        sound.playLoss();
        setTrainWrongShake(true);
        const t = window.setTimeout(() => setTrainWrongShake(false), 650);
        registerTimer(t);
      } else {
        sound.playError();
      }
      setRoundStatus('wrong');
    }
  };

  // Memory card flip handler
  const handleFlipMemoryCard = (uid: string) => {
    const card = memoryCards.find((c) => c.uid === uid);
    if (!card) return;
    if (matchedPairIds.includes(card.pairId) || flippedUids.includes(uid) || flippedUids.length >= 2) {
      return;
    }
    sound.playClick();
    const nextFlipped = [...flippedUids, uid];
    setFlippedUids(nextFlipped);

    if (nextFlipped.length === 2) {
      setAttempts((a) => a + 1);
      const first = memoryCards.find((c) => c.uid === nextFlipped[0]);
      const second = card;
      if (first && first.pairId === second.pairId) {
        sound.playSuccess();
        const nextMatched = [...matchedPairIds, first.pairId];
        setMatchedPairIds(nextMatched);
        setScore((s) => s + 1);
        const t = window.setTimeout(() => {
          setFlippedUids([]);
          if (nextMatched.length >= Math.min(8, items.length)) {
            finishGame();
          }
        }, 550);
        registerTimer(t);
      } else {
        const t = window.setTimeout(() => {
          sound.playError();
          setFlippedUids([]);
        }, 850);
        registerTimer(t);
      }
    }
  };

  // Connect pairs handler
  const handlePickRightPair = (rightItem: EditableGameItem) => {
    if (!activeLeftId || matchedConnectIds.includes(rightItem.id)) return;
    setAttempts((a) => a + 1);
    if (activeLeftId === rightItem.id) {
      sound.playSuccess();
      const nextMatched = [...matchedConnectIds, rightItem.id];
      setMatchedConnectIds(nextMatched);
      setScore((s) => s + 1);
      setActiveLeftId(null);
      if (nextMatched.length >= items.length) {
        const t = window.setTimeout(() => finishGame(), 700);
        registerTimer(t);
      }
    } else {
      sound.playError();
      setWrongConnectPair(rightItem.id);
      const t = window.setTimeout(() => setWrongConnectPair(null), 500);
      registerTimer(t);
    }
  };

  // Spin Wheel handler
  const handleSpinWheel = () => {
    if (isSpinning || items.length === 0) return;
    sound.playWheelSpin(3200);
    setIsSpinning(true);
    setActiveWheelItemIdx(null);
    setSelectedIdx(null);
    setRoundStatus('idle');

    // Choose next uncompleted slice if available, otherwise random
    const uncompleted = items
      .map((it, i) => ({ id: it.id, i }))
      .filter((x) => !completedWheelIds[x.id]);
    const pick =
      uncompleted.length > 0
        ? uncompleted[Math.floor(Math.random() * uncompleted.length)].i
        : Math.floor(Math.random() * items.length);

    const sliceDeg = 360 / items.length;
    // Slice center in SVG starts at top (0 deg) going clockwise; rotating wheel clockwise puts slice i at top if angle mod 360 == 360 - (i + 0.5) * sliceDeg
    const targetMod = (360 - (pick + 0.5) * sliceDeg + 360) % 360;
    const currentMod = ((wheelAngle % 360) + 360) % 360;
    const delta = (targetMod - currentMod + 360) % 360;
    const extraSpins = 4 * 360;
    const nextAngle = wheelAngle + extraSpins + delta;

    setWheelAngle(nextAngle);
    const t = window.setTimeout(() => {
      sound.stopWheelSpin();
      setIsSpinning(false);
      setActiveWheelItemIdx(pick);
      sound.playSuccess();
    }, 3250);
    registerTimer(t);
  };

  // Word scramble / sequence order tile pick
  const handlePickOrderedTile = (tile: { id: string; text: string }) => {
    if (!currentItem || pickedTileIds.includes(tile.id) || roundStatus === 'correct') return;
    sound.playSnap();
    const nextPicked = [...pickedTileIds, tile.id];
    setPickedTileIds(nextPicked);

    const targetArray =
      game.engine === 'word_scramble'
        ? Array.from(stripTashkeel(currentItem.displayWord || currentItem.prompt).replace(/\s+/g, ''))
        : currentItem.orderItems && currentItem.orderItems.length > 0
          ? currentItem.orderItems
          : currentItem.options || [];

    if (nextPicked.length === targetArray.length) {
      setAttempts((a) => a + 1);
      const assembled = nextPicked
        .map((id) => shuffledTiles.find((t) => t.id === id)?.text || '')
        .join('');
      const expected = targetArray.join('');

      if (assembled === expected) {
        sound.playSuccess();
        setRoundStatus('correct');
        setTrainWrongShake(false);
        setScore((s) => s + 1);
        advanceRound(1150);
      } else {
        if (isTrainGame) {
          sound.playLoss();
          setTrainWrongShake(true);
          const shakeT = window.setTimeout(() => setTrainWrongShake(false), 650);
          registerTimer(shakeT);
        } else {
          sound.playError();
        }
        setRoundStatus('wrong');
        const t = window.setTimeout(() => {
          setPickedTileIds([]);
          setRoundStatus('idle');
        }, 950);
        registerTimer(t);
      }
    }
  };

  // Whack correct handler
  const handleWhackItem = (item: EditableGameItem) => {
    if (caughtIds.includes(item.id)) return;
    setAttempts((a) => a + 1);
    if (item.isCorrect) {
      sound.playSuccess();
      const nextCaught = [...caughtIds, item.id];
      setCaughtIds(nextCaught);
      setScore((s) => s + 1);
      const totalTargets = items.filter((i) => i.isCorrect).length;
      if (nextCaught.length >= Math.max(1, totalTargets)) {
        const t = window.setTimeout(() => finishGame(), 700);
        registerTimer(t);
      }
    } else {
      sound.playError();
      setWrongWhackId(item.id);
      const t = window.setTimeout(() => setWrongWhackId(null), 500);
      registerTimer(t);
    }
  };

  // Category sort handler
  const handleSortBasket = (basketIdx: number) => {
    if (!currentItem || roundStatus === 'correct') return;
    setAttempts((a) => a + 1);
    setSelectedIdx(basketIdx);
    if ((currentItem.correctIndex ?? 0) === basketIdx) {
      sound.playSuccess();
      setRoundStatus('correct');
      setScore((s) => s + 1);
      advanceRound(850);
    } else {
      sound.playError();
      setRoundStatus('wrong');
    }
  };

  // Roll dice for Board Race
  const handleRollDice = () => {
    if (raceDiceRolling || raceQuestionVisible) return;
    sound.playDiceRoll();
    setRaceDiceRolling(true);
    setLastDiceFace(Math.floor(Math.random() * 6) + 1);
    const t = window.setTimeout(() => {
      setRaceDiceRolling(false);
      setRaceQuestionVisible(true);
      sound.playSnap();
    }, 650);
    registerTimer(t);
  };

  const containerClass = isFullscreen
    ? 'fixed inset-0 z-[9999] bg-slate-50 overflow-y-auto flex flex-col'
    : 'min-h-[82vh] bg-slate-50 flex flex-col';

  return (
    <div className={containerClass} dir="rtl">
      {/* Header Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 py-3">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onBack();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-black text-xs sm:text-sm cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>ألعابي</span>
            </button>
            <div>
              <h1 className="text-lg sm:text-xl font-black text-slate-900">{game.title}</h1>
              <p className="text-xs font-medium text-slate-500 hidden sm:block">
                {game.categoryLabel} · {items.length} عناصر
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 font-black text-xs sm:text-sm tabular-nums">
              النقاط: {score} ⭐
            </div>

            <button
              type="button"
              onClick={handleRestart}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>إعادة اللعب</span>
            </button>

            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onEditGame();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-xs cursor-pointer"
            >
              <Edit3 className="w-4 h-4" />
              <span>تعديل اللعبة</span>
            </button>

            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setIsFullscreen((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black text-xs cursor-pointer"
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="w-4 h-4" />
                  <span>تصغير</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-4 h-4" />
                  <span>تكبير الشاشة</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Play Stage */}
      <div className="flex-1 max-w-5xl w-full mx-auto px-4 py-6 flex flex-col justify-center">
        {phase === 'summary' ? (
          <div className="bg-white rounded-3xl border border-slate-200 shadow-lg p-8 sm:p-10 text-center max-w-lg mx-auto w-full space-y-5">
            <div className="w-20 h-20 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto shadow-sm">
              <Trophy className="w-11 h-11" />
            </div>
            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
                أحسنتم يا أبطال! 🌟
              </h2>
              <p className="text-sm font-medium text-slate-600 mt-1">
                أتممتم لعبة «{game.title}» بنجاح
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 bg-slate-50 rounded-2xl p-4 border border-slate-200">
              <div>
                <div className="text-xs font-bold text-slate-500">النقاط المحققة</div>
                <div className="text-2xl font-black text-emerald-700 tabular-nums mt-0.5">
                  {score}
                </div>
              </div>
              <div>
                <div className="text-xs font-bold text-slate-500">المحاولات</div>
                <div className="text-2xl font-black text-slate-900 tabular-nums mt-0.5">
                  {Math.max(score, attempts)}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleRestart}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-black text-sm cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>إعادة اللعب</span>
              </button>
              <button
                type="button"
                onClick={onEditGame}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 font-black text-sm cursor-pointer"
              >
                <Edit3 className="w-4 h-4" />
                <span>تعديل الأسئلة والصور</span>
              </button>
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-black text-sm cursor-pointer"
              >
                <span>العودة للألعاب</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Applause + Sad/Loss Sound Buttons Always Above Every Challenge */}
            <GameSoundControlsBar onPulse={triggerPulse} />

            {/* 1. MCQ / FILL_BLANK / ODD_ONE_OUT */}
            {(game.engine === 'mcq' ||
              game.engine === 'fill_blank' ||
              game.engine === 'odd_one_out') &&
              currentItem && (
                <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
                  <GameVisualStage
                    game={game}
                    roundIdx={roundIdx}
                    totalRounds={items.length}
                    score={score}
                    roundStatus={roundStatus}
                    pulseEffect={pulseEffect}
                  />

                  <div className="flex items-center justify-between text-xs font-black text-slate-500">
                    <span className="tabular-nums">
                      السؤال {roundIdx + 1} من {items.length}
                    </span>
                    <div className="w-44 h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full transition-all duration-300 rounded-full"
                        style={{
                          width: `${((roundIdx + 1) / items.length) * 100}%`,
                          backgroundColor: game.accentColor,
                        }}
                      />
                    </div>
                  </div>

                  {currentItem.customMode && currentItem.customMode !== 'default' ? (
                    <FlexibleItemChallenge
                      item={currentItem}
                      mode={currentItem.customMode}
                      onSolved={handleFlexibleRoundSolved}
                      onWrong={handleFlexibleRoundWrong}
                      accentColor={game.accentColor}
                    />
                  ) : (
                    <>
                      <div className="flex flex-col items-center text-center space-y-4">
                        {currentItem.image && (
                          <img
                            src={currentItem.image}
                            alt={currentItem.prompt}
                            referrerPolicy="no-referrer"
                            className="w-40 h-40 sm:w-48 sm:h-48 rounded-2xl object-cover border border-slate-200 shadow-xs bg-slate-50"
                          />
                        )}
                        {currentItem.displayWord && (
                          <div className="flex items-center justify-center gap-2">
                            <span className="px-4 py-1.5 rounded-xl bg-amber-50 border border-amber-300 text-slate-900 font-black text-2xl">
                              {currentItem.displayWord}
                            </span>
                            <button
                              type="button"
                              onClick={() => sound.speakArabic(currentItem.displayWord || '')}
                              className="w-9 h-9 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-900 flex items-center justify-center cursor-pointer"
                              title="استمع للنطق"
                            >
                              <Volume2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                        <h2 className="text-2xl sm:text-3xl font-black text-slate-900 leading-snug">
                          {currentItem.prompt}
                        </h2>
                        {currentItem.subPrompt && roundStatus === 'idle' && (
                          <p className="text-sm font-bold text-slate-500">{currentItem.subPrompt}</p>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-w-2xl mx-auto">
                        {(currentItem.options || []).map((opt, idx) => {
                          const isPicked = selectedIdx === idx;
                          const isRight = (currentItem.correctIndex ?? 0) === idx;
                          let cls =
                            'border-slate-200 bg-slate-50 hover:border-slate-900 hover:bg-white text-slate-900';
                          if (roundStatus !== 'idle') {
                            if (roundStatus === 'correct' && isRight) {
                              cls = 'border-emerald-600 bg-emerald-50 text-emerald-900';
                            } else if (isPicked && !isRight) {
                              cls = 'border-rose-500 bg-rose-50 text-rose-900';
                            }
                          }
                          return (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => handlePickOption(idx)}
                              className={`min-h-[60px] px-5 py-4 rounded-2xl border-2 font-black text-lg sm:text-xl transition-all flex items-center justify-between gap-2 cursor-pointer active:scale-[0.98] ${cls}`}
                            >
                              <span>{opt}</span>
                              {roundStatus === 'correct' && isRight && (
                                <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
                              )}
                              {roundStatus !== 'idle' && isPicked && !isRight && (
                                <XCircle className="w-6 h-6 text-rose-600 shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {roundStatus === 'correct' && currentItem.subPrompt && (
                        <div className="max-w-xl mx-auto rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-center text-emerald-900 font-black text-sm">
                          {currentItem.subPrompt}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

            {/* 2. TRUE / FALSE (WITH INTERACTIVE STOP-AND-MOVE TRAIN) */}
            {game.engine === 'true_false' && currentItem && (
              <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
                {isTrainGame ? (
                  <TrainVisualStage
                    totalStations={items.length}
                    completedStations={roundIdx}
                    isMoving={isTrainMoving}
                    hasStayedFixedWrong={trainWrongShake || roundStatus === 'wrong'}
                    awaitingMove={trainAwaitingMove}
                    stationTitle={game.title}
                    onMoveTrain={handleMoveTrain}
                  />
                ) : (
                  <GameVisualStage
                    game={game}
                    roundIdx={roundIdx}
                    totalRounds={items.length}
                    score={score}
                    roundStatus={roundStatus}
                    pulseEffect={pulseEffect}
                  />
                )}

                {isTrainGame && trainAwaitingMove ? (
                  <div className="rounded-3xl bg-slate-50 border-2 border-dashed border-slate-300 p-8 text-center space-y-4">
                    <div className="text-4xl">🚂</div>
                    <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                      المحطة {roundIdx + 1} من {items.length} جاهزة!
                    </h2>
                    <p className="text-sm font-bold text-slate-600">
                      اضغط زر «تحرك» ليتحرك القطار ويتوقف عند المحطة ويكشف السؤال للطلاب
                    </p>
                    <button
                      type="button"
                      disabled={isTrainMoving}
                      onClick={() => {
                        sound.playTrainMove();
                        handleMoveTrain();
                      }}
                      className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-base shadow-md active:scale-95 transition-all cursor-pointer disabled:opacity-60"
                    >
                      <span>🚂</span>
                      <span>{isTrainMoving ? 'القطار يتحرك...' : 'تحرك الآن'}</span>
                    </button>
                  </div>
                ) : currentItem.customMode && currentItem.customMode !== 'default' ? (
                  <FlexibleItemChallenge
                    item={currentItem}
                    mode={currentItem.customMode}
                    onSolved={handleFlexibleRoundSolved}
                    onWrong={handleFlexibleRoundWrong}
                    accentColor={game.accentColor}
                    trainWrongHint={isTrainGame}
                  />
                ) : (
                  <>
                    <div className="text-center space-y-4">
                      {currentItem.image && (
                        <img
                          src={currentItem.image}
                          alt={currentItem.prompt}
                          referrerPolicy="no-referrer"
                          className="w-40 h-40 mx-auto rounded-2xl object-cover border border-slate-200 shadow-xs"
                        />
                      )}
                      {currentItem.displayWord && (
                        <div className="flex items-center justify-center gap-2">
                          <span className="px-4 py-1.5 rounded-xl bg-amber-50 border border-amber-300 text-slate-900 font-black text-2xl">
                            {currentItem.displayWord}
                          </span>
                          <button
                            type="button"
                            onClick={() => sound.speakArabic(currentItem.displayWord || '')}
                            className="w-9 h-9 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-900 flex items-center justify-center cursor-pointer"
                          >
                            <Volume2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                      <h2 className="text-2xl sm:text-3xl font-black text-slate-900 leading-relaxed">
                        {currentItem.prompt}
                      </h2>
                    </div>

                    <div className="grid grid-cols-2 gap-4 max-w-xl mx-auto">
                      <button
                        type="button"
                        onClick={() => handlePickTrueFalse(true)}
                        className={`py-5 rounded-2xl border-2 font-black text-xl sm:text-2xl flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-95 ${
                          roundStatus === 'correct' && currentItem.isCorrect
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : selectedIdx === 1 && roundStatus === 'wrong'
                              ? 'bg-rose-100 border-rose-500 text-rose-900'
                              : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-900'
                        }`}
                      >
                        <CheckCircle2 className="w-7 h-7" />
                        <span>صح</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handlePickTrueFalse(false)}
                        className={`py-5 rounded-2xl border-2 font-black text-xl sm:text-2xl flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-95 ${
                          roundStatus === 'correct' && !currentItem.isCorrect
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : selectedIdx === 0 && roundStatus === 'wrong'
                              ? 'bg-rose-100 border-rose-500 text-rose-900'
                              : 'bg-rose-50 hover:bg-rose-100 border-rose-300 text-rose-900'
                        }`}
                      >
                        <XCircle className="w-7 h-7" />
                        <span>خطأ</span>
                      </button>
                    </div>

                    {isTrainGame && roundStatus === 'wrong' && (
                      <div className="max-w-xl mx-auto rounded-2xl bg-rose-50 border border-rose-300 px-4 py-3 text-center text-rose-900 font-black text-sm">
                        إجابة خاطئة — القطار ثابت في مكانه ولن يتحرك حتى تجيب إجابة صحيحة!
                      </div>
                    )}

                    {roundStatus === 'correct' && currentItem.subPrompt && (
                      <div className="max-w-xl mx-auto rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-center text-emerald-900 font-black text-sm">
                        {currentItem.subPrompt}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* 3. MEMORY MATCH */}
            {game.engine === 'memory_match' && (
              <div className="space-y-4">
                <GameVisualStage
                  game={game}
                  roundIdx={matchedPairIds.length}
                  totalRounds={Math.min(8, items.length)}
                  score={matchedPairIds.length}
                  roundStatus={matchedPairIds.length > 0 ? 'correct' : 'idle'}
                  pulseEffect={pulseEffect}
                />
                <div className="flex items-center justify-between bg-white rounded-2xl border border-slate-200 px-4 py-3 text-xs sm:text-sm font-black text-slate-700">
                  <span>اقلب كل بطاقتين متطابقتين (الصورة + الكلمة)</span>
                  <span className="tabular-nums text-emerald-700">
                    المتطابق: {matchedPairIds.length} / {Math.min(8, items.length)}
                  </span>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 sm:gap-4">
                  {memoryCards.map((card, idx) => {
                    const isMatched = matchedPairIds.includes(card.pairId);
                    const isFlipped = isMatched || flippedUids.includes(card.uid);
                    return (
                      <button
                        key={card.uid}
                        type="button"
                        onClick={() => handleFlipMemoryCard(card.uid)}
                        className={`h-32 sm:h-40 rounded-2xl border-2 transition-all flex items-center justify-center p-3 cursor-pointer ${
                          isMatched
                            ? 'border-emerald-500 bg-emerald-50 shadow-xs'
                            : isFlipped
                              ? 'border-slate-900 bg-white shadow-md'
                              : 'border-slate-700 bg-slate-900 text-amber-300 hover:bg-slate-800 shadow-sm'
                        }`}
                      >
                        {isFlipped ? (
                          card.kind === 'image' && card.image ? (
                            <img
                              src={card.image}
                              alt={card.text}
                              className="w-full h-full object-contain rounded-xl"
                            />
                          ) : (
                            <span className="text-lg sm:text-2xl font-black text-slate-900 text-center">
                              {card.text}
                            </span>
                          )
                        ) : (
                          <span className="text-2xl sm:text-3xl font-black tabular-nums">
                            {idx + 1}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 4. CONNECT PAIRS */}
            {game.engine === 'connect_pairs' && (
              <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-7 space-y-5">
                <GameVisualStage
                  game={game}
                  roundIdx={matchedConnectIds.length}
                  totalRounds={items.length}
                  score={matchedConnectIds.length}
                  roundStatus={wrongConnectPair ? 'wrong' : matchedConnectIds.length > 0 ? 'correct' : 'idle'}
                  pulseEffect={pulseEffect}
                />
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h2 className="text-lg sm:text-xl font-black text-slate-900">
                    اختر بطاقة من العمود الأيمن ثم صلها بما يطابقها في العمود الأيسر
                  </h2>
                  <span className="text-xs font-black text-emerald-700 tabular-nums">
                    المكتمل: {matchedConnectIds.length} / {items.length}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Right Column (Prompts / Words) */}
                  <div className="space-y-3">
                    <div className="text-xs font-black text-slate-500">١. اختر البطاقة:</div>
                    {rightList.map((it) => {
                      const matchIdx = matchedConnectIds.indexOf(it.id);
                      const isMatched = matchIdx !== -1;
                      const isActive = activeLeftId === it.id;
                      const badgeColor = isMatched
                        ? PAIR_BADGE_COLORS[matchIdx % PAIR_BADGE_COLORS.length]
                        : undefined;
                      return (
                        <button
                          key={it.id}
                          type="button"
                          disabled={isMatched}
                          onClick={() => {
                            sound.playClick();
                            setActiveLeftId(it.id);
                          }}
                          className={`w-full px-4 py-4 rounded-2xl border-2 text-right font-black text-lg transition-all flex items-center justify-between cursor-pointer ${
                            isMatched
                              ? 'bg-emerald-50 border-emerald-500 text-emerald-900 opacity-85'
                              : isActive
                                ? 'bg-slate-900 border-slate-900 text-amber-300 shadow-md'
                                : 'bg-slate-50 hover:bg-white border-slate-200 hover:border-slate-900 text-slate-900'
                          }`}
                        >
                          <span>
                            {it.displayWord && it.displayWord.trim() !== it.prompt.trim()
                              ? `${it.displayWord} — ${it.prompt}`
                              : it.displayWord || it.prompt}
                          </span>
                          {isMatched && (
                            <span
                              className="w-7 h-7 rounded-lg text-white text-xs flex items-center justify-center tabular-nums"
                              style={{ backgroundColor: badgeColor }}
                            >
                              {matchIdx + 1}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Left Column (Images / Riddles) */}
                  <div className="space-y-3">
                    <div className="text-xs font-black text-slate-500">٢. صلها بالصورة أو الوصف:</div>
                    {leftList.map((it) => {
                      const matchIdx = matchedConnectIds.indexOf(it.id);
                      const isMatched = matchIdx !== -1;
                      const isWrong = wrongConnectPair === it.id;
                      const badgeColor = isMatched
                        ? PAIR_BADGE_COLORS[matchIdx % PAIR_BADGE_COLORS.length]
                        : undefined;
                      return (
                        <button
                          key={it.id}
                          type="button"
                          disabled={isMatched || !activeLeftId}
                          onClick={() => handlePickRightPair(it)}
                          className={`w-full p-3 rounded-2xl border-2 text-right transition-all flex items-center gap-3 cursor-pointer disabled:cursor-default ${
                            isMatched
                              ? 'bg-emerald-50 border-emerald-500 text-emerald-900 opacity-85'
                              : isWrong
                                ? 'bg-rose-50 border-rose-500 text-rose-900'
                                : activeLeftId
                                  ? 'bg-amber-50/50 hover:bg-amber-100 border-amber-300 text-slate-900'
                                  : 'bg-slate-50 border-slate-200 text-slate-700'
                          }`}
                        >
                          {it.image && (
                            <img
                              src={it.image}
                              alt={it.prompt}
                              className="w-14 h-14 rounded-xl object-cover border border-slate-200 shrink-0 bg-white"
                            />
                          )}
                          <span className="flex-1 text-sm sm:text-base font-black">
                            {it.subPrompt || 'طابق مع الكلمة'}
                          </span>
                          {isMatched && (
                            <span
                              className="w-7 h-7 rounded-lg text-white text-xs font-black flex items-center justify-center tabular-nums shrink-0"
                              style={{ backgroundColor: badgeColor }}
                            >
                              {matchIdx + 1}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* 5. SPIN WHEEL */}
            {game.engine === 'spin_wheel' && (
              <div className="space-y-4">
                <GameVisualStage
                  game={game}
                  roundIdx={Object.keys(completedWheelIds).length}
                  totalRounds={items.length}
                  score={score}
                  roundStatus={roundStatus}
                  pulseEffect={pulseEffect}
                  isSpinning={isSpinning}
                />
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-center">
                  <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 flex flex-col items-center gap-5">
                  <div className="relative w-72 h-72 sm:w-80 sm:h-80">
                    {/* Top Pointer */}
                    <div
                      className="absolute -top-3 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[14px] border-r-[14px] border-t-[26px] border-l-transparent border-r-transparent border-t-slate-900 drop-shadow-md"
                      aria-hidden="true"
                    />
                    <div
                      className="w-full h-full rounded-full transition-transform duration-[3200ms] ease-[cubic-bezier(0.16,1,0.3,1)] shadow-xl"
                      style={{ transform: `rotate(${wheelAngle}deg)` }}
                    >
                      <svg viewBox="0 0 200 200" className="w-full h-full">
                        {items.map((slice, idx) => {
                          const total = items.length;
                          const sliceDeg = 360 / total;
                          const startDeg = idx * sliceDeg - 90;
                          const endDeg = startDeg + sliceDeg;
                          const r = 96;
                          const x1 = 100 + r * Math.cos((startDeg * Math.PI) / 180);
                          const y1 = 100 + r * Math.sin((startDeg * Math.PI) / 180);
                          const x2 = 100 + r * Math.cos((endDeg * Math.PI) / 180);
                          const y2 = 100 + r * Math.sin((endDeg * Math.PI) / 180);
                          const largeArc = sliceDeg > 180 ? 1 : 0;
                          const fill =
                            slice.color || PAIR_BADGE_COLORS[idx % PAIR_BADGE_COLORS.length];
                          const midDeg = startDeg + sliceDeg / 2;
                          const tx = 100 + 60 * Math.cos((midDeg * Math.PI) / 180);
                          const ty = 100 + 60 * Math.sin((midDeg * Math.PI) / 180);
                          return (
                            <g key={slice.id}>
                              <path
                                d={`M100,100 L${x1},${y1} A${r},${r} 0 ${largeArc},1 ${x2},${y2} Z`}
                                fill={fill}
                                stroke="#FFFFFF"
                                strokeWidth="2.5"
                              />
                              <text
                                x={tx}
                                y={ty}
                                fill="#FFFFFF"
                                fontSize="13"
                                fontWeight="900"
                                textAnchor="middle"
                                dominantBaseline="middle"
                              >
                                {idx + 1}
                              </text>
                            </g>
                          );
                        })}
                        <circle cx="100" cy="100" r="18" fill="#0F172A" stroke="#FFFFFF" strokeWidth="3" />
                      </svg>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isSpinning}
                    onClick={handleSpinWheel}
                    className="inline-flex items-center gap-2 px-8 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-black text-base shadow-md active:scale-95 transition-all cursor-pointer disabled:opacity-60"
                  >
                    <Sparkles className="w-5 h-5" />
                    <span>{isSpinning ? 'العجلة تدور...' : 'أدر العجلة'}</span>
                  </button>
                </div>

                {/* Selected Wheel Slice Challenge */}
                <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 min-h-[320px] flex flex-col justify-center">
                  {activeWheelItemIdx === null ? (
                    <div className="text-center space-y-2 text-slate-500">
                      <div className="text-4xl">🎡</div>
                      <p className="text-base font-black text-slate-800">
                        اضغط «أدر العجلة» لاختيار بطاقة عشوائية للطلاب
                      </p>
                      <p className="text-xs font-medium">
                        المكتمل حتى الآن: {Object.keys(completedWheelIds).length} / {items.length}
                      </p>
                    </div>
                  ) : (
                    (() => {
                      const slice = items[activeWheelItemIdx];
                      if (!slice) return null;
                      return (
                        <div className="space-y-4 text-center">
                          <div className="text-xs font-black text-amber-700">
                            الشريحة رقم {activeWheelItemIdx + 1} — {slice.displayWord || slice.prompt}
                          </div>
                          {slice.customMode && slice.customMode !== 'default' ? (
                            <FlexibleItemChallenge
                              item={slice}
                              mode={slice.customMode}
                              compact
                              accentColor={slice.color || game.accentColor}
                              onSolved={() => {
                                setAttempts((a) => a + 1);
                                setRoundStatus('correct');
                                setScore((s) => s + 1);
                                setCompletedWheelIds((prev) => ({ ...prev, [slice.id]: true }));
                              }}
                              onWrong={() => {
                                setAttempts((a) => a + 1);
                                sound.playError();
                                setRoundStatus('wrong');
                              }}
                            />
                          ) : (
                            <>
                              {slice.image && (
                                <img
                                  src={slice.image}
                                  alt={slice.prompt}
                                  referrerPolicy="no-referrer"
                                  className="w-32 h-32 mx-auto rounded-2xl object-cover border border-slate-200"
                                />
                              )}
                              {slice.displayWord && (
                                <div className="flex items-center justify-center gap-2">
                                  <span className="px-4 py-1.5 rounded-xl bg-amber-50 border border-amber-300 font-black text-xl text-slate-900">
                                    {slice.displayWord}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => sound.speakArabic(slice.displayWord || '')}
                                    className="w-8 h-8 rounded-lg bg-sky-100 text-sky-900 flex items-center justify-center cursor-pointer"
                                  >
                                    <Volume2 className="w-4 h-4" />
                                  </button>
                                </div>
                              )}
                              <h3 className="text-xl font-black text-slate-900">
                                {slice.subPrompt || slice.prompt}
                              </h3>
                              {slice.options && slice.options.length > 0 ? (
                                <div className="grid grid-cols-1 gap-2.5">
                                  {slice.options.map((opt, oIdx) => {
                                    const isPicked = selectedIdx === oIdx;
                                    const isRight = (slice.correctIndex ?? 0) === oIdx;
                                    let cls =
                                      'border-slate-200 bg-slate-50 hover:border-slate-900 text-slate-900';
                                    if (roundStatus !== 'idle') {
                                      if (roundStatus === 'correct' && isRight) {
                                        cls = 'border-emerald-600 bg-emerald-50 text-emerald-900';
                                      } else if (isPicked && !isRight) {
                                        cls = 'border-rose-500 bg-rose-50 text-rose-900';
                                      }
                                    }
                                    return (
                                      <button
                                        key={oIdx}
                                        type="button"
                                        onClick={() => {
                                          setSelectedIdx(oIdx);
                                          setAttempts((a) => a + 1);
                                          if (isRight) {
                                            sound.playSuccess();
                                            setRoundStatus('correct');
                                            setScore((s) => s + 1);
                                            setCompletedWheelIds((prev) => ({ ...prev, [slice.id]: true }));
                                          } else {
                                            sound.playError();
                                            setRoundStatus('wrong');
                                          }
                                        }}
                                        className={`px-4 py-3 rounded-xl border-2 font-black text-base transition-all cursor-pointer ${cls}`}
                                      >
                                        {opt}
                                      </button>
                                    );
                                  })}
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    sound.playSuccess();
                                    setScore((s) => s + 1);
                                    setCompletedWheelIds((prev) => ({ ...prev, [slice.id]: true }));
                                  }}
                                  className="px-5 py-3 rounded-xl bg-emerald-600 text-white font-black text-sm cursor-pointer"
                                >
                                  إتمام المهمة ⭐
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      );
                    })()
                  )}
                </div>
              </div>
              </div>
            )}

            {/* 6. CATEGORY SORT */}
            {game.engine === 'category_sort' && currentItem && (
              <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
                <GameVisualStage
                  game={game}
                  roundIdx={roundIdx}
                  totalRounds={items.length}
                  score={score}
                  roundStatus={roundStatus}
                  pulseEffect={pulseEffect}
                />
                <div className="flex items-center justify-between text-xs font-black text-slate-500">
                  <span className="tabular-nums">
                    البطاقة {roundIdx + 1} من {items.length}
                  </span>
                  <span>اختر السلة الصحيحة للبطاقة</span>
                </div>

                {currentItem.customMode && currentItem.customMode !== 'default' ? (
                  <FlexibleItemChallenge
                    item={currentItem}
                    mode={currentItem.customMode}
                    onSolved={handleFlexibleRoundSolved}
                    onWrong={handleFlexibleRoundWrong}
                    accentColor={game.accentColor}
                  />
                ) : (
                  <>
                    <div className="max-w-sm mx-auto bg-slate-50 border-2 border-slate-200 rounded-3xl p-6 text-center space-y-3">
                      {currentItem.image && (
                        <img
                          src={currentItem.image}
                          alt={currentItem.prompt}
                          referrerPolicy="no-referrer"
                          className="w-36 h-36 mx-auto rounded-2xl object-cover bg-white border border-slate-200"
                        />
                      )}
                      {currentItem.displayWord && (
                        <div className="flex items-center justify-center gap-2">
                          <span className="px-3.5 py-1 rounded-xl bg-amber-50 border border-amber-300 font-black text-xl text-slate-900">
                            {currentItem.displayWord}
                          </span>
                          <button
                            type="button"
                            onClick={() => sound.speakArabic(currentItem.displayWord || '')}
                            className="w-8 h-8 rounded-lg bg-sky-100 text-sky-900 flex items-center justify-center cursor-pointer"
                          >
                            <Volume2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                      <div className="text-3xl font-black text-slate-900">{currentItem.prompt}</div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl mx-auto">
                      {(game.categories && game.categories.length > 0
                        ? game.categories
                        : ['المجموعة الأولى', 'المجموعة الثانية']
                      ).map((catName, idx) => {
                        const isPicked = selectedIdx === idx;
                        const isRight = (currentItem.correctIndex ?? 0) === idx;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => handleSortBasket(idx)}
                            className={`p-5 rounded-2xl border-2 font-black text-lg transition-all cursor-pointer active:scale-95 ${
                              roundStatus === 'correct' && isRight
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : roundStatus === 'wrong' && isPicked
                                  ? 'bg-rose-50 border-rose-500 text-rose-900'
                                  : 'bg-slate-900 hover:bg-slate-800 border-slate-900 text-amber-300'
                            }`}
                          >
                            🧺 {catName}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* 7. WORD SCRAMBLE & SEQUENCE ORDER (Train or Blocks) */}
            {(game.engine === 'word_scramble' || game.engine === 'sequence_order') &&
              currentItem && (
                <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6 text-center">
                  {isTrainGame ? (
                    <TrainVisualStage
                      totalStations={items.length}
                      completedStations={roundIdx}
                      isMoving={isTrainMoving}
                      hasStayedFixedWrong={trainWrongShake || roundStatus === 'wrong'}
                      awaitingMove={trainAwaitingMove}
                      stationTitle={game.title}
                      onMoveTrain={handleMoveTrain}
                    />
                  ) : (
                    <GameVisualStage
                      game={game}
                      roundIdx={roundIdx}
                      totalRounds={items.length}
                      score={score}
                      roundStatus={roundStatus}
                      pulseEffect={pulseEffect}
                    />
                  )}

                  {isTrainGame && trainAwaitingMove ? (
                    <div className="rounded-3xl bg-slate-50 border-2 border-dashed border-slate-300 p-8 text-center space-y-4">
                      <div className="text-4xl">🚂</div>
                      <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                        المحطة {roundIdx + 1} من {items.length} جاهزة!
                      </h2>
                      <p className="text-sm font-bold text-slate-600">
                        اضغط زر «تحرك» ليتحرك القطار ويتوقف عند المحطة ويكشف السؤال للطلاب
                      </p>
                      <button
                        type="button"
                        disabled={isTrainMoving}
                        onClick={() => {
                          sound.playTrainMove();
                          handleMoveTrain();
                        }}
                        className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-base shadow-md active:scale-95 transition-all cursor-pointer disabled:opacity-60"
                      >
                        <span>🚂</span>
                        <span>{isTrainMoving ? 'القطار يتحرك...' : 'تحرك الآن'}</span>
                      </button>
                    </div>
                  ) : currentItem.customMode && currentItem.customMode !== 'default' ? (
                    <FlexibleItemChallenge
                      item={currentItem}
                      mode={currentItem.customMode}
                      onSolved={handleFlexibleRoundSolved}
                      onWrong={handleFlexibleRoundWrong}
                      accentColor={game.accentColor}
                      trainWrongHint={isTrainGame}
                    />
                  ) : (
                    <>
                      <div className="text-xs font-black text-slate-500 tabular-nums">
                        الجولة {roundIdx + 1} من {items.length}
                      </div>

                      {currentItem.image && (
                        <img
                          src={currentItem.image}
                          alt={currentItem.prompt}
                          referrerPolicy="no-referrer"
                          className="w-36 h-36 mx-auto rounded-2xl object-cover border border-slate-200 bg-slate-50"
                        />
                      )}

                      {currentItem.displayWord && game.engine !== 'word_scramble' && (
                        <div className="flex items-center justify-center gap-2">
                          <span className="px-4 py-1.5 rounded-xl bg-amber-50 border border-amber-300 font-black text-xl text-slate-900">
                            {currentItem.displayWord}
                          </span>
                          <button
                            type="button"
                            onClick={() => sound.speakArabic(currentItem.displayWord || '')}
                            className="w-8 h-8 rounded-lg bg-sky-100 text-sky-900 flex items-center justify-center cursor-pointer"
                          >
                            <Volume2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}

                      {game.engine === 'word_scramble' ? (
                        <div className="space-y-1">
                          <h2 className="text-xl font-black text-slate-900">
                            رتّب الحروف لتكوين الكلمة الصحيحة
                          </h2>
                          {currentItem.subPrompt && (
                            <p className="text-sm font-bold text-slate-500">{currentItem.subPrompt}</p>
                          )}
                        </div>
                      ) : (
                        <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                          {currentItem.prompt}
                        </h2>
                      )}

                      {/* Target Answer Slots */}
                      <div className="flex flex-wrap items-center justify-center gap-2.5 min-h-[68px] p-4 rounded-2xl bg-slate-50 border-2 border-dashed border-slate-300">
                        {Array.from({
                          length:
                            game.engine === 'word_scramble'
                              ? Array.from(
                                  stripTashkeel(currentItem.displayWord || currentItem.prompt).replace(/\s+/g, '')
                                ).length
                              : (
                                  currentItem.orderItems && currentItem.orderItems.length > 0
                                    ? currentItem.orderItems
                                    : currentItem.options || []
                                ).length,
                        }).map((_, slotIdx) => {
                          const tileId = pickedTileIds[slotIdx];
                          const tile = shuffledTiles.find((t) => t.id === tileId);
                          return (
                            <div
                              key={slotIdx}
                              className={`min-w-[54px] h-14 px-3 rounded-xl border-2 font-black text-xl flex items-center justify-center transition-all ${
                                tile
                                  ? roundStatus === 'correct'
                                    ? 'bg-emerald-600 border-emerald-600 text-white'
                                    : roundStatus === 'wrong'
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

                      {/* Clickable Shuffled Tiles */}
                      <div className="flex flex-wrap items-center justify-center gap-3">
                        {shuffledTiles.map((tile) => {
                          const used = pickedTileIds.includes(tile.id);
                          return (
                            <button
                              key={tile.id}
                              type="button"
                              disabled={used}
                              onClick={() => handlePickOrderedTile(tile)}
                              className={`min-w-[58px] h-14 px-4 rounded-2xl border-2 font-black text-xl transition-all cursor-pointer ${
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

                      {isTrainGame && roundStatus === 'wrong' && (
                        <div className="max-w-xl mx-auto rounded-2xl bg-rose-50 border border-rose-300 px-4 py-3 text-center text-rose-900 font-black text-sm">
                          ترتيب غير صحيح — القطار ثابت في مكانه حتى ترتب الجملة بشكل صحيح!
                        </div>
                      )}

                      {pickedTileIds.length > 0 && roundStatus === 'idle' && (
                        <button
                          type="button"
                          onClick={() => setPickedTileIds((prev) => prev.slice(0, -1))}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs cursor-pointer"
                        >
                          <Undo2 className="w-4 h-4" />
                          <span>تراجع عن آخر اختيار</span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}

            {/* 8. WHACK CORRECT */}
            {game.engine === 'whack_correct' && (
              <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-5">
                <GameVisualStage
                  game={game}
                  roundIdx={caughtIds.length}
                  totalRounds={Math.max(1, items.filter((i) => i.isCorrect).length)}
                  score={caughtIds.length}
                  roundStatus={wrongWhackId ? 'wrong' : caughtIds.length > 0 ? 'correct' : 'idle'}
                  pulseEffect={pulseEffect}
                />
                <div className="rounded-2xl bg-rose-50 border border-rose-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-base sm:text-lg font-black text-rose-950">
                    🎯 {game.categories?.[0] || game.description}
                  </span>
                  <span className="text-xs font-black text-rose-800 tabular-nums">
                    المصطاد: {caughtIds.length} / {items.filter((i) => i.isCorrect).length}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                  {items.map((it) => {
                    const isCaught = caughtIds.includes(it.id);
                    const isWrong = wrongWhackId === it.id;
                    return (
                      <button
                        key={it.id}
                        type="button"
                        onClick={() => handleWhackItem(it)}
                        className={`rounded-2xl border-2 p-4 flex flex-col items-center gap-2 transition-all cursor-pointer active:scale-95 ${
                          isCaught
                            ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                            : isWrong
                              ? 'bg-rose-50 border-rose-500 text-rose-900'
                              : 'bg-slate-50 hover:bg-white border-slate-200 hover:border-slate-900 text-slate-900'
                        }`}
                      >
                        {it.image && (
                          <img
                            src={it.image}
                            alt={it.prompt}
                            className="w-20 h-20 rounded-xl object-cover bg-white border border-slate-200"
                          />
                        )}
                        {it.displayWord && (
                          <span className="px-2.5 py-0.5 rounded-lg bg-amber-100 text-amber-950 font-black text-sm">
                            {it.displayWord}
                          </span>
                        )}
                        <span className="text-lg font-black">{it.prompt}</span>
                        {isCaught && <CheckCircle2 className="w-5 h-5 text-emerald-600" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 9. MYSTERY BOXES */}
            {game.engine === 'mystery_boxes' && (
              <div className="space-y-4">
                <GameVisualStage
                  game={game}
                  roundIdx={Object.keys(openedBoxes).length}
                  totalRounds={items.length}
                  score={Object.keys(openedBoxes).length}
                  roundStatus={Object.keys(openedBoxes).length > 0 ? 'correct' : 'idle'}
                  pulseEffect={pulseEffect}
                />
                <div className="bg-white rounded-2xl border border-slate-200 px-5 py-3.5 flex items-center justify-between text-sm font-black text-slate-800">
                  <span>اختر صندوقاً لفتحه والإجابة عن السؤال المخفي داخله</span>
                  <span className="tabular-nums text-emerald-700">
                    المفتوح: {Object.keys(openedBoxes).length} / {items.length}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {items.map((box, idx) => {
                    const isDone = Boolean(openedBoxes[box.id]);
                    return (
                      <button
                        key={box.id}
                        type="button"
                        onClick={() => {
                          sound.playChestOpen();
                          setActiveBoxItem(box);
                          setSelectedIdx(null);
                          setRoundStatus('idle');
                        }}
                        style={{ backgroundColor: isDone ? '#ECFDF5' : box.color || '#B45309' }}
                        className={`h-36 sm:h-44 rounded-3xl border-2 p-4 flex flex-col items-center justify-center gap-2 shadow-sm transition-transform hover:scale-[1.03] active:scale-95 cursor-pointer ${
                          isDone ? 'border-emerald-500 text-emerald-900' : 'border-white text-white'
                        }`}
                      >
                        <Gift className="w-10 h-10" />
                        <span className="text-xl font-black tabular-nums">
                          {isDone ? `تم الحل ✓ (${idx + 1})` : `صندوق ${idx + 1}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 10. BOARD RACE */}
            {game.engine === 'board_race' && currentItem && (
              <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-6">
                <GameVisualStage
                  game={game}
                  roundIdx={roundIdx}
                  totalRounds={items.length}
                  score={score}
                  roundStatus={roundStatus}
                  pulseEffect={pulseEffect}
                />
                {/* Stepped Board Track */}
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                  {items.map((_, idx) => {
                    const isHere = idx === roundIdx;
                    const isDone = idx < roundIdx;
                    return (
                      <div
                        key={idx}
                        className={`rounded-2xl p-3 text-center border-2 font-black text-sm tabular-nums transition-all ${
                          isHere
                            ? 'bg-slate-900 border-amber-400 text-amber-300 shadow-md scale-105'
                            : isDone
                              ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                              : 'bg-slate-50 border-slate-200 text-slate-400'
                        }`}
                      >
                        {isHere ? `🚀 محطة ${idx + 1}` : isDone ? `✓ ${idx + 1}` : `محطة ${idx + 1}`}
                      </div>
                    );
                  })}
                </div>

                {!raceQuestionVisible ? (
                  <div className="py-8 text-center space-y-4">
                    <div className="text-5xl font-black text-slate-900 tabular-nums">
                      🎲 {lastDiceFace}
                    </div>
                    <button
                      type="button"
                      disabled={raceDiceRolling}
                      onClick={handleRollDice}
                      className="inline-flex items-center gap-2 px-8 py-4 rounded-2xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-black text-lg shadow-md cursor-pointer"
                    >
                      <Dices className="w-6 h-6" />
                      <span>
                        {raceDiceRolling
                          ? 'جاري رمي النرد...'
                          : `ارمِ النرد لفتح المحطة ${roundIdx + 1}`}
                      </span>
                    </button>
                  </div>
                ) : currentItem.customMode && currentItem.customMode !== 'default' ? (
                  <FlexibleItemChallenge
                    item={currentItem}
                    mode={currentItem.customMode}
                    onSolved={handleFlexibleRoundSolved}
                    onWrong={handleFlexibleRoundWrong}
                    accentColor={game.accentColor}
                  />
                ) : (
                  <div className="space-y-4 text-center">
                    {currentItem.image && (
                      <img
                        src={currentItem.image}
                        alt={currentItem.prompt}
                        referrerPolicy="no-referrer"
                        className="w-36 h-36 mx-auto rounded-2xl object-cover border border-slate-200"
                      />
                    )}
                    {currentItem.displayWord && (
                      <div className="flex items-center justify-center gap-2">
                        <span className="px-4 py-1.5 rounded-xl bg-amber-50 border border-amber-300 font-black text-xl text-slate-900">
                          {currentItem.displayWord}
                        </span>
                        <button
                          type="button"
                          onClick={() => sound.speakArabic(currentItem.displayWord || '')}
                          className="w-8 h-8 rounded-lg bg-sky-100 text-sky-900 flex items-center justify-center cursor-pointer"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                    <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                      {currentItem.prompt}
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl mx-auto">
                      {(currentItem.options || []).map((opt, idx) => {
                        const isPicked = selectedIdx === idx;
                        const isRight = (currentItem.correctIndex ?? 0) === idx;
                        let cls =
                          'border-slate-200 bg-slate-50 hover:border-slate-900 text-slate-900';
                        if (roundStatus !== 'idle') {
                          if (roundStatus === 'correct' && isRight) {
                            cls = 'border-emerald-600 bg-emerald-50 text-emerald-900';
                          } else if (isPicked && !isRight) {
                            cls = 'border-rose-500 bg-rose-50 text-rose-900';
                          }
                        }
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => handlePickOption(idx)}
                            className={`px-4 py-3.5 rounded-2xl border-2 font-black text-base transition-all cursor-pointer ${cls}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 11. REVEAL PICTURE */}
            {game.engine === 'reveal_picture' && currentItem && (
              <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-6">
                <GameVisualStage
                  game={game}
                  roundIdx={roundIdx}
                  totalRounds={items.length}
                  score={score}
                  roundStatus={roundStatus}
                  pulseEffect={pulseEffect}
                  revealedCount={revealedTileIndices.length}
                />
                <div className="flex items-center justify-between text-xs font-black text-slate-500">
                  <span>الصورة {roundIdx + 1} من {items.length}</span>
                  <span>اضغط المربعات لكشف الصورة ثم اختر الكلمة</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                  <div className="relative w-64 h-64 sm:w-72 sm:h-72 mx-auto rounded-3xl overflow-hidden border-2 border-slate-300 bg-slate-100 shadow-sm">
                    {currentItem.image && (
                      <img
                        src={currentItem.image}
                        alt="الصورة المخفية"
                        className="w-full h-full object-cover"
                      />
                    )}
                    <div className="absolute inset-0 grid grid-cols-3 grid-rows-3">
                      {Array.from({ length: 9 }).map((_, tileIdx) => {
                        const opened = revealedTileIndices.includes(tileIdx);
                        return (
                          <button
                            key={tileIdx}
                            type="button"
                            disabled={opened}
                            onClick={() => {
                              sound.playClick();
                              setRevealedTileIndices((prev) => [...prev, tileIdx]);
                            }}
                            className={`border border-white/40 font-black text-xl transition-opacity duration-300 cursor-pointer ${
                              opened
                                ? 'opacity-0 pointer-events-none'
                                : 'bg-slate-900 hover:bg-slate-800 text-amber-300'
                            }`}
                          >
                            {tileIdx + 1}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-4">
                    {currentItem.customMode && currentItem.customMode !== 'default' ? (
                      <FlexibleItemChallenge
                        item={{ ...currentItem, image: undefined }}
                        mode={currentItem.customMode}
                        compact
                        onSolved={handleFlexibleRoundSolved}
                        onWrong={handleFlexibleRoundWrong}
                        accentColor={game.accentColor}
                      />
                    ) : (
                      <>
                        {currentItem.displayWord && (
                          <div className="flex items-center gap-2">
                            <span className="px-3.5 py-1 rounded-xl bg-amber-50 border border-amber-300 font-black text-lg text-slate-900">
                              {currentItem.displayWord}
                            </span>
                            <button
                              type="button"
                              onClick={() => sound.speakArabic(currentItem.displayWord || '')}
                              className="w-8 h-8 rounded-lg bg-sky-100 text-sky-900 flex items-center justify-center cursor-pointer"
                            >
                              <Volume2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                        <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                          {currentItem.prompt}
                        </h2>
                        <div className="grid grid-cols-1 gap-2.5">
                          {(currentItem.options || []).map((opt, idx) => {
                            const isPicked = selectedIdx === idx;
                            const isRight = (currentItem.correctIndex ?? 0) === idx;
                            let cls =
                              'border-slate-200 bg-slate-50 hover:border-slate-900 text-slate-900';
                            if (roundStatus !== 'idle') {
                              if (roundStatus === 'correct' && isRight) {
                                cls = 'border-emerald-600 bg-emerald-50 text-emerald-900';
                              } else if (isPicked && !isRight) {
                                cls = 'border-rose-500 bg-rose-50 text-rose-900';
                              }
                            }
                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => handlePickOption(idx)}
                                className={`px-4 py-3.5 rounded-2xl border-2 font-black text-lg transition-all text-right cursor-pointer ${cls}`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Mystery Box Modal */}
      {activeBoxItem && (
        <div
          className="fixed inset-0 z-[10000] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setActiveBoxItem(null)}
        >
          <div
            className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg p-6 text-center space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-black text-amber-700 flex items-center gap-1.5">
                <Award className="w-5 h-5" />
                <span>تحدي الصندوق السري</span>
              </span>
              <button
                type="button"
                onClick={() => setActiveBoxItem(null)}
                className="px-3 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold text-xs cursor-pointer"
              >
                إغلاق
              </button>
            </div>

            <GameSoundControlsBar compact onPulse={triggerPulse} />

            {activeBoxItem.customMode && activeBoxItem.customMode !== 'default' ? (
              <FlexibleItemChallenge
                item={activeBoxItem}
                mode={activeBoxItem.customMode}
                compact
                accentColor={activeBoxItem.color || game.accentColor}
                onSolved={() => {
                  setAttempts((a) => a + 1);
                  setRoundStatus('correct');
                  setScore((s) => s + 1);
                  const nextOpened = { ...openedBoxes, [activeBoxItem.id]: true };
                  setOpenedBoxes(nextOpened);
                  const t = window.setTimeout(() => {
                    setActiveBoxItem(null);
                    if (Object.keys(nextOpened).length >= items.length) {
                      finishGame();
                    }
                  }, 850);
                  registerTimer(t);
                }}
                onWrong={() => {
                  setAttempts((a) => a + 1);
                  sound.playError();
                  setRoundStatus('wrong');
                }}
              />
            ) : (
              <>
                {activeBoxItem.image && (
                  <img
                    src={activeBoxItem.image}
                    alt={activeBoxItem.prompt}
                    referrerPolicy="no-referrer"
                    className="w-36 h-36 mx-auto rounded-2xl object-cover border border-slate-200"
                  />
                )}

                {activeBoxItem.displayWord && (
                  <div className="flex items-center justify-center gap-2">
                    <span className="px-4 py-1.5 rounded-xl bg-amber-50 border border-amber-300 font-black text-xl text-slate-900">
                      {activeBoxItem.displayWord}
                    </span>
                    <button
                      type="button"
                      onClick={() => sound.speakArabic(activeBoxItem.displayWord || '')}
                      className="w-8 h-8 rounded-lg bg-sky-100 text-sky-900 flex items-center justify-center cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                )}

                <h3 className="text-xl font-black text-slate-900">{activeBoxItem.prompt}</h3>

                {activeBoxItem.options && activeBoxItem.options.length > 0 ? (
                  <div className="grid grid-cols-1 gap-2.5">
                    {activeBoxItem.options.map((opt, idx) => {
                      const isPicked = selectedIdx === idx;
                      const isRight = (activeBoxItem.correctIndex ?? 0) === idx;
                      let cls =
                        'border-slate-200 bg-slate-50 hover:border-slate-900 text-slate-900';
                      if (roundStatus !== 'idle') {
                        if (roundStatus === 'correct' && isRight) {
                          cls = 'border-emerald-600 bg-emerald-50 text-emerald-900';
                        } else if (isPicked && !isRight) {
                          cls = 'border-rose-500 bg-rose-50 text-rose-900';
                        }
                      }
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setSelectedIdx(idx);
                            setAttempts((a) => a + 1);
                            if (isRight) {
                              sound.playSuccess();
                              setRoundStatus('correct');
                              setScore((s) => s + 1);
                              const nextOpened = { ...openedBoxes, [activeBoxItem.id]: true };
                              setOpenedBoxes(nextOpened);
                              const t = window.setTimeout(() => {
                                setActiveBoxItem(null);
                                if (Object.keys(nextOpened).length >= items.length) {
                                  finishGame();
                                }
                              }, 850);
                              registerTimer(t);
                            } else {
                              sound.playError();
                              setRoundStatus('wrong');
                            }
                          }}
                          className={`px-4 py-3 rounded-xl border-2 font-black text-base transition-all cursor-pointer ${cls}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => sound.speakArabic(activeBoxItem.displayWord || activeBoxItem.prompt)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-sky-100 text-sky-900 font-black text-sm cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" />
                      <span>نطق</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sound.playSuccess();
                        setScore((s) => s + 1);
                        const nextOpened = { ...openedBoxes, [activeBoxItem.id]: true };
                        setOpenedBoxes(nextOpened);
                        setActiveBoxItem(null);
                        if (Object.keys(nextOpened).length >= items.length) {
                          finishGame();
                        }
                      }}
                      className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-black text-sm cursor-pointer"
                    >
                      تم الحل ✓
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
