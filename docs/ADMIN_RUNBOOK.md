# Orate — Master Admin & Operations Runbook

## 1. Master Admin (`SUM&SUN`) Access & Recovery Key
- **Hidden Entry Routes:** Append `/#admin` or `/?portal=admin` to the app URL. No Admin link, pill, or button is rendered in regular user views.
- **Credentials & Storage:**
  - Single permanent Master Admin handle: `SUM&SUN` (case-insensitive).
  - Verified strictly in-browser via **Web Crypto `SHA-256` + per-user random 16-byte salt** stored under `localStorage["orate_sumsun_admin_v1"]`. Plaintext passwords and recovery keys are never written to `localStorage`.
  - **Lockout Guard:** 5 consecutive failed attempts enforce a `60s` cooldown timer.
  - **Session Guard:** Authentication lives strictly in React memory; clicking **`Sign Out`**, refreshing, or navigating back immediately clears session access and strips `#admin` / `?portal=admin` from the URL.
- **Recovery Key Rotation:**
  1. Sign into `/#admin`.
  2. Under **Recovery Key (Salted SHA-256)**, click **`Generate New Key`** (or **`Rotate Key`**) and **`Download .TXT`**.

---

## 2. Vercel Serverless Backend (`/api/coach.ts` + `vercel.json`)
- **Server-Only Environment Variables (Vercel Project Settings → Environment Variables):**
  - `GEMINI_API_KEY`: Google Gemini API key (**NEVER** prefix with `VITE_`; read strictly inside `api/coach.ts`).
  - `GEMINI_MODEL` *(optional)*: Defaults to `gemini-helium` (using `@google/genai` `ai.models.generateContent` with `responseMimeType: "application/json"` and `temperature: 0.3`).
- **API & Rewrite Guardrails:**
  - `vercel.json` excludes `/api/*` from the SPA `/index.html` fallback rewrite.
  - `public/sw.js` (`orate-v2-clean`) purges older caches on activation and explicitly bypasses `/api/*` requests.
  - `POST /api/coach` validates `mode` (`draft` | `speak` | `pushback`), enforces a `4,000` character cap, and returns explicit HTTP status codes (`400`, `401`, `403`, `404`, `429`, `502`) with `{ error, code }` — never swallowing errors into `200` and never returning fake canned AI responses.
