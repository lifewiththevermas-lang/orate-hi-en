import type { AiSettings, QuickPolishResult } from '../types';

const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

async function callGemini(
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
  if (!ai.apiKey.trim()) {
    return { ok: false, message: 'Enter a Gemini API key first.' };
  }
  try {
    const reply = await callGemini(
      [{ text: 'Reply with two words: Orate Ready' }],
      ai,
      false
    );
    return reply
      ? { ok: true, message: `Connected (${ai.model}): "${reply.slice(0, 40)}"` }
      : { ok: false, message: 'Empty response from Gemini API.' };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Connection failed',
    };
  }
}

export async function polishDraftHindiToEnglish(params: {
  draft: string;
  ai: AiSettings;
}): Promise<QuickPolishResult> {
  const { draft, ai } = params;

  if (ai.apiKey.trim()) {
    try {
      const prompt = `You are Orate, a warm English communication coach for Hindi-background learners.
Rewrite the draft into 3 natural English tones + 1 short English principle note + 1 short Hindi bridge explanation.
Return STRICT JSON:
{"executiveDirect":"...","warmDiplomatic":"...","assertiveBoundary":"...","chanakyaNoteEn":"...","chanakyaNoteHi":"..."}
Draft: """${draft}"""`;
      const raw = await callGemini([{ text: prompt }], ai, true);
      if (raw) {
        const parsed = JSON.parse(
          raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim()
        ) as Omit<QuickPolishResult, 'source'>;
        if (parsed.executiveDirect && parsed.warmDiplomatic && parsed.assertiveBoundary) {
          return { ...parsed, source: 'ai' };
        }
      }
    } catch {
      // fall through cleanly to deterministic local mode
    }
  }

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
