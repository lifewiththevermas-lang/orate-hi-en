export type AgeRange = '10-14' | '15-22' | '23-35' | '36-50' | '50+';

export type UserRole = 'self' | 'student' | 'teacher';

export type Positioning =
  | 'student'
  | 'working-adult'
  | 'homemaker-everyday'
  | 'returning-learner';

export type PrimaryGoal =
  | 'speaking'
  | 'writing-spelling'
  | 'listening'
  | 'confidence';

export type BiggestStruggle =
  | 'spelling-errors'
  | 'freezing-up'
  | 'fast-speech'
  | 'body-language';

export type PillarId =
  | 'speaking'
  | 'listening'
  | 'writing'
  | 'reading'
  | 'speechQuality'
  | 'bodyLanguage';

export type SessionStudio =
  | 'spell'
  | 'write'
  | 'speak'
  | 'listen'
  | 'presence'
  | 'playbook';

export interface LearnerProfile {
  role?: UserRole;
  joinCode?: string;
  ageRange: AgeRange;
  positioning: Positioning;
  primaryGoal: PrimaryGoal;
  biggestStruggle: BiggestStruggle;
  comfortRating: 1 | 2 | 3 | 4 | 5;
  tier: 1 | 2 | 3; // 1: Foundation, 2: Everyday, 3: Mastery
  subLevel: 1 | 2 | 3 | 4 | 5;
  focusPillars: PillarId[];
  intakeCompletedAt: string;
}

export interface ClassroomStudent {
  id: string;
  nickname: string;
  rollNo?: string;
  completedCount: number;
  hintCount: number;
  passCount: number;
  homePacksCompleted: number;
  lastUpdatedAt?: string;
}

export interface Classroom {
  id: string;
  name: string;
  grade?: string;
  joinCode: string;
  createdAt: string;
  students: ClassroomStudent[];
}

export interface TeacherState {
  classes: Classroom[];
  activeClassId: string | null;
}

export interface HomePackWord {
  word: string;
  hindiHint?: string;
  note?: string;
}

export interface HomePackPrompt {
  en: string;
  hi: string;
}

export interface HomePackPayload {
  kind: 'orate-home-pack-v1';
  classId: string;
  className: string;
  joinCode: string;
  studentNickname?: string;
  rollNo?: string;
  assignedWords: HomePackWord[];
  speakingPrompts: HomePackPrompt[];
  exportedAt: string;
}

export interface HomePackProgressReturn {
  kind: 'orate-home-progress-v1';
  classId: string;
  joinCode: string;
  studentNickname: string;
  rollNo?: string;
  wordsPracticed: number;
  cccAccuracy: number;
  completedAt: string;
}

export interface ActiveHomePack {
  classId: string;
  className: string;
  joinCode: string;
  studentNickname?: string;
  rollNo?: string;
  assignedWordsCount: number;
  speakingPrompts: HomePackPrompt[];
  importedAt: string;
}

export interface VaultItem {
  id: string;
  kind: 'spelling' | 'grammar' | 'phrase';
  text: string;
  note?: string;
  hindiHint?: string;
  box: 1 | 2 | 3 | 4; // 1d -> 3d -> 7d -> 14d
  nextReviewDate: string;
  timesMissed: number;
  timesCorrect: number;
}

export interface MetricsSnapshot {
  cccAccuracy: number;
  cccAttempts: number;
  cccCleanPasses: number;
  totalPeeks: number;
  avgPeeksPerWord: number;
  errorsPer100Words: number;
  writingChecks: number;
  sprintWpmGain: number;
  streakDays: number;
  daysCompleted: number; // 66-day habit
  lastPracticeDate: string | null;
}

export interface AiSettings {
  apiKey: string;
  model: string;
  lastVerifiedAt: string | null;
}

export interface OrateState {
  schemaVersion: number;
  displayName: string;
  muted: boolean;
  showHindiBridge: boolean;
  profile: LearnerProfile | null;
  ai: AiSettings;
  metrics: MetricsSnapshot;
  vault: Record<string, VaultItem>;
  teacher: TeacherState;
  activeHomePack: ActiveHomePack | null;
}

export interface NgslEntry {
  id: string;
  word: string;
  band: 1 | 2 | 3;
  meaningEn: string;
  hindiHint: string;
  patternTag: string;
  patternTipEn: string;
  patternTipHi: string;
  example: string;
}

export interface ReadListenItem {
  id: string;
  band: 1 | 2 | 3;
  title: string;
  context: string;
  text: string;
  questionEn: string;
  questionHi: string;
  options: {
    id: string;
    label: string;
    isCorrect: boolean;
    explanationEn: string;
    explanationHi: string;
  }[];
  glossWordIds: string[];
}

export interface PrincipleCard {
  id: string;
  title: string;
  category: string;
  situation: string;
  notThat: string;
  sayThis: string;
  hindiBridge: string;
  bodyLanguageCue: string;
  chanakyaRule: string;
}

export interface GrammarFixIssue {
  id: string;
  original: string;
  suggestion: string;
  tag: string;
  bridgeEn: string;
  bridgeHi: string;
  start: number;
  end: number;
}

export interface LocalGrammarResult {
  engine: 'harper' | 'local-fallback';
  wordCount: number;
  totalIssues: number;
  errorsPer100Words: number;
  priorityFixes: GrammarFixIssue[];
}

export interface QuickPolishResult {
  executiveDirect: string;
  warmDiplomatic: string;
  assertiveBoundary: string;
  chanakyaNoteEn: string;
  chanakyaNoteHi: string;
  source: 'ai' | 'local';
}
