import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Eye,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { VaultEntry } from '../types';
import { getTodayIso, LEITNER_DAYS } from '../services/storageService';

interface VaultTabProps {
  vault: Record<string, VaultEntry>;
  onGradeRecall: (id: string, outcome: 'locked' | 'again') => void;
  onRemoveEntry: (id: string) => void;
  onAddManualEntry: (entry: {
    source: 'draft';
    label: string;
    promptContext: string;
    savedLine: string;
    principle?: string;
  }) => void;
}

export const VaultTab: React.FC<VaultTabProps> = ({
  vault,
  onGradeRecall,
  onRemoveEntry,
  onAddManualEntry,
}) => {
  const [viewMode, setViewMode] = useState<'recall' | 'library'>('recall');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [addingManual, setAddingManual] = useState(false);
  const [manualContext, setManualContext] = useState('');
  const [manualLine, setManualLine] = useState('');
  const [manualPrinciple, setManualPrinciple] = useState('');

  const today = getTodayIso();

  const allEntries = useMemo(
    () =>
      Object.values(vault).sort((a, b) =>
        a.nextReviewDate.localeCompare(b.nextReviewDate)
      ),
    [vault]
  );

  const dueEntries = useMemo(
    () => allEntries.filter((e) => e.nextReviewDate <= today),
    [allEntries, today]
  );

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore
    }
  };

  const handleCreateManual = () => {
    if (!manualLine.trim()) return;
    onAddManualEntry({
      source: 'draft',
      label: 'Custom Playbook Line',
      promptContext:
        manualContext.trim() || 'High-stakes moment to recall under pressure',
      savedLine: manualLine.trim(),
      principle: manualPrinciple.trim() || undefined,
    });
    setManualContext('');
    setManualLine('');
    setManualPrinciple('');
    setAddingManual(false);
  };

  return (
    <div className="space-y-3">
      {/* Mode Switcher + Add Line */}
      <div className="flex items-center justify-between gap-2">
        <div className="grid flex-1 grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-[#111827] p-1">
          <button
            type="button"
            onClick={() => setViewMode('recall')}
            className={`tabular-nums min-h-[38px] rounded-lg text-xs font-bold transition ${
              viewMode === 'recall'
                ? 'bg-teal-500 text-slate-950'
                : 'text-slate-300'
            }`}
          >
            Quick Recall ({dueEntries.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('library')}
            className={`tabular-nums min-h-[38px] rounded-lg text-xs font-bold transition ${
              viewMode === 'library'
                ? 'bg-teal-500 text-slate-950'
                : 'text-slate-300'
            }`}
          >
            All Playbook ({allEntries.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => setAddingManual((a) => !a)}
          aria-label="Add custom line to Vault"
          className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#111827] text-teal-400 hover:border-teal-400/40 active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      {/* Optional Manual Add Drawer */}
      {addingManual && (
        <section className="space-y-2.5 rounded-2xl border border-teal-500/35 bg-[#111827] p-3.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-teal-300">
            Save Custom Line to Playbook
          </h2>
          <input
            type="text"
            value={manualContext}
            onChange={(e) => setManualContext(e.target.value)}
            placeholder="Situation / trigger (e.g., When asked to discount fees)"
            className="min-h-[46px] w-full rounded-xl border border-white/10 bg-slate-950/70 px-3 text-base text-slate-100 focus:border-teal-400 focus:outline-none"
          />
          <textarea
            rows={2}
            value={manualLine}
            onChange={(e) => setManualLine(e.target.value)}
            placeholder="Exact line you want to recall under pressure…"
            className="w-full rounded-xl border border-white/10 bg-slate-950/70 p-3 text-base text-slate-100 focus:border-teal-400 focus:outline-none"
          />
          <input
            type="text"
            value={manualPrinciple}
            onChange={(e) => setManualPrinciple(e.target.value)}
            placeholder="Optional principle (e.g., Hold the Silence)"
            className="min-h-[44px] w-full rounded-xl border border-white/10 bg-slate-950/70 px-3 text-base text-slate-100 focus:border-teal-400 focus:outline-none"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleCreateManual}
              className="min-h-[44px] flex-1 rounded-xl bg-teal-500 text-xs font-bold text-slate-950"
            >
              Save to Vault
            </button>
            <button
              type="button"
              onClick={() => setAddingManual(false)}
              className="min-h-[44px] rounded-xl border border-white/10 px-4 text-xs text-slate-300"
            >
              Cancel
            </button>
          </div>
        </section>
      )}

      {/* QUICK RECALL MODE */}
      {viewMode === 'recall' && (
        <div className="space-y-3">
          {dueEntries.length === 0 ? (
            <section className="space-y-2 rounded-2xl border border-white/10 bg-[#111827] p-5 text-center">
              <CheckCircle2 className="mx-auto h-7 w-7 text-teal-400" />
              <h2 className="text-sm font-bold text-white">
                All Due Lines Locked In
              </h2>
              <p className="text-xs leading-relaxed text-slate-400">
                Your Leitner review queue is clear for today. Save sharp lines
                from Draft, Speak, or Pushback — or switch to All Playbook to
                browse anytime.
              </p>
            </section>
          ) : (
            dueEntries.map((entry) => {
              const revealed = Boolean(revealedIds[entry.id]);
              return (
                <article
                  key={entry.id}
                  className="space-y-3 rounded-2xl border border-white/10 bg-[#111827] p-4"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-bold uppercase tracking-wider text-teal-300">
                      {entry.label}
                    </span>
                    <span className="tabular-nums rounded-full border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 font-bold text-amber-200">
                      Box {entry.box}/4 • {LEITNER_DAYS[entry.box]}d
                    </span>
                  </div>

                  <div className="rounded-xl border border-white/5 bg-slate-950/60 p-3">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Situation / Trigger
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-200">
                      {entry.promptContext || 'Recall your calibrated line aloud.'}
                    </p>
                  </div>

                  {!revealed ? (
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedIds((prev) => ({ ...prev, [entry.id]: true }))
                      }
                      className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-teal-400/40 bg-teal-500/15 px-4 text-xs font-bold text-teal-100 transition hover:bg-teal-500/25 active:scale-[0.98]"
                    >
                      <Eye className="h-4 w-4 text-teal-400" />
                      Say Aloud First → Reveal Line
                    </button>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="rounded-xl border border-teal-500/35 bg-slate-950/80 p-3.5">
                        <p className="text-sm font-medium leading-relaxed text-slate-50">
                          {entry.savedLine}
                        </p>
                        {entry.principle && (
                          <p className="mt-2 text-[11px] font-semibold text-amber-300">
                            Principle: {entry.principle}
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setRevealedIds((prev) => ({
                              ...prev,
                              [entry.id]: false,
                            }));
                            onGradeRecall(entry.id, 'locked');
                          }}
                          className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-teal-500 px-3 text-xs font-bold text-slate-950 active:scale-[0.98]"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Locked In (
                          {LEITNER_DAYS[Math.min(4, entry.box + 1) as 1 | 2 | 3 | 4]}
                          d)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRevealedIds((prev) => ({
                              ...prev,
                              [entry.id]: false,
                            }));
                            onGradeRecall(entry.id, 'again');
                          }}
                          className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-slate-950/70 px-3 text-xs font-semibold text-slate-200 active:scale-[0.98]"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Review Again (1d)
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {/* ALL PLAYBOOK LIBRARY */}
      {viewMode === 'library' && (
        <div className="space-y-2.5">
          {allEntries.length === 0 ? (
            <section className="rounded-2xl border border-white/10 bg-[#111827] p-5 text-center text-xs text-slate-400">
              Your Vault is empty. Save rewrites or counter-lines from Draft,
              Speak, or Pushback.
            </section>
          ) : (
            allEntries.map((entry) => (
              <article
                key={entry.id}
                className="space-y-2 rounded-2xl border border-white/10 bg-[#111827] p-3.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-bold text-teal-300">
                    {entry.label}
                  </span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="tabular-nums rounded-full border border-white/10 bg-slate-950/70 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                      {LEITNER_DAYS[entry.box]}d • Box {entry.box}/4
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(entry.id, entry.savedLine)}
                      aria-label="Copy saved line"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-slate-300 hover:text-white"
                    >
                      {copiedId === entry.id ? (
                        <Check className="h-3.5 w-3.5 text-teal-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveEntry(entry.id)}
                      aria-label="Delete saved line"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-slate-400 hover:text-amber-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                {entry.promptContext && (
                  <p className="text-[11px] text-slate-400">
                    Context: {entry.promptContext}
                  </p>
                )}
                <p className="text-sm leading-relaxed text-slate-100">
                  {entry.savedLine}
                </p>
                {entry.principle && (
                  <p className="text-[11px] font-semibold text-amber-300">
                    Principle: {entry.principle}
                  </p>
                )}
              </article>
            ))
          )}
        </div>
      )}
    </div>
  );
};
