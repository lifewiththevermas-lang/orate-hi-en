import React from 'react';
import { Settings, Volume2, VolumeX } from 'lucide-react';

interface AppShellProps {
  fitBadge?: string | null;
  aiConnected: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  fitBadge,
  aiConnected,
  muted,
  onToggleMute,
  onOpenSettings,
  children,
}) => {
  return (
    <div className="mx-auto flex h-[100dvh] max-h-[100dvh] w-full max-w-lg flex-col overflow-hidden border-x border-white/5 bg-[#0B1120] text-[#F8FAFC]">
      {/* Clean Single-Row Header: Brand + Fit Pill (Tier • Lvl) + Settings/Mute */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#0B1120]/95 px-3 backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#111827]">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="9.5" cy="12" r="5" stroke="#14B8A6" strokeWidth="2.2" />
              <circle cx="14.5" cy="12" r="5" stroke="#F59E0B" strokeWidth="2.2" />
            </svg>
          </div>
          <span className="truncate text-sm font-bold tracking-tight text-slate-50">
            Orate
          </span>
          {fitBadge && (
            <span className="tabular-nums truncate rounded-full border border-teal-500/35 bg-teal-500/15 px-2 py-0.5 text-[11px] font-bold text-teal-200">
              {fitBadge}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onOpenSettings}
            className={`inline-flex h-8 items-center gap-1 rounded-full border px-2 text-[11px] font-semibold transition active:scale-[0.98] ${
              aiConnected
                ? 'border-teal-500/40 bg-teal-500/15 text-teal-200'
                : 'border-white/10 bg-[#111827] text-slate-300'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                aiConnected ? 'bg-teal-400' : 'bg-amber-400'
              }`}
            />
            <span className="whitespace-nowrap">
              {aiConnected ? 'Server AI' : 'Local'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-white/5 active:scale-[0.98]"
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-amber-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-teal-400" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open Settings"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-white/5 active:scale-[0.98]"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Internal-Scrolling Stage */}
      <main
        className="stage-scroll flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-3 py-3 sm:px-4"
        style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
      >
        {children}
      </main>
    </div>
  );
};
