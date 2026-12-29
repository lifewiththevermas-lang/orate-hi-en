import { GoogleGenAI, Type, type Schema } from '@google/genai';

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

const MAX_INPUT_CHARS = 4000;

function extractUpstreamStatus(err: unknown): number {
  if (err && typeof err === 'object') {
    const maybeStatus = (err as { status?: unknown; code?: unknown }).status;
    if (typeof maybeStatus === 'number') {
      if (maybeStatus === 400) return 400;
      if (maybeStatus === 401 || maybeStatus === 403) return maybeStatus;
      if (maybeStatus === 404) return 404;
      if (maybeStatus === 429) return 429;
    }
  }
  const msg = err instanceof Error ? err.message : String(err ?? '');
  if (/\b429\b|quota|rate.?limit|resource_exhausted/i.test(msg)) return 429;
  if (/\b401\b|unauthenticated|invalid api key|api_key_invalid/i.test(msg)) return 401;
  if (/\b403\b|permission_denied|forbidden/i.test(msg)) return 403;
  if (/\b404\b|not_found|not found/i.test(msg)) return 404;
  if (/\b400\b|invalid_argument/i.test(msg)) return 400;
  return 502;
}

function buildSchema(
  mode: 'draft' | 'speak' | 'pushback',
  hindiBridge: boolean
): Schema {
  const hindiProp: Record<string, Schema> = hindiBridge
    ? {
        hindiNote: {
          type: Type.STRING,
          description:
            '1 concise, natural everyday Hindi line explaining the strategic shift (not textbook translation).',
        },
      }
    : {};

  if (mode === 'draft') {
    return {
      type: Type.OBJECT,
      properties: {
        rewrite: {
          type: Type.STRING,
          description: 'Ready-to-send calibrated rewrite matching the requested stance.',
        },
        structuralCritique: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description:
            '1 to 2 sharp structural framing bullets explaining why the original leaked authority or clarity (never nitpick minor typos).',
        },
        ruleApplied: {
          type: Type.STRING,
          description:
            '1 timeless executive communication principle applied (e.g., Lead With the Decision, Say Less Than Necessary).',
        },
        ...hindiProp,
      },
      required: [
        'rewrite',
        'structuralCritique',
        'ruleApplied',
        ...(hindiBridge ? ['hindiNote'] : []),
      ],
    };
  }

  if (mode === 'speak') {
    return {
      type: Type.OBJECT,
      properties: {
        strongestLine: {
          type: Type.STRING,
          description: 'The sharpest phrase or beat from the transcript (or what worked best).',
        },
        mainLeak: {
          type: Type.STRING,
          description:
            'The single biggest structural leak against the framework (e.g., rambling opener, missing proof, weak close).',
        },
        concreteAdjustment: {
          type: Type.STRING,
          description: '1 concrete, immediately actionable adjustment to apply on Attempt 2.',
        },
        ...hindiProp,
      },
      required: [
        'strongestLine',
        'mainLeak',
        'concreteAdjustment',
        ...(hindiBridge ? ['hindiNote'] : []),
      ],
    };
  }

  return {
    type: Type.OBJECT,
    properties: {
      readTheRoom: {
        type: Type.STRING,
        description: 'What the other person is actually testing beneath the surface.',
      },
      trapAssessment: {
        type: Type.STRING,
        description:
          'Direct assessment of whether the user got defensive, over-explained, or held frame cleanly.',
      },
      calmDiplomaticLine: {
        type: Type.STRING,
        description: 'Ready-to-use counter-line that is calm, composed, and collaborative.',
      },
      firmBoundaryLine: {
        type: Type.STRING,
        description: 'Ready-to-use counter-line that sets a crisp, dignified boundary.',
      },
      ruleToRemember: {
        type: Type.STRING,
        description:
          '1 concise strategic principle (defensive & dignified, never manipulative or cruel).',
      },
      ...hindiProp,
    },
    required: [
      'readTheRoom',
      'trapAssessment',
      'calmDiplomaticLine',
      'firmBoundaryLine',
      'ruleToRemember',
      ...(hindiBridge ? ['hindiNote'] : []),
    ],
  };
}

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');

  const apiKey = process.env.GEMINI_API_KEY?.trim() ?? '';
  // Default to current non-deprecated Gemini model (`gemini-helium`), honoring explicit GEMINI_MODEL env var
  const rawModel = process.env.GEMINI_MODEL?.trim() || 'gemini-helium';
  const model = /^gemini-[12]\./.test(rawModel) ? 'gemini-helium' : rawModel;

  if (req.method === 'GET') {
    res.status(200).json({
      ok: true,
      configured: Boolean(apiKey),
      model,
    });
    return;
  }

  if (req.method !== 'POST') {
    res
      .status(405)
      .json({ error: 'Method not allowed.', code: 'METHOD_NOT_ALLOWED' });
    return;
  }

  if (!apiKey) {
    res.status(401).json({
      error:
        'Server GEMINI_API_KEY is not configured. Configure GEMINI_API_KEY in Vercel environment variables.',
      code: 'MISSING_API_KEY',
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
    res
      .status(400)
      .json({ error: 'Invalid JSON request payload.', code: 'INVALID_JSON' });
    return;
  }

  const mode = String(body.mode ?? '');
  const hindiBridge = Boolean(body.hindiBridge);

  if (mode === 'ping') {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const pingRes = await ai.models.generateContent({
        model,
        contents: 'Reply with JSON: {"status":"Orate Live"}',
        config: {
          temperature: 0.1,
          responseMimeType: 'application/json',
        },
      });
      if (!pingRes.text) {
        res.status(502).json({
          error: 'Empty response from Gemini.',
          code: 'EMPTY_MODEL_RESPONSE',
        });
        return;
      }
      res.status(200).json({ ok: true, model });
      return;
    } catch (err) {
      const codeNum = extractUpstreamStatus(err);
      res.status(codeNum).json({
        error: err instanceof Error ? err.message : 'Gemini connection failed.',
        code: `UPSTREAM_${codeNum}`,
      });
      return;
    }
  }

  if (mode !== 'draft' && mode !== 'speak' && mode !== 'pushback') {
    res.status(400).json({
      error: 'Invalid coaching mode. Expected "draft", "speak", or "pushback".',
      code: 'INVALID_MODE',
    });
    return;
  }

  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!text) {
    res.status(400).json({
      error: 'Input text or transcript is required.',
      code: 'EMPTY_INPUT',
    });
    return;
  }
  if (text.length > MAX_INPUT_CHARS) {
    res.status(400).json({
      error: `Input exceeds ${MAX_INPUT_CHARS} character limit.`,
      code: 'INPUT_TOO_LONG',
    });
    return;
  }

  const hindiDirective = hindiBridge
    ? '\nAlso include "hindiNote": 1 concise, natural Hindi coaching explanation of the core strategic shift (everyday spoken Hindi, never stiff textbook wording).'
    : '';

  let prompt = '';
  if (mode === 'draft') {
    const stance = String(body.stance ?? 'executive-direct');
    const subtleWit = Boolean(body.subtleWit);
    prompt = `You are Orate, a sharp executive communication & composure coach for adults.
Task: Reframe and polish the user's rough draft.
Requested Stance: ${stance}
Subtle Wit: ${subtleWit ? 'ON — add light, dignified, defensive wit without being snarky or cringey.' : 'OFF — keep it clean and grounded.'}

Rules:
- Produce a ready-to-send rewrite that commands respect and removes hedging, apologies, or rambling.
- Provide 1–2 sharp structural critique bullets explaining WHY the original leaked clarity or authority (focus on framing, order, and leverage — never nitpick typos).
- Name 1 timeless communication principle applied.${hindiDirective}

User Draft:
"""${text}"""`;
  } else if (mode === 'speak') {
    const framework = String(body.framework ?? 'hook-point-proof');
    const topic = typeof body.topic === 'string' ? body.topic.trim().slice(0, 400) : '';
    const wpm = typeof body.wpm === 'number' ? body.wpm : 0;
    const fillers = typeof body.fillers === 'number' ? body.fillers : 0;
    const durationSec = typeof body.durationSec === 'number' ? body.durationSec : 0;
    prompt = `You are Orate, an executive spoken-delivery coach.
Evaluate this spoken attempt against the "${framework}" framework.
Topic / Prompt: "${topic || 'General executive speaking'}"
Observed Telemetry: ${durationSec}s duration, ${wpm} WPM, ${fillers} filler words.

Rules:
- Quote or summarize the "strongestLine" from their delivery.
- Identify the single "mainLeak" (e.g., buried the lead, missing concrete proof, trailed off at the close, rushed pacing).
- Give "concreteAdjustment": 1 specific, immediately playable change for Attempt 2.${hindiDirective}

Transcript:
"""${text}"""`;
  } else {
    const scenarioPrompt =
      typeof body.scenarioPrompt === 'string'
        ? body.scenarioPrompt.trim().slice(0, 500)
        : 'High-pressure pushback';
    const category = String(body.category ?? 'Executive');
    prompt = `You are Orate, a modern Chanakya-inspired composure and frame-control coach for high-stakes workplace and life conversations.
Category: ${category}
Pressure Line / Situation: "${scenarioPrompt}"
User's Live Response:
"""${text}"""

Rules:
- "readTheRoom": Explain in 1–2 crisp sentences what the other person is actually testing beneath the surface.
- "trapAssessment": Honestly assess whether the user's response held frame or fell into defensiveness, over-explaining, or appeasement.
- Provide 2 stronger, ready-to-speak counter-lines: "calmDiplomaticLine" and "firmBoundaryLine".
- "ruleToRemember": 1 concise strategic principle — strictly defensive, composed, and dignified (never manipulative, deceptive, or cruel).${hindiDirective}`;
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        temperature: 0.3,
        responseMimeType: 'application/json',
        responseJsonSchema: buildSchema(mode, hindiBridge),
      },
    });

    const rawText = response.text?.trim() ?? '';
    if (!rawText) {
      res.status(502).json({
        error: 'Model returned an empty payload.',
        code: 'EMPTY_MODEL_RESPONSE',
      });
      return;
    }

    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    if (mode === 'draft' && Array.isArray(parsed.structuralCritique)) {
      parsed.structuralCritique = (parsed.structuralCritique as unknown[])
        .map((item) => String(item).trim())
        .filter(Boolean)
        .slice(0, 2);
    }

    res.status(200).json({ ok: true, mode, model, data: parsed });
  } catch (err) {
    const status = extractUpstreamStatus(err);
    res.status(status).json({
      error:
        err instanceof Error
          ? err.message
          : 'Upstream AI coaching service failed.',
      code: `UPSTREAM_${status}`,
    });
  }
}
