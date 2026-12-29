import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  Download,
  Flame,
  GraduationCap,
  MessageSquareText,
  RefreshCw,
  Settings,
  Sparkles,
  TrendingUp,
  Upload,
} from 'lucide-react';
import type { LearnerProfile, OrateState, SessionStudio } from '../types';
import {
  exportHomePackProgressJson,
  getCoachFitBadge,
  getRecommendedStudio,
  getStudioTitle,
  getTodayIso,
  importHomePackJson,
} from '../services/storageService';
import { StudioCreditBadge } from './StudioCreditBadge';

interface HomeViewProps {
  state: OrateState;
  profile: LearnerProfile;
  onStartCoachSession: (studio: SessionStudio) => void;
  onOpenTeacherConsole: () => void;
  onOpenQuickHelp: () => void;
  onOpenSettings: () => void;
  onRecheckWithCoach: () => void;
  onUpdateState: (updater: (prev: OrateState) => OrateState) => void;
}

const PILLAR_NAMES: Record<string, string> = {
  speaking: 'Speaking',
  listening: 'Listening',
  writing: 'Writing & Spelling',
  reading: 'Reading',
  speechQuality: 'Pacing & Clarity',
  bodyLanguage: 'Confidence & Presence',
};

export const HomeView: React.FC<HomeViewProps> = ({
  state,
  profile,
  onStartCoachSession,
  onOpenTeacherConsole,
  onOpenQuickHelp,
  onOpenSettings,
  onRecheckWithCoach,
  onUpdateState,
}) => {
  const [packStatus, setPackStatus] = useState<string | null>(null);
  const homePackInputRef = useRef<HTMLInputElement>(null);
  const fitBadge = getCoachFitBadge(profile);
  const recommendedStudio = getRecommendedStudio(profile);
  const studioTitle = getStudioTitle(recommendedStudio);
  const today = getTodayIso();
  const dueVaultCount = Object.values(state.vault).filter(
    (v) => v.nextReviewDate <= today
  ).length;
  const { metrics } = state;
  const habitPct = Math.min(
    100,
    Math.round(((metrics.daysCompleted ?? 0) / 66) * 100)
  );

  const handleImportPackFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importHomePackJson(state, text);
    if (res.ok) {
      onUpdateState(() => res.state);
      setPackStatus(res.summary);
    } else {
      setPackStatus(res.error);
    }
    e.target.value = '';
  };

  const handleExportProgressBack = () => {
    const blob = new Blob([exportHomePackProgressJson(state)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `orate-home-progress-${(state.activeHomePack?.joinCode || 'local').toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setPackStatus('Exported Home Progress JSON — share it back with your teacher.');
  };

  return (
    <div className="space-y-3">
      {/* Calm Coach Fit Header Card */}
      <section className="space-y-2.5 rounded-2xl border border-white/10 bg-[#111827] p-3.5">
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0 space-y-1">
            <span className="tabular-nums inline-flex items-center gap-1.5 rounded-full border border-teal-500/40 bg-teal-500/15 px-2.5 py-0.5 text-xs font-bold text-teal-200">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-teal-400" />
              {fitBadge}
            </span>
            <h1 className="truncate text-lg font-bold leading-snug text-slate-50">
              Welcome, {state.displayName || 'Learner'}
            </h1>
            <p className="text-xs leading-relaxed text-slate-400">
              Hindi → English Coach • Focus:{' '}
              <span className="font-semibold text-amber-300">
                {profile.focusPillars
                  .map((p) => PILLAR_NAMES[p] ?? p)
                  .join(' · ')}
              </span>
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-center rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5">
            <div className="flex items-center gap-1 text-amber-400">
              <Flame className="h-4 w-4" />
              <span className="tabular-nums text-lg font-extrabold leading-none">
                {metrics.streakDays}
              </span>
            </div>
            <span className="mt-0.5 text-[10px] font-semibold text-amber-200/80">
              Streak
            </span>
          </div>
        </div>

        {/* Aligned 66-Day Confidence Habit + Re-check Row (Zero Dead Space, Zero Truncation) */}
        <div className="space-y-2 rounded-xl border border-white/5 bg-slate-950/50 px-3 py-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-medium text-slate-300">
              66-Day Confidence Habit
            </span>
            <span className="tabular-nums shrink-0 font-bold text-teal-300">
              Day {metrics.daysCompleted ?? 0} / 66
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-teal-400 to-amber-400 transition-all"
                style={{ width: `${Math.max(4, habitPct)}%` }}
              />
            </div>
            <button
              type="button"
              onClick={onRecheckWithCoach}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-[#111827] px-2.5 text-[11px] font-semibold text-slate-200 transition hover:border-teal-400/40 hover:text-white active:scale-[0.98]"
            >
              <RefreshCw className="h-3.5 w-3.5 text-teal-400" />
              <span>Re-check with Coach</span>
            </button>
          </div>
        </div>
      </section>

      {/* ONE Primary Coach Session CTA (Tailored to Intake) */}
      <section className="space-y-3 rounded-2xl border border-teal-500/35 bg-gradient-to-br from-teal-950/75 via-[#111827] to-slate-900 p-4 shadow-lg">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-300">
            Today&apos;s Recommended Session
          </span>
          <span className="tabular-nums rounded-full border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[11px] font-bold text-amber-200">
            {dueVaultCount} Vault due
          </span>
        </div>

        <div className="space-y-1">
          <h2 className="text-base font-bold leading-snug text-white">
            {studioTitle.en}
          </h2>
          {state.showHindiBridge && (
            <p className="text-xs leading-relaxed text-slate-300">
              {studioTitle.hi} — आपकी ज़रूरत के हिसाब से तैयार।
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => onStartCoachSession(recommendedStudio)}
          className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-teal-500 px-4 text-base font-bold text-slate-950 shadow-md shadow-teal-500/20 transition hover:bg-teal-400 active:scale-[0.98]"
        >
          <span>Start Coach Session</span>
          <ArrowRight className="h-4 w-4 shrink-0" />
        </button>

        {profile.role === 'teacher' && (
          <button
            type="button"
            onClick={onOpenTeacherConsole}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-indigo-400/45 bg-indigo-500/20 px-4 text-sm font-bold text-indigo-100 transition hover:bg-indigo-500/30 active:scale-[0.98]"
          >
            <GraduationCap className="h-4 w-4 shrink-0 text-indigo-300" />
            <span>Open Teacher Console (Classes • Quiz • Circle)</span>
          </button>
        )}

        {/* Balanced Secondary Row: Quick Draft / Phrase Help + Settings */}
        <div className="grid grid-cols-[1.55fr_1fr] gap-2">
          <button
            type="button"
            onClick={onOpenQuickHelp}
            className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-2.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/20 active:scale-[0.98]"
          >
            <MessageSquareText className="h-4 w-4 shrink-0 text-amber-400" />
            <span className="whitespace-nowrap">Quick Draft / Phrase Help</span>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-slate-950/60 px-2.5 text-xs font-semibold text-slate-200 transition hover:bg-white/5 active:scale-[0.98]"
          >
            <Settings className="h-4 w-4 shrink-0 text-slate-400" />
            <span className="whitespace-nowrap">Settings</span>
          </button>
        </div>
      </section>

      {/* Compact Real Progress Snapshot */}
      <section className="space-y-2.5 rounded-2xl border border-white/10 bg-[#111827] p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <TrendingUp className="h-4 w-4 text-teal-400" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
              Progress Snapshot
            </h3>
          </div>
          <span className="text-[11px] text-slate-400">
            {state.ai.apiKey.trim() ? 'Gemini Live' : 'Local Coach Engine'}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-white/10 bg-slate-950/60 p-2.5">
            <div className="text-[10px] text-slate-400">CCC Acc / Peeks</div>
            <div className="tabular-nums mt-0.5 text-sm font-bold text-teal-300">
              {metrics.cccAccuracy}% • {metrics.avgPeeksPerWord}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-slate-950/60 p-2.5">
            <div className="text-[10px] text-slate-400">Errors / 100w</div>
            <div className="tabular-nums mt-0.5 text-sm font-bold text-amber-300">
              {metrics.errorsPer100Words}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-slate-950/60 p-2.5">
            <div className="text-[10px] text-slate-400">Vault Due</div>
            <div className="tabular-nums mt-0.5 text-sm font-bold text-teal-200">
              {dueVaultCount}
            </div>
          </div>
        </div>

        {(profile.role === 'student' || state.activeHomePack) && (
          <div className="space-y-2 rounded-xl border border-indigo-400/25 bg-indigo-500/10 p-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-indigo-100">
                {state.activeHomePack
                  ? `Home Pack: ${state.activeHomePack.className} (${state.activeHomePack.joinCode})`
                  : 'Teacher Home Pack (Parent Phone)'}
              </span>
              {state.activeHomePack && (
                <span className="tabular-nums text-[11px] text-teal-300">
                  {state.activeHomePack.assignedWordsCount} words
                </span>
              )}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => homePackInputRef.current?.click()}
                className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-slate-950/70 px-2.5 text-[11px] font-semibold text-slate-200 active:scale-[0.98]"
              >
                <Upload className="h-3.5 w-3.5 text-indigo-300" />
                Import Home Pack
              </button>
              {state.activeHomePack && (
                <button
                  type="button"
                  onClick={handleExportProgressBack}
                  className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-teal-500 px-2.5 text-[11px] font-bold text-slate-950 active:scale-[0.98]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export Progress
                </button>
              )}
            </div>
            <input
              ref={homePackInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportPackFile}
              className="hidden"
            />
            {packStatus && (
              <p className="text-[11px] text-teal-200">{packStatus}</p>
            )}
          </div>
        )}
      </section>

      {/* Home Footer: SUM & SAN LAB Credit + Disclaimer */}
      <footer className="flex flex-col items-center gap-2 pb-1 pt-0.5 text-center">
        <StudioCreditBadge variant="footer" />
        <p className="max-w-sm text-[11px] leading-relaxed text-slate-400">
          Orate is an educational communication &amp; confidence trainer — not clinical speech therapy.
        </p>
      </footer>
    </div>
  );
};
