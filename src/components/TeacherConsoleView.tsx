import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Download,
  GraduationCap,
  HelpCircle,
  MessageSquarePlus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  Trash2,
  Trophy,
  Upload,
  Users,
} from 'lucide-react';
import type {
  Classroom,
  HomePackPayload,
  HomePackPrompt,
  HomePackWord,
  OrateState,
} from '../types';
import { NGSL_ENTRIES } from '../data/curriculum';
import {
  createClassroomRecord,
  exportHomePackJson,
  importStudentProgressIntoTeacher,
} from '../services/storageService';
import { recordNonPiiPilotNote } from '../services/adminAuthService';
import { CustomDropdown } from './CustomDropdown';

interface TeacherConsoleViewProps {
  state: OrateState;
  onUpdateState: (updater: (prev: OrateState) => OrateState) => void;
  onBackToHome: () => void;
}

type TeacherTab = 'classes' | 'quiz' | 'circle' | 'homepack';

const CIRCLE_PROMPTS: HomePackPrompt[] = [
  {
    en: 'Introduce yourself & your best friend',
    hi: 'अपना और अपने सबसे अच्छे दोस्त का परिचय दें',
  },
  {
    en: 'Describe your morning routine in 3 simple lines',
    hi: 'अपनी सुबह की दिनचर्या 3 आसान वाक्यों में बताएँ',
  },
  {
    en: 'Talk about your favourite festival or food',
    hi: 'अपने पसंदीदा त्योहार या खाने के बारे में बताएँ',
  },
  {
    en: 'What is one skill you want to learn this year?',
    hi: 'इस साल आप कौन-सा एक नया कौशल सीखना चाहते हैं?',
  },
  {
    en: 'Explain a game or sport you enjoy playing',
    hi: 'अपने किसी पसंदीदा खेल के बारे में बताएँ',
  },
  {
    en: 'Thank a teacher or family member in 2 sentences',
    hi: 'किसी शिक्षक या परिवार के सदस्य को 2 वाक्यों में धन्यवाद कहें',
  },
];

const TEAM_NAMES = ['Team A', 'Team B', 'Team C', 'Team D'];

export const TeacherConsoleView: React.FC<TeacherConsoleViewProps> = ({
  state,
  onUpdateState,
  onBackToHome,
}) => {
  const [tab, setTab] = useState<TeacherTab>('classes');
  const { classes, activeClassId } = state.teacher;

  const activeClass: Classroom | null = useMemo(() => {
    if (!classes.length) return null;
    return classes.find((c) => c.id === activeClassId) ?? classes[0];
  }, [classes, activeClassId]);

  // === 1. CLASS & ROSTER STATE ===
  const [newClassName, setNewClassName] = useState('');
  const [newClassGrade, setNewClassGrade] = useState('');
  const [studentName, setStudentName] = useState('');
  const [studentRoll, setStudentRoll] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  const handleCreateClass = () => {
    if (!newClassName.trim()) return;
    const cls = createClassroomRecord(newClassName, newClassGrade);
    onUpdateState((prev) => ({
      ...prev,
      teacher: {
        classes: [cls, ...prev.teacher.classes],
        activeClassId: cls.id,
      },
    }));
    setNewClassName('');
    setNewClassGrade('');
  };

  const handleAddStudent = () => {
    if (!activeClass || !studentName.trim()) return;
    const cleanName = studentName.trim();
    const cleanRoll = studentRoll.trim() || undefined;
    onUpdateState((prev) => ({
      ...prev,
      teacher: {
        ...prev.teacher,
        classes: prev.teacher.classes.map((c) =>
          c.id === activeClass.id
            ? {
                ...c,
                students: [
                  ...c.students,
                  {
                    id: `stu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    nickname: cleanName,
                    rollNo: cleanRoll,
                    completedCount: 0,
                    hintCount: 0,
                    passCount: 0,
                    homePacksCompleted: 0,
                  },
                ],
              }
            : c
        ),
      },
    }));
    setStudentName('');
    setStudentRoll('');
  };

  const handleRemoveStudent = (studentId: string) => {
    if (!activeClass) return;
    onUpdateState((prev) => ({
      ...prev,
      teacher: {
        ...prev.teacher,
        classes: prev.teacher.classes.map((c) =>
          c.id === activeClass.id
            ? { ...c, students: c.students.filter((s) => s.id !== studentId) }
            : c
        ),
      },
    }));
  };

  const handleCopyCode = async () => {
    if (!activeClass) return;
    try {
      await navigator.clipboard.writeText(activeClass.joinCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  // === 2. QUIZ COMPETITION MODE ===
  const [teamCount, setTeamCount] = useState<2 | 3 | 4>(2);
  const [teamScores, setTeamScores] = useState<number[]>([0, 0, 0, 0]);
  const [activeTeam, setActiveTeam] = useState(0);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizRound, setQuizRound] = useState(1);
  const [showQuizAnswer, setShowQuizAnswer] = useState(false);

  const quizPrompt = NGSL_ENTRIES[quizIndex % NGSL_ENTRIES.length];

  const handleQuizScore = (points: 0 | 1 | 2) => {
    setTeamScores((prev) =>
      prev.map((s, idx) => (idx === activeTeam ? s + points : s))
    );
    const nextTeam = (activeTeam + 1) % teamCount;
    setActiveTeam(nextTeam);
    if (nextTeam === 0) setQuizRound((r) => r + 1);
    setQuizIndex((i) => (i + 1) % NGSL_ENTRIES.length);
    setShowQuizAnswer(false);
  };

  const handleResetQuiz = () => {
    setTeamScores([0, 0, 0, 0]);
    setActiveTeam(0);
    setQuizRound(1);
    setShowQuizAnswer(false);
  };

  // === 3. OUTDOOR CIRCLE / PASS-THE-BALL MODE ===
  const [circlePromptIdx, setCirclePromptIdx] = useState(0);
  const [circleDuration, setCircleDuration] = useState<20 | 30 | 45>(30);
  const [circleRemaining, setCircleRemaining] = useState<number>(30);
  const [circleRunning, setCircleRunning] = useState(false);
  const [activeStudentIdx, setActiveStudentIdx] = useState(0);
  const [circleLog, setCircleLog] = useState<string | null>(null);

  useEffect(() => {
    if (!circleRunning) return;
    const id = window.setInterval(() => {
      setCircleRemaining((prev) => {
        if (prev <= 1) {
          setCircleRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [circleRunning]);

  const activeCirclePrompt = CIRCLE_PROMPTS[circlePromptIdx % CIRCLE_PROMPTS.length];
  const roster = activeClass?.students ?? [];
  const currentStudent =
    roster.length > 0 ? roster[activeStudentIdx % roster.length] : null;

  const handleCircleScore = (outcome: 'completed' | 'hint' | 'pass') => {
    const label =
      outcome === 'completed'
        ? 'Completed'
        : outcome === 'hint'
          ? 'With Hint'
          : 'Pass';
    if (activeClass && currentStudent) {
      onUpdateState((prev) => ({
        ...prev,
        teacher: {
          ...prev.teacher,
          classes: prev.teacher.classes.map((c) =>
            c.id === activeClass.id
              ? {
                  ...c,
                  students: c.students.map((s) =>
                    s.id === currentStudent.id
                      ? {
                          ...s,
                          completedCount:
                            s.completedCount + (outcome === 'completed' ? 1 : 0),
                          hintCount: s.hintCount + (outcome === 'hint' ? 1 : 0),
                          passCount: s.passCount + (outcome === 'pass' ? 1 : 0),
                          lastUpdatedAt: new Date().toISOString(),
                        }
                      : s
                  ),
                }
              : c
          ),
        },
      }));
      setCircleLog(`${currentStudent.nickname}: ${label}`);
      setActiveStudentIdx((i) => (i + 1) % roster.length);
    } else {
      setCircleLog(`Circle Speaker: ${label}`);
    }
    setCircleRunning(false);
    setCircleRemaining(circleDuration);
  };

  // === 4. HOME PACK EXPORT / IMPORT ===
  const [packStudentName, setPackStudentName] = useState('');
  const [customWord, setCustomWord] = useState('');
  const [customHindi, setCustomHindi] = useState('');
  const [packWords, setPackWords] = useState<HomePackWord[]>(() =>
    NGSL_ENTRIES.slice(0, 4).map((e) => ({
      word: e.word,
      hindiHint: e.hindiHint,
      note: e.patternTipEn,
    }))
  );
  const [packMessage, setPackMessage] = useState<string | null>(null);
  const progressInputRef = useRef<HTMLInputElement>(null);

  // === 5. 1-TAP TEACHER FEEDBACK / BUG NOTE (NON-DESTRUCTIVE, NON-PII) ===
  const [pilotNote, setPilotNote] = useState('');
  const [feedbackStatus, setFeedbackStatus] = useState<string | null>(null);

  const buildPilotSummaryText = () => {
    const totalStudents = classes.reduce((sum, c) => sum + c.students.length, 0);
    const vp =
      typeof window !== 'undefined'
        ? `${window.innerWidth}x${window.innerHeight}`
        : 'unknown';
    const noteLine = pilotNote.trim() || 'Quick pilot status check (no bug text entered).';
    return [
      '*Orate HI->EN Teacher Pilot Note*',
      `Date: ${new Date().toISOString().slice(0, 10)}`,
      `Classes: ${classes.length} | Roster Count (Non-PII): ${totalStudents}`,
      `Active Join Code: ${activeClass?.joinCode ?? 'None'}`,
      `Viewport: ${vp} | Schema: v${state.schemaVersion}`,
      `Note: ${noteLine}`,
    ].join('\n');
  };

  const handleCopyWhatsAppFeedback = async () => {
    const summary = buildPilotSummaryText();
    recordNonPiiPilotNote(
      'TEACHER_FEEDBACK_COPY',
      pilotNote.trim() || `Pilot summary copied (${classes.length} classes)`
    );
    try {
      await navigator.clipboard.writeText(summary);
      setFeedbackStatus('Copied WhatsApp-ready summary (zero student PII).');
    } catch {
      setFeedbackStatus('Summary logged locally (clipboard unavailable in this context).');
    }
  };

  const handleExportFeedbackTxt = () => {
    const summary = buildPilotSummaryText();
    recordNonPiiPilotNote(
      'TEACHER_FEEDBACK_TXT',
      pilotNote.trim() || `Pilot summary exported (${classes.length} classes)`
    );
    const blob = new Blob([summary], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `orate-teacher-feedback-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedbackStatus('Downloaded teacher feedback .TXT (non-destructive).');
  };

  const handleAddPackWord = () => {
    if (!customWord.trim()) return;
    setPackWords((prev) => [
      ...prev,
      {
        word: customWord.trim(),
        hindiHint: customHindi.trim() || undefined,
      },
    ]);
    setCustomWord('');
    setCustomHindi('');
  };

  const handleExportHomePack = () => {
    const cls = activeClass ?? createClassroomRecord('General Class');
    const payload: HomePackPayload = {
      kind: 'orate-home-pack-v1',
      classId: cls.id,
      className: cls.name,
      joinCode: cls.joinCode,
      studentNickname: packStudentName.trim() || undefined,
      assignedWords: packWords,
      speakingPrompts: CIRCLE_PROMPTS.slice(0, 2),
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([exportHomePackJson(payload)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `orate-home-pack-${cls.joinCode.toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setPackMessage(
      `Exported Home Pack (${packWords.length} words, join code ${cls.joinCode}) for parent/home phone.`
    );
  };

  const handleImportProgress = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importStudentProgressIntoTeacher(state, text);
    if (res.ok) {
      onUpdateState(() => res.state);
      setPackMessage(res.summary);
    } else {
      setPackMessage(res.error);
    }
    e.target.value = '';
  };

  // Circular timer stroke calc
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const pct = circleDuration > 0 ? circleRemaining / circleDuration : 0;
  const dashOffset = circumference * (1 - pct);

  return (
    <div className="space-y-3">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackToHome}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-white/10 bg-[#111827] px-3 text-xs font-semibold text-slate-200 hover:border-teal-400/40 active:scale-[0.98]"
        >
          <ArrowLeft className="h-4 w-4 text-teal-400" />
          Home
        </button>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/40 bg-indigo-500/15 px-3 py-1 text-xs font-bold text-indigo-200">
          <GraduationCap className="h-3.5 w-3.5 text-indigo-300" />
          Teacher Console • Offline
        </div>
      </div>

      {/* 4-Tab Segmented Switcher */}
      <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-white/10 bg-[#111827] p-1">
        {(
          [
            { id: 'classes', label: 'Classes' },
            { id: 'quiz', label: 'Quiz' },
            { id: 'circle', label: 'Circle' },
            { id: 'homepack', label: 'Home Pack' },
          ] as { id: TeacherTab; label: string }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-h-[40px] rounded-lg px-1.5 text-xs font-semibold transition active:scale-[0.98] ${
              tab === t.id
                ? 'bg-teal-500 text-slate-950 shadow-sm'
                : 'text-slate-300 hover:bg-white/5'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: CLASSES & JOIN CODE */}
      {tab === 'classes' && (
        <div className="space-y-3">
          <section className="space-y-2.5 rounded-2xl border border-white/10 bg-[#111827] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-white">
                Create Class &amp; Join Code
              </h2>
              <span className="text-[11px] text-slate-400">Local Only</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              बिना लॉगिन या ईमेल के अपनी कक्षा बनाएँ — सभी नाम सिर्फ़ इसी डिवाइस में सुरक्षित रहते हैं।
            </p>
            <div className="grid grid-cols-[1.5fr_1fr] gap-2">
              <input
                type="text"
                value={newClassName}
                onChange={(e) => setNewClassName(e.target.value)}
                placeholder="Class name (e.g. Class 7A)"
                className="min-h-[48px] w-full rounded-xl border border-white/10 bg-slate-950/70 px-3 text-base text-slate-100 focus:border-teal-400 focus:outline-none"
              />
              <input
                type="text"
                value={newClassGrade}
                onChange={(e) => setNewClassGrade(e.target.value)}
                placeholder="Batch / Grade"
                className="min-h-[48px] w-full rounded-xl border border-white/10 bg-slate-950/70 px-3 text-base text-slate-100 focus:border-teal-400 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={handleCreateClass}
              className="flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-xl bg-teal-500 px-4 text-sm font-bold text-slate-950 transition hover:bg-teal-400 active:scale-[0.98]"
            >
              <Plus className="h-4 w-4" />
              Create Class &amp; Generate Join Code
            </button>
          </section>

          {activeClass && (
            <section className="space-y-3 rounded-2xl border border-teal-500/30 bg-[#111827] p-3.5">
              {classes.length > 1 && (
                <CustomDropdown
                  label="Active Class"
                  value={activeClass.id}
                  options={classes.map((c) => ({
                    value: c.id,
                    label: `${c.name}${c.grade ? ` (${c.grade})` : ''}`,
                    description: `Join Code: ${c.joinCode} • ${c.students.length} students`,
                  }))}
                  onChange={(id) =>
                    onUpdateState((prev) => ({
                      ...prev,
                      teacher: { ...prev.teacher, activeClassId: id },
                    }))
                  }
                />
              )}

              <div className="flex items-center justify-between gap-2 rounded-xl border border-teal-500/30 bg-teal-500/10 px-3 py-2.5">
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-white">
                    {activeClass.name}
                    {activeClass.grade ? ` • ${activeClass.grade}` : ''}
                  </div>
                  <div className="tabular-nums text-xs font-semibold text-teal-300">
                    Join Code: {activeClass.joinCode}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-lg border border-teal-400/40 bg-slate-950/60 px-3 text-xs font-semibold text-teal-200 active:scale-[0.98]"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copiedCode ? 'Copied' : 'Copy'}
                </button>
              </div>

              {/* Add Student Nickname / Roll No (No email/password) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-200">
                    Add Student (Nickname &amp; Roll No.)
                  </span>
                  <span className="tabular-nums text-slate-400">
                    {activeClass.students.length} total
                  </span>
                </div>
                <div className="grid grid-cols-[1.5fr_0.9fr] gap-2">
                  <input
                    type="text"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="Nickname (e.g. Aarav)"
                    className="min-h-[48px] w-full rounded-xl border border-white/10 bg-slate-950/70 px-3 text-base text-slate-100 focus:border-teal-400 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={studentRoll}
                    onChange={(e) => setStudentRoll(e.target.value)}
                    placeholder="Roll #"
                    className="min-h-[48px] w-full rounded-xl border border-white/10 bg-slate-950/70 px-3 text-base text-slate-100 focus:border-teal-400 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddStudent}
                  className="flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-xl border border-teal-500/40 bg-teal-500/15 text-xs font-bold text-teal-200 active:scale-[0.98]"
                >
                  <Users className="h-4 w-4" />
                  Add to Roster
                </button>
              </div>

              {/* Roster List */}
              {activeClass.students.length > 0 && (
                <div className="space-y-1.5">
                  {activeClass.students.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-slate-100">
                          {s.nickname}
                          {s.rollNo ? ` (Roll ${s.rollNo})` : ''}
                        </div>
                        <div className="tabular-nums text-[11px] text-slate-400">
                          Done: {s.completedCount} • Hint: {s.hintCount} • Pass:{' '}
                          {s.passCount} • Packs: {s.homePacksCompleted}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveStudent(s.id)}
                        aria-label={`Remove ${s.nickname}`}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-white/5 hover:text-amber-300"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* TAB 2: QUIZ COMPETITION MODE */}
      {tab === 'quiz' && (
        <div className="space-y-3">
          <section className="space-y-3 rounded-2xl border border-white/10 bg-[#111827] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Trophy className="h-4 w-4 text-amber-400" />
                <h2 className="text-sm font-bold text-white">
                  Team Quiz • Round{' '}
                  <span className="tabular-nums">{quizRound}</span>
                </h2>
              </div>

              <div className="flex items-center gap-1">
                {([2, 3, 4] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      setTeamCount(n);
                      setActiveTeam(0);
                    }}
                    className={`min-h-[34px] rounded-lg px-2 text-[11px] font-bold ${
                      teamCount === n
                        ? 'bg-amber-500 text-slate-950'
                        : 'border border-white/10 bg-slate-950/60 text-slate-300'
                    }`}
                  >
                    {n}T
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleResetQuiz}
                  aria-label="Reset quiz scores"
                  className="flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-white/10 bg-slate-950/60 text-slate-300"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Non-punitive Team Scoreboards */}
            <div
              className={`grid gap-2 ${
                teamCount === 2
                  ? 'grid-cols-2'
                  : teamCount === 3
                    ? 'grid-cols-3'
                    : 'grid-cols-2'
              }`}
            >
              {Array.from({ length: teamCount }).map((_, idx) => {
                const isTurn = activeTeam === idx;
                return (
                  <button
                    key={TEAM_NAMES[idx]}
                    type="button"
                    onClick={() => setActiveTeam(idx)}
                    className={`rounded-xl border p-2.5 text-left transition ${
                      isTurn
                        ? 'border-teal-400 bg-teal-500/15'
                        : 'border-white/10 bg-slate-950/60'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-semibold">
                      <span className={isTurn ? 'text-teal-200' : 'text-slate-400'}>
                        {TEAM_NAMES[idx]}
                      </span>
                      {isTurn && (
                        <span className="rounded bg-teal-400/20 px-1.5 py-0.5 text-[10px] font-bold text-teal-200">
                          Turn
                        </span>
                      )}
                    </div>
                    <div className="tabular-nums mt-0.5 text-xl font-extrabold text-white">
                      {teamScores[idx]}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Big Prompt Card */}
          <section className="space-y-3 rounded-2xl border border-teal-500/35 bg-gradient-to-br from-teal-950/70 via-[#111827] to-slate-900 p-4">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold uppercase tracking-wider text-teal-300">
                Spell &amp; Use in a Sentence
              </span>
              <span className="rounded-full border border-white/10 bg-slate-950/60 px-2 py-0.5 text-slate-300">
                {quizPrompt.patternTag}
              </span>
            </div>

            <div className="space-y-1.5 py-2 text-center">
              <div className="text-lg font-bold leading-relaxed text-amber-200">
                हिंदी संकेत: {quizPrompt.hindiHint}
              </div>
              <p className="text-sm leading-relaxed text-slate-200">
                Meaning: {quizPrompt.meaningEn}
              </p>
              {showQuizAnswer ? (
                <div className="mt-2 rounded-xl border border-teal-400/40 bg-teal-500/15 px-3 py-2">
                  <div className="text-2xl font-extrabold tracking-wide text-white">
                    {quizPrompt.word}
                  </div>
                  <p className="mt-1 text-xs text-teal-200">
                    &ldquo;{quizPrompt.example}&rdquo;
                  </p>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowQuizAnswer(true)}
                  className="mt-2 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/15 bg-slate-950/70 px-4 text-xs font-semibold text-slate-200"
                >
                  Reveal Word &amp; Example
                </button>
              )}
            </div>

            {/* 1-Tap Non-Punitive Scoring */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleQuizScore(2)}
                className="flex min-h-[48px] items-center justify-center gap-1 rounded-xl bg-teal-500 px-2 text-xs font-bold text-slate-950 active:scale-[0.98]"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Correct +2
              </button>
              <button
                type="button"
                onClick={() => handleQuizScore(1)}
                className="flex min-h-[48px] items-center justify-center gap-1 rounded-xl border border-amber-500/40 bg-amber-500/15 px-2 text-xs font-bold text-amber-200 active:scale-[0.98]"
              >
                <HelpCircle className="h-4 w-4 shrink-0" />
                Hint +1
              </button>
              <button
                type="button"
                onClick={() => handleQuizScore(0)}
                className="flex min-h-[48px] items-center justify-center gap-1 rounded-xl border border-white/10 bg-slate-950/70 px-2 text-xs font-semibold text-slate-200 active:scale-[0.98]"
              >
                <SkipForward className="h-4 w-4 shrink-0" />
                Next
              </button>
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: OUTDOOR CIRCLE / PASS-THE-BALL MODE */}
      {tab === 'circle' && (
        <div className="space-y-3">
          <section className="space-y-3 rounded-2xl border border-teal-500/30 bg-[#111827] p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-300">
                Pre-Informed Circle Prompt
              </span>
              <button
                type="button"
                onClick={() =>
                  setCirclePromptIdx((i) => (i + 1) % CIRCLE_PROMPTS.length)
                }
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-white/10 bg-slate-950/60 px-2.5 text-[11px] font-semibold text-slate-200"
              >
                Next Topic
                <SkipForward className="h-3.5 w-3.5 text-teal-400" />
              </button>
            </div>

            <div className="space-y-1 rounded-xl border border-white/10 bg-slate-950/60 p-3">
              <h2 className="text-base font-bold leading-snug text-white">
                {activeCirclePrompt.en}
              </h2>
              <p className="text-xs leading-relaxed text-amber-200/90">
                {activeCirclePrompt.hi}
              </p>
            </div>

            {/* Visual Circle Timer */}
            <div className="flex items-center justify-between gap-3">
              <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
                <svg className="h-24 w-24 -rotate-90" viewBox="0 0 100 100">
                  <circle
                    cx="50"
                    cy="50"
                    r={radius}
                    fill="none"
                    stroke="rgba(255,255,255,0.1)"
                    strokeWidth="7"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r={radius}
                    fill="none"
                    stroke={circleRemaining <= 5 ? '#F59E0B' : '#14B8A6'}
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                    className="transition-all duration-300"
                  />
                </svg>
                <span className="tabular-nums absolute text-xl font-extrabold text-white">
                  {circleRemaining}s
                </span>
              </div>

              <div className="flex-1 space-y-2">
                <div className="flex gap-1.5">
                  {([20, 30, 45] as const).map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => {
                        setCircleRunning(false);
                        setCircleDuration(sec);
                        setCircleRemaining(sec);
                      }}
                      className={`tabular-nums min-h-[36px] flex-1 rounded-lg text-xs font-bold ${
                        circleDuration === sec
                          ? 'bg-teal-500 text-slate-950'
                          : 'border border-white/10 bg-slate-950/60 text-slate-300'
                      }`}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setCircleRunning((r) => !r)}
                    className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-500 px-3 text-xs font-bold text-slate-950 active:scale-[0.98]"
                  >
                    {circleRunning ? (
                      <>
                        <Pause className="h-4 w-4" />
                        Pause
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4" />
                        Start Ball
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCircleRunning(false);
                      setCircleRemaining(circleDuration);
                    }}
                    aria-label="Reset circle timer"
                    className="flex min-h-[44px] w-11 items-center justify-center rounded-xl border border-white/10 bg-slate-950/70 text-slate-300"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Teacher / Class-Monitor Scoring */}
            <div className="space-y-2 border-t border-white/10 pt-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">
                  Teacher / Peer / Monitor Scoring:
                </span>
                <span className="font-bold text-teal-200">
                  {currentStudent
                    ? `${currentStudent.nickname}${currentStudent.rollNo ? ` (#${currentStudent.rollNo})` : ''}`
                    : 'Circle Speaker (Add students in Classes)'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleCircleScore('completed')}
                  className="min-h-[48px] rounded-xl bg-teal-500 px-2 text-xs font-bold text-slate-950 active:scale-[0.98]"
                >
                  Completed
                </button>
                <button
                  type="button"
                  onClick={() => handleCircleScore('hint')}
                  className="min-h-[48px] rounded-xl border border-amber-500/40 bg-amber-500/15 px-2 text-xs font-bold text-amber-200 active:scale-[0.98]"
                >
                  With Hint
                </button>
                <button
                  type="button"
                  onClick={() => handleCircleScore('pass')}
                  className="min-h-[48px] rounded-xl border border-white/10 bg-slate-950/70 px-2 text-xs font-semibold text-slate-200 active:scale-[0.98]"
                >
                  Pass
                </button>
              </div>
              {circleLog && (
                <p className="text-center text-xs font-medium text-teal-300">
                  Saved: {circleLog}
                </p>
              )}
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: HOME PACK EXPORT / IMPORT */}
      {tab === 'homepack' && (
        <div className="space-y-3">
          <section className="space-y-3 rounded-2xl border border-white/10 bg-[#111827] p-3.5">
            <div>
              <h2 className="text-sm font-bold text-white">
                Export Home Pack (For Parent&apos;s Phone)
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                बच्चों को घर पर अभ्यास के लिए हल्की JSON फ़ाइल दें — बिना इंटरनेट के फ़ोन पर खुलती है।
              </p>
            </div>

            <input
              type="text"
              value={packStudentName}
              onChange={(e) => setPackStudentName(e.target.value)}
              placeholder="Optional student nickname (e.g. Aarav)"
              className="min-h-[48px] w-full rounded-xl border border-white/10 bg-slate-950/70 px-3 text-base text-slate-100 focus:border-teal-400 focus:outline-none"
            />

            <div className="grid grid-cols-[1.2fr_1fr_auto] gap-1.5">
              <input
                type="text"
                value={customWord}
                onChange={(e) => setCustomWord(e.target.value)}
                placeholder="Add word"
                className="min-h-[46px] w-full rounded-xl border border-white/10 bg-slate-950/70 px-2.5 text-base text-slate-100 focus:border-teal-400 focus:outline-none"
              />
              <input
                type="text"
                value={customHindi}
                onChange={(e) => setCustomHindi(e.target.value)}
                placeholder="हिंदी अर्थ"
                className="min-h-[46px] w-full rounded-xl border border-white/10 bg-slate-950/70 px-2.5 text-base text-slate-100 focus:border-teal-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddPackWord}
                aria-label="Add word to Home Pack"
                className="flex min-h-[46px] w-11 items-center justify-center rounded-xl border border-teal-500/40 bg-teal-500/15 text-teal-200"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {packWords.map((w, idx) => (
                <span
                  key={`${w.word}-${idx}`}
                  className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-slate-950/60 px-2.5 py-1 text-xs text-slate-200"
                >
                  <span className="font-semibold">{w.word}</span>
                  {w.hindiHint && (
                    <span className="text-slate-400">({w.hindiHint})</span>
                  )}
                </span>
              ))}
            </div>

            <button
              type="button"
              onClick={handleExportHomePack}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-teal-500 px-4 text-sm font-bold text-slate-950 active:scale-[0.98]"
            >
              <Download className="h-4 w-4" />
              Export Home Pack JSON ({packWords.length} words)
            </button>
          </section>

          <section className="space-y-2.5 rounded-2xl border border-white/10 bg-[#111827] p-3.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Import Student Progress Back
            </h3>
            <p className="text-xs leading-relaxed text-slate-400">
              Import the progress JSON returned by a student to update their tally in{' '}
              <span className="font-semibold text-slate-200">
                {activeClass?.name ?? 'your active class'}
              </span>
              .
            </p>
            <button
              type="button"
              onClick={() => progressInputRef.current?.click()}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-indigo-400/40 bg-indigo-500/15 px-4 text-xs font-bold text-indigo-200 active:scale-[0.98]"
            >
              <Upload className="h-4 w-4" />
              Import Student Progress JSON
            </button>
            <input
              ref={progressInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportProgress}
              className="hidden"
            />
            {packMessage && (
              <p className="rounded-xl border border-teal-500/30 bg-teal-500/10 p-2.5 text-xs text-teal-200">
                {packMessage}
              </p>
            )}
          </section>
        </div>
      )}

      {/* NON-DESTRUCTIVE 1-TAP TEACHER PILOT FEEDBACK / BUG NOTE */}
      <section className="space-y-2.5 rounded-2xl border border-white/10 bg-[#111827] p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <MessageSquarePlus className="h-4 w-4 text-teal-400" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
              1-Tap Teacher Feedback / Bug Note
            </h3>
          </div>
          <span className="text-[10px] font-semibold text-slate-400">
            Zero Student PII
          </span>
        </div>
        <input
          type="text"
          value={pilotNote}
          onChange={(e) => setPilotNote(e.target.value)}
          placeholder="Optional note or bug observation (शिक्षक टिप्पणी)…"
          className="min-h-[46px] w-full rounded-xl border border-white/10 bg-slate-950/70 px-3 text-base text-slate-100 focus:border-teal-400 focus:outline-none"
        />
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleCopyWhatsAppFeedback}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-teal-500 px-2.5 text-xs font-bold text-slate-950 active:scale-[0.98]"
          >
            <Copy className="h-3.5 w-3.5 shrink-0" />
            Copy WhatsApp Note
          </button>
          <button
            type="button"
            onClick={handleExportFeedbackTxt}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-slate-950/70 px-2.5 text-xs font-semibold text-slate-200 active:scale-[0.98]"
          >
            <Download className="h-3.5 w-3.5 shrink-0 text-teal-400" />
            Export Note (.TXT)
          </button>
        </div>
        {feedbackStatus && (
          <p className="text-xs text-teal-300">{feedbackStatus}</p>
        )}
      </section>
    </div>
  );
};
