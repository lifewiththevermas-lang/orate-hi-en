import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  CameraOff,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Headphones,
  Lock,
  Mic,
  PauseCircle,
  RefreshCw,
  ShieldCheck,
  Square,
  Volume2,
} from 'lucide-react';
import type {
  LearnerProfile,
  LocalGrammarResult,
  NgslEntry,
  OrateState,
  SessionStudio,
  VaultItem,
} from '../types';
import {
  NGSL_ENTRIES,
  PAUSE_TEST_PROMPTS,
  READ_LISTEN_ITEMS,
  SPEAKING_PROMPTS,
} from '../data/curriculum';
import { PRINCIPLE_CARDS } from '../data/principles';
import {
  AudioCoachRecorder,
  speakText,
  stopSpeaking,
  type LiveAudioSnapshot,
} from '../services/audioCoachService';
import {
  analyzeWritingOffline,
  compareCccInput,
} from '../services/localGrammarService';
import { getCoachFitBadge, getTodayIso } from '../services/storageService';
import { MiniCrosswordCard } from './MiniCrosswordCard';

interface CoachSessionViewProps {
  state: OrateState;
  profile: LearnerProfile;
  activeStudio: SessionStudio;
  onStudioChange: (studio: SessionStudio) => void;
  onExitSession: () => void;
  onRecordCcc: (cleanPass: boolean, peeksUsed: number) => void;
  onRecordWritingRate: (errPer100: number) => void;
  onSaveToVault: (
    item: Omit<
      VaultItem,
      'id' | 'box' | 'nextReviewDate' | 'timesMissed' | 'timesCorrect'
    >,
    outcome?: 'got-it' | 'missed'
  ) => void;
  onReviewVault: (id: string, outcome: 'got-it' | 'again') => void;
}

const STUDIO_PILLS: { id: SessionStudio; label: string }[] = [
  { id: 'spell', label: 'Spell' },
  { id: 'write', label: 'Write' },
  { id: 'speak', label: 'Speak' },
  { id: 'listen', label: 'Listen' },
  { id: 'presence', label: 'Presence' },
  { id: 'playbook', label: 'Vault & Scripts' },
];

const INITIAL_AUDIO: LiveAudioSnapshot = {
  isRecording: false,
  transcript: '',
  interimTranscript: '',
  durationSec: 0,
  wordCount: 0,
  wpm: 0,
  fillerCount: 0,
  fillerPerMin: 0,
  rmsLevel: 0,
  audioUrl: null,
  audioBlob: null,
  error: null,
};

export const CoachSessionView: React.FC<CoachSessionViewProps> = ({
  state,
  profile,
  activeStudio,
  onStudioChange,
  onExitSession,
  onRecordCcc,
  onRecordWritingRate,
  onSaveToVault,
  onReviewVault,
}) => {
  const showHi = state.showHindiBridge;

  // === 1. SPELL (CCC) ===
  const bandWords = useMemo(() => {
    const exact = NGSL_ENTRIES.filter((n) => n.band === profile.tier);
    return exact.length > 0 ? exact : NGSL_ENTRIES;
  }, [profile.tier]);

  const [cccIdx, setCccIdx] = useState(0);
  const [cccPhase, setCccPhase] = useState<'study' | 'covered' | 'diff' | 'passed'>('study');
  const [cccInput, setCccInput] = useState('');
  const [peeks, setPeeks] = useState(0);
  const [peeking, setPeeking] = useState(false);

  const word = bandWords[cccIdx % bandWords.length] ?? NGSL_ENTRIES[0];

  const handleCheckCcc = () => {
    if (!cccInput.trim()) return;
    const { exactMatch } = compareCccInput(word.word, cccInput);
    if (exactMatch) {
      setCccPhase('passed');
      onRecordCcc(true, peeks);
      onSaveToVault(
        {
          kind: 'spelling',
          text: word.word,
          note: word.patternTipEn,
          hindiHint: word.hindiHint,
        },
        'got-it'
      );
    } else {
      setCccPhase('diff');
      onRecordCcc(false, peeks);
      onSaveToVault(
        {
          kind: 'spelling',
          text: word.word,
          note: word.patternTipEn,
          hindiHint: word.hindiHint,
        },
        'missed'
      );
    }
  };

  // === 2. WRITE (SRSD + harper.js + Anti-Crutch Lock) ===
  const [writeText, setWriteText] = useState(
    'Hi Priya, I did not went to the call becuase I was finishing a important report.'
  );
  const [checking, setChecking] = useState(false);
  const [grammarRes, setGrammarRes] = useState<LocalGrammarResult | null>(null);
  const [retypeLocked, setRetypeLocked] = useState(false);
  const [retypeInput, setRetypeInput] = useState('');
  const [retypeState, setRetypeState] = useState<'idle' | 'retry' | 'passed'>('idle');

  const handleCheckGrammar = async () => {
    if (!writeText.trim()) return;
    setChecking(true);
    setRetypeLocked(false);
    setRetypeInput('');
    setRetypeState('idle');
    const res = await analyzeWritingOffline(writeText);
    setGrammarRes(res);
    setChecking(false);
    onRecordWritingRate(res.errorsPer100Words);
  };

  const handleVerifyRetype = async () => {
    if (!retypeInput.trim()) return;
    const check = await analyzeWritingOffline(retypeInput);
    if (check.priorityFixes.length === 0 && check.wordCount >= 4) {
      setRetypeState('passed');
    } else {
      setRetypeState('retry');
    }
  };

  // === 3. SPEAK (3/2/1 Speaking Timer + Pause Test) ===
  const [speakSub, setSpeakSub] = useState<'voice' | 'pause'>('voice');
  const [sprintRound, setSprintRound] = useState<1 | 2 | 3>(1);
  const [roundWpms, setRoundWpms] = useState<{ r1?: number; r2?: number; r3?: number }>({});
  const [promptIdx, setPromptIdx] = useState(0);
  const [audioSnap, setAudioSnap] = useState<LiveAudioSnapshot>(INITIAL_AUDIO);
  const [pauseIdx, setPauseIdx] = useState(0);
  const [pauseStage, setPauseStage] = useState<'ready' | 'breath' | 'go'>('ready');
  const [breathSec, setBreathSec] = useState(2);
  const recorderRef = useRef<AudioCoachRecorder | null>(null);
  const roundTargets = [90, 60, 45];

  useEffect(() => {
    if (activeStudio !== 'speak') {
      recorderRef.current?.stop();
      stopSpeaking();
    }
    return () => {
      recorderRef.current?.dispose();
      stopSpeaking();
    };
  }, [activeStudio]);

  const handleToggleRec = async () => {
    if (!recorderRef.current) {
      recorderRef.current = new AudioCoachRecorder((snap) => setAudioSnap(snap));
    }
    if (audioSnap.isRecording) {
      const snap = recorderRef.current.stop();
      const wpmVal = snap.wpm;
      setRoundWpms((prev) => ({
        ...prev,
        ...(sprintRound === 1
          ? { r1: wpmVal }
          : sprintRound === 2
            ? { r2: wpmVal }
            : { r3: wpmVal }),
      }));
    } else {
      await recorderRef.current.start('en-US');
    }
  };

  // === 4. LISTEN & READ ===
  const activeRl =
    READ_LISTEN_ITEMS.find((r) => r.band === profile.tier) ??
    READ_LISTEN_ITEMS[0];
  const [rlRate, setRlRate] = useState<0.8 | 1.0>(1.0);
  const [tappedWord, setTappedWord] = useState<NgslEntry | null>(null);
  const [rlChoice, setRlChoice] = useState<string | null>(null);

  const glossMap = useMemo(() => {
    const map = new Map<string, NgslEntry>();
    for (const id of activeRl.glossWordIds) {
      const e = NGSL_ENTRIES.find((n) => n.id === id);
      if (e) map.set(e.word.toLowerCase(), e);
    }
    return map;
  }, [activeRl]);

  // === 5. PRESENCE MIRROR ===
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const [camActive, setCamActive] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const [checks, setChecks] = useState<Record<string, boolean>>({
    posture: false,
    eye: false,
    breath: false,
    opening: false,
  });

  const stopCam = () => {
    if (camStreamRef.current) {
      for (const tr of camStreamRef.current.getTracks()) {
        try {
          tr.stop();
        } catch {
          // ignore
        }
      }
      camStreamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setCamActive(false);
  };

  useEffect(() => {
    if (activeStudio !== 'presence') stopCam();
    return () => stopCam();
  }, [activeStudio]);

  const handleToggleCam = async () => {
    if (camActive) {
      stopCam();
      return;
    }
    setCamError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamError('Camera preview unavailable in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      camStreamRef.current = stream;
      setCamActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      });
    } catch {
      setCamError('Camera permission declined. Presence checklist remains active.');
    }
  };

  // === 6. PLAYBOOK & VAULT ===
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const today = getTodayIso();
  const vaultItems = Object.values(state.vault).sort((a, b) => a.box - b.box);

  return (
    <div className="space-y-3">
      {/* Focused Session Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onExitSession}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-white/10 bg-[#111827] px-3 text-xs font-semibold text-slate-200 hover:border-teal-400/40 active:scale-[0.98]"
        >
          <ArrowLeft className="h-4 w-4 text-teal-400" />
          Back to Home
        </button>
        <span className="rounded-full border border-teal-500/35 bg-teal-500/15 px-2.5 py-1 text-[11px] font-bold text-teal-200">
          {getCoachFitBadge(profile)}
        </span>
      </div>

      {/* Compact Studio Switcher inside Session */}
      <div className="no-scrollbar flex gap-1 overflow-x-auto rounded-2xl border border-white/10 bg-[#111827] p-1">
        {STUDIO_PILLS.map((st) => (
          <button
            key={st.id}
            type="button"
            onClick={() => onStudioChange(st.id)}
            className={`min-h-[40px] shrink-0 rounded-xl px-3 text-xs font-semibold transition active:scale-[0.98] ${
              activeStudio === st.id
                ? 'bg-teal-500 text-slate-950'
                : 'text-slate-300 hover:bg-white/5'
            }`}
          >
            {st.label}
          </button>
        ))}
      </div>

      {/* 1. SPELL (CCC) */}
      {activeStudio === 'spell' && (
        <section className="space-y-3 rounded-2xl border border-white/10 bg-[#111827] p-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-100">
                Cover-Copy-Compare Spelling
              </h2>
              {showHi && (
                <p className="text-xs text-slate-400">
                  शब्द देखें → छिपाएँ → बिना देखे लिखें।
                </p>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <span className="tabular-nums rounded-lg border border-white/10 bg-slate-950/60 px-2 py-1 text-[11px] text-amber-300">
                Peeks: {peeks}
              </span>
              <button
                type="button"
                onClick={() => {
                  setCccIdx((i) => i + 1);
                  setCccPhase('study');
                  setCccInput('');
                  setPeeks(0);
                }}
                aria-label="Next word"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-slate-300"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              speakText(word.word, {
                lang: 'en-US',
                rate: profile.tier === 1 ? 0.85 : 1.0,
                muted: state.muted,
              })
            }
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-teal-500/35 bg-teal-500/10 text-xs font-semibold text-teal-200"
          >
            <Volume2 className="h-4 w-4" />
            Hear Word
          </button>

          {cccPhase === 'study' || peeking ? (
            <div className="space-y-2 rounded-xl border border-white/10 bg-slate-950/75 p-4 text-center">
              <span className="inline-block rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
                {word.patternTag}
              </span>
              <div className="text-2xl font-bold text-white">{word.word}</div>
              <p className="text-xs text-slate-300">
                {word.meaningEn}
                {showHi ? ` • ${word.hindiHint}` : ''}
              </p>
              <p className="text-xs text-teal-300">{word.patternTipEn}</p>
              {showHi && (
                <p className="text-xs text-amber-200/90">{word.patternTipHi}</p>
              )}
              {cccPhase === 'study' && (
                <button
                  type="button"
                  onClick={() => setCccPhase('covered')}
                  className="mt-2 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-teal-500 text-sm font-bold text-slate-950"
                >
                  <EyeOff className="h-4 w-4" />
                  Cover &amp; Spell From Memory
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2.5 rounded-xl border border-white/10 bg-slate-950/60 p-3.5">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                <span className="truncate">
                  {word.meaningEn}
                  {showHi ? ` (${word.hindiHint})` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPeeks((p) => p + 1);
                    setPeeking(true);
                    setTimeout(() => setPeeking(false), 2000);
                  }}
                  className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 text-xs font-semibold text-amber-200"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Peek
                </button>
              </div>
              <input
                type="text"
                value={cccInput}
                onChange={(e) => {
                  setCccInput(e.target.value);
                  if (cccPhase === 'diff') setCccPhase('covered');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleCheckCcc();
                  }
                }}
                placeholder="Type from memory…"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                className="min-h-[48px] w-full rounded-xl border border-white/15 bg-[#111827] px-3.5 text-base text-white focus:border-teal-400 focus:outline-none"
              />
              {cccPhase === 'diff' && (
                <div className="space-y-1 rounded-xl border border-amber-500/35 bg-amber-950/25 p-2.5 font-mono text-xs">
                  <div className="text-rose-300">You: {cccInput}</div>
                  <div className="text-teal-300">Target: {word.word}</div>
                </div>
              )}
              {cccPhase === 'passed' ? (
                <div className="space-y-2 rounded-xl border border-teal-500/40 bg-teal-950/30 p-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-teal-200">
                    <CheckCircle2 className="h-4 w-4 text-teal-400" />
                    Clean Pass! Promoted in Fix Vault.
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCccIdx((i) => i + 1);
                      setCccPhase('study');
                      setCccInput('');
                      setPeeks(0);
                    }}
                    className="min-h-[44px] w-full rounded-xl bg-teal-500 text-xs font-bold text-slate-950"
                  >
                    Next Word
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleCheckCcc}
                  className="min-h-[48px] w-full rounded-xl bg-teal-500 text-sm font-bold text-slate-950"
                >
                  Check Spelling
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {/* 2. WRITE (SRSD + harper.js) */}
      {activeStudio === 'write' && (
        <section className="space-y-3 rounded-2xl border border-white/10 bg-[#111827] p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-100">
              Guided Writing (harper.js Offline)
            </h2>
            <span className="rounded-full border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
              {profile.tier === 1
                ? 'Purpose → Detail → Ask'
                : profile.tier === 2
                  ? 'Model + Mnemonic'
                  : 'Independent'}
            </span>
          </div>

          {!retypeLocked ? (
            <>
              <textarea
                rows={3}
                value={writeText}
                onChange={(e) => setWriteText(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-slate-950/70 p-3 text-base text-slate-100 focus:border-teal-400 focus:outline-none"
              />
              <button
                type="button"
                disabled={checking || !writeText.trim()}
                onClick={handleCheckGrammar}
                className="min-h-[48px] w-full rounded-xl bg-teal-500 text-sm font-bold text-slate-950 disabled:opacity-50"
              >
                {checking
                  ? 'Checking With harper.js…'
                  : 'Check Writing (Max 2 Priority Fixes)'}
              </button>

              {grammarRes && (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>
                      Engine:{' '}
                      <strong className="text-teal-300">
                        {grammarRes.engine === 'harper'
                          ? 'harper.js Offline WASM'
                          : 'Local Fallback'}
                      </strong>
                    </span>
                    <span className="tabular-nums text-amber-300">
                      {grammarRes.errorsPer100Words} err/100w
                    </span>
                  </div>
                  {grammarRes.priorityFixes.length === 0 ? (
                    <p className="rounded-xl border border-teal-500/40 bg-teal-950/30 p-3 text-xs font-semibold text-teal-200">
                      Clean draft — zero priority errors detected!
                    </p>
                  ) : (
                    <>
                      {grammarRes.priorityFixes.map((fix, i) => (
                        <div
                          key={fix.id}
                          className="space-y-1 rounded-xl border border-amber-500/35 bg-slate-950/75 p-3 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-amber-300">
                              Fix {i + 1} • {fix.tag}
                            </span>
                            <span>
                              <span className="text-rose-300 line-through">
                                {fix.original}
                              </span>{' '}
                              →{' '}
                              <span className="font-semibold text-teal-300">
                                {fix.suggestion}
                              </span>
                            </span>
                          </div>
                          <p className="text-slate-200">{fix.bridgeEn}</p>
                          {showHi && (
                            <p className="text-amber-200/90">{fix.bridgeHi}</p>
                          )}
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          setRetypeLocked(true);
                          setRetypeInput('');
                          setRetypeState('idle');
                        }}
                        className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 text-sm font-bold text-slate-950"
                      >
                        <Lock className="h-4 w-4" />
                        Cover Fixes &amp; Re-Type Clean From Memory
                      </button>
                    </>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-2.5 rounded-xl border border-teal-500/35 bg-slate-950/70 p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-teal-300">
                  Re-Type Clean From Memory
                </span>
                <button
                  type="button"
                  onClick={() => setRetypeLocked(false)}
                  className="text-slate-400 underline"
                >
                  Show Fixes
                </button>
              </div>
              <textarea
                rows={3}
                value={retypeInput}
                onChange={(e) => setRetypeInput(e.target.value)}
                placeholder="Type the clean version from memory…"
                className="w-full rounded-xl border border-white/15 bg-[#111827] p-3 text-base text-white focus:border-teal-400 focus:outline-none"
              />
              {retypeState === 'passed' ? (
                <div className="flex items-center gap-2 rounded-xl border border-teal-500/40 bg-teal-950/35 p-3 text-xs font-bold text-teal-200">
                  <CheckCircle2 className="h-4 w-4 text-teal-400" />
                  Mastery Locked!
                </div>
              ) : (
                <>
                  {retypeState === 'retry' && (
                    <p className="text-xs text-amber-300">
                      Almost there — check verb form and spelling once more!
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={handleVerifyRetype}
                    className="min-h-[48px] w-full rounded-xl bg-teal-500 text-sm font-bold text-slate-950"
                  >
                    Verify Clean Re-Type
                  </button>
                </>
              )}
            </div>
          )}
        </section>
      )}

      {/* 3. SPEAK */}
      {activeStudio === 'speak' && (
        <div className="space-y-3">
          <div className="flex items-start gap-2 rounded-xl border border-teal-500/25 bg-teal-950/20 p-2.5 text-[11px] text-teal-100">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-400" />
            <span>
              Zero-Shame Accent Protection: browser audio measures pacing &amp;
              self-playback only — never punitive accent scoring.
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSpeakSub('voice')}
              className={`min-h-[42px] rounded-xl border text-xs font-semibold ${
                speakSub === 'voice'
                  ? 'border-teal-400/50 bg-teal-500/15 text-teal-200'
                  : 'border-white/10 bg-[#111827] text-slate-400'
              }`}
            >
              3/2/1 Speaking Timer
            </button>
            <button
              type="button"
              onClick={() => setSpeakSub('pause')}
              className={`min-h-[42px] rounded-xl border text-xs font-semibold ${
                speakSub === 'pause'
                  ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                  : 'border-white/10 bg-[#111827] text-slate-400'
              }`}
            >
              The Pause Test (2s)
            </button>
          </div>

          {speakSub === 'pause' ? (
            <section className="space-y-3 rounded-2xl border border-amber-500/30 bg-[#111827] p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <PauseCircle className="h-4 w-4 text-amber-400" />
                  <h2 className="text-sm font-bold text-slate-100">
                    The Pause Test (2s Breath)
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPauseIdx((i) => i + 1);
                    setPauseStage('ready');
                  }}
                  className="text-xs text-slate-400"
                >
                  Next
                </button>
              </div>
              <p className="rounded-xl border border-white/10 bg-slate-950/70 p-3 text-sm italic text-slate-100">
                {PAUSE_TEST_PROMPTS[pauseIdx % PAUSE_TEST_PROMPTS.length]}
              </p>
              {pauseStage === 'ready' && (
                <button
                  type="button"
                  onClick={() => {
                    setPauseStage('breath');
                    setBreathSec(2);
                    setTimeout(() => setBreathSec(1), 1000);
                    setTimeout(() => setPauseStage('go'), 2000);
                  }}
                  className="min-h-[48px] w-full rounded-xl bg-amber-500 text-sm font-bold text-slate-950"
                >
                  Take Calm 2-Second Breath
                </button>
              )}
              {pauseStage === 'breath' && (
                <div className="rounded-xl border border-teal-500/35 bg-teal-950/30 p-4 text-center">
                  <div className="tabular-nums text-3xl font-bold text-teal-300">
                    {breathSec}s
                  </div>
                  <p className="text-xs text-slate-300">
                    Inhale slowly… relax shoulders… do not rush.
                  </p>
                </div>
              )}
              {pauseStage === 'go' && (
                <p className="rounded-xl border border-teal-500/35 bg-teal-950/25 p-3 text-center text-sm font-semibold text-teal-200">
                  Now answer calmly in 2 concise sentences.
                </p>
              )}
            </section>
          ) : (
            <section className="space-y-3 rounded-2xl border border-white/10 bg-[#111827] p-4">
              {/* 3/2/1 Round Selector */}
              <div className="grid grid-cols-3 gap-2">
                {([1, 2, 3] as const).map((r) => {
                  const val = r === 1 ? roundWpms.r1 : r === 2 ? roundWpms.r2 : roundWpms.r3;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setSprintRound(r)}
                      className={`rounded-xl border p-2 text-center ${
                        sprintRound === r
                          ? 'border-teal-400 bg-teal-500/15'
                          : 'border-white/10 bg-slate-950/60'
                      }`}
                    >
                      <div className="tabular-nums text-[11px] text-slate-300">
                        R{r} ({roundTargets[r - 1]}s)
                      </div>
                      <div className="tabular-nums text-xs font-bold text-teal-300">
                        {val ? `${val} WPM` : '—'}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-start justify-between gap-2 rounded-xl border border-white/10 bg-slate-950/65 p-3">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-slate-100">
                    {SPEAKING_PROMPTS[promptIdx % SPEAKING_PROMPTS.length].en}
                  </p>
                  {showHi && (
                    <p className="text-xs text-slate-400">
                      {SPEAKING_PROMPTS[promptIdx % SPEAKING_PROMPTS.length].hi}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setPromptIdx((i) => i + 1)}
                  aria-label="New prompt"
                  className="shrink-0 text-slate-400"
                >
                  <RefreshCw className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl border border-white/10 bg-slate-950/60 p-2">
                  <div className="text-[10px] text-slate-400">Time</div>
                  <div className="tabular-nums text-sm font-bold text-slate-100">
                    {audioSnap.durationSec}s
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-950/60 p-2">
                  <div className="text-[10px] text-slate-400">Pace</div>
                  <div className="tabular-nums text-sm font-bold text-teal-300">
                    {audioSnap.wpm} WPM
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-950/60 p-2">
                  <div className="text-[10px] text-slate-400">Fillers</div>
                  <div className="tabular-nums text-sm font-bold text-amber-300">
                    {audioSnap.fillerCount}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleToggleRec}
                className={`flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl text-sm font-bold ${
                  audioSnap.isRecording
                    ? 'bg-rose-500 text-white'
                    : 'bg-teal-500 text-slate-950'
                }`}
              >
                {audioSnap.isRecording ? (
                  <>
                    <Square className="h-4 w-4 fill-current" />
                    Stop Recording
                  </>
                ) : (
                  <>
                    <Mic className="h-4 w-4" />
                    Start Speaking
                  </>
                )}
              </button>

              {audioSnap.error && (
                <p className="text-xs text-amber-300">{audioSnap.error}</p>
              )}
              {audioSnap.audioUrl && !audioSnap.isRecording && (
                <audio controls src={audioSnap.audioUrl} className="h-10 w-full" />
              )}
            </section>
          )}
        </div>
      )}

      {/* 4. LISTEN & READ */}
      {activeStudio === 'listen' && (
        <section className="space-y-3 rounded-2xl border border-white/10 bg-[#111827] p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-[11px] font-semibold text-amber-300">
                {activeRl.context}
              </span>
              <h2 className="text-sm font-bold text-slate-50">
                {activeRl.title}
              </h2>
            </div>
            <div className="flex items-center gap-1">
              {([0.8, 1.0] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRlRate(r)}
                  className={`tabular-nums min-h-[34px] rounded-lg border px-2 text-xs font-bold ${
                    rlRate === r
                      ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                      : 'border-white/10 bg-slate-950/60 text-slate-400'
                  }`}
                >
                  {r}×
                </button>
              ))}
              <button
                type="button"
                onClick={() =>
                  speakText(activeRl.text, {
                    lang: 'en-US',
                    rate: rlRate,
                    muted: state.muted,
                  })
                }
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-teal-500 px-2.5 text-xs font-bold text-slate-950"
              >
                <Headphones className="h-3.5 w-3.5" />
                Listen
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-slate-950/70 p-3 text-sm leading-loose text-slate-100">
            {activeRl.text.split(/(\s+)/).map((tok, idx) => {
              const clean = tok.replace(/[^a-zA-Z]/g, '').toLowerCase();
              const hit = glossMap.get(clean);
              if (!hit) return <React.Fragment key={idx}>{tok}</React.Fragment>;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setTappedWord(hit)}
                  className="mx-0.5 inline rounded border border-teal-400/40 bg-teal-500/15 px-1.5 py-0.5 font-semibold text-teal-200 underline decoration-dotted"
                >
                  {tok}
                </button>
              );
            })}
          </div>

          {tappedWord && (
            <div className="space-y-1 rounded-xl border border-teal-500/40 bg-teal-950/30 p-3 text-xs">
              <strong className="text-sm text-teal-200">{tappedWord.word}</strong>
              <p className="text-slate-200">{tappedWord.meaningEn}</p>
              {showHi && (
                <p className="text-amber-200">हिंदी: {tappedWord.hindiHint}</p>
              )}
            </div>
          )}

          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-200">
              {activeRl.questionEn}
            </p>
            {showHi && (
              <p className="text-xs text-slate-400">{activeRl.questionHi}</p>
            )}
            {activeRl.options.map((opt) => {
              const show = rlChoice !== null;
              let cls = 'border-white/10 bg-slate-950/60';
              if (show && opt.isCorrect) cls = 'border-teal-400 bg-teal-950/35';
              else if (show && rlChoice === opt.id && !opt.isCorrect)
                cls = 'border-amber-400 bg-amber-950/35';
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={show}
                  onClick={() => setRlChoice(opt.id)}
                  className={`min-h-[48px] w-full rounded-xl border p-3 text-left text-xs text-slate-100 ${cls}`}
                >
                  {opt.label}
                </button>
              );
            })}
            {rlChoice && (
              <div className="rounded-xl border border-white/10 bg-slate-950/80 p-2.5 text-xs text-slate-300">
                <p>
                  {activeRl.options.find((o) => o.id === rlChoice)?.explanationEn}
                </p>
                {showHi && (
                  <p className="mt-1 text-amber-200/90">
                    {
                      activeRl.options.find((o) => o.id === rlChoice)
                        ?.explanationHi
                    }
                  </p>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 5. PRESENCE */}
      {activeStudio === 'presence' && (
        <section className="space-y-3 rounded-2xl border border-white/10 bg-[#111827] p-4">
          <h2 className="text-sm font-bold text-slate-100">
            Privacy-First Camera Mirror
          </h2>
          <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-slate-950">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`h-full w-full -scale-x-100 object-cover ${
                camActive ? 'block' : 'hidden'
              }`}
            />
            {!camActive && (
              <div className="flex flex-col items-center gap-1.5 px-4 text-center">
                <Camera className="h-7 w-7 text-slate-500" />
                <p className="text-xs text-slate-400">
                  100% local mirror — check calm posture and steady eye-line.
                </p>
              </div>
            )}
          </div>
          {camError && <p className="text-xs text-amber-300">{camError}</p>}
          <button
            type="button"
            onClick={handleToggleCam}
            className={`inline-flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-xl text-xs font-bold ${
              camActive
                ? 'border border-rose-500/40 bg-rose-500/15 text-rose-200'
                : 'bg-teal-500 text-slate-950'
            }`}
          >
            {camActive ? <CameraOff className="h-4 w-4" /> : <Camera className="h-4 w-4" />}
            {camActive ? 'Stop Mirror' : 'Start Mirror'}
          </button>
          <div className="space-y-1.5">
            {(
              [
                ['posture', 'Grounded Posture: Spine tall, shoulders relaxed'],
                ['eye', 'Steady Eye-Contact: Look at lens on key points'],
                ['breath', 'Breathing Reset: Slow exhale before speaking'],
                ['opening', 'Steady Opening: Clear 1st line, zero rushed filler'],
              ] as const
            ).map(([k, label]) => {
              const on = !!checks[k];
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setChecks((p) => ({ ...p, [k]: !p[k] }))}
                  className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs ${
                    on
                      ? 'border-teal-500/50 bg-teal-500/10 text-teal-100'
                      : 'border-white/10 bg-slate-950/60 text-slate-300'
                  }`}
                >
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                      on ? 'border-teal-400 bg-teal-500 text-slate-950' : 'border-slate-600'
                    }`}
                  >
                    {on && <Check className="h-3 w-3" />}
                  </span>
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 6. PLAYBOOK & VAULT */}
      {activeStudio === 'playbook' && (
        <div className="space-y-3">
          <MiniCrosswordCard vaultItems={vaultItems} showHindi={showHi} />

          <section className="space-y-2.5 rounded-2xl border border-white/10 bg-[#111827] p-3.5">
            <h2 className="text-sm font-bold text-slate-100">
              Personal Fix Vault ({vaultItems.length})
            </h2>
            {vaultItems.map((item) => (
              <div
                key={item.id}
                className="space-y-1.5 rounded-xl border border-white/10 bg-slate-950/65 p-3 text-xs"
              >
                <div className="flex items-center justify-between">
                  <strong className="text-sm text-teal-200">{item.text}</strong>
                  <span className="tabular-nums text-amber-300">
                    Box {item.box}/4{item.nextReviewDate <= today ? ' • Due' : ''}
                  </span>
                </div>
                {showHi && item.hindiHint && (
                  <p className="text-amber-200/90">हिंदी: {item.hindiHint}</p>
                )}
                {item.note && <p className="text-slate-400">{item.note}</p>}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onReviewVault(item.id, 'got-it')}
                    className="min-h-[38px] rounded-lg border border-teal-500/35 bg-teal-500/10 font-semibold text-teal-200"
                  >
                    Got It
                  </button>
                  <button
                    type="button"
                    onClick={() => onReviewVault(item.id, 'again')}
                    className="min-h-[38px] rounded-lg border border-white/10 bg-slate-900 text-slate-300"
                  >
                    Practice Again
                  </button>
                </div>
              </div>
            ))}
          </section>

          <section className="space-y-2.5 rounded-2xl border border-white/10 bg-[#111827] p-3.5">
            <h2 className="text-sm font-bold text-slate-100">
              Recall-First Scripts
            </h2>
            {PRINCIPLE_CARDS.map((card) => {
              const open = !!revealedIds[card.id];
              return (
                <article
                  key={card.id}
                  className="space-y-2 rounded-xl border border-white/10 bg-slate-950/65 p-3 text-xs"
                >
                  <div className="font-bold text-slate-100">{card.title}</div>
                  <p className="text-slate-300">{card.situation}</p>
                  {!open ? (
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedIds((p) => ({ ...p, [card.id]: true }))
                      }
                      className="min-h-[42px] w-full rounded-xl bg-teal-500 font-bold text-slate-950"
                    >
                      Reveal Script
                    </button>
                  ) : (
                    <div className="space-y-1.5">
                      <p className="text-rose-300">Not That: &ldquo;{card.notThat}&rdquo;</p>
                      <p className="text-teal-200">Say This: &ldquo;{card.sayThis}&rdquo;</p>
                      {showHi && (
                        <p className="text-amber-200">{card.hindiBridge}</p>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        </div>
      )}
    </div>
  );
};
