import React, { useState, useMemo } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Image as ImageIcon,
  Layers,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  ClassroomGame,
  EditableGameItem,
  FlexibleItemMode,
  MiniGameEngineType,
  WordItem,
} from '../types';
import { DEFAULT_CLASSROOM_GAMES, SHAPE_PALETTE_COLORS } from '../data/defaultGames';
import { compressGameImageFile } from '../utils/gameStorage';
import { sound } from '../utils/audio';

interface GameEditorModalProps {
  game: ClassroomGame;
  isNew?: boolean;
  words: WordItem[];
  onSave: (updated: ClassroomGame) => Promise<void>;
  onDeleteCustomGame?: (gameId: string) => Promise<boolean | void>;
  onClose: () => void;
}

const ENGINE_OPTIONS: { id: MiniGameEngineType; label: string }[] = [
  { id: 'mcq', label: 'اختيار من متعدد مع صور' },
  { id: 'true_false', label: 'صح أم خطأ' },
  { id: 'memory_match', label: 'تطابق الذاكرة (صور وكلمات)' },
  { id: 'connect_pairs', label: 'التوصيل بين عمودين' },
  { id: 'spin_wheel', label: 'عجلة الحظ الصفية' },
  { id: 'category_sort', label: 'سلال التصنيف' },
  { id: 'fill_blank', label: 'أكمل الفراغ' },
  { id: 'word_scramble', label: 'ترتيب الحروف لتكوين كلمة' },
  { id: 'whack_correct', label: 'صياد الإجابات الصحيحة' },
  { id: 'mystery_boxes', label: 'صناديق الكنز السرية' },
  { id: 'board_race', label: 'سباق النرد والمحطات' },
  { id: 'reveal_picture', label: 'اكشف المربعات وخمّن الصورة' },
  { id: 'sequence_order', label: 'ترتيب الجملة أو الأرقام' },
  { id: 'odd_one_out', label: 'استخرج المختلف' },
];

const FLEXIBLE_MODE_OPTIONS: { id: FlexibleItemMode; label: string }[] = [
  { id: 'default', label: 'الوضع الافتراضي للعبة' },
  { id: 'word', label: 'كلمة بارزة فقط' },
  { id: 'image', label: 'صورة + كلمة' },
  { id: 'question_mcq', label: 'سؤال باختيارات' },
  { id: 'true_false', label: 'صح أم خطأ' },
  { id: 'order_sequence', label: 'ترتيب كلمات / جمل / أرقام' },
  { id: 'order_letters', label: 'ترتيب حروف كلمة' },
  { id: 'all_combined', label: 'الكل معاً (كلمة + صورة + سؤال + اختيارات/ترتيب)' },
];

export const GameEditorModal: React.FC<GameEditorModalProps> = ({
  game,
  isNew = false,
  words,
  onSave,
  onDeleteCustomGame,
  onClose,
}) => {
  const [draft, setDraft] = useState<ClassroomGame>(() => ({
    ...game,
    categories: game.categories ? [...game.categories] : undefined,
    items: (game.items || []).map((it) => ({
      ...it,
      options: it.options ? [...it.options] : undefined,
      orderItems: it.orderItems ? [...it.orderItems] : undefined,
    })),
  }));

  const [galleryForItemId, setGalleryForItemId] = useState<string | null>(null);
  const [gallerySearch, setGallerySearch] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const builtInDefault = useMemo(
    () => DEFAULT_CLASSROOM_GAMES.find((g) => g.id === game.id),
    [game.id]
  );

  const filteredGalleryWords = useMemo(() => {
    const q = gallerySearch.trim();
    if (!q) return words.slice(0, 18);
    return words
      .filter((w) => w.word.includes(q) || w.cleanWord.includes(q))
      .slice(0, 18);
  }, [words, gallerySearch]);

  const engineUsesOptions =
    draft.engine === 'mcq' ||
    draft.engine === 'fill_blank' ||
    draft.engine === 'odd_one_out' ||
    draft.engine === 'board_race' ||
    draft.engine === 'reveal_picture' ||
    draft.engine === 'spin_wheel' ||
    draft.engine === 'mystery_boxes' ||
    draft.engine === 'sequence_order';

  const engineUsesCorrectIndex =
    draft.engine === 'mcq' ||
    draft.engine === 'fill_blank' ||
    draft.engine === 'odd_one_out' ||
    draft.engine === 'board_race' ||
    draft.engine === 'reveal_picture' ||
    draft.engine === 'spin_wheel' ||
    draft.engine === 'mystery_boxes' ||
    draft.engine === 'category_sort';

  const engineUsesIsCorrect =
    draft.engine === 'true_false' || draft.engine === 'whack_correct';

  const updateItem = (itemId: string, patch: Partial<EditableGameItem>) => {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.map((it) => (it.id === itemId ? { ...it, ...patch } : it)),
    }));
  };

  const handleAddItem = () => {
    sound.playClick();
    const newId = `item_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const newItem: EditableGameItem = {
      id: newId,
      prompt:
        draft.engine === 'word_scramble'
          ? 'قلم'
          : draft.engine === 'sequence_order'
            ? 'رتّب الكلمات لتكوين الجملة:'
            : 'سؤال أو بطاقة جديدة',
      subPrompt: '',
      options: engineUsesOptions ? ['الخيار الأول', 'الخيار الثاني', 'الخيار الثالث'] : undefined,
      correctIndex: engineUsesCorrectIndex ? 0 : undefined,
      isCorrect: engineUsesIsCorrect ? true : undefined,
      color:
        draft.engine === 'spin_wheel' || draft.engine === 'mystery_boxes'
          ? SHAPE_PALETTE_COLORS[draft.items.length % SHAPE_PALETTE_COLORS.length]
          : undefined,
    };
    setDraft((prev) => ({
      ...prev,
      items: [...prev.items, newItem],
    }));
  };

  const handleMoveItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draft.items.length) return;
    sound.playClick();
    const next = [...draft.items];
    [next[idx], next[target]] = [next[target], next[idx]];
    setDraft((prev) => ({ ...prev, items: next }));
  };

  const handleUploadItemImage = async (itemId: string, file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    try {
      const compressed = await compressGameImageFile(file, 480, 68000);
      updateItem(itemId, { image: compressed });
      sound.playSnap();
    } catch {
      setErrorMsg('تعذر تحميل الصورة المختارة.');
    }
  };

  const handleSaveClick = async () => {
    if (!draft.title.trim()) {
      setErrorMsg('يرجى إدخال اسم اللعبة.');
      return;
    }
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const cleaned: ClassroomGame = {
        ...draft,
        title: draft.title.trim(),
        description: draft.description.trim(),
        categoryLabel: draft.categoryLabel.trim() || 'ألعاب تفاعلية',
        items: draft.items.slice(0, 60).map((it) => {
          const cleanOrder = it.orderItems
            ? it.orderItems.map((o) => o.trim()).filter(Boolean).slice(0, 12)
            : undefined;
          const cleanOpts = it.options
            ? it.options.map((o) => o.trim()).filter(Boolean).slice(0, 8)
            : undefined;
          return {
            ...it,
            prompt: it.prompt.trim() || it.displayWord?.trim() || 'بطاقة',
            subPrompt: it.subPrompt?.trim() || undefined,
            displayWord: it.displayWord?.trim() || undefined,
            customMode: it.customMode && it.customMode !== 'default' ? it.customMode : undefined,
            options: cleanOpts && cleanOpts.length > 0 ? cleanOpts : undefined,
            orderItems: cleanOrder && cleanOrder.length > 0 ? cleanOrder : undefined,
          };
        }),
        updatedAtMs: Date.now(),
      };
      await onSave(cleaned);
      sound.playSuccess();
      onClose();
    } catch {
      setErrorMsg('حدث خطأ أثناء حفظ اللعبة. تأكد من الاتصال وحاول مجدداً.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[10000] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      dir="rtl"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-slate-900">
              {isNew ? 'إضافة لعبة جديدة مخصصة' : `تعديل لعبة: ${game.title}`}
            </h2>
            <p className="text-xs font-medium text-slate-500">
              عدّل الأسئلة والاختيارات والصور والألوان كما تشاء، وتُحفظ التعديلات في المنصة مباشرة
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-6">
          {errorMsg && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-black text-rose-800">
              {errorMsg}
            </div>
          )}

          {/* Game Metadata */}
          <section className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">اسم اللعبة</label>
                <input
                  type="text"
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-black text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">التصنيف</label>
                <input
                  type="text"
                  value={draft.categoryLabel}
                  onChange={(e) => setDraft({ ...draft, categoryLabel: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">وصف اللعبة للطلاب</label>
              <input
                type="text"
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-800"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-center">
              {isNew && (
                <div>
                  <label className="block text-xs font-black text-slate-700 mb-1">
                    نمط اللعبة التفاعلي
                  </label>
                  <select
                    value={draft.engine}
                    onChange={(e) =>
                      setDraft({ ...draft, engine: e.target.value as MiniGameEngineType })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-black text-slate-900"
                  >
                    {ENGINE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <span className="block text-xs font-black text-slate-700 mb-1.5">لون البطاقة</span>
                <div className="flex flex-wrap gap-1.5">
                  {SHAPE_PALETTE_COLORS.slice(0, 9).map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setDraft({ ...draft, accentColor: hex })}
                      className={`w-7 h-7 rounded-lg border-2 cursor-pointer ${
                        draft.accentColor === hex
                          ? 'border-slate-900 scale-110 ring-2 ring-amber-400'
                          : 'border-white shadow-xs'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Categories / Rule editing for category_sort and whack_correct */}
            {(draft.engine === 'category_sort' || draft.engine === 'whack_correct') && (
              <div className="pt-2 border-t border-slate-200 space-y-2">
                <span className="block text-xs font-black text-slate-800">
                  {draft.engine === 'category_sort'
                    ? 'أسماء السلال للتصنيف:'
                    : 'تعليمة الصيد الظاهرة أعلى اللعبة:'}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(draft.categories && draft.categories.length > 0
                    ? draft.categories
                    : draft.engine === 'category_sort'
                      ? ['المجموعة الأولى', 'المجموعة الثانية']
                      : ['اصطد البطاقات الصحيحة']
                  ).map((cat, cIdx) => (
                    <input
                      key={cIdx}
                      type="text"
                      value={cat}
                      onChange={(e) => {
                        const base =
                          draft.categories && draft.categories.length > 0
                            ? [...draft.categories]
                            : draft.engine === 'category_sort'
                              ? ['المجموعة الأولى', 'المجموعة الثانية']
                              : ['اصطد البطاقات الصحيحة'];
                        base[cIdx] = e.target.value;
                        setDraft({ ...draft, categories: base });
                      }}
                      className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-black text-slate-900"
                    />
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Items Editor */}
          <section className="space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="text-base font-black text-slate-900">
                الأسئلة والبطاقات والاختيارات ({draft.items.length})
              </h3>
              <button
                type="button"
                onClick={handleAddItem}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-black text-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة بطاقة / سؤال</span>
              </button>
            </div>

            <div className="space-y-4">
              {draft.items.map((item, idx) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                    <span className="text-xs font-black text-slate-700 tabular-nums">
                      عنصر رقم {idx + 1}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveItem(idx, -1)}
                        className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 disabled:opacity-35 flex items-center justify-center cursor-pointer"
                        title="تحريك للأعلى"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === draft.items.length - 1}
                        onClick={() => handleMoveItem(idx, 1)}
                        className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 disabled:opacity-35 flex items-center justify-center cursor-pointer"
                        title="تحريك للأسفل"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          sound.playClick();
                          setDraft((prev) => ({
                            ...prev,
                            items: prev.items.filter((x) => x.id !== item.id),
                          }));
                        }}
                        className="w-8 h-8 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center cursor-pointer"
                        title="حذف"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Flexible Display Mode Selector for ANY Game */}
                  <div className="rounded-xl bg-amber-50/70 border border-amber-200/80 p-3 flex flex-wrap items-center justify-between gap-2">
                    <label className="text-[11px] font-black text-amber-950">
                      نوع التحدي في هذا العنصر (اختياري — اتركه افتراضياً أو اختر أي نوع):
                    </label>
                    <select
                      value={item.customMode || 'default'}
                      onChange={(e) => {
                        const nextMode = e.target.value as FlexibleItemMode;
                        const patch: Partial<EditableGameItem> = { customMode: nextMode };
                        if (
                          (nextMode === 'question_mcq' || nextMode === 'all_combined') &&
                          (!item.options || item.options.length === 0)
                        ) {
                          patch.options = ['الخيار الأول', 'الخيار الثاني', 'الخيار الثالث'];
                          patch.correctIndex = 0;
                        }
                        if (nextMode === 'true_false' && item.isCorrect === undefined) {
                          patch.isCorrect = true;
                        }
                        if (
                          (nextMode === 'order_sequence' || nextMode === 'all_combined') &&
                          (!item.orderItems || item.orderItems.length === 0)
                        ) {
                          patch.orderItems =
                            nextMode === 'order_sequence'
                              ? ['العنصر ١', 'العنصر ٢', 'العنصر ٣']
                              : undefined;
                        }
                        updateItem(item.id, patch);
                      }}
                      className="px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-xs font-black text-slate-900 cursor-pointer"
                    >
                      {FLEXIBLE_MODE_OPTIONS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Prompt + DisplayWord + SubPrompt */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-black text-slate-600 mb-1">
                        كلمة بارزة للعرض والنطق (اختياري)
                      </label>
                      <input
                        type="text"
                        value={item.displayWord || ''}
                        onChange={(e) => updateItem(item.id, { displayWord: e.target.value })}
                        placeholder="مثال: تُفَّاحَةٌ"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-black text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-black text-slate-600 mb-1">
                        {draft.engine === 'word_scramble'
                          ? 'الكلمة الصحيحة (سيتم بعثرة حروفها)'
                          : draft.engine === 'connect_pairs' || draft.engine === 'memory_match'
                            ? 'الكلمة / العبارة'
                            : 'نص السؤال أو العبارة'}
                      </label>
                      <input
                        type="text"
                        value={item.prompt}
                        onChange={(e) => updateItem(item.id, { prompt: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-black text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-black text-slate-600 mb-1">
                        {draft.engine === 'connect_pairs'
                          ? 'وصف / لغز للعمود المقابل (اختياري)'
                          : 'تلميح أو شرح الإجابة (اختياري)'}
                      </label>
                      <input
                        type="text"
                        value={item.subPrompt || ''}
                        onChange={(e) => updateItem(item.id, { subPrompt: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-medium text-slate-800"
                      />
                    </div>
                  </div>

                  {/* Image Picker Row */}
                  <div className="flex flex-wrap items-center gap-3 bg-slate-50 rounded-xl p-3 border border-slate-200">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.prompt}
                        className="w-14 h-14 rounded-xl object-cover border border-slate-300 bg-white shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-xl border border-dashed border-slate-300 bg-white flex items-center justify-center text-slate-400 shrink-0">
                        <ImageIcon className="w-5 h-5" />
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 flex-1">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white font-black text-xs cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>رفع صورة</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            handleUploadItemImage(item.id, e.target.files?.[0]);
                            e.target.value = '';
                          }}
                        />
                      </label>

                      <button
                        type="button"
                        onClick={() =>
                          setGalleryForItemId((cur) => (cur === item.id ? null : item.id))
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-100 text-amber-950 font-black text-xs cursor-pointer"
                      >
                        <Layers className="w-3.5 h-3.5" />
                        <span>صور المنصة</span>
                      </button>

                      {item.image && (
                        <button
                          type="button"
                          onClick={() => updateItem(item.id, { image: undefined })}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 font-black text-xs cursor-pointer"
                        >
                          حذف الصورة
                        </button>
                      )}
                    </div>
                  </div>

                  {galleryForItemId === item.id && (
                    <div className="rounded-xl border border-slate-200 p-3 bg-slate-50 space-y-2">
                      <input
                        type="text"
                        value={gallerySearch}
                        onChange={(e) => setGallerySearch(e.target.value)}
                        placeholder="ابحث في كلمات المنصة..."
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold bg-white"
                      />
                      <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 max-h-36 overflow-y-auto">
                        {filteredGalleryWords.map((w) => (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() => {
                              sound.playSnap();
                              updateItem(item.id, { image: w.image });
                              setGalleryForItemId(null);
                            }}
                            className="rounded-lg border border-slate-200 hover:border-slate-900 bg-white p-1 flex flex-col items-center gap-1 cursor-pointer"
                          >
                            <img src={w.image} alt={w.cleanWord} className="w-10 h-10 object-cover rounded-md" />
                            <span className="text-[10px] font-black truncate w-full text-center">
                              {w.word}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Quick Unlock Pills so teacher can add MCQ, True/False, or Ordering to ANY card in ANY game */}
                  {(() => {
                    const mode = item.customMode || 'default';
                    const showMcqSection =
                      (engineUsesOptions && draft.engine !== 'sequence_order') ||
                      mode === 'question_mcq' ||
                      mode === 'all_combined' ||
                      Boolean(item.options && item.options.length > 0 && draft.engine !== 'sequence_order');
                    const showOrderSection =
                      draft.engine === 'sequence_order' ||
                      mode === 'order_sequence' ||
                      mode === 'order_letters' ||
                      (mode === 'all_combined' && Boolean(item.orderItems && item.orderItems.length > 0)) ||
                      Boolean(item.orderItems && item.orderItems.length > 0);
                    const showTfSection =
                      engineUsesIsCorrect || mode === 'true_false';

                    const activeOrderList =
                      item.orderItems && item.orderItems.length > 0
                        ? item.orderItems
                        : draft.engine === 'sequence_order' && item.options
                          ? item.options
                          : [];

                    return (
                      <div className="space-y-3">
                        {/* Quick Add Buttons */}
                        {(!showMcqSection || !showOrderSection || !showTfSection) && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <span className="text-[11px] font-black text-slate-500">
                              أضف للعنصر:
                            </span>
                            {!showMcqSection && (
                              <button
                                type="button"
                                onClick={() => {
                                  sound.playClick();
                                  updateItem(item.id, {
                                    options: ['الخيار الأول', 'الخيار الثاني', 'الخيار الثالث'],
                                    correctIndex: 0,
                                    customMode:
                                      mode === 'default' && !engineUsesOptions
                                        ? 'all_combined'
                                        : mode,
                                  });
                                }}
                                className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-900 font-black text-[11px] cursor-pointer"
                              >
                                + إضافة اختيارات
                              </button>
                            )}
                            {!showOrderSection && (
                              <button
                                type="button"
                                onClick={() => {
                                  sound.playClick();
                                  updateItem(item.id, {
                                    orderItems: ['الكلمة ١', 'الكلمة ٢', 'الكلمة ٣'],
                                    customMode:
                                      mode === 'default' && draft.engine !== 'sequence_order'
                                        ? 'all_combined'
                                        : mode,
                                  });
                                }}
                                className="px-2.5 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-900 font-black text-[11px] cursor-pointer"
                              >
                                + إضافة ترتيب كلمات / خطوات
                              </button>
                            )}
                            {!showTfSection && (
                              <button
                                type="button"
                                onClick={() => {
                                  sound.playClick();
                                  updateItem(item.id, {
                                    isCorrect: true,
                                    customMode: 'true_false',
                                  });
                                }}
                                className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 font-black text-[11px] cursor-pointer"
                              >
                                + تفعيل صح / خطأ
                              </button>
                            )}
                          </div>
                        )}

                        {/* Options / MCQ Editor */}
                        {showMcqSection && (
                          <div className="space-y-2 pt-1 rounded-xl border border-slate-200 p-3 bg-slate-50/60">
                            <div className="flex items-center justify-between flex-wrap gap-2">
                              <span className="text-[11px] font-black text-slate-700">
                                الاختيارات (اضغط ✓ لتحديد الإجابة الصحيحة):
                              </span>
                              <div className="flex items-center gap-2">
                                {(item.options?.length || 0) < 6 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const next = [...(item.options || [])];
                                      next.push(`خيار ${next.length + 1}`);
                                      updateItem(item.id, { options: next });
                                    }}
                                    className="text-xs font-black text-blue-700 hover:text-blue-900 cursor-pointer"
                                  >
                                    + إضافة اختيار
                                  </button>
                                )}
                                {!engineUsesOptions && item.options && (
                                  <button
                                    type="button"
                                    onClick={() => updateItem(item.id, { options: undefined })}
                                    className="text-[11px] font-bold text-rose-600 cursor-pointer"
                                  >
                                    إزالة الاختيارات
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {(item.options || []).map((opt, oIdx) => {
                                const isCorrect = (item.correctIndex ?? 0) === oIdx;
                                return (
                                  <div key={oIdx} className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => updateItem(item.id, { correctIndex: oIdx })}
                                      className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer ${
                                        isCorrect
                                          ? 'bg-emerald-600 border-emerald-600 text-white'
                                          : 'bg-white border-slate-300 text-slate-400'
                                      }`}
                                    >
                                      <Check className="w-4 h-4" />
                                    </button>
                                    <input
                                      type="text"
                                      value={opt}
                                      onChange={(e) => {
                                        const next = [...(item.options || [])];
                                        next[oIdx] = e.target.value;
                                        updateItem(item.id, { options: next });
                                      }}
                                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900"
                                    />
                                    {(item.options?.length || 0) > 2 && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const next = (item.options || []).filter((_, i) => i !== oIdx);
                                          updateItem(item.id, {
                                            options: next,
                                            correctIndex:
                                              (item.correctIndex ?? 0) >= next.length
                                                ? 0
                                                : item.correctIndex,
                                          });
                                        }}
                                        className="w-7 h-7 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0 cursor-pointer"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* Sequence / Letter Ordering Editor */}
                        {showOrderSection && (
                          <div className="space-y-2 pt-1 rounded-xl border border-purple-200 p-3 bg-purple-50/40">
                            <div className="flex items-center justify-between flex-wrap gap-2">
                              <span className="text-[11px] font-black text-purple-950">
                                عناصر الترتيب بالترتيب الصحيح (ستظهر مبعثرة للطالب):
                              </span>
                              <div className="flex items-center gap-2">
                                {(item.displayWord || item.prompt) && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const src = (item.displayWord || item.prompt || '').trim();
                                      const wordsSplit = src.split(/\s+/).filter(Boolean);
                                      const result =
                                        wordsSplit.length >= 2
                                          ? wordsSplit
                                          : Array.from(src.replace(/[\u064B-\u065F\u0670\s]/g, ''));
                                      if (result.length >= 2) {
                                        updateItem(item.id, {
                                          orderItems: result.slice(0, 12),
                                        });
                                      }
                                    }}
                                    className="text-[11px] font-black text-purple-700 hover:text-purple-950 underline cursor-pointer"
                                  >
                                    تقسيم تلقائي من الكلمة/العبارة
                                  </button>
                                )}
                                {activeOrderList.length < 12 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const next = [...activeOrderList];
                                      next.push(`عنصر ${next.length + 1}`);
                                      updateItem(
                                        item.id,
                                        draft.engine === 'sequence_order' && !item.orderItems
                                          ? { options: next, orderItems: next }
                                          : { orderItems: next }
                                      );
                                    }}
                                    className="text-xs font-black text-purple-700 hover:text-purple-900 cursor-pointer"
                                  >
                                    + إضافة عنصر
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                              {activeOrderList.map((ord, oIdx) => (
                                <div key={oIdx} className="flex items-center gap-1.5">
                                  <span className="w-6 h-6 rounded-md bg-purple-700 text-white text-[11px] font-black flex items-center justify-center shrink-0 tabular-nums">
                                    {oIdx + 1}
                                  </span>
                                  <input
                                    type="text"
                                    value={ord}
                                    onChange={(e) => {
                                      const next = [...activeOrderList];
                                      next[oIdx] = e.target.value;
                                      updateItem(
                                        item.id,
                                        draft.engine === 'sequence_order' && !item.orderItems
                                          ? { options: next, orderItems: next }
                                          : { orderItems: next }
                                      );
                                    }}
                                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-purple-200 bg-white text-xs font-black text-slate-900"
                                  />
                                  {activeOrderList.length > 2 && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const next = activeOrderList.filter((_, i) => i !== oIdx);
                                        updateItem(
                                          item.id,
                                          draft.engine === 'sequence_order' && !item.orderItems
                                            ? { options: next, orderItems: next }
                                            : { orderItems: next }
                                        );
                                      }}
                                      className="w-7 h-7 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0 cursor-pointer"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Category Sort Basket Picker */}
                        {draft.engine === 'category_sort' && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <span className="text-xs font-black text-slate-700">يتبع سلة:</span>
                            {(draft.categories && draft.categories.length > 0
                              ? draft.categories
                              : ['المجموعة الأولى', 'المجموعة الثانية']
                            ).map((catName, cIdx) => (
                              <button
                                key={cIdx}
                                type="button"
                                onClick={() => updateItem(item.id, { correctIndex: cIdx })}
                                className={`px-3 py-1.5 rounded-lg text-xs font-black border cursor-pointer ${
                                  (item.correctIndex ?? 0) === cIdx
                                    ? 'bg-emerald-600 border-emerald-600 text-white'
                                    : 'bg-slate-50 border-slate-300 text-slate-700'
                                }`}
                              >
                                {catName}
                              </button>
                            ))}
                          </div>
                        )}

                        {/* True/False & Whack Correct Flag */}
                        {showTfSection && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <span className="text-xs font-black text-slate-700">الحالة الصحيحة:</span>
                            <button
                              type="button"
                              onClick={() => updateItem(item.id, { isCorrect: true })}
                              className={`px-3 py-1.5 rounded-lg text-xs font-black border cursor-pointer ${
                                item.isCorrect
                                  ? 'bg-emerald-600 border-emerald-600 text-white'
                                  : 'bg-slate-50 border-slate-300 text-slate-700'
                              }`}
                            >
                              {draft.engine === 'whack_correct' ? 'بطاقة مطلوبة للصيد' : 'العبارة صحيحة (صح)'}
                            </button>
                            <button
                              type="button"
                              onClick={() => updateItem(item.id, { isCorrect: false })}
                              className={`px-3 py-1.5 rounded-lg text-xs font-black border cursor-pointer ${
                                !item.isCorrect
                                  ? 'bg-rose-600 border-rose-600 text-white'
                                  : 'bg-slate-50 border-slate-300 text-slate-700'
                              }`}
                            >
                              {draft.engine === 'whack_correct' ? 'بطاقة مشتتة' : 'العبارة خاطئة (خطأ)'}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {builtInDefault && (
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setDraft({
                    ...builtInDefault,
                    items: builtInDefault.items.map((it) => ({
                      ...it,
                      options: it.options ? [...it.options] : undefined,
                    })),
                  });
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold text-xs cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>استعادة الأسئلة الافتراضية</span>
              </button>
            )}

            {!isNew && !builtInDefault && onDeleteCustomGame && (
              confirmDelete ? (
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await onDeleteCustomGame(game.id);
                    setConfirmDelete(false);
                    if (ok !== false) {
                      onClose();
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl bg-rose-600 text-white font-black text-xs cursor-pointer"
                >
                  تأكيد حذف اللعبة نهائياً
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف اللعبة</span>
                </button>
              )
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-700 font-bold text-sm hover:bg-slate-100 cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={handleSaveClick}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-black text-sm shadow-sm cursor-pointer disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{isSaving ? 'جاري الحفظ...' : 'حفظ التعديلات'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
