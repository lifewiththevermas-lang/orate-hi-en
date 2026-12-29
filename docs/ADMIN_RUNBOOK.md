# Orate (Hindi → English) — Master Admin & Operations Runbook

## 1. Master Admin (`SUM&SUN`) Access & Recovery Key
- **Hidden Entry Routes:** Append `/#admin` or `/?portal=admin` to the app URL. No Admin link, pill, or button is rendered in Learner, Student, or Teacher views.
- **Credentials & Storage:**
  - Single permanent Master Admin handle: `SUM&SUN` (case-insensitive).
  - Verified strictly in-browser via **Web Crypto `SHA-256` + per-user random 16-byte salt** stored under `localStorage["orate_sumsun_admin_v1"]`. Plaintext passwords and recovery keys are never written to `localStorage`.
  - **Lockout Guard:** 5 consecutive failed attempts enforce a `60s` cooldown timer.
  - **Session Guard:** Authentication lives strictly in React memory; clicking **`Sign Out`**, refreshing, or navigating back immediately clears session access and strips `#admin` / `?portal=admin` from the URL.
- **Recovery Key Rotation:**
  1. Sign into `/#admin`.
  2. Under **Recovery Key (Salted SHA-256)**, click **`Generate New Key`** (or **`Rotate Key`**).
  3. Click **`Download .TXT`** (`orate-sumsun-recovery-key.txt`) and store it in an offline password vault.
  4. If the Master Password is forgotten, open `/#admin` → **`Use Recovery Key instead`**, enter `SUM&SUN`, the recovery key (`SUMSUN-XXXX-XXXX-XXXX`), and a new 8+ character password.

---

## 2. Vercel Environment Variables & Quota Checklist
Orate runs **100% offline/locally** (`harper.js` WASM grammar, CCC spelling, NGSL glosses, 3/2/1 speaking timers, Teacher Console) with **zero environment variables**. Server AI (`/api/coach`) is an optional enhancement.

- **Server-Only Variables (Vercel Project Settings → Environment Variables):**
  - `GEMINI_API_KEY`: Google Gemini API key (**NEVER** prefix with `VITE_`; read strictly inside `api/coach.ts`).
  - `GEMINI_MODEL` *(optional)*: Defaults to `gemini-2.5-flash`.
- **Quota & Error Guardrails (`api/coach.ts`):**
  - `GET /api/coach` exposes `{ ok: true, configured: boolean, model: string }` only (never exposes the key).
  - `POST /api/coach` enforces a `2,000` character draft cap, `Cache-Control: no-store`, and explicit upstream status mapping (`400`, `401`, `403`, `404`, `429` rate limit, `502` upstream error) — never swallowing errors into `200`.
  - Whenever `/api/coach` returns non-200 or the client is offline, `coachService.ts` falls back transparently and honestly to local rule-based coaching (`Local Coach Active`).
- **Google AI Studio / Cloud Quota Checklist:**
  - Set daily token/request budget alerts in Google Cloud / AI Studio before large school rollouts.
  - To pause AI spend immediately without redeploying code, remove `GEMINI_API_KEY` in Vercel and redeploy (or toggle off); all clients degrade gracefully to `Local Coach Active`.

---

## 3. Rollback Procedure
1. **Vercel Instant Rollback:** Open Vercel Dashboard → **Deployments** → select the last known-good production deployment → **Promote to Production** (completes in < 10 seconds).
2. **Git Rollback:**
   ```bash
   git log -n 5 --oneline
   git revert <bad-commit-sha>
   git push origin main
   ```
3. **Service Worker Cache Note:** If rolling back static assets after a major caching change, bump `CACHE_NAME` in `public/sw.js` so enrolled PWA clients refresh cleanly.

---

## 4. JSON Backup & Local Data Handling
- **Full Learner/Teacher Backup:** **Settings (⚙) → Export JSON** exports `orate-backup-YYYY-MM-DD.json` (automatically strips any local admin API key override). **Import JSON** restores state while preserving local key separation.
- **Safe Reset:** **Settings (⚙) → Start Fresh → Save Copy First & Reset** downloads a timestamped JSON backup before resetting `localStorage`.
- **Home Pack Merge Safety:** Importing `orate-home-pack-*.json` adds new words at Leitner Box 1 while preserving existing words' Leitner boxes, accuracy counts, and notes untouched.
