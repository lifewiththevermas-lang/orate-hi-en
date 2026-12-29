import React, { useEffect, useMemo, useState } from 'react';
import type { MainTab, OrateAppState } from './types';
import {
  addEntryToVault,
  createDefaultState,
  getTodayIso,
  gradeVaultRecall,
  loadState,
  removeVaultEntry,
  saveState,
} from './services/storageService';
import {
  clearAdminPortalUrl,
  isAdminPortalUrl,
} from './services/adminAuthService';
import { checkServerCoachStatus } from './services/coachService';
import { AppShell } from './components/AppShell';
import { DraftTab } from './components/DraftTab';
import { SpeakTab } from './components/SpeakTab';
import { PushbackTab } from './components/PushbackTab';
import { VaultTab } from './components/VaultTab';
import { SettingsModal } from './components/SettingsModal';
import { AdminPortalView } from './components/AdminPortalView';

export const App: React.FC = () => {
  const [state, setState] = useState<OrateAppState>(() => loadState());
  const [activeTab, setActiveTab] = useState<MainTab>('draft');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [serverAiConfigured, setServerAiConfigured] = useState(false);
  const [adminPortalOpen, setAdminPortalOpen] = useState<boolean>(() =>
    isAdminPortalUrl()
  );

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    let active = true;
    void checkServerCoachStatus().then((res) => {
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

  const coachLive = serverAiConfigured || Boolean(state.ai.apiKey.trim());

  const vaultDueCount = useMemo(() => {
    const today = getTodayIso();
    return Object.values(state.vault).filter((v) => v.nextReviewDate <= today)
      .length;
  }, [state.vault]);

  return (
    <>
      <AppShell
        activeTab={activeTab}
        onTabChange={setActiveTab}
        hindiBridge={state.hindiBridge}
        onToggleHindiBridge={() =>
          setState((prev) => ({ ...prev, hindiBridge: !prev.hindiBridge }))
        }
        coachLive={coachLive}
        vaultDueCount={vaultDueCount}
        onOpenSettings={() => setSettingsOpen(true)}
        hideBottomNav={adminPortalOpen}
      >
        {adminPortalOpen ? (
          <AdminPortalView
            state={state}
            serverAiConfigured={serverAiConfigured}
            onUpdateState={setState}
            onExitAdmin={() => {
              clearAdminPortalUrl();
              setAdminPortalOpen(false);
            }}
          />
        ) : activeTab === 'draft' ? (
          <DraftTab
            hindiBridge={state.hindiBridge}
            aiOverride={state.ai}
            onSaveToVault={(entry) =>
              setState((prev) => addEntryToVault(prev, entry))
            }
          />
        ) : activeTab === 'speak' ? (
          <SpeakTab
            hindiBridge={state.hindiBridge}
            aiOverride={state.ai}
            onSaveToVault={(entry) =>
              setState((prev) => addEntryToVault(prev, entry))
            }
          />
        ) : activeTab === 'pushback' ? (
          <PushbackTab
            hindiBridge={state.hindiBridge}
            composurePauseEnabled={state.composurePauseEnabled}
            aiOverride={state.ai}
            onSaveToVault={(entry) =>
              setState((prev) => addEntryToVault(prev, entry))
            }
          />
        ) : (
          <VaultTab
            vault={state.vault}
            onGradeRecall={(id, outcome) =>
              setState((prev) => gradeVaultRecall(prev, id, outcome))
            }
            onRemoveEntry={(id) =>
              setState((prev) => removeVaultEntry(prev, id))
            }
            onAddManualEntry={(entry) =>
              setState((prev) => addEntryToVault(prev, entry))
            }
          />
        )}
      </AppShell>

      <SettingsModal
        open={settingsOpen}
        state={state}
        coachLive={coachLive}
        onClose={() => setSettingsOpen(false)}
        onUpdateState={setState}
        onClearAll={() => {
          const fresh = createDefaultState();
          saveState(fresh);
          setState(fresh);
          setActiveTab('draft');
        }}
      />
    </>
  );
};

export default App;
