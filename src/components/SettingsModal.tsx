import React, { useRef, useState } from 'react';
import {
  Cpu,
  Download,
  RotateCcw,
  Smartphone,
  Upload,
  X,
} from 'lucide-react';
import type { OrateAppState } from '../types';
import { exportBackupJson, importBackupJson } from '../services/storageService';
import { StudioCreditBadge } from './StudioCreditBadge';

interface SettingsModalProps {
  open: boolean;
  state: OrateAppState;
  coachLive: boolean;
  onClose: () => void;
  onUpdateState: (updater: (prev: OrateAppState) => OrateAppState) => void;
  onClearAll: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  state,
  coachLive,
  onClose,
  onUpdateState,
  onClearAll,
}) => {
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const handleExport = () => {
    const blob = new Blob([exportBackupJson(state)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `orate-vault-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importBackupJson(state, text);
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
          <h2 className="text-base font-bold text-slate-100">Settings</h2>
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
          {/* Coaching Preferences */}
          <section className="space-y-2.5 rounded-xl border border-white/10 bg-[#111827] p-3.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Coaching Preferences
            </h3>

            <button
              type="button"
              onClick={() =>
                onUpdateState((prev) => ({
                  ...prev,
                  composurePauseEnabled: !prev.composurePauseEnabled,
                }))
              }
              className="flex min-h-[48px] w-full items-center justify-between rounded-xl border border-white/10 bg-slate-950/60 px-3.5 text-xs font-semibold text-slate-200"
            >
              <span>2-Second Composure Pause (Pushback)</span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  state.composurePauseEnabled
                    ? 'bg-teal-500/20 text-teal-300'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {state.composurePauseEnabled ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                onUpdateState((prev) => ({
                  ...prev,
                  hindiBridge: !prev.hindiBridge,
                }))
              }
              className="flex min-h-[48px] w-full items-center justify-between rounded-xl border border-white/10 bg-slate-950/60 px-3.5 text-xs font-semibold text-slate-200"
            >
              <span>1-Line Hindi Coaching Notes (EN | हिंदी)</span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  state.hindiBridge
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {state.hindiBridge ? 'ON' : 'OFF'}
              </span>
            </button>
          </section>

          {/* Engine Status (Strictly Zero API Key / Model Inputs for Regular Users) */}
          <section className="space-y-2 rounded-xl border border-white/10 bg-[#111827] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 shrink-0 text-teal-400" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Coaching Engine
                </h3>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                  coachLive
                    ? 'border-teal-500/40 bg-teal-500/15 text-teal-200'
                    : 'border-white/10 bg-slate-950/60 text-slate-300'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    coachLive ? 'bg-teal-400' : 'bg-amber-400'
                  }`}
                />
                {coachLive ? 'Coach Live' : 'Offline'}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              {coachLive
                ? 'Connected to live AI coaching (/api/coach). Audio playback, WPM/filler tracking, and your Personal Vault stay local on your device.'
                : 'Live AI endpoint is offline. Voice recording, WPM/filler pacing, and Personal Vault active recall work 100% locally.'}
            </p>
          </section>

          {/* Vault Backup & Clear Data */}
          <section className="space-y-2.5 rounded-xl border border-white/10 bg-[#111827] p-3.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Vault Backup &amp; Data
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-teal-500/40 bg-teal-500/10 px-2 text-xs font-semibold text-teal-200 active:scale-[0.98]"
              >
                <Download className="h-4 w-4 shrink-0" />
                Export Backup (.json)
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-slate-900 px-2 text-xs font-semibold text-slate-200 active:scale-[0.98]"
              >
                <Upload className="h-4 w-4 shrink-0" />
                Import Backup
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

            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs font-semibold text-amber-200 active:scale-[0.98]"
              >
                <RotateCcw className="h-4 w-4" />
                Clear Data
              </button>
            ) : (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    handleExport();
                    onClearAll();
                    setConfirmClear(false);
                    onClose();
                  }}
                  className="min-h-[46px] w-full rounded-xl bg-teal-500 px-3 text-xs font-bold text-slate-950 active:scale-[0.98]"
                >
                  Export Backup First &amp; Clear
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClearAll();
                      setConfirmClear(false);
                      onClose();
                    }}
                    className="min-h-[42px] flex-1 rounded-xl bg-amber-500 text-xs font-bold text-slate-950"
                  >
                    Clear Immediately
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="min-h-[42px] flex-1 rounded-xl border border-white/10 bg-slate-900 text-xs text-slate-300"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Save as App on Phone */}
          <section className="space-y-1.5 rounded-xl border border-white/10 bg-[#111827] p-3.5 text-xs">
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
          </section>

          {/* Studio Credit */}
          <section className="space-y-2 rounded-xl border border-white/10 bg-[#111827] p-3.5">
            <StudioCreditBadge variant="about" />
            <p className="text-[11px] leading-relaxed text-slate-400">
              Orate is an executive communication &amp; composure coaching tool —
              not clinical speech therapy.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};
