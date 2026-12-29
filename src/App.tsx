import React, { useEffect, useState } from 'react';
import type { LearnerProfile, OrateState, SessionStudio } from './types';
import {
  bumpStreak,
  createDefaultState,
  getCompactFitBadge,
  loadState,
  reviewVaultItem,
  saveState,
  saveToVault,
} from './services/storageService';
import { AppShell } from './components/AppShell';
import { CoachIntakeFlow } from './components/CoachIntakeFlow';
import { HomeView } from './components/HomeView';
import { CoachSessionView } from './components/CoachSessionView';
import { QuickHelpModal } from './components/QuickHelpModal';
import { SettingsModal } from './components/SettingsModal';
import { TeacherConsoleView } from './components/TeacherConsoleView';
import { AdminPortalView } from './components/AdminPortalView';
import {
  clearAdminPortalUrl,
  isAdminPortalUrl,
} from './services/adminAuthService';
import { checkServerAiStatus } from './services/coachService';

export const App: React.FC = () => {
  const [state, setState] = useState<OrateState>(() => loadState());
  const [recheckingIntake, setRecheckingIntake] = useState(false);
  const [activeSessionStudio, setActiveSessionStudio] =
    useState<SessionStudio | null>(null);
  const [teacherConsoleOpen, setTeacherConsoleOpen] = useState(false);
  const [adminPortalOpen, setAdminPortalOpen] = useState<boolean>(() =>
    isAdminPortalUrl()
  );
  const [serverAiConfigured, setServerAiConfigured] = useState(false);
  const [quickHelpOpen, setQuickHelpOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    let active = true;
    void checkServerAiStatus().then((res) => {
      if (active) setServerAiConfigured(res.configured);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const syncAdminRoute = () => setAdminPortalOpen(isAdminPortalUrl());
    window.addEventListener('hashchange', syncAdminRoute);
    window.addEventListener('popstate', syncAdminRoute);
    return () => {
      window.removeEventListener('hashchange', syncAdminRoute);
      window.removeEventListener('popstate', syncAdminRoute);
    };
  }, []);

  const aiConnected = serverAiConfigured || Boolean(state.ai.apiKey.trim());
  const needsIntake = !state.profile || recheckingIntake;

  const handleCompleteIntake = (
    profile: LearnerProfile,
    openTeacherConsole = false
  ) => {
    setState((prev) => ({
      ...prev,
      profile,
      metrics: bumpStreak(prev),
    }));
    setRecheckingIntake(false);
    setActiveSessionStudio(null);
    setTeacherConsoleOpen(openTeacherConsole);
  };

  const handleRecordCcc = (cleanPass: boolean, peeksUsed: number) => {
    setState((prev) => {
      const m = bumpStreak(prev);
      const attempts = m.cccAttempts + 1;
      const passes = m.cccCleanPasses + (cleanPass ? 1 : 0);
      const totalPeeks = m.totalPeeks + peeksUsed;
      return {
        ...prev,
        metrics: {
          ...m,
          cccAttempts: attempts,
          cccCleanPasses: passes,
          cccAccuracy: Math.round((passes / attempts) * 100),
          totalPeeks,
          avgPeeksPerWord: Number((totalPeeks / attempts).toFixed(1)),
        },
      };
    });
  };

  return (
    <>
      <AppShell
        fitBadge={state.profile ? getCompactFitBadge(state.profile) : null}
        aiConnected={aiConnected}
        muted={state.muted}
        onToggleMute={() =>
          setState((prev) => ({ ...prev, muted: !prev.muted }))
        }
        onOpenSettings={() => setSettingsOpen(true)}
      >
        {adminPortalOpen ? (
          <AdminPortalView
            state={state}
            serverAiConfigured={serverAiConfigured}
            onUpdateState={setState}
            onExitAdmin={() => {
              clearAdminPortalUrl();
              setAdminPortalOpen(false);
              setTeacherConsoleOpen(false);
              setActiveSessionStudio(null);
            }}
          />
        ) : needsIntake ? (
          <CoachIntakeFlow
            initialProfile={state.profile}
            onComplete={handleCompleteIntake}
            onCancel={state.profile ? () => setRecheckingIntake(false) : undefined}
          />
        ) : teacherConsoleOpen ? (
          <TeacherConsoleView
            state={state}
            onUpdateState={setState}
            onBackToHome={() => setTeacherConsoleOpen(false)}
          />
        ) : activeSessionStudio ? (
          <CoachSessionView
            state={state}
            profile={state.profile!}
            activeStudio={activeSessionStudio}
            onStudioChange={setActiveSessionStudio}
            onExitSession={() => setActiveSessionStudio(null)}
            onRecordCcc={handleRecordCcc}
            onRecordWritingRate={(errPer100) =>
              setState((prev) => ({
                ...prev,
                metrics: {
                  ...bumpStreak(prev),
                  errorsPer100Words: errPer100,
                  writingChecks: prev.metrics.writingChecks + 1,
                },
              }))
            }
            onSaveToVault={(item, outcome) =>
              setState((prev) => saveToVault(prev, item, outcome))
            }
            onReviewVault={(id, out) =>
              setState((prev) => reviewVaultItem(prev, id, out))
            }
          />
        ) : (
          <HomeView
            state={state}
            profile={state.profile!}
            onStartCoachSession={(studio) => setActiveSessionStudio(studio)}
            onOpenTeacherConsole={() => setTeacherConsoleOpen(true)}
            onOpenQuickHelp={() => setQuickHelpOpen(true)}
            onOpenSettings={() => setSettingsOpen(true)}
            onRecheckWithCoach={() => setRecheckingIntake(true)}
            onUpdateState={setState}
          />
        )}
      </AppShell>

      <QuickHelpModal
        open={quickHelpOpen}
        state={state}
        serverAiConfigured={serverAiConfigured}
        onClose={() => setQuickHelpOpen(false)}
      />

      <SettingsModal
        open={settingsOpen}
        state={state}
        serverAiConfigured={serverAiConfigured}
        onClose={() => setSettingsOpen(false)}
        onOpenTeacherConsole={() => {
          setActiveSessionStudio(null);
          setTeacherConsoleOpen(true);
        }}
        onUpdateState={setState}
        onResetAll={() => {
          const fresh = createDefaultState();
          saveState(fresh);
          setState(fresh);
          setActiveSessionStudio(null);
          setTeacherConsoleOpen(false);
          setRecheckingIntake(false);
        }}
      />
    </>
  );
};

export default App;
