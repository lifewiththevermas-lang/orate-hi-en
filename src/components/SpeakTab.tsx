import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookmarkCheck,
  BookmarkPlus,
  Mic,
  Play,
  RefreshCw,
  RotateCcw,
  Shuffle,
  Sparkles,
  Square,
} from 'lucide-react';
import type {
  AiOverrideSettings,
  SpeakCoachResponse,
  SpeakFrameworkId,
  SpeakTimerSec,
} from '../types';
import { SPEAK_FRAMEWORKS } from '../data/scenarios';
import {
  AudioCoachRecorder,
  computeSpeechMetrics,
  type LiveAudioSnapshot,
} from '../services/audioCoachService';
import { runSpeakCoach } from '../services/coachService';

interface SpeakTabProps {
  hindiBridge: boolean;
  aiOverride: AiOverrideSettings;
  onSaveToVault: (entry: {
    source: 'speak';
    label: string;
    promptContext: string;
    savedLine: string;
    principle?: string;
  }) => void;
}

interface AttemptRecord {
  transcript: string;
  durationSec: number;
  wpm: number;
  fillerCount: number;
  audioUrl: string | null;
}

const TIMERS: { sec: SpeakTimerSec; label: string }[] = [
  { sec: 30, label: '30s Pitch' },
  { sec: 60, label: '60s Answer' },
  { sec: 90, label: '90s Brief' },
];

export const SpeakTab: React.FC<SpeakTabProps> = ({
  hindiBridge,
  aiOverride,
  onSaveToVault,
}) => {
  const [frameworkId, setFrameworkId] =
    useState<SpeakFrameworkId>('hook-point-proof');
  const [promptIndex, setPromptIndex] = useState(0);
  const [useCustomTopic, setUseCustomTopic] = useState(false);
  const [customTopic, setCustomTopic] = useState('');
  const [timerSec, setTimerSec] = useState<SpeakTimerSec>(60);

  const [activeAttempt, setActiveAttempt] = useState<1 | 2>(1);
  const [attempt1, setAttempt1] = useState<AttemptRecord>({
    transcript: '',
    durationSec: 0,
    wpm: 0,
    fillerCount: 0,
    audioUrl: null,
  });
  const [attempt2, setAttempt2] = useState<AttemptRecord>({
    transcript: '',
    durationSec: 0,
    wpm: 0,
    fillerCount: 0,
    audioUrl: null,
  });

  const [liveSnap, setLiveSnap] = useState<LiveAudioSnapshot | null>(null);
  const recorderRef = useRef<AudioCoachRecorder | null>(null);
  const activeAttemptRef = useRef<1 | 2>(1);
  activeAttemptRef.current = activeAttempt;

  const audio1ElRef = useRef<HTMLAudioElement | null>(null);
  const audio2ElRef = useRef<HTMLAudioElement | null>(null);
  const [playingPair, setPlayingPair] = useState(false);

  const [debriefLoading, setDebriefLoading] = useState(false);
  const [debriefError, setDebriefError] = useState<string | null>(null);
  const [debrief, setDebrief] = useState<SpeakCoachResponse | null>(null);
  const [savedVault, setSavedVault] = useState(false);

  const framework =
    SPEAK_FRAMEWORKS.find((f) => f.id === frameworkId) ?? SPEAK_FRAMEWORKS[0];
  const activeTopic = useCustomTopic
    ? customTopic.trim() || 'Custom Executive Speaking Topic'
    : framework.prompts[promptIndex % framework.prompts.length];

  // Strict MediaStreamTrack.stop() cleanup on unmount
  useEffect(() => {
    return () => {
      recorderRef.current?.dispose(false);
    };
  }, []);

  const syncSnapshotToAttempt = (snap: LiveAudioSnapshot, which: 1 | 2) => {
    const combined = `${snap.transcript} ${snap.interimTranscript}`.trim();
    const updater = (prev: AttemptRecord): AttemptRecord => {
      const text = combined || prev.transcript;
      const dur = snap.durationSec || prev.durationSec || timerSec;
      const metrics = computeSpeechMetrics(text, dur);
      return {
        transcript: text,
        durationSec: dur,
        wpm: metrics.wpm,
        fillerCount: metrics.fillerCount,
        audioUrl: snap.audioUrl ?? prev.audioUrl,
      };
    };
    if (which === 1) setAttempt1(updater);
    else setAttempt2(updater);
  };

  const handleToggleRecord = async () => {
    if (liveSnap?.isRecording) {
      const finalSnap = recorderRef.current?.stop();
      if (finalSnap) {
        syncSnapshotToAttempt(finalSnap, activeAttemptRef.current);
      }
      setLiveSnap((prev) => (prev ? { ...prev, isRecording: false } : null));
      return;
    }

    const recorder = new AudioCoachRecorder(
      (snap) => {
        setLiveSnap(snap);
        syncSnapshotToAttempt(snap, activeAttemptRef.current);
      },
      (autoStoppedSnap) => {
        setLiveSnap({ ...autoStoppedSnap, isRecording: false });
        syncSnapshotToAttempt(autoStoppedSnap, activeAttemptRef.current);
      }
    );
    recorderRef.current?.dispose(true);
    recorderRef.current = recorder;
    await recorder.start(timerSec, true);
  };

  const currentRecord = activeAttempt === 1 ? attempt1 : attempt2;

  const handleManualTranscriptChange = (val: string) => {
    const dur = currentRecord.durationSec > 0 ? currentRecord.durationSec : timerSec;
    const metrics = computeSpeechMetrics(val, dur);
    const updated: AttemptRecord = {
      ...currentRecord,
      transcript: val,
      durationSec: dur,
      wpm: metrics.wpm,
      fillerCount: metrics.fillerCount,
    };
    if (activeAttempt === 1) setAttempt1(updated);
    else setAttempt2(updated);
  };

  const handleRunDebrief = async () => {
    const target = attempt1.transcript.trim();
    if (!target || debriefLoading) return;
    if (liveSnap?.isRecording) {
      recorderRef.current?.stop();
    }
    setDebriefLoading(true);
    setDebriefError(null);
    setSavedVault(false);
    try {
      const data = await runSpeakCoach({
        text: target,
        framework: framework.id,
        topic: activeTopic,
        wpm: attempt1.wpm,
        fillers: attempt1.fillerCount,
        durationSec: attempt1.durationSec || timerSec,
        hindiBridge,
        aiOverride,
      });
      setDebrief(data);
    } catch (err) {
      setDebriefError(
        err instanceof Error
          ? err.message
          : 'Could not evaluate delivery. Tap Retry.'
      );
    } finally {
      setDebriefLoading(false);
    }
  };

  const handlePlayBackToBack = async () => {
    if (!audio1ElRef.current || !audio2ElRef.current) return;
    setPlayingPair(true);
    const a1 = audio1ElRef.current;
    const a2 = audio2ElRef.current;
    a1.currentTime = 0;
    a2.currentTime = 0;
    a1.onended = () => {
      a1.onended = null;
      void a2.play().catch(() => setPlayingPair(false));
    };
    a2.onended = () => {
      a2.onended = null;
      setPlayingPair(false);
    };
    try {
      await a1.play();
    } catch {
      setPlayingPair(false);
    }
  };

  const handleResetDrill = () => {
    recorderRef.current?.dispose(false);
    if (attempt1.audioUrl) URL.revokeObjectURL(attempt1.audioUrl);
    if (attempt2.audioUrl) URL.revokeObjectURL(attempt2.audioUrl);
    setLiveSnap(null);
    setActiveAttempt(1);
    setAttempt1({
      transcript: '',
      durationSec: 0,
      wpm: 0,
      fillerCount: 0,
      audioUrl: null,
    });
    setAttempt2({
      transcript: '',
      durationSec: 0,
      wpm: 0,
      fillerCount: 0,
      audioUrl: null,
    });
    setDebrief(null);
    setDebriefError(null);
    setSavedVault(false);
  };

  const isRecording = Boolean(liveSnap?.isRecording);
  const displayElapsed = isRecording
    ? liveSnap?.durationSec ?? 0
    : currentRecord.durationSec;
  const remainingSec = Math.max(0, timerSec - displayElapsed);

  return (
    <div className="space-y-3">
      {/* Framework + Timer Selector */}
      <section className="space-y-3 rounded-2xl border border-white/10 bg-[#111827] p-3.5">
        <div className="grid grid-cols-3 gap-1.5">
          {SPEAK_FRAMEWORKS.map((fw) => (
            <button
              key={fw.id}
              type="button"
              disabled={isRecording}
              onClick={() => {
                setFrameworkId(fw.id);
                setPromptIndex(0);
              }}
              className={`min-h-[44px] rounded-xl border px-2 py-1.5 text-xs font-bold transition active:scale-[0.98] ${
                frameworkId === fw.id
                  ? 'border-teal-400 bg-teal-500/15 text-teal-100'
                  : 'border-white/10 bg-slate-950/60 text-slate-300'
              }`}
            >
              {fw.label}
            </button>
          ))}
        </div>

        {/* Live 3-Beat Cue Card */}
        <div className="space-y-1.5 rounded-xl border border-teal-500/25 bg-slate-950/70 p-3">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold uppercase tracking-wider text-teal-300">
              3-Beat Cue Card • {framework.shortTag}
            </span>
            <button
              type="button"
              onClick={() => setUseCustomTopic((c) => !c)}
              className="font-semibold text-amber-300 hover:text-amber-200"
            >
              {useCustomTopic ? 'Use Preset Prompt' : 'Custom Topic'}
            </button>
          </div>
          <ul className="space-y-1 text-xs leading-relaxed text-slate-300">
            {framework.beats.map((beat) => (
              <li key={beat}>{beat}</li>
            ))}
          </ul>
        </div>

        {/* Topic Prompt */}
        {useCustomTopic ? (
          <input
            type="text"
            value={customTopic}
            onChange={(e) => setCustomTopic(e.target.value)}
            placeholder="Enter your real meeting prompt or interview question…"
            className="min-h-[46px] w-full rounded-xl border border-white/10 bg-slate-950/70 px-3 text-base text-slate-100 focus:border-teal-400 focus:outline-none"
          />
        ) : (
          <div className="flex items-start justify-between gap-2 rounded-xl border border-white/10 bg-slate-950/50 p-3">
            <p className="text-xs font-medium leading-relaxed text-slate-100">
              &ldquo;{activeTopic}&rdquo;
            </p>
            <button
              type="button"
              disabled={isRecording}
              onClick={() => setPromptIndex((i) => i + 1)}
              aria-label="Next speaking prompt"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#111827] text-slate-300 hover:text-white"
            >
              <Shuffle className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Timer Modes */}
        <div className="grid grid-cols-3 gap-1.5">
          {TIMERS.map((t) => (
            <button
              key={t.sec}
              type="button"
              disabled={isRecording}
              onClick={() => setTimerSec(t.sec)}
              className={`tabular-nums min-h-[38px] rounded-xl border text-xs font-bold transition active:scale-[0.98] ${
                timerSec === t.sec
                  ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                  : 'border-white/10 bg-slate-950/60 text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </section>

      {/* Attempt 1 vs Attempt 2 Recorder & Strictly 2 Live Metrics */}
      <section className="space-y-3 rounded-2xl border border-white/10 bg-[#111827] p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex rounded-xl border border-white/10 bg-slate-950/70 p-0.5">
            {([1, 2] as const).map((num) => (
              <button
                key={num}
                type="button"
                disabled={isRecording}
                onClick={() => setActiveAttempt(num)}
                className={`min-h-[34px] rounded-lg px-3 text-xs font-bold transition ${
                  activeAttempt === num
                    ? 'bg-teal-500 text-slate-950'
                    : 'text-slate-300'
                }`}
              >
                Attempt {num}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={isRecording}
            onClick={handleResetDrill}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-white/10 px-2.5 text-[11px] font-semibold text-slate-400 hover:text-slate-200"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>

        {/* Strictly 2 Live Metrics (WPM + Fillers) + Timer */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-white/10 bg-slate-950/70 p-2.5 text-center">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Timer
            </div>
            <div className="tabular-nums mt-0.5 text-lg font-extrabold text-slate-100">
              {isRecording ? `${remainingSec}s` : `${displayElapsed || timerSec}s`}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-slate-950/70 p-2.5 text-center">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              WPM
            </div>
            <div className="tabular-nums mt-0.5 text-lg font-extrabold text-teal-300">
              {currentRecord.wpm}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-slate-950/70 p-2.5 text-center">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Fillers
            </div>
            <div className="tabular-nums mt-0.5 text-lg font-extrabold text-amber-300">
              {currentRecord.fillerCount}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggleRecord}
          className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition active:scale-[0.98] ${
            isRecording
              ? 'bg-amber-500 text-slate-950'
              : 'bg-teal-500 text-slate-950 hover:bg-teal-400'
          }`}
        >
          {isRecording ? (
            <>
              <Square className="h-4 w-4 fill-current" />
              Stop Attempt {activeAttempt}
            </>
          ) : (
            <>
              <Mic className="h-4 w-4" />
              Record Attempt {activeAttempt}
            </>
          )}
        </button>

        {liveSnap?.error && (
          <p className="text-xs text-amber-300">{liveSnap.error}</p>
        )}

        {/* Live / Editable Transcript Fallback */}
        <div className="space-y-1">
          <label className="block text-[11px] font-medium text-slate-400">
            Attempt {activeAttempt} Transcript (live STT or type/edit fallback)
          </label>
          <textarea
            rows={3}
            value={currentRecord.transcript}
            onChange={(e) => handleManualTranscriptChange(e.target.value)}
            placeholder="Speak into your mic or type/edit your spoken response here…"
            className="w-full rounded-xl border border-white/10 bg-slate-950/70 p-3 text-base leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
          />
        </div>

        {/* Evaluate Attempt 1 Button */}
        {activeAttempt === 1 && attempt1.transcript.trim() && !isRecording && (
          <button
            type="button"
            disabled={debriefLoading}
            onClick={handleRunDebrief}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-teal-400/50 bg-teal-500/15 px-4 text-xs font-bold text-teal-100 transition hover:bg-teal-500/25 active:scale-[0.98] disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4 text-teal-400" />
            {debriefLoading
              ? 'Evaluating Against Framework…'
              : 'Get AI Delivery Debrief'}
          </button>
        )}
      </section>

      {/* Inline Error Banner + 1-Tap Retry */}
      {debriefError && (
        <section className="flex items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-100">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span className="leading-relaxed">{debriefError}</span>
          </div>
          <button
            type="button"
            onClick={handleRunDebrief}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-xl bg-amber-500 px-3 text-xs font-bold text-slate-950 active:scale-[0.98]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </section>
      )}

      {/* AI Delivery Debrief (Strictly 3 Blocks) */}
      {debrief && (
        <section className="space-y-2.5 rounded-2xl border border-teal-500/35 bg-[#111827] p-4 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-teal-300">
              Attempt 1 Delivery Debrief
            </span>
            <button
              type="button"
              disabled={savedVault}
              onClick={() => {
                onSaveToVault({
                  source: 'speak',
                  label: `${framework.label} Adjustment`,
                  promptContext: activeTopic,
                  savedLine: debrief.concreteAdjustment,
                  principle: debrief.mainLeak,
                });
                setSavedVault(true);
              }}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-white/10 bg-slate-950/70 px-2.5 text-[11px] font-semibold text-slate-200"
            >
              {savedVault ? (
                <>
                  <BookmarkCheck className="h-3.5 w-3.5 text-teal-400" />
                  Saved
                </>
              ) : (
                <>
                  <BookmarkPlus className="h-3.5 w-3.5 text-teal-400" />
                  Save Takeaway
                </>
              )}
            </button>
          </div>

          <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
            <div className="font-bold text-teal-300">Strongest Line</div>
            <p className="mt-0.5 leading-relaxed text-slate-100">
              {debrief.strongestLine}
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
            <div className="font-bold text-amber-300">Main Leak</div>
            <p className="mt-0.5 leading-relaxed text-slate-200">
              {debrief.mainLeak}
            </p>
          </div>

          <div className="rounded-xl border border-teal-500/35 bg-teal-500/10 p-3">
            <div className="font-bold text-teal-200">
              1 Concrete Adjustment for Attempt 2
            </div>
            <p className="mt-0.5 leading-relaxed text-white">
              {debrief.concreteAdjustment}
            </p>
            {hindiBridge && debrief.hindiNote && (
              <p className="mt-1.5 leading-relaxed text-amber-200/90">
                {debrief.hindiNote}
              </p>
            )}
          </div>

          {activeAttempt === 1 && (
            <button
              type="button"
              onClick={() => setActiveAttempt(2)}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-teal-500 px-4 text-xs font-bold text-slate-950 active:scale-[0.98]"
            >
              Apply Adjustment in Attempt 2
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </section>
      )}

      {/* Attempt 1 vs Attempt 2 Side-by-Side Comparison & Playback */}
      {(attempt1.transcript.trim() || attempt1.audioUrl) &&
        (attempt2.transcript.trim() || attempt2.audioUrl) && (
          <section className="space-y-3 rounded-2xl border border-white/10 bg-[#111827] p-3.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-200">
                Attempt 1 vs. Attempt 2 Delta
              </span>
              {attempt1.audioUrl && attempt2.audioUrl && (
                <button
                  type="button"
                  disabled={playingPair}
                  onClick={handlePlayBackToBack}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-teal-500 px-2.5 text-[11px] font-bold text-slate-950"
                >
                  <Play className="h-3.5 w-3.5" />
                  {playingPair ? 'Playing A1 → A2…' : 'Play Back-to-Back'}
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5 rounded-xl border border-white/10 bg-slate-950/70 p-2.5">
                <div className="font-bold text-slate-300">Attempt 1</div>
                <div className="tabular-nums text-slate-200">
                  <strong className="text-teal-300">{attempt1.wpm}</strong> WPM •{' '}
                  <strong className="text-amber-300">
                    {attempt1.fillerCount}
                  </strong>{' '}
                  fillers
                </div>
                {attempt1.audioUrl && (
                  <audio
                    ref={audio1ElRef}
                    src={attempt1.audioUrl}
                    controls
                    className="h-8 w-full"
                  />
                )}
              </div>

              <div className="space-y-1.5 rounded-xl border border-teal-500/35 bg-slate-950/70 p-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-teal-200">Attempt 2</span>
                  <span className="tabular-nums text-[11px] font-bold text-teal-300">
                    {attempt2.fillerCount - attempt1.fillerCount <= 0
                      ? `${attempt2.fillerCount - attempt1.fillerCount} fillers`
                      : `+${attempt2.fillerCount - attempt1.fillerCount} fillers`}
                  </span>
                </div>
                <div className="tabular-nums text-slate-200">
                  <strong className="text-teal-300">{attempt2.wpm}</strong> WPM •{' '}
                  <strong className="text-amber-300">
                    {attempt2.fillerCount}
                  </strong>{' '}
                  fillers
                </div>
                {attempt2.audioUrl && (
                  <audio
                    ref={audio2ElRef}
                    src={attempt2.audioUrl}
                    controls
                    className="h-8 w-full"
                  />
                )}
              </div>
            </div>
          </section>
        )}
    </div>
  );
};
