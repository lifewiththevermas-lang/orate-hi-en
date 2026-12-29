import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Download,
  KeyRound,
  Lock,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
} from 'lucide-react';
import type { OrateState } from '../types';
import {
  addSubAdminRecord,
  getRemainingLockoutSeconds,
  loadAdminStore,
  removeSubAdminRecord,
  resetWithRecoveryKey,
  setupMasterAdmin,
  updateSubAdminStatus,
  verifyMasterAdminLogin,
  type AdminStore,
} from '../services/adminAuthService';

interface AdminPortalViewProps {
  state: OrateState;
  onExitAdmin: () => void;
}

export const AdminPortalView: React.FC<AdminPortalViewProps> = ({
  state,
  onExitAdmin,
}) => {
  const [store, setStore] = useState<AdminStore>(() => loadAdminStore());
  const [authenticated, setAuthenticated] = useState(false);
  const [passphrase, setPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [recoveryInput, setRecoveryInput] = useState('');
  const [freshRecoveryKey, setFreshRecoveryKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lockoutSec, setLockoutSec] = useState<number>(() =>
    getRemainingLockoutSeconds(loadAdminStore())
  );

  // Sub-admin form state
  const [subLabel, setSubLabel] = useState('');
  const [subHandle, setSubHandle] = useState('');
  const [subRole, setSubRole] = useState('School Coordinator');
  const [subPass, setSubPass] = useState('');
  const [subMsg, setSubMsg] = useState<string | null>(null);

  useEffect(() => {
    const rem = getRemainingLockoutSeconds(store);
    setLockoutSec(rem);
    if (rem <= 0) return;
    const id = window.setInterval(() => {
      const next = getRemainingLockoutSeconds(store);
      setLockoutSec(next);
      if (next <= 0) window.clearInterval(id);
    }, 1000);
    return () => window.clearInterval(id);
  }, [store]);

  const isInitialized = Boolean(store.masterHash && store.masterSalt);

  const handleDownloadRecoveryKey = (keyText: string) => {
    const content = [
      'ORATE — SOLO MASTER ADMIN (SUM&SUN) RECOVERY KEY',
      '================================================',
      `Admin Handle: SUM&SUN`,
      `Recovery Key: ${keyText}`,
      `Generated At: ${new Date().toISOString()}`,
      '',
      'Store this file safely offline. Orate stores only a salted SHA-256 hash locally.',
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'orate-sumsun-recovery-key.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyRecoveryKey = async (keyText: string) => {
    try {
      await navigator.clipboard.writeText(keyText);
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleSetup = async () => {
    setError(null);
    if (passphrase.trim() !== confirmPassphrase.trim()) {
      setError('Passphrases do not match.');
      return;
    }
    const res = await setupMasterAdmin(passphrase);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setStore(res.store);
    setFreshRecoveryKey(res.recoveryKey);
    setPassphrase('');
    setConfirmPassphrase('');
    setAuthenticated(true);
  };

  const handleLogin = async () => {
    setError(null);
    const res = await verifyMasterAdminLogin(passphrase);
    setStore(res.store);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setPassphrase('');
    setAuthenticated(true);
  };

  const handleRecover = async () => {
    setError(null);
    const res = await resetWithRecoveryKey(recoveryInput, passphrase);
    setStore(res.store);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setFreshRecoveryKey(res.newRecoveryKey);
    setRecoveryInput('');
    setPassphrase('');
    setRecoveryMode(false);
    setAuthenticated(true);
  };

  const handleAddSubAdmin = async () => {
    setSubMsg(null);
    if (!subLabel.trim() || !subHandle.trim() || subPass.trim().length < 6) {
      setSubMsg('Enter name, handle, and a passcode (min 6 chars).');
      return;
    }
    const next = await addSubAdminRecord(store, {
      label: subLabel,
      handle: subHandle,
      roleTitle: subRole,
      passcode: subPass,
    });
    setStore(next);
    setSubLabel('');
    setSubHandle('');
    setSubPass('');
    setSubMsg('Sub-Admin added as Pending Approval (salted SHA-256).');
  };

  const handleLogout = () => {
    setAuthenticated(false);
    setFreshRecoveryKey(null);
    setPassphrase('');
    onExitAdmin();
  };

  // Non-PII Local Device Preview metrics (strictly counts, zero student names/emails)
  const totalStudents = state.teacher.classes.reduce(
    (acc, c) => acc + c.students.length,
    0
  );
  const vaultCount = Object.keys(state.vault).length;

  return (
    <div className="space-y-3">
      {/* Header Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/40 bg-indigo-500/15 px-3 py-1 text-xs font-bold text-indigo-200">
          <ShieldCheck className="h-3.5 w-3.5 text-indigo-300" />
          SUM&amp;SUN Master Admin
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/10 bg-[#111827] px-3 text-xs font-semibold text-slate-200 hover:border-amber-400/40 active:scale-[0.98]"
        >
          <LogOut className="h-3.5 w-3.5 text-amber-400" />
          {authenticated ? 'Logout' : 'Exit Admin'}
        </button>
      </div>

      {/* UNAUTHENTICATED: SETUP OR LOGIN */}
      {!authenticated && (
        <section className="space-y-3 rounded-2xl border border-indigo-500/30 bg-[#111827] p-4">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-teal-400" />
            <h1 className="text-base font-bold text-white">
              {!isInitialized
                ? 'Initialize Solo Master Admin (SUM&SUN)'
                : recoveryMode
                  ? 'Recover Master Admin Access'
                  : 'Master Admin Sign In (SUM&SUN)'}
            </h1>
          </div>

          <p className="text-xs leading-relaxed text-slate-400">
            Protected with local Web Crypto SHA-256 + per-user random salt and
            lockout cooldown. Zero credentials leave this device.
          </p>

          {lockoutSec > 0 && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs font-semibold text-amber-200">
              <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400" />
              <span className="tabular-nums">
                Lockout active — retry in {lockoutSec}s.
              </span>
            </div>
          )}

          {!isInitialized ? (
            <div className="space-y-2.5">
              <input
                type="password"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                placeholder="Create Master Passphrase (min 8 chars)"
                autoComplete="new-password"
                className="min-h-[48px] w-full rounded-xl border border-white/10 bg-slate-950/70 px-3.5 text-base text-slate-100 focus:border-teal-400 focus:outline-none"
              />
              <input
                type="password"
                value={confirmPassphrase}
                onChange={(e) => setConfirmPassphrase(e.target.value)}
                placeholder="Confirm Master Passphrase"
                autoComplete="new-password"
                className="min-h-[48px] w-full rounded-xl border border-white/10 bg-slate-950/70 px-3.5 text-base text-slate-100 focus:border-teal-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSetup}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-teal-500 px-4 text-sm font-bold text-slate-950 active:scale-[0.98]"
              >
                <KeyRound className="h-4 w-4" />
                Set Master Passphrase &amp; Generate Recovery Key
              </button>
            </div>
          ) : recoveryMode ? (
            <div className="space-y-2.5">
              <input
                type="text"
                value={recoveryInput}
                onChange={(e) => setRecoveryInput(e.target.value)}
                placeholder="SUMSUN-XXXX-XXXX-XXXX"
                className="min-h-[48px] w-full rounded-xl border border-white/10 bg-slate-950/70 px-3.5 text-base text-slate-100 focus:border-teal-400 focus:outline-none"
              />
              <input
                type="password"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                placeholder="New Master Passphrase (min 8 chars)"
                autoComplete="new-password"
                className="min-h-[48px] w-full rounded-xl border border-white/10 bg-slate-950/70 px-3.5 text-base text-slate-100 focus:border-teal-400 focus:outline-none"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={lockoutSec > 0}
                  onClick={handleRecover}
                  className="flex min-h-[48px] flex-1 items-center justify-center rounded-xl bg-teal-500 px-3 text-xs font-bold text-slate-950 disabled:opacity-50"
                >
                  Reset with Recovery Key
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRecoveryMode(false);
                    setError(null);
                  }}
                  className="min-h-[48px] rounded-xl border border-white/10 px-3 text-xs text-slate-300"
                >
                  Back
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <input
                type="password"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                placeholder="Enter SUM&SUN Master Passphrase"
                autoComplete="current-password"
                className="min-h-[48px] w-full rounded-xl border border-white/10 bg-slate-950/70 px-3.5 text-base text-slate-100 focus:border-teal-400 focus:outline-none"
              />
              <button
                type="button"
                disabled={lockoutSec > 0}
                onClick={handleLogin}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-teal-500 px-4 text-sm font-bold text-slate-950 active:scale-[0.98] disabled:opacity-50"
              >
                <Lock className="h-4 w-4" />
                Unlock Admin Portal
              </button>
              <button
                type="button"
                onClick={() => {
                  setRecoveryMode(true);
                  setError(null);
                }}
                className="w-full py-1 text-center text-xs font-medium text-indigo-300 hover:text-indigo-200"
              >
                Use Recovery Key instead
              </button>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-amber-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>{error}</span>
            </div>
          )}
        </section>
      )}

      {/* AUTHENTICATED ADMIN DASHBOARD */}
      {authenticated && (
        <div className="space-y-3">
          {freshRecoveryKey && (
            <section className="space-y-2.5 rounded-2xl border border-amber-500/45 bg-amber-500/10 p-3.5">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-200">
                <KeyRound className="h-4 w-4 text-amber-400" />
                Save Your One-Time Recovery Key Now
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-950/80 px-3 py-2 text-center font-mono text-sm font-bold tracking-wider text-teal-200">
                {freshRecoveryKey}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleDownloadRecoveryKey(freshRecoveryKey)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 text-xs font-bold text-slate-950 active:scale-[0.98]"
                >
                  <Download className="h-4 w-4" />
                  Download .TXT
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyRecoveryKey(freshRecoveryKey)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-slate-950/70 px-3 text-xs font-semibold text-slate-200 active:scale-[0.98]"
                >
                  <Copy className="h-4 w-4" />
                  {copiedKey ? 'Copied' : 'Copy Key'}
                </button>
              </div>
            </section>
          )}

          {/* Non-PII Local Device Preview */}
          <section className="space-y-2.5 rounded-2xl border border-white/10 bg-[#111827] p-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-teal-300">
                Local Device Preview (Non-PII)
              </h2>
              <span className="rounded-full bg-teal-500/15 px-2 py-0.5 text-[10px] font-bold text-teal-200">
                Zero Student PII
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-white/10 bg-slate-950/60 p-2.5">
                <div className="text-[10px] text-slate-400">Classes / Roster</div>
                <div className="tabular-nums mt-0.5 text-sm font-bold text-white">
                  {state.teacher.classes.length} / {totalStudents}
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-950/60 p-2.5">
                <div className="text-[10px] text-slate-400">Vault / CCC</div>
                <div className="tabular-nums mt-0.5 text-sm font-bold text-teal-300">
                  {vaultCount} / {state.metrics.cccAccuracy}%
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-950/60 p-2.5">
                <div className="text-[10px] text-slate-400">Habit / Issues</div>
                <div className="tabular-nums mt-0.5 text-sm font-bold text-amber-300">
                  D{state.metrics.daysCompleted} / {store.localIssues.length}
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-white/5 bg-slate-950/50 px-3 py-2 text-[11px] text-slate-400">
              <span>Engine: {state.ai.apiKey.trim() ? 'BYOK Gemini' : 'Offline Local'}</span>
              <span className="tabular-nums">Schema v{state.schemaVersion}</span>
            </div>
          </section>

          {/* Sub-Admin Approval / Suspension */}
          <section className="space-y-3 rounded-2xl border border-white/10 bg-[#111827] p-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                Sub-Admin Approval &amp; Suspension
              </h2>
              <span className="tabular-nums text-[11px] text-slate-400">
                {store.subAdmins.length} total
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={subLabel}
                onChange={(e) => setSubLabel(e.target.value)}
                placeholder="Sub-Admin Name"
                className="min-h-[46px] w-full rounded-xl border border-white/10 bg-slate-950/70 px-3 text-base text-slate-100 focus:border-teal-400 focus:outline-none"
              />
              <input
                type="text"
                value={subHandle}
                onChange={(e) => setSubHandle(e.target.value)}
                placeholder="Handle / ID"
                className="min-h-[46px] w-full rounded-xl border border-white/10 bg-slate-950/70 px-3 text-base text-slate-100 focus:border-teal-400 focus:outline-none"
              />
              <input
                type="text"
                value={subRole}
                onChange={(e) => setSubRole(e.target.value)}
                placeholder="Role Title"
                className="min-h-[46px] w-full rounded-xl border border-white/10 bg-slate-950/70 px-3 text-base text-slate-100 focus:border-teal-400 focus:outline-none"
              />
              <input
                type="password"
                value={subPass}
                onChange={(e) => setSubPass(e.target.value)}
                placeholder="Temp Pass (6+)"
                className="min-h-[46px] w-full rounded-xl border border-white/10 bg-slate-950/70 px-3 text-base text-slate-100 focus:border-teal-400 focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={handleAddSubAdmin}
              className="flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-xl border border-indigo-400/40 bg-indigo-500/15 text-xs font-bold text-indigo-200 active:scale-[0.98]"
            >
              <UserPlus className="h-4 w-4" />
              Register Sub-Admin (Pending)
            </button>

            {subMsg && (
              <p className="flex items-center gap-1.5 text-xs text-teal-300">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                {subMsg}
              </p>
            )}

            {store.subAdmins.length > 0 && (
              <div className="space-y-2">
                {store.subAdmins.map((sub) => (
                  <div
                    key={sub.id}
                    className="space-y-2 rounded-xl border border-white/10 bg-slate-950/60 p-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-slate-100">
                          {sub.label}{' '}
                          <span className="font-normal text-slate-400">
                            (@{sub.handle})
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {sub.roleTitle}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          sub.status === 'approved'
                            ? 'bg-teal-500/20 text-teal-200'
                            : sub.status === 'suspended'
                              ? 'bg-amber-500/20 text-amber-200'
                              : 'bg-indigo-500/20 text-indigo-200'
                        }`}
                      >
                        {sub.status}
                      </span>
                    </div>

                    <div className="flex gap-1.5">
                      {sub.status !== 'approved' && (
                        <button
                          type="button"
                          onClick={() =>
                            setStore(updateSubAdminStatus(store, sub.id, 'approved'))
                          }
                          className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1 rounded-lg bg-teal-500/20 text-[11px] font-bold text-teal-200"
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          Approve
                        </button>
                      )}
                      {sub.status !== 'suspended' && (
                        <button
                          type="button"
                          onClick={() =>
                            setStore(updateSubAdminStatus(store, sub.id, 'suspended'))
                          }
                          className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1 rounded-lg bg-amber-500/15 text-[11px] font-bold text-amber-200"
                        >
                          <UserX className="h-3.5 w-3.5" />
                          Suspend
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setStore(removeSubAdminRecord(store, sub.id))
                        }
                        aria-label={`Remove ${sub.label}`}
                        className="flex min-h-[38px] w-10 items-center justify-center rounded-lg border border-white/10 text-slate-400 hover:text-amber-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
