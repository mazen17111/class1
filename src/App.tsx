import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { Navbar } from './components/Navbar';
import { StudentSelector } from './components/StudentSelector';
import { CERTIFICATE_THEMES } from './components/ChildCertificate';

const loadLetterPicker = () =>
  import('./components/LetterPicker').then((m) => ({ default: m.LetterPicker }));
const loadActivitySetup = () =>
  import('./components/ActivitySetup').then((m) => ({ default: m.ActivitySetup }));
const loadQuizEngine = () =>
  import('./components/QuizEngine').then((m) => ({ default: m.QuizEngine }));
const loadQuizResultModal = () =>
  import('./components/QuizResultModal').then((m) => ({ default: m.QuizResultModal }));
const loadWordManagerModal = () =>
  import('./components/WordManagerModal').then((m) => ({ default: m.WordManagerModal }));
const loadPresentationStudio = () =>
  import('./components/PresentationStudio').then((m) => ({ default: m.PresentationStudio }));
const loadSmartWhiteboard = () =>
  import('./components/SmartWhiteboard').then((m) => ({ default: m.SmartWhiteboard }));
const loadIssuedCertificatesView = () =>
  import('./components/IssuedCertificatesView').then((m) => ({ default: m.IssuedCertificatesView }));
const loadAdminControlModal = () =>
  import('./components/AdminControlModal').then((m) => ({ default: m.AdminControlModal }));
const loadStudyMaterialsStudio = () =>
  import('./components/StudyMaterialsStudio').then((m) => ({ default: m.StudyMaterialsStudio }));
const loadPresentationsLibraryView = () =>
  import('./components/PresentationsLibraryView').then((m) => ({ default: m.PresentationsLibraryView }));
const loadMyGamesStudio = () =>
  import('./components/MyGamesStudio').then((m) => ({ default: m.MyGamesStudio }));

const LetterPicker = lazy(loadLetterPicker);
const ActivitySetup = lazy(loadActivitySetup);
const QuizEngine = lazy(loadQuizEngine);
const QuizResultModal = lazy(loadQuizResultModal);
const WordManagerModal = lazy(loadWordManagerModal);
const PresentationStudio = lazy(loadPresentationStudio);
const SmartWhiteboard = lazy(loadSmartWhiteboard);
const IssuedCertificatesView = lazy(loadIssuedCertificatesView);
const AdminControlModal = lazy(loadAdminControlModal);
const StudyMaterialsStudio = lazy(loadStudyMaterialsStudio);
const PresentationsLibraryView = lazy(loadPresentationsLibraryView);
const MyGamesStudio = lazy(loadMyGamesStudio);
import {
  FileText,
  Presentation,
  ArrowLeft,
  Monitor,
  Award,
  Sparkles,
  BookOpen,
  Plus,
  Play,
  Gamepad2,
  Shapes,
} from 'lucide-react';
import {
  AppStage,
  ArabicLetter,
  BrandSettings,
  ClassroomGame,
  IssuedCertificate,
  Question,
  QuizConfig,
  SavedPresentation,
  Student,
  StudyMaterial,
  WordItem,
} from './types';
import {
  loadStudents,
  saveStudents,
  hasSavedStudentsLocally,
  loadWords,
  saveCustomWord,
  saveAllCustomWords,
  deleteCustomWord,
  loadCertificates,
  saveCertificatesLocal,
  upsertCertificateLocal,
  loadBrandSettings,
  saveBrandSettingsLocal,
} from './utils/storage';
import { DEFAULT_CLASSROOM_GAMES } from './data/defaultGames';
import {
  loadLocalClassroomGames,
  saveLocalClassroomGame,
  saveAllLocalClassroomGames,
  deleteLocalClassroomGame,
} from './utils/gameStorage';
import { generateQuizQuestions } from './utils/questionGenerator';
import { sound } from './utils/audio';
import {
  syncLocalDataToFirestore,
  subscribeStudents,
  subscribeCertificates,
  subscribeCustomWords,
  saveStudentToFirestore,
  deleteStudentFromFirestore,
  deleteStudentsBatchFromFirestore,
  saveCertificateToFirestore,
  updateCertificateThemeInFirestore,
  deleteCertificateFromFirestore,
  saveCustomWordToFirestore,
  deleteCustomWordFromFirestore,
  subscribeBrandSettings,
  saveBrandSettingsToFirestore,
  subscribeStudyMaterials,
  deleteStudyMaterialFromFirestore,
  subscribePresentations,
  savePresentationToFirestore,
  deletePresentationFromFirestore,
  subscribeClassroomGames,
  saveClassroomGameToFirestore,
  deleteClassroomGameFromFirestore,
  subscribeWhiteboardDrawing,
  saveWhiteboardDrawingToFirestore,
  isQuotaExceededError,
  isOfflineError,
} from './firebase';
import {
  saveLocalPresentation,
  getAllLocalPresentations,
  deleteLocalPresentation,
} from './utils/presentationsDb';
import {
  loadLocalStudyMaterialsMeta,
  removeLocalStudyMaterialMeta,
  markMaterialChunksSynced,
} from './utils/materialsDb';

let lastAutoCertThemeIdx = -1;

export default function App() {
  const [stage, setStage] = useState<AppStage>('students');
  const [students, setStudents] = useState<Student[]>(() => loadStudents());
  const [words, setWords] = useState<WordItem[]>(() => loadWords());
  const [issuedCertificates, setIssuedCertificates] = useState<IssuedCertificate[]>(() =>
    loadCertificates()
  );

  // Direct Firebase Firestore connection status (no login required)
  const [isFirebaseConnected, setIsFirebaseConnected] = useState(false);

  // Keep refs of initial local data for initial sync
  const studentsRef = useRef(students);
  const wordsRef = useRef(words);
  const certsRef = useRef(issuedCertificates);
  studentsRef.current = students;
  wordsRef.current = words;
  certsRef.current = issuedCertificates;

  // Track students who have already been selected in this raffle round
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);

  // Active session state
  const [currentStudent, setCurrentStudent] = useState<Student | null>(null);
  const [currentLetter, setCurrentLetter] = useState<ArabicLetter | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [quizScore, setQuizScore] = useState<{ score: number; total: number } | null>(null);
  const [activeCertificateId, setActiveCertificateId] = useState<string | null>(null);
  const [activeCertificateThemeId, setActiveCertificateThemeId] = useState<string>('gold');
  const [usedWordHistory, setUsedWordHistory] = useState<Record<string, string[]>>({});

  // Settings & Modals
  const [isWordManagerOpen, setIsWordManagerOpen] = useState(false);
  const [isAdminControlOpen, setIsAdminControlOpen] = useState(false);
  const [brandSettings, setBrandSettings] = useState<BrandSettings>(() => loadBrandSettings());
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Study Materials & Whiteboard session persistence
  const [studyMaterials, setStudyMaterials] = useState<StudyMaterial[]>(() =>
    loadLocalStudyMaterialsMeta()
  );
  const [activeStudyMaterialId, setActiveStudyMaterialId] = useState<string | null>(null);
  const [openAddMaterialModal, setOpenAddMaterialModal] = useState(false);
  const [whiteboardDrawingUrl, setWhiteboardDrawingUrl] = useState<string | null>(null);

  // Saved PowerPoint Presentations ("العروض التقديمية")
  const [savedPresentations, setSavedPresentations] = useState<SavedPresentation[]>([]);
  const [editingPresentation, setEditingPresentation] = useState<SavedPresentation | null>(null);
  const [openExternalPptxModal, setOpenExternalPptxModal] = useState(false);

  // My Games Studio ("ألعابي") initialized with 18 editable games merged with local saves
  const [classroomGames, setClassroomGames] = useState<ClassroomGame[]>(() => {
    const localMap = loadLocalClassroomGames();
    const mergedDefaults = DEFAULT_CLASSROOM_GAMES.map((g) => localMap[g.id] || g);
    const defaultIds = new Set(DEFAULT_CLASSROOM_GAMES.map((g) => g.id));
    const extraCustom = Object.values(localMap).filter((g) => !defaultIds.has(g.id));
    return [...mergedDefaults, ...extraCustom];
  });
  const [launchGameId, setLaunchGameId] = useState<string | null>(null);

  // Track explicitly deleted IDs so live snapshot merges never resurrect them mid-flight
  const deletedCertIdsRef = useRef<Set<string>>(new Set());
  const deletedGameIdsRef = useRef<Set<string>>(new Set());
  const deletedMaterialIdsRef = useRef<Set<string>>(new Set());

  // Direct Firestore startup sync & real-time subscriptions (no login for teaching/reading)
  useEffect(() => {
    let isMounted = true;
    let unsubStudents: (() => void) | null = null;
    let unsubCerts: (() => void) | null = null;
    let unsubWords: (() => void) | null = null;
    let unsubBrand: (() => void) | null = null;
    let unsubMaterials: (() => void) | null = null;
    let unsubPresentations: (() => void) | null = null;
    let unsubGames: (() => void) | null = null;
    let unsubWhiteboard: (() => void) | null = null;

    // Immediately load locally cached presentations so the list appears right away
    getAllLocalPresentations().then((localDecks) => {
      if (isMounted && localDecks.length > 0) {
        setSavedPresentations((prev) => (prev.length > 0 ? prev : localDecks));
      }
    });

    const initFirestore = async () => {
      const ok = await syncLocalDataToFirestore(
        studentsRef.current,
        certsRef.current,
        wordsRef.current.filter((w) => w.isCustom),
        hasSavedStudentsLocally()
      );
      if (!isMounted) return;
      setIsFirebaseConnected(ok);
      if (!ok) return;

      const handleSubscriptionError = (err: Error) => {
        if (isQuotaExceededError(err) || isOfflineError(err)) {
          setIsFirebaseConnected(false);
        }
      };

      unsubStudents = subscribeStudents((remoteStudents) => {
        setIsFirebaseConnected(true);
        setStudents(remoteStudents);
        saveStudents(remoteStudents);
      }, handleSubscriptionError);

      unsubCerts = subscribeCertificates((remoteCerts) => {
        setIssuedCertificates((prev) => {
          const byId = new Map<string, IssuedCertificate>();
          for (const c of prev) {
            if (!deletedCertIdsRef.current.has(c.id)) byId.set(c.id, c);
          }
          for (const c of remoteCerts) {
            if (!deletedCertIdsRef.current.has(c.id)) byId.set(c.id, c);
          }
          const merged = Array.from(byId.values()).sort(
            (a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)
          );
          saveCertificatesLocal(merged);
          return merged;
        });
      }, handleSubscriptionError);

      unsubWords = subscribeCustomWords((remoteCustomWords) => {
        const updated = saveAllCustomWords(remoteCustomWords);
        setWords(updated);
      }, handleSubscriptionError);

      unsubBrand = subscribeBrandSettings((remoteSettings) => {
        setBrandSettings(remoteSettings);
        saveBrandSettingsLocal(remoteSettings);
      }, handleSubscriptionError);

      unsubMaterials = subscribeStudyMaterials((remoteMaterials) => {
        setStudyMaterials((prev) => {
          const byId = new Map<string, StudyMaterial>();
          for (const local of loadLocalStudyMaterialsMeta()) {
            if (!deletedMaterialIdsRef.current.has(local.id)) byId.set(local.id, local);
          }
          for (const item of prev) {
            if (!deletedMaterialIdsRef.current.has(item.id)) byId.set(item.id, item);
          }
          for (const remote of remoteMaterials) {
            if (!deletedMaterialIdsRef.current.has(remote.id)) byId.set(remote.id, remote);
          }
          return Array.from(byId.values()).sort(
            (a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0)
          );
        });
      }, handleSubscriptionError);

      unsubPresentations = subscribePresentations((remoteDecks) => {
        setSavedPresentations((prev) => {
          const prevSlidesById = new Map<string, SavedPresentation['slides']>();
          for (const item of prev) {
            if (item.slides && item.slides.length > 0) {
              prevSlidesById.set(item.id, item.slides);
            }
          }
          return remoteDecks.map((d) => ({
            ...d,
            slides: prevSlidesById.get(d.id) || d.slides,
          }));
        });
      }, handleSubscriptionError);

      unsubGames = subscribeClassroomGames((remoteGames) => {
        if (!remoteGames || remoteGames.length === 0) return;
        setClassroomGames((prev) => {
          const byId = new Map<string, ClassroomGame>();
          for (const g of prev) {
            if (!deletedGameIdsRef.current.has(g.id)) byId.set(g.id, g);
          }
          for (const rg of remoteGames) {
            if (!deletedGameIdsRef.current.has(rg.id)) byId.set(rg.id, rg);
          }
          const defaultOrder = DEFAULT_CLASSROOM_GAMES.map((g) => byId.get(g.id) || g);
          const defaultIdSet = new Set(DEFAULT_CLASSROOM_GAMES.map((g) => g.id));
          const customOnes = Array.from(byId.values()).filter((g) => !defaultIdSet.has(g.id));
          const merged = [...defaultOrder, ...customOnes];
          saveAllLocalClassroomGames(merged);
          return merged;
        });
      }, handleSubscriptionError);

      unsubWhiteboard = subscribeWhiteboardDrawing((remoteDrawing) => {
        setWhiteboardDrawingUrl(remoteDrawing);
      }, handleSubscriptionError);
    };

    initFirestore();

    // Prefetch heavy studio modules in background idle time so clicking any section opens instantly
    const prefetchStudios = () => {
      void loadStudyMaterialsStudio();
      void loadSmartWhiteboard();
      void loadPresentationsLibraryView();
      void loadMyGamesStudio();
    };
    const idleTimer = window.setTimeout(prefetchStudios, 1200);

    return () => {
      isMounted = false;
      window.clearTimeout(idleTimer);
      if (unsubStudents) unsubStudents();
      if (unsubCerts) unsubCerts();
      if (unsubWords) unsubWords();
      if (unsubBrand) unsubBrand();
      if (unsubMaterials) unsubMaterials();
      if (unsubPresentations) unsubPresentations();
      if (unsubGames) unsubGames();
      if (unsubWhiteboard) unsubWhiteboard();
    };
  }, []);

  // Permanent student creation (NEVER deleted)
  const handleAddStudent = (name: string) => {
    const cleanName = name.trim().slice(0, 100);
    if (!cleanName) return;
    if (students.some((s) => s.name.trim() === cleanName)) return;

    const newStudent: Student = {
      id: `s-${Date.now()}`,
      name: cleanName,
      avatarColor: ['#3B82F6', '#EC4899', '#10B981', '#8B5CF6', '#F59E0B', '#06B6D4', '#EF4444'][
        Math.floor(Math.random() * 7)
      ],
    };
    const updated = [newStudent, ...students];
    setStudents(updated);
    saveStudents(updated);

    saveStudentToFirestore(newStudent).catch((e) => {
      if (isQuotaExceededError(e) || isOfflineError(e)) {
        console.warn('Student saved locally; Firebase sync paused.');
      } else {
        console.error('Failed to save student to Firebase:', e);
      }
    });
  };

  const handleRemoveStudent = async (id: string): Promise<boolean> => {
    try {
      await deleteStudentFromFirestore(id);
      setStudents((prev) => {
        const updated = prev.filter((s) => s.id !== id);
        saveStudents(updated);
        return updated;
      });
      setSelectedStudentIds((prev) => prev.filter((sid) => sid !== id));
      if (currentStudent?.id === id) {
        setCurrentStudent(null);
      }
      return true;
    } catch (e) {
      console.error('Failed to delete student from Firebase:', e);
      return false;
    }
  };

  const handleClearAllStudents = async (): Promise<boolean> => {
    try {
      const idsToDelete = students.map((s) => s.id);
      await deleteStudentsBatchFromFirestore(idsToDelete);
      setStudents([]);
      saveStudents([]);
      setSelectedStudentIds([]);
      setCurrentStudent(null);
      return true;
    } catch (e) {
      console.error('Failed to clear students from Firebase:', e);
      return false;
    }
  };

  // Word manager updates
  const handleAddWord = (newWord: WordItem) => {
    const updated = saveCustomWord(newWord);
    setWords(updated);

    saveCustomWordToFirestore(newWord).catch((e) => {
      if (isQuotaExceededError(e) || isOfflineError(e)) {
        console.warn('Custom word saved locally; Firebase sync paused.');
      } else {
        console.error('Failed to save word to Firebase:', e);
      }
    });
  };

  const handleDeleteWord = async (id: string): Promise<boolean> => {
    try {
      await deleteCustomWordFromFirestore(id);
      const updated = deleteCustomWord(id);
      setWords(updated);
      return true;
    } catch (e) {
      console.error('Failed to delete word from Firebase:', e);
      return false;
    }
  };

  // Certificate theme & manual deletion updates
  const handleUpdateCertificateTheme = (certId: string, themeId: string) => {
    setIssuedCertificates((prev) => {
      const updated = prev.map((c) => (c.id === certId ? { ...c, themeId } : c));
      saveCertificatesLocal(updated);
      return updated;
    });
    if (certId === activeCertificateId) {
      setActiveCertificateThemeId(themeId);
    }
    updateCertificateThemeInFirestore(certId, themeId).catch((e) => {
      if (isQuotaExceededError(e) || isOfflineError(e)) {
        console.warn('Certificate theme updated locally; Firebase sync paused.');
      } else {
        console.error('Failed to update certificate theme in Firebase:', e);
      }
    });
  };

  const handleDeleteCertificate = async (certId: string): Promise<boolean> => {
    try {
      deletedCertIdsRef.current.add(certId);
      await deleteCertificateFromFirestore(certId);
      setIssuedCertificates((prev) => {
        const updated = prev.filter((c) => c.id !== certId);
        saveCertificatesLocal(updated);
        return updated;
      });
      if (certId === activeCertificateId) {
        setActiveCertificateId(null);
      }
      return true;
    } catch (e) {
      deletedCertIdsRef.current.delete(certId);
      console.error('Failed to delete certificate from Firebase:', e);
      return false;
    }
  };

  // Sound toggle
  const handleToggleSound = () => {
    const nextState = !soundEnabled;
    setSoundEnabled(nextState);
    sound.enabled = nextState;
  };

  // Flow handlers
  const handleSelectStudent = (student: Student) => {
    setCurrentStudent(student);
    setSelectedStudentIds((prev) => {
      if (prev.includes(student.id)) return prev;
      return [...prev, student.id];
    });
    setStage('letter_select');
  };

  const handleResetRaffleCycle = () => {
    setSelectedStudentIds([]);
    setUsedWordHistory({});
  };

  const handleSelectLetter = (letter: ArabicLetter) => {
    setCurrentLetter(letter);
    setStage('quiz_setup');
  };

  const handleStartQuiz = (config: QuizConfig) => {
    const letterKey = config.letter.char;
    const historyForLetter = usedWordHistory[letterKey] || [];

    const generated = generateQuizQuestions(
      config.letter,
      words,
      config.questionCount,
      config.selectedTypes,
      historyForLetter
    );

    const newWordIds = generated.map((q) => q.targetWord.id);
    setUsedWordHistory((prev) => ({
      ...prev,
      [letterKey]: [...(prev[letterKey] || []), ...newWordIds],
    }));

    setQuestions(generated);
    setStage('quiz_active');
  };

  const handleQuizComplete = (score: number, total: number) => {
    setQuizScore({ score, total });

    // Automatically issue and archive certificate
    if (currentStudent && currentLetter) {
      const nextIdx =
        lastAutoCertThemeIdx === -1
          ? Math.floor(Math.random() * CERTIFICATE_THEMES.length)
          : (lastAutoCertThemeIdx + 1) % CERTIFICATE_THEMES.length;
      lastAutoCertThemeIdx = nextIdx;
      const chosenThemeId = CERTIFICATE_THEMES[nextIdx].id;
      const certId = `cert_${Date.now()}`;
      const percentage = Math.round((score / Math.max(1, total)) * 100);
      const issuedDateLabel = new Intl.DateTimeFormat('ar-EG', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }).format(new Date());

      const newCert: IssuedCertificate = {
        id: certId,
        studentId: currentStudent.id,
        studentName: currentStudent.name,
        studentAvatarColor: currentStudent.avatarColor,
        letterId: currentLetter.id,
        letterChar: currentLetter.char,
        letterName: currentLetter.name,
        score,
        total,
        percentage,
        themeId: chosenThemeId,
        issuedDateLabel,
        createdAtMs: Date.now(),
      };

      setActiveCertificateId(certId);
      setActiveCertificateThemeId(chosenThemeId);
      setIssuedCertificates(upsertCertificateLocal(newCert));

      saveCertificateToFirestore(newCert).catch((e) => {
        if (isQuotaExceededError(e) || isOfflineError(e)) {
          console.warn('Certificate archived locally; Firebase sync paused.');
        } else {
          console.error('Failed to archive certificate in Firebase:', e);
        }
      });
    }

    setStage('quiz_result');
  };

  // Navigation callbacks
  const handleResetToStudents = () => {
    setCurrentStudent(null);
    setCurrentLetter(null);
    setQuestions([]);
    setQuizScore(null);
    setActiveCertificateId(null);
    setStage('students');
  };

  const handleBackToLetters = () => {
    setCurrentLetter(null);
    setStage('letter_select');
  };

  const handleRetrySameQuiz = () => {
    if (currentLetter && currentStudent) {
      const letterKey = currentLetter.char;
      const historyForLetter = usedWordHistory[letterKey] || [];

      const generated = generateQuizQuestions(
        currentLetter,
        words,
        questions.length || 5,
        ['drag_drop', 'choose_letter', 'choose_madd', 'letter_position', 'short_vowel'],
        historyForLetter
      );

      const newWordIds = generated.map((q) => q.targetWord.id);
      setUsedWordHistory((prev) => ({
        ...prev,
        [letterKey]: [...(prev[letterKey] || []), ...newWordIds],
      }));

      setQuestions(generated);
      setStage('quiz_active');
    }
  };

  const handleSavePresentationToPlatform = async (deck: SavedPresentation) => {
    await saveLocalPresentation(deck);
    setSavedPresentations((prev) => {
      const filtered = prev.filter((p) => p.id !== deck.id);
      return [deck, ...filtered];
    });
    try {
      await savePresentationToFirestore(deck);
    } catch (e) {
      if (isQuotaExceededError(e) || isOfflineError(e)) {
        const msg = e instanceof Error ? e.message : String(e);
        console.warn('Presentation saved locally and queued for Firebase sync:', msg);
        return;
      }
      throw e;
    }
  };

  const handleDeleteSavedPresentation = async (id: string): Promise<boolean> => {
    try {
      await deletePresentationFromFirestore(id);
      await deleteLocalPresentation(id);
      setSavedPresentations((prev) => prev.filter((p) => p.id !== id));
      return true;
    } catch (e) {
      console.error('Failed to delete presentation from Firebase:', e);
      return false;
    }
  };

  const handleDeleteStudyMaterial = async (materialId: string): Promise<boolean> => {
    try {
      deletedMaterialIdsRef.current.add(materialId);
      removeLocalStudyMaterialMeta(materialId);
      markMaterialChunksSynced(materialId, false);
      setStudyMaterials((prev) => prev.filter((m) => m.id !== materialId));
      await deleteStudyMaterialFromFirestore(materialId).catch((e) =>
        console.warn('Remote study material delete deferred or offline:', e)
      );
      return true;
    } catch (e) {
      deletedMaterialIdsRef.current.delete(materialId);
      console.error('Failed to delete study material from Firebase:', e);
      return false;
    }
  };

  const handleSaveWhiteboardDrawing = (dataUrl: string | null) => {
    setWhiteboardDrawingUrl(dataUrl);
    saveWhiteboardDrawingToFirestore(dataUrl).catch((e) => {
      if (isQuotaExceededError(e) || isOfflineError(e)) {
        console.warn('Whiteboard drawing saved locally; Firebase sync paused.');
      } else {
        console.error('Failed to persist whiteboard drawing to Firebase:', e);
      }
    });
  };

  const handleSaveClassroomGame = async (updatedGame: ClassroomGame) => {
    deletedGameIdsRef.current.delete(updatedGame.id);
    saveLocalClassroomGame(updatedGame);
    setClassroomGames((prev) => {
      const exists = prev.some((g) => g.id === updatedGame.id);
      if (exists) {
        return prev.map((g) => (g.id === updatedGame.id ? updatedGame : g));
      }
      return [...prev, updatedGame];
    });
    try {
      await saveClassroomGameToFirestore(updatedGame);
    } catch (e) {
      if (isQuotaExceededError(e) || isOfflineError(e)) {
        console.warn('Classroom game saved locally and queued for Firebase sync.');
      } else {
        console.error('Failed to save custom game to Firebase:', e);
      }
    }
  };

  const handleDeleteClassroomGame = async (gameId: string): Promise<boolean> => {
    try {
      deletedGameIdsRef.current.add(gameId);
      await deleteClassroomGameFromFirestore(gameId);
      deleteLocalClassroomGame(gameId);
      setClassroomGames((prev) => prev.filter((g) => g.id !== gameId));
      return true;
    } catch (e) {
      deletedGameIdsRef.current.delete(gameId);
      console.error('Failed to delete game from Firebase:', e);
      return false;
    }
  };

  const isToolFullscreenStage =
    stage === 'presentation_studio' ||
    stage === 'presentations_library' ||
    stage === 'whiteboard' ||
    stage === 'issued_certificates' ||
    stage === 'study_materials' ||
    stage === 'my_games';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col selection:bg-amber-200">
      {/* Top Navigation */}
      <Navbar
        stage={stage}
        currentStudent={currentStudent}
        currentLetter={currentLetter}
        onOpenWordManager={() => setIsWordManagerOpen(true)}
        onResetToStudents={handleResetToStudents}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        isFirebaseConnected={isFirebaseConnected}
        brandSettings={brandSettings}
        isAdminControlOpen={isAdminControlOpen}
        onOpenAdminControl={() => setIsAdminControlOpen(true)}
      />

      {/* Stage Step Indicator Banner */}
      {!isToolFullscreenStage && (
        <div className="bg-amber-50/70 border-b border-amber-100 py-2 px-4">
          <div className="max-w-4xl mx-auto flex items-center justify-center gap-2 sm:gap-4 text-xs sm:text-sm font-black flex-wrap">
            <span
              className={
                stage === 'students'
                  ? 'text-orange-600 bg-orange-100 px-3 py-1 rounded-full'
                  : 'text-slate-400'
              }
            >
              1. القرعة والطلاب
            </span>
            <span className="text-slate-300">←</span>
            <span
              className={
                stage === 'letter_select'
                  ? 'text-orange-600 bg-orange-100 px-3 py-1 rounded-full'
                  : 'text-slate-400'
              }
            >
              2. اختيار الحرف
            </span>
            <span className="text-slate-300">←</span>
            <span
              className={
                stage === 'quiz_setup'
                  ? 'text-orange-600 bg-orange-100 px-3 py-1 rounded-full'
                  : 'text-slate-400'
              }
            >
              3. نوع وعدد الأسئلة
            </span>
            <span className="text-slate-300">←</span>
            <span
              className={
                stage === 'quiz_active'
                  ? 'text-orange-600 bg-orange-100 px-3 py-1 rounded-full'
                  : 'text-slate-400'
              }
            >
              4. الأنشطة التفاعلية
            </span>
            <span className="text-slate-300">←</span>
            <span
              className={
                stage === 'quiz_result'
                  ? 'text-orange-600 bg-orange-100 px-3 py-1 rounded-full'
                  : 'text-slate-400'
              }
            >
              5. النتيجة والاحتفال
            </span>
          </div>
        </div>
      )}

      {/* TOP TEACHER COMMAND TOOLS BAR: السبورة الذكية + الشهادات الصادرة + إصدار باوربوينت أو PDF */}
      {!isToolFullscreenStage && (
        <div className="max-w-6xl mx-auto w-full px-4 pt-5 space-y-3">
          {/* Two New Prominent Top Teacher Tools: السبورة الذكية & الشهادات الصادرة */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Smart Whiteboard Button */}
            <button
              id="btn-open-smart-whiteboard"
              type="button"
              onMouseEnter={() => void loadSmartWhiteboard()}
              onClick={() => {
                sound.playClick();
                setStage('whiteboard');
              }}
              className="w-full text-right rounded-2xl bg-gradient-to-l from-indigo-700 via-blue-700 to-slate-900 hover:brightness-110 text-white px-5 py-4 shadow-md border border-indigo-500/40 transition-all active:scale-[0.99] flex items-center justify-between gap-3 group"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-xl bg-white/15 backdrop-blur-xs text-amber-300 flex items-center justify-center shrink-0 border border-white/20">
                  <Monitor className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-lg sm:text-xl font-black text-white flex items-center gap-2">
                    <span>السبورة الذكية</span>
                    <Sparkles className="w-4 h-4 text-amber-300" />
                  </div>
                  <div className="text-xs font-medium text-blue-100 mt-0.5">
                    3 أقلام بألوان قابلة للتغيير · مظلل · مؤشر ليزر · مساحة وأحجام متنوعة
                  </div>
                </div>
              </div>
              <span className="px-3.5 py-2 rounded-xl bg-white text-slate-900 font-black text-xs shrink-0 group-hover:bg-amber-300 transition-colors">
                فتح السبورة
              </span>
            </button>

            {/* Issued Certificates Button */}
            <button
              id="btn-open-issued-certificates"
              type="button"
              onClick={() => {
                sound.playClick();
                setStage('issued_certificates');
              }}
              className="w-full text-right rounded-2xl bg-gradient-to-l from-emerald-600 via-teal-600 to-emerald-800 hover:brightness-110 text-white px-5 py-4 shadow-md border border-emerald-400/40 transition-all active:scale-[0.99] flex items-center justify-between gap-3 group"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-xl bg-white/15 backdrop-blur-xs text-yellow-200 flex items-center justify-center shrink-0 border border-white/20">
                  <Award className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-lg sm:text-xl font-black text-white flex items-center gap-2">
                    <span>الشهادات الصادرة</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-xs font-black">
                      {issuedCertificates.length}
                    </span>
                  </div>
                  <div className="text-xs font-medium text-emerald-100 mt-0.5">
                    أرشيف جميع الشهادات التي أصدرها المعلم وائل حمدي مع التحميل والطباعة
                  </div>
                </div>
              </div>
              <span className="px-3.5 py-2 rounded-xl bg-white text-emerald-900 font-black text-xs shrink-0 group-hover:bg-amber-300 group-hover:text-slate-950 transition-colors">
                عرض السجل
              </span>
            </button>
          </div>

          {/* Prominent Large Rectangular Button: إصدار باوربوينت أو PDF */}
          <button
            id="btn-open-presentation-studio"
            type="button"
            onClick={() => {
              sound.playClick();
              setEditingPresentation(null);
              setStage('presentation_studio');
            }}
            className="w-full text-right rounded-2xl bg-slate-900 hover:bg-slate-800 text-white px-6 py-4 sm:px-8 sm:py-5 shadow-md border border-slate-800 transition-all active:scale-[0.995] flex flex-col sm:flex-row sm:items-center justify-between gap-4 group"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
                <Presentation className="w-7 h-7" />
              </div>
              <div>
                <div className="text-xl sm:text-2xl font-black tracking-tight text-white">
                  إصدار باوربوينت أو PDF
                </div>
                <div className="text-xs sm:text-sm font-medium text-slate-300 mt-0.5">
                  اختر الحرف وأضف صورك لإصدار عرض PPTX أو ملف PDF متجدد ومرتب وقابل للتعديل · بقيادة المعلم وائل حمدي
                </div>
              </div>
            </div>

            <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 group-hover:bg-amber-400 text-slate-950 font-black text-sm shrink-0 self-end sm:self-center transition-colors whitespace-nowrap">
              <FileText className="w-4 h-4" />
              <span>ابدأ الإصدار الآن</span>
              <ArrowLeft className="w-4 h-4" />
            </div>
          </button>

          {/* Prominent Rectangular Card: العروض التقديمية (Saved & External PowerPoints ready to Explain!) */}
          <div
            id="btn-open-presentations-library"
            role="button"
            tabIndex={0}
            onMouseEnter={() => void loadPresentationsLibraryView()}
            onClick={() => {
              sound.playClick();
              setOpenExternalPptxModal(false);
              setStage('presentations_library');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                sound.playClick();
                setOpenExternalPptxModal(false);
                setStage('presentations_library');
              }
            }}
            className="w-full text-right rounded-2xl bg-gradient-to-l from-orange-600 via-amber-600 to-orange-700 hover:brightness-105 text-white px-6 py-4 sm:px-8 sm:py-5 shadow-md border border-orange-400/40 transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 group"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-white/15 backdrop-blur-xs text-white flex items-center justify-center shrink-0 border border-white/25 shadow-sm">
                <Play className="w-7 h-7 fill-white" />
              </div>
              <div>
                <div className="text-xl sm:text-2xl font-black tracking-tight text-white flex items-center gap-2.5 flex-wrap">
                  <span>العروض التقديمية</span>
                  {savedPresentations.length > 0 && (
                    <span className="px-2.5 py-0.5 rounded-full bg-white text-orange-800 text-xs font-black tabular-nums">
                      {savedPresentations.length}
                    </span>
                  )}
                </div>
                <div className="text-xs sm:text-sm font-medium text-amber-50 mt-0.5">
                  عروض الباوربوينت المحفوظة والمستوردة في المنصة · اضغط «اشرح» للتكبير والكتابة والليزر
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 self-end sm:self-center shrink-0 flex-wrap">
              <button
                id="btn-add-external-pptx-card"
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  sound.playClick();
                  setOpenExternalPptxModal(true);
                  setStage('presentations_library');
                }}
                title="إضافة باوربوينت خارجي (PPTX أو PDF أو رابط)"
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-black text-xs sm:text-sm shadow-md active:scale-95 transition-all whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>باوربوينت خارجي</span>
              </button>
              <span className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white group-hover:bg-amber-100 text-orange-900 font-black text-sm transition-colors whitespace-nowrap">
                <Presentation className="w-4 h-4" />
                <span>فتح العروض للشرح</span>
                <ArrowLeft className="w-4 h-4" />
              </span>
            </div>
          </div>

          {/* Prominent Large Rectangular Card: المواد الدراسية with + Upload/Link button */}
          <div
            id="card-study-materials"
            role="button"
            tabIndex={0}
            onMouseEnter={() => void loadStudyMaterialsStudio()}
            onClick={() => {
              sound.playClick();
              setOpenAddMaterialModal(false);
              setStage('study_materials');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                sound.playClick();
                setOpenAddMaterialModal(false);
                setStage('study_materials');
              }
            }}
            className="w-full text-right rounded-2xl bg-gradient-to-l from-sky-700 via-sky-600 to-cyan-700 hover:brightness-105 text-white px-6 py-4 sm:px-8 sm:py-5 shadow-md border border-sky-500/40 transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 group"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-white/15 backdrop-blur-xs text-white flex items-center justify-center shrink-0 border border-white/25 shadow-sm">
                <BookOpen className="w-7 h-7" />
              </div>
              <div>
                <div className="text-xl sm:text-2xl font-black tracking-tight text-white flex items-center gap-2.5 flex-wrap">
                  <span>المواد الدراسية</span>
                  {studyMaterials.length > 0 && (
                    <span className="px-2.5 py-0.5 rounded-full bg-white text-sky-900 text-xs font-black">
                      {studyMaterials.length}
                    </span>
                  )}
                </div>
                <div className="text-xs sm:text-sm font-medium text-sky-100 mt-0.5">
                  ارفع كتاباً أو ملف PDF أو رابطاً للكتابة والتظليل والتأشير بالليزر وحفظ كل ما يكتب · تبديل فوري مع السبورة
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 self-end sm:self-center shrink-0">
              <button
                id="btn-study-materials-plus"
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  sound.playClick();
                  setOpenAddMaterialModal(true);
                  setStage('study_materials');
                }}
                title="إضافة ملف من الجهاز أو رابط"
                className="w-11 h-11 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black flex items-center justify-center shadow-md active:scale-90 transition-all"
              >
                <Plus className="w-6 h-6" />
              </button>
              <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-sky-900 group-hover:bg-sky-50 font-black text-sm transition-colors whitespace-nowrap">
                <span>فتح المواد</span>
                <ArrowLeft className="w-4 h-4" />
              </span>
            </div>
          </div>

          {/* Prominent Large Rectangular Card: العابي (18+ Editable Classroom Games & اللعبة التقليدية) */}
          <div
            id="card-my-games"
            role="button"
            tabIndex={0}
            onMouseEnter={() => void loadMyGamesStudio()}
            onClick={() => {
              sound.playClick();
              setLaunchGameId(null);
              setStage('my_games');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                sound.playClick();
                setLaunchGameId(null);
                setStage('my_games');
              }
            }}
            className="w-full text-right rounded-2xl bg-gradient-to-l from-violet-700 via-purple-700 to-fuchsia-700 hover:brightness-105 text-white px-6 py-4 sm:px-8 sm:py-5 shadow-md border border-violet-400/40 transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 group"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-white/15 backdrop-blur-xs text-amber-300 flex items-center justify-center shrink-0 border border-white/25 shadow-sm">
                <Gamepad2 className="w-7 h-7" />
              </div>
              <div>
                <div className="text-xl sm:text-2xl font-black tracking-tight text-white flex items-center gap-2.5 flex-wrap">
                  <span>العابي</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-xs font-black tabular-nums">
                    {classroomGames.length} لعبة
                  </span>
                </div>
                <div className="text-xs sm:text-sm font-medium text-purple-100 mt-0.5">
                  ١٨ لعبة تعليمية متنوعة وقابلة للتعديل في الصور والاختيارات · تشمل «لعبة تقليدية» للأشكال الحرة
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 self-end sm:self-center shrink-0 flex-wrap">
              <button
                id="btn-quick-traditional-game"
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  sound.playClick();
                  setLaunchGameId('game_traditional');
                  setStage('my_games');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs sm:text-sm shadow-md active:scale-95 transition-all whitespace-nowrap"
              >
                <Shapes className="w-4 h-4" />
                <span>لعبة تقليدية</span>
              </button>
              <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-violet-950 group-hover:bg-purple-50 font-black text-sm transition-colors whitespace-nowrap">
                <span>فتح الألعاب</span>
                <ArrowLeft className="w-4 h-4" />
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Main View Area */}
      <main className="flex-1 pb-16">
        <Suspense
          fallback={
            <div className="py-20 text-center text-slate-600 font-black text-base">
              جاري التحميل...
            </div>
          }
        >
        {/* Smart Whiteboard Studio */}
        {stage === 'whiteboard' && (
          <SmartWhiteboard
            onBack={handleResetToStudents}
            initialDrawingDataUrl={whiteboardDrawingUrl}
            onSaveDrawingDataUrl={handleSaveWhiteboardDrawing}
            onSwitchToBook={() => {
              setOpenAddMaterialModal(false);
              setStage('study_materials');
            }}
            activeBookTitle={
              studyMaterials.find((m) => m.id === activeStudyMaterialId)?.title ||
              studyMaterials[0]?.title
            }
          />
        )}

        {/* Study Materials & Interactive Book Studio */}
        {stage === 'study_materials' && (
          <StudyMaterialsStudio
            materials={studyMaterials}
            activeMaterialId={activeStudyMaterialId}
            onSelectMaterial={setActiveStudyMaterialId}
            onMaterialsChange={setStudyMaterials}
            onDeleteMaterial={handleDeleteStudyMaterial}
            initialOpenAddModal={openAddMaterialModal}
            onClearInitialOpenAddModal={() => setOpenAddMaterialModal(false)}
            onSwitchToWhiteboard={() => setStage('whiteboard')}
            onBack={handleResetToStudents}
          />
        )}

        {/* Issued Certificates Archive */}
        {stage === 'issued_certificates' && (
          <IssuedCertificatesView
            certificates={issuedCertificates}
            onUpdateCertificateTheme={handleUpdateCertificateTheme}
            onDeleteCertificate={handleDeleteCertificate}
            onBack={handleResetToStudents}
          />
        )}

        {/* Presentation & PDF Studio */}
        {stage === 'presentation_studio' && (
          <PresentationStudio
            words={words}
            onBackToPlatform={handleResetToStudents}
            onSaveToPlatform={handleSavePresentationToPlatform}
            onOpenPresentationsLibrary={() => setStage('presentations_library')}
            editingPresentation={editingPresentation}
            onClearEditingPresentation={() => setEditingPresentation(null)}
          />
        )}

        {/* Saved Presentations Library & Explainer View ("العروض التقديمية") */}
        {stage === 'presentations_library' && (
          <PresentationsLibraryView
            presentations={savedPresentations}
            words={words}
            onCreateNew={() => {
              setEditingPresentation(null);
              setStage('presentation_studio');
            }}
            onImportExternalDeck={handleSavePresentationToPlatform}
            onEditPresentation={(deck) => {
              setEditingPresentation(deck);
              setStage('presentation_studio');
            }}
            onDeletePresentation={handleDeleteSavedPresentation}
            initialOpenExternalModal={openExternalPptxModal}
            onClearInitialOpenExternalModal={() => setOpenExternalPptxModal(false)}
            onBack={handleResetToStudents}
          />
        )}

        {/* My Games Studio ("العابي") */}
        {stage === 'my_games' && (
          <MyGamesStudio
            games={classroomGames}
            words={words}
            initialGameId={launchGameId}
            onClearInitialGameId={() => setLaunchGameId(null)}
            onSaveGame={handleSaveClassroomGame}
            onDeleteCustomGame={handleDeleteClassroomGame}
            onBack={handleResetToStudents}
          />
        )}

        {/* Stage 1: Students and Raffle */}
        {stage === 'students' && (
          <StudentSelector
            students={students}
            onAddStudent={handleAddStudent}
            onRemoveStudent={handleRemoveStudent}
            onClearAllStudents={handleClearAllStudents}
            onSelectStudent={handleSelectStudent}
            selectedStudentIds={selectedStudentIds}
            onResetRaffleCycle={handleResetRaffleCycle}
            isFirebaseSynced={isFirebaseConnected}
            brandSettings={brandSettings}
          />
        )}

        {/* Stage 2: Pick Arabic Letter */}
        {stage === 'letter_select' && currentStudent && (
          <LetterPicker
            student={currentStudent}
            onSelectLetter={handleSelectLetter}
            onBack={handleResetToStudents}
          />
        )}

        {/* Stage 3: Setup Activity and Questions Count */}
        {stage === 'quiz_setup' && currentStudent && currentLetter && (
          <ActivitySetup
            student={currentStudent}
            letter={currentLetter}
            onStartQuiz={handleStartQuiz}
            onBack={handleBackToLetters}
          />
        )}

        {/* Stage 4: Active Interactive Quiz */}
        {stage === 'quiz_active' && currentStudent && currentLetter && (
          <QuizEngine
            student={currentStudent}
            letter={currentLetter}
            questions={questions}
            allWords={words}
            onComplete={handleQuizComplete}
            onExit={handleResetToStudents}
          />
        )}

        {/* Stage 5: Final Result Modal */}
        {stage === 'quiz_result' && currentStudent && currentLetter && quizScore && (
          <QuizResultModal
            student={currentStudent}
            letter={currentLetter}
            score={quizScore.score}
            total={quizScore.total}
            initialThemeId={activeCertificateThemeId}
            onThemeChange={(newThemeId) => {
              if (activeCertificateId) {
                handleUpdateCertificateTheme(activeCertificateId, newThemeId);
              }
            }}
            onNewStudent={handleResetToStudents}
            onRetry={handleRetrySameQuiz}
            onChangeLetter={handleBackToLetters}
          />
        )}
        </Suspense>
      </main>

      {/* Word & Image Database Management Modal */}
      {isWordManagerOpen && (
        <Suspense fallback={null}>
          <WordManagerModal
            isOpen={isWordManagerOpen}
            onClose={() => setIsWordManagerOpen(false)}
            words={words}
            onAddWord={handleAddWord}
            onDeleteWord={handleDeleteWord}
          />
        </Suspense>
      )}

      {/* Secret Teacher Control Panel (Opened by clicking Firebase badge 10 times; closed only via X) */}
      {isAdminControlOpen && (
        <Suspense fallback={null}>
          <AdminControlModal
            isOpen={isAdminControlOpen}
            onClose={() => setIsAdminControlOpen(false)}
            currentSettings={brandSettings}
            onSaveSettings={async (newSettings) => {
              setBrandSettings(newSettings);
              saveBrandSettingsLocal(newSettings);
              try {
                await saveBrandSettingsToFirestore(newSettings);
              } catch (e) {
                if (isQuotaExceededError(e) || isOfflineError(e)) {
                  console.warn('Brand settings saved locally; Firebase sync paused.');
                } else {
                  throw e;
                }
              }
            }}
          />
        </Suspense>
      )}

      {/* Footer */}
      <footer className="py-5 text-center text-xs text-slate-500 border-t border-slate-200/80 bg-white">
        <div className="max-w-4xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2 font-bold">
          <div className="flex items-center gap-2 text-slate-700">
            <span>🌟 أبطال الصف الأول</span>
            <span className="text-slate-300">•</span>
            <span className="text-orange-600 font-black">بقيادة المعلم وائل حمدي 👨‍🏫</span>
          </div>
          <div className="text-slate-400 font-medium">
            أنشطة الحروف والمدود التفاعلية • مخصص للسبورات الذكية والفصول المتميزة
          </div>
        </div>
      </footer>
    </div>
  );
}
