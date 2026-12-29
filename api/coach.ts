/**
 * Vercel Serverless Route: /api/coach
 * Reads process.env.GEMINI_API_KEY and optional process.env.GEMINI_MODEL strictly on the server.
 * Never exposes keys to the client and never swallows upstream failures into silent 200 responses.
 */

declare const process: { env: Record<string, string | undefined> };

interface VercelRequest {
  method?: string;
  body?: unknown;
}

interface VercelResponse {
  status: (code: number) => VercelResponse;
  setHeader: (name: string, value: string) => void;
  json: (payload: unknown) => void;
}

const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

function mapUpstreamStatus(status: number): number {
  if (status === 400) return 400;
  if (status === 401 || status === 403) return status;
  if (status === 404) return 404;
  if (status === 429) return 429;
  return 502;
}

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');

  const apiKey = process.env.GEMINI_API_KEY?.trim() ?? '';
  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';

  if (req.method === 'GET') {
    res.status(200).json({
      ok: true,
      configured: Boolean(apiKey),
      model,
    });
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method not allowed.' });
    return;
  }

  if (!apiKey) {
    res.status(503).json({
      ok: false,
      code: 'AI_NOT_CONFIGURED',
      error: 'Server GEMINI_API_KEY is not configured; using Local Coach.',
    });
    return;
  }

  const body =
    typeof req.body === 'string'
      ? (() => {
          try {
            return JSON.parse(req.body) as Record<string, unknown>;
          } catch {
            return null;
          }
        })()
      : (req.body as Record<string, unknown> | null);

  if (!body || typeof body !== 'object') {
    res.status(400).json({ ok: false, error: 'Invalid JSON request body.' });
    return;
  }

  const action = String(body.action ?? 'polish');
  if (action !== 'ping' && action !== 'polish') {
    res.status(400).json({ ok: false, error: 'Unsupported coach action.' });
    return;
  }

  const draft = typeof body.draft === 'string' ? body.draft.trim() : '';
  if (action === 'polish' && !draft) {
    res.status(400).json({ ok: false, error: 'Draft text is required.' });
    return;
  }

  const prompt =
    action === 'ping'
      ? 'Reply with two words: Orate Ready'
      : `You are Orate, a warm English communication coach for Hindi-background learners.
Rewrite the draft into 3 natural English tones + 1 short English principle note + 1 short Hindi bridge explanation.
Return STRICT JSON:
{"executiveDirect":"...","warmDiplomatic":"...","assertiveBoundary":"...","chanakyaNoteEn":"...","chanakyaNoteHi":"..."}
Draft: """${draft.slice(0, 2000)}"""`;

  try {
    const upstream = await fetch(
      `${GEMINI_BASE}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig:
            action === 'polish'
              ? { temperature: 0.4, responseMimeType: 'application/json' }
              : { temperature: 0.4 },
        }),
      }
    );

    if (!upstream.ok) {
      const mapped = mapUpstreamStatus(upstream.status);
      res.status(mapped).json({
        ok: false,
        code: `UPSTREAM_${upstream.status}`,
        error: `Gemini upstream error (HTTP ${upstream.status}).`,
      });
      return;
    }

    const data = (await upstream.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text =
      data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? '';
    if (!text) {
      res.status(502).json({
        ok: false,
        code: 'EMPTY_UPSTREAM_RESPONSE',
        error: 'Gemini returned an empty response.',
      });
      return;
    }

    if (action === 'ping') {
      res.status(200).json({ ok: true, model, reply: text.slice(0, 40) });
      return;
    }

    const cleaned = text
      .replace(/^```json\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    const parsed = JSON.parse(cleaned) as {
      executiveDirect?: string;
      warmDiplomatic?: string;
      assertiveBoundary?: string;
      chanakyaNoteEn?: string;
      chanakyaNoteHi?: string;
    };

    if (
      !parsed.executiveDirect ||
      !parsed.warmDiplomatic ||
      !parsed.assertiveBoundary
    ) {
      res.status(502).json({
        ok: false,
        code: 'INVALID_UPSTREAM_JSON',
        error: 'Gemini returned incomplete polish fields.',
      });
      return;
    }

    res.status(200).json({
      ok: true,
      result: {
        executiveDirect: parsed.executiveDirect,
        warmDiplomatic: parsed.warmDiplomatic,
        assertiveBoundary: parsed.assertiveBoundary,
        chanakyaNoteEn:
          parsed.chanakyaNoteEn || 'Clear, calm wording strengthens your message.',
        chanakyaNoteHi:
          parsed.chanakyaNoteHi || 'हिंदी संकेत: स्पष्ट और शांत वाक्य अधिक प्रभावशाली होते हैं।',
        source: 'ai',
      },
    });
  } catch (err) {
    res.status(502).json({
      ok: false,
      code: 'UPSTREAM_FETCH_ERROR',
      error:
        err instanceof Error ? err.message : 'Failed to reach Gemini upstream.',
    });
  }
}
