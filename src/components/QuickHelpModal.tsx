import React, { useState } from 'react';
import { Check, Copy, Smartphone, Sparkles, X } from 'lucide-react';
import type { OrateState, QuickPolishResult } from '../types';
import { PRINCIPLE_CARDS } from '../data/principles';
import { polishDraftHindiToEnglish } from '../services/coachService';

interface QuickHelpModalProps {
  open: boolean;
  state: OrateState;
  serverAiConfigured?: boolean;
  onClose: () => void;
}

export const QuickHelpModal: React.FC<QuickHelpModalProps> = ({
  open,
  state,
  serverAiConfigured = false,
  onClose,
}) => {
  const [tab, setTab] = useState<'draft' | 'phrases' | 'install'>('draft');
  const [draft, setDraft] = useState(
    'Hey just wanted to check in again, sorry to bother you, we need the report asap.'
  );
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<QuickPolishResult | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!open) return null;

  const handlePolish = async () => {
    if (!draft.trim() || loading) return;
    setLoading(true);
    const res = await polishDraftHindiToEnglish({
      draft,
      ai: state.ai,
      serverAiConfigured,
    });
    setResult(res);
    setLoading(false);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Quick Draft and Phrase Help"
    >
      <div className="flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0B1120] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <h2 className="text-sm font-bold text-slate-100">
            Quick Draft / Phrase Help
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-white/5"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5 px-4 pt-3">
          <button
            type="button"
            onClick={() => setTab('draft')}
            className={`min-h-[40px] rounded-xl px-1.5 text-xs font-bold ${
              tab === 'draft'
                ? 'bg-teal-500 text-slate-950'
                : 'border border-white/10 bg-[#111827] text-slate-300'
            }`}
          >
            Polish Draft
          </button>
          <button
            type="button"
            onClick={() => setTab('phrases')}
            className={`min-h-[40px] rounded-xl px-1.5 text-xs font-bold ${
              tab === 'phrases'
                ? 'bg-teal-500 text-slate-950'
                : 'border border-white/10 bg-[#111827] text-slate-300'
            }`}
          >
            Ready Phrases
          </button>
          <button
            type="button"
            onClick={() => setTab('install')}
            className={`min-h-[40px] rounded-xl px-1.5 text-xs font-bold ${
              tab === 'install'
                ? 'bg-teal-500 text-slate-950'
                : 'border border-white/10 bg-[#111827] text-slate-300'
            }`}
          >
            Save as App
          </button>
        </div>

        <div className="stage-scroll min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
          {tab === 'draft' ? (
            <>
              <textarea
                rows={3}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Paste any email or message to polish…"
                className="w-full rounded-xl border border-white/10 bg-[#111827] p-3 text-base text-slate-100 focus:border-teal-400 focus:outline-none"
              />
              <button
                type="button"
                disabled={loading || !draft.trim()}
                onClick={handlePolish}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-teal-500 text-sm font-bold text-slate-950 disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" />
                {loading ? 'Polishing…' : 'Polish Into 3 Tones'}
              </button>

              {result && (
                <div className="space-y-2">
                  {(
                    [
                      ['exec', 'Executive Direct', result.executiveDirect],
                      ['warm', 'Warm & Diplomatic', result.warmDiplomatic],
                      ['bound', 'Assertive Boundary', result.assertiveBoundary],
                    ] as const
                  ).map(([id, label, text]) => (
                    <div
                      key={id}
                      className="space-y-1.5 rounded-xl border border-white/10 bg-[#111827] p-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-teal-300">
                          {label}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy(id, text)}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-white/10 px-2 text-xs text-slate-200"
                        >
                          {copiedId === id ? (
                            <Check className="h-3.5 w-3.5 text-teal-400" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          {copiedId === id ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                      <p className="text-xs leading-relaxed text-slate-100">
                        {text}
                      </p>
                    </div>
                  ))}
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-100">
                    <p>{result.chanakyaNoteEn}</p>
                    {state.showHindiBridge && (
                      <p className="mt-1 text-amber-200/90">
                        {result.chanakyaNoteHi}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </>
          ) : tab === 'phrases' ? (
            <div className="space-y-2.5">
              {PRINCIPLE_CARDS.map((card) => (
                <article
                  key={card.id}
                  className="space-y-1.5 rounded-xl border border-white/10 bg-[#111827] p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-teal-300">{card.title}</strong>
                    <button
                      type="button"
                      onClick={() => handleCopy(card.id, card.sayThis)}
                      className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-white/10 px-2 text-[11px] text-slate-200"
                    >
                      {copiedId === card.id ? (
                        <Check className="h-3 w-3 text-teal-400" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      {copiedId === card.id ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <p className="text-slate-100">&ldquo;{card.sayThis}&rdquo;</p>
                  {state.showHindiBridge && (
                    <p className="text-amber-200/90">{card.hindiBridge}</p>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center gap-2 rounded-xl border border-teal-500/30 bg-teal-500/10 p-3 text-teal-100">
                <Smartphone className="h-4 w-4 shrink-0 text-teal-400" />
                <span className="leading-relaxed">
                  Save Orate to your phone Home Screen — opens full-screen &amp; works offline with zero login.
                </span>
              </div>
              <div className="space-y-1.5 rounded-xl border border-white/10 bg-[#111827] p-3">
                <strong className="block text-teal-300">
                  Android (Google Chrome)
                </strong>
                <p className="leading-relaxed text-slate-200">
                  1. Open link in Chrome → tap <strong>⋮</strong> (top right).
                  <br />
                  2. Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                </p>
                {state.showHindiBridge && (
                  <p className="leading-relaxed text-amber-200/90">
                    Chrome में ऊपर ⋮ दबाएँ → Install app / Add to Home screen चुनें।
                  </p>
                )}
              </div>
              <div className="space-y-1.5 rounded-xl border border-white/10 bg-[#111827] p-3">
                <strong className="block text-indigo-300">
                  iPhone / iPad (Safari)
                </strong>
                <p className="leading-relaxed text-slate-200">
                  1. Open link in Safari → tap <strong>Share ↑</strong> (bottom bar).
                  <br />
                  2. Tap <strong>Add to Home Screen</strong> → <strong>Add</strong>.
                </p>
                {state.showHindiBridge && (
                  <p className="leading-relaxed text-amber-200/90">
                    Safari में नीचे Share ↑ दबाएँ → Add to Home Screen चुनें।
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
