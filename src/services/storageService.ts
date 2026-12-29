import type { OrateAppState, VaultEntry } from '../types';

export const STORAGE_KEY = 'orate_exec_v2';
export const CURRENT_SCHEMA_VERSION = 2;

export const LEITNER_DAYS: Record<1 | 2 | 3 | 4, number> = {
  1: 1,
  2: 3,
  3: 7,
  4: 14,
};

export function getTodayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(now.getDate()).padStart(2, '0')}`;
}

export function addDaysIso(baseIso: string, days: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function createDefaultState(): OrateAppState {
  const today = getTodayIso();
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    hindiBridge: false,
    composurePauseEnabled: true,
    ai: {
      apiKey: '',
      model: 'gemini-helium',
      lastVerifiedAt: null,
    },
    vault: {
      'seed-exec-boundary': {
        id: 'seed-exec-boundary',
        source: 'pushback',
        label: 'Unrealistic Deadline Pushback',
        promptContext:
          '“I already promised our board this goes live Friday. Just make it happen.”',
        savedLine:
          'I want Friday to hold up in front of the board too. We can ship the core workflow cleanly by Friday, and stage the secondary reporting for Tuesday so nothing breaks live — which path do you prefer?',
        principle: 'Trade Scope for Certainty — Never Defend, Offer Two Clean Doors',
        box: 1,
        nextReviewDate: today,
        timesLocked: 0,
        timesReviewed: 0,
        createdAt: new Date().toISOString(),
      },
      'seed-exec-ask': {
        id: 'seed-exec-ask',
        source: 'draft',
        label: 'Executive Direct Decision Ask',
        promptContext: 'Escalating a blocked dependency without sounding apologetic',
        savedLine:
          'Decision needed by 3 PM today: approve API sign-off now so Friday’s release stays on track, or shift launch to Tuesday.',
        principle: 'Lead With the Decision',
        box: 1,
        nextReviewDate: today,
        timesLocked: 0,
        timesReviewed: 0,
        createdAt: new Date().toISOString(),
      },
    },
  };
}

export function loadState(): OrateAppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw) as Partial<OrateAppState>;
    const base = createDefaultState();
    return {
      ...base,
      ...parsed,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      hindiBridge:
        typeof parsed.hindiBridge === 'boolean'
          ? parsed.hindiBridge
          : base.hindiBridge,
      composurePauseEnabled:
        typeof parsed.composurePauseEnabled === 'boolean'
          ? parsed.composurePauseEnabled
          : base.composurePauseEnabled,
      ai: { ...base.ai, ...(parsed.ai ?? {}) },
      vault:
        parsed.vault && typeof parsed.vault === 'object'
          ? parsed.vault
          : base.vault,
    };
  } catch {
    return createDefaultState();
  }
}

export function saveState(state: OrateAppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota / private-mode errors
  }
}

export function addEntryToVault(
  state: OrateAppState,
  entry: {
    source: 'draft' | 'speak' | 'pushback';
    label: string;
    promptContext: string;
    savedLine: string;
    principle?: string;
  }
): OrateAppState {
  const cleanLine = entry.savedLine.trim();
  if (!cleanLine) return state;

  const existing = Object.values(state.vault).find(
    (v) => v.savedLine.toLowerCase() === cleanLine.toLowerCase()
  );
  const today = getTodayIso();
  const id =
    existing?.id ?? `v-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  return {
    ...state,
    vault: {
      ...state.vault,
      [id]: {
        id,
        source: entry.source,
        label: entry.label.trim() || 'Saved Playbook Line',
        promptContext: entry.promptContext.trim(),
        savedLine: cleanLine,
        principle: entry.principle?.trim() || existing?.principle,
        box: existing?.box ?? 1,
        nextReviewDate: existing?.nextReviewDate ?? today,
        timesLocked: existing?.timesLocked ?? 0,
        timesReviewed: existing?.timesReviewed ?? 0,
        createdAt: existing?.createdAt ?? new Date().toISOString(),
      },
    },
  };
}

export function gradeVaultRecall(
  state: OrateAppState,
  id: string,
  outcome: 'locked' | 'again'
): OrateAppState {
  const existing = state.vault[id];
  if (!existing) return state;
  const today = getTodayIso();
  const nextBox: 1 | 2 | 3 | 4 =
    outcome === 'locked'
      ? (Math.min(4, existing.box + 1) as 1 | 2 | 3 | 4)
      : 1;
  return {
    ...state,
    vault: {
      ...state.vault,
      [id]: {
        ...existing,
        box: nextBox,
        nextReviewDate:
          outcome === 'locked'
            ? addDaysIso(today, LEITNER_DAYS[nextBox])
            : today,
        timesLocked: existing.timesLocked + (outcome === 'locked' ? 1 : 0),
        timesReviewed: existing.timesReviewed + 1,
      },
    },
  };
}

export function removeVaultEntry(
  state: OrateAppState,
  id: string
): OrateAppState {
  const nextVault = { ...state.vault };
  delete nextVault[id];
  return { ...state, vault: nextVault };
}

export function exportBackupJson(state: OrateAppState): string {
  return JSON.stringify(
    {
      ...state,
      ai: { ...state.ai, apiKey: '' },
    },
    null,
    2
  );
}

/**
 * Non-destructive backup import: merges incoming Vault entries while keeping
 * higher Leitner boxes and preserving any local admin override key.
 */
export function importBackupJson(
  current: OrateAppState,
  jsonText: string
):
  | { ok: true; state: OrateAppState; summary: string }
  | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(jsonText) as Partial<OrateAppState>;
    if (!parsed || typeof parsed !== 'object' || !parsed.vault) {
      return { ok: false, error: 'Invalid Orate backup JSON file.' };
    }
    const mergedVault: Record<string, VaultEntry> = { ...current.vault };
    let added = 0;
    let kept = 0;
    for (const item of Object.values(parsed.vault)) {
      if (!item || typeof item.savedLine !== 'string' || !item.savedLine.trim()) {
        continue;
      }
      const match = Object.values(mergedVault).find(
        (v) => v.savedLine.toLowerCase() === item.savedLine.trim().toLowerCase()
      );
      if (match) {
        kept += 1;
        if ((item.box ?? 1) > match.box) {
          mergedVault[match.id] = { ...match, box: item.box };
        }
      } else {
        added += 1;
        const id =
          item.id && !mergedVault[item.id]
            ? item.id
            : `imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        mergedVault[id] = {
          id,
          source: item.source ?? 'draft',
          label: item.label || 'Imported Line',
          promptContext: item.promptContext || '',
          savedLine: item.savedLine.trim(),
          principle: item.principle,
          box: item.box ?? 1,
          nextReviewDate: item.nextReviewDate || getTodayIso(),
          timesLocked: item.timesLocked ?? 0,
          timesReviewed: item.timesReviewed ?? 0,
          createdAt: item.createdAt || new Date().toISOString(),
        };
      }
    }
    const nextState: OrateAppState = {
      ...current,
      hindiBridge:
        typeof parsed.hindiBridge === 'boolean'
          ? parsed.hindiBridge
          : current.hindiBridge,
      composurePauseEnabled:
        typeof parsed.composurePauseEnabled === 'boolean'
          ? parsed.composurePauseEnabled
          : current.composurePauseEnabled,
      vault: mergedVault,
    };
    saveState(nextState);
    return {
      ok: true,
      state: nextState,
      summary: `Backup merged: ${added} new Vault lines added, ${kept} existing preserved.`,
    };
  } catch {
    return { ok: false, error: 'Could not parse backup JSON.' };
  }
}
