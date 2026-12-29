import type { AiSettings, QuickPolishResult } from '../types';

const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

export async function checkServerAiStatus(): Promise<{
  configured: boolean;
  model?: string;
}> {
  try {
    const res = await fetch('/api/coach', { method: 'GET' });
    if (!res.ok) return { configured: false };
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) return { configured: false };
    const data = (await res.json()) as { configured?: boolean; model?: string };
    return {
      configured: Boolean(data.configured),
      model: data.model,
    };
  } catch {
    return { configured: false };
  }
}

async function callGeminiDirect(
  parts: Record<string, unknown>[],
  ai: AiSettings,
  expectJson = true
): Promise<string | null> {
  const key = ai.apiKey.trim();
  if (!key) return null;
  const model = ai.model || 'gemini-2.5-flash';
  const res = await fetch(
    `${GEMINI_BASE}/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(key)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: expectJson
          ? { temperature: 0.4, responseMimeType: 'application/json' }
          : { temperature: 0.6 },
      }),
    }
  );
  if (!res.ok) throw new Error(`Gemini API HTTP ${res.status}`);
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? null;
}

export async function testGeminiConnection(
  ai: AiSettings
): Promise<{ ok: boolean; message: string }> {
  // If Admin entered a local override key, test it directly
  if (ai.apiKey.trim()) {
    try {
      const reply = await callGeminiDirect(
        [{ text: 'Reply with two words: Orate Ready' }],
        ai,
        false
      );
      return reply
        ? {
            ok: true,
            message: `Local override connected (${ai.model}): "${reply.slice(0, 40)}"`,
          }
        : { ok: false, message: 'Empty response from Gemini API.' };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Connection failed',
      };
    }
  }

  // Otherwise test the server-level Vercel /api/coach route
  try {
    const res = await fetch('/api/coach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'ping' }),
    });
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      return {
        ok: false,
        message:
          'Server /api/coach is not active in local preview. Enter a local override key or deploy to Vercel with GEMINI_API_KEY.',
      };
    }
    const data = (await res.json()) as {
      ok?: boolean;
      model?: string;
      reply?: string;
      error?: string;
    };
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        message: data.error || `Server AI unavailable (HTTP ${res.status}).`,
      };
    }
    return {
      ok: true,
      message: `Server AI connected (${data.model || 'gemini'}): "${(data.reply || 'Ready').slice(0, 40)}"`,
    };
  } catch {
    return {
      ok: false,
      message: 'Offline or server /api/coach unreachable. Local Coach remains active.',
    };
  }
}

export async function polishDraftHindiToEnglish(params: {
  draft: string;
  ai: AiSettings;
  serverAiConfigured?: boolean;
}): Promise<QuickPolishResult> {
  const { draft, ai, serverAiConfigured } = params;

  // 1. Admin local override key (if explicitly configured in #admin)
  if (ai.apiKey.trim()) {
    try {
      const prompt = `You are Orate, a warm English communication coach for Hindi-background learners.
Rewrite the draft into 3 natural English tones + 1 short English principle note + 1 short Hindi bridge explanation.
Return STRICT JSON:
{"executiveDirect":"...","warmDiplomatic":"...","assertiveBoundary":"...","chanakyaNoteEn":"...","chanakyaNoteHi":"..."}
Draft: """${draft}"""`;
      const raw = await callGeminiDirect([{ text: prompt }], ai, true);
      if (raw) {
        const parsed = JSON.parse(
          raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim()
        ) as Omit<QuickPolishResult, 'source'>;
        if (
          parsed.executiveDirect &&
          parsed.warmDiplomatic &&
          parsed.assertiveBoundary
        ) {
          return { ...parsed, source: 'ai' };
        }
      }
    } catch {
      // fall through honestly to local coach
    }
  } else if (serverAiConfigured) {
    // 2. Server-level Vercel /api/coach route
    try {
      const res = await fetch('/api/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'polish', draft }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          ok?: boolean;
          result?: QuickPolishResult;
        };
        if (data.ok && data.result?.executiveDirect) {
          return { ...data.result, source: 'ai' };
        }
      }
    } catch {
      // fall through honestly to local coach
    }
  }

  // 3. Honest deterministic offline local coach
  const cleaned = draft
    .trim()
    .replace(/\s+/g, ' ')
    .replace(
      /\b(hey,?\s*)?(just wanted to check in( again)?,?\s*|just wanted to\s+|sorry to bother you,?\s*|actually,?\s*|basically,?\s*)/gi,
      ''
    )
    .replace(/\brevert back\b/gi, 'reply')
    .replace(/\basap\b/gi, 'by end of day')
    .replace(/!+/g, '.')
    .replace(/^[,.\s]+/, '')
    .trim();

  const core = cleaned
    ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1)
    : 'Let us align on the next step today.';
  const sentence = /[.?!]$/.test(core) ? core : `${core}.`;

  return {
    executiveDirect: `Bottom line: ${sentence} Please confirm timing so we stay on track.`,
    warmDiplomatic: `Thanks for your help on this. ${sentence} Let me know what works best on your side.`,
    assertiveBoundary: `I appreciate you reaching out. ${sentence} To protect quality on my current commitments, this is what I can reliably support.`,
    chanakyaNoteEn:
      'Local Coach Rule: Remove hedging openers ("just", "sorry") so your message sounds calm and clear.',
    chanakyaNoteHi:
      'हिंदी संकेत: शुरुआत से "just" और "sorry" हटाने पर आपका संदेश शांत और आत्मविश्वासी लगता है।',
    source: 'local',
  };
}
