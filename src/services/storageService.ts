import type {
  AgeRange,
  BiggestStruggle,
  Classroom,
  HomePackPayload,
  HomePackProgressReturn,
  LearnerProfile,
  OrateState,
  PillarId,
  Positioning,
  PrimaryGoal,
  SessionStudio,
  UserRole,
  VaultItem,
} from '../types';

export const STORAGE_KEY = 'orate_hi_en_coach_v1';
export const CURRENT_SCHEMA_VERSION = 1;

export const LEITNER_DAYS: Record<1 | 2 | 3 | 4, number> = {
  1: 1,
  2: 3,
  3: 7,
  4: 14,
};

export function getTierLabel(tier: 1 | 2 | 3): string {
  if (tier === 1) return 'Foundation';
  if (tier === 2) return 'Everyday';
  return 'Mastery';
}

export function getCoachFitBadge(profile: LearnerProfile): string {
  return `${getTierLabel(profile.tier)} • Level ${profile.subLevel}`;
}

export function getCompactFitBadge(profile: LearnerProfile): string {
  return `${getTierLabel(profile.tier)} • L${profile.subLevel}`;
}

export function getRecommendedStudio(profile: LearnerProfile): SessionStudio {
  if (profile.biggestStruggle === 'spelling-errors') return 'spell';
  if (profile.biggestStruggle === 'freezing-up') return 'speak';
  if (profile.biggestStruggle === 'fast-speech') return 'listen';
  if (profile.biggestStruggle === 'body-language') return 'presence';

  if (profile.primaryGoal === 'writing-spelling') return 'write';
  if (profile.primaryGoal === 'listening') return 'listen';
  if (profile.primaryGoal === 'confidence') return 'presence';
  return 'speak';
}

export function getStudioTitle(studio: SessionStudio): {
  en: string;
  hi: string;
} {
  switch (studio) {
    case 'spell':
      return {
        en: 'Spelling & Word Memory (CCC)',
        hi: 'स्पेलिंग और शब्द अभ्यास (CCC)',
      };
    case 'write':
      return {
        en: 'Error-Free Writing (harper.js)',
        hi: 'बिना गलती के लेखन अभ्यास',
      };
    case 'speak':
      return {
        en: 'Fluent Speaking & Pause Test',
        hi: 'बेझिझक बोलना और 2-सेकंड पॉज़',
      };
    case 'listen':
      return {
        en: 'Listening & Everyday Reading',
        hi: 'सुनना और रोज़मर्रा की अंग्रेज़ी',
      };
    case 'presence':
      return {
        en: 'Confidence & Body Language Mirror',
        hi: 'आत्मविश्वास और बॉडी लैंग्वेज',
      };
    case 'playbook':
      return {
        en: 'Real-Life Scripts & Fix Vault',
        hi: 'असल ज़िंदगी के संवाद और वॉल्ट',
      };
  }
}

/**
 * Deterministic Coach Fit Evaluator from the 5-step conversational intake.
 */
export function evaluateCoachIntake(answers: {
  role?: UserRole;
  ageRange: AgeRange;
  positioning: Positioning;
  primaryGoal: PrimaryGoal;
  biggestStruggle: BiggestStruggle;
  comfortRating: 1 | 2 | 3 | 4 | 5;
}): LearnerProfile {
  let tier: 1 | 2 | 3 = 2;
  if (answers.comfortRating <= 2 || answers.ageRange === '10-14') {
    tier = 1;
  } else if (answers.comfortRating >= 4 && answers.positioning === 'working-adult') {
    tier = 3;
  } else if (answers.comfortRating === 5) {
    tier = 3;
  } else {
    tier = 2;
  }

  const subLevel = answers.comfortRating;

  const pillars = new Set<PillarId>();
  if (answers.primaryGoal === 'speaking') {
    pillars.add('speaking');
    pillars.add('speechQuality');
  } else if (answers.primaryGoal === 'writing-spelling') {
    pillars.add('writing');
  } else if (answers.primaryGoal === 'listening') {
    pillars.add('listening');
    pillars.add('reading');
  } else {
    pillars.add('bodyLanguage');
    pillars.add('speaking');
  }

  if (answers.biggestStruggle === 'spelling-errors') pillars.add('writing');
  if (answers.biggestStruggle === 'freezing-up') pillars.add('speechQuality');
  if (answers.biggestStruggle === 'fast-speech') pillars.add('listening');
  if (answers.biggestStruggle === 'body-language') pillars.add('bodyLanguage');

  return {
    ...answers,
    role: answers.role ?? 'self',
    tier,
    subLevel,
    focusPillars: Array.from(pillars).slice(0, 3),
    intakeCompletedAt: new Date().toISOString(),
  };
}

/**
 * First-launch Hindi-first locale detector:
 * 1. Explicit `?lang=en|hi` URL parameter
 * 2. Browser `navigator.language`
 * 3. Safe default: Hindi bridge ON (`true`) + English target for this edition.
 */
export function detectInitialShowHindiBridge(): boolean {
  try {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const langParam = params.get('lang')?.trim().toLowerCase();
      if (langParam === 'en') return false;
      if (langParam === 'hi') return true;
    }
    if (typeof navigator !== 'undefined' && navigator.language) {
      const navLang = navigator.language.toLowerCase();
      if (navLang.startsWith('hi')) return true;
    }
  } catch {
    // ignore URL/navigator access errors
  }
  return true;
}

const JOIN_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateJoinCode(): string {
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += JOIN_CHARS[Math.floor(Math.random() * JOIN_CHARS.length)];
  }
  return `ORT-${code}`;
}

export function createClassroomRecord(name: string, grade?: string): Classroom {
  return {
    id: `cls-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim() || 'English Practice Class',
    grade: grade?.trim() || undefined,
    joinCode: generateJoinCode(),
    createdAt: new Date().toISOString(),
    students: [],
  };
}

export function getTodayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(now.getDate()).padStart(2, '0')}`;
}

export function addDaysIso(baseIso: string, days: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(dt.getDate()).padStart(2, '0')}`;
}

function diffDays(earlierIso: string, laterIso: string): number {
  const [y1, m1, d1] = earlierIso.split('-').map(Number);
  const [y2, m2, d2] = laterIso.split('-').map(Number);
  const t1 = new Date(y1, (m1 || 1) - 1, d1 || 1).getTime();
  const t2 = new Date(y2, (m2 || 1) - 1, d2 || 1).getTime();
  return Math.round((t2 - t1) / (1000 * 60 * 60 * 24));
}

export function createDefaultState(): OrateState {
  const today = getTodayIso();
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    displayName: 'Learner',
    muted: false,
    showHindiBridge: detectInitialShowHindiBridge(),
    profile: null,
    ai: {
      apiKey: '',
      model: 'gemini-2.5-flash',
      lastVerifiedAt: null,
    },
    metrics: {
      cccAccuracy: 0,
      cccAttempts: 0,
      cccCleanPasses: 0,
      totalPeeks: 0,
      avgPeeksPerWord: 0,
      errorsPer100Words: 0,
      writingChecks: 0,
      sprintWpmGain: 0,
      streakDays: 0,
      daysCompleted: 0,
      lastPracticeDate: null,
    },
    vault: {
      'seed-because': {
        id: 'seed-because',
        kind: 'spelling',
        text: 'because',
        note: 'Chunk as be + cause',
        hindiHint: 'क्योंकि',
        box: 1,
        nextReviewDate: today,
        timesMissed: 0,
        timesCorrect: 0,
      },
      'seed-receive': {
        id: 'seed-receive',
        kind: 'spelling',
        text: 'receive',
        note: 'After "c", write "ei": re-cei-ve',
        hindiHint: 'प्राप्त करना',
        box: 1,
        nextReviewDate: today,
        timesMissed: 0,
        timesCorrect: 0,
      },
    },
    teacher: {
      classes: [],
      activeClassId: null,
    },
    activeHomePack: null,
  };
}

export function loadState(): OrateState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw) as Partial<OrateState>;
    const base = createDefaultState();
    return {
      ...base,
      ...parsed,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      ai: { ...base.ai, ...(parsed.ai ?? {}) },
      metrics: { ...base.metrics, ...(parsed.metrics ?? {}) },
      vault:
        parsed.vault && typeof parsed.vault === 'object'
          ? parsed.vault
          : base.vault,
      teacher:
        parsed.teacher && Array.isArray(parsed.teacher.classes)
          ? parsed.teacher
          : base.teacher,
      activeHomePack: parsed.activeHomePack ?? null,
    };
  } catch {
    return createDefaultState();
  }
}

export function saveState(state: OrateState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export function bumpStreak(state: OrateState): OrateState['metrics'] {
  const today = getTodayIso();
  const prev = state.metrics.lastPracticeDate;
  let streak = state.metrics.streakDays;
  let daysCompleted = state.metrics.daysCompleted ?? 0;

  if (!prev) {
    streak = 1;
    daysCompleted = Math.min(66, daysCompleted + 1);
  } else {
    const gap = diffDays(prev, today);
    if (gap === 1) {
      streak = Math.max(1, streak + 1);
      daysCompleted = Math.min(66, daysCompleted + 1);
    } else if (gap > 1) {
      streak = 1;
      daysCompleted = Math.min(66, daysCompleted + 1);
    } else if (gap === 0 && streak === 0) {
      streak = 1;
      daysCompleted = Math.max(1, daysCompleted);
    }
  }
  return {
    ...state.metrics,
    streakDays: streak,
    daysCompleted,
    lastPracticeDate: today,
  };
}

export function saveToVault(
  state: OrateState,
  item: Omit<
    VaultItem,
    'id' | 'box' | 'nextReviewDate' | 'timesMissed' | 'timesCorrect'
  >,
  outcome: 'got-it' | 'missed' = 'missed'
): OrateState {
  const clean = item.text.trim();
  if (!clean) return state;
  const existing = Object.values(state.vault).find(
    (v) => v.text.toLowerCase() === clean.toLowerCase()
  );
  const today = getTodayIso();
  const id =
    existing?.id ?? `v-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const nextBox: 1 | 2 | 3 | 4 =
    outcome === 'got-it'
      ? (Math.min(4, (existing?.box ?? 1) + 1) as 1 | 2 | 3 | 4)
      : 1;
  return {
    ...state,
    vault: {
      ...state.vault,
      [id]: {
        id,
        ...item,
        text: clean,
        box: nextBox,
        nextReviewDate:
          outcome === 'got-it' ? addDaysIso(today, LEITNER_DAYS[nextBox]) : today,
        timesMissed:
          (existing?.timesMissed ?? 0) + (outcome === 'missed' ? 1 : 0),
        timesCorrect:
          (existing?.timesCorrect ?? 0) + (outcome === 'got-it' ? 1 : 0),
      },
    },
  };
}

export function reviewVaultItem(
  state: OrateState,
  id: string,
  outcome: 'got-it' | 'again'
): OrateState {
  const existing = state.vault[id];
  if (!existing) return state;
  const today = getTodayIso();
  const nextBox: 1 | 2 | 3 | 4 =
    outcome === 'got-it'
      ? (Math.min(4, existing.box + 1) as 1 | 2 | 3 | 4)
      : 1;
  return {
    ...state,
    vault: {
      ...state.vault,
      [id]: {
        ...existing,
        box: nextBox,
        nextReviewDate: addDaysIso(today, LEITNER_DAYS[nextBox]),
        timesCorrect: existing.timesCorrect + (outcome === 'got-it' ? 1 : 0),
        timesMissed: existing.timesMissed + (outcome === 'again' ? 1 : 0),
      },
    },
  };
}

export function exportProgressJson(state: OrateState): string {
  return JSON.stringify(
    { ...state, ai: { ...state.ai, apiKey: '' } },
    null,
    2
  );
}

export function importProgressJson(
  jsonText: string,
  existingKey: string
): { ok: true; state: OrateState } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(jsonText) as Partial<OrateState>;
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Invalid backup JSON.' };
    }
    const base = createDefaultState();
    const merged: OrateState = {
      ...base,
      ...parsed,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      ai: { ...base.ai, ...(parsed.ai ?? {}), apiKey: existingKey },
      metrics: { ...base.metrics, ...(parsed.metrics ?? {}) },
      vault: parsed.vault ?? base.vault,
      teacher:
        parsed.teacher && Array.isArray(parsed.teacher.classes)
          ? parsed.teacher
          : base.teacher,
      activeHomePack: parsed.activeHomePack ?? null,
    };
    saveState(merged);
    return { ok: true, state: merged };
  } catch {
    return { ok: false, error: 'Could not parse JSON file.' };
  }
}

export function exportHomePackJson(pack: HomePackPayload): string {
  return JSON.stringify(pack, null, 2);
}

export function importHomePackJson(
  state: OrateState,
  jsonText: string
):
  | { ok: true; state: OrateState; summary: string }
  | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(jsonText) as Partial<HomePackPayload>;
    if (!parsed || parsed.kind !== 'orate-home-pack-v1') {
      return { ok: false, error: 'Not a valid Orate Home Pack JSON file.' };
    }
    const words = Array.isArray(parsed.assignedWords) ? parsed.assignedWords : [];
    const prompts = Array.isArray(parsed.speakingPrompts)
      ? parsed.speakingPrompts
      : [];
    const today = getTodayIso();
    const mergedVault: Record<string, VaultItem> = { ...state.vault };
    let addedCount = 0;
    let keptCount = 0;
    for (const w of words) {
      const clean = w?.word?.trim();
      if (!clean) continue;
      const existing = Object.values(mergedVault).find(
        (v) => v.text.toLowerCase() === clean.toLowerCase()
      );
      if (existing) {
        keptCount += 1;
        mergedVault[existing.id] = {
          ...existing,
          hindiHint: existing.hindiHint || w.hindiHint?.trim() || undefined,
          note:
            existing.note ||
            w.note?.trim() ||
            `Home Pack • ${parsed.className || 'Class'}`,
        };
      } else {
        addedCount += 1;
        const id = `hp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        mergedVault[id] = {
          id,
          kind: 'spelling',
          text: clean,
          hindiHint: w.hindiHint?.trim() || undefined,
          note: w.note?.trim() || `Home Pack • ${parsed.className || 'Class'}`,
          box: 1,
          nextReviewDate: today,
          timesMissed: 0,
          timesCorrect: 0,
        };
      }
    }
    const nextState: OrateState = {
      ...state,
      vault: mergedVault,
      displayName: parsed.studentNickname?.trim() || state.displayName,
      profile: state.profile
        ? { ...state.profile, joinCode: parsed.joinCode || state.profile.joinCode }
        : state.profile,
      activeHomePack: {
        classId: parsed.classId || 'pack',
        className: parsed.className || 'Class Home Pack',
        joinCode: parsed.joinCode || 'LOCAL',
        studentNickname: parsed.studentNickname?.trim() || undefined,
        rollNo: parsed.rollNo?.trim() || undefined,
        assignedWordsCount: words.length,
        speakingPrompts: prompts,
        importedAt: new Date().toISOString(),
      },
    };
    saveState(nextState);
    return {
      ok: true,
      state: nextState,
      summary: `Merged Home Pack from ${parsed.className || 'Class'} (${parsed.joinCode || 'LOCAL'}): ${addedCount} new words added, ${keptCount} existing kept.`,
    };
  } catch {
    return { ok: false, error: 'Could not read Home Pack JSON.' };
  }
}

export function exportHomePackProgressJson(state: OrateState): string {
  const pack = state.activeHomePack;
  const payload: HomePackProgressReturn = {
    kind: 'orate-home-progress-v1',
    classId: pack?.classId ?? 'local',
    joinCode: pack?.joinCode ?? 'LOCAL',
    studentNickname: pack?.studentNickname || state.displayName || 'Student',
    rollNo: pack?.rollNo,
    wordsPracticed: Math.max(
      state.metrics.cccAttempts,
      Object.values(state.vault).filter((v) => v.timesCorrect > 0).length
    ),
    cccAccuracy: state.metrics.cccAccuracy,
    completedAt: new Date().toISOString(),
  };
  return JSON.stringify(payload, null, 2);
}

export function importStudentProgressIntoTeacher(
  state: OrateState,
  jsonText: string
):
  | { ok: true; state: OrateState; summary: string }
  | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(jsonText) as Partial<HomePackProgressReturn>;
    if (!parsed || parsed.kind !== 'orate-home-progress-v1') {
      return {
        ok: false,
        error: 'Not a valid Orate Student Home Progress JSON file.',
      };
    }
    const classes = [...state.teacher.classes];
    let targetIdx = classes.findIndex(
      (c) =>
        (parsed.joinCode && c.joinCode === parsed.joinCode) ||
        (parsed.classId && c.id === parsed.classId)
    );
    if (targetIdx === -1 && state.teacher.activeClassId) {
      targetIdx = classes.findIndex((c) => c.id === state.teacher.activeClassId);
    }
    if (targetIdx === -1) {
      return {
        ok: false,
        error: 'Create or select a class first before importing student progress.',
      };
    }
    const targetClass = classes[targetIdx];
    const nickname = (parsed.studentNickname || 'Student').trim();
    const rollNo = parsed.rollNo?.trim();
    const students = [...targetClass.students];
    const sIdx = students.findIndex(
      (s) =>
        s.nickname.toLowerCase() === nickname.toLowerCase() ||
        (rollNo && s.rollNo && s.rollNo.toLowerCase() === rollNo.toLowerCase())
    );
    const now = new Date().toISOString();
    if (sIdx >= 0) {
      const existing = students[sIdx];
      students[sIdx] = {
        ...existing,
        homePacksCompleted: existing.homePacksCompleted + 1,
        completedCount: existing.completedCount + 1,
        lastUpdatedAt: now,
      };
    } else {
      students.push({
        id: `stu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        nickname,
        rollNo,
        completedCount: 1,
        hintCount: 0,
        passCount: 0,
        homePacksCompleted: 1,
        lastUpdatedAt: now,
      });
    }
    classes[targetIdx] = { ...targetClass, students };
    const nextState: OrateState = {
      ...state,
      teacher: { ...state.teacher, classes },
    };
    saveState(nextState);
    return {
      ok: true,
      state: nextState,
      summary: `Recorded Home Pack for ${nickname} (${parsed.wordsPracticed ?? 0} words practiced) in ${targetClass.name}.`,
    };
  } catch {
    return { ok: false, error: 'Could not read Student Progress JSON.' };
  }
}
