import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  GraduationCap,
  KeyRound,
  RefreshCw,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import type { OrateState } from '../types';
import { testGeminiConnection } from '../services/coachService';
import {
  exportProgressJson,
  importHomePackJson,
  importProgressJson,
} from '../services/storageService';
import { CustomDropdown } from './CustomDropdown';
import { StudioCreditBadge } from './StudioCreditBadge';

interface SettingsModalProps {
  open: boolean;
  state: OrateState;
  onClose: () => void;
  onOpenTeacherConsole: () => void;
  onUpdateState: (updater: (prev: OrateState) => OrateState) => void;
  onResetAll: () => void;
}

const MODELS = [
  {
    value: 'gemini-2.5-flash',
    label: 'Gemini 2.5 Flash (Recommended)',
    description: 'Fastest for live roleplay, audio & rewrites',
  },
  {
    value: 'gemini-2.5-pro',
    label: 'Gemini 2.5 Pro',
    description: 'Deepest nuance for Mastery & Strategy',
  },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  state,
  onClose,
  onOpenTeacherConsole,
  onUpdateState,
  onResetAll,
}) => {
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const homePackRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const res = await testGeminiConnection(state.ai);
    setTestResult(res);
    setTesting(false);
    if (res.ok) {
      onUpdateState((prev) => ({
        ...prev,
        ai: { ...prev.ai, lastVerifiedAt: new Date().toISOString() },
      }));
    }
  };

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
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <h2 className="text-base font-bold text-slate-100">
            Settings &amp; Progress
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-white/5 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="stage-scroll flex-1 space-y-4 overflow-y-auto p-4">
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

          <section className="space-y-3 rounded-xl border border-white/10 bg-[#111827] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-amber-400" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Optional BYOK Gemini AI
                </h3>
              </div>
              <span className="shrink-0 whitespace-nowrap rounded-full bg-teal-500/15 px-2 py-0.5 text-[11px] font-medium text-teal-300">
                100% Optional
              </span>
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              harper.js linting, CCC, NGSL glosses, Playbook, and 3/2/1 timers
              work offline with zero key. Add your own Gemini key (stored only
              locally) for live roleplay and custom rewrites.
            </p>
            <input
              type="password"
              value={state.ai.apiKey}
              onChange={(e) => {
                setTestResult(null);
                onUpdateState((prev) => ({
                  ...prev,
                  ai: { ...prev.ai, apiKey: e.target.value, lastVerifiedAt: null },
                }));
              }}
              placeholder="AIza..."
              autoComplete="off"
              className="min-h-[48px] w-full rounded-xl border border-white/10 bg-slate-950/70 px-3.5 text-base text-slate-100 focus:border-teal-400 focus:outline-none"
            />

            <CustomDropdown
              label="Gemini Model"
              value={state.ai.model}
              options={MODELS}
              onChange={(model) =>
                onUpdateState((prev) => ({ ...prev, ai: { ...prev.ai, model } }))
              }
            />

            <div className="flex gap-2">
              <button
                type="button"
                disabled={testing}
                onClick={handleTest}
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-teal-500 px-3 text-sm font-bold text-slate-950 active:scale-[0.98] disabled:opacity-60"
              >
                <RefreshCw className={`h-4 w-4 ${testing ? 'animate-spin' : ''}`} />
                {testing ? 'Testing…' : 'Test Connection'}
              </button>
              {state.ai.apiKey && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateState((prev) => ({
                      ...prev,
                      ai: { ...prev.ai, apiKey: '', lastVerifiedAt: null },
                    }))
                  }
                  className="min-h-[48px] rounded-xl border border-white/10 px-3 text-xs text-slate-300"
                >
                  Clear
                </button>
              )}
            </div>

            {testResult && (
              <div
                className={`flex items-start gap-2 rounded-xl border p-2.5 text-xs ${
                  testResult.ok
                    ? 'border-teal-500/40 bg-teal-500/10 text-teal-200'
                    : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                }`}
              >
                {testResult.ok ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-400" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                )}
                <span>{testResult.message}</span>
              </div>
            )}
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
