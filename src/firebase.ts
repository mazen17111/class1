import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  BrandSettings,
  ClassroomGame,
  DeckTheme,
  EditableGameItem,
  GameShapeType,
  IssuedCertificate,
  MiniGameEngineType,
  PresentationSlide,
  SavedPresentation,
  SlideTransitionType,
  Student,
  StudyMaterial,
  TraditionalShapeCell,
  WordItem,
} from './types';
import { compressDataUrlForGame, loadLocalClassroomGames } from './utils/gameStorage';
import {
  getLocalMaterialFile,
  isMaterialChunksMarkedSynced,
  loadLocalStudyMaterialsMeta,
  markMaterialChunksSynced,
  removeLocalStudyMaterialMeta,
} from './utils/materialsDb';
import { getAllLocalPresentations } from './utils/presentationsDb';

// Initialize Firebase App & Enterprise Named Firestore Database (direct cross-device sync; manual-only deletion)
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

const WRITE_QUOTA_PAUSE_KEY = 'wael_firestore_write_quota_pause_v1';
const WRITE_QUOTA_PAUSE_TTL_MS = 30 * 60 * 1000; // 30 min cooldown within the same Pacific day
let inMemoryWriteQuotaDay: string | null = null;
let inMemoryWriteQuotaUntil = 0;

function getPacificDayKey(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Los_Angeles',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function isWriteQuotaPaused(): boolean {
  const today = getPacificDayKey();
  const now = Date.now();
  if (inMemoryWriteQuotaDay === today && now < inMemoryWriteQuotaUntil) {
    return true;
  }
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(WRITE_QUOTA_PAUSE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { day?: string; until?: number };
        if (parsed.day === today && typeof parsed.until === 'number' && now < parsed.until) {
          inMemoryWriteQuotaDay = today;
          inMemoryWriteQuotaUntil = parsed.until;
          return true;
        }
        window.localStorage.removeItem(WRITE_QUOTA_PAUSE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }
  return false;
}

export function markWriteQuotaExceeded(error?: unknown): void {
  const today = getPacificDayKey();
  const until = Date.now() + WRITE_QUOTA_PAUSE_TTL_MS;
  const alreadyPaused = inMemoryWriteQuotaDay === today && Date.now() < inMemoryWriteQuotaUntil;
  inMemoryWriteQuotaDay = today;
  inMemoryWriteQuotaUntil = until;

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(
        WRITE_QUOTA_PAUSE_KEY,
        JSON.stringify({ day: today, until })
      );
    } catch {
      // ignore
    }
  }

  if (!alreadyPaused) {
    const detail = error instanceof Error ? error.message : String(error ?? 'Quota exceeded');
    console.warn(
      'Firestore write quota reached. Switching cloud writes to local-first pause mode to avoid backend backoff:',
      detail
    );
  }
}

function createWriteQuotaPausedError(): Error {
  const err = new Error(
    'Quota limit exceeded: Firestore free daily write units paused; saved locally.'
  ) as Error & { code?: string };
  err.code = 'resource-exhausted';
  return err;
}

export function isQuotaExceededError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const msg = error instanceof Error ? error.message : String(error ?? '');
  const lower = msg.toLowerCase();
  return (
    code === 'resource-exhausted' ||
    lower.includes('quota limit exceeded') ||
    lower.includes('quota exceeded') ||
    lower.includes('free daily read units') ||
    lower.includes('free daily write units') ||
    lower.includes('resource_exhausted') ||
    lower.includes('resource-exhausted')
  );
}

export function isOfflineError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const msg = error instanceof Error ? error.message : String(error ?? '');
  const lower = msg.toLowerCase();
  return (
    code === 'unavailable' ||
    lower.includes('the client is offline') ||
    lower.includes('failed to fetch') ||
    lower.includes('network')
  );
}

function handleFirestoreWriteFailure(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  if (isQuotaExceededError(error)) {
    markWriteQuotaExceeded(error);
    throw error instanceof Error ? error : createWriteQuotaPausedError();
  }
  if (isOfflineError(error)) {
    console.warn(`Firestore write paused while offline (${path || 'unknown'}); saved locally.`);
    throw error instanceof Error ? error : new Error(String(error));
  }
  handleFirestoreError(error, operationType, path);
}

// Validate Connection to Firestore on startup
export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore client is offline. Using local storage until connection is restored.');
      return false;
    }
    if (isQuotaExceededError(error)) {
      console.warn(
        'Firestore free daily read quota limit exceeded. Running in local persistence mode until quota resets.'
      );
      return false;
    }
    return true;
  }
}

export function sanitizeDocId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned.length > 0 ? cleaned : `id_${Date.now()}`;
}

function clampString(val: string | undefined, maxLen: number, fallback = ''): string {
  const s = (val ?? fallback).trim();
  return s.length > 0 ? s.slice(0, maxLen) : fallback.slice(0, maxLen);
}

async function withFirestoreRetry<T>(
  fn: () => Promise<T>,
  options: { maxAttempts?: number; retryPermissionDenied?: boolean } = {}
): Promise<T> {
  if (isWriteQuotaPaused()) {
    throw createWriteQuotaPausedError();
  }
  const maxAttempts = options.maxAttempts ?? 3;
  let lastError: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      const msg = err instanceof Error ? err.message : String(err);
      if (isQuotaExceededError(err)) {
        markWriteQuotaExceeded(err);
        throw err;
      }
      const isTransient =
        code === 'unavailable' ||
        code === 'deadline-exceeded' ||
        code === 'aborted' ||
        code === 'internal' ||
        code === 'unknown' ||
        msg.includes('network') ||
        msg.includes('Failed to fetch') ||
        (Boolean(options.retryPermissionDenied) && code === 'permission-denied' && attempt < 1);

      if (!isTransient || attempt === maxAttempts - 1) {
        throw err;
      }
      const delayMs = 350 * Math.pow(2, attempt);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  throw lastError;
}

// =========================================================================
// STUDENTS (Direct Firestore Collection — Permanent, NEVER Deleted)
// =========================================================================

export function subscribeStudents(
  onData: (students: Student[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'students';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const list: (Student & { _ts: number })[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        const ts = d.createdAt instanceof Timestamp ? d.createdAt.toMillis() : 0;
        list.push({
          id: String(d.id || docSnap.id),
          name: String(d.name || ''),
          avatarColor: String(d.avatarColor || '#3B82F6'),
          _ts: ts,
        });
      });
      list.sort((a, b) => b._ts - a._ts);
      onData(list.map(({ _ts, ...rest }) => rest));
    },
    (error) => {
      if (isQuotaExceededError(error)) {
        if (onError) onError(error instanceof Error ? error : new Error(String(error)));
        return;
      }
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export async function saveStudentToFirestore(student: Student): Promise<void> {
  if (isWriteQuotaPaused()) throw createWriteQuotaPausedError();
  const id = sanitizeDocId(student.id);
  const path = `students/${id}`;
  const ref = doc(db, 'students', id);

  try {
    const name = clampString(student.name, 100, 'طالب');
    const avatarColor = clampString(student.avatarColor, 20, '#3B82F6');

    await runTransaction(db, async (tx) => {
      const existingSnap = await tx.get(ref);
      if (!existingSnap.exists()) {
        tx.set(ref, {
          id,
          name,
          avatarColor,
          createdAt: serverTimestamp(),
        });
      } else {
        tx.update(ref, {
          name,
          avatarColor,
        });
      }
    });
  } catch (error) {
    handleFirestoreWriteFailure(error, OperationType.WRITE, path);
  }
}

export async function deleteStudentFromFirestore(studentId: string): Promise<void> {
  if (isWriteQuotaPaused()) throw createWriteQuotaPausedError();
  const id = sanitizeDocId(studentId);
  const path = `students/${id}`;
  try {
    await deleteDoc(doc(db, 'students', id));
  } catch (error) {
    handleFirestoreWriteFailure(error, OperationType.DELETE, path);
  }
}

export async function deleteStudentsBatchFromFirestore(studentIds: string[]): Promise<void> {
  for (const sid of studentIds) {
    await deleteStudentFromFirestore(sid);
  }
}

// =========================================================================
// ISSUED CERTIFICATES (Direct Firestore Collection — Permanent Archive)
// =========================================================================

export function subscribeCertificates(
  onData: (certs: IssuedCertificate[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'certificates';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const list: IssuedCertificate[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        const createdAtMs =
          d.createdAt instanceof Timestamp ? d.createdAt.toMillis() : Date.now();
        list.push({
          id: String(d.id || docSnap.id),
          studentId: String(d.studentId || ''),
          studentName: String(d.studentName || ''),
          studentAvatarColor: String(d.studentAvatarColor || '#F59E0B'),
          letterId: String(d.letterId || ''),
          letterChar: String(d.letterChar || ''),
          letterName: String(d.letterName || ''),
          score: Number(d.score ?? 0),
          total: Number(d.total ?? 1),
          percentage: Number(d.percentage ?? 0),
          themeId: String(d.themeId || 'gold'),
          issuedDateLabel: String(d.issuedDateLabel || ''),
          createdAtMs,
        });
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (error) => {
      if (isQuotaExceededError(error)) {
        if (onError) onError(error instanceof Error ? error : new Error(String(error)));
        return;
      }
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export async function saveCertificateToFirestore(cert: IssuedCertificate): Promise<void> {
  if (isWriteQuotaPaused()) throw createWriteQuotaPausedError();
  const id = sanitizeDocId(cert.id);
  const path = `certificates/${id}`;
  const ref = doc(db, 'certificates', id);

  try {
    const themeId = clampString(cert.themeId, 40, 'gold');

    await runTransaction(db, async (tx) => {
      const existingSnap = await tx.get(ref);
      if (!existingSnap.exists()) {
        tx.set(ref, {
          id,
          studentId: clampString(cert.studentId, 128, 'student'),
          studentName: clampString(cert.studentName, 100, 'طالب'),
          studentAvatarColor: clampString(cert.studentAvatarColor, 20, '#F59E0B'),
          letterId: clampString(cert.letterId, 40, 'alif'),
          letterChar: clampString(cert.letterChar, 10, 'أ'),
          letterName: clampString(cert.letterName, 40, 'الألف'),
          score: Math.max(0, Math.min(100, Math.round(cert.score))),
          total: Math.max(1, Math.min(100, Math.round(cert.total))),
          percentage: Math.max(0, Math.min(100, Math.round(cert.percentage))),
          themeId,
          issuedDateLabel: clampString(cert.issuedDateLabel, 80, ''),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(ref, {
          themeId,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreWriteFailure(error, OperationType.WRITE, path);
  }
}

export async function updateCertificateThemeInFirestore(
  certId: string,
  themeId: string
): Promise<void> {
  if (isWriteQuotaPaused()) throw createWriteQuotaPausedError();
  const id = sanitizeDocId(certId);
  const path = `certificates/${id}`;
  const ref = doc(db, 'certificates', id);

  try {
    await updateDoc(ref, {
      themeId: clampString(themeId, 40, 'gold'),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreWriteFailure(error, OperationType.UPDATE, path);
  }
}

export async function deleteCertificateFromFirestore(certId: string): Promise<void> {
  if (isWriteQuotaPaused()) throw createWriteQuotaPausedError();
  const id = sanitizeDocId(certId);
  const path = `certificates/${id}`;
  try {
    await deleteDoc(doc(db, 'certificates', id));
  } catch (error) {
    handleFirestoreWriteFailure(error, OperationType.DELETE, path);
  }
}

// =========================================================================
// CUSTOM WORDS & IMAGES (Direct Firestore Collection)
// =========================================================================

export function subscribeCustomWords(
  onData: (words: WordItem[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'customWords';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const list: (WordItem & { _ts: number })[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        const ts = d.createdAt instanceof Timestamp ? d.createdAt.toMillis() : 0;
        list.push({
          id: String(d.id || docSnap.id),
          word: String(d.word || ''),
          cleanWord: String(d.cleanWord || ''),
          targetLetter: String(d.targetLetter || 'أ'),
          position: d.position || 'beginning',
          maddType: d.maddType || 'none',
          shortVowel: d.shortVowel || undefined,
          image: String(d.image || ''),
          meaning: d.meaning ? String(d.meaning) : undefined,
          isCustom: true,
          _ts: ts,
        });
      });
      list.sort((a, b) => b._ts - a._ts);
      onData(list.map(({ _ts, ...rest }) => rest));
    },
    (error) => {
      if (isQuotaExceededError(error)) {
        if (onError) onError(error instanceof Error ? error : new Error(String(error)));
        return;
      }
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export async function saveCustomWordToFirestore(word: WordItem): Promise<void> {
  if (isWriteQuotaPaused()) throw createWriteQuotaPausedError();
  const id = sanitizeDocId(word.id);
  const path = `customWords/${id}`;
  const ref = doc(db, 'customWords', id);

  try {
    const payload: Record<string, unknown> = {
      id,
      word: clampString(word.word, 80, 'كلمة'),
      cleanWord: clampString(word.cleanWord, 80, 'كلمة'),
      targetLetter: clampString(word.targetLetter, 10, 'أ'),
      position: word.position,
      maddType: word.maddType,
      image: clampString(word.image, 500000, ''),
      isCustom: true,
      createdAt: serverTimestamp(),
    };
    if (word.shortVowel) payload.shortVowel = word.shortVowel;
    if (word.meaning && word.meaning.trim()) {
      payload.meaning = clampString(word.meaning, 120);
    }
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreWriteFailure(error, OperationType.CREATE, path);
  }
}

export async function deleteCustomWordFromFirestore(wordId: string): Promise<void> {
  if (isWriteQuotaPaused()) throw createWriteQuotaPausedError();
  const id = sanitizeDocId(wordId);
  const path = `customWords/${id}`;
  try {
    await deleteDoc(doc(db, 'customWords', id));
  } catch (error) {
    handleFirestoreWriteFailure(error, OperationType.DELETE, path);
  }
}

// =========================================================================
// PLATFORM BRANDING SETTINGS (settings/branding)
// =========================================================================

export function subscribeBrandSettings(
  onData: (settings: BrandSettings) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'settings/branding';
  return onSnapshot(
    doc(db, 'settings', 'branding'),
    (docSnap) => {
      if (docSnap.exists()) {
        const d = docSnap.data();
        onData({
          logoUrl: typeof d.logoUrl === 'string' ? d.logoUrl : '',
          badgeChar: typeof d.badgeChar === 'string' && d.badgeChar.trim() ? d.badgeChar : 'ض',
          badgeColor: typeof d.badgeColor === 'string' && d.badgeColor.trim() ? d.badgeColor : '#F97316',
        });
      }
    },
    (error) => {
      if (isQuotaExceededError(error)) {
        if (onError) onError(error instanceof Error ? error : new Error(String(error)));
        return;
      }
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export async function saveBrandSettingsToFirestore(settings: BrandSettings): Promise<void> {
  if (isWriteQuotaPaused()) throw createWriteQuotaPausedError();
  const path = 'settings/branding';
  const ref = doc(db, 'settings', 'branding');
  const logoUrl = clampString(settings.logoUrl, 500000, '');
  const badgeChar = clampString(settings.badgeChar, 10, 'ض') || 'ض';
  const badgeColor = clampString(settings.badgeColor, 20, '#F97316') || '#F97316';

  try {
    await setDoc(ref, {
      id: 'branding',
      logoUrl,
      badgeChar,
      badgeColor,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreWriteFailure(error, OperationType.WRITE, path);
  }
}

// =========================================================================
// INITIAL AUTOMATIC CLOUD SYNC (Singleton prevents StrictMode race)
// =========================================================================

let initialSyncPromise: Promise<boolean> | null = null;
let backgroundBackfillStarted = false;

async function runBackgroundCloudBackfill(
  localStudents: Student[],
  localCertificates: IssuedCertificate[],
  localCustomWords: WordItem[],
  hasLocalStudentsSaved: boolean
): Promise<void> {
  if (isWriteQuotaPaused()) return;
  try {
    const localDecks = await getAllLocalPresentations().catch(() => []);
    const localGames = Object.values(loadLocalClassroomGames());
    const localMaterials = loadLocalStudyMaterialsMeta();
    const customWordsOnly = localCustomWords.filter((w) => w.isCustom);

    const needsStudentCheck = !hasLocalStudentsSaved || localStudents.length > 0;
    const needsCertCheck = localCertificates.length > 0;
    const needsWordCheck = customWordsOnly.length > 0;
    const needsDeckCheck = localDecks.some((d) => d.slides && d.slides.length > 0);
    const needsGameCheck = localGames.length > 0;
    const needsMatCheck = localMaterials.length > 0;

    if (
      !needsStudentCheck &&
      !needsCertCheck &&
      !needsWordCheck &&
      !needsDeckCheck &&
      !needsGameCheck &&
      !needsMatCheck
    ) {
      return;
    }

    const [stuSnap, certSnap, wordSnap, matSnap, presSnap, gameSnap] = await Promise.all([
      needsStudentCheck ? getDocs(collection(db, 'students')) : Promise.resolve(null),
      needsCertCheck ? getDocs(collection(db, 'certificates')) : Promise.resolve(null),
      needsWordCheck ? getDocs(collection(db, 'customWords')) : Promise.resolve(null),
      needsMatCheck ? getDocs(collection(db, 'studyMaterials')) : Promise.resolve(null),
      needsDeckCheck ? getDocs(collection(db, 'presentations')) : Promise.resolve(null),
      needsGameCheck ? getDocs(collection(db, 'customGames')) : Promise.resolve(null),
    ]);

    if (isWriteQuotaPaused()) return;

    // Seed students only if Firestore is empty (first-time setup)
    if (stuSnap && stuSnap.empty && (!hasLocalStudentsSaved || localStudents.length > 0)) {
      const remoteStudentIds = new Set(stuSnap.docs.map((d) => d.id));
      const remoteStudentNames = new Set(
        stuSnap.docs.map((d) => String(d.data().name || '').trim())
      );
      for (const st of localStudents) {
        if (isWriteQuotaPaused()) return;
        const id = sanitizeDocId(st.id);
        const cleanName = st.name.trim();
        if (!cleanName) continue;
        if (!remoteStudentIds.has(id) && !remoteStudentNames.has(cleanName)) {
          await saveStudentToFirestore({ ...st, id });
        }
      }
    }

    if (certSnap) {
      const remoteCertIds = new Set(certSnap.docs.map((d) => d.id));
      for (const cert of localCertificates) {
        if (isWriteQuotaPaused()) return;
        const id = sanitizeDocId(cert.id);
        if (!remoteCertIds.has(id)) {
          await saveCertificateToFirestore({ ...cert, id });
        }
      }
    }

    if (wordSnap) {
      const remoteWordIds = new Set(wordSnap.docs.map((d) => d.id));
      for (const word of customWordsOnly) {
        if (isWriteQuotaPaused()) return;
        const id = sanitizeDocId(word.id);
        if (!remoteWordIds.has(id)) {
          await saveCustomWordToFirestore({ ...word, id });
        }
      }
    }

    // Backfill lightweight presentation decks missing from Firestore
    if (presSnap) {
      const remotePresIds = new Set(presSnap.docs.map((d) => d.id));
      for (const deck of localDecks) {
        if (isWriteQuotaPaused()) return;
        const id = sanitizeDocId(deck.id);
        if (!remotePresIds.has(id) && deck.slides && deck.slides.length > 0) {
          await savePresentationToFirestore({ ...deck, id });
        }
      }
    }

    // Backfill locally-saved custom games missing from Firestore
    if (gameSnap) {
      const remoteGameIds = new Set(gameSnap.docs.map((d) => d.id));
      for (const g of localGames) {
        if (isWriteQuotaPaused()) return;
        const id = sanitizeDocId(g.id);
        if (!remoteGameIds.has(id)) {
          await saveClassroomGameToFirestore({ ...g, id });
        }
      }
    }

    // Backfill lightweight study material metadata only (never auto-upload multi-megabyte chunks on startup)
    if (matSnap) {
      const remoteMatIds = new Set(matSnap.docs.map((d) => d.id));
      for (const localMat of localMaterials) {
        if (isWriteQuotaPaused()) return;
        const matId = sanitizeDocId(localMat.id);
        if (!remoteMatIds.has(matId)) {
          await saveStudyMaterialToFirestore({ ...localMat, id: matId });
          remoteMatIds.add(matId);
        }
      }
    }
  } catch (error) {
    if (isQuotaExceededError(error) || isOfflineError(error)) {
      if (isQuotaExceededError(error)) markWriteQuotaExceeded(error);
      console.warn('Firestore background sync paused (offline or free daily quota reached); local storage active.');
      return;
    }
    console.warn('Background Firestore sync skipped:', error);
  }
}

export function syncLocalDataToFirestore(
  localStudents: Student[],
  localCertificates: IssuedCertificate[],
  localCustomWords: WordItem[],
  hasLocalStudentsSaved = false
): Promise<boolean> {
  if (initialSyncPromise) return initialSyncPromise;

  initialSyncPromise = (async () => {
    try {
      const online = await testConnection();
      if (!online) return false;

      if (!backgroundBackfillStarted) {
        backgroundBackfillStarted = true;
        const scheduleBackfill = () => {
          void runBackgroundCloudBackfill(
            localStudents,
            localCertificates,
            localCustomWords,
            hasLocalStudentsSaved
          );
        };
        if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
          (window as Window & { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number })
            .requestIdleCallback(scheduleBackfill, { timeout: 1500 });
        } else {
          setTimeout(scheduleBackfill, 800);
        }
      }

      return true;
    } catch (error) {
      if (isQuotaExceededError(error) || isOfflineError(error)) {
        console.warn('Firestore cloud sync paused (offline or free daily quota reached); local storage active.');
        return false;
      }
      console.error('Error syncing local data to Firestore:', error);
      return false;
    }
  })();

  return initialSyncPromise;
}

// =========================================================================
// STUDY MATERIALS & PER-PAGE ANNOTATIONS (Direct Firestore Collection)
// =========================================================================

export function subscribeStudyMaterials(
  onData: (materials: StudyMaterial[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'studyMaterials';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const list: StudyMaterial[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        const createdAtMs =
          d.createdAt instanceof Timestamp ? d.createdAt.toMillis() : Date.now();
        const updatedAtMs =
          d.updatedAt instanceof Timestamp ? d.updatedAt.toMillis() : createdAtMs;
        list.push({
          id: String(d.id || docSnap.id),
          title: String(d.title || 'مادة دراسية'),
          sourceType: d.sourceType || 'pdf_file',
          fileUrl: String(d.fileUrl || ''),
          inlineImage: typeof d.inlineImage === 'string' ? d.inlineImage : undefined,
          pageCount: Math.max(1, Number(d.pageCount ?? 1)),
          lastPage: Math.max(1, Number(d.lastPage ?? 1)),
          createdAtMs,
          updatedAtMs,
        });
      });
      list.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onData(list);
    },
    (error) => {
      if (isQuotaExceededError(error)) {
        if (onError) onError(error instanceof Error ? error : new Error(String(error)));
        return;
      }
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export async function saveStudyMaterialToFirestore(material: StudyMaterial): Promise<void> {
  if (isWriteQuotaPaused()) throw createWriteQuotaPausedError();
  const id = sanitizeDocId(material.id);
  const path = `studyMaterials/${id}`;
  const ref = doc(db, 'studyMaterials', id);

  try {
    const title = clampString(material.title, 140, 'مادة دراسية');
    const fileUrl = clampString(material.fileUrl, 2000, '');
    const pageCount = Math.max(1, Math.min(5000, Math.round(material.pageCount || 1)));
    const lastPage = Math.max(1, Math.min(5000, Math.round(material.lastPage || 1)));
    const inlineImage =
      material.inlineImage && material.inlineImage.length <= 490000
        ? material.inlineImage
        : undefined;

    await withFirestoreRetry(() =>
      runTransaction(db, async (tx) => {
        const existingSnap = await tx.get(ref);
        if (!existingSnap.exists()) {
          const payload: Record<string, unknown> = {
            id,
            title,
            sourceType: material.sourceType,
            fileUrl,
            pageCount,
            lastPage,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (inlineImage) {
            payload.inlineImage = inlineImage;
          }
          tx.set(ref, payload);
        } else {
          tx.update(ref, {
            title,
            pageCount,
            lastPage,
            updatedAt: serverTimestamp(),
          });
        }
      })
    );
  } catch (error) {
    handleFirestoreWriteFailure(error, OperationType.WRITE, path);
  }
}

export async function updateStudyMaterialProgressInFirestore(
  materialId: string,
  patch: { lastPage?: number; pageCount?: number; title?: string }
): Promise<void> {
  if (isWriteQuotaPaused()) return;
  const id = sanitizeDocId(materialId);
  const path = `studyMaterials/${id}`;
  const ref = doc(db, 'studyMaterials', id);

  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.lastPage !== undefined) {
      payload.lastPage = Math.max(1, Math.min(5000, Math.round(patch.lastPage)));
    }
    if (patch.pageCount !== undefined) {
      payload.pageCount = Math.max(1, Math.min(5000, Math.round(patch.pageCount)));
    }
    if (patch.title !== undefined) {
      payload.title = clampString(patch.title, 140, 'مادة دراسية');
    }
    await updateDoc(ref, payload);
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markWriteQuotaExceeded(error);
      return;
    }
    if (isOfflineError(error)) return;
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// 510,000 raw bytes is divisible by 3 -> exactly 680,000 base64 chars (< 750KB rule cap and < 1MB Firestore cap)
const RAW_MATERIAL_CHUNK_BYTES = 510000;
const MAX_MATERIAL_CHUNKS = 2000;
const inFlightMaterialUploads = new Map<string, Promise<void>>();

function uint8ArrayToBase64(bytes: Uint8Array): string {
  const blockSize = 0x2000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += blockSize) {
    const slice = bytes.subarray(i, i + blockSize);
    let part = '';
    for (let j = 0; j < slice.length; j++) {
      part += String.fromCharCode(slice[j]);
    }
    binary += part;
  }
  return btoa(binary);
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function hasStudyMaterialChunksInFirestore(materialId: string): Promise<boolean> {
  const id = sanitizeDocId(materialId);
  if (isMaterialChunksMarkedSynced(id)) return true;
  try {
    const snap = await getDocs(
      query(collection(db, 'studyMaterials', id, 'chunks'), limit(1))
    );
    const exists = !snap.empty;
    if (exists) {
      markMaterialChunksSynced(id, true);
    }
    return exists;
  } catch {
    return false;
  }
}

export function uploadStudyMaterialChunksToFirestore(
  materialId: string,
  buffer: ArrayBuffer,
  mimeType: string,
  onProgress?: (current: number, total: number) => void
): Promise<void> {
  if (isWriteQuotaPaused()) {
    return Promise.reject(createWriteQuotaPausedError());
  }
  const id = sanitizeDocId(materialId);
  const existingTask = inFlightMaterialUploads.get(id);
  if (existingTask) {
    return existingTask;
  }

  const task = (async () => {
    const path = `studyMaterials/${id}/chunks`;
    const cleanMime = clampString(mimeType, 120, 'application/pdf');
    const bytes = new Uint8Array(buffer);
    if (bytes.byteLength === 0) return;

    const totalChunks = Math.ceil(bytes.byteLength / RAW_MATERIAL_CHUNK_BYTES);
    if (totalChunks > MAX_MATERIAL_CHUNKS) {
      throw new Error(
        'حجم الملف كبير جداً للحفظ السحابي المباشر (الحد الأقصى 950 ميجابايت تقريباً). يمكنك تقسيم الكتاب أو استخدام رابط Google Drive.'
      );
    }

    try {
      let completedCount = 0;
      const concurrency = 2;
      let nextIndex = 0;
      let abortedError: unknown = null;

      const worker = async () => {
        while (nextIndex < totalChunks && !abortedError && !isWriteQuotaPaused()) {
          const i = nextIndex++;
          const startByte = i * RAW_MATERIAL_CHUNK_BYTES;
          const endByte = Math.min(bytes.byteLength, startByte + RAW_MATERIAL_CHUNK_BYTES);
          const slice = bytes.subarray(startByte, endByte);
          const segment = uint8ArrayToBase64(slice);

          const chunkKey = `c_${i}`;
          const chunkRef = doc(db, 'studyMaterials', id, 'chunks', chunkKey);

          try {
            await withFirestoreRetry(
              () =>
                setDoc(chunkRef, {
                  id: chunkKey,
                  materialId: id,
                  chunkIndex: i,
                  totalChunks,
                  mimeType: cleanMime,
                  data: segment,
                  updatedAt: serverTimestamp(),
                }),
              { maxAttempts: 3, retryPermissionDenied: false }
            );
          } catch (chunkErr) {
            abortedError = chunkErr;
            if (isQuotaExceededError(chunkErr)) {
              markWriteQuotaExceeded(chunkErr);
            }
            throw chunkErr;
          }

          completedCount += 1;
          onProgress?.(completedCount, totalChunks);
        }
      };

      const workerCount = Math.min(concurrency, totalChunks);
      await Promise.all(Array.from({ length: workerCount }, () => worker()));
      if (abortedError) throw abortedError;
      markMaterialChunksSynced(id, true);
    } catch (error) {
      handleFirestoreWriteFailure(error, OperationType.WRITE, path);
    }
  })().finally(() => {
    inFlightMaterialUploads.delete(id);
  });

  inFlightMaterialUploads.set(id, task);
  return task;
}

export async function fetchStudyMaterialFileFromFirestore(
  materialId: string
): Promise<{ buffer: ArrayBuffer; mimeType: string } | null> {
  const id = sanitizeDocId(materialId);
  const path = `studyMaterials/${id}/chunks`;
  try {
    const snap = await getDocs(collection(db, 'studyMaterials', id, 'chunks'));
    if (snap.empty) return null;

    const parts: { index: number; total: number; mimeType: string; data: string }[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      if (typeof d.data === 'string' && d.data.length > 0) {
        parts.push({
          index: Number(d.chunkIndex ?? 0),
          total: Number(d.totalChunks ?? 1),
          mimeType: String(d.mimeType || 'application/pdf'),
          data: d.data,
        });
      }
    });

    if (parts.length === 0) return null;
    parts.sort((a, b) => a.index - b.index);
    const expectedTotal = Math.max(1, parts[0].total);
    if (parts.length < expectedTotal) {
      return null;
    }

    const orderedParts = parts.slice(0, expectedTotal);
    const mimeType = orderedParts[0].mimeType || 'application/pdf';

    // Check if every non-final chunk is clean 4-char aligned without mid-stream '=' padding
    const allCleanlyAligned = orderedParts.every((p, idx) => {
      if (idx === orderedParts.length - 1) return true;
      return p.data.length % 4 === 0 && !p.data.includes('=');
    });

    if (allCleanlyAligned) {
      const decodedChunks = orderedParts.map((p) => base64ToUint8Array(p.data));
      const totalBytes = decodedChunks.reduce((sum, arr) => sum + arr.byteLength, 0);
      const combined = new Uint8Array(totalBytes);
      let offset = 0;
      for (const chunk of decodedChunks) {
        combined.set(chunk, offset);
        offset += chunk.byteLength;
      }
      return { buffer: combined.buffer, mimeType };
    }

    const combinedBase64 = orderedParts.map((p) => p.data).join('');
    const bytes = base64ToUint8Array(combinedBase64);
    return { buffer: bytes.buffer as ArrayBuffer, mimeType };
  } catch (error) {
    if (isQuotaExceededError(error) || isOfflineError(error)) {
      console.warn(`Firestore read paused for ${path}; falling back to local cache.`);
      throw error;
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteStudyMaterialFromFirestore(materialId: string): Promise<void> {
  if (isWriteQuotaPaused()) throw createWriteQuotaPausedError();
  const id = sanitizeDocId(materialId);
  const path = `studyMaterials/${id}`;
  try {
    const [annSnap, chunkSnap] = await Promise.all([
      getDocs(collection(db, 'studyMaterials', id, 'annotations')),
      getDocs(collection(db, 'studyMaterials', id, 'chunks')),
    ]);
    for (const d of annSnap.docs) {
      if (isWriteQuotaPaused()) throw createWriteQuotaPausedError();
      await deleteDoc(doc(db, 'studyMaterials', id, 'annotations', d.id));
    }
    for (const c of chunkSnap.docs) {
      if (isWriteQuotaPaused()) throw createWriteQuotaPausedError();
      await deleteDoc(doc(db, 'studyMaterials', id, 'chunks', c.id));
    }
    await deleteDoc(doc(db, 'studyMaterials', id));
    markMaterialChunksSynced(id, false);
    removeLocalStudyMaterialMeta(id);
  } catch (error) {
    handleFirestoreWriteFailure(error, OperationType.DELETE, path);
  }
}

export async function fetchMaterialAnnotationsFromFirestore(
  materialId: string
): Promise<Record<number, string>> {
  const id = sanitizeDocId(materialId);
  const path = `studyMaterials/${id}/annotations`;
  try {
    const snap = await getDocs(collection(db, 'studyMaterials', id, 'annotations'));
    const map: Record<number, string> = {};
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      const pageNum = Number(d.pageNumber ?? 0);
      const imageData = typeof d.imageData === 'string' ? d.imageData : '';
      if (pageNum >= 1 && imageData) {
        map[pageNum] = imageData;
      }
    });
    return map;
  } catch (error) {
    if (isQuotaExceededError(error) || isOfflineError(error)) {
      console.warn(`Firestore read paused for ${path}; falling back to local cache.`);
      throw error;
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveMaterialAnnotationToFirestore(
  materialId: string,
  pageNumber: number,
  imageData: string
): Promise<void> {
  if (isWriteQuotaPaused()) return;
  const id = sanitizeDocId(materialId);
  const cleanPage = Math.max(1, Math.min(5000, Math.round(pageNumber)));
  const pageKey = `p_${cleanPage}`;
  const path = `studyMaterials/${id}/annotations/${pageKey}`;
  const ref = doc(db, 'studyMaterials', id, 'annotations', pageKey);

  // Enforce 500KB limit from firestore.rules
  if (imageData.length > 490000) {
    return;
  }

  try {
    await setDoc(ref, {
      id: pageKey,
      materialId: id,
      pageNumber: cleanPage,
      imageData,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markWriteQuotaExceeded(error);
      return;
    }
    if (isOfflineError(error)) return;
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// =========================================================================
// SAVED POWERPOINT PRESENTATIONS, SLIDES & EXPLAINER ANNOTATIONS
// =========================================================================

async function compressDataUrlForFirestore(dataUrl: string, maxDim = 720): Promise<string> {
  if (!dataUrl.startsWith('data:image/') || dataUrl.length < 140000) return dataUrl;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      let w = img.width || maxDim;
      let h = img.height || maxDim;
      if (w > maxDim || h > maxDim) {
        const ratio = Math.min(maxDim / w, maxDim / h);
        w = Math.max(1, Math.round(w * ratio));
        h = Math.max(1, Math.round(h * ratio));
      }
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      let out = c.toDataURL('image/jpeg', 0.8);
      if (out.length > 220000) {
        out = c.toDataURL('image/jpeg', 0.62);
      }
      resolve(out);
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

function sanitizeThemeForFirestore(theme: DeckTheme): Record<string, string> {
  return {
    id: clampString(theme.id, 40, 'sand'),
    name: clampString(theme.name, 80, 'تصميم أنيق'),
    primaryHex: clampString(theme.primaryHex, 20, '#F97316'),
    secondaryHex: clampString(theme.secondaryHex, 20, '#EA580C'),
    accentHex: clampString(theme.accentHex, 20, '#0EA5E9'),
    bgHex: clampString(theme.bgHex, 20, '#FFFFFF'),
    surfaceHex: clampString(theme.surfaceHex, 20, '#F8FAFC'),
    borderHex: clampString(theme.borderHex, 20, '#E2E8F0'),
    textHex: clampString(theme.textHex, 20, '#0F172A'),
    mutedTextHex: clampString(theme.mutedTextHex, 20, '#64748B'),
    patternType: (['waves', 'geometric', 'diagonal', 'arches', 'ribbons', 'dots'].includes(
      theme.patternType
    )
      ? theme.patternType
      : 'waves') as DeckTheme['patternType'],
  };
}

async function sanitizeSlideForFirestore(slide: PresentationSlide): Promise<Record<string, unknown>> {
  const buildPayload = async (maxDim: number, forceTight = false) => {
    const safeItems = await Promise.all(
      (slide.items || []).slice(0, 50).map(async (it) => {
        const obj: Record<string, unknown> = {
          id: clampString(it.id, 128, `it_${Date.now()}`),
          label: clampString(it.label, 200, ''),
          value: clampString(it.value, 200, ''),
        };
        if (it.subtext !== undefined) obj.subtext = clampString(it.subtext, 300, '');
        if (it.image) {
          obj.image = forceTight
            ? await compressDataUrlForFirestore(it.image, maxDim)
            : await compressDataUrlForFirestore(it.image, 620);
        }
        return obj;
      })
    );

    const safeUploaded = slide.uploadedImages
      ? await Promise.all(
          slide.uploadedImages.slice(0, 30).map(async (im) => ({
            id: clampString(im.id, 128, `im_${Date.now()}`),
            dataUrl: await compressDataUrlForFirestore(im.dataUrl, forceTight ? maxDim : 680),
            caption: clampString(im.caption, 200, ''),
          }))
        )
      : undefined;

    const out: Record<string, unknown> = {
      id: clampString(slide.id, 128, `slide_${Date.now()}`),
      kind: slide.kind,
      layoutVariant: slide.layoutVariant,
      title: clampString(slide.title, 300, 'شريحة'),
      subtitle: clampString(slide.subtitle, 500, ''),
      items: safeItems,
      teacherNote: clampString(slide.teacherNote, 200, ''),
    };

    if (slide.badgeText !== undefined) out.badgeText = clampString(slide.badgeText, 120, '');
    if (slide.highlightLetter !== undefined)
      out.highlightLetter = clampString(slide.highlightLetter, 20, '');
    if (slide.bodyText !== undefined) out.bodyText = clampString(slide.bodyText, 4000, '');
    if (safeUploaded && safeUploaded.length > 0) out.uploadedImages = safeUploaded;
    if (slide.textAlign !== undefined) out.textAlign = slide.textAlign;
    if (slide.headerLetterSide !== undefined) out.headerLetterSide = slide.headerLetterSide;
    if (slide.columnsOverride !== undefined) out.columnsOverride = slide.columnsOverride;
    if (slide.fontScale !== undefined) out.fontScale = slide.fontScale;
    if (slide.swapPositions !== undefined) out.swapPositions = slide.swapPositions;
    if (slide.fullBleedImage !== undefined) out.fullBleedImage = Boolean(slide.fullBleedImage);

    return out;
  };

  let out = await buildPayload(620, false);
  if (JSON.stringify(out).length > 720000) {
    out = await buildPayload(360, true);
  }
  if (JSON.stringify(out).length > 720000) {
    out = await buildPayload(240, true);
  }
  return out;
}

export function subscribePresentations(
  onData: (presentations: SavedPresentation[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'presentations';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const list: SavedPresentation[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        const createdAtMs =
          d.createdAt instanceof Timestamp ? d.createdAt.toMillis() : Date.now();
        const updatedAtMs =
          d.updatedAt instanceof Timestamp ? d.updatedAt.toMillis() : createdAtMs;
        list.push({
          id: String(d.id || docSnap.id),
          title: String(d.title || 'عرض تقديمي'),
          letterId: String(d.letterId || 'alif'),
          letterChar: String(d.letterChar || 'أ'),
          letterName: String(d.letterName || 'الألف'),
          theme: (d.theme || {}) as DeckTheme,
          slides: [],
          slideCount: Math.max(1, Number(d.slideCount ?? 1)),
          transitionEnabled: Boolean(d.transitionEnabled),
          transitionType: (d.transitionType || 'none') as SlideTransitionType,
          isExternal: d.isExternal ? true : undefined,
          externalType: d.externalType || undefined,
          externalUrl: typeof d.externalUrl === 'string' ? d.externalUrl : undefined,
          createdAtMs,
          updatedAtMs,
        });
      });
      list.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onData(list);
    },
    (error) => {
      if (isQuotaExceededError(error)) {
        if (onError) onError(error instanceof Error ? error : new Error(String(error)));
        return;
      }
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export async function fetchPresentationSlidesFromFirestore(
  presentationId: string,
  maxSlides?: number
): Promise<PresentationSlide[]> {
  const id = sanitizeDocId(presentationId);
  const path = `presentations/${id}/slides`;
  try {
    if (maxSlides === 1) {
      const firstSnap = await getDoc(doc(db, 'presentations', id, 'slides', 's_0'));
      if (firstSnap.exists()) {
        const d = firstSnap.data();
        if (d.slideData) {
          return [d.slideData as PresentationSlide];
        }
      }
      return [];
    }
    const snap = await getDocs(collection(db, 'presentations', id, 'slides'));
    const rows: { index: number; slide: PresentationSlide }[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      const idx = Number(d.slideIndex ?? 0);
      if (d.slideData && idx >= 0 && (maxSlides === undefined || idx < maxSlides)) {
        rows.push({
          index: idx,
          slide: d.slideData as PresentationSlide,
        });
      }
    });
    rows.sort((a, b) => a.index - b.index);
    return rows.map((r) => r.slide);
  } catch (error) {
    if (isQuotaExceededError(error) || isOfflineError(error)) {
      console.warn(`Firestore read paused for ${path}; falling back to local cache.`);
      throw error;
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function savePresentationToFirestore(
  presentation: SavedPresentation
): Promise<void> {
  if (isWriteQuotaPaused()) throw createWriteQuotaPausedError();
  const id = sanitizeDocId(presentation.id);
  const path = `presentations/${id}`;
  const ref = doc(db, 'presentations', id);

  try {
    const title = clampString(presentation.title, 160, 'عرض تقديمي');
    const letterId = clampString(presentation.letterId, 40, 'alif');
    const letterChar = clampString(presentation.letterChar, 10, 'أ');
    const letterName = clampString(presentation.letterName, 40, 'الألف');
    const slideCount = Math.max(1, Math.min(250, presentation.slides.length));
    const transitionEnabled = Boolean(presentation.transitionEnabled);
    const validTypes: SlideTransitionType[] = [
      'none',
      'fade',
      'slide',
      'zoom',
      'flip',
      'curtain',
      'cube',
    ];
    const transitionType: SlideTransitionType =
      transitionEnabled && validTypes.includes(presentation.transitionType)
        ? presentation.transitionType
        : transitionEnabled
        ? 'slide'
        : 'none';
    const theme = sanitizeThemeForFirestore(presentation.theme);
    const validExtTypes = ['pptx_file', 'pdf_slides', 'embed_url'];
    const isExternal = Boolean(presentation.isExternal);
    const externalType =
      isExternal && presentation.externalType && validExtTypes.includes(presentation.externalType)
        ? presentation.externalType
        : undefined;
    const externalUrl =
      isExternal && presentation.externalUrl
        ? clampString(presentation.externalUrl, 2000, '')
        : undefined;

    await withFirestoreRetry(() =>
      runTransaction(db, async (tx) => {
        const existingSnap = await tx.get(ref);
        const baseDoc: Record<string, unknown> = {
          id,
          title,
          letterId,
          letterChar,
          letterName,
          slideCount,
          transitionEnabled,
          transitionType,
          theme,
          updatedAt: serverTimestamp(),
        };
        if (isExternal) {
          baseDoc.isExternal = true;
          if (externalType) baseDoc.externalType = externalType;
          if (externalUrl) baseDoc.externalUrl = externalUrl;
        }

        if (!existingSnap.exists()) {
          baseDoc.createdAt = serverTimestamp();
          tx.set(ref, baseDoc);
        } else {
          const updatePayload: Record<string, unknown> = {
            title,
            letterId,
            letterChar,
            letterName,
            slideCount,
            transitionEnabled,
            transitionType,
            theme,
            updatedAt: serverTimestamp(),
          };
          if (isExternal) {
            updatePayload.isExternal = true;
            if (externalType) updatePayload.externalType = externalType;
            if (externalUrl) updatePayload.externalUrl = externalUrl;
          }
          tx.update(ref, updatePayload);
        }
      })
    );

    // Save each slide in ordered subcollection docs s_0..s_{N-1} concurrently with retries & quota abort
    const existingSlidesSnap = await getDocs(collection(db, 'presentations', id, 'slides'));
    const totalSlides = Math.min(250, presentation.slides.length);
    const keepKeys = new Set<string>();
    for (let i = 0; i < totalSlides; i++) {
      keepKeys.add(`s_${i}`);
    }

    let nextSlideIdx = 0;
    const slideConcurrency = 2;
    let slideAbortedError: unknown = null;
    const slideWorker = async () => {
      while (nextSlideIdx < totalSlides && !slideAbortedError && !isWriteQuotaPaused()) {
        const i = nextSlideIdx++;
        const slideKey = `s_${i}`;
        const slideRef = doc(db, 'presentations', id, 'slides', slideKey);
        const safeSlideData = await sanitizeSlideForFirestore(presentation.slides[i]);
        try {
          await withFirestoreRetry(
            () =>
              setDoc(slideRef, {
                id: slideKey,
                presentationId: id,
                slideIndex: i,
                slideData: safeSlideData,
                updatedAt: serverTimestamp(),
              }),
            { maxAttempts: 3, retryPermissionDenied: false }
          );
        } catch (slideErr) {
          slideAbortedError = slideErr;
          if (isQuotaExceededError(slideErr)) {
            markWriteQuotaExceeded(slideErr);
          }
          throw slideErr;
        }
      }
    };

    if (totalSlides > 0) {
      await Promise.all(
        Array.from({ length: Math.min(slideConcurrency, totalSlides) }, () => slideWorker())
      );
      if (slideAbortedError) throw slideAbortedError;
    }

    // Remove stale trailing slides when deck shrinks
    for (const d of existingSlidesSnap.docs) {
      if (!keepKeys.has(d.id)) {
        if (isWriteQuotaPaused()) break;
        await deleteDoc(doc(db, 'presentations', id, 'slides', d.id));
      }
    }
  } catch (error) {
    handleFirestoreWriteFailure(error, OperationType.WRITE, path);
  }
}

export async function deletePresentationFromFirestore(presentationId: string): Promise<void> {
  if (isWriteQuotaPaused()) throw createWriteQuotaPausedError();
  const id = sanitizeDocId(presentationId);
  const path = `presentations/${id}`;
  try {
    const [slidesSnap, annsSnap] = await Promise.all([
      getDocs(collection(db, 'presentations', id, 'slides')),
      getDocs(collection(db, 'presentations', id, 'annotations')),
    ]);
    for (const d of slidesSnap.docs) {
      if (isWriteQuotaPaused()) throw createWriteQuotaPausedError();
      await deleteDoc(doc(db, 'presentations', id, 'slides', d.id));
    }
    for (const d of annsSnap.docs) {
      if (isWriteQuotaPaused()) throw createWriteQuotaPausedError();
      await deleteDoc(doc(db, 'presentations', id, 'annotations', d.id));
    }
    await deleteDoc(doc(db, 'presentations', id));
  } catch (error) {
    handleFirestoreWriteFailure(error, OperationType.DELETE, path);
  }
}

export async function fetchPresentationAnnotationsFromFirestore(
  presentationId: string
): Promise<Record<number, string>> {
  const id = sanitizeDocId(presentationId);
  const path = `presentations/${id}/annotations`;
  try {
    const snap = await getDocs(collection(db, 'presentations', id, 'annotations'));
    const map: Record<number, string> = {};
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      const idx = Number(d.slideIndex ?? -1);
      const imageData = typeof d.imageData === 'string' ? d.imageData : '';
      if (idx >= 0 && imageData) {
        map[idx] = imageData;
      }
    });
    return map;
  } catch (error) {
    if (isQuotaExceededError(error) || isOfflineError(error)) {
      console.warn(`Firestore read paused for ${path}; falling back to local cache.`);
      throw error;
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function savePresentationAnnotationToFirestore(
  presentationId: string,
  slideIndex: number,
  imageData: string
): Promise<void> {
  if (isWriteQuotaPaused()) return;
  const id = sanitizeDocId(presentationId);
  const cleanIdx = Math.max(0, Math.min(250, Math.round(slideIndex)));
  const annKey = `a_${cleanIdx}`;
  const path = `presentations/${id}/annotations/${annKey}`;
  const ref = doc(db, 'presentations', id, 'annotations', annKey);

  if (imageData.length > 490000) return;

  try {
    await setDoc(ref, {
      id: annKey,
      presentationId: id,
      slideIndex: cleanIdx,
      imageData,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markWriteQuotaExceeded(error);
      return;
    }
    if (isOfflineError(error)) return;
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// =========================================================================
// CUSTOMIZABLE CLASSROOM GAMES & "لعبة تقليدية" (/customGames)
// =========================================================================

const VALID_GAME_ENGINES: MiniGameEngineType[] = [
  'traditional_shapes',
  'mcq',
  'true_false',
  'memory_match',
  'connect_pairs',
  'spin_wheel',
  'category_sort',
  'fill_blank',
  'word_scramble',
  'whack_correct',
  'mystery_boxes',
  'board_race',
  'reveal_picture',
  'sequence_order',
  'odd_one_out',
];

const VALID_GAME_SHAPES: GameShapeType[] = [
  'circle',
  'square',
  'triangle',
  'star',
  'hexagon',
  'diamond',
  'heart',
  'rounded',
];

export function subscribeClassroomGames(
  onData: (games: ClassroomGame[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'customGames';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const list: ClassroomGame[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        const updatedAtMs =
          d.updatedAt instanceof Timestamp ? d.updatedAt.toMillis() : Date.now();
        const engine = VALID_GAME_ENGINES.includes(d.engine as MiniGameEngineType)
          ? (d.engine as MiniGameEngineType)
          : 'mcq';

        let traditionalConfig: ClassroomGame['traditionalConfig'] | undefined;
        if (d.traditionalConfig && typeof d.traditionalConfig === 'object') {
          const tc = d.traditionalConfig as Record<string, unknown>;
          const rawShape = String(tc.defaultShape || 'circle') as GameShapeType;
          traditionalConfig = {
            defaultShape: VALID_GAME_SHAPES.includes(rawShape) ? rawShape : 'circle',
            shapeCount: Math.max(1, Math.min(30, Number(tc.shapeCount ?? 5))),
            hasStartedBoard: Boolean(tc.hasStartedBoard),
            cells: Array.isArray(tc.cells)
              ? (tc.cells as TraditionalShapeCell[])
              : [],
          };
        }

        list.push({
          id: String(d.id || docSnap.id),
          title: String(d.title || 'لعبة تعليمية'),
          description: String(d.description || ''),
          engine,
          accentColor: String(d.accentColor || '#F97316'),
          iconName: String(d.iconName || 'Gamepad2'),
          categoryLabel: String(d.categoryLabel || 'ألعاب تفاعلية'),
          categories: Array.isArray(d.categories)
            ? (d.categories as unknown[]).map((c) => String(c))
            : undefined,
          items: Array.isArray(d.items) ? (d.items as EditableGameItem[]) : [],
          traditionalConfig,
          updatedAtMs,
        });
      });
      onData(list);
    },
    (error) => {
      if (isQuotaExceededError(error)) {
        if (onError) onError(error instanceof Error ? error : new Error(String(error)));
        return;
      }
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

async function buildSanitizedGamePayload(
  game: ClassroomGame,
  tightCompression: boolean
): Promise<Record<string, unknown>> {
  const maxDim = tightCompression ? 260 : 440;
  const maxImgChars = tightCompression ? 26000 : 65000;

  const engine = VALID_GAME_ENGINES.includes(game.engine) ? game.engine : 'mcq';

  const VALID_FLEXIBLE_MODES = [
    'default',
    'word',
    'image',
    'question_mcq',
    'true_false',
    'order_sequence',
    'order_letters',
    'all_combined',
  ];

  const VALID_CELL_MODES = ['word', 'image', 'mcq', 'true_false', 'order', 'all'];

  const safeItems = await Promise.all(
    (game.items || []).slice(0, 60).map(async (it, idx) => {
      const obj: Record<string, unknown> = {
        id: clampString(it.id, 120, `item_${idx + 1}`),
        prompt: clampString(it.prompt, 300, 'سؤال'),
      };
      if (it.subPrompt !== undefined) obj.subPrompt = clampString(it.subPrompt, 300, '');
      if (it.displayWord !== undefined && it.displayWord.trim()) {
        obj.displayWord = clampString(it.displayWord, 200, '');
      }
      if (it.image) {
        obj.image = it.image.startsWith('data:image/')
          ? await compressDataUrlForGame(it.image, maxDim, maxImgChars)
          : clampString(it.image, 2000, '');
      }
      if (it.secondImage) {
        obj.secondImage = it.secondImage.startsWith('data:image/')
          ? await compressDataUrlForGame(it.secondImage, maxDim, maxImgChars)
          : clampString(it.secondImage, 2000, '');
      }
      if (Array.isArray(it.options)) {
        obj.options = it.options.slice(0, 8).map((o) => clampString(o, 200, 'خيار'));
      }
      if (Array.isArray(it.orderItems) && it.orderItems.length > 0) {
        obj.orderItems = it.orderItems.slice(0, 12).map((o) => clampString(o, 120, 'عنصر'));
      }
      if (it.customMode && VALID_FLEXIBLE_MODES.includes(it.customMode)) {
        obj.customMode = it.customMode;
      }
      if (it.correctIndex !== undefined) {
        obj.correctIndex = Math.max(0, Math.min(10, Math.round(it.correctIndex)));
      }
      if (it.color) obj.color = clampString(it.color, 20, '#F97316');
      if (it.isCorrect !== undefined) obj.isCorrect = Boolean(it.isCorrect);
      return obj;
    })
  );

  let safeTraditional: Record<string, unknown> | undefined;
  if (game.traditionalConfig) {
    const tc = game.traditionalConfig;
    const defaultShape = VALID_GAME_SHAPES.includes(tc.defaultShape)
      ? tc.defaultShape
      : 'circle';
    const safeCells = await Promise.all(
      (tc.cells || []).slice(0, 30).map(async (cell, idx) => {
        const cShape = VALID_GAME_SHAPES.includes(cell.shape) ? cell.shape : defaultShape;
        const cellObj: Record<string, unknown> = {
          id: clampString(cell.id, 80, `cell_${idx + 1}`),
          index: Math.max(0, Math.min(30, Math.round(cell.index ?? idx))),
          label: clampString(cell.label, 80, String(idx + 1)),
          shape: cShape,
          color: clampString(cell.color, 20, '#2563EB'),
          contentMode: VALID_CELL_MODES.includes(cell.contentMode)
            ? cell.contentMode
            : 'word',
          hideContentUntilClick: cell.hideContentUntilClick !== false,
        };
        if (cell.word !== undefined) cellObj.word = clampString(cell.word, 200, '');
        if (cell.image) {
          cellObj.image = cell.image.startsWith('data:image/')
            ? await compressDataUrlForGame(cell.image, maxDim, maxImgChars)
            : clampString(cell.image, 2000, '');
        }
        if (cell.question !== undefined) cellObj.question = clampString(cell.question, 300, '');
        if (Array.isArray(cell.options)) {
          cellObj.options = cell.options.slice(0, 6).map((o) => clampString(o, 160, 'خيار'));
        }
        if (cell.correctIndex !== undefined) {
          cellObj.correctIndex = Math.max(0, Math.min(5, Math.round(cell.correctIndex)));
        }
        if (cell.isCorrect !== undefined) {
          cellObj.isCorrect = Boolean(cell.isCorrect);
        }
        if (Array.isArray(cell.orderItems) && cell.orderItems.length > 0) {
          cellObj.orderItems = cell.orderItems.slice(0, 12).map((o) => clampString(o, 120, 'عنصر'));
        }
        return cellObj;
      })
    );
    safeTraditional = {
      defaultShape,
      shapeCount: Math.max(1, Math.min(30, Math.round(tc.shapeCount || 5))),
      hasStartedBoard: Boolean(tc.hasStartedBoard),
      cells: safeCells,
    };
  }

  const out: Record<string, unknown> = {
    id: sanitizeDocId(game.id),
    title: clampString(game.title, 120, 'لعبة تعليمية'),
    description: clampString(game.description, 400, ''),
    engine,
    accentColor: clampString(game.accentColor, 20, '#F97316') || '#F97316',
    iconName: clampString(game.iconName, 40, 'Gamepad2') || 'Gamepad2',
    categoryLabel: clampString(game.categoryLabel, 60, 'ألعاب تفاعلية') || 'ألعاب تفاعلية',
    items: safeItems,
  };

  if (Array.isArray(game.categories) && game.categories.length > 0) {
    out.categories = game.categories
      .slice(0, 10)
      .map((c) => clampString(c, 120, 'تصنيف'));
  }
  if (safeTraditional) {
    out.traditionalConfig = safeTraditional;
  }

  return out;
}

export async function saveClassroomGameToFirestore(game: ClassroomGame): Promise<void> {
  if (isWriteQuotaPaused()) throw createWriteQuotaPausedError();
  const id = sanitizeDocId(game.id);
  const path = `customGames/${id}`;
  const ref = doc(db, 'customGames', id);

  try {
    let payload = await buildSanitizedGamePayload({ ...game, id }, false);
    if (JSON.stringify(payload).length > 820000) {
      payload = await buildSanitizedGamePayload({ ...game, id }, true);
    }

    await runTransaction(db, async (tx) => {
      const existingSnap = await tx.get(ref);
      if (!existingSnap.exists()) {
        tx.set(ref, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        const updateDocData: Record<string, unknown> = {
          title: payload.title,
          description: payload.description,
          engine: payload.engine,
          accentColor: payload.accentColor,
          iconName: payload.iconName,
          categoryLabel: payload.categoryLabel,
          items: payload.items,
          updatedAt: serverTimestamp(),
        };
        if (payload.categories !== undefined) {
          updateDocData.categories = payload.categories;
        }
        if (payload.traditionalConfig !== undefined) {
          updateDocData.traditionalConfig = payload.traditionalConfig;
        }
        tx.update(ref, updateDocData);
      }
    });
  } catch (error) {
    handleFirestoreWriteFailure(error, OperationType.WRITE, path);
  }
}

export async function deleteClassroomGameFromFirestore(gameId: string): Promise<void> {
  if (isWriteQuotaPaused()) throw createWriteQuotaPausedError();
  const id = sanitizeDocId(gameId);
  const path = `customGames/${id}`;
  try {
    await deleteDoc(doc(db, 'customGames', id));
  } catch (error) {
    handleFirestoreWriteFailure(error, OperationType.DELETE, path);
  }
}

// =========================================================================
// PERSISTENT SMART WHITEBOARD (/whiteboards/main)
// =========================================================================

async function compressWhiteboardDataUrl(dataUrl: string): Promise<string> {
  if (!dataUrl || dataUrl.length <= 475000) return dataUrl;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const tryScale = (scale: number): string => {
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        if (!ctx) return '';
        ctx.drawImage(img, 0, 0, w, h);
        return c.toDataURL('image/png');
      };

      let out = tryScale(0.75);
      if (out.length > 475000) {
        out = tryScale(0.5);
      }
      if (out.length > 475000) {
        out = tryScale(0.35);
      }
      resolve(out.length <= 490000 ? out : '');
    };
    img.onerror = () => resolve('');
    img.src = dataUrl;
  });
}

export function subscribeWhiteboardDrawing(
  onData: (imageData: string | null) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'whiteboards/main';
  return onSnapshot(
    doc(db, 'whiteboards', 'main'),
    (docSnap) => {
      if (docSnap.exists()) {
        const d = docSnap.data();
        onData(typeof d.imageData === 'string' && d.imageData ? d.imageData : null);
      } else {
        onData(null);
      }
    },
    (error) => {
      if (isQuotaExceededError(error)) {
        if (onError) onError(error instanceof Error ? error : new Error(String(error)));
        return;
      }
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export async function saveWhiteboardDrawingToFirestore(imageData: string | null): Promise<void> {
  if (isWriteQuotaPaused()) return;
  const path = 'whiteboards/main';
  const ref = doc(db, 'whiteboards', 'main');
  const safeData = imageData ? await compressWhiteboardDataUrl(imageData) : '';

  try {
    await setDoc(ref, {
      id: 'main',
      imageData: safeData,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markWriteQuotaExceeded(error);
      return;
    }
    if (isOfflineError(error)) return;
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

