export type SubAdminStatus = 'pending' | 'approved' | 'suspended';

export interface SubAdminRecord {
  id: string;
  label: string;
  handle: string;
  roleTitle: string;
  status: SubAdminStatus;
  passSalt: string;
  passHash: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminIssueEntry {
  id: string;
  code: string;
  summary: string;
  createdAt: string;
}

export interface AdminStore {
  schemaVersion: number;
  masterHandle: 'SUM&SUN';
  masterSalt: string | null;
  masterHash: string | null;
  recoverySalt: string | null;
  recoveryHash: string | null;
  failedAttempts: number;
  lockedUntil: number | null; // epoch ms
  subAdmins: SubAdminRecord[];
  localIssues: AdminIssueEntry[];
  setupCompletedAt: string | null;
}

export const ADMIN_STORAGE_KEY = 'orate_sumsun_admin_v1';
export const MASTER_ADMIN_USERNAME = 'SUM&SUN';
export const MAX_FAILED_ATTEMPTS = 5;
export const LOCKOUT_SECONDS = 60;

// Default bootstrap credential (hashed immediately with per-user random salt; never stored plaintext)
const DEFAULT_BOOTSTRAP_KEY = 'Peterpan';

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function generateSaltHex(byteLen = 16): string {
  const bytes = new Uint8Array(byteLen);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

/**
 * Web Crypto SHA-256 with per-user random salt (zero plaintext storage).
 */
export async function hashSecretSalted(
  secret: string,
  salt: string
): Promise<string> {
  const data = new TextEncoder().encode(`${salt}::${secret}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

export function generateRecoveryKey(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const chars = Array.from(bytes).map((b) => alphabet[b % alphabet.length]);
  return `SUMSUN-${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}-${chars.slice(8, 12).join('')}`;
}

export function createDefaultAdminStore(): AdminStore {
  return {
    schemaVersion: 2,
    masterHandle: 'SUM&SUN',
    masterSalt: null,
    masterHash: null,
    recoverySalt: null,
    recoveryHash: null,
    failedAttempts: 0,
    lockedUntil: null,
    subAdmins: [],
    localIssues: [],
    setupCompletedAt: null,
  };
}

export function loadAdminStore(): AdminStore {
  try {
    const raw = localStorage.getItem(ADMIN_STORAGE_KEY);
    if (!raw) return createDefaultAdminStore();
    const parsed = JSON.parse(raw) as Partial<AdminStore>;
    return {
      ...createDefaultAdminStore(),
      ...parsed,
      masterHandle: 'SUM&SUN',
      subAdmins: Array.isArray(parsed.subAdmins) ? parsed.subAdmins : [],
      localIssues: Array.isArray(parsed.localIssues) ? parsed.localIssues : [],
    };
  } catch {
    return createDefaultAdminStore();
  }
}

export function saveAdminStore(store: AdminStore): void {
  try {
    localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage quota errors
  }
}

export function getRemainingLockoutSeconds(store: AdminStore): number {
  if (!store.lockedUntil) return 0;
  const diff = Math.ceil((store.lockedUntil - Date.now()) / 1000);
  return diff > 0 ? diff : 0;
}

/**
 * Ensures the single permanent Master Admin (`SUM&SUN`) is initialized with
 * per-user random salt + Web Crypto SHA-256 hash. Never stores plaintext.
 */
export async function ensureMasterAdminSeeded(): Promise<{
  store: AdminStore;
  initialRecoveryKey: string | null;
}> {
  const existing = loadAdminStore();
  if (existing.masterSalt && existing.masterHash) {
    return { store: existing, initialRecoveryKey: null };
  }
  const masterSalt = generateSaltHex();
  const masterHash = await hashSecretSalted(DEFAULT_BOOTSTRAP_KEY, masterSalt);
  const initialRecoveryKey = generateRecoveryKey();
  const recoverySalt = generateSaltHex();
  const recoveryHash = await hashSecretSalted(initialRecoveryKey, recoverySalt);

  const seeded: AdminStore = {
    ...existing,
    schemaVersion: 2,
    masterHandle: 'SUM&SUN',
    masterSalt,
    masterHash,
    recoverySalt,
    recoveryHash,
    failedAttempts: 0,
    lockedUntil: null,
    setupCompletedAt: new Date().toISOString(),
  };
  saveAdminStore(seeded);
  return { store: seeded, initialRecoveryKey };
}

export async function verifyMasterAdminLogin(
  username: string,
  passphrase: string
): Promise<
  | { ok: true; store: AdminStore; initialRecoveryKey: string | null }
  | { ok: false; store: AdminStore; error: string }
> {
  const { store, initialRecoveryKey } = await ensureMasterAdminSeeded();
  const rem = getRemainingLockoutSeconds(store);
  if (rem > 0) {
    return {
      ok: false,
      store,
      error: `Too many failed attempts. Try again in ${rem}s.`,
    };
  }

  const normalizedUser = username.trim().toUpperCase();
  const userMatches = normalizedUser === MASTER_ADMIN_USERNAME;
  const candidateHash =
    store.masterSalt && userMatches
      ? await hashSecretSalted(passphrase, store.masterSalt)
      : '';

  if (userMatches && store.masterHash && candidateHash === store.masterHash) {
    const cleanStore: AdminStore = {
      ...store,
      failedAttempts: 0,
      lockedUntil: null,
    };
    saveAdminStore(cleanStore);
    return { ok: true, store: cleanStore, initialRecoveryKey };
  }

  const nextAttempts = store.failedAttempts + 1;
  const shouldLock = nextAttempts >= MAX_FAILED_ATTEMPTS;
  const nextStore: AdminStore = {
    ...store,
    failedAttempts: shouldLock ? 0 : nextAttempts,
    lockedUntil: shouldLock ? Date.now() + LOCKOUT_SECONDS * 1000 : null,
  };
  saveAdminStore(nextStore);
  return {
    ok: false,
    store: nextStore,
    error: shouldLock
      ? `Locked for ${LOCKOUT_SECONDS}s after ${MAX_FAILED_ATTEMPTS} failed attempts.`
      : `Invalid credentials (${MAX_FAILED_ATTEMPTS - nextAttempts} attempts left).`,
  };
}

export async function changeMasterPassword(
  currentPassword: string,
  newPassword: string
): Promise<
  | { ok: true; store: AdminStore }
  | { ok: false; error: string }
> {
  const { store } = await ensureMasterAdminSeeded();
  if (!store.masterSalt || !store.masterHash) {
    return { ok: false, error: 'Master Admin store unavailable.' };
  }
  const currentHash = await hashSecretSalted(currentPassword, store.masterSalt);
  if (currentHash !== store.masterHash) {
    return { ok: false, error: 'Current password is incorrect.' };
  }
  if (newPassword.trim().length < 8) {
    return {
      ok: false,
      error: 'New password must be at least 8 characters.',
    };
  }
  const nextSalt = generateSaltHex();
  const nextHash = await hashSecretSalted(newPassword.trim(), nextSalt);
  const updated: AdminStore = {
    ...store,
    masterSalt: nextSalt,
    masterHash: nextHash,
    failedAttempts: 0,
    lockedUntil: null,
  };
  saveAdminStore(updated);
  return { ok: true, store: updated };
}

export async function rotateRecoveryKey(): Promise<{
  store: AdminStore;
  recoveryKey: string;
}> {
  const { store } = await ensureMasterAdminSeeded();
  const recoveryKey = generateRecoveryKey();
  const recoverySalt = generateSaltHex();
  const recoveryHash = await hashSecretSalted(recoveryKey, recoverySalt);
  const updated: AdminStore = {
    ...store,
    recoverySalt,
    recoveryHash,
  };
  saveAdminStore(updated);
  return { store: updated, recoveryKey };
}

export async function resetWithRecoveryKey(
  username: string,
  recoveryKey: string,
  newPassphrase: string
): Promise<
  | { ok: true; store: AdminStore; newRecoveryKey: string }
  | { ok: false; store: AdminStore; error: string }
> {
  const { store } = await ensureMasterAdminSeeded();
  const rem = getRemainingLockoutSeconds(store);
  if (rem > 0) {
    return {
      ok: false,
      store,
      error: `Locked out. Wait ${rem}s before retrying.`,
    };
  }
  if (username.trim().toUpperCase() !== MASTER_ADMIN_USERNAME) {
    return { ok: false, store, error: 'Invalid Master Admin username.' };
  }
  if (!store.recoverySalt || !store.recoveryHash) {
    return { ok: false, store, error: 'No recovery key configured.' };
  }
  if (newPassphrase.trim().length < 8) {
    return {
      ok: false,
      error: 'New password must be at least 8 characters.',
      store,
    };
  }
  const candidateHash = await hashSecretSalted(
    recoveryKey.trim().toUpperCase(),
    store.recoverySalt
  );
  if (candidateHash !== store.recoveryHash) {
    const nextAttempts = store.failedAttempts + 1;
    const shouldLock = nextAttempts >= MAX_FAILED_ATTEMPTS;
    const nextStore: AdminStore = {
      ...store,
      failedAttempts: shouldLock ? 0 : nextAttempts,
      lockedUntil: shouldLock ? Date.now() + LOCKOUT_SECONDS * 1000 : null,
    };
    saveAdminStore(nextStore);
    return {
      ok: false,
      store: nextStore,
      error: shouldLock
        ? `Locked for ${LOCKOUT_SECONDS}s after repeated invalid recovery keys.`
        : 'Invalid Recovery Key.',
    };
  }

  const masterSalt = generateSaltHex();
  const masterHash = await hashSecretSalted(newPassphrase.trim(), masterSalt);
  const newRecoveryKey = generateRecoveryKey();
  const recoverySalt = generateSaltHex();
  const recoveryHash = await hashSecretSalted(newRecoveryKey, recoverySalt);
  const nextStore: AdminStore = {
    ...store,
    masterSalt,
    masterHash,
    recoverySalt,
    recoveryHash,
    failedAttempts: 0,
    lockedUntil: null,
  };
  saveAdminStore(nextStore);
  return { ok: true, store: nextStore, newRecoveryKey };
}

export async function addSubAdminRecord(
  store: AdminStore,
  input: { label: string; handle: string; roleTitle: string; passcode: string }
): Promise<AdminStore> {
  const passSalt = generateSaltHex();
  const passHash = await hashSecretSalted(input.passcode.trim(), passSalt);
  const now = new Date().toISOString();
  const rec: SubAdminRecord = {
    id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label: input.label.trim(),
    handle: input.handle.trim(),
    roleTitle: input.roleTitle.trim() || 'School Coordinator',
    status: 'pending',
    passSalt,
    passHash,
    createdAt: now,
    updatedAt: now,
  };
  const next: AdminStore = {
    ...store,
    subAdmins: [rec, ...store.subAdmins],
  };
  saveAdminStore(next);
  return next;
}

export function updateSubAdminStatus(
  store: AdminStore,
  id: string,
  status: SubAdminStatus
): AdminStore {
  const next: AdminStore = {
    ...store,
    subAdmins: store.subAdmins.map((s) =>
      s.id === id ? { ...s, status, updatedAt: new Date().toISOString() } : s
    ),
  };
  saveAdminStore(next);
  return next;
}

export function removeSubAdminRecord(store: AdminStore, id: string): AdminStore {
  const next: AdminStore = {
    ...store,
    subAdmins: store.subAdmins.filter((s) => s.id !== id),
  };
  saveAdminStore(next);
  return next;
}

export function recordNonPiiPilotNote(code: string, summary: string): void {
  const store = loadAdminStore();
  const entry: AdminIssueEntry = {
    id: `iss-${Date.now()}`,
    code,
    summary: summary.slice(0, 180),
    createdAt: new Date().toISOString(),
  };
  saveAdminStore({
    ...store,
    localIssues: [entry, ...store.localIssues].slice(0, 50),
  });
}

export function isAdminPortalUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash.toLowerCase();
  if (hash === '#admin' || hash.startsWith('#admin/')) return true;
  const params = new URLSearchParams(window.location.search);
  return params.get('portal')?.toLowerCase() === 'admin';
}

export function clearAdminPortalUrl(): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  url.hash = '';
  url.searchParams.delete('portal');
  window.history.replaceState({}, '', url.pathname + url.search);
}
