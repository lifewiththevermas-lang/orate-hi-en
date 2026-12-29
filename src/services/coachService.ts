import type {
  AiOverrideSettings,
  DraftCoachResponse,
  DraftStance,
  PushbackCoachResponse,
  SpeakCoachResponse,
  SpeakFrameworkId,
} from '../types';

const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

export class CoachApiError extends Error {
  public readonly code: string;
  public readonly status: number;

  constructor(message: string, code = 'COACH_ERROR', status = 500) {
    super(message);
    this.name = 'CoachApiError';
    this.code = code;
    this.status = status;
  }
}

export async function checkServerCoachStatus(): Promise<{
  configured: boolean;
  reachable: boolean;
  model?: string;
}> {
  try {
    const res = await fetch('/api/coach', { method: 'GET' });
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) {
      return { configured: false, reachable: false };
    }
    const data = (await res.json()) as {
      configured?: boolean;
      model?: string;
    };
    return {
      configured: Boolean(data.configured),
      reachable: true,
      model: data.model,
    };
  } catch {
    return { configured: false, reachable: false };
  }
}

async function callAdminLocalOverride<T>(
  prompt: string,
  ai: AiOverrideSettings
): Promise<T> {
  const key = ai.apiKey.trim();
  const model =
    !ai.model || /^gemini-[12]\./.test(ai.model) ? 'gemini-helium' : ai.model;
  const res = await fetch(
    `${GEMINI_BASE}/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(key)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: 'application/json',
        },
      }),
    }
  );
  if (!res.ok) {
    throw new CoachApiError(
      `Gemini override returned HTTP ${res.status}.`,
      `OVERRIDE_${res.status}`,
      res.status
    );
  }
  const payload = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const raw = payload.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? '';
  if (!raw) {
    throw new CoachApiError(
      'Empty JSON response from Gemini override.',
      'EMPTY_RESPONSE',
      502
    );
  }
  return JSON.parse(
    raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim()
  ) as T;
}

async function postServerCoach<T>(
  payload: Record<string, unknown>
): Promise<T> {
  let res: Response;
  try {
    res = await fetch('/api/coach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new CoachApiError(
      'Network offline or /api/coach unreachable. Check your connection and tap Retry.',
      'NETWORK_OFFLINE',
      0
    );
  }

  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) {
    throw new CoachApiError(
      `Server /api/coach endpoint unavailable (HTTP ${res.status || 404}). Deploy on Vercel with GEMINI_API_KEY to enable live AI coaching.`,
      'API_ROUTE_UNAVAILABLE',
      res.status || 404
    );
  }

  const json = (await res.json()) as {
    ok?: boolean;
    data?: T;
    error?: string;
    code?: string;
  };

  if (!res.ok || !json.ok || !json.data) {
    throw new CoachApiError(
      json.error || `Coach API failed (HTTP ${res.status}).`,
      json.code || `HTTP_${res.status}`,
      res.status
    );
  }

  return json.data;
}

export async function testCoachConnection(
  ai: AiOverrideSettings
): Promise<{ ok: boolean; message: string }> {
  if (ai.apiKey.trim()) {
    try {
      await callAdminLocalOverride<{ status?: string }>(
        'Return JSON: {"status":"Orate Live"}',
        ai
      );
      return {
        ok: true,
        message: `Local override connected (${ai.model || 'gemini-helium'}).`,
      };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Local override failed.',
      };
    }
  }

  try {
    const res = await fetch('/api/coach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'ping' }),
    });
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      return {
        ok: false,
        message:
          'Server /api/coach is not running in static Vite preview. Enter a local override key or run on Vercel.',
      };
    }
    const data = (await res.json()) as {
      ok?: boolean;
      model?: string;
      error?: string;
    };
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        message: data.error || `Server returned HTTP ${res.status}.`,
      };
    }
    return {
      ok: true,
      message: `Server /api/coach live (${data.model || 'gemini-helium'}).`,
    };
  } catch {
    return { ok: false, message: 'Network unreachable.' };
  }
}

export async function runDraftCoach(params: {
  text: string;
  stance: DraftStance;
  subtleWit: boolean;
  hindiBridge: boolean;
  aiOverride: AiOverrideSettings;
}): Promise<DraftCoachResponse> {
  const { text, stance, subtleWit, hindiBridge, aiOverride } = params;
  if (aiOverride.apiKey.trim()) {
    const prompt = `You are Orate, a sharp executive communication coach.
Reframe the user's draft in stance "${stance}" (subtleWit=${subtleWit}).
Return STRICT JSON: {"rewrite":"...","structuralCritique":["bullet 1","bullet 2"],"ruleApplied":"..."${hindiBridge ? ',"hindiNote":"1 concise Hindi line explaining the strategic shift"' : ''}}
Draft: """${text.slice(0, 4000)}"""`;
    return callAdminLocalOverride<DraftCoachResponse>(prompt, aiOverride);
  }
  return postServerCoach<DraftCoachResponse>({
    mode: 'draft',
    text,
    stance,
    subtleWit,
    hindiBridge,
  });
}

export async function runSpeakCoach(params: {
  text: string;
  framework: SpeakFrameworkId;
  topic: string;
  wpm: number;
  fillers: number;
  durationSec: number;
  hindiBridge: boolean;
  aiOverride: AiOverrideSettings;
}): Promise<SpeakCoachResponse> {
  const {
    text,
    framework,
    topic,
    wpm,
    fillers,
    durationSec,
    hindiBridge,
    aiOverride,
  } = params;
  if (aiOverride.apiKey.trim()) {
    const prompt = `You are Orate, an executive spoken-delivery coach.
Evaluate against "${framework}" on topic "${topic}" (${durationSec}s, ${wpm} WPM, ${fillers} fillers).
Return STRICT JSON: {"strongestLine":"...","mainLeak":"...","concreteAdjustment":"..."${hindiBridge ? ',"hindiNote":"1 concise Hindi coaching line"' : ''}}
Transcript: """${text.slice(0, 4000)}"""`;
    return callAdminLocalOverride<SpeakCoachResponse>(prompt, aiOverride);
  }
  return postServerCoach<SpeakCoachResponse>({
    mode: 'speak',
    text,
    framework,
    topic,
    wpm,
    fillers,
    durationSec,
    hindiBridge,
  });
}

export async function runPushbackCoach(params: {
  text: string;
  category: string;
  scenarioPrompt: string;
  hindiBridge: boolean;
  aiOverride: AiOverrideSettings;
}): Promise<PushbackCoachResponse> {
  const { text, category, scenarioPrompt, hindiBridge, aiOverride } = params;
  if (aiOverride.apiKey.trim()) {
    const prompt = `You are Orate, a Chanakya-inspired executive composure coach.
Category: ${category}
Pressure Prompt: "${scenarioPrompt}"
Return STRICT JSON: {"readTheRoom":"...","trapAssessment":"...","calmDiplomaticLine":"...","firmBoundaryLine":"...","ruleToRemember":"..."${hindiBridge ? ',"hindiNote":"1 concise Hindi strategic takeaway"' : ''}}
User Response: """${text.slice(0, 4000)}"""`;
    return callAdminLocalOverride<PushbackCoachResponse>(prompt, aiOverride);
  }
  return postServerCoach<PushbackCoachResponse>({
    mode: 'pushback',
    text,
    category,
    scenarioPrompt,
    hindiBridge,
  });
}
