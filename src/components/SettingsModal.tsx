import React, { useRef, useState } from 'react';
import {
  Cpu,
  Download,
  GraduationCap,
  RotateCcw,
  Smartphone,
  Upload,
  X,
} from 'lucide-react';
import type { OrateState } from '../types';
import {
  exportProgressJson,
  importHomePackJson,
  importProgressJson,
} from '../services/storageService';
import { StudioCreditBadge } from './StudioCreditBadge';

interface SettingsModalProps {
  open: boolean;
  state: OrateState;
  serverAiConfigured: boolean;
  onClose: () => void;
  onOpenTeacherConsole: () => void;
  onUpdateState: (updater: (prev: OrateState) => OrateState) => void;
  onResetAll: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  state,
  serverAiConfigured,
  onClose,
  onOpenTeacherConsole,
  onUpdateState,
  onResetAll,
}) => {
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const homePackRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const aiActive = serverAiConfigured || Boolean(state.ai.apiKey.trim());

  const handleExport = () => {
    const blob = new Blob([exportProgressJson(state)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `orate-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importProgressJson(text, state.ai.apiKey);
    if (res.ok) {
      onUpdateState(() => res.state);
      setImportMsg('Progress restored cleanly!');
    } else {
      setImportMsg(res.error);
    }
    e.target.value = '';
  };

  const handleImportHomePack = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importHomePackJson(state, text);
    if (res.ok) {
      onUpdateState(() => res.state);
      setImportMsg(res.summary);
    } else {
      setImportMsg(res.error);
    }
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
    >
      <div className="flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0B1120] shadow-2xl">
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-4 py-3">
          <h2 className="text-base font-bold text-slate-100">
            Settings &amp; Progress
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-white/5 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="stage-scroll min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
          <section className="space-y-3 rounded-xl border border-white/10 bg-[#111827] p-3.5">
            <label className="block">
              <span className="mb-1 block text-xs text-slate-400">Your Name</span>
              <input
                type="text"
                value={state.displayName}
                onChange={(e) =>
                  onUpdateState((prev) => ({ ...prev, displayName: e.target.value }))
                }
                className="min-h-[48px] w-full rounded-xl border border-white/10 bg-slate-950/70 px-3.5 text-base text-slate-100 focus:border-teal-400 focus:outline-none"
              />
            </label>

            <button
              type="button"
              onClick={() =>
                onUpdateState((prev) => ({
                  ...prev,
                  showHindiBridge: !prev.showHindiBridge,
                }))
              }
              className="flex min-h-[48px] w-full items-center justify-between rounded-xl border border-white/10 bg-slate-950/60 px-3.5 text-xs font-semibold text-slate-200"
            >
              <span>Hindi Bridge Explanations (हिंदी संकेत)</span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  state.showHindiBridge
                    ? 'bg-teal-500/20 text-teal-300'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {state.showHindiBridge ? 'On' : 'Off'}
              </span>
            </button>
          </section>

          {/* Calm Coaching Engine Status (Zero API Key / Model Controls for Regular Users) */}
          <section className="space-y-2.5 rounded-xl border border-white/10 bg-[#111827] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 shrink-0 text-teal-400" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Coaching Engine
                </h3>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                  aiActive
                    ? 'border-teal-500/40 bg-teal-500/15 text-teal-200'
                    : 'border-amber-500/35 bg-amber-500/10 text-amber-200'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    aiActive ? 'bg-teal-400' : 'bg-amber-400'
                  }`}
                />
                {aiActive ? 'Server AI Active' : 'Local Coach Active'}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              {aiActive
                ? 'Server-managed AI coaching is connected alongside offline harper.js linting, CCC spelling, and Leitner Vault.'
                : 'Running 100% locally on your device — harper.js grammar linting, CCC spelling, NGSL glosses, 3/2/1 speaking timers, and Teacher Console all work offline.'}
            </p>
          </section>

          <section className="space-y-2.5 rounded-xl border border-white/10 bg-[#111827] p-3.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Save &amp; Move Your Progress
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-teal-500/40 bg-teal-500/10 text-xs font-semibold text-teal-200 active:scale-[0.98]"
              >
                <Download className="h-4 w-4" />
                Export JSON
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-slate-900 text-xs font-semibold text-slate-200 active:scale-[0.98]"
              >
                <Upload className="h-4 w-4" />
                Import JSON
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json"
                onChange={handleImport}
                className="hidden"
              />
            </div>
            {importMsg && <p className="text-xs text-teal-300">{importMsg}</p>}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenTeacherConsole();
                }}
                className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-indigo-400/40 bg-indigo-500/15 px-2 text-xs font-semibold text-indigo-200 active:scale-[0.98]"
              >
                <GraduationCap className="h-4 w-4 shrink-0" />
                Teacher Console
              </button>
              <button
                type="button"
                onClick={() => homePackRef.current?.click()}
                className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-slate-900 px-2 text-xs font-semibold text-slate-200 active:scale-[0.98]"
              >
                <Upload className="h-4 w-4 shrink-0 text-teal-400" />
                Import Home Pack
              </button>
              <input
                ref={homePackRef}
                type="file"
                accept="application/json"
                onChange={handleImportHomePack}
                className="hidden"
              />
            </div>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs font-semibold text-amber-200 active:scale-[0.98]"
              >
                <RotateCcw className="h-4 w-4" />
                Start Fresh
              </button>
            ) : (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    handleExport();
                    onResetAll();
                    setConfirmReset(false);
                    onClose();
                  }}
                  className="min-h-[48px] w-full rounded-xl bg-teal-500 px-3 text-xs font-bold text-slate-950 active:scale-[0.98]"
                >
                  Save Copy First &amp; Reset
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onResetAll();
                      setConfirmReset(false);
                      onClose();
                    }}
                    className="min-h-[44px] flex-1 rounded-xl bg-amber-500 text-xs font-bold text-slate-950"
                  >
                    Reset Without Copy
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="min-h-[44px] flex-1 rounded-xl border border-white/10 bg-slate-900 text-xs text-slate-300"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </section>

          <section className="space-y-2 rounded-xl border border-white/10 bg-[#111827] p-3.5 text-xs">
            <div className="flex items-center gap-2">
              <Smartphone className="h-4 w-4 shrink-0 text-teal-400" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Save as App on Phone
              </h3>
            </div>
            <p className="leading-relaxed text-slate-300">
              <strong className="text-teal-300">Android Chrome:</strong> Tap{' '}
              <strong>⋮ → Install app / Add to Home screen</strong>.
            </p>
            <p className="leading-relaxed text-slate-300">
              <strong className="text-indigo-300">iPhone Safari:</strong> Tap{' '}
              <strong>Share ↑ → Add to Home Screen</strong>.
            </p>
            {state.showHindiBridge && (
              <p className="leading-relaxed text-amber-200/90">
                फ़ोन की होम स्क्रीन पर सेव करने के बाद Orate बिना इंटरनेट भी खुलता है।
              </p>
            )}
          </section>

          <section className="space-y-2.5 rounded-xl border border-white/10 bg-[#111827] p-3.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              About Orate
            </h3>
            <StudioCreditBadge variant="about" />
            <p className="text-[11px] leading-relaxed text-slate-400">
              Orate (Hindi → English Edition) is an educational communication &amp;
              confidence trainer — not clinical speech therapy.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};
