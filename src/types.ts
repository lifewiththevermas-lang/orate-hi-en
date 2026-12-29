export type MainTab = 'draft' | 'speak' | 'pushback' | 'vault';

export type DraftStance =
  | 'executive-direct'
  | 'warm-diplomatic'
  | 'firm-boundary';

export type SpeakFrameworkId = 'hook-point-proof' | 'star' | 'prep';

export type SpeakTimerSec = 30 | 60 | 90;

export type PushbackCategory =
  | 'boss'
  | 'negotiation'
  | 'interview'
  | 'client'
  | 'boundaries';

export interface DraftCoachResponse {
  rewrite: string;
  structuralCritique: string[];
  ruleApplied: string;
  hindiNote?: string;
}

export interface SpeakCoachResponse {
  strongestLine: string;
  mainLeak: string;
  concreteAdjustment: string;
  hindiNote?: string;
}

export interface PushbackCoachResponse {
  readTheRoom: string;
  trapAssessment: string;
  calmDiplomaticLine: string;
  firmBoundaryLine: string;
  ruleToRemember: string;
  hindiNote?: string;
}

export interface VaultEntry {
  id: string;
  source: 'draft' | 'speak' | 'pushback';
  label: string;
  promptContext: string;
  savedLine: string;
  principle?: string;
  box: 1 | 2 | 3 | 4; // 1d -> 3d -> 7d -> 14d
  nextReviewDate: string;
  timesLocked: number;
  timesReviewed: number;
  createdAt: string;
}

export interface AiOverrideSettings {
  apiKey: string;
  model: string;
  lastVerifiedAt: string | null;
}

export interface OrateAppState {
  schemaVersion: number;
  hindiBridge: boolean;
  composurePauseEnabled: boolean;
  ai: AiOverrideSettings;
  vault: Record<string, VaultEntry>;
}
