import { ClassroomGame, GameShapeType, TraditionalShapeCell } from '../types';
import { INITIAL_WORDS } from './arabicData';

function pickWordImage(cleanWord: string, fallbackEmoji: string, bg1 = '#DBEAFE', bg2 = '#2563EB'): string {
  const found = INITIAL_WORDS.find(
    (w) => w.cleanWord === cleanWord || w.word.replace(/[\u064B-\u065F\u0670]/g, '') === cleanWord
  );
  if (found?.image) return found.image;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg1}"/><stop offset="100%" stop-color="${bg2}"/></linearGradient></defs><rect width="240" height="240" rx="28" fill="url(#g)"/><text x="120" y="138" font-size="96" text-anchor="middle">${fallbackEmoji}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const SHAPE_PALETTE_COLORS = [
  '#2563EB',
  '#DC2626',
  '#059669',
  '#D97706',
  '#7C3AED',
  '#DB2777',
  '#0891B2',
  '#EA580C',
  '#4F46E5',
  '#16A34A',
  '#0F172A',
  '#E11D48',
];

export const SHAPE_OPTIONS: { id: GameShapeType; label: string }[] = [
  { id: 'circle', label: 'دائرة' },
  { id: 'square', label: 'مربع' },
  { id: 'triangle', label: 'مثلث' },
  { id: 'star', label: 'نجمة' },
  { id: 'hexagon', label: 'سداسي' },
  { id: 'diamond', label: 'معيّن' },
  { id: 'heart', label: 'قلب' },
  { id: 'rounded', label: 'بطاقة دائرية' },
];

export function buildDefaultTraditionalCells(
  shape: GameShapeType,
  count: number,
  existingCells: TraditionalShapeCell[] = [],
  baseColor?: string
): TraditionalShapeCell[] {
  const safeCount = Math.max(1, Math.min(30, Math.round(count)));
  const cells: TraditionalShapeCell[] = [];
  for (let i = 0; i < safeCount; i++) {
    const prev = existingCells[i];
    if (prev) {
      cells.push({
        ...prev,
        index: i,
        shape,
        color: baseColor || prev.color,
      });
    } else {
      cells.push({
        id: `cell_${i + 1}`,
        index: i,
        label: String(i + 1),
        shape,
        color: baseColor || SHAPE_PALETTE_COLORS[i % SHAPE_PALETTE_COLORS.length],
        contentMode: 'word',
        word: `بطاقة رقم ${i + 1}`,
        question: '',
        options: ['الإجابة الأولى', 'الإجابة الثانية', 'الإجابة الثالثة'],
        correctIndex: 0,
        hideContentUntilClick: true,
      });
    }
  }
  return cells;
}

export const DEFAULT_CLASSROOM_GAMES: ClassroomGame[] = [
  // 1. لعبة تقليدية (لوحة الأشكال القابلة للتخصيص الكامل)
  {
    id: 'game_traditional',
    title: 'لعبة تقليدية',
    description:
      'اختر الشكل الهندسي (دائرة، مربع، مثلث...) وحدد العدد في الواجهة، ثم اضغط على أي شكل لإضافة صورة أو كلمة أو سؤال باختيارات وتغيير لونه.',
    engine: 'traditional_shapes',
    accentColor: '#0F172A',
    iconName: 'Shapes',
    categoryLabel: 'تصميم المعلم',
    items: [],
    traditionalConfig: {
      defaultShape: 'circle',
      shapeCount: 6,
      hasStartedBoard: false,
      cells: buildDefaultTraditionalCells('circle', 6),
    },
    updatedAtMs: 1700000000001,
  },

  // 2. تحدي البطاقات والصور
  {
    id: 'game_cards_mcq',
    title: 'تحدي البطاقات والصور',
    description: 'اعرض الصورة والسؤال أمام الطلاب واختر الإجابة الصحيحة من بين الاختيارات.',
    engine: 'mcq',
    accentColor: '#2563EB',
    iconName: 'Layers',
    categoryLabel: 'لغتي العربية',
    items: [
      {
        id: 'mcq_1',
        prompt: 'ما اسم الشيء الظاهر في الصورة؟',
        subPrompt: 'تلميح: يبدأ بحرف التاء',
        image: pickWordImage('تفاحة', '🍎', '#FECDD3', '#E11D48'),
        options: ['تُفَّاحَةٌ', 'بُرْتُقَالَةٌ', 'مَوْزَةٌ', 'رُمَّانَةٌ'],
        correctIndex: 0,
      },
      {
        id: 'mcq_2',
        prompt: 'بأي حرف تبدأ كلمة (أَسَدٌ)؟',
        subPrompt: 'استمع لصوت الحرف الأول',
        image: pickWordImage('أسد', '🦁', '#FEF3C7', '#D97706'),
        options: ['ب', 'أ', 'م', 'س'],
        correctIndex: 1,
      },
      {
        id: 'mcq_3',
        prompt: 'ما نوع المد في كلمة (كِتَابٌ)؟',
        image: pickWordImage('كتاب', '📖', '#BFDBFE', '#2563EB'),
        options: ['مد بالواو', 'مد بالياء', 'مد بالألف', 'بدون مد'],
        correctIndex: 2,
      },
      {
        id: 'mcq_4',
        prompt: 'أين يقع حرف الباء في كلمة (بَيْتٌ)؟',
        image: pickWordImage('بيت', '🏠', '#FED7AA', '#EA580C'),
        options: ['في وسط الكلمة', 'في آخر الكلمة', 'في أول الكلمة', 'غير موجود'],
        correctIndex: 2,
      },
      {
        id: 'mcq_5',
        prompt: 'اختر الكلمة المناسبة للصورة:',
        image: pickWordImage('تاج', '👑', '#FEF08A', '#CA8A04'),
        options: ['كُرْسِيٌّ', 'قَلَمٌ', 'تَاجٌ', 'شَمْسٌ'],
        correctIndex: 2,
      },
    ],
    updatedAtMs: 1700000000002,
  },

  // 3. قطار الصح والخطأ
  {
    id: 'game_true_false_train',
    title: 'قطار الصح والخطأ',
    description: 'اقرأ العبارة وشاهد الصورة، ثم حدد هل العبارة صحيحة أم خاطئة لتحريك القطار!',
    engine: 'true_false',
    accentColor: '#059669',
    iconName: 'CheckCircle2',
    categoryLabel: 'تفكير سريع',
    items: [
      {
        id: 'tf_1',
        prompt: 'كلمة (تُفَّاحَةٌ) تبدأ بحرف التاء.',
        subPrompt: 'أحسنت! التاء في أول الكلمة.',
        image: pickWordImage('تفاحة', '🍎', '#FECDD3', '#E11D48'),
        isCorrect: true,
      },
      {
        id: 'tf_2',
        prompt: 'الأسد يعيش في قاع البحر.',
        subPrompt: 'الأسد يعيش في الغابة والبراري.',
        image: pickWordImage('أسد', '🦁', '#FEF3C7', '#D97706'),
        isCorrect: false,
      },
      {
        id: 'tf_3',
        prompt: 'كلمة (تُوتٌ) فيها مد بالواو.',
        subPrompt: 'صحيح! تُو مد بالواو.',
        image: pickWordImage('توت', '🫐', '#DDD6FE', '#7C3AED'),
        isCorrect: true,
      },
      {
        id: 'tf_4',
        prompt: 'الشمس تضيء لنا في الليل فقط.',
        subPrompt: 'الشمس تشرق في النهار.',
        image: pickWordImage('شمس', '☀️', '#FEF08A', '#F59E0B'),
        isCorrect: false,
      },
      {
        id: 'tf_5',
        prompt: 'كلمة (كِتَابٌ) تحتوي على حرف التاء في وسطها.',
        subPrompt: 'رائع! التاء في وسط الكلمة.',
        image: pickWordImage('كتاب', '📖', '#BFDBFE', '#2563EB'),
        isCorrect: true,
      },
      {
        id: 'tf_6',
        prompt: 'السَّمَكَةُ تسبح في الماء.',
        subPrompt: 'نعم، السمكة تعيش في الماء.',
        image: pickWordImage('سمكة', '🐟', '#BAE6FD', '#0284C7'),
        isCorrect: true,
      },
    ],
    updatedAtMs: 1700000000003,
  },

  // 4. اقلب واكتشف الأزواج (ذاكرة)
  {
    id: 'game_memory_flip',
    title: 'اقلب واكتشف الأزواج',
    description: 'اقلب البطاقات وطابق كل صورة مع الكلمة الصحيحة لها في أقل عدد من المحاولات.',
    engine: 'memory_match',
    accentColor: '#7C3AED',
    iconName: 'Grid3X3',
    categoryLabel: 'الذاكرة والتركيز',
    items: [
      {
        id: 'mem_1',
        prompt: 'تُفَّاحَة',
        image: pickWordImage('تفاحة', '🍎', '#FECDD3', '#E11D48'),
      },
      {
        id: 'mem_2',
        prompt: 'كِتَاب',
        image: pickWordImage('كتاب', '📖', '#BFDBFE', '#2563EB'),
      },
      {
        id: 'mem_3',
        prompt: 'بَيْت',
        image: pickWordImage('بيت', '🏠', '#FED7AA', '#F97316'),
      },
      {
        id: 'mem_4',
        prompt: 'تَاج',
        image: pickWordImage('تاج', '👑', '#FEF08A', '#CA8A04'),
      },
      {
        id: 'mem_5',
        prompt: 'بَقَرَة',
        image: pickWordImage('بقرة', '🐮', '#F5F5F4', '#57534E'),
      },
      {
        id: 'mem_6',
        prompt: 'أَسَد',
        image: pickWordImage('أسد', '🦁', '#FEF3C7', '#D97706'),
      },
    ],
    updatedAtMs: 1700000000004,
  },

  // 5. صل الكلمة بالصورة
  {
    id: 'game_connect_words',
    title: 'صل الكلمة بالصورة',
    description: 'اضغط على الصورة في العمود الأول ثم صلها بالكلمة المطابقة لها في العمود الثاني.',
    engine: 'connect_pairs',
    accentColor: '#0891B2',
    iconName: 'GitCompareArrows',
    categoryLabel: 'لغتي العربية',
    items: [
      {
        id: 'pair_1',
        prompt: 'أَسَدٌ',
        subPrompt: 'ملك الغابة',
        image: pickWordImage('أسد', '🦁', '#FEF3C7', '#D97706'),
      },
      {
        id: 'pair_2',
        prompt: 'سَمَكَةٌ',
        subPrompt: 'تعيش في البحر',
        image: pickWordImage('سمكة', '🐟', '#BAE6FD', '#0284C7'),
      },
      {
        id: 'pair_3',
        prompt: 'قَلَمٌ',
        subPrompt: 'نكتب به',
        image: pickWordImage('قلم', '✏️', '#FEF9C3', '#EAB308'),
      },
      {
        id: 'pair_4',
        prompt: 'شَمْسٌ',
        subPrompt: 'تضيء النهار',
        image: pickWordImage('شمس', '☀️', '#FEF08A', '#F59E0B'),
      },
      {
        id: 'pair_5',
        prompt: 'وَرْدَةٌ',
        subPrompt: 'رائحتها جميلة',
        image: pickWordImage('وردة', '🌹', '#FFE4E6', '#E11D48'),
      },
    ],
    updatedAtMs: 1700000000005,
  },

  // 6. عجلة الحظ الصفية
  {
    id: 'game_spin_wheel',
    title: 'عجلة الحظ الصفية',
    description: 'أدر العجلة أمام الطلاب ليقف المؤشر على شريحة وتظهر المهمة أو السؤال التفاعلي!',
    engine: 'spin_wheel',
    accentColor: '#EA580C',
    iconName: 'Disc3',
    categoryLabel: 'تفاعل وتشويق',
    items: [
      {
        id: 'wheel_1',
        prompt: 'كلمة بحرف الباء',
        subPrompt: 'اذكر كلمة تبدأ بحرف (ب) من الصورة',
        image: pickWordImage('بيت', '🏠', '#FED7AA', '#F97316'),
        options: ['بَيْتٌ', 'قَمَرٌ', 'شَجَرَةٌ'],
        correctIndex: 0,
        color: '#2563EB',
      },
      {
        id: 'wheel_2',
        prompt: 'تحدي المد بالألف',
        subPrompt: 'أي كلمة فيها مد بالألف؟',
        image: pickWordImage('تاج', '👑', '#FEF08A', '#CA8A04'),
        options: ['بَيْتٌ', 'تَاجٌ', 'قَلَمٌ'],
        correctIndex: 1,
        color: '#DC2626',
      },
      {
        id: 'wheel_3',
        prompt: 'تحدي الفواكه',
        subPrompt: 'اختر اسم الفاكهة في الصورة:',
        image: pickWordImage('تفاحة', '🍎', '#FECDD3', '#E11D48'),
        options: ['تُفَّاحَةٌ', 'تَمْرٌ', 'عِنَبٌ'],
        correctIndex: 0,
        color: '#059669',
      },
      {
        id: 'wheel_4',
        prompt: 'نجمة مضاعفة 🌟',
        subPrompt: 'ما صوت حرف التاء مع الضمة؟',
        options: ['تَ', 'تُ', 'تِ'],
        correctIndex: 1,
        color: '#D97706',
      },
      {
        id: 'wheel_5',
        prompt: 'سؤال القراءة',
        subPrompt: 'ما الحرف الأول في كلمة (كِتَابٌ)؟',
        image: pickWordImage('كتاب', '📖', '#BFDBFE', '#2563EB'),
        options: ['ت', 'ك', 'ب'],
        correctIndex: 1,
        color: '#7C3AED',
      },
      {
        id: 'wheel_6',
        prompt: 'بطاقة الحيوان',
        subPrompt: 'ما الحيوان الذي يعطينا الحليب؟',
        image: pickWordImage('بقرة', '🐮', '#F5F5F4', '#57534E'),
        options: ['بَقَرَةٌ', 'فِيلٌ', 'نَمِرٌ'],
        correctIndex: 0,
        color: '#0891B2',
      },
    ],
    updatedAtMs: 1700000000006,
  },

  // 7. سلال التصنيف الذكية
  {
    id: 'game_basket_sort',
    title: 'سلال التصنيف الذكية',
    description: 'صنّف كل بطاقة في السلة المناسبة لها؛ يمكنك تغيير أسماء السلال والبطاقات والصور!',
    engine: 'category_sort',
    accentColor: '#16A34A',
    iconName: 'FolderKanban',
    categoryLabel: 'تصنيف وتمييز',
    categories: ['حيوانات أليفة وبرية', 'فواكه وأشياء أخرى'],
    items: [
      {
        id: 'sort_1',
        prompt: 'أَسَدٌ',
        image: pickWordImage('أسد', '🦁', '#FEF3C7', '#D97706'),
        correctIndex: 0,
      },
      {
        id: 'sort_2',
        prompt: 'تُفَّاحَةٌ',
        image: pickWordImage('تفاحة', '🍎', '#FECDD3', '#E11D48'),
        correctIndex: 1,
      },
      {
        id: 'sort_3',
        prompt: 'بَقَرَةٌ',
        image: pickWordImage('بقرة', '🐮', '#F5F5F4', '#57534E'),
        correctIndex: 0,
      },
      {
        id: 'sort_4',
        prompt: 'كِتَابٌ',
        image: pickWordImage('كتاب', '📖', '#BFDBFE', '#2563EB'),
        correctIndex: 1,
      },
      {
        id: 'sort_5',
        prompt: 'سَمَكَةٌ',
        image: pickWordImage('سمكة', '🐟', '#BAE6FD', '#0284C7'),
        correctIndex: 0,
      },
      {
        id: 'sort_6',
        prompt: 'تُوتٌ',
        image: pickWordImage('توت', '🫐', '#DDD6FE', '#7C3AED'),
        correctIndex: 1,
      },
    ],
    updatedAtMs: 1700000000007,
  },

  // 8. أكمل الكلمة الناقصة
  {
    id: 'game_fill_blank',
    title: 'أكمل الكلمة الناقصة',
    description: 'اختر الحرف أو الكلمة المناسبة لإكمال الفراغ بنجاح.',
    engine: 'fill_blank',
    accentColor: '#DB2777',
    iconName: 'Puzzle',
    categoryLabel: 'الإملاء والتركيب',
    items: [
      {
        id: 'fb_1',
        prompt: 'كِـ ___ ـابٌ',
        subPrompt: 'أكمل الحرف الناقص في كلمة كتاب',
        image: pickWordImage('كتاب', '📖', '#BFDBFE', '#2563EB'),
        options: ['ـتـ', 'ـبـ', 'ـنـ', 'ـسـ'],
        correctIndex: 0,
      },
      {
        id: 'fb_2',
        prompt: '___ ـيْتٌ',
        subPrompt: 'الحرف الأول في كلمة بيت',
        image: pickWordImage('بيت', '🏠', '#FED7AA', '#F97316'),
        options: ['تـ', 'بـ', 'فـ', 'مـ'],
        correctIndex: 1,
      },
      {
        id: 'fb_3',
        prompt: 'تَا ___',
        subPrompt: 'الحرف الأخير في كلمة تاج',
        image: pickWordImage('تاج', '👑', '#FEF08A', '#CA8A04'),
        options: ['حٌ', 'خٌ', 'جٌ', 'سٌ'],
        correctIndex: 2,
      },
      {
        id: 'fb_4',
        prompt: '___ ـفَّاحَةٌ',
        subPrompt: 'الحرف الأول في كلمة تفاحة',
        image: pickWordImage('تفاحة', '🍎', '#FECDD3', '#E11D48'),
        options: ['تُ', 'بُ', 'ثُ', 'نُ'],
        correctIndex: 0,
      },
      {
        id: 'fb_5',
        prompt: 'تِـيـ ___',
        subPrompt: 'الحرف الأخير في كلمة تين',
        image: pickWordImage('تين', '🪴', '#BBF7D0', '#16A34A'),
        options: ['ـرٌ', 'ـلٌ', 'ـنٌ', 'ـمٌ'],
        correctIndex: 2,
      },
    ],
    updatedAtMs: 1700000000008,
  },

  // 9. رتّب الحروف لتكوين الكلمة
  {
    id: 'game_word_scramble',
    title: 'رتّب الحروف لتكوين الكلمة',
    description: 'اضغط على الحروف المبعثرة بالترتيب الصحيح لتكوين الكلمة الظاهرة في الصورة.',
    engine: 'word_scramble',
    accentColor: '#D97706',
    iconName: 'SpellCheck',
    categoryLabel: 'بناء الكلمات',
    items: [
      {
        id: 'ws_1',
        prompt: 'بيت',
        subPrompt: 'مكان نسكن فيه مع أسرتنا',
        image: pickWordImage('بيت', '🏠', '#FED7AA', '#F97316'),
      },
      {
        id: 'ws_2',
        prompt: 'تاج',
        subPrompt: 'يلبسه الملك على رأسه',
        image: pickWordImage('تاج', '👑', '#FEF08A', '#CA8A04'),
      },
      {
        id: 'ws_3',
        prompt: 'توت',
        subPrompt: 'ثمرة لذيذة باللون الأرجواني',
        image: pickWordImage('توت', '🫐', '#DDD6FE', '#7C3AED'),
      },
      {
        id: 'ws_4',
        prompt: 'تين',
        subPrompt: 'فاكهة مباركة ولذيذة',
        image: pickWordImage('تين', '🪴', '#BBF7D0', '#16A34A'),
      },
      {
        id: 'ws_5',
        prompt: 'أسد',
        subPrompt: 'ملك الغابة',
        image: pickWordImage('أسد', '🦁', '#FEF3C7', '#D97706'),
      },
    ],
    updatedAtMs: 1700000000009,
  },

  // 10. صياد الإجابات الصحيحة
  {
    id: 'game_whack_target',
    title: 'صياد الإجابات الصحيحة',
    description: 'اضغط على البطاقات التي تحتوي على حرف (ت) فقط وتجنّب البطاقات الأخرى!',
    engine: 'whack_correct',
    accentColor: '#DC2626',
    iconName: 'Target',
    categoryLabel: 'سرعة البديهة',
    categories: ['اصطد جميع الكلمات التي تحتوي على حرف (ت)'],
    items: [
      {
        id: 'wk_1',
        prompt: 'تُفَّاحَة',
        image: pickWordImage('تفاحة', '🍎', '#FECDD3', '#E11D48'),
        isCorrect: true,
      },
      {
        id: 'wk_2',
        prompt: 'أَسَد',
        image: pickWordImage('أسد', '🦁', '#FEF3C7', '#D97706'),
        isCorrect: false,
      },
      {
        id: 'wk_3',
        prompt: 'كِتَاب',
        image: pickWordImage('كتاب', '📖', '#BFDBFE', '#2563EB'),
        isCorrect: true,
      },
      {
        id: 'wk_4',
        prompt: 'بَيْت',
        image: pickWordImage('بيت', '🏠', '#FED7AA', '#F97316'),
        isCorrect: true,
      },
      {
        id: 'wk_5',
        prompt: 'قَلَم',
        image: pickWordImage('قلم', '✏️', '#FEF9C3', '#EAB308'),
        isCorrect: false,
      },
      {
        id: 'wk_6',
        prompt: 'تَاج',
        image: pickWordImage('تاج', '👑', '#FEF08A', '#CA8A04'),
        isCorrect: true,
      },
      {
        id: 'wk_7',
        prompt: 'سَمَكَة',
        image: pickWordImage('سمكة', '🐟', '#BAE6FD', '#0284C7'),
        isCorrect: false,
      },
      {
        id: 'wk_8',
        prompt: 'تُوت',
        image: pickWordImage('توت', '🫐', '#DDD6FE', '#7C3AED'),
        isCorrect: true,
      },
    ],
    updatedAtMs: 1700000000010,
  },

  // 11. صناديق الكنز السرية
  {
    id: 'game_mystery_chests',
    title: 'صناديق الكنز السرية',
    description: 'يختار الطالب رقم الصندوق ليفتحه ويجيب عن السؤال المخفي بداخله ليحصد النقاط.',
    engine: 'mystery_boxes',
    accentColor: '#B45309',
    iconName: 'Gift',
    categoryLabel: 'تفاعل وتشويق',
    items: [
      {
        id: 'box_1',
        prompt: 'اقرأ الكلمة واختر أول حرف فيها: بَقَرَةٌ',
        image: pickWordImage('بقرة', '🐮', '#F5F5F4', '#57534E'),
        options: ['ب', 'ت', 'ق'],
        correctIndex: 0,
        color: '#2563EB',
      },
      {
        id: 'box_2',
        prompt: 'كم حرفاً في كلمة (تَاج)؟',
        image: pickWordImage('تاج', '👑', '#FEF08A', '#CA8A04'),
        options: ['٢', '٣', '٤'],
        correctIndex: 1,
        color: '#DC2626',
      },
      {
        id: 'box_3',
        prompt: 'اختر الكلمة التي فيها مد بالياء:',
        image: pickWordImage('تين', '🪴', '#BBF7D0', '#16A34A'),
        options: ['تَاجٌ', 'تُوتٌ', 'تِينٌ'],
        correctIndex: 2,
        color: '#059669',
      },
      {
        id: 'box_4',
        prompt: 'ما جمع كلمة (كِتَاب)؟',
        image: pickWordImage('كتاب', '📖', '#BFDBFE', '#2563EB'),
        options: ['كُتُبٌ', 'أَقْلَامٌ', 'بُيُوتٌ'],
        correctIndex: 0,
        color: '#7C3AED',
      },
      {
        id: 'box_5',
        prompt: 'أي هذه الكلمات تدل على مكان نعيش فيه؟',
        image: pickWordImage('بيت', '🏠', '#FED7AA', '#F97316'),
        options: ['تُفَّاحَةٌ', 'بَيْتٌ', 'قَلَمٌ'],
        correctIndex: 1,
        color: '#EA580C',
      },
      {
        id: 'box_6',
        prompt: 'اختر حركة الحرف الأول في (تُوتٌ):',
        image: pickWordImage('توت', '🫐', '#DDD6FE', '#7C3AED'),
        options: ['فتحة', 'ضمة', 'كسرة'],
        correctIndex: 1,
        color: '#0891B2',
      },
    ],
    updatedAtMs: 1700000000011,
  },

  // 12. سباق النرد والتفوق
  {
    id: 'game_ladder_dice',
    title: 'سباق النرد والتفوق',
    description: 'ارمِ النرد لتتقدم على المسار، وأجب عن سؤال المحطة للوصول إلى كأس البطولة!',
    engine: 'board_race',
    accentColor: '#4F46E5',
    iconName: 'Dices',
    categoryLabel: 'منافسة جماعية',
    items: [
      {
        id: 'race_1',
        prompt: 'المحطة ١: ما الحرف المشترك بين (تاج) و(تفاحة)؟',
        image: pickWordImage('تفاحة', '🍎', '#FECDD3', '#E11D48'),
        options: ['حرف التاء', 'حرف الميم', 'حرف اللام'],
        correctIndex: 0,
      },
      {
        id: 'race_2',
        prompt: 'المحطة ٢: اختر اسم هذا الشكل الجميل:',
        image: pickWordImage('وردة', '🌹', '#FFE4E6', '#E11D48'),
        options: ['شَمْسٌ', 'وَرْدَةٌ', 'سَمَكَةٌ'],
        correctIndex: 1,
      },
      {
        id: 'race_3',
        prompt: 'المحطة ٣: أين يعيش السمك؟',
        image: pickWordImage('سمكة', '🐟', '#BAE6FD', '#0284C7'),
        options: ['في الماء', 'على الأشجار', 'في الصحراء'],
        correctIndex: 0,
      },
      {
        id: 'race_4',
        prompt: 'المحطة ٤: ما عكس كلمة (كبير)؟',
        options: ['طويل', 'صغير', 'سريع'],
        correctIndex: 1,
      },
      {
        id: 'race_5',
        prompt: 'المحطة ٥: كم عدد حروف كلمة (قَلَم)؟',
        image: pickWordImage('قلم', '✏️', '#FEF9C3', '#EAB308'),
        options: ['٣ حروف', '٥ حروف', 'حرفان'],
        correctIndex: 0,
      },
      {
        id: 'race_6',
        prompt: 'محطة التتويج: اختر الكلمة الصحيحة للصورة:',
        image: pickWordImage('تاج', '👑', '#FEF08A', '#CA8A04'),
        options: ['بَيْتٌ', 'تَاجٌ', 'أَسَدٌ'],
        correctIndex: 1,
      },
    ],
    updatedAtMs: 1700000000012,
  },

  // 13. اكشف المربعات وخمّن الصورة
  {
    id: 'game_reveal_photo',
    title: 'اكشف المربعات وخمّن الصورة',
    description: 'اضغط على المربعات لكشف جزء من الصورة السرية ثم اختر الكلمة الصحيحة!',
    engine: 'reveal_picture',
    accentColor: '#0284C7',
    iconName: 'Eye',
    categoryLabel: 'الملاحظة والتركيز',
    items: [
      {
        id: 'rev_1',
        prompt: 'ماذا يختبئ خلف المربعات؟',
        image: pickWordImage('تفاحة', '🍎', '#FECDD3', '#E11D48'),
        options: ['تُفَّاحَةٌ', 'سَمَكَةٌ', 'بَيْتٌ', 'قَلَمٌ'],
        correctIndex: 0,
      },
      {
        id: 'rev_2',
        prompt: 'اكشف القليل وخمّن الصورة:',
        image: pickWordImage('أسد', '🦁', '#FEF3C7', '#D97706'),
        options: ['بَقَرَةٌ', 'أَسَدٌ', 'تُوتٌ', 'كِتَابٌ'],
        correctIndex: 1,
      },
      {
        id: 'rev_3',
        prompt: 'خمّن ماذا يوجد في هذه البطاقة:',
        image: pickWordImage('كتاب', '📖', '#BFDBFE', '#2563EB'),
        options: ['وَرْدَةٌ', 'تَاجٌ', 'كِتَابٌ', 'شَمْسٌ'],
        correctIndex: 2,
      },
      {
        id: 'rev_4',
        prompt: 'الصورة الأخيرة! ماذا ترى؟',
        image: pickWordImage('بيت', '🏠', '#FED7AA', '#F97316'),
        options: ['بَيْتٌ', 'تِينٌ', 'قَلَمٌ', 'سَمَكَةٌ'],
        correctIndex: 0,
      },
    ],
    updatedAtMs: 1700000000013,
  },

  // 14. مغامرة الحركات والمدود
  {
    id: 'game_vowels_adventure',
    title: 'مغامرة الحركات والمدود',
    description: 'ميّز بين الفتحة والضمة والكسرة والمد بالألف والواو والياء.',
    engine: 'mcq',
    accentColor: '#9333EA',
    iconName: 'Sparkles',
    categoryLabel: 'لغتي العربية',
    items: [
      {
        id: 'vw_1',
        prompt: 'أي الكلمات الآتية تحتوي على مد بالألف؟',
        options: ['بَيْتٌ', 'تَاجٌ', 'تُوتٌ', 'قَلَمٌ'],
        correctIndex: 1,
      },
      {
        id: 'vw_2',
        prompt: 'اختر الصوت الطويل (مد بالياء) لحرف التاء:',
        options: ['تَا', 'تُو', 'تِي', 'تَ'],
        correctIndex: 2,
      },
      {
        id: 'vw_3',
        prompt: 'ما الحركة على حرف الباء في (بَقَرَةٌ)؟',
        image: pickWordImage('بقرة', '🐮', '#F5F5F4', '#57534E'),
        options: ['الفتحة', 'الضمة', 'الكسرة', 'السكون'],
        correctIndex: 0,
      },
      {
        id: 'vw_4',
        prompt: 'اختر الكلمة التي فيها مد بالواو:',
        image: pickWordImage('توت', '🫐', '#DDD6FE', '#7C3AED'),
        options: ['تِينٌ', 'تُوتٌ', 'كِتَابٌ', 'بَيْتٌ'],
        correctIndex: 1,
      },
    ],
    updatedAtMs: 1700000000014,
  },

  // 15. قطار ترتيب الجملة
  {
    id: 'game_sentence_train',
    title: 'قطار ترتيب الجملة',
    description: 'اضغط على الكلمات المبعثرة بالترتيب الصحيح لتكوين جملة عربية مفيدة.',
    engine: 'sequence_order',
    accentColor: '#0D9488',
    iconName: 'ArrowRightLeft',
    categoryLabel: 'بناء الجمل',
    items: [
      {
        id: 'seq_1',
        prompt: 'رتّب الكلمات لتكوين جملة عن القراءة:',
        subPrompt: 'اقرأ الجملة بعد الترتيب',
        image: pickWordImage('كتاب', '📖', '#BFDBFE', '#2563EB'),
        options: ['أَنَا', 'أَقْرَأُ', 'فِي', 'الْكِتَابِ'],
      },
      {
        id: 'seq_2',
        prompt: 'رتّب الكلمات لتكوين جملة عن التفاحة:',
        image: pickWordImage('تفاحة', '🍎', '#FECDD3', '#E11D48'),
        options: ['أَكَلَ', 'أَحْمَدُ', 'تُفَّاحَةً', 'لَذِيذَةً'],
      },
      {
        id: 'seq_3',
        prompt: 'رتّب الكلمات لتكوين جملة عن البيت:',
        image: pickWordImage('بيت', '🏠', '#FED7AA', '#F97316'),
        options: ['بَيْتُنَا', 'جَمِيلٌ', 'وَنَظِيفٌ'],
      },
      {
        id: 'seq_4',
        prompt: 'رتّب الأرقام تصاعدياً من الأصغر للأكبر:',
        options: ['١', '٢', '٣', '٤', '٥'],
      },
    ],
    updatedAtMs: 1700000000015,
  },

  // 16. تحدي العدّ والجمع الممتع
  {
    id: 'game_math_counting',
    title: 'تحدي العدّ والجمع الممتع',
    description: 'مسائل عدّ وجمع بسيطة لطلاب الصف الأول يمكن تعديل أرقامها وصورها بسهولة.',
    engine: 'mcq',
    accentColor: '#E11D48',
    iconName: 'Calculator',
    categoryLabel: 'الرياضيات المرحة',
    items: [
      {
        id: 'math_1',
        prompt: 'لدينا ٣ تفاحات 🍎🍎🍎 وأضفنا تفاحتين 🍎🍎، كم المجموع؟',
        image: pickWordImage('تفاحة', '🍎', '#FECDD3', '#E11D48'),
        options: ['٤', '٥', '٦', '٣'],
        correctIndex: 1,
      },
      {
        id: 'math_2',
        prompt: 'كم ناتج الجمع: ٤ + ٤ = ؟',
        options: ['٦', '٧', '٨', '٩'],
        correctIndex: 2,
      },
      {
        id: 'math_3',
        prompt: 'إذا كان مع سارة ٦ أقلام وأهدت صديقتها قلمين، كم بقي معها؟',
        image: pickWordImage('قلم', '✏️', '#FEF9C3', '#EAB308'),
        options: ['٤ أقلام', '٥ أقلام', '٣ أقلام', '٨ أقلام'],
        correctIndex: 0,
      },
      {
        id: 'math_4',
        prompt: 'ما العدد التالي مباشرة بعد العدد (٩)؟',
        options: ['٨', '١٠', '١١', '٧'],
        correctIndex: 1,
      },
    ],
    updatedAtMs: 1700000000016,
  },

  // 17. من أنا؟ (الألغاز المصورة)
  {
    id: 'game_riddle_match',
    title: 'من أنا؟ (الألغاز المصورة)',
    description: 'اقرأ اللغز الشيق ثم وصّله بالصورة والكلمة الصحيحة.',
    engine: 'connect_pairs',
    accentColor: '#0369A1',
    iconName: 'HelpCircle',
    categoryLabel: 'الذكاء والفهم',
    items: [
      {
        id: 'rid_1',
        prompt: 'تُفَّاحَة',
        subPrompt: 'فاكهة حمراء لذيذة',
        image: pickWordImage('تفاحة', '🍎', '#FECDD3', '#E11D48'),
      },
      {
        id: 'rid_2',
        prompt: 'أَسَد',
        subPrompt: 'حيوان قوي يلقّب بملك الغابة',
        image: pickWordImage('أسد', '🦁', '#FEF3C7', '#D97706'),
      },
      {
        id: 'rid_3',
        prompt: 'كِتَاب',
        subPrompt: 'أحمل الصفحات وتقرأ مني كل يوم',
        image: pickWordImage('كتاب', '📖', '#BFDBFE', '#2563EB'),
      },
      {
        id: 'rid_4',
        prompt: 'شَمْس',
        subPrompt: 'أشرق صباحاً وأنير السماء',
        image: pickWordImage('شمس', '☀️', '#FEF08A', '#F59E0B'),
      },
      {
        id: 'rid_5',
        prompt: 'سَمَكَة',
        subPrompt: 'أسبح بسعادة في البحار والأنهار',
        image: pickWordImage('سمكة', '🐟', '#BAE6FD', '#0284C7'),
      },
    ],
    updatedAtMs: 1700000000017,
  },

  // 18. استخرج الشكل المختلف
  {
    id: 'game_odd_one_out',
    title: 'استخرج الشكل المختلف',
    description: 'أمامك ٤ بطاقات في كل جولة، ثلاث منها متشابهة وواحدة فقط مختلفة — اكتشفها!',
    engine: 'odd_one_out',
    accentColor: '#BE185D',
    iconName: 'SearchCheck',
    categoryLabel: 'تصنيف وتمييز',
    items: [
      {
        id: 'odd_1',
        prompt: 'استخرج الكلمة التي لا تبدأ بحرف التاء (ت):',
        subPrompt: 'كلمة (أَسَد) تبدأ بحرف الألف.',
        options: ['تُفَّاحَة', 'تَاج', 'أَسَد', 'تُوت'],
        correctIndex: 2,
      },
      {
        id: 'odd_2',
        prompt: 'أي هذه الأشياء ليس من الكائنات الحية؟',
        subPrompt: 'الكتاب جماد بينما الأسد والبقرة والسمكة كائنات حية.',
        options: ['أَسَد', 'كِتَاب', 'بَقَرَة', 'سَمَكَة'],
        correctIndex: 1,
      },
      {
        id: 'odd_3',
        prompt: 'استخرج الكلمة التي لا تحتوي على مد بالألف:',
        subPrompt: 'كلمة (بَيْت) لا يوجد بها حرف مد.',
        options: ['تَاج', 'كِتَاب', 'بَاب', 'بَيْت'],
        correctIndex: 3,
      },
      {
        id: 'odd_4',
        prompt: 'أي هذه البطاقات ليست من الفواكه؟',
        subPrompt: 'القلم من الأدوات المدرسية.',
        options: ['تُفَّاحَة', 'تِين', 'قَلَم', 'تُوت'],
        correctIndex: 2,
      },
    ],
    updatedAtMs: 1700000000018,
  },
];
