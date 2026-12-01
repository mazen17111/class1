import React, { useState, useMemo } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  Maximize2,
  Minimize2,
  Palette,
  Play,
  Plus,
  RotateCcw,
  Save,
  Settings2,
  Sparkles,
  Trash2,
  Type,
  Upload,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import {
  ClassroomGame,
  GameShapeType,
  TraditionalCellMode,
  TraditionalShapeCell,
  WordItem,
} from '../types';
import {
  SHAPE_OPTIONS,
  SHAPE_PALETTE_COLORS,
  buildDefaultTraditionalCells,
} from '../data/defaultGames';
import { compressGameImageFile, parseArabicOrEnglishInt } from '../utils/gameStorage';
import { sound } from '../utils/audio';
import { ShapeRenderer } from './ShapeRenderer';

interface TraditionalShapeGameProps {
  game: ClassroomGame;
  words: WordItem[];
  onSaveGame: (updated: ClassroomGame) => Promise<void>;
  onBack: () => void;
}

const COUNT_PRESETS = [4, 5, 6, 8, 10, 12, 15, 20];

export const TraditionalShapeGame: React.FC<TraditionalShapeGameProps> = ({
  game,
  words,
  onSaveGame,
  onBack,
}) => {
  const initialConfig = game.traditionalConfig || {
    defaultShape: 'circle' as GameShapeType,
    shapeCount: 6,
    hasStartedBoard: false,
    cells: buildDefaultTraditionalCells('circle', 6),
  };

  const [selectedShape, setSelectedShape] = useState<GameShapeType>(initialConfig.defaultShape);
  const [countInput, setCountInput] = useState<string>(String(initialConfig.shapeCount || 6));
  const [uniformColor, setUniformColor] = useState<string>(''); // '' = colorful palette
  const [hasStartedBoard, setHasStartedBoard] = useState<boolean>(
    Boolean(initialConfig.hasStartedBoard)
  );
  const [cells, setCells] = useState<TraditionalShapeCell[]>(
    initialConfig.cells && initialConfig.cells.length > 0
      ? initialConfig.cells
      : buildDefaultTraditionalCells(initialConfig.defaultShape, initialConfig.shapeCount || 6)
  );

  // Start in edit mode so teacher can immediately click any shape to customize it,
  // and flip to play mode with one tap when ready for students.
  const [isEditMode, setIsEditMode] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [solvedIds, setSolvedIds] = useState<Record<string, boolean>>({});
  const [saveBanner, setSaveBanner] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Active cell editor state
  const [editingCell, setEditingCell] = useState<TraditionalShapeCell | null>(null);
  const [showWordGallery, setShowWordGallery] = useState<boolean>(false);
  const [gallerySearch, setGallerySearch] = useState<string>('');
  const [imageUploadError, setImageUploadError] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState<boolean>(false);

  // Active play modal state
  const [playingCell, setPlayingCell] = useState<TraditionalShapeCell | null>(null);
  const [selectedOptionIdx, setSelectedOptionIdx] = useState<number | null>(null);
  const [playFeedback, setPlayFeedback] = useState<'idle' | 'correct' | 'wrong'>('idle');

  const parsedCount = useMemo(() => {
    const val = parseArabicOrEnglishInt(countInput);
    if (val === null) return 6;
    return Math.max(1, Math.min(30, val));
  }, [countInput]);

  const filteredGalleryWords = useMemo(() => {
    const q = gallerySearch.trim();
    if (!q) return words.slice(0, 24);
    return words
      .filter((w) => w.word.includes(q) || w.cleanWord.includes(q))
      .slice(0, 24);
  }, [words, gallerySearch]);

  const solvedCount = useMemo(
    () => cells.filter((c) => solvedIds[c.id]).length,
    [cells, solvedIds]
  );

  const persistBoard = async (
    nextCells: TraditionalShapeCell[],
    nextShape: GameShapeType,
    nextCount: number,
    nextStarted: boolean,
    flashText = 'تم الحفظ تلقائياً في المنصة'
  ) => {
    setIsSaving(true);
    const updatedGame: ClassroomGame = {
      ...game,
      traditionalConfig: {
        defaultShape: nextShape,
        shapeCount: nextCount,
        hasStartedBoard: nextStarted,
        cells: nextCells,
      },
      updatedAtMs: Date.now(),
    };
    try {
      await onSaveGame(updatedGame);
      setSaveBanner(flashText);
      setTimeout(() => setSaveBanner((cur) => (cur === flashText ? null : cur)), 2400);
    } finally {
      setIsSaving(false);
    }
  };

  const handleGenerateBoard = async () => {
    sound.playSuccess();
    const safeCount = parsedCount;
    const nextCells = buildDefaultTraditionalCells(
      selectedShape,
      safeCount,
      cells,
      uniformColor || undefined
    );
    setCells(nextCells);
    setHasStartedBoard(true);
    setSolvedIds({});
    setIsEditMode(true);
    await persistBoard(
      nextCells,
      selectedShape,
      safeCount,
      true,
      `تم تجهيز ${safeCount} أشكال بنجاح — اضغط على أي شكل لتعديله`
    );
  };

  const handleCellClick = (cell: TraditionalShapeCell) => {
    sound.playClick();
    if (isEditMode) {
      setEditingCell({
        ...cell,
        options:
          cell.options && cell.options.length > 0
            ? [...cell.options]
            : ['الإجابة الأولى', 'الإجابة الثانية', 'الإجابة الثالثة'],
      });
      setShowWordGallery(false);
      setImageUploadError(null);
      return;
    }

    setPlayingCell(cell);
    setSelectedOptionIdx(null);
    setPlayFeedback('idle');
  };

  const handleSaveEditedCell = async () => {
    if (!editingCell) return;
    sound.playSnap();
    const cleanedCell: TraditionalShapeCell = {
      ...editingCell,
      label: editingCell.label.trim() || String(editingCell.index + 1),
      word: editingCell.word?.trim() || '',
      question: editingCell.question?.trim() || '',
      options: (editingCell.options || [])
        .map((o) => o.trim())
        .filter(Boolean)
        .slice(0, 6),
    };
    if (cleanedCell.contentMode === 'mcq' && (!cleanedCell.options || cleanedCell.options.length < 2)) {
      cleanedCell.options = ['الخيار الأول', 'الخيار الثاني'];
      cleanedCell.correctIndex = 0;
    }
    if (
      cleanedCell.correctIndex !== undefined &&
      cleanedCell.options &&
      cleanedCell.correctIndex >= cleanedCell.options.length
    ) {
      cleanedCell.correctIndex = 0;
    }

    const nextCells = cells.map((c) => (c.id === cleanedCell.id ? cleanedCell : c));
    setCells(nextCells);
    setEditingCell(null);
    await persistBoard(nextCells, selectedShape, nextCells.length, true, 'تم حفظ تعديل الشكل');
  };

  const handleApplyColorToAll = async (colorHex: string) => {
    if (!editingCell) return;
    sound.playClick();
    const updatedEditing = { ...editingCell, color: colorHex };
    setEditingCell(updatedEditing);
    const nextCells = cells.map((c) => ({ ...c, color: colorHex }));
    setCells(nextCells);
    await persistBoard(
      nextCells,
      selectedShape,
      nextCells.length,
      true,
      'تم تطبيق اللون على جميع الأشكال'
    );
  };

  const handleUploadCellImage = async (file: File | undefined) => {
    if (!file || !editingCell) return;
    setImageUploadError(null);
    setIsUploadingImage(true);
    try {
      const compressed = await compressGameImageFile(file, 520, 75000);
      setEditingCell({ ...editingCell, image: compressed });
      sound.playSnap();
    } catch {
      setImageUploadError('تعذر قراءة الصورة المختارة، جرّب صورة أخرى.');
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handlePlayAnswerOption = (idx: number) => {
    if (!playingCell) return;
    setSelectedOptionIdx(idx);
    const correctIdx = playingCell.correctIndex ?? 0;
    if (idx === correctIdx) {
      sound.playSuccess();
      setPlayFeedback('correct');
      setSolvedIds((prev) => ({ ...prev, [playingCell.id]: true }));
      try {
        confetti({ particleCount: 55, spread: 60, origin: { y: 0.65 } });
      } catch {
        // ignore
      }
    } else {
      sound.playError();
      setPlayFeedback('wrong');
    }
  };

  const handleMarkRevealComplete = () => {
    if (!playingCell) return;
    sound.playSuccess();
    setSolvedIds((prev) => ({ ...prev, [playingCell.id]: true }));
    try {
      confetti({ particleCount: 40, spread: 50, origin: { y: 0.65 } });
    } catch {
      // ignore
    }
    setPlayingCell(null);
  };

  // Determine balanced grid columns based on cell count
  const gridColsClass = useMemo(() => {
    const n = cells.length;
    if (n <= 2) return 'grid-cols-1 sm:grid-cols-2 max-w-2xl';
    if (n <= 4) return 'grid-cols-2 sm:grid-cols-2 max-w-3xl';
    if (n <= 6) return 'grid-cols-2 sm:grid-cols-3 max-w-4xl';
    if (n <= 12) return 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 max-w-5xl';
    return 'grid-cols-2 sm:grid-cols-4 md:grid-cols-5 max-w-6xl';
  }, [cells.length]);

  const shapeCardHeightClass = useMemo(() => {
    const n = cells.length;
    if (n <= 4) return 'h-44 sm:h-56';
    if (n <= 8) return 'h-36 sm:h-44';
    if (n <= 15) return 'h-32 sm:h-40';
    return 'h-28 sm:h-32';
  }, [cells.length]);

  const containerClass = isFullscreen
    ? 'fixed inset-0 z-[9999] bg-slate-50 overflow-y-auto flex flex-col'
    : 'min-h-[82vh] bg-slate-50 flex flex-col';

  return (
    <div className={containerClass} dir="rtl">
      {/* Top Toolbar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onBack();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-black text-xs sm:text-sm transition-colors cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>ألعابي</span>
            </button>
            <div>
              <h1 className="text-lg sm:text-xl font-black text-slate-900 flex items-center gap-2">
                <span>{game.title}</span>
                {hasStartedBoard && (
                  <span className="text-xs font-bold text-slate-500 tabular-nums">
                    ({cells.length} أشكال)
                  </span>
                )}
              </h1>
              <p className="text-xs font-medium text-slate-500 hidden sm:block">
                {hasStartedBoard
                  ? isEditMode
                    ? 'وضع التعديل: اضغط على أي شكل لإضافة صورة أو كلمة أو سؤال باختيارات وتغيير لونه'
                    : 'وضع اللعب: اضغط على أي شكل لكشف المحتوى أو حل السؤال التفاعلي'
                  : 'الخطوة ١: اختر الشكل الهندسي · الخطوة ٢: حدد العدد في الواجهة'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {hasStartedBoard && (
              <>
                <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setIsEditMode(true);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                      isEditMode
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>تعديل الأشكال</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setIsEditMode(false);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                      !isEditMode
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>تشغيل اللعب</span>
                  </button>
                </div>

                {!isEditMode && (
                  <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-black tabular-nums">
                    المكتمل: {solvedCount} / {cells.length} ⭐
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setHasStartedBoard(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs cursor-pointer"
                >
                  <Settings2 className="w-4 h-4" />
                  <span>تغيير الشكل والعدد</span>
                </button>

                {solvedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setSolvedIds({});
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>تصفير النقاط</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => persistBoard(cells, selectedShape, cells.length, true, 'تم حفظ اللوحة في السحابة')}
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-xs cursor-pointer disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  <span>{isSaving ? 'جاري الحفظ...' : 'حفظ'}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setIsFullscreen((v) => !v);
              }}
              title={isFullscreen ? 'تصغير الشاشة' : 'تكبير الشاشة'}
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

      {/* Save Toast Banner */}
      {saveBanner && (
        <div className="max-w-4xl mx-auto mt-3 px-4 w-full">
          <div className="rounded-xl bg-emerald-600 text-white px-4 py-2.5 text-xs sm:text-sm font-black flex items-center justify-between shadow-sm">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              {saveBanner}
            </span>
          </div>
        </div>
      )}

      {/* SETUP VIEW: Step 1 Pick Shape -> Step 2 Pick Exact Count */}
      {!hasStartedBoard ? (
        <div className="max-w-5xl mx-auto w-full px-4 py-6 sm:py-8 space-y-6">
          {/* Step 1: Choose Geometric Shape */}
          <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-7">
            <div className="flex items-center justify-between flex-wrap gap-2 mb-5">
              <div>
                <span className="text-xs font-black text-amber-600">الخطوة الأولى</span>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5">
                  اختر الشكل الذي سيظهر في الواجهة
                </h2>
              </div>
              <span className="text-xs font-bold text-slate-500">
                يمكنك لاحقاً تغيير شكل أو لون أي بطاقة منفردة
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
              {SHAPE_OPTIONS.map((opt, idx) => {
                const isSelected = selectedShape === opt.id;
                const previewColor = uniformColor || SHAPE_PALETTE_COLORS[idx % SHAPE_PALETTE_COLORS.length];
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setSelectedShape(opt.id);
                    }}
                    className={`rounded-2xl p-4 border-2 transition-all flex flex-col items-center gap-2.5 cursor-pointer ${
                      isSelected
                        ? 'border-slate-900 bg-amber-50/70 shadow-md scale-[1.02]'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="w-20 h-20">
                      <ShapeRenderer shape={opt.id} color={previewColor} label={opt.label} />
                    </div>
                    <span
                      className={`text-sm font-black ${
                        isSelected ? 'text-slate-900' : 'text-slate-700'
                      }`}
                    >
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Step 2: Choose Exact Number of Shapes + Optional Color Mode */}
          <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-7 space-y-5">
            <div>
              <span className="text-xs font-black text-amber-600">الخطوة الثانية</span>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5">
                اختر عدد الأشكال في الواجهة
              </h2>
              <p className="text-xs sm:text-sm font-medium text-slate-500 mt-1">
                اضغط على رقم جاهز مثل ٥ أو ١٠، أو اكتب أي رقم محدد من ١ إلى ٣٠
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {COUNT_PRESETS.map((num) => {
                const active = parsedCount === num;
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setCountInput(String(num));
                    }}
                    className={`min-w-[54px] h-12 px-4 rounded-xl font-black text-base tabular-nums border-2 transition-all cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-slate-400'
                    }`}
                  >
                    {num}
                  </button>
                );
              })}

              <div className="flex items-center gap-2 bg-slate-50 border-2 border-slate-200 rounded-xl px-3 h-12">
                <label htmlFor="custom-shape-count" className="text-xs font-black text-slate-600">
                  عدد محدد:
                </label>
                <input
                  id="custom-shape-count"
                  type="text"
                  inputMode="numeric"
                  value={countInput}
                  onChange={(e) => setCountInput(e.target.value)}
                  placeholder="مثال: 7"
                  className="w-16 text-center font-black text-base text-slate-900 bg-white border border-slate-300 rounded-lg py-1 focus:outline-none focus:border-slate-900 tabular-nums"
                />
              </div>
            </div>

            {/* Optional starting colors */}
            <div className="pt-2 border-t border-slate-100">
              <div className="text-xs font-black text-slate-700 mb-2.5">
                ألوان الأشكال عند الإنشاء:
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setUniformColor('');
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black border-2 transition-all cursor-pointer ${
                    uniformColor === ''
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  ألوان متنوعة تلقائية
                </button>
                {SHAPE_PALETTE_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setUniformColor(hex);
                    }}
                    title={`لون موحد ${hex}`}
                    className={`w-9 h-9 rounded-xl border-2 transition-transform cursor-pointer ${
                      uniformColor === hex
                        ? 'border-slate-900 scale-110 ring-2 ring-amber-400'
                        : 'border-white shadow-sm hover:scale-105'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            <div className="pt-3 flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm font-bold text-slate-600">
                المعاينة: سيظهر{' '}
                <span className="font-black text-slate-900 tabular-nums">{parsedCount}</span>{' '}
                من شكل{' '}
                <span className="font-black text-amber-700">
                  {SHAPE_OPTIONS.find((s) => s.id === selectedShape)?.label}
                </span>
              </div>

              <div className="flex items-center gap-2.5">
                {cells.length > 0 && initialConfig.hasStartedBoard && (
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setHasStartedBoard(true);
                    }}
                    className="px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-black text-sm cursor-pointer"
                  >
                    العودة للوحة الحالية
                  </button>
                )}

                <button
                  id="btn-create-traditional-board"
                  type="button"
                  onClick={handleGenerateBoard}
                  className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-black text-base shadow-md active:scale-[0.98] transition-all cursor-pointer"
                >
                  <Sparkles className="w-5 h-5" />
                  <span>عرض الأشكال في الواجهة ({parsedCount})</span>
                </button>
              </div>
            </div>
          </section>
        </div>
      ) : (
        /* ACTIVE BOARD VIEW */
        <div className="flex-1 flex flex-col max-w-7xl mx-auto w-full px-4 py-5">
          {/* Quick Mode Callout */}
          <div className="mb-5 rounded-2xl bg-white border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm font-bold text-slate-700">
              {isEditMode ? (
                <>
                  <Edit3 className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    اضغط على أي شكل الآن لإضافة <strong className="text-slate-900">صورة</strong> أو{' '}
                    <strong className="text-slate-900">كلمة</strong> أو{' '}
                    <strong className="text-slate-900">سؤال باختيارات</strong> أو لتغيير لونه، ثم اضغط{' '}
                    <strong className="text-emerald-700">تشغيل اللعب</strong>.
                  </span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    اضغط على أي شكل مع الطالب لكشف الكلمة أو الصورة أو الإجابة عن السؤال!
                  </span>
                </>
              )}
            </div>
            {isEditMode && (
              <button
                type="button"
                onClick={() => {
                  sound.playSuccess();
                  setIsEditMode(false);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs shadow-xs cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-white" />
                <span>جاهز — ابدأ اللعب الآن</span>
              </button>
            )}
          </div>

          {/* Shapes Grid */}
          <div className={`grid ${gridColsClass} gap-4 sm:gap-6 mx-auto w-full my-auto py-2`}>
            {cells.map((cell) => {
              const showContentOnFace =
                !cell.hideContentUntilClick || isEditMode;
              const faceLabel = cell.hideContentUntilClick
                ? cell.label
                : cell.contentMode === 'word'
                  ? cell.word || cell.label
                  : cell.contentMode === 'mcq'
                    ? cell.question || cell.label
                    : cell.word || cell.label;
              const subBadgeText =
                isEditMode
                  ? cell.contentMode === 'mcq'
                    ? 'سؤال باختيارات'
                    : cell.contentMode === 'image'
                      ? 'صورة'
                      : 'كلمة'
                  : undefined;

              return (
                <div
                  key={cell.id}
                  className={`relative group ${shapeCardHeightClass} flex items-center justify-center`}
                >
                  <ShapeRenderer
                    shape={cell.shape}
                    color={cell.color}
                    label={faceLabel}
                    subLabel={subBadgeText}
                    imageUrl={cell.image}
                    showImage={
                      Boolean(cell.image) &&
                      (isEditMode || !cell.hideContentUntilClick) &&
                      showContentOnFace
                    }
                    isSolved={!isEditMode && Boolean(solvedIds[cell.id])}
                    onClick={() => handleCellClick(cell)}
                  />

                  {/* Subtle corner edit button even in Play mode so teacher can tweak any shape mid-lesson */}
                  {!isEditMode && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        sound.playClick();
                        setEditingCell({
                          ...cell,
                          options:
                            cell.options && cell.options.length > 0
                              ? [...cell.options]
                              : ['الإجابة الأولى', 'الإجابة الثانية', 'الإجابة الثالثة'],
                        });
                      }}
                      title="تعديل هذا الشكل"
                      className="opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity absolute top-1 right-1 w-8 h-8 rounded-lg bg-white/95 text-slate-800 border border-slate-200 shadow-sm flex items-center justify-center hover:bg-amber-100 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* CELL CUSTOMIZER MODAL (Edit Shape Color, Geometry, Word, Image, or MCQ) */}
      {editingCell && (
        <div
          className="fixed inset-0 z-[10000] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          onClick={() => setEditingCell(null)}
        >
          <div
            className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11">
                  <ShapeRenderer shape={editingCell.shape} color={editingCell.color} label={editingCell.label} />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900">
                    تخصيص الشكل رقم {editingCell.index + 1}
                  </h3>
                  <p className="text-xs font-medium text-slate-500">
                    غيّر اللون أو أضف كلمة أو صورة أو سؤال باختيارات
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingCell(null)}
                className="w-9 h-9 rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-5">
              {/* 1. Label + Hide Content Toggle */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-black text-slate-700 mb-1.5">
                    الرقم أو العنوان الظاهر على الشكل
                  </label>
                  <input
                    type="text"
                    value={editingCell.label}
                    onChange={(e) =>
                      setEditingCell({ ...editingCell, label: e.target.value })
                    }
                    placeholder="مثال: 1 أو ؟"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-black text-slate-900 focus:outline-none focus:border-slate-900"
                  />
                </div>

                <div className="flex flex-col justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      setEditingCell({
                        ...editingCell,
                        hideContentUntilClick: !(editingCell.hideContentUntilClick !== false),
                      })
                    }
                    className={`w-full px-3.5 py-2.5 rounded-xl border-2 text-xs font-black flex items-center justify-between transition-colors cursor-pointer ${
                      editingCell.hideContentUntilClick !== false
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-emerald-500 bg-emerald-50 text-emerald-900'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      {editingCell.hideContentUntilClick !== false ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                      <span>
                        {editingCell.hideContentUntilClick !== false
                          ? 'مخفي خلف الشكل حتى يضغط الطالب'
                          : 'ظاهر مباشرة على وجه الشكل'}
                      </span>
                    </span>
                  </button>
                </div>
              </div>

              {/* 2. Shape Color & Individual Shape Override */}
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                    <Palette className="w-4 h-4 text-amber-600" />
                    <span>لون الشكل</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleApplyColorToAll(editingCell.color)}
                    className="text-xs font-black text-blue-700 hover:text-blue-900 underline cursor-pointer"
                  >
                    تطبيق هذا اللون على جميع الأشكال
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {SHAPE_PALETTE_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        setEditingCell({ ...editingCell, color: hex });
                      }}
                      className={`w-8 h-8 rounded-lg border-2 transition-transform cursor-pointer ${
                        editingCell.color === hex
                          ? 'border-slate-900 scale-110 ring-2 ring-amber-400'
                          : 'border-white shadow-xs hover:scale-105'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer">
                    <span>مخصص</span>
                    <input
                      type="color"
                      value={editingCell.color}
                      onChange={(e) =>
                        setEditingCell({ ...editingCell, color: e.target.value })
                      }
                      className="w-6 h-6 border-0 bg-transparent cursor-pointer"
                    />
                  </label>
                </div>

                <div className="pt-2 border-t border-slate-200/80">
                  <span className="block text-xs font-black text-slate-700 mb-2">
                    نوع الشكل لهذه البطاقة:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {SHAPE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          sound.playClick();
                          setEditingCell({ ...editingCell, shape: opt.id });
                        }}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                          editingCell.shape === opt.id
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* 3. Content Type Tabs: Word | Image | MCQ */}
              <div>
                <span className="block text-xs font-black text-slate-800 mb-2">
                  ماذا يوجد داخل الشكل عند الضغط عليه؟
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'word', label: 'كلمة / عبارة', icon: Type },
                      { id: 'image', label: 'صورة', icon: ImageIcon },
                      { id: 'mcq', label: 'سؤال باختيارات', icon: HelpCircle },
                    ] as { id: TraditionalCellMode; label: string; icon: React.ComponentType<{ className?: string }> }[]
                  ).map((tab) => {
                    const Icon = tab.icon;
                    const active = editingCell.contentMode === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          sound.playClick();
                          setEditingCell({ ...editingCell, contentMode: tab.id });
                        }}
                        className={`py-2.5 px-3 rounded-xl border-2 text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          active
                            ? 'border-slate-900 bg-slate-900 text-white shadow-xs'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Content Fields by Mode */}
              {editingCell.contentMode === 'word' && (
                <div className="space-y-3 rounded-2xl border border-slate-200 p-4 bg-white">
                  <label className="block text-xs font-black text-slate-700">
                    الكلمة أو العبارة المطلوبة
                  </label>
                  <input
                    type="text"
                    value={editingCell.word || ''}
                    onChange={(e) =>
                      setEditingCell({ ...editingCell, word: e.target.value })
                    }
                    placeholder="اكتب الكلمة هنا (مثال: تُفَّاحَةٌ أو أسد)"
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base font-black text-slate-900 focus:outline-none focus:border-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (editingCell.word?.trim()) {
                        setEditingCell({
                          ...editingCell,
                          label: editingCell.word.trim(),
                          hideContentUntilClick: false,
                        });
                      }
                    }}
                    className="text-xs font-black text-amber-700 hover:text-amber-900 underline cursor-pointer"
                  >
                    إظهار الكلمة مباشرة على وجه الشكل
                  </button>
                </div>
              )}

              {/* Image Picker / Uploader (Available in 'image' mode AND optionally in 'mcq' mode) */}
              {(editingCell.contentMode === 'image' || editingCell.contentMode === 'mcq') && (
                <div className="space-y-3 rounded-2xl border border-slate-200 p-4 bg-white">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="text-xs font-black text-slate-800">
                      {editingCell.contentMode === 'mcq'
                        ? 'صورة مرفقة بالسؤال (اختياري)'
                        : 'صورة الشكل'}
                    </span>
                    {editingCell.image && (
                      <button
                        type="button"
                        onClick={() =>
                          setEditingCell({ ...editingCell, image: undefined })
                        }
                        className="inline-flex items-center gap-1 text-xs font-black text-rose-600 hover:text-rose-800 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>حذف الصورة</span>
                      </button>
                    )}
                  </div>

                  {editingCell.image && (
                    <div className="flex items-center gap-4 bg-slate-50 rounded-xl p-3 border border-slate-200">
                      <img
                        src={editingCell.image}
                        alt="معاينة الصورة"
                        className="w-20 h-20 rounded-xl object-cover border border-slate-300 bg-white"
                      />
                      {editingCell.contentMode === 'image' && (
                        <div className="flex-1">
                          <label className="block text-xs font-bold text-slate-600 mb-1">
                            كلمة توضيحية تحت الصورة (اختياري)
                          </label>
                          <input
                            type="text"
                            value={editingCell.word || ''}
                            onChange={(e) =>
                              setEditingCell({ ...editingCell, word: e.target.value })
                            }
                            placeholder="مثال: تُفَّاحَةٌ"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-black text-slate-900"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black text-xs cursor-pointer">
                      <Upload className="w-4 h-4" />
                      <span>{isUploadingImage ? 'جاري الرفع...' : 'رفع صورة من الجهاز'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          handleUploadCellImage(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() => setShowWordGallery((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 font-black text-xs cursor-pointer"
                    >
                      <Layers className="w-4 h-4" />
                      <span>اختيار من صور المنصة</span>
                    </button>
                  </div>

                  <input
                    type="text"
                    value={
                      editingCell.image && !editingCell.image.startsWith('data:')
                        ? editingCell.image
                        : ''
                    }
                    onChange={(e) =>
                      setEditingCell({ ...editingCell, image: e.target.value })
                    }
                    placeholder="أو الصق رابط صورة مباشر https://..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700"
                    dir="ltr"
                  />

                  {imageUploadError && (
                    <p className="text-xs font-bold text-rose-600">{imageUploadError}</p>
                  )}

                  {showWordGallery && (
                    <div className="border-t border-slate-200 pt-3 space-y-2.5">
                      <input
                        type="text"
                        value={gallerySearch}
                        onChange={(e) => setGallerySearch(e.target.value)}
                        placeholder="ابحث في كلمات المنصة (مثال: تفاحة، أسد، كتاب)..."
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                      />
                      <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 max-h-44 overflow-y-auto p-1">
                        {filteredGalleryWords.map((w) => (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() => {
                              sound.playSnap();
                              setEditingCell({
                                ...editingCell,
                                image: w.image,
                                word: editingCell.word || w.word,
                              });
                              setShowWordGallery(false);
                            }}
                            className="rounded-xl border border-slate-200 hover:border-slate-900 p-1.5 flex flex-col items-center gap-1 bg-slate-50 cursor-pointer"
                          >
                            <img
                              src={w.image}
                              alt={w.cleanWord}
                              className="w-11 h-11 rounded-lg object-cover"
                            />
                            <span className="text-[10px] font-black text-slate-800 truncate w-full text-center">
                              {w.word}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* MCQ Fields */}
              {editingCell.contentMode === 'mcq' && (
                <div className="space-y-3 rounded-2xl border border-slate-200 p-4 bg-white">
                  <div>
                    <label className="block text-xs font-black text-slate-700 mb-1.5">
                      نص السؤال
                    </label>
                    <input
                      type="text"
                      value={editingCell.question || ''}
                      onChange={(e) =>
                        setEditingCell({ ...editingCell, question: e.target.value })
                      }
                      placeholder="مثال: ما الحرف الأول في كلمة تفاحة؟"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-black text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-slate-700">
                        الاختيارات (اضغط علامة ✓ لتحديد الإجابة الصحيحة)
                      </span>
                      {(editingCell.options?.length || 0) < 6 && (
                        <button
                          type="button"
                          onClick={() => {
                            const opts = [...(editingCell.options || [])];
                            opts.push(`خيار ${opts.length + 1}`);
                            setEditingCell({ ...editingCell, options: opts });
                          }}
                          className="inline-flex items-center gap-1 text-xs font-black text-blue-700 hover:text-blue-900 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>إضافة اختيار</span>
                        </button>
                      )}
                    </div>

                    {(editingCell.options || []).map((opt, idx) => {
                      const isCorrect = (editingCell.correctIndex ?? 0) === idx;
                      return (
                        <div key={idx} className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              sound.playClick();
                              setEditingCell({ ...editingCell, correctIndex: idx });
                            }}
                            title="تعيين كإجابة صحيحة"
                            className={`w-10 h-10 rounded-xl border-2 flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                              isCorrect
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : 'bg-slate-50 border-slate-300 text-slate-400 hover:border-emerald-400'
                            }`}
                          >
                            <Check className="w-5 h-5" />
                          </button>

                          <input
                            type="text"
                            value={opt}
                            onChange={(e) => {
                              const nextOpts = [...(editingCell.options || [])];
                              nextOpts[idx] = e.target.value;
                              setEditingCell({ ...editingCell, options: nextOpts });
                            }}
                            className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold text-slate-900"
                          />

                          {(editingCell.options?.length || 0) > 2 && (
                            <button
                              type="button"
                              onClick={() => {
                                const nextOpts = (editingCell.options || []).filter(
                                  (_, i) => i !== idx
                                );
                                let nextCorrect = editingCell.correctIndex ?? 0;
                                if (nextCorrect >= nextOpts.length) nextCorrect = 0;
                                setEditingCell({
                                  ...editingCell,
                                  options: nextOpts,
                                  correctIndex: nextCorrect,
                                });
                              }}
                              className="w-9 h-9 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center shrink-0 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setEditingCell(null)}
                className="px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-700 font-bold text-sm hover:bg-slate-100 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleSaveEditedCell}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-black text-sm shadow-sm cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>حفظ تعديل الشكل</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PLAY MODE POPUP MODAL (Word / Image / MCQ Challenge) */}
      {playingCell && (
        <div
          className="fixed inset-0 z-[10000] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPlayingCell(null)}
        >
          <div
            className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="px-6 py-4 flex items-center justify-between text-white"
              style={{ backgroundColor: playingCell.color }}
            >
              <span className="text-base sm:text-lg font-black">
                بطاقة {playingCell.label}
              </span>
              <button
                type="button"
                onClick={() => setPlayingCell(null)}
                className="w-9 h-9 rounded-xl bg-white/20 hover:bg-white/30 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 text-center space-y-5">
              {playingCell.image && (
                <img
                  src={playingCell.image}
                  alt={playingCell.word || playingCell.label}
                  className="w-44 h-44 mx-auto rounded-2xl object-cover border-2 border-slate-200 shadow-sm bg-slate-50"
                />
              )}

              {playingCell.contentMode === 'mcq' ? (
                <>
                  <h3 className="text-xl sm:text-2xl font-black text-slate-900 leading-snug">
                    {playingCell.question || 'اختر الإجابة الصحيحة:'}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-right">
                    {(playingCell.options || []).map((opt, idx) => {
                      const isPicked = selectedOptionIdx === idx;
                      const isRight = (playingCell.correctIndex ?? 0) === idx;
                      let btnStyle =
                        'border-slate-200 bg-slate-50 hover:border-slate-900 hover:bg-white text-slate-900';
                      if (playFeedback !== 'idle') {
                        if (isRight) {
                          btnStyle = 'border-emerald-600 bg-emerald-50 text-emerald-900';
                        } else if (isPicked) {
                          btnStyle = 'border-rose-500 bg-rose-50 text-rose-900';
                        }
                      }
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handlePlayAnswerOption(idx)}
                          className={`px-4 py-3.5 rounded-2xl border-2 font-black text-base transition-all flex items-center justify-between gap-2 cursor-pointer ${btnStyle}`}
                        >
                          <span>{opt}</span>
                          {playFeedback !== 'idle' && isRight && (
                            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                          )}
                          {playFeedback !== 'idle' && isPicked && !isRight && (
                            <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {playFeedback === 'correct' && (
                    <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-emerald-800 font-black text-sm">
                      أحسنت! إجابة صحيحة 🌟
                    </div>
                  )}
                  {playFeedback === 'wrong' && (
                    <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-rose-800 font-black text-sm">
                      حاول مرة أخرى! يمكنك اختيار إجابة أخرى.
                    </div>
                  )}
                </>
              ) : (
                <>
                  {playingCell.word && (
                    <div className="text-3xl sm:text-4xl font-black text-slate-900 py-2">
                      {playingCell.word}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    {playingCell.word && (
                      <button
                        type="button"
                        onClick={() => sound.speakArabic(playingCell.word || '')}
                        className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-900 font-black text-sm cursor-pointer"
                      >
                        <Volume2 className="w-4 h-4" />
                        <span>استمع للنطق</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleMarkRevealComplete}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm shadow-sm cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>إتمام وتحصيل نجمة ⭐</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
