import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookmarkCheck,
  BookmarkPlus,
  Check,
  Copy,
  Mic,
  MicOff,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import type {
  AiOverrideSettings,
  DraftCoachResponse,
  DraftStance,
} from '../types';
import { VoiceDictationController } from '../services/audioCoachService';
import { runDraftCoach } from '../services/coachService';

interface DraftTabProps {
  hindiBridge: boolean;
  aiOverride: AiOverrideSettings;
  onSaveToVault: (entry: {
    source: 'draft';
    label: string;
    promptContext: string;
    savedLine: string;
    principle?: string;
  }) => void;
}

const STANCES: { id: DraftStance; label: string; hint: string }[] = [
  {
    id: 'executive-direct',
    label: 'Executive Direct',
    hint: 'Decision first, zero fluff',
  },
  {
    id: 'warm-diplomatic',
    label: 'Warm & Diplomatic',
    hint: 'High trust, calm clarity',
  },
  {
    id: 'firm-boundary',
    label: 'Firm Boundary',
    hint: 'Clean "No", zero defensiveness',
  },
];

const QUICK_DRAFTS: { label: string; text: string }[] = [
  {
    label: 'Delay Notice',
    text: 'Hey sorry to bother you again, I just wanted to say the API integration is taking a bit longer than we thought so Friday might slip to Tuesday if that is okay.',
  },
  {
    label: 'Scope Pushback',
    text: 'Honestly we already have too much on our plate right now and adding the dashboard this week will probably break things unless we move something else.',
  },
  {
    label: 'Comp Counter',
    text: 'Thank you so much for the offer! I am super grateful, I was kind of hoping we could maybe get closer to 145k because of my past experience if possible.',
  },
];

export const DraftTab: React.FC<DraftTabProps> = ({
  hindiBridge,
  aiOverride,
  onSaveToVault,
}) => {
  const [text, setText] = useState('');
  const [interimText, setInterimText] = useState('');
  const [stance, setStance] = useState<DraftStance>('executive-direct');
  const [subtleWit, setSubtleWit] = useState(false);

  const [dictating, setDictating] = useState(false);
  const [dictationMsg, setDictationMsg] = useState<string | null>(null);
  const dictationRef = useRef<VoiceDictationController | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DraftCoachResponse | null>(null);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    return () => {
      dictationRef.current?.stop();
    };
  }, []);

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
          setText((prev) => `${prev} ${finalChunk}`.trim());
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

  const handleSubmit = async () => {
    const clean = `${text} ${interimText}`.trim();
    if (!clean || loading) return;
    if (dictating) {
      dictationRef.current?.stop();
      setDictating(false);
      setText(clean);
      setInterimText('');
    }
    setLoading(true);
    setError(null);
    setSaved(false);
    try {
      const data = await runDraftCoach({
        text: clean,
        stance,
        subtleWit,
        hindiBridge,
        aiOverride,
      });
      setResult(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Coaching request failed. Tap Retry.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!result?.rewrite) return;
    try {
      await navigator.clipboard.writeText(result.rewrite);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // clipboard blocked
    }
  };

  const handleSave = () => {
    if (!result) return;
    const stanceLabel =
      STANCES.find((s) => s.id === stance)?.label ?? 'Calibrated Rewrite';
    onSaveToVault({
      source: 'draft',
      label: `${stanceLabel}${subtleWit ? ' • Subtle Wit' : ''}`,
      promptContext: text.trim().slice(0, 220),
      savedLine: result.rewrite,
      principle: result.ruleApplied,
    });
    setSaved(true);
  };

  return (
    <div className="space-y-3">
      {/* Input Card */}
      <section className="space-y-3 rounded-2xl border border-white/10 bg-[#111827] p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-sm font-bold text-slate-100">
              High-Stakes Framing &amp; Polish
            </h1>
            <p className="text-xs text-slate-400">
              Paste or dictate an email, Slack reply, negotiation message, or interview answer.
            </p>
          </div>
          <button
            type="button"
            onClick={handleToggleDictation}
            aria-pressed={dictating}
            className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition active:scale-[0.98] ${
              dictating
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-white/10 bg-slate-950/70 text-slate-200 hover:border-teal-400/40'
            }`}
          >
            {dictating ? (
              <>
                <MicOff className="h-3.5 w-3.5 text-amber-400" />
                Stop
              </>
            ) : (
              <>
                <Mic className="h-3.5 w-3.5 text-teal-400" />
                Dictate
              </>
            )}
          </button>
        </div>

        {/* Sample quick-fill chips when empty */}
        {!text.trim() && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-500">Try sample:</span>
            {QUICK_DRAFTS.map((sample) => (
              <button
                key={sample.label}
                type="button"
                onClick={() => {
                  setText(sample.text);
                  setError(null);
                }}
                className="rounded-lg border border-white/10 bg-slate-950/60 px-2.5 py-1 text-[11px] font-medium text-slate-300 transition hover:border-teal-400/40 hover:text-white"
              >
                {sample.label}
              </button>
            ))}
          </div>
        )}

        <div className="relative">
          <textarea
            rows={4}
            value={interimText ? `${text} ${interimText}`.trim() : text}
            onChange={(e) => {
              setText(e.target.value);
              setInterimText('');
            }}
            maxLength={4000}
            placeholder="Write what you actually want to say — rough, blunt, or over-explained…"
            className="w-full rounded-xl border border-white/10 bg-slate-950/70 p-3 text-base leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
          />
          <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
            <span className="tabular-nums">{text.length} / 4000</span>
            {text.trim() && (
              <button
                type="button"
                onClick={() => {
                  setText('');
                  setInterimText('');
                  setResult(null);
                  setError(null);
                }}
                className="text-slate-400 hover:text-slate-200"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {dictationMsg && (
          <p className="text-xs text-amber-300">{dictationMsg}</p>
        )}

        {/* Stance Selector */}
        <div className="space-y-2">
          <div className="grid grid-cols-3 gap-1.5">
            {STANCES.map((s) => {
              const active = stance === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStance(s.id)}
                  className={`flex min-h-[46px] flex-col items-center justify-center rounded-xl border px-2 py-1.5 text-center transition active:scale-[0.98] ${
                    active
                      ? 'border-teal-400 bg-teal-500/15 text-teal-100'
                      : 'border-white/10 bg-slate-950/60 text-slate-300 hover:border-white/20'
                  }`}
                >
                  <span className="text-xs font-bold leading-tight">
                    {s.label}
                  </span>
                  <span className="mt-0.5 hidden text-[10px] text-slate-400 sm:block">
                    {s.hint}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Subtle Wit Toggle */}
          <button
            type="button"
            onClick={() => setSubtleWit((w) => !w)}
            aria-pressed={subtleWit}
            className={`flex min-h-[40px] w-full items-center justify-between rounded-xl border px-3 text-xs font-semibold transition active:scale-[0.98] ${
              subtleWit
                ? 'border-amber-400/50 bg-amber-500/15 text-amber-100'
                : 'border-white/10 bg-slate-950/50 text-slate-300'
            }`}
          >
            <span>Add Subtle Wit (defensive, dignified, never cringey)</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                subtleWit
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              {subtleWit ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>

        <button
          type="button"
          disabled={loading || !`${text} ${interimText}`.trim()}
          onClick={handleSubmit}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-teal-500 px-4 text-sm font-bold text-slate-950 transition hover:bg-teal-400 active:scale-[0.98] disabled:opacity-50"
        >
          <Sparkles className="h-4 w-4" />
          {loading ? 'Calibrating Frame…' : 'Reframe & Polish'}
        </button>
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
            onClick={handleSubmit}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-xl bg-amber-500 px-3 text-xs font-bold text-slate-950 active:scale-[0.98]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </section>
      )}

      {/* Calibrated Output */}
      {result && (
        <section className="space-y-3 rounded-2xl border border-teal-500/35 bg-[#111827] p-4">
          {/* 1. Calibrated Rewrite */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-teal-300">
                Calibrated Rewrite
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-teal-500/40 bg-teal-500/15 px-3 text-xs font-bold text-teal-200 active:scale-[0.98]"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-teal-400" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>
            <p className="rounded-xl border border-white/10 bg-slate-950/70 p-3.5 text-sm leading-relaxed text-slate-50">
              {result.rewrite}
            </p>
          </div>

          {/* 2. Structural Critique (1-2 sharp bullets) */}
          {result.structuralCritique?.length > 0 && (
            <div className="space-y-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Structural Critique
              </span>
              <ul className="space-y-1.5 text-xs leading-relaxed text-slate-200">
                {result.structuralCritique.slice(0, 2).map((bullet, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 rounded-xl border border-white/5 bg-slate-950/50 px-3 py-2"
                  >
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-400" />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* 3. Rule Applied (+ Optional 1-Line Hindi Note) */}
          <div className="space-y-1 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs">
            <div className="font-bold text-amber-300">
              Rule Applied: {result.ruleApplied}
            </div>
            {hindiBridge && result.hindiNote && (
              <p className="leading-relaxed text-amber-100/90">
                {result.hindiNote}
              </p>
            )}
          </div>

          {/* 4. 1-Tap Save to Vault */}
          <button
            type="button"
            disabled={saved}
            onClick={handleSave}
            className={`flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border px-4 text-xs font-bold transition active:scale-[0.98] ${
              saved
                ? 'border-teal-500/40 bg-teal-500/15 text-teal-200'
                : 'border-white/15 bg-slate-950/70 text-slate-100 hover:border-teal-400/50'
            }`}
          >
            {saved ? (
              <>
                <BookmarkCheck className="h-4 w-4 text-teal-400" />
                Saved to Vault
              </>
            ) : (
              <>
                <BookmarkPlus className="h-4 w-4 text-teal-400" />
                Save to Vault
              </>
            )}
          </button>
        </section>
      )}
    </div>
  );
};
