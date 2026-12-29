import React from 'react';
import {
  Bookmark,
  FilePenLine,
  Mic,
  Settings,
  Shield,
} from 'lucide-react';
import type { MainTab } from '../types';

interface AppShellProps {
  activeTab: MainTab;
  onTabChange: (tab: MainTab) => void;
  hindiBridge: boolean;
  onToggleHindiBridge: () => void;
  coachLive: boolean;
  vaultDueCount: number;
  onOpenSettings: () => void;
  hideBottomNav?: boolean;
  children: React.ReactNode;
}

const NAV_ITEMS: {
  id: MainTab;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'draft', label: 'Draft', Icon: FilePenLine },
  { id: 'speak', label: 'Speak', Icon: Mic },
  { id: 'pushback', label: 'Pushback', Icon: Shield },
  { id: 'vault', label: 'Vault', Icon: Bookmark },
];

export const AppShell: React.FC<AppShellProps> = ({
  activeTab,
  onTabChange,
  hindiBridge,
  onToggleHindiBridge,
  coachLive,
  vaultDueCount,
  onOpenSettings,
  hideBottomNav = false,
  children,
}) => {
  return (
    <div
      data-lang={hindiBridge ? 'hi' : 'en'}
      className="mx-auto flex h-[100dvh] max-h-[100dvh] w-full max-w-lg flex-col overflow-hidden border-x border-white/5 bg-[#0B1120] text-[#F8FAFC]"
    >
      {/* Pinned Header (shrink-0 h-12) */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#0B1120]/95 px-3 backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#111827]">
            <svg
              width="16"
              height="16"
              viewBox="0 0 28 28"
              fill="none"
              aria-hidden="true"
            >
              <circle
                cx="10.5"
                cy="14"
                r="6.2"
                stroke="#14B8A6"
                strokeWidth="2.5"
                fill="none"
              />
              <circle
                cx="17.5"
                cy="14"
                r="6.2"
                stroke="#6366F1"
                strokeWidth="2.5"
                fill="none"
              />
              <path
                d="M 12.6 8.2 A 6.2 6.2 0 0 1 16.2 11.4"
                stroke="#14B8A6"
                strokeWidth="2.5"
                strokeLinecap="round"
                fill="none"
              />
            </svg>
          </div>
          <span className="truncate text-sm font-bold tracking-tight text-slate-50">
            Orate
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {/* Subtle EN | हिंदी Bridge Toggle */}
          <button
            type="button"
            onClick={onToggleHindiBridge}
            aria-pressed={hindiBridge}
            title="Toggle 1-line Hindi coaching explanations"
            className="inline-flex h-8 items-center rounded-full border border-white/10 bg-[#111827] p-0.5 text-[11px] font-semibold transition active:scale-[0.98]"
          >
            <span
              className={`rounded-full px-2 py-0.5 transition ${
                !hindiBridge
                  ? 'bg-teal-500 text-slate-950 font-bold'
                  : 'text-slate-400'
              }`}
            >
              EN
            </span>
            <span
              className={`rounded-full px-2 py-0.5 transition ${
                hindiBridge
                  ? 'bg-amber-500 text-slate-950 font-bold'
                  : 'text-slate-400'
              }`}
            >
              हिंदी
            </span>
          </button>

          {/* Live AI Status Pill */}
          <span
            className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-semibold ${
              coachLive
                ? 'border-teal-500/35 bg-teal-500/10 text-teal-200'
                : 'border-white/10 bg-[#111827] text-slate-400'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                coachLive ? 'bg-teal-400' : 'bg-amber-400'
              }`}
            />
            <span className="whitespace-nowrap">
              {coachLive ? 'Coach Live' : 'Offline'}
            </span>
          </span>

          {/* Settings Gear */}
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open Settings"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 transition hover:bg-white/5 hover:text-white active:scale-[0.98]"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Internal-Scrolling Stage */}
      <main className="stage-scroll min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-3 py-3 sm:px-4">
        {children}
      </main>

      {/* Bottom Nav (shrink-0 h-14, 4 clean tabs) */}
      {!hideBottomNav && (
        <nav
          aria-label="Primary Coaching Tabs"
          className="grid h-14 shrink-0 grid-cols-4 border-t border-white/10 bg-[#0B1120]/95 px-1 backdrop-blur-md"
          style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onTabChange(id)}
                aria-current={active ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] font-semibold transition active:scale-[0.98] ${
                  active
                    ? 'text-teal-400'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <div className="relative">
                  <Icon className="h-4 w-4" />
                  {id === 'vault' && vaultDueCount > 0 && (
                    <span className="tabular-nums absolute -right-3 -top-1.5 inline-flex min-w-[16px] items-center justify-center rounded-full bg-amber-500 px-1 text-[9px] font-extrabold leading-tight text-slate-950">
                      {vaultDueCount}
                    </span>
                  )}
                </div>
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
};
