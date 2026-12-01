import React, { useState, useMemo, useEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  Calculator,
  CheckCircle2,
  Dices,
  Disc3,
  Edit3,
  Eye,
  FolderKanban,
  Gamepad2,
  Gift,
  GitCompareArrows,
  Grid3X3,
  HelpCircle,
  Layers,
  Play,
  Plus,
  Puzzle,
  Search,
  SearchCheck,
  Shapes,
  Sparkles,
  SpellCheck,
  Target,
} from 'lucide-react';
import { ClassroomGame, WordItem } from '../types';
import { sound } from '../utils/audio';
import { ShapeRenderer } from './ShapeRenderer';
import { TraditionalShapeGame } from './TraditionalShapeGame';
import { GamePlayEngines } from './GamePlayEngines';
import { GameEditorModal } from './GameEditorModal';

interface MyGamesStudioProps {
  games: ClassroomGame[];
  words: WordItem[];
  initialGameId?: string | null;
  onClearInitialGameId?: () => void;
  onSaveGame: (updated: ClassroomGame) => Promise<void>;
  onDeleteCustomGame: (gameId: string) => Promise<boolean | void>;
  onBack: () => void;
}

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Shapes,
  Layers,
  CheckCircle2,
  Grid3X3,
  GitCompareArrows,
  Disc3,
  FolderKanban,
  Puzzle,
  SpellCheck,
  Target,
  Gift,
  Dices,
  Eye,
  Sparkles,
  ArrowRightLeft,
  Calculator,
  HelpCircle,
  SearchCheck,
  Gamepad2,
};

export const MyGamesStudio: React.FC<MyGamesStudioProps> = ({
  games,
  words,
  initialGameId,
  onClearInitialGameId,
  onSaveGame,
  onDeleteCustomGame,
  onBack,
}) => {
  const [activeGameId, setActiveGameId] = useState<string | null>(initialGameId || null);
  const [editingGame, setEditingGame] = useState<{ game: ClassroomGame; isNew: boolean } | null>(
    null
  );
  const [selectedCategory, setSelectedCategory] = useState<string>('الكل');
  const [searchQuery, setSearchQuery] = useState<string>('');

  useEffect(() => {
    if (initialGameId) {
      setActiveGameId(initialGameId);
      onClearInitialGameId?.();
    }
  }, [initialGameId, onClearInitialGameId]);

  const activeGame = useMemo(
    () => games.find((g) => g.id === activeGameId) || null,
    [games, activeGameId]
  );

  const traditionalGame = useMemo(
    () => games.find((g) => g.engine === 'traditional_shapes') || null,
    [games]
  );

  const otherGames = useMemo(
    () => games.filter((g) => g.engine !== 'traditional_shapes'),
    [games]
  );

  const categories = useMemo(() => {
    const set = new Set<string>(['الكل']);
    otherGames.forEach((g) => {
      if (g.categoryLabel) set.add(g.categoryLabel);
    });
    return Array.from(set);
  }, [otherGames]);

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim();
    return otherGames.filter((g) => {
      const catMatch = selectedCategory === 'الكل' || g.categoryLabel === selectedCategory;
      const searchMatch =
        !q || g.title.includes(q) || g.description.includes(q) || g.categoryLabel.includes(q);
      return catMatch && searchMatch;
    });
  }, [otherGames, selectedCategory, searchQuery]);

  const handleCreateNewGame = () => {
    sound.playClick();
    const newGame: ClassroomGame = {
      id: `custom_game_${Date.now()}`,
      title: 'لعبة صفية جديدة',
      description: 'اختر الإجابة الصحيحة أو طابق البطاقات حسب إعدادات المعلم.',
      engine: 'mcq',
      accentColor: '#2563EB',
      iconName: 'Gamepad2',
      categoryLabel: 'تصميم المعلم',
      items: [
        {
          id: `item_${Date.now()}_1`,
          prompt: 'السؤال الأول: ما اسم الصورة؟',
          options: ['الخيار الأول', 'الخيار الثاني', 'الخيار الثالث'],
          correctIndex: 0,
        },
      ],
      updatedAtMs: Date.now(),
    };
    setEditingGame({ game: newGame, isNew: true });
  };

  // If currently inside a game -> render its engine!
  if (activeGame) {
    if (activeGame.engine === 'traditional_shapes') {
      return (
        <TraditionalShapeGame
          game={activeGame}
          words={words}
          onSaveGame={onSaveGame}
          onBack={() => setActiveGameId(null)}
        />
      );
    }

    return (
      <>
        <GamePlayEngines
          game={activeGame}
          onEditGame={() => setEditingGame({ game: activeGame, isNew: false })}
          onBack={() => setActiveGameId(null)}
        />
        {editingGame && (
          <GameEditorModal
            game={editingGame.game}
            isNew={editingGame.isNew}
            words={words}
            onSave={onSaveGame}
            onDeleteCustomGame={async (id) => {
              await onDeleteCustomGame(id);
              setActiveGameId(null);
            }}
            onClose={() => setEditingGame(null)}
          />
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50" dir="rtl">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onBack();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-black text-sm cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>العودة للمنصة</span>
            </button>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2">
                <Gamepad2 className="w-6 h-6 text-violet-600" />
                <span>ألعابي التفاعلية</span>
              </h1>
              <p className="text-xs font-medium text-slate-500">
                {games.length} لعبة تعليمية متنوعة · قابلة للتعديل الكامل في الأسئلة والاختيارات والصور
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCreateNewGame}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-black text-sm shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة لعبة جديدة</span>
          </button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-7">
        {/* Highlighted Card: لعبة تقليدية */}
        {traditionalGame && (
          <section className="rounded-3xl bg-slate-900 text-white p-6 sm:p-7 shadow-lg border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="text-xs font-black text-amber-400">
                الأكثر مرونة للمعلم · تصميم فوري داخل الحصة
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-white">
                {traditionalGame.title}
              </h2>
              <p className="text-sm sm:text-base font-medium text-slate-300 leading-relaxed">
                {traditionalGame.description}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  id="btn-launch-traditional-game"
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setActiveGameId(traditionalGame.id);
                  }}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm sm:text-base shadow-md active:scale-95 transition-all cursor-pointer"
                >
                  <Shapes className="w-5 h-5" />
                  <span>فتح اللعبة التقليدية واختيار الأشكال</span>
                  <ArrowLeft className="w-4 h-4" />
                </button>
                {traditionalGame.traditionalConfig?.hasStartedBoard && (
                  <span className="text-xs font-bold text-slate-300 tabular-nums">
                    اللوحة الحالية: {traditionalGame.traditionalConfig.shapeCount} أشكال محفوظة
                  </span>
                )}
              </div>
            </div>

            {/* Live visual shapes showcase */}
            <div className="flex items-center justify-center gap-3 shrink-0">
              <div className="w-20 h-20 sm:w-24 sm:h-24">
                <ShapeRenderer shape="circle" color="#2563EB" label="دائرة" />
              </div>
              <div className="w-20 h-20 sm:w-24 sm:h-24">
                <ShapeRenderer shape="square" color="#059669" label="مربع" />
              </div>
              <div className="w-20 h-20 sm:w-24 sm:h-24">
                <ShapeRenderer shape="triangle" color="#DC2626" label="مثلث" />
              </div>
              <div className="w-20 h-20 sm:w-24 sm:h-24 hidden sm:flex">
                <ShapeRenderer shape="star" color="#D97706" label="نجمة" />
              </div>
            </div>
          </section>
        )}

        {/* Filter & Search Bar */}
        <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {categories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setSelectedCategory(cat);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-black transition-all cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-700 hover:border-slate-400'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث عن لعبة..."
              className="w-full pr-10 pl-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-bold text-slate-900 focus:outline-none focus:border-slate-900"
            />
          </div>
        </section>

        {/* 17+ Editable Games Grid */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredGames.map((g) => {
            const IconComponent = ICON_MAP[g.iconName] || Gamepad2;
            return (
              <article
                key={g.id}
                className="bg-white rounded-3xl border border-slate-200 shadow-xs hover:shadow-md transition-shadow p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className="w-12 h-12 rounded-2xl text-white flex items-center justify-center shrink-0 shadow-xs"
                      style={{ backgroundColor: g.accentColor }}
                    >
                      <IconComponent className="w-6 h-6" />
                    </div>
                    <span className="text-xs font-bold text-slate-500 text-left tabular-nums">
                      {g.categoryLabel} · {g.items.length} عناصر
                    </span>
                  </div>

                  <div>
                    <h3 className="text-lg font-black text-slate-900 leading-snug">
                      {g.title}
                    </h3>
                    <p className="text-xs sm:text-sm font-medium text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                      {g.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setActiveGameId(g.id);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black text-xs sm:text-sm transition-colors cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-white" />
                    <span>العب الآن</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setEditingGame({ game: g, isNew: false });
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 font-black text-xs sm:text-sm transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                    <span>تعديل</span>
                  </button>
                </div>
              </article>
            );
          })}
        </section>

        {filteredGames.length === 0 && (
          <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-2">
            <p className="text-base font-black text-slate-800">لا توجد ألعاب مطابقة للبحث</p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('الكل');
                setSearchQuery('');
              }}
              className="text-xs font-black text-blue-700 underline cursor-pointer"
            >
              عرض جميع الألعاب
            </button>
          </div>
        )}
      </div>

      {/* Editor Modal */}
      {editingGame && (
        <GameEditorModal
          game={editingGame.game}
          isNew={editingGame.isNew}
          words={words}
          onSave={onSaveGame}
          onDeleteCustomGame={onDeleteCustomGame}
          onClose={() => setEditingGame(null)}
        />
      )}
    </div>
  );
};
