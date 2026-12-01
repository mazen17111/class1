/**
 * Adversarial Security Rules Verification Suite
 * Verifies that invalid, oversized, shadow-field, or destructive payloads
 * targeting /students, /certificates, and /customWords return PERMISSION_DENIED.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  payload?: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Student Deletion With Invalid ID Forbidden',
    collectionPath: `/students/${'x'.repeat(200)}`,
    operation: 'delete',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Issued Certificate Deletion With Invalid ID Forbidden',
    collectionPath: `/certificates/${'c'.repeat(200)}`,
    operation: 'delete',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Shadow Field Injection on Student',
    collectionPath: '/students/stu_2',
    operation: 'create',
    payload: { id: 'stu_2', name: 'سارة', avatarColor: '#EC4899', isAdmin: true },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'ID Poisoning (Oversized Invalid Document ID)',
    collectionPath: `/students/${'a'.repeat(200)}`,
    operation: 'create',
    payload: { id: 'bad', name: 'طالب', avatarColor: '#3B82F6' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Client Timestamp Forgery on Certificate',
    collectionPath: '/certificates/cert_2',
    operation: 'create',
    payload: {
      id: 'cert_2',
      studentId: 'stu_1',
      studentName: 'زياد',
      studentAvatarColor: '#3B82F6',
      letterId: 'ba',
      letterChar: 'ب',
      letterName: 'الباء',
      score: 5,
      total: 5,
      percentage: 100,
      themeId: 'gold',
      issuedDateLabel: '2026',
      createdAt: '1999-01-01T00:00:00Z',
      updatedAt: '1999-01-01T00:00:00Z',
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Immutable Score Tampering on Certificate Update',
    collectionPath: '/certificates/cert_1',
    operation: 'update',
    payload: { score: 999, themeId: 'navy' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Oversized String Exhaustion on Student Name',
    collectionPath: '/students/stu_3',
    operation: 'create',
    payload: { id: 'stu_3', name: 'x'.repeat(300), avatarColor: '#3B82F6' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Type Poisoning on Certificate Theme Update',
    collectionPath: '/certificates/cert_1',
    operation: 'update',
    payload: { themeId: true },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Unlisted Collection Access Denied (Default-Deny Catch-All)',
    collectionPath: '/users/u1',
    operation: 'get',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Custom Word Invalid Position Enum',
    collectionPath: '/customWords/word_1',
    operation: 'create',
    payload: { id: 'word_1', word: 'بطة', cleanWord: 'بطة', targetLetter: 'ب', position: 'invalid', maddType: 'none', image: '', isCustom: true },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Custom Word Update Forbidden',
    collectionPath: '/customWords/word_1',
    operation: 'update',
    payload: { word: 'تعديل' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Student Immutable ID Tampering on Update',
    collectionPath: '/students/stu_1',
    operation: 'update',
    payload: { id: 'stu_hacked', name: 'زياد' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 13,
    name: 'ClassroomGame Invalid Engine Enum Rejected',
    collectionPath: '/customGames/game_bad',
    operation: 'create',
    payload: { id: 'game_bad', title: 'لعبة', description: 'وصف', engine: 'unknown_engine', accentColor: '#F97316', iconName: 'Gamepad2', categoryLabel: 'عام', items: [] },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 14,
    name: 'ClassroomGame Traditional ShapeCount Over Max Rejected',
    collectionPath: '/customGames/game_traditional',
    operation: 'update',
    payload: {
      traditionalConfig: {
        defaultShape: 'circle',
        shapeCount: 999,
        hasStartedBoard: true,
        cells: []
      }
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 15,
    name: 'Unauthenticated Certificate Deletion Forbidden (Owner Only)',
    collectionPath: '/certificates/cert_1',
    operation: 'delete',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 16,
    name: 'Unauthenticated Study Material Deletion Forbidden (Owner Only)',
    collectionPath: '/studyMaterials/mat_1',
    operation: 'delete',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 17,
    name: 'Unauthenticated Presentation Deletion Forbidden (Owner Only)',
    collectionPath: '/presentations/pres_1',
    operation: 'delete',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 18,
    name: 'Unauthenticated Material Chunk Deletion Forbidden (Owner Only)',
    collectionPath: '/studyMaterials/mat_1/chunks/c_0',
    operation: 'delete',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 19,
    name: 'Oversized MaterialChunk Data Payload Rejected',
    collectionPath: '/studyMaterials/mat_1/chunks/c_0',
    operation: 'create',
    payload: {
      id: 'c_0',
      materialId: 'mat_1',
      chunkIndex: 0,
      totalChunks: 1,
      mimeType: 'application/pdf',
      data: 'x'.repeat(500000),
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 20,
    name: 'Whiteboard Deletion Forbidden',
    collectionPath: '/whiteboards/main',
    operation: 'delete',
    expectedOutcome: 'PERMISSION_DENIED',
  },
];
