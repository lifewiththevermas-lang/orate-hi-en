import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookmarkCheck,
  BookmarkPlus,
  Check,
  Copy,
  Mic,
  MicOff,
  RefreshCw,
  RotateCcw,
  Shield,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import type {
  AiOverrideSettings,
  PushbackCategory,
  PushbackCoachResponse,
} from '../types';
import { PUSHBACK_CATEGORIES, PUSHBACK_SCENARIOS } from '../data/scenarios';
import { VoiceDictationController } from '../services/audioCoachService';
import { runPushbackCoach } from '../services/coachService';

interface PushbackTabProps {
  hindiBridge: boolean;
  composurePauseEnabled: boolean;
  aiOverride: AiOverrideSettings;
  onSaveToVault: (entry: {
    source: 'pushback';
    label: string;
    promptContext: string;
    savedLine: string;
    principle?: string;
  }) => void;
}

type ComposureStage = 'prompt' | 'pausing' | 'responding';

export const PushbackTab: React.FC<PushbackTabProps> = ({
  hindiBridge,
  composurePauseEnabled,
  aiOverride,
  onSaveToVault,
}) => {
  const [category, setCategory] = useState<PushbackCategory | 'custom'>('boss');
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [customSituation, setCustomSituation] = useState('');

  const [stage, setStage] = useState<ComposureStage>('prompt');
  const [pauseRemaining, setPauseRemaining] = useState(2);

  const [responseText, setResponseText] = useState('');
  const [interimText, setInterimText] = useState('');
  const [dictating, setDictating] = useState(false);
  const [dictationMsg, setDictationMsg] = useState<string | null>(null);
  const dictationRef = useRef<VoiceDictationController | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [debrief, setDebrief] = useState<PushbackCoachResponse | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [savedKeys, setSavedKeys] = useState<Record<string, boolean>>({});

  useEffect(() => {
    return () => {
      dictationRef.current?.stop();
    };
  }, []);

  // 2-Second Composure Pause timer
  useEffect(() => {
    if (stage !== 'pausing') return;
    if (pauseRemaining <= 0) {
      setStage('responding');
      return;
    }
    const id = window.setTimeout(() => {
      setPauseRemaining((p) => p - 1);
    }, 1000);
    return () => window.clearTimeout(id);
  }, [stage, pauseRemaining]);

  const categoryScenarios = useMemo(
    () =>
      category === 'custom'
        ? []
        : PUSHBACK_SCENARIOS.filter((s) => s.category === category),
    [category]
  );

  const currentScenario =
    categoryScenarios.length > 0
      ? categoryScenarios[scenarioIdx % categoryScenarios.length]
      : null;

  const activePressureLine =
    category === 'custom'
      ? customSituation.trim()
      : currentScenario?.pressureLine ?? '';

  const resetRound = (keepCustomText = true) => {
    dictationRef.current?.stop();
    setDictating(false);
    setInterimText('');
    setResponseText('');
    setDebrief(null);
    setError(null);
    setSavedKeys({});
    setStage('prompt');
    setPauseRemaining(2);
    if (!keepCustomText) setCustomSituation('');
  };

  const handleStartRespond = () => {
    if (category === 'custom' && !customSituation.trim()) return;
    setError(null);
    if (composurePauseEnabled) {
      setPauseRemaining(2);
      setStage('pausing');
    } else {
      setStage('responding');
    }
  };

  const handleToggleDictation = () => {
    setDictationMsg(null);
    if (!dictationRef.current) {
      dictationRef.current = new VoiceDictationController();
    }
    if (dictating) {
      dictationRef.current.stop();
      setDictating(false);
      setInterimText('');
      return;
    }
    dictationRef.current.start(
      (finalChunk, interim) => {
        if (finalChunk) {
          setResponseText((prev) => `${prev} ${finalChunk}`.trim());
        }
        setInterimText(interim);
      },
      (listening, err) => {
        setDictating(listening);
        if (!listening) setInterimText('');
        if (err) setDictationMsg(err);
      }
    );
  };

  const handleSubmitResponse = async () => {
    const clean = `${responseText} ${interimText}`.trim();
    if (!clean || !activePressureLine || loading) return;
    if (dictating) {
      dictationRef.current?.stop();
      setDictating(false);
      setResponseText(clean);
      setInterimText('');
    }
    setLoading(true);
    setError(null);
    try {
      const data = await runPushbackCoach({
        text: clean,
        category:
          category === 'custom'
            ? 'Custom High-Stakes Situation'
            : currentScenario?.categoryLabel ?? 'Executive',
        scenarioPrompt: activePressureLine,
        hindiBridge,
        aiOverride,
      });
      setDebrief(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not run composure debrief. Tap Retry.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCopyLine = async (key: string, line: string) => {
    try {
      await navigator.clipboard.writeText(line);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // ignore
    }
  };

  const handleSaveCounterLine = (
    key: 'calm' | 'firm',
    label: string,
    line: string
  ) => {
    if (!debrief) return;
    onSaveToVault({
      source: 'pushback',
      label: `${currentScenario?.title ?? 'Custom Pushback'} • ${label}`,
      promptContext: activePressureLine,
      savedLine: line,
      principle: debrief.ruleToRemember,
    });
    setSavedKeys((prev) => ({ ...prev, [key]: true }));
  };

  return (
    <div className="space-y-3">
      {/* Category Selector + Scenario Card */}
      <section className="space-y-3 rounded-2xl border border-white/10 bg-[#111827] p-3.5">
        <div className="flex flex-wrap gap-1.5">
          {PUSHBACK_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setCategory(cat.id);
                setScenarioIdx(0);
                resetRound();
              }}
              className={`min-h-[36px] rounded-xl border px-2.5 text-xs font-bold transition active:scale-[0.98] ${
                category === cat.id
                  ? 'border-teal-400 bg-teal-500/15 text-teal-100'
                  : 'border-white/10 bg-slate-950/60 text-slate-300'
              }`}
            >
              {cat.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setCategory('custom');
              resetRound(true);
            }}
            className={`min-h-[36px] rounded-xl border px-2.5 text-xs font-bold transition active:scale-[0.98] ${
              category === 'custom'
                ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                : 'border-white/10 bg-slate-950/60 text-slate-300'
            }`}
          >
            Enter My Own
          </button>
        </div>

        {/* Pressure Prompt */}
        {category === 'custom' ? (
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-300">
              Enter Your High-Pressure Situation or Quote
            </label>
            <textarea
              rows={3}
              value={customSituation}
              onChange={(e) => {
                setCustomSituation(e.target.value);
                if (stage !== 'prompt') resetRound(true);
              }}
              placeholder="e.g., My skip-level asked in front of peers why my team hasn't shipped the Q4 integration yet…"
              className="w-full rounded-xl border border-white/10 bg-slate-950/70 p-3 text-base leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
            />
          </div>
        ) : (
          currentScenario && (
            <div className="space-y-2 rounded-xl border border-white/10 bg-slate-950/70 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  {currentScenario.categoryLabel} • {currentScenario.title}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setScenarioIdx((i) => i + 1);
                    resetRound();
                  }}
                  aria-label="Next scenario"
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/10 bg-[#111827] px-2.5 text-[11px] font-semibold text-slate-300 hover:text-white"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  Next
                </button>
              </div>
              <p className="text-xs text-slate-400">{currentScenario.context}</p>
              <p className="text-sm font-semibold leading-relaxed text-slate-50">
                {currentScenario.pressureLine}
              </p>
            </div>
          )
        )}

        {/* Stage 1: Respond Trigger */}
        {stage === 'prompt' && (
          <button
            type="button"
            disabled={category === 'custom' && !customSituation.trim()}
            onClick={handleStartRespond}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-teal-500 px-4 text-sm font-bold text-slate-950 transition hover:bg-teal-400 active:scale-[0.98] disabled:opacity-50"
          >
            <Shield className="h-4 w-4" />
            Respond
          </button>
        )}

        {/* Stage 2: Mandatory 2-Second Composure Pause */}
        {stage === 'pausing' && (
          <div className="flex flex-col items-center justify-center space-y-1.5 rounded-xl border border-teal-400/40 bg-teal-500/10 py-6 text-center">
            <div className="tabular-nums text-3xl font-extrabold text-teal-300">
              {pauseRemaining}s
            </div>
            <div className="text-sm font-bold text-white">
              Pause. Hold your frame.
            </div>
            <p className="text-xs text-slate-300">
              Exhale before speaking — never rush into defensiveness.
            </p>
          </div>
        )}

        {/* Stage 3: Live Response Input */}
        {stage === 'responding' && (
          <div className="space-y-2.5 border-t border-white/10 pt-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-teal-300">
                Your Live Response
              </span>
              <button
                type="button"
                onClick={handleToggleDictation}
                aria-pressed={dictating}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
                  dictating
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-white/10 bg-slate-950/70 text-slate-200'
                }`}
              >
                {dictating ? (
                  <>
                    <MicOff className="h-3.5 w-3.5 text-amber-400" />
                    Stop Mic
                  </>
                ) : (
                  <>
                    <Mic className="h-3.5 w-3.5 text-teal-400" />
                    Speak Reply
                  </>
                )}
              </button>
            </div>

            <textarea
              rows={3}
              value={
                interimText
                  ? `${responseText} ${interimText}`.trim()
                  : responseText
              }
              onChange={(e) => {
                setResponseText(e.target.value);
                setInterimText('');
              }}
              placeholder="Deliver your actual first-instinct reply…"
              className="w-full rounded-xl border border-white/10 bg-slate-950/70 p-3 text-base leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
            />

            {dictationMsg && (
              <p className="text-xs text-amber-300">{dictationMsg}</p>
            )}

            <button
              type="button"
              disabled={loading || !`${responseText} ${interimText}`.trim()}
              onClick={handleSubmitResponse}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-teal-500 px-4 text-sm font-bold text-slate-950 transition hover:bg-teal-400 active:scale-[0.98] disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              {loading ? 'Reading the Room…' : 'Debrief Composure'}
            </button>
          </div>
        )}
      </section>

      {/* Calm Inline Error Banner + 1-Tap Retry */}
      {error && (
        <section className="flex items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-100">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span className="leading-relaxed">{error}</span>
          </div>
          <button
            type="button"
            onClick={handleSubmitResponse}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-xl bg-amber-500 px-3 text-xs font-bold text-slate-950 active:scale-[0.98]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </section>
      )}

      {/* Chanakya-Style Debrief (Strictly 4 Tight Blocks) + Try Again */}
      {debrief && (
        <section className="space-y-3 rounded-2xl border border-teal-500/35 bg-[#111827] p-4 text-xs">
          {/* 1. Read the Room */}
          <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              1. Read the Room
            </div>
            <p className="mt-1 leading-relaxed text-slate-100">
              {debrief.readTheRoom}
            </p>
          </div>

          {/* 2. Trap Hit / Avoided */}
          <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              2. Trap Hit / Avoided
            </div>
            <p className="mt-1 leading-relaxed text-slate-200">
              {debrief.trapAssessment}
            </p>
          </div>

          {/* 3. 2 Stronger Counter-Lines */}
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-teal-300">
              3. Stronger Counter-Lines
            </div>

            {(
              [
                ['calm', 'Calm & Diplomatic', debrief.calmDiplomaticLine],
                ['firm', 'Firm Boundary', debrief.firmBoundaryLine],
              ] as const
            ).map(([key, label, line]) => (
              <div
                key={key}
                className="space-y-2 rounded-xl border border-white/10 bg-slate-950/75 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-teal-200">{label}</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCopyLine(key, line)}
                      className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-white/10 px-2 text-[11px] text-slate-200"
                    >
                      {copiedKey === key ? (
                        <Check className="h-3 w-3 text-teal-400" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      {copiedKey === key ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      disabled={savedKeys[key]}
                      onClick={() => handleSaveCounterLine(key, label, line)}
                      className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-teal-500/35 bg-teal-500/10 px-2 text-[11px] font-semibold text-teal-200"
                    >
                      {savedKeys[key] ? (
                        <>
                          <BookmarkCheck className="h-3 w-3 text-teal-400" />
                          Saved
                        </>
                      ) : (
                        <>
                          <BookmarkPlus className="h-3 w-3 text-teal-400" />
                          Vault
                        </>
                      )}
                    </button>
                  </div>
                </div>
                <p className="text-sm leading-relaxed text-slate-50">{line}</p>
              </div>
            ))}
          </div>

          {/* 4. 1 Rule to Remember */}
          <div className="space-y-1 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
            <div className="font-bold text-amber-300">
              4. Rule to Remember: {debrief.ruleToRemember}
            </div>
            {hindiBridge && debrief.hindiNote && (
              <p className="leading-relaxed text-amber-100/90">
                {debrief.hindiNote}
              </p>
            )}
          </div>

          {/* Try Again */}
          <button
            type="button"
            onClick={() => {
              setResponseText('');
              setInterimText('');
              setDebrief(null);
              setError(null);
              if (composurePauseEnabled) {
                setPauseRemaining(2);
                setStage('pausing');
              } else {
                setStage('responding');
              }
            }}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-slate-950/80 px-4 text-xs font-bold text-slate-100 transition hover:border-teal-400/50 active:scale-[0.98]"
          >
            <RotateCcw className="h-4 w-4 text-teal-400" />
            Try Again on Same Prompt
          </button>
        </section>
      )}
    </div>
  );
};
